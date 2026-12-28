// One complete document of each kind, by hand, as the live app stores it today. Never build it with the model, and never add a new field:
// it stands for the data that players already have.
export const character = {
  name: 'Wren',
  careers: 'Cook, Sailor',
  level: 2,
  hp: 3,
  hpMax: 7,
  createdAt: 1767225600000,
  updatedAt: 1767312000000,
  character: {
    version: 1,
    created: true,
    name: 'Wren',
    description: 'Tall and quiet.',
    abilities: { str: 1, dex: 0, con: 2, int: 0, wis: 1, cha: 0 },
    careers: ['Cook', 'Sailor'],
    level: 2,
    xp: 2100,
    hp: 3,
    hpMax: 7,
    wounds: 1,
    coins: 320,
    items: [
      { name: 'rope', slots: 1, armor: false },
      { name: 'shield', slots: 1, armor: true },
    ],
    notes: 'Looks for a sister.',
  },
};
