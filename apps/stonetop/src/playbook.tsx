// The sections that every playbook has, with the lists of its own.
import { useEffect, useState } from 'react';
import { Check, Counter, ErrorNote, Field, Hint, useUndoToast } from '@dice-jar/browser';
import { Picks, type SectionProps } from '@dice-jar/app';
import { getPlaybook } from '@/lib/constants';
import type { CharacterData, ChoiceConfig } from '@/model';
import { APPEARANCE_OPTIONS } from '@/rules/characterCreation/appearanceOptions';
import { BACKGROUND_OPTIONS } from '@/rules/characterCreation/backgroundOptions';
import { INSTINCT_OPTIONS } from '@/rules/characterCreation/instinctOptions';
import { INTRODUCTIONS_OPTIONS } from '@/rules/characterCreation/introductionsOptions';
import { PLACE_OF_ORIGIN_OPTIONS } from '@/rules/characterCreation/placeOfOriginOptions';
import { levelOf } from '@/rules/level';
import type { Sheet } from './character';
import { Book, Marked } from './custom/Rules';
import { Checks, options, OrOwn } from './fields';

type Props = SectionProps<Sheet>;

export const About = ({ record }: Props) => <Book>{getPlaybook(record.playbook)?.description ?? ''}</Book>;

/** The most choices at this level. A background can open its choices later. */
const maxChoices = ({ max, levelGatedMax }: ChoiceConfig, level: number) =>
  levelGatedMax ? (levelGatedMax.filter(([from]) => level >= from).at(-1)?.[1] ?? 0) : max;

