import { useState, type ReactNode } from 'react';
import { z } from 'zod';
import { Check, Counter, Field, Hint, NumField, Tooltip } from '@dice-jar/browser';
import { cn } from '@dice-jar/cn';
import { Action, defineView, Items, Picks, Row, type SectionProps } from '@dice-jar/app';
import { placesOf } from '@/gm-playbook/sections/SteadingPlaces/placeData';
import { IMPROVEMENTS, makeEmptyGmImprovement, type Improvement } from '@/gm-playbook/sections/steadingImprovementsData';
import { generateId } from '@/lib/id';
import { steadingStore } from '@/lib/steadingStore';
import type { GmImprovement, SteadingData, SteadingPlace } from '@/model';
import { HOMEFRONT_MOVES } from '@/rules/moves/homefront';
import {
  FIXED_ASSETS,
  FORTIFICATIONS_CONFIG,
  HERD_OF_HORSES,
  RESOURCES_CONFIG,
  SIZES,
  type SteadingImprovementListConfig,
} from '@/rules/steading';
import { Heading, Icon, List, Text } from '@/ui';
import { Boxes } from './custom/Checks';
import { DiceDrawer } from './custom/DiceDrawer';
import { FormDialog } from './custom/Dialog';
import { Entry, Intro, Pills } from './custom/Entries';
import { PageHead } from './custom/PageHead';
import { Marked, Rules, Said, Titled } from './custom/Rules';
import { TagInput } from './custom/TagInput';
import { part } from './part';

type Props = SectionProps<SteadingData>;
const reference = () => import('@/gm-playbook/sections/SteadingReference');

export default defineView({
  schema: z.custom<SteadingData>((raw) => typeof raw === 'object' && raw !== null), // the store repairs older data first
  store: steadingStore,
  summary: () => ({ name: 'Stonetop' }),
  starts: () => [],
  empty: (): SteadingData => ({}),
  isBlank: () => false,
  Head: ({ children }: { children: ReactNode }) => <PageHead>{children}</PageHead>,
  sheet: [
    { id: 'steading', title: 'Stats & Debilities', tab: 'Steading', Body: Stats },
    { id: 'seasons', title: 'Seasons', tab: 'Steading', Body: Seasons },
    {
      id: 'resources',
      title: 'Resources',
      tab: 'Steading',
      Body: ({ record, up }) => <Holdings record={record} up={up} config={RESOURCES_CONFIG} />,
    },
    {
      id: 'fortifications',
      title: 'Fortifications',
      tab: 'Steading',
      Body: ({ record, up }) => <Holdings record={record} up={up} config={FORTIFICATIONS_CONFIG} />,
    },
    { id: 'assets', title: 'Assets', tab: 'Steading', Body: Assets },
    { id: 'places', title: 'Places of interest', tab: 'Steading', Body: Places },
    { id: 'improvements', title: 'Improvements', Body: Improvements },
    { id: 'npcs', title: 'Filter', tab: 'NPCs', Body: part(() => import('./residents').then((m) => ({ default: m.LinkFilter }))) },
    {
      id: 'residents',
      title: 'Residents of Stonetop',
      tab: 'NPCs',
      Body: part(() => import('./residents').then((m) => ({ default: m.Residents }))),
    },
    {
      id: 'neighbors',
      title: 'Notable Neighbors',
      tab: 'NPCs',
      Body: part(() => import('./residents').then((m) => ({ default: m.Neighbors }))),
    },
    { id: 'relationships', title: 'Relationship map', tab: 'NPCs', Body: part(() => import('./custom/RelationshipMap')) },
    { id: 'reference', title: 'Names', tab: 'Reference', Body: part(() => reference().then((m) => ({ default: m.ReferenceNames }))) },
    { id: 'traits', title: 'NPC Traits', tab: 'Reference', Body: part(() => reference().then((m) => ({ default: m.NpcTraits }))) },
    { id: 'notes', title: 'Notes', tab: false, Body: part(() => import('./custom/Notes').then((m) => ({ default: m.SteadingNotes }))) },
    { id: 'dice', title: 'Dice roller', tab: false, Body: DiceDrawer },
  ],
});

const STATS = [
  {
    key: 'fortunes',
    label: 'Fortunes',
    start: 1,
    text: 'Morale & social cohesion. Rolls for Seasons Change & Requisition. Resets to +1 each season (+0 if malcontent).',
  },
  {
    key: 'population',
    label: 'Population',
    start: 0,
    text: 'Able bodies relative to Size. Adds to Muster & Pull Together — and to Surplus consumed each winter.',
  },
  {
    key: 'prosperity',
    label: 'Prosperity',
    start: 0,
    text: 'Quality of goods, tools, and services. Rolls for Trade & Barter; adds to supply uses, HP recovery, and weapon piercing.',
  },
  { key: 'defenses', label: 'Defenses', start: 0, text: 'Martial readiness of the steading. Rolls for Deploy.' },
] as const;

