// The Marshal's crew: the sections of its tab.
import { Check, Counter, ErrorNote, Field, NumField } from '@dice-jar/browser';
import { Row, type Section, type SectionProps } from '@dice-jar/app';
import type { CharacterData } from '@/model';
import { BACKGROUND_FORCED_MOVES, BACKGROUND_GRANTED_CREW_TAGS } from '@/rules/moves';
import {
  COST_OPTIONS,
  CREW_DAMAGE_DICE,
  CREW_HP_BASE,
  CREW_PEOPLE,
  CREW_SIZE,
  INSTINCT_OPTIONS,
  INVENTORY_ITEMS,
  TAG_ITEMS,
} from '@/rules/crew';
import { Divider, Text } from '@/ui';
import type { Sheet } from './character';
import { Checks } from './custom/Checks';
import { Marked } from './custom/Rules';
import { answer, Gear } from './fields';
import { Line, Thing } from './inventory';
import { editFeatures } from './marks';
import { useProsperity } from './prosperity';

type Props = SectionProps<Sheet>;
const TAB = { tab: 'Crew' };
const VETERAN = 'marshal-veteran-crew';
const HEROES = 'marshal-heroes-to-the-last';

/** A move that is no longer picked leaves its checks behind, and a background can give Veteran Crew. */
const has = (data: CharacterData, move: string, check: string) =>
  (!!data.typeMoves?.[move] || !!BACKGROUND_FORCED_MOVES.marshal?.[data.background ?? '']?.includes(move)) &&
  !!data.typeMoveCheckList?.[move]?.[check];

function Numbers({ record: { data }, up }: Props) {
  const f = data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  const hpMax = CREW_HP_BASE + (has(data, VETERAN, 'marshal-vc-hp') ? 2 : 0) + (has(data, HEROES, 'marshal-httl-hp') ? 4 : 0);
  const steps = Number(has(data, VETERAN, 'marshal-vc-damage')) + Number(has(data, HEROES, 'marshal-httl-damage'));
  return (
    <>
      <Line>
        Your Crew is a half-dozen strong by default. Treat them as a follower with the *group* tag. All starting values here are subject to
        change in play.
      </Line>
      <Row className="tally">
        <NumField
          label="HP"
          hint={`Max [${hpMax}]`}
          max={hpMax}
          value={Number(f.crewHp || CREW_HP_BASE)}
          onChange={(v) => edit((d) => void (d.crewHp = String(v)))}
        />
        <NumField
          label="Armor"
          hint="(starts at 0)"
          value={Number(f.crewArmor ?? 0)}
          onChange={(v) => edit((d) => void (d.crewArmor = String(v)))}
        />
        <Row className="tally__read">
          <Text as="span">Damage</Text> <Text as="span">{CREW_DAMAGE_DICE[steps]!}</Text> <Text as="span">(starts at d6)</Text>
        </Row>
      </Row>
    </>
  );
}

function Tags({ record: { data }, up }: Props) {
  const f = data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  const granted = BACKGROUND_GRANTED_CREW_TAGS.marshal?.[data.background ?? ''];
  const max = has(data, VETERAN, 'marshal-vc-tags') ? 4 : 2;
  // Possible when the limit goes down after the picks.
  const over = TAG_ITEMS.filter((t) => t.id !== granted && f.crewTags?.[t.id]).length - max;
  return (
    <>
      <Line>{`Your crew starts with *group*, a tag granted by your background, plus ${max} more of your choice.`}</Line>
      <ErrorNote>{over > 0 && `${over} too many tags selected.`}</ErrorNote>
      <Checks
        label={`Pick ${max} more tags`}
        max={max}
        items={TAG_ITEMS.map((t) => ({ ...t, given: t.id === granted }))}
        marks={f.crewTags}
        update={(change) => edit((d) => change((d.crewTags ??= {})))}
      />
      <Row className="small-fields">
        {[0, 1].map((i) => (
          <Field
            key={i}
            label={`Custom tag ${i + 1}`}
            placeholder="Custom tag"
            value={f.crewTagsCustom?.[i] ?? ''}
            onChange={(v) => edit((d) => void (d.crewTagsCustom = [0, 1].map((n) => (n === i ? v : (d.crewTagsCustom?.[n] ?? '')))))}
          />
        ))}
      </Row>
      <Check
        selected={!!data.typeMoveCheckList?.[HEROES]?.['marshal-httl-exceptional']}
        disabled={!data.typeMoves?.[HEROES]}
        onChange={(v) => up((d) => void (((d.data.typeMoveCheckList ??= {})[HEROES] ??= {})['marshal-httl-exceptional'] = v))}
      >
        <Marked>exceptional *(requires Heroes to the Last)*</Marked>
      </Check>
    </>
  );
}

