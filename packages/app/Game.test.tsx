// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { DocumentData } from 'firebase/firestore';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ToastEntry, ToastProvider } from '@dice-jar/browser';
import type { RollDoc } from '@dice-jar/firebase';
import { GameContext } from './context';
import Game from './Game';
import { defineGame, Refusal, useGameDoc, useRecords, type AnyRecord, type Panel, type StartProps } from './index';
import type { Lists } from './records';

type Ok<T> = (value: T) => void;
const fake = vi.hoisted(() => ({
  info: null as object | null | Error | undefined,
  lists: {} as Record<string, unknown>,
  rolls: [] as unknown[],
  premium: false,
  starts: [] as { value: string; label: string }[],
  fromFile: undefined as ((raw: unknown, game: string) => unknown[]) | undefined,
  olderRolls: vi.fn<(game: string, before: number) => Promise<unknown[]>>(),
  addCharacters: vi.fn<(game: string, list: unknown[]) => Promise<{ added: number; skipped: number }>>(),
  create: vi.fn<(game: string, record: unknown, onRejected: (e: unknown) => void) => Promise<string>>(),
  createGame: vi.fn<(game: unknown, id: string) => Promise<void>>(),
  tell: undefined as Ok<object> | undefined,
  deleteRecord: vi.fn<(record: unknown, game: string, id: string) => Promise<void>>(),
}));
const none = () => {};
vi.mock('./firebase', () => ({ app: {}, db: {} }));
vi.mock('./store', () => ({
  createGame: fake.createGame,
  deleteRecord: fake.deleteRecord,
  storeOf: () => ({
    subGame: (_: string, ok: Ok<unknown>, bad: Ok<Error>) => {
      if (fake.info instanceof Error) bad(fake.info);
      else if (fake.info !== undefined) ok(fake.info);
      fake.tell = ok;
      return none;
    },
    subRecords: (_: string, ok: Ok<unknown>) => (ok(fake.lists), none),
    subRolls: (_: string, ok: Ok<unknown>) => (ok(fake.rolls), none),
    olderRolls: fake.olderRolls,
    exportGame: async () => ({ app: 'Tiny' }),
    addCharacters: fake.addCharacters,
  }),
  openStore: async () => ({
    view: { starts: () => fake.starts, empty: (start?: string) => ({ start }), fromFile: fake.fromFile },
    store: { create: fake.create, fromBackup: (d: object) => ({ read: d }) },
  }),
}));
vi.mock('./Premium', () => ({
  FREE_CHARACTERS_NOTE: 'A free game holds 5 characters.',
  isLocked: (e?: Error) => e?.message === 'locked',
  LockedGame: ({ ownerReset }: { ownerReset?: boolean }) => <p>Type the password{ownerReset && ' or the owner code'}</p>,
  usePremium: () => fake.premium,
  GameLockSection: () => <p>Lock</p>,
  SupporterSection: () => <p>Supporter</p>,
}));

vi.mock('./DiscordWebhook', () => ({ useDiscordWebhook: () => ({}), DiscordWebhook: () => <p>Webhook</p> }));

