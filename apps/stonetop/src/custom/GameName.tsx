import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { Button, ErrorNote } from '@dice-jar/browser';
import { useGameDoc } from '@dice-jar/app';
import { DEFAULT_GAME_NAME, NAME_MAX_LENGTH } from '@/lib/constants';
import { Icon } from '@/ui/Icon/Icon';

/** The title of the Game page is what the table calls the game. The pencil turns it into an input. The GM playbook and the steading show the name too. */
export default function GameName({ mark }: { mark: ReactNode }) {
  const { gameId = '' } = useParams();
  const name: unknown = useGameDoc()?.['name'];
  const stored = typeof name === 'string' ? name : undefined;
  const [typed, setTyped] = useState<string>();
  const [failed, setFailed] = useState(false);
  const pencil = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const byKey = useRef(false);
  const editing = typed !== undefined;
  // A game without a name refuses its other saves, so it gets an empty one, one time for each visit.
  const missing = stored === undefined;
  useEffect(() => {
    if (missing) void import('@/lib/gameV2').then((m) => m.nameMissingGame(gameId));
  }, [missing, gameId]);
  // After a key the focus goes back to the pencil. After a click it stays where the player put it.
  useEffect(() => {
    if (editing) {
      input.current?.focus();
      input.current?.select();
    } else if (byKey.current) pencil.current?.focus();
    byKey.current = false;
  }, [editing]);

  const save = () => {
    const text = typed?.trim();
    setTyped(undefined);
    if (!text || text === stored) return;
    const onFail = () => setFailed(true);
    void import('@/lib/gameV2').then((m) => m.renameGame(gameId, text, onFail)).catch(onFail);
  };
  const handleEdit = () => {
    setFailed(false);
    setTyped(stored ?? '');
  };
  const handleKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    e.preventDefault(); // the focus goes to the pencil now, and the same Enter would press it
    byKey.current = true;
    if (e.key === 'Enter') save();
    else setTyped(undefined);
  };
  return (
    <>
      <div className="game-name">
        <h1 className={editing ? 'sr-only' : 'page__title'}>
          {stored?.trim() || DEFAULT_GAME_NAME}
          {mark}
        </h1>
        {editing ? (
          <input
            ref={input}
            className="game-name__input"
            aria-label="Name of the game"
            autoComplete="off"
            maxLength={NAME_MAX_LENGTH}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={handleKey}
            onBlur={() => !byKey.current && save()}
          />
        ) : (
          <Button
            ref={pencil}
            className="game-name__edit"
            icon={<Icon name="pencil" size="small" />}
            title="Edit name"
            aria-label="Edit game name"
            onPress={handleEdit}
          />
        )}
      </div>
      <ErrorNote>{failed && 'The name was not saved. Try again.'}</ErrorNote>
    </>
  );
}
