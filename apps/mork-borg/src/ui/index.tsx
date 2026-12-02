import {
  Button,
  Checkbox,
  Dialog,
  Heading,
  Input,
  Label,
  Modal,
  ModalOverlay,
  NumberField,
  Radio,
  RadioGroup,
  TextArea,
  TextField,
} from 'react-aria-components';
import { useId, type ReactNode } from 'react';
import { MAX_LINE, MAX_PROSE, type Character } from '@/model/character';
import { cn } from '@dice-jar/cn';

// The design system's components (Button, TextField, ClassTile...) rebuilt on react-aria, styled by its cr- classes.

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
    className={cn('cr-btn', variant !== 'slab' && `cr-btn--${variant}`, small && 'cr-btn--sm')}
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
  <TextField className="cr-field" value={value} onChange={onChange} maxLength={max}>
    <div className="cr-field__row">
      <Label className="cr-label">{label}</Label>
      {onRandom && (
        <Button className="cr-field__dice" onPress={onRandom} aria-label={`Roll ${label.toLowerCase()}`}>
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
    className="cr-field cr-field--num"
    value={value ? String(value) : ''}
    onChange={(v) => {
      const n = readAmount(v, max);
      if (n !== null) onChange(n);
    }}
  >
    <Label className="cr-label">{label}</Label>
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
  <NumberField
    className="cr-field cr-field--num"
    value={value}
    minValue={min}
    maxValue={max}
    onChange={(v) => Number.isFinite(v) && onChange(v)}
  >
    <Label className="cr-label">{label}</Label>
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
    <div className="cr-counter" role="group" aria-label={label} aria-describedby={note ? noteId : undefined}>
      <span className="cr-label">{label}</span>
      <Button className="cr-step" aria-label={`Decrease ${label}`} isDisabled={value <= min} onPress={() => onChange(value - 1)}>
        −
      </Button>
      <output>{value}</output>
      <Button className="cr-step" aria-label={`Increase ${label}`} isDisabled={value >= max} onPress={() => onChange(value + 1)}>
        +
      </Button>
      {note && (
        <span className="cr-counter__note" id={noteId}>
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
    <span className="mark" />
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
  <RadioGroup className="cr-tiles" aria-label={label} value={value} onChange={onChange} orientation="horizontal">
    {options.map((o) => (
      <Radio key={o.id} value={o.id} className="choice cr-tile" aria-label={`${o.name}: ${o.stats}`}>
        <span className="cr-tile__sigil" aria-hidden>
          {o.name[0]}
        </span>
        <span className="cr-tile__name">{o.name}</span>
        <span className="cr-tile__flavor">{o.flavor}</span>
        <span className="cr-tile__stats">{o.stats}</span>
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
  <label className="cr-field cr-field--select">
    <span className="cr-label">{label}</span>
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
  <ModalOverlay
    isOpen
    onOpenChange={(o) => {
      if (!o) onClose();
    }}
    isDismissable
    className="overlay"
  >
    <Modal className="modal">
      <Dialog role="alertdialog" className="dialog">
        <Heading slot="title" className="cr-dialog__title">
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
      </Dialog>
    </Modal>
  </ModalOverlay>
);
