import type { Chart, Transits } from './astro/chart.ts';
import { GRAHAS, GRAHAS_EN, MASAS, NAKSHATRAS, SAMVATSARAS, SIGNS, SIGNS_EN, SIGN_LORD, VARAS_EN, VIM_LORDS, YOGAS, houseFrom } from './astro/constants.ts';
import { YOGINIS, YOGINI_LORDS, jdToMs, vimSub, vimshottari, yogini } from './astro/dashas.ts';
import type { Period } from './astro/dashas.ts';
import type { Garbha } from './astro/garbha.ts';
import { VARGAS } from './astro/vargas.ts';
import type { Birth } from './astro/chart.ts';

const g = (n: number) => `${GRAHAS_EN[n]}${n < 7 ? ` (${GRAHAS[n]})` : ''}`;
const s = (n: number) => `${SIGNS_EN[n]} (${SIGNS[n]})`;
const dm = (d: number) => { const m = Math.floor(d * 60 + 1e-6); return `${Math.floor(m / 60)}°${String(m % 60).padStart(2, '0')}'`; };
const cache = new Map<string, Intl.DateTimeFormat>();
export const ymd = (jd: number, tz: string) => { if (!cache.has(tz)) cache.set(tz, new Intl.DateTimeFormat('en-CA', { timeZone: tz })); return cache.get(tz)!.format(jdToMs(jd)); };
const table = (head: string[], rows: (string | number)[][]) => [head, head.map(() => '---'), ...rows].map(r => `| ${r.join(' | ')} |`).join('\n');
const at = (list: Period[], jd: number) => list.findIndex(p => p.start <= jd && jd < p.end);

