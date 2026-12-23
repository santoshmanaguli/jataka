'use client';
import { useId } from 'react';
import { GRAHAS, GRAHA_ABBR, NAKSHATRAS, SIGNS } from '@/lib/astro/constants';

// Orbits in the order of the Surya Siddhanta: Earth in the middle, Chandra nearest, Shani farthest; Rahu and Ketu outside.
const ORBIT = [142, 62, 170, 90, 200, 116, 230, 253, 253], SIZE = [17, 10, 8, 7, 15, 9.5, 11.5, 8, 6];
const BODY = [['#fff6d8', '#ffb43c', '#e8641b'], ['#ffffff', '#c9cfdd', '#4a5166'], ['#ffb394', '#d2502c', '#3e1009'], ['#eef0e6', '#9fae9a', '#2c3733'], ['#fff0d2', '#d9a566', '#4b2c15'], ['#ffffff', '#f3dfb2', '#6b5630'], ['#fbeac2', '#cfae72', '#3d2f18'], ['#3a4266', '#12162c', '#05070f'], ['#e8f4ff', '#7fb4e6', '#1b3a63']];
const C = 320;

/** Where the nine grahas stand in the sidereal sky. The left end of the line is the rising point. */
export default function Sky({ lons, asc, retro, label }: { lons: number[]; asc: number; retro: boolean[]; label: string }) {
  const id = useId().replace(/[^\w-]/g, '');
  const turn = (lon: number) => ((180 + lon - asc) * Math.PI) / 180, at = (lon: number, r: number) => [C + r * Math.cos(turn(lon)), C - r * Math.sin(turn(lon))];
  const f = (n: number) => n.toFixed(1), line = (lon: number, a: number, b: number) => { const [x, y] = at(lon, a), [u, v] = at(lon, b); return `M${f(x)} ${f(y)}L${f(u)} ${f(v)}`; };
  const sun = at(lons[0], ORBIT[0]);
  const words = `${label}. ` + lons.map((l, g) => `${GRAHAS[g]} in ${SIGNS[Math.floor(l / 30)]}`).join(', ');
  return <svg className="sky" viewBox="0 0 640 640" role="img" aria-label={words}>
    <defs>
      {BODY.map((c, g) => { const [x, y] = at(lons[g], ORBIT[g]), d = Math.hypot(sun[0] - x, sun[1] - y) || 1; // each graha is lit from the side facing Surya
        return <radialGradient key={g} id={`${id}b${g}`} cx={f(0.5 + (g ? (0.3 * (sun[0] - x)) / d : 0))} cy={f(0.5 + (g ? (0.3 * (sun[1] - y)) / d : 0))} r={g ? '.75' : '.55'}><stop offset="0" stopColor={c[0]} /><stop offset=".5" stopColor={c[1]} /><stop offset="1" stopColor={c[2]} /></radialGradient>; })}
      <radialGradient id={id + 'glow'}><stop offset="0" stopColor="#ffbe55" stopOpacity=".55" /><stop offset=".35" stopColor="#ff9a3c" stopOpacity=".16" /><stop offset="1" stopColor="#ff9a3c" stopOpacity="0" /></radialGradient>
      <radialGradient id={id + 'e'} cx=".35" cy=".3"><stop offset="0" stopColor="#bfe6ff" /><stop offset=".5" stopColor="#2f7fc4" /><stop offset="1" stopColor="#0b2342" /></radialGradient>
    </defs>
    <path className="s-below" d={`M${C - 268} ${C}A268 268 0 0 0 ${C + 268} ${C}Z`} />
    {[...new Set(ORBIT)].map(r => <circle key={r} cx={C} cy={C} r={r} className="s-orbit" />)}
    <circle cx={C} cy={C} r="268" className="s-ring" /><circle cx={C} cy={C} r="304" className="s-ring" />
    <path className="s-ring" d={SIGNS.map((_, i) => line(i * 30, 268, 304)).join('')} /><path className="s-tick" d={NAKSHATRAS.map((_, i) => line((i * 40) / 3, 304, 312)).join('')} />
    {SIGNS.map((s, i) => { const [x, y] = at(i * 30 + 15, 286); return <text key={s} x={f(x)} y={f(y + 6)} className="s-sign" textAnchor="middle">{['Mes', 'Vri', 'Mit', 'Kar', 'Sim', 'Kan', 'Tul', 'Vrs', 'Dha', 'Mak', 'Kum', 'Mee'][i]}</text>; })}
    <path className="s-horizon" d={`M8 ${C}H632`} /><path className="s-rise" d={`M2 ${C - 9}L18 ${C}L2 ${C + 9}Z`} />
    <circle cx={C} cy={C} r="11" fill={`url(#${id}e)`} />
    {lons.map((l, g) => { const [x, y] = at(l, ORBIT[g]), s = SIZE[g], left = x > 520, tx = x + (left ? -1 : 1) * (s + (g === 6 ? 13 : 6));
      return <g key={g} className="s-body" style={{ '--i': g } as React.CSSProperties}>
        <g className="s-move">
          {g === 0 && <circle cx={f(x)} cy={f(y)} r="70" fill={`url(#${id}glow)`} />}
          {g === 7 && <circle cx={f(x)} cy={f(y)} r="10" className="s-corona" />}
          {g === 8 && <path className="s-tail" d={line(l, ORBIT[8], ORBIT[8] - 34)} />}
          <circle cx={f(x)} cy={f(y)} r={s} fill={`url(#${id}b${g})`} />
          {g === 4 && <path className="s-band" d={`M${f(x - 14)} ${f(y - 4)}H${f(x + 14)}M${f(x - 14.5)} ${f(y + 3)}H${f(x + 14.5)}`} />}
          {g === 6 && <ellipse cx={f(x)} cy={f(y)} rx="21" ry="6" className="s-saturn" transform={`rotate(-18 ${f(x)} ${f(y)})`} />}
        </g>
        <text x={f(tx)} y={f(y + 7)} textAnchor={left ? 'end' : 'start'} className="s-name">{GRAHA_ABBR[g]}{retro[g] && <tspan fontSize="13" dy="-7">R</tspan>}</text>
      </g>; })}
  </svg>;
}
