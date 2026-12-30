// The parts that a player can add to a character: what is in the sections of their tabs (`inserts.tsx`).
import type { ComponentType } from 'react';
import { Check, Field, Hint } from '@dice-jar/browser';
import { Picks, Row, type SectionProps } from '@dice-jar/app';
import { INSERT_INSTINCT_OPTIONS, INSERT_PURPOSE_OPTIONS, STRANGE_APPETITE_PICKS, THRALL_INSTINCT_OPTIONS } from '@/lib/insertSharedData';
import {
  GHOST_CONSEQUENCE_LABELS,
  GHOST_MOVES,
  POLTERGEIST_MOVE,
  REVENANT_CONSEQUENCE_LABELS,
  REVENANT_MOVES,
  THRALL_MARK_DEFINITIONS,
  THRALL_MOVES,
} from '@/rules/moves/inserts';
import type { Sheet } from './character';
import { Checks } from './custom/Checks';
import { Choices } from './custom/Choices';
import { Book, Said } from './custom/Rules';
import { options } from './fields';
import { UNDEAD_KEYS, features, type Undead } from './inserts';
import { editFeatures } from './marks';
import { Move } from './moves';

type Props = SectionProps<Sheet>;
type Body = ComponentType<Props>;

/** The Revenant and the Ghost have the same parts, with keys of their own. */
const UNDEAD = {
  Revenant: { ...UNDEAD_KEYS.Revenant, moves: REVENANT_MOVES, consequences: REVENANT_CONSEQUENCE_LABELS },
  Ghost: { ...UNDEAD_KEYS.Ghost, moves: GHOST_MOVES, consequences: GHOST_CONSEQUENCE_LABELS },
};
/** A consequence that another one opens. */
const NEEDS: Record<string, string> = { unstable: 'breakdown', insatiable: 'strange-appetites' };
const APPETITE = 'appetite:';

const instinctOf = (kind: Undead): Body => {
  const { instinct } = UNDEAD[kind];
  return ({ record, up }) => (
    <Choices
      label={`Instinct of the ${kind}`}
      value={features(record)[instinct]}
      onChange={(v) => editFeatures(up)((f) => void (f[instinct] = v))}
      options={options(INSERT_INSTINCT_OPTIONS)}
    />
  );
};

const movesOf = (kind: Undead): Body => {
  const { moves } = UNDEAD[kind];
  return ({ record, up, act }) => (
    <>
      <Hint>You gain all of the following:</Hint>
      {moves.map((move) => (
        <Move key={move.id} record={record} up={up} act={act} move={move} />
      ))}
    </>
  );
};

const purposeOf = (kind: Undead): Body => {
  const { purpose, names } = UNDEAD[kind];
  return ({ record, up }) => {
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
  };
};

const consequencesOf = (kind: Undead): Body => {
  const { marks, consequences } = UNDEAD[kind];
  return ({ record, up, act }) => {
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
  };
};

export const RevenantInstinct = instinctOf('Revenant');
export const RevenantMoves = movesOf('Revenant');
export const RevenantPurpose = purposeOf('Revenant');
export const RevenantConsequences = consequencesOf('Revenant');
export const GhostInstinct = instinctOf('Ghost');
export const GhostMoves = movesOf('Ghost');
export const GhostPurpose = purposeOf('Ghost');
export const GhostConsequences = consequencesOf('Ghost');

export function ThrallMaster({ record, up }: Props) {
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

export function ThrallMoves({ record, up, act }: Props) {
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

export function ThrallMarks({ record, up, act }: Props) {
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

export const ThrallInstinct: Body = ({ record, up }) => (
  <Choices
    label="Instinct of the Thrall"
    value={features(record).thrallInstinct}
    onChange={(v) => editFeatures(up)((d) => void (d.thrallInstinct = v))}
    options={options(THRALL_INSTINCT_OPTIONS)}
  />
);
