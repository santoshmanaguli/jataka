import { createSwissEph } from '@kuntay/swisseph';
import type { SwissEph } from '@kuntay/swisseph';
import { norm } from './constants.ts';

export type Settings = { ayanamsa: 'lahiri' | 'pushya' | 'kp' | 'raman'; node: 'mean' | 'true' };
export const DEFAULT_SETTINGS: Settings = { ayanamsa: 'lahiri', node: 'mean' };
const AYANAMSA_CODE = { lahiri: 1, raman: 3, kp: 5, pushya: 29 };
const SIDEREAL = 65536;
const BODIES = [0, 1, 4, 2, 5, 3, 6]; // Sun Moon Mars Mercury Jupiter Venus Saturn
const MODEL = { ephemeris: 'moshier' as const };
const SID = { ...MODEL, flags: SIDEREAL };

export type Pos = { lon: number; lat: number; speed: number };
let instance: Promise<SwissEph> | null = null;

/** Every method is synchronous once loaded, so the sidereal mode set here cannot leak between requests. */
export async function ephemeris(settings: Settings = DEFAULT_SETTINGS) {
  instance ??= createSwissEph();
  const swe = await instance;
  const use = () => swe.setSiderealMode(AYANAMSA_CODE[settings.ayanamsa]);
  const nodeBody = settings.node === 'true' ? 11 : 10;

  const graha = (jd: number, g: number): Pos => {
    use();
    const r = swe.calc(jd, g >= 7 ? nodeBody : BODIES[g], SID);
    const lon = g === 8 ? norm(r.longitude + 180) : norm(r.longitude);
    return { lon, lat: g >= 7 ? 0 : r.latitude, speed: r.longitudeSpeed };
  };
  return {
    graha,
    grahas: (jd: number) => Array.from({ length: 9 }, (_, g) => graha(jd, g)),
    declination: (jd: number, g: number) => swe.equatorial(jd, BODIES[g], MODEL).declination,
    ayanamsa: (jd: number) => { use(); return swe.ayanamsa(jd, 'moshier'); },
    /** Sidereal ascendant, midheaven and Sripati (Porphyry) bhava midpoints. */
    houses: (jd: number, lat: number, lon: number) => {
      use();
      const h = swe.houses(jd, lat, lon, 'O', SID);
      const cusps = h.cusps.length === 13 ? h.cusps.slice(1) : h.cusps.slice(0, 12);
      return { asc: norm(h.ascendant), mc: norm(h.midheaven), mid: cusps.map(norm) };
    },
    /** Next sunrise (or sunset) after jd: upper limb with refraction, as printed panchangas use. */
    sun: (jd: number, lat: number, lon: number, set = false) =>
      swe.riseTransit(jd, 0, { latitude: lat, longitude: lon, altitude: 0 }, set ? 2 : 1, MODEL).jd,
  };
}
export type Ephemeris = Awaited<ReturnType<typeof ephemeris>>;

/** First jd in (a, b] where f changes from its value at a; f must be piecewise constant. */
export function bisect(f: (jd: number) => number, a: number, b: number, tol = 1 / 86400) {
  const v = f(a);
  while (b - a > tol) { const m = (a + b) / 2; if (f(m) === v) a = m; else b = m; }
  return b;
}
export function nextChange(f: (jd: number) => number, from: number, step: number, max: number) {
  const v = f(from);
  for (let t = from; t < from + max; t += step) if (f(t + step) !== v) return bisect(f, t, t + step);
  return null;
}
/** Sign changes of a graha between two dates, retrograde re-entries included. */
export function ingresses(e: Ephemeris, g: number, from: number, to: number, step: number) {
  const f = (t: number) => Math.floor(e.graha(t, g).lon / 30);
  const out: { jd: number; sign: number }[] = [];
  let prev = f(from);
  for (let t = from; t < to; t += step) {
    const next = f(t + step);
    if (next !== prev) { const jd = bisect(f, t, t + step, 1 / 1440); if (jd <= to) out.push({ jd, sign: next }); prev = next; }
  }
  return out;
}
