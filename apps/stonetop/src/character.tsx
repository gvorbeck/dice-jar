import { z } from 'zod';
import { Field, Hint } from '@dice-jar/browser';
import { Action, defineView, Refusal, type Section, type SectionProps } from '@dice-jar/app';
import { characterStore } from '@/lib/characterStore';
import { getPlaybook, NAME_MAX_LENGTH, PLAYBOOKS } from '@/lib/constants';
import { computeInvocationBadge } from '@/lib/useInvocationBadge';
import type { Character, CharacterData, PlaybookType } from '@/model';
import { levelOf } from '@/rules/level';
import { DiceDrawer } from './custom/DiceDrawer';
import { Emblem } from './custom/Emblem';
import { Book } from './custom/Rules';
import { EarthMother, extrasOf, SacredPouch } from './extras';
import { Inserts, insertSections } from './inserts';
import { Load, OtherThings, Prosperity, SmallItems } from './inventory';
import { editFeatures } from './marks';
import { CustomMoves, moveGroups, Moves } from './moves';
import { Appearance, Background, Instinct, Introductions, Origin } from './playbook';
import { part } from './part';
import { Possessions } from './possessions';
import { Stats } from './stats';

/** Each player picks a different playbook, and the server has the last word: two players can press the button at once. */
const create = async (gameId: string, sheet: Sheet, onRejected: (error: unknown) => void) => {
  const { addCharacter } = await import('@/lib/gameV2');
  const name = getPlaybook(sheet.playbook)?.label ?? sheet.playbook;
  const id = await addCharacter(gameId, { ...sheet, id: sheet.playbook, name }, onRejected);
  if (!id) throw new Refusal(`The party already has ${name}. A party holds one of each playbook.`);
  return id;
};

export type Sheet = Character & { data: CharacterData };
type Props = SectionProps<Sheet>;

/** The sections of one playbook. */
const only = (playbook: PlaybookType, sections: Section<Sheet>[]) =>
  sections.map((s) => ({ ...s, when: (c: Sheet) => c.playbook === playbook && (s.when?.(c) ?? true) }));

export default defineView({
  schema: z.custom<Sheet>((raw) => typeof raw === 'object' && raw !== null && 'playbook' in raw), // the store repairs older data first
  summary: (c) => ({ name: c.name, playbook: c.playbook, level: levelOf(c) }),
  // Each player picks a different playbook (Stonetop Book 1, p. 51).
  starts: (cards) => PLAYBOOKS.filter((p) => !cards.some((c) => c.playbook === p.value)),
  empty: (start): Sheet => {
    const { value, hpMax } = PLAYBOOKS.find((p) => p.value === start) ?? PLAYBOOKS[0]!;
    return { id: '', name: '', playbook: value, level: 1, data: { statHp: String(hpMax), statXp: '0', statLevel: '1' } };
  },
  store: (at) => ({ create, ...characterStore(at) }),
  isBlank: () => false, // a new character with only a playbook stays
  sheet: [
    { id: 'pc-playbook', title: 'Character', tab: 'Playbook', Body: Name },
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
    { id: 'inventory', title: 'Load', tab: 'Inventory', Body: Load },
    { id: 'small', title: 'Small items', tab: 'Inventory', Body: SmallItems },
    { id: 'other', title: 'Other things', tab: 'Inventory', Body: OtherThings },
    { id: 'prosperity', title: 'Prosperity', tab: 'Inventory', Body: Prosperity },
    { id: 'arcana', title: 'Minor arcana', tab: 'Arcana', Body: part(() => import('./minor-arcana')) },
    { id: 'arcana-major', title: 'Major arcana', tab: 'Arcana', Body: part(() => import('./major-arcana')) },
    ...only('lightbearer', [{ id: 'invocations', title: 'Invocations', Body: part(() => import('./invocations')) }]),
    ...only('ranger', [{ id: 'animal-companion', title: 'Animal Companion', Body: part(() => import('./companion')) }]),
    ...only('marshal', [{ id: 'crew', title: 'Crew', Body: part(() => import('./crew')) }]),
    ...only('blessed', [
      {
        id: 'initiates-of-danu',
        title: 'Initiates of Danu',
        when: (c) => c.data.background === 'initiate',
        Body: part(() => import('./initiates')),
      },
    ]),
    ...insertSections,
    { id: 'inserts', title: 'Inserts', Body: Inserts },
    { id: 'notes', title: 'Notes', Body: part(() => import('./custom/Notes').then((m) => ({ default: m.CharacterNotes }))) },
    { id: 'dice', title: 'Dice roller', tab: false, Body: DiceDrawer },
  ],
});

function Name({ record, field, up }: Props) {
  const { value, label, description } = getPlaybook(record.playbook)!; // the store refuses a character without a known one
  const level = levelOf(record);
  const more = computeInvocationBadge(value, level, record.data.playbookFeatures ?? {});
  const handleSeen = () => editFeatures(up)((f) => void (f.lightbearerInvocationsBadgeDismissedAt = level));
  return (
    <>
      <Emblem playbook={value} label={label} />
      <Book>{description}</Book>
      <Field {...field('name')} label="Name" placeholder={label} max={NAME_MAX_LENGTH} />
      {more && (
        <>
          <Hint>A new Invocation can be selected.</Hint>
          <Action onPress={handleSeen}>Hide this note</Action>
        </>
      )}
    </>
  );
}
