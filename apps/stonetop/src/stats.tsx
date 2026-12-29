import { Check, Counter, ErrorNote, Hint, Select } from '@dice-jar/browser';
import { Facts, type SectionProps } from '@dice-jar/app';
import { getPlaybook, STAT_GROUPS, STATS } from '@/lib/constants';
import { statCap } from '@/lib/statCap';
import type { CharacterData } from '@/model';
import { levelOf, xpToLevel } from '@/rules/level';
import type { Sheet } from './character';

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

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
  const save = (field: keyof Pick<CharacterData, 'statHp' | 'statArmor' | 'statXp'>) => (v: number) =>
    up((c) => void (c.data[field] = String(v)));
  return (
    <>
      <Hint>
        Assign these scores: {playbook === 'would-be-hero' ? '1, 0, 0, 0, 0, -1' : '2, 1, 1, 0, 0, -1'}. When a debility is marked, you roll
        with disadvantage.
      </Hint>
      {STATS.map(({ field, label }) => {
        const value = data[field] ?? '';
        const scores = [...new Set([-1, 0, 1, 2, ...(cap === 3 ? [3] : []), ...(value ? [Number(value)] : [])])];
        return (
          <Select
            key={field}
            visible
            label={label}
            placeholder="—"
            value={value}
            options={scores.map((n) => ({ value: String(n), label: signed(n) }))}
            onChange={(v) => up((c) => void (c.data[field] = v))}
          />
        );
      })}
      <ErrorNote>
        {values.some((v) => Number(v) > cap) && `A stat is above +${cap}. Improved Stat stops at +2; Superior Stat (level 6) allows +3.`}
      </ErrorNote>
      <ErrorNote>{values.includes('') && 'All stat fields must be filled in before play.'}</ErrorNote>
      {STAT_GROUPS.map(({ fields, debilityKey, debilityLockedKey, debilityLabel }) => (
        <Check
          key={debilityKey}
          selected={!!data[debilityLockedKey] || !!data[debilityKey]}
          disabled={!!data[debilityLockedKey]}
          onChange={(v) => up((c) => void (c.data[debilityKey] = v))}
        >
          {debilityLabel} ({fields.map((s) => s.abbr).join(', ')}){data[debilityLockedKey] && ' (permanent)'}
        </Check>
      ))}
      <Counter label={`HP (max ${hpMax})`} value={Number(data.statHp || hpMax)} onChange={save('statHp')} />
      <Counter label="Armor" value={Number(data.statArmor ?? 0)} onChange={save('statArmor')} />
      <Counter label="XP" value={xp} onChange={save('statXp')} />
      <Facts rows={[{ label: 'Damage', value: great?.['pfg-damage'] ? 'd8' : (book?.damage ?? '') }]} />
      <Hint>
        {xp >= need
          ? `Ready to level up! Spend ${need} XP during downtime at home to reach level ${level + 1}.`
          : `Need ${need} XP to reach level ${level + 1} (${xp}/${need}).`}
      </Hint>
    </>
  );
}
