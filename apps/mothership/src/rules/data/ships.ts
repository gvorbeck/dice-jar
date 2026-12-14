// Shipbreaker's Toolkit (SBT): the ships with stat blocks (pp. 10-26), ship weapons (p. 29), upgrades (p. 28),
// the Megadamage table (p. 35) and the Maintenance Issues table (p. 39).
// shortcut: costs, sizes, deckplans and notes stay in the book, upgrade when the manifest tracks money.

/** What an upgrade changes on the manifest when it is installed (p. 28). `hull` raises Maximum Hull to that value. */
export interface UpgradeEffect {
  thrusters?: number;
  systems?: number;
  upgradesMax?: number;
  hardpointsMax?: number;
  fuelMax?: number;
  shipClass?: number;
  hull?: number;
  /** One step up the base Megadamage, from 1 to 1d5 to 1d10. */
  mdmgStep?: true;
}

export interface Upgrade {
  name: string;
  major: boolean;
  text: string;
  effect?: UpgradeEffect;
}

export const UPGRADES: readonly Upgrade[] = [
  {
    name: 'Agar Cushioning',
    major: false,
    text: 'Cryosickness lasts 1d10 hours, not 1 week. Stats & Saves only start to deteriorate after ten years in cryosleep, and then at half the rate.',
  },
  { name: 'Comms Jammer', major: false, text: 'Systems Check (Firing Range): jam communications and eavesdrop.' },
  { name: 'Contraband Hold', major: false, text: 'A small hidden Cargo Bay, very hard for boarding parties to find.' },
  { name: 'Cosmetic Remodel', major: false, text: 'A better-looking interior: paint, furnishings and decorations.' },
  { name: 'Cryochamber', major: false, text: 'Up to 24 more cryopods per Ship Class.' },
  { name: 'Dedicated Reactor', major: false, text: '+10 Systems.', effect: { systems: 10 } },
  { name: 'Deep Space Scanners', major: false, text: 'Every detection ability reaches 1 Range Band further.' },
  { name: 'Emergency Systems', major: false, text: '1 month of emergency power and Life Support. Replace it after use.' },
  { name: 'Expanded Fuel Bay', major: false, text: '+12 maximum Fuel.', effect: { fuelMax: 12 } },
  { name: 'Habitat Module', major: false, text: 'Up to 24 more crew capacity per Ship Class.' },
  { name: 'Machine Shop', major: false, text: 'Repair up to 3 MDMG and 3 Hull without returning to port. Resupply for 200kcr.' },
  { name: 'Medbay', major: false, text: 'Rest Saves aboard are at [+]. Other treatment at the Warden’s discretion.' },
  { name: 'Reinforced Plating', major: false, text: 'Maximum Hull rises to 1.', effect: { hull: 1 } },
  { name: 'Science Lab', major: false, text: 'Detailed research, study, testing and experiments on samples.' },
  { name: 'Adaptive Armor', major: true, text: 'Maximum Hull rises to 2.', effect: { hull: 2 } },
  { name: 'Enhanced A.I.', major: true, text: '+15 Systems.', effect: { systems: 15 } },
  { name: 'Expanded Frame', major: true, text: '+5 Upgrades.', effect: { upgradesMax: 5 } },
  { name: 'Hangar/Dronebay', major: true, text: 'Stores and maintains 4 Class-0 vessels.' },
  { name: 'Hardpoint', major: true, text: '+1 Hardpoint. Each more costs 3x the one before.', effect: { hardpointsMax: 1 } },
  { name: 'Improved Radiators', major: true, text: '+15 Thrusters.', effect: { thrusters: 15 } },
  {
    name: 'Increased MDMG Output',
    major: true,
    text: 'Megadamage from 1 to 1d5, or from 1d5 to 1d10 at most.',
    effect: { mdmgStep: true },
  },
  { name: 'Jump-1 Drive', major: true, text: 'Standard commercial Jump Drive: Jump-1 travel.' },
  { name: 'Jump-2 Drive', major: true, text: 'Standard military Jump Drive: Jump-2 travel.' },
  { name: 'Jump-3 Drive', major: true, text: 'Long range, cutting edge Jump Drive: Jump-3 travel.' },
  { name: 'Jump-4+ Drive', major: true, text: 'Highly experimental. Not on the open market.' },
  { name: 'Redundant Systems', major: true, text: 'Ignore any one Megadamage roll. Replace it after use.' },
  {
    name: 'Signature Reduction',
    major: true,
    text: 'While on, the ship is detectable only with a Systems Check [-] at Firing Range. Fuel costs and travel times double. Not in Core Space.',
  },
  {
    name: 'Streamlined Fuel Injectors',
    major: true,
    text: '1 Fuel lasts 2 months of travel. In the movement phase, bidding 1 Fuel counts as 2.',
  },
  { name: 'System Overhaul', major: true, text: 'Ship Class +1.', effect: { shipClass: 1 } },
  { name: 'Targeting Sensors', major: true, text: 'Systems Check (Firing Range): [+] on Battle Checks in ship combat.' },
];

