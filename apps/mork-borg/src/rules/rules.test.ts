// Every expectation cites its page; "p." alone is Mörk Borg Barebones Edition.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  abilityFor,
  betterAbility,
  capacity,
  carried,
  drChanges,
  betterChanges,
  getBetter,
  healed,
  isScroll,
  maxCarry,
  omenDie,
  pastAnswers,
  pastItems,
  pastMax,
  pastTables,
  rollPast,
  withPast,
  isCarried,
  isRanged,
  isShield,
  rollHurt,
  rollTest,
  signed,
  weaponDice,
  weaponDr,
  rollAbilities,
  rollBroken,
  rollGear,
  rollHp,
  rollName,
  rollOmens,
  rollPowers,
  testResult,
} from './index';
import type { Item } from './index';
import { CLASSES, classById } from './data/classes';
import { SALT } from './data/salt';
import { GEAR_A, GEAR_B, NAMES, WEAPONS } from './data/tables';
import { MAX_LINE } from '@/model/character';

afterEach(() => vi.restoreAllMocks());
/** Every die lands on its lowest face. */
const lowest = () => vi.spyOn(Math, 'random').mockReturnValue(0);
/** Every die lands on its highest face. */
const highest = () => vi.spyOn(Math, 'random').mockReturnValue(0.999999);
const many = <T>(f: () => T) => Array.from({ length: 300 }, f);

describe('abilities (p. 27)', () => {
  it('reads 3d6 on the table', () => {
    expect([1, 4, 5, 6, 7, 8, 9, 12, 13, 14, 15, 16, 17, 20].map(abilityFor)).toEqual([-3, -3, -2, -2, -1, -1, 0, 0, 1, 1, 2, 2, 3, 3]);
  });
  it('stay in −3..+3 without a class', () => {
    for (const s of many(() => rollAbilities(''))) for (const v of Object.values(s)) expect(v).toBeGreaterThanOrEqual(-3);
  });
  it('a class adds to the dice: a Fanged Deserter at all-ones gets STR −2 from 3d6+2 (pp. 27, 46)', () => {
    lowest();
    expect(rollAbilities('fanged-deserter')).toEqual({ str: -2, agi: -3, pre: -3, tou: -3 });
  });
  it('a Pale One shifts the result itself: AGI and PRE +1, TOU −2 (Feretory p. 60)', () => {
    lowest();
    expect(rollAbilities('pale-one')).toEqual({ str: -3, agi: -2, pre: -2, tou: -5 });
  });
  it('two abilities of a classless character roll 4d6 and drop the lowest', () => {
    const r = vi.spyOn(Math, 'random');
    r.mockReturnValue(0.5); // 4 on each die: 3d6 is 12 (±0), 4d6 keeping three is 12 too
    rollAbilities('', ['str', 'agi']);
    expect(r).toHaveBeenCalledTimes(4 + 4 + 3 + 3);
  });
  it('a class ignores the 4d6 picks', () => {
    const r = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    rollAbilities('wretched-royalty', ['str', 'agi']);
    expect(r).toHaveBeenCalledTimes(12);
  });
});

describe('hit points, omens and powers (pp. 29, 34, 37)', () => {
  it('HP is Toughness + d8 without a class, never below 1', () => {
    lowest();
    expect(rollHp('', -3)).toBe(1);
    vi.restoreAllMocks();
    highest();
    expect(rollHp('', 2)).toBe(10);
  });
  it('a class rolls its own HP die (Fanged Deserter d10, p. 46)', () => {
    highest();
    expect(rollHp('fanged-deserter', 0)).toBe(10);
  });
  it('omens are d2 without a class, the class die with one', () => {
    highest();
    expect(rollOmens('')).toBe(2);
    expect(rollOmens('esoteric-hermit')).toBe(4); // p. 50
    expect(rollOmens('dead-gods-prophet')).toBe(3); // Feretory p. 62
    expect([omenDie(''), omenDie('pale-one')]).toEqual(['d2', 'd4']); // Feretory p. 60
  });
  it('powers are Presence + d4 a day, never fewer than none', () => {
    lowest();
    expect(rollPowers(-3)).toBe(0);
    expect(rollPowers(2)).toBe(3);
  });
});

