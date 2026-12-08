import { useId, useRef, type ReactNode } from 'react';
import { copyLabel, copyNote, Loading, useCopy } from '@dice-jar/browser';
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
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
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

/** A hidden JSON file input: render `input` anywhere, call `open()` to show the picker, and `onFile` gets the chosen file (the input resets, so the same file can be picked again). */
export function useJsonPicker(onFile: (f: File) => void, label?: string) {
  const ref = useRef<HTMLInputElement>(null);
  const input = (
    <input
      ref={ref}
      type="file"
      accept=".json,application/json"
      hidden
      aria-label={label}
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (f) onFile(f);
      }}
    />
  );
  return { open: () => ref.current?.click(), input };
}

/** Copies `text()` (read at click time) and says so, on the button and to screen readers. */
export function CopyButton({ text, label, ok }: { text: () => string; label: string; ok?: string }) {
  const [copied, copy] = useCopy();
  return (
    <>
      <button className="btn" onClick={() => copy(text())}>
        {copyLabel(copied, label, ok)}
      </button>
      <span className="sr-only" role="status">
        {copyNote(copied)}
      </span>
    </>
  );
}

/** A live list's error, loading or empty message, or the list itself. */
export function SubList<T>({
  sub,
  error,
  empty,
  children,
}: {
  sub: { data?: T[]; error?: Error };
  error: string;
  empty: string;
  children: (data: T[]) => ReactNode;
}) {
  if (sub.error) return <p className="warn">{error}</p>;
  if (sub.data === undefined) return <Loading quiet />;
  return sub.data.length ? children(sub.data) : <p className="dim">{empty}</p>;
}
