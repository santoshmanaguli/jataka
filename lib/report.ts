import type { Chart, Transits } from './astro/chart.ts';
import { GRAHAS, GRAHAS_EN, MASAS, NAKSHATRAS, SAMVATSARAS, SIGNS, SIGNS_EN, SIGN_LORD, VARAS_EN, VIM_LORDS, YOGAS, houseFrom } from './astro/constants.ts';
import { YOGINIS, YOGINI_LORDS, jdToMs, vimSub, vimshottari, yogini } from './astro/dashas.ts';
import type { Period } from './astro/dashas.ts';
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
