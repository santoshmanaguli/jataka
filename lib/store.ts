import { BlobPreconditionFailedError, del, get, put } from '@vercel/blob';
import pg from 'pg';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { canSign, databaseUrl, open, seal, sha } from './crypto.ts';
import type { Auth, Profile } from './types.ts';

export const MAX_CHARTS = 1000;
/** One person's account: how they sign in, and their charts. */
export interface Account {
  auth(): Promise<Auth | null>;
  /** False when the username is already taken. */
  create(a: Auth): Promise<boolean>;
  list(): Promise<Profile[]>;
  save(p: Profile[]): Promise<void>;
  remove(id: string): Promise<void>;
  destroy(): Promise<void>;
}

// ---- One encrypted document per person (Vercel Blob, or a local file in development) ----
type Vault = { auth: Auth; charts: Profile[] };
type Doc = { read(): Promise<{ text: string; tag: string } | null>; write(text: string, tag: string | null): Promise<boolean>; erase(): Promise<void> };

const blobDoc = (path: string): Doc => ({
  async read() {
    const r = await get(path, { access: 'private', useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return { text: await new Response(r.stream).text(), tag: r.blob.etag };
  },
  async write(text, tag) {
    try {
      await put(path, text, { access: 'private', contentType: 'text/plain', addRandomSuffix: false, ...(tag ? { ifMatch: tag } : { allowOverwrite: false }) });
      return true;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError || (!tag && (await this.read()))) return false;
      throw e;
    }
  },
  erase: () => del(path),
});
const fileDoc = (path: string): Doc => ({
  read: async () => readFile(path, 'utf8').then(text => ({ text, tag: 'x' }), () => null),
  write: async (text, tag) => { await mkdir('.data', { recursive: true }); return writeFile(path, text, { flag: tag ? 'w' : 'wx' }).then(() => true, () => false); },
  erase: () => rm(path, { force: true }),
});

function vaultAccount(doc: Doc): Account {
  const load = async () => {
    const r = await doc.read();
    return r && { tag: r.tag, vault: JSON.parse(open(r.text)) as Vault };
  };
  // Optimistic concurrency: re-read and retry if another device saved in between.
  const change = async (fn: (v: Vault) => void) => {
    for (let i = 0; i < 5; i++) {
      const r = await load();
      if (!r) throw new Error('Account not found');
      fn(r.vault);
      if (await doc.write(seal(JSON.stringify(r.vault)), r.tag)) return;
    }
    throw new Error('Storage is busy');
  };
  return {
    auth: async () => (await load())?.vault.auth ?? null,
    create: auth => doc.write(seal(JSON.stringify({ auth, charts: [] } satisfies Vault)), null),
    list: async () => (await load())?.vault.charts ?? [],
    save: ps => change(v => { const ids = new Set(ps.map(p => p.id)); v.charts = [...v.charts.filter(c => !ids.has(c.id)), ...ps]; }),
    remove: id => change(v => { v.charts = v.charts.filter(c => c.id !== id); }),
    destroy: () => doc.erase(),
  };
}

// ---- Postgres (Neon, Supabase, RDS…): used when a database address is set ----
let pool: pg.Pool | null = null, ready: Promise<unknown> | null = null;
async function q(sql: string, args: unknown[] = []) {
  pool ??= new pg.Pool({ connectionString: databaseUrl(), max: 3 });
  ready ??= pool.query(`create table if not exists people (id text primary key, salt text not null, hash text not null, created timestamptz not null default now());
    create table if not exists charts (person text not null references people(id) on delete cascade, id uuid not null, data text not null, updated timestamptz not null default now(), primary key (person, id));`);
  try { await ready; } catch (e) { ready = null; throw e; }
  return pool.query(sql, args);
}
const pgAccount = (person: string): Account => ({
  auth: async () => (await q('select salt, hash from people where id=$1', [person])).rows[0] ?? null,
  create: async a => (await q('insert into people (id, salt, hash) values ($1,$2,$3) on conflict do nothing', [person, a.salt, a.hash])).rowCount === 1,
  list: async () => (await q('select data from charts where person=$1', [person])).rows.map(r => JSON.parse(open(r.data))),
  save: async ps => {
    await q(`insert into charts (person, id, data) select $1, * from unnest($2::uuid[], $3::text[]) on conflict (person, id) do update set data=excluded.data, updated=now()`,
      [person, ps.map(p => p.id), ps.map(p => seal(JSON.stringify(p)))]);
  },
  remove: async id => { await q('delete from charts where person=$1 and id=$2', [person, id]); },
  destroy: async () => { await q('delete from people where id=$1', [person]); },
});

/** Writes a person and a chart, reads them back, and undoes it all. */
async function pgTest() {
  await q('select 1');
  const c = await pool!.connect();
  try {
    await c.query('begin');
    await c.query("insert into people (id, salt, hash) values ('self-test', '-', '-') on conflict do nothing");
    await c.query("insert into charts (person, id, data) values ('self-test', '00000000-0000-4000-8000-000000000000', '{}') on conflict do nothing");
    return (await c.query("select data from charts where person = 'self-test'")).rows[0]?.data === '{}';
  } finally { await c.query('rollback').catch(() => {}); c.release(); }
}
let tested: { at: number; ok: Promise<boolean> } | null = null;
/** Whether saving works. Checked at most every ten minutes, so visitors cannot keep the database busy. */
export function databaseWorks() {
  if (storage() !== 'postgres') return Promise.resolve(null);
  if (!tested || Date.now() - tested.at > 600000) tested = { at: Date.now(), ok: pgTest().catch(e => { console.error('database check failed', e instanceof Error ? e.message : ''); tested = null; return false; }) };
  return tested.ok;
}

const kind = () => databaseUrl() ? 'postgres' : process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID ? 'vercel-blob' : process.env.VERCEL ? null : 'file';
/** Which storage accounts use; null when none is connected, and the app then saves on the device only. */
export const storage = () => (canSign() ? kind() : null);
export function account(username: string): Account {
  const person = sha('person:' + username), k = storage();
  if (k === 'postgres') return pgAccount(person);
  if (k === 'vercel-blob') return vaultAccount(blobDoc('people/' + person));
  if (k === 'file') return vaultAccount(fileDoc('.data/' + person));
  throw new Error('No storage is connected');
}
