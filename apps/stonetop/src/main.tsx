import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/im-fell-english/latin-400-italic.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@dice-jar/browser/layout.css';
import '@dice-jar/app/structure.css';
import './styles/tokens.css';
import './styles/app.css';
import './styles/print.css';
import './theme.css';
import { startApp } from '@dice-jar/app';
import { game } from './game';

const loadGameLink = () => import('./custom/OldLinks').then((m) => ({ default: m.OldGameLink }));
const loadSheetLink = () => import('./custom/OldLinks').then((m) => ({ default: m.OldSheetLink }));

// Old links. `/game/:gameId/:playbook` comes last, but the router takes the most exact path in any order.
startApp(game, [
  { path: '/game/:gameId', load: loadGameLink },
  { path: '/game/:gameId/gm', load: loadGameLink },
  { path: '/game/:gameId/steading', load: loadGameLink },
  { path: '/game/:gameId/:playbook', load: loadSheetLink },
]);
