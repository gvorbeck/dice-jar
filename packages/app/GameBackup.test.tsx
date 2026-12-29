// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
const reload = vi.hoisted(() => vi.fn(() => true));
vi.mock('@dice-jar/browser/staleBuild', async (real) => ({ ...(await real<object>()), reloadForNewBuild: reload }));
import { GameBackup } from './GameBackup';

afterEach(cleanup);

const setup = (over: Partial<Parameters<typeof GameBackup<string>>[0]> = {}) => {
  const read = vi.fn((raw: unknown) => {
    if (!Array.isArray(raw)) throw new Error('no');
    return raw as string[];
  });
  const props = {
    download: vi.fn(async () => {}),
    load: vi.fn(async () => read),
    add: vi.fn(async (list: string[]) => ({ added: list.length - 1, skipped: 1 })),
    noun: ['character', 'characters'] as [string, string],
    fileLabel: 'Backup file',
    ...over,
  };
  const ui = (resetOn?: number) => (
    <GameBackup<string> {...props} resetOn={resetOn}>
      <p>Extra</p>
    </GameBackup>
  );
  const { rerender } = render(ui());
  return { ...props, read, rerender: (resetOn: number) => rerender(ui(resetOn)) };
};
const pick = (text: string) =>
  fireEvent.change(screen.getByLabelText('Backup file'), { target: { files: [new File([text], 'b.json', { type: 'application/json' })] } });

it('downloads the backup from its button, with the app text after the buttons', async () => {
  const p = setup();
  fireEvent.click(screen.getByRole('button', { name: 'Download game backup' }));
  await waitFor(() => expect(p.download).toHaveBeenCalled());
  expect(screen.getByText('Extra')).toBeTruthy();
});

it('adds the characters a file holds and says how many were already in the game', async () => {
  const p = setup();
  expect(screen.getByRole('button', { name: 'Add characters from a file' })).toBeTruthy();
  pick('["a","b","c"]');
  expect(await screen.findByText('Added 2 characters. 1 character was already in this game.')).toBeTruthy();
  expect(p.add).toHaveBeenCalledWith(['a', 'b', 'c']);
});

it('says so for a file the app cannot read, and adds nothing', async () => {
  const p = setup();
  pick('{"not":"a list"}');
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toBe('That file is not one this app can read.');
  pick('not json');
  await waitFor(() => expect(p.read).toHaveBeenCalledTimes(1));
  expect(p.add).not.toHaveBeenCalled();
});

it('shows a connection error when the import fails to save', async () => {
  setup({ add: vi.fn(async () => Promise.reject(new Error('offline'))) });
  pick('["a"]');
  expect((await screen.findByRole('alert')).textContent).toMatch(/connection/);
});

it('reloads into the new build when the file reader is a stale chunk, instead of calling the file bad', async () => {
  setup({ load: vi.fn(async () => Promise.reject(new Error('Failed to fetch dynamically imported module'))) });
  pick('["a"]');
  await waitFor(() => expect(reload).toHaveBeenCalled());
  expect(screen.queryByRole('alert')?.textContent ?? '').toBe('');
});

it('blames the connection, not the file, when the reader does not load', async () => {
  setup({ load: vi.fn(async () => Promise.reject(new Error('network'))) });
  pick('["a"]');
  expect((await screen.findByRole('alert')).textContent).toMatch(/connection/);
});

it('clears its messages when the app says another control was used', async () => {
  const p = setup();
  pick('["a","b"]');
  expect(await screen.findByText('Added 1 character. 1 character was already in this game.')).toBeTruthy();
  p.rerender(1);
  expect(screen.getByRole('status').textContent).toBe('');
});

it('tells the app when an action starts, and holds its buttons while the app is busy', async () => {
  const onStart = vi.fn();
  setup({ onStart, busy: true });
  expect(screen.getByRole('button', { name: 'Download game backup' }).hasAttribute('disabled')).toBe(true);
  cleanup();
  setup({ onStart });
  pick('["a"]');
  await waitFor(() => expect(onStart).toHaveBeenCalled());
});
