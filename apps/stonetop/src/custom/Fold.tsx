import type { ReactNode } from 'react';
import { Button as AriaButton, Disclosure, DisclosurePanel } from 'react-aria-components';
import { cn } from '@dice-jar/browser';
import { Icon } from './Icon';

interface FoldProps {
  label: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}

export const Fold = ({ label, defaultOpen = false, children, className, action }: FoldProps) => {
  const cx = cn('fold', className);
  return (
    <Disclosure className={cx} defaultExpanded={defaultOpen}>
      <div className="fold__header">
        <AriaButton slot="trigger" className="fold__trigger">
          <span>{label}</span>
          <Icon name="chevron-down" size="small" className="fold__chevron" aria-hidden="true" />
        </AriaButton>
        {action && <div className="fold__action">{action}</div>}
      </div>
      <DisclosurePanel className="fold__body">{children}</DisclosurePanel>
    </Disclosure>
  );
};