describe('starting gear (pp. 21-23)', () => {
  it('always has a waterskin, a weapon and silver, and the armor fits the class', () => {
    for (const id of ['', ...CLASSES.map((c) => c.id)])
      for (const g of Array.from({ length: 40 }, () => rollGear(id, 0))) {
        expect(g.items[0]!.name).toBe('Waterskin');
        expect(g.items.some((i) => WEAPONS.some((w) => w.name === i.name))).toBe(true);
        expect(g.silver).toBeGreaterThan(0);
        if (id === 'shedding-vicar') expect(g.armor).toBe(0); // Heretic p. 14
        if (id === 'wretched-royalty') expect(g.armor).toBeLessThan(3); // p. 52
      }
  });
  it('a scroll in the gear shrinks the weapon die to d6 and armor to d2 (p. 23)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.37); // the d12s land on 5 (unclean scroll) and 5 (perfume)
    const g = rollGear('', 0);
    expect(g.items.some(isScroll)).toBe(true);
    expect(WEAPONS.findIndex((w) => g.items.some((i) => i.name === w.name))).toBeLessThan(6);
    expect(g.armor).toBeLessThan(2);
  });
  it('a Fanged Deserter never starts with a scroll (p. 46)', () => {
    for (const g of many(() => rollGear('fanged-deserter', 0))) expect(g.items.some(isScroll)).toBe(false);
  });
  it('counts Presence into torches and arrows', () => {
    highest();
    const g = rollGear('', 2);
    expect(g.items.find((i) => i.name === 'Zweihänder')?.note).toBe('d10');
    vi.restoreAllMocks();
    vi.spyOn(Math, 'random').mockReturnValue(0.1); // the first d12 lands on 2: torches
    expect(rollGear('', 2).items.some((i) => i.name === 'Torches ×6')).toBe(true);
  });
  it("rolls a class's table: two different items for Wretched Royalty (p. 53), two gifts for the Prophet (Feretory p. 62)", () => {
    for (const id of ['wretched-royalty', 'dead-gods-prophet'])
      for (const g of many(() => rollGear(id, 0))) {
        expect(g.features).toHaveLength(2);
        expect(new Set(g.features).size).toBe(2);
      }
  });
  it("gives the class's starting scrolls and tablet", () => {
    for (const g of many(() => rollGear('esoteric-hermit', 0))) expect(g.items.filter(isScroll).length).toBeGreaterThanOrEqual(1); // p. 50
    for (const g of many(() => rollGear('shedding-vicar', 0)))
      expect(g.items.filter((i) => i.name.startsWith('Unclean scroll')).length).toBeGreaterThanOrEqual(1); // Heretic p. 14
    for (const g of many(() => rollGear('forlorn-philosopher', 0)))
      expect(g.items.some((i) => i.name.startsWith('Tablet of Ochre Obscurity'))).toBe(true); // Feretory p. 64
  });
  it("a class's starting item goes in the gear, and its weapons can strike (pp. 47, 53)", () => {
    lowest();
    expect(rollGear('fanged-deserter', 0).items).toContainEqual({
      name: 'Crumpled monster mask',
      note: 'lesser creatures check Morale every round',
    });
    const rows = CLASSES.flatMap((c) => c.table?.rows ?? []);
    const weapons = rows.filter((r) => r.item && weaponDice({ name: r.name, note: r.note ?? '' })).map((r) => r.name);
    expect(weapons.sort()).toEqual(
      [
        "Old Sigûrd's sling",
        "Sacred shepherd's crook",
        "The shoe of Death's horse",
        'Lute of the acute brute',
        'The blade of your ancestors',
        'The brown scimitar of Galgenbeck',
        'The snake-skin gift',
      ].sort(),
    );
    expect(isCarried({ name: 'Hegelian owl', note: '' })).toBe(false); // a companion walks
  });
  it('a Filthy fingersmith also gets lockpicks (p. 49)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.2); // d6 2 on the specialty table
    const g = rollGear('gutterborn-scum', 0);
    expect(g.features).toEqual(['Filthy fingersmith']);
    expect(g.items.some((i) => i.name === 'Lockpicks')).toBe(true);
  });
});

