import { useId, useState, type ReactNode } from 'react';
import { Button, Choice, Field, Hint, Modal, RadioGroup } from '@dice-jar/browser';
import { Action, Form } from '@dice-jar/app';

/** A dialog under its title. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const id = useId();
  return (
    <Modal open onClose={onClose} aria-labelledby={id}>
      <h2 id={id} className="dialog__title">
        {title}
      </h2>
      {children}
    </Modal>
  );
}

interface FormDialogProps<T> {
  title: string;
  /** The label of the button that saves. */
  action: string;
  start: T;
  /** The longest name. */
  max?: number;
  /** Beside the name. */
  slot?: (set: (next: Partial<T>) => void) => ReactNode;
  /** A reason, besides an empty name, that the form is not ready. */
  off?: (draft: T) => string | false;
  onSave: (draft: T) => void;
  onClose: () => void;
  children: (draft: T, set: (next: Partial<T>) => void) => ReactNode;
}
/** Writes one thing with a name. It is a draft until the player saves it, and only Cancel closes a changed one. */
export function FormDialog<T extends { name: string }>({
  title,
  action,
  start,
  max,
  slot,
  off,
  onSave,
  onClose,
  children,
}: FormDialogProps<T>) {
  const [draft, setDraft] = useState(start);
  const set = (next: Partial<T>) => setDraft((d) => ({ ...d, ...next }));
  const handleSave = () => {
    onSave({ ...draft, name: draft.name.trim() });
    onClose();
  };
  const handleLeave = () => {
    if (JSON.stringify(draft) === JSON.stringify(start)) onClose();
  };
  return (
    <Dialog title={title} onClose={handleLeave}>
      <Form action={action} off={(!draft.name.trim() && 'Enter a name') || (off?.(draft) ?? false)} onSubmit={handleSave}>
        <Field
          label="Name *"
          required
          max={max}
          value={draft.name}
          onChange={(name) => setDraft((d) => ({ ...d, name }))}
          slot={slot?.(set)}
        />
        {children(draft, set)}
        <Action onPress={onClose}>Cancel</Action>
      </Form>
    </Dialog>
  );
}

export interface Pickable {
  id: string;
  name: string;
  tags?: string | undefined;
}
interface PickDialogProps<T> {
  title: string;
  /** What the player picks, in the plural. */
  noun: string;
  items: readonly T[];
  /** The hint of the search box. Absent: the list is short and has no search. */
  search?: string;
  onPick: (item: T) => void;
  onClose: () => void;
}
/** Adds one thing of a list. */
export function PickDialog<T extends Pickable>({ title, noun, items, search, onPick, onClose }: PickDialogProps<T>) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(search ? null : (items[0]?.id ?? null));
  const q = query.trim().toLowerCase();
  const found = items.filter((x) => x.name.toLowerCase().includes(q));
  const item = found.find((x) => x.id === picked);
  const handleAdd = () => {
    if (item) onPick(item);
    onClose();
  };
  return (
    <Dialog title={title} onClose={onClose}>
      {search && <Field label="Search" type="search" placeholder={search} autoComplete="off" value={query} onChange={setQuery} />}
      {found.length > 0 ? (
        <RadioGroup aria-label={noun} className={search ? 'picks picks--list' : 'picks'} value={item?.id ?? null} onChange={setPicked}>
          {found.map((x) => (
            <Choice key={x.id} value={x.id}>
              {x.name}
              {x.tags && <small className="pick__text">{x.tags}</small>}
            </Choice>
          ))}
        </RadioGroup>
      ) : (
        <Hint>{items.length ? 'No matches found.' : `All ${noun} have been added.`}</Hint>
      )}
      <div className="confirm__actions">
        <Button variant="secondary" size="md" onPress={onClose}>
          Cancel
        </Button>
        <Button variant="primary" size="md" disabled={!item} onPress={handleAdd}>
          Add
        </Button>
      </div>
    </Dialog>
  );
}
