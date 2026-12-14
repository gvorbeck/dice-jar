// Every expectation cites the Mothership Player's Survival Guide (PSG) page it comes from.
import { describe, expect, it } from 'vitest';
import { newCharacter, type Character } from '@/model/character';
import {
  armorPoints,
  damageReduction,
  gearFrom,
  injuryAt,
  atMaxWounds,
  check,
  clampStress,
  isOpen,
  leftToPick,
  loadoutItems,
  maxWounds,
  panics,
  pickClass,
  rollCredits,
  rollD100Row,
  rollD10Row,
  rollHealth,
  rollSaves,
  rollStats,
  save,
  skillBonus,
  skillsOfRank,
  stat,
  stimpak,
  stimpaksIn,
  takeHealth,
  togglePick,
  weaponsIn,
} from './index';
import { PATCHES } from './data/patches';
import { TRINKETS } from './data/trinkets';

const low = () => 0;
const high = () => 0.999;
const char = (over: Partial<Character> = {}): Character => ({ ...newCharacter(), ...over });
const rolled = { stats: { strength: 30, speed: 30, intellect: 30, combat: 30 }, saves: { sanity: 20, fear: 20, body: 20 } };

describe('rolls of character creation', () => {
  it('Stats are 2d10+25 and Saves 2d10+10 (p. 4)', () => {
    expect(rollStats(low)).toEqual({ strength: 27, speed: 27, intellect: 27, combat: 27 });
    expect(rollStats(high).combat).toBe(45);
    expect(rollSaves(low)).toEqual({ sanity: 12, fear: 12, body: 12 });
    expect(rollSaves(high).body).toBe(30);
  });
  it('Health is 1d10+10 and Credits 2d10 × 10 (p. 5)', () => {
    expect([rollHealth(low), rollHealth(high)]).toEqual([11, 20]);
    expect([rollCredits(low), rollCredits(high)]).toEqual([20, 200]);
  });
  it('table rolls read a d10 as 0-9 (p. 7) and a d100 as 0-99 (pp. 8-9)', () => {
    expect([rollD10Row(low), rollD10Row(high)]).toEqual([0, 9]);
    expect([rollD100Row(low), rollD100Row(high)]).toEqual([0, 99]);
  });
});

describe('class adjustments (p. 4)', () => {
  it('a Marine gets +10 Combat, +10 Body, +20 Fear and 3 Max Wounds', () => {
    const c = char({ ...rolled, className: 'marine' });
    expect([stat(c, 'combat'), save(c, 'body'), save(c, 'fear'), save(c, 'sanity')]).toEqual([40, 30, 40, 20]);
    expect(maxWounds(c)).toBe(3);
  });
  it('an Android takes -10 on the picked Stat, and a Scientist +5', () => {
    expect(stat(char({ ...rolled, className: 'android', pick: 'speed' }), 'speed')).toBe(20);
    expect(stat(char({ ...rolled, className: 'android', pick: 'speed' }), 'intellect')).toBe(50);
    expect(stat(char({ ...rolled, className: 'scientist', pick: 'intellect' }), 'intellect')).toBe(45);
  });
  it('a Teamster gets +5 to all Stats and +10 to all Saves, and keeps 2 Max Wounds', () => {
    const c = char({ ...rolled, className: 'teamster' });
    expect([stat(c, 'strength'), save(c, 'fear')]).toEqual([35, 30]);
    expect(maxWounds(c)).toBe(2);
  });
  it('an unrolled score stays 0, so the class adjustment does not show as a roll', () => {
    expect(stat(char({ className: 'marine' }), 'combat')).toBe(0);
    expect(save(char({ className: 'marine' }), 'fear')).toBe(0);
  });
});

