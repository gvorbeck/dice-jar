// The parts that a player can add to any character, with the "+" beside the tabs (`custom/AddInsert.tsx`).
import { Check, EmptyState, Field, Hint } from '@dice-jar/browser';
import { Action, Picks, Row, type Section, type SectionProps } from '@dice-jar/app';
import {
  INSERT_INSTINCT_OPTIONS,
  INSERT_PURPOSE_OPTIONS,
  INSERTS,
  STRANGE_APPETITE_PICKS,
  THRALL_IMPULSE_OPTIONS,
  THRALL_INSTINCT_OPTIONS,
} from '@/lib/insertSharedData';
import {
  GHOST_CONSEQUENCE_LABELS,
  GHOST_MOVES,
  POLTERGEIST_MOVE,
  REVENANT_CONSEQUENCE_LABELS,
  REVENANT_MOVES,
  THRALL_MARK_DEFINITIONS,
  THRALL_MOVES,
} from '@/rules/moves/inserts';
import type { PlaybookFeatures } from '@/model';
import type { Sheet } from './character';
import { Checks } from './custom/Checks';
import { Choices } from './custom/Choices';
import { Book, Said } from './custom/Rules';
import { answer, isOpen, options, PICK_ONE, UNRESOLVED } from './fields';
import { editFeatures } from './marks';
import { Move } from './moves';
import { part } from './part';

type Props = SectionProps<Sheet>;
const has = (id: string) => (c: Sheet) => !!c.data.inserts?.includes(id);

/** The tab of an insert: a button that removes it, then its own sections. */
const insert = (id: string, sections: Section<Sheet>[]): Section<Sheet>[] =>
  [{ id, title: id, Body: ({ up }: Props) => <Remove id={id} up={up} /> }, ...sections].map((s) => ({ ...s, tab: id, when: has(id) }));

function Remove({ id, up }: Pick<Props, 'up'> & { id: string }) {
  const handleRemove = () =>
    up((c) => {
      c.data.inserts = (c.data.inserts ?? []).filter((x) => x !== id);
      if (id === 'Followers') delete c.data.playbookFeatures?.followers;
    });
  return (
    <Action
      confirm={`This will remove the ${id} tab from this character sheet.${id === 'Followers' ? ' All followers and their data will be permanently lost.' : ''}`}
      onPress={handleRemove}
    >
      Remove {id}
    </Action>
  );
}

/** The Revenant and the Ghost have the same parts, with keys of their own. */
const UNDEAD = {
  Revenant: {
    instinct: 'revenantInstinct',
    purpose: 'revenantPurpose',
    names: 'revenantPurposeName',
    marks: 'revenantConsequences',
    moves: REVENANT_MOVES,
    consequences: REVENANT_CONSEQUENCE_LABELS,
  },
  Ghost: {
    instinct: 'ghostInstinct',
    purpose: 'ghostPurpose',
    names: 'ghostPurposeName',
    marks: 'ghostConsequences',
    moves: GHOST_MOVES,
    consequences: GHOST_CONSEQUENCE_LABELS,
  },
} as const;
/** A consequence that another one opens. */
const NEEDS: Record<string, string> = { unstable: 'breakdown', insatiable: 'strange-appetites' };
const APPETITE = 'appetite:';

const features = (c: Sheet): PlaybookFeatures => c.data.playbookFeatures ?? {};
const INSTINCT = { ...PICK_ONE, title: 'Instinct', ask: 'Choose 1, replaces playbook instinct' };

const undead = (kind: keyof typeof UNDEAD): Section<Sheet>[] => {
  const { instinct, purpose, names, marks, moves, consequences } = UNDEAD[kind];
  return insert(kind, [
    {
      ...INSTINCT,
      id: `${kind}-instinct`,
      missing: (c) => isOpen(features(c)[instinct]) && UNRESOLVED,
      Body: ({ record, up }) => (
        <Choices
          label={`Instinct of the ${kind}`}
          value={features(record)[instinct]}
          onChange={(v) => editFeatures(up)((f) => void (f[instinct] = v))}
          options={options(INSERT_INSTINCT_OPTIONS)}
        />
      ),
    },
    {
      id: `${kind}-moves`,
      title: 'Moves',
      Body: ({ record, up, act }) => (
        <>
          <Hint>You gain all of the following:</Hint>
          {moves.map((move) => (
            <Move key={move.id} record={record} up={up} act={act} move={move} />
          ))}
        </>
      ),
    },
    {
      id: `${kind}-purpose`,
      title: 'Terrible Purpose',
      ...PICK_ONE,
      missing: (c) => isOpen(features(c)[purpose]) && UNRESOLVED,
      Body: ({ record, up }) => {
        const f = features(record);
        const edit = editFeatures(up);
        const more = (o: (typeof INSERT_PURPOSE_OPTIONS)[number]) => (
          <>
            <Field
              label={o.namePrompt}
              placeholder={o.namePlaceholder}
              value={f[names]?.[o.value] ?? ''}
              onChange={(v) => edit((d) => void ((d[names] ??= {})[o.value] = v))}
            />
            <Book>{o.triggers.join('\n\n')}</Book>
          </>
        );
        return (
          <Choices
            label="Terrible Purpose"
            value={f[purpose]}
            onChange={(v) => edit((d) => void (d[purpose] = v))}
            options={INSERT_PURPOSE_OPTIONS.map((o) => ({ value: o.value, label: o.label, more: o.value === f[purpose] && more(o) }))}
          />
        );
      },
    },
    {
      id: `${kind}-consequences`,
      title: 'Consequences',
      Body: ({ record, up, act }) => {
        const f = features(record);
        const edit = editFeatures(up);
        const on = f[marks] ?? {};
        const handleAppetite = (v: string) =>
          edit((d) => {
            const next = (d[marks] ??= {});
            for (const id of Object.keys(next)) if (id.startsWith(APPETITE)) delete next[id];
            next[APPETITE + v] = true;
          });
        return (
          <>
            <Checks
              label={`Consequences of the ${kind}`}
              items={consequences.map((x) => ({ ...x, off: !!NEEDS[x.id] && !on[NEEDS[x.id]!] && 'Another consequence opens it' }))}
              marks={on}
              update={(change) => edit((d) => change((d[marks] ??= {})))}
            />
            {kind === 'Revenant' && on['strange-appetites'] && (
              <Picks
                label="Strange Appetites: pick 1"
                value={STRANGE_APPETITE_PICKS.find((o) => on[APPETITE + o.value])?.value ?? ''}
                onChange={handleAppetite}
                options={STRANGE_APPETITE_PICKS}
              />
            )}
            {kind === 'Ghost' && on['poltergeist'] && (
              <Move
                record={record}
                up={up}
                act={act}
                move={POLTERGEIST_MOVE}
                uses={{ value: f.ghostPoltergeistFury ?? 0, onChange: (n) => edit((d) => void (d.ghostPoltergeistFury = n)) }}
              />
            )}
          </>
        );
      },
    },
  ]);
};

