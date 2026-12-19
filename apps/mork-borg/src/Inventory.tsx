import { useState, type FormEvent } from 'react';
import { useUndoableRemove, ErrorNote, Button, EmptyState, Field } from '@dice-jar/browser';
import { MAX_ITEMS, type Character, MAX_LINE } from '@/model/character';
import { capacity, carried, isCarried, isRanged, maxCarry, roomOf, weaponDice, type Item } from '@/rules';
import { type Up } from '@/ui';

/**
 * InventoryLedger: one numbered row per carried item. Strength + 8 carry freely, twice that at most (p. 28); animals and the wagon
 * aren't carried. With `onAttack`, a weapon's row attacks and rolls its damage.
 */
export function Inventory({
  c,
  up,
  onAttack,
  onDamage,
}: {
  c: Character;
  up: Up;
  onAttack?: (weapon: Item) => void;
  onDamage?: (weapon: Item) => void;
}) {
  const cap = capacity(c.abilities.str, c.items);
  const hard = maxCarry(c.abilities.str, c.items);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const removeWithUndo = useUndoableRemove();
  // shortcut: Undo does nothing when new items have filled the list since, upgrade if anyone hits that.
  const update = (change: (items: Item[]) => Item[]) =>
    up((d) => {
      const next = change(d.items);
      if (next.length <= MAX_ITEMS) d.items = next;
    });
  const n = carried(c.items);
  const full = c.items.length >= MAX_ITEMS || n >= hard;
  const add = () => {
    up((d) => void d.items.push({ name: name.trim(), note: note.trim() }));
    setName('');
    setNote('');
  };
  let slot = 0;
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim() && !full) add();
  };
  return (
    <div className="inventory">
      <table className="inventory__ledger">
        <caption className="micro-label">
          Carried {n} of {cap}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Slot</span>
            </th>
            <th scope="col">Item</th>
            <th scope="col">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {c.items.map((it, i) => {
            const space = roomOf(it);
            const held = isCarried(it) && !space;
            if (held) slot++;
            const dice = weaponDice(it);
            return (
              <tr key={i} data-over={held && slot > cap ? true : undefined}>
                <td className="inventory__slot">{held ? slot : <span className="sr-only">{space ? 'container' : 'not carried'}</span>}</td>
                <td>
                  {it.name}
                  {it.note && <span className="dim small"> · {it.note}</span>}
                  {space > 0 && <span className="dim small"> · adds room for {space}</span>}
                  {!held && !space && <span className="dim small"> · not carried</span>}
                </td>
                <td className="inventory__acts">
                  <div>
                    {dice && onAttack && onDamage && (
                      <>
                        <Button size="sm" variant="signal" onPress={() => onAttack(it)}>
                          {isRanged(it) ? 'Shoot' : 'Strike'}
                          <span className="sr-only"> with {it.name}</span>
                        </Button>
                        <Button variant="ghost" size="sm" onPress={() => onDamage(it)}>
                          {dice}
                          <span className="sr-only"> damage with {it.name}</span>
                        </Button>
                      </>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove ${it.name}`}
                      onPress={() => removeWithUndo({ label: it.name, index: i, item: it, update })}
                    >
                      ✗
                    </Button>
                  </div>
                </td>
              </tr>
            );
          })}
          {c.items.length === 0 && (
            <tr className="inventory__empty">
              <td colSpan={3}>
                <EmptyState>Empty, for now.</EmptyState>
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <ErrorNote>
        {n > hard
          ? 'More than twice Strength + 8 is impossible to carry (p. 28): drop something.'
          : n > cap && 'Overburdened: Strength and Agility tests are DR +2 (p. 28).'}
      </ErrorNote>
      <form className="row" onSubmit={handleSubmit}>
        <Field max={MAX_LINE} label="New item" value={name} onChange={setName} />
        <Field max={MAX_LINE} label="Note" value={note} onChange={setNote} />
        <Button type="submit" variant="ghost" size="sm" disabled={!name.trim() || full}>
          {full ? 'No more room' : name.trim() ? 'Add item' : 'Name an item'}
        </Button>
      </form>
    </div>
  );
}
