import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { computeChart, computeDay, computeTransits } from '@/lib/astro/chart';
import type { Settings } from '@/lib/astro/ephemeris';
import { ashtakoota } from '@/lib/astro/match';
import { SESSION_DAYS, hashPassphrase, newSession, salt, same, sha, validSession } from '@/lib/crypto';
import { selfTest, store } from '@/lib/store';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';
const COOKIE = process.env.NODE_ENV === 'production' && process.env.VERCEL ? '__Host-jataka' : 'jataka';

class Fail extends Error { constructor(public status: number, message: string) { super(message); } }
const need = (ok: unknown, message: string, status = 400) => { if (!ok) throw new Fail(status, message); };
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// Once a passphrase exists this stays true, so public routes stop touching storage.
let ownerSet = false;
const hasOwner = async () => (ownerSet ||= !!(await store().auth()));

// Slows down guessing. Per server instance, on top of the deliberately slow passphrase hash.
const tries = new Map<string, { n: number; until: number }>();
function throttle(who: string) {
  const now = Date.now(), t = tries.get(who);
  if (tries.size > 5000) tries.clear();
  if (t && t.until > now) { need(t.n < 8, 'Too many attempts. Wait 15 minutes and try again.', 429); t.n++; }
  else tries.set(who, { n: 1, until: now + 900000 });
}