describe('skills (pp. 5, 22-23)', () => {
  it('Trained adds 10, Expert 15 and Master 20', () => {
    expect([skillBonus('Zoology'), skillBonus('Firearms'), skillBonus('Command'), skillBonus('Nope')]).toEqual([10, 15, 20, 0]);
  });
  it('an Expert or Master skill needs one of its prerequisites', () => {
    expect(isOpen('Zoology', [])).toBe(true);
    expect(isOpen('Firearms', [])).toBe(false);
    expect(isOpen('Firearms', ['Rimwise'])).toBe(true);
    expect(isOpen('Nope', [])).toBe(false);
  });
  it('counts the picks still owed on the chosen path', () => {
    expect(leftToPick(char({ className: 'marine', path: 1 }))).toEqual([2, 0, 0]);
    expect(leftToPick(char({ className: 'marine', skills: ['Firearms'] }))).toEqual([0, 0, 0]);
    expect(leftToPick(char({ className: 'scientist', skills: ['Zoology'] }))).toEqual([1, 1, 1]);
    expect(leftToPick(char({ className: 'teamster', path: 1 }))).toEqual([1, 1, 0]);
    expect(leftToPick(char())).toEqual([0, 0, 0]);
  });
  it('taking a pick away also takes the picks that needed it', () => {
    const c = char({ className: 'scientist', skills: ['Zoology', 'Pathology', 'Exobiology'] });
    expect(togglePick(c, 'Zoology')).toEqual([]);
    expect(togglePick(c, 'Botany')).toEqual([...c.skills, 'Botany']);
    expect(togglePick(char({ className: 'marine', skills: ['Firearms'] }), 'Firearms')).toEqual([]);
  });
  it('lists 16 Trained, 15 Expert and 11 Master skills (pp. 22-23)', () => {
    expect([1, 2, 3].map((r) => skillsOfRank(r as 1 | 2 | 3).length)).toEqual([16, 15, 11]);
  });
});

describe('kit from the loadout (pp. 2, 7)', () => {
  const marine = char({ className: 'marine', loadout: 0 });
  it('reads the armor points, weapons and stimpaks', () => {
    const items = loadoutItems(marine);
    expect(armorPoints(items)).toBe(1);
    expect(weaponsIn(items)).toEqual([{ name: 'Combat Knife', dmg: '1d5', mode: 'adv', item: items[1] }]); // as Scalpel DMG [+] (p. 7)
    expect(weaponsIn(['pulse rifle', 'PULSE RIFLE'])).toHaveLength(2);
    expect(stimpaksIn(items)).toBe(5);
    expect(stimpaksIn(['Stimpak', 'Rope'])).toBe(1);
  });
  it('finds the armor wherever it sits, and keeps Stimpaks out of the gear', () => {
    expect(armorPoints(['Rope', 'Vaccsuit (AP 3)'])).toBe(3);
    expect(gearFrom(['Vaccsuit (AP 3)', 'Stimpak (x5)', 'Rope'])).toEqual(['Vaccsuit (AP 3)', 'Rope']);
  });
  it('gives Advanced Battle Dress its Damage Reduction of 3 (PSG p. 2)', () => {
    expect(damageReduction(['Rope', 'Advanced Battle Dress (AP 10)'])).toBe(3);
    expect(damageReduction(['ADVANCED BATTLE DRESS (AP 10)'])).toBe(3); // as ADD stores it
    expect(damageReduction(['Standard Battle Dress (AP 7)'])).toBe(0);
    expect(damageReduction([])).toBe(0);
  });
  it('is empty before the loadout is rolled', () => {
    expect(loadoutItems(char({ className: 'marine' }))).toEqual([]);
    expect(armorPoints([])).toBe(0);
  });
});

describe('checks (pp. 18-19)', () => {
  it('succeeds under the target and fails at or over it', () => {
    expect(check(40, 39)).toEqual({ success: true, critical: false });
    expect(check(40, 40)).toEqual({ success: false, critical: false });
  });
  it('fails on 90-99 whatever the target', () => expect(check(120, 95).success).toBe(false));
  it('makes doubles a Critical, with 00 a success and 99 a failure', () => {
    expect(check(40, 33)).toEqual({ success: true, critical: true });
    expect(check(40, 55)).toEqual({ success: false, critical: true });
    expect(check(1, 0)).toEqual({ success: true, critical: true });
    expect(check(120, 99)).toEqual({ success: false, critical: true });
  });
  it('panics on a d20 at or under current Stress (p. 21)', () => {
    expect(panics(7, 7)).toBe(true);
    expect(panics(7, 8)).toBe(false);
  });
});

