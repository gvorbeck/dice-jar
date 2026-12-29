// @vitest-environment jsdom
import { useEffect, type ComponentType, type ReactNode } from 'react';
import { act, cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useParams } from 'react-router-dom';
import { z } from 'zod';
import { defineGame, defineRecord, defineView, startApp } from './index';

vi.mock('./firebase', () => ({ app: {}, db: {} }));
vi.mock('./Game', () => ({
  default: ({ panels, Title }: { panels?: { title: string }[]; Title?: () => ReactNode }) => (
    <>
      <h1>Game page {panels?.[0]?.title}</h1>
      {Title && <Title />}
    </>
  ),
}));
vi.mock('./store', () => ({ storeFor: () => ({}) }));
vi.mock('./OpenRecord', () => ({
  default: function Open() {
    if (useParams()['id'] === 'broken') throw new Error('boom');
    return <h1>Sheet page</h1>;
  },
}));

const view = defineView({ schema: z.object({}), empty: () => ({}), isBlank: () => true, summary: () => ({}), sheet: [] });
const hero = defineRecord({
  path: 'c',
  noun: 'Hero',
  plural: 'Heroes',
  collection: 'heroes',
  view: () => Promise.resolve({ default: view }),
  card: () => ({ title: 'Hero', lines: [] }),
});
const ship = defineRecord({
  path: 'ship',
  noun: 'Ship',
  plural: 'Ships',
  single: true,
  view: () => Promise.resolve({ default: view }),
  card: () => ({ title: 'Ship', lines: [] }),
});
const game = defineGame({
  app: 'tiny',
  site: { name: 'Tiny', sep: ' · ' },
  recentKey: 'tn.games',
  idWords: () => Promise.resolve(['oak']),
  hero: () => Promise.resolve({ default: () => <p>Art</p> }),
  panels: () => Promise.resolve({ default: [{ id: 'crew', title: 'Crew', Body: () => null }] }),
  title: () => Promise.resolve({ default: () => <p>Own title</p> }),
  records: [hero, ship],
  legal: () => <p>Free text.</p>,
});
const start = (path: string, Around?: ComponentType<{ children: ReactNode }>) => {
  history.replaceState(null, '', path);
  document.title = 'Tiny · A small game';
  document.body.innerHTML = '<div id="root"></div>';
  const old = [{ path: '/g/:gameId/c/old', load: () => Promise.resolve({ default: () => <h1>Old page</h1> }) }];
  return act(async () => startApp(game, old, Around));
};

beforeEach(() => void vi.stubGlobal('fetch', () => Promise.resolve({ ok: false })));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('shows the page of a route', async () => {
  await start('/g/oak/c/1');
  expect(await screen.findByRole('heading', { level: 1, name: 'Sheet page' })).toBeTruthy();
});

it('opens a record that each game has once without an ID in the link', async () => {
  await start('/g/oak/ship');
  expect(await screen.findByRole('heading', { level: 1, name: 'Sheet page' })).toBeTruthy();
});

it('shows a page that the app still has in place of the shared page of the same link', async () => {
  await start('/g/oak/c/old');
  expect(await screen.findByRole('heading', { level: 1, name: 'Old page' })).toBeTruthy();
});

it('keeps what the old pages need when a page goes, so a late save can still report', async () => {
  const gone = vi.fn();
  const Around = ({ children }: { children: ReactNode }) => {
    useEffect(() => gone, []);
    return <section aria-label="Around">{children}</section>;
  };
  await start('/g/oak/c/old', Around);
  expect(within(await screen.findByRole('region', { name: 'Around' })).getByRole('heading', { name: 'Old page' })).toBeTruthy();
  gone.mockClear(); // StrictMode runs an effect twice
  await act(async () => {
    history.pushState(null, '', '/g/oak/c/1');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(await screen.findByRole('heading', { level: 1, name: 'Sheet page' })).toBeTruthy();
  expect(gone).not.toHaveBeenCalled();
});

it('gives the Game page the title and the sections that only this game has', async () => {
  await start('/g/oak');
  expect(await screen.findByRole('heading', { level: 1, name: 'Game page Crew' })).toBeTruthy();
  expect(screen.getByText('Own title')).toBeTruthy();
});

it('goes Home from an unknown path, and keeps the title of index.html there', async () => {
  await start('/nowhere/at/all');
  expect(await screen.findByRole('heading', { level: 1, name: 'Tiny' })).toBeTruthy();
  expect(screen.getByText('Art')).toBeTruthy();
  expect(location.pathname).toBe('/');
  expect(document.title).toBe('Tiny · A small game');
});

it('shows the error page when a page crashes, and its Home link leads out', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await start('/g/oak/c/broken');
  expect(await screen.findByRole('heading', { level: 1, name: 'Something went wrong' })).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toContain('Your saved work is not affected.');
  expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
  expect(document.title).toBe('Error · Tiny');
  await userEvent.click(screen.getByRole('link', { name: 'Home' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Tiny' })).toBeTruthy();
});
