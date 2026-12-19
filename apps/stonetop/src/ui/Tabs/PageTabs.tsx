import { Button, Tab, Tooltip, TabList, TabPanel, Tabs } from '@dice-jar/browser';
import { cn } from '@dice-jar/cn';
import { useContext, type ReactNode } from 'react';
import { TabListStateContext } from 'react-aria-components';
import { Icon } from '../Icon/Icon';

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

// React Aria first renders everything inside <Tabs> into a throwaway tree to find the tabs. A tooltip needs a real DOM element there, so draw the button only once the state exists.
const AddButton = ({ onAdd }: { onAdd: () => void }) => {
  if (!useContext(TabListStateContext)) return null;
  return (
    <span className="page-tabs__add-wrapper">
      <Tooltip content="Add an Insert" side="bottom">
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
  );
};

// A page's tab strip and panels. A panel mounts when first shown and stays mounted, so its unsaved state survives a change of tab.
export const PageTabs = ({ tabs, activeIndex, onActiveChange, className, 'aria-label': ariaLabel, onAdd }: PageTabsProps) => {
  const cx = cn('page-tabs col', className);
  const handleValueChange = (id: string) => {
    const index = tabs.findIndex((t) => t.id === id);
    if (index !== -1) onActiveChange(index);
  };
  return (
    <Tabs className={cx} value={(tabs[activeIndex] ?? tabs[0])?.id} onValueChange={handleValueChange}>
      <div className="page-tabs__row">
        <TabList aria-label={ariaLabel}>
          {tabs.map((tab) => (
            <Tab key={tab.id} value={tab.id} className="field-focus-visible">
              {tab.label}
              {tab.badge}
            </Tab>
          ))}
        </TabList>
        {onAdd && <AddButton onAdd={onAdd} />}
      </div>
      {tabs.map((tab) => (
        <TabPanel key={tab.id} value={tab.id} keepMounted>
          {tab.content}
        </TabPanel>
      ))}
    </Tabs>
  );
};
