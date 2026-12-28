import '@fontsource/unifrakturcook/latin-700.css';
import '@fontsource/crimson-text/latin-400.css';
import '@fontsource/crimson-text/latin-700.css';
import '@fontsource/alegreya-sc/latin-700.css';
import '@dice-jar/browser/layout.css';
import '@dice-jar/app/structure.css';
import './styles/tokens.css';
import './styles/app.css';
import './styles/ornament.css';
import './styles/print.css';
import { startApp } from '@dice-jar/app';
import { game } from './game';

startApp(game, [
  { path: '/', load: () => import('./pages/Home') },
  { path: '/g/:gameId', load: () => import('./pages/Game') },
  { path: '/g/:gameId/c/:characterId', load: () => import('./pages/Character') },
]);
