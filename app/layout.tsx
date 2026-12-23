import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import '@fontsource/michroma/latin-400.css';
import '@fontsource/mukta/devanagari-500.css';
import '@fontsource/mukta/latin-400.css';
import '@fontsource/mukta/latin-500.css';
import '@fontsource/mukta/latin-700.css';
import './globals.css';
import Cosmos from '@/components/Cosmos';

export const metadata: Metadata = { title: 'Jataka: your full kundli, ready for any AI', description: 'Free Vedic birth chart calculator. Get D1 to D60, dashas, Shadbala and yogas, then ask ChatGPT, Claude or Gemini about them.', alternates: { types: { 'text/plain': '/llms.txt' } }, appleWebApp: { capable: true, title: 'Jataka' } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#05070f', colorScheme: 'dark' };
export default async function Root({ children }: { children: React.ReactNode }) {
  await connection(); // each page carries its own script nonce, so none can be prebuilt
  return <html lang="en"><body><Cosmos />{children}</body></html>;
}
