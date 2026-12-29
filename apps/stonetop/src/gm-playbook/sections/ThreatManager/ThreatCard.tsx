import { useCallback, useMemo } from 'react';
import { Button as AriaButton, Disclosure, DisclosurePanel } from 'react-aria-components';
import { Button, Select } from '@dice-jar/browser';
import { Collapse, Icon, List, Text } from '@/ui';
import { generateId } from '@/lib/id';
import { THREAT_TYPES } from '@/rules/threats';
import type { Portent, Threat, ThreatTracker, ThreatType } from '@/model';
import { PortentRow } from './PortentRow';
import { ThreatText, type ThreatTextField } from './ThreatText';
import { TRACKER_OPTIONS, TYPE_OPTIONS } from './ThreatModal';

// The rules cap the list at 10 (firestore.rules, isValidThreat).
const MAX_PORTENTS = 10;

interface ThreatCardProps {
  threat: Threat;
  onUpdate: (id: string, transform: (t: Threat) => Threat) => Promise<void>;
  onRemove: (threat: Threat) => void;
}

export const ThreatCard = ({ threat, onUpdate, onRemove }: ThreatCardProps) => {
  const { id } = threat;
  const portents = useMemo(() => threat.portents ?? [], [threat.portents]);
  const type = THREAT_TYPES.find((t) => t.id === threat.type);
  const next = portents.find((p) => !p.done && p.text.trim());

  const update = useCallback((transform: (t: Threat) => Threat) => onUpdate(id, transform), [onUpdate, id]);

  const handleField = useCallback(
    (field: ThreatTextField, value: string) => {
      // A threat with no name has nothing to find it by.
      if (field === 'name' && !value.trim()) return Promise.resolve();
      return update((t) => ({ ...t, [field]: value }));
    },
    [update],
  );
  const handleType = useCallback((value: ThreatType) => void update((t) => ({ ...t, type: value })), [update]);
  const handleTracker = useCallback((value: ThreatTracker) => void update((t) => ({ ...t, tracker: value })), [update]);

  const mapPortents = useCallback(
    (change: (list: Portent[]) => Portent[]) => update((t) => ({ ...t, portents: change(t.portents ?? []) })),
    [update],
  );
  const handlePortent = useCallback(
    (portentId: string, patch: Partial<Pick<Portent, 'text' | 'done'>>) =>
      mapPortents((list) => list.map((p) => (p.id === portentId ? { ...p, ...patch } : p))),
    [mapPortents],
  );
  const handleRemovePortent = useCallback(
    (portentId: string) => void mapPortents((list) => list.filter((p) => p.id !== portentId)),
    [mapPortents],
  );
  const handleAddPortent = useCallback(
    () => void mapPortents((list) => (list.length >= MAX_PORTENTS ? list : [...list, { id: generateId(), text: '', done: false }])),
    [mapPortents],
  );

  const handleCrossOff = useCallback(() => void update((t) => ({ ...t, crossedOff: !t.crossedOff })), [update]);
  const handleRemove = useCallback(() => onRemove(threat), [onRemove, threat]);

  return (
    <li className="threat-card" data-crossed-off={threat.crossedOff || undefined}>
      <Disclosure className="threat-card__disclosure">
        <AriaButton slot="trigger" className="threat-card__summary field-focus-visible">
          <span className="threat-card__heading">
            <span className="threat-card__name">{threat.name}</span>
            <span className="threat-card__type">{type?.label}</span>
          </span>
          {threat.instinct && <span className="threat-card__line">{threat.instinct}</span>}
          {next && <span className="threat-card__line threat-card__next">Next: {next.text}</span>}
          <Icon name="chevron-down" size="small" className="threat-card__chevron" aria-hidden="true" />
        </AriaButton>
        <DisclosurePanel className="threat-card__body">
          <ThreatText field="name" label="Name" value={threat.name} max={200} onField={handleField} />
          <div className="threat-card__pair">
            <Select label="Type" visible value={threat.type} onChange={handleType} options={TYPE_OPTIONS} />
            <Select label="Tracker" visible value={threat.tracker} onChange={handleTracker} options={TRACKER_OPTIONS} />
          </div>
          <ThreatText
            field="instinct"
            label="Instinct"
            value={threat.instinct ?? ''}
            max={200}
            onField={handleField}
            hint='How it causes problems for others, written "to __" (for example, "to enrich himself").'
          />
          <ThreatText field="description" label="Description" value={threat.description ?? ''} max={4000} onField={handleField} area />
          <div className="col gap-2">
            <Text as="span" size="xs" color="muted">
              Grim portents
            </Text>
            {portents.length > 0 && (
              <ul className="threat-card__portents">
                {portents.map((p, i) => (
                  <PortentRow key={p.id} portent={p} position={i + 1} onChange={handlePortent} onRemove={handleRemovePortent} />
                ))}
              </ul>
            )}
            <div>
              <Button variant="secondary" size="sm" onPress={handleAddPortent} disabled={portents.length >= MAX_PORTENTS}>
                Add portent
              </Button>
            </div>
          </div>
          <ThreatText field="impendingDoom" label="Impending doom" value={threat.impendingDoom ?? ''} max={500} onField={handleField} />
          <ThreatText field="stakes" label="Stakes" value={threat.stakes ?? ''} max={2000} onField={handleField} area />
          {type && (
            <Collapse label="Threat moves">
              <List variant="bullet" items={type.moves} />
            </Collapse>
          )}
          <div className="threat-card__actions">
            <Button variant="secondary" size="sm" onPress={handleCrossOff}>
              {threat.crossedOff ? 'Restore' : 'Cross off'}
            </Button>
            <Button variant="ghost" size="sm" onPress={handleRemove} aria-label={`Remove ${threat.name}`}>
              Remove
            </Button>
          </div>
        </DisclosurePanel>
      </Disclosure>
    </li>
  );
};
