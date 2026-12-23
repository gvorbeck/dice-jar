import { Button as AriaButton, Radio, RadioGroup } from 'react-aria-components';
import { type Character } from '@/model/character';

// The design system's components (Button, TextField, ClassTile...) rebuilt on react-aria, styled by the classes in corpseroll.css.

export type Up = (fn: (draft: Character) => void) => void;

/** The button that rolls a field's value, to go in the `slot` of a `Field`. */
export const RollButton = ({ label, onRoll }: { label: string; onRoll: () => void }) => (
  <AriaButton className="field__dice" onPress={onRoll} aria-label={`Roll ${label.toLowerCase()}`}>
    Roll
  </AriaButton>
);

/** The class picker: one tile per choice, a radio group underneath (ClassTile). */
export const Tiles = ({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly { id: string; name: string; flavor: string; stats: string }[];
}) => (
  <RadioGroup className="tiles" aria-label={label} value={value} onChange={onChange} orientation="horizontal">
    {options.map((o) => (
      <Radio key={o.id} value={o.id} className="choice tile" aria-label={`${o.name}: ${o.stats}`}>
        <span className="tile__sigil" aria-hidden>
          {o.name[0]}
        </span>
        <span className="tile__name">{o.name}</span>
        <span className="tile__flavor">{o.flavor}</span>
        <span className="tile__stats">{o.stats}</span>
      </Radio>
    ))}
  </RadioGroup>
);
