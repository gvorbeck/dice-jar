// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { Counter, Field, ToastEntry, ToastProvider } from '@dice-jar/browser';
import { DamagedSheet } from '@dice-jar/firebase';
import { GameContext } from './context';
import { Action, defineGame, defineRecord, defineView, useGameDoc, useRecords, useRolls, type SectionProps } from './index';
import OpenRecord from './OpenRecord';
import type { AnyRecord, Store } from './types';

const fake = vi.hoisted(() => ({ premium: false, logRoll: vi.fn<(game: string, roll: object) => Promise<unknown>>() }));
const none = () => {};
vi.mock('./firebase', () => ({ app: {}, db: {} }));
vi.mock('./store', () => ({
  storeOf: () => ({
    subGame: (_: string, ok: (v: object) => void) => (ok({ supporterUntil: null, stored: { name: 'Winter' } }), none),
    subRecords: (_: string, ok: (v: object) => void) => (ok({ c: { data: [{ id: 'k', data: { name: 'Karg' } }] } }), none),
    subRolls: (_: string, ok: (v: object[]) => void) => (ok([{ id: 'r', label: 'Jump' }]), none),
    logRoll: fake.logRoll,
  }),
}));
vi.mock('./Premium', () => ({
  isLocked: (e?: Error) => e?.message === 'locked',
  LockedGame: () => <p>Type the password</p>,
  usePremium: () => fake.premium,
}));

const schema = z.object({ name: z.string().max(9), hp: z.number().min(0).max(9), done: z.boolean() });
type Hero = z.infer<typeof schema>;
const Question = () => {
  const [open, setOpen] = useState(false);
  return open ? <p>Which stat?</p> : <Action onPress={() => setOpen(true)}>Ask</Action>;
};
const Body = ({ field, act: play }: SectionProps<Hero>) => (
  <>
    <Question />
    <Field {...field('name')} label="Name" />
    <Counter {...field('hp')} label="HP" />
    <Action onPress={() => play({ label: 'Hit', detail: '2', total: 2, change: (d) => void (d.hp -= 2) })}>Hit</Action>
    <Action onPress={() => play({ label: 'Oops', detail: 'Pick a stat' })}>Oops</Action>
    <Action onPress={() => play({ label: 'Old', detail: '', total: 2, log: { chance: 40 } })}>Old</Action>
    <p>{useRolls()?.[0]?.label}</p>
    <p>{String(useGameDoc()?.['name'])}</p>
    <p>Party: {useRecords('c')?.map((r) => r.data['name']) ?? 'none'}</p>
  </>
);
const hero = defineRecord({
  path: 'c',
  noun: 'Hero',
  plural: 'Heroes',
  collection: 'heroes',
  field: 'hero',
  card: (s) => ({ title: s.name || 'Unnamed', lines: [] }),
  view: () =>
    Promise.resolve({
      default: defineView<Hero, Pick<Hero, 'name'>>({
        schema,
        empty: () => ({ name: '', hp: 1, done: false }),
        isBlank: (r) => !r.name,
        summary: ({ name }) => ({ name }),
        create: { steps: [{ id: 'a', title: 'All', Body }], finish: 'Begin', isDone: (r) => r.done, done: (r) => void (r.done = true) },
        sheet: [{ id: 'a', title: 'All', Body }],
      }),
    }),
});
const game = defineGame({
  app: 'tiny',
  site: { name: 'Tiny', sep: ' · ' },
  recentKey: 'tn.games',
  idWords: async () => [],
  words: { game: 'Crew' },
  records: [hero],
  legal: () => null,
});
const store = {
  load: vi.fn<(g: string, id: string) => Promise<Hero | null>>(),
  save: vi.fn<(g: string, id: string, r: unknown) => Promise<void>>(),
  watch: vi.fn<Store<Hero>['watch']>(),
  deleteIfBlank: vi.fn<(g: string, id: string, blank: (r: Hero) => boolean) => Promise<void>>(),
  create: () => 'new',
};
const show = async (hash = '', record: AnyRecord = hero, link = '/g/oak/c/x1') => {
  const view = await hero.load();
  const shown = render(
    <MemoryRouter initialEntries={[link + hash]}>
      <GameContext value={{ home: 'Tiny', game }}>
        <ToastProvider Entry={ToastEntry}>
          <Routes>
            {['/g/:gameId/c/:id', '/g/:gameId/c'].map((path) => (
              <Route
                key={path}
                path={path}
                element={<OpenRecord record={record} view={view} store={store as unknown as Store<unknown>} />}
              />
            ))}
            <Route path="/g/:gameId" element={<p>The game</p>} />
          </Routes>
          <Link to="/g/oak/c/x2">Other</Link>
        </ToastProvider>
      </GameContext>
    </MemoryRouter>,
  );
  await act(async () => {}); // the load settles
  return shown;
};
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const ada = (over: Partial<Hero> = {}): Hero => ({ name: 'Ada', hp: 5, done: true, ...over });