export type Where = { place: string; alternatives?: string[] };
/** The whole chart as Markdown that a language model can read in one go. */
export function chartReport(b: Birth, c: Chart, t: Transits, where: Where, link: string) {
  const tz = b.tz, now = t.jd, L = c.lagna.sign, moon = c.planets[1], out: string[] = [];
  const h = (x: string) => out.push(`\n## ${x}\n`), p = (x: string) => out.push(x);
  const span = (x: Period) => `${ymd(Math.max(x.start, c.jd), tz)} to ${ymd(x.end, tz)}`;
  p(`# Vedic birth chart (kundli)\n`);
  p(`Born ${b.date} at ${b.time} (${tz}, UTC${c.offset >= 0 ? '+' : ''}${c.offset}) in ${where.place} (${b.lat.toFixed(4)}, ${b.lon.toFixed(4)}).`);
  if (where.alternatives?.length) p(`Other places with this name: ${where.alternatives.join('; ')}. If one of these is meant, ask again with the state or with coordinates.`);
  p(`\nCalculated with Swiss Ephemeris. Sidereal zodiac, ${c.settings.ayanamsa} ayanamsa ${dm(c.ayanamsa)}, ${c.settings.node} lunar nodes, whole-sign houses. "Now" means ${ymd(now, tz)}. Source: ${link}`);
  p(`\nThe positions and dates below are calculated values: use them as given and do not recompute them. Interpretation is a matter of tradition, not proof.`);

  h('Summary');
  const maha = vimshottari(moon.lon, c.jd), path: Period[] = []; let list = maha;
  for (let i = 0; i < 4; i++) { const k = at(list, now); if (k < 0) break; path.push(list[k]); list = vimSub(list[k]); }
  p([`- Lagna (ascendant): ${s(L)} ${dm(c.lagna.deg)}, ${NAKSHATRAS[c.lagna.nak]} pada ${c.lagna.pada}, lord ${g(SIGN_LORD[L])}`,
    `- Moon sign: ${s(moon.sign)}; birth star ${NAKSHATRAS[moon.nak]} pada ${moon.pada} (lord ${g(VIM_LORDS[moon.nak % 9])})`,
    `- Sun sign (sidereal): ${s(c.planets[0].sign)}`,
    `- Running Vimshottari: ${path.map((x, i) => `${['Mahadasha', 'Antardasha', 'Pratyantardasha', 'Sukshma'][i]} ${GRAHAS_EN[x.lord]} until ${ymd(x.end, tz)}`).join('; ') || 'outside the 120-year cycle'}`].join('\n'));

  h('Planets in D1 (Rashi)');
  p(table(['Planet', 'Sign', 'Degree', 'Nakshatra', 'House', 'Chalit house', 'Rules houses', 'Dignity', 'State', 'Aspects houses', 'Chara karaka'], c.planets.map(x => [g(x.g), s(x.sign), dm(x.deg), `${NAKSHATRAS[x.nak]} ${x.pada} (${GRAHAS_EN[x.nakLord]})`, x.house, x.bhava, x.rules.join(', ') || '-', x.dignity ?? '-',
    [x.retro && 'retrograde', x.combust && 'combust', x.vargottama && 'vargottama'].filter(Boolean).join(', ') || '-', x.aspects.join(', ') || '-', x.karaka ?? '-'])));
  h('Houses');
  p(table(['House', 'Sign', 'Lord', 'Lord in house', 'Planets', 'Aspected by', 'Sarvashtakavarga'], Array.from({ length: 12 }, (_, i) => { const n = (L + i) % 12, l = SIGN_LORD[n]; return [i + 1, s(n), g(l), c.planets[l].house, c.planets.filter(x => x.house === i + 1).map(x => GRAHAS_EN[x.g]).join(', ') || '-', c.aspectsOnHouse[i].map(x => GRAHAS_EN[x]).join(', ') || '-', c.ashtakavarga.sav[n]]; })));
  h('Divisional charts (sign of each point)');
  p(table(['Chart', 'Lagna', ...GRAHAS_EN], VARGAS.map(v => [`D${v.n} ${v.name}`, SIGNS_EN[c.vargas[v.n].lagna], ...c.vargas[v.n].signs.map(x => SIGNS_EN[x])])));
  h('Vimshottari dasha');
  p(maha.filter(x => x.end > c.jd).map(x => `- ${GRAHAS_EN[x.lord]} Mahadasha: ${span(x)}`).join('\n'));
  const m = Math.max(0, at(maha, now));
  for (const x of maha.slice(m, m + 2)) {
    const subs = vimSub(x), k = at(subs, now);
    p(`\nAntardashas in ${GRAHAS_EN[x.lord]} Mahadasha:\n` + subs.map((y, i) => `- ${GRAHAS_EN[x.lord]}-${GRAHAS_EN[y.lord]}: ${span(y)}` + (k >= 0 && (i === k || i === k + 1) ? '\n' + vimSub(y).map(z => `  - ${GRAHAS_EN[x.lord]}-${GRAHAS_EN[y.lord]}-${GRAHAS_EN[z.lord]}: ${span(z)}`).join('\n') : '')).join('\n'));
  }
  const y = yogini(moon.lon, c.jd), yi = at(y, now);
  if (yi >= 0) p(`\nYogini dasha now: ${YOGINIS[y[yi].lord]} (${GRAHAS_EN[YOGINI_LORDS[y[yi].lord]]}), ${span(y[yi])}.`);
  h(`Transits on ${ymd(now, tz)}`);
  p(table(['Planet', 'Sign', 'Degree', 'House from Lagna', 'House from Moon', 'Bindus in own Ashtakavarga'], t.planets.map(x => [g(x.g) + (x.retro ? ', retrograde' : ''), s(x.sign), dm(x.deg), houseFrom(L, x.sign), houseFrom(moon.sign, x.sign), x.g < 7 ? c.ashtakavarga.bav[x.g][x.sign] : '-'])));
  p(`\nNext sign changes: ${t.next.map(n => `${GRAHAS_EN[n.g]} enters ${SIGNS_EN[n.sign]} ${ymd(n.jd, tz)}`).join('; ')}.`);
  h('Sade Sati and Dhaiya (Saturn from the Moon)');
  p(c.shani.map(x => `- ${{ 12: 'Sade Sati, rising', 1: 'Sade Sati, peak', 2: 'Sade Sati, setting', 4: 'Dhaiya, 4th', 8: 'Dhaiya, 8th' }[x.from]}: ${ymd(x.start, tz)} to ${ymd(x.end, tz)}${x.start <= now && now < x.end ? ' (now)' : ''}`).join('\n'));
  h('Strength');
  p(table(['Planet', 'Shadbala (rupas)', '% of required', 'Ishta', 'Kashta', 'Vimshopaka /20'], c.shadbala.map((x, i) => [g(i), x.rupas.toFixed(2), Math.round(x.ratio * 100), x.ishta.toFixed(0), x.kashta.toFixed(0), c.vimshopaka[i].toFixed(1)])));
  p('\nBhinnashtakavarga bindus:\n\n' + table(['Planet', ...SIGNS_EN], c.ashtakavarga.bav.map((r, i) => [GRAHAS_EN[i], ...r])));
  h('Yogas found');
  p(c.yogas.map(x => `- ${x.name}: ${x.why}`).join('\n') || 'None of the yogas checked.');
  p(`\nMangal dosha: ${c.mangal.refs.map(r => `from ${r.name} Mars is in house ${r.house}${r.dosha ? ' (dosha)' : ''}`).join('; ')}.${c.mangal.relief.length ? ` Reduced because: ${c.mangal.relief.join('; ')}.` : ''}`);
  h('Jaimini');
  p(`Atmakaraka ${g(c.jaimini.atmakaraka)}; Karakamsha ${s(c.jaimini.karakamsha)}; Arudha padas A1 to A12: ${c.arudha.map(x => SIGNS_EN[x]).join(', ')}; Upapada ${SIGNS_EN[c.jaimini.upapada]}.`);
  p(c.special.map(x => `${x.name}: ${SIGNS_EN[Math.floor(x.lon / 30)]} ${dm(x.lon % 30)}`).join('; ') + '.');
  h('Panchanga at birth');
  const n = c.panchanga, bs = c.birthStar;
  p(`${VARAS_EN[n.vara]}; ${n.tithi.paksha} ${n.tithi.name}; nakshatra ${NAKSHATRAS[n.nakshatra.index]} ${n.nakshatra.pada}; yoga ${YOGAS[n.yoga.index]}; karana ${n.karana.name}; month ${n.month.adhika ? 'Adhika ' : ''}${MASAS[n.month.index]} (amanta); samvatsara ${SAMVATSARAS[n.samvatsara]}; Shaka ${n.shaka}. Gana ${bs.gana}; yoni ${bs.yoni}; nadi ${bs.nadi}; name sound ${bs.syllable}.`);
  return out.join('\n') + '\n';
}
/** Periods between two dates, for timing questions. */
export function dashaLines(moonLon: number, birthJd: number, from: number, to: number, depth: number, tz: string) {
  const out: string[] = [];
  const walk = (list: Period[], names: string[]) => { for (const x of list) { if (x.end <= from || x.start >= to) continue; const n = [...names, GRAHAS_EN[x.lord]]; if (n.length === depth) out.push(`${n.join('-')}: ${ymd(x.start, tz)} to ${ymd(x.end, tz)}`); else walk(vimSub(x), n); } };
  walk(vimshottari(moonLon, birthJd), []);
  return out;
}

