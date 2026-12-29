import type { ReactNode } from 'react';
import { z } from 'zod';
import { Field } from '@dice-jar/browser';
import { defineView, type Section, type SectionProps } from '@dice-jar/app';
import type { ContentLists, Threat } from '@/model';
import { gmStore } from '@/lib/gmStore';
import { Book } from './custom/Rules';
import { PageHead } from './custom/PageHead';
import { DiceDrawer } from './custom/DiceDrawer';
import { part } from './part';

/** The part of the game document that only the GM page edits. */
export interface GmPage {
  content?: Partial<ContentLists>;
  iWonder?: string;
  /** One document each. The store of the app reads them into this list, and saves only the ones that changed. */
  threatList?: Threat[];
}
type Props = SectionProps<GmPage>;

/** A page of the book, with no control. `id`: an old link names the tab, so the first section of a tab has that name. */
const page = (tab: string, title: string, name: keyof typeof import('./custom/GmBook'), id: string = name): Section<GmPage> => ({
  id,
  title,
  tab,
  fold: 'all',
  Body: part(() => import('./custom/GmBook').then((m) => ({ default: m[name] }))),
});

export default defineView({
  schema: z.custom<GmPage>((raw) => typeof raw === 'object' && raw !== null),
  store: gmStore,
  summary: () => ({ name: 'GM' }),
  starts: () => [],
  empty: (): GmPage => ({}),
  isBlank: () => false,
  Head: ({ children }: { children: ReactNode }) => <PageHead>{children}</PageHead>,
  sheet: [
    page('Reference', 'The Core Loop', 'CoreLoop', 'reference'),
    page('Reference', 'GM Moves', 'GmMoves'),
    page('Reference', 'Threats', 'ThreatGuide'),
    page('Reference', 'Principles', 'Principles'),
    page('Reference', 'Damage & Debilities', 'DamageAndDebilities'),
    page('Session', 'Flow of Play', 'FlowOfPlay', 'session'),
    { id: 'wonder', title: 'I Wonder…', tab: 'Session', fold: 'all', Body: Wonder },
    { id: 'content', title: 'Content', tab: 'Session', fold: 'all', Body: Content },
    { id: 'threats', title: 'Threats in play', tab: 'Threats', Body: part(() => import('./threats')) },
    page('World', 'Expeditions', 'Expeditions', 'world'),
    page('World', 'Sites', 'Sites'),
    page('World', 'Discoveries', 'Discoveries'),
    page('World', 'Hazards', 'Hazards'),
    page('World', 'Homefront', 'Homefront'),
    page('World', 'Monsters', 'Monsters'),
    page('World', 'NPCs', 'NPCs'),
    page('World', 'Followers', 'Followers', 'followers'),
    { id: 'move-search', title: 'Move Search', Body: part(() => import('./move-search')) },
    { id: 'notes', title: 'Notes', tab: false, Body: part(() => import('./custom/Notes').then((m) => ({ default: m.GmNotes }))) },
    { id: 'dice', title: 'Dice roller', tab: false, Body: DiceDrawer },
  ],
});

function Wonder({ record, up }: Props) {
  return (
    <>
      <Book>
        {
          "Keep a running list of open questions that either…\n\n- you don't know how to answer yet, or\n- you want to answer via play.\n\nUpdate this list between each session."
        }
      </Book>
      <Field label="Questions" area rows={12} value={record.iWonder ?? ''} onChange={(v) => up((g) => void (g.iWonder = v))} />
    </>
  );
}

const LISTS = [
  { key: 'excluded', label: 'Excluded content', hint: '(Not part of the game, on-camera or off)' },
  { key: 'veiled', label: 'Veiled content', hint: '(Part of the fiction, but only off-camera)' },
  { key: 'specialHandling', label: 'Special handling', hint: '' },
] as const;

function Content({ record, up }: Props) {
  return (
    <>
      <Book>
        {
          "Keep this in sync with the steading playbook. Review it at the start of each session.\n\nWhen **anyone calls \"time out,\"** play stops. Step out of character, check in with each other, maybe take a break. Discuss what's wrong, player-to-player.\n\nIf **content was included that shouldn't have been**, acknowledge the mistake, fix the fiction, and move on.\n\nIf **someone realizes they need content to be excluded, veiled, or handled in a particular way**, then update the lists. Clarify specifics, now or later, but don't ask for reasons. Fix the fiction. Check in with the player(s). When everyone is ready, move on."
        }
      </Book>
      {LISTS.map(({ key, label, hint }) => (
        <Field
          key={key}
          label={label}
          hint={hint}
          area
          value={record.content?.[key] ?? ''}
          onChange={(v) => up((g) => void ((g.content ??= {})[key] = v))}
        />
      ))}
    </>
  );
}
