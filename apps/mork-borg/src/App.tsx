import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { GlobalAlerts, ToastProvider } from '@dice-jar/browser';
import { ErrorBoundary } from './ErrorBoundary';
import { Loading } from './ui/bits';
import { ToastEntry } from './ui/Toast';

// Each page is its own chunk, so the landing page doesn't download the sheet and react-aria it never shows.
const Home = lazy(() => import('./pages/Home'));
const Game = lazy(() => import('./pages/Game'));
const Character = lazy(() => import('./pages/Character'));

export const App = () => {
  const { pathname } = useLocation();
  return (
    <ToastProvider Entry={ToastEntry}>
      <GlobalAlerts app="mork-borg" />
      <ErrorBoundary key={pathname}>
        <Suspense fallback={<Loading className="boot" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/g/:gameId" element={<Game />} />
            <Route path="/g/:gameId/c/:characterId" element={<Character />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </ToastProvider>
  );
};
