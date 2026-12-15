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
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  // A link can select a tab that is scrolled out of its list; click and keyboard focus scroll it in on their own. This runs here, not in
  // `Tab`: React Aria renders a Tab's own component only to collect it, so no effect in `Tab` sees the real element or the selection.
  // The tabs reach the page a moment after the first render, so the observer, not a dependency, tells when one is selected.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reveal = () => {
      const tab = root.querySelector('[role="tab"][aria-selected="true"]');
      const list = tab?.closest('[role="tablist"]');
      if (!tab || !list) return;
      const l = list.getBoundingClientRect();
      const t = tab.getBoundingClientRect();
      if (t.left < l.left) list.scrollLeft -= l.left - t.left;
      else if (t.right > l.right) list.scrollLeft += t.right - l.right;
    };
    reveal();
    // Only a change in the tab strip counts: content in the panels changes all the time and must not pull the strip back.
    const watch = new MutationObserver((records) => {
      if (records.some((r) => r.type === 'attributes')) held = false;
      if (records.some((r) => r.type === 'attributes' || (r.target instanceof Element && r.target.closest('[role="tablist"]')))) reveal();
      follow();
    });
    watch.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected'] });
    // A font or an icon can change tab widths after the first scroll, which leaves the tab a few pixels out of view.
    // Once the person scrolls the strip, a resize must not pull it back; a new selection clears that.
    let held = false;
    const hold = () => (held = true);
    root.addEventListener('wheel', hold, { passive: true });
    root.addEventListener('touchstart', hold, { passive: true });
    const resized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => !held && reveal());
    function follow() {
      root?.querySelectorAll('[role="tab"]').forEach((tab) => resized?.observe(tab));
    }
    follow();
    return () => {
      watch.disconnect();
      resized?.disconnect();
      root.removeEventListener('wheel', hold);
      root.removeEventListener('touchstart', hold);
    };
  }, []);
  return (
    <AriaTabs
      ref={rootRef}
      className={cls('tabs', className)}
      {...(defaultValue !== undefined && { defaultSelectedKey: defaultValue })}
      {...(value !== undefined && { selectedKey: value })}
      onSelectionChange={(key) => onValueChange?.(String(key))}
    >
      {children}
    </AriaTabs>
  );
};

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

export const Tab = ({ children, value, className }: { children: ReactNode; value: string; className?: string | undefined }) => (
  <AriaTab id={value} className={cls('tabs__tab', className)}>
    {children}
  </AriaTab>
);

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
