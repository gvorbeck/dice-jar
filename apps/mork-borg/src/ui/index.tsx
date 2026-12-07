import { Button, Checkbox, Heading, Input, Label, NumberField, Radio, RadioGroup, TextArea, TextField } from 'react-aria-components';
import { useId, type ReactNode } from 'react';
import { MAX_LINE, MAX_PROSE, type Character } from '@/model/character';
import { cn } from '@dice-jar/cn';
import { Modal } from '@dice-jar/browser';

// The design system's components (Button, TextField, ClassTile...) rebuilt on react-aria, styled by the classes in corpseroll.css.

export type Up = (fn: (draft: Character) => void) => void;
type Variant = 'slab' | 'signal' | 'gore' | 'ghost';

/** `slab` is the one action per screen that moves the story; `signal` hurts someone; `gore` can't be undone; `ghost` is the rest. */
export const Btn = ({
  children,
  onPress,
  variant = 'ghost',
  small,
  disabled = false,
  label,
}: {
  children: ReactNode;
  onPress: () => void;
  variant?: Variant;
  small?: boolean;
  disabled?: boolean;
  label?: string;
}) => (
  <Button
    className={cn('btn', variant !== 'slab' && `btn--${variant}`, small && 'btn--sm')}
    onPress={onPress}
    isDisabled={disabled}
    {...(label && { 'aria-label': label })}
  >
    {children}
  </Button>
);

/**
 * `max` matches the character schema: a line or a text area, unless given. `wrap` is one line that wraps as it grows, so Enter adds
 * nothing. `onRandom` adds a Roll button for a random table.
 */
export const Text = ({
  label,
  value,
  onChange,
  area,
  wrap,
  max = area ? MAX_PROSE : MAX_LINE,
  onRandom,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  area?: boolean;
  wrap?: boolean;
  max?: number;
  onRandom?: () => void;
}) => (
  <TextField className="field" value={value} onChange={onChange} maxLength={max}>
    <div className="field__row">
      <Label className="micro-label">{label}</Label>
      {onRandom && (
        <Button className="field__dice" onPress={onRandom} aria-label={`Roll ${label.toLowerCase()}`}>
          Roll
        </Button>
      )}
    </div>
    {area ? <TextArea /> : wrap ? <TextArea onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} /> : <Input />}
  </TextField>
);

/** Digits only: "1.5" or "-2" is refused rather than read as 15 or 2. */
export const readAmount = (v: string, max: number) => (/^\d*$/.test(v) ? Math.min(max, Number(v)) : null);

// Takes every keystroke, unlike NumberField (on blur), so the button beside it is ready while typing.
export const Amount = ({ label, value, onChange, max }: { label: string; value: number; onChange: (v: number) => void; max: number }) => (
  <TextField
    className="field field--num"
    value={value ? String(value) : ''}
    onChange={(v) => {
      const n = readAmount(v, max);
      if (n !== null) onChange(n);
    }}
  >
    <Label className="micro-label">{label}</Label>
    <Input inputMode="numeric" placeholder="0" />
  </TextField>
);

export const Num = ({
  label,
  value,
  onChange,
  min = 0,
  max,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max: number;
}) => (
  <NumberField className="field field--num" value={value} minValue={min} maxValue={max} onChange={(v) => Number.isFinite(v) && onChange(v)}>
    <Label className="micro-label">{label}</Label>
    <Input />
  </NumberField>
);

/** A labelled number with − and + buttons. `note` is announced with the group. */
export function Counter({
  label,
  note,
  value,
  min = 0,
  max,
  onChange,
}: {
  label: string;
  note?: string;
  value: number;
  min?: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const noteId = useId();
  return (
    <div className="counter" role="group" aria-label={label} aria-describedby={note ? noteId : undefined}>
      <span className="micro-label">{label}</span>
      <Button className="step" aria-label={`Decrease ${label}`} isDisabled={value <= min} onPress={() => onChange(value - 1)}>
        −
      </Button>
      <output>{value}</output>
      <Button className="step" aria-label={`Increase ${label}`} isDisabled={value >= max} onPress={() => onChange(value + 1)}>
        +
      </Button>
      {note && (
        <span className="counter__note" id={noteId}>
          {note}
        </span>
      )}
    </div>
  );
}

export const Check = ({
  selected,
  onChange,
  disabled = false,
  children,
}: {
  selected: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  children: ReactNode;
}) => (
  <Checkbox className="choice" isSelected={selected} onChange={onChange} isDisabled={disabled}>
    <span className="choice__mark" />
    {children}
  </Checkbox>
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

/** A native select, labelled. */
export const Select = ({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  children: ReactNode;
}) => (
  <label className="field field--select">
    <span className="micro-label">{label}</span>
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {children}
    </select>
  </label>
);

/** In-page replacement for window.confirm(): focus is trapped, Escape and a click outside cancel. */
export const ConfirmDialog = ({
  title,
  children,
  confirm,
  onConfirm,
  onClose,
}: {
  title: string;
  children: ReactNode;
  confirm: string;
  onConfirm: () => void;
  onClose: () => void;
}) => (
  <Modal open onClose={onClose} role="alertdialog">
    <Heading slot="title" className="modal__title">
      {title}
    </Heading>
    <p>{children}</p>
    <div className="row">
      <Btn
        variant="gore"
        onPress={() => {
          onClose();
          onConfirm();
        }}
      >
        {confirm}
      </Btn>
      <Btn onPress={onClose}>Cancel</Btn>
    </div>
  </Modal>
);
