import { rollNotation } from '@dice-jar/dice';
import { MAX_TOTAL } from '@dice-jar/firebase/limits';
import type { Result } from './types';

/** The dice that a player types. An error has no total, so the page shows it and does not log it. */
export const freeRoll = (dice: string): Result<unknown> => {
  const r = rollNotation(dice);
  if (!r.ok) return { label: 'Dice', detail: r.error };
  const { notation, breakdown, total } = r.outcome;
  if (Math.abs(total) > MAX_TOTAL) return { label: 'Dice', detail: 'That total is too large to log.' };
  return { label: notation, detail: `${breakdown} = ${total}`, total };
};
