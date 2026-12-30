import { useState } from 'react';
import { Button, ErrorNote, useRun } from '@dice-jar/browser';
import { characterUrl, newGameId } from '@dice-jar/game-id';
import { decodeSheet } from '@/model/live';
import { nameOf } from '@/model/character';
import { CODENAMES } from '@/rules/data/random';

/** The page for an old `/#sheet=` link. The link itself holds the sheet, and no server has a copy. */
export default function Shared({ hash }: { hash: string }) {
  const [sheet] = useState(() => decodeSheet(hash));
  const { busy, err, run } = useRun('Could not open the sheet. Check your connection and try again.');
  const handleOpen = () =>
    run(async () => {
      if (!sheet) return;
      const [{ createGame }, { createAgent }, { db }, { waitForPendingWrites }] = await Promise.all([
        import('@/lib/games'),
        import('@/lib/agents'),
        import('@/lib/firebase'),
        import('firebase/firestore'),
      ]);
      const gameId = newGameId(CODENAMES);
      await createGame(gameId);
      const id = createAgent(gameId, sheet.c, sheet.l);
      await waitForPendingWrites(db); // the next line unloads the page, and a write that waits could go with it
      location.assign(characterUrl(gameId, id)); // outside the router: this page takes its place
    });
  return (
    <main className="page" id="main" tabIndex={-1} data-page="shared">
      <h1 className="page__title">{sheet ? nameOf(sheet.c) : 'Damaged link'}</h1>
      {sheet ? (
        <>
          <p>
            This link holds a sheet with HP {sheet.l.hp}, WP {sheet.l.wp} and SAN {sheet.l.san}. A game keeps it for you and your table.
          </p>
          <Button onPress={handleOpen} disabled={busy}>
            Open in a new game
          </Button>
          <ErrorNote>{err}</ErrorNote>
        </>
      ) : (
        <p>This sheet link is not complete. Ask for a new copy of it.</p>
      )}
      <a href="/">Home</a>
    </main>
  );
}
