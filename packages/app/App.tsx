import { Fragment, lazy, StrictMode, Suspense, useState, type ComponentType, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { blurOnLeave, Button, ErrorBoundary, GlobalAlerts, Loading, ToastEntry, ToastProvider, usePreload } from '@dice-jar/browser';
import { reloadOnMissingChunk } from '@dice-jar/stale-build';
import { GameContext } from './context';
import { Notice } from './Frame';
import type { AnyRecord, Game, Load } from './types';

/** A page that the app still has itself. A step of the plan (issue 257) moves it here. */
interface OldPage {
  path: string;
  load: Load<ComponentType>;
}

/** What the old pages need around every page: it outlives them, so that a save that ends after a page is gone can still report. */
type Around = ComponentType<{ children: ReactNode }>;

const Crashed = () => (
  <Notice tab="Error" title="Something went wrong">
    <p className="warn" role="alert">
      This page hit an error. Your saved work is not affected.
    </p>
    <div className="row">
      <Button onPress={() => location.reload()}>Reload</Button>
      <Link className="btn" to="/">
        Home
      </Link>
    </div>
  </Notice>
);

/** Home and its art arrive together, so that the page never jumps. */
const loadHome = async (game: Game) => {
  const [{ default: Home }, hero] = await Promise.all([import('./Home'), game.hero?.()]);
  return { default: () => <Home Hero={hero?.default} /> };
};

/** The page of a game, with the sections that only this game has. */
const loadGame = async (game: Game) => {
  const [{ default: GamePage }, panels, title, cards] = await Promise.all([
    import('./Game'),
    game.panels?.(),
    game.title?.(),
    Promise.all(game.records.map(async (r) => [r.path, (await r.cards?.())?.default] as const)),
    game.discord && import('./DiscordTool'), // only to have it here, so that the page also opens offline
  ]);
  return { default: () => <GamePage panels={panels?.default} cards={cards} Title={title?.default} /> };
};

/** The page of one record. Its store lives as long as the tab: it knows what was read and what is on its way. */
// shortcut: a `single` record has no ID in its link; the first game with one adds its route (issue 257, step 10).
const loadRecord = async (record: AnyRecord) => {
  const [{ default: OpenRecord }, { storeFor }, view] = await Promise.all([import('./OpenRecord'), import('./store'), record.load()]);
  const store = storeFor(record, view);
  return { default: () => <OpenRecord record={record} view={view} store={store} /> };
};

function App({ game, home, old, Around }: { game: Game; home: string; old: OldPage[]; Around: Around }) {
  // Each page is its own file. All are fetched after the first render, so that one not opened yet also opens offline.
  const [{ pages, file, load }] = useState(() => {
    const all = [
      { path: '/', load: () => loadHome(game) },
      { path: '/g/:gameId', load: () => loadGame(game) },
      ...old, // an old page comes before the shared page of the same link, so it wins
      ...game.records.map((record) => ({ path: `/g/:gameId/${record.path}/:id`, load: () => loadRecord(record) })),
    ];
    return {
      pages: all.map((p) => ({ path: p.path, Page: lazy(p.load) })),
      file: { game, home },
      load: () => Promise.all(all.map((p) => p.load())),
    };
  });
  usePreload(load);
  const { pathname } = useLocation();
  return (
    <GameContext value={file}>
      <ToastProvider Entry={ToastEntry}>
        <GlobalAlerts app={game.app} />
        <Around>
          <ErrorBoundary key={pathname} fallback={<Crashed />}>
            <Suspense fallback={<Loading />}>
              <Routes>
                {pages.map(({ path, Page }) => (
                  <Route key={path} path={path} element={<Page />} />
                ))}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </Around>
      </ToastProvider>
    </GameContext>
  );
}

/** Starts a game app in `#root`. The Home page keeps the title of index.html. */
export function startApp(game: Game, old: OldPage[] = [], Around: Around = Fragment) {
  reloadOnMissingChunk();
  blurOnLeave();
  const home = document.title; // read once, before a page sets its own
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <App game={game} home={home} old={old} Around={Around} />
      </BrowserRouter>
    </StrictMode>,
  );
}
