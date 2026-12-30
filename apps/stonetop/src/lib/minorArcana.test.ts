import { describe, expect, it } from 'vitest';
import { isMinorUnlocked, newMinorEntry, requirementKeys } from '@/lib/minorArcana';
import type { MinorArcanum } from '@/model';

const arcanum = (over: Partial<MinorArcanum>): MinorArcanum => ({
  id: 'x',
  name: 'X',
  description: '',
  requirements: ['one', 'two', 'three'],
  move: { name: 'M', text: '' },
  ...over,
});
const entry = (...keys: string[]) => ({ id: 'x', requirementsChecked: Object.fromEntries(keys.map((k) => [k, true])) });

describe('minor arcana', () => {
  it('gives each repeat of a requirement its own box, and each one counts', () => {
    const hand = arcanum({ requirementRepeats: { 2: 3 } });
    expect(requirementKeys(hand)).toEqual([['req0'], ['req1'], ['req2-0', 'req2-1', 'req2-2']]);
    expect(isMinorUnlocked(hand, entry('req0', 'req1', 'req2-0', 'req2-1'))).toBe(false);
    expect(isMinorUnlocked(hand, entry('req0', 'req1', 'req2-0', 'req2-1', 'req2-2'))).toBe(true);
  });

  it('unlocks with any one group, and not with a part of a group', () => {
    const bottle = arcanum({ unlockGroups: [[0], [1, 2]] });
    expect(isMinorUnlocked(bottle, entry('req2'))).toBe(false);
    expect(isMinorUnlocked(bottle, entry('req0'))).toBe(true);
    expect(isMinorUnlocked(bottle, entry('req1', 'req2'))).toBe(true);
  });

  it('unlocks at a count of boxes, or at the last circle', () => {
    expect(isMinorUnlocked(arcanum({ requirementsUnlockAt: 2 }), entry('req0'))).toBe(false);
    expect(isMinorUnlocked(arcanum({ requirementsUnlockAt: 2 }), entry('req0', 'req2'))).toBe(true);
    const circles = arcanum({ marksTracker: { label: 'circles', max: 3 } });
    expect(isMinorUnlocked(circles, { ...entry('req0', 'req1', 'req2'), marksValue: 2 })).toBe(false);
    expect(isMinorUnlocked(circles, { ...entry(), marksValue: 3 })).toBe(true);
  });

  it('starts a follower with full HP and the Loyalty of the book', () => {
    const follower = { name: 'F', tags: '', instinct: '', hp: 6, hpCount: 3, loyalty: 3, loyaltyStart: 1 };
    const made = newMinorEntry(arcanum({ move: { name: 'M', text: '', tracker: { label: 'Sway', max: 3 }, follower } }));
    expect(made).toEqual({ id: 'x', requirementsChecked: {}, trackerValue: 0, followerHp: [6, 6, 6], followerLoyalty: 1 });
  });
});
