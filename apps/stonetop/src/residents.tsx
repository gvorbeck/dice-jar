// The people of the steading.
import { useState } from 'react';
import { Field, Hint, Select } from '@dice-jar/browser';
import { Action, Items, Row, type SectionProps } from '@dice-jar/app';
import {
  buildGroups,
  buildNameMap,
  decodeTarget,
  encodeTarget,
  filterLinkedTargets,
  NPC_CONFIG,
  type People,
  type RelTarget,
} from '@/lib/npcData';
import { placesOf } from '@/lib/placeData';
import { generateId } from '@/lib/id';
import { randomNpcName } from '@/lib/npcNames';
import type { NpcRelationship, SteadingData, SteadingNPC } from '@/model';
import { NPC_TRAITS } from '@/rules/steading';
import { Icon } from '@/custom/Icon';
import { FormDialog } from './custom/Dialog';
import { Entry, Intro, Pills } from './custom/Entries';
import { IconButton } from './custom/IconButton';
import { Titled } from './custom/Rules';
import { TagInput } from './custom/TagInput';
import { editPart } from './marks';
import { useLinkFilter, usePeople } from './people';

type Props = SectionProps<SteadingData>;
type List = keyof typeof NPC_CONFIG;

export const Residents = ({ record, up }: Props) => <Npcs record={record} up={up} list="residents" />;
export const Neighbors = ({ record, up }: Props) => <Npcs record={record} up={up} list="neighbors" />;

/** Picks one person that others are linked to. */
export function LinkFilter({ record }: Props) {
  const { groups, filter, setFilter } = useLinkFilter(usePeople(record));
  if (!groups.length) return null;
  return (
    <Row>
      <Select
        label="Filter NPCs by relationship"
        placeholder="Filter by relationship…"
        groups={groups}
        value={filter}
        onChange={setFilter}
      />
      {filter && (
        <Action className="btn--link" onPress={() => setFilter('')}>
          Clear filter
        </Action>
      )}
    </Row>
  );
}

