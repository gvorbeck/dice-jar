// The look of every page against another checkout: see packages/e2e-helpers/pictures.ts.
import { pictureSuite } from '@dice-jar/e2e-helpers/pictures';

const PARTY: Record<string, { name: string; playbook: string; data: object }> = {
  fox: {
    name: 'Wynn',
    playbook: 'fox',
    data: {
      statLevel: '3',
      statXp: '13',
      statHp: '14',
      statArmor: '1',
      statStr: '0',
      statDex: '2',
      statInt: '1',
      statWis: '0',
      statCon: '-1',
      statCha: '1',
      debilityWeakened: true,
      background: 'the-natural',
      instinct: 'mischief',
      typeMoves: { 'fox-ambush': true, 'fox-danger-sense': true },
      customMoves: [{ id: 'm', name: 'Whistle', text: 'When you **whistle**, roll +CHA.' }],
      inserts: ['Followers', 'Revenant'],
      playbookFeatures: { followers: [{ id: 'f1', name: 'Bran', tags: 'keen-nosed', hp: '6', maxHp: '6', loyalty: 1 }] },
      arcanaMinor: [{ id: 'azure-hand', name: 'x' }],
      arcanaMajor: [],
    },
  },
  blessed: {
    name: '',
    playbook: 'blessed',
    data: { statLevel: '1', background: 'initiate', backgroundChoices: ['enfys', 'gwendyl'], specialPossessions: {} },
  },
  marshal: {
    name: 'Vahid',
    playbook: 'marshal',
    data: {
      statLevel: '2',
      background: 'luminary',
      typeMoves: { 'marshal-crew': true },
      playbookFeatures: {
        crewHp: '5',
        crewLoyalty: 1,
        crewInventoryChecked: { supplies: true },
        crewIndividuals: [{ name: 'Aled', tag: 'archer', traits: 'Quiet' }],
      },
    },
  },
  ranger: {
    name: 'Rhosyn',
    playbook: 'ranger',
    data: {
      statLevel: '1',
      playbookFeatures: { animalType: 'bird', animalName: 'Kes', animalHp: '3', animalArmor: '1', animalDamage: 'd4', animalLoyalty: 1 },
    },
  },
  lightbearer: { name: 'Aled', playbook: 'lightbearer', data: { statLevel: '1' } },
  judge: { name: 'Tegan', playbook: 'judge', data: { statLevel: '4', inserts: ['Ghost', 'Thrall'] } },
  heavy: {
    name: 'Brogan',
    playbook: 'heavy',
    data: {
      inventoryChecked: { 'supplies-1': true, shield: true, 'oil-lamp': true },
      inventoryUses: { 'supplies-1': 2 },
      inventoryUndefined: 2,
      inventorySmallUndefined: 1,
      inventorySmallChecked: { chalk: true, whisky: true },
      inventoryPossessions: [
        { checked: true, text: 'A drum', weight: 2 },
        { checked: false, text: 'Old map', weight: 1 },
      ],
      inventorySmallCustom: [{ checked: true, text: 'A coin' }],
    },
  },
  seeker: {
    name: '',
    playbook: 'seeker',
    data: {
      arcanaMinor: [
        { id: '1', requirementsChecked: {} },
        { id: '5', requirementsChecked: { req0: true, req1: true, req2: true, req3: true, req4: true } },
        { id: '10', requirementsChecked: { req0: true, req1: true, req2: true, req3: true, req4: true }, followerHp: [4] },
        { id: '31', requirementsChecked: {}, marksValue: 1 },
        { id: '52', requirementsChecked: { req0: true, req1: true, req2: true, req3: true, req4: true }, trackerValue: 1 },
      ],
      arcanaMajor: [
        { id: 'twisted-spear', marksValue: 2, mysteryMovesChecked: {}, consequencesMarked: { 'task-0': true, 'task-1': true } },
        {
          id: 'mindgem',
          marksValue: 4,
          everUnlocked: true,
          mysteryMovesChecked: {},
          consequencesMarked: { 'task-0': true, 'task-1': true, 'task-2': true, 'task-3': true },
        },
        { id: 'ring-of-daagon', marksValue: 3, everUnlocked: true, mysteryMovesChecked: {}, consequencesMarked: {} },
      ],
      customArcana: [
        {
          id: 'cu',
          tab: 'minor',
          name: 'The bone flute',
          tags: 'fragile, magical',
          description: 'A flute that **hums** at night.',
          parts: [
            { id: 'a', kind: 'text', label: 'Its song', value: 'Low' },
            {
              id: 'b',
              kind: 'list',
              label: 'Notes found',
              items: [
                { id: 'x', text: 'First', checked: true },
                { id: 'y', text: 'Second', checked: false },
              ],
            },
            { id: 'c', kind: 'track', label: 'Cracks', max: 4, value: 1 },
          ],
        },
      ],
    },
  },
  'would-be-hero': { name: 'Pip', playbook: 'would-be-hero', data: {} },
};

