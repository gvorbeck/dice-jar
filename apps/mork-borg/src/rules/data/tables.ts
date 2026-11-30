// Mörk Borg tables, cited by book and page. Names and short mechanics only; the full wording stays in the books.

/** Barebones p. 2: d6 then d8. Row n holds the d8 results for a d6 of n + 1. */
export const NAMES = [
  ['Aerg-Tval', 'Agn', 'Arvant', 'Belsum', 'Belum', 'Brint', 'Börda', 'Daeru'],
  ['Eldar', 'Felban', 'Gotven', 'Graft', 'Grin', 'Grittr', 'Haerü', 'Hargha'],
  ['Harmug', 'Jotna', 'Karg', 'Karva', 'Katla', 'Keftar', 'Klort', 'Kratar'],
  ['Kutz', 'Kvetin', 'Lygan', 'Margar', 'Merkari', 'Nagl', 'Niduk', 'Nifehl'],
  ['Prügl', 'Qillnach', 'Risten', 'Svind', 'Theras', 'Therg', 'Torvul', 'Törn'],
  ['Urm', 'Urvarg', 'Vagal', 'Vatan', 'Von', 'Vrakh', 'Vresi', 'Wemut'],
] as const;

/** Barebones p. 21, d6: what you carry things in. */
export const CONTAINERS = [
  null,
  null,
  'Backpack (holds 7 normal-sized items)',
  'Sack (holds 10 normal-sized items)',
  'Small wagon',
  'Donkey',
] as const;

/** An item the starting tables give; `pre` is the Presence it was rolled with, `d` rolls a die. */
type Make = (pre: number, d: (dice: string) => number) => { name: string; note: string };
/** A row that is a scroll, so a class that can't read rerolls it (Barebones p. 46) and the weapon and armor dice shrink (p. 23). */
export type GearRow = Make | 'unclean' | 'sacred';

/** Barebones p. 22, first d12. */
export const GEAR_A: readonly GearRow[] = [
  () => ({ name: 'Rope, 30 feet', note: '' }),
  (pre) => ({ name: `Torches ×${pre + 4}`, note: '' }),
  (pre) => ({ name: 'Lantern', note: `oil for ${pre + 6} hours` }),
  () => ({ name: 'Magnesium strip', note: '' }),
  'unclean',
  () => ({ name: 'Sharp needle', note: '' }),
  (pre) => ({ name: 'Medicine chest', note: `${pre + 4} uses: stops bleeding or infection, heals d6` }),
  () => ({ name: 'Metal file and lockpicks', note: '' }),
  () => ({ name: 'Bear trap', note: 'Presence DR14 to spot, d8 damage' }),
  () => ({ name: 'Bomb', note: 'd10 damage' }),
  (_, d) => ({ name: 'Red poison', note: `${d('d4')} doses: Toughness DR12 or d10 damage` }),
  () => ({ name: 'Silver crucifix', note: '' }),
];

/** Barebones p. 22, second d12. */
export const GEAR_B: readonly GearRow[] = [
  (_, d) => ({ name: 'Life elixir', note: `${d('d4')} doses: heals d6 and removes infection` }),
  'sacred',
  (_, d) => ({ name: 'Small but vicious dog', note: `${d('d6+2')} HP, bite d4, obeys only you` }),
  (_, d) => ({ name: `Monkeys ×${d('d4')}`, note: 'd4+2 HP each, punch or bite d4' }),
  () => ({ name: 'Exquisite perfume', note: 'worth 25s' }),
  () => ({ name: 'Toolbox', note: '10 nails, tongs, hammer, small saw, drill' }),
  () => ({ name: 'Heavy chain, 15 feet', note: '' }),
  () => ({ name: 'Grappling hook', note: '' }),
  () => ({ name: 'Shield', note: '−1 damage, or break it to ignore one attack' }),
  () => ({ name: 'Crowbar', note: 'd4 damage' }),
  () => ({ name: 'Lard', note: '5 meals in a pinch' }),
  () => ({ name: 'Tent', note: '' }),
];

/** Barebones p. 23, d10. Bows and crossbows come with Presence + 10 shots. */
export const WEAPONS = [
  { name: 'Femur', damage: 'd4' },
  { name: 'Staff', damage: 'd4' },
  { name: 'Shortsword', damage: 'd4' },
  { name: 'Knife', damage: 'd4' },
  { name: 'Warhammer', damage: 'd6' },
  { name: 'Sword', damage: 'd6' },
  { name: 'Bow', damage: 'd6', ammo: 'arrows' },
  { name: 'Flail', damage: 'd8' },
  { name: 'Crossbow', damage: 'd8', ammo: 'bolts' },
  { name: 'Zweihänder', damage: 'd10' },
] as const;

/** Barebones p. 23, d4; the index is the tier. Penalties are DR added to Agility tests and to defence. */
export const ARMOR = [
  { name: 'No armor', reduce: '', agility: 0, defence: 0 },
  { name: 'Light armor', reduce: 'd2', agility: 0, defence: 0 },
  { name: 'Medium armor', reduce: 'd4', agility: 2, defence: 2 },
  { name: 'Heavy armor', reduce: 'd6', agility: 4, defence: 2 },
] as const;

/** Barebones pp. 34-35, d10 each. */
export const UNCLEAN_SCROLLS = [
  'Palms Open the Southern Gate',
  'Tongue of Eris',
  'Te-le-kin-esis',
  'Lucy-fires Levitation',
  'Daemon of Capillaries',
  'Nine Violet Signs Unknot the Storm',
  'Metzhuotl Blind Your Eye',
  'Foul Psychopomp',
  'Eyelid Blinds the Mind',
  'Death',
] as const;
export const SACRED_SCROLLS = [
  'Grace of a Dead Saint',
  'Grace for a Sinner',
  'Whispers Pass the Gate',
  'Aegis of Sorrow',
  'Unmet Fate',
  'Bestial Speech',
  "False Dawn/Night's Chariot",
  'Hermetic Step',
  "Roskoe's Consuming Glare",
  'Enochian Syntax',
] as const;

/** Feretory p. 66, d10. Each counts as a normal-sized item and is used like a scroll. */
export const TABLETS = [
  'Dream Theory',
  'Total Matter Comprehension',
  'Ping the Shared Subconscious',
  'Logical Prognostication',
  'Carno-Organic Speleophagy',
  'Time-Locked Pneumotoxin',
  'Induced Irrelevance',
  'Structural Cryo Condensation',
  'Meta-Alchemy',
  'Memetic Cognitive Palpitation',
] as const;
