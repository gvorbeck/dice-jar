import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@dice-jar/browser/layout.css';
import './styles/tokens.css';
import './styles/app.css';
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
