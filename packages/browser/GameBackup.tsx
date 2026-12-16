import { useState, type ReactNode } from 'react';
import { isStaleChunk } from '@dice-jar/stale-build';
import { Button } from './Button';
import { ErrorNote } from './states';
import { useJsonPicker } from './useJsonPicker';
import { useRun } from './useRun';

interface Props<T> {
  /** Downloads the game's backup file. */
  download: () => Promise<void>;
  /** The characters in a chosen file. Throws, or rejects, for a file the app cannot read. */
  read: (raw: unknown) => T[] | Promise<T[]>;
  /** Adds them to the game: how many it added, and how many the game already had. */
  add: (list: T[]) => Promise<{ added: number; skipped: number }>;
  /** What the app calls a character, one and many: ['agent', 'agents']. */
  noun: [string, string];
  /** The file input's label. */
  fileLabel: string;
  /** The app's own text and controls, shown under the buttons. */
  children?: ReactNode;
  /** Runs when a download or an import starts, so the app can clear messages of its own controls. */
  onStart?: () => void;
  /** True while the app's own controls in the block are working; the buttons wait. */
  busy?: boolean;
}

const FAILED = 'Could not reach the game. Check your connection and try again.';

/**
 * Downloads a game's backup, and adds the characters from a backup file. Headless: `.backup`, `.backup__buttons` (two `Button`s)
 * and `.backup__status`. The app styles them and gives the block its heading.
 */
export function GameBackup<T>({ download, read, add, noun, fileLabel, children, onStart, busy: appBusy = false }: Props<T>) {
  const { busy: ownBusy, err, run } = useRun(FAILED);
  const busy = ownBusy || appBusy;
  const [done, setDone] = useState('');
  const [bad, setBad] = useState('');
  const count = (n: number) => `${n} ${n === 1 ? noun[0] : noun[1]}`;
  const start = () => {
    setDone('');
    setBad('');
    onStart?.();
  };
  const picker = useJsonPicker(
    (f) =>
      run(async () => {
        start();
        let list: T[];
        try {
          list = await read(JSON.parse(await f.text()));
        } catch (e) {
          if (isStaleChunk(e)) throw e; // useRun reloads into the new build
          return setBad('That file is not one this app can read.');
        }
        const { added, skipped } = await add(list);
        setDone(`Added ${count(added)}.${skipped ? ` ${count(skipped)} ${skipped === 1 ? 'was' : 'were'} already in this game.` : ''}`);
      }),
    fileLabel,
  );
  return (
    <div className="backup">
      <div className="backup__buttons">
        <Button onPress={() => run(async () => (start(), await download()))} disabled={busy}>
          Download game backup
        </Button>
        <Button onPress={picker.open} disabled={busy}>
          Add {noun[1]} from a file
        </Button>
        {picker.input}
      </div>
      {children}
      <p className="backup__status" role="status">
        {done}
      </p>
      <ErrorNote>{bad || err}</ErrorNote>
    </div>
  );
}
