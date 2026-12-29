import type { ReactNode } from 'react';
import { Choice, RadioGroup } from '@dice-jar/browser';

interface Option {
  value: string;
  label: ReactNode;
  text?: ReactNode;
  /** The controls of this option. They stand beside its label, so a press on them picks nothing. */
  more?: ReactNode;
}

/** One of many, like the shared `Picks`, where an option can hold controls of its own. */
export function Choices({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | undefined;
  options: readonly Option[];
  onChange: (value: string) => void;
}) {
  // null: nothing is picked. With a value that no option has, the keyboard could not reach the group.
  const picked = options.find((o) => o.value === value)?.value ?? null;
  return (
    <RadioGroup aria-label={label} className="options" value={picked} onChange={onChange}>
      {options.map((o) => (
        <div key={o.value} className="option" data-selected={o.value === picked || undefined}>
          <Choice value={o.value}>
            <span className="pick">
              <span className="pick__label">{o.label}</span> {o.text && <small className="pick__text">{o.text}</small>}
            </span>
          </Choice>
          <div className="option__more">{o.more}</div>
        </div>
      ))}
    </RadioGroup>
  );
}
