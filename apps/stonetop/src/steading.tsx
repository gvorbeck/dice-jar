import { lazy, useState } from 'react';
import { z } from 'zod';
import { Check, Counter, Field, Hint } from '@dice-jar/browser';
import { Action, defineView, Items, Picks, type SectionProps } from '@dice-jar/app';
import { placesOf } from '@/gm-playbook/sections/SteadingPlaces/placeData';
import { IMPROVEMENTS, makeEmptyGmImprovement, type Improvement } from '@/gm-playbook/sections/steadingImprovementsData';
import { generateId } from '@/lib/id';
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
import { Book, Marked, Name, Rules } from './custom/Rules';

type Props = SectionProps<SteadingData>;

export default defineView({
  schema: z.custom<SteadingData>((raw) => typeof raw === 'object' && raw !== null), // the store of the app repairs older data first
  summary: () => ({ name: 'Stonetop' }),
  starts: () => [],
  empty: (): SteadingData => ({}),
  isBlank: () => false,
  sheet: [
    { id: 'size', title: 'Size', tab: 'Steading', Body: Size },
    { id: 'numbers', title: 'Stats', tab: 'Steading', Body: Numbers },
    { id: 'debilities', title: 'Debilities', tab: 'Steading', Body: Debilities },
    { id: 'resources', title: 'Resources', tab: 'Steading', Body: (props) => <Holdings {...props} config={RESOURCES_CONFIG} /> },
    {
      id: 'fortifications',
      title: 'Fortifications',
      tab: 'Steading',
      Body: (props) => <Holdings {...props} config={FORTIFICATIONS_CONFIG} />,
    },
    { id: 'assets', title: 'Assets', tab: 'Steading', Body: Assets },
    { id: 'places', title: 'Places of interest', tab: 'Steading', Body: Places },
    { id: 'seasons', title: 'Seasons Change', tab: 'Seasons', Body: Seasons },
    { id: 'improvements', title: 'Improvements', tab: 'Improvements', Body: Improvements },
    { id: 'more-improvements', title: 'Other improvements', tab: 'Improvements', Body: MoreImprovements },
    { id: 'residents', title: 'Residents and neighbors', tab: 'People', Body: lazy(() => import('./custom/Residents')) },
    { id: 'relationships', title: 'Relationship map', tab: 'People', Body: lazy(() => import('./custom/RelationshipMap')) },
    { id: 'reference', title: 'Names and traits', tab: 'People', Body: lazy(() => import('./custom/NamesAndTraits')) },
    { id: 'notes', title: 'Notes', Body: lazy(() => import('./custom/Notes')) },
  ],
});

function Size({ record, up }: Props) {
  return (
    <>
      <Hint>Starts at village</Hint>
      <Picks
        label="Size"
        value={record.size ?? 'village'}
        onChange={(v) => up((s) => void (s.size = v))}
        options={SIZES.map((x) => ({ value: x.value, label: x.label, text: x.description }))}
      />
    </>
  );
}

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
    text: 'Able bodies relative to Size. Adds to Muster & Pull Together, and to Surplus consumed each winter.',
  },
  {
    key: 'prosperity',
    label: 'Prosperity',
    start: 0,
    text: 'Quality of goods, tools, and services. Rolls for Trade & Barter; adds to supply uses, HP recovery, and weapon piercing.',
  },
  { key: 'defenses', label: 'Defenses', start: 0, text: 'Martial readiness of the steading. Rolls for Deploy.' },
] as const;

function Numbers({ record, up }: Props) {
  return (
    <>
      {STATS.map(({ key, label, start, text }) => (
        <Counter
          key={key}
          label={label}
          note={text}
          value={record[key] ?? start}
          min={-1}
          max={3}
          onChange={(v) => up((s) => void (s[key] = v))}
        />
      ))}
      <Counter
        label="Surplus"
        note="Food in the granary, livestock ready to slaughter, whisky to drink or trade. Starts at 1; no upper limit."
        value={record.surplus ?? 1}
        onChange={(v) => up((s) => void (s.surplus = v))}
      />
    </>
  );
}

const DEBILITIES = [
  { key: 'diminished', cause: 'by injury/sickness/doubt', text: 'Disadvantage to Deploy, Muster, or Pull Together.' },
  { key: 'lacking', cause: 'due to shortages/hoarding/distrust', text: "Treat Prosperity as if it's 1 lower than it is." },
  {
    key: 'malcontent',
    cause: 'from fear/anger/despair',
    text: 'Fortunes reset to +0 each season, not +1; folks need Persuading more often than usual.',
  },
] as const;

