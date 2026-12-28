import { useRef, type ReactNode } from 'react';
import { cn } from '@dice-jar/cn';
import { isBad, logParts } from '@/lib/log';

// Small shared pieces with no react-aria, so the landing and game pages can use them without the form-control chunk.

/** The header's status on a crew's pages: the crew, then what its saves are doing, if anything. */
export const crewStatus = (gameId: string, said = '') => `CREW ${gameId}${said && ` · ${said.toUpperCase()}`}`;

/** Each LED starts its blink at a random point and runs a little faster or slower, so the panels on a page never blink in step. */
const desync = (led: HTMLSpanElement | null) => {
  // getAnimations is missing where nothing animates (jsdom), and the list is empty when reduced motion turns the blink off.
  for (const a of led?.getAnimations?.() ?? []) {
    a.playbackRate = 0.7 + Math.random() * 0.6;
    a.currentTime = Math.random() * 1600;
  }
};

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
}) => {
  const cx = cn('panel', className);
  return (
    <section className={cx} aria-labelledby={titleId}>
      <div className="panel__head">
        <h2 className="panel__title" id={titleId}>
          {title}
        </h2>
        <span aria-hidden="true" className="panel__hatch hatch" />
        {code && <span className="panel__code">{code}</span>}
        <span aria-hidden="true" className="panel__led" ref={desync} />
      </div>
      <div className="panel__body">{children}</div>
    </section>
  );
};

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
