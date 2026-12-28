// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { defineGame, Frame, startApp } from './index';

const game = defineGame({
  app: 'tiny',
  site: { name: 'Tiny', sep: ' · ' },
  recentKey: 'tn.games',
  idWords: () => Promise.resolve(['oak']),
  hero: () => Promise.resolve({ default: () => <p>Art</p> }),
  records: [],
  legal: () => <p>Free text.</p>,
});
const page = (text: string) => () =>
  Promise.resolve({
    default: () => (
      <Frame page="game">
        <h1>{text}</h1>
      </Frame>
    ),
  });
const Broken = () => {
  throw new Error('boom');
};
const start = (path: string) => {
  history.replaceState(null, '', path);
  document.title = 'Tiny · A small game';
  document.body.innerHTML = '<div id="root"></div>';
  return act(async () =>
    startApp(game, [
      { path: '/g/:gameId', load: page('Game page') },
      { path: '/broken', load: () => Promise.resolve({ default: Broken }) },
    ]),
  );
};

beforeEach(() => void vi.stubGlobal('fetch', () => Promise.resolve({ ok: false })));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('shows the page of a route', async () => {
  await start('/g/oak');
  expect(await screen.findByRole('heading', { level: 1, name: 'Game page' })).toBeTruthy();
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
  await start('/broken');
  expect(await screen.findByRole('heading', { level: 1, name: 'Something went wrong' })).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toContain('Your saved work is not affected.');
  expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
  expect(document.title).toBe('Error · Tiny');
  await userEvent.click(screen.getByRole('link', { name: 'Home' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Tiny' })).toBeTruthy();
});
