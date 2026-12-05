import { describe, expect, it } from 'vitest';
import { HOMEFRONT_MOVES } from './homefront';

describe('Seasons Change', () => {
  // Book 1, p. 508 and p. 516: Fortunes reset to +1, or +0 if the steading is malcontent.
  it('resets Fortunes to +0 for a malcontent steading after each season roll', () => {
    const move = HOMEFRONT_MOVES.find((m) => m.id === 'seasons-change')!;
    const rolls = (move.body ?? []).flatMap((b) => ('text' in b && /rolls? \+Fortunes/.test(b.text) ? [b.text] : []));
    expect(rolls).toHaveLength(4);
    for (const text of rolls) expect(text).toContain('reset Fortunes to +1 (or +0 if the steading is malcontent)');
  });
});
