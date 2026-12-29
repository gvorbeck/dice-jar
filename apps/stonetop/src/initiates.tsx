// The Initiates of Danu, of a Blessed with the background Initiate: one section for each.
import { EmptyState, Field, Hint, NumField } from '@dice-jar/browser';
import { Picks, Row, type Section, type SectionProps } from '@dice-jar/app';
import { INITIATES, type InitiateConfig } from '@/rules/blessed';
import type { Sheet } from './character';
import { Book, Fact, Name } from './custom/Rules';
import { Loyalty } from './fields';
import { editFeatures } from './marks';

type Props = SectionProps<Sheet>;
const TAB = { tab: 'Initiates of Danu' };
/** The pronoun that the player writes. Its text is in `pronoun_text`. */
const OWN = '___';
const chosen = (c: Sheet, id: string) => c.data.background === 'initiate' && !!c.data.backgroundChoices?.includes(id);

const initiate = (who: InitiateConfig): Section<Sheet> => ({
  ...TAB,
  id: `initiate-${who.value}`,
  title: who.name,
  when: (c) => chosen(c, who.value),
  Body: ({ record, up }: Props) => {
    const f = record.data.playbookFeatures ?? {};
    const edit = editFeatures(up);
    const id = who.value;
    const picks = f.initiatePicks?.[id] ?? {};
    const pick = (next: Record<string, string>) => edit((d) => void Object.assign(((d.initiatePicks ??= {})[id] ??= {}), next));
    return (
      <>
        <Row className="initiate">
          <Hint>{who.tags}</Hint>
          <Row className="tally">
            <NumField
              label={`HP (max ${who.hpMax})`}
              max={who.hpMax}
              value={Number(f.initiateHp?.[id] || who.hpMax)}
              onChange={(n) => edit((d) => void ((d.initiateHp ??= {})[id] = String(n)))}
            />
          </Row>
          <Fact label="HP">{`${who.hpMax} **Armor** ${who.armor}`}</Fact>
          <Fact label="Damage">{who.damage}</Fact>
          <Fact label="Instinct">{who.instinct}</Fact>
          <Book>{who.moves.map((m) => `- ${m}`).join('\n')}</Book>
          <Fact label="Cost">{who.cost}</Fact>
          <Loyalty value={f.initiateLoyalty?.[id]} onChange={(n) => edit((d) => void ((d.initiateLoyalty ??= {})[id] = n))} />
        </Row>
        <Hint>Pick 1 on each line:</Hint>
        <Row className="lines">
          {who.pickLines.map(({ key, label, options }) => {
            const line = (
              <Picks
                key={key}
                label={`${label} of ${who.name}`}
                value={picks[key] ?? ''}
                onChange={(v) => pick({ [key]: v })}
                options={options.filter((o) => o !== OWN).map((o) => ({ value: o, label: o }))}
              />
            );
            if (key !== 'pronoun') return line;
            return (
              <Row key={key} className="pronoun">
                {line}
                <Field
                  className="own-pronoun"
                  label="Own pronoun"
                  placeholder={OWN}
                  value={picks['pronoun_text'] ?? ''}
                  onChange={(v) => pick({ pronoun: OWN, pronoun_text: v })}
                />
              </Row>
            );
          })}
          <Row className="rites">
            <Name>rites of…</Name>
            <Picks
              label={`Rites of ${who.name}`}
              count={1}
              value={who.rites.filter((r) => r === f.initiateRites?.[id])}
              onChange={(rites) => edit((d) => void ((d.initiateRites ??= {})[id] = rites[0] ?? ''))}
              options={who.rites.map((r) => ({ value: r, label: r }))}
            />
          </Row>
        </Row>
      </>
    );
  },
});

const None = () => <EmptyState>Choose your initiates in your background.</EmptyState>;

export const initiateSections: Section<Sheet>[] = [
  ...INITIATES.map(initiate),
  {
    ...TAB,
    id: 'initiates-of-danu',
    title: 'Initiates of Danu',
    when: (c) => c.data.background === 'initiate' && !INITIATES.some((i) => chosen(c, i.value)),
    Body: None,
  },
];