describe('stress (p. 20)', () => {
  it('stays between Minimum Stress and 20', () => {
    const c = char({ minStress: 3 });
    expect([clampStress(c, 1), clampStress(c, 9), clampStress(c, 25)]).toEqual([3, 9, 20]);
  });
});

describe('health and wounds (pp. 28.2, 29.2)', () => {
  const c = char({ className: 'marine', health: 5, healthMax: 18 });
  it('changes Health inside 0 and its maximum', () => {
    expect(takeHealth(c, 3)).toEqual({ health: 3, wounds: 0, wounded: false });
    expect(takeHealth(c, 40)).toEqual({ health: 18, wounds: 0, wounded: false });
  });
  it('at zero gives a Wound and resets Health less the carryover', () => {
    expect(takeHealth(c, 0)).toEqual({ health: 18, wounds: 1, wounded: true });
    expect(takeHealth(c, -4)).toEqual({ health: 14, wounds: 1, wounded: true });
  });
  it('carryover past a full reset gives another Wound, and the rest comes off the next reset', () => {
    expect(takeHealth(c, -20)).toEqual({ health: 16, wounds: 2, wounded: true });
    expect(takeHealth({ ...c, wounds: 1 }, -40)).toEqual({ health: 0, wounds: 3, wounded: true });
  });
  it('the last Wound leaves Health at 0 for the Death Save', () => {
    const dying = { ...c, wounds: 2 };
    expect(takeHealth(dying, -1)).toEqual({ health: 0, wounds: 3, wounded: true });
    expect(atMaxWounds({ ...c, wounds: 3 })).toBe(true);
    expect(takeHealth({ ...c, wounds: 3, health: 0 }, -2)).toEqual({ health: 0, wounds: 3, wounded: false });
  });
});

describe('stimpaks (pp. 11, 33.3)', () => {
  it('the first dose heals 1d10 and needs no overdose roll', () => {
    expect(stimpak(char(), high)).toEqual({ heal: 10, doses: 1, overdose: null, deathSave: false });
  });
  it('past one dose, rolls 1d10 and calls for a Death Save under the doses taken', () => {
    expect(stimpak(char({ doses: 2 }), low)).toEqual({ heal: 1, doses: 3, overdose: 1, deathSave: true });
    expect(stimpak(char({ doses: 1 }), high)).toEqual({ heal: 10, doses: 2, overdose: 10, deathSave: false });
  });
});

describe('trinket and patch tables (pp. 8-9)', () => {
  it('have a row for each d100 result', () => {
    expect([TRINKETS.length, PATCHES.length]).toEqual([100, 100]);
  });
});

describe('a class change (p. 4)', () => {
  it('clears the old class choices and keeps Wounds within the new maximum', () => {
    const d = char({ className: 'marine', wounds: 3, skills: ['Firearms'], loadout: 2, stimpaks: 5, gear: ['Rope'] });
    pickClass(d, 'scientist');
    expect(d).toMatchObject({ className: 'scientist', wounds: 2, skills: [], loadout: -1, stimpaks: 0, gear: [] });
  });
  it('picking the same class again keeps its choices', () => {
    const d = char({ className: 'marine', skills: ['Firearms'], loadout: 2 });
    pickClass(d, 'marine');
    expect(d).toMatchObject({ skills: ['Firearms'], loadout: 2 });
  });
});

describe('Wound table (p. 29)', () => {
  it('reads a row of each column, with its severity', () => {
    expect(injuryAt('blunt', 3)).toEqual({ text: 'Concussion. [-] on mental tasks.', severity: 'MINOR INJURY', minStress: 0 });
    expect(injuryAt('bleeding', 0).severity).toBe('FLESH WOUND');
    expect(injuryAt('gunshot', 5).severity).toBe('MAJOR INJURY');
    expect(injuryAt('fire', 8)).toEqual({ text: 'Body on fire. 3d10 Damage per round.', severity: 'LETHAL INJURY', minStress: 0 });
    expect(injuryAt('gore', 9)).toEqual({ text: 'Head explodes. No Death Save. You have died.', severity: 'FATAL INJURY', minStress: 0 });
  });
  it('raises Minimum Stress for an awesome scar', () => {
    expect(injuryAt('fire', 1).minStress).toBe(1);
    expect(injuryAt('gore', 1).minStress).toBe(1);
  });
});