function Debilities({ record, up }: Props) {
  return DEBILITIES.map(({ key, cause, text }) => (
    <Check key={key} selected={!!record.debilities?.[key]} onChange={(v) => up((s) => void ((s.debilities ??= {})[key] = v))}>
      <Marked>{`**${key[0]!.toUpperCase()}${key.slice(1)}**, ${cause}. ${text}`}</Marked>
    </Check>
  ));
}

/** The items of the book that this steading still has. A removed one is in `removedFixedItems`, by its text. */
function Given({ record, up, label, all }: Props & { label: string; all: string[] }) {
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
      {() => null}
    </Items>
  );
}
const plain = (text: string) => text.replaceAll('*', '');

type OwnKey = 'resources' | 'fortifications' | 'assetsList';
/** The list that the players write. */
function Own({ record, up, list, label, add }: Props & { list: OwnKey; label: string; add: string }) {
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
        {(x, i) => <Field label="What it is" value={x.text} onChange={(text) => up((s) => void ((s[list] ??= [])[i] = text))} />}
      </Items>
      <Action onPress={() => up((s) => void (s[list] ??= []).push(''))}>{add}</Action>
    </>
  );
}

const fromGm = (s: SteadingData, category: GmImprovement['category']) =>
  (s.gmImprovements ?? []).filter((x) => x.completed && x.category === category && x.title.trim()).map((x) => x.title);

/** Resources and fortifications have the same parts. */
function Holdings({ config, ...props }: Props & { config: SteadingImprovementListConfig }) {
  const { record } = props;
  const done = config.improvementItems.filter((x) => record.improvements?.[x.id]);
  const shown = done.filter((x) => !done.some((y) => y.replaces === x.id));
  return (
    <>
      <Given {...props} label={config.fieldKey} all={[...config.fixedItems, ...fromGm(record, config.gmCategory)]} />
      <Book>{shown.map((x) => `- ${x.label}`).join('\n')}</Book>
      {!!shown.length && <Hint>Added by a completed improvement</Hint>}
      <Own {...props} list={config.fieldKey} label={config.itemLabel} add={config.addLabel} />
    </>
  );
}

const COINS = [
  ['silverPurses', 'Silver: purses'],
  ['silverHandfuls', 'Silver: handfuls'],
  ['silverCoins', 'Silver: coins'],
  ['goldPurses', 'Gold: purses'],
  ['goldHandfuls', 'Gold: handfuls'],
  ['goldCoins', 'Gold: coins'],
] as const;

function Assets(props: Props) {
  const { record, up } = props;
  const herd = record.improvements?.['herd-of-horses'];
  const fixed = FIXED_ASSETS.map((x) => (herd && x.id === 'draft-horses' ? HERD_OF_HORSES : x.label));
  return (
    <>
      <Hint>
        Owned by the residents of Stonetop in common. To take them on an expedition or otherwise put them at risk, you must Requisition.
      </Hint>
      <Given {...props} label="assets" all={[...fixed, ...fromGm(record, 'asset')]} />
      <Own {...props} list="assetsList" label="Custom asset" add="Add asset" />
      {COINS.map(([key, label]) => (
        <Counter key={key} label={label} value={record[key] ?? 0} onChange={(v) => up((s) => void (s[key] = v))} />
      ))}
    </>
  );
}

function Places({ record, up }: Props) {
  const places = placesOf(record);
  const edit = (change: (list: SteadingPlace[]) => SteadingPlace[]) => up((s) => void (s.places = change(placesOf(s))));
  const patch = (id: string, next: Partial<SteadingPlace>) => edit((list) => list.map((x) => (x.id === id ? { ...x, ...next } : x)));
  const handleAdd = () => {
    const id = generateId();
    edit((list) => [...list, { id, name: '' }]);
  };
  return (
    <>
      <Items label="Places" items={places} name={(x) => `Place ${places.indexOf(x) + 1}`} update={edit}>
        {(x) => (
          <>
            <Field label="Name" required value={x.name} onChange={(name) => patch(x.id, { name })} />
            <Tags value={x.tags ?? []} onChange={(tags) => patch(x.id, { tags })} />
            <Field label="Notes" area value={x.notes ?? ''} onChange={(notes) => patch(x.id, { notes })} />
          </>
        )}
      </Items>
      <Action onPress={handleAdd}>Add place</Action>
    </>
  );
}

