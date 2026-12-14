import { describe, expect, it } from 'vitest';
import { newShip, parseShip, summary, type Ship } from './ship';

/** The Freighter as the manifest example fills it in (Shipbreaker's Toolkit pp. 4-5, 14). */
const freighter = (over: Partial<Ship> = {}): Ship => ({
  ...newShip(),
  name: 'USCSS Falstaff',
  captain: 'Marshall',
  make: 'Valecore',
  model: 'T9LC Platypus',
  type: 'Freighter',
  jump: 1,
  shipClass: 2,
  thrusters: 25,
  battleBase: 20,
  systems: 20,
  fuel: 12,
  fuelMax: 12,
  crew: 3,
  crewMax: 12,
  cryopods: 12,
  escapePods: 1,
  mdmgBase: '1d5',
  upgradesMax: 4,
  upgrades: ['Contraband Hold'],
  cargo: ['Terraformer x4'],
  repairsMinor: ['Coolant leak'],
  ...over,
});

describe('parseShip', () => {
  it('reads what newShip makes, and a filled-in manifest', () => {
    expect(parseShip(newShip())).toEqual(newShip());
    expect(parseShip(freighter())).toEqual(freighter());
  });
  it('takes the Troopship, the largest book ship (p. 25): 400 cryopods, 100 escape pods, two of one weapon', () => {
    const troopship = freighter({ cryopods: 400, escapePods: 100, weapons: ['Missile Launcher (Light)', 'Autocannon', 'Autocannon'] });
    expect(parseShip(troopship)).toEqual(troopship);
  });
  it('rejects 10 or more Megadamage, Hull past 9, a base Megadamage the book does not have and unknown shapes', () => {
    const s = newShip();
    expect(() => parseShip({ ...s, megadamage: 10 })).toThrow();
    expect(() => parseShip({ ...s, hull: 10 })).toThrow();
    expect(() => parseShip({ ...s, mdmgBase: '2d10' })).toThrow();
    expect(() => parseShip({ ...s, oxygen: -2 })).toThrow();
    expect(() => parseShip({ ...s, version: 2 })).toThrow();
    expect(() => parseShip('x')).toThrow();
  });
});

describe('summary', () => {
  it('copies what the crew page lists', () => {
    expect(summary(freighter({ name: ' USCSS Falstaff ', megadamage: 2 }))).toEqual({
      name: 'USCSS Falstaff',
      type: 'Freighter',
      jump: 1,
      shipClass: 2,
      megadamage: 2,
    });
  });
});
