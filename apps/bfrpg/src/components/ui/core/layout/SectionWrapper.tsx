import { forwardRef, useState } from 'react';
import { Button as AriaButton, Disclosure, DisclosurePanel } from 'react-aria-components';
import { SectionHeader } from '@/components';
import { cn } from '@dice-jar/cn';
import './SectionWrapper.css';
import { store } from '@dice-jar/browser';

interface SectionWrapperProps {
  title: React.ReactNode;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
  collapsible?: boolean;
  collapsibleKey?: string; // Optional key for localStorage persistence
}

const SectionWrapper = forwardRef<HTMLDivElement, SectionWrapperProps>(
  ({ title, className, size = 'md', children, collapsible = false, collapsibleKey }, ref) => {
    // With a key, the choice is remembered across visits.
    const storageKey = collapsibleKey && `section-collapsed:${collapsibleKey}`;
    const [isExpanded, setIsExpanded] = useState(() => !(storageKey && store.get(storageKey) === '1'));

    if (!collapsible)
      return (
        <div ref={ref} className={cn('section', className)}>
          <SectionHeader title={title} size={size} />
          {children}
        </div>
      );

    const handleExpandedChange = (expanded: boolean) => {
      setIsExpanded(expanded);
      if (storageKey) store.set(storageKey, expanded ? '0' : '1');
    };

    return (
      <Disclosure ref={ref} className={cn('section', className)} isExpanded={isExpanded} onExpandedChange={handleExpandedChange}>
        <SectionHeader
          title={title}
          size={size}
          extra={
            <AriaButton
              slot="trigger"
              className="section__toggle"
              data-collapsed={!isExpanded || undefined}
              aria-label={isExpanded ? 'Collapse section' : 'Expand section'}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </AriaButton>
          }
        />
        <DisclosurePanel>{isExpanded && children}</DisclosurePanel>
      </Disclosure>
    );
  },
);

SectionWrapper.displayName = 'SectionWrapper';

export default SectionWrapper;
