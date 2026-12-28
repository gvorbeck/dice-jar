import { defineGame, defineRecord } from '@dice-jar/app';
import { designation } from '@/rules/designation';
import { Legal } from './custom/Legal';

/** The name on a card. A name of spaces only counts as none. */
const titled = (name = '') => name.trim() || 'Unnamed';

export const game = defineGame({
  app: 'mothership',
  site: { name: 'Flatline', sep: ' · ' },
  recentKey: 'ms.games',
  idWords: () => import('@/rules/data/skills').then((m) => m.SKILLS.map((s) => s.name)),
  words: { game: 'Crew', newGame: 'Create crew', log: 'Crew log' },
  hero: () => import('./custom/Hero'),
  records: [
    defineRecord({
      path: 'c',
      noun: 'Character',
      plural: 'Characters',
      collection: 'characters',
      field: 'character',
      view: () => import('./character'),
      card: ({ name, health = 0, healthMax = 0, stress = 2, wounds = 0, woundsMax = 2 }) => {
        const dying = healthMax > 0 && wounds >= woundsMax; // p. 28.2
        const lines = !healthMax ? ['Not finished'] : dying ? ['Death Save'] : [`Health ${health}/${healthMax}`, `Stress ${stress}`];
        return { title: titled(name), lines, warn: dying };
      },
    }),
    defineRecord({
      path: 's',
      noun: 'Ship',
      plural: 'Ships',
      collection: 'ships',
      field: 'ship',
      view: () => import('./ship'),
      card: ({ name, type, jump = 0, shipClass = 0, megadamage = 0 }) => ({
        title: titled(name),
        lines: [`${type || 'No type'} · ${designation({ jump, shipClass })}`, `Megadamage ${megadamage}`],
        warn: megadamage > 0,
      }),
    }),
  ],
  panels: () => import('./custom/Crew'),
  legal: Legal,
});
