'use client';
import { useEffect, useMemo, useState } from 'react';
import type { Chart, Transits } from '@/lib/astro/chart';
import { GRAHAS, GRAHAS_EN, GRAHA_ABBR, MASAS, NAKSHATRAS, RITUS, SAMVATSARAS, SIGNS, SIGNS_EN, SIGN_LORD, VARAS, VIM_LORDS, YOGAS, houseFrom } from '@/lib/astro/constants';
import { YOGINIS, YOGINI_LORDS, msToJd, vimSub, vimshottari, yogini, yoginiSub } from '@/lib/astro/dashas';
import type { Period } from '@/lib/astro/dashas';
import { VARGAS } from '@/lib/astro/vargas';
import type { Profile } from '@/lib/types';
import AskAI from './AskAI';
import Kundli from './Kundli';
import Loader from './Loader';
import Sky from './Sky';
import { api, birthDay, birthTime, clock, day, dayClock, dms, today } from './lib';
import type { Prefs } from './lib';

export const TABS = ['Overview', 'Divisional charts', 'Dasha', 'Strength', 'Yogas and doshas', 'Transits', 'Jaimini', 'Birth panchanga', 'Notes', 'Ask AI'] as const;
const ORDER_OF_TABS = [0, 9, 1, 2, 3, 4, 5, 6, 7, 8];
export default function ChartView({ p, prefs, tab, go, onEdit, onSave }: { p: Profile; prefs: Prefs; tab: number; go: (t: number) => void; onEdit: () => void; onSave: (p: Profile) => Promise<void> }) {
  const [c, setC] = useState<Chart | null>(null), [err, setErr] = useState('');
  useEffect(() => {
    let live = true; setErr('');
    api<Chart>('chart', { birth: p, settings: prefs }).then(x => live && setC(x), e => live && setErr(e.message));
    return () => { live = false; };
  }, [p, prefs.ayanamsa, prefs.node]); // eslint-disable-line
  const now = msToJd(Date.now());
  const running = useMemo(() => { if (!c) return []; const path: Period[] = []; let list = vimshottari(c.planets[1].lon, c.jd); for (let i = 0; i < 3; i++) { const x = list.find(d => d.start <= now && now < d.end); if (!x) break; path.push(x); list = vimSub(x); } return path; }, [c]); // eslint-disable-line
  return <>
    <header className="profile">
      <div className="portrait" aria-hidden="true">{c && <Sky lons={c.planets.map(x => x.lon)} asc={c.lagna.lon} retro={[]} label="" />}</div>
      <div className="p-top"><h1>{p.name}</h1><div className="row"><button onClick={() => go(9)}>Ask AI</button><a className="button" href={'#compare-' + p.id}>Compare</a><button onClick={onEdit}>Edit details</button></div></div>
      <ul className="p-stats">{p.summary && <><li><b>{SIGNS[p.summary.moon]}</b> rashi</li><li><b>{SIGNS[p.summary.lagna]}</b> lagna</li><li><b>{NAKSHATRAS[p.summary.nak]}</b> pada {p.summary.pada}</li></>}</ul>
      <p className="p-bio">{birthDay(p.date)}, {birthTime(p.time)}{p.place && <><br />{p.place}</>}{p.group && <><br /><span>{p.group}</span></>}</p>
    </header>
    <nav className="tabs" aria-label="Chart sections">{ORDER_OF_TABS.map(i => <button key={i} aria-current={i === tab ? 'page' : undefined} onClick={() => go(i)}>{TABS[i]}</button>)}</nav>
    {err && <p className="error" role="alert">{err}</p>}
    {!c && !err && tab !== 9 && <Loader text="Calculating the chart" />}
    {tab === 9 && <div className="tab-body"><AskAI p={p} prefs={prefs} /></div>}
    {c && tab !== 9 && <div className="tab-body">
      {tab === 0 && <Overview c={c} p={p} prefs={prefs} running={running} go={go} />}
      {tab === 1 && <Vargas c={c} prefs={prefs} />}
      {tab === 2 && <Dasha c={c} tz={p.tz} now={now} />}
      {tab === 3 && <Strength c={c} prefs={prefs} />}
      {tab === 4 && <Yogas c={c} tz={p.tz} now={now} />}
      {tab === 5 && <TransitView c={c} prefs={prefs} />}
      {tab === 6 && <Jaimini c={c} prefs={prefs} />}
      {tab === 7 && <BirthPanchanga c={c} tz={p.tz} />}
      {tab === 8 && <Notes p={p} onSave={onSave} />}
    </div>}
  </>;
}

