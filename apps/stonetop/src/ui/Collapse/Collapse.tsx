import type { ReactNode } from 'react';
import { Button as AriaButton, Disclosure, DisclosurePanel } from 'react-aria-components';
import { cn } from '@dice-jar/browser';
import { Icon } from '../Icon/Icon';

interface CollapseProps {
  label: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}

export const Collapse = ({ label, defaultOpen = false, children, className, action }: CollapseProps) => {
  const cx = cn('collapse', className);
  return (
    <Disclosure className={cx} defaultExpanded={defaultOpen}>
      <div className="collapse__header">
        <AriaButton slot="trigger" className="collapse__trigger field-focus-visible">
          <span className="grow">{label}</span>
          <Icon name="chevron-down" size="small" className="collapse__chevron" aria-hidden="true" />
        </AriaButton>
        {action && <div className="collapse__action">{action}</div>}
      </div>
      <DisclosurePanel className="collapse__body">{children}</DisclosurePanel>
    </Disclosure>
  );
};
