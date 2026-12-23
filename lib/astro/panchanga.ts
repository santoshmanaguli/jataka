import { KARANAS, TITHIS, nakOf, norm, padaOf, signOf } from './constants.ts';
import { ingresses, nextChange } from './ephemeris.ts';
import type { Ephemeris } from './ephemeris.ts';

export const HORA_ORDER = [0, 5, 3, 1, 6, 4, 2]; // Sun Venus Mercury Moon Saturn Jupiter Mars
const CHOGHADIYA = ['Udvega', 'Chara', 'Labha', 'Amrita', 'Kala', 'Shubha', 'Roga'];
const CHOG_GOOD = [0, 1, 2, 2, 0, 2, 0]; // 0 avoid, 1 neutral, 2 good
export const weekdayOf = (jd: number, offset: number) => Math.floor(jd + offset / 24 + 1.5) % 7;

export function karanaName(half: number) { // 0-59
  if (half === 0) return 'Kimstughna';
  return half >= 57 ? ['Shakuni', 'Chatushpada', 'Naga'][half - 57] : KARANAS[(half - 1) % 7];
}
export function tithiName(t: number) { // 0-29
  const k = t % 15;
  return k === 14 ? (t < 15 ? 'Purnima' : 'Amavasya') : TITHIS[k];
}

/** The Vedic day (sunrise to sunrise) containing jd. */
export function solarDay(e: Ephemeris, jd: number, lat: number, lon: number) {
  let rise = e.sun(jd - 1.05, lat, lon);
  if (rise === null) return null; // polar day or night
  for (;;) { const n = e.sun(rise + 0.2, lat, lon); if (n === null || n > jd) break; rise = n; }
  const set = e.sun(rise, lat, lon, true), next = e.sun(rise + 0.2, lat, lon);
  return set === null || next === null ? null : { rise, set, next };
}

export function panchanga(e: Ephemeris, jd: number, lat: number, lon: number, offset: number) {
  const elong = (t: number) => norm(e.graha(t, 1).lon - e.graha(t, 0).lon);
  const sum = (t: number) => norm(e.graha(t, 1).lon + e.graha(t, 0).lon);
  const moon = (t: number) => e.graha(t, 1).lon;
  const fT = (t: number) => Math.floor(elong(t) / 12), fK = (t: number) => Math.floor(elong(t) / 6);
  const fN = (t: number) => nakOf(moon(t)), fY = (t: number) => Math.floor(sum(t) / (40 / 3));
  const day = solarDay(e, jd, lat, lon);
  const vara = weekdayOf(day ? day.rise : jd, offset);
  const el = elong(jd), tithi = fT(jd), karana = fK(jd), nak = fN(jd), yoga = fY(jd);
  const part = (x: number, size: number) => 1 - (x % size) / size;

  // Lunar month (amanta): the Sun's sign at the new moon that opened it.
  const near = (t: number) => { const x = elong(t); return x > 180 ? x - 360 : x; };
  const refine = (t: number) => { for (let i = 0; i < 6; i++) t -= near(t) / 12.19; return t; };
  const nm0 = refine(jd - el / 12.19), nm1 = refine(nm0 + 29.53);
  const s0 = signOf(e.graha(nm0, 0).lon), s1 = signOf(e.graha(nm1, 0).lon);
  const month = (s0 + 1) % 12, adhika = s0 === s1;
  const year = new Date((jd - 2440587.5 + offset / 24) * 86400000).getUTCFullYear();
  const early = new Date((jd - 2440587.5 + offset / 24) * 86400000).getUTCMonth() < 5;
  const shaka = year - 78 - (early && month >= 8 ? 1 : 0);
  const sun = e.graha(jd, 0).lon, tropicalSun = norm(sun + e.ayanamsa(jd));

  let kalas = null;
  if (day) {
    const d8 = (day.set - day.rise) / 8, n8 = (day.next - day.set) / 8;
    const slot = (k: number) => [day.rise + (k - 1) * d8, day.rise + k * d8];
    const dayStart = HORA_ORDER.indexOf(vara), nightStart = HORA_ORDER.indexOf((vara + 4) % 7);
    const chog = (i: number, night: boolean) => {
      const k = night ? (nightStart + i * 5) % 7 : (dayStart + i) % 7;
      const start = night ? day.set + i * n8 : day.rise + i * d8;
      return { name: CHOGHADIYA[k], good: CHOG_GOOD[k], start, end: start + (night ? n8 : d8), night };
    };
    const noon = (day.rise + day.set) / 2, half = (day.set - day.rise) / 30;
    kalas = {
      rahu: slot([8, 2, 7, 5, 6, 4, 3][vara]), yama: slot([5, 4, 3, 2, 1, 7, 6][vara]), gulika: slot([7, 6, 5, 4, 3, 2, 1][vara]),
      abhijit: [noon - half, noon + half], brahma: [day.next - 96 / 1440, day.next - 48 / 1440],
      choghadiya: [...Array.from({ length: 8 }, (_, i) => chog(i, false)), ...Array.from({ length: 8 }, (_, i) => chog(i, true))],
    };
  }
  return {
    vara, day, kalas,
    tithi: { index: tithi, name: tithiName(tithi), paksha: tithi < 15 ? 'Shukla' : 'Krishna', left: part(el, 12), end: nextChange(fT, jd, 0.25, 2) },
    nakshatra: { index: nak, pada: padaOf(moon(jd)), left: part(moon(jd), 40 / 3), end: nextChange(fN, jd, 0.25, 2) },
    yoga: { index: yoga, left: part(sum(jd), 40 / 3), end: nextChange(fY, jd, 0.25, 2) },
    karana: { name: karanaName(karana), end: nextChange(fK, jd, 0.2, 1) },
    month: { index: month, adhika }, shaka, samvatsara: (shaka + 11) % 60, ritu: Math.floor(month / 2),
    ayana: tropicalSun >= 270 || tropicalSun < 90 ? 'Uttarayana' : 'Dakshinayana',
    sunSign: signOf(sun), moonSign: signOf(moon(jd)),
  };
}
export type Panchanga = ReturnType<typeof panchanga>;

/** Periods when Shani transits the 12th, 1st, 2nd (Sade Sati), 4th or 8th (Dhaiya) from the natal Moon. */
export function shaniPeriods(e: Ephemeris, moonSign: number, from: number, years: number) {
  const list = ingresses(e, 6, from, from + years * 365.25, 12);
  const start = [{ jd: from, sign: signOf(e.graha(from, 6).lon) }, ...list];
  return start.map((p, i) => ({ start: p.jd, end: start[i + 1]?.jd ?? from + years * 365.25, sign: p.sign, from: ((p.sign - moonSign + 12) % 12) + 1 }))
    .filter(p => [12, 1, 2, 4, 8].includes(p.from));
}