beforeEach(() => {
  vi.stubEnv('VITE_SUPPORTER', '1');
  vi.stubGlobal('scrollTo', vi.fn());
  fake.premium = false;
  fake.logRoll.mockReset().mockResolvedValue(null);
  store.load.mockReset().mockResolvedValue(ada());
  store.save.mockReset().mockResolvedValue();
  store.watch.mockReset().mockReturnValue(none);
  store.deleteIfBlank.mockReset().mockResolvedValue();
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('shows a loaded record with the way back, the tab title and the rolls of the game, and writes nothing', async () => {
  const { unmount } = await show();
  expect(store.load).toHaveBeenCalledWith('oak', 'x1');
  expect(heading()).toBe('Ada');
  expect(document.title).toBe('Ada · Tiny');
  expect(screen.getByRole('link', { name: 'Back to crew oak' }).getAttribute('href')).toBe('/g/oak');
  expect(screen.getByText('Jump')).toBeTruthy();
  unmount();
  await new Promise((done) => setTimeout(done));
  expect(store.save).not.toHaveBeenCalled();
  expect(store.deleteIfBlank).not.toHaveBeenCalled();
});

it('gives a section the game document, and the lists only to a record that uses them', async () => {
  const { unmount } = await show();
  expect(screen.getByText('Winter')).toBeTruthy();
  expect(screen.getByText('Party: none')).toBeTruthy();
  unmount();
  const { collection: _, ...rest } = hero;
  await show('', { ...rest, single: true }, '/g/oak/c');
  expect(store.load).toHaveBeenLastCalledWith('oak', 'c');
  expect(screen.getByText('Party: Karg')).toBeTruthy();
  cleanup();
  await show('', { ...hero, lists: true });
  expect(screen.getByText('Party: Karg')).toBeTruthy();
});

it('says that the game of such a record is not there', async () => {
  store.load.mockResolvedValue(null);
  await show('', { ...hero, single: true, collection: undefined }, '/g/oak/c');
  expect(heading()).toBe('No such crew');
  expect(screen.getByText('No crew has the ID oak.')).toBeTruthy();
});

it('starts at the section in the link, or at the top of the page', async () => {
  const { unmount } = await show('#a');
  expect(document.activeElement?.id).toBe('section-a');
  unmount();
  await show();
  expect(document.activeElement?.id).toBe('main');
});

it.each([
  [new Error('locked'), 'Locked crew', 'Type the password'],
  [new DamagedSheet(), 'Cannot open hero', "This hero's saved data is damaged and can't be opened."],
  [new Error('offline'), 'Cannot open hero', 'This hero could not be loaded. Check your connection and reload.'],
])('says why a record does not open: %s', async (error, title, text) => {
  store.load.mockRejectedValue(error);
  await show();
  expect(heading()).toBe(title);
  expect(screen.getByText(text)).toBeTruthy();
});

it('says that a record is not there', async () => {
  store.load.mockResolvedValue(null);
  await show();
  expect(heading()).toBe('No such hero');
  expect(document.title).toContain('No such hero');
  await userEvent.click(screen.getByRole('link', { name: 'Back to crew oak' }));
  expect(screen.getByText('The game')).toBeTruthy();
});

it('shows that it loads, and says when a record is saved', async () => {
  let arrive: (hero: Hero) => void = () => {};
  store.load.mockReturnValue(new Promise((done) => (arrive = done)));
  await show();
  expect(screen.getByText(/Loading hero/)).toBeTruthy();
  await act(async () => arrive(ada()));
  await userEvent.type(screen.getByLabelText('Name'), 'm');
  expect(screen.getByText('· Saving…')).toBeTruthy();
  await screen.findByText('· Saved', {}, { timeout: 3000 });
  expect(store.save.mock.calls).toEqual([['oak', 'x1', ada({ name: 'Adam' })]]);
});

it('logs a result that has a total, and says when the log did not take it', async () => {
  await show();
  await press('Oops');
  expect(fake.logRoll).not.toHaveBeenCalled();
  await press('Hit');
  expect(fake.logRoll.mock.calls).toEqual([['oak', { characterId: 'x1', characterName: 'Ada', label: 'Hit', detail: '2', total: 2 }]]);
  fake.logRoll.mockRejectedValue(new Error('denied'));
  await press('Hit');
  expect((await screen.findByRole('alert')).textContent).toBe('Not saved: check your connection and reload.');
});

it('gives the values of an older log to the log', async () => {
  store.load.mockResolvedValue(ada({ hp: 9 }));
  await show();
  await press('Old');
  expect(fake.logRoll.mock.calls[0]![1]).toMatchObject({ label: 'Old', data: { chance: 40 } });
});

it('takes in what someone else saved, and keeps a change of its own', async () => {
  let remote: (hero: Hero, merge: (local: Hero) => Hero) => void = () => {};
  store.watch.mockImplementation((_g, _id, onRemote) => ((remote = onRemote), none));
  await show();
  await press('Decrease HP');
  act(() => remote(ada({ name: 'Bo' }), (local) => ({ ...local, name: 'Bo' })));
  expect([heading(), screen.getByRole('group', { name: 'HP' }).querySelector('output')!.textContent]).toEqual(['Bo', '4']);
  expect(store.watch).toHaveBeenCalledTimes(1);
});

const hp = () => screen.getByRole('group', { name: 'HP' }).querySelector('output')!.textContent;
const undo = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Undo/ });

