import { msToJd } from './dashas.ts';

/** Offset from UTC, in hours, that a zone used at a given instant (historical rules included). */
export function zoneOffset(ms: number, tz: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
    .formatToParts(ms).map(x => [x.type, x.value]));
  const wall = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return Math.round((wall - Math.floor(ms / 1000) * 1000) / 1000) / 3600;
}
export function toJd(date: string, time: string, tz: string, offset?: number | null) {
  const [y, m, d] = date.split('-').map(Number), [hh, mm, ss = 0] = time.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm, ss);
  let off = offset ?? zoneOffset(wall, tz);
  if (offset == null) off = zoneOffset(wall - off * 3600000, tz);
  return { jd: msToJd(wall - off * 3600000), offset: off };
}
