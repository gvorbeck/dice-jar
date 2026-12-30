// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { Counter, Field } from '@dice-jar/browser';
import { mount } from './draft';
import { Action, defineGame, defineRecord, defineView, useRecords, useRolls, type Section, type SectionProps } from './index';

const schema = z.object({ name: z.string().max(9), hp: z.number().min(0).max(3), done: z.boolean() });
type Hero = z.infer<typeof schema>;

const Name = ({ field }: SectionProps<Hero>) => <Field {...field('name')} label="Name" />;
const Health = ({ field, act }: SectionProps<Hero>) => (
  <>
    <Counter {...field('hp')} label="HP" />
    <Action onPress={() => act({ label: 'Rest', detail: 'HP 3', total: 2, change: (d) => void (d.hp = 3) })}>Rest</Action>
    <Action onPress={() => act({ label: 'Cheat', detail: 'HP 9', change: (d) => void (d.hp = 9) })}>Cheat</Action>
  </>
);
const Others = () => (
  <>
    {useRecords('c')?.length} heroes, {useRolls()?.length} rolls
  </>
);
const view = defineView<Hero, Pick<Hero, 'name'>>({
  schema,
  empty: (start) => ({ name: start ?? '', hp: 1, done: false }),
  isBlank: (r) => !r.name,
  summary: ({ name }) => ({ name }),
  name: { of: (r) => r.name, set: (r, name) => void (r.name = name), max: 9 },
  starts: () => [{ value: 'Ada', label: 'Ada' }],
  create: {
    steps: [
      { id: 'name', title: 'Name it', missing: (r) => !r.name && 'Write a name', Body: Name },
      { id: 'flesh', title: 'Flesh', when: (r) => !!r.name, Body: Health },
      { id: 'review', title: 'Review', missing: (r) => !r.name && 'Write a name', Body: Others },
    ],
    finish: 'Begin',
    edit: 'Edit',
    isDone: (r) => r.done,
    done: (r) => void (r.done = true),
  },
  sheet: [
    { id: 'health', title: 'Health', Body: Health },
    { id: 'table', title: 'Table', Body: Others },
  ],
});
const hero = defineRecord({
  path: 'c',
  noun: 'Hero',
  plural: 'Heroes',
  collection: 'heroes',
  field: 'hero',
  card: (s) => ({ title: s.name || 'Unnamed', lines: [] }),
  view: () => Promise.resolve({ default: view }),
});
const folding = defineRecord({
  path: 'f',
  noun: 'Hero',
  plural: 'Heroes',
  collection: 'heroes',
  field: 'hero',
  card: (s) => ({ title: s.name || 'Unnamed', lines: [] }),
  view: () =>
    Promise.resolve({
      default: defineView<Hero, Pick<Hero, 'name'>>({
        schema,
        empty: () => ({ name: '', hp: 0, done: true }),
        isBlank: () => false,
        summary: ({ name }) => ({ name }),
        Head: ({ record, children }) => (
          <div className="head">
            {children} has {record.hp}
          </div>
        ),
        sheet: [
          { id: 'health', title: 'Health', ask: 'Choose 1', fold: 'picks', missing: (r) => !r.hp && 'Choose your health', Body: Health },
          { id: 'notes', title: 'Notes', tab: 'Health', fold: 'all', Body: () => 'Text' },
        ],
      }),
    }),
});
const panels: Section<null>[] = [
  { id: 'dice', title: 'Dice', Body: ({ act }) => <Action onPress={() => act({ label: 'd6', detail: '4', total: 4 })}>Roll</Action> },
];

const PARTY = { lists: { c: [{ id: 'x', data: {} }] } };
const open = (query = '') => {
  history.replaceState(null, '', `/${query}`);
  document.body.innerHTML = '<div id="root"></div>';
  mount(
    [hero],
    () => PARTY,
    () => Promise.resolve({ default: panels }),
  );
};
const press = async (name: RegExp | string) => userEvent.click(await screen.findByRole('button', { name }));
const result = () => document.querySelector('.result')!.textContent;
const title = () => screen.getByRole('heading', { level: 1 }).textContent;

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(cleanup);

