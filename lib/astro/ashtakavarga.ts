import { houseFrom } from './constants.ts';

// RULES[target][source] = houses, counted from the source, that give a bindu.
// Sources: Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Lagna.
// BPHS readings, as used by Jagannatha Hora. Varahamihira differs in four places
// (Moon from Moon, Mars and Jupiter; Venus from Mars); every total is the same.
const RULES = [
  ['1,2,4,7,8,9,10,11','3,6,10,11','1,2,4,7,8,9,10,11','3,5,6,9,10,11,12','5,6,9,11','6,7,12','1,2,4,7,8,9,10,11','3,4,6,10,11,12'],
  ['3,6,7,8,10,11','1,3,6,7,9,10,11','2,3,5,6,10,11','1,3,4,5,7,8,10,11','1,2,4,7,8,10,11','3,4,5,7,9,10,11','3,5,6,11','3,6,10,11'],
  ['3,5,6,10,11','3,6,11','1,2,4,7,8,10,11','3,5,6,11','6,10,11,12','6,8,11,12','1,4,7,8,9,10,11','1,3,6,10,11'],
  ['5,6,9,11,12','2,4,6,8,10,11','1,2,4,7,8,9,10,11','1,3,5,6,9,10,11,12','6,8,11,12','1,2,3,4,5,8,9,11','1,2,4,7,8,9,10,11','1,2,4,6,8,10,11'],
  ['1,2,3,4,7,8,9,10,11','2,5,7,9,11','1,2,4,7,8,10,11','1,2,4,5,6,9,10,11','1,2,3,4,7,8,10,11','2,5,6,9,10,11','3,5,6,12','1,2,4,5,6,7,9,10,11'],
  ['8,11,12','1,2,3,4,5,8,9,11,12','3,4,6,9,11,12','3,5,6,9,11','5,8,9,10,11','1,2,3,4,5,8,9,10,11','3,4,5,8,9,10,11','1,2,3,4,5,8,9,11'],
  ['1,2,4,7,8,10,11','3,6,11','3,5,6,10,11,12','6,8,9,10,11,12','5,6,11,12','6,11,12','3,5,6,11','1,3,4,6,10,11'],
].map(r => r.map(h => h.split(',').map(Number)));

/** signs: Sun..Saturn then Lagna. Returns bindus by sign for each graha, and the total. */
export function ashtakavarga(signs: number[]) {
  const bav = RULES.map(rule => Array.from({ length: 12 }, (_, sign) =>
    rule.reduce((n, houses, src) => n + (houses.includes(houseFrom(signs[src], sign)) ? 1 : 0), 0)));
  const sav = Array.from({ length: 12 }, (_, s) => bav.reduce((n, row) => n + row[s], 0));
  return { bav, sav };
}
