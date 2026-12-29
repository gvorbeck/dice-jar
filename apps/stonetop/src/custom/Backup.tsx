import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button, Hint, useJsonPicker, useRun, useToast } from '@dice-jar/browser';
import { Facts } from '@dice-jar/app';
import type { ImportCheck } from '@/lib/gameBackup';
import { Dialog } from './Dialog';
import { IconButton } from './IconButton';

type Backup = Extract<ImportCheck, { ok: true }>;
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Two buttons beside the game ID. A backup replaces the whole game, so the game of now goes to a file first. That file is the only way back. */
export function Backup({ gameName }: { gameName: string }) {
  const { gameId = '' } = useParams();
  const { addToast } = useToast();
  const [backup, setBackup] = useState<Backup>();
  const { busy, run } = useRun();
  const handleExport = () =>
    run(async () => {
      try {
        const { exportGame } = await import('@/lib/gameBackup');
        addToast(`Downloaded ${await exportGame(gameId)}`, 'success');
      } catch {
        addToast("Couldn't export this game. Check your connection and try again.", 'error');
      }
    });
  const handleFile = async (file: File) => {
    try {
      const { readImportFile } = await import('@/lib/gameBackup');
      const check = await readImportFile(await file.text());
      if (check.ok) setBackup(check);
      else addToast(check.error, 'error');
    } catch {
      addToast("Couldn't read that file. Try again.", 'error');
    }
  };
  const handleReplace = () =>
    run(async () => {
      if (!backup) return;
      let failure = "Couldn't save a backup of the current data, so the import was cancelled. Nothing has changed.";
      try {
        const { exportGame } = await import('@/lib/gameBackup');
        await exportGame(gameId, 'before-import');
        failure = '';
        const { replaceGame } = await import('@/lib/gameV2');
        await replaceGame(gameId, backup.envelope.game);
      } catch (e) {
        const { saveErrorMessage } = await import('@/lib/gameMutations');
        addToast(failure || saveErrorMessage(e), 'error'); // for example, a backup that is too large
        return;
      }
      setBackup(undefined);
      addToast('Game data restored from backup.', 'success');
    });
  const picker = useJsonPicker((file) => void handleFile(file), 'Backup file');
  const from = backup?.envelope.gameId;
  return (
    <span className="backup">
      <IconButton icon="download" label="Export game data" disabled={busy} onPress={() => void handleExport()} />
      <IconButton icon="upload" label="Import game data from a backup file" onPress={picker.open} />
      {picker.input}
      {backup && (
        <Dialog title="Replace this game's data?" onClose={() => setBackup(undefined)}>
          <Facts rows={factsOf(backup)} />
          {from && from !== gameId && (
            <Hint>
              This backup came from a different game (<b>{from}</b>). Importing it here will make <b>{gameName}</b> a copy of that one.
            </Hint>
          )}
          <p className="note" data-tone="danger">
            <strong>Everything in this game will be overwritten.</strong> Characters, steading, and notes added since the backup was taken
            will be lost, and anyone with the game open will see it change. This cannot be undone from inside the app.
          </p>
          <Hint>
            A copy of the current data will download first, so you can put things back with Import if this turns out to be the wrong file.
          </Hint>
          <div className="confirm__actions">
            <Button variant="ghost" size="md" onPress={() => setBackup(undefined)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="danger" size="md" onPress={() => void handleReplace()} disabled={busy}>
              {busy ? 'Replacing…' : 'Replace game data'}
            </Button>
          </div>
        </Dialog>
      )}
    </span>
  );
}

/** The date comes from the file, and a person can have edited it. */
const dateOf = (taken: string) => {
  const date = new Date(taken);
  return Number.isNaN(date.getTime()) ? taken || 'unknown date' : date.toLocaleString();
};
const factsOf = ({ envelope, summary }: Backup) => [
  { label: 'Backup of', value: envelope.gameName.trim() || 'Untitled game' },
  { label: 'Taken', value: dateOf(envelope.exportedAt) },
  {
    label: 'Contains',
    value: [
      count(summary.characters, 'character'),
      summary.hasSteading && 'steading data',
      summary.rolls > 0 && count(summary.rolls, 'logged roll'),
      summary.threats > 0 && count(summary.threats, 'threat'),
    ]
      .filter(Boolean)
      .join(', '),
  },
];
