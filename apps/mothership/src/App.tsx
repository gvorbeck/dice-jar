import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { GlobalAlerts, ToastEntry, ToastProvider, Loading, usePreload } from '@dice-jar/browser';
import { ErrorBoundary } from './ErrorBoundary';

// Each page is its own chunk. All are fetched after the first render, so that one not opened yet also opens offline.
const loadHome = () => import('./pages/Home');
const loadGame = () => import('./pages/Game');
const loadCharacter = () => import('./pages/Character');
const loadShip = () => import('./pages/Ship');
const Home = lazy(loadHome);
const Game = lazy(loadGame);
const Character = lazy(loadCharacter);
const Ship = lazy(loadShip);
const loadPages = () => Promise.all([loadHome(), loadGame(), loadCharacter(), loadShip()]);

export const App = () => {
  usePreload(loadPages);
  const { pathname } = useLocation();
  return (
    <ToastProvider Entry={ToastEntry}>
      <GlobalAlerts app="mothership" />
      <ErrorBoundary key={pathname}>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/g/:gameId" element={<Game />} />
            <Route path="/g/:gameId/c/:characterId" element={<Character />} />
            <Route path="/g/:gameId/s/:shipId" element={<Ship />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </ToastProvider>
  );
};
