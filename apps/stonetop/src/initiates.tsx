// The Initiates of Danu, of a Blessed with the background Initiate.
import { Counter, EmptyState, Field, Hint } from '@dice-jar/browser';
import { Facts, Picks, Row, type SectionProps } from '@dice-jar/app';
import { INITIATES, type InitiateConfig } from '@/rules/blessed';
import type { Sheet } from './character';
import { Name } from './custom/Rules';
import { editFeatures } from './marks';

type Props = SectionProps<Sheet>;
/** The pronoun that the player writes. Its text is in `pronoun_text`. */
const OWN = '___';

export default function Initiates({ record, up }: Props) {
  const chosen = record.data.backgroundChoices ?? [];
  const people = INITIATES.filter((i) => chosen.includes(i.value));
  if (!people.length) return <EmptyState>Choose your initiates in your background.</EmptyState>;
  return people.map((who) => <Initiate key={who.value} record={record} up={up} who={who} />);
}

function Initiate({ record, up, who }: Pick<Props, 'record' | 'up'> & { who: InitiateConfig }) {
  const f = record.data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  const id = who.value;
  const picks = f.initiatePicks?.[id] ?? {};
  const pick = (key: string, v: string) => edit((d) => void (((d.initiatePicks ??= {})[id] ??= {})[key] = v));
  return (
    <Row className="initiate">
      <Name>{who.name}</Name>
      <Hint>{who.tags}</Hint>
      <Counter
        label="HP"
        showMax
        max={who.hpMax}
        value={Number(f.initiateHp?.[id] || who.hpMax)}
        onChange={(n) => edit((d) => void ((d.initiateHp ??= {})[id] = String(n)))}
      />
      <Counter
        className="counter--boxes"
        label="Loyalty"
        value={f.initiateLoyalty?.[id] ?? 0}
        max={3}
        onChange={(n) => edit((d) => void ((d.initiateLoyalty ??= {})[id] = n))}
      />
      <Facts
        rows={[
          { label: 'Armor', value: who.armor },
          { label: 'Damage', value: who.damage },
          { label: 'Instinct', value: who.instinct },
          { label: 'Moves', value: who.moves.join(', ') },
          { label: 'Cost', value: who.cost },
        ]}
      />
      {who.pickLines.map(({ key, label, options }) => (
        <Picks
          key={key}
          label={`${label} of ${who.name}`}
          value={picks[key] ?? ''}
          onChange={(v) => pick(key, v)}
          options={options.map((o) => ({ value: o, label: o === OWN ? 'Own pronoun' : o }))}
        />
      ))}
      {picks['pronoun'] === OWN && (
        <Field label="Own pronoun" value={picks['pronoun_text'] ?? ''} onChange={(v) => pick('pronoun_text', v)} />
      )}
      <Picks
        label={`Rites of ${who.name}`}
        count={1}
        value={who.rites.filter((r) => r === f.initiateRites?.[id])}
        onChange={(rites) => edit((d) => void ((d.initiateRites ??= {})[id] = rites[0] ?? ''))}
        options={who.rites.map((r) => ({ value: r, label: r }))}
      />
    </Row>
  );
}
