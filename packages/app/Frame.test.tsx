// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { cleanup, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { GameContext } from './context';
import { Frame, Notice } from './Frame';
import { defineGame } from './index';

afterEach(cleanup);
const game = defineGame({
  app: 'tiny',
  site: { name: 'Tiny', sep: ' · ' },
  recentKey: 'tn.games',
  idWords: () => Promise.resolve([]),
  records: [],
  legal: () => <p>Free text.</p>,
});
const show = (page: ReactNode) =>
  render(
    <MemoryRouter>
      <GameContext value={{ game, home: 'Tiny · A small game' }}>{page}</GameContext>
    </MemoryRouter>,
  );

it('puts a skip link, the way home, the game ID with the save state, the page and the footer in that order', () => {
  const { container } = show(
    <Frame page="record" record="c" title="Ada" status="Game oak-1 · Saved">
      <h1>Ada</h1>
    </Frame>,
  );
  expect([...container.children].map((e) => e.tagName)).toEqual(['A', 'HEADER', 'MAIN', 'FOOTER']);
  expect(screen.getByRole('link', { name: 'Skip to content' }).getAttribute('href')).toBe('#main');
  const header = within(screen.getByRole('banner'));
  expect(header.getByRole('link', { name: 'Tiny' }).getAttribute('href')).toBe('/');
  expect(header.getByText('Game oak-1 · Saved').className).toBe('header__status');
  const main = screen.getByRole('main');
  expect([main.id, main.tabIndex, main.dataset['page'], main.dataset['record']]).toEqual(['main', -1, 'record', 'c']);
  expect(within(main).getByRole('heading', { level: 1 }).textContent).toBe('Ada');
  const footer = screen.getByRole('contentinfo');
  expect(footer.textContent).toContain('Another app pulled from the Dice Jar');
  expect(footer.textContent).toContain('Free text.');
  expect(document.title).toBe('Ada · Tiny');
});

it('draws the header of a game after its name', () => {
  const news = defineGame({ ...game, header: () => <p>News</p> });
  render(
    <MemoryRouter>
      <GameContext value={{ game: news, home: 'Tiny' }}>
        <Frame page="home">Hello</Frame>
      </GameContext>
    </MemoryRouter>,
  );
  expect(screen.getByRole('banner').textContent).toBe('TinyNews');
});

it('leaves out the status when a page has none, and Home keeps its own title', () => {
  const { container } = show(<Frame page="home">Hello</Frame>);
  expect(container.querySelector('.header__status')).toBeNull();
  expect(document.title).toBe('Tiny · A small game');
});

it('a notice is a page with one title', () => {
  show(
    <Notice tab="oak-1" title="No such game">
      <p>Nothing here.</p>
    </Notice>,
  );
  expect(screen.getByRole('heading', { level: 1, name: 'No such game' }).className).toBe('page__title');
  expect(screen.getByRole('main').dataset['page']).toBe('notice');
  expect(document.title).toBe('oak-1 · Tiny');
});

it('refuses to draw without the game file', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => render(<Frame page="home">Hello</Frame>)).toThrow('GameContext');
});