const record = (path: string, noun: string): AnyRecord => ({
  path,
  noun,
  plural: `${noun}s`,
  collection: `${noun.toLowerCase()}s`,
  card: (summary) => {
    const { name, hp } = summary as { name?: string; hp?: number };
    return { title: name || 'Unnamed', lines: [`HP ${hp}`], warn: hp === 0 };
  },
  load: () => Promise.reject(new Error('not used')),
});
const tiny = defineGame({
  app: 'tiny',
  site: { name: 'Tiny', sep: ' · ' },
  recentKey: 'tn.games',
  idWords: async () => [],
  records: [record('c', 'Character'), record('s', 'Ship')],
  legal: () => null,
});
const at = (data: DocumentData[]): Lists[string] => ({ data: data.map((d, i) => ({ id: `id-${i}`, data: d })) });
const roll = (over: Partial<RollDoc>): RollDoc => ({
  id: 'r',
  characterId: 'id-0',
  characterName: 'Karg',
  label: 'Jump',
  detail: 'd20 4: failure',
  total: 4,
  createdAt: 1,
  ...over,
});
const Where = () => <output data-testid="where">{useLocation().pathname}</output>;
type Cards = NonNullable<Parameters<typeof Game>[0]['cards']>;
const show = (game = tiny, panels?: Panel[], id = 'oak', cards: Cards = []) =>
  render(
    <MemoryRouter initialEntries={[`/g/${id}`]}>
      <GameContext value={{ home: 'Tiny', game }}>
        <ToastProvider Entry={ToastEntry}>
          <Routes>
            <Route path="/g/:gameId" element={<Game {...(panels && { panels })} cards={cards} />} />
            <Route path="*" element={<p>Another page</p>} />
          </Routes>
        </ToastProvider>
        <Where />
      </GameContext>
    </MemoryRouter>,
  );
const where = () => screen.getByTestId('where').textContent;
const part = (name: string) => within(screen.getByRole('region', { name }));
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  vi.stubEnv('VITE_SUPPORTER', '1');
  Object.assign(fake, {
    info: { locked: false, supporterUntil: null, stored: {} },
    lists: { c: at([]), s: at([]) },
    rolls: [],
    premium: false,
    starts: [],
    fromFile: undefined,
  });
  fake.create.mockReset().mockResolvedValue('made');
  fake.createGame.mockReset().mockResolvedValue();
  fake.deleteRecord.mockReset().mockResolvedValue();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it('has a part for each record and the roll log, with the words of the game', () => {
  show({ ...tiny, words: { game: 'Crew', log: 'Crew log' } });
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Crew oak');
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Characters', 'Ships', 'Crew log']);
  expect(screen.getByRole('button', { name: 'Copy crew link' })).toBeTruthy();
  expect(screen.getByText(/^Anyone with this link can see the crew/)).toBeTruthy();
  expect(localStorage.getItem('tn.games')).toBe('["oak"]');
});

it('shows the card that the game defines, and marks a warning', () => {
  fake.lists = { c: at([{ name: 'Karg', hp: 0 }, { hp: 3 }]), s: at([]) };
  show();
  const [karg, other] = part('Characters').getAllByRole('listitem');
  expect(karg!.textContent).toBe('KargHP 0Delete');
  expect(karg!.dataset['warn']).toBe('true');
  expect(within(karg!).getByRole('link').getAttribute('href')).toBe('/g/oak/c/id-0');
  expect(other!.dataset['warn']).toBeUndefined();
  expect(within(other!).getByRole('button', { name: 'Delete Unnamed' })).toBeTruthy();
});

it('says that a list is empty, still loading or not reachable', () => {
  fake.lists = { c: {}, s: { error: new Error('offline') } };
  show();
  expect(part('Characters').queryByText('No characters yet.')).toBeNull();
  expect(part('Ships').getByText('Could not load ships. Reload to retry.')).toBeTruthy();
});

it('New makes a record and opens it', async () => {
  show();
  await press('New character');
  await waitFor(() => expect(where()).toBe('/g/oak/c/made'));
  expect(fake.create).toHaveBeenCalledWith('oak', { start: undefined }, expect.any(Function));
});

it('New asks first when the record has a choice of starts, and Cancel puts the focus back', async () => {
  fake.starts = [
    { value: '', label: 'Blank' },
    { value: '2', label: 'Freighter' },
  ];
  show();
  await press('New ship');
  const pick = await part('Ships').findByRole('combobox', { name: 'Start with' });
  expect(document.activeElement).toBe(pick);
  await press('Cancel');
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'New ship' }));
  await press('New ship');
  await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Start with' }), 'Freighter');
  await press('Create ship');
  await waitFor(() => expect(where()).toBe('/g/oak/s/made'));
  expect(fake.create).toHaveBeenCalledExactlyOnceWith('oak', { start: '2' }, expect.any(Function));
});

