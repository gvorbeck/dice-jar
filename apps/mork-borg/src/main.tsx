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
import '@dice-jar/browser/layout.css';
import '@dice-jar/app/structure.css';
import './styles/tokens.css';
import './styles/corpseroll.css';
import './styles/app.css';
import './styles/print.css';
import { startApp } from '@dice-jar/app';
import { game } from './game';

startApp(game, [
  { path: '/', load: () => import('./pages/Home') },
  { path: '/g/:gameId', load: () => import('./pages/Game') },
  { path: '/g/:gameId/c/:characterId', load: () => import('./pages/Character') },
]);
