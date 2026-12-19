import { useId, type FormEvent, type ReactNode } from 'react';
import { outcomeAttrs } from '@/rules/outcome';

// Small shared pieces with no react-aria, so the landing and game pages can use them without the form-control chunk.

/** A d% result in its colour: SUCCESS, FUMBLE… */
export const OutcomeText = ({ o }: { o: string }) => <span {...outcomeAttrs(o)}>{o.toUpperCase()}</span>;

/** A one-line form: label, text input, then `children` (the submit button). `url`: a URL keyboard on phones. */
export function LineForm({
  label,
  value,
  onChange,
  onSubmit,
  url,
  disabled,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  url?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };
  return (
    <form className="row" onSubmit={handleSubmit}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        inputMode={url ? 'url' : undefined}
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      />
      {children}
    </form>
  );
}
