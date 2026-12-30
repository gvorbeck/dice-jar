// Every expectation cites the Mothership Shipbreaker's Toolkit (SBT) page it comes from.
import { describe, expect, it } from 'vitest';
import { fromBook, newShip, type Ship } from '@/model/ship';
import { BOOK_SHIPS, MAINTENANCE, MEGADAMAGE, SHIP_WEAPONS, UPGRADES } from './data/ships';
import { designation } from './designation';
import {
  battle,
  canInstall,
  install,
  megadamageEffects,
  mdmgDealt,
  maintenanceIssue,
  rollStartingRepairs,
  setUpgrades,
  takeMegadamage,
  uninstall,
} from './ships';

const ship = (over: Partial<Ship> = {}): Ship => ({ ...newShip(), ...over });
const book = (type: string) => fromBook(BOOK_SHIPS.find((b) => b.type === type)!);
const low = () => 0;
const high = () => 0.999;

describe('book data', () => {
  it('has the nine ships with stat blocks, the eight weapons and the 14 minor and 16 major upgrades (pp. 10-29)', () => {
    expect(BOOK_SHIPS.map((b) => b.type)).toEqual([
      'Raider',
      'Executive Transport',
      'Freighter',
      'Patrol Craft',
      'Salvage Cutter',
      'Corvette',
      'Jumpliner',
      'Troopship',
      'Exploration Vessel',
    ]);
    expect(SHIP_WEAPONS).toHaveLength(8);
    expect(UPGRADES.filter((u) => u.major)).toHaveLength(16);
    expect(UPGRADES.filter((u) => !u.major)).toHaveLength(14);
  });
  it('names every weapon and upgrade a book ship carries', () => {
    for (const b of BOOK_SHIPS) {
      for (const w of b.weapons) expect(SHIP_WEAPONS.map((x) => x.name)).toContain(w);
      for (const u of b.upgrades) expect(UPGRADES.map((x) => x.name)).toContain(u);
    }
  });
  it('has the Megadamage table from 0 to 9+ (p. 35), and a Maintenance Issue for each roll 00-99 (p. 39)', () => {
    expect(MEGADAMAGE).toHaveLength(10);
    expect(MEGADAMAGE[9]!.name).toBe('Abandon ship!');
    expect(MAINTENANCE).toHaveLength(100);
  });
});

describe('battle', () => {
  it('is the base plus each weapon and each fighter, as every book ship prints it (pp. 10-26, 29)', () => {
    const printed: Record<string, number> = {
      Raider: 5,
      'Executive Transport': 5,
      Freighter: 20,
      'Patrol Craft': 32,
      'Salvage Cutter': 21,
      Corvette: 37,
      Jumpliner: 16,
      Troopship: 41,
      'Exploration Vessel': 27,
    };
    for (const b of BOOK_SHIPS) expect(battle(fromBook(b)), b.type).toBe(printed[b.type]);
  });
  it('counts fighters up to +10 (p. 29), and a weapon not in the book as +0', () => {
    expect(battle(ship({ battleBase: 20, fighters: 12 }))).toBe(30);
    expect(battle(ship({ battleBase: 20, weapons: ['Harpoon'] }))).toBe(20);
  });
});

describe('designation', () => {
  it('writes Jump and Class as J1C-II (p. 6)', () => {
    expect(designation(book('Freighter'))).toBe('J1C-II');
    expect(designation(book('Exploration Vessel'))).toBe('J4C-V');
    expect(designation(ship({ jump: 0, shipClass: 0 }))).toBe('J0C-0');
    expect(designation(ship({ jump: 2, shipClass: 7 }))).toBe('J2C-7');
  });
});

describe('mdmgDealt', () => {
  it('is nothing without a weapon, and the base once one is installed (p. 14)', () => {
    expect(mdmgDealt(book('Freighter'))).toBe('');
    expect(mdmgDealt(book('Patrol Craft'))).toBe('1d5');
    expect(mdmgDealt(book('Corvette'))).toBe('1d10');
  });
  it('is nothing with a Laser Defense System alone (pp. 23, 29), and +1 with a Heavy Missile Launcher (p. 29)', () => {
    expect(mdmgDealt(ship({ weapons: ['Laser Defense System'] }))).toBe('');
    expect(mdmgDealt(ship({ weapons: ['Missile Launcher (Heavy)'], mdmgBase: '1d5' }))).toBe('1d5+1');
  });
});

describe('takeMegadamage', () => {
  it('ignores a hit smaller than the Hull (p. 35)', () => {
    expect(takeMegadamage(ship({ hull: 2, hullMax: 2 }), 1)).toEqual({ hull: 2, megadamage: 0 });
  });
  it('breaks the Hull on a hit at least as large, and the rest goes through (p. 35)', () => {
    expect(takeMegadamage(ship({ hull: 1, hullMax: 1 }), 1)).toEqual({ hull: 0, megadamage: 0 });
    expect(takeMegadamage(ship({ hull: 1, hullMax: 1, megadamage: 2 }), 4)).toEqual({ hull: 0, megadamage: 5 });
  });
  it('stops at 9, where the ship is destroyed (p. 35)', () => {
    expect(takeMegadamage(ship({ megadamage: 7 }), 5)).toEqual({ hull: 0, megadamage: 9 });
  });
});

describe('megadamageEffects', () => {
  it('lists every effect the total has reached, worst last (p. 35)', () => {
    expect(megadamageEffects(ship())).toEqual([]);
    expect(megadamageEffects(ship({ megadamage: 2 })).map((e) => e.name)).toEqual(['Emergency fuel leak', 'Weapons offline']);
    expect(megadamageEffects(ship({ megadamage: 9 }))).toHaveLength(9);
  });
});

