// The sections of one playbook that are only checks, picks and answers.
import { Fragment } from 'react';
import { Field } from '@dice-jar/browser';
import { Picks, Row, type Section, type SectionProps } from '@dice-jar/app';
import { bigMagicCount } from '@/lib/bigMagic';
import type { PlaybookType } from '@/model';
import { IS_LINES, OFFERING_ITEMS, POUCH_TRAITS, SHRINE_OPTIONS } from '@/rules/blessed';
import { EXTRAS, type AnswerPrompt, type Extra } from '@/rules/extras';
import type { Sheet } from './character';
import { Divider, Text } from '@/ui';
import { Name } from './custom/Rules';
import { Checks } from './custom/Checks';
import { editFeatures } from './marks';

type Props = SectionProps<Sheet>;

/** One section for each list in `rules/extras.ts`. */
export const extrasOf = (playbook: PlaybookType): Section<Sheet>[] =>
  (EXTRAS[playbook] ?? []).map((extra) => ({
    id: extra.featureKey,
    title: extra.title,
    tab: 'PC Playbook',
    Body: ({ record, up }) => <Lists record={record} up={up} extra={extra} />,
  }));

const small = (text: string) => (
  <Text key={text} size="xs" color="muted" leading="normal">
    {text}
  </Text>
);

function Lists({ record, up, extra }: Pick<Props, 'record' | 'up'> & { extra: Extra }) {
  const { featureKey, answerKey, groups, title } = extra;
  const f = record.data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  const marks = f[featureKey];
  const answers = (prompts: AnswerPrompt[] = []) =>
    answerKey &&
    prompts.map(({ key, label }) => (
      <Field
        key={key}
        label={label}
        area
        value={f[answerKey]?.[key] ?? ''}
        onChange={(v) => edit((d) => void ((d[answerKey] ??= {})[key] = v))}
      />
    ));
  const blurb = (text: string) =>
    extra.introVariant === 'xs' ? (
      small(text)
    ) : (
      <Text key={text} font="serif" color="muted" leading="normal">
        {text}
      </Text>
    );
  return (
    <>
      {extra.intro.split('\n\n').map(blurb)}
      {groups.map(({ heading, intro, label, items, max, needs, joined, answerPrompts }, i) => (
        <Fragment key={i}>
          {!joined && (i > 0 || heading) && <Divider />}
          {heading && small(heading)}
          {intro && small(intro)}
          {label && !joined && <Name>{label}</Name>}
          <Row className={joined ? `joined${needs ? ' joined--in' : ''}` : 'group'}>
            <Checks
              label={label ?? `${title} ${i + 1}`}
              items={items.map((x) => ({ id: x.id, label: x.label, off: !!needs && !marks?.[needs] && 'Check the line above first' }))}
              max={max}
              marks={marks}
              update={(change) => edit((d) => change((d[featureKey] ??= {})))}
            />
          </Row>
          {answers(answerPrompts)}
        </Fragment>
      ))}
      {extra.answerPrompts && <Divider />}
      {extra.answersIntro && blurb(extra.answersIntro)}
      {answers(extra.answerPrompts)}
      {extra.outro && blurb(extra.outro)}
    </>
  );
}

export function EarthMother({ record, up }: Props) {
  const f = record.data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  return (
    <>
      {small(
        "Danu has long been revered by all peoples, though not always worshipped or served by priests. In Stonetop's Pavilion of the Gods, Danu's shrine is…",
      )}
      {small('*(choose 1)*')}
      <Picks
        label="The shrine is…"
        value={f.earthMotherShrine ?? ''}
        onChange={(v) => edit((d) => void (d.earthMotherShrine = v))}
        options={SHRINE_OPTIONS.map((o) => ({ value: o, label: o }))}
      />
      <Divider />
      <Name>What do the folk of Stonetop leave as offerings?</Name>
      {small('*(choose 2–3)*')}
      <Row className="pairs">
        <Checks
          label="Offerings"
          max={3}
          items={OFFERING_ITEMS.map((o) => ({ id: o, label: o }))}
          marks={f.earthMotherOfferings}
          update={(change) => edit((d) => change((d.earthMotherOfferings ??= {})))}
        />
      </Row>
    </>
  );
}

const POUCH_TEXT = [
  "Your sacred pouch (*magical*) doesn't take up space in your inventory. It can hold up to 3 Stock (sacred herbs, powders, stones, pigments, chalks, clay, and so forth). Each time you gain an even-numbered level, your pouch can hold +1 Stock. When ***anyone but you looks inside your sacred pouch and touches the materials therein***, the Stock is ruined.",
  'When you **have a few days of downtime in familiar terrain**, you may replenish your Stock.',
  'When you **Forage**, you can produce Stock instead of provisions.',
];
export function SacredPouch({ record, up }: Props) {
  const f = record.data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  const picks = 1 + bigMagicCount(record.data);
  // Before Big Magic there was one trait, stored as text.
  const first = () => (f.sacredPouchTrait ? { [f.sacredPouchTrait]: true } : {});
  return (
    <>
      {POUCH_TEXT.map(small)}
      <Divider />
      {small('*Your sacred pouch is… (choose 1 on each line)*')}
      <Row className="lines">
        {IS_LINES.map(({ key, label, options }) => (
          <Picks
            key={key}
            label={label}
            value={f.sacredPouchIs?.[key] ?? ''}
            onChange={(v) => edit((d) => void ((d.sacredPouchIs ??= {})[key] = v))}
            options={options.map((o) => ({ value: o, label: o }))}
          />
        ))}
      </Row>
      {small(`*What remarkable trait does it possess? (choose ${picks})*`)}
      <Checks
        label="Traits of the pouch"
        max={picks}
        items={POUCH_TRAITS.map((o) => ({ id: o, label: o }))}
        marks={f.sacredPouchTraits ?? first()}
        update={(change) => edit((d) => change((d.sacredPouchTraits ??= first())))}
      />
    </>
  );
}
