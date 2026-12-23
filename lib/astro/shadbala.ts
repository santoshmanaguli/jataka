import { EXALT, EXALT_SIGN, MOOLA, NATURAL, SIGN_LORD, houseFrom, norm, signOf } from './constants.ts';
import { varga } from './vargas.ts';
import { HORA_ORDER } from './panchanga.ts';

const arc = (a: number, b: number) => { const d = norm(a - b); return d > 180 ? 360 - d : d; };

/** Panchadha maitri from the D1: 2 great friend, 1 friend, 0 neutral, -1 enemy, -2 great enemy. */
export function compound(a: number, b: number, signs: number[]) {
  const h = houseFrom(signs[a], signs[b]);
  return NATURAL[a][b] + ([2, 3, 4, 10, 11, 12].includes(h) ? 1 : -1);
}
export type Dignity = 'Exalted' | 'Debilitated' | 'Moolatrikona' | 'Own sign' | 'Great friend' | 'Friend' | 'Neutral' | 'Enemy' | 'Great enemy';
export function dignity(g: number, sign: number, signs: number[], deg?: number): Dignity {
  const [ms, from, to] = MOOLA[g];
  const moola = deg !== undefined && sign === ms && deg >= from && deg < to;
  if (sign === EXALT_SIGN[g] && !moola) return 'Exalted';
  if (sign === (EXALT_SIGN[g] + 6) % 12) return 'Debilitated';
  if (moola) return 'Moolatrikona';
  const lord = SIGN_LORD[sign];
  if (lord === g) return 'Own sign';
  return (['Great enemy', 'Enemy', 'Neutral', 'Friend', 'Great friend'] as const)[compound(g, lord, signs) + 2];
}

/** Parashari drishti value (0-60) for the angle from the aspecting graha to the aspected point. */
export function drishti(g: number, angle: number) {
  const a = norm(angle);
  let v = 0;
  if (a >= 30 && a < 60) v = (a - 30) / 2;
  else if (a >= 60 && a < 90) v = a - 45;
  else if (a >= 90 && a < 120) v = (120 - a) / 2 + 30;
  else if (a >= 120 && a < 150) v = 150 - a;
  else if (a >= 150 && a < 180) v = (a - 150) * 2;
  else if (a >= 180 && a < 300) v = (300 - a) / 2;
  if (g === 6 && ((a >= 60 && a < 90) || (a >= 270 && a < 300))) v += 45;
  if (g === 2 && ((a >= 90 && a < 120) || (a >= 210 && a < 240))) v += 15;
  if (g === 4 && ((a >= 120 && a < 150) || (a >= 240 && a < 270))) v += 30;
  return Math.min(60, v);
}
export function isBenefic(g: number, signs: number[], waxing: boolean) {
  if (g === 4 || g === 5) return true;
  if (g === 1) return waxing;
  if (g !== 3) return false;
  const mates = signs.map((s, i) => (s === signs[3] && i !== 3 ? i : -1)).filter(i => i >= 0);
  return !mates.some(i => [0, 2, 6, 7, 8].includes(i)) || mates.some(i => i === 4 || i === 5);
}

// Mean heliocentric longitudes at J2000 and rate per Julian century (JPL), for cheshta kendra.
const MEAN: Record<number, [number, number]> = {
  2: [355.44656795, 19140.30268499], 3: [252.2503235, 149472.67411175], 4: [34.39644051, 3034.74612775],
  5: [181.97909950, 58517.81538729], 6: [49.95424423, 1222.49362201], 0: [280.46457166, 35999.37244981],
};
export const REQUIRED = [390, 360, 300, 420, 390, 330, 300];
const NAISARGIKA = [60, 51.43, 17.14, 25.71, 34.29, 42.86, 8.57];

