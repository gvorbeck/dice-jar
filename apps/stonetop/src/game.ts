import { defineGame, defineRecord } from '@dice-jar/app';
import { getPlaybook } from '@/lib/constants';
import { SCHEMA_VERSION } from '@/lib/schemaVersion';
import { readRoll, toLogged } from '@/lib/rollLog';
import { SITE } from '@/lib/site';
import { levelOf } from '@/rules/level';
import { Legal } from './custom/Legal';

export const game = defineGame({
  app: 'stonetop',
  site: SITE,
  recentKey: 'hearthfire.games',
  idWords: () => import('@/lib/gameIdWords').then((m) => m.GAME_ID_WORDS),
  records: [
    defineRecord({
      path: 'c',
      noun: 'Character',
      plural: 'Characters',
      collection: 'characters',
      order: 'order',
      cards: () => import('./custom/Party'),
      view: () => import('./character'),
      card: (c, { data, level = 1 }) => {
        const playbook = getPlaybook(c.playbook)?.label ?? String(c.playbook);
        return { title: String(c.name ?? '').trim() || playbook, lines: [`${playbook} · Level ${levelOf({ data, level })}`] };
      },
    }),
    defineRecord({
      path: 'steading',
      noun: 'Playbook',
      plural: 'Playbooks',
      single: true,
      view: () => import('./steading'),
      card: () => ({ title: 'Steading Playbook', lines: [] }),
    }),
    defineRecord({
      path: 'gm',
      noun: 'Playbook',
      plural: 'Playbooks',
      single: true,
      view: () => import('./gm'),
      card: () => ({ title: 'GM Playbook', lines: [] }),
    }),
  ],
  doc: {
    fresh: () => ({ name: '', characters: [], schemaVersion: SCHEMA_VERSION }),
    readable: (stored) => stored['schemaVersion'] === SCHEMA_VERSION,
  },
  ownBackup: true,
  hero: () => import('./custom/Hero'),
  title: () => import('./custom/GameName'),
  panels: () => import('./panels'),
  rolls: {
    log: async (rolls, roll) => {
      const { logRoll } = await import('@/lib/gameV2');
      return logRoll(rolls.parent!.id, toLogged(roll), console.error);
    },
    read: readRoll,
  },
  legal: Legal,
});
