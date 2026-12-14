import { useId, type ReactNode, type Ref } from 'react';
import { Button as AriaButton, Disclosure, DisclosurePanel } from 'react-aria-components';
import { cn } from '@dice-jar/cn';

interface WinProps {
  title: string;
  className?: string;
  right?: ReactNode;
  children: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
  collapsible?: boolean;
  sub?: boolean | undefined;
}

/** `collapsible`: the body starts hidden and the title toggles it. `sub`: an h3, for a window inside another. */
export const Win = ({ title, right, children, headingRef, className, collapsible, sub }: WinProps) => {
  const id = useId();
  const H = sub ? 'h3' : 'h2';
  const header = (label: ReactNode) => (
    <header>
      <H id={id} tabIndex={headingRef ? -1 : undefined} ref={headingRef}>
        {label}
      </H>
      <span>{right}</span>
    </header>
  );
  if (!collapsible)
    return (
      <section className={cn('win', className)} aria-labelledby={id}>
        {header(title)}
        <div className="win__body">{children}</div>
      </section>
    );
  return (
    // Disclosure drops aria-labelledby, so the section takes it here.
    <Disclosure className={cn('win', className)} render={(props) => <section {...props} aria-labelledby={id} />}>
      {({ isExpanded }) => (
        <>
          {header(
            <AriaButton slot="trigger" className="win__toggle">
              {isExpanded ? '▾' : '▸'} {title}
            </AriaButton>,
          )}
          <DisclosurePanel className="win__body">{children}</DisclosurePanel>
        </>
      )}
    </Disclosure>
  );
};
