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
import type { ComponentType } from 'react';
import { startApp } from '@dice-jar/app';
import { game } from './game';

/** A page that the app still has itself, with what it needs around it. */
const old = async (page: Promise<ComponentType>) => {
  const [{ oldPage }, Page] = await Promise.all([import('./pages/OldPage'), page]);
  return oldPage(Page);
};
/** The sheet, and the parts of it that load on first use: the page does not wait for them, and they are here when the connection goes. */
const loadSheet = () => {
  import('./pages/CharacterPlaybook/parts').then((m) => m.loadParts()).catch(() => {}); // `lazy` reports a failed load
  return import('./pages/CharacterPlaybook/CharacterPlaybook').then((m) => m.CharacterPlaybook);
};
const loadGm = () => import('./pages/GmPlaybook/GmPlaybook').then((m) => m.GmPlaybook);
const loadSteading = () => import('./pages/SteadingPlaybook/SteadingPlaybook').then((m) => m.SteadingPlaybook);
const loadOldGame = () => import('./pages/OldLinks').then((m) => m.OldGameLink);
const loadOldSheet = () => import('./pages/OldLinks').then((m) => m.OldSheetLink);

startApp(game, [
  { path: '/g/:gameId/gm', load: () => old(loadGm()) },
  { path: '/g/:gameId/steading', load: () => old(loadSteading()) },
  { path: '/g/:gameId/c/:characterId', load: () => old(loadSheet()) },
  // Old links. `/game/:gameId/:playbook` comes last, but the router takes the most exact path in any order.
  { path: '/game/:gameId', load: () => old(loadOldGame()) },
  { path: '/game/:gameId/gm', load: () => old(loadOldGame()) },
  { path: '/game/:gameId/steading', load: () => old(loadOldGame()) },
  { path: '/game/:gameId/:playbook', load: () => old(loadOldSheet()) },
]);
