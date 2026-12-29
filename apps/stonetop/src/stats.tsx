import { Check, ErrorNote, Hint, NumField } from '@dice-jar/browser';
import { Facts, Row, type SectionProps } from '@dice-jar/app';
import { Ready, Said } from './custom/Rules';
import { getPlaybook } from '@/lib/constants';
import { STAT_GROUPS, STATS } from '@/lib/stats';
import { statCap } from '@/lib/statCap';
import type { CharacterData } from '@/model';
import { levelOf, xpToLevel } from '@/rules/level';
import type { Sheet } from './character';

type NumName = (typeof STATS)[number]['field'] | 'statHp' | 'statArmor' | 'statXp' | 'statLevel';

/** What the title says while a box is empty. HP, armor and XP start with a number. */
export const statsMissing = ({ data }: Sheet) =>
  STATS.some(({ field }) => !data[field]) && 'All stat fields must be filled in before play.';

/** The app stores each number as text. Empty text is a box that nobody filled in, so it is not 0. */
export function Stats({ record, up }: SectionProps<Sheet>) {
  const { data, playbook } = record;
  const level = levelOf(record);
  const book = getPlaybook(playbook);
  const cap = statCap(data.typeMoves);
  const values = STATS.map(({ field }) => data[field] ?? '');
  // Potential for Greatness, of the Would-Be Hero, raises both.
  const great = playbook === 'would-be-hero' ? data.typeMoveCheckListLevels?.['wbh-potential-for-greatness'] : undefined;
  const hpMax = (book?.hpMax ?? 0) + (great?.['pfg-hp'] ? 4 : 0);
  const xp = Number(data.statXp ?? 0);
  const need = xpToLevel(level);
  return (
    <>
      <Hint>
        Assign these scores: {playbook === 'would-be-hero' ? '1, 0, 0, 0, 0, -1' : '2, 1, 1, 0, 0, -1'}. When a debility is marked, you roll
        with disadvantage.
      </Hint>
      <ErrorNote>
        {values.some((v) => Number(v) > cap) && `A stat is above +${cap}. Improved Stat stops at +2; Superior Stat (level 6) allows +3.`}
      </ErrorNote>
      {STAT_GROUPS.map(({ fields, debilityKey, debilityLockedKey, debilityLabel }) => (
        <Row key={debilityKey} className="stat-pair">
          {fields.map((s) => (
            // A stat that is above the cap stays as it is, with the warning.
            <Num
              key={s.field}
              data={data}
              up={up}
              name={s.field}
              label={s.label}
              hint={`(${s.abbr})`}
              min={-9}
              max={Math.max(cap, Number(data[s.field] ?? 0))}
            />
          ))}
          <Check
            selected={!!data[debilityLockedKey] || !!data[debilityKey]}
            disabled={!!data[debilityLockedKey]}
            onChange={(v) => up((c) => void (c.data[debilityKey] = v))}
          >
            {debilityLabel} <Said>({fields.map((s) => s.abbr).join(', ')})</Said>
            {data[debilityLockedKey] && ' (permanent)'}
          </Check>
        </Row>
      ))}
      <Row className="numbers">
        <Facts rows={[{ label: 'Damage', value: great?.['pfg-damage'] ? 'd8' : (book?.damage ?? '') }]} />
        <Num data={data} up={up} name="statHp" label={`HP (max ${hpMax})`} start={String(hpMax)} />
        <Num data={data} up={up} name="statArmor" label="Armor" start="0" />
        <Num data={data} up={up} name="statXp" label="XP" start="0" />
        <Num data={data} up={up} name="statLevel" label="Level" start="1" min={1} />
      </Row>
      {xp >= need ? (
        <Ready>{`Ready to level up! Spend ${need} XP during downtime at home to reach level ${level + 1}.`}</Ready>
      ) : (
        <Hint>{`Need ${need} XP to reach level ${level + 1} (${xp}/${need}).`}</Hint>
      )}
    </>
  );
}

type NumProps = Pick<SectionProps<Sheet>, 'up'> & {
  data: CharacterData;
  name: NumName;
  label: string;
  hint?: string;
  start?: string;
  min?: number;
  max?: number;
};
const Num = ({ data, up, name, label, hint, start, min = 0, max }: NumProps) => {
  const text = data[name] ?? start;
  return (
    <NumField
      label={label}
      hint={hint}
      min={min}
      max={max}
      value={text ? Number(text) : undefined}
      onChange={(v) => up((c) => void (c.data[name] = String(v)))}
    />
  );
};
