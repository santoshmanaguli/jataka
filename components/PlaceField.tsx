'use client';
import { useEffect, useRef, useState } from 'react';
import { api } from './lib';

export type Place = { name: string; lat: number; lon: number; tz: string };

export default function PlaceField({ value, onPick, onText }: { value: string; onPick: (p: Place) => void; onText?: (t: string) => void }) {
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
