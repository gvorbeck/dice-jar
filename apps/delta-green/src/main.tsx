import { Navigate, useParams } from 'react-router-dom';
import '@dice-jar/browser/layout.css';
import '@dice-jar/app/structure.css';
import './theme.css';
import { startApp } from '@dice-jar/app';
import { characterUrl } from '@dice-jar/game-id';
import { game } from './game';

// shortcut: forward old links, delete six months after the release that has it (a `planned` issue holds the date).
const OldAgentLink = () => {
  const { gameId = '', agentId = '' } = useParams();
  return <Navigate to={characterUrl(gameId, agentId)} replace />;
};

/** An old sheet link. It holds the sheet and names no game, so it gets its own page. */
const isSheet = () => location.pathname === '/' && location.hash.startsWith('#sheet=');
if (isSheet()) history.replaceState(null, '', `/sheet${location.hash}`);
addEventListener('hashchange', () => isSheet() && location.reload()); // the address was typed while the app is open
startApp(game, [
  { path: '/sheet', load: () => import('./custom/Shared') },
  { path: '/g/:gameId/a/:agentId', load: () => Promise.resolve({ default: OldAgentLink }) },
]);
