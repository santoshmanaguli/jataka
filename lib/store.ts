import { BlobPreconditionFailedError, get, put } from '@vercel/blob';
import pg from 'pg';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { open, seal } from './crypto.ts';
import type { Auth, Profile } from './types.ts';

export interface Store {
  kind: string;
  auth(): Promise<Auth | null>;
  setAuth(a: Auth): Promise<void>;
  list(): Promise<Profile[]>;
  save(p: Profile[]): Promise<void>;
  remove(id: string): Promise<void>;
}

// ---- One encrypted document (Vercel Blob, or a local file in development) ----
type Vault = { auth: Auth | null; charts: Profile[] };
type Doc = { read(): Promise<{ text: string; tag: string } | null>; write(text: string, tag: string | null): Promise<boolean> };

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
      if (e instanceof BlobPreconditionFailedError) return false;
      throw e;
    }
  },
});
const fileDoc = (path: string): Doc => ({
  read: async () => readFile(path, 'utf8').then(text => ({ text, tag: '' }), () => null),
  write: async text => { await mkdir('.data', { recursive: true }); await writeFile(path, text); return true; },
});

export function vaultStore(kind: string, doc: Doc): Store {
  const load = async () => {
    const r = await doc.read();
    return { tag: r?.tag ?? null, vault: r ? (JSON.parse(open(r.text)) as Vault) : { auth: null, charts: [] } };
  };
  // Optimistic concurrency: re-read and retry if another device saved in between.
  const change = async (fn: (v: Vault) => void) => {
    for (let i = 0; i < 5; i++) {
      const { tag, vault } = await load();
      fn(vault);
      if (await doc.write(seal(JSON.stringify(vault)), tag)) return;
    }
    throw new Error('Storage is busy');
  };
  return {
    kind,
    auth: async () => (await load()).vault.auth,
    setAuth: a => change(v => { v.auth = a; }),
    list: async () => (await load()).vault.charts,
    save: ps => change(v => { const ids = new Set(ps.map(p => p.id)); v.charts = [...v.charts.filter(c => !ids.has(c.id)), ...ps]; }),
    remove: id => change(v => { v.charts = v.charts.filter(c => c.id !== id); }),
  };
}

// ---- Postgres (Neon, Supabase, RDS…): used when DATABASE_URL is set ----
function pgStore(url: string): Store {
  const pool = new pg.Pool({ connectionString: url, max: 3 });
  let ready: Promise<unknown> | null = null;
  const q = async (sql: string, args: unknown[] = []) => {
    ready ??= pool.query(`create table if not exists owner (id int primary key default 1 check (id = 1), salt text not null, hash text not null, used_code text not null);
      create table if not exists charts (id uuid primary key, name text not null, data text not null, updated timestamptz not null default now());`);
    try { await ready; } catch (e) { ready = null; throw e; }
    return (await pool.query(sql, args)).rows;
  };
  return {
    kind: 'postgres',
    auth: async () => { const [r] = await q('select salt, hash, used_code from owner'); return r ? { salt: r.salt, hash: r.hash, usedCode: r.used_code } : null; },
    setAuth: async a => { await q('insert into owner (salt, hash, used_code) values ($1,$2,$3) on conflict (id) do update set salt=$1, hash=$2, used_code=$3', [a.salt, a.hash, a.usedCode]); },
    list: async () => (await q('select data from charts')).map(r => JSON.parse(open(r.data))),
    save: async ps => { for (const p of ps) await q('insert into charts (id, name, data) values ($1,$2,$3) on conflict (id) do update set name=$2, data=$3, updated=now()', [p.id, seal(p.name), seal(JSON.stringify(p))]); },
    remove: async id => { await q('delete from charts where id=$1', [id]); },
  };
}

let current: Store | null = null;
export function store(): Store {
  if (current) return current;
  if (process.env.DATABASE_URL) current = pgStore(process.env.DATABASE_URL);
  else if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) current = vaultStore('vercel-blob', blobDoc('vault'));
  else if (process.env.VERCEL) throw new Error('No storage is connected');
  else current = vaultStore('file', fileDoc('.data/vault'));
  return current;
}
/** Writes and reads back a throwaway document, to prove storage works before first use. */
export async function selfTest() {
  const s = process.env.DATABASE_URL || !process.env.VERCEL ? store() : vaultStore('vercel-blob', blobDoc('selftest'));
  const id = '00000000-0000-4000-8000-000000000000', name = 'test ' + Date.now();
  await s.save([{ id, name } as Profile]);
  const back = (await s.list()).find(c => c.id === id)?.name === name;
  await s.remove(id);
  return back && !(await s.list()).some(c => c.id === id);
}
