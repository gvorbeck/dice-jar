// The optional classes: Barebones pp. 46-57, Feretory pp. 58-65, Heretic pp. 12-15. Names and numbers only; each rule points at its page.

export type AbilityKey = 'str' | 'agi' | 'pre' | 'tou';

export interface CharClass {
  id: string;
  name: string;
  /** Where it is, for the sheet's "see the book" line. */
  source: string;
  silver: string;
  omens: string;
  hp: string;
  /** Added to the 3d6 before the ability table. */
  dice?: Partial<Record<AbilityKey, number>>;
  /** Added to the ability itself, after the table (the Pale One). */
  shift?: Partial<Record<AbilityKey, number>>;
  /** Weapon and armor dice; left out, the ordinary ones (d10 and d4, or d6 and d2 with a scroll). `armor: null` never wears any. */
  weapon?: string;
  armor?: string | null;
  /** Reroll heavy armor (Wretched Royalty). */
  noHeavy?: boolean;
  /** Can't understand scrolls, so a starting scroll is rerolled (Fanged Deserter). */
  illiterate?: boolean;
  /** Scrolls the class starts with besides the starting gear's. */
  scrolls?: { kind: 'random' | 'unclean'; count: string };
  tablet?: boolean;
  /**
   * The class's own table: how many different rows to roll, and the rows. `item` puts a thing in the gear: the row itself (`true`) or
   * what it names; `note` is that item's note (damage dice first, so the sheet can strike with it). `omens` replaces the Omens die;
   * `noArmor` wears none.
   */
  table?: {
    label: string;
    count: number;
    rows: readonly { name: string; item?: string | true; note?: string; omens?: string; noArmor?: boolean }[];
  };
  /** Standing rules, one line each, with their page. */
  rules: readonly string[];
  /** DR added to tests of these abilities; defence counts as Agility unless `defence` says otherwise. */
  dr?: { abilities: readonly AbilityKey[]; n: number; defence?: boolean };
}

const rows = (...names: string[]) => names.map((name) => ({ name }));

