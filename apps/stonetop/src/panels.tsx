import { lazy, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorNote, Hint, useJsonPicker, useRun } from '@dice-jar/browser';
import { Action, Facts, type Section, type SectionProps } from '@dice-jar/app';
import type { ImportCheck } from '@/lib/gameBackup';

type Backup = Extract<ImportCheck, { ok: true }>;
const FAILED = 'Something went wrong. Check your connection and try again.';
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** A backup replaces the whole game, so the game of now goes to a file first. That file is the only way back. */
function Restore({ act }: SectionProps<null>) {
  const { gameId = '' } = useParams();
  const [backup, setBackup] = useState<Backup>();
  const { busy, err, run } = useRun(FAILED);
  const say = (detail: string) => act({ label: 'Backup', detail });
  const handleFile = (file: File) =>
    run(async () => {
      const { readImportFile } = await import('@/lib/gameBackup');
      const check = await readImportFile(await file.text());
      setBackup(check.ok ? check : undefined);
      if (!check.ok) say(check.error);
    });
  const handleExport = () =>
    run(async () => {
      const { exportGame } = await import('@/lib/gameBackup');
      say(`Downloaded ${await exportGame(gameId)}`);
    });
  const handleRestore = () =>
    run(async () => {
      if (!backup) return;
      const [{ exportGame }, { replaceGame }, { saveErrorMessage }] = await Promise.all([
        import('@/lib/gameBackup'),
        import('@/lib/gameV2'),
        import('@/lib/gameMutations'),
      ]);
      try {
        await exportGame(gameId, 'before-import');
      } catch {
        return say("Couldn't save a backup of the current data, so the import was cancelled. Nothing has changed.");
      }
      try {
        await replaceGame(gameId, backup.envelope.game);
      } catch (e) {
        return say(saveErrorMessage(e)); // for example, a backup that is too large
      }
      setBackup(undefined);
      say('Game data restored from backup.');
    });
  const picker = useJsonPicker((file) => void handleFile(file), 'Backup file');
  const off = busy && 'Wait…';
  return (
    <>
      <Action off={off} onPress={() => void handleExport()}>
        Export game data
      </Action>
      <Action off={off} onPress={picker.open}>
        Choose a backup file
      </Action>
      {picker.input}
      {backup && (
        <>
          <Facts rows={factsOf(backup)} />
          {backup.envelope.gameId !== gameId && <Hint>This backup is from a different game.</Hint>}
          <Action
            off={off}
            confirm="Everything in this game will be overwritten. Characters, steading, and notes added since the backup was taken will be lost. A backup of the current data is saved to a file first. This cannot be undone."
            onPress={() => void handleRestore()}
          >
            Restore this backup
          </Action>
        </>
      )}
      <ErrorNote>{err}</ErrorNote>
    </>
  );
}

const factsOf = ({ envelope, summary }: Backup) => [
  { label: 'Backup of', value: envelope.gameName },
  { label: 'Taken', value: envelope.exportedAt ? new Date(envelope.exportedAt).toLocaleString() : 'Unknown' },
  {
    label: 'Contains',
    value: [
      count(summary.characters, 'character'),
      count(summary.rolls, 'roll'),
      count(summary.threats, 'threat'),
      summary.hasSteading ? 'steading' : 'no steading',
    ].join(', '),
  },
];

const panels: Section<null>[] = [
  { id: 'order', title: 'Order of the party', Body: lazy(() => import('./custom/PartyOrder')) },
  { id: 'restore', title: 'Backup and restore', Body: Restore },
];
export default panels;