it('New makes the first choice too, when its value is empty', async () => {
  fake.starts = [{ value: '', label: 'Blank' }];
  show();
  await press('New ship');
  await userEvent.click(await screen.findByRole('button', { name: 'Create ship' }));
  await waitFor(() => expect(where()).toBe('/g/oak/s/made'));
});

it('stays and says so when a record cannot be made', async () => {
  vi.spyOn(console, 'error').mockImplementation(none);
  fake.create.mockRejectedValue(new Error('offline'));
  show();
  await press('New character');
  expect((await screen.findByRole('alert')).textContent).toBe('Something went wrong. Check your connection and try again.');
});

it('says so when the server refuses a new record after its page is open', async () => {
  show();
  await press('New character');
  await waitFor(() => expect(where()).toBe('/g/oak/c/made'));
  act(() => fake.create.mock.calls[0]![2](new Error('denied')));
  expect((await screen.findByRole('alert')).textContent).toBe('The new character was not saved.');
});

it('gives the reason of a store that refuses to make a record', async () => {
  fake.create.mockRejectedValue(new Refusal('Another player has the fox.'));
  show();
  await press('New character');
  expect((await screen.findByRole('alert')).textContent).toBe('Another player has the fox.');
});

it('deletes a record after a question, and says when it fails', async () => {
  fake.lists = { c: at([]), s: at([{ name: 'Falstaff' }]) };
  fake.deleteRecord.mockRejectedValue(new Error('denied'));
  show();
  await press('Delete Falstaff');
  const ask = within(await screen.findByRole('alertdialog', { name: 'Delete this ship?' }));
  expect(fake.deleteRecord).not.toHaveBeenCalled();
  await userEvent.click(ask.getByRole('button', { name: 'Delete' }));
  expect(fake.deleteRecord).toHaveBeenCalledWith(tiny.records[1], 'oak', 'id-0');
  expect((await screen.findByRole('alert')).textContent).toBe('Could not delete the ship. Check your connection and try again.');
});

it('makes no record before the list is here, because the choices and the free limit need it', () => {
  fake.lists = { c: { data: undefined }, s: at([]) };
  show();
  expect(screen.getByRole('button', { name: 'New character' }).hasAttribute('disabled')).toBe(true);
  expect(screen.getByRole('button', { name: 'New ship' }).hasAttribute('disabled')).toBe(false);
});

it('lets a game draw its own list from the cards', () => {
  fake.lists = { c: at([{ name: 'Ann' }]), s: at([{ name: 'Wasp' }]) };
  show(tiny, undefined, 'oak', [
    {
      path: 'c',
      List: ({ cards }) => (
        <ol aria-label="In order">
          {cards.map(({ id, title, card }) => (
            <li key={id} title={title}>
              {card}
            </li>
          ))}
        </ol>
      ),
    },
  ]);
  const own = within(screen.getByRole('list', { name: 'In order' }));
  expect(within(own.getByTitle('Ann')).getByRole('link', { name: 'Ann' }).getAttribute('href')).toBe('/g/oak/c/id-0');
  expect(own.getByRole('button', { name: 'Delete Ann' })).toBeTruthy();
  expect(part('Ships').getByRole('link', { name: 'Wasp' })).toBeTruthy();
});

