import { useParams } from 'react-router-dom';
import { ErrorNote } from '@dice-jar/browser';
import { useHeldSan } from '@/lib/games';

const Held = ({ gameId, id }: { gameId: string; id: string }) => {
  const held = useHeldSan(gameId).data?.[id];
  return (
    <ErrorNote>
      {held &&
        `A ${held.amount} SAN loss (${held.kind}) is waiting on a choice in Discord: project it onto a Bond or take it. SAN drops once it is settled.`}
    </ErrorNote>
  );
};

/** A SAN loss that the Discord bot holds for this Agent. It is not in the record. The test page has no game, so nothing shows there. */
export function HeldLoss() {
  const { gameId, id } = useParams();
  return gameId && id && <Held gameId={gameId} id={id} />;
}
