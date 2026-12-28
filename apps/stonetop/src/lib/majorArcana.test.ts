import { describe, it, expect, vi } from 'vitest';
import type { ArcanaMajorEntry } from '@/model';

// Tiny fixtures so withMarks resolves each entry's unlock threshold without pulling the real dataset:
// "cyclic" unlocks at its max (5, no unlockAt — the Rune-laden Scales shape); "per-mark" unlocks at 1.
vi.mock('@/rules/arcana/major', () => ({
  MAJOR_ARCANA: [
    { id: 'cyclic', name: 'Cyclic', description: '', frontTrackers: [{ id: 'marks', label: 'marks', max: 5, role: 'marks' }] },
    {
      id: 'per-mark',
      name: 'Per-mark',
      description: '',
      frontTrackers: [{ id: 'marks', label: 'marks', max: 4, role: 'marks', unlockAt: 1 }],
    },
    {
      id: 'orb',
      name: 'Orb',
      description: '',
      frontTrackers: [],
      back: {
        label: 'Back',
        sections: [
          {
            label: 'Consequences',
            content: [
              { id: 'scales', value: '', actions: [{ type: 'armor', amount: 1 }] },
              {
                id: 'eye',
                value: '',
                children: [{ id: 'eye-a', value: '', checkboxes: 2, actions: [{ type: 'permanentDebility', debility: 'miserable' }] }],
              },
            ],
          },
        ],
      },
    },
    { id: 'no-marks', name: 'No marks', description: '', frontTrackers: [] },
  ],
}));

import { toggleConsequence, withMarks } from './majorArcana';

const entryFor = (id: string, overrides: Partial<ArcanaMajorEntry> = {}): ArcanaMajorEntry => ({
  id,
  marksValue: 0,
  mysteryMovesChecked: {},
  consequencesMarked: {},
  ...overrides,
});

describe('withMarks', () => {
  it('latches everUnlocked when marks reach an unlockAt-less tracker max', () => {
    expect(withMarks(entryFor('cyclic'), 4).everUnlocked).toBe(false);
    expect(withMarks(entryFor('cyclic'), 5).everUnlocked).toBe(true);
  });

  it('latches at unlockAt, not max, when the tracker specifies one', () => {
    expect(withMarks(entryFor('per-mark'), 0).everUnlocked).toBe(false);
    expect(withMarks(entryFor('per-mark'), 1).everUnlocked).toBe(true);
  });

  it('stays latched after marks are erased back to zero', () => {
    const unlocked = withMarks(entryFor('cyclic'), 5);
    expect(unlocked.everUnlocked).toBe(true);
    // The book's "erase all marks" step: marks drop to 0 but the earned reward must stay revealed.
    const erased = withMarks(unlocked, 0);
    expect(erased.marksValue).toBe(0);
    expect(erased.everUnlocked).toBe(true);
  });

  it('never un-latches an already-unlocked entry, even below the threshold', () => {
    const entry = entryFor('cyclic', { everUnlocked: true });
    expect(withMarks(entry, 2).everUnlocked).toBe(true);
  });

  it('sets the new marks value on the returned entry', () => {
    expect(withMarks(entryFor('cyclic'), 3).marksValue).toBe(3);
  });

  it('does not latch when the arcanum has no marks tracker', () => {
    expect(withMarks(entryFor('no-marks'), 10).everUnlocked).toBe(false);
  });
});

describe('toggleConsequence', () => {
  it('counts the tasks of the front as marks', () => {
    const one = toggleConsequence(entryFor('per-mark'), 'task-0', true);
    expect(one.entry).toMatchObject({ marksValue: 1, everUnlocked: true, consequencesMarked: { 'task-0': true } });
    expect(one.effects).toBeUndefined();
    expect(toggleConsequence(one.entry, 'task-0', false).entry.marksValue).toBe(0);
  });

  it('gives armor once, and takes it back', () => {
    const on = toggleConsequence(entryFor('orb'), 'scales', true);
    expect(on.effects?.statDeltas).toEqual({ statArmor: 1 });
    expect(toggleConsequence(on.entry, 'scales', false).effects?.statDeltas).toEqual({ statArmor: -1 });
  });

  it('clears each box of a child with its parent, and the debility that it gave', () => {
    const marked = entryFor('orb', { consequencesMarked: { eye: true, 'eye-a': true, 'eye-a#1': true } });
    const { entry, effects } = toggleConsequence(marked, 'eye', false);
    expect(entry.consequencesMarked).toEqual({ eye: false, 'eye-a': false, 'eye-a#1': false });
    expect(effects?.dataPatch).toMatchObject({ debilityMiserable: false });
  });

  it('only marks the box of a consequence without effects', () => {
    expect(toggleConsequence(entryFor('orb'), 'eye', true).effects?.dataPatch ?? {}).toEqual({});
    expect(toggleConsequence(entryFor('no-marks'), 'other', true)).toEqual({
      entry: entryFor('no-marks', { consequencesMarked: { other: true } }),
    });
  });
});
