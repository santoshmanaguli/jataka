// One set of read-only tools, offered three ways: plain links, OpenAPI and MCP.
import { computeChart, computeDay, computeTransits } from './astro/chart';
import type { Birth } from './astro/chart';
import { MASAS, NAKSHATRAS, SAMVATSARAS, VARAS_EN, YOGAS } from './astro/constants';
import { msToJd } from './astro/dashas';
import { conceptionFrom, garbha } from './astro/garbha';
import { ashtakoota } from './astro/match';
import { Fail, birth, need, settings } from './input';
import { findPlaces } from './places';
import type { Place } from './places';
import { chartReport, dashaLines, garbhaReport, ymd } from './report';

type Args = Record<string, unknown>;
type Prop = { type: 'string' | 'number'; description: string; enum?: string[] };
export type Tool = { name: string; title: string; description: string; props: Record<string, Prop>; required: string[]; run(a: Args, origin: string): Promise<string> };

const str = (v: unknown) => (v === undefined || v === null ? '' : String(v).trim());
async function where(a: Args, pre = ''): Promise<{ at: Omit<Birth, 'date' | 'time'>; name: string; others: string[] }> {
  const lat = str(a[pre + 'lat']), lon = str(a[pre + 'lon']), name = str(a[pre + 'place']);
  if (lat && lon) {
    const tz = str(a[pre + 'tz']);
    need(tz, `Give ${pre}tz (an IANA time zone such as Asia/Kolkata) with coordinates.`);
    return { at: { lat: Number(lat), lon: Number(lon), tz }, name: name || 'the given coordinates', others: [] };
  }
  need(name, `Give ${pre}place (a town, optionally with its state or country), or ${pre}lat, ${pre}lon and ${pre}tz.`);
  const found = await findPlaces(name);
  need(found.length, `No place called "${name.slice(0, 60)}" was found. Try a nearby town, or give ${pre}lat, ${pre}lon and ${pre}tz.`, 404);
  const p: Place = found[0], same = found.slice(1, 5).filter(x => x.name.split(',')[0].split(' (')[0].toLowerCase() === p.name.split(',')[0].split(' (')[0].toLowerCase());
  return { at: { lat: p.lat, lon: p.lon, tz: p.tz }, name: p.name, others: same.map(x => x.name) };
}
async function born(a: Args, pre = '') {
  const w = await where(a, pre);
  return { w, b: birth({ ...w.at, date: str(a[pre + 'date']), time: str(a[pre + 'time']), offset: str(a[pre + 'offset']) }) };
}
const onDate = (v: unknown) => { const t = str(v); if (!t) return Date.now(); need(/^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t)), 'Dates must look like 2027-03-15.'); return Date.parse(t + 'T06:30:00Z'); };

const birthProps = (pre = '', who = ''): Record<string, Prop> => ({
  [pre + 'date']: { type: 'string', description: `${who}Birth date, YYYY-MM-DD` },
  [pre + 'time']: { type: 'string', description: `${who}Local birth time, 24-hour HH:MM or HH:MM:SS` },
  [pre + 'place']: { type: 'string', description: `${who}Birth town, for example "Mysuru" or "Aurangabad, Bihar"` },
  [pre + 'lat']: { type: 'number', description: `${who}Latitude, north positive. Use with lon and tz in place of a town` },
  [pre + 'lon']: { type: 'number', description: `${who}Longitude, east positive` },
  [pre + 'tz']: { type: 'string', description: `${who}IANA time zone, for example Asia/Kolkata` },
});
const calc: Record<string, Prop> = {
  ayanamsa: { type: 'string', description: 'Default lahiri', enum: ['lahiri', 'pushya', 'kp', 'raman'] },
  node: { type: 'string', description: 'Rahu and Ketu, default mean', enum: ['mean', 'true'] },
};

