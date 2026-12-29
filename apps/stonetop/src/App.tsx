import { lazy, Suspense } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { GlobalAlerts, ToastProvider, usePreload } from '@dice-jar/browser';
import { ToastEntry } from '@/ui/Toast/Toast';
import { SaveStatusProvider } from '@/ui/SaveStatus/SaveStatusProvider';
import { SaveStatus } from '@/ui/SaveStatus/SaveStatus';
import { ErrorBoundary } from '@/ui/ErrorBoundary/ErrorBoundary';
import { Spinner } from '@/ui';
import { PLAYBOOK_MOVE_LOADERS } from '@/rules/moves';

/*
 * Each page is its own chunk, so the first render does not wait for the others.
 * All are fetched after it, so that one not opened yet also opens offline.
 */
const loadHome = () => import('@/pages/Home/Home');
const loadGame = () => import('@/pages/Game/Game');
const loadGmPlaybook = () => import('@/pages/GmPlaybook/GmPlaybook');
const loadSteadingPlaybook = () => import('@/pages/SteadingPlaybook/SteadingPlaybook');
const loadCharacterPlaybook = () => import('@/pages/CharacterPlaybook/CharacterPlaybook');
const loadOldLinks = () => import('@/pages/OldLinks');
const loadNotFound = () => import('@/pages/NotFound/NotFound');
// The pages and the parts they load on first use.
const loadPages = () =>
  Promise.all([
    loadHome(),
    loadGame(),
    loadGmPlaybook(),
    loadSteadingPlaybook(),
    loadCharacterPlaybook(),
    loadNotFound(),
    import('@/character/playbooks/blessed'),
    import('@/character/playbooks/fox'),
    import('@/character/playbooks/heavy'),
    import('@/character/playbooks/judge'),
    import('@/character/playbooks/lightbearer'),
    import('@/character/playbooks/marshal'),
    import('@/character/playbooks/ranger'),
    import('@/character/playbooks/seeker'),
    import('@/character/playbooks/would-be-hero'),
    import('@/character/sections/Arcana/ArcanaTab'),
    import('@/character/sections/Arcana/MinorArcanaPanel'),
    import('@/character/sections/Arcana/MajorArcanaPanel'),
    import('@/playbook/SharedNotes/NotesEditor'),
    import('@/character/playbooks/revenant/RevenantInsert'),
    import('@/character/playbooks/ghost/GhostInsert'),
    import('@/character/playbooks/thrall/ThrallInsert'),
    import('@/character/playbooks/followers/FollowersInsert'),
    ...Object.values(PLAYBOOK_MOVE_LOADERS).map((load) => load()),
  ]);
const Home = lazy(() => loadHome().then((m) => ({ default: m.Home })));
const Game = lazy(() => loadGame().then((m) => ({ default: m.Game })));
const GmPlaybook = lazy(() =>
  loadGmPlaybook().then((m) => ({
    default: m.GmPlaybook,
  })),
);
const SteadingPlaybook = lazy(() =>
  loadSteadingPlaybook().then((m) => ({
    default: m.SteadingPlaybook,
  })),
);
const CharacterPlaybook = lazy(() =>
  loadCharacterPlaybook().then((m) => ({
    default: m.CharacterPlaybook,
  })),
);
const OldGameLink = lazy(() => loadOldLinks().then((m) => ({ default: m.OldGameLink })));
const OldSheetLink = lazy(() => loadOldLinks().then((m) => ({ default: m.OldSheetLink })));
const NotFound = lazy(() => loadNotFound().then((m) => ({ default: m.NotFound })));

/*
 * App — the root of the entire application.
 *
 * Wraps everything in:
 *   ToastProvider  — makes toast notifications available to every component
 *   ErrorBoundary  — catches JS crashes and shows a fallback UI
 *   Suspense       — shows nothing while a lazy page bundle is loading
 *
 * Route map:
 *   /                          → Home
 *   /g/:gameId                 → Game (party overview)
 *   /g/:gameId/gm              → GM Playbook
 *   /g/:gameId/steading        → Steading Playbook
 *   /g/:gameId/c/:characterId  → Character Playbook
 *   /game/...                  → the same pages, for old links
 *   *                          → NotFound (404)
 *
 * SiteBanner, the TopBar wordmark, and the footer are all handled inside
 * PageLayout / PageHeader, so no shared shell wrapper is needed here.
 */
export const App = () => {
  // Key the boundary to the route path so a render error on one page clears
  // when the user navigates elsewhere, instead of blanking the app until reload.
  const { pathname } = useLocation();
  usePreload(loadPages);
  return (
    <ToastProvider Entry={ToastEntry}>
      <SaveStatusProvider>
        <GlobalAlerts app="stonetop" />
        <ErrorBoundary resetKey={pathname}>
          <Suspense
            fallback={
              <div className="app-loading" aria-live="polite" aria-busy="true">
                <Spinner />
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/g/:gameId" element={<Game />} />
              <Route path="/g/:gameId/gm" element={<GmPlaybook />} />
              <Route path="/g/:gameId/steading" element={<SteadingPlaybook />} />
              <Route path="/g/:gameId/c/:characterId" element={<CharacterPlaybook />} />
              <Route path="/game/:gameId" element={<OldGameLink />} />
              <Route path="/game/:gameId/gm" element={<OldGameLink />} />
              <Route path="/game/:gameId/steading" element={<OldGameLink />} />
              <Route path="/game/:gameId/:playbook" element={<OldSheetLink />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
        {/* Fixed-position save indicator — outside the route boundary so a page
        crash doesn't remove it, inside the provider so it can read status. */}
        <SaveStatus />
      </SaveStatusProvider>
    </ToastProvider>
  );
};
