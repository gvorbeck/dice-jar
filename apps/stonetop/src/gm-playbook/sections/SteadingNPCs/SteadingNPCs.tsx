import { useState, useCallback, useMemo } from 'react';
import { useUndoToast, Button } from '@dice-jar/browser';
import { Text } from '@/ui';
import { useOptimisticField } from '@/lib/useOptimisticField';
import { changedById } from '@/lib/gameMutations';
import type { SteadingData, SteadingNPC, NpcRelationship, GameSession } from '@/model';
import { generateId } from '@/lib/id';
import { NPC_CONFIG, buildGroups, buildNameMap } from './npcData';
import type { NpcFormState, RelTarget } from './npcData';
import { NpcModal } from './NpcModal';
import { NpcRow } from './NpcRow';
import { type SelectGroup, type SelectOption } from '@dice-jar/browser';
import { placesOf } from '../SteadingPlaces/placeData';

const excludeFromGroups = (groups: SelectGroup<RelTarget>[], excludeId: string): SelectGroup<RelTarget>[] =>
  groups.map((g) => ({ ...g, options: g.options.filter((o) => !o.value.endsWith(`::${excludeId}`)) })).filter((g) => g.options.length > 0);

interface NpcSectionProps {
  title: string;
  description: string;
  npcs: SteadingNPC[];
  onUpdate: (transform: (current: SteadingNPC[]) => SteadingNPC[], removedId?: string, restoredId?: string) => void;
  onToggleDead: (id: string) => void;
  relationshipGroups: SelectGroup<RelTarget>[];
  resolveTarget: (rel: NpcRelationship) => string;
  placeOptions: SelectOption[];
  placeNames: Map<string, string>;
}

const npcToForm = (npc: SteadingNPC): NpcFormState => ({
  name: npc.name,
  pronouns: npc.pronouns ?? '',
  occupation: npc.occupation ?? '',
  traits: npc.traits ?? [],
  tags: npc.tags ?? [],
  placeId: npc.placeId ?? '',
  relationships: npc.relationships ?? [],
  notes: npc.notes ?? '',
});

const NpcSection = ({
  title,
  description,
  npcs,
  onUpdate,
  onToggleDead,
  relationshipGroups,
  resolveTarget,
  placeOptions,
  placeNames,
}: NpcSectionProps) => {
  const [addOpen, setAddOpen] = useState(false);
  const [editNpc, setEditNpc] = useState<SteadingNPC | null>(null);

  const openAdd = useCallback(() => setAddOpen(true), []);
  const closeAdd = useCallback(() => setAddOpen(false), []);
  const closeEdit = useCallback(() => setEditNpc(null), []);

  const handleAdd = useCallback(
    (form: NpcFormState) => {
      const npc = { id: generateId(), ...form };
      onUpdate((current) => [...current, npc]);
    },
    [onUpdate],
  );

  const handleEdit = useCallback((npc: SteadingNPC) => {
    setEditNpc(npc);
  }, []);

  const handleSaveEdit = useCallback(
    (form: NpcFormState) => {
      if (!editNpc) return;
      onUpdate((current) => current.map((n) => (n.id === editNpc.id ? { ...editNpc, ...form } : n)));
    },
    [onUpdate, editNpc],
  );

  const undoToast = useUndoToast();
  const handleRemove = useCallback(
    (id: string) => {
      const removed = npcs.find((n) => n.id === id);
      onUpdate((current) => current.filter((n) => n.id !== id), id);
      // Saved without the removed id, so the merge accepts the NPC again; the list is sorted by name, so its place needs no care.
      if (removed)
        undoToast(`Removed ${removed.name}`, () =>
          onUpdate((current) => [...current.filter((n) => n.id !== removed.id), removed], undefined, removed.id),
        );
    },
    [npcs, onUpdate, undoToast],
  );

  return (
    <div className="col gap-3">
      <div className="steading-npcs-add-row">
        <Text size="xs" color="muted">
          {description}
        </Text>
        <Button variant="secondary" size="sm" onPress={openAdd}>
          Add NPC
        </Button>
      </div>

      {npcs.length > 0 && (
        <div className="col gap-2" role="list" aria-label={`${title} list`}>
          {npcs.map((npc) => (
            <NpcRow
              key={npc.id}
              npc={npc}
              onEdit={handleEdit}
              onRemove={handleRemove}
              onToggleDead={onToggleDead}
              resolveTarget={resolveTarget}
              placeName={npc.placeId ? placeNames.get(npc.placeId) : undefined}
            />
          ))}
        </div>
      )}

      <NpcModal
        key={addOpen ? 'add-open' : 'add-closed'}
        open={addOpen}
        onClose={closeAdd}
        onSave={handleAdd}
        title={`Add NPC — ${title}`}
        relationshipGroups={relationshipGroups}
        placeOptions={placeOptions}
      />
      <NpcModal
        key={editNpc?.id ?? 'edit'}
        open={editNpc !== null}
        onClose={closeEdit}
        onSave={handleSaveEdit}
        initial={editNpc ? npcToForm(editNpc) : undefined}
        title="Edit NPC"
        relationshipGroups={editNpc ? excludeFromGroups(relationshipGroups, editNpc.id) : relationshipGroups}
        placeOptions={placeOptions}
      />
    </div>
  );
};