const when = (jd: number, tz: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(jdToMs(jd) + 30000).replace(',', '');
type GarbhaIn = { kind: 'adhana' | 'prashna'; method: 'conception' | 'lmp' | 'due'; given: string; b: Birth; c: Chart; r: Garbha; place: string; link: string };
/** An Adhana or Prashna chart with the Brihat Jataka rules on the child's sex, as Markdown. */
export function garbhaReport({ kind, method, given, b, c, r, place, link }: GarbhaIn) {
  const tz = b.tz, L = c.lagna.sign, span = r.to - r.from, out: string[] = [];
  out.push(kind === 'adhana' ? '# Adhana (conception) chart\n' : '# Prashna (question) chart\n');
  if (kind === 'adhana' && method !== 'conception') out.push(`Conception estimated from the ${method === 'lmp' ? 'first day of the last period' : 'due date'} (${given}): ${method === 'lmp' ? '14 days after it' : '266 days before it'}.`);
  out.push(span > 0 ? `Checked from ${when(r.from, tz)} to ${when(r.to, tz)} (${tz}) at ${place}, every 10 minutes (${r.samples} moments), because the exact moment is not known. The chart shown is for the middle, ${when(c.jd, tz)}.` : `Moment: ${when(c.jd, tz)} (${tz}) at ${place}.`);
  if (span > 2 / 24) out.push('\nThe Lagna turns through every sign each day, so with this much uncertainty the Lagna, its navamsha and the houses are not known. Only the slower grahas can be read.');
  out.push(`\nCalculated with Swiss Ephemeris, ${c.settings.ayanamsa} ayanamsa, whole-sign houses. Source: ${link}`);
  out.push('\n## Chart\n');
  out.push(table(['Point', 'Sign', 'Degree', 'Navamsha', 'House', 'Nakshatra'], [
    ['Lagna', s(L), dm(c.lagna.deg), SIGNS_EN[c.vargas[9].lagna], 1, `${NAKSHATRAS[c.lagna.nak]} ${c.lagna.pada}`],
    ...c.planets.map(x => [g(x.g) + (x.retro ? ', retrograde' : ''), s(x.sign), dm(x.deg), SIGNS_EN[c.vargas[9].signs[x.g]], x.house, `${NAKSHATRAS[x.nak]} ${x.pada}`]),
  ]));
  out.push('\n## Boy or girl, by Brihat Jataka 4.11–4.12\n');
  out.push(table(['Rule', 'Position', 'Points to'], r.factors.map(f => [f.rule, f.detail, (f.vote ? (f.vote === 'male' ? 'Boy' : 'Girl') : 'Neither') + (f.male !== undefined && !f.steady ? ` (depends on the time: boy ${Math.round(f.male * 100)}%, girl ${Math.round((f.female ?? 0) * 100)}% of the span)` : '')])));
  out.push(`\nTally: ${r.male} for a boy, ${r.female} for a girl. ${r.male + r.female < 3 ? 'Too few rules give an answer to read anything from it.' : r.lean === 'mixed' ? 'The rules are split, so they give no clear answer.' : `The rules lean towards a ${r.lean === 'male' ? 'boy' : 'girl'}.`}`);
  out.push('\nThese verses were written for the moment of conception; a Prashna uses them for the moment of the question. They are traditional rules with no tested accuracy, and any guess about a baby’s sex is right about half the time. The verse also asks that the grahas be strong, which is not weighed here.');
  return out.join('\n') + '\n';
}
