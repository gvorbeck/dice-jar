import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Tab as AriaTab,
  TabList as AriaTabList,
  TabListStateContext,
  TabPanel as AriaTabPanel,
  Tabs as AriaTabs,
} from 'react-aria-components';

const cls = (base: string, extra?: string) => (extra ? `${base} ${extra}` : base);

/** React Aria supplies the roles, arrow, Home and End keys and focus. Tabs are named by `value`. */
export const Tabs = ({
  children,
  defaultValue,
  value,
  onValueChange,
  className,
}: {
  children: ReactNode;
  defaultValue?: string | undefined;
  value?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  className?: string | undefined;
}) => (
  <AriaTabs
    className={cls('tabs', className)}
    {...(defaultValue !== undefined && { defaultSelectedKey: defaultValue })}
    {...(value !== undefined && { selectedKey: value })}
    onSelectionChange={(key) => onValueChange?.(String(key))}
  >
    {children}
  </AriaTabs>
);

export const TabList = ({
  children,
  'aria-label': label,
  className,
}: {
  children: ReactNode;
  'aria-label': string;
  className?: string | undefined;
}) => (
  <AriaTabList className={cls('tabs__list', className)} aria-label={label}>
    {children}
  </AriaTabList>
);

export const Tab = ({ children, value, className }: { children: ReactNode; value: string; className?: string | undefined }) => {
  const ref = useRef<HTMLDivElement>(null);
  const selected = useContext(TabListStateContext)?.selectedKey === value;
  // A deep link can select a tab that is scrolled out of its list; click and keyboard focus scroll it in on their own.
  useEffect(() => {
    const tab = ref.current;
    const list = tab?.parentElement;
    if (!selected || !tab || !list) return;
    const l = list.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    if (t.left < l.left) list.scrollLeft -= l.left - t.left;
    else if (t.right > l.right) list.scrollLeft += t.right - l.right;
  }, [selected]);
  return (
    <AriaTab ref={ref} id={value} className={cls('tabs__tab', className)}>
      {children}
    </AriaTab>
  );
};

export const TabPanels = ({ children }: { children: ReactNode }) => <div className="tabs__panels">{children}</div>;

// Renders nothing until its panel is first shown, then keeps it mounted so its state survives a change of tab.
const MountOnce = ({ active, children }: { active: boolean; children: ReactNode }) => {
  const [seen, setSeen] = useState(active);
  if (active && !seen) setSeen(true);
  return seen ? children : null;
};

export const TabPanel = ({
  children,
  value,
  keepMounted,
  className,
}: {
  children: ReactNode;
  value: string;
  /** Mount the panel when it is first shown and keep it mounted, hidden, after that. */
  keepMounted?: boolean | undefined;
  className?: string | undefined;
}) => {
  const selected = useContext(TabListStateContext)?.selectedKey === value;
  return (
    <AriaTabPanel id={value} className={cls('tabs__panel', className)} {...(keepMounted && { shouldForceMount: true, hidden: !selected })}>
      {keepMounted ? <MountOnce active={selected}>{children}</MountOnce> : children}
    </AriaTabPanel>
  );
};
