import { useDeferredValue, useId } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, Hint, Modal, useCopy } from '@dice-jar/browser';
import { Glyph } from './Glyph';

/** A new game shows its ID once, because a player on another device has nothing else that leads back to it. */
export function NewId({ gameId, word }: { gameId: string; word: string }) {
  const isNew = (useLocation().state as { isNew?: boolean } | null)?.isNew === true;
  // One render after the page: in the same render the dialog makes the header inert before React Aria checks its buttons, which warns.
  const asks = useDeferredValue(isNew, false);
  const navigate = useNavigate();
  const [state, copy] = useCopy();
  const title = useId();
  const noun = word.toLowerCase();
  const copied = state === 'ok';
  const label = copied ? 'Copied!' : `Copy ${noun} ID`;
  const handleSeen = () => void navigate('.', { replace: true, state: null }); // Back to this page must not ask again
  return (
    <Modal open={asks} onClose={handleSeen} aria-labelledby={title}>
      <h2 id={title} className="dialog__title">
        Your {word} ID
      </h2>
      <p className="new-id">
        <b>{gameId}</b>
        <Button icon={<Glyph name={copied ? 'check' : 'copy'} />} title={label} aria-label={label} onPress={() => copy(gameId)} />
      </p>
      {state === 'fail' && <Hint>Could not copy. Copy the ID by hand.</Hint>}
      <p className="note">
        <strong>Save this ID somewhere safe.</strong> It's the only way to access this {noun}. If you lose it, there's no way to recover it.
      </p>
      <Button variant="primary" size="md" onPress={handleSeen}>
        Got it
      </Button>
    </Modal>
  );
}
