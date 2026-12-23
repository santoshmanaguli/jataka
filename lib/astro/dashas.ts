// Pure functions: used on the server and in the browser for drill-down.
import { VIM_LORDS, VIM_YEARS, nakOf, norm } from './constants.ts';

export const YEAR_DAYS = 365.25;
export type Period = { lord: number; start: number; end: number };

/** Mahadashas from birth. The first starts before birth, by the elapsed part of the nakshatra. */
export function vimshottari(moonLon: number, jd: number): Period[] {
  const nak = nakOf(moonLon), frac = (norm(moonLon) % (40 / 3)) / (40 / 3);
  const first = nak % 9;
  let t = jd - frac * VIM_YEARS[first] * YEAR_DAYS;
  return Array.from({ length: 9 }, (_, i) => {
    const k = (first + i) % 9, start = t;
    t += VIM_YEARS[k] * YEAR_DAYS;
    return { lord: VIM_LORDS[k], start, end: t };
  });
}
export function vimSub(p: Period): Period[] {
  const first = VIM_LORDS.indexOf(p.lord), len = p.end - p.start;
  let t = p.start;
  return Array.from({ length: 9 }, (_, i) => {
    const k = (first + i) % 9, start = t;
    t += (len * VIM_YEARS[k]) / 120;
    return { lord: VIM_LORDS[k], start, end: i === 8 ? p.end : t };
  });
}

export const YOGINIS = ['Mangala', 'Pingala', 'Dhanya', 'Bhramari', 'Bhadrika', 'Ulka', 'Siddha', 'Sankata'];
export const YOGINI_LORDS = [1, 0, 4, 2, 3, 6, 5, 7];
/** In Yogini periods `lord` is the yogini index; period length is index + 1 years. */
export function yogini(moonLon: number, jd: number): Period[] {
  const nak = nakOf(moonLon), frac = (norm(moonLon) % (40 / 3)) / (40 / 3);
  const first = (nak + 3) % 8;
  let t = jd - frac * (first + 1) * YEAR_DAYS;
  return Array.from({ length: 24 }, (_, i) => {
    const k = (first + i) % 8, start = t;
    t += (k + 1) * YEAR_DAYS;
    return { lord: k, start, end: t };
  });
}
export function yoginiSub(p: Period): Period[] {
  const len = p.end - p.start;
  let t = p.start;
  return Array.from({ length: 8 }, (_, i) => {
    const k = (p.lord + i) % 8, start = t;
    t += (len * (k + 1)) / 36;
    return { lord: k, start, end: i === 7 ? p.end : t };
  });
}
export const jdToMs = (jd: number) => (jd - 2440587.5) * 86400000;
export const msToJd = (ms: number) => ms / 86400000 + 2440587.5;