const DEBILITIES = [
  { key: 'diminished', cause: 'by injury/sickness/doubt', text: 'Disadvantage to Deploy, Muster, or Pull Together.' },
  { key: 'lacking', cause: 'due to shortages/hoarding/distrust', text: "Treat Prosperity as if it's 1 lower than it is." },
  {
    key: 'malcontent',
    cause: 'from fear/anger/despair',
    text: 'Fortunes reset to +0 each season, not +1; folks need Persuading more often than usual.',
  },
] as const;

/** A number that can be below 0. The stylesheet writes the plus. */
const signed = (n: number) => cn('counter--signed', n > 0 && 'counter--up', n < 0 && 'counter--down');

function Stats({ record, up }: Props) {
  return (
    <>
      <Titled title="Size" className="size">
        <Hint>Starts at village</Hint>
        <Picks
          label="Size"
          value={record.size ?? 'village'}
          onChange={(v) => up((s) => void (s.size = v))}
          options={SIZES.map((x) => ({ value: x.value, label: x.label, text: `(${x.description})` }))}
        />
      </Titled>
      <Row className="ratings">
        {STATS.map(({ key, label, start, text }) => (
          <Counter
            key={key}
            className={signed(record[key] ?? start)}
            label={label}
            note={text}
            value={record[key] ?? start}
            min={-1}
            max={3}
            onChange={(v) => up((s) => void (s[key] = v))}
          />
        ))}
      </Row>
      <Counter
        className="counter--surplus"
        label="Surplus"
        note="Food in the granary, livestock ready to slaughter, whisky to drink or trade. Starts at 1; no upper limit."
        value={record.surplus ?? 1}
        onChange={(v) => up((s) => void (s.surplus = v))}
      />
      <Titled title="Debilities">
        {DEBILITIES.map(({ key, cause, text }) => (
          <Row key={key} className="debility">
            <Check selected={!!record.debilities?.[key]} onChange={(v) => up((s) => void ((s.debilities ??= {})[key] = v))}>
              <Marked>{`**${key[0]!.toUpperCase()}${key.slice(1)}**, ${cause}`}</Marked>
            </Check>
            <Hint>{text}</Hint>
          </Row>
        ))}
      </Titled>
    </>
  );
}

/** The items of the book, or of the GM, that this steading still has. A removed one is in `removedFixedItems`, by its text. */
function Given({ record, up, label, all }: Pick<Props, 'record' | 'up'> & { label: string; all: string[] }) {
  const kept = (s: SteadingData) => [...new Set(all)].filter((x) => !s.removedFixedItems?.includes(x));
  const handleUpdate = (change: (items: string[]) => string[]) =>
    up((s) => {
      const before = kept(s);
      const next = change(before);
      s.removedFixedItems = [
        ...(s.removedFixedItems ?? []).filter((x) => !next.includes(x)), // Undo puts an item back
        ...before.filter((x) => !next.includes(x)),
      ];
    });
  return (
    <Items label={label} items={kept(record)} name={plain} update={handleUpdate}>
      {(x) => plain(x) !== x && <Marked>{x}</Marked>}
    </Items>
  );
}
const plain = (text: string) => text.replaceAll('*', '');

type OwnKey = 'resources' | 'fortifications' | 'assetsList';
/** The list that the players write. */
function Own({ record, up, list, label, add }: Pick<Props, 'record' | 'up'> & { list: OwnKey; label: string; add: string }) {
  const rows = (s: SteadingData) => (s[list] ?? []).map((text) => ({ text }));
  const items = rows(record);
  return (
    <>
      <Items
        label={`${label}: own list`}
        items={items}
        name={(x) => `${label} ${items.indexOf(x) + 1}`}
        update={(change) => up((s) => void (s[list] = change(rows(s)).map((x) => x.text)))}
      >
        {(x, i) => (
          <Row className="line">
            <Field label="What it is" value={x.text} onChange={(text) => up((s) => void ((s[list] ??= [])[i] = text))} />
          </Row>
        )}
      </Items>
      <Action className="btn--quiet" onPress={() => up((s) => void (s[list] ??= []).push(''))}>
        <Icon name="plus" size="small" /> {add}
      </Action>
    </>
  );
}

