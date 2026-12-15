import { useCallback, useId, useMemo, useState } from 'react';
import { Button, useUndoToast } from '@dice-jar/browser';
import { Collapse, Heading, Text } from '@/ui';
import { THREAT_TRACKERS } from '@/rules/threats';
import type { Threat } from '@/model';
import { ThreatCard } from './ThreatCard';
import { ThreatModal } from './ThreatModal';

interface ThreatManagerProps {
  threats: Threat[];
  onAdd: (threat: Threat) => Promise<void>;
  onUpdate: (id: string, transform: (t: Threat) => Threat) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}

interface TrackerGroupProps {
  label: string;
  threats: Threat[];
  onUpdate: ThreatManagerProps['onUpdate'];
  onRemove: (threat: Threat) => void;
}

const TrackerGroup = ({ label, threats, onUpdate, onRemove }: TrackerGroupProps) => {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="threat-manager__group">
      <Heading as="h3" size="sm" id={headingId}>
        {label}
      </Heading>
      {threats.length > 0 ? (
        <ul className="threat-manager__list">
          {threats.map((t) => (
            <ThreatCard key={t.id} threat={t} onUpdate={onUpdate} onRemove={onRemove} />
          ))}
        </ul>
      ) : (
        <Text size="xs" color="muted">
          Nothing here.
        </Text>
      )}
    </section>
  );
};

export const ThreatManager = ({ threats, onAdd, onUpdate, onRemove }: ThreatManagerProps) => {
  const [addOpen, setAddOpen] = useState(false);
  const undoToast = useUndoToast();
  const openAdd = useCallback(() => setAddOpen(true), []);
  const closeAdd = useCallback(() => setAddOpen(false), []);
  const handleAdd = useCallback((threat: Threat) => void onAdd(threat), [onAdd]);

  // Undo adds the threat back at the end of its list: the order is the add order, so its old place is not kept.
  const handleRemove = useCallback(
    (threat: Threat) => {
      void onRemove(threat.id);
      undoToast(`Removed ${threat.name}`, () => void onAdd(threat));
    },
    [onRemove, onAdd, undoToast],
  );

  const active = useMemo(() => threats.filter((t) => !t.crossedOff), [threats]);
  const crossedOff = useMemo(() => threats.filter((t) => t.crossedOff), [threats]);

  return (
    <div className="col gap-4 threat-manager">
      <div className="threat-manager__intro">
        <Text size="xs" color="muted">
          Everyone in this game can see these threats. Keep secrets somewhere else.
        </Text>
        <Button variant="secondary" size="sm" onPress={openAdd}>
          Add threat
        </Button>
      </div>

      {threats.length === 0 && (
        <Text size="sm" color="muted">
          No threats yet. Write them up after the first session, from what the players said as they introduced their characters.
        </Text>
      )}

      {threats.length > 0 &&
        THREAT_TRACKERS.map((tracker) => (
          <TrackerGroup
            key={tracker.id}
            label={tracker.label}
            threats={active.filter((t) => t.tracker === tracker.id)}
            onUpdate={onUpdate}
            onRemove={handleRemove}
          />
        ))}

      {crossedOff.length > 0 && (
        <Collapse label={`Crossed off (${crossedOff.length})`}>
          <ul className="threat-manager__list">
            {crossedOff.map((t) => (
              <ThreatCard key={t.id} threat={t} onUpdate={onUpdate} onRemove={handleRemove} />
            ))}
          </ul>
        </Collapse>
      )}

      <ThreatModal open={addOpen} onClose={closeAdd} onSave={handleAdd} />
    </div>
  );
};
