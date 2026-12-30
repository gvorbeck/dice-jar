import { clamp } from '@dice-jar/clamp';
import { roll } from '@dice-jar/dice';
import type { Ship } from '@/model/ship';
import { MAINTENANCE, MEGADAMAGE, SHIP_WEAPONS, UPGRADES } from './data/ships';

// Every rule here cites its page in the Mothership Shipbreaker's Toolkit (SBT).

type Rng = () => number;

const weapon = (name: string) => SHIP_WEAPONS.find((w) => w.name === name);
export const upgradeByName = (name: string) => UPGRADES.find((u) => u.name === name);

/** p. 29: each weapon adds its bonus to Battle, and each Fighter +1, up to +10. A weapon the book doesn't list adds nothing. */
export const battle = (s: Ship) =>
  Math.min(99, s.battleBase + s.weapons.reduce((sum, w) => sum + (weapon(w)?.bonus ?? 0), 0) + Math.min(10, s.fighters));

/**
 * The Megadamage a hit deals: nothing until an offensive weapon is installed (p. 14), and nothing with a Laser Defense System alone
 * (pp. 23, 29). A Heavy Missile Launcher adds 1 (p. 29). '' when the ship deals none.
 */
export const mdmgDealt = (s: Ship) => {
  const installed = s.weapons.map(weapon).filter((w) => w !== undefined);
  if (!installed.some((w) => w.offensive)) return '';
  const extra = installed.reduce((sum, w) => sum + (w.mdmg ?? 0), 0);
  return extra ? `${s.mdmgBase}+${extra}` : s.mdmgBase;
};

/** p. 35: at 06 life support goes offline. With O2 on the manifest, it is offline already. */
export const losesAir = (s: Ship, megadamage: number) => megadamage >= 6 && s.oxygen < 0;

/** p. 35: Hull ignores a smaller hit; a hit at least as large breaks it and the rest goes through. At 9 the ship is destroyed. */
export const takeMegadamage = (s: Ship, hit: number) =>
  hit < s.hull ? { hull: s.hull, megadamage: s.megadamage } : { hull: 0, megadamage: Math.min(9, s.megadamage + hit - s.hull) };

/** p. 35: the effect of every total the ship has reached, 01 up. */
export const megadamageEffects = (s: Ship) => MEGADAMAGE.slice(1, s.megadamage + 1);

/** p. 35: Weapons offline at 2 and Navigation offline at 3. */
export const weaponsOffline = (s: Ship) => s.megadamage >= 2;
export const navigationOffline = (s: Ship) => s.megadamage >= 3;

const STEPS: Ship['mdmgBase'][] = ['1', '1d5', '1d10'];

// The highest each stat an upgrade raises can go.
const TOP = { thrusters: 99, systems: 99, upgradesMax: 99, hardpointsMax: 99, fuelMax: 999, shipClass: 9 } as const;
const RAISED = Object.keys(TOP) as (keyof typeof TOP)[];

// shortcut: removing an upgrade that raised Maximum Hull leaves the Hull as it is, upgrade when a removal asks what the Hull was before.
const apply = (s: Ship, name: string, sign: 1 | -1) => {
  const e = upgradeByName(name)?.effect;
  if (!e) return;
  for (const k of RAISED) s[k] = clamp(s[k] + sign * (e[k] ?? 0), 0, TOP[k]);
  s.fuel = Math.min(s.fuel, s.fuelMax);
  if (e.hull && sign > 0 && s.hullMax < e.hull) s.hull = s.hullMax = e.hull;
  if (e.mdmgStep) s.mdmgBase = STEPS[clamp(STEPS.indexOf(s.mdmgBase) + sign, 0, 2)]!;
};

/** False when a stat's top would cut the upgrade's effect short: removing it later would then take away more than it gave. */
export const canInstall = (s: Ship, name: string) => {
  const e = upgradeByName(name)?.effect;
  return !e || (RAISED.every((k) => s[k] + (e[k] ?? 0) <= TOP[k]) && !(e.mdmgStep && s.mdmgBase === STEPS.at(-1)));
};

/**
 * p. 28: an upgrade's effect goes on the manifest once, when it is installed. The book's stat blocks already include the upgrades
 * they list, so effects are never added up from the list. A name the book doesn't have is kept with no effect.
 */
export const install = (s: Ship, name: string, at = s.upgrades.length) => {
  if (!canInstall(s, name)) return;
  s.upgrades.splice(at, 0, name);
  apply(s, name, 1);
};
export const uninstall = (s: Ship, i: number) => {
  const [name] = s.upgrades.splice(i, 1);
  if (name !== undefined) apply(s, name, -1);
};
/**
 * p. 28: the list with one upgrade more or one less, as Remove and its Undo give it. The manifest changes with it. `held` is the ship
 * when Remove was pressed: the Undo gives back the fuel that the smaller tank had no room for.
 */
export const setUpgrades = (s: Ship, next: readonly string[], held = s) => {
  const at = s.upgrades.findIndex((name, i) => name !== next[i]);
  const i = at < 0 ? s.upgrades.length : at;
  if (next.length < s.upgrades.length) uninstall(s, i);
  else if (next[i] !== undefined) {
    install(s, next[i], i);
    const room = held.fuelMax - (upgradeByName(next[i])?.effect?.fuelMax ?? 0);
    s.fuel = Math.min(s.fuelMax, s.fuel + Math.max(0, held.fuel - room));
  }
};

/** p. 39: rolls 23-33, 57-66 and 90-99 are Major Repairs, the rest Minor. */
export const maintenanceIssue = (r: number) => ({
  text: MAINTENANCE[r]!,
  major: (r >= 23 && r <= 33) || (r >= 57 && r <= 66) || r >= 90,
});

/** p. 38: a newly acquired ship starts with 1d5+1 Repairs from the Maintenance Issues table. */
export const rollStartingRepairs = (rng: Rng = Math.random) =>
  Array.from({ length: roll('1d5+1', rng).total }, () => maintenanceIssue(roll('1d100', rng).total - 1));
