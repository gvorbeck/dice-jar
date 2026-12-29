import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { firestoreMockModule, firestoreStore } from '@/test/firestoreMock';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());
const replaceGame = vi.hoisted(() => vi.fn<(id: string, game: object) => Promise<void>>());
vi.mock('@/lib/gameV2', async (original) => ({ ...(await original<object>()), replaceGame }));

import panels from './panels';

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
const said = vi.fn();
const show = (id: string) => {
  const { Body } = panels.find((p) => p.id === id)!;
  const act = ({ detail }: { detail: string }) => said(detail);
  render(
    <MemoryRouter initialEntries={['/g/long-winter']}>
      <Routes>
        <Route path="/g/:gameId" element={<Body record={null} field={(name: never) => name} up={() => {}} act={act} />} />
      </Routes>
    </MemoryRouter>,
  );
};
const button = (name: string) => screen.getByRole('button', { name });
const choose = async (text: string) => {
  show('restore');
  await userEvent.upload(screen.getByLabelText('Backup file'), new File([text], 'backup.json', { type: 'application/json' }));
};
/** Presses the button, then the same words in the question. */
const restore = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Restore this backup' }));
  const [yes] = (await screen.findByRole('alertdialog')).querySelectorAll('.confirm__yes');
  await userEvent.click(yes!);
};

beforeEach(() => {
  firestoreStore.reset();
  firestoreStore.setGame(GAME, gameDoc());
  said.mockClear();
  replaceGame.mockReset().mockImplementation(async () => void steps.push('overwrite'));
  steps.length = 0;
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    steps.push(this.download);
  });
});
afterEach(() => vi.restoreAllMocks());

describe('the pages of the table', () => {
  it('link to the steading and the GM playbook of this game', () => {
    show('steading');
    expect(screen.getByRole('link', { name: 'Open Steading Playbook' })).toHaveAttribute('href', '/g/long-winter/steading');
    show('gm');
    expect(screen.getByRole('link', { name: 'Open GM Playbook' })).toHaveAttribute('href', '/g/long-winter/gm');
  });
});

describe('the export of a game', () => {
  it('downloads the game and names the file', async () => {
    show('restore');
    await userEvent.click(button('Export game data'));
    await waitFor(() => expect(said).toHaveBeenCalledWith(expect.stringContaining('Downloaded hearthfire-')));
    expect(steps).toEqual([expect.stringMatching(/^hearthfire-the-long-winter-\d{4}-\d{2}-\d{2}\.json$/)]);
  });

  it('says so when the game cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    firestoreStore.delete(GAME);
    show('restore');
    await userEvent.click(button('Export game data'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    expect(steps).toEqual([]);
  });
});

describe('a file to restore', () => {
  it('is refused when it is not a backup of Hearthfire, or is damaged', async () => {
    await choose('{"hello":"world"}');
    await waitFor(() => expect(said).toHaveBeenCalledWith(expect.stringContaining("doesn't look like a Hearthfire game backup")));
    await userEvent.upload(screen.getByLabelText('Backup file'), new File(['{ not json'], 'b.json', { type: 'application/json' }));
    await waitFor(() => expect(said).toHaveBeenCalledWith(expect.stringContaining("isn't valid JSON")));
    expect(screen.queryByRole('button', { name: 'Restore this backup' })).toBeNull();
  });

  it('shows what it holds and writes nothing yet, also when the player cancels', async () => {
    await choose(backup({ game: { ...gameDoc(2), steading: { size: 'village' } } }));
    expect(await screen.findByText('The Long Winter')).toBeInTheDocument();
    expect(screen.getByText('2 characters, steading data')).toBeInTheDocument();
    expect(screen.queryByText(/different game/)).toBeNull();
    await userEvent.click(button('Restore this backup'));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent(/everything in this game will be overwritten/i);
    expect(screen.getByRole('alertdialog')).toHaveTextContent(/saved to a file first.*cannot be undone/i);
    await userEvent.click(button('Cancel'));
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
    expect(screen.getByText(/came from a different game \(other-game\)/)).toBeInTheDocument();
  });
});

describe('a restore', () => {
  it('saves the game of now to a file BEFORE it overwrites, then hands the backup over untouched', async () => {
    await choose(backup());
    await restore();
    await waitFor(() => expect(said).toHaveBeenCalledWith('Game data restored from backup.'));
    expect(steps).toEqual([expect.stringMatching(/before-import/), 'overwrite']);
    expect(replaceGame).toHaveBeenCalledExactlyOnceWith('long-winter', gameDoc());
    expect(screen.queryByRole('button', { name: 'Restore this backup' })).toBeNull();
  });

  it('STOPS when that file fails, so nothing is lost', async () => {
    await choose(backup());
    await screen.findByText('The Long Winter');
    firestoreStore.delete(GAME);
    await restore();
    await waitFor(() => expect(said).toHaveBeenCalledWith(expect.stringContaining('the import was cancelled. Nothing has changed.')));
    expect(replaceGame).not.toHaveBeenCalled();
    expect(button('Restore this backup')).toBeInTheDocument();
  });

  it('claims no success when the overwrite fails, and can be tried again', async () => {
    replaceGame.mockRejectedValueOnce(new Error('permission-denied'));
    await choose(backup());
    await restore();
    await waitFor(() => expect(replaceGame).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(said).toHaveBeenCalled());
    expect(said).not.toHaveBeenCalledWith('Game data restored from backup.');
    expect(steps).toEqual([expect.stringMatching(/before-import/)]);
    await restore();
    await waitFor(() => expect(said).toHaveBeenCalledWith('Game data restored from backup.'));
  });
});
