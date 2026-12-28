import { describe, expect, it } from 'vitest';
import { isBlank, isCreated, missingAt, newCharacter, parseCharacter, summary, type Character } from './character';

/** A character with everything PC Creation (p. 4) asks for. */
const done = (over: Partial<Character> = {}): Character => ({
  ...newCharacter(),
  created: true,
  name: 'Wren',
  abilities: { str: 1, dex: 0, con: 2, int: 0, wis: 0, cha: 0 },
  careers: ['acolyte', 'acrobat'],
  hp: 4,
  hpMax: 4,
  ...over,
});

describe('parseCharacter', () => {
  it('reads what newCharacter makes', () => expect(parseCharacter(newCharacter())).toEqual(newCharacter()));
  it('rejects a score above 10, a third career and unknown shapes', () => {
    const c = newCharacter();
    expect(() => parseCharacter({ ...c, abilities: { ...c.abilities, str: 11 } })).toThrow();
    expect(() => parseCharacter({ ...c, careers: ['a', 'b', 'c'] })).toThrow();
    expect(() => parseCharacter({ ...c, version: 2 })).toThrow();
    expect(() => parseCharacter('x')).toThrow();
  });
});

describe('summary', () => {
  it('copies what the game page lists', () => {
    expect(summary(done({ name: ' Wren ' }))).toEqual({ name: 'Wren', careers: 'acolyte, acrobat', level: 1, hp: 4, hpMax: 4 });
  });
});

describe('isCreated', () => {
  it('is false for a new character and true once Open sheet has set the flag', () => {
    expect(isCreated(newCharacter())).toBe(false);
    expect(isCreated(done())).toBe(true);
  });
  it('does not depend on the name or the gear, which change in play', () => {
    const items = Array.from({ length: 20 }, () => ({ name: 'loot', slots: 1, armor: false }));
    expect(isCreated(done({ name: '', items }))).toBe(true);
  });
  it('stays false part-way through creation, so the gear step is still there after a reload', () => {
    expect(isCreated({ ...done(), created: false })).toBe(false);
  });
});

describe('isBlank', () => {
  it('is true for a new character, and false once anything is placed, rolled, picked or written', () => {
    const c = newCharacter();
    expect(isBlank(c)).toBe(true);
    for (const change of [
      { abilities: { ...c.abilities, str: 1 } },
      { hpMax: 4 },
      { careers: ['acolyte'] },
      { coins: 10 },
      { items: [{ name: 'Helmet', slots: 1, armor: true }] },
      { name: 'Wren' },
      { description: 'tall' },
      { notes: 'owes a debt' },
      { created: true },
    ])
      expect(isBlank({ ...c, ...change })).toBe(false);
  });
  it('ignores spaces in text fields', () => {
    expect(isBlank({ ...newCharacter(), name: '  ', notes: '\n' })).toBe(true);
  });
});

// PC Creation (p. 4): 0 abilities and hit points, 1 careers, 2 gear, 3 the finishing touches (the name).
describe('missingAt', () => {
  const each = (c: Character) => [0, 1, 2, 3].map((step) => missingAt(step)(c));
  it('gives what each step of a new character has open, as one line', () =>
    expect(each(newCharacter())).toEqual(['Place 3 ability points. Roll hit points', 'Choose two careers', false, 'Name your character']));
  it('is false for a finished one', () => expect(each(done())).toEqual([false, false, false, false]));
  it('keeps abilities open until the hit points are rolled', () =>
    expect(each(done({ hpMax: 0 }))).toEqual(['Roll hit points', false, false, false]));
  it('wants two careers, and two different ones', () => {
    expect(each(done({ careers: ['acolyte'] }))).toEqual([false, 'Choose two careers', false, false]);
    expect(each(done({ careers: ['acolyte', 'acolyte'] }))).toEqual([false, 'Choose two different careers', false, false]);
  });
  it('allows only the gear the slots can carry', () => {
    const items = Array.from({ length: 13 }, () => ({ name: 'rope', slots: 1, armor: false })); // CON 2 gives 12 slots
    expect(each(done({ items }))).toEqual([false, false, 'Carry no more than your item slots', false]);
    expect(each(done({ items: items.slice(0, 12) }))).toEqual([false, false, false, false]);
  });
  it('wants a name that is more than spaces', () =>
    expect(each(done({ name: '  ' }))).toEqual([false, false, false, 'Name your character']));
});
