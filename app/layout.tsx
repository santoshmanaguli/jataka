import type { Metadata, Viewport } from 'next';
import '@fontsource/tiro-devanagari-sanskrit/latin-400.css';
import '@fontsource/tiro-devanagari-sanskrit/latin-ext-400.css';
import '@fontsource/tiro-devanagari-sanskrit/devanagari-400.css';
import '@fontsource/mukta/latin-400.css';
import '@fontsource/mukta/latin-500.css';
import '@fontsource/mukta/latin-700.css';
import './globals.css';

export const metadata: Metadata = { title: 'Jataka', description: 'A private book of kundlis', robots: { index: false, follow: false }, appleWebApp: { capable: true, title: 'Jataka' } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: [{ media: '(prefers-color-scheme: light)', color: '#eef4f0' }, { media: '(prefers-color-scheme: dark)', color: '#0d211c' }] };
export default function Root({ children }: { children: React.ReactNode }) { return <html lang="en"><body>{children}</body></html>; }
