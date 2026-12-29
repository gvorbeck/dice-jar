import { lazy, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { gameUrl } from '@dice-jar/game-id';
import { ErrorNote, Hint, useJsonPicker, useRun } from '@dice-jar/browser';
import { Action, Facts, Row, type Panel, type SectionProps } from '@dice-jar/app';
import type { ImportCheck } from '@/lib/gameBackup';

type Backup = Extract<ImportCheck, { ok: true }>;
const FAILED = 'Something went wrong. Check your connection and try again.';
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** A page of the table that is not a character. */
function PageLink({ to, children }: { to: string; children: string }) {
  const at = gameUrl(useParams()['gameId'] ?? '');
  return (
    <Row>
      <Link className="btn" to={`${at}/${to}`}>
        {children}
      </Link>
    </Row>
  );
}
const Steading = () => <PageLink to="steading">Open Steading Playbook</PageLink>;
const Gm = () => <PageLink to="gm">Open GM Playbook</PageLink>;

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
  const from = backup?.envelope.gameId;
  const other = from !== gameId && from;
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
          {other && <Hint>This backup came from a different game ({other}). This game becomes a copy of that one.</Hint>}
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

const panels: Panel[] = [
  { id: 'name', title: 'Name of the game', first: true, Body: lazy(() => import('./custom/GameName')) },
  { id: 'steading', title: 'Steading', first: true, Body: Steading },
  { id: 'gm', title: 'GM', first: true, Body: Gm },
  { id: 'restore', title: 'Backup and restore', premium: true, Body: Restore },
];
export default panels;
