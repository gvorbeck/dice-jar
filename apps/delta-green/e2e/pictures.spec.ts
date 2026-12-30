// The look of every page against another checkout: see packages/e2e-helpers/pictures.ts.
import { pictureSuite } from '@dice-jar/e2e-helpers/pictures';
import { agent } from '../test/stored';

pictureSuite({
  project: 'demo-delta-green',
  docs: {
    'agents/seed': agent,
    'agents/new': { ...agent, live: null },
    'rolls/one': {
      agentId: 'seed',
      agentName: 'Grace',
      label: 'Firearms',
      chance: 40,
      penalty: 0,
      roll: 21,
      outcome: 'success',
      createdAt: new Date(1767225600000),
    },
  },
  pages: {
    game: '',
    sheet: '/c/seed',
    creator: '/c/new',
    'creator-own': '/c/new#own',
    'creator-bonds': '/c/new#bonds',
    'creator-details': '/c/new#details',
    'creator-review': '/c/new#review',
    missing: '/c/none',
  },
});