function birth(b: Record<string, unknown>) {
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
function settings(s: Record<string, unknown> | undefined): Settings {
  const ay = ['lahiri', 'pushya', 'kp', 'raman'] as const;
  return { ayanamsa: ay.find(a => a === s?.ayanamsa) ?? 'lahiri', node: s?.node === 'true' ? 'true' : 'mean' };
}
async function profile(b: Record<string, unknown>): Promise<Profile> {
  const name = text(b.name, 80), at = birth(b), now = new Date().toISOString();
  need(name, 'Enter a name.');
  const c = await computeChart(at), moon = c.planets[1];
  const id = text(b.id, 36);
  return {
    id: /^[0-9a-f-]{36}$/.test(id) ? id : randomUUID(), name, gender: b.gender === 'male' || b.gender === 'female' ? b.gender : '', ...at,
    place: text(b.place, 120), group: text(b.group, 40), notes: text(b.notes, 20000), created: text(b.created, 30) || now, updated: now,
    summary: { lagna: c.lagna.sign, moon: moon.sign, nak: moon.nak, pada: moon.pada },
  };
}
function signedIn(res: NextResponse) {
  res.cookies.set(COOKIE, newSession(), { httpOnly: true, secure: !!process.env.VERCEL, sameSite: 'strict', path: '/', maxAge: SESSION_DAYS * 86400 });
  return res;
}

async function handle(req: NextRequest, path: string) {
  const url = req.nextUrl, route = `${req.method} ${path}`;
  if (req.method !== 'GET') {
    const origin = req.headers.get('origin');
    need(origin && new URL(origin).host === req.headers.get('host'), 'Request blocked.', 403);
    need(Number(req.headers.get('content-length') ?? 0) < 4_000_000, 'That file is too large.', 413);
  }
  const body: Record<string, any> = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  const who = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local';

  if (route === 'GET health') {
    const c = await computeChart({ date: '1947-08-15', time: '00:00', tz: 'Asia/Kolkata', lat: 28.6139, lon: 77.209 });
    const calculations = c.lagna.sign === 1 && c.planets[1].nak === 7;
    const s = store(), ready = await hasOwner();
    const code = url.searchParams.get('code');
    let writes: boolean | undefined;
    if (code) { throttle(who); need(!ready && same(code, process.env.SETUP_CODE ?? randomUUID()), 'Not allowed.', 403); writes = await selfTest(); }
    return NextResponse.json({ calculations, storage: s.kind, ready, ...(writes === undefined ? {} : { writes }) });
  }
  if (route === 'GET session') return NextResponse.json({ signedIn: validSession(req.cookies.get(COOKIE)?.value), ready: await hasOwner() });
  if (route === 'POST setup') {
    throttle(who);
    const code = text(body.code, 100), pass = String(body.passphrase ?? ''), expected = process.env.SETUP_CODE;
    need(expected && same(code, expected), 'That setup code is not right.', 403);
    const auth = await store().auth();
    need(auth?.usedCode !== sha(code), 'This setup code has already been used. Set a new SETUP_CODE in Vercel to reset the passphrase.', 403);
    need(pass.length >= 10, 'Use at least 10 characters.');
    const s = salt();
    await store().setAuth({ salt: s, hash: await hashPassphrase(pass, s), usedCode: sha(code) });
    return signedIn(NextResponse.json({ ok: true }));
  }
  if (route === 'POST login') {
    throttle(who);
    const auth = await store().auth();
    need(auth, 'Set your passphrase first.', 409);
    need(same(await hashPassphrase(String(body.passphrase ?? '').slice(0, 200), auth!.salt), auth!.hash), 'That passphrase is not right.', 401);
    tries.delete(who);
    return signedIn(NextResponse.json({ ok: true }));
  }
  if (route === 'POST logout') { const r = NextResponse.json({ ok: true }); r.cookies.set(COOKIE, '', { path: '/', maxAge: 0, secure: !!process.env.VERCEL }); return r; }

  need(validSession(req.cookies.get(COOKIE)?.value), 'Sign in to continue.', 401);
  switch (route) {
    case 'GET charts': return NextResponse.json((await store().list()).sort((a, b) => a.name.localeCompare(b.name)));
    case 'POST charts': { const p = await profile(body); await store().save([p]); return NextResponse.json(p); }
    case 'DELETE charts': { const id = url.searchParams.get('id') ?? ''; need(/^[0-9a-f-]{36}$/.test(id), 'Chart not found.', 404); await store().remove(id); return NextResponse.json({ ok: true }); }
    case 'POST restore': {
      need(Array.isArray(body.charts) && body.charts.length <= 2000, 'That is not a backup file from this app.');
      const list: Profile[] = [];
      for (const c of body.charts) list.push(await profile(c ?? {}));
      if (list.length) await store().save(list);
      return NextResponse.json({ restored: list.length });
    }
    case 'POST chart': return NextResponse.json(await computeChart(birth(body.birth ?? {}), settings(body.settings)));
    case 'POST transits': { const jd = Number(body.jd); need(jd > 2305000 && jd < 2597000, 'Choose a date between 1600 and 2398.'); return NextResponse.json(await computeTransits(jd, settings(body.settings))); }
    case 'POST day': { const b = birth({ ...body, time: '12:00' }); return NextResponse.json(await computeDay(b.date, b, settings(body.settings))); }
    case 'POST match': {
      const [b, g] = [await computeChart(birth(body.bride ?? {}), settings(body.settings)), await computeChart(birth(body.groom ?? {}), settings(body.settings))];
      return NextResponse.json({ ...ashtakoota(b.planets[1].lon, g.planets[1].lon), bride: { mangal: b.mangal }, groom: { mangal: g.mangal } });
    }
    case 'GET places': {
      const name = text(url.searchParams.get('q'), 80);
      if (name.length < 2) return NextResponse.json([]);
      const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&name=${encodeURIComponent(name)}`, { signal: AbortSignal.timeout(6000) }).catch(() => null);
      need(r?.ok, 'Place search is unavailable. Enter the coordinates instead.', 502);
      const found = ((await r!.json()).results ?? []) as Record<string, any>[];
      return NextResponse.json(found.map(p => ({ name: [p.name, p.admin2, p.admin1, p.country].filter((x, i, a) => x && a.indexOf(x) === i).join(', '), lat: p.latitude, lon: p.longitude, tz: p.timezone })));
    }
  }
  throw new Fail(404, 'Not found.');
}

async function entry(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  try { return await handle(req, (await ctx.params).path.join('/')); }
  catch (e) {
    if (e instanceof Fail) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('api failure', e instanceof Error ? `${e.name}: ${e.message}` : 'unknown'); // never log birth data
    return NextResponse.json({ error: 'Something failed on the server. Try again.' }, { status: 500 });
  }
}
export { entry as GET, entry as POST, entry as DELETE };
