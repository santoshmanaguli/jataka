import { computeChart } from './astro/chart';
import type { Settings } from './astro/ephemeris';
import type { Profile } from './types';

export class Fail extends Error { constructor(public status: number, message: string) { super(message); } }
export const need = (ok: unknown, message: string, status = 400) => { if (!ok) throw new Fail(status, message); };
export const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function birth(b: Record<string, unknown>) {
  const date = text(b.date, 10), time = text(b.time, 8), tz = text(b.tz, 64), lat = Number(b.lat), lon = Number(b.lon);
  const y = Number(date.slice(0, 4));
  need(/^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && y >= 1600 && y <= 2399, 'Enter a birth date between 1600 and 2399.');
  need(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time), 'Enter the birth time as HH:MM.');
  need(b.lat !== '' && b.lat != null && Math.abs(lat) <= 66, 'Latitude must be between 66° S and 66° N.');
  need(b.lon !== '' && b.lon != null && Math.abs(lon) <= 180, 'Longitude must be between 180° W and 180° E.');
  try { new Intl.DateTimeFormat('en', { timeZone: tz || 'x' }); } catch { throw new Fail(400, 'Choose a valid time zone, such as Asia/Kolkata.'); }
  const offset = b.offset === null || b.offset === undefined || b.offset === '' ? null : Number(b.offset);
  need(offset === null || Math.abs(offset) <= 15, 'UTC offset must be between -15 and 15 hours.');
  return { date, time, tz, lat, lon, offset };
}
export function settings(s: Record<string, unknown> | undefined): Settings {
  const ay = ['lahiri', 'pushya', 'kp', 'raman'] as const;
  return { ayanamsa: ay.find(a => a === s?.ayanamsa) ?? 'lahiri', node: s?.node === 'true' ? 'true' : 'mean' };
}
export async function profile(b: Record<string, unknown>): Promise<Profile> {
  const name = text(b.name, 80), at = birth(b), now = new Date().toISOString();
  need(name, 'Enter a name.');
  const c = await computeChart(at), moon = c.planets[1];
  const id = text(b.id, 36);
  return {
    id: /^[0-9a-f-]{36}$/.test(id) ? id : crypto.randomUUID(), name, gender: b.gender === 'male' || b.gender === 'female' ? b.gender : '', ...at,
    place: text(b.place, 120), group: text(b.group, 40), notes: text(b.notes, 20000), created: text(b.created, 30) || now, updated: now,
    summary: { lagna: c.lagna.sign, moon: moon.sign, nak: moon.nak, pada: moon.pada },
  };
}
