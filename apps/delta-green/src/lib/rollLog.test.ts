import { expect, it } from 'vitest';
import { readRoll, toEntry } from './rollLog';

const base = { agentId: 'a', agentName: 'ALPHA', createdAt: 5 };
const read = (data: object) => {
  const { label, detail, total } = readRoll('r', { ...base, ...data });
  return [label, detail, total];
};

it('writes a test in the shape that the rules and the bot know', () => {
  const roll = { characterId: 'a', characterName: 'ALPHA', label: 'Law', detail: 'x', total: 7 };
  expect(toEntry({ ...roll, label: 'x'.repeat(130) }).label).toHaveLength(120); // the cap of the rules
  expect(toEntry(roll, { chance: 40, penalty: 20, outcome: 'success' })).toEqual({
    agentId: 'a',
    agentName: 'ALPHA',
    label: 'Law',
    roll: 7,
    chance: 40,
    penalty: 20,
    outcome: 'success',
  });
});

it('reads a test, and the dice and losses of the Discord bot', () => {
  expect(readRoll('r', { ...base, label: 'Law', roll: 7, chance: 40, penalty: 20, outcome: 'success' })).toEqual({
    id: 'r',
    createdAt: 5,
    characterId: 'a',
    characterName: 'ALPHA',
    label: 'Law 40% (−20)',
    detail: 'SUCCESS',
    total: 7,
  });
  expect(
    readRoll('r', { ...base, label: 'Law', roll: 7, chance: 40, penalty: 0, outcome: 'success', createdAt: { toMillis: () => 9 } })
      .createdAt,
  ).toBe(9);
  expect(read({ kind: 'dice', label: '2D6+1', dice: [4, 4], mod: 1, roll: 9 })).toEqual(['2D6+1 (4+4+1)', 'DICE', 9]);
  const loss = {
    kind: 'loss',
    stat: 'SAN',
    label: '0/1D6',
    dice: [6],
    mod: 0,
    roll: 6,
    from: 50,
    to: 44,
    notes: ['Insane'],
    cause: 'violence',
  };
  expect(read(loss)).toEqual(['SAN loss 0/1D6 (violence)', 'SAN 50 → 44. Insane', 6]);
  expect(read({ kind: 'damage', label: '1D10', dice: [7], mod: 0, roll: 7, hpFrom: 11, hpTo: 4 })).toEqual([
    'HP loss 1D10',
    'HP 11 → 4. Stunned (p. 55)',
    7,
  ]);
});
