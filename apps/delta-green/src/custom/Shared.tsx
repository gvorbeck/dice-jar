import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button, ErrorNote, useRun } from '@dice-jar/browser';
import { Notice } from '@dice-jar/app';
import { characterUrl, newGameId } from '@dice-jar/game-id';
import { createAgent } from '@/lib/agents';
import { createGame } from '@/lib/games';
import { decodeSheet } from '@/model/live';
import { nameOf } from '@/model/character';
import { CODENAMES } from '@/rules/data/random';

/** The page for an old sheet link. The link itself holds the sheet, and no server has a copy. */
export default function Shared() {
  const sheet = decodeSheet(useLocation().hash);
  const navigate = useNavigate();
  const { busy, err, run } = useRun('Could not open the sheet. Check your connection and try again.');
  if (!sheet) return <Navigate to="/" replace />;
  const { c, l } = sheet;
  const handleOpen = () =>
    run(async () => {
      const gameId = newGameId(CODENAMES);
      await createGame(gameId);
      void navigate(characterUrl(gameId, createAgent(gameId, c, l)));
    });
  return (
    <Notice tab={nameOf(c)} title={nameOf(c)}>
      <p>
        This link holds a sheet with HP {l.hp}, WP {l.wp} and SAN {l.san}. A game keeps it for you and your table.
      </p>
      <Button className="btn--new" onPress={handleOpen} disabled={busy}>
        Open in a new game
      </Button>
      <ErrorNote>{err}</ErrorNote>
    </Notice>
  );
}