it('lets a game word its New button and ask its own question', async () => {
  fake.starts = [{ value: 'fox', label: 'Fox' }];
  fake.lists = { c: at([]), s: at([]) };
  const Form = ({ starts, onStart, onCancel }: StartProps) => (
    <>
      <button onClick={() => onStart(starts[0]!.value)}>Take the {starts[0]!.label}</button>
      <button onClick={onCancel}>Never mind</button>
    </>
  );
  const own = { ...tiny.records[0]!, add: { label: 'Add a hero', none: 'Nobody yet.', Form: async () => ({ default: Form }) } };
  show({ ...tiny, records: [own] }, undefined, 'oak', [{ path: 'c', Form }]);
  expect(screen.getByText('Nobody yet.')).toBeTruthy();
  const add = screen.getByRole('button', { name: 'Add a hero' });
  await userEvent.click(add);
  await userEvent.click(await screen.findByRole('button', { name: 'Never mind' }));
  expect(screen.queryByRole('button', { name: 'Never mind' })).toBeNull();
  expect(document.activeElement).toBe(add);
  await userEvent.click(add);
  await userEvent.click(await screen.findByRole('button', { name: 'Take the Fox' }));
  await waitFor(() => expect(screen.getByTestId('where').textContent).toMatch(/^\/g\/oak\/c\//));
});

it('gives a game the whole top of its page', () => {
  fake.lists = { c: at([]), s: at([]) };
  render(
    <MemoryRouter initialEntries={['/g/oak']}>
      <GameContext value={{ home: 'Tiny', game: tiny }}>
        <Routes>
          <Route path="/g/:gameId" element={<Game cards={[]} Title={({ premium }) => <h1>Oak {String(premium)}</h1>} />} />
        </Routes>
      </GameContext>
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Oak false');
  expect(screen.queryByRole('button', { name: 'Copy game link' })).toBeNull();
});

it('holds a free game to 5 characters, and not its ships', () => {
  fake.lists = { c: at(Array(5).fill({ name: 'Seed' })), s: at([]) };
  show();
  expect(screen.getByRole('button', { name: 'New character' }).hasAttribute('disabled')).toBe(true);
  expect(screen.getByText('A free game holds 5 characters.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'New ship' }).hasAttribute('disabled')).toBe(false);
});

it('gives premium its mark, the backup and the password, and names what the backup leaves out', () => {
  fake.premium = true;
  fake.info = { locked: true, supporterUntil: 1, stored: {} };
  fake.lists = { c: at(Array(5).fill({ name: 'Seed' })), s: at([]) };
  show();
  expect(screen.getByRole('img', { name: 'Premium game' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'New character' }).hasAttribute('disabled')).toBe(false);
  expect(part('Backup').getByText(/Ships are not in the backup yet\.$/)).toBeTruthy();
  expect(part('Password').getByText('Lock')).toBeTruthy();
  expect(screen.getByText(/^Only players who typed the password/)).toBeTruthy();
});

it('downloads a backup, and reads the characters of a file', async () => {
  const names: string[] = [];
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: none }));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    names.push(this.download);
  });
  fake.premium = true;
  fake.addCharacters.mockResolvedValue({ added: 1, skipped: 0 });
  show({ ...tiny, site: { name: 'Tiny Quest', sep: ' ' } });
  await press('Download game backup');
  await waitFor(() => expect(names).toEqual(['oak.tiny-quest.json']));
  const file = { app: 'Tiny Quest', schemaVersion: 1, exportedAt: 1, gameId: 'oak', characters: [{ id: 'a', name: 'Karg' }], rolls: [] };
  await userEvent.upload(screen.getByLabelText('Backup file'), new File([JSON.stringify(file)], 'oak.json', { type: 'application/json' }));
  await waitFor(() => expect(fake.addCharacters).toHaveBeenCalledWith('oak', [{ read: file.characters[0] }]));
});

it('reads a file with the reader of the record, and calls the records by their own name', async () => {
  vi.stubEnv('VITE_SUPPORTER', '');
  fake.fromFile = vi.fn(() => [{ data: { name: 'Lamp' } }]);
  fake.addCharacters.mockResolvedValue({ added: 1, skipped: 0 });
  show({ ...tiny, records: [record('c', 'Agent')] });
  expect(screen.getByText(/change or delete its agents/)).toBeTruthy();
  await userEvent.upload(screen.getByLabelText('Backup file'), new File(['{"old":1}'], 'oak.json', { type: 'application/json' }));
  expect(await screen.findByText('Added 1 agent.')).toBeTruthy();
  expect(fake.fromFile).toHaveBeenCalledWith({ old: 1 }, 'oak');
  expect(fake.addCharacters).toHaveBeenCalledWith('oak', [{ data: { name: 'Lamp' } }]);
});