const tagsIn = (text: string) =>
  text
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

/** The text stays as the player types it, until the tags change from elsewhere: another device, or a row that moved. */
function Tags({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState('');
  const same = tagsIn(text).join() === value.join();
  const handleText = (v: string) => {
    setText(v);
    onChange(tagsIn(v));
  };
  return <Field label="Tags" hint="With commas between them" value={same ? text : value.join(', ')} onChange={handleText} />;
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
          placeholder="Improvements and other effects to remember this season…"
          value={record[`${season}Notes`] ?? ''}
          onChange={(v) => up((s) => void (s[`${season}Notes`] = v))}
        />
      ))}
    </>
  );
}

function Improvements(props: Props) {
  return (
    <>
      <Hint>Check an improvement when all requirements are met. The GM may reveal additional improvements in play.</Hint>
      {IMPROVEMENTS.map((x) => (
        <OneImprovement key={x.id} {...props} item={x} />
      ))}
    </>
  );
}

function OneImprovement({ record, up, item }: Props & { item: Improvement }) {
  const box = (key: string, label: string) => (
    <Check key={key} selected={!!record.improvements?.[key]} onChange={(v) => up((s) => void ((s.improvements ??= {})[key] = v))}>
      <Marked>{label}</Marked>
    </Check>
  );
  return (
    <>
      <Name>{item.title}</Name>
      {box(item.id, `${item.title}: done`)}
      <Book>{`${item.summary}\n\n**Requirements**`}</Book>
      {item.requirements.map((block, b) =>
        block.type === 'text' ? (
          <Book key={b}>{block.content}</Book>
        ) : (
          block.items.flatMap(({ label, count = 1, key }, i) =>
            Array.from({ length: count }, (_, n) =>
              box(`${item.id}__req__b${b}i${key ?? i}__${n}`, count > 1 ? `${label} (${n + 1} of ${count})` : label),
            ),
          )
        ),
      )}
      <Book>
        {['**When you meet the requirements**', ...item.benefits, (item.list ?? []).map((x) => `- ${x}`).join('\n')].join('\n\n')}
      </Book>
    </>
  );
}

const CATEGORIES = [
  { value: 'resource', label: 'Resource' },
  { value: 'fortification', label: 'Fortification' },
  { value: 'asset', label: 'Asset' },
] as const;

function MoreImprovements({ record, up }: Props) {
  const list = record.gmImprovements ?? [];
  const edit = (change: (items: GmImprovement[]) => GmImprovement[]) => up((s) => void (s.gmImprovements = change(s.gmImprovements ?? [])));
  const patch = (id: string, next: Partial<GmImprovement>) => edit((items) => items.map((x) => (x.id === id ? { ...x, ...next } : x)));
  const handleAdd = () => {
    const item = makeEmptyGmImprovement();
    edit((items) => [...items, item]);
  };
  return (
    <>
      <Hint>Additional possible improvements to Stonetop, revealed by the GM.</Hint>
      <Items label="Other improvements" items={list} name={(x) => `Improvement ${list.indexOf(x) + 1}`} update={edit}>
        {(x) => (
          <>
            <Check selected={x.completed} onChange={(completed) => patch(x.id, { completed })}>
              Completed
            </Check>
            <Field label="Title" value={x.title} onChange={(title) => patch(x.id, { title })} />
            <Field label="Summary" area value={x.summary} onChange={(summary) => patch(x.id, { summary })} />
            <Hint>When it is completed, add it to:</Hint>
            <Picks
              label="Category"
              count={1}
              value={CATEGORIES.filter((c) => c.value === x.category).map((c) => c.value)}
              onChange={(v) => patch(x.id, { category: v[0] ?? null })}
              options={CATEGORIES}
            />
            <Field label="Requirements" area value={x.requirements} onChange={(requirements) => patch(x.id, { requirements })} />
            <Field label="Effects" area value={x.effects} onChange={(effects) => patch(x.id, { effects })} />
          </>
        )}
      </Items>
      <Action onPress={handleAdd}>Add improvement</Action>
    </>
  );
}