describe('the d12 tables (p. 22)', () => {
  it('every row is an item, worked out with Presence and dice, or a scroll', () => {
    for (const row of [...GEAR_A, ...GEAR_B])
      if (typeof row === 'string') expect(['unclean', 'sacred']).toContain(row);
      else expect(row(1, () => 3).name).not.toBe('');
    expect(typeof GEAR_A[1] === 'function' && GEAR_A[1](1, () => 3).name).toBe('Torches ×5');
  });
});

describe('carrying capacity (p. 28)', () => {
  it('is Strength + 8, and twice that at most', () => {
    expect(capacity(2)).toBe(10);
    expect(maxCarry(-3)).toBe(10);
  });
  it('a backpack adds room for 7 and a sack for 10, and takes none itself (p. 21)', () => {
    const sack = { name: 'Sack (holds 10 normal-sized items)', note: '' };
    expect(capacity(1, [sack])).toBe(19);
    expect(maxCarry(1, [sack, { name: 'Backpack', note: '' }])).toBe(35);
    expect(carried([sack, { name: 'Rope, 30 feet', note: '' }])).toBe(1);
  });
});

describe('Pale One blessings (Feretory p. 60)', () => {
  it('"The stars were right" makes Omens d4+2', () => {
    expect(omenDie('pale-one', ['The stars were right'])).toBe('d4+2');
    highest();
    expect(rollOmens('pale-one', ['The stars were right'])).toBe(6);
  });
  it('"Membranous wings" wears no armor', () => {
    for (const g of many(() => rollGear('pale-one', 0))) if (g.features.includes('Membranous wings')) expect(g.armor).toBe(0);
  });
});

describe('what counts as carried (p. 28)', () => {
  it('leaves out animals and wagons', () => {
    const items = ['Donkey', 'Small wagon', 'Small but vicious dog', 'Monkeys ×3', 'Rope, 30 feet'].map((name) => ({ name, note: '' }));
    expect(carried(items)).toBe(1);
  });
});

describe('DR changes', () => {
  const x = { classId: '', armor: 0, items: [] as Item[], str: 0 };
  const rocks = Array.from({ length: 9 }, () => ({ name: 'Rock', note: '' }));
  it('overburdened adds 2 to Strength and Agility tests only (p. 28)', () => {
    expect(drChanges('melee', 'str', { ...x, items: rocks })).toEqual([{ n: 2, why: 'overburdened' }]);
    expect(drChanges('test', 'pre', { ...x, items: rocks })).toEqual([]);
  });
  it('medium armor adds 2 to Agility and defence, heavy 4 to Agility and 2 to defence (p. 23)', () => {
    expect(drChanges('test', 'agi', { ...x, armor: 2 })[0]!.n).toBe(2);
    expect(drChanges('defence', 'agi', { ...x, armor: 2 })[0]!.n).toBe(2);
    expect(drChanges('test', 'agi', { ...x, armor: 3 })[0]!.n).toBe(4);
    expect(drChanges('defence', 'agi', { ...x, armor: 3 })[0]!.n).toBe(2);
    expect(drChanges('test', 'str', { ...x, armor: 3 })).toEqual([]);
  });
  it('a Fanged Deserter tests Agility at +2 but defends normally (p. 46)', () => {
    expect(drChanges('test', 'agi', { ...x, classId: 'fanged-deserter' })[0]!.n).toBe(2);
    expect(drChanges('defence', 'agi', { ...x, classId: 'fanged-deserter' })).toEqual([]);
  });
  it('Gutterborn Scum test Presence and Agility at −2, defence and ranged attacks included (p. 48)', () => {
    for (const [k, a] of [
      ['test', 'pre'],
      ['ranged', 'pre'],
      ['defence', 'agi'],
    ] as const)
      expect(drChanges(k, a, { ...x, classId: 'gutterborn-scum' })[0]!.n).toBe(-2);
  });
});

