import { useRef, type ReactNode } from 'react';
import { isBad, logParts } from '@/lib/log';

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

/** A roll log line, with its result words colored, or all of it in alert when it reports harm. */
export const LogText = ({ text, who, alert }: { text: string; who?: string | undefined; alert?: boolean | undefined }) => (
  <span className="log-text" data-alert={alert || isBad(text) || undefined}>
    {who && `${who} · `}
    {logParts(text).map((p, i) =>
      p.tone ? (
        <span key={i} className="log-text__word" data-tone={p.tone}>
          {p.text}
        </span>
      ) : (
        p.text
      ),
    )}
  </span>
);

/** A value that glows for a moment each time it changes after the first render, as after a roll. */
export const Glow = ({ children }: { children: string | number }) => {
  const first = useRef(children);
  return (
    <span key={children} className="glow" data-on={first.current !== children || undefined}>
      {children}
    </span>
  );
};
