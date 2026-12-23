import pg from 'pg';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { canSign, databaseUrl, isPlain, open, seal, sha } from './crypto.ts';
import type { Auth, Profile } from './types.ts';

export const MAX_CHARTS = 1000;
/** One person's account: how they sign in, and their charts. */
export interface Account {
  auth(): Promise<Auth | null>;
  /** False when the username is already taken. */
  create(a: Auth): Promise<boolean>;
  /** Replaces how the person signs in, if it is still `from`; false when it changed in between. */
  change(from: Auth, to: Auth): Promise<boolean>;
  /** When the person's sheet last read their charts; `now` records a read. */
  copied(now?: boolean): Promise<string | null>;
  list(): Promise<Profile[]>;
  save(p: Profile[]): Promise<void>;
  remove(id: string): Promise<void>;
  destroy(): Promise<void>;
}

// ---- Postgres (Neon, Supabase, RDS…) ----
let pool: pg.Pool | null = null, ready: Promise<unknown> | null = null;
async function q(sql: string, args: unknown[] = []) {
  if (!pool) {
    // Always check the server's certificate, whatever the address asks for.
    pool = new pg.Pool({ connectionString: databaseUrl().replace(/sslmode=(require|prefer|verify-ca)\b/, 'sslmode=verify-full'), max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 });
    pool.on('error', e => console.error('database connection closed', e.message)); // an idle connection ending must not stop the server
  }
  ready ??= pool.query(`create table if not exists people (id text primary key, salt text not null, hash text not null, created timestamptz not null default now());
    alter table people add column if not exists recovery text;
    alter table people add column if not exists backup text;
    alter table people add column if not exists backup_at timestamptz;
    create table if not exists charts (person text not null references people(id) on delete cascade, id uuid not null, data text not null, updated timestamptz not null default now(), primary key (person, id));
    create table if not exists attempts (id text primary key, n int not null, until timestamptz not null);`);
  try { await ready; } catch (e) { ready = null; throw e; }
  return pool.query(sql, args);
}
const pgAccount = (person: string): Account => ({
  auth: async () => (await q('select salt, hash, recovery, backup from people where id=$1', [person])).rows[0] ?? null,
  create: async a => (await q('insert into people (id, salt, hash, recovery) values ($1,$2,$3,$4) on conflict do nothing', [person, a.salt, a.hash, a.recovery])).rowCount === 1,
  change: async (from, to) => (await q('update people set salt=$2, hash=$3, recovery=$4, backup=$5 where id=$1 and hash=$6 and recovery is not distinct from $7 and backup is not distinct from $8', [person, to.salt, to.hash, to.recovery, to.backup, from.hash, from.recovery, from.backup])).rowCount === 1,
  copied: async now => (await q(now ? 'update people set backup_at=now() where id=$1 returning backup_at' : 'select backup_at from people where id=$1', [person])).rows[0]?.backup_at?.toISOString() ?? null,
  async list() {
    const rows: string[] = (await q('select data from charts where person=$1', [person])).rows.map(r => r.data), charts: Profile[] = rows.map(d => JSON.parse(open(d, person)));
    // Charts saved before APP_SECRET existed are encrypted the first time they are read.
    if (process.env.APP_SECRET && rows.some(isPlain)) await this.save(charts.filter((_, i) => isPlain(rows[i])));
    return charts;
  },
  save: async ps => {
    await q(`insert into charts (person, id, data) select $1, * from unnest($2::uuid[], $3::text[]) on conflict (person, id) do update set data=excluded.data, updated=now()`,
      [person, ps.map(p => p.id), ps.map(p => seal(JSON.stringify(p), person))]);
  },
  remove: async id => { await q('delete from charts where person=$1 and id=$2', [person, id]); },
  destroy: async () => { await q('delete from people where id=$1', [person]); },
});

// ---- A local file for each person, for development only ----
type Vault = { auth: Auth; charts: Profile[]; copied?: string };
function fileAccount(person: string): Account {
  const path = '.data/' + person;
  const load = () => readFile(path, 'utf8').then(t => JSON.parse(open(t, person)) as Vault, () => null);
  const write = async (v: Vault, flag = 'w') => { await mkdir('.data', { recursive: true }); await writeFile(path, seal(JSON.stringify(v), person), { flag }); };
  const edit = async (fn: (v: Vault) => void) => { const v = await load(); if (!v) throw new Error('Account not found'); fn(v); await write(v); };
  return {
    auth: async () => (await load())?.auth ?? null,
    create: auth => write({ auth, charts: [] }, 'wx').then(() => true, () => false),
    change: async (from, to) => { if ((await load())?.auth.hash !== from.hash) return false; await edit(v => { v.auth = to; }); return true; },
    copied: async now => { if (now) await edit(v => { v.copied = new Date().toISOString(); }); return (await load())?.copied ?? null; },
    list: async () => (await load())?.charts ?? [],
    save: ps => edit(v => { const ids = new Set(ps.map(p => p.id)); v.charts = [...v.charts.filter(c => !ids.has(c.id)), ...ps]; }),
    remove: id => edit(v => { v.charts = v.charts.filter(c => c.id !== id); }),
    destroy: () => rm(path, { force: true }),
  };
}

// Preview builds run unreviewed code, so they never touch real accounts.
const kind = () => (process.env.VERCEL_ENV === 'preview' ? null : databaseUrl() ? 'postgres' : process.env.VERCEL ? null : 'file');
/** Which storage accounts use; null when none is connected, and the app then saves on the device only. */
export const storage = () => (canSign() ? kind() : null);
export function account(username: string): Account {
  const person = sha('person:' + username), k = storage();
  if (k === 'postgres') return pgAccount(person);
  if (k === 'file') return fileAccount(person);
  throw new Error('No storage is connected');
}

const local = new Map<string, { n: number; until: number }>();
/** Counts one more attempt under this name and returns how many there were in the last 15 minutes, across all servers. */
export async function attempt(id: string): Promise<number> {
  if (storage() !== 'postgres') {
    const now = Date.now(), t = local.get(id), n = t && t.until > now ? t.n + 1 : 1;
    local.set(id, { n, until: n === 1 ? now + 900000 : t!.until });
    return n;
  }
  if (Math.random() < 0.02) await q('delete from attempts where until < now()');
  return (await q(`insert into attempts (id, n, until) values ($1, 1, now() + interval '15 minutes') on conflict (id) do update set
    n = case when attempts.until < now() then 1 else attempts.n + 1 end, until = case when attempts.until < now() then excluded.until else attempts.until end returning n`, [id])).rows[0].n;
}
export async function forgive(id: string) { if (storage() === 'postgres') await q('delete from attempts where id=$1', [id]); else local.delete(id); }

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