const NEW: SteadingNPC = { id: '', name: '' };
function Npcs({ record, up, list }: Pick<Props, 'record' | 'up'> & { list: List }) {
  const { title, description } = NPC_CONFIG[list];
  const people = usePeople(record);
  const { filter } = useLinkFilter(people);
  const [open, setOpen] = useState<SteadingNPC>();
  const shown = (all: SteadingNPC[] = []) =>
    all.filter((n) => !filter || n.relationships?.some((r) => r.targetId === filter)).sort((a, b) => a.name.localeCompare(b.name));
  const patch = (id: string, next: Partial<SteadingNPC>) =>
    up((s) => {
      const now = s[list]?.find((n) => n.id === id);
      if (now) Object.assign(now, next);
    });
  const handleSave = ({ id, ...npc }: SteadingNPC) => {
    if (id) return patch(id, npc);
    const added = { ...npc, id: generateId() };
    up((s) => void (s[list] ??= []).push(added));
  };
  return (
    <>
      <Intro action="Add NPC" onAdd={() => setOpen(NEW)}>
        {description}
      </Intro>
      <Items
        label={`${title} list`}
        items={shown(record[list])}
        name={(n) => n.name}
        update={(change) => up((s) => void (s[list] = editPart(s[list] ?? [], shown(s[list]), change)))}
      >
        {(npc) => <Card npc={npc} people={people} onEdit={() => setOpen(npc)} onDead={() => patch(npc.id, { dead: !npc.dead })} />}
      </Items>
      {open && (
        <NpcDialog
          npc={open}
          title={open.id ? 'Edit NPC' : `Add NPC — ${title}`}
          people={people}
          onSave={handleSave}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  );
}

function Card({ npc, people, onEdit, onDead }: { npc: SteadingNPC; people: People; onEdit: () => void; onDead: () => void }) {
  const { name, dead } = npc;
  const names = buildNameMap(people);
  const links = npc.relationships?.map((r) => [r.type, names.get(r.targetId) ?? r.targetId].filter(Boolean).join(': ')).filter(Boolean);
  const place = placesOf(people.steading).find((p) => p.id === npc.placeId);
  const aside = [dead && '(DEAD)', npc.pronouns].filter(Boolean).join(' ');
  const deadButton = (
    <IconButton icon="tombstone" label={dead ? `Mark ${name} as alive` : `Mark ${name} as dead`} className="btn--quiet" onPress={onDead} />
  );
  return (
    <Entry name={name} aside={aside} dim={dead} onEdit={onEdit} buttons={deadButton}>
      <Row className="entry__labels">
        {npc.occupation && <Hint className="entry__line">{npc.occupation}</Hint>}
        <Pills items={npc.traits} />
        <Pills items={npc.tags} />
        <Pills linked items={place && [place.name]} />
        <Pills linked items={links} />
      </Row>
      {npc.notes && <Hint>{npc.notes}</Hint>}
    </Entry>
  );
}

const NO_PLACE = 'none';
interface DialogProps {
  npc: SteadingNPC;
  title: string;
  people: People;
  onSave: (npc: SteadingNPC) => void;
  onClose: () => void;
}
function NpcDialog({ npc, title, people, onSave, onClose }: DialogProps) {
  const places = placesOf(people.steading);
  return (
    <FormDialog
      title={title}
      action="Save NPC"
      start={npc}
      slot={(set) => <IconButton icon="dice" label="Random name" className="btn--quiet" onPress={() => set({ name: randomNpcName() })} />}
      onSave={onSave}
      onClose={onClose}
    >
      {(draft, set) => (
        <>
          <Field label="Pronouns" placeholder="e.g. she/her" value={draft.pronouns ?? ''} onChange={(pronouns) => set({ pronouns })} />
          <Field
            label="Occupation"
            placeholder="e.g. farmer, smith, midwife"
            value={draft.occupation ?? ''}
            onChange={(occupation) => set({ occupation })}
          />
          <TagInput
            label="Traits"
            placeholder="Type or pick a trait…"
            suggestions={NPC_TRAITS}
            value={draft.traits ?? []}
            onChange={(traits) => set({ traits })}
          />
          <TagInput label="Tags" placeholder="Type a tag, then press Enter…" value={draft.tags ?? []} onChange={(tags) => set({ tags })} />
          <Select
            visible
            label="Place"
            value={places.some((p) => p.id === draft.placeId) ? draft.placeId! : NO_PLACE}
            onChange={(id) => set({ placeId: id === NO_PLACE ? '' : id })}
            options={[{ value: NO_PLACE, label: 'No place' }, ...places.map((p) => ({ value: p.id, label: p.name || 'Unnamed place' }))]}
          />
          <Links npc={draft} people={people} onChange={(relationships) => set({ relationships })} />
          <Field
            label="Notes"
            area
            rows={3}
            placeholder="Other notes about this NPC"
            value={draft.notes ?? ''}
            onChange={(notes) => set({ notes })}
          />
        </>
      )}
    </FormDialog>
  );
}

/** Each link goes to one person, and no two links go to the same one. */
function Links({ npc, people, onChange }: { npc: SteadingNPC; people: People; onChange: (links: NpcRelationship[]) => void }) {
  const links = npc.relationships ?? [];
  // Nobody is linked to themselves.
  const groups = filterLinkedTargets(buildGroups(people), new Set([`resident::${npc.id}`, `neighbor::${npc.id}`]));
  // The person of a link can be gone. Then the list shows the placeholder, and each choice is a change.
  const known = new Set<string>(groups.flatMap((g) => g.options.map((o) => o.value)));
  const taken = (except?: NpcRelationship) => new Set(links.filter((r) => r.id !== except?.id).map(encodeTarget));
  const patch = (id: string, next: Partial<NpcRelationship>) => onChange(links.map((r) => (r.id === id ? { ...r, ...next } : r)));
  const handleAdd = () => onChange([...links, { id: generateId(), type: '', targetId: '', targetKind: 'pc' }]);
  const off =
    (links.some((r) => !r.targetId) && 'Fill the empty one first') || (!filterLinkedTargets(groups, taken()).length && 'Nobody is left');
  return (
    <Titled title="Relationships">
      <Items
        label="Relationships"
        items={links}
        name={(r) => `relationship ${links.indexOf(r) + 1}`}
        update={(change) => onChange(change(links))}
      >
        {(r, i) => (
          <>
            <Field
              aria-label={`Relationship ${i + 1} type`}
              placeholder={'e.g. "mother", "rival"'}
              value={r.type}
              onChange={(type) => patch(r.id, { type })}
            />
            <Select<RelTarget>
              label={`Relationship ${i + 1} linked character`}
              placeholder="Link to character…"
              groups={filterLinkedTargets(groups, taken(r))}
              value={known.has(encodeTarget(r)) ? encodeTarget(r) : ''}
              onChange={(v) => patch(r.id, decodeTarget(v))}
            />
          </>
        )}
      </Items>
      <Action className="btn--quiet" off={off} onPress={handleAdd}>
        <Icon name="plus" size="small" /> Add relationship
      </Action>
    </Titled>
  );
}
