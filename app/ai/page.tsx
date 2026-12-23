import type { Metadata } from 'next';
import { headers } from 'next/headers';
export const metadata: Metadata = { title: 'Jataka for AI', description: 'Use Jataka kundlis from ChatGPT, Claude, Gemini and AI agents.' };

export default async function Page() {
  const h = await headers(), host = h.get('x-forwarded-host') ?? h.get('host'), o = `${h.get('x-forwarded-proto') ?? 'https'}://${host}`;
  return <div className="shell"><header className="bar"><a className="brand" href="/">Jataka</a><nav aria-label="Main"><a href="/">Open the app</a></nav></header>
    <main className="guide"><h1>Jataka for AI</h1><p>AI models guess planetary positions badly. Jataka calculates them, and the AI does the reading. Everything here is free and needs no key.</p>
      <h2>In any chat</h2><p>Open a chart, choose Ask AI, then Copy for AI. Paste it into ChatGPT, Claude, Gemini, Grok, DeepSeek or any other model. This always works.</p>
      <h2>With a link</h2><p>Give this to an AI that can open web pages, with your own details in it:</p><p className="linkbox">{o}/kundli?date=1947-08-15&amp;time=00:00&amp;place=New%20Delhi</p>
      <p>Or paste this once and then just chat:</p><p className="linkbox">Read {o}/llms.txt and use it to calculate my kundli. Ask me for my birth date, time and town first.</p>
      <h2>Connected to Claude</h2><ol><li>In Claude, open Customize, then Connectors.</li><li>Choose Add, then Add custom connector.</li><li>Name it Jataka and enter <code>{o}/mcp</code>. No sign-in is needed.</li><li>In a new chat, ask for a kundli with a birth date, time and town.</li></ol>
      <h2>Connected to ChatGPT</h2><ol><li>On the web, open <a href="https://chatgpt.com/plugins">ChatGPT Plugins</a>.</li><li>Choose the plus button, then Add custom MCP server.</li><li>Name it Jataka and enter <code>{o}/mcp</code> as the server URL.</li></ol><p>What you can add depends on your plan. For a Custom GPT, add an action and import <code>{o}/openapi.json</code>.</p>
      <h2>In Cursor, VS Code and other agents</h2><p>Add this to the MCP settings:</p><p className="linkbox">{`{ "mcpServers": { "jataka": { "url": "${o}/mcp" } } }`}</p>
      <h2>What it can calculate</h2><p>A full kundli, Vimshottari periods between any two dates, Ashtakoota matching, the panchanga for a day and town, and town coordinates. The full list is in <a href="/llms.txt">llms.txt</a>.</p>
      <h2>Privacy</h2><p>These links carry a birth date, time and place, but no name, and the app stores nothing from them. The hosting service may keep ordinary access logs. The AI you use sees what you give it.</p></main>
    <footer><a href="/">Jataka</a><a href="https://github.com/santoshmanaguli/jataka">Source code</a></footer></div>;
}