it('goes from the creator to the sheet, saves, and goes back', async () => {
  open();
  const begin = await screen.findByRole<HTMLButtonElement>('button', { name: /Begin/ });
  expect([begin.disabled, begin.textContent]).toEqual([true, 'Begin Write a name']);
  expect(screen.queryByRole('heading', { name: 'Flesh' })).toBeNull(); // `when` hides it
  await userEvent.type(screen.getByLabelText('Name'), 'Ada');
  expect(title()).toBe('Ada');
  await press('Next: Flesh');
  expect(location.hash).toBe('#flesh');
  expect(document.activeElement?.textContent).toBe('Flesh');
  await press(/Begin/);
  expect(document.activeElement?.id).toBe('main');
  expect(location.hash).toBe('');
  expect(await screen.findByText('1 heroes, 2 rolls')).toBeTruthy();
  await vi.waitFor(() => expect(JSON.parse(sessionStorage.getItem('c')!)).toEqual({ name: 'Ada', hp: 1, done: true }), 3000);
  await press('Edit');
  expect(await screen.findByLabelText('Name')).toBeTruthy();
});

it('shows a result with its change, and refuses a change past the limits', async () => {
  sessionStorage.setItem('c', JSON.stringify({ name: 'Ada', hp: 1, done: true }));
  open();
  await press('Rest');
  const hp = () => within(screen.getByRole('group', { name: 'HP' })).getByRole('status').textContent;
  expect([result(), hp()]).toEqual(['2 Rest: HP 3', '3']);
  await press('Cheat');
  expect(result()).toContain('Nothing changed');
  expect(hp()).toBe('3');
});

it('starts from a choice of the game', async () => {
  open('?s=Ada');
  await screen.findByLabelText('Name');
  expect(title()).toBe('Ada');
  expect(document.body.dataset['starts']).toBe('Ada');
});

it('shows the panels of a game page', async () => {
  open('?panels');
  await press('Roll');
  expect(result()).toBe('d6: 4');
});

it('gives the game back as it is, with its types', () => {
  const game = { records: [hero] } as unknown as Parameters<typeof defineGame>[0];
  expect(defineGame(game)).toBe(game);
});

it('changes the name at the title of the sheet, and saves it', async () => {
  sessionStorage.setItem('c', JSON.stringify({ name: 'Ada', hp: 1, done: true }));
  open();
  await press('Edit hero name');
  await userEvent.keyboard('Bo{Enter}');
  expect(title()).toBe('Bo');
  await vi.waitFor(() => expect(JSON.parse(sessionStorage.getItem('c')!)).toEqual({ name: 'Bo', hp: 1, done: true }), 3000);
});

it('has no pencil in the creator, because the name is a step there', async () => {
  open();
  await screen.findByLabelText('Name');
  expect(screen.queryByRole('button', { name: 'Edit hero name' })).toBeNull();
});

it('folds a section by itself when nothing is missing, and the player opens it again', async () => {
  const page = (hp: number) => {
    sessionStorage.setItem('f', JSON.stringify({ name: 'Ada', hp, done: true }));
    history.replaceState(null, '', '/');
    document.body.innerHTML = '<div id="root"></div>';
    mount([folding], () => PARTY);
  };
  page(0);
  const section = await screen.findByRole('region', { name: 'Health' });
  expect(section.textContent).toContain('(Choose 1)');
  expect(within(section).getByRole('img', { name: 'Choose your health' })).toBeTruthy();
  expect(within(section).queryByRole('button', { name: /Health/ })).toBeNull();
  await press('Rest');
  expect(section.dataset['folded']).toBe('picks');
  expect(section.textContent).not.toContain('(Choose 1)');
  await press('Expand Health');
  expect(section.dataset['folded']).toBeUndefined();
  await press('Collapse Health');
  expect(section.dataset['folded']).toBe('picks');
  const notes = screen.getByRole('region', { name: 'Notes' });
  expect(notes.dataset['folded']).toBeUndefined(); // `all` starts open
  await press('Collapse Notes');
  expect(notes.dataset['folded']).toBe('all');
});

it('draws the head of a game around the title', async () => {
  sessionStorage.setItem('f', JSON.stringify({ name: 'Ada', hp: 1, done: true }));
  history.replaceState(null, '', '/');
  document.body.innerHTML = '<div id="root"></div>';
  mount([folding], () => PARTY);
  const heading = await screen.findByRole('heading', { level: 1 });
  expect(heading.closest('.head')!.textContent).toBe('Ada has 1');
});
