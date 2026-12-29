import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorNote, Field } from '@dice-jar/browser';
import { Form, useGameDoc } from '@dice-jar/app';
import { DEFAULT_GAME_NAME, NAME_MAX_LENGTH } from '@/lib/constants';

/** What the table calls the game. The GM playbook and the steading show it too. */
export default function GameName() {
  const { gameId = '' } = useParams();
  const { name } = useGameDoc();
  const stored = typeof name === 'string' ? name : undefined;
  const [typed, setTyped] = useState<string>();
  const [failed, setFailed] = useState(false);
  const text = typed ?? stored ?? '';
  const onFail = () => setFailed(true);
  // A game without a name refuses its other saves, so it gets an empty one, one time for each visit.
  const missing = stored === undefined;
  useEffect(() => {
    if (missing && gameId) void import('@/lib/gameV2').then((m) => m.nameMissingGame(gameId));
  }, [missing, gameId]);
  const handleSave = () => {
    setFailed(false);
    setTyped(undefined);
    void import('@/lib/gameV2').then((m) => m.renameGame(gameId, text.trim(), onFail)).catch(onFail);
  };
  return (
    <>
      <h3 className="game-name">{stored?.trim() || DEFAULT_GAME_NAME}</h3>
      <Form action="Save name" off={text.trim() === (stored ?? '') && 'Type a new name'} onSubmit={handleSave}>
        <Field label="Name" autoComplete="off" max={NAME_MAX_LENGTH} value={text} onChange={setTyped} />
      </Form>
      <ErrorNote>{failed && 'The name was not saved. Try again.'}</ErrorNote>
    </>
  );
}