export interface ShipWeapon {
  name: string;
  /** Added to Battle (p. 29). */
  bonus: number;
  text: string;
  /** false: defense only, so the ship deals no Megadamage with it alone (pp. 23, 29). */
  offensive: boolean;
  /** Added to the Megadamage dealt. */
  mdmg?: number;
}

export const SHIP_WEAPONS: readonly ShipWeapon[] = [
  { name: 'Autocannon', bonus: 2, offensive: true, text: 'Kinetic ballistic weaponry.' },
  { name: 'Electronic Countermeasures', bonus: 1, offensive: true, text: 'The enemy’s MDMG rolls are at [-].' },
  { name: 'Laser Cannon', bonus: 1, offensive: true, text: 'A laser for scrapping hulks and cutting asteroids.' },
  {
    name: 'Laser Defense System',
    bonus: 1,
    offensive: false,
    text: 'Ignore the enemy’s MDMG bonus from Missile Launchers. As the only weapon, the ship deals no MDMG.',
  },
  { name: 'Missile Launcher (Light)', bonus: 3, offensive: true, text: 'Light missiles.' },
  { name: 'Missile Launcher (Heavy)', bonus: 5, offensive: true, mdmg: 1, text: '+1 MDMG.' },
  { name: 'Particle Beam', bonus: 1, offensive: true, text: 'The enemy makes a Systems Check or its Radiation Level rises by 1.' },
  { name: 'Railgun', bonus: 2, offensive: true, text: 'Can fire at Detection Range.' },
];

export interface BookShip {
  make: string;
  model: string;
  type: string;
  page: number;
  jump: number;
  shipClass: number;
  thrusters: number;
  /** Battle before weapons and fighters. */
  battleBase: number;
  systems: number;
  hull: number;
  crewMax: number;
  cryopods: number;
  fuelMax: number;
  escapePods: number;
  hardpointsMax: number;
  weapons: string[];
  mdmgBase: '1' | '1d5' | '1d10';
  upgradesMax: number;
  upgrades: string[];
  fighters: number;
  craft: string[];
}

const base = { fighters: 0, craft: [] as string[], weapons: [] as string[], upgrades: [] as string[], hull: 0 };

