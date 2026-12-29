import { defineGame, defineRecord } from '@dice-jar/app';
import { getPlaybook } from '@/lib/constants';
import { SCHEMA_VERSION } from '@/lib/schemaVersion';
import { readRoll, toLogged } from '@/lib/rollLog';
import { SITE } from '@/lib/site';
import { Header } from './custom/Header';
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
      lists: true,
      cards: () => import('./custom/Party'),
      add: {
        label: 'Add Character Playbook',
        none: 'Your party roster is empty. Add a character to get started.',
        Form: () => import('./custom/AddCharacter'),
      },
      view: () => import('./character'),
      card: (c) => {
        const playbook = `${getPlaybook(c.playbook)?.label ?? String(c.playbook)} Playbook`;
        const name = String(c.name ?? '').trim();
        return { title: name || playbook, lines: name ? [playbook] : [] };
      },
    }),
    defineRecord({
      path: 'steading',
      noun: 'Playbook',
      plural: 'Playbooks',
      single: true,
      view: () => import('./steading'),
      lists: true,
      card: () => ({ title: 'Steading Playbook', lines: [] }),
    }),
    defineRecord({
      path: 'gm',
      noun: 'Playbook',
      plural: 'Playbooks',
      single: true,
      view: () => import('./gm'),
      lists: true,
      card: () => ({ title: 'GM Playbook', lines: [] }),
    }),
  ],
  doc: {
    fresh: () => ({ name: '', characters: [], schemaVersion: SCHEMA_VERSION }),
    readable: (stored) => stored['schemaVersion'] === SCHEMA_VERSION,
  },
  ownBackup: true,
  words: { log: 'Recent Rolls' },
  home: () => import('./custom/Start'),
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
  header: Header,
  legal: Legal,
});