/** What the steading has: from the start, from the improvements that are done, from the GM, and from the players. */
function Having({ record, up, label, start, done, gm }: Pick<Props, 'record' | 'up'> & HavingProps) {
  const fromGm = (record.gmImprovements ?? []).filter((x) => x.completed && x.category === gm && x.title.trim());
  return (
    <>
      <Given record={record} up={up} label={label} all={start} />
      {done.length > 0 && (
        <List
          variant="bullet"
          items={done.map((x) => (
            <Done key={x}>{x}</Done>
          ))}
        />
      )}
      <Given record={record} up={up} label={`${label}: from the GM`} all={fromGm.map((x) => x.title)} />
    </>
  );
}
interface HavingProps {
  label: string;
  start: string[];
  done: string[];
  gm: GmImprovement['category'];
}
const Done = ({ children }: { children: string }) => (
  <>
    <Text as="span">{children}</Text>
    <Tooltip content="Added by a completed improvement" plain>
      <Icon name="info" size="small" />
    </Tooltip>
  </>
);

/** Resources and fortifications have the same parts. */
function Holdings({ record, up, config }: Pick<Props, 'record' | 'up'> & { config: SteadingImprovementListConfig }) {
  const { fieldKey, fixedItems, gmCategory, improvementItems, itemLabel, addLabel } = config;
  const all = improvementItems.filter((x) => record.improvements?.[x.id]);
  const done = all.filter((x) => !all.some((y) => y.replaces === x.id)).map((x) => x.label);
  return (
    <>
      <Having record={record} up={up} label={fieldKey} start={fixedItems} done={done} gm={gmCategory} />
      <Own record={record} up={up} list={fieldKey} label={itemLabel} add={addLabel} />
    </>
  );
}

const COINS = ['Purses', 'Handfuls', 'Coins'] as const;

function Assets({ record, up }: Props) {
  const herd = record.improvements?.['herd-of-horses'];
  const start = FIXED_ASSETS.filter((x) => !(herd && x.id === 'draft-horses')).map((x) => x.label);
  return (
    <>
      <Hint>
        Owned by the residents of Stonetop in common. To take them on an expedition or otherwise put them at risk, you must Requisition.
      </Hint>
      <Having record={record} up={up} label="assets" start={start} done={herd ? [HERD_OF_HORSES] : []} gm="asset" />
      <Own record={record} up={up} list="assetsList" label="Custom asset" add="Add asset" />
      <Row className="money">
        {(['silver', 'gold'] as const).map((metal) => (
          <Titled key={metal} title={metal} className="coins">
            {COINS.map((x) => (
              <NumField key={x} label={x} value={record[`${metal}${x}`] ?? 0} onChange={(v) => up((s) => void (s[`${metal}${x}`] = v))} />
            ))}
          </Titled>
        ))}
      </Row>
    </>
  );
}

const NEW: SteadingPlace = { id: '', name: '' };
function Places({ record, up }: Props) {
  const [open, setOpen] = useState<SteadingPlace>();
  const edit = (change: (list: SteadingPlace[]) => SteadingPlace[]) => up((s) => void (s.places = change(placesOf(s))));
  const handleSave = (place: SteadingPlace) => {
    const added = { ...place, id: generateId() };
    edit((list) => (place.id ? list.map((x) => (x.id === place.id ? { ...x, ...place } : x)) : [...list, added]));
  };
  return (
    <>
      <Intro action="Add place" onAdd={() => setOpen(NEW)}>
        Key locations on the village map. Add PC homes and notable NPC homes as established in play.
      </Intro>
      <Items label="Places of interest list" items={placesOf(record)} name={(x) => x.name} update={edit}>
        {(x) => (
          <Entry name={x.name} onEdit={() => setOpen(x)}>
            <Pills items={x.tags} />
            {x.notes && <Hint>{x.notes}</Hint>}
          </Entry>
        )}
      </Items>
      {open && (
        <FormDialog
          title={open.id ? 'Edit place' : 'Add place'}
          action="Save place"
          start={open}
          onSave={handleSave}
          onClose={() => setOpen(undefined)}
        >
          {(draft, set) => (
            <>
              <TagInput
                label="Tags"
                placeholder="Type a tag, then press Enter…"
                value={draft.tags ?? []}
                onChange={(tags) => set({ tags })}
              />
              <Field
                label="Notes"
                area
                rows={3}
                placeholder="Other notes about this place"
                value={draft.notes ?? ''}
                onChange={(notes) => set({ notes })}
              />
            </>
          )}
        </FormDialog>
      )}
    </>
  );
}

const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
const CHANGE = HOMEFRONT_MOVES.find((m) => m.id === 'seasons-change');

