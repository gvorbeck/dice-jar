import { useId, useState, type ReactNode } from 'react';
import { Button, Choice, Field, Hint, Modal, RadioGroup } from '@dice-jar/browser';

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
