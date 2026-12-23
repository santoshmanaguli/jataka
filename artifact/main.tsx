import { createRoot } from 'react-dom/client';
import '@fontsource/tiro-devanagari-sanskrit/latin-400.css';
import '@fontsource/tiro-devanagari-sanskrit/latin-ext-400.css';
import '@fontsource/mukta/latin-400.css';
import '@fontsource/mukta/latin-500.css';
import '@fontsource/mukta/latin-700.css';
import '@/app/globals.css';
import App from '@/components/App';
createRoot(document.getElementById('app')!).render(<App />);
