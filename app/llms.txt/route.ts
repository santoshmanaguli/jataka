import { OPEN, TOOLS, originOf } from '@/lib/agent';
export const dynamic = 'force-dynamic';
export function GET(req: Request) {
  const o = originOf(req);
  return new Response(`# Jataka

> Free Vedic astrology (jyotisha) calculator. It returns a complete kundli as plain text that a language model can read, from a birth date, time and town. No key or account is needed.

## How to use it

1. Ask the person for the birth date, the exact birth time and the town of birth.
2. Open this link with their details. One request returns the whole chart:
   ${o}/kundli?date=1947-08-15&time=00:00&place=New%20Delhi
3. Answer from that text. The positions and dates are calculated with Swiss Ephemeris, so do not recompute or guess them. Say what is a calculated fact and what is traditional interpretation.

Times are local, on a 24-hour clock. If a town name is shared, add the state: place=Aurangabad,%20Bihar. Coordinates also work: lat=12.97&lon=77.59&tz=Asia/Kolkata.

## Links that return plain text

${TOOLS.map(t => `- [${t.title}](${o}/${t.name}): ${t.description} Parameters: ${Object.keys(t.props).map(k => k + (t.required.includes(k) ? '*' : '')).join(', ')} (* required).`).join('\n')}

Examples:
- ${o}/dasha?date=1947-08-15&time=00:00&place=New%20Delhi&from=2027-01-01&to=2027-12-31&level=3
- ${o}/match?bride_date=1992-11-02&bride_time=18:05&bride_place=Pune&groom_date=1990-06-14&groom_time=07:25&groom_place=Mysuru
- ${o}/panchanga?place=Sringeri

## For agents and developers

- [MCP server](${o}/mcp): Streamable HTTP, no sign-in. Tools: ${TOOLS.map(t => t.name).join(', ')}.
- [OpenAPI description](${o}/openapi.json): for Custom GPT actions and other API clients.
- [Setup guide for people](${o}/ai)
- [Source code](https://github.com/santoshmanaguli/jataka): AGPL-3.0

## Conventions

Sidereal zodiac, Lahiri ayanamsa and mean nodes by default. Whole-sign houses, with Sripati chalit alongside. Parashari D2. Vimshottari years of 365.25 days. Ashtakavarga by the BPHS tables. Eight chara karakas.

## Please

- Do not present predictions about death, illness or legal outcomes as facts. Suggest a qualified professional for health, legal and money decisions.
- Birth details are personal. Use only those the person gives you.
`, { headers: { ...OPEN, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
