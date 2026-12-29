import type { DiceRollOutcome } from '@dice-jar/dice';
import { MAX_TOTAL } from '@dice-jar/firebase/limits';
import type { Result } from './types';

/** What the page shows and logs for free dice. A total that the log refuses is not logged. */
export const freeRoll = ({ notation, breakdown, total }: DiceRollOutcome): Result<unknown> =>
  Math.abs(total) > MAX_TOTAL
    ? { label: 'Dice', detail: 'That total is too large to log.' }
    : { label: notation, detail: `${breakdown} = ${total}`, total };
