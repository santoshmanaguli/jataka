'use client';
import { useEffect, useState } from 'react';
import type { Chart } from '@/lib/astro/chart';
import type { Garbha } from '@/lib/astro/garbha';
import { GRAHAS, NAKSHATRAS, SIGNS } from '@/lib/astro/constants';
import { VARGAS } from '@/lib/astro/vargas';
import type { Profile } from '@/lib/types';
import Kundli from './Kundli';
import Loader from './Loader';
import PlaceField from './PlaceField';
import type { Place } from './PlaceField';
import { api, birthDay, birthTime, dayClock, dms } from './lib';
import type { Prefs } from './lib';

type Kind = '' | 'saved' | 'prashna' | 'adhana';
type Method = 'conception' | 'lmp' | 'due';
type Pick = { kind: Kind; id: string; date: string; time: string; method: Method; spread: string; place: Place | null };
type Shown = { title: string; sub: string; chart: Chart; garbha?: Garbha; tz: string; lagnaUnknown: boolean };

const PUNE: Place = { name: 'Pune, Maharashtra, India', lat: 18.5204, lon: 73.8567, tz: 'Asia/Kolkata' };
const nowIn = (tz: string) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(Date.now()).map(x => [x.type, x.value])); return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }; };
const shift = (date: string, days: number) => new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);
const blank = (kind: Kind, id = ''): Pick => ({ kind, id, ...(kind === 'prashna' ? nowIn(PUNE.tz) : { date: '', time: '' }), method: 'conception', spread: '', place: PUNE });

export default function Compare({ charts, prefs, first }: { charts: Profile[]; prefs: Prefs; first?: string }) {
  const [a, setA] = useState<Shown | null>(null), [b, setB] = useState<Shown | null>(null), [n, setN] = useState(9);
  const both = [a, b], any = a || b, v = VARGAS.find(x => x.n === n)!;
  return <>
    <header className="page-head"><div><h1>Compare</h1><p>Two charts side by side: saved charts, a Prashna or an Adhana chart.</p></div></header>
    <div className="compare">
      <Side charts={charts} prefs={prefs} start={first ? blank('saved', first) : blank('')} label="Left" onShow={setA} />
      <Side charts={charts} prefs={prefs} start={blank('')} label="Right" onShow={setB} />
    </div>
    {any && <>
      <div className="compare">{both.map((x, i) => x ? <Kundli key={i} {...x.chart.vargas[1]} style={prefs.style} title={x.title} sub={'D1' + (x.lagnaUnknown ? ', Lagna not known' : '')} degs={x.chart.planets.map(p => p.deg)} lagnaDeg={x.chart.lagna.deg} retro={x.chart.planets.map(p => p.retro)} /> : <Empty key={i} />)}</div>
      <label className="inline">Also compare <select value={n} onChange={e => setN(Number(e.target.value))}>{VARGAS.filter(x => x.n > 1).map(x => <option key={x.n} value={x.n}>D{x.n} {x.name}</option>)}</select></label>
      <p className="quiet">{v.about}</p>
      <div className="compare">{both.map((x, i) => x ? <Kundli key={i} {...x.chart.vargas[n]} style={prefs.style} title={v.name} sub={`D${n}`} retro={x.chart.planets.map(p => p.retro)} /> : <Empty key={i} />)}</div>
      <h2>Positions</h2>
      <div className="scroll" tabIndex={0} role="region" aria-label="Positions side by side"><table className="versus"><thead><tr><th scope="col">Point</th>{both.map((x, i) => <th key={i} scope="col">{x?.title ?? '–'}</th>)}</tr></thead><tbody>
        <tr><th scope="row">Lagna</th>{both.map((x, i) => <td key={i}>{x ? <>{SIGNS[x.chart.lagna.sign]} {dms(x.chart.lagna.deg)}<small>D{n} {SIGNS[x.chart.vargas[n].lagna]}{x.lagnaUnknown ? ', not known' : ''}</small></> : '–'}</td>)}</tr>
        {GRAHAS.map((g, k) => <tr key={g}><th scope="row">{g}</th>{both.map((x, i) => { const p = x?.chart.planets[k]; return <td key={i}>{p ? <>{SIGNS[p.sign]} {dms(p.deg)}{p.retro && ' R'}<small>{NAKSHATRAS[p.nak]} {p.pada}, D{n} {SIGNS[x!.chart.vargas[n].signs[k]]}{x!.lagnaUnknown ? '' : `, house ${p.house}`}</small></> : '–'}</td>; })}</tr>)}
        <tr><th scope="row">Birth star</th>{both.map((x, i) => <td key={i}>{x ? <>{NAKSHATRAS[x.chart.birthStar.nak]} {x.chart.birthStar.pada}<small>{SIGNS[x.chart.birthStar.sign]} rashi</small></> : '–'}</td>)}</tr>
        <tr><th scope="row">Tithi</th>{both.map((x, i) => <td key={i}>{x ? `${x.chart.panchanga.tithi.paksha} ${x.chart.panchanga.tithi.name}` : '–'}</td>)}</tr>
      </tbody></table></div>
      {both.some(x => x?.garbha) && <><h2>Boy or girl, by Brihat Jataka 4.11–4.12</h2><div className="compare">{both.map((x, i) => x?.garbha ? <GarbhaView key={i} g={x.garbha} title={x.title} /> : <div key={i} />)}</div>
        <p className="quiet">These verses were written for the moment of conception; a Prashna uses them for the moment of the question, asked once and sincerely by the parents. They are traditional rules with no tested accuracy, and any guess about a baby’s sex is right about half the time. The verse also asks that the grahas be strong, which is not weighed here.</p></>}
    </>}
    {!any && <p className="quiet">Choose a chart on each side.</p>}
  </>;
}
const Empty = () => <div className="empty-chart"><p className="quiet">Choose a chart</p></div>;

