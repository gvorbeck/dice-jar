import { lazy, StrictMode, Suspense, useState, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  blurOnLeave,
  Button,
  ErrorBoundary,
  GlobalAlerts,
  Loading,
  ToastEntry,
  ToastProvider,
  usePreload,
  reloadOnMissingChunk,
} from '@dice-jar/browser';
import { GameContext } from './context';
import { Notice } from './Frame';
import { noFocusZoom } from './noFocusZoom';
import type { AnyRecord, Game, Load } from './types';

/** A page that only one game has, or the address of an older link. */
interface OwnPage {
  path: string;
  load: Load<ComponentType>;
}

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
  const [{ default: Home }, hero, own] = await Promise.all([import('./Home'), game.hero?.(), game.home?.()]);
  return { default: () => <Home Hero={hero?.default} Own={own?.default} /> };
};

/** The page of a game, with the sections that only this game has. */
const loadGame = async (game: Game) => {
  const [{ default: GamePage }, panels, title, cards] = await Promise.all([
    import('./Game'),
    game.panels?.(),
    game.title?.(),
    Promise.all(
      game.records.map(async (r) => {
        const [list, form] = await Promise.all([r.cards?.(), r.add?.Form()]);
        return { path: r.path, List: list?.default, Form: form?.default };
      }),
    ),
    game.discord && import('./DiscordTool'), // only to have it here, so that the page also opens offline
  ]);
  return { default: () => <GamePage panels={panels?.default} cards={cards} Title={title?.default} /> };
};

/** The page of one record. Its store lives as long as the tab: it knows what was read and what is on its way. */
const loadRecord = async (record: AnyRecord) => {
  const [{ default: OpenRecord }, { storeFor }, view] = await Promise.all([import('./OpenRecord'), import('./store'), record.load()]);
  const store = storeFor(record, view);
  return { default: () => <OpenRecord record={record} view={view} store={store} /> };
};

function App({ game, home, own }: { game: Game; home: string; own: OwnPage[] }) {
  // Each page is its own file. All are fetched after the first render, so that one not opened yet also opens offline.
  const [{ pages, file, load }] = useState(() => {
    const all = [
      { path: '/', load: () => loadHome(game) },
      { path: '/g/:gameId', load: () => loadGame(game) },
      ...own,
      ...game.records.map((record) => ({
        path: `/g/:gameId/${record.path}${record.single ? '' : '/:id'}`,
        load: () => loadRecord(record),
      })),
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
      </ToastProvider>
    </GameContext>
  );
}

/** Starts a game app in `#root`. The Home page keeps the title of index.html. */
export function startApp(game: Game, own: OwnPage[] = []) {
  reloadOnMissingChunk();
  blurOnLeave();
  noFocusZoom();
  const home = document.title; // read once, before a page sets its own
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <App game={game} home={home} own={own} />
      </BrowserRouter>
    </StrictMode>,
  );
}
