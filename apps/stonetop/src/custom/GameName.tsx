import { useDeferredValue, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Button, ErrorNote, Hint, useCopy } from '@dice-jar/browser';
import { NameTitle, useGameDoc, type TitleProps } from '@dice-jar/app';
import { DEFAULT_GAME_NAME, NAME_MAX_LENGTH } from '@/lib/constants';
import { Backup } from './Backup';
import { Dialog } from './Dialog';
import { IconButton } from './IconButton';
import { GameId } from './PageHead';

/** A new game shows its ID once, because nothing else leads back to it. */
function NewId({ onClose }: { onClose: () => void }) {
  const { gameId = '' } = useParams();
  const [state, copy] = useCopy();
  const copied = state === 'ok';
  return (
    <Dialog title="Your Game ID" onClose={onClose}>
      <p className="new-id">
        <b>{gameId}</b>
        <IconButton icon={copied ? 'check' : 'copy'} label={copied ? 'Copied!' : 'Copy game ID'} onPress={() => copy(gameId)} />
      </p>
      {state === 'fail' && <Hint>Could not copy. Copy the ID by hand.</Hint>}
      <p className="note">
        <strong>Save this ID somewhere safe.</strong> It's the only way to access this game. If you lose it, there's no way to recover it.
      </p>
      <Button variant="primary" size="md" onPress={onClose}>
        Got it
      </Button>
    </Dialog>
  );
}

/** The title of the Game page is what the table calls the game. The GM playbook and the steading show the name too. */
export default function GameName({ mark, premium }: TitleProps) {
  const { gameId = '' } = useParams();
  const name: unknown = useGameDoc()?.['name'];
  const stored = typeof name === 'string' ? name : undefined;
  const isNew = (useLocation().state as { isNew?: boolean } | null)?.isNew === true;
  // One render after the page: in the same render the dialog makes the header inert before React Aria checks its buttons, which warns.
  const asks = useDeferredValue(isNew, false);
  const navigate = useNavigate();
  const handleSeen = () => void navigate('.', { replace: true, state: null }); // Back to this page must not ask again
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
      {asks && <NewId onClose={handleSeen} />}
    </>
  );
}
