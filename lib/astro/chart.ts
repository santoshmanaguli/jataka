import { GANA, GANAS, NADIS, SIGN_LORD, SYLLABLES, VARNAS, VASHYAS, VIM_LORDS, YONI, YONIS, houseFrom, nadiOf, nakOf, norm, padaOf, signOf, varnaOf, vashyaOf } from './constants.ts';
import { DEFAULT_SETTINGS, ephemeris, ingresses } from './ephemeris.ts';
import type { Settings } from './ephemeris.ts';
import { toJd } from './time.ts';
import { VARGAS, varga } from './vargas.ts';
import { ashtakavarga } from './ashtakavarga.ts';
import { compound, dignity, shadbala } from './shadbala.ts';
import { panchanga, shaniPeriods } from './panchanga.ts';
import { aspectsOf, findYogas, mangalDosha } from './yogas.ts';

export type Birth = { date: string; time: string; tz: string; offset?: number | null; lat: number; lon: number };
const COMBUST = [0, 12, 17, 14, 11, 10, 15];
const KARAKAS = ['Atma', 'Amatya', 'Bhratri', 'Matri', 'Pitri', 'Putra', 'Gnati', 'Dara'];
const AVASTHA = ['Bala', 'Kumara', 'Yuva', 'Vriddha', 'Mrita'];
const VIMSHOPAKA: Record<number, number> = { 1: 3.5, 2: 1, 3: 1, 4: 0.5, 7: 0.5, 9: 3, 10: 0.5, 12: 0.5, 16: 2, 20: 0.5, 24: 0.5, 27: 0.5, 30: 1, 40: 0.5, 45: 0.5, 60: 4 };
const VIM_POINTS: Record<string, number> = { Exalted: 20, Moolatrikona: 20, 'Own sign': 20, 'Great friend': 18, Friend: 15, Neutral: 10, Enemy: 7, 'Great enemy': 5 };
const place = (lon: number) => ({ lon, sign: signOf(lon), deg: norm(lon) % 30, nak: nakOf(lon), pada: padaOf(lon) });

