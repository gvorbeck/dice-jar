import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { GlobalAlerts, Loading, ToastEntry, ToastProvider, usePreload } from '@dice-jar/browser';
import { characterUrl } from '@dice-jar/game-id';
import { ErrorBoundary } from './ErrorBoundary';

// Each page is its own chunk. All are fetched after the first render, so that one not opened yet also opens offline.
const loadHome = () => import('./pages/Home');
const loadGame = () => import('./pages/Game');
const loadAgent = () => import('./pages/Agent');
const loadShared = () => import('./pages/Shared');
const Home = lazy(loadHome);
const Game = lazy(loadGame);
const Agent = lazy(loadAgent);
const Shared = lazy(loadShared);
const loadPages = () => Promise.all([loadHome(), loadGame(), loadAgent(), loadShared(), import('./HandlerPanels')]);

const useHash = () => {
  const [hash, setHash] = useState(location.hash);
  // Only hashchange updates it: replaceState edits fire none, so a live sheet saving to its URL never remounts.
  useEffect(() => {
    const h = () => setHash(location.hash);
    addEventListener('hashchange', h);
    return () => removeEventListener('hashchange', h);
  }, []);
  return hash;
};

const Root = () => {
  const hash = useHash();
  return hash.startsWith('#sheet=') ? <Shared hash={hash} /> : <Home />;
};

// shortcut: forward old links, delete six months after the release that has it (a `planned` issue holds the date).
const OldAgentLink = () => {
  const { gameId = '', agentId = '' } = useParams();
  return <Navigate to={characterUrl(gameId, agentId)} replace />;
};

export const App = () => {
  usePreload(loadPages);
  const { pathname } = useLocation();
  return (
    <ToastProvider Entry={ToastEntry}>
      <GlobalAlerts app="delta-green" />
      <ErrorBoundary key={pathname}>
        <Suspense fallback={<Loading className="page" lines={[28, 40, 18]} />}>
          <Routes>
            <Route path="/" element={<Root />} />
            <Route path="/g/:gameId" element={<Game />} />
            <Route path="/g/:gameId/c/:agentId" element={<Agent />} />
            <Route path="/g/:gameId/a/:agentId" element={<OldAgentLink />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </ToastProvider>
  );
};