it('puts back one change at a time, and says which', async () => {
  await show();
  expect([undo().disabled, undo().textContent]).toEqual([true, 'Undo Nothing to undo']);
  await press('Decrease HP');
  await press('Hit');
  expect([hp(), undo().textContent]).toEqual(['2', 'Undo: Hit']);
  await userEvent.type(screen.getByLabelText('Name'), 'm');
  await userEvent.click(undo());
  expect([hp(), undo().textContent, heading()]).toEqual(['4', 'Undo: HP 5→4', 'Adam']);
  expect(document.querySelector('.result')!.textContent).toContain('Undo: Hit');
  await userEvent.click(undo());
  expect([hp(), undo().disabled]).toEqual(['5', true]);
  expect(document.activeElement?.id).toBe('main'); // the button is off, and a focus on it would be lost
});

it('an undo closes what a section waits for, and a save of someone else ends the undo', async () => {
  let remote: (hero: Hero, merge: (local: Hero) => Hero) => void = () => {};
  store.watch.mockImplementation((_g, _id, onRemote) => ((remote = onRemote), none));
  await show();
  await press('Ask');
  expect(screen.getByText('Which stat?')).toBeTruthy();
  await press('Decrease HP');
  await userEvent.click(undo());
  expect(screen.queryByText('Which stat?')).toBeNull();
  await press('Decrease HP');
  act(() => remote(ada({ hp: 1 }), (local) => ({ ...local, hp: 1 })));
  expect([hp(), undo().disabled]).toEqual(['1', true]);
});

it('asks the store to delete a record that is left blank, and opens the next one', async () => {
  store.load.mockResolvedValueOnce(ada({ name: '', done: false }));
  await show();
  expect(heading()).toBe('Unnamed');
  await userEvent.click(screen.getByRole('link', { name: 'Other' }));
  await waitFor(() => expect(heading()).toBe('Ada'));
  const [g, id, blank] = store.deleteIfBlank.mock.calls[0]!;
  expect([g, id, blank(ada({ name: '' })), blank(ada())]).toEqual(['oak', 'x1', true, false]);
});

it('prints a sheet only with premium, and never the creator', async () => {
  const print = vi.fn();
  vi.stubGlobal('print', print);
  const free = await show();
  expect(screen.queryByRole('button', { name: 'Print / PDF' })).toBeNull();
  free.unmount();
  fake.premium = true;
  const paid = await show();
  await press('Print / PDF');
  expect(print).toHaveBeenCalledOnce();
  paid.unmount();
  store.load.mockResolvedValue(ada({ done: false }));
  await show();
  expect(screen.queryByRole('button', { name: 'Print / PDF' })).toBeNull();
});