function Master({ record, up }: Props) {
  return (
    <>
      <Hint>
        The Thing Below that you called upon? The one that plucked your soul from the Last Door and hides you from the Pale Hunter? It owns
        you now.
      </Hint>
      <Field
        label="Your master's name and titles"
        placeholder="Name your master, along with any titles that you know…"
        value={features(record).thrallMaster ?? ''}
        onChange={(v) => editFeatures(up)((d) => void (d.thrallMaster = v))}
      />
    </>
  );
}

function ThrallMoves({ record, up, act }: Props) {
  const favor = {
    value: features(record).thrallFavor ?? 0,
    onChange: (n: number) => editFeatures(up)((d) => void (d.thrallFavor = n)),
  };
  return (
    <>
      <Hint>You gain all of the following:</Hint>
      {THRALL_MOVES.map((move) => (
        <Move key={move.id} record={record} up={up} act={act} move={move} uses={move.id === 'thrall-favor' ? favor : undefined} />
      ))}
    </>
  );
}

function ThrallMarks({ record, up, act }: Props) {
  const f = features(record);
  const edit = editFeatures(up);
  return (
    <>
      <Hint>
        When you first gain this insert, the GM will choose 1 Mark for you, based on your master&apos;s nature. Gain more when a move tells
        you.
      </Hint>
      {THRALL_MARK_DEFINITIONS.map((mark) => {
        const never = !!f.thrallMarksCrossedOff?.[mark.id];
        const pick = {
          on: !!f.thrallMarksGained?.[mark.id],
          given: never && 'Crossed off',
          onChange: (v: boolean) => edit((d) => void ((d.thrallMarksGained ??= {})[mark.id] = v)),
        };
        return (
          <Row key={mark.id} className="mark">
            <Move record={record} up={up} act={act} move={mark} pick={pick} />
            <Check selected={never} onChange={(v) => edit((d) => void ((d.thrallMarksCrossedOff ??= {})[mark.id] = v))}>
              <Said>Can never gain: {mark.name}</Said>
            </Check>
          </Row>
        );
      })}
    </>
  );
}

const Unknown = () => <EmptyState>This version cannot show the insert. Load the page again.</EmptyState>;

export const insertSections: Section<Sheet>[] = [
  ...undead('Revenant'),
  ...undead('Ghost'),
  ...insert('Thrall', [
    { id: 'Thrall-master', title: 'Your Master', Body: Master },
    {
      ...INSTINCT,
      id: 'Thrall-instinct',
      missing: (c) => isOpen(features(c).thrallInstinct) && UNRESOLVED,
      Body: ({ record, up }) => (
        <Choices
          label="Instinct of the Thrall"
          value={features(record).thrallInstinct}
          onChange={(v) => editFeatures(up)((d) => void (d.thrallInstinct = v))}
          options={options(THRALL_INSTINCT_OPTIONS)}
        />
      ),
    },
    answer({
      id: 'Thrall-impulse',
      title: 'Impulse',
      ask: "Choose 1, Ask the GM to choose 1, to represent your master's nature and will",
      options: THRALL_IMPULSE_OPTIONS,
      at: 'thrallImpulse',
      own: 'thrallImpulseCustom',
    }),
    { id: 'Thrall-moves', title: 'Moves', Body: ThrallMoves },
    { id: 'Thrall-marks', title: 'Marks', Body: ThrallMarks },
  ]),
  ...insert('Followers', [{ id: 'Followers-list', title: 'Followers', Body: part(() => import('./followers')) }]),
  { id: 'unknown', title: 'Other inserts', when: (c) => !!c.data.inserts?.some((id) => !INSERTS.includes(id)), Body: Unknown },
];
