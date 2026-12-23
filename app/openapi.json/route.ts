import { OPEN, TOOLS, originOf } from '@/lib/agent';
export const dynamic = 'force-dynamic';
export function GET(req: Request) {
  const answer = (description: string) => ({ description, content: { 'text/plain': { schema: { type: 'string' } } } });
  return Response.json({
    openapi: '3.1.0', info: { title: 'Jataka', version: '1.0.0', description: 'Vedic astrology calculations as text for language models. Birth details need a date, a local time, and either a town or lat, lon and tz.' }, servers: [{ url: originOf(req) }],
    paths: Object.fromEntries(TOOLS.map(t => ['/' + t.name, { get: {
      operationId: t.name, summary: t.title, description: t.description.slice(0, 300),
      parameters: Object.entries(t.props).map(([name, p]) => ({ name, in: 'query', required: t.required.includes(name), description: p.description, schema: { type: p.type, ...(p.enum ? { enum: p.enum } : {}) } })),
      responses: { 200: answer('Markdown text'), 400: answer('What to correct'), 404: answer('Place not found'), 429: answer('Too many requests') },
    } }])),
  }, { headers: { ...OPEN, 'Cache-Control': 'public, max-age=3600' } });
}