/** Changes entry `i` of a list with a fixed length. The other entries stay as they are stored now. */
const setAt = <T,>(size: number, now: readonly T[] | undefined, i: number, next: T, empty: T): T[] =>
  Array.from({ length: size }, (_, n) => (n === i ? next : (now?.[n] ?? empty)));

const ITEM = { checked: false, text: '' };
function Inventory({ record, up }: Props) {
  const f = record.data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  const uses = 4 + useProsperity();
  return (
    <>
      <Line>3 ◈ or fewer is a light load; 4-6 ◈ is a normal load; 7-9 ◈ is a heavy load.</Line>
      <Divider />
      <Row className="pack">
        {INVENTORY_ITEMS.map(({ id, label, weight = 1 }) => {
          const on = !!f.crewInventoryChecked?.[id];
          return (
            <Check key={id} selected={on} onChange={(v) => edit((d) => void ((d.crewInventoryChecked ??= {})[id] = v))}>
              <Thing weight={weight} on={on}>
                {label}
              </Thing>
            </Check>
          );
        })}
        {f.crewInventoryChecked?.['supplies'] && (
          <Row className="supplies">
            {Array.from({ length: CREW_SIZE }, (_, i) => (
              <Counter
                key={i}
                className="counter--boxes"
                label={`Supplies, individual ${i + 1}`}
                value={f.crewSuppliesUses?.[i] ?? 0}
                max={uses}
                onChange={(v) => edit((d) => void (d.crewSuppliesUses = setAt(CREW_SIZE, d.crewSuppliesUses, i, v, 0)))}
              />
            ))}
          </Row>
        )}
        <Gear
          items={Array.from({ length: 8 }, (_, i) => f.crewCustomItems?.[i] ?? ITEM)}
          onChange={(i, { text, checked }) =>
            edit((d) => {
              // Text marks the item, and an empty item is not marked.
              const typed = text !== (d.crewCustomItems?.[i] ?? ITEM).text;
              d.crewCustomItems = setAt(8, d.crewCustomItems, i, { text, checked: typed ? !!text : checked }, ITEM);
            })
          }
        />
      </Row>
    </>
  );
}

const PERSON = { name: '', tag: '', traits: '' };
function Individuals({ record, up }: Props) {
  const people = record.data.playbookFeatures?.crewIndividuals;
  return (
    <>
      <Text size="xs" font="serif" color="muted" leading="normal">
        When one stands out, give them a name, a tag, and one or more traits.
      </Text>
      {CREW_PEOPLE.map((text) => (
        <Line key={text}>{text}</Line>
      ))}
      <Row className="people">
        {Array.from({ length: CREW_SIZE }, (_, i) => {
          const x = people?.[i] ?? PERSON;
          const save = (key: keyof typeof PERSON) => (v: string) =>
            editFeatures(up)((d) => {
              const now = d.crewIndividuals?.[i] ?? PERSON;
              d.crewIndividuals = setAt(CREW_SIZE, d.crewIndividuals, i, { ...now, [key]: v }, PERSON);
            });
          return (
            <Row key={i} className="small-fields small-fields--card">
              <Field label={`Individual ${i + 1}`} placeholder="Name" value={x.name} onChange={save('name')} />
              <Field label="Tag" placeholder="Tag" value={x.tag} onChange={save('tag')} />
              <Field label="Traits" placeholder="Traits" area rows={3} value={x.traits} onChange={save('traits')} />
            </Row>
          );
        })}
      </Row>
    </>
  );
}

export const crewSections: Section<Sheet>[] = [
  { ...TAB, id: 'crew', title: 'Crew', Body: Numbers },
  { ...TAB, id: 'crew-tags', title: 'Tags', Body: Tags },
  answer({ ...TAB, id: 'crew-instinct', title: 'Instinct', options: INSTINCT_OPTIONS, at: 'crewInstinct', own: 'crewInstinctCustom' }),
  answer({
    ...TAB,
    id: 'crew-cost',
    title: 'Cost',
    options: COST_OPTIONS,
    at: 'crewCost',
    own: 'crewCostCustom',
    loyalty: 'crewLoyalty',
  }),
  { ...TAB, id: 'crew-inventory', title: 'Inventory', Body: Inventory },
  { ...TAB, id: 'crew-people', title: 'Individuals', Body: Individuals },
];