export type ShadbalaInput = {
  jd: number; lons: number[]; speeds: number[]; decl: number[]; asc: number; mc: number; ayanamsa: number;
  day: { rise: number; set: number; next: number } | null; vara: number; offset: number;
};
export function shadbala(x: ShadbalaInput) {
  const signs = x.lons.map(signOf), phase = norm(x.lons[1] - x.lons[0]);
  const waxing = phase < 180, moonAsc = signOf(x.asc);
  const benefic = signs.map((_, g) => isBenefic(g, signs, waxing));
  const paksha = (phase > 180 ? 360 - phase : phase) / 3;
  const T = (x.jd - 2451545) / 36525, mean = (g: number) => norm(MEAN[g][0] + (MEAN[g][1] + 1.3969713) * T - x.ayanamsa);

  // Time lords, reckoned from the start of a 360-day year of the Surya Siddhanta ahargana (2 May 1827).
  const EPOCH = 2388478.5, civil = Math.floor((x.day?.rise ?? x.jd) + x.offset / 24 - 0.5) + 0.5;
  const wd = (d: number) => Math.floor(d + 1.5) % 7;
  const yearLord = wd(EPOCH + Math.floor((civil - EPOCH) / 360) * 360);
  const monthLord = wd(EPOCH + Math.floor((civil - EPOCH) / 30) * 30);
  const isDay = x.day ? x.jd < x.day.set : true;
  let horaLord = x.vara, tribhaga = -1, fromMidnight = 6;
  if (x.day) {
    const { rise, set, next } = x.day;
    const h = isDay ? Math.floor(((x.jd - rise) / (set - rise)) * 12) : 12 + Math.floor(((x.jd - set) / (next - set)) * 12);
    horaLord = HORA_ORDER[(HORA_ORDER.indexOf(x.vara) + h) % 7];
    tribhaga = isDay ? [3, 0, 6][Math.min(2, Math.floor(((x.jd - rise) / (set - rise)) * 3))] : [1, 5, 2][Math.min(2, Math.floor(((x.jd - set) / (next - set)) * 3))];
    const noon = (rise + set) / 2;
    fromMidnight = 12 - Math.min(12, Math.abs(x.jd - noon) * 24);
  }

  return Array.from({ length: 7 }, (_, g) => {
    const lon = x.lons[g], s = signs[g], deg = lon % 30;
    const uccha = arc(lon, norm(EXALT[g] + 180)) / 3;
    const saptavarga = [1, 2, 3, 7, 9, 12, 30].reduce((sum, n) => {
      const vs = varga(n, lon), lord = SIGN_LORD[vs], [ms, a, b] = MOOLA[g];
      if (n === 1 && vs === ms && deg >= a && deg < b) return sum + 45;
      return sum + (lord === g ? 30 : [1.875, 3.75, 7.5, 15, 22.5][compound(g, lord, signs) + 2]);
    }, 0);
    const wantsEven = g === 1 || g === 5;
    const oja = [s, varga(9, lon)].reduce((n, v) => n + ((v % 2 === 1) === wantsEven ? 15 : 0), 0);
    const h = houseFrom(moonAsc, s);
    const kendra = h % 3 === 1 ? 60 : h % 3 === 2 ? 30 : 15;
    const drekkana = Math.floor(deg / 10) === [0, 2, 0, 1, 0, 2, 1][g] ? 15 : 0;
    const sthana = uccha + saptavarga + oja + kendra + drekkana;

    const weak = [norm(x.mc + 180), x.mc, norm(x.mc + 180), norm(x.asc + 180), norm(x.asc + 180), x.mc, x.asc][g];
    const dig = arc(lon, weak) / 3;

    const natonnata = g === 3 ? 60 : [0, 4, 5].includes(g) ? fromMidnight * 5 : 60 - fromMidnight * 5;
    const pak = (g === 1 ? paksha * 2 : benefic[g] ? paksha : 60 - paksha);
    const tri = g === 4 || g === tribhaga ? 60 : 0;
    const lords = (g === yearLord ? 15 : 0) + (g === monthLord ? 30 : 0) + (g === x.vara ? 45 : 0) + (g === horaLord ? 60 : 0);
    const d = g === 3 ? Math.abs(x.decl[g]) : g === 1 || g === 6 ? -x.decl[g] : x.decl[g];
    const ayana = Math.max(0, ((23.45 + d) / 46.9) * 60) * (g === 0 ? 2 : 1);
    const kala = natonnata + pak + tri + lords + ayana;

    let cheshta: number;
    if (g === 0) cheshta = ayana / 2;
    else if (g === 1) cheshta = paksha;
    else {
      const inner = g === 3 || g === 5, m = inner ? mean(0) : mean(g), fast = inner ? mean(g) : mean(0);
      let diff = norm(lon - m); if (diff > 180) diff -= 360;
      cheshta = arc(fast, m + diff / 2) / 3;
    }
    const drik = x.lons.slice(0, 7).reduce((sum, l, p) => p === g ? sum : sum + (benefic[p] ? 1 : -1) * drishti(p, lon - l), 0) / 4;
    // For Surya and Chandra this strength is already counted by doubling ayana and paksha bala above.
    const motion = g < 2 ? 0 : cheshta;
    const total = sthana + dig + kala + motion + NAISARGIKA[g] + drik;
    return {
      graha: g, sthana, dig, kala, cheshta: motion, naisargika: NAISARGIKA[g], drik, total, rupas: total / 60, ratio: total / REQUIRED[g],
      ishta: Math.sqrt(uccha * cheshta), kashta: Math.sqrt((60 - uccha) * (60 - cheshta)),
      parts: { uccha, saptavarga, oja, kendra, drekkana, natonnata, paksha: pak, tribhaga: tri, lords, ayana },
    };
  });
}