export const CLASSES: readonly CharClass[] = [
  {
    id: 'fanged-deserter',
    name: 'Fanged Deserter',
    source: 'Barebones pp. 46-47',
    silver: '2d6*10',
    omens: 'd2',
    hp: 'd10',
    dice: { str: 2, agi: -1, pre: -1 },
    illiterate: true,
    dr: { abilities: ['agi'], n: 2, defence: false },
    table: {
      label: 'Starting item',
      count: 1,
      rows: [
        { name: 'Crumpled monster mask', item: true, note: 'lesser creatures check Morale every round' },
        { name: 'The brown scimitar of Galgenbeck', item: true, note: 'd6, attack and defence DR10' },
        { name: 'Wizard teeth', item: true, note: 'a 6 on each before battle: one max-damage attack' },
        { name: "Old Sigûrd's sling", item: true, note: '2d4, fist-sized rocks' },
        { name: 'Ancient gore-hound', item: true, note: 'bite d6 at DR10, 10 HP' },
        { name: "The shoe of Death's horse", item: true, note: 'd4 at DR10, returns to your hand' },
      ],
    },
    rules: [
      'Bite attack: DR10, d6 damage, up close; on 1-2 on a d6 the enemy gets a free attack (p. 46).',
      'Agility tests are DR14 instead of DR12, except defence (p. 46).',
      'Illiterate: cannot use scrolls (p. 46).',
    ],
  },
  {
    id: 'gutterborn-scum',
    name: 'Gutterborn Scum',
    source: 'Barebones pp. 48-49',
    silver: '1d6*10',
    omens: 'd2',
    hp: 'd6',
    dice: { str: -2 },
    weapon: 'd6',
    armor: 'd2',
    dr: { abilities: ['pre', 'agi'], n: -2 },
    table: {
      label: 'Specialty',
      count: 1,
      rows: [
        { name: "Coward's jab" },
        { name: 'Filthy fingersmith', item: 'Lockpicks' },
        { name: 'Abominable gob lobber' },
        { name: 'Escaping fate' },
        { name: 'Excretal stealth' },
        { name: 'Dodging death' },
      ],
    },
    rules: [
      'Presence and Agility tests are DR2 lower (p. 48).',
      'Getting better the first time rolls a second specialty; after that you may reroll one or both (p. 49).',
    ],
  },
  {
    id: 'esoteric-hermit',
    name: 'Esoteric Hermit',
    source: 'Barebones pp. 50-51',
    silver: '1d6*10',
    omens: 'd4',
    hp: 'd4',
    dice: { pre: 2, str: -2 },
    weapon: 'd4',
    armor: 'd2',
    scrolls: { kind: 'random', count: '1' },
    table: {
      label: 'Starting item',
      count: 1,
      rows: [
        { name: 'Master of fate' },
        { name: 'Book of boiling blood', item: true, note: 'once a day' },
        { name: 'Speaker of truths' },
        { name: 'Initiate of the invisible college' },
        { name: 'Bard of the undying', item: 'Harp', note: '+d4 on reaction rolls' },
        { name: 'Hawk as weapon', item: 'Hawk', note: 'claws d4 at DR10, 8 HP' },
      ],
    },
    rules: ['Starts with one random scroll, sacred or unclean (p. 50).'],
  },
  {
    id: 'wretched-royalty',
    name: 'Wretched Royalty',
    source: 'Barebones pp. 52-53',
    silver: '4d6*10',
    omens: 'd2',
    hp: 'd6',
    weapon: 'd8',
    armor: 'd4',
    noHeavy: true,
    table: {
      label: 'Starting item',
      count: 2,
      rows: [
        { name: 'The blade of your ancestors', item: true, note: 'd6+1, attack and defence DR10; talks' },
        { name: "'Poltroon' the court jester", item: true, note: '+2 attack and defence for two rounds' },
        { name: 'Barbarister the incredible horse', item: true, note: 'talks' },
        { name: 'Hamfund the squire', item: true, note: 'carries the cursed sword Eurekia (2d6)' },
        { name: 'The snake-skin gift', item: 'Snake-skin dagger', note: 'd4, a 1 kills by poison' },
        { name: 'Horn of the Schleswig lords', item: true, note: 'once a day' },
      ],
    },
    rules: ['Painfully average: no ability adjustments (p. 52).'],
  },
  {
    id: 'heretical-priest',
    name: 'Heretical Priest',
    source: 'Barebones pp. 54-55',
    silver: '3d6*10',
    omens: 'd4',
    hp: 'd8',
    dice: { pre: 2, str: -2 },
    weapon: 'd8',
    table: {
      label: 'Starting item',
      count: 1,
      rows: [
        { name: "Sacred shepherd's crook", item: true, note: '2d4, except to faithless humans' },
        { name: 'Stolen mitre', item: true, note: 'defence DR10' },
        { name: 'List of sins', item: true, note: 'Presence DR10 reveals evil' },
        { name: 'The blasphemous Nechrubel bible', item: true, note: 'once a day' },
        { name: "Stones taken from Thel-Emas' lost temple", item: true, note: 'reveal danger next door' },
        { name: '666 (wrong Jesus) crucifix', item: true, note: 'turns undead, trolls, goblins' },
      ],
    },
    rules: ['May use Powers while wearing medium armor (p. 54).'],
  },
  {
    id: 'occult-herbmaster',
    name: 'Occult Herbmaster',
    source: 'Barebones pp. 56-57',
    silver: '2d6*10',
    omens: 'd2',
    hp: 'd6',
    dice: { tou: 2, str: -2 },
    weapon: 'd6',
    armor: 'd2',
    rules: ['A portable laboratory: each day, two random decoctions (d8, p. 57) and d4 doses in all, spoiled after 24 hours (p. 56).'],
  },
  {
    id: 'cursed-skinwalker',
    name: 'Cursed Skinwalker',
    source: 'Feretory pp. 58-59',
    silver: '2d6*10',
    omens: 'd2',
    hp: 'd8',
    dice: { pre: -2, str: 1, tou: 1 },
    weapon: 'd6',
    armor: 'd2',
    table: {
      label: 'Other shape',
      count: 1,
      rows: rows(
        'Murder-plagued rat',
        'Flayed and dripping wolf',
        'Boneskulled raven',
        'Bear from Bergen Chrypt',
        'Life-and-death lizard',
        'Doomsaying monkey',
      ),
    },
    rules: ['Shifting into your other shape takes one painful round; armor and weapons are likely unusable in it (p. 58).'],
  },
  {
    id: 'pale-one',
    name: 'Pale One',
    source: 'Feretory pp. 60-61',
    silver: '1d6*10',
    omens: 'd4',
    hp: 'd6',
    shift: { agi: 1, pre: 1, tou: -2 },
    weapon: 'd6',
    armor: 'd2',
    table: {
      label: 'Blessing',
      count: 1,
      rows: [
        { name: 'The stars were right', omens: 'd4+2' },
        { name: 'Membranous wings', noArmor: true },
        ...rows('Uncommon clay', 'Mana from somewhere', 'Digitigrade limbs', 'Too many eyes'),
      ],
    },
    rules: ['Cannot use scrolls, but each dawn or dusk roll one random Power you can use (p. 60).'],
  },
  {
    id: 'dead-gods-prophet',
    name: "Dead God's Prophet",
    source: 'Feretory pp. 62-63',
    silver: '1d6*5',
    omens: 'd3',
    hp: 'd4',
    dice: { pre: 2, tou: -2 },
    weapon: 'd4',
    armor: 'd2',
    table: {
      label: 'Gift',
      count: 2,
      rows: rows(
        'Blood tells',
        'Lord of nothing',
        'Smell of decay',
        'Incoherent sophistic babble',
        'Ichor of rot',
        'My body, a vessel',
        'In death I live',
        'Eyes of holy fire',
      ),
    },
    rules: ['Using a scroll needs a DR12 Presence test first, or you try to destroy the false words (p. 62).'],
  },
  {
    id: 'forlorn-philosopher',
    name: 'Forlorn Philosopher',
    source: 'Feretory pp. 64-66',
    silver: '1d6*10',
    omens: 'd4',
    hp: 'd4',
    dice: { pre: 2, str: -2 },
    weapon: 'd6',
    armor: 'd2',
    tablet: true,
    table: {
      label: 'Starting item',
      count: 1,
      rows: [
        { name: 'Thorns of comprehension', item: true, note: 'wearing it costs d2 HP, rising' },
        { name: 'Hegelian owl', item: true, note: 'claws d4 at DR8' },
        { name: 'Prism of ambiguity', item: true, note: 'twice a day' },
        { name: 'Flute of Tosk', item: true, note: 'once per combat' },
        { name: 'Sash of the stylite', item: true, note: 'no hunger, d4 days at most' },
        { name: 'Marked by obscurity' },
      ],
    },
    rules: [
      "Ruthless inquisition: test Presence DR14 to tear through others' deceptions (p. 64).",
      'Starts with one Tablet of Ochre Obscurity (p. 66).',
    ],
  },
  {
    id: 'sacrilegious-songbird',
    name: 'Sacrilegious Songbird',
    source: 'Heretic pp. 12-13',
    silver: '4d6*10',
    omens: 'd2',
    hp: 'd6',
    dice: { pre: 2, tou: -2 },
    weapon: 'd6',
    armor: 'd3',
    table: {
      label: 'Accursed instrument',
      count: 1,
      rows: [
        { name: 'Gutpipes of destiny', item: true },
        { name: 'Hurty-gurdy', item: true, note: 'Presence DR12 or d2, rising each round' },
        { name: 'Spinal husk', item: true, note: 'drum, doubles as a shield' },
        { name: "The devil's aquifer", item: true, note: 'Toughness DR14 or drown a round' },
        { name: 'Mouth-to-mouth organ', item: true, note: 'a broken listener regains d4 HP' },
        { name: 'Lute of the acute brute', item: true, note: 'd8; swaps Strength and Presence' },
      ],
    },
    rules: ['Spend a use of your daily Powers to add or subtract d6 from any Morale check (p. 12).'],
  },
  {
    id: 'shedding-vicar',
    name: 'Shedding Vicar',
    source: 'Heretic pp. 14-15',
    silver: '1d6*10',
    omens: 'd4',
    hp: 'd4',
    dice: { agi: -2, pre: 2 },
    weapon: 'd8',
    armor: null,
    scrolls: { kind: 'unclean', count: 'd2' },
    table: {
      label: 'Blessing',
      count: 1,
      rows: rows('Skin whip', 'Bloodwrit esoterica', 'A fair barter', 'Blood eagle', 'Holy moulting', 'Blood trail'),
    },
    rules: ['Can never wear armor or coverings, and is not bothered by any amount of pain (p. 14).'],
  },
];

export const classById = (id: string) => CLASSES.find((c) => c.id === id);
