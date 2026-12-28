import { Navigate, useParams } from 'react-router-dom';
import '@dice-jar/browser/layout.css';
import '@dice-jar/app/structure.css';
import './styles/tokens.css';
import './styles/app.css';
import './styles/print.css';
import './theme.css';
import { startApp } from '@dice-jar/app';
import { characterUrl } from '@dice-jar/game-id';
import { reloadOnMissingChunk } from '@dice-jar/stale-build';
import { game } from './game';

// shortcut: forward old links, delete six months after the release that has it (a `planned` issue holds the date).
const OldAgentLink = () => {
  const { gameId = '', agentId = '' } = useParams();
  return <Navigate to={characterUrl(gameId, agentId)} replace />;
};

/** An old sheet link. It has its own page, because the link holds the sheet and names no game. */
const isSheet = () => location.pathname === '/' && location.hash.startsWith('#sheet=');
const start = () =>
  startApp(game, [
    { path: '/g/:gameId/c/:agentId', load: () => import('./pages/Agent') },
    { path: '/g/:gameId/a/:agentId', load: () => Promise.resolve({ default: OldAgentLink }) },
  ]);
let shared = false;
if (isSheet()) {
  reloadOnMissingChunk(); // before the file below, which a new release can delete
  void import('./pages/Shared').then(({ startShared }) => {
    shared = startShared(location.hash);
    if (!shared) start(); // the link holds no sheet
  });
} else start();
// A sheet that saves to its URL uses replaceState, which gives no event. So the address was typed or a link was followed.
addEventListener('hashchange', () => (shared || isSheet()) && location.reload());