export const TOOLS: Tool[] = [
  {
    name: 'kundli', title: 'Full Vedic birth chart',
    description: 'Calculates a complete Vedic (sidereal) birth chart: Lagna, planets, houses, 19 divisional charts, Vimshottari dasha, today’s transits, Shadbala, Ashtakavarga, yogas, Sade Sati, Jaimini points and panchanga. Use it before answering any question about a person’s kundli. Ask for the birth date, exact time and town first.',
    props: { ...birthProps(), on: { type: 'string', description: 'Date for transits and running dasha, YYYY-MM-DD. Default today' }, ...calc }, required: ['date', 'time'],
    async run(a, origin) {
      const { w, b } = await born(a), s = settings(a), c = await computeChart(b, s), t = await computeTransits(msToJd(onDate(a.on)), s);
      return chartReport(b, c, t, { place: w.name, alternatives: w.others }, origin);
    },
  },
  {
    name: 'dasha', title: 'Vimshottari periods between two dates',
    description: 'Lists Vimshottari dasha periods with exact dates for any range. Use it for timing questions that need more detail than the kundli gives.',
    props: { ...birthProps(), from: { type: 'string', description: 'Start, YYYY-MM-DD. Default today' }, to: { type: 'string', description: 'End, YYYY-MM-DD. Default one year after the start' }, level: { type: 'number', description: '1 Mahadasha, 2 Antardasha, 3 Pratyantardasha (default), 4 Sukshma' }, ...calc }, required: ['date', 'time'],
    async run(a) {
      const { w, b } = await born(a), c = await computeChart(b, settings(a)), from = msToJd(onDate(a.from)), to = str(a.to) ? msToJd(onDate(a.to)) : from + 365.25, level = Math.min(4, Math.max(1, Math.round(Number(a.level ?? 3)) || 3));
      need(to > from, 'The end date must be after the start date.');
      const lines = dashaLines(c.planets[1].lon, c.jd, from, to, level, b.tz);
      need(lines.length <= 800, 'That range has too many periods. Ask for fewer years or a lower level.');
      return `# Vimshottari periods, ${ymd(from, b.tz)} to ${ymd(to, b.tz)}\n\nBorn ${b.date} ${b.time}, ${w.name}. Moon in ${NAKSHATRAS[c.planets[1].nak]}. Years of 365.25 days.\n\n${lines.map(l => '- ' + l).join('\n') || 'No periods in this range.'}\n`;
    },
  },
  {
    name: 'match', title: 'Ashtakoota marriage match',
    description: 'Scores two birth charts by the 36-point Ashtakoota (guna milan) system, with Mangal dosha for each.',
    props: { ...birthProps('bride_', 'Bride. '), ...birthProps('groom_', 'Groom. '), ...calc }, required: ['bride_date', 'bride_time', 'groom_date', 'groom_time'],
    async run(a) {
      const s = settings(a), x = await born(a, 'bride_'), y = await born(a, 'groom_'), bc = await computeChart(x.b, s), gc = await computeChart(y.b, s), r = ashtakoota(bc.planets[1].lon, gc.planets[1].lon);
      const mars = (c: typeof bc) => (!c.mangal.present ? 'none' : 'present' + (c.mangal.relief.length ? `, reduced (${c.mangal.relief.join('; ')})` : ''));
      return `# Ashtakoota match: ${r.total} of 36\n\nBride: ${x.b.date} ${x.b.time}, ${x.w.name}\nGroom: ${y.b.date} ${y.b.time}, ${y.w.name}\n\n| Koota | Bride | Groom | Points |\n| --- | --- | --- | --- |\n${r.kootas.map(k => `| ${k.name} | ${k.bride} | ${k.groom} | ${k.score} of ${k.max}${k.note ? ' (' + k.note + ')' : ''} |`).join('\n')}\n\nMangal dosha: bride ${mars(bc)}; groom ${mars(gc)}.\n18 is the usual minimum. The score uses only the two Moons, so it is one input and not a verdict.\n`;
    },
  },
  {
    name: 'panchanga', title: 'Panchanga for a day and place',
    description: 'Tithi, nakshatra, yoga, karana, sunrise, Rahu kala, Abhijit and other timings for a date and town.',
    props: { date: { type: 'string', description: 'YYYY-MM-DD. Default today' }, place: birthProps().place, lat: birthProps().lat, lon: birthProps().lon, tz: birthProps().tz, ...calc }, required: [],
    async run(a) {
      const w = await where(a), date = str(a.date) || new Intl.DateTimeFormat('en-CA', { timeZone: w.at.tz }).format(Date.now()), b = birth({ ...w.at, date, time: '12:00' }), d = await computeDay(b.date, b, settings(a));
      const f = new Intl.DateTimeFormat('en-GB', { timeZone: b.tz, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), t = (jd: number | null) => (jd === null ? '-' : f.format((jd - 2440587.5) * 86400000)), r = (x: number[]) => `${t(x[0])} to ${t(x[1])}`;
      return `# Panchanga for ${b.date}, ${w.name}\n\nLocal time (${b.tz}). Limbs are those at sunrise.\n\n- Weekday: ${VARAS_EN[d.vara]}\n- Tithi: ${d.tithi.paksha} ${d.tithi.name}, until ${t(d.tithi.end)}\n- Nakshatra: ${NAKSHATRAS[d.nakshatra.index]}, until ${t(d.nakshatra.end)}\n- Yoga: ${YOGAS[d.yoga.index]}, until ${t(d.yoga.end)}\n- Karana: ${d.karana.name}, until ${t(d.karana.end)}\n- Month: ${d.month.adhika ? 'Adhika ' : ''}${MASAS[d.month.index]} (amanta), ${SAMVATSARAS[d.samvatsara]}, Shaka ${d.shaka}, ${d.ayana}\n`
        + (d.day && d.kalas ? `- Sunrise ${t(d.day.rise)}, sunset ${t(d.day.set)}\n- Rahu kala: ${r(d.kalas.rahu)}\n- Yamaganda: ${r(d.kalas.yama)}\n- Gulika kala: ${r(d.kalas.gulika)}\n- Abhijit: ${r(d.kalas.abhijit)}\n\nChoghadiya:\n${d.kalas.choghadiya.map(c => `- ${c.name} (${['avoid', 'neutral', 'good'][c.good]}): ${r([c.start, c.end])}`).join('\n')}\n` : '');
    },
  },
  {
    name: 'garbha', title: 'Adhana or Prashna chart for a pregnancy',
    description: 'Casts an Adhana (conception) or Prashna (question) chart and applies the Brihat Jataka 4.11–4.12 rules on whether the child is a boy or a girl. For adhana, give the conception date (or the first day of the last period with method lmp, or the due date with method due) and the town where the mother lived; when the exact time is not known the rules are checked over a span and only steady factors count. For prashna, give the town where the question is asked; date and time default to now. These are traditional rules, not tested predictions: say so.',
    props: {
      kind: { type: 'string', description: 'adhana (conception chart) or prashna (chart of the question)', enum: ['adhana', 'prashna'] },
      method: { type: 'string', description: 'Adhana only: what the date is. conception (default), lmp (first day of the last period) or due (due date)', enum: ['conception', 'lmp', 'due'] },
      date: { type: 'string', description: 'YYYY-MM-DD. For prashna, default today' },
      time: { type: 'string', description: 'Local time HH:MM. For prashna, default now. For adhana, leave out if not known' },
      spread: { type: 'number', description: 'Adhana only: days of uncertainty either side. Default 0 with an exact time, half a day with a date alone, 3 for lmp or due' },
      place: birthProps().place, lat: birthProps().lat, lon: birthProps().lon, tz: birthProps().tz, ...calc,
    }, required: ['kind'],
    async run(a, origin) {
      const kind = str(a.kind) === 'adhana' ? 'adhana' : 'prashna', w = await where(a), method = (['lmp', 'due'] as const).find(m => m === str(a.method)) ?? 'conception';
      let date = str(a.date), time = str(a.time), spread = 0;
      if (kind === 'prashna') {
        const now = new Intl.DateTimeFormat('en-CA', { timeZone: w.at.tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(Date.now()), part = (t: string) => now.find(x => x.type === t)!.value;
        date ||= `${part('year')}-${part('month')}-${part('day')}`; time ||= `${part('hour')}:${part('minute')}`;
      } else {
        need(date, 'Give date: the conception date, or the first day of the last period with method=lmp, or the due date with method=due.');
        birth({ ...w.at, date, time: '12:00' });
        date = conceptionFrom(method, date);
        spread = method !== 'conception' ? 3 : time ? 0 : 0.5;
        if (!time) time = '12:00';
        if (str(a.spread)) { spread = Number(a.spread); need(spread >= 0 && spread <= 15, 'spread must be between 0 and 15 days.'); }
      }
      const b = birth({ ...w.at, date, time }), s = settings(a), c = await computeChart(b, s), g = await garbha(c.jd - spread, c.jd + spread, b.lat, b.lon, s);
      return garbhaReport({ kind, method, given: str(a.date), b, c, r: g, place: w.name, link: origin });
    },
  },
  {
    name: 'places', title: 'Find a town',
    description: 'Looks up a town’s coordinates and time zone. Use it when a town name could mean more than one place.',
    props: { q: { type: 'string', description: 'Town name, optionally followed by a comma and the state or country' } }, required: ['q'],
    async run(a) { const l = await findPlaces(str(a.q).slice(0, 80)); return l.length ? l.map(p => `- ${p.name}: lat ${p.lat}, lon ${p.lon}, tz ${p.tz}`).join('\n') + '\n' : 'No place found.\n'; },
  },
];
export const tool = (name: string) => TOOLS.find(t => t.name === name);

// Fair use, per server instance.
const used = new Map<string, { n: number; until: number }>();
export function fairUse(who: string, max = 90) {
  const now = Date.now(), u = used.get(who);
  if (used.size > 20000) used.clear();
  if (!u || u.until < now) used.set(who, { n: 1, until: now + 60000 });
  else if (++u.n > max) throw new Fail(429, 'Too many requests. Wait a minute and try again.');
}
export const caller = (h: Headers) => h.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
export const originOf = (r: Request) => { const u = new URL(r.url), h = r.headers.get('x-forwarded-host') ?? r.headers.get('host') ?? u.host; return `${r.headers.get('x-forwarded-proto')?.split(',')[0] ?? u.protocol.replace(':', '')}://${h}`; };
export const OPEN = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID' };
