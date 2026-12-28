import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button, Check, Choice, ConfirmDialog, RadioGroup, useUndoableRemove } from '@dice-jar/browser';
import { cn } from '@dice-jar/cn';

// Every control takes `className`: the hook of the theme for one control, as in `counter--hp`.

const Why = ({ off }: { off: string | false | undefined }) => off && <small className="btn__why"> {off}</small>;

type ActionProps = {
  children: ReactNode;
  /** A reason that the button is off. The button shows it. */
  off?: string | false;
  /** A question to answer first, for what cannot be undone. */
  confirm?: string;
  className?: string;
  onPress: () => void;
};
/** A button. */
export function Action({ children, off, confirm, className = '', onPress }: ActionProps) {
  const [asking, setAsking] = useState(false);
  const handlePress = () => (confirm ? setAsking(true) : onPress());
  return (
    <>
      <Button className={className} disabled={!!off} onPress={handlePress}>
        {children}
        <Why off={off} />
      </Button>
      {confirm && asking && (
        <ConfirmDialog title="Are you sure?" confirm="Yes" onConfirm={onPress} onClose={() => setAsking(false)}>
          {confirm}
        </ConfirmDialog>
      )}
    </>
  );
}

type FormProps = {
  /** Inputs. A `useState` in the section holds their values, because they are not saved. */
  children: ReactNode;
  /** The label of the button. Enter presses it too. */
  action: ReactNode;
  off?: string | false;
  className?: string;
  onSubmit: () => void;
};
/** Inputs and the one button that uses them. */
export function Form({ children, action, off, className, onSubmit }: FormProps) {
  const cx = cn('form', className);
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!off) onSubmit();
  };
  return (
    <form className={cx} onSubmit={handleSubmit}>
      {children}
      <Button type="submit" disabled={!!off}>
        {action}
        <Why off={off} />
      </Button>
    </form>
  );
}

/** Controls that belong together. */
export function Row({ children, className }: { children: ReactNode; className?: string }) {
  const cx = cn('row', className);
  return <div className={cx}>{children}</div>;
}

export interface Fact {
  label: string;
  value: string | number;
}
/** Values that the player reads and does not change here. */
export const Facts = ({ rows }: { rows: readonly Fact[] }) => (
  <dl className="facts">
    {rows.map((row) => (
      <div key={row.label}>
        <dt>{row.label}</dt>
        <dd>{row.value}</dd>
      </div>
    ))}
  </dl>
);

type ScoreProps = {
  label: string;
  value: number;
  /** The value as the game writes it, such as "+2". Default: the number. */
  text?: string;
  className?: string;
  /** Absent: the score does not roll. */
  onRoll?: () => void;
  /** What belongs to this score: the points lost, a debility. */
  children?: ReactNode;
};
/** One score. A press rolls it. */
export function Score({ label, value, text, className, onRoll, children }: ScoreProps) {
  const cx = cn('score', className);
  const face = (
    <>
      <span className="score__name">{label}</span> <span className="score__value">{text ?? value}</span>
    </>
  );
  return (
    <div className={cx} style={{ '--value': value }}>
      {onRoll ? (
        <Button className="score__roll" onPress={onRoll}>
          {face}
        </Button>
      ) : (
        <span className="score__roll">{face}</span>
      )}
      {children}
    </div>
  );
}

export interface PickOption<T extends string> {
  value: T;
  /** Text, or text with marks from `custom/`. */
  label: ReactNode;
  text?: ReactNode;
  /** A reason that this option cannot be picked now. */
  off?: string | false;
}
type PicksProps<T extends string> = { label: string; options: readonly PickOption<T>[]; className?: string } & (
  | { value: T; onChange: (value: T) => void; count?: undefined }
  /** `count`: the most that can be picked. */
  | { value: readonly T[]; onChange: (value: T[]) => void; count: number }
);
/** One of many, or with `count` some of many. */
export function Picks<T extends string>({ label, options, className, ...p }: PicksProps<T>) {
  const cx = cn('picks', className);
  const body = (o: PickOption<T>) => (
    <span className="pick">
      <span className="pick__label">{o.label}</span> {o.text && <small className="pick__text">{o.text}</small>}{' '}
      {o.off && <small className="pick__why">{o.off}</small>}
    </span>
  );
  if (p.count === undefined) {
    const handlePick = (value: string) => {
      const option = options.find((o) => o.value === value);
      if (option) p.onChange(option.value);
    };
    // null: nothing is picked. With a value that no option has, the keyboard could not reach the group.
    const picked = options.some((o) => o.value === p.value) ? p.value : null;
    return (
      <RadioGroup aria-label={label} className={cx} value={picked} onChange={handlePick}>
        {options.map((o) => (
          <Choice key={o.value} value={o.value} disabled={!!o.off}>
            {body(o)}
          </Choice>
        ))}
      </RadioGroup>
    );
  }
  const { value, count, onChange } = p;
  return (
    <div role="group" aria-label={label} className={cx}>
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <Check
            key={o.value}
            selected={on}
            disabled={!on && (!!o.off || value.length >= count)}
            onChange={(add) => onChange(add ? [...value, o.value] : value.filter((x) => x !== o.value))}
          >
            {body(o)}
          </Check>
        );
      })}
    </div>
  );
}

type ItemsProps<T> = {
  label: string;
  items: readonly T[];
  name: (item: T) => string;
  /** Applies a change to the current list. Remove and its Undo use it. */
  update: (change: (items: T[]) => T[]) => void;
  /** What a row shows after the name. */
  children: (item: T, index: number) => ReactNode;
};
/** With an ID, a row stays the same row while its name changes, so a text field in it keeps the focus. */
const keyOf = (item: unknown) => (typeof item === 'object' && item && 'id' in item && typeof item.id === 'string' ? item.id : undefined);

/**
 * A list that the player edits. Each row has a Remove button with Undo. Remove works on the current list: a row that is gone changes nothing.
 * shortcut: a record saves a list as one value, so of two devices that change it in the same second the last one wins. Give the list
 * a store that merges by ID when a table loses items.
 */
export function Items<T>({ label, items, name, update, children }: ItemsProps<T>) {
  const remove = useUndoableRemove();
  const list = useRef<HTMLUListElement>(null);
  const handleRemove = (item: T, index: number) => {
    list.current?.focus(); // the pressed button goes away
    remove({ label: name(item), index, item, update });
  };
  return (
    <ul ref={list} className="items" tabIndex={-1} aria-label={label}>
      {items.map((item, index) => (
        <li key={keyOf(item) ?? `${name(item)}-${index}`} className="item">
          <span className="item__name">{name(item)}</span>
          {children(item, index)}
          <Button className="item__remove" aria-label={`Remove ${name(item)}`} onPress={() => handleRemove(item, index)}>
            ✗
          </Button>
        </li>
      ))}
    </ul>
  );
}
