import { norm } from './constants.ts';

export const VARGAS: { n: number; name: string; about: string }[] = [
  { n: 1, name: 'Rashi', about: 'Body and life as a whole' },
  { n: 2, name: 'Hora', about: 'Wealth' },
  { n: 3, name: 'Drekkana', about: 'Siblings, courage' },
  { n: 4, name: 'Chaturthamsha', about: 'Home, property' },
  { n: 5, name: 'Panchamsha', about: 'Fame, authority' },
  { n: 6, name: 'Shashthamsha', about: 'Health, disputes' },
  { n: 7, name: 'Saptamsha', about: 'Children' },
  { n: 8, name: 'Ashtamsha', about: 'Sudden events' },
  { n: 9, name: 'Navamsha', about: 'Dharma, spouse, inner strength' },
  { n: 10, name: 'Dashamsha', about: 'Career and karma' },
  { n: 12, name: 'Dwadashamsha', about: 'Parents, lineage' },
  { n: 16, name: 'Shodashamsha', about: 'Vehicles, comforts' },
  { n: 20, name: 'Vimshamsha', about: 'Upasana, spiritual practice' },
  { n: 24, name: 'Siddhamsha', about: 'Learning' },
  { n: 27, name: 'Bhamsha', about: 'Strengths and weaknesses' },
  { n: 30, name: 'Trimshamsha', about: 'Adversity' },
  { n: 40, name: 'Khavedamsha', about: 'Maternal legacy' },
  { n: 45, name: 'Akshavedamsha', about: 'Paternal legacy, character' },
  { n: 60, name: 'Shashtyamsha', about: 'Past karma, all matters' },
];

/** Sign (0-11) occupied in a divisional chart, by the Parashari rules. */
export function varga(n: number, longitude: number): number {
  const lon = norm(longitude);
  const s = Math.floor(lon / 30), d = lon % 30;
  const p = Math.min(n - 1, Math.floor((d * n) / 30 + 1e-10));
  const odd = s % 2 === 0; // Mesha is the first, "odd", sign
  const mod = s % 3;       // 0 movable, 1 fixed, 2 dual
  switch (n) {
    case 1: return s;
    case 2: return (p === 0) === odd ? 4 : 3;
    case 3: return (s + p * 4) % 12;
    case 4: return (s + p * 3) % 12;
    case 5: return (odd ? [0, 10, 8, 2, 6] : [1, 5, 11, 9, 7])[p];
    case 6: return ((odd ? 0 : 6) + p) % 12;
    case 7: return (s + (odd ? 0 : 6) + p) % 12;
    case 8: return ([0, 8, 4][mod] + p) % 12;
    case 9: return (s * 9 + p) % 12;
    case 10: return (s + (odd ? 0 : 8) + p) % 12;
    case 12: return (s + p) % 12;
    case 16: return ([0, 4, 8][mod] + p) % 12;
    case 20: return ([0, 8, 4][mod] + p) % 12;
    case 24: return ((odd ? 4 : 3) + p) % 12;
    case 27: return (s * 27 + p) % 12;
    case 30: {
      const table = odd ? [[5, 0], [10, 10], [18, 8], [25, 2], [30, 6]] : [[5, 1], [12, 5], [20, 11], [25, 9], [30, 7]];
      return table.find(([to]) => d < to)![1];
    }
    case 40: return ((odd ? 0 : 6) + p) % 12;
    case 45: return ([0, 4, 8][mod] + p) % 12;
    case 60: return (s + p) % 12;
    default: throw new Error(`Unsupported varga D${n}`);
  }
}
