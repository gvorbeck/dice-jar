import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/syne/latin-700.css';
import '@fontsource/syne/latin-800.css';
import '@fontsource/space-grotesk/latin-400.css';
import '@fontsource/space-grotesk/latin-600.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/wellfleet/latin-400.css';
import '@fontsource/unifrakturcook/latin-700.css';
import '@fontsource/alegreya-sc/latin-700.css';
import '@fontsource/crimson-text/latin-400.css';
import '@fontsource/grenze-gotisch/latin-900.css';
import '@fontsource/big-shoulders-display/latin-900';
import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/rubik-wet-paint/latin-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-400.css';
import './styles/tokens.css';
import './styles/app.css';
import { App } from './App';
import { Privacy } from './Privacy';
import { Terms } from './Terms';

const root = document.getElementById('root')!;
const PAGES = { privacy: Privacy, terms: Terms };
const Page = PAGES[root.dataset['page'] as keyof typeof PAGES] ?? App;
createRoot(root).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);