function Seasons({ record, up }: Props) {
  return (
    <>
      {CHANGE && <Rules move={CHANGE} />}
      {SEASONS.map((season) => (
        <Field
          key={season}
          label={`${season[0]!.toUpperCase()}${season.slice(1)} notes`}
          area
          rows={2}
          placeholder="Improvements and other effects to remember this season…"
          value={record[`${season}Notes`] ?? ''}
          onChange={(v) => up((s) => void (s[`${season}Notes`] = v))}
        />
      ))}
    </>
  );
}

function Improvements({ record, up }: Props) {
  return (
    <>
      <Hint>Check an improvement when all requirements are met. The GM may reveal additional improvements in play.</Hint>
      <Row className="improvements">
        {IMPROVEMENTS.map((x) => (
          <OneImprovement key={x.id} record={record} up={up} item={x} />
        ))}
      </Row>
      <MoreImprovements record={record} up={up} />
    </>
  );
}

const Rule = ({ children }: { children: string }) => (
  <Text font="serif" color="muted" leading="tight">
    {children}
  </Text>
);

function OneImprovement({ record, up, item }: Pick<Props, 'record' | 'up'> & { item: Improvement }) {
  const on = (key: string) => !!record.improvements?.[key];
  const set = (key: string, v: boolean) => up((s) => void ((s.improvements ??= {})[key] = v));
  return (
    <Row className="improvement">
      <Check selected={on(item.id)} onChange={(v) => set(item.id, v)}>
        <Text as="span" font="serif" weight="bold">
          {item.title}
        </Text>
      </Check>
      <Text font="serif" color="muted" italic leading="tight">
        {item.summary}
      </Text>
      <Heading as="h3" size="label">
        Requirements
      </Heading>
      {item.requirements.map((block, b) =>
        block.type === 'text' ? (
          <Text key={b} size="xs" color="muted">
            {block.content}
          </Text>
        ) : (
          block.items.map(({ label, count = 1, key }, i) => {
            const keys = Array.from({ length: count }, (_, n) => `${item.id}__req__b${b}i${key ?? i}__${n}`);
            return <Boxes key={`${b}-${i}`} text={label} on={keys.map(on)} onChange={(n, v) => set(keys[n]!, v)} />;
          })
        ),
      )}
      <Heading as="h3" size="label">
        When you meet the requirements
      </Heading>
      {item.benefits.map((x) => (
        <Rule key={x}>{x}</Rule>
      ))}
      {item.list && <List variant="bullet" items={item.list} />}
    </Row>
  );
}

const CATEGORIES = [
  { value: 'resource', label: 'Resource' },
  { value: 'fortification', label: 'Fortification' },
  { value: 'asset', label: 'Asset' },
] as const;

function MoreImprovements({ record, up }: Pick<Props, 'record' | 'up'>) {
  const list = record.gmImprovements ?? [];
  const edit = (change: (items: GmImprovement[]) => GmImprovement[]) => up((s) => void (s.gmImprovements = change(s.gmImprovements ?? [])));
  const patch = (id: string, next: Partial<GmImprovement>) => edit((items) => items.map((x) => (x.id === id ? { ...x, ...next } : x)));
  const handleAdd = () => {
    const item = makeEmptyGmImprovement();
    edit((items) => [...items, item]);
  };
  return (
    <Row className="more-improvements">
      <Heading as="h3" size="sm">
        Other improvements
      </Heading>
      <Hint>Additional possible improvements to Stonetop, revealed by the GM.</Hint>
      <Items label="Other improvements" items={list} name={(x) => x.title || 'improvement'} update={edit}>
        {(x) => (
          <Row className="improvement improvement--own">
            <Check selected={x.completed} onChange={(completed) => patch(x.id, { completed })}>
              <Said>Completed</Said>
            </Check>
            <Field label="Improvement name" placeholder="IMPROVEMENT" value={x.title} onChange={(title) => patch(x.id, { title })} />
            <Field label="Summary" placeholder="Summary" area rows={2} value={x.summary} onChange={(summary) => patch(x.id, { summary })} />
            <Picks label="Category" value={x.category ?? ''} onChange={(v) => patch(x.id, { category: v || null })} options={CATEGORIES} />
            <Heading as="h4" size="label">
              Requirements
            </Heading>
            <Field
              label="Requirements"
              placeholder="Requirements"
              area
              rows={3}
              value={x.requirements}
              onChange={(requirements) => patch(x.id, { requirements })}
            />
            <Heading as="h4" size="label">
              Effects
            </Heading>
            <Field label="Effects" placeholder="Effects" area rows={3} value={x.effects} onChange={(effects) => patch(x.id, { effects })} />
          </Row>
        )}
      </Items>
      <Action className="btn--quiet" onPress={handleAdd}>
        <Icon name="plus" size="small" /> Add improvement
      </Action>
    </Row>
  );
}