export const BOOK_SHIPS: readonly BookShip[] = [
  {
    ...base,
    ...{ make: 'Aava Industrial', model: 'S5', type: 'Raider', page: 10, jump: 1, shipClass: 1 },
    ...{ thrusters: 20, battleBase: 5, systems: 5, crewMax: 8, cryopods: 8, fuelMax: 12, escapePods: 1 },
    ...{ hardpointsMax: 2, mdmgBase: '1', upgradesMax: 4, craft: ['Coffin Lander'] },
  },
  {
    ...base,
    ...{ make: 'Sato GS', model: 'Grail VI', type: 'Executive Transport', page: 12, jump: 2, shipClass: 1 },
    ...{ thrusters: 35, battleBase: 5, systems: 35, crewMax: 16, cryopods: 16, fuelMax: 14, escapePods: 4 },
    ...{ hardpointsMax: 1, mdmgBase: '1', upgradesMax: 3, upgrades: ['Agar Cushioning', 'Cosmetic Remodel', 'Medbay'] },
  },
  {
    ...base,
    ...{ make: 'Valecore', model: 'T9LC Platypus', type: 'Freighter', page: 14, jump: 1, shipClass: 2 },
    ...{ thrusters: 25, battleBase: 20, systems: 20, crewMax: 12, cryopods: 12, fuelMax: 12, escapePods: 1 },
    ...{ hardpointsMax: 1, mdmgBase: '1d5', upgradesMax: 4, upgrades: ['Contraband Hold'] },
  },
  {
    ...base,
    ...{ make: 'Arma', model: 'Type-19', type: 'Patrol Craft', page: 17, jump: 0, shipClass: 2 },
    ...{ thrusters: 30, battleBase: 30, systems: 15, crewMax: 12, cryopods: 24, fuelMax: 18, escapePods: 3 },
    ...{ hardpointsMax: 2, weapons: ['Autocannon'], mdmgBase: '1d5', upgradesMax: 3, craft: ['Boarding Skiff'] },
  },
  {
    ...base,
    ...{ make: 'Sebaco', model: 'Ras-62', type: 'Salvage Cutter', page: 20, jump: 0, shipClass: 3 },
    ...{ thrusters: 15, battleBase: 20, systems: 20, crewMax: 8, cryopods: 12, fuelMax: 6, escapePods: 1 },
    ...{ hardpointsMax: 1, weapons: ['Laser Cannon'], mdmgBase: '1d5', upgradesMax: 4 },
    ...{ upgrades: ['Hangar/Dronebay', 'Medbay', 'Machine Shop'], craft: ['Utility Pod', 'Utility Pod'] },
  },
  {
    ...base,
    ...{ make: 'Gauss', model: 'FAC-Grendel', type: 'Corvette', page: 20, jump: 1, shipClass: 4, hull: 1 },
    ...{ thrusters: 25, battleBase: 30, systems: 20, crewMax: 60, cryopods: 60, fuelMax: 6, escapePods: 15 },
    ...{ hardpointsMax: 3, weapons: ['Missile Launcher (Light)', 'Autocannon'], mdmgBase: '1d10', upgradesMax: 4 },
    ...{ upgrades: ['Hangar/Dronebay', 'Medbay'], fighters: 2, craft: ['Dropship'] },
  },
  {
    ...base,
    ...{ make: 'BAS-Lehman', model: 'Contessa', type: 'Jumpliner', page: 23, jump: 1, shipClass: 3 },
    ...{ thrusters: 25, battleBase: 15, systems: 20, crewMax: 100, cryopods: 500, fuelMax: 12, escapePods: 50 },
    // The book's Agar Cushioning is for first class passengers only.
    ...{ hardpointsMax: 1, weapons: ['Laser Defense System'], mdmgBase: '1', upgradesMax: 2, upgrades: ['Agar Cushioning', 'Medbay'] },
  },
  {
    ...base,
    ...{ make: 'Tannhäuser', model: 'Hōshō', type: 'Troopship', page: 25, jump: 3, shipClass: 5, hull: 1 },
    ...{ thrusters: 25, battleBase: 30, systems: 25, crewMax: 48, cryopods: 400, fuelMax: 24, escapePods: 100 },
    ...{ hardpointsMax: 4, weapons: ['Missile Launcher (Light)', 'Autocannon', 'Autocannon'], mdmgBase: '1d10', upgradesMax: 5 },
    ...{ upgrades: ['Hangar/Dronebay', 'Hangar/Dronebay'], fighters: 4, craft: ['Dropship', 'Dropship', 'Dropship', 'Dropship'] },
  },
  {
    ...base,
    ...{ make: 'Northstar', model: 'Paragon', type: 'Exploration Vessel', page: 26, jump: 4, shipClass: 5 },
    ...{ thrusters: 20, battleBase: 25, systems: 40, crewMax: 48, cryopods: 200, fuelMax: 120, escapePods: 12 },
    ...{ hardpointsMax: 2, weapons: ['Laser Cannon', 'Laser Defense System'], mdmgBase: '1d5', upgradesMax: 5 },
    ...{ upgrades: ['Science Lab', 'Medbay', 'Deep Space Scanners', 'Hangar/Dronebay'], craft: ['Dropship', 'Dropship'] },
  },
];

/** p. 35: the effect at each Megadamage total, 0 to 9+. */
export const MEGADAMAGE: readonly { name: string; text: string }[] = [
  { name: 'All systems normal', text: '5x5. Ready to ride.' },
  { name: 'Emergency fuel leak', text: 'Every time you spend fuel, you spend 1 more.' },
  { name: 'Weapons offline', text: 'Automatically fail Battle Checks.' },
  { name: 'Navigation offline', text: 'Cannot make Thrusters Checks. 10% chance all navigation data is wiped.' },
  { name: 'Fire on deck', text: 'Fire spreads through the ship. Toxic and corrosive (10 DMG/round) atmosphere where it burns.' },
  {
    name: 'Hull breach',
    text: 'All aboard make a Body Save or take 1 Wound (Explosion). Critical Failure: violently sucked into space.',
  },
  { name: 'Life support systems offline', text: 'Oxygen limited to 1d10 x the maximum crew capacity.' },
  { name: 'Radiation leak', text: 'Radiation Level increases every 2d10 minutes.' },
  { name: 'Dead in the water', text: 'All systems offline, emergency power only.' },
  { name: 'Abandon ship!', text: 'Ship is destroyed in 1d10 minutes.' },
];

