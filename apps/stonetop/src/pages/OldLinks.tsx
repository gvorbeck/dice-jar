import { useEffect, useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { characterUrl, gameUrl } from '@dice-jar/game-id';
import { askForParty } from '@/lib/gameV2';
import { useGame } from '@/lib/useGame';
import { Spinner } from '@/ui';
import { GameGuard } from '@/ui/GameGuard/GameGuard';

// shortcut: forward old links, delete six months after the release that has them (a `planned` issue holds the date).

/** `/game/...` is now `/g/...`. The hash holds the open tab, so it stays. */
export const OldGameLink = () => {
  const { pathname, hash } = useLocation();
  return <Navigate to={{ pathname: pathname.replace('/game/', '/g/'), hash }} replace />;
};

/** Goes to the game once the server says that nobody has the playbook. The first copy comes from this browser and can lack a new character. */
const NoCharacter = ({ gameId }: { gameId: string }) => {
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    const done = () => setAsked(true);
    askForParty(gameId).then(done, done);
  }, [gameId]);
  return asked ? <Navigate to={gameUrl(gameId)} replace /> : <Spinner />;
};

/** An old link names the playbook, and the new address holds the ID of the character. */
export const OldSheetLink = () => {
  const { gameId = '', playbook } = useParams();
  const { hash } = useLocation();
  const { game, loading, locked, error } = useGame(gameId);
  return (
    <GameGuard gameId={gameId} locked={locked} loading={loading} error={error} game={game}>
      {({ characters }) => {
        const character = characters.find((c) => c.playbook === playbook);
        if (!character) return <NoCharacter gameId={gameId} />;
        return <Navigate to={{ pathname: characterUrl(gameId, character.id), hash }} replace />;
      }}
    </GameGuard>
  );
};
