// Model Context Protocol over stateless Streamable HTTP: one JSON answer per request.
import { OPEN, TOOLS, caller, fairUse, originOf, tool } from '@/lib/agent';
import { Fail } from '@/lib/input';

export const dynamic = 'force-dynamic';
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, any> };

async function answer(m: Rpc, req: Request) {
  const ok = (result: unknown) => ({ jsonrpc: '2.0', id: m.id, result }), bad = (code: number, message: string) => ({ jsonrpc: '2.0', id: m.id ?? null, error: { code, message } });
  if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return bad(-32600, 'Invalid request');
  if (m.id === undefined) return null; // a notification
  switch (m.method) {
    case 'initialize': return ok({
      protocolVersion: VERSIONS.includes(m.params?.protocolVersion) ? m.params!.protocolVersion : VERSIONS[1], capabilities: { tools: {} }, serverInfo: { name: 'jataka', title: 'Jataka', version: '1.0.0' },
      instructions: 'Calculates Vedic astrology charts. Ask the person for birth date, exact time and town, then call kundli once and answer from its result. Positions and dates come from Swiss Ephemeris; do not recompute them.',
    });
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: TOOLS.map(t => ({ name: t.name, title: t.title, description: t.description, inputSchema: { type: 'object', properties: t.props, required: t.required, additionalProperties: false }, annotations: { title: t.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } })) });
    case 'tools/call': {
      const t = tool(String(m.params?.name));
      if (!t) return bad(-32602, 'Unknown tool');
      try { return ok({ content: [{ type: 'text', text: await t.run(m.params?.arguments ?? {}, originOf(req)) }] }); }
      catch (e) {
        if (!(e instanceof Fail)) console.error('mcp failure', e instanceof Error ? e.name : 'unknown');
        return ok({ content: [{ type: 'text', text: e instanceof Fail ? e.message : 'Something failed on the server. Try again.' }], isError: true });
      }
    }
    default: return bad(-32601, 'Method not found');
  }
}
export async function POST(req: Request) {
  const headers = { ...OPEN, 'Cache-Control': 'no-store' };
  try { fairUse(caller(req.headers)); } catch { return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Too many requests' } }, { status: 429, headers }); }
  if (Number(req.headers.get('content-length') ?? 0) > 200_000) return new Response(null, { status: 413, headers });
  const body = await req.json().catch(() => null) as Rpc | Rpc[] | null;
  if (!body) return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400, headers });
  if (Array.isArray(body)) {
    const all = []; for (const m of body.slice(0, 10)) { const r = await answer(m, req); if (r) all.push(r); }
    return all.length ? Response.json(all, { headers }) : new Response(null, { status: 202, headers });
  }
  const r = await answer(body, req);
  return r ? Response.json(r, { headers }) : new Response(null, { status: 202, headers });
}
const none = () => new Response(null, { status: 405, headers: { ...OPEN, Allow: 'POST, OPTIONS' } });
export { none as GET, none as DELETE };
export const OPTIONS = () => new Response(null, { status: 204, headers: OPEN });
