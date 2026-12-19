import { useState, type FormEvent } from 'react';
import { Select, Check, useUndoableRemove, ErrorNote, Button, Field } from '@dice-jar/browser';
import { MAX_ITEMS, hasRoom, type Character, MAX_LINE } from '@/model/character';
import { COINS_PER_SLOT, droppedSlots, slotCount, slotsUsed } from '@/rules';
import type { Up } from '@/ui';
import { TableTitle } from '@/ui/bits';

/** Gear, with the slots it fills (p. 6): 10 + CON in all, wounds fill them from the top down. Used by the Gear step and the sheet. */
export function Inventory({
  c,
  up,
  onlyWhatFits,
}: {
  c: Character;
  up: Up;
  /** Creation takes only what can be carried (p. 4); in play loot may overflow, and the player picks what to drop. */
  onlyWhatFits?: boolean;
}) {
  const max = slotCount(c.abilities.con),
    used = slotsUsed(c.items, c.coins),
    drop = droppedSlots(used, max, c.wounds);
  const [name, setName] = useState('');
  const [slots, setSlots] = useState(1);
  const [armor, setArmor] = useState(false);
  const full = onlyWhatFits ? !hasRoom(c, slots) : c.items.length >= MAX_ITEMS;
  const removeWithUndo = useUndoableRemove();
  // shortcut: Undo does nothing when new gear has filled the list since, upgrade if anyone hits that.
  const update = (change: (items: Character['items']) => Character['items']) =>
    up((d) => {
      const next = change(d.items);
      if (next.length <= MAX_ITEMS) d.items = next;
    });
  const add = () => {
    up((d) => void d.items.push({ name: name.trim(), slots, armor }));
    setName('');
    setArmor(false);
  };
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim() && !full) add();
  };
  return (
    <section aria-labelledby="inventory">
      <TableTitle>
        <span id="inventory">GEAR</span>
      </TableTitle>
      <p>
        Slots: <b>{used}</b> of {max}
        {c.wounds > 0 && ` (${c.wounds} filled with wounds)`}. Each full {COINS_PER_SLOT} coins takes a slot.
      </p>
      <ErrorNote>
        {drop > 0 &&
          `Drop gear worth ${drop} ${drop === 1 ? 'slot' : 'slots'}: ${c.wounds > 0 ? "wounded slots can't hold anything." : "it doesn't fit in your slots."}`}
      </ErrorNote>
      {c.items.length > 0 && (
        <ul className="items">
          {c.items.map((it, i) => (
            <li key={i}>
              <span>
                {it.name}
                {it.armor && ' (armor)'}
              </span>
              <span className="dim">{it.slots === 1 ? '1 slot' : `${it.slots} slots`}</span>
              <Button
                aria-label={`Remove ${it.name}`}
                onPress={() => removeWithUndo({ label: it.name || 'gear', index: i, item: it, update })}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form className="row" onSubmit={handleSubmit}>
        <Field max={MAX_LINE} label="New item" value={name} onChange={setName} />
        <Select
          label="Slots"
          value={String(slots)}
          onChange={(v) => setSlots(Number(v))}
          options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: `${n} ${n === 1 ? 'slot' : 'slots'}` }))}
        />
        <Check selected={armor} onChange={setArmor}>
          Armor piece
        </Check>
        <Button type="submit" disabled={!name.trim() || full}>
          Add item
        </Button>
      </form>
    </section>
  );
}
