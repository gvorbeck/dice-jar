import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/wellfleet/latin-400.css';
import '@dice-jar/browser/layout.css';
import { blurOnLeave } from '@dice-jar/browser';
import { reloadOnMissingChunk } from '@dice-jar/stale-build';
import App from './App.tsx';
import { migrateOldStores } from './lib/localState';

migrateOldStores();

reloadOnMissingChunk();
blurOnLeave();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
