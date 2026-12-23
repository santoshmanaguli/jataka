'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Chart, Day } from '@/lib/astro/chart';
import type { Koota } from '@/lib/astro/match';
import { MASAS, NAKSHATRAS, RITUS, SAMVATSARAS, SIGNS, VARAS, YOGAS } from '@/lib/astro/constants';
import type { Profile } from '@/lib/types';
import ChartView from './ChartView';
import Kundli from './Kundli';
import { clearDevice, cloud, device } from './backend';
import { DEFAULT_PREFS, api, saveFile, birthDay, birthTime, clock, dayClock, today } from './lib';
import type { Prefs } from './lib';

type Place = { name: string; lat: number; lon: number; tz: string };
const read = <T,>(k: string, d: T): T => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) ?? '{}') }; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

export default function App() {
  const [who, setWho] = useState<{ user: string | null; accounts: boolean } | null>(null);
  const [charts, setCharts] = useState<Profile[] | null>(null), [route, setRoute] = useState<string[]>([]), [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS), [err, setErr] = useState('');
  const shelf = who?.user ? cloud : device;
  useEffect(() => {
    setPrefs(read('jataka-prefs', DEFAULT_PREFS));
    const hash = () => { setRoute((location.hash.match(/^#([a-z]+)(?:-([0-9a-f-]{36}))?(?:-(\d))?$/) ?? []).slice(1)); window.scrollTo(0, 0); };
    const out = () => setWho(w => ({ accounts: w?.accounts ?? true, user: null }));
    hash(); addEventListener('hashchange', hash); addEventListener('signed-out', out);
    // Without a connection to accounts, the app still works with the charts on this device.
    api<{ user: string | null; accounts: boolean }>('session').then(setWho, () => setWho({ user: null, accounts: false }));
    return () => { removeEventListener('hashchange', hash); removeEventListener('signed-out', out); };
  }, []);
  const load = useCallback(() => { if (!who) return; setErr(''); shelf.list().then(l => setCharts(l.sort((a, b) => a.name.localeCompare(b.name))), e => setErr(e.message)); }, [who, shelf]);
  useEffect(() => { setCharts(null); load(); }, [load]);
  const go = (h: string) => { location.hash = h || 'charts'; };
  const save = async (p: Partial<Profile>) => { const s = await shelf.save(p); setCharts(c => [...(c ?? []).filter(x => x.id !== s.id), s].sort((a, b) => a.name.localeCompare(b.name))); return s; };

  const [page, id, tab] = route, current = charts?.find(c => c.id === id);
  return <div className="shell">
    <header className="bar"><a className="brand" href="#charts">Jataka</a>
      <nav aria-label="Main">{[['charts', 'Charts'], ['match', 'Match'], ['day', 'Panchanga'], ['options', 'Settings']].map(([h, t]) => <a key={h} href={'#' + h} aria-current={(page ?? 'charts') === h || (h === 'charts' && ['c', 'new', 'edit'].includes(page)) ? 'page' : undefined}>{t}</a>)}</nav></header>
    <main>
      {err && <p className="error" role="alert">{err} <button className="link" onClick={load}>Try again</button></p>}
      {page === 'day' ? <DayView prefs={prefs} />
        : !charts || !who ? !err && <p className="quiet">Opening…</p>
        : page === 'new' ? <><header className="page-head"><h1>Add a chart</h1></header><Editor onSave={async p => { const s = await save(p); go('c-' + s.id); }} onCancel={() => go('')} /></>
        : page === 'edit' && current ? <><header className="page-head"><h1>Edit details</h1></header><Editor key={id} p={current} onSave={async p => { await save(p); go('c-' + id); }} onCancel={() => go('c-' + id)} onDelete={async () => { await shelf.remove(id); setCharts(charts.filter(c => c.id !== id)); go(''); }} /></>
        : page === 'c' && current ? <ChartView key={id} p={current} prefs={prefs} tab={Number(tab) || 0} go={t => go(`c-${id}-${t}`)} onEdit={() => go('edit-' + id)} onSave={async p => { await save(p); }} />
        : page === 'match' ? <Match charts={charts} prefs={prefs} />
        : page === 'options' ? <Settings prefs={prefs} set={p => { setPrefs(p); write('jataka-prefs', p); }} charts={charts} reload={load} who={who} setUser={user => setWho({ accounts: true, user })} restore={shelf.restore} />
        : page === 'c' || page === 'edit' ? <p>This chart isn’t saved here. <a href="#charts">See all charts</a></p>
        : charts.length ? <List charts={charts} user={who.user} /> : <Welcome prefs={prefs} onSave={async p => { const s = await save(p); go('c-' + s.id); }} />}
    </main>
    <footer><a href="/ai">Jataka for AI</a><a href="https://github.com/santoshmanaguli/jataka">Source code</a><span>Calculated with Swiss Ephemeris</span></footer></div>;
}

function Welcome({ prefs, onSave }: { prefs: Prefs; onSave: (p: Partial<Profile>) => Promise<void> }) {
  const [sky, setSky] = useState<Chart | null>(null);
  useEffect(() => { const [date, time] = new Date().toISOString().split('T'); api<Chart>('chart', { birth: { date, time: time.slice(0, 5), tz: 'UTC', lat: 23.1765, lon: 75.7885 }, settings: prefs }).then(setSky, () => {}); }, [prefs]);
  return <div className="welcome"><div><h1>Your full kundli, ready for any AI</h1><p>Enter the birth details to see every chart, dasha and yoga. Then ask ChatGPT, Claude or Gemini about it.</p><Editor onSave={onSave} brief /></div>
    <aside>{sky && <><Kundli {...sky.vargas[1]} style={prefs.style} title="Now" sub="over Ujjain" degs={sky.planets.map(p => p.deg)} lagnaDeg={sky.lagna.deg} retro={sky.planets.map(p => p.retro)} /><p className="quiet">The sky at this moment, seen from Ujjain.</p></>}</aside></div>;
}

function List({ charts, user }: { charts: Profile[]; user: string | null }) {
  const [q, setQ] = useState(''), [group, setGroup] = useState('');
  const groups = [...new Set(charts.map(c => c.group).filter(Boolean))].sort();
  const shown = charts.filter(c => (!group || c.group === group) && (c.name + ' ' + c.place + ' ' + c.group + ' ' + (c.summary ? NAKSHATRAS[c.summary.nak] + ' ' + SIGNS[c.summary.moon] : '')).toLowerCase().includes(q.trim().toLowerCase()));
  return <><header className="page-head"><h1>Charts</h1><a className="button primary" href="#new">Add a chart</a></header>
    <div className="row filters"><input type="search" aria-label="Search charts" placeholder="Search name, place, nakshatra" value={q} onChange={e => setQ(e.target.value)} />
      {groups.length > 0 && <select aria-label="Group" value={group} onChange={e => setGroup(e.target.value)}><option value="">All groups</option>{groups.map(g => <option key={g}>{g}</option>)}</select>}</div>
    <ul className="ledger">{shown.map(c => <li key={c.id}><a href={'#c-' + c.id}><span className="l-name">{c.name}{c.group && <small>{c.group}</small>}</span>
      <span>{c.summary && <>{NAKSHATRAS[c.summary.nak]} {c.summary.pada}<small>{SIGNS[c.summary.moon]} rashi, {SIGNS[c.summary.lagna]} lagna</small></>}</span><span>{birthDay(c.date)}, {birthTime(c.time)}<small>{c.place}</small></span></a></li>)}</ul>
    {!shown.length && <p className="quiet">No chart matches that search.</p>}
    <p className="quiet after">{user ? `Saved in your account, ${user}.` : <>Saved in this browser only. <a href="#options">Back up or sync</a></>}</p></>;
}

function PlaceField({ value, onPick, onText }: { value: string; onPick: (p: Place) => void; onText?: (t: string) => void }) {
  const [q, setQ] = useState(value), [list, setList] = useState<Place[]>([]), [msg, setMsg] = useState(''), typed = useRef(false);
  useEffect(() => {
    if (!typed.current || q.trim().length < 2) { setList([]); return; }
    const t = setTimeout(() => api<Place[]>('places?q=' + encodeURIComponent(q)).then(r => { if (!typed.current) return; setList(r); setMsg(r.length ? '' : 'No place found. Try the older or nearby town name, or enter coordinates.'); }, e => setMsg(e.message)), 350);
    return () => clearTimeout(t);
  }, [q]);
  return <div className="field place"><label>Place<input value={q} onChange={e => { typed.current = true; setQ(e.target.value); onText?.(e.target.value); }} placeholder="Type a town, then choose it" autoComplete="off" /></label>
    {list.length > 0 && <ul>{list.map((p, i) => <li key={i}><button type="button" onClick={() => { typed.current = false; setQ(p.name); setList([]); setMsg(''); onPick(p); }}>{p.name}<small>{p.lat.toFixed(2)}, {p.lon.toFixed(2)}</small></button></li>)}</ul>}
    {msg && <p className="quiet" role="status">{msg}</p>}</div>;
}

function Editor({ p, onSave, onCancel, onDelete, brief }: { p?: Profile; brief?: boolean; onSave: (p: Partial<Profile>) => Promise<void>; onCancel?: () => void; onDelete?: () => Promise<void> }) {
  const [f, setF] = useState<Record<string, any>>(p ?? { name: '', gender: '', date: '', time: '', place: '', lat: '', lon: '', tz: 'Asia/Kolkata', offset: null, group: '', notes: '' });
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), dialog = useRef<HTMLDialogElement>(null);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); try { await fn(); } catch (x) { setErr((x as Error).message); setBusy(false); } };
  const zones = useMemo(() => { try { return Intl.supportedValuesOf('timeZone'); } catch { return []; } }, []);
  return <>
    <form className="editor" onSubmit={e => { e.preventDefault(); if (f.lat === '' || f.lon === '') return setErr('Choose the place from the list, or enter its coordinates.'); run(() => onSave(f)); }}>
      <label className="field">Name<input value={f.name} onChange={set('name')} required maxLength={80} autoComplete="off" /></label>
      <label className="field">Gender<select value={f.gender} onChange={set('gender')}><option value="">Not given</option><option value="male">Male</option><option value="female">Female</option></select></label>
      <label className="field">Birth date<input type="date" value={f.date} onChange={set('date')} required min="1600-01-01" max="2399-12-31" /></label>
      <label className="field">Birth time, with seconds if known<input type="time" step="1" value={f.time} onChange={set('time')} required /></label>
      <PlaceField value={f.place} onText={t => setF(x => ({ ...x, place: t }))} onPick={q => setF(x => ({ ...x, place: q.name, lat: q.lat, lon: q.lon, tz: q.tz || x.tz }))} />
      <details className="more" open={!!p}><summary>Coordinates and time zone</summary><div>
        <label className="field">Latitude<input type="number" step="any" min="-66" max="66" value={f.lat} onChange={set('lat')} placeholder="16.8167" /></label>
        <label className="field">Longitude<input type="number" step="any" min="-180" max="180" value={f.lon} onChange={set('lon')} placeholder="75.7" /></label>
        <label className="field">Time zone<input list="zones" value={f.tz} onChange={set('tz')} required /><datalist id="zones">{zones.map(z => <option key={z} value={z} />)}</datalist></label>
        <label className="field">UTC offset in hours, only to override<input type="number" step="any" min="-15" max="15" value={f.offset ?? ''} onChange={e => setF({ ...f, offset: e.target.value === '' ? null : e.target.value })} placeholder="From time zone" /></label>
      </div></details>
      {!brief && <label className="field">Group<input value={f.group} onChange={set('group')} maxLength={40} placeholder="Family, friends" /></label>}
      {err && <p className="error" role="alert">{err}</p>}
      <div className="row"><button className="primary" disabled={busy}>{busy ? 'Saving…' : brief ? 'Show my kundli' : 'Save chart'}</button>{onCancel && <button type="button" onClick={onCancel}>Cancel</button>}{onDelete && <button type="button" className="danger" onClick={() => dialog.current?.showModal()}>Delete chart</button>}</div>
    </form>
    {onDelete && <dialog ref={dialog} aria-labelledby="del"><h2 id="del">Delete {p!.name}?</h2><p>The birth details and notes will be removed. This can’t be undone unless you have a backup.</p><div className="row"><button className="danger" onClick={() => { dialog.current?.close(); run(onDelete); }}>Delete chart</button><button onClick={() => dialog.current?.close()}>Keep it</button></div></dialog>}</>;
}

type MatchResult = { kootas: Koota[]; total: number; bride: { mangal: { present: boolean; relief: string[] } }; groom: { mangal: { present: boolean; relief: string[] } } };
function Match({ charts, prefs }: { charts: Profile[]; prefs: Prefs }) {
  const [b, setB] = useState(''), [g, setG] = useState(''), [r, setR] = useState<MatchResult | null>(null), [err, setErr] = useState('');
  useEffect(() => { setR(null); setErr(''); const x = charts.find(c => c.id === b), y = charts.find(c => c.id === g); if (!x || !y) return; let live = true;
    api<MatchResult>('match', { bride: x, groom: y, settings: prefs }).then(v => live && setR(v), e => live && setErr(e.message)); return () => { live = false; }; }, [b, g, charts, prefs]);
  const pick = (label: string, v: string, set: (s: string) => void, gender: string) => <label className="field">{label}<select value={v} onChange={e => set(e.target.value)}><option value="">Choose a chart</option>{charts.filter(c => !c.gender || c.gender === gender).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>;
  const mars = (m: { present: boolean; relief: string[] }) => !m.present ? 'No Mangal dosha' : m.relief.length ? 'Mangal dosha, reduced' : 'Mangal dosha';
  return <><header className="page-head"><h1>Ashtakoota match</h1></header>
    <div className="two">{pick('Bride', b, setB, 'female')}{pick('Groom', g, setG, 'male')}</div>
    {err && <p className="error" role="alert">{err}</p>}
    {charts.length < 2 && <p className="quiet">Save two charts to compare them.</p>}
    {r && <><p className="score"><b>{r.total}</b> of 36 <span>{r.total >= 25 ? 'Very good by guna count' : r.total >= 18 ? 'Acceptable by guna count' : 'Below the usual minimum of 18'}</span></p>
      <div className="scroll"><table><thead><tr><th>Koota</th><th>Bride</th><th>Groom</th><th>Points</th></tr></thead><tbody>{r.kootas.map(k => <tr key={k.name}><th scope="row">{k.name} <small>{k.about}</small></th><td>{k.bride}</td><td>{k.groom}</td><td className={k.score === 0 ? 'bad' : k.score === k.max ? 'good' : ''}>{k.score} of {k.max}{k.note && <small> {k.note}</small>}</td></tr>)}</tbody></table></div>
      <p>Bride: {mars(r.bride.mangal)}. Groom: {mars(r.groom.mangal)}.</p>
      <p className="quiet">Guna count uses only the two Moons. A full match also weighs the 7th house, Navamsha, dashas and the people themselves. Vashya and Gana tables vary slightly between traditions.</p></>}</>;
}

function DayView({ prefs }: { prefs: Prefs }) {
  const [place, setPlace] = useState<Place>({ name: 'Pune, Maharashtra, India', lat: 18.5204, lon: 73.8567, tz: 'Asia/Kolkata' }), [date, setDate] = useState(today()), [d, setD] = useState<Day | null>(null), [err, setErr] = useState(''), [ready, setReady] = useState(false);
  useEffect(() => { setPlace(p => read('jataka-place', p)); setReady(true); }, []);
  useEffect(() => { if (!ready || !date) return; let live = true; setErr(''); api<Day>('day', { ...place, date, settings: prefs }).then(x => live && setD(x), e => live && setErr(e.message)); return () => { live = false; }; }, [ready, place, date, prefs]);
  const tz = place.tz, span = ([a, b]: number[]) => `${clock(a, tz)} to ${clock(b, tz)}`, now = Date.now() / 86400000 + 2440587.5;
  const until = (x: number | null) => x && <small>until {dayClock(x, tz)}</small>;
  return <><header className="page-head"><h1>Panchanga</h1></header>
    <div className="two"><label className="field">Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label><PlaceField key={place.name} value={place.name} onPick={p => { setPlace(p); write('jataka-place', p); }} /></div>
    {err && <p className="error" role="alert">{err}</p>}
    {d && <><dl className="facts">
      {([['Vara', VARAS[d.vara]], ['Tithi', <>{d.tithi.paksha} {d.tithi.name}{until(d.tithi.end)}</>], ['Nakshatra', <>{NAKSHATRAS[d.nakshatra.index]}{until(d.nakshatra.end)}</>], ['Yoga', <>{YOGAS[d.yoga.index]}{until(d.yoga.end)}</>], ['Karana', <>{d.karana.name}{until(d.karana.end)}</>],
        ['Masa', <>{d.month.adhika ? 'Adhika ' : ''}{MASAS[d.month.index]}<small>amanta</small></>], ['Samvatsara', <>{SAMVATSARAS[d.samvatsara]}<small>Shaka {d.shaka}</small></>], ['Ritu', <>{RITUS[d.ritu]}<small>{d.ayana}</small></>],
        ...(d.day ? [['Sun', <>{clock(d.day.rise, tz)}<small>sets {clock(d.day.set, tz)}</small></>]] : [])] as [string, React.ReactNode][]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {d.kalas && <><h2>Times of the day</h2><dl className="facts">{([['Rahu kala', d.kalas.rahu, 'bad'], ['Yamaganda', d.kalas.yama, 'bad'], ['Gulika kala', d.kalas.gulika, 'bad'], ['Abhijit', d.kalas.abhijit, 'good'], ['Next Brahma muhurta', d.kalas.brahma, 'good']] as [string, number[], string][]).map(([k, v, c]) => <div key={k}><dt>{k}</dt><dd className={c}>{span(v)}</dd></div>)}</dl>
        <h2>Choghadiya</h2><div className="two">{[false, true].map(n => <div key={String(n)}><h3>{n ? 'Night' : 'Day'}</h3><ul className="chog">{d.kalas!.choghadiya.filter(c => c.night === n).map((c, i) => <li key={i} className={c.start <= now && now < c.end ? 'active' : ''}><span className={['bad', '', 'good'][c.good]}>{c.name}</span><span>{span([c.start, c.end])}</span></li>)}</ul></div>)}</div></>}
      <p className="quiet">Tithi, nakshatra, yoga and karana are those at sunrise. Abhijit is traditionally avoided on Wednesday.</p></>}</>;
}

function Settings({ prefs, set, charts, reload, who, setUser, restore: put }: { prefs: Prefs; set: (p: Prefs) => void; charts: Profile[]; reload: () => void; who: { user: string | null; accounts: boolean }; setUser: (u: string | null) => void; restore: (charts: unknown) => Promise<{ restored: number }> }) {
  const [msg, setMsg] = useState('');
  const backup = async () => { try { await saveFile(`jataka-backup-${today()}.json`, JSON.stringify({ app: 'jataka', saved: new Date().toISOString(), charts }, null, 1)); setMsg('Backup saved. The file is not encrypted, so keep it somewhere private.'); } catch { setMsg('The backup was not saved.'); } };
  const restore = async (f?: File) => { if (!f) return; setMsg('Restoring…'); try { const j = JSON.parse(await f.text()); const r = await put(j.charts); setMsg(`${r.restored} charts restored`); reload(); } catch (e) { setMsg(e instanceof SyntaxError ? 'That is not a backup file from this app.' : (e as Error).message); } };
  return <><header className="page-head"><h1>Settings</h1></header>
    <div className="editor">
      <label className="field">Chart style<select value={prefs.style} onChange={e => set({ ...prefs, style: e.target.value as Prefs['style'] })}><option value="south">South Indian</option><option value="north">North Indian</option></select></label>
      <label className="field">Ayanamsa<select value={prefs.ayanamsa} onChange={e => set({ ...prefs, ayanamsa: e.target.value as Prefs['ayanamsa'] })}><option value="lahiri">Lahiri (Chitrapaksha)</option><option value="pushya">Pushya-paksha</option><option value="kp">Krishnamurti</option><option value="raman">B. V. Raman</option></select></label>
      <label className="field">Rahu and Ketu<select value={prefs.node} onChange={e => set({ ...prefs, node: e.target.value as Prefs['node'] })}><option value="mean">Mean nodes</option><option value="true">True nodes</option></select></label></div>
    <h2>Backup</h2><p>Download every chart as one file now and then. You can restore it here at any time; charts with the same identity are replaced.</p>
    <div className="row"><button onClick={backup} disabled={!charts.length}>Download backup</button><label className="button">Restore from backup<input type="file" accept="application/json,.json" className="sr" onChange={e => { restore(e.target.files?.[0]); e.target.value = ''; }} /></label></div><p role="status" className="quiet">{msg}</p>
    {who.accounts && <Account user={who.user} setUser={setUser} reload={reload} />}</>;
}

function Account({ user, setUser, reload }: { user: string | null; setUser: (u: string | null) => void; reload: () => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login'), [name, setName] = useState(''), [pass, setPass] = useState(''), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [here, setHere] = useState<Profile[]>([]), [busy, setBusy] = useState(false), dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { device.list().then(setHere); }, [user]);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); setMsg(''); try { await fn(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  if (user) return <><h2>Account</h2><p>Signed in as <b>{user}</b>. Your charts are encrypted and open on any device where you sign in.</p>
    {here.length > 0 && <p><button disabled={busy} onClick={() => run(async () => { const r = await cloud.restore(here); clearDevice(); setHere([]); setMsg(`${r.restored} charts moved to your account`); reload(); })}>Move {here.length} {here.length === 1 ? 'chart' : 'charts'} from this browser to your account</button></p>}
    <div className="row"><button onClick={() => run(async () => { await api('logout', {}); setUser(null); })}>Sign out</button><button className="danger" onClick={() => dialog.current?.showModal()}>Delete account</button></div>
    {err && <p className="error" role="alert">{err}</p>}<p role="status" className="quiet">{msg}</p>
    <dialog ref={dialog} aria-labelledby="dela"><h2 id="dela">Delete your account?</h2><p>Every chart and note in it is removed. This can’t be undone unless you have a backup.</p><div className="row"><button className="danger" onClick={() => { dialog.current?.close(); run(async () => { await api('account', undefined, 'DELETE'); setUser(null); }); }}>Delete account</button><button onClick={() => dialog.current?.close()}>Keep it</button></div></dialog></>;
  return <><h2>{mode === 'login' ? 'Sign in to sync' : 'Create an account'}</h2><p>An account keeps your charts together across your phone and computer. No email needed.</p>
    <form className="editor" onSubmit={e => { e.preventDefault(); run(async () => { const r = await api<{ user: string }>(mode, { username: name, passphrase: pass }); setUser(r.user); }); }}>
      <label className="field">Username<input name="username" value={name} onChange={e => setName(e.target.value)} required minLength={3} maxLength={30} autoComplete="username" autoCapitalize="off" spellCheck={false} /></label>
      <label className="field">Passphrase<input name="password" type="password" value={pass} onChange={e => setPass(e.target.value)} required minLength={mode === 'signup' ? 10 : 1} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></label>
      {mode === 'signup' && <p className="quiet error-row">At least 10 characters. There is no reset by email, so keep it in a password manager.</p>}
      {err && <p className="error" role="alert">{err}</p>}
      <div className="row"><button className="primary" disabled={busy}>{busy ? 'Checking…' : mode === 'login' ? 'Sign in' : 'Create account'}</button><button type="button" className="link" onClick={() => { setErr(''); setMode(mode === 'login' ? 'signup' : 'login'); }}>{mode === 'login' ? 'Create an account' : 'I already have an account'}</button></div></form></>;
}