describe('tests, crits and fumbles (pp. 28, 31)', () => {
  it('succeed at or over the DR', () => {
    expect(testResult(10, 2, 12, 'test')).toEqual({ total: 12, success: true, notes: [] });
    expect(testResult(10, 1, 12, 'test').success).toBe(false);
  });
  it('a natural 20 or 1 only matters in an attack or defence', () => {
    expect(testResult(20, 0, 12, 'test').notes).toEqual([]);
    expect(testResult(20, 0, 12, 'melee').notes[0]).toMatch(/^crit: double damage/);
    expect(testResult(20, 0, 12, 'defence').notes[0]).toMatch(/free attack/);
    expect(testResult(1, 0, 12, 'ranged').notes[0]).toMatch(/weapon breaks/);
    expect(testResult(1, 0, 12, 'defence').notes[0]).toMatch(/^fumble: double damage/);
  });
});

describe('rest and broken (pp. 29, 31)', () => {
  it('rest never heals past the maximum', () => expect(healed(5, 6, 4)).toBe(6));
  it('the broken table: unconscious and awake with d4 HP, or dead on a 4', () => {
    lowest();
    expect(rollBroken(8)).toEqual({ text: 'Unconscious for 1 round, then wake.', hp: 1 });
    vi.restoreAllMocks();
    highest();
    expect(rollBroken(8)).toEqual({ text: 'Dead.', hp: -1 });
  });
  it('a broken limb or lost eye wakes you with d4 HP', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.3); // d4 2, then d6 2: a limb
    expect(rollBroken(8)).toEqual({ text: "Broken or severed limb. You can't act for 2 rounds.", hp: 2 });
  });
  it('never wakes you above your maximum HP', () => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValue(0.999999); // d4 1: unconscious, then 4s
    expect(rollBroken(2).hp).toBe(2);
  });
  it('a hemorrhage leaves HP alone', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.6);
    expect(rollBroken(8).hp).toBeNull();
  });
});

