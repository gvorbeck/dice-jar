import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/grenze-gotisch/latin-700.css';
import '@fontsource/grenze-gotisch/latin-800.css';
import '@fontsource/grenze-gotisch/latin-900.css';
import '@fontsource/big-shoulders-display/latin-800';
import '@fontsource/big-shoulders-display/latin-900';
import '@fontsource/archivo/latin-400.css';
import '@fontsource/archivo/latin-700.css';
import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/courier-prime/latin-700.css';
import '@fontsource/jacquard-24/latin-400.css';
import '@fontsource/rubik-wet-paint/latin-400.css';
import './styles/tokens.css';
import './styles/corpseroll.css';
import './styles/app.css';
import { App } from './App';
import { reloadForNewBuild } from '@dice-jar/stale-build';

// Vite fires this when a lazily loaded file is missing, which after a deploy means this tab is running an old build.
addEventListener('vite:preloadError', (e) => {
  if (reloadForNewBuild()) e.preventDefault();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
