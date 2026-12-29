import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Button } from '@dice-jar/browser';
import { Glyph } from './Glyph';

/**
 * The `<h1>` of a page with a name that the player can change. The pencil turns it into an input. Enter and leaving save, Escape does not.
 * `children` is what the title shows, and `value` is the stored name. The input has the class of the title, so it takes the same font.
 * An empty name also goes to `onSave`: some games show their own word for it, and others keep the old name.
 */
export function NameTitle({
  what,
  value,
  max,
  onSave,
  mark,
  children,
}: {
  /** The word for the thing with the name, as in "Edit game name". */
  what: string;
  value: string;
  max: number;
  onSave: (name: string) => void;
  mark?: ReactNode;
  children: ReactNode;
}) {
  const [typed, setTyped] = useState<string>();
  const pencil = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const byKey = useRef(false);
  const editing = typed !== undefined;
  // After a key the focus goes back to the pencil. After a click it stays where the player put it.
  useEffect(() => {
    if (editing) {
      input.current?.focus();
      input.current?.select();
    } else if (byKey.current) pencil.current?.focus();
    byKey.current = false;
  }, [editing]);

  const save = () => {
    const name = typed?.trim();
    setTyped(undefined);
    if (name !== undefined && name !== value) onSave(name);
  };
  const handleKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    e.preventDefault(); // the focus goes to the pencil now, and the same Enter would press it
    byKey.current = true;
    if (e.key === 'Enter') save();
    else setTyped(undefined);
  };
  return (
    <div className="name-title">
      <h1 className={editing ? 'sr-only' : 'page__title'}>
        {children}
        {mark}
      </h1>
      {editing ? (
        <input
          ref={input}
          className="page__title name-title__input"
          aria-label={`Name of the ${what}`}
          autoComplete="off"
          maxLength={max}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={handleKey}
          onBlur={() => !byKey.current && save()}
        />
      ) : (
        <Button
          ref={pencil}
          className="name-title__edit"
          icon={<Glyph name="pencil" />}
          title="Edit name"
          aria-label={`Edit ${what} name`}
          onPress={() => setTyped(value)}
        />
      )}
    </div>
  );
}
