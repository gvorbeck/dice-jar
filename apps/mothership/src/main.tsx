import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-400.css';
import '@dice-jar/browser/layout.css';
import '@dice-jar/app/structure.css';
import './styles/tokens.css';
import './styles/app.css';
import './styles/print.css';
import { startApp } from '@dice-jar/app';
import { Backdrop } from './custom/Backdrop';
import { game } from './game';

startApp(game, [
  { path: '/', load: () => import('./pages/Home') },
  { path: '/g/:gameId', load: () => import('./pages/Game') },
  { path: '/g/:gameId/c/:characterId', load: () => import('./pages/Character') },
  { path: '/g/:gameId/s/:shipId', load: () => import('./pages/Ship') },
]);

createRoot(document.getElementById('backdrop')!).render(
  <StrictMode>
    <Backdrop />
  </StrictMode>,
);