const Facts = ({ rows }: { rows: [string, React.ReactNode][] }) => <dl className="facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
const Table = ({ head, children, label, num }: { head: string[]; children: React.ReactNode; label: string; num?: boolean }) => <div className={`scroll${head.length < 6 ? ' slim' : ''}${num ? ' num' : ''}`} tabIndex={0} role="region" aria-label={label}><table><thead><tr>{head.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
const star = (n: number, pada: number) => `${NAKSHATRAS[n]} ${pada}`;

function Overview({ c, p, prefs, running, go }: { c: Chart; p: Profile; prefs: Prefs; running: Period[]; go: (t: number) => void }) {
  const degs = c.planets.map(x => x.deg), retro = c.planets.map(x => x.retro), b = c.birthStar;
  return <>
    <div className="pair">
      <Kundli {...c.vargas[1]} style={prefs.style} title="Rashi" sub="D1" degs={degs} lagnaDeg={c.lagna.deg} retro={retro} />
      <Kundli {...c.vargas[9]} style={prefs.style} title="Navamsha" sub="D9" retro={retro} />
    </div>
    <div className="birth-sky"><figure><Sky lons={c.planets.map(x => x.lon)} asc={c.lagna.lon} retro={retro} label={`The sky when ${p.name} was born`} /><figcaption>The sky at birth. Grahas above the line had risen.</figcaption></figure><Facts rows={[
      ['Lagna', <>{SIGNS[c.lagna.sign]} {dms(c.lagna.deg)}<small>{star(c.lagna.nak, c.lagna.pada)}, lord {GRAHAS[SIGN_LORD[c.lagna.sign]]}</small></>],
      ['Chandra rashi', <>{SIGNS[b.sign]}<small>{star(b.nak, b.pada)}, lord {GRAHAS[VIM_LORDS[b.nak % 9]]}</small></>],
      ['Running dasha', running.length ? <button className="link" onClick={() => go(2)}>{running.map(x => GRAHAS[x.lord]).join(', ')}<small>until {day(running[running.length - 1].end, p.tz)}</small></button> : 'Beyond 120 years'],
      ['Birth tithi', <>{c.panchanga.tithi.paksha} {c.panchanga.tithi.name}<small>{VARAS[c.panchanga.vara]}</small></>],
    ]} /></div>
    <h2>Grahas</h2>
    <Table label="Graha positions" head={['Graha', 'Rashi', 'Degree', 'Nakshatra', 'House', 'Rules', 'Dignity', 'State', 'Avastha', 'Aspects']}>
      {c.planets.map(x => <tr key={x.g}><th scope="row">{GRAHAS[x.g]}{x.g < 7 && <small> {GRAHAS_EN[x.g]}</small>}</th><td>{SIGNS[x.sign]}</td><td>{dms(x.deg)}</td><td>{star(x.nak, x.pada)} <small>{GRAHAS[x.nakLord]}</small></td><td>{x.house}{x.bhava !== x.house && <small> chalit {x.bhava}</small>}</td><td>{x.rules.join(', ') || '–'}</td>
        <td className={x.dignity === 'Exalted' || x.dignity === 'Own sign' || x.dignity === 'Moolatrikona' ? 'good' : x.dignity === 'Debilitated' ? 'bad' : ''}>{x.dignity ?? '–'}</td>
        <td className="lines">{[x.retro && 'Retrograde', x.combust && 'Combust', x.vargottama && 'Vargottama'].filter(Boolean).join('\n') || '–'}</td><td>{x.avastha}</td><td>{x.aspects.length ? x.aspects.join(', ') : '–'}</td></tr>)}
    </Table>
    <h2>Bhavas</h2>
    <Table label="Bhavas" head={['House', 'Rashi', 'Lord', 'Lord sits in', 'Occupants', 'Aspected by', 'Chalit midpoint', 'Chalit occupants']}>
      {c.chalit.mid.map((m, i) => { const s = (c.lagna.sign + i) % 12, l = SIGN_LORD[s]; const who = (f: (x: Chart['planets'][0]) => boolean) => c.planets.filter(f).map(x => GRAHA_ABBR[x.g]).join(', ') || '–';
        return <tr key={i}><th scope="row">{i + 1}</th><td>{SIGNS[s]}</td><td>{GRAHAS[l]}</td><td>House {c.planets[l].house}</td><td>{who(x => x.house === i + 1)}</td><td>{c.aspectsOnHouse[i].map(g => GRAHA_ABBR[g]).join(', ') || '–'}</td><td>{SIGNS[Math.floor(m / 30)]} {dms(m % 30)}</td><td>{who(x => x.bhava === i + 1)}</td></tr>; })}
    </Table>
    <p className="quiet">Houses are counted by sign from Lagna. Chalit uses Sripati bhavas. Aspects of Rahu and Ketu are left out because traditions differ. Ayanamsa {dms(c.ayanamsa)}.</p>
  </>;
}

function Vargas({ c, prefs }: { c: Chart; prefs: Prefs }) {
  const [big, setBig] = useState(9), v = VARGAS.find(x => x.n === big)!;
  const retro = c.planets.map(x => x.retro);
  return <>
    <div className="varga-focus"><Kundli {...c.vargas[big]} style={prefs.style} title={v.name} sub={`D${big}`} retro={retro} />
      <div><h2>D{big} {v.name}</h2><p>{v.about}</p>
        <Table label={`Positions in D${big}`} head={['Graha', 'Rashi', 'House']}>
          <tr><th scope="row">Lagna</th><td>{SIGNS[c.vargas[big].lagna]}</td><td>1</td></tr>
          {c.vargas[big].signs.map((s, g) => <tr key={g}><th scope="row">{GRAHAS[g]}</th><td>{SIGNS[s]}</td><td>{houseFrom(c.vargas[big].lagna, s)}</td></tr>)}
        </Table></div></div>
    <h2>All divisional charts</h2>
    <div className="varga-grid">{VARGAS.map(x => <button key={x.n} aria-pressed={x.n === big} onClick={() => { setBig(x.n); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Kundli {...c.vargas[x.n]} style={prefs.style} title={x.name} sub={`D${x.n}`} retro={retro} /></button>)}</div>
    <p className="quiet">D2 is the Parashari hora, so only Karka and Simha are used. The higher the division, the more it depends on an exact birth time: a D60 lagna can change within about two minutes.</p>
  </>;
}

const LEVELS = ['Mahadasha', 'Antardasha', 'Pratyantardasha', 'Sukshma', 'Prana'];
function Branch({ d, level, now, tz, birth, sub, name, max }: { d: Period; level: number; now: number; tz: string; birth: number; sub: (p: Period) => Period[]; name: (n: number) => string; max: number }) {
  const active = d.start <= now && now < d.end, [openIt, setOpen] = useState(active && level < 2);
  const show = level >= 3 ? dayClock : day, inner = <><span className="d-name">{name(d.lord)}</span><span className="d-date">{show(Math.max(d.start, birth), tz)} to {show(d.end, tz)}</span>{active && <span className="now">now</span>}</>;
  return <li className={active ? 'active' : ''}>
    {level < max - 1 ? <button aria-expanded={openIt} onClick={() => setOpen(!openIt)}>{inner}</button> : <div className="leaf">{inner}</div>}
    {openIt && <ul aria-label={LEVELS[level + 1]}>{sub(d).filter(x => x.end > birth).map((x, i) => <Branch key={i} d={x} level={level + 1} {...{ now, tz, birth, sub, name, max }} />)}</ul>}
  </li>;
}
function Dasha({ c, tz, now }: { c: Chart; tz: string; now: number }) {
  const [kind, setKind] = useState<'v' | 'y'>('v'), moon = c.planets[1].lon;
  const list = kind === 'v' ? vimshottari(moon, c.jd) : yogini(moon, c.jd);
  return <>
    <div className="seg" role="group" aria-label="Dasha system"><button aria-pressed={kind === 'v'} onClick={() => setKind('v')}>Vimshottari</button><button aria-pressed={kind === 'y'} onClick={() => setKind('y')}>Yogini</button></div>
    <p className="quiet">{kind === 'v' ? 'Open a period to go deeper, down to Prana dasha.' : 'Eight yoginis over 36 years, repeating.'} Years of 365.25 days.</p>
    <ul className="dasha" key={kind}>{list.map((d, i) => <Branch key={i} d={d} level={0} now={now} tz={tz} birth={c.jd} sub={kind === 'v' ? vimSub : yoginiSub} name={kind === 'v' ? n => GRAHAS[n] : n => `${YOGINIS[n]} (${GRAHAS[YOGINI_LORDS[n]]})`} max={kind === 'v' ? 5 : 3} />)}</ul>
  </>;
}

function Strength({ c, prefs }: { c: Chart; prefs: Prefs }) {
  const [sel, setSel] = useState(-1), av = c.ashtakavarga, nums = sel < 0 ? av.sav : av.bav[sel];
  const f = (x: number) => x.toFixed(1), max = Math.max(...c.shadbala.map(s => s.ratio), 1.5);
  const REL = ['Great enemy', 'Enemy', 'Neutral', 'Friend', 'Great friend'];
  return <>
    <h2>Shadbala</h2>
    <p className="quiet">Strength against the minimum each graha needs. The upright line marks 100%.</p>
    <ul className="bars">{c.shadbala.map(s => <li key={s.graha}><span>{GRAHAS[s.graha]}</span><span className="track" style={{ '--req': `${100 / max}%` } as React.CSSProperties}><i className={s.ratio >= 1 ? '' : 'low'} style={{ width: `${(s.ratio / max) * 100}%` }} /></span><b>{Math.round(s.ratio * 100)}%</b></li>)}</ul>
    <Table num label="Shadbala components" head={['Graha', 'Sthana', 'Dig', 'Kala', 'Cheshta', 'Naisargika', 'Drik', 'Total', 'Rupas', 'Ishta', 'Kashta']}>
      {c.shadbala.map(s => <tr key={s.graha}><th scope="row">{GRAHAS[s.graha]}</th><td>{f(s.sthana)}</td><td>{f(s.dig)}</td><td>{f(s.kala)}</td><td>{s.graha < 2 ? 'in Kala' : f(s.cheshta)}</td><td>{f(s.naisargika)}</td><td>{f(s.drik)}</td><td>{f(s.total)}</td><td>{s.rupas.toFixed(2)}</td><td>{f(s.ishta)}</td><td>{f(s.kashta)}</td></tr>)}
    </Table>
    <p className="quiet">In shashtiamsas. Schools differ on a few Kala bala steps, so expect small differences from other software. Graha yuddha is not applied.</p>
    <h2>Ashtakavarga</h2>
    <div className="varga-focus"><Kundli {...c.vargas[1]} style={prefs.style} title={sel < 0 ? 'Sarva' : GRAHAS[sel]} sub={`${nums.reduce((a, b) => a + b, 0)} bindus`} numbers={nums} />
      <div><div className="seg wrap" role="group" aria-label="Ashtakavarga of"><button aria-pressed={sel < 0} onClick={() => setSel(-1)}>Sarva</button>{av.bav.map((_, g) => <button key={g} aria-pressed={sel === g} onClick={() => setSel(g)}>{GRAHAS[g]}</button>)}</div>
        <p className="quiet">The number in each rashi is its bindus. In Sarvashtakavarga 28 is average; in a single graha’s chart, 4.</p></div></div>
    <Table num label="Bindus by rashi" head={['Rashi', ...GRAHA_ABBR.slice(0, 7), 'Total']}>{SIGNS.map((s, i) => <tr key={s}><th scope="row">{s} <small>house {houseFrom(c.lagna.sign, i)}</small></th>{av.bav.map((r, g) => <td key={g}>{r[i]}</td>)}<td className={av.sav[i] >= 30 ? 'good' : av.sav[i] < 25 ? 'bad' : ''}><b>{av.sav[i]}</b></td></tr>)}</Table>
    <h2>Vimshopaka bala</h2><p className="quiet">Dignity across the sixteen vargas, out of 20.</p>
    <ul className="bars">{c.vimshopaka.map((v, g) => <li key={g}><span>{GRAHAS[g]}</span><span className="track"><i style={{ width: `${v * 5}%` }} /></span><b>{v.toFixed(1)}</b></li>)}</ul>
    <h2>Panchadha maitri</h2>
    <Table label="Compound friendships" head={['Graha', ...GRAHAS.slice(0, 7)]}>{c.maitri.map((r, a) => <tr key={a}><th scope="row">{GRAHAS[a]}</th>{r.map((v, b) => <td key={b} className={v === null ? '' : v > 0 ? 'good' : v < 0 ? 'bad' : ''}>{v === null ? '–' : REL[v + 2]}</td>)}</tr>)}</Table>
  </>;
}

const KIND = { raja: 'Rise and position', dhana: 'Wealth', chandra: 'From Chandra', surya: 'From Surya', other: 'Other', challenge: 'Needs care' } as const;
function Yogas({ c, tz, now }: { c: Chart; tz: string; now: number }) {
  const m = c.mangal, phase = (f: number) => f === 12 ? 'Sade Sati, rising' : f === 1 ? 'Sade Sati, peak' : f === 2 ? 'Sade Sati, setting' : f === 4 ? 'Dhaiya, 4th' : 'Dhaiya, 8th';
  return <>
    {(Object.keys(KIND) as (keyof typeof KIND)[]).map(k => { const list = c.yogas.filter(y => y.kind === k); return list.length ? <section key={k}><h2>{KIND[k]}</h2><ul className="yogas">{list.map((y, i) => <li key={i}><h3>{y.name}</h3><p>{y.why}</p><p className="quiet">{y.says}</p></li>)}</ul></section> : null; })}
    <p className="quiet">A yoga shows a possibility. Its strength depends on the grahas’ dignity, Shadbala and dasha, so read these with the rest of the chart.</p>
    <h2>Mangal dosha</h2>
    <p><b>{!m.present ? 'Not present from Lagna or Chandra.' : m.relief.length ? 'Present, with reasons that reduce it.' : 'Present.'}</b></p>
    <ul className="plain">{m.refs.map(r => <li key={r.name}>From {r.name}: Mangala in house {r.house}{r.dosha ? ', counts as dosha' : ', no dosha'}</li>)}{m.relief.map(r => <li key={r} className="good">{r}</li>)}</ul>
    <h2>Sade Sati and Dhaiya</h2>
    <Table label="Shani periods" head={['Period', 'Shani in', 'From', 'To']}>{c.shani.map((s, i) => <tr key={i} className={s.start <= now && now < s.end ? 'active' : s.end < now ? 'past' : ''}><th scope="row">{phase(s.from)}{s.start <= now && now < s.end && <span className="now">now</span>}</th><td>{SIGNS[s.sign]}</td><td>{day(s.start, tz)}</td><td>{day(s.end, tz)}</td></tr>)}</Table>
  </>;
}

function TransitView({ c, prefs }: { c: Chart; prefs: Prefs }) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone, [date, setDate] = useState(today()), [t, setT] = useState<Transits | null>(null), [err, setErr] = useState('');
  useEffect(() => { let live = true; const jd = date === today() ? msToJd(Date.now()) : msToJd(Date.parse(date + 'T12:00:00')); if (Number.isNaN(jd)) return; setErr('');
    api<Transits>('transits', { jd, settings: prefs }).then(x => live && setT(x), e => live && setErr(e.message)); return () => { live = false; }; }, [date, prefs.ayanamsa, prefs.node]); // eslint-disable-line
  return <>
    <label className="inline">Transits on <input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
    {err && <p className="error" role="alert">{err}</p>}
    {!t && !err && <Loader text="Calculating the transits" />}
    {t && <><div className="pair"><Kundli lagna={c.lagna.sign} signs={t.planets.map(p => p.sign)} style={prefs.style} title="Gochara" sub="from birth Lagna" degs={t.planets.map(p => p.deg)} lagnaDeg={c.lagna.deg} retro={t.planets.map(p => p.retro)} /><Kundli {...c.vargas[1]} style={prefs.style} title="Birth" sub="D1" degs={c.planets.map(p => p.deg)} lagnaDeg={c.lagna.deg} retro={c.planets.map(p => p.retro)} /></div>
      <Table label="Transits" head={['Graha', 'Now in', 'Nakshatra', 'From Lagna', 'From Chandra', 'Own bindus', 'Sarva bindus']}>{t.planets.map(p => <tr key={p.g}><th scope="row">{GRAHAS[p.g]}</th><td>{SIGNS[p.sign]} {dms(p.deg)}{p.retro && <small> retrograde</small>}</td><td>{star(p.nak, p.pada)}</td><td>{houseFrom(c.lagna.sign, p.sign)}</td><td>{houseFrom(c.planets[1].sign, p.sign)}</td><td>{p.g < 7 ? c.ashtakavarga.bav[p.g][p.sign] : '–'}</td><td>{c.ashtakavarga.sav[p.sign]}</td></tr>)}</Table>
      <h2>Next sign changes of Guru, Shani and Rahu</h2>
      <Table label="Upcoming sign changes" head={['Date', 'Graha', 'Enters', 'From Lagna', 'From Chandra']}>{t.next.map((n, i) => <tr key={i}><th scope="row">{day(n.jd, tz)}</th><td>{GRAHAS[n.g]}</td><td>{SIGNS[n.sign]}</td><td>{houseFrom(c.lagna.sign, n.sign)}</td><td>{houseFrom(c.planets[1].sign, n.sign)}</td></tr>)}</Table></>}
  </>;
}

function Jaimini({ c, prefs }: { c: Chart; prefs: Prefs }) {
  const j = c.jaimini, ks = [...c.planets].filter(p => p.karaka).sort((a, b) => ORDER.indexOf(a.karaka!) - ORDER.indexOf(b.karaka!));
  return <>
    <Facts rows={[['Atmakaraka', GRAHAS[j.atmakaraka]], ['Karakamsha', <>{SIGNS[j.karakamsha]}<small>Atmakaraka’s navamsha</small></>], ['Arudha Lagna', SIGNS[c.arudha[0]]], ['Upapada', SIGNS[j.upapada]]]} />
    <h2>Chara karakas</h2><Table label="Chara karakas" head={['Karaka', 'Graha', 'Degree', 'Rashi']}>{ks.map(p => <tr key={p.g}><th scope="row">{p.karaka}karaka</th><td>{GRAHAS[p.g]}</td><td>{dms(p.deg)}</td><td>{SIGNS[p.sign]}</td></tr>)}</Table>
    <p className="quiet">Eight-karaka scheme, with Rahu’s degrees counted from the end of its sign.</p>
    <h2>Arudha padas</h2><Table label="Arudha padas" head={['Pada', 'Rashi', 'House']}>{c.arudha.map((s, i) => <tr key={i}><th scope="row">A{i + 1}{i === 0 ? ' (Arudha Lagna)' : i === 11 ? ' (Upapada)' : ''}</th><td>{SIGNS[s]}</td><td>{houseFrom(c.lagna.sign, s)}</td></tr>)}</Table>
    <p className="quiet">Mangala is taken as lord of Vrischika and Shani of Kumbha.</p>
    <h2>Special lagnas and upagrahas</h2><Table label="Special points" head={['Point', 'Rashi', 'Degree', 'House', 'About']}>{c.special.map(s => <tr key={s.name}><th scope="row">{s.name}</th><td>{SIGNS[Math.floor(s.lon / 30)]}</td><td>{dms(s.lon % 30)}</td><td>{houseFrom(c.lagna.sign, Math.floor(s.lon / 30))}</td><td className="words">{s.about}</td></tr>)}</Table>
    <div className="pair"><Kundli lagna={j.karakamsha} signs={c.vargas[9].signs} style={prefs.style} title="Karakamsha" sub="D9 from Atmakaraka" /><Kundli lagna={c.arudha[0]} signs={c.vargas[1].signs} style={prefs.style} title="Arudha" sub="D1 from Arudha Lagna" /></div>
  </>;
}
const ORDER = ['Atma', 'Amatya', 'Bhratri', 'Matri', 'Pitri', 'Putra', 'Gnati', 'Dara'];

function BirthPanchanga({ c, tz }: { c: Chart; tz: string }) {
  const p = c.panchanga, b = c.birthStar, pct = (x: number) => `${Math.round(x * 100)}% left`;
  return <><h2>Panchanga at birth</h2><Facts rows={[
    ['Vara', VARAS[p.vara]], ['Tithi', <>{p.tithi.paksha} {p.tithi.name}<small>{pct(p.tithi.left)}</small></>], ['Nakshatra', <>{star(p.nakshatra.index, p.nakshatra.pada)}<small>{pct(p.nakshatra.left)}</small></>],
    ['Yoga', <>{YOGAS[p.yoga.index]}<small>{pct(p.yoga.left)}</small></>], ['Karana', p.karana.name], ['Masa', `${p.month.adhika ? 'Adhika ' : ''}${MASAS[p.month.index]} (amanta)`], ['Ritu', RITUS[p.ritu]], ['Ayana', p.ayana],
    ['Samvatsara', <>{SAMVATSARAS[p.samvatsara]}<small>Shaka {p.shaka}</small></>], ['Sunrise', p.day ? clock(p.day.rise, tz) : '–'], ['Sunset', p.day ? clock(p.day.set, tz) : '–'],
  ]} /><h2>Janma nakshatra details</h2><Facts rows={[['Rashi', `${SIGNS[b.sign]} (${SIGNS_EN[b.sign]})`], ['Name sound', b.syllable], ['Gana', b.gana], ['Yoni', b.yoni], ['Nadi', b.nadi], ['Varna (koota)', b.varna], ['Vashya', b.vashya], ['Rashi lord', GRAHAS[SIGN_LORD[b.sign]]]]} /></>;
}

function Notes({ p, onSave }: { p: Profile; onSave: (p: Profile) => Promise<void> }) {
  const [v, setV] = useState(p.notes), [s, setS] = useState('');
  return <form onSubmit={async e => { e.preventDefault(); setS('Saving…'); try { await onSave({ ...p, notes: v }); setS('Notes saved'); } catch (x) { setS((x as Error).message); } }}>
    <label className="field">Your notes on this chart<textarea rows={14} value={v} maxLength={20000} onChange={e => { setV(e.target.value); setS(''); }} /></label>
    <div className="row"><button className="primary" disabled={v === p.notes}>Save notes</button><span role="status" className="quiet">{s}</span></div></form>;
}