it('gives a game with free passwords the password part, and only the owner resets one', () => {
  vi.stubEnv('VITE_SUPPORTER', '');
  show({ ...tiny, freePassword: true });
  expect(part('Password').getByText('Lock')).toBeTruthy();
  cleanup();
  fake.info = new Error('locked');
  show({ ...tiny, freePassword: true });
  expect(screen.getByText('Type the password or the owner code')).toBeTruthy();
});

it('pages back through the log of a premium game', async () => {
  fake.premium = true;
  fake.rolls = Array.from({ length: 50 }, (_, i) => roll({ id: `r${i}`, createdAt: 100 - i }));
  fake.olderRolls.mockResolvedValue([roll({ id: 'old', detail: 'the first', createdAt: 1 })]);
  show();
  await press('Show older rolls');
  expect(await screen.findByText('the first')).toBeTruthy();
  expect(fake.olderRolls).toHaveBeenCalledWith('oak', 51);
});

it('drops the older rolls when a backup replaces the log', async () => {
  fake.premium = true;
  fake.rolls = Array.from({ length: 50 }, (_, i) => roll({ id: `r${i}`, createdAt: 100 - i }));
  fake.olderRolls.mockResolvedValue([roll({ id: 'old', detail: 'the first', createdAt: 1 })]);
  show();
  await press('Show older rolls');
  expect(await screen.findByText('the first')).toBeTruthy();
  act(() => fake.tell!({ locked: false, supporterUntil: null, stored: { restoreToken: 'second' } }));
  expect(screen.queryByText('the first')).toBeNull();
});

it('connects Discord in a premium game with a bot', async () => {
  fake.premium = true;
  show({ ...tiny, discord: true });
  expect(await screen.findByText('Webhook')).toBeTruthy();
  expect(part('Discord')).toBeTruthy();
});

it('gives every feature free, with no password and no mark, in a build that sells no premium', () => {
  vi.stubEnv('VITE_SUPPORTER', '');
  fake.lists = { c: at(Array(5).fill({ name: 'Seed' })), s: at([]) };
  show();
  expect(screen.getByRole('button', { name: 'New character' }).hasAttribute('disabled')).toBe(false);
  expect(part('Backup').getByRole('button', { name: 'Download game backup' })).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Password' })).toBeNull();
  expect(screen.queryByText('Supporter')).toBeNull();
  expect(screen.queryByRole('img', { name: 'Premium game' })).toBeNull();
});

it('links the rolls to the records of the game, marks the deleted ones and colors the result word', () => {
  fake.lists = { c: at([]), s: at([{ name: 'Falstaff' }]) };
  fake.rolls = [
    roll({ id: 'a', characterName: 'Falstaff' }),
    roll({ id: 'b', characterId: 'gone' }),
    roll({ id: 'd', characterId: '', characterName: ' ', detail: 'Success' }),
  ];
  show();
  const [ship, gone, nobody] = part('Roll log').getAllByRole('listitem');
  expect(within(ship!).getByRole('link', { name: 'Falstaff' }).getAttribute('href')).toBe('/g/oak/s/id-0');
  expect(within(ship!).getByText('failure').dataset['tone']).toBe('failure');
  expect(gone!.textContent).toContain('Karg (deleted)');
  expect(nobody!.textContent).toContain('Unnamed ');
  expect(nobody!.textContent).not.toContain('(deleted)');
  expect(within(nobody!).getByText('Success').dataset['tone']).toBe('success');
  expect(screen.queryByRole('button', { name: 'Show older rolls' })).toBeNull();
});

it('does not call a record deleted while its list still loads', () => {
  fake.lists = { c: {}, s: at([]) };
  fake.rolls = [roll({})];
  show();
  expect(part('Roll log').getByRole('listitem').textContent).not.toContain('(deleted)');
});

