import { useState } from 'react';
import { MAX_ITEMS, type Character } from '@/model/character';
import { capacity, carried, isCarried, isRanged, maxCarry, roomOf, weaponDice, type Item } from '@/rules';
import { Btn, Text, type Up } from '@/ui';
import { Alert } from '@/ui/bits';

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
  // The last removal, so a slip of the finger can be put back.
  const [removed, setRemoved] = useState<{ item: Item; at: number } | null>(null);
  const n = carried(c.items);
  const full = c.items.length >= MAX_ITEMS || n >= hard;
  const add = () => {
    up((d) => void d.items.push({ name: name.trim(), note: note.trim() }));
    setName('');
    setNote('');
  };
  let slot = 0;
  return (
    <div className="inventory">
      <table className="cr-ledger">
        <caption className="cr-label">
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
              <tr key={i} className={held && slot > cap ? 'cr-ledger__over' : undefined}>
                <td className="cr-ledger__slot">{held ? slot : <span className="sr-only">{space ? 'container' : 'not carried'}</span>}</td>
                <td>
                  {it.name}
                  {it.note && <span className="dim small"> · {it.note}</span>}
                  {space > 0 && <span className="dim small"> · adds room for {space}</span>}
                  {!held && !space && <span className="dim small"> · not carried</span>}
                </td>
                <td className="cr-ledger__acts">
                  <div>
                    {dice && onAttack && onDamage && (
                      <>
                        <Btn small variant="signal" onPress={() => onAttack(it)}>
                          {isRanged(it) ? 'Shoot' : 'Strike'}
                          <span className="sr-only"> with {it.name}</span>
                        </Btn>
                        <Btn small onPress={() => onDamage(it)}>
                          {dice}
                          <span className="sr-only"> damage with {it.name}</span>
                        </Btn>
                      </>
                    )}
                    <Btn
                      small
                      label={`Remove ${it.name}`}
                      onPress={() => {
                        setRemoved({ item: it, at: i });
                        up((d) => void d.items.splice(i, 1));
                      }}
                    >
                      ✗
                    </Btn>
                  </div>
                </td>
              </tr>
            );
          })}
          {c.items.length === 0 && (
            <tr className="cr-ledger__empty">
              <td colSpan={3}>Empty, for now.</td>
            </tr>
          )}
        </tbody>
      </table>
      {removed && (
        <p className="undo" role="status">
          <span>Dropped {removed.item.name}.</span>
          <Btn
            small
            onPress={() => {
              up((d) => void d.items.splice(Math.min(removed.at, d.items.length), 0, removed.item));
              setRemoved(null);
            }}
          >
            Undo
          </Btn>
        </p>
      )}
      <Alert>
        {n > hard
          ? 'More than twice Strength + 8 is impossible to carry (p. 28): drop something.'
          : n > cap && 'Overburdened: Strength and Agility tests are DR +2 (p. 28).'}
      </Alert>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && !full) add();
        }}
      >
        <Text label="New item" value={name} onChange={setName} />
        <Text label="Note" value={note} onChange={setNote} />
        <button className="cr-btn cr-btn--ghost cr-btn--sm" disabled={!name.trim() || full}>
          {full ? 'No more room' : name.trim() ? 'Add item' : 'Name an item'}
        </button>
      </form>
    </div>
  );
}
