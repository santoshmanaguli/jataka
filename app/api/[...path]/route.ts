import { NextRequest, NextResponse } from 'next/server';
import { computeChart, computeDay, computeTransits } from '@/lib/astro/chart';
import { ashtakoota } from '@/lib/astro/match';
import { caller, fairUse, originOf } from '@/lib/agent';
import { SESSION_DAYS, hashPassphrase, newSession, salt, same, sessionUser } from '@/lib/crypto';
import { Fail, birth, need, profile, settings, text } from '@/lib/input';
import { findPlaces } from '@/lib/places';
import { chartReport } from '@/lib/report';
import { MAX_CHARTS, account, databaseWorks, storage } from '@/lib/store';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';
const COOKIE = process.env.VERCEL ? '__Host-jataka' : 'jataka';

// Slows down guessing. Per server instance, on top of the deliberately slow passphrase hash.
const tries = new Map<string, { n: number; until: number }>();
function throttle(who: string, max: number) {
  const now = Date.now(), t = tries.get(who);
  if (tries.size > 5000) tries.clear();
  if (t && t.until > now) { need(t.n < max, 'Too many attempts. Wait 15 minutes and try again.', 429); t.n++; }
  else tries.set(who, { n: 1, until: now + 900000 });
}
function signedIn(user: string) {
  const res = NextResponse.json({ user });
  res.cookies.set(COOKIE, newSession(user), { httpOnly: true, secure: !!process.env.VERCEL, sameSite: 'strict', path: '/', maxAge: SESSION_DAYS * 86400 });
  return res;
}
function signedOut() {
  const res = NextResponse.json({ user: null });
  res.cookies.set(COOKIE, '', { httpOnly: true, secure: !!process.env.VERCEL, sameSite: 'strict', path: '/', maxAge: 0 });
  return res;
}
const username = (v: unknown) => { const u = text(v, 40).toLowerCase(); need(/^[a-z0-9][a-z0-9._-]{2,29}$/.test(u), 'Usernames have 3 to 30 letters, digits, dots, dashes or underscores.'); return u; };

async function handle(req: NextRequest, path: string) {
  const url = req.nextUrl, route = `${req.method} ${path}`, who = caller(req.headers);
  if (req.method !== 'GET') {
    const origin = req.headers.get('origin');
    need(origin && new URL(origin).host === req.headers.get('host'), 'Request blocked.', 403);
    need(Number(req.headers.get('content-length') ?? 0) < 4_000_000, 'That file is too large.', 413);
  }
  const body: Record<string, any> = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  const user = sessionUser(req.cookies.get(COOKIE)?.value);

  switch (route) {
    case 'GET health': {
      const c = await computeChart({ date: '1947-08-15', time: '00:00', tz: 'Asia/Kolkata', lat: 28.6139, lon: 77.209 });
      return NextResponse.json({ calculations: c.lagna.sign === 1 && c.planets[1].nak === 7, places: (await findPlaces('Sringeri')).length > 0, accounts: storage() ?? 'off', saving: await databaseWorks() });
    }
    case 'GET session': return NextResponse.json({ user: storage() ? user : null, accounts: !!storage() });
    case 'GET places': fairUse(who, 200); return NextResponse.json(await findPlaces(text(url.searchParams.get('q'), 80)));
    case 'POST chart': fairUse(who); return NextResponse.json(await computeChart(birth(body.birth ?? {}), settings(body.settings)));
    case 'POST profile': fairUse(who, 200); return NextResponse.json(await profile(body));
    case 'POST transits': { fairUse(who); const jd = Number(body.jd); need(jd > 2305000 && jd < 2597000, 'Choose a date between 1600 and 2398.'); return NextResponse.json(await computeTransits(jd, settings(body.settings))); }
    case 'POST day': { fairUse(who); const b = birth({ ...body, time: '12:00' }); return NextResponse.json(await computeDay(b.date, b, settings(body.settings))); }
    case 'POST match': {
      fairUse(who);
      const [b, g] = [await computeChart(birth(body.bride ?? {}), settings(body.settings)), await computeChart(birth(body.groom ?? {}), settings(body.settings))];
      return NextResponse.json({ ...ashtakoota(b.planets[1].lon, g.planets[1].lon), bride: { mangal: b.mangal }, groom: { mangal: g.mangal } });
    }
    case 'POST report': {
      fairUse(who);
      const b = birth(body.birth ?? {}), s = settings(body.settings), c = await computeChart(b, s);
      return NextResponse.json({ text: chartReport(b, c, await computeTransits(Date.now() / 86400000 + 2440587.5, s), { place: text(body.birth?.place, 120) || 'the given coordinates' }, originOf(req)) });
    }
  }

  need(storage(), 'Accounts are not switched on yet. Your charts are saved on this device.', 503);
  if (route === 'POST signup') {
    throttle('signup ' + who, 5);
    const u = username(body.username), pass = String(body.passphrase ?? '');
    need(pass.length >= 10 && pass.length <= 200, 'Use a passphrase of at least 10 characters.');
    const s = salt();
    need(await account(u).create({ salt: s, hash: await hashPassphrase(pass, s) }), 'That username is taken. Choose another.', 409);
    return signedIn(u);
  }
  if (route === 'POST login') {
    throttle('login ' + who, 10);
    const u = username(body.username); throttle('user ' + u, 20);
    const auth = await account(u).auth(), given = await hashPassphrase(String(body.passphrase ?? '').slice(0, 200), auth?.salt ?? 'nobody');
    need(auth && same(given, auth.hash), 'The username or passphrase is not right.', 401);
    tries.delete('login ' + who); tries.delete('user ' + u);
    return signedIn(u);
  }
  if (route === 'POST logout') return signedOut();

  need(user, 'Sign in to continue.', 401);
  const mine = account(user!);
  const save = async (list: Profile[]) => {
    const have = new Set((await mine.list()).map(c => c.id));
    need(have.size + list.filter(p => !have.has(p.id)).length <= MAX_CHARTS, `An account holds up to ${MAX_CHARTS} charts.`);
    if (list.length) await mine.save(list);
  };
  switch (route) {
    case 'GET charts': return NextResponse.json(await mine.list());
    case 'POST charts': { const p = await profile(body); await save([p]); return NextResponse.json(p); }
    case 'DELETE charts': { const id = url.searchParams.get('id') ?? ''; need(/^[0-9a-f-]{36}$/.test(id), 'Chart not found.', 404); await mine.remove(id); return NextResponse.json({ ok: true }); }
    case 'POST restore': {
      need(Array.isArray(body.charts) && body.charts.length <= MAX_CHARTS, 'That is not a backup file from this app.');
      const byId = new Map<string, Profile>();
      for (const c of body.charts) { const p = await profile(c ?? {}); byId.set(p.id, p); }
      await save([...byId.values()]);
      return NextResponse.json({ restored: byId.size });
    }
    case 'DELETE account': await mine.destroy(); return signedOut();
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
