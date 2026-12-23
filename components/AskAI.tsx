'use client';
import { useState } from 'react';
import type { Profile } from '@/lib/types';
import { api, saveFile } from './lib';
import type { Prefs } from './lib';

const TOPICS = ['Whole chart', 'Marriage', 'Career and wealth', 'Children', 'Health', 'Timing of events', 'Spiritual path'];
export function aiLink(p: Profile, prefs: Prefs) {
  const q = new URLSearchParams({ date: p.date, time: p.time, lat: String(p.lat), lon: String(p.lon), tz: p.tz });
  if (p.place) q.set('place', p.place);
  if (p.offset !== null) q.set('offset', String(p.offset));
  if (prefs.ayanamsa !== 'lahiri') q.set('ayanamsa', prefs.ayanamsa);
  if (prefs.node !== 'mean') q.set('node', prefs.node);
  return `${location.origin}/kundli?${q}`;
}
function prompt(topic: string, question: string) {
  return ['You are an experienced Vedic astrologer (jyotishi) reading the kundli below.',
    topic === TOPICS[0] ? 'Give a balanced reading of the whole chart.' : `Focus on: ${topic}.`,
    question.trim() && `My question: ${question.trim()}`,
    'Rules: use the calculated positions and dates exactly as given and do not recompute them. For each conclusion, name the placement, yoga or dasha behind it. Weigh supporting and opposing factors, check D9 and the relevant divisional chart, and use dasha with transits for timing. Say when something is classical (BPHS, Phaladeepika, Jaimini) and when it is modern opinion. Be honest about uncertainty, and do not state death, illness or other serious events as certain.'].filter(Boolean).join('\n\n');
}
export default function AskAI({ p, prefs }: { p: Profile; prefs: Prefs }) {
  const [topic, setTopic] = useState(TOPICS[0]), [q, setQ] = useState(''), [msg, setMsg] = useState(''), link = aiLink(p, prefs);
  const say = async (done: string, fn: () => Promise<void>) => { setMsg('Preparing…'); try { await fn(); setMsg(done); } catch (e) { setMsg((e as Error).message); } };
  const full = async () => prompt(topic, q) + '\n\n---\n\n' + (await api<{ text: string }>('report', { birth: p, settings: prefs })).text;
  // Safari only allows copying inside the tap, so the text is handed over as a promise where that is supported.
  const copy = async (text: string | (() => Promise<string>)) => {
    if (typeof text !== 'string' && typeof ClipboardItem !== 'undefined') {
      try { return await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text().then(t => new Blob([t], { type: 'text/plain' })) })]); } catch { /* fall through */ }
    }
    await navigator.clipboard.writeText(typeof text === 'string' ? text : await text());
  };
  const withLink = encodeURIComponent(`${prompt(topic, q)}\n\nOpen this link to read the kundli, then answer from it: ${link}`);
  return <>
    <h2 className="first">Ask any AI about this chart</h2>
    <div className="seg wrap" role="group" aria-label="Topic">{TOPICS.map(t => <button key={t} aria-pressed={t === topic} onClick={() => setTopic(t)}>{t}</button>)}</div>
    <label className="field ask">Your question, if you have one<textarea rows={2} maxLength={1000} value={q} onChange={e => setQ(e.target.value)} placeholder="When is a good period to change jobs?" /></label>
    <div className="row"><button className="primary" onClick={() => say('Copied. Paste it into ChatGPT, Claude, Gemini or any other AI.', () => copy(full))}>Copy for AI</button>
      <button onClick={() => say('File saved. Attach it to any AI chat.', async () => saveFile('kundli-for-ai.md', await full(), 'text/markdown'))}>Download as a file</button></div>
    <p role="status" className="quiet">{msg}</p>
    <h2>Or give the AI a link</h2>
    <p>An AI that can open web pages reads the whole chart from this link.</p>
    <p className="linkbox">{link}</p>
    <div className="row"><button onClick={() => say('Link copied', () => copy(link))}>Copy link</button>
      <a className="button" href={'https://chatgpt.com/?q=' + withLink} target="_blank" rel="noreferrer">Open in ChatGPT</a><a className="button" href={'https://claude.ai/new?q=' + withLink} target="_blank" rel="noreferrer">Open in Claude</a></div>
    <p className="quiet after">The link holds the birth date, time and place, but not the name. Anyone who has it can read the chart. If an AI says it can’t open the link, use Copy for AI. To connect it permanently, see <a href="/ai">Jataka for AI</a>.</p>
  </>;
}
