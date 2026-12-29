import { Button, Tooltip } from '@dice-jar/browser';
import { useCallback } from 'react';
import { Text, Icon } from '@/ui';
import type { SteadingNPC, NpcRelationship } from '@/model';

interface NpcRowProps {
  npc: SteadingNPC;
  onEdit: (npc: SteadingNPC) => void;
  onRemove: (id: string) => void;
  onToggleDead: (id: string) => void;
  resolveTarget: (rel: NpcRelationship) => string;
  // The name of the NPC's place, or undefined when it has none or the place is gone.
  placeName: string | undefined;
}

export const NpcRow = ({ npc, onEdit, onRemove, onToggleDead, resolveTarget, placeName }: NpcRowProps) => {
  const handleEdit = useCallback(() => onEdit(npc), [onEdit, npc]);
  const handleRemove = useCallback(() => onRemove(npc.id), [onRemove, npc.id]);
  const handleToggleDead = useCallback(() => onToggleDead(npc.id), [onToggleDead, npc.id]);
  return (
    <div className="npc-row" data-dead={npc.dead || undefined} role="listitem">
      <div className="npc-row__info">
        <Text as="span" className="npc-row__name">
          <span className="npc-row__name-text" data-dead={npc.dead || undefined}>
            {npc.name}
          </span>
          {npc.dead && (
            <Text as="span" className="npc-row__dead-label">
              (DEAD)
            </Text>
          )}
          {npc.pronouns && <span className="npc-row__pronouns">{npc.pronouns}</span>}
        </Text>
        {npc.occupation && (
          <Text as="span" size="xs" color="muted" italic>
            {npc.occupation}
          </Text>
        )}
        {npc.traits && npc.traits.length > 0 && (
          <div className="flex wrap gap-1">
            {npc.traits.map((t) => (
              <span key={t} className="npc-row__trait npc-row__pill">
                {t}
              </span>
            ))}
          </div>
        )}
        {placeName && (
          <div className="flex wrap gap-1">
            <span className="npc-row__place npc-row__pill">{placeName}</span>
          </div>
        )}
        {npc.tags && npc.tags.length > 0 && (
          <div className="flex wrap gap-1">
            {npc.tags.map((t) => (
              <span key={t} className="npc-row__tag npc-row__pill">
                {t}
              </span>
            ))}
          </div>
        )}
        {npc.relationships && npc.relationships.length > 0 && (
          <div className="flex wrap gap-1">
            {npc.relationships.map((rel) => {
              const label = [rel.type, rel.targetId ? resolveTarget(rel) : ''].filter(Boolean).join(': ');
              return label ? (
                <span key={rel.id} className="npc-row__rel-trait npc-row__pill">
                  {label}
                </span>
              ) : null;
            })}
          </div>
        )}
        {npc.notes && (
          <Text as="span" size="xs" color="muted">
            {npc.notes}
          </Text>
        )}
      </div>
      <div className="npc-row__actions">
        <Button variant="ghost" size="sm" onPress={handleEdit} aria-label={`Edit ${npc.name}`}>
          Edit
        </Button>
        <Tooltip content={npc.dead ? 'Mark as alive' : 'Mark as dead'}>
          <Button
            variant="ghost"
            size="sm"
            icon={<Icon name="tombstone" size="small" />}
            onPress={handleToggleDead}
            aria-label={npc.dead ? `Mark ${npc.name} as alive` : `Mark ${npc.name} as dead`}
            className="npc-row__tombstone"
            data-dead={npc.dead || undefined}
          />
        </Tooltip>
        <Tooltip content="Remove NPC">
          <Button
            variant="ghost"
            size="sm"
            icon={<Icon name="trash" size="small" />}
            onPress={handleRemove}
            aria-label={`Remove ${npc.name}`}
          />
        </Tooltip>
      </div>
    </div>
  );
};
