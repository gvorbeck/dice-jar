// PSG p. 2: damage of each weapon a loadout (p. 7) can hold. A loadout item names its weapon first.
// shortcut: only the damage dice; range, shots, Wound type and specials stay in the book.

/** `mode` 'adv': the weapon's damage has Advantage. */
export const WEAPONS: readonly { name: string; dmg: string; mode?: 'adv' }[] = [
  { name: 'Boarding Axe', dmg: '2d10' },
  { name: 'Combat Knife', dmg: '1d5', mode: 'adv' }, // as Scalpel DMG [+] (p. 7)
  { name: 'Combat Shotgun', dmg: '4d10' },
  { name: 'Crowbar', dmg: '1d5' },
  { name: 'Flamethrower', dmg: '2d10' },
  { name: 'Flare Gun', dmg: '1d5' },
  { name: 'Foam Gun', dmg: '1' },
  { name: 'Frag Grenade', dmg: '3d10' },
  { name: 'General-Purpose Machine Gun', dmg: '4d10' },
  { name: 'Laser Cutter', dmg: '1d100' },
  { name: 'Nail Gun', dmg: '1d5' },
  { name: 'Pulse Rifle', dmg: '3d10' },
  { name: 'Revolver', dmg: '1d10+1' },
  { name: 'Rigging Gun', dmg: '1d10' },
  { name: 'Scalpel', dmg: '1d5' },
  { name: 'SMG', dmg: '2d10' },
  { name: 'Smart Rifle', dmg: '4d10' },
  { name: 'Stun Baton', dmg: '1d5' },
  { name: 'Tranq Pistol', dmg: '1d5' },
  { name: 'Utility Knife', dmg: '1d5' }, // as Scalpel (p. 7)
  { name: 'Vibechete', dmg: '3d10' },
];
