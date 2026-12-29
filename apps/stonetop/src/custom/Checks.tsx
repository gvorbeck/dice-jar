import { Check } from '@dice-jar/browser';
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
