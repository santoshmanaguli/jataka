'use client';
import { jdToMs } from '@/lib/astro/dashas';

export async function api<T>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  const r = await fetch('/api/' + path, { method, headers: body === undefined ? undefined : { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
    .catch(() => { throw new Error('No connection. Check your internet and try again.'); });
  const data = await r.json().catch(() => ({ error: 'Something failed on the server. Try again.' }));
  if (r.status === 401 && path !== 'login') window.dispatchEvent(new Event('signed-out'));
  if (!r.ok) throw new Error(data.error ?? 'Something failed. Try again.');
  return data as T;
}
export type Prefs = { style: 'south' | 'north'; ayanamsa: 'lahiri' | 'pushya' | 'kp' | 'raman'; node: 'mean' | 'true' };
export const DEFAULT_PREFS: Prefs = { style: 'south', ayanamsa: 'lahiri', node: 'mean' };

const cache = new Map<string, Intl.DateTimeFormat>();
function fmt(ms: number, tz: string, o: Intl.DateTimeFormatOptions) {
  const k = tz + JSON.stringify(o);
  if (!cache.has(k)) cache.set(k, new Intl.DateTimeFormat('en-GB', { timeZone: tz, ...o }));
  return cache.get(k)!.format(ms);
}
export const day = (jd: number, tz: string) => fmt(jdToMs(jd), tz, { day: 'numeric', month: 'short', year: 'numeric' });
export const clock = (jd: number, tz: string) => fmt(jdToMs(jd), tz, { hour: 'numeric', minute: '2-digit', hour12: true });
export const dayClock = (jd: number, tz: string) => `${fmt(jdToMs(jd), tz, { day: 'numeric', month: 'short' })}, ${clock(jd, tz)}`;
export const dms = (deg: number) => { const m = Math.floor(deg * 60 + 1e-6); return `${Math.floor(m / 60)}°${String(m % 60).padStart(2, '0')}′`; };
export const birthDay = (d: string) => fmt(Date.parse(d + 'T00:00:00Z'), 'UTC', { day: 'numeric', month: 'long', year: 'numeric' });
export const birthTime = (t: string) => { const [h, m, s] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')}${s ? ':' + String(s).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`; };
export const today = (tz = Intl.DateTimeFormat().resolvedOptions().timeZone) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(Date.now());
