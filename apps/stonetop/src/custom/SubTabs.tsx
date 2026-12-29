import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Tab, TabList, TabPanel, TabPanels, Tabs } from '@dice-jar/browser';

interface SubTab {
  id: string;
  label: string;
  /** How many things the tab holds. */
  count: number;
  body: ReactNode;
}

/** Tabs inside a section, each with its count. The open one is in the hash, after the ID of the section. */
export function SubTabs({ section, label, tabs }: { section: string; label: string; tabs: readonly SubTab[] }) {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const open = tabs.find((t) => t.id === hash.split('&')[1]) ?? tabs[0]!;
  const handleOpen = (id: string) => void navigate(id === tabs[0]!.id ? `#${section}` : `#${section}&${id}`);
  return (
    <Tabs value={open.id} onValueChange={handleOpen}>
      <TabList className="sub-tabs" aria-label={label}>
        {tabs.map((t) => (
          <Tab key={t.id} value={t.id}>
            {t.label}
            {t.count > 0 && <span className="sub-tabs__count">{t.count}</span>}
          </Tab>
        ))}
      </TabList>
      <TabPanels>
        {tabs.map((t) => (
          <TabPanel key={t.id} value={t.id} keepMounted>
            {t.body}
          </TabPanel>
        ))}
      </TabPanels>
    </Tabs>
  );
}
