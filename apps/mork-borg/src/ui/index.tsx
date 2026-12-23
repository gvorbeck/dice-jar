import { Button as AriaButton, Radio, RadioGroup } from 'react-aria-components';
import { type Character } from '@/model/character';
import { Field } from '@dice-jar/browser';

// The design system's components (Button, TextField, ClassTile...) rebuilt on react-aria, styled by the classes in corpseroll.css.

export type Up = (fn: (draft: Character) => void) => void;

/** The button that rolls a field's value, to go in the `slot` of a `Field`. */
export const RollButton = ({ label, onRoll }: { label: string; onRoll: () => void }) => (
  <AriaButton className="field__dice" onPress={onRoll} aria-label={`Roll ${label.toLowerCase()}`}>
    Roll
  </AriaButton>
);

/** Digits only: "1.5" or "-2" is refused rather than read as 15 or 2. */
export const readAmount = (v: string, max: number) => (/^\d*$/.test(v) ? Math.min(max, Number(v)) : null);

// Takes every keystroke and holds a high number at `max` at once, which `NumField asTyped` does not.
export const Amount = ({ label, value, onChange, max }: { label: string; value: number; onChange: (v: number) => void; max: number }) => {
  const handleChange = (v: string) => {
    const n = readAmount(v, max);
    if (n !== null) onChange(n);
  };
  return (
    <Field
      className="field--num"
      label={label}
      inputMode="numeric"
      placeholder="0"
      value={value ? String(value) : ''}
      onChange={handleChange}
    />
  );
};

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
