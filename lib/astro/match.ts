import { GANA, GANAS, NADIS, NATURAL, SIGNS, SIGN_LORD, VARNAS, VASHYAS, YONI, YONIS, GRAHAS, nadiOf, nakOf, norm, signOf, varnaOf, vashyaOf } from './constants.ts';

const YONI_POINTS = ['42232221011321','24332222312320','23421213312031','33242111122202','22124212210211','22212402213321','22111042222212','12312224303221','03312223412221','11121120141121','12220323214221','33022322212432','22301212222342','10121121111224'].map(r => [...r].map(Number));
// Rows: bride. Columns: groom. Chatushpada, Manava, Jalachara, Vanachara, Keeta
const VASHYA_POINTS = [[2, 1, 1, 0, 1], [1, 2, 0.5, 0, 1], [1, 0.5, 2, 1, 1], [0, 0, 1, 2, 0], [1, 1, 1, 0, 2]];
const GANA_POINTS = [[6, 6, 0], [5, 6, 0], [1, 0, 6]];

export type Koota = { name: string; about: string; max: number; score: number; bride: string; groom: string; note?: string };
export function ashtakoota(brideMoon: number, groomMoon: number) {
  const b = { nak: nakOf(brideMoon), s: signOf(brideMoon) }, g = { nak: nakOf(groomMoon), s: signOf(groomMoon) };
  const bl = SIGN_LORD[b.s], gl = SIGN_LORD[g.s];
  const tara = (from: number, to: number) => ((to - from + 27) % 27) % 9 + 1;
  const tb = tara(b.nak, g.nak), tg = tara(g.nak, b.nak), ok = (t: number) => ![3, 5, 7].includes(t);
  const f = [NATURAL[bl][gl], NATURAL[gl][bl]].sort((x, y) => y - x).join();
  const maitri = bl === gl ? 5 : ({ '1,1': 5, '1,0': 4, '0,0': 3, '1,-1': 1, '0,-1': 0.5, '-1,-1': 0 } as Record<string, number>)[f];
  const d = (g.s - b.s + 12) % 12 + 1, bhakoot = [2, 12, 5, 9, 6, 8].includes(d) ? 0 : 7;
  const nb = nadiOf(b.nak), ng = nadiOf(g.nak);
  const back = (b.s - g.s + 12) % 12 + 1;
  const kootas: Koota[] = [
    { name: 'Varna', about: 'Temperament and outlook', max: 1, score: varnaOf(g.s) <= varnaOf(b.s) ? 1 : 0, bride: VARNAS[varnaOf(b.s)], groom: VARNAS[varnaOf(g.s)] },
    { name: 'Vashya', about: 'Mutual pull', max: 2, score: VASHYA_POINTS[vashyaOf(norm(brideMoon))][vashyaOf(norm(groomMoon))], bride: VASHYAS[vashyaOf(norm(brideMoon))], groom: VASHYAS[vashyaOf(norm(groomMoon))] },
    { name: 'Tara', about: 'Well-being and fortune', max: 3, score: (ok(tb) ? 1.5 : 0) + (ok(tg) ? 1.5 : 0), bride: `Tara ${tg}`, groom: `Tara ${tb}` },
    { name: 'Yoni', about: 'Intimacy', max: 4, score: YONI_POINTS[YONI[b.nak]][YONI[g.nak]], bride: YONIS[YONI[b.nak]], groom: YONIS[YONI[g.nak]] },
    { name: 'Graha Maitri', about: 'Friendship of mind', max: 5, score: maitri, bride: GRAHAS[bl], groom: GRAHAS[gl] },
    { name: 'Gana', about: 'Nature', max: 6, score: GANA_POINTS[GANA[b.nak]][GANA[g.nak]], bride: GANAS[GANA[b.nak]], groom: GANAS[GANA[g.nak]] },
    { name: 'Bhakoot', about: 'Family and prosperity', max: 7, score: bhakoot, bride: SIGNS[b.s], groom: SIGNS[g.s], note: bhakoot ? undefined : `${Math.min(d, back)}/${Math.max(d, back)} position${bl === gl || NATURAL[bl][gl] + NATURAL[gl][bl] === 2 ? '; many traditions cancel this because the sign lords are the same or friends' : ''}` },
    { name: 'Nadi', about: 'Health and children', max: 8, score: nb === ng ? 0 : 8, bride: NADIS[nb], groom: NADIS[ng], note: nb === ng ? (b.s === g.s && b.nak !== g.nak ? 'Same nadi; many traditions cancel it for the same rashi with different nakshatras' : 'Same nadi') : undefined },
  ];
  return { kootas, total: kootas.reduce((n, k) => n + k.score, 0) };
}
