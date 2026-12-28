import { useId } from 'react';
import { Button } from 'react-aria-components';

// The numbers that a control hands to CSS, for hearts, cells and dials. The only inline styles in the repo.
declare module 'react' {
  interface CSSProperties {
    '--value'?: number | undefined;
    '--max'?: number | undefined;
  }
}

/**
 * A labelled number with − and + buttons, announced as one group; `note` is read with it. The buttons disable at `min` and `max`,
 * and the value never leaves them. `onRoll` makes the label a button that rolls the value. `showMax` writes "value / max".
 * `--value` and `--max` are on the root, for CSS.
 * Classes: `.counter` (with `data-noted` when it has a note, and the class you pass), `.counter__label`, `.counter__roll`,
 * `.counter__minus`, `.counter__plus`, `.counter__value` (with `data-warn`) and `.counter__note`.
 */
export const Counter = ({
  label,
  note,
  value,
  min = 0,
  max,
  step = 1,
  warn,
  showMax,
  className,
  onChange,
  onRoll,
}: {
  label: string;
  note?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  warn?: boolean;
  showMax?: boolean;
  className?: string;
  onChange: (v: number) => void;
  onRoll?: () => void;
}) => {
  const noteId = useId();
  const set = (v: number) => onChange(Math.min(max ?? Infinity, Math.max(min, v)));
  return (
    // describedby: the note is announced with the group, since CSS may show it before the controls it follows in the DOM
    <div
      className={className ? `counter ${className}` : 'counter'}
      style={{ '--value': value, '--max': max }}
      data-noted={note ? true : undefined}
      role="group"
      aria-label={label}
      aria-describedby={note ? noteId : undefined}
    >
      <span className="counter__label">
        {onRoll ? (
          <Button className="counter__roll" onPress={onRoll}>
            {label}
          </Button>
        ) : (
          label
        )}
      </span>
      <Button className="counter__minus" aria-label={`Decrease ${label}`} isDisabled={value <= min} onPress={() => set(value - step)}>
        −
      </Button>
      <output className="counter__value" data-warn={warn || undefined}>
        {value}
        {showMax && max !== undefined && ` / ${max}`}
      </output>
      <Button
        className="counter__plus"
        aria-label={`Increase ${label}`}
        isDisabled={max !== undefined && value >= max}
        onPress={() => set(value + step)}
      >
        +
      </Button>
      {note && (
        <span className="counter__note" id={noteId}>
          {note}
        </span>
      )}
    </div>
  );
};