export async function computeChart(birth: Birth, settings: Settings = DEFAULT_SETTINGS) {
  const { jd, offset } = toJd(birth.date, birth.time, birth.tz, birth.offset);
  const e = await ephemeris(settings);
  const { lat, lon } = birth;
  const pos = e.grahas(jd), lons = pos.map(p => p.lon), signs = lons.map(signOf);
  const { asc, mc, mid } = e.houses(jd, lat, lon), lagna = signOf(asc);
  const ayan = e.ayanamsa(jd), pan = panchanga(e, jd, lat, lon, offset);
  const waxing = norm(lons[1] - lons[0]) < 180;

  const start = mid.map((m, i) => { const prev = mid[(i + 11) % 12]; return norm(prev + norm(m - prev) / 2); });
  const bhavaOf = (l: number) => start.findIndex((s, i) => norm(l - s) < norm(start[(i + 1) % 12] - s)) + 1;

  // Chara karakas, eight-graha scheme: Rahu is counted from the end of its sign.
  const order = lons.slice(0, 8).map((l, g) => ({ g, d: g === 7 ? 30 - (l % 30) : l % 30 })).sort((a, b) => b.d - a.d);
  const karaka: Record<number, string> = {}; order.forEach((o, i) => { karaka[o.g] = KARAKAS[i]; });

  const planets = pos.map((p, g) => {
    const x = place(p.lon), sep = Math.abs(((p.lon - lons[0] + 540) % 360) - 180);
    const retro = g < 7 && p.speed < 0;
    const limit = g === 3 && retro ? 12 : g === 5 && retro ? 8 : COMBUST[g];
    const age = Math.min(4, Math.floor(x.deg / 6));
    return {
      g, ...x, lat: p.lat, speed: p.speed, retro, combust: g > 0 && g < 7 && sep < limit,
      house: houseFrom(lagna, x.sign), bhava: bhavaOf(p.lon), nakLord: VIM_LORDS[x.nak % 9],
      dignity: g < 7 ? dignity(g, x.sign, signs, x.deg) : null, karaka: karaka[g] ?? null,
      avastha: AVASTHA[x.sign % 2 === 0 ? age : 4 - age],
      rules: Array.from({ length: 12 }, (_, i) => i + 1).filter(h => SIGN_LORD[(lagna + h - 1) % 12] === g),
      aspects: g < 7 ? aspectsOf(g).map(a => ((houseFrom(lagna, x.sign) + a - 2) % 12) + 1) : [],
      vargottama: varga(9, p.lon) === x.sign,
    };
  });

  const vargas = Object.fromEntries(VARGAS.map(({ n }) => [n, { lagna: varga(n, asc), signs: lons.map(l => varga(n, l)) }]));

  const arudha = Array.from({ length: 12 }, (_, i) => {
    const lord = signs[SIGN_LORD[(lagna + i) % 12]], h = (lagna + i) % 12, a = norm12(lord + (lord - h));
    return a === h || a === (h + 6) % 12 ? (a + 9) % 12 : a;
  });

  const special: { name: string; about: string; lon: number }[] = [];
  if (pan.day) {
    const min = (jd - pan.day.rise) * 1440, sun0 = e.graha(pan.day.rise, 0).lon;
    special.push({ name: 'Bhava Lagna', about: 'General vitality', lon: norm(sun0 + min * 0.25) }, { name: 'Hora Lagna', about: 'Wealth', lon: norm(sun0 + min * 0.5) }, { name: 'Ghati Lagna', about: 'Power, authority', lon: norm(sun0 + min * 1.25) });
    const night = jd >= pan.day.set, from = night ? pan.day.set : pan.day.rise, len = (night ? pan.day.next - from : pan.day.set - from) / 8;
    const k = night ? (6 - pan.vara + 10) % 7 : (6 - pan.vara + 7) % 7;
    special.push({ name: 'Gulika', about: 'Rising point as Shani’s portion begins', lon: e.houses(from + k * len, lat, lon).asc });
  }
  special.push({ name: 'Sree Lagna', about: 'Prosperity', lon: norm(asc + ((lons[1] % (40 / 3)) / (40 / 3)) * 360) });
  const dhuma = norm(lons[0] + 400 / 3), vyati = norm(360 - dhuma), pari = norm(vyati + 180), indra = norm(360 - pari);
  special.push({ name: 'Dhuma', about: 'Upagraha', lon: dhuma }, { name: 'Vyatipata', about: 'Upagraha', lon: vyati }, { name: 'Parivesha', about: 'Upagraha', lon: pari }, { name: 'Indrachapa', about: 'Upagraha', lon: indra }, { name: 'Upaketu', about: 'Upagraha', lon: norm(indra + 50 / 3) });

  const moonNak = nakOf(lons[1]), moonSign = signs[1];
  const ak = order[0].g;
  return {
    jd, offset, settings, ayanamsa: ayan, lat, lon,
    lagna: place(asc), planets, vargas,
    chalit: { mid, start },
    aspectsOnHouse: Array.from({ length: 12 }, (_, i) => planets.filter(p => p.aspects.includes(i + 1)).map(p => p.g)),
    maitri: Array.from({ length: 7 }, (_, a) => Array.from({ length: 7 }, (_, b) => (a === b ? null : compound(a, b, signs)))),
    ashtakavarga: ashtakavarga([...signs.slice(0, 7), lagna]),
    shadbala: shadbala({ jd, lons, speeds: pos.map(p => p.speed), decl: Array.from({ length: 7 }, (_, g) => e.declination(jd, g)), asc, mc, ayanamsa: ayan, day: pan.day, vara: pan.vara, offset }),
    vimshopaka: Array.from({ length: 7 }, (_, g) => Object.entries(VIMSHOPAKA).reduce((sum, [n, w]) => {
      const s = varga(+n, lons[g]), lord = SIGN_LORD[s];
      const key = lord === g ? 'Own sign' : ['Great enemy', 'Enemy', 'Neutral', 'Friend', 'Great friend'][compound(g, lord, signs) + 2];
      return sum + (VIM_POINTS[key] * w) / 20;
    }, 0)),
    panchanga: pan,
    birthStar: {
      nak: moonNak, pada: padaOf(lons[1]), sign: moonSign, syllable: SYLLABLES[moonNak * 4 + padaOf(lons[1]) - 1],
      gana: GANAS[GANA[moonNak]], yoni: YONIS[YONI[moonNak]], nadi: NADIS[nadiOf(moonNak)], varna: VARNAS[varnaOf(moonSign)], vashya: VASHYAS[vashyaOf(lons[1])],
    },
    arudha, special, jaimini: { atmakaraka: ak, karakamsha: varga(9, lons[ak]), upapada: arudha[11] },
    yogas: findYogas(signs, lagna, lons), mangal: mangalDosha(signs, lagna),
    shani: shaniPeriods(e, moonSign, jd, 90), waxing,
  };
}
/** Just what the list of charts shows; a small part of the work of a full chart. */
export async function chartSummary(b: Birth) {
  const { jd } = toJd(b.date, b.time, b.tz, b.offset), e = await ephemeris(), moon = e.graha(jd, 1).lon;
  return { lagna: signOf(e.houses(jd, b.lat, b.lon).asc), moon: signOf(moon), nak: nakOf(moon), pada: padaOf(moon) };
}
const norm12 = (x: number) => ((x % 12) + 12) % 12;
export type Chart = Awaited<ReturnType<typeof computeChart>>;

export async function computeTransits(jd: number, settings: Settings = DEFAULT_SETTINGS) {
  const e = await ephemeris(settings);
  const planets = e.grahas(jd).map((p, g) => ({ g, ...place(p.lon), retro: g < 7 && p.speed < 0 }));
  const next = ([[4, 8], [6, 12], [7, 12]] as const).flatMap(([g, step]) => ingresses(e, g, jd, jd + 1100, step).map(i => ({ g, ...i }))).sort((a, b) => a.jd - b.jd);
  return { jd, planets, next };
}
export type Transits = Awaited<ReturnType<typeof computeTransits>>;

export async function computeDay(date: string, p: { lat: number; lon: number; tz: string }, settings: Settings = DEFAULT_SETTINGS) {
  const e = await ephemeris(settings);
  const noon = toJd(date, '12:00', p.tz);
  const day = panchanga(e, noon.jd, p.lat, p.lon, noon.offset).day;
  // A panchanga day is described by what prevails at its sunrise.
  return { offset: noon.offset, ...panchanga(e, (day?.rise ?? noon.jd) + 1 / 86400, p.lat, p.lon, noon.offset) };
}
export type Day = Awaited<ReturnType<typeof computeDay>>;