describe('install and uninstall', () => {
  it('apply an upgrade once and take it back (p. 28)', () => {
    const s = ship({ systems: 20, thrusters: 25, upgradesMax: 4, hardpointsMax: 1, fuelMax: 12, shipClass: 2 });
    install(s, 'Dedicated Reactor');
    install(s, 'Improved Radiators');
    install(s, 'Expanded Frame');
    install(s, 'Hardpoint');
    install(s, 'Expanded Fuel Bay');
    install(s, 'System Overhaul');
    expect(s).toMatchObject({ systems: 30, thrusters: 40, upgradesMax: 9, hardpointsMax: 2, fuelMax: 24, shipClass: 3 });
    expect(s.upgrades).toHaveLength(6);
    for (const u of [...s.upgrades]) uninstall(s, s.upgrades.indexOf(u));
    expect(s).toMatchObject({ systems: 20, thrusters: 25, upgradesMax: 4, hardpointsMax: 1, fuelMax: 12, shipClass: 2, upgrades: [] });
  });
  it('raise the Hull to the plating and steps Megadamage up to 1d10 (p. 28)', () => {
    const s = ship({ mdmgBase: '1' });
    install(s, 'Adaptive Armor');
    install(s, 'Increased MDMG Output');
    install(s, 'Increased MDMG Output');
    install(s, 'Increased MDMG Output');
    expect(s).toMatchObject({ hull: 2, hullMax: 2, mdmgBase: '1d10' });
    uninstall(s, s.upgrades.indexOf('Increased MDMG Output'));
    expect(s.mdmgBase).toBe('1d5');
  });
  it('can put an upgrade back where it was, as an Undo does', () => {
    const s = ship({ systems: 20 });
    install(s, 'Hardpoint');
    install(s, 'Dedicated Reactor');
    install(s, 'Expanded Frame');
    uninstall(s, 1);
    install(s, 'Dedicated Reactor', 1);
    expect(s).toMatchObject({ systems: 30, upgrades: ['Hardpoint', 'Dedicated Reactor', 'Expanded Frame'] });
  });
  it('keep a name the book does not have, with no effect', () => {
    const s = ship({ systems: 20 });
    install(s, 'Bar with a view');
    expect(s).toMatchObject({ systems: 20, upgrades: ['Bar with a view'] });
  });
  it('a removed Expanded Fuel Bay takes the fuel it held with it', () => {
    const s = ship({ fuel: 12, fuelMax: 12 });
    install(s, 'Expanded Fuel Bay');
    s.fuel = 24;
    uninstall(s, 0);
    expect(s).toMatchObject({ fuel: 12, fuelMax: 12 });
  });
  it('refuse an upgrade a stat range would cut short, so removing it always gives back what it took', () => {
    const s = ship({ systems: 95, mdmgBase: '1d10' });
    expect(canInstall(s, 'Enhanced A.I.')).toBe(false);
    expect(canInstall(s, 'Increased MDMG Output')).toBe(false);
    install(s, 'Enhanced A.I.');
    expect(s).toMatchObject({ systems: 95, upgrades: [] });
    expect(canInstall(ship({ systems: 84 }), 'Enhanced A.I.')).toBe(true);
    expect(canInstall(s, 'Bar with a view')).toBe(true);
  });
});

describe('a new list of upgrades', () => {
  const two = () => {
    const s = ship({ systems: 20 });
    install(s, 'Bar with a view');
    install(s, 'Enhanced A.I.');
    return s;
  };
  it('takes the effect of a removed upgrade off, and an Undo puts it back in its place (p. 28)', () => {
    const s = two();
    const before = structuredClone(s);
    setUpgrades(s, ['Bar with a view']);
    expect(s).toMatchObject({ systems: 20, upgrades: ['Bar with a view'] });
    setUpgrades(s, ['Bar with a view', 'Enhanced A.I.']);
    expect(s).toEqual(before);
    setUpgrades(s, ['Enhanced A.I.']);
    setUpgrades(s, ['Bar with a view', 'Enhanced A.I.']);
    expect(s).toEqual(before);
  });
  it('gives back the fuel that a removed Expanded Fuel Bay held, and no fuel that was added or spent after it', () => {
    const held = ship({ upgrades: ['Expanded Fuel Bay'], fuel: 20, fuelMax: 24 });
    const s = structuredClone(held);
    setUpgrades(s, [], held);
    expect(s).toMatchObject({ fuel: 12, fuelMax: 12 });
    s.fuel = 10;
    setUpgrades(s, ['Expanded Fuel Bay'], held);
    expect(s).toMatchObject({ fuel: 18, fuelMax: 24 });
  });
  it('changes nothing for an equal list', () => {
    const s = two();
    setUpgrades(s, [...s.upgrades]);
    expect(s).toEqual(two());
  });
});

describe('starting repairs', () => {
  it('reads a d100 roll as a Minor or Major Repair (p. 39)', () => {
    expect(maintenanceIssue(0)).toEqual({ text: 'Rancid smell permeates cabins.', major: false });
    expect(maintenanceIssue(23)).toEqual({ text: 'Oxygen leak. If ship is low on O2, lose 1d5 extra per day.', major: true });
    expect(maintenanceIssue(56).major).toBe(false);
    expect(maintenanceIssue(57).major).toBe(true);
    expect(maintenanceIssue(66).major).toBe(true);
    expect(maintenanceIssue(67).major).toBe(false);
    expect(maintenanceIssue(99).major).toBe(true);
  });
  it('rolls 1d5+1 issues for a newly acquired ship (p. 38)', () => {
    expect(rollStartingRepairs(low)).toEqual([maintenanceIssue(0), maintenanceIssue(0)]);
    expect(rollStartingRepairs(high)).toHaveLength(6);
  });
});
