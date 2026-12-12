import { describe, expect, it } from 'vitest';
import { allSkills, isBlank, isCreated, missing, newCharacter, parseCharacter, summary, type Character } from './character';

/** A Marine with everything character creation (PSG pp. 4-5) asks for. */
const done = (over: Partial<Character> = {}): Character => ({
  ...newCharacter(),
  created: true,
  name: 'Okafor',
  className: 'marine',
  stats: { strength: 30, speed: 31, intellect: 32, combat: 33 },
  saves: { sanity: 20, fear: 21, body: 22 },
  health: 14,
  healthMax: 18,
  skills: ['Firearms'],
  loadout: 3,
  trinket: 10,
  patch: 20,
  credits: 140,
  ...over,
});

describe('parseCharacter', () => {
  it('reads what newCharacter makes', () => expect(parseCharacter(newCharacter())).toEqual(newCharacter()));
  it('rejects Stress over 20, an unknown class, a loadout row past 9 and unknown shapes', () => {
    const c = newCharacter();
    expect(() => parseCharacter({ ...c, stress: 21 })).toThrow();
    expect(() => parseCharacter({ ...c, className: 'pilot' })).toThrow();
    expect(() => parseCharacter({ ...c, loadout: 10 })).toThrow();
    expect(() => parseCharacter({ ...c, version: 2 })).toThrow();
    expect(() => parseCharacter('x')).toThrow();
  });
});

describe('missing', () => {
  it('lists the creation steps in order for a new character', () => {
    expect(missing(newCharacter())).toEqual([
      'Roll your Stats and Saves.',
      'Select a class.',
      'Roll your Health.',
      'Choose your bonus Skills.',
      'Roll your Loadout.',
      'Roll your Trinket, Patch and Credits.',
      'Enter a name.',
    ]);
  });
  it('is empty for a finished one', () => expect(missing(done())).toEqual([]));
  it('asks an Android for its -10 Stat and a Scientist for its +5 Stat (p. 4)', () => {
    expect(missing(done({ className: 'android', skills: ['Hacking'] }))).toEqual(['Select the Stat for -10.']);
    expect(missing(done({ className: 'scientist', skills: [] }))).toEqual(['Select the Stat for +5.', 'Choose your bonus Skills.']);
  });
  it('wants a name that is more than spaces', () => expect(missing(done({ name: '  ' }))).toEqual(['Enter a name.']));
});

describe('summary and skills', () => {
  it('copies what the crew page lists', () => {
    expect(summary(done({ name: ' Okafor ', wounds: 1 }))).toEqual({
      name: 'Okafor',
      className: 'marine',
      health: 14,
      healthMax: 18,
      stress: 2,
      wounds: 1,
      woundsMax: 3,
    });
  });
  it('puts the class skills before the picks (p. 5)', () =>
    expect(allSkills(done())).toEqual(['Military Training', 'Athletics', 'Firearms']));
});

describe('isCreated', () => {
  it('follows the flag that Finish character sets, not the fields', () => {
    expect(isCreated(newCharacter())).toBe(false);
    expect(isCreated(done({ name: '' }))).toBe(true);
  });
});

describe('isBlank', () => {
  it('is true only before anything was rolled, picked or written', () => {
    expect(isBlank(newCharacter())).toBe(true);
    expect(isBlank(done())).toBe(false);
    expect(isBlank({ ...newCharacter(), name: 'Okafor' })).toBe(false);
    expect(isBlank({ ...newCharacter(), className: 'marine' })).toBe(false);
    expect(isBlank({ ...newCharacter(), stats: { strength: 30, speed: 30, intellect: 30, combat: 30 } })).toBe(false);
    expect(isBlank({ ...newCharacter(), credits: 40 })).toBe(false);
    expect(isBlank({ ...newCharacter(), notes: 'x' })).toBe(false);
    expect(isBlank({ ...newCharacter(), created: true })).toBe(false);
  });
});
