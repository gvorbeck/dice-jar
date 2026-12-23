import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { blurOnLeave } from '@dice-jar/browser';
import { reloadOnMissingChunk } from '@dice-jar/stale-build';
import { App } from './App';
import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/im-fell-english/latin-400-italic.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@dice-jar/browser/layout.css';
import './styles/tokens.css';
import './styles/app.css';
import './styles/print.css';

reloadOnMissingChunk();
blurOnLeave();

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
