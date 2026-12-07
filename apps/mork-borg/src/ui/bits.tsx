import type { ReactNode } from 'react';
import { copyLabel, copyNote, useCopy } from '@dice-jar/browser';
import { cn } from '@dice-jar/cn';

// Small shared pieces with no react-aria, so the landing and game pages can use them without the form-control chunk.

/** An error to announce; renders nothing when empty. */
export const Alert = ({ children }: { children: ReactNode }) =>
  children ? (
    <p className="warn" role="alert">
      {children}
    </p>
  ) : null;

/** A small muted note under a control. */
export const Hint = ({ children, className }: { children: ReactNode; className?: string }) => (
  <p className={cn('dim', 'small', className)}>{children}</p>
);

/** SectionTitle: the title over a huge numeral, closed by a slab bar. `id` labels the section. */
export const SectionTitle = ({ index, id, kicker, children }: { index?: string; id: string; kicker?: string; children: ReactNode }) => (
  <div className="section">
    {index && (
      <span className="section__num" aria-hidden>
        {index}
      </span>
    )}
    <h2 className="section__title" id={id}>
      {children}
    </h2>
    {kicker && <span className="section__kicker micro-label">{kicker}</span>}
  </div>
);

/** A condition, always with its word so color never carries it alone. */
export const Tag = ({ children, variant, glyph }: { children: string; variant: 'signal' | 'gore'; glyph: string }) => (
  <span className="tag" data-variant={variant}>
    <span className="tag__glyph" aria-hidden>
      {glyph}
    </span>
    {children}
  </span>
);

/** A roll's detail with "success" in green and "failure" in pink. The words stay, so colour never carries it alone. */
export const Outcome = ({ text }: { text: string }) => (
  <>
    {text.split(/\b(success|failure)\b/).map((part, i) =>
      i % 2 ? (
        <span key={i} className="outcome" data-outcome={part}>
          {part}
        </span>
      ) : (
        part
      ),
    )}
  </>
);

/** One word across something that has ended. */
export const Stamp = ({ children, className }: { children: string; className?: string }) => (
  <span className={cn('rubber-stamp', 'rubber-stamp--signal', className)}>{children}</span>
);

export const Loading = ({ what, className }: { what?: string; className?: string }) => (
  <p className={cn('dim', className)} role="status">
    Loading{what && ` ${what}`}…
  </p>
);

/** Copies `text()` (read at click time) and says so, on the button and to screen readers. */
export function CopyButton({ text, label }: { text: () => string; label: string }) {
  const [copied, copy] = useCopy();
  return (
    <>
      <button className="btn" data-variant="ghost" data-size="sm" onClick={() => copy(text())}>
        {copyLabel(copied, label)}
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
  if (sub.data === undefined) return <Loading />;
  return sub.data.length ? children(sub.data) : <p className="dim">{empty}</p>;
}
