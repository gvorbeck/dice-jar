// The own lists of the Blessed (Book 1, the Blessed playbook).
interface PickLine {
  key: string;
  label: string;
  options: string[];
}

export interface InitiateConfig {
  value: string;
  name: string;
  tags: string;
  hpMax: number;
  armor: string;
  damage: string;
  instinct: string;
  moves: string[];
  cost: string;
  pickLines: PickLine[];
  rites: string[];
}

export const SHRINE_OPTIONS = [
  '... loved, well-used, dripping with offerings and petitions.',
  '... little more than a token of respect, for her holy places are anywhere but here.',
  '... given wide berth by most, and approached only with care and propitiation.',
  '... neglected and all but forgotten, except by a few.',
];

export const OFFERING_ITEMS = [
  'fruits of harvest',
  'whisky/spirits',
  'pure rain water',
  'blood/burnt flesh',
  'figurines/effigies',
  'salt/crystals',
  'metal nails/tools',
  'incense/sage bark',
];

export const IS_LINES: PickLine[] = [
  { key: 'origin', label: 'Origin', options: ['an heirloom', 'made just for you', 'your own work'] },
  { key: 'material', label: 'Material', options: ['fur', 'drakescale', 'leather', 'woven', 'demonflesh'] },
  { key: 'decoration', label: 'Decoration', options: ['unadorned', 'beadwork', 'rich dyes', 'runes'] },
];

export const POUCH_TRAITS: string[] = [
  'It cannot be cut, torn, or burned by any natural means.',
  'Unless someone is specifically searching for your pouch, they will ignore its presence.',
  'So long as the pouch is sealed, nothing within can be detected or found by magic, nor can anything within escape or affect the outside world.',
  'Unnatural and unclean creatures cannot bear to touch it.',
];

export const INITIATES: InitiateConfig[] = [
  {
    value: 'enfys',
    name: 'Enfys, the acolyte',
    tags: 'Bird-wise, innocent, magical, well-informed',
    hpMax: 6,
    armor: '0',
    damage: 'bronze knife d4 (hand)',
    instinct: 'to get distracted',
    moves: ['Speak with birds', 'Ask a difficult question', 'Wander off'],
    cost: 'knowledge, secret lore',
    pickLines: [
      { key: 'pronoun', label: 'Pronoun', options: ['he', 'she', 'they', '___'] },
      { key: 'age', label: 'Age', options: ['just a child', 'on the cusp', 'a young adult'] },
      { key: 'origin', label: 'Origin', options: ['carefully chosen', 'marked by Danu', 'orphaned'] },
      { key: 'trait', label: 'Trait', options: ['carefree', 'curious', 'moody', 'secretive'] },
    ],
    rites: ['blood', 'fire', 'sacred union'],
  },
  {
    value: 'afon',
    name: 'Afon, a fellow initiate',
    tags: 'Fae-wise, devious, magical, self-sufficient, stealthy',
    hpMax: 8,
    armor: '2 (0 vs. iron)',
    damage: 'bronze hatchet d6 (hand)',
    instinct: 'to act impulsively',
    moves: ['Weave a minor glamor', 'Appear or disappear unexpectedly', 'Speak an uncomfortable truth'],
    cost: 'wonder, joy',
    pickLines: [
      { key: 'pronoun', label: 'Pronoun', options: ['he', 'she', 'they', '___'] },
      { key: 'location', label: 'Location', options: ['comes and goes', 'in the Wood', 'a hut near town'] },
      { key: 'trait', label: 'Trait', options: ['aloof', 'bawdy and lewd', 'unnerving'] },
    ],
    rites: ['ecstasy', 'intoxication', 'moonlight'],
  },
  {
    value: 'gwendyl',
    name: 'Gwendyl, your mentor',
    tags: 'Herb-wise, gossipy, tireless, healer, magical',
    hpMax: 6,
    armor: '0',
    damage: 'iron knife d6 (hand)',
    instinct: 'to take offense',
    moves: [
      'Tend to the sick, injured, women in labor',
      'Weave a talisman of fertility or good luck',
      'Point out a flaw in a person or plan',
    ],
    cost: 'consideration, affection',
    pickLines: [
      { key: 'pronoun', label: 'Pronoun', options: ['he', 'she', 'they', '___'] },
      { key: 'home', label: 'Home', options: ['a big family', 'has taken you in', 'lives alone'] },
      { key: 'trait', label: 'Trait', options: ['blunt', 'demanding', 'put upon', 'suffers no fools'] },
    ],
    rites: ['earth & soil', 'mourning', 'petition'],
  },
  {
    value: 'olwin',
    name: 'Olwin, your anointed lover',
    tags: 'Fates-wise, beautiful, passionate, magical',
    hpMax: 6,
    armor: '1 (shield)',
    damage: 'iron spear d6 (close, thrown)',
    instinct: 'to lack discretion',
    moves: ['Perform a divination', 'Speak a (dire) prophecy', 'Make a big deal about something'],
    cost: 'tenderness, respect',
    pickLines: [
      { key: 'pronoun', label: 'Pronoun', options: ['he', 'she', 'they', '___'] },
      { key: 'relationship', label: 'Relationship', options: ['betrothed', 'true love', 'ceremonial', 'complicated'] },
      { key: 'trait', label: 'Trait', options: ['contrary', 'dramatic', 'passionate', 'tormented'] },
    ],
    rites: ['blood', 'fire', 'sacred union'],
  },
  {
    value: 'seren',
    name: 'Seren the Eldest',
    tags: 'Exceptional, story-wise, insightful, frail, magical',
    hpMax: 3,
    armor: '0',
    damage: 'walking stick d4 (close)',
    instinct: 'to hew to tradition',
    moves: ['Consult the spirits, or abjure them', 'Spin a tale to make a point', 'Use shame and guilt as leverage'],
    cost: 'deference, good sense shown',
    pickLines: [
      { key: 'pronoun', label: 'Pronoun', options: ['he', 'she', 'they', '___'] },
      { key: 'standing', label: 'Standing', options: ['dismissed', 'pitied', 'feared', 'venerated'] },
      { key: 'trait', label: 'Trait', options: ['cagey', 'friendly but firm', 'imperious'] },
    ],
    rites: ['iron', 'secret naming', 'winter'],
  },
];