/** p. 39: the Maintenance Issues table, one entry per d100 roll 00-99. Rolls 23-33, 57-66 and 90-99 are Major Repairs. */
export const MAINTENANCE: readonly string[] = [
  'Rancid smell permeates cabins.',
  'Huge mess everywhere.',
  'Staticky comms.',
  'Faulty electrical system.',
  'Loose couplings.',
  'Hidden (highly illegal) contraband.',
  'Autopilot systems down.',
  'Leaking hydraulic systems.',
  'Creaking hull.',
  'Damaged bulkheads.',
  'Misaligned docking clamps.',
  'Viewports blocked.',
  'Jammed exterior airlocks.',
  'Dysfunctional gravity plating.',
  'Out of code compliance.',
  'Controls sticking.',
  'Coolant leak.',
  'Miscalibrated Thruster Gimbal System.',
  'Bevvy of OSHA violations.',
  'Blocked air vents.',
  'Emergency lighting only.',
  'Internal networking issues.',
  'Inaccurate data collection.',
  'Oxygen leak. If ship is low on O2, lose 1d5 extra per day.',
  'Throttled afterburners. -2d10 Thrusters.',
  'Lemon. Maintenance Checks at [-].',
  'Slow acceleration. +1 Week to travel.',
  'Inaccurate navigation.',
  'Miscalibrated targeting sensors. -1d10 Battle.',
  'Faulty cryopods. Nightmares. Cryosickness lasts an additional week.',
  'Malfunctioning escape pods.',
  'Unable to send distress signals.',
  'Sabotaged coolant system.',
  'Death trap. [-] on all rolls.',
  'Worn landing struts.',
  'Out-of-date air filters.',
  'Corroded pipes.',
  'Inaccurate orbital transfer navigation.',
  'Worn out fuel injection nozzles.',
  'Inoperative exterior lighting system.',
  'Defective intercom system.',
  'Inadequate waste recycling.',
  'Faulty altitude control thrusters.',
  'Insufficient Life Support redundancy.',
  'Delayed communication relays.',
  'Damaged fuel lines.',
  'Corroded exhaust manifolds.',
  'Terminal displays non-functional.',
  'Check engine light won’t turn off.',
  'Failed backup systems.',
  'Faulty door locks.',
  'Buggy communications.',
  'Infected food storage facilities.',
  'Corrupted data banks.',
  'Jammed cargo bay doors.',
  'Flickering interior lights.',
  'Failed airlock seals.',
  'Fuel leak. Burn +1 Fuel every time you spend fuel.',
  'Jump bug. 10% chance a Jump takes 2d10 months, not 2d10 days.',
  'Fragile. Always take +1 MDMG.',
  'Cracked heat shields.',
  'Outdated software. -1d10 Systems.',
  'Inadequate water filtration. Parasites in the water supply.',
  'Malfunctioning waste management system.',
  'Fusion Reactors overheating.',
  'Failed radiation filter.',
  'Radiation leak. Entire ship is at Radiation Level 2.',
  'Miscalibrated guidance system.',
  'Overloaded power storage.',
  'Malfunctioning sensor arrays.',
  'Failed Water Recovery System.',
  'Micrometeoroid hull damage.',
  'Faulty Carbon Dioxide Removal Assembly.',
  'Solar panel degradation.',
  'Computer failure from cosmic radiation.',
  'Overloaded circuitry.',
  'Malfunctioning plasma thruster.',
  'Thermal management system failure.',
  'Intermittent electrical outages.',
  'Fire suppression system out of code.',
  'Damaged floor paneling.',
  'Broken light fixture in remote corridor.',
  'Damaged coolant pump.',
  'Cracked viewports.',
  'Systems overloaded with malware.',
  'Leaky fuel valve.',
  'Jammed exhaust vent.',
  'Stuck waste disposal chute.',
  'Lifts non-functioning.',
  'Damaged communications antenna.',
  'Clogged air filtration. Crew capacity cut in half.',
  'Malfunctioning climate control. 85 ºF / 29 ºC at all times.',
  'No emergency power.',
  'Weak frame. -1 Hull, -1 Upgrade.',
  'Toxic chemical spill.',
  'Poor scanners. Ship has to be one range band closer than normal.',
  'Counterfeit papers. Ship is stolen. There is a bounty on it.',
  'Corrupted A.I.',
  'Warp Cores fail 10% of the time.',
  'Rust bucket. Everything that can go wrong, does. +1 Minimum Stress to crew.',
];
