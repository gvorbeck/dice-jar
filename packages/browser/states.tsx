import type { ReactNode } from 'react';

/** An error to announce; renders nothing when empty. `inline` is a span, for use inside a line of text. */
export const ErrorNote = ({ children, inline }: { children: ReactNode; inline?: boolean }) => {
  if (!children) return null;
  return inline ? (
    <span className="error-note" role="alert">
      {children}
    </span>
  ) : (
    <p className="error-note" role="alert">
      {children}
    </p>
  );
};

/** "Loading…", or "Loading <what>…", announced politely. `lines`: widths of placeholder lines to draw under the text. `quiet`: no announcement, for a placeholder inside a page that already announced its own. */
export const Loading = ({ what, className, lines, quiet }: { what?: string; className?: string; lines?: number[]; quiet?: boolean }) => {
  const cls = className ? `loading ${className}` : 'loading';
  const text = `Loading${what ? ` ${what}` : ''}…`;
  if (!lines) {
    return (
      <p className={cls} role={quiet ? undefined : 'status'}>
        {text}
      </p>
    );
  }
  return (
    <div className={cls} role={quiet ? undefined : 'status'}>
      <p>{text}</p>
      <div className="loading__lines" aria-hidden>
        {lines.map((n, i) => (
          <span key={`${i}-${n}`} className="loading__line">
            {'x'.repeat(n)}
          </span>
        ))}
      </div>
    </div>
  );
};

/** A small muted note under a control. */
export const Hint = ({ children, className }: { children: ReactNode; className?: string }) => (
  <p className={className ? `hint ${className}` : 'hint'}>
    <small>{children}</small>
  </p>
);