/** A new background clears the choices. Uses and answers stay with their own background. */
export function Background({ record, up }: Props) {
  const { data, playbook } = record;
  const undo = useUndoToast();
  const list = BACKGROUND_OPTIONS[playbook] ?? [];
  const chosen = data.backgroundChoices ?? [];
  const now = list.find((o) => o.value === data.background);
  const handlePick = (value: string) => {
    if (value === data.background) return;
    const before = { background: data.background ?? '', backgroundChoices: chosen };
    up((c) => void Object.assign(c.data, { background: value, backgroundChoices: [] }));
    if (chosen.length) undo('Background changed, choices cleared', () => up((c) => void Object.assign(c.data, before)));
  };
  const { choices, freeText } = now ?? {};
  return (
    <>
      <ErrorNote>{!now && 'Choose 1.'}</ErrorNote>
      <Picks
        label="Background"
        value={data.background ?? ''}
        onChange={handlePick}
        options={list.map((o) => ({ value: o.value, label: o.title, text: <Book>{o.content}</Book> }))}
      />
      {now?.uses !== undefined && (
        <Counter
          className="counter--boxes"
          label={`${now.title}: uses`}
          value={data.backgroundUses?.[now.value] ?? 0}
          max={now.uses}
          onChange={(n) => up((c) => void ((c.data.backgroundUses ??= {})[now.value] = n))}
        />
      )}
      {choices?.items
        .filter((x) => x.locked)
        .map((x) => (
          <Check key={x.value} selected disabled onChange={() => undefined}>
            <Marked>{x.label}</Marked>
          </Check>
        ))}
      {now && choices && (
        <Picks
          label={`${now.title}: choices`}
          count={maxChoices(choices, levelOf(record))}
          value={chosen}
          onChange={(ids: string[]) => up((c) => void (c.data.backgroundChoices = ids))}
          options={choices.items.filter((x) => !x.locked).map((x) => ({ value: x.value, label: <Marked>{x.label}</Marked> }))}
        />
      )}
      <Book>{now?.postContent ?? ''}</Book>
      {freeText && (
        <Field
          label={freeText.label}
          area
          value={data.backgroundFreeText?.[freeText.key] ?? ''}
          onChange={(v) => up((c) => void ((c.data.backgroundFreeText ??= {})[freeText.key] = v))}
        />
      )}
    </>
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

export function Instinct({ record, up }: Props) {
  const { data, playbook } = record;
  const f = data.playbookFeatures ?? {};
  const note = useArcanumNote(data);
  // An insert that the player removed keeps its answers, but replaces nothing.
  const insert = data.inserts?.find(
    (id) => (id === 'Revenant' && f.revenantInstinct) || (id === 'Ghost' && f.ghostInstinct) || (id === 'Thrall' && f.thrallInstinct),
  );
  const why = note || (insert && `Replaced by your ${insert} instinct`);
  const list = options(INSTINCT_OPTIONS[playbook] ?? []);
  if (why)
    return (
      <>
        <Hint>{why}</Hint>
        <Picks
          label="Instinct"
          value={data.instinct ?? ''}
          onChange={() => undefined}
          options={[...list, ...(data.instinctCustom ? [{ value: '__custom__', label: data.instinctCustom }] : [])].map((o) => ({
            ...o,
            off: 'Read only',
          }))}
        />
      </>
    );
  return (
    <OrOwn
      label="Instinct"
      options={list}
      value={data.instinct}
      own={data.instinctCustom}
      onChange={(v, own) => up((c) => void Object.assign(c.data, { instinct: v, instinctCustom: own }))}
    />
  );
}

export function Appearance({ record, up }: Props) {
  const { data, playbook } = record;
  const [own, setOwn] = useState(!!data.appearanceCustom);
  const rows = APPEARANCE_OPTIONS[playbook] ?? [];
  const custom = own || !!data.appearanceCustom; // the text can come from another device
  const handleOwn = (v: boolean) => {
    setOwn(v);
    if (!v) up((c) => void (c.data.appearanceCustom = ''));
  };
  return (
    <>
      <Hint>1 on each line, or make something up</Hint>
      {rows.map((row, i) => (
        <Picks
          key={i}
          label={row.join(', ')}
          value={data.appearance?.[i] ?? ''}
          onChange={(v) => up((c) => void ((c.data.appearance ??= {})[i] = v))}
          options={row.map((o) => ({ value: o, label: o, off: custom && 'You describe it' }))}
        />
      ))}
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
    </>
  );
}

export function Origin({ record, up }: Props) {
  return (
    <>
      <Hint>
        Stonetop is your home, or close enough, but where are you (or your family) from originally? Pick an origin, then choose a matching
        name or make up your own. Edit it at the top of the sheet.
      </Hint>
      <Picks
        label="Place of origin"
        value={record.data.placeOfOrigin ?? ''}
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
  const answer = (step: number) => (
    <Field
      label={`Your answer to introduction ${step}`}
      area
      value={data.introductionAnswers?.[`step-${step}`] ?? ''}
      onChange={(v) => up((c) => void ((c.data.introductionAnswers ??= {})[`step-${step}`] = v))}
    />
  );
  const questions = (step: number, items: { id: string; text: string }[]) => (
    <Checks
      label={`Questions of introduction ${step}`}
      items={items.map(({ id, text }) => ({ id, label: text }))}
      marks={data.introductionQuestions}
      update={(change) => up((c) => change((c.data.introductionQuestions ??= {})))}
    />
  );
  return (
    <>
      <Book>
        {
          "Wait here for everyone else. When everyone's ready, take turns introducing your characters. When **someone reveals something and you want to know more**, ask them about it. When **someone asks you a question**, answer it truthfully."
        }
      </Book>
      <Book>{'1. On your first turn, **introduce yourself** by name, pronouns, background, origin, and appearance.'}</Book>
      {answer(1)}
      <Book>
        {'2. On your second turn, **describe your special possessions** and how you contribute to the village (beyond working the fields).'}
      </Book>
      {answer(2)}
      <Book>{`3. ${list.step3}`}</Book>
      {answer(3)}
      <Book>{'4. On your next turn, **answer one of the following**, naming one or more NPCs who live in Stonetop.'}</Book>
      {questions(4, list.step4Questions)}
      {answer(4)}
      <Book>{'5. Go around again. Answer another question from 4, or pass. When everyone has passed, go on.'}</Book>
      <Book>{'6. On your next turn, **ask your fellow PCs one of these**. When others ask you, answer as you like.'}</Book>
      {questions(6, list.step6Questions)}
      {answer(6)}
      <Book>{'7. Go around again. Ask another question from 6, or pass. When everyone has passed, go on.'}</Book>
      <Book>{'8. Add your home to the steading playbook. When everyone is done, let spring break forth!'}</Book>
    </>
  );
}
