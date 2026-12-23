import { readFile } from 'node:fs/promises';
import path from 'node:path';

export type Place = { name: string; lat: number; lon: number; tz: string };
type Town = [name: string, state: string, country: string, lat: number, lon: number, tz: string];
let towns: Promise<Town[]> | null = null;
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** India first, then the world, larger towns first. "Town, State" narrows by state or country. */
export async function findPlaces(query: string): Promise<Place[]> {
  towns ??= readFile(path.join(process.cwd(), 'data/places.json'), 'utf8').then(JSON.parse);
  const [k, ...rest] = query.split(',').map(plain).filter(Boolean), hit: Town[][] = [[], [], []];
  if (!k || k.length < 2) return [];
  for (const t of await towns) {
    if (!rest.every(r => plain(t[1]).includes(r) || plain(t[2]).includes(r))) continue;
    const n = plain(t[0]), [main, alias = ''] = n.replace(')', '').split(' ('), names = [main, ...alias.split(', ')];
    if (names.includes(k)) hit[0].push(t); else if (names.some(x => x.startsWith(k))) hit[1].push(t); else if (k.length > 2 && n.includes(k)) hit[2].push(t);
  }
  const found = hit.flat().slice(0, 12).map(t => ({ name: t.slice(0, 3).filter(Boolean).join(', '), lat: t[3], lon: t[4], tz: t[5] }));
  if (found.length) return found;
  // Smaller villages: ask the open GeoNames search.
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&name=${encodeURIComponent(k)}`, { signal: AbortSignal.timeout(6000) }).catch(() => null);
  if (!r?.ok) return [];
  const list = ((await r.json()).results ?? []) as Record<string, string & number>[];
  return list.map(p => ({ name: [p.name, p.admin2, p.admin1, p.country].filter((x, i, a) => x && a.indexOf(x) === i).join(', '), lat: p.latitude, lon: p.longitude, tz: p.timezone }))
    .filter(p => rest.every(x => plain(p.name).includes(x)));
}
