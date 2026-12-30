import { lazy } from 'react';
import { z } from 'zod';
import { Counter, Field, Hint } from '@dice-jar/browser';
import { Action, defineView, type Section, type SectionProps } from '@dice-jar/app';
import { getPlaybook, PLAYBOOKS } from '@/lib/constants';
import { computeInvocationBadge } from '@/lib/useInvocationBadge';
import type { Character, CharacterData, PlaybookType } from '@/model';
import { levelOf } from '@/rules/level';
import { EarthMother, extrasOf, SacredPouch } from './extras';
import { Inserts, insertSections } from './inserts';
import { Load, OtherThings, Prosperity, SmallItems } from './inventory';
import { editFeatures } from './marks';
import { CustomMoves, moveGroups, Moves } from './moves';
import { About, Appearance, Background, Instinct, Introductions, Origin } from './playbook';
import { Possessions } from './possessions';
import { Stats } from './stats';

export type Sheet = Character & { data: CharacterData };
type Props = SectionProps<Sheet>;

/** The sections of one playbook. */
const only = (playbook: PlaybookType, sections: Section<Sheet>[]) =>
  sections.map((s) => ({ ...s, when: (c: Sheet) => c.playbook === playbook && (s.when?.(c) ?? true) }));

export default defineView({
  schema: z.custom<Sheet>((raw) => typeof raw === 'object' && raw !== null && 'playbook' in raw), // the store of the app repairs older data first
  summary: (c) => ({ name: c.name, playbook: c.playbook, level: levelOf(c) }),
  // Each player picks a different playbook (Stonetop Book 1, p. 51).
  starts: (cards) => PLAYBOOKS.filter((p) => !cards.some((c) => c.playbook === p.value)),
  empty: (start): Sheet => {
    const { value, hpMax } = PLAYBOOKS.find((p) => p.value === start) ?? PLAYBOOKS[0]!;
    return { id: '', name: '', playbook: value, level: 1, data: { statHp: String(hpMax), statXp: '0', statLevel: '1' } };
  },
  isBlank: () => false, // a new character with only a playbook stays
  sheet: [
    { id: 'name', title: 'Name', tab: false, Body: Name },
    { id: 'about', title: 'About', tab: 'Playbook', Body: About },
    { id: 'stats', title: 'Stats', tab: 'Playbook', Body: Stats },
    { id: 'background', title: 'Background', tab: 'Playbook', Body: Background },
    { id: 'instinct', title: 'Instinct', tab: 'Playbook', Body: Instinct },
    { id: 'appearance', title: 'Appearance', tab: 'Playbook', Body: Appearance },
    { id: 'origin', title: 'Place of origin', tab: 'Playbook', Body: Origin },
    ...only('blessed', [
      { id: 'earth-mother', title: 'The Earth Mother', tab: 'Playbook', Body: EarthMother },
      { id: 'pouch', title: 'Sacred Pouch', tab: 'Playbook', Body: SacredPouch },
    ]),
    ...PLAYBOOKS.flatMap((p) => only(p.value, extrasOf(p.value))),
    { id: 'possessions', title: 'Special Possessions', tab: 'Playbook', Body: Possessions },
    { id: 'introductions', title: 'Introductions', tab: 'Playbook', Body: Introductions },
    { id: 'moves', title: 'Moves', tab: 'Moves', Body: Moves },
    { id: 'custom-moves', title: 'Custom moves', tab: 'Moves', Body: CustomMoves },
    ...moveGroups,
    { id: 'load', title: 'Load', tab: 'Inventory', Body: Load },
    { id: 'small', title: 'Small items', tab: 'Inventory', Body: SmallItems },
    { id: 'other', title: 'Other things', tab: 'Inventory', Body: OtherThings },
    { id: 'prosperity', title: 'Prosperity', tab: 'Inventory', Body: Prosperity },
    { id: 'arcana-minor', title: 'Minor arcana', tab: 'Arcana', Body: lazy(() => import('./minor-arcana')) },
    { id: 'arcana-major', title: 'Major arcana', tab: 'Arcana', Body: lazy(() => import('./major-arcana')) },
    ...only('lightbearer', [{ id: 'invocations', title: 'Invocations', Body: lazy(() => import('./invocations')) }]),
    ...only('ranger', [{ id: 'companion', title: 'Animal Companion', Body: lazy(() => import('./companion')) }]),
    ...only('marshal', [{ id: 'crew', title: 'Crew', Body: lazy(() => import('./crew')) }]),
    ...only('blessed', [
      {
        id: 'initiates',
        title: 'Initiates of Danu',
        when: (c) => c.data.background === 'initiate',
        Body: lazy(() => import('./initiates')),
      },
    ]),
    ...insertSections,
    { id: 'inserts', title: 'Inserts', Body: Inserts },
    { id: 'notes', title: 'Notes', Body: lazy(() => import('./custom/Notes').then((m) => ({ default: m.CharacterNotes }))) },
  ],
});

function Name({ record, field, up }: Props) {
  const level = levelOf(record);
  const more = computeInvocationBadge(record.playbook, level, record.data.playbookFeatures ?? {});
  const handleSeen = () => editFeatures(up)((f) => void (f.lightbearerInvocationsBadgeDismissedAt = level));
  return (
    <>
      <Hint>{getPlaybook(record.playbook)?.label}</Hint>
      <Field {...field('name')} label="Name" />
      <Counter label="Level" value={level} min={1} max={10} onChange={(v) => up((c) => void (c.data.statLevel = String(v)))} />
      {more && (
        <>
          <Hint>A new Invocation can be selected.</Hint>
          <Action onPress={handleSeen}>Hide this note</Action>
        </>
      )}
    </>
  );
}
