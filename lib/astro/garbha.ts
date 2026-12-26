// Garbha (pregnancy) readings from an Adhana (conception) or Prashna (question) chart.
// Rules: Brihat Jataka, chapter 4 (Nishekadhyaya), verses 11 and 12. Translations differ a little;
// these follow the common reading. They are traditional rules, not tested predictions.
import { GRAHAS, SIGNS, houseFrom } from './constants.ts';
import { DEFAULT_SETTINGS, ephemeris } from './ephemeris.ts';
import type { Settings } from './ephemeris.ts';
import { varga } from './vargas.ts';

export type Vote = 'male' | 'female' | null;
export type Factor = { id: string; rule: string; detail: string; vote: Vote; male?: number; female?: number; steady?: boolean };
export type Garbha = { factors: Factor[]; male: number; female: number; lean: 'male' | 'female' | 'mixed'; from: number; to: number; samples: number };

const odd = (sign: number) => sign % 2 === 0; // Mesha, the first sign, is odd
const parity = (sign: number) => (odd(sign) ? 'odd' : 'even');
const POINTS = [['lagna', 'Lagna', -1], ['sun', GRAHAS[0], 0], ['moon', GRAHAS[1], 1], ['jupiter', GRAHAS[4], 4]] as const;

/** Every rule, for one moment. `lons` are the nine sidereal longitudes, Sun first. */
export function garbhaFactors(asc: number, lons: number[]): Factor[] {
  const sign = (l: number) => Math.floor(l / 30), lagna = sign(asc);
  const out: Factor[] = POINTS.map(([id, name, g]) => {
    const l = g < 0 ? asc : lons[g], s = sign(l), n = varga(9, l);
    const vote: Vote = odd(s) && odd(n) ? 'male' : !odd(s) && !odd(n) ? 'female' : null;
    return { id, rule: `${name} in an odd sign and odd navamsha, or even and even (BJ 4.11)`, detail: `${SIGNS[s]} (${parity(s)}), navamsha ${SIGNS[n]} (${parity(n)})`, vote };
  });
  const su = sign(lons[0]), ju = sign(lons[4]), mo = sign(lons[1]), ve = sign(lons[5]), ma = sign(lons[2]), sa = houseFrom(lagna, sign(lons[6]));
  out.push({ id: 'sun-jupiter', rule: 'Surya and Guru both in odd signs (BJ 4.11)', detail: `Surya ${SIGNS[su]}, Guru ${SIGNS[ju]}`, vote: odd(su) && odd(ju) ? 'male' : null });
  out.push({ id: 'moon-venus-mars', rule: 'Chandra, Shukra and Mangala all in even signs (BJ 4.11)', detail: `Chandra ${SIGNS[mo]}, Shukra ${SIGNS[ve]}, Mangala ${SIGNS[ma]}`, vote: !odd(mo) && !odd(ve) && !odd(ma) ? 'female' : null });
  out.push({ id: 'saturn', rule: 'Shani in an odd house other than the Lagna (BJ 4.12)', detail: `Shani in house ${sa}`, vote: sa % 2 === 1 && sa !== 1 ? 'male' : null });
  return out;
}

const tally = (f: Factor[]) => { const male = f.filter(x => x.vote === 'male').length, female = f.filter(x => x.vote === 'female').length; return { male, female, lean: male >= female + 2 ? 'male' as const : female >= male + 2 ? 'female' as const : 'mixed' as const }; };

/** The rules over a span of time, for when the exact moment is not known. A factor counts only if it
 *  gives the same answer for at least 90% of the span; otherwise it depends on the exact time. */
export async function garbha(from: number, to: number, lat: number, lon: number, settings: Settings = DEFAULT_SETTINGS): Promise<Garbha> {
  const e = await ephemeris(settings), step = 10 / 1440, n = Math.max(1, Math.min(4000, Math.round((to - from) / step) + 1));
  const at = (jd: number) => garbhaFactors(e.houses(jd, lat, lon).asc, e.grahas(jd).map(p => p.lon));
  if (n === 1) { const f = at(from); return { factors: f, ...tally(f), from, to: from, samples: 1 }; }
  const runs = Array.from({ length: n }, (_, i) => at(from + ((to - from) * i) / (n - 1)));
  const factors = runs[Math.floor(n / 2)].map((mid, k) => {
    const male = runs.filter(r => r[k].vote === 'male').length / n, female = runs.filter(r => r[k].vote === 'female').length / n;
    const vote: Vote = male >= 0.9 ? 'male' : female >= 0.9 ? 'female' : null, steady = male >= 0.9 || female >= 0.9 || male + female <= 0.1;
    const details = [...new Set(runs.map(r => r[k].detail))];
    return { ...mid, detail: details.length > 3 ? `Changes within the span: ${details.slice(0, 3).join('; ')}…` : details.join('; '), vote, male, female, steady };
  });
  return { factors, ...tally(factors), from, to, samples: n };
}

/** Likely conception day from the start of the last period (+14 days) or from the due date (−266 days). */
export function conceptionFrom(method: 'conception' | 'lmp' | 'due', date: string) {
  const ms = Date.parse(date + 'T00:00:00Z'), shift = method === 'lmp' ? 14 : method === 'due' ? -266 : 0;
  return new Date(ms + shift * 86400000).toISOString().slice(0, 10);
}
