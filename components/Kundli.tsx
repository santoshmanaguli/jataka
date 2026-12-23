'use client';
import { GRAHA_ABBR, GRAHAS, SIGNS } from '@/lib/astro/constants';
import { dms } from './lib';

type Props = { lagna: number; signs: number[]; style: 'south' | 'north'; title: string; sub?: string; degs?: number[]; lagnaDeg?: number; retro?: boolean[]; numbers?: number[] };
// South Indian: signs are fixed. Column, row of each sign on a 4 x 4 grid, Mesha first.
const CELL = [[1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1], [0, 0]];
// North Indian: houses are fixed. Centre of each house, and where its sign number sits.
const HOUSE = [[200, 92], [100, 44], [44, 100], [100, 200], [44, 300], [100, 356], [200, 308], [300, 356], [356, 300], [300, 200], [356, 100], [300, 44]];
const NUM = [[200, 178], [100, 84], [84, 104], [178, 204], [84, 304], [100, 324], [200, 232], [300, 324], [318, 304], [222, 204], [318, 104], [300, 84]];
const SHORT = ['Mes', 'Vri', 'Mit', 'Kar', 'Sim', 'Kan', 'Tul', 'Vrs', 'Dha', 'Mak', 'Kum', 'Mee'];

export default function Kundli({ lagna, signs, style, title, sub, degs, lagnaDeg, retro, numbers }: Props) {
  const inSign = (s: number) => signs.map((x, g) => (x === s ? g : -1)).filter(g => g >= 0);
  const label = `${title}: Lagna ${SIGNS[lagna]}; ` + signs.map((s, g) => `${GRAHAS[g]} ${SIGNS[s]}`).join(', ');
  const detail = !!degs;
  const items = (s: number) => [...(s === lagna ? [-1] : []), ...inSign(s)];
  const word = (g: number) => (g < 0 ? 'La' : GRAHA_ABBR[g]);
  const stack = (cx: number, cy: number, s: number, cols: number, colW: number) => {
    const list = items(s), n = list.length;
    if (!n) return null;
    const useCols = n > (detail ? 3 : 2) || cols > 2 ? Math.min(cols, n) : 1, rows = Math.ceil(n / useCols);
    const deg = detail && useCols === 1, size = n > 4 ? 15 : 18, lh = n > 4 ? 18 : 21;
    return list.map((g, i) => {
      const r = Math.floor(i / useCols), inRow = Math.min(useCols, n - r * useCols), c = i % useCols;
      return <text key={g} x={cx + (c - (inRow - 1) / 2) * colW} y={cy + (r - (rows - 1) / 2) * lh + size * 0.35} fontSize={size} className={g < 0 ? 'k-la' : 'k-g'} textAnchor="middle">
        {word(g)}{g >= 0 && retro?.[g] && <tspan fontSize="11" dy="-6">R</tspan>}{deg && <tspan className="k-deg" fontSize="12" dx="4" dy={g >= 0 && retro?.[g] ? 6 : 0}>{dms(g < 0 ? lagnaDeg! : degs![g]).split('°')[0]}°</tspan>}
      </text>;
    });
  };
  return (
    <figure className="kundli">
      <svg viewBox="0 0 400 400" role="img" aria-label={label}>
        {style === 'south' ? <>
          {CELL.map(([x, y], s) => <g key={s}>
            <rect x={x * 100} y={y * 100} width="100" height="100" className={s === lagna ? 'k-cell k-lagna' : 'k-cell'} />
            {s === lagna && <path d={`M${x * 100} ${y * 100 + 26}L${x * 100 + 26} ${y * 100}`} className="k-mark" />}
            <text x={x * 100 + 93} y={y * 100 + 94} textAnchor="end" className="k-sign" fontSize="11">{numbers ? numbers[s] : SHORT[s]}</text>
            {stack(x * 100 + 50, y * 100 + 48, s, 2, 42)}
          </g>)}
          <text x="200" y={sub ? 196 : 207} textAnchor="middle" className="k-title" fontSize="25">{title}</text>
          {sub && <text x="200" y="222" textAnchor="middle" className="k-sub" fontSize="14">{sub}</text>}
        </> : <>
          <path d="M200 0L300 100L200 200L100 100Z" className="k-lagna" />
          <path d="M1 1H399V399H1ZM0 0L400 400M400 0L0 400M200 0L400 200L200 400L0 200Z" className="k-line" />
          {HOUSE.map(([x, y], h) => { const s = (lagna + h) % 12; return <g key={h}>
            <text x={NUM[h][0]} y={NUM[h][1]} textAnchor="middle" className="k-sign" fontSize="13">{numbers ? numbers[s] : s + 1}</text>
            {stack(x, y - (h === 0 ? 4 : 0), s, [1, 5, 7, 11].includes(h) ? 4 : 2, 34)}
          </g>; })}
        </>}
      </svg>
      {style === 'north' && <figcaption>{title}{sub && <small>{sub}</small>}</figcaption>}
    </figure>
  );
}
