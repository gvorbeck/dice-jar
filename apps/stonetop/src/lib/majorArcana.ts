import { applyConsequenceActions, hasConsequenceActions, type ConsequenceActionResult } from '@/lib/consequenceActions';
import type { ArcanaMajorEntry } from '@/model';
import { MAJOR_ARCANA } from '@/rules/arcana/major';

export const newMajorEntry = (id: string): ArcanaMajorEntry => ({ id, marksValue: 0, mysteryMovesChecked: {}, consequencesMarked: {} });

// Set an entry's marks and latch `everUnlocked` the first time marks reach the unlock threshold (the
// tracker's `unlockAt`, or its `max` when unspecified). Once latched it never clears, so an arcanum that
// erases all marks after each unlock keeps its Mysteries revealed. Never un-latches: erasing marks is
// the intended flow, not a mistake to undo.
export const withMarks = (entry: ArcanaMajorEntry, marksValue: number): ArcanaMajorEntry => {
  const marksTracker = MAJOR_ARCANA.find((m) => m.id === entry.id)?.frontTrackers.find((t) => t.role === 'marks');
  const threshold = marksTracker?.unlockAt ?? marksTracker?.max ?? 0;
  const everUnlocked = entry.everUnlocked || (threshold > 0 && marksValue >= threshold);
  return { ...entry, marksValue, everUnlocked };
};

/**
 * Marks or unmarks a box of an entry: a consequence, or a task of the front (`task-0`), which counts as a mark.
 * `effects` is what the character gets or loses with it. The caller saves both.
 */
export const toggleConsequence = (
  entry: ArcanaMajorEntry,
  id: string,
  checked: boolean,
): { entry: ArcanaMajorEntry; effects?: Pick<ConsequenceActionResult, 'dataPatch' | 'statDeltas'> } => {
  const consequencesMarked = { ...entry.consequencesMarked, [id]: checked };
  if (id.startsWith('task-')) {
    const marks = Object.entries(consequencesMarked).filter(([key, on]) => key.startsWith('task-') && on).length;
    return { entry: { ...withMarks(entry, marks), consequencesMarked } };
  }
  const arcanum = MAJOR_ARCANA.find((m) => m.id === entry.id);
  if (!arcanum || !hasConsequenceActions(arcanum, id)) return { entry: { ...entry, consequencesMarked } };
  const { clearedConsequenceIds, appliedChange, dataPatch, statDeltas } = applyConsequenceActions(
    arcanum,
    id,
    checked,
    entry.consequencesMarked ?? {},
    entry.consequencesApplied,
  );
  // A child cannot stay marked without its parent: clear its box, and each `id#n` box of a child with more than one.
  for (const key of Object.keys(consequencesMarked))
    if (clearedConsequenceIds.includes(key.split('#')[0]!)) consequencesMarked[key] = false;
  const applied = Object.keys(appliedChange).length > 0 && { consequencesApplied: { ...entry.consequencesApplied, ...appliedChange } };
  return { entry: { ...entry, consequencesMarked, ...applied }, effects: { dataPatch, statDeltas } };
};
