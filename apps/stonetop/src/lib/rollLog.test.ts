import { describe, expect, it } from 'vitest';
import { readRoll, toLogged } from './rollLog';

const fight = {
  characterId: 'fox',
  characterName: 'Wynn',
  moveName: 'Defy Danger',
  stat: 'DEX',
  dice: [3, 5],
  mod: 2,
  total: 10,
  mode: 'normal',
  band: '10+',
  createdAt: 5,
};
const line = (over: object) => {
  const { label, detail, total } = readRoll('r', { ...fight, ...over });
  return `${label}: ${detail} / ${total}`;
};

it('logs the short name of a page that is nobody’s sheet', () => {
  const roll = { label: '2d6', detail: '[3, 5] = 8', total: 8 };
  expect(toLogged({ ...roll, characterId: 'gm', characterName: 'GM Playbook' })).toMatchObject({
    characterName: 'GM',
    breakdown: '[3, 5]',
  });
  expect(toLogged({ ...roll, characterId: 'steading', characterName: 'Steading Playbook' }).characterName).toBe('Steading');
  expect(toLogged({ ...roll, characterId: 'fox', characterName: 'Wynn' }).characterName).toBe('Wynn');
});

describe('a line of the log', () => {
  it('shows the move, the stat and the working', () => {
    expect(readRoll('r1', fight)).toEqual({
      id: 'r1',
      characterId: 'fox',
      characterName: 'Wynn',
      label: 'Defy Danger +DEX',
      detail: '3+5+2 = 10 (10+)',
      total: 10,
      createdAt: 5,
    });
  });

  it('leaves out the die that advantage drops, and shows every die of an older roll', () => {
    expect(line({ mode: 'adv', dice: [1, 4, 6], dropped: 0, total: 12 })).toBe('Defy Danger +DEX (adv): 4+6+2 = 12 (10+) / 12');
    expect(line({ mode: 'dis', dice: [1, 4, 6], total: 7, band: '7-9' })).toBe('Defy Danger +DEX (dis): 1+4+6+2 = 7 (7-9) / 7');
  });

  it('shows a loss, a resource in place of the stat, a roll with no stat, and a burned roll', () => {
    expect(line({ mod: -1, total: 7 })).toContain('3+5-1 = 7');
    expect(line({ resource: 'Prosperity', stat: 'nothing' })).toContain('Defy Danger +Prosperity:');
    expect(line({ stat: 'nothing', mod: 0, total: 8, band: null })).toBe('Defy Danger: 3+5 = 8 / 8');
    expect(line({ burned: true })).toContain('(10+) burned brightly');
  });

  it('shows dice that a player typed', () => {
    expect(
      line({ moveName: '', stat: 'nothing', dice: [], mod: 0, band: null, notation: '4d6', breakdown: '[6, 5, 3, 1]', total: 15 }),
    ).toBe('4d6: [6, 5, 3, 1] = 15 / 15');
  });

  it('does not call the GM or the steading a character, because the log would say that it is deleted', () => {
    expect(readRoll('r', { ...fight, characterId: 'gm', characterName: 'GM' })).toMatchObject({ characterId: '', characterName: 'GM' });
    expect(readRoll('r', { ...fight, characterId: 'steading' }).characterId).toBe('');
  });
});

describe('a roll of a sheet', () => {
  it('keeps the fields of a move, and reads back as it was shown', () => {
    const { characterId, characterName, total, createdAt: _, ...data } = fight;
    const stored = toLogged({ characterId, characterName, label: 'x', detail: 'y', total, data });
    expect(stored).toMatchObject({ ...data, characterId, characterName, total, id: expect.stringMatching(/^fox-/) });
    expect(stored).not.toHaveProperty('label');
    expect(readRoll('r', stored).label).toBe('Defy Danger +DEX');
  });

  it('stores typed dice as their notation and working', () => {
    const stored = toLogged({ characterId: 'gm', characterName: 'GM', label: '2d6+1', detail: '[3, 4] + 1 = 8', total: 8 });
    expect(readRoll('r', stored)).toMatchObject({ label: '2d6+1', detail: '[3, 4] + 1 = 8', total: 8 });
  });
});
