// The people of the steading. One row at a time is open for changes, because each person has nine fields.
import { useState } from 'react';
import { Check, Field, Hint, Select } from '@dice-jar/browser';
import { Action, Facts, Form, Items, Row, type SectionProps } from '@dice-jar/app';
import {
  activeFilter,
  buildFilterGroups,
  buildGroups,
  buildNameMap,
  decodeTarget,
  encodeTarget,
  filterLinkedTargets,
  NPC_CONFIG,
  NPC_TRAITS,
  type People,
  type RelTarget,
} from '@/gm-playbook/sections/SteadingNPCs/npcData';
import { placesOf } from '@/gm-playbook/sections/SteadingPlaces/placeData';
import { generateId } from '@/lib/id';
import { randomNpcName } from '@/lib/npcNames';
import type { NpcRelationship, SteadingData, SteadingNPC } from '@/model';
import { Name } from './custom/Rules';
import { NameField, Tags } from './fields';
import { editPart } from './marks';
import { usePeople } from './people';

type Props = SectionProps<SteadingData>;
type List = keyof typeof NPC_CONFIG;
type Save = (change: (npc: SteadingNPC) => void) => void;

export default function Residents({ record, up }: Props) {
  const people = usePeople(record);
  const [chosen, setChosen] = useState('');
  const filter = activeFilter(buildFilterGroups(people), chosen);
  return (
    <>
      <LinkFilter people={people} value={filter} onChange={setChosen} />
      <Npcs record={record} up={up} list="residents" people={people} filter={filter} />
      <Npcs record={record} up={up} list="neighbors" people={people} filter={filter} />
    </>
  );
}

/** Picks one person that others are linked to. */
export function LinkFilter({ people, value, onChange }: { people: People; value: string; onChange: (id: string) => void }) {
  const groups = buildFilterGroups(people);
  if (!groups.length) return null;
  return (
    <Row>
      <Select visible label="Only people linked to" placeholder="Everyone" groups={groups} value={value} onChange={onChange} />
      {value && <Action onPress={() => onChange('')}>Clear filter</Action>}
    </Row>
  );
}

type NpcsProps = Pick<Props, 'record' | 'up'> & { list: List; people: People; filter: string };
function Npcs({ record, up, list, people, filter }: NpcsProps) {
  const { title, description } = NPC_CONFIG[list];
  const [name, setName] = useState('');
  // The row keeps its place while its name changes, so the text field keeps the focus.
  const [open, setOpen] = useState<Pick<SteadingNPC, 'id' | 'name'>>();
  const sortName = (n: SteadingNPC) => (n.id === open?.id ? open.name : n.name);
  const shown = (all: SteadingNPC[] = []) =>
    all
      .filter((n) => !filter || n.id === open?.id || n.relationships?.some((r) => r.targetId === filter))
      .sort((a, b) => sortName(a).localeCompare(sortName(b)));
  const handleAdd = () => {
    const npc = { id: generateId(), name: name.trim() };
    up((s) => void (s[list] ??= []).push(npc));
    setOpen(npc);
    setName('');
  };
  return (
    <>
      <Name>{title}</Name>
      <Hint>{description}</Hint>
      <Items
        label={title}
        items={shown(record[list])}
        name={(n) => n.name}
        update={(change) => up((s) => void (s[list] = editPart(s[list] ?? [], shown(s[list]), change)))}
      >
        {(npc) => {
          const save: Save = (change) =>
            up((s) => {
              const now = s[list]?.find((n) => n.id === npc.id);
              if (now) change(now);
            });
          return (
            <>
              <About npc={npc} people={people} />
              <Check selected={!!npc.dead} onChange={(dead) => save((n) => void (n.dead = dead))}>
                Dead
              </Check>
              {npc.id === open?.id ? (
                <>
                  <Edit npc={npc} save={save} people={people} />
                  <Action onPress={() => setOpen(undefined)}>Done with {npc.name}</Action>
                </>
              ) : (
                <Action onPress={() => setOpen(npc)}>Edit {npc.name}</Action>
              )}
            </>
          );
        }}
      </Items>
      <Form action="Add" off={!name.trim() && 'Enter a name'} onSubmit={handleAdd}>
        <Field label={`New name: ${title}`} value={name} onChange={setName} />
        <Action onPress={() => setName(randomNpcName())}>Random name</Action>
      </Form>
    </>
  );
}

