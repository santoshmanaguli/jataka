// The same API as the server, for the copy published as a private Claude artifact:
// calculations run in the browser and charts live in the artifact's own database.
import { computeChart, computeDay, computeTransits } from '@/lib/astro/chart';
import { ashtakoota } from '@/lib/astro/match';
import { birth, need, profile, settings } from '@/lib/input';
import type { Profile } from '@/lib/types';

type Snap = { id: string; data(): Record<string, unknown> | undefined };
type Doc = { set(d: object): Promise<void>; delete(): Promise<void> };
type Coll = { doc(id: string): Doc; onSnapshot(next: (s: { docs: Snap[]; metadata: { fromCache: boolean } }) => void, fail: (e: { code: string }) => void): () => void };
type Host = { use(n: 'db'): Promise<{ collection(p: string): Coll } | null>; use(n: 'user'): Promise<{ id(): Promise<string | null> } | null>; use(n: 'downloads'): Promise<{ save(f: { filename: string; data: string }): Promise<unknown> } | null> };
const host = () => (globalThis as unknown as { claude?: Host }).claude;

export const managed = true;
const within = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error('The database is not answering. Check your connection and try again.')), ms))]);

// Each person's charts sit in their own private part of the database.
let mine: Promise<Coll> | null = null;
function charts() {
  mine ??= (async () => {
    const h = host();
    const [db, user] = h ? await Promise.all([h.use('db'), h.use('user')]) : [null, null];
    const id = await user?.id();
    if (!db || !id) throw new Error('Open this page while signed in to Claude to use your saved charts.');
    return db.collection('data/users/' + id);
  })().catch(e => { mine = null; throw e; });
  return within(mine, 20000);
}
async function all(): Promise<Profile[]> {
  const c = await charts();
  return new Promise((ok, no) => {
    let stop = () => {};
    const timer = setTimeout(() => { stop(); no(new Error('Your charts can’t be reached yet. Check your connection and try again.')); }, 12000);
    stop = c.onSnapshot(s => { if (s.metadata.fromCache) return; clearTimeout(timer); setTimeout(() => stop()); ok(s.docs.map(d => d.data() as unknown as Profile).filter(p => p?.id && p.name)); },
      () => { clearTimeout(timer); no(new Error('Your charts can’t be opened in this view.')); });
  });
}
async function put(p: Profile) {
  const d = (await charts()).doc(p.id), body = JSON.parse(JSON.stringify(p));
  try { await d.set(body); } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'unavailable') { await new Promise(r => setTimeout(r, 600 + Math.random() * 600)); await d.set(body); }
    else throw new Error(code === 'quota_exceeded' ? 'Storage is full. Delete some charts first.' : 'The chart was not saved. Try again.');
  }
}

type Town = [name: string, state: string, country: string, lat: number, lon: number, tz: string];
let towns: Promise<Town[]> | null = null;
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
async function places(q: string) {
  towns ??= fetch('places.json').then(r => { if (!r.ok) throw new Error(); return r.json(); }).catch(() => { towns = null; throw new Error('Place search is unavailable. Enter the coordinates instead.'); });
  const list = await towns, k = plain(q.split(',')[0].trim()), hit: Town[][] = [[], [], []];
  for (const t of list) { const n = plain(t[0]); if (n === k || n.startsWith(k + ' (') || n.includes('(' + k + ')')) hit[0].push(t); else if (n.startsWith(k) || n.includes('(' + k)) hit[1].push(t); else if (k.length > 2 && n.includes(k)) hit[2].push(t); }
  return hit.flat().slice(0, 12).map(t => ({ name: t.slice(0, 3).filter(Boolean).join(', '), lat: t[3], lon: t[4], tz: t[5] }));
}

// eslint-disable-next-line
type Body = Record<string, any>;
export async function api<T>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  const [name, query = ''] = path.split('?'), q = new URLSearchParams(query), b = (body ?? {}) as Body;
  const run = async (): Promise<unknown> => {
    switch (`${method} ${name}`) {
      case 'GET session': return { signedIn: true, ready: true };
      case 'GET charts': return (await all()).sort((x, y) => x.name.localeCompare(y.name));
      case 'POST charts': { const p = await profile(b); await put(p); return p; }
      case 'DELETE charts': await (await charts()).doc(q.get('id')!).delete(); return { ok: true };
      case 'POST restore': {
        need(Array.isArray(b.charts) && b.charts.length <= 2000, 'That is not a backup file from this app.');
        const list: Profile[] = []; for (const c of b.charts) list.push(await profile(c ?? {}));
        for (const p of list) await put(p);
        return { restored: list.length };
      }
      case 'POST chart': return computeChart(birth(b.birth), settings(b.settings));
      case 'POST transits': need(b.jd > 2305000 && b.jd < 2597000, 'Choose a date between 1600 and 2398.'); return computeTransits(b.jd, settings(b.settings));
      case 'POST day': { const d = birth({ ...b, time: '12:00' }); return computeDay(d.date, d, settings(b.settings)); }
      case 'POST match': {
        const s = settings(b.settings), x = await computeChart(birth(b.bride), s), y = await computeChart(birth(b.groom), s);
        return { ...ashtakoota(x.planets[1].lon, y.planets[1].lon), bride: { mangal: x.mangal }, groom: { mangal: y.mangal } };
      }
      case 'GET places': return places(q.get('q') ?? '');
      default: throw new Error('Not found.');
    }
  };
  return run() as Promise<T>;
}
export async function saveFile(filename: string, data: string) {
  const d = await host()?.use('downloads');
  if (!d) throw new Error('Downloads are not available here.');
  await d.save({ filename, data });
}