interface SteadingNPCsProps {
  section: keyof typeof NPC_CONFIG;
  npcs: SteadingNPC[] | undefined;
  onSave: (patch: Partial<SteadingData>) => Promise<void>;
  game: GameSession;
  filterTargetId?: string;
}

// section -> the SteadingData sentinel field updateSteading reads to distinguish
// intentional removal from an id merely absent from a stale local snapshot.
const REMOVED_IDS_FIELD = {
  residents: 'removedResidentIds',
  neighbors: 'removedNeighborIds',
} as const satisfies Record<keyof typeof NPC_CONFIG, keyof SteadingData>;

export const SteadingNPCs = ({ section, npcs = [], onSave, game, filterTargetId }: SteadingNPCsProps) => {
  const { title, description } = NPC_CONFIG[section];
  const {
    value: localNpcs,
    ref: localNpcsRef,
    save: saveNpcs,
  } = useOptimisticField<SteadingNPC[], [removedId?: string, restoredId?: string]>(npcs, (next, removedId, restoredId): Promise<void> =>
    onSave({
      // A restored NPC is always sent: a late snapshot can show it here while the server has it removed.
      [section]: changedById(
        localNpcsRef.current.filter((n) => n.id !== restoredId),
        next,
      ),
      ...(removedId ? { [REMOVED_IDS_FIELD[section]]: [removedId] } : {}),
    }),
  );

  const handleToggleDead = useCallback(
    (id: string) => {
      saveNpcs((current) => current.map((n) => (n.id === id ? { ...n, dead: !n.dead } : n)));
    },
    [saveNpcs],
  );
  const visibleNpcs = useMemo(() => {
    const list = filterTargetId ? localNpcs.filter((n) => (n.relationships ?? []).some((r) => r.targetId === filterTargetId)) : localNpcs;
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [localNpcs, filterTargetId]);
  const groups = useMemo(() => buildGroups(game), [game]);
  const nameMap = useMemo(() => buildNameMap(game), [game]);
  const resolveTarget = useCallback((rel: NpcRelationship) => nameMap.get(rel.targetId) ?? rel.targetId, [nameMap]);

  const places = useMemo(() => placesOf(game.steading), [game.steading]);
  const placeOptions = useMemo(() => places.map((p) => ({ value: p.id, label: p.name })), [places]);
  const placeNames = useMemo(() => new Map(places.map((p) => [p.id, p.name])), [places]);

  return (
    <NpcSection
      title={title}
      description={description}
      npcs={visibleNpcs}
      onUpdate={saveNpcs}
      onToggleDead={handleToggleDead}
      relationshipGroups={groups}
      resolveTarget={resolveTarget}
      placeOptions={placeOptions}
      placeNames={placeNames}
    />
  );
};
