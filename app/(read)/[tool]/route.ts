import { OPEN, caller, fairUse, originOf, tool } from '@/lib/agent';
import { Fail } from '@/lib/input';

export const dynamic = 'force-dynamic';
const text = (body: string, status = 200) => new Response(body, { status, headers: { ...OPEN, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });

export async function GET(req: Request, ctx: { params: Promise<{ tool: string }> }) {
  const t = tool((await ctx.params).tool), origin = originOf(req);
  if (!t) return text(`Not found. The guide for AI agents is at ${origin}/llms.txt\n`, 404);
  const args = Object.fromEntries(new URL(req.url).searchParams);
  try {
    fairUse(caller(req.headers));
    return text(await t.run(args, origin));
  } catch (e) {
    if (e instanceof Fail) return text(`${e.message}\n\nParameters for /${t.name}:\n${Object.entries(t.props).map(([k, p]) => `- ${k}${t.required.includes(k) ? ' (required)' : ''}: ${p.description}`).join('\n')}\n\nGuide: ${origin}/llms.txt\n`, e.status);
    console.error('read failure', e instanceof Error ? e.name : 'unknown');
    return text('Something failed on the server. Try again.\n', 500);
  }
}
export const OPTIONS = () => new Response(null, { status: 204, headers: OPEN });