/** What a closed row shows. An empty field shows nothing. */
function About({ npc, people }: { npc: SteadingNPC; people: People }) {
  const names = buildNameMap(people);
  const links = (npc.relationships ?? []).map((r) => [r.type, names.get(r.targetId) ?? r.targetId].filter(Boolean).join(': '));
  const rows = [
    { label: 'Pronouns', value: npc.pronouns ?? '' },
    { label: 'Occupation', value: npc.occupation ?? '' },
    { label: 'Traits', value: (npc.traits ?? []).join(', ') },
    { label: 'Tags', value: (npc.tags ?? []).join(', ') },
    { label: 'Place', value: placesOf(people.steading).find((p) => p.id === npc.placeId)?.name ?? '' },
    { label: 'Relationships', value: links.filter(Boolean).join(', ') },
    { label: 'Notes', value: npc.notes ?? '' },
  ];
  return <Facts rows={rows.filter((x) => x.value)} />;
}

const NO_PLACE = 'none';
function Edit({ npc, save, people }: { npc: SteadingNPC; save: Save; people: People }) {
  const traits = npc.traits ?? [];
  const places = placesOf(people.steading);
  return (
    <>
      <NameField value={npc.name} onChange={(v) => save((n) => void (n.name = v))} />
      <Field label="Pronouns" placeholder="e.g. she/her" value={npc.pronouns ?? ''} onChange={(v) => save((n) => void (n.pronouns = v))} />
      <Field
        label="Occupation"
        placeholder="e.g. farmer, smith, midwife"
        value={npc.occupation ?? ''}
        onChange={(v) => save((n) => void (n.occupation = v))}
      />
      <Tags label="Traits" value={traits} onChange={(v) => save((n) => void (n.traits = v))} />
      <Select
        visible
        label="Add a trait of the book"
        placeholder="Choose…"
        value=""
        onChange={(v) => save((n) => void (n.traits ??= []).push(v))}
        options={NPC_TRAITS.filter((t) => !traits.includes(t)).map((t) => ({ value: t, label: t }))}
      />
      <Tags label="Tags" value={npc.tags ?? []} onChange={(v) => save((n) => void (n.tags = v))} />
      <Select
        visible
        label="Place"
        value={places.some((p) => p.id === npc.placeId) ? npc.placeId! : NO_PLACE}
        onChange={(v) => save((n) => void (n.placeId = v === NO_PLACE ? '' : v))}
        options={[{ value: NO_PLACE, label: 'No place' }, ...places.map((p) => ({ value: p.id, label: p.name || 'Unnamed place' }))]}
      />
      <Links npc={npc} save={save} people={people} />
      <Field
        label="Notes"
        area
        placeholder="Other notes about this NPC"
        value={npc.notes ?? ''}
        onChange={(v) => save((n) => void (n.notes = v))}
      />
    </>
  );
}

/** Each link goes to one person, and no two links go to the same one. */
function Links({ npc, save, people }: { npc: SteadingNPC; save: Save; people: People }) {
  const links = npc.relationships ?? [];
  // Nobody is linked to themselves.
  const groups = filterLinkedTargets(buildGroups(people), new Set([`resident::${npc.id}`, `neighbor::${npc.id}`]));
  // The person of a link can be gone. Then the list shows the placeholder, and each choice is a change.
  const known = new Set<string>(groups.flatMap((g) => g.options.map((o) => o.value)));
  const taken = (except?: NpcRelationship) => new Set(links.filter((r) => r.id !== except?.id).map(encodeTarget));
  const patch = (id: string, next: Partial<NpcRelationship>) =>
    save((n) => {
      for (const r of n.relationships ?? []) if (r.id === id) Object.assign(r, next);
    });
  const handleAdd = () => {
    const link: NpcRelationship = { id: generateId(), type: '', targetId: '', targetKind: 'pc' };
    save((n) => void (n.relationships ??= []).push(link));
  };
  const off =
    (links.some((r) => !r.targetId) && 'Fill the empty one first') || (!filterLinkedTargets(groups, taken()).length && 'Nobody is left');
  return (
    <>
      <Items
        label={`Relationships of ${npc.name}`}
        items={links}
        name={(r) => `Relationship ${links.indexOf(r) + 1}`}
        update={(change) => save((n) => void (n.relationships = change(n.relationships ?? [])))}
      >
        {(r) => (
          <>
            <Field label="Type" placeholder="e.g. mother, rival" value={r.type} onChange={(type) => patch(r.id, { type })} />
            <Select<RelTarget>
              visible
              label="Linked to"
              placeholder="Choose…"
              groups={filterLinkedTargets(groups, taken(r))}
              value={known.has(encodeTarget(r)) ? encodeTarget(r) : ''}
              onChange={(v) => patch(r.id, decodeTarget(v))}
            />
          </>
        )}
      </Items>
      <Action off={off} onPress={handleAdd}>
        Add relationship
      </Action>
    </>
  );
}
