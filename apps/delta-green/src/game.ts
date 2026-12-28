import { defineGame, defineRecord } from '@dice-jar/app';
import { readRoll, toEntry } from '@/lib/rollLog';
import { agentLabel } from '@/model/names';
import { lowHp, wpNote } from '@/rules/outcome';
import { SITE } from '@/lib/site';
import { Legal } from './custom/Legal';

/** The numbers on the card. They are in the sheet and not in the summary, so the values are checked here. */
const vitals = (live: unknown) => {
  const { hp, wp, san } = (live ?? {}) as Record<string, unknown>;
  return typeof hp === 'number' && typeof wp === 'number' && typeof san === 'number' ? { hp, wp, san } : undefined;
};

export const game = defineGame({
  app: 'delta-green',
  site: SITE,
  recentKey: 'dg.games',
  idWords: () => import('@/rules/data/random').then((m) => m.CODENAMES),
  records: [
    defineRecord({
      path: 'c',
      noun: 'Agent',
      plural: 'Agents',
      collection: 'agents',
      view: () => import('./agent'),
      card: (c, { live }) => {
        const v = vitals(live);
        const about = [c.codename && c.name, c.profession].filter(Boolean).join(' · ') || 'Not started';
        const note = v && wpNote(v.wp);
        return {
          title: agentLabel(c.codename, c.name),
          lines: [about, v ? `HP ${v.hp} · WP ${v.wp}${note && ` (${note})`} · SAN ${v.san}` : 'Creation incomplete'],
          warn: !!v && (lowHp(v.hp) || !!note),
        };
      },
    }),
  ],
  hero: () => import('./custom/Hero'),
  freePassword: true,
  panels: () => import('./panels'),
  rolls: {
    log: async (rolls, { data, ...roll }) => {
      const { addDoc, serverTimestamp } = await import('firebase/firestore');
      return addDoc(rolls, { ...toEntry(roll, data), createdAt: serverTimestamp() });
    },
    read: readRoll,
  },
  legal: Legal,
});