describe('shields', () => {
  it('a shield soaks 1 more from each hit (p. 23), and the Songbird\'s Spinal husk "Also doubles as a shield" (Heretic, Sacrilegious Songbird, printed p. 10)', () => {
    expect(isShield({ name: 'Shield', note: '' })).toBe(true);
    expect(isShield({ name: 'Spinal husk', note: 'drum, doubles as a shield' })).toBe(true);
    expect(isShield({ name: 'Hurty-gurdy', note: '' })).toBe(false);
    expect(isShield({ name: 'Shieldmaiden’s hat', note: '' })).toBe(false);
  });
});
describe('getting better (p. 33)', () => {
  it('abilities from −3 to +1 rise unless the d6 is 1, never below −3', () => {
    expect(betterAbility(-3, 2)).toBe(-2);
    expect(betterAbility(1, 1)).toBe(0);
    expect(betterAbility(-3, 1)).toBe(-3);
  });
  it('higher ones rise on a d6 at or over them, to +6, and fall under them', () => {
    expect(betterAbility(3, 3)).toBe(4);
    expect(betterAbility(3, 2)).toBe(2);
    expect(betterAbility(6, 6)).toBe(6);
  });
  it('6d10 at or over max HP adds d6; a 6 in the debris is a sacred scroll', () => {
    highest();
    const r = getBetter({ abilities: { str: 0, agi: 0, pre: 0, tou: 0 }, hpMax: 60, items: [] }, 60);
    expect(r.hpMax).toBe(66);
    expect(r.abilities).toEqual({ str: 1, agi: 1, pre: 1, tou: 1 });
    expect(r.item?.name).toMatch(/^Sacred scroll: /);
  });
  it('under max HP, the maximum stays', () => {
    lowest();
    expect(getBetter({ abilities: { str: 0, agi: 0, pre: 0, tou: 0 }, hpMax: 7, items: [] }, 60).hpMax).toBe(7);
  });
  it('a scroll found at the carrying limit is left behind (p. 28)', () => {
    highest(); // STR rises to +1, so the limit is 18
    const items = Array.from({ length: 18 }, () => ({ name: 'Rock', note: '' }));
    const r = getBetter({ abilities: { str: 0, agi: 0, pre: 0, tou: 0 }, hpMax: 60, items }, 60);
    expect(r.item).toBeNull();
    expect(r.lines.at(-1)).toMatch(/^found Sacred scroll: .*, but can't carry it$/);
    expect(betterChanges({ abilities: { str: 0, agi: 0, pre: 0, tou: 0 }, hpMax: 60 }, r).at(-1)).toMatch(
      /^Found Sacred scroll: .* in the debris, but can't carry it\.$/,
    );
  });
  it('a scroll found with a full list of items is left behind, whatever the carrying room (the sheet saves at most 60)', () => {
    highest();
    const items = Array.from({ length: 5 }, () => ({ name: 'Rock', note: '' }));
    const c = { abilities: { str: 0, agi: 0, pre: 0, tou: 0 }, hpMax: 60, items };
    expect(getBetter(c, 60).item?.name).toMatch(/^Sacred scroll: /); // room to carry, room in the list
    const r = getBetter(c, 5); // the list is as long as it may be
    expect(r.item).toBeNull();
    expect(r.lines.at(-1)).toMatch(/, but can't carry it$/);
  });
  it('says what changed in words: HP, each ability, and the debris (p. 33)', () => {
    lowest();
    const c = { abilities: { str: 0, agi: 0, pre: 0, tou: 0 }, hpMax: 7, items: [] };
    expect(betterChanges(c, getBetter(c, 60))).toEqual([
      'Max HP stays 7',
      'Strength ±0 → −1',
      'Agility ±0 → −1',
      'Presence ±0 → −1',
      'Toughness ±0 → −1',
      'Found nothing in the debris.',
    ]);
  });
});

describe('tables', () => {
  it('a name comes from the table on p. 2', () => expect(NAMES.flat()).toContain(rollName()));
  it('every class has a unique id, and its table names are unique', () => {
    expect(new Set(CLASSES.map((c) => c.id)).size).toBe(CLASSES.length);
    for (const c of CLASSES) if (c.table) expect(new Set(c.table.rows.map((r) => r.name)).size).toBe(c.table.rows.length);
    expect(classById('nope')).toBeUndefined();
  });
});

describe('Salt, Spit and Silver', () => {
  it('only names classes that exist, and each table has a row per face of its die', () => {
    for (const [id, { names, tables }] of Object.entries(SALT)) {
      expect(classById(id)).toBeDefined();
      for (const t of [names, ...tables.map((x) => x.rows)]) {
        expect([6, 8, 10, 12, 20]).toContain(t.length);
        expect(new Set(t).size).toBe(t.length);
      }
    }
  });
  it('a class with its own names rolls from them (Fanged Deserter, p. 7); others use p. 2', () => {
    expect(SALT['fanged-deserter']!.names).toContain(rollName('fanged-deserter'));
    expect(NAMES.flat()).toContain(rollName('pale-one'));
  });
  const scum = { classId: 'gutterborn-scum', background: [] as string[], items: [] as Item[] };
  const table = (label: string) => pastTables('gutterborn-scum').find((t) => t.label === label)!;
  it("keeps one line per table, in the book's order, whatever order they were answered in (pp. 8-11)", () => {
    let c = { ...scum, ...withPast(scum, table('Stench'), ['Piss']) };
    c = { ...c, ...withPast(c, table('You survive by'), ['Begging, badly']) };
    expect(c.background).toEqual(['You survive by: Begging, badly', 'Stench: Piss']);
    expect(pastAnswers(c.background, table('Stench'))).toEqual(['Piss']);
    expect(pastAnswers(c.background, table('Enemy'))).toEqual(['']);
    expect(withPast(c, table('Stench'), ['']).background).toEqual(['You survive by: Begging, badly']); // cleared
    expect(withPast(c, table('Stench'), ['Piss\n and  old beer']).background).toContain('Stench: Piss and  old beer'); // one line on the sheet
  });
  it("a typed separator can't split an answer, and the longest answers still fit the sheet's 200 characters", () => {
    const c = withPast(scum, table('Stench'), ['Piss · vinegar']);
    expect(pastAnswers(c.background, table('Stench'))).toEqual(['Piss vinegar']);
    const satchel = pastTables('occult-herbmaster').find((t) => t.count === 2)!;
    const long = 'x'.repeat(pastMax(satchel));
    const [line] = withPast({ classId: 'occult-herbmaster', background: [], items: [] }, satchel, [long, long]).background;
    expect(line!.length).toBeLessThanOrEqual(200);
  });
  it("an answer that becomes an item's name can't be longer than the sheet allows for a name", () => {
    const itemTables = Object.keys(SALT).flatMap((id) => pastTables(id).filter((t) => t.item));
    expect(itemTables.length).toBeGreaterThan(0);
    for (const t of itemTables) {
      expect(pastMax(t), t.label).toBeLessThanOrEqual(MAX_LINE);
      for (const row of t.rows) expect(row.length, `${t.label}: ${row}`).toBeLessThanOrEqual(pastMax(t));
    }
  });
  it('an answer longer than the name allows is cut when it becomes an item, so the saved sheet still opens', () => {
    const rags = table('Hidden in your rags');
    const long = 'x'.repeat(MAX_LINE + 50);
    const c = withPast(scum, rags, [long]);
    expect(c.items[0]!.name.length).toBeLessThanOrEqual(MAX_LINE);
  });
  it('an answer that is a thing you carry is put in, renamed and dropped from the gear with it (p. 10)', () => {
    const rags = table('Hidden in your rags');
    let c = { ...scum, ...withPast(scum, rags, ['Bone whistle']) };
    expect(c.items).toEqual([{ name: 'Bone whistle', note: '' }]);
    c = { ...c, ...withPast(c, rags, ['Rusty spoon']) };
    expect(c.items).toEqual([{ name: 'Rusty spoon', note: '' }]);
    expect(pastItems('gutterborn-scum', c.background)).toEqual([{ name: 'Rusty spoon', note: '' }]);
    expect(withPast(c, rags, ['']).items).toEqual([]);
  });
  it('a new item from the past is left out once the gear holds the most the sheet can save, but a rename still works', () => {
    const rags = table('Hidden in your rags');
    const full = Array.from({ length: 60 }, (_, i) => ({ name: `Thing ${i}`, note: '' }));
    expect(withPast({ ...scum, items: full }, rags, ['Bone whistle'], 60).items).toHaveLength(60);
    expect(withPast({ ...scum, items: full }, rags, ['Bone whistle'], 60).items.some((i) => i.name === 'Bone whistle')).toBe(false);
    const withOne = [...full.slice(0, 59), { name: 'Rusty spoon', note: '' }];
    const base = { ...scum, ...withPast({ ...scum, items: withOne }, rags, ['Rusty spoon'], 60) };
    const renamed = withPast({ ...scum, background: base.background, items: base.items }, rags, ['Bone whistle'], 60);
    expect(renamed.items).toHaveLength(60);
    expect(renamed.items.some((i) => i.name === 'Bone whistle')).toBe(true);
  });
  it("the Herbmaster's satchel holds two different things (p. 20)", () => {
    const satchel = pastTables('occult-herbmaster').find((t) => t.count === 2)!;
    for (const picks of many(() => rollPast(satchel))) expect(new Set(picks).size).toBe(2);
  });
  it('classes the book does not cover have no past', () => expect(pastTables('pale-one')).toEqual([]));
});

describe("the sheet's rolls", () => {
  const c = { abilities: { str: 2, agi: 0, pre: 0, tou: 0 }, classId: '', armor: 3, items: [] };
  it('a test adds the ability and every DR change: heavy armor makes Agility DR16 (pp. 23, 28)', () => {
    lowest();
    expect(rollTest(c, 'test', 'agi')).toMatchObject({
      label: 'Test (AGI)',
      total: 1,
      fumble: false,
      detail: 'd20 1 ±0 = 1 vs DR16 (12 + 4 heavy armor): failure',
    });
  });
  it('an attack names the weapon, and a natural 20 is a crit (p. 31)', () => {
    highest();
    expect(rollTest(c, 'melee', 'str', 12, 'Sword')).toMatchObject({ label: 'Melee attack with Sword (STR)', total: 22, crit: true });
  });
  it('armor soaks its die and a shield 1 more, never below 0 (p. 23)', () => {
    highest();
    expect(rollHurt(10, 3, true)).toEqual({ taken: 3, detail: '10 − d6 armor 6 − 1 shield = 3' });
    expect(rollHurt(2, 3, false).taken).toBe(0);
    expect(rollHurt(4, 0, false)).toEqual({ taken: 4, detail: '4 = 4' });
  });
  it('reads a weapon from its note, and bows and slings shoot (pp. 23, 30)', () => {
    expect(weaponDice({ name: 'Crossbow', note: 'd8, 10 bolts' })).toBe('d8');
    expect(weaponDice({ name: "Old Sigûrd's sling", note: '2d4' })).toBe('2d4');
    expect(weaponDice({ name: 'Rope, 30 feet', note: '' })).toBeNull();
    expect(weaponDice({ name: 'Monkeys ×2', note: 'd4+2 HP each, punch or bite d4' })).toBeNull(); // hit points, not damage
    expect(isRanged({ name: 'Bow', note: 'd6, 12 arrows' })).toBe(true);
    expect(isRanged({ name: "Old Sigûrd's sling", note: '2d4' })).toBe(true);
    expect(isRanged({ name: 'Sword', note: 'd6' })).toBe(false);
  });
  it('the class weapons attack at the DR their note gives, the rest at DR12 (pp. 47, 53)', () => {
    const notes = CLASSES.flatMap((c) => c.table?.rows ?? []).filter((r) => r.note && weaponDice({ name: r.name, note: r.note }));
    const at = (name: string) => weaponDr({ name, note: notes.find((r) => r.name === name)!.note! });
    expect(at('The brown scimitar of Galgenbeck')).toBe(10);
    expect(at('The blade of your ancestors')).toBe(10);
    expect(at("The shoe of Death's horse")).toBe(10);
    expect(at('Lute of the acute brute')).toBe(12);
    expect(weaponDr({ name: 'Sword', note: 'd6' })).toBe(12);
  });
  it('animals and the wagon are not carried (p. 28)', () => {
    expect(isCarried({ name: 'Donkey', note: '' })).toBe(false);
    expect(isCarried({ name: 'Sword', note: 'd6' })).toBe(true);
  });
  it('prints modifiers as the book does', () => expect([signed(2), signed(0), signed(-1)]).toEqual(['+2', '±0', '−1']));
});
