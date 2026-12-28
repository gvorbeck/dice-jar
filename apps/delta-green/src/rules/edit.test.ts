import { describe, expect, it } from 'vitest';
import { DETAIL_FIELDS, newCharacter } from '@/model/character';
import { kitOf, professionOf, slotsOf } from '.';
import { STATS } from './data/creation';
import { MOTIVATIONS } from './data/random';
import { PROFESSIONS } from './data/professions';
import {
  chooseAlt,
  canRollDetail,
  rollDetail,
  rollMotivation,
  rollStats,
  setLine,
  setPackage,
  setProfession,
  setStatSet,
  setVeterans,
} from './edit';

describe('statistics (p. 14)', () => {
  it('rolls six scores from 3 to 18', () => {
    const stats = rollStats();
    expect(Object.keys(stats)).toEqual([...STATS]);
    expect(Object.values(stats).every((n) => n >= 3 && n <= 18)).toBe(true);
  });
  it('fills the scores from a set, and ignores an unknown one', () => {
    const c = newCharacter();
    setStatSet(c, 'none');
    expect(c).toEqual(newCharacter());
    setStatSet(c, 'focused');
    expect(c.statSet).toBe('focused');
    expect(Object.values(c.stats)).not.toEqual(Object.values(newCharacter().stats));
  });
});

it('a new profession clears the choices of the old kit', () => {
  const c = newCharacter();
  Object.assign(c, { professionId: 'anthropologist', orPicks: { f0: 1 }, picks: ['c0'], types: { c0: 'x' } });
  setProfession(c, 'physician');
  expect(c).toMatchObject({ professionId: 'physician', orPicks: {}, picks: [], types: {} });
});

it('a choice in the fixed kit clears an optional skill that it also gives (p. 20)', () => {
  // The first profession with a fixed choice that repeats an optional skill, whatever the book calls it.
  const found = PROFESSIONS.flatMap((p) => {
    const { fixed, options } = slotsOf(p);
    return fixed.flatMap((f) =>
      f.alts.flatMap((a, i) => {
        const o = options.find(
          (x) => x.alts.length === 1 && !x.alts[0]!.askType && x.alts[0]!.family === a.family && x.alts[0]!.type === a.type,
        );
        return f.alts.length > 1 && o ? [{ id: p.id, slot: f.id, alt: i, option: o.id }] : [];
      }),
    );
  })[0];
  if (!found) throw new Error('no profession has one');
  const c = newCharacter();
  c.professionId = found.id;
  c.orPicks[found.slot] = found.alt ? 0 : 1;
  c.picks = [found.option];
  expect(kitOf(c).some((k) => k.slot === found.option)).toBe(true);
  chooseAlt(c, found.slot, found.alt);
  expect(c.picks).toEqual([]);
});

it('a package fills the eight bonus skills, and "custom" leaves them', () => {
  const c = newCharacter();
  setPackage(c, 'nothing');
  expect(c.bonus).toEqual(newCharacter().bonus);
  c.bonusPackage = '';
  setPackage(c, 'urban-explorer');
  const filled = [...c.bonus];
  expect(filled).toHaveLength(8);
  expect(filled).toContain('Alertness');
  expect(filled.join()).not.toMatch(/[*?]/);
  setPackage(c, '');
  expect(c).toMatchObject({ bonusPackage: '', bonus: filled });
});

it('an experience that goes takes its picks and its disorder along (p. 38)', () => {
  const c = newCharacter();
  setVeterans(c, ['unnatural', 'hard']);
  expect([c.veteran, c.moreVeterans]).toEqual(['hard', ['unnatural']]);
  Object.assign(c, { veteranSkills: ['Law'], disorder: 'Amnesia' });
  setVeterans(c, ['hard', 'unnatural', 'violence']);
  expect(c).toMatchObject({ veteranSkills: ['Law'], disorder: 'Amnesia' });
  setVeterans(c, ['violence']);
  expect(c).toMatchObject({ veteran: 'violence', moreVeterans: [], veteranSkills: [], disorder: '' });
  setVeterans(c, []);
  expect(c.veteran).toBe('');
});

it('sets a line past the end of a short list', () => {
  const list = ['a'];
  setLine(list, 2, 'c');
  expect(list).toEqual(['a', '', 'c']);
});

it('has a table for each detail but the employer', () => {
  const c = newCharacter();
  c.professionId = 'physician';
  const empty = DETAIL_FIELDS.filter((f) => canRollDetail(c, f.key) !== !!rollDetail(c, f.key) || !rollDetail(c, f.key));
  expect(empty.map((f) => f.key)).toEqual(['employer']);
});

it('rolls details and motivations', () => {
  const c = newCharacter();
  expect(rollDetail(c, 'name')).toMatch(/\S \S/);
  expect((['name', 'employer', 'rank'] as const).map((k) => canRollDetail(c, k))).toEqual([true, false, false]);
  expect([rollDetail(c, 'rank'), rollDetail(c, 'education'), rollDetail(c, 'employer')]).toEqual(['', '', '']);
  c.professionId = 'physician';
  expect(canRollDetail(c, 'rank')).toBe(true);
  expect(rollDetail(c, 'rank')).toBe(professionOf(c)!.name);
  c.motivations = MOTIVATIONS.slice(1);
  expect(rollMotivation(c)).toBe(MOTIVATIONS[0]);
  c.motivations = [...MOTIVATIONS];
  expect(rollMotivation(c)).toBeUndefined();
});
