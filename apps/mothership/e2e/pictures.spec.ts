// The look of every page against another checkout: see packages/e2e-helpers/pictures.ts.
import { pictureSuite } from '@dice-jar/e2e-helpers/pictures';
import { character, ship } from '../test/stored';

pictureSuite({
  project: 'demo-mothership',
  docs: {
    'characters/seed': character,
    'characters/new': { ...character, character: { ...character.character, created: false } },
    'ships/seed': ship,
    'rolls/one': {
      characterId: 'seed',
      characterName: 'Wren',
      label: 'Test',
      detail: 'd20 14 + 1 = 15: success',
      total: 15,
      createdAt: new Date(1767225600000),
    },
  },
  pages: {
    game: '',
    sheet: '/c/seed',
    creator: '/c/new',
    'creator-health': '/c/new#health',
    'creator-class': '/c/new#class',
    'creator-skills': '/c/new#skills',
    'creator-loadout': '/c/new#loadout',
    'creator-identity': '/c/new#identity',
    missing: '/c/none',
    ship: '/s/seed',
  },
});
