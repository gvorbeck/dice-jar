// The look of every page against another checkout: see packages/e2e-helpers/pictures.ts.
import { pictureSuite } from '@dice-jar/e2e-helpers/pictures';
import { character } from '../test/stored';

pictureSuite({
  project: 'demo-mork-borg',
  docs: {
    'characters/seed': character,
    'characters/new': { ...character, character: { ...character.character, created: false } },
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
    'creator-flesh': '/c/new#flesh',
    'creator-gear': '/c/new#gear',
    'creator-name': '/c/new#name',
    missing: '/c/none',
  },
});
