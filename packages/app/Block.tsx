import type { ReactNode } from 'react';

/** One titled part of a page. `current` marks the open one, for a stylesheet that shows one at a time. */
export const Block = ({
  id,
  title,
  source,
  current,
  children,
}: {
  id: string;
  title: string;
  source?: string | undefined;
  current?: boolean;
  children: ReactNode;
}) => (
  <section className="section" data-section={id} data-current={current || undefined} aria-labelledby={`section-${id}`}>
    <h2 className="section__title" id={`section-${id}`} tabIndex={-1}>
      {title}
    </h2>
    {source && <small className="section__source">{source}</small>}
    <div className="section__body">{children}</div>
  </section>
);
