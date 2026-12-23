'use client';
import type { Profile } from '@/lib/types';

export async function api<T>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  const r = await fetch('/api/' + path, { method, headers: body === undefined ? undefined : { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
    .catch(() => { throw new Error('No connection. Check your internet and try again.'); });
  const data = await r.json().catch(() => ({ error: 'Something failed on the server. Try again.' }));
  if (r.status === 401 && path !== 'login') window.dispatchEvent(new Event('signed-out'));
  if (!r.ok) throw new Error(data.error ?? 'Something failed. Try again.');
  return data as T;
}
export async function saveFile(name: string, text: string, type = 'application/json') {
  const u = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a');
  a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}

/** Where charts are kept: in the account when signed in, otherwise in this browser. */
export type Shelf = { list(): Promise<Profile[]>; save(p: Partial<Profile>): Promise<Profile>; remove(id: string): Promise<unknown>; restore(charts: unknown): Promise<{ restored: number }> };
const KEY = 'jataka-charts';
const read = (): Profile[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter(p => p?.id && p.name) : []; } catch { return []; } };
const write = (list: Profile[]) => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { throw new Error('This browser is not letting the app save. Leave private mode, or sign in.'); } };
const put = (add: Profile[]) => { const ids = new Set(add.map(p => p.id)); write([...read().filter(p => !ids.has(p.id)), ...add]); };
export const device: Shelf = {
  list: async () => read(),
  save: async p => { const s = await api<Profile>('profile', p); put([s]); return s; },
  remove: async id => write(read().filter(p => p.id !== id)),
  restore: async charts => {
    if (!Array.isArray(charts)) throw new Error('That is not a backup file from this app.');
    const list: Profile[] = []; for (const c of charts) list.push(await api<Profile>('profile', c));
    put(list); return { restored: list.length };
  },
};
export const clearDevice = () => write([]);
export const cloud: Shelf = {
  list: () => api('charts'), save: p => api('charts', p), remove: id => api('charts?id=' + id, undefined, 'DELETE'), restore: charts => api('restore', { charts }),
};
