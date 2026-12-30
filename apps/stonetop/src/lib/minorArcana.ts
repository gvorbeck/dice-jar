import type { ArcanaMinorEntry, MinorArcanum } from '@/model';

/** The keys of the boxes of each requirement. One line can have more than one box ("on three separate nights"). */
export const requirementKeys = ({ requirements, requirementRepeats }: MinorArcanum): string[][] =>
  requirements.map((_, i) => {
    const repeat = requirementRepeats?.[i] ?? 1;
    return Array.from({ length: repeat }, (_, n) => `req${i}` + (repeat > 1 ? `-${n}` : ''));
  });

/** Three ways to unlock, in this order: marked circles, any one group of requirements, or a count of checked boxes. */
export const isMinorUnlocked = (arcanum: MinorArcanum, { marksValue, requirementsChecked }: ArcanaMinorEntry): boolean => {
  const { marksTracker, unlockGroups, requirementsUnlockAt } = arcanum;
  if (marksTracker) return (marksValue ?? 0) >= marksTracker.max;
  const keys = requirementKeys(arcanum);
  const on = (key: string) => !!requirementsChecked?.[key];
  if (unlockGroups) return unlockGroups.some((group) => group.every((i) => keys[i]!.every(on)));
  return keys.flat().filter(on).length >= (requirementsUnlockAt ?? keys.flat().length);
};

/** A minor arcanum as a character gets it: its follower has full HP and the Loyalty of the book. */
export const newMinorEntry = ({ id, marksTracker, move }: MinorArcanum): ArcanaMinorEntry => {
  const { tracker, follower } = move;
  return {
    id,
    requirementsChecked: {},
    ...(marksTracker && { marksValue: 0 }),
    ...(tracker && { trackerValue: 0 }),
    ...(follower && { followerHp: Array.from({ length: follower.hpCount ?? 1 }, () => follower.hp ?? 0) }),
    ...(follower?.loyaltyStart !== undefined && { followerLoyalty: follower.loyaltyStart }),
  };
};
