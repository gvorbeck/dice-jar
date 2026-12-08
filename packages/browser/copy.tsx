import { useEffect, useRef, useState, type ButtonHTMLAttributes } from 'react';

export type CopyState = 'idle' | 'ok' | 'fail';

/** Clipboard write with a short-lived result, so a button can show "copied" or "failed" instead of a blocking alert. */
export function useCopy(): [CopyState, (text: string) => Promise<boolean>] {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<number>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  /** Resolves to whether the write worked, so a caller can react to every failure, not only the first. */
  const copy = async (text: string) => {
    const ok = await Promise.resolve()
      .then(() => navigator.clipboard.writeText(text))
      .then(
        () => true,
        () => false,
      );
    setState(ok ? 'ok' : 'fail');
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), ok ? 1500 : 4000);
    return ok;
  };
  return [state, copy];
}

/** Button label for each copy state; `idle` is the resting text. */
export const copyLabel = (s: CopyState, idle: string, ok = 'Link copied ✓') => (s === 'ok' ? ok : s === 'fail' ? 'Copy failed' : idle);

/** For a `role="status"` sr-only span beside the button, since a changed button label isn't announced. */
export const copyNote = (s: CopyState) => (s === 'ok' ? 'Copied' : s === 'fail' ? 'Copy failed: select and copy it by hand' : '');

/** Copies `text()` (read at click time) and says so, on the button and to screen readers. `ok`: the label after a copy. Other props (the app's button class) go to the button. */
export function CopyButton({
  text,
  label,
  ok,
  ...rest
}: { text: () => string; label: string; ok?: string } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'onClick'>) {
  const [copied, copy] = useCopy();
  return (
    <>
      <button {...rest} onClick={() => copy(text())}>
        {copyLabel(copied, label, ok)}
      </button>
      <span className="sr-only" role="status">
        {copyNote(copied)}
      </span>
    </>
  );
}
