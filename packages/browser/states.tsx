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

/** What a list or panel shows when it has nothing: the message as children, with an optional icon, title and action (a button). `role="status"` makes it announce when it appears. */
export const EmptyState = ({
  children,
  icon,
  title,
  action,
  role,
  className,
}: {
  children?: ReactNode;
  icon?: ReactNode;
  title?: ReactNode;
  action?: ReactNode;
  role?: 'status';
  className?: string;
}) => (
  <div className={className ? `empty-state ${className}` : 'empty-state'} role={role}>
    {icon && <div className="empty-state__icon">{icon}</div>}
    {title && <div className="empty-state__title">{title}</div>}
    {children}
    {action && <div className="empty-state__action">{action}</div>}
  </div>
);

/** A small muted note under a control. `live`: a screen reader says it again when it changes, for a count such as "2 points left". */
export const Hint = ({ children, className, live }: { children: ReactNode; className?: string; live?: boolean }) => (
  <p className={className ? `hint ${className}` : 'hint'} role={live ? 'status' : undefined}>
    <small>{children}</small>
  </p>
);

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
  if (sub.error) return <p className="sub-list__error">{error}</p>;
  if (sub.data === undefined) return <Loading quiet />;
  return sub.data.length ? (
    children(sub.data)
  ) : (
    <EmptyState className="sub-list__empty">
      <p>{empty}</p>
    </EmptyState>
  );
}
