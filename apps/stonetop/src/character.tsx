import type { ReactNode } from 'react';
import { z } from 'zod';
import { defineView, Refusal, type Section } from '@dice-jar/app';
import { characterStore } from '@/lib/characterStore';
import { computeInvocationBadge } from '@/lib/useInvocationBadge';
import { getPlaybook, NAME_MAX_LENGTH, PLAYBOOKS } from '@/lib/constants';
import type { Character, CharacterData, PlaybookType } from '@/model';
import { levelOf } from '@/rules/level';
import { PlaybookIcon } from '@/custom/PlaybookIcon';
import { companionSections } from './companion';
import { crewSections } from './crew';
import { AddInsert } from './custom/AddInsert';
import { DiceDrawer } from './custom/DiceDrawer';
import { PageHead } from './custom/PageHead';
import { EarthMother, extrasOf, SacredPouch } from './extras';
import { isOpen, PICK_ONE, UNRESOLVED } from './fields';
import { initiateSections } from './initiates';
import { insertSections } from './inserts';
import { Moves } from './moves';
import { Appearance, Background, Instinct, instinctFrom, Introductions, lookOf, Origin } from './playbook';
import { part, partOf } from './part';
import { Possessions, possessionsOf } from './possessions';
import { Stats, statsMissing } from './stats';

/** Each player picks a different playbook, and the server has the last word: two players can press the button at once. */
const create = async (gameId: string, sheet: Sheet, onRejected: (error: unknown) => void) => {
  const { addCharacter } = await import('@/lib/gameV2');
  const name = getPlaybook(sheet.playbook)?.label ?? sheet.playbook;
  const id = await addCharacter(gameId, { ...sheet, id: sheet.playbook, name }, onRejected);
  if (!id) throw new Refusal(`The party already has ${name}. A party holds one of each playbook.`);
  return id;
};

const inventory = partOf(() => import('./inventory'));
const Load = inventory('Load');
const SmallItems = inventory('SmallItems');
const Prosperity = inventory('Prosperity');

export type Sheet = Character & { data: CharacterData };
const MAIN = { tab: 'PC Playbook' };

/** The sections of one playbook. */
const only = (playbook: PlaybookType, sections: Section<Sheet>[]) =>
  sections.map((s) => ({ ...s, when: (c: Sheet) => c.playbook === playbook && (s.when?.(c) ?? true) }));

export default defineView({
  schema: z.custom<Sheet>((raw) => typeof raw === 'object' && raw !== null && 'playbook' in raw), // the store repairs older data first
  name: { of: (c) => c.name, set: (c, name) => void (c.name = name), max: NAME_MAX_LENGTH },
  summary: (c) => ({ name: c.name, playbook: c.playbook, level: levelOf(c) }),
  // Each player picks a different playbook (Stonetop Book 1, p. 51).
  starts: (cards) => PLAYBOOKS.filter((p) => !cards.some((c) => c.playbook === p.value)),
  empty: (start): Sheet => {
    const { value, hpMax } = PLAYBOOKS.find((p) => p.value === start) ?? PLAYBOOKS[0]!;
    return { id: '', name: '', playbook: value, level: 1, data: { statHp: String(hpMax), statXp: '0', statLevel: '1' } };
  },
  store: (at) => ({ create, ...characterStore(at) }),
  isBlank: () => false, // a new character with only a playbook stays
  Head,
  sheet: [
    { id: 'inserts', title: 'Add an insert', tab: false, Body: AddInsert }, // first, so that the focus goes from the tabs to the "+"
    { ...MAIN, id: 'stats', title: 'Stats', missing: statsMissing, Body: Stats },
    {
      ...MAIN,
      id: 'background',
      title: 'Background',
      ...PICK_ONE,
      missing: (c) => isOpen(c.data.background) && UNRESOLVED,
      Body: Background,
    },
    {
      ...MAIN,
      id: 'instinct',
      title: 'Instinct',
      ...PICK_ONE,
      missing: (c) => !instinctFrom(c) && isOpen(c.data.instinct, c.data.instinctCustom) && UNRESOLVED,
      Body: Instinct,
    },
    {
      ...MAIN,
      id: 'appearance',
      title: 'Appearance',
      ask: '1 on each line, or make something up',
      fold: 'picks',
      missing: (c) => !c.data.appearanceCustom && lookOf(c).includes('') && UNRESOLVED,
      Body: Appearance,
    },
    {
      ...MAIN,
      id: 'origin',
      title: 'Place of Origin',
      ...PICK_ONE,
      missing: (c) => isOpen(c.data.placeOfOrigin) && UNRESOLVED,
      Body: Origin,
    },
    { ...MAIN, id: 'moves', title: 'Moves', Body: Moves },
    {
      ...MAIN,
      id: 'possessions',
      title: 'Special Possessions',
      ask: (c) => [`Choose ${possessionsOf(c).max}`, possessionsOf(c).note].filter(Boolean).join(', '),
      fold: 'picks',
      missing: (c) => possessionsOf(c).picked < possessionsOf(c).max && UNRESOLVED,
      Body: Possessions,
    },
    ...only('blessed', [
      { ...MAIN, id: 'pouch', title: 'Sacred Pouch', Body: SacredPouch },
      { ...MAIN, id: 'earth-mother', title: 'The Earth Mother', Body: EarthMother },
    ]),
    ...PLAYBOOKS.flatMap((p) => only(p.value, extrasOf(p.value))),
    { ...MAIN, id: 'introductions', title: 'Introductions', fold: 'all', Body: Introductions },
    { id: 'inventory', title: 'Inventory', Body: Load },
    { id: 'small', title: 'Small items', tab: 'Inventory', Body: SmallItems },
    { id: 'prosperity', title: 'Prosperity', tab: 'Inventory', Body: Prosperity },
    { id: 'arcana', title: 'Arcana', Body: part(() => import('./arcana')) },
    ...only('lightbearer', [
      {
        id: 'invocations',
        title: 'Invocations',
        missing: (c) => computeInvocationBadge(c.playbook, levelOf(c), c.data.playbookFeatures ?? {}) && 'New Invocation available',
        Body: part(() => import('./invocations')),
      },
    ]),
    ...only('ranger', companionSections),
    ...only('marshal', crewSections),
    ...only('blessed', initiateSections),
    ...insertSections,
    // The notes are under each tab.
    {
      id: 'notes',
      title: 'Notes',
      tab: false,
      Body: part(() => import('./custom/Notes').then((m) => ({ default: m.CharacterNotes }))),
    },
    { id: 'dice', title: 'Dice roller', tab: false, Body: DiceDrawer },
  ],
});

function Head({ record, children }: { record: Sheet; children: ReactNode }) {
  const { value, label, description } = getPlaybook(record.playbook)!; // the store refuses a character without a known one
  return (
    <PageHead icon={<PlaybookIcon playbook={value} />} line={record.name.trim() && `${label} Playbook`} text={description}>
      {children}
    </PageHead>
  );
}
