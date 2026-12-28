// The rules of the sheet as `Result`s: each rolls first, and its `change` computes from the draft.
import { roll } from '@dice-jar/dice';
import type { Result } from '@dice-jar/app';
import type { Character } from '@/model/character';
import { check, raisedHpMax, raiseScores, type Ability } from '.';

type R = Result<Character>;

/** A check or an attack (pp. 6-7, 20). */
export const rollCheck = (c: Character, how: { ability: Ability | 'none'; edge: number; attack: boolean; target: number }): R =>
  check({ ...how, d20: roll('d20').total, score: how.ability === 'none' ? 0 : c.abilities[how.ability] });

/** p. 6: a level raises the picked scores and rerolls hit points with one d6 for each level. */
export const levelUp = (c: Character, picks: readonly Ability[]): R => {
  const level = c.level + 1;
  const total = roll(`${level}d6`).total;
  return {
    label: `Level ${level}`,
    detail: `maximum HP ${c.hpMax} → ${raisedHpMax(total, c.hpMax)}`,
    change: (d) => {
      d.level++;
      d.abilities = raiseScores(d.abilities, picks);
      d.hpMax = raisedHpMax(total, d.hpMax);
    },
  };
};
