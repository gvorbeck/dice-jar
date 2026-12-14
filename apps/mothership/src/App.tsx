import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { GlobalAlerts, ToastEntry, ToastProvider, Loading } from '@dice-jar/browser';
import { ErrorBoundary } from './ErrorBoundary';

// Each page is its own chunk, so the landing page doesn't download the sheet and react-aria it never shows.
const Home = lazy(() => import('./pages/Home'));
const Game = lazy(() => import('./pages/Game'));
const Character = lazy(() => import('./pages/Character'));
const Ship = lazy(() => import('./pages/Ship'));

export const App = () => {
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
