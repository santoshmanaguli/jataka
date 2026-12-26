import { NextRequest, NextResponse } from 'next/server';
import { computeChart, computeDay, computeTransits } from '@/lib/astro/chart';
import { ashtakoota } from '@/lib/astro/match';
import { garbha } from '@/lib/astro/garbha';
import { caller, fairUse, originOf } from '@/lib/agent';
import { SESSION_DAYS, backupKeyUser, counter, hashBackupKey, newBackupKey, hashPassphrase, hashRecovery, newRecovery, newSession, readSession, salt, same } from '@/lib/crypto';
import { Fail, birth, need, profile, settings, text } from '@/lib/input';
import { findPlaces } from '@/lib/places';
import { backupRow } from '@/lib/backup';
import { chartReport } from '@/lib/report';
import { MAX_CHARTS, account, attempt, databaseWorks, forgive, storage } from '@/lib/store';
import { choosePassphrase } from '@/lib/passphrase';
import type { Auth, Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';
const COOKIE = process.env.VERCEL ? '__Host-jataka' : 'jataka';

// Limits guessing. The counters live in the database, so they hold across every server.
async function limit(what: string, max: number) {
  need((await attempt(counter(what))) <= max, 'Too many attempts. Wait 15 minutes and try again.', 429);
}
function signedIn(user: string, auth: Auth, extra: object = {}) {
  const res = NextResponse.json({ user, ...extra });
  res.cookies.set(COOKIE, newSession(user, auth), { httpOnly: true, secure: !!process.env.VERCEL, sameSite: 'strict', path: '/', maxAge: SESSION_DAYS * 86400 });
  return res;
}
function signedOut() {
  const res = NextResponse.json({ user: null });
  res.cookies.set(COOKIE, '', { httpOnly: true, secure: !!process.env.VERCEL, sameSite: 'strict', path: '/', maxAge: 0 });
  return res;
}
const username = (v: unknown) => { const u = text(v, 40).toLowerCase(); need(/^[a-z0-9][a-z0-9._-]{2,29}$/.test(u), 'Usernames have 3 to 30 letters, digits, dots, dashes or underscores.'); return u; };

async function signedInAs(req: NextRequest) {
  const session = storage() ? readSession(req.cookies.get(COOKIE)?.value) : null;
  if (!session) return null;
  const mine = account(session.user), auth = await mine.auth();
  return auth && session.matches(auth) ? { user: session.user, auth, mine } : null;
}

async function handle(req: NextRequest, path: string) {
  const url = req.nextUrl, route = `${req.method} ${path}`, who = caller(req.headers);
  if (req.method !== 'GET') {
    const origin = req.headers.get('origin');
    need(origin && new URL(origin).host === req.headers.get('host'), 'Request blocked.', 403);
    need(Number(req.headers.get('content-length') ?? 0) < 4_000_000, 'That file is too large.', 413);
  }
  const body: Record<string, any> = req.method === 'POST' ? await req.json().catch(() => ({})) : {};

  switch (route) {
    case 'GET health': {
      const c = await computeChart({ date: '1947-08-15', time: '00:00', tz: 'Asia/Kolkata', lat: 28.6139, lon: 77.209 });
      return NextResponse.json({ calculations: c.lagna.sign === 1 && c.planets[1].nak === 7, places: (await findPlaces('Sringeri')).length > 0, accounts: storage() ?? 'off', saving: await databaseWorks(), encryption: process.env.APP_SECRET ? 'on' : 'off' });
    }
    case 'GET session': return NextResponse.json({ user: (await signedInAs(req))?.user ?? null, accounts: !!storage() });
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
    case 'POST garbha': {
      fairUse(who);
      const b = birth(body.moment ?? {}), s = settings(body.settings), spread = Number(body.spread ?? 0), c = await computeChart(b, s);
      need(spread >= 0 && spread <= 15, 'The uncertainty must be between 0 and 15 days.');
      return NextResponse.json({ chart: c, garbha: await garbha(c.jd - spread, c.jd + spread, b.lat, b.lon, s) });
    }
    case 'POST report': {
      fairUse(who);
      const b = birth(body.birth ?? {}), s = settings(body.settings), c = await computeChart(b, s);
      return NextResponse.json({ text: chartReport(b, c, await computeTransits(Date.now() / 86400000 + 2440587.5, s), { place: text(body.birth?.place, 120) || 'the given coordinates' }, originOf(req)) });
    }
  }

  need(storage(), 'Accounts are not switched on yet. Your charts are saved on this device.', 503);
  const secret = (v: unknown) => String(v ?? '').slice(0, 200);
  if (route === 'POST signup') {
    await limit('signup ' + who, 10);
    const u = username(body.username), pass = await choosePassphrase(body.passphrase, u), code = newRecovery(), s = salt();
    const auth: Auth = { salt: s, hash: await hashPassphrase(pass, s), recovery: hashRecovery(code), backup: null };
    need(await account(u).create(auth), 'That username is taken. Choose another.', 409);
    return signedIn(u, auth, { recovery: code });
  }
  if (route === 'POST login') {
    const u = username(body.username), pair = `login ${who} ${u}`;
    await limit('login ' + who, 30); await limit(pair, 8); await limit('login to ' + u, 60);
    // The same slow work is done for unknown usernames, so timing does not reveal who has an account.
    const auth = await account(u).auth(), given = await hashPassphrase(secret(body.passphrase), auth?.salt ?? 'nobody');
    need(auth && same(given, auth.hash), 'The username or passphrase is not right.', 403);
    await forgive(counter(pair));
    return signedIn(u, auth!);
  }
  if (route === 'POST reset') {
    const u = username(body.username);
    await limit('reset ' + who, 10); await limit('reset of ' + u, 20);
    const mine = account(u), auth = await mine.auth(), pass = await choosePassphrase(body.passphrase, u), s = salt(), hash = await hashPassphrase(pass, s);
    need(auth?.recovery && same(hashRecovery(secret(body.code)), auth.recovery), 'The username or recovery code is not right.', 403);
    const code = newRecovery(), next: Auth = { salt: s, hash, recovery: hashRecovery(code), backup: null }; // a code works once, and a reset also cuts off the backup key
    need(await mine.change(auth!, next), 'This account was just changed. Try again.', 409);
    return signedIn(u, next, { recovery: code });
  }
  if (route === 'POST logout') return signedOut();
  if (route === 'GET backup') {
    // Read-only, for the person's own Google Sheet. The key travels in a header, so it never lands in an access log.
    const k = (req.headers.get('authorization') ?? '').replace(/^Bearer /, ''), u = backupKeyUser(k), mine = u && /^[a-z0-9][a-z0-9._-]{2,29}$/.test(u) ? account(u) : null;
    await limit('backup ' + (mine ? u : who), 60);
    const auth = await mine?.auth();
    need(auth?.backup && same(hashBackupKey(k), auth.backup), 'This backup key is no longer valid. Make a new one in Jataka, on the Account page.', 403);
    const charts = await mine!.list();
    await mine!.copied(true);
    return NextResponse.json({ charts: charts.map(backupRow) });
  }

  const me = await signedInAs(req);
  need(me, 'Sign in to continue.', 401);
  const { user, auth, mine } = me!;
  // Anything that could lock the owner out asks for the passphrase again.
  const confirm = async () => {
    await limit('confirm ' + user, 10);
    need(same(await hashPassphrase(secret(body.current), auth.salt), auth.hash), 'Your current passphrase is not right.', 403);
  };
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
    case 'POST passphrase': {
      await confirm();
      const pass = await choosePassphrase(body.passphrase, user), sl = salt(), next: Auth = { ...auth, salt: sl, hash: await hashPassphrase(pass, sl) };
      need(await mine.change(auth, next), 'This account was just changed. Try again.', 409);
      return signedIn(user, next);
    }
    case 'POST recovery': {
      await confirm();
      const code = newRecovery();
      need(await mine.change(auth, { ...auth, recovery: hashRecovery(code) }), 'This account was just changed. Try again.', 409);
      return NextResponse.json({ recovery: code });
    }
    case 'GET account': return NextResponse.json({ recovery: !!auth.recovery, backup: auth.backup ? { last: await mine.copied() } : null });
    case 'POST backup': {
      if (body.off === true) { need(await mine.change(auth, { ...auth, backup: null }), 'This account was just changed. Try again.', 409); return NextResponse.json({ key: null }); }
      await confirm();
      const k = newBackupKey(user);
      need(await mine.change(auth, { ...auth, backup: hashBackupKey(k) }), 'This account was just changed. Try again.', 409);
      return NextResponse.json({ key: k });
    }
    case 'POST close': await confirm(); await mine.destroy(); return signedOut();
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
