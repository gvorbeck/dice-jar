import { useState, useId, type ReactNode } from 'react';
import { cn } from '@dice-jar/cn';
import { Icon } from '../Icon/Icon';

interface CollapseProps {
  label: string;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}

export const Collapse = ({ label, defaultOpen = false, children, className, action }: CollapseProps) => {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const cx = cn('collapse', className);
  const handleToggle = () => setOpen((v) => !v);

  return (
    <div className={cx} data-open={open || undefined}>
      <div className="collapse__header">
        <button
          type="button"
          className="collapse__trigger field-focus-visible"
          onClick={handleToggle}
          aria-expanded={open}
          aria-controls={id}
        >
          <span className="grow">{label}</span>
          <Icon name="chevron-down" size="small" className="collapse__chevron" aria-hidden="true" />
        </button>
        {action && <div className="collapse__action">{action}</div>}
      </div>
      <div id={id} className="collapse__body" hidden={!open}>
        {children}
      </div>
    </div>
  );
};
