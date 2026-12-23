import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/unifrakturcook/latin-700.css';
import '@fontsource/crimson-text/latin-400.css';
import '@fontsource/crimson-text/latin-700.css';
import '@fontsource/alegreya-sc/latin-700.css';
import '@dice-jar/browser/layout.css';
import './styles/tokens.css';
import './styles/app.css';
import './styles/ornament.css';
import './styles/print.css';
import { App } from './App';
import { blurOnLeave } from '@dice-jar/browser';
import { reloadOnMissingChunk } from '@dice-jar/stale-build';

reloadOnMissingChunk();
blurOnLeave();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