const npc = (id: string, name: string, more = {}) => ({
  id,
  name,
  occupation: 'smith',
  traits: ['curious'],
  tags: ['mill'],
  notes: 'Knows the old road.',
  ...more,
});

const game = {
  schemaVersion: 2,
  name: 'Winter at the hearth',
  characters: [],
  iWonder: 'Who lit the beacon?',
  content: { excluded: 'Spiders', veiled: '', specialHandling: '' },
  notes: { gm: '<p>GM <strong>notes</strong></p>', steading: '<p>The mill needs a new wheel</p>' },
  steading: {
    size: 'village',
    surplus: 3,
    prosperity: 1,
    springNotes: 'Mill: 1 Surplus',
    resources: ['Whisky'],
    debilities: { lacking: true },
    improvements: { 'market-tavern': true },
    gmImprovements: [
      { id: 'i1', title: 'New well', summary: 'Clean water', requirements: 'Dig', effects: 'Health', completed: false, category: 'asset' },
    ],
    residents: [
      npc('a', 'Mara', {
        relationships: [
          { id: 'r', type: 'mother of', targetId: 'b', targetKind: 'resident' },
          { id: 'r2', type: 'rival', targetId: 'fox', targetKind: 'pc' },
        ],
      }),
      npc('b', 'Dewi', { dead: true }),
    ],
    neighbors: [npc('c', 'Eluned')],
  },
};

pictureSuite({
  project: 'demo-stonetop',
  game,
  docs: {
    ...Object.fromEntries(Object.entries(PARTY).map(([id, pc], order) => [`characters/${id}`, { id, level: 1, order, ...pc }])),
    'rolls/one': {
      id: 'one',
      characterId: 'fox',
      characterName: 'Wynn',
      moveName: 'Defy Danger',
      stat: 'DEX',
      dice: [3, 5],
      mod: 2,
      total: 10,
      mode: 'normal',
      band: '10+',
      createdAt: 1767225600000,
      order: 0,
    },
    'threats/t1': {
      id: 't1',
      name: 'The Blight',
      type: 'affliction',
      tracker: 'homefront',
      order: 0,
      instinct: 'to spread',
      portents: [
        { id: 'p', text: 'Crops fail', done: true },
        { id: 'q', text: 'Famine', done: false },
      ],
    },
    'threats/t2': { id: 't2', name: 'Wolves', type: 'beast', tracker: 'nearby', order: 1, crossedOff: true },
  },
  pages: {
    game: '',
    missing: '/c/none',
    ...Object.fromEntries(Object.keys(PARTY).map((id) => [id, `/c/${id}`])),
    'fox-inventory': '/c/fox#inventory',
    'fox-inserts': '/c/fox#inserts',
    'marshal-crew': '/c/marshal#crew',
    'ranger-companion': '/c/ranger#animal-companion',
    'heavy-inventory': '/c/heavy#inventory',
    'seeker-arcana': '/c/seeker#arcana',
    'seeker-major': '/c/seeker#arcana-major',
    'judge-insert': '/c/judge#ghost',
    steading: '/steading',
    'steading-places': '/steading#places',
    'steading-improvements': '/steading#improvements',
    'steading-npcs': '/steading#npcs',
    'steading-relationships': '/steading#relationships',
    'steading-reference': '/steading#reference',
    gm: '/gm',
    'gm-session': '/gm#session',
    'gm-threats': '/gm#threats',
    'gm-world': '/gm#world',
    'gm-moves': '/gm#move-search',
    'gm-notes': '/gm#notes',
  },
});
