import { describe, expect, it } from 'vitest';
import { className, isBlank, isCreated, missing, newCharacter, parseCharacter, summary, type Character } from './character';

/** A character with everything creation (p. 21) asks for. */
const done = (over: Partial<Character> = {}): Character => ({
  ...newCharacter('heretical-priest'),
  hp: 6,
  hpMax: 6,
  silver: 90,
  items: [{ name: 'Sword', note: 'd6' }],
  ...over,
});

describe('parseCharacter', () => {
  it('reads what newCharacter makes', () => expect(parseCharacter(newCharacter())).toEqual(newCharacter()));
  it('rejects an ability above +6, an unknown class and unknown shapes', () => {
    const c = newCharacter();
    expect(() => parseCharacter({ ...c, abilities: { ...c.abilities, str: 7 } })).toThrow();
    expect(() => parseCharacter({ ...c, classId: 'paladin' })).toThrow();
    expect(() => parseCharacter({ ...c, version: 2 })).toThrow();
    expect(() => parseCharacter('x')).toThrow();
  });
  it('keeps a dead character: HP below 0 (p. 29)', () => expect(parseCharacter({ ...done(), hp: -1 }).hp).toBe(-1));
});

describe('missing', () => {
  it('asks for the rolls in book order, and not for a name (p. 21)', () => {
    expect(missing(newCharacter())).toEqual(['Roll abilities and hit points', 'Roll your equipment']);
    expect(missing(done())).toEqual([]);
  });
  it('allows no more than twice Strength + 8 items (p. 28)', () => {
    const items = Array.from({ length: 17 }, () => ({ name: 'rock', note: '' }));
    expect(missing(done({ items }))).toEqual(['Carry no more than twice Strength + 8 items, plus your containers']);
    expect(missing(done({ items: items.slice(0, 16) }))).toEqual([]);
  });
});

describe('summary', () => {
  it('copies what the game page lists', () => {
    expect(summary(done({ name: ' Karg ' }))).toEqual({ name: 'Karg', className: 'Heretical Priest', hp: 6, hpMax: 6 });
    expect(className(newCharacter())).toBe('');
    expect(isCreated(done({ created: true }))).toBe(true);
  });
});

describe('isBlank', () => {
  it('is a new character, with or without a class picked', () => {
    expect(isBlank(newCharacter())).toBe(true);
    expect(isBlank(newCharacter('pale-one'))).toBe(true);
  });
  it('is not once anything is rolled or written', () => {
    expect(isBlank(done())).toBe(false);
    expect(isBlank({ ...newCharacter(), name: 'Karg' })).toBe(false);
    expect(isBlank({ ...newCharacter(), background: ['a debt'] })).toBe(false);
    expect(isBlank({ ...newCharacter(), notes: 'x' })).toBe(false);
    expect(isBlank({ ...newCharacter(), created: true })).toBe(false);
  });
});
