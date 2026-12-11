import type { ReactNode } from 'react';

// Small shared pieces with no react-aria, so the landing and game pages can use them without the form-control chunk.

/** The panel recipe from the design: brackets, an inverse title tab, a hatch stripe, a code label and a blinking LED. */
export const Panel = ({
  title,
  code,
  titleId,
  className,
  children,
}: {
  title: ReactNode;
  code?: ReactNode;
  titleId?: string;
  className?: string;
  children: ReactNode;
}) => (
  <section className={className ? `panel ${className}` : 'panel'} aria-labelledby={titleId}>
    <div className="panel__head">
      <h2 className="panel__title" id={titleId}>
        {title}
      </h2>
      <span aria-hidden="true" className="panel__hatch hatch" />
      {code && <span className="panel__code">{code}</span>}
      <span aria-hidden="true" className="panel__led" />
    </div>
    <div className="panel__body">{children}</div>
  </section>
);
