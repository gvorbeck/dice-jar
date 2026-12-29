// The sections that every playbook has, with the lists of its own.
import { useEffect, useState } from 'react';
import { Check, Counter, Field, Hint, useUndoToast } from '@dice-jar/browser';
import { Picks, Row, type SectionProps } from '@dice-jar/app';
import type { BackgroundOption, CharacterData, ChoiceConfig } from '@/model';
import { APPEARANCE_OPTIONS } from '@/rules/characterCreation/appearanceOptions';
import { BACKGROUND_OPTIONS } from '@/rules/characterCreation/backgroundOptions';
import { INSTINCT_OPTIONS } from '@/rules/characterCreation/instinctOptions';
import { INTRODUCTIONS_OPTIONS } from '@/rules/characterCreation/introductionsOptions';
import { PLACE_OF_ORIGIN_OPTIONS } from '@/rules/characterCreation/placeOfOriginOptions';
import { levelOf } from '@/rules/level';
import type { Sheet } from './character';
import { Choices } from './custom/Choices';
import { List, Text } from '@/ui';
import { Book, Idle, Marked, Summary } from './custom/Rules';
import { Checks } from './custom/Checks';
import { options, OrOwn } from './fields';

type Props = SectionProps<Sheet>;

/** The most choices at this level. A background can open its choices later. */
const maxChoices = ({ max, levelGatedMax }: ChoiceConfig, level: number) =>
  levelGatedMax ? (levelGatedMax.filter(([from]) => level >= from).at(-1)?.[1] ?? 0) : max;

/** A new background clears the choices. Uses and answers stay with their own background. */
export function Background({ record, up }: Props) {
  const { data, playbook } = record;
  const undo = useUndoToast();
  const chosen = data.backgroundChoices ?? [];
  const handlePick = (value: string) => {
    if (value === data.background) return;
    const before = { background: data.background ?? '', backgroundChoices: chosen };
    up((c) => void Object.assign(c.data, { background: value, backgroundChoices: [] }));
    if (chosen.length) undo('Background changed, choices cleared', () => up((c) => void Object.assign(c.data, before)));
  };
  const more = (o: BackgroundOption) => {
    const off = o.value !== data.background;
    const { choices, freeText } = o;
    return (
      <>
        {o.uses !== undefined && (
          <Idle off={off}>
            <Counter
              className="counter--boxes"
              label={`${o.title}: uses`}
              value={data.backgroundUses?.[o.value] ?? 0}
              max={o.uses}
              onChange={(n) => up((c) => void ((c.data.backgroundUses ??= {})[o.value] = n))}
            />
          </Idle>
        )}
        {choices?.items
          .filter((x) => x.locked)
          .map((x) => (
            <Check key={x.value} selected disabled onChange={() => undefined}>
              <Marked>{x.label}</Marked>
            </Check>
          ))}
        {choices && (
          <Picks
            label={`${o.title}: choices`}
            count={off ? 0 : maxChoices(choices, levelOf(record))}
            value={off ? [] : chosen}
            onChange={(ids: string[]) => up((c) => void (c.data.backgroundChoices = ids))}
            options={choices.items.filter((x) => !x.locked).map((x) => ({ value: x.value, label: <Marked>{x.label}</Marked> }))}
          />
        )}
        <Book>{o.postContent ?? ''}</Book>
        {freeText && (
          <Field
            label={freeText.label}
            area
            disabled={off}
            value={data.backgroundFreeText?.[freeText.key] ?? ''}
            onChange={(v) => up((c) => void ((c.data.backgroundFreeText ??= {})[freeText.key] = v))}
          />
        )}
      </>
    );
  };
  return (
    <Choices
      label="Background"
      value={data.background}
      onChange={handlePick}
      options={(BACKGROUND_OPTIONS[playbook] ?? []).map((o) => ({
        value: o.value,
        label: o.title,
        text: <Book>{o.content}</Book>,
        more: more(o),
      }))}
    />
  );
}

/**
 * The note of a major arcanum that replaces the instinct. The book of the arcana is large, so it loads only for a character with one.
 * Until it is there, the note says so and the instinct stays read only.
 */
function useArcanumNote(data: CharacterData) {
  const [read, setRead] = useState<(data: CharacterData) => string | undefined>(() => () => 'The arcana are loading…');
  const has = !!data.arcanaMajor?.length;
  useEffect(() => {
    if (!has) return;
    import('@/lib/consequenceActions').then(
      ({ getMarkedInstinctOverride: find }) =>
        setRead(() => (d: CharacterData) => {
          const text = find(d);
          return text && `Replaced: ${text}`;
        }),
      () => setRead(() => () => 'The arcana did not load. Check your connection and load the page again.'),
    );
  }, [has]);
  return has ? read(data) : undefined;
}

/** The insert that replaces the instinct. One that the player removed keeps its answers, but replaces nothing. */
export const instinctFrom = ({ data }: Sheet) => {
  const f = data.playbookFeatures ?? {};
  return data.inserts?.find(
    (id) => (id === 'Revenant' && f.revenantInstinct) || (id === 'Ghost' && f.ghostInstinct) || (id === 'Thrall' && f.thrallInstinct),
  );
};

