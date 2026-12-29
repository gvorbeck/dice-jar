import { lazy, Suspense, type ReactNode } from 'react';
import { Spinner } from '@/ui';
import type { CharacterData, PlaybookType } from '@/model';

// Lazy for the same reason as the playbook sections in PCPlaybookTab: only the active playbook's chunk downloads.
const BlessedInitiatesOfDanu = lazy(() => import('@/character/playbooks/blessed').then((m) => ({ default: m.BlessedInitiatesOfDanu })));
const LightbearerInvocations = lazy(() => import('@/character/playbooks/lightbearer').then((m) => ({ default: m.LightbearerInvocations })));
const MarshalCrew = lazy(() => import('@/character/playbooks/marshal').then((m) => ({ default: m.MarshalCrew })));
const RangerAnimalCompanion = lazy(() => import('@/character/playbooks/ranger').then((m) => ({ default: m.RangerAnimalCompanion })));

type PlaybookTabConfig = {
  id: string;
  label: string;
  render: (data: CharacterData | undefined, onSave: (data: Partial<CharacterData>) => Promise<void>, prosperity: number) => ReactNode;
  when?: (data: CharacterData | undefined) => boolean;
};

export const lazyTab = (node: ReactNode): ReactNode => (
  <Suspense
    fallback={
      <div className="character-playbook-centered">
        <Spinner />
      </div>
    }
  >
    {node}
  </Suspense>
);

const PLAYBOOK_TAB_CONFIGS: Partial<Record<PlaybookType, PlaybookTabConfig[]>> = {
  lightbearer: [
    { id: 'invocations', label: 'Invocations', render: (data, onSave) => lazyTab(<LightbearerInvocations data={data} onSave={onSave} />) },
  ],
  ranger: [
    {
      id: 'animal-companion',
      label: 'Animal Companion',
      render: (data, onSave) => lazyTab(<RangerAnimalCompanion data={data} onSave={onSave} />),
    },
  ],
  marshal: [
    {
      id: 'crew',
      label: 'Crew',
      render: (data, onSave, prosperity) => lazyTab(<MarshalCrew data={data} prosperity={prosperity} onSave={onSave} />),
    },
  ],
  blessed: [
    {
      id: 'initiates-of-danu',
      label: 'Initiates of Danu',
      render: (data, onSave) => lazyTab(<BlessedInitiatesOfDanu data={data} onSave={onSave} />),
      when: (data) => data?.background === 'initiate',
    },
  ],
};

export const getPlaybookTabs = (playbook: PlaybookType, data: CharacterData | undefined) =>
  (PLAYBOOK_TAB_CONFIGS[playbook] ?? []).filter(({ when }) => !when || when(data));
