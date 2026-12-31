import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorNote } from '@dice-jar/browser';
import { NameTitle, useGameDoc, type TitleProps } from '@dice-jar/app';
import { DEFAULT_GAME_NAME, NAME_MAX_LENGTH } from '@/lib/constants';
import { Backup } from './Backup';
import { GameId } from './PageHead';

/** The title of the Game page is what the table calls the game. The GM playbook and the steading show the name too. */
export default function GameName({ mark, premium }: TitleProps) {
  const { gameId = '' } = useParams();
  const name: unknown = useGameDoc()?.['name'];
  const stored = typeof name === 'string' ? name : undefined;
  const [failed, setFailed] = useState(false);
  // A game without a name refuses its other saves, so it gets an empty one, one time for each visit.
  const missing = stored === undefined;
  useEffect(() => {
    if (missing) void import('@/lib/gameV2').then((m) => m.nameMissingGame(gameId));
  }, [missing, gameId]);
  const handleSave = (to: string) => {
    setFailed(false);
    if (!to) return; // an empty name keeps the old one
    const onFail = () => setFailed(true);
    void import('@/lib/gameV2').then((m) => m.renameGame(gameId, to, onFail)).catch(onFail);
  };
  const shown = stored?.trim() || DEFAULT_GAME_NAME;
  return (
    <>
      <NameTitle what="game" value={stored ?? ''} max={NAME_MAX_LENGTH} onSave={handleSave} mark={mark}>
        {shown}
      </NameTitle>
      <ErrorNote>{failed && 'The name was not saved. Try again.'}</ErrorNote>
      <GameId>{premium && <Backup gameName={shown} />}</GameId>
    </>
  );
}