export function Instinct({ record, up }: Props) {
  const { data, playbook } = record;
  const note = useArcanumNote(data);
  const insert = instinctFrom(record);
  const why = note || (insert && `Replaced by your ${insert} instinct`);
  if (why) return <Hint>{why}</Hint>;
  return (
    <OrOwn
      label="Instinct"
      options={options(INSTINCT_OPTIONS[playbook] ?? [])}
      value={data.instinct}
      own={data.instinctCustom}
      onChange={(v, own) => up((c) => void Object.assign(c.data, { instinct: v, instinctCustom: own }))}
    />
  );
}

/** One look of each line of the book, or an own one. */
export const lookOf = ({ data, playbook }: Sheet) =>
  data.appearanceCustom || (APPEARANCE_OPTIONS[playbook] ?? []).map((_, i) => data.appearance?.[i] ?? '');

export function Appearance({ record, up }: Props) {
  const { data, playbook } = record;
  const [own, setOwn] = useState(!!data.appearanceCustom);
  const custom = own || !!data.appearanceCustom; // the text can come from another device
  const handleOwn = (v: boolean) => {
    setOwn(v);
    if (!v) up((c) => void (c.data.appearanceCustom = ''));
  };
  return (
    <>
      <Summary>{[lookOf(record)].flat().join(' • ')}</Summary>
      {(APPEARANCE_OPTIONS[playbook] ?? []).map((row, i) => (
        <Picks
          key={i}
          label={row.join(', ')}
          value={data.appearance?.[i] ?? ''}
          onChange={(v) => up((c) => void ((c.data.appearance ??= {})[i] = v))}
          options={row.map((o) => ({ value: o, label: o, off: custom && 'You describe it' }))}
        />
      ))}
      <Row className="own-look">
        <Check selected={custom} onChange={handleOwn}>
          Custom
        </Check>
        {custom && (
          <Field
            label="Custom appearance"
            placeholder="Describe your appearance…"
            value={data.appearanceCustom ?? ''}
            onChange={(v) => up((c) => void (c.data.appearanceCustom = v))}
          />
        )}
      </Row>
    </>
  );
}

export function Origin({ record, up }: Props) {
  return (
    <>
      <Hint>
        Stonetop is your home, or close enough, but where are you (or your family) from originally? Pick an origin, then choose a matching
        name or make up your own — edit it in the header above.
      </Hint>
      <Choices
        label="Place of origin"
        value={record.data.placeOfOrigin}
        onChange={(v) => up((c) => void (c.data.placeOfOrigin = v))}
        options={options(PLACE_OF_ORIGIN_OPTIONS[record.playbook] ?? [])}
      />
    </>
  );
}

/** The first session (Book 1, the playbooks). Steps 5, 7 and 8 have no answer. */
export function Introductions({ record, up }: Props) {
  const { data, playbook } = record;
  const list = INTRODUCTIONS_OPTIONS[playbook];
  if (!list) return null;
  /** One step: its text, the questions to pick from, and the answer. */
  const step = (n: number, text: string, items?: { id: string; text: string }[]) => (
    <Row className="step">
      <Text font="serif" color="muted" leading="tight">
        {text}
      </Text>
      {items && (
        <Checks
          label={`Questions of introduction ${n}`}
          items={items.map((x) => ({ id: x.id, label: x.text }))}
          marks={data.introductionQuestions}
          update={(change) => up((c) => change((c.data.introductionQuestions ??= {})))}
        />
      )}
      <Field
        label={`Your answer to introduction ${n}`}
        placeholder="Write your answer…"
        area
        value={data.introductionAnswers?.[`step-${n}`] ?? ''}
        onChange={(v) => up((c) => void ((c.data.introductionAnswers ??= {})[`step-${n}`] = v))}
      />
    </Row>
  );
  const pass = (text: string) => (
    <Text font="serif" color="muted" leading="tight">
      {text}
    </Text>
  );
  return (
    <>
      <Text font="serif" color="muted" leading="normal">
        Wait here for everyone else. When everyone&apos;s ready, take turns introducing your characters. When **someone reveals something
        and you want to know more**, ask them about it. When **someone asks you a question**, answer it truthfully.
      </Text>
      <List
        variant="numbered"
        items={[
          step(1, 'On your first turn, **introduce yourself** by name, pronouns, background, origin, and appearance.'),
          step(
            2,
            'On your second turn, **describe your special possessions** and how you contribute to the village (beyond working the fields).',
          ),
          step(3, list.step3),
          step(4, 'On your next turn, **answer one of the following**, naming one or more NPCs who live in Stonetop.', list.step4Questions),
          pass('Go around again. Answer another question from 4, or pass. When everyone has passed, go on.'),
          step(6, 'On your next turn, **ask your fellow PCs one of these**. When others ask you, answer as you like.', list.step6Questions),
          pass('Go around again. Ask another question from 6, or pass. When everyone has passed, go on.'),
          pass('Add your home to the steading playbook. When everyone is done, let spring break forth!'),
        ]}
      />
    </>
  );
}
