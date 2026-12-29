import type { ReactNode } from 'react';
import { Check } from '@dice-jar/browser';
import { Row } from '@dice-jar/app';
import { Marked, Said } from './Rules';

export type Marks = Record<string, boolean>;

/** The boxes of a book list, like the shared `Picks`, where the character can have some from the start. Lists can share one set of marks. */
export function Checks({
  label,
  items,
  marks = {},
  max = Infinity,
  update,
}: {
  label: string;
  /** `off`: a reason that the box cannot be marked now. `given`: the character has it, and it does not count. */
  items: readonly { id: string; label: string; off?: string | false; given?: boolean | undefined }[];
  marks: Marks | undefined;
  max?: number | undefined;
  /** Applies a change to the stored marks. */
  update: (change: (marks: Marks) => void) => void;
}) {
  const full = items.filter((x) => !x.given && marks[x.id]).length >= max;
  return (
    <div role="group" aria-label={label} className="picks">
      {items.map(({ id, label: text, off, given = false }) => {
        const on = given || !!marks[id];
        return (
          <Check
            key={id}
            selected={on}
            disabled={given || (!on && (!!off || full))}
            onChange={(v) => update((next) => void (next[id] = v))}
          >
            <span>
              <Marked>{text}</Marked> {off && <Said>{off}</Said>}
            </span>
          </Check>
        );
      })}
    </div>
  );
}

/** One line of the book with its box, or with more than one: a thing that can happen again. */
export function Boxes({
  text,
  on,
  off = false,
  onChange,
}: {
  text: string;
  on: readonly boolean[];
  off?: boolean;
  onChange: (index: number, on: boolean) => void;
}) {
  const box = (i: number, label: ReactNode) => (
    <Check key={i} selected={!!on[i]} disabled={off} onChange={(v) => onChange(i, v)}>
      {label}
    </Check>
  );
  if (on.length === 1) return box(0, <Marked>{text}</Marked>);
  return (
    <Row className="boxes">
      {on.map((_, i) => box(i, <Said>{`${text} (mark ${i + 1} of ${on.length})`}</Said>))}
      <Marked>{text}</Marked>
    </Row>
  );
}
