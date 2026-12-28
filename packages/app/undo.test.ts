import { expect, it } from 'vitest';
import { addStep, undoStep, type Step } from './undo';

const hero = { hp: 5, hpMax: 9, notes: '', lost: {} as Record<string, number>, tired: false, pack: [{ name: '', worn: false }] };
type Hero = typeof hero;
/** The steps after each change in turn, and the record that they end with. */
const play = (...changes: Partial<Hero>[]) => {
  let [steps, now]: [Step<Hero>[], Hero] = [[], hero];
  for (const change of changes) {
    const next = { ...now, ...change };
    steps = addStep(steps, { before: now, after: next });
    now = next;
  }
  return { steps, now, labels: steps.map((s) => s.label) };
};

it('names a step by what it changed, or by the rule that changed it', () => {
  expect(play({ hp: 4 }, { hpMax: 8 }, { lost: { STR: 1 } }, { tired: true }, { pack: [] }).labels).toEqual([
    'HP 5→4',
    'hp max 9→8',
    'STR 0→1',
    'tired',
    'pack',
  ]);
  expect(play({ lost: { 'left-arm:old': 1 } }).labels).toEqual(['lost']); // a key of the game is no name for a player
  expect(play({ hp: 4, hpMax: 8, tired: true }).labels).toEqual(['HP 5→4, hp max 9→8 +1']);
  expect(addStep([], { before: hero, after: { ...hero, hp: 1 }, label: 'Rest' })[0]!.label).toBe('Rest');
});

it('makes no step of typed text or of a change that changes nothing', () => {
  expect(play({ notes: 'a' }, {}).labels).toEqual([]);
  expect(addStep([], { before: hero, after: hero, label: 'Rest' })).toEqual([]);
});

it('makes one step of the text that is typed in one list', () => {
  const pack = (name: string) => ({ pack: [{ name, worn: false }] });
  const { steps, now } = play(pack('r'), pack('ro'), { hp: 4 });
  expect(steps.map((s) => s.label)).toEqual(['pack', 'HP 5→4']);
  expect(undoStep(steps[0]!, now)).toEqual({ ...hero, hp: 4 });
  // A line that is added is a step of its own.
  expect(play({ pack: [...hero.pack, ...hero.pack] }, { pack: [...hero.pack, { name: 'x', worn: false }] }).labels).toEqual([
    'pack',
    'pack',
  ]);
});

it('makes a step of each number that changes in one list', () => {
  const bonds = (...b: number[]) => ({ bonds: b });
  const steps = addStep(addStep([], { before: bonds(9, 9), after: bonds(8, 9) }), { before: bonds(8, 9), after: bonds(7, 9) });
  expect(steps.map((s) => s.label)).toEqual(['bonds', 'bonds']);
});

it('keeps 30 steps', () => {
  const { labels } = play(...Array.from({ length: 40 }, (_, i) => ({ hp: i + 6 })));
  expect([labels.length, labels[0]]).toEqual([30, 'HP 15→16']);
});

it('puts back what the step changed, and keeps the text typed after it', () => {
  const { steps } = play({ hp: 4, lost: { STR: 1 } });
  expect(undoStep(steps[0]!, { ...steps[0]!.after, notes: 'typed' })).toEqual({ ...hero, notes: 'typed' });
});

it('gives a new record when nothing is left to put back, because the page empties the old one', () => {
  const [step] = addStep([], { before: hero, after: { ...hero, notes: 'rolled' }, label: 'Roll' });
  const now = { ...hero, notes: 'typed' };
  expect(undoStep(step!, now)).toEqual(now);
  expect(undoStep(step!, now)).not.toBe(now);
});