it('shows the sections that only this game has, above the lists or under the log, with the live records and their results', async () => {
  const Crew: Panel['Body'] = ({ act }) => {
    const crew = useRecords('c');
    return <button onClick={() => act({ label: 'Watch', detail: `${crew?.length} awake` })}>Call the watch</button>;
  };
  fake.lists = { c: at([{ name: 'Karg' }]), s: at([]) };
  show(tiny, [
    { id: 'rules', title: 'Quick rules', Body: () => null },
    { id: 'crew', title: 'Crew vitals', first: true, Body: Crew },
  ]);
  const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  expect(titles.slice(0, 5)).toEqual(['Crew vitals', 'Characters', 'Ships', 'Roll log', 'Quick rules']);
  await press('Call the watch');
  expect(screen.getByText('Watch: 1 awake')).toBeTruthy();
});

it('has no list for a record that each game has once, and the log still knows who is deleted', () => {
  const { collection: _, ...camp } = record('camp', 'Camp');
  fake.lists = { c: at([{ name: 'Karg' }]) };
  fake.rolls = [roll({ characterId: 'gone', characterName: 'Nix' })];
  show({ ...tiny, records: [record('c', 'Character'), { ...camp, single: true }] });
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).not.toContain('Camps');
  expect(part('Roll log').getByText('(deleted)')).toBeTruthy();
});

it('gives a section the document of the game, and keeps a premium one for premium', () => {
  const Name = () => <p>{String(useGameDoc()?.['name'])}</p>;
  const panels: Panel[] = [
    { id: 'name', title: 'Name', Body: Name },
    { id: 'restore', title: 'Restore', premium: true, Body: () => null },
  ];
  fake.info = { locked: false, supporterUntil: null, stored: { name: 'Winter' } };
  show({ ...tiny, ownBackup: true }, panels);
  expect(part('Name').getByText('Winter')).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Restore' })).toBeNull();
  cleanup();
  fake.premium = true;
  show({ ...tiny, ownBackup: true }, panels);
  expect(part('Restore')).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Backup' })).toBeNull(); // the game has its own
});

it('does not show a game that this build cannot read', () => {
  const doc = { fresh: () => ({}), readable: (d: DocumentData) => d['shape'] === 2 };
  fake.info = { locked: false, supporterUntil: null, stored: { shape: 1 } };
  show({ ...tiny, doc });
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Cannot open game');
  cleanup();
  fake.info = { locked: false, supporterUntil: null, stored: { shape: 2 } };
  show({ ...tiny, doc });
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Game oak');
});

it('makes a missing game with a random ending', async () => {
  fake.info = null;
  show();
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('No such game');
  await press('Create game oak');
  await waitFor(() => expect(where()).toMatch(/^\/g\/oak-[a-z0-9]{4}$/));
  expect(where()).toBe(`/g/${fake.createGame.mock.calls[0]![1]}`);
  expect(localStorage.getItem('tn.games')).toBeNull();
});

it('creates a game from an ID with capitals in the form that a link can hold', async () => {
  fake.info = null;
  show(tiny, undefined, 'OakHill2026');
  fake.info = { locked: false, supporterUntil: null, stored: {} }; // the new game is there at once
  await press('Create game oakhill2026');
  expect(await screen.findByRole('dialog', { name: 'Your Game ID' })).toBeTruthy();
  await waitFor(() => expect(where()).toMatch(/^\/g\/oakhill2026-[a-z0-9]{4}$/));
});

it('refuses an ID that no game can have', () => {
  fake.info = null;
  show(tiny, undefined, 'ok');
  expect(screen.getByRole('button', { name: 'Create game ok' }).hasAttribute('disabled')).toBe(true);
  expect(screen.getByText(/^IDs use lowercase letters/)).toBeTruthy();
});

it('says that a game is locked, not reachable or loading', () => {
  fake.info = new Error('locked');
  show();
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Locked game');
  expect(screen.getByText('Type the password')).toBeTruthy();
  cleanup();
  fake.info = new Error('offline');
  show();
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Cannot reach game');
  cleanup();
  fake.info = undefined;
  show();
  expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
});
