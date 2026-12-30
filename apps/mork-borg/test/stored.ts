// One complete document of each kind, by hand, as the live app stores it today. Never build it with the model, and never add a new field:
// it stands for the data that players already have.
export const character = {
  name: 'Karg',
  className: 'Fanged Deserter',
  hp: 4,
  hpMax: 6,
  createdAt: 1767225600000,
  updatedAt: 1767312000000,
  character: {
    version: 1,
    created: true,
    name: 'Karg',
    classId: 'fanged-deserter',
    abilities: { str: 2, agi: -1, pre: -1, tou: 1 },
    hp: 4,
    hpMax: 6,
    omens: 1,
    powers: 2,
    silver: 70,
    food: 3,
    armor: 1,
    armorTier: 2,
    infected: false,
    features: ['A tooth on a string'],
    background: [],
    items: [
      { name: 'Rope, 30 feet', note: '' },
      { name: 'Medium armor', note: 'worn' },
    ],
    notes: 'Owes the ferryman.',
  },
};
