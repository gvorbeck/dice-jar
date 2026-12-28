// The sections of one playbook that are only checks, picks and answers.
import { Fragment } from 'react';
import { Field, Hint } from '@dice-jar/browser';
import { Picks, type Section, type SectionProps } from '@dice-jar/app';
import { bigMagicCount } from '@/lib/bigMagic';
import type { PlaybookType } from '@/model';
import { IS_LINES, OFFERING_ITEMS, POUCH_TRAITS, SHRINE_OPTIONS } from '@/rules/blessed';
import { EXTRAS, type AnswerPrompt, type Extra } from '@/rules/extras';
import type { Sheet } from './character';
import { Book } from './custom/Rules';
import { Checks } from './fields';
import { editFeatures } from './marks';

type Props = SectionProps<Sheet>;

/** One section for each list in `rules/extras.ts`. */
export const extrasOf = (playbook: PlaybookType): Section<Sheet>[] =>
  (EXTRAS[playbook] ?? []).map((extra) => ({
    id: extra.featureKey,
    title: extra.title,
    tab: 'Playbook',
    Body: ({ record, up }) => <Lists record={record} up={up} extra={extra} />,
  }));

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
  return (
    <>
      <Book>{extra.intro}</Book>
      {groups.map(({ heading, intro, label, items, max, needs, answerPrompts }, i) => (
        <Fragment key={i}>
          <Book>{[heading, intro, label].filter(Boolean).join('\n\n')}</Book>
          <Checks
            label={label ?? `${title} ${i + 1}`}
            items={items.map((x) => ({ id: x.id, label: x.label, off: !!needs && !marks?.[needs] && 'Check the line above first' }))}
            max={max}
            marks={marks}
            update={(change) => edit((d) => change((d[featureKey] ??= {})))}
          />
          {answers(answerPrompts)}
        </Fragment>
      ))}
      <Book>{extra.answersIntro ?? ''}</Book>
      {answers(extra.answerPrompts)}
      <Book>{extra.outro ?? ''}</Book>
    </>
  );
}

export function EarthMother({ record, up }: Props) {
  const f = record.data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  return (
    <>
      <Book>
        {
          "Danu has long been revered by all peoples, though not always worshipped or served by priests. In Stonetop's Pavilion of the Gods, Danu's shrine is… (choose 1)"
        }
      </Book>
      <Picks
        label="The shrine is…"
        value={f.earthMotherShrine ?? ''}
        onChange={(v) => edit((d) => void (d.earthMotherShrine = v))}
        options={SHRINE_OPTIONS.map((o) => ({ value: o, label: o }))}
      />
      <Hint>What do the folk of Stonetop leave as offerings? (choose 2–3)</Hint>
      <Checks
        label="Offerings"
        max={3}
        items={OFFERING_ITEMS.map((o) => ({ id: o, label: o }))}
        marks={f.earthMotherOfferings}
        update={(change) => edit((d) => change((d.earthMotherOfferings ??= {})))}
      />
    </>
  );
}

export function SacredPouch({ record, up }: Props) {
  const f = record.data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  const picks = 1 + bigMagicCount(record.data);
  // Before Big Magic there was one trait, stored as text.
  const first = () => (f.sacredPouchTrait ? { [f.sacredPouchTrait]: true } : {});
  return (
    <>
      <Book>
        {
          "Your sacred pouch (*magical*) doesn't take up space in your inventory. It can hold up to 3 Stock (sacred herbs, powders, stones, pigments, chalks, clay, and so forth). Each time you gain an even-numbered level, your pouch can hold +1 Stock. When ***anyone but you looks inside your sacred pouch and touches the materials therein***, the Stock is ruined.\n\nWhen you **have a few days of downtime in familiar terrain**, you may replenish your Stock.\n\nWhen you **Forage**, you can produce Stock instead of provisions."
        }
      </Book>
      <Hint>Your sacred pouch is… (choose 1 on each line)</Hint>
      {IS_LINES.map(({ key, label, options }) => (
        <Picks
          key={key}
          label={label}
          value={f.sacredPouchIs?.[key] ?? ''}
          onChange={(v) => edit((d) => void ((d.sacredPouchIs ??= {})[key] = v))}
          options={options.map((o) => ({ value: o, label: o }))}
        />
      ))}
      <Hint>What remarkable trait does it possess? (choose {picks})</Hint>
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
