import { Button, Tab, TabList, TabPanel, Tabs } from '@dice-jar/browser';
import { cn } from '@dice-jar/cn';
import type { ReactNode } from 'react';
import { Icon } from '../Icon/Icon';
import { Tooltip } from '../Tooltip/Tooltip';

interface PageTab {
  id: string;
  label: string;
  content: ReactNode;
  badge?: ReactNode;
}

interface PageTabsProps {
  tabs: PageTab[];
  activeIndex: number;
  onActiveChange: (index: number) => void;
  className?: string;
  'aria-label': string;
  onAdd?: (() => void) | undefined;
}

export const tabBadgeClass = 'page-tabs__badge';

// A page's tab strip and panels. A panel mounts when first shown and stays mounted, so its unsaved state survives a change of tab.
export const PageTabs = ({ tabs, activeIndex, onActiveChange, className, 'aria-label': ariaLabel, onAdd }: PageTabsProps) => (
  <Tabs
    className={cn('page-tabs col', className)}
    value={(tabs[activeIndex] ?? tabs[0])?.id}
    onValueChange={(id) => {
      const index = tabs.findIndex((t) => t.id === id);
      if (index !== -1) onActiveChange(index);
    }}
  >
    <div className="page-tabs__row">
      <TabList aria-label={ariaLabel}>
        {tabs.map((tab) => (
          <Tab key={tab.id} value={tab.id} className="field-focus-visible">
            {tab.label}
            {tab.badge}
          </Tab>
        ))}
      </TabList>
      {onAdd && (
        <span className="page-tabs__add-wrapper">
          <Tooltip text="Add an Insert" side="bottom">
            <Button
              variant="ghost"
              size="sm"
              icon={<Icon name="plus" size="small" />}
              onPress={onAdd}
              aria-label="Add an insert"
              className="page-tabs__add field-focus-visible"
            />
          </Tooltip>
        </span>
      )}
    </div>
    {tabs.map((tab) => (
      <TabPanel key={tab.id} value={tab.id} keepMounted>
        {tab.content}
      </TabPanel>
    ))}
  </Tabs>
);
