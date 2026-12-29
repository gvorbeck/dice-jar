import type { ReactNode } from 'react';
import { EmptyState, Loading } from '@dice-jar/browser';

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