function Side({ charts, prefs, start, label, onShow }: { charts: Profile[]; prefs: Prefs; start: Pick; label: string; onShow: (s: Shown | null) => void }) {
  const [f, setF] = useState<Pick>(start), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const set = (k: keyof Pick) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  useEffect(() => {
    setErr(''); const saved = f.kind === 'saved' ? charts.find(c => c.id === f.id) : null, pl = f.place;
    if (!saved && !(f.kind !== 'saved' && f.kind && f.date && pl)) { onShow(null); return; }
    let live = true; setBusy(true);
    const t = setTimeout(async () => {
      try {
        if (saved) { const c = await api<Chart>('chart', { birth: saved, settings: prefs }); if (live) onShow({ title: saved.name, sub: `${birthDay(saved.date)}, ${birthTime(saved.time)}`, chart: c, tz: saved.tz, lagnaUnknown: false }); }
        else {
          const adhana = f.kind === 'adhana', day = adhana ? shift(f.date, f.method === 'lmp' ? 14 : f.method === 'due' ? -266 : 0) : f.date;
          const known = !adhana || (f.method === 'conception' && !!f.time), spread = adhana ? (f.spread !== '' ? Number(f.spread) : f.method !== 'conception' ? 3 : known ? 0 : 0.5) : 0;
          const r = await api<{ chart: Chart; garbha: Garbha }>('garbha', { moment: { date: day, time: known ? f.time : '12:00', tz: pl!.tz, lat: pl!.lat, lon: pl!.lon }, spread, settings: prefs });
          if (live) onShow({ title: adhana ? 'Adhana' : 'Prashna', sub: spread ? `${dayClock(r.garbha.from, pl!.tz)} to ${dayClock(r.garbha.to, pl!.tz)}` : `${birthDay(day)}, ${birthTime(f.time)}`, chart: r.chart, garbha: r.garbha, tz: pl!.tz, lagnaUnknown: spread > 1 / 12 });
        }
      } catch (e) { if (live) { setErr((e as Error).message); onShow(null); } }
      if (live) setBusy(false);
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [f, charts, prefs]); // eslint-disable-line

  const choose = (v: string) => { const [kind, id = ''] = v.split(':') as [Kind, string]; setF(kind === f.kind && kind !== 'saved' ? f : { ...blank(kind, id), place: f.place }); };
  return <section className="side" aria-label={label}>
    <label className="field">{label}<select value={f.kind === 'saved' ? 'saved:' + f.id : f.kind} onChange={e => choose(e.target.value)}>
      <option value="">Choose a chart</option>
      {charts.length > 0 && <optgroup label="Saved charts">{charts.map(c => <option key={c.id} value={'saved:' + c.id}>{c.name}</option>)}</optgroup>}
      <optgroup label="For a pregnancy"><option value="prashna">Prashna: the moment of a question</option><option value="adhana">Adhana: the conception</option></optgroup>
    </select></label>
    {f.kind === 'prashna' && <>
      <div className="two tight"><label className="field">Date<input type="date" value={f.date} onChange={set('date')} required /></label><label className="field">Time<input type="time" value={f.time} onChange={set('time')} required /></label></div>
      <button type="button" onClick={() => setF({ ...f, ...nowIn(f.place?.tz ?? PUNE.tz) })}>Use this moment</button>
      <PlaceField key={'p' + f.place?.name} value={f.place?.name ?? ''} onPick={p => setF({ ...f, place: p })} />
    </>}
    {f.kind === 'adhana' && <>
      <label className="field">I know<select value={f.method} onChange={set('method')}><option value="conception">The conception date</option><option value="lmp">The first day of the last period</option><option value="due">The due date</option></select></label>
      <div className="two tight"><label className="field">Date<input type="date" value={f.date} onChange={set('date')} required /></label>
        {f.method === 'conception' && <label className="field">Time, if known<input type="time" value={f.time} onChange={set('time')} /></label>}</div>
      <label className="field">Days unsure, either side<input type="number" min="0" max="15" step="0.5" value={f.spread} onChange={set('spread')} placeholder={f.method !== 'conception' ? '3' : f.time ? '0' : '0.5'} /></label>
      <PlaceField key={'a' + f.place?.name} value={f.place?.name ?? ''} onPick={p => setF({ ...f, place: p })} />
      <p className="quiet small">Use the town where the mother was. Conception is taken as 14 days after the period began, or 266 days before the due date.</p>
    </>}
    {busy && <Loader text="Calculating" />}
    {err && <p className="error" role="alert">{err}</p>}
  </section>;
}

function GarbhaView({ g, title }: { g: Garbha; title: string }) {
  const word = (v: 'male' | 'female' | null) => (v === 'male' ? 'Boy' : v === 'female' ? 'Girl' : 'Neither');
  const few = g.male + g.female < 3;
  return <div className="garbha"><h3>{title}</h3>
    <p className="score"><b>{g.male}–{g.female}</b> <span>{few ? 'Too few rules give an answer' : g.lean === 'mixed' ? 'Split, no clear answer' : `Leans towards a ${g.lean === 'male' ? 'boy' : 'girl'}`}</span></p>
    <ul className="plain">{g.factors.map(x => <li key={x.id}><b className={x.vote ? 'good' : 'quiet'}>{word(x.vote)}</b> {x.rule.replace(/ \(BJ [\d.]+\)$/, '')}<small>{x.steady === false && x.male !== undefined ? `Depends on the exact time: boy for ${Math.round(x.male * 100)}% of the span, girl for ${Math.round((x.female ?? 0) * 100)}%` : x.detail}</small></li>)}</ul></div>;
}
