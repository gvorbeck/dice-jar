import type { ReactNode } from 'react';

// Small shared pieces with no react-aria, so the landing and game pages can use them without the form-control chunk.

/** The black bar above a table or a box, as in the book. */
export const TableTitle = ({ children }: { children: ReactNode }) => <h2 className="table-title">{children}</h2>;
