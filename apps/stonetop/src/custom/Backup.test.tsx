import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastEntry, ToastProvider } from '@dice-jar/browser';
import { firestoreMockModule, firestoreStore } from '@/test/firestoreMock';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());
const replaceGame = vi.hoisted(() => vi.fn<(id: string, game: object) => Promise<void>>());
vi.mock('@/lib/gameV2', async (original) => ({ ...(await original<object>()), replaceGame }));

import { Backup } from './Backup';

const GAME = 'games/long-winter';
const gameDoc = (characters = 1) => ({
  name: 'The Long Winter',
  createdAt: 1_700_000_000_000,
  characters: Array.from({ length: characters }, (_, i) => ({ id: `c${i}`, name: 'Brgenwose', playbook: 'heavy', level: 1, data: {} })),
});
const backup = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    format: 'hearthfire-game-export',
    version: 1,
    exportedAt: '2026-08-17T14:30:00.000Z',
    gameId: 'long-winter',
    gameName: 'The Long Winter',
    game: gameDoc(),
    ...over,
  });

const steps: string[] = [];
const show = () =>
  render(
    <MemoryRouter initialEntries={['/g/long-winter']}>
      <ToastProvider Entry={ToastEntry}>
        <Routes>
          <Route path="/g/:gameId" element={<Backup gameName="Our game" />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
/** The toast shows the text, and a hidden region says it. */
const said = async (text: string | RegExp) => (await screen.findAllByText(text))[0];
const button = (name: string) => screen.getByRole('button', { name });
const choose = async (text: string) => {
  show();
  await userEvent.upload(screen.getByLabelText('Backup file'), new File([text], 'backup.json', { type: 'application/json' }));
};
const restore = async () => userEvent.click(await screen.findByRole('button', { name: 'Replace game data' }));

beforeEach(() => {
  firestoreStore.reset();
  firestoreStore.setGame(GAME, gameDoc());
  replaceGame.mockReset().mockImplementation(async () => void steps.push('overwrite'));
  steps.length = 0;
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    steps.push(this.download);
  });
});
afterEach(() => vi.restoreAllMocks());

describe('the export of a game', () => {
  it('downloads the game and names the file', async () => {
    show();
    await userEvent.click(button('Export game data'));
    expect(await said(/Downloaded hearthfire-/)).toBeInTheDocument();
    expect(steps).toEqual([expect.stringMatching(/^hearthfire-the-long-winter-\d{4}-\d{2}-\d{2}\.json$/)]);
  });

  it('says so when the game cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    firestoreStore.delete(GAME);
    show();
    await userEvent.click(button('Export game data'));
    expect(await said("Couldn't export this game. Check your connection and try again.")).toBeInTheDocument();
    expect(steps).toEqual([]);
  });
});

describe('a file to restore', () => {
  it('is refused when it is not a backup of Hearthfire, or is damaged', async () => {
    await choose('{"hello":"world"}');
    expect(await said(/doesn't look like a Hearthfire game backup/)).toBeInTheDocument();
    await userEvent.upload(screen.getByLabelText('Backup file'), new File(['{ not json'], 'b.json', { type: 'application/json' }));
    expect(await said(/isn't valid JSON/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Replace game data' })).toBeNull();
  });

  it('shows what it holds and writes nothing yet, also when the player cancels', async () => {
    await choose(backup({ game: { ...gameDoc(2), steading: { size: 'village' } } }));
    expect(await screen.findByText('The Long Winter')).toBeInTheDocument();
    expect(screen.getByText('2 characters, steading data')).toBeInTheDocument();
    expect(screen.queryByText(/different game/)).toBeNull();
    const ask = screen.getByRole('dialog', { name: "Replace this game's data?" });
    expect(ask).toHaveTextContent(/everything in this game will be overwritten/i);
    expect(ask).toHaveTextContent(/cannot be undone.*the current data will download first/i);
    await userEvent.click(button('Cancel'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(replaceGame).not.toHaveBeenCalled();
    expect(steps).toEqual([]);
  });

  it('names a file with no name or date, and counts one of each thing', async () => {
    await choose(backup({ gameName: ' ', exportedAt: '', gameId: '' }));
    expect(await screen.findByText('Untitled game')).toBeInTheDocument();
    expect(screen.getByText('unknown date')).toBeInTheDocument();
    expect(screen.getByText('1 character')).toBeInTheDocument();
    expect(screen.queryByText(/different game/)).toBeNull();
  });

  it('shows an edited date as it is, and says when the file is of another game', async () => {
    await choose(backup({ exportedAt: 'last tuesday', gameId: 'other-game' }));
    expect(await screen.findByText('last tuesday')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'came from a different game (other-game). Importing it here will make Our game a copy',
    );
  });
});

describe('a restore', () => {
  it('saves the game of now to a file BEFORE it overwrites, then hands the backup over untouched', async () => {
    await choose(backup());
    await restore();
    expect(await said('Game data restored from backup.')).toBeInTheDocument();
    expect(steps).toEqual([expect.stringMatching(/before-import/), 'overwrite']);
    expect(replaceGame).toHaveBeenCalledExactlyOnceWith('long-winter', gameDoc());
    expect(screen.queryByRole('button', { name: 'Replace game data' })).toBeNull();
  });

  it('STOPS when that file fails, so nothing is lost', async () => {
    await choose(backup());
    await screen.findByText('The Long Winter');
    firestoreStore.delete(GAME);
    await restore();
    expect(await said(/the import was cancelled\. Nothing has changed\./)).toBeInTheDocument();
    expect(replaceGame).not.toHaveBeenCalled();
    expect(button('Replace game data')).toBeInTheDocument();
  });

  it('claims no success when the overwrite fails, and can be tried again', async () => {
    replaceGame.mockRejectedValueOnce(new Error('permission-denied'));
    await choose(backup());
    await restore();
    await waitFor(() => expect(replaceGame).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(button('Replace game data')).toBeEnabled());
    expect(screen.queryByText('Game data restored from backup.')).toBeNull();
    expect(steps).toEqual([expect.stringMatching(/before-import/)]);
    await restore();
    expect(await said('Game data restored from backup.')).toBeInTheDocument();
  });
});
