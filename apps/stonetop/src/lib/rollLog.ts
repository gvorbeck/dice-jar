import type { DocumentData } from 'firebase/firestore';
import type { GameRoll } from '@dice-jar/app';
import type { RollDoc } from '@dice-jar/firebase';
import { generateId } from './id';
import type { LoggedRoll } from '@/model';

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);
const text = (value: unknown) => (typeof value === 'string' ? value : '');
const MODES: Record<string, string> = { adv: ' (adv)', dis: ' (dis)' };
/** The GM and the steading roll too, and have no character of their own. */
const NAMES: Record<string, string> = { gm: 'GM', steading: 'Steading' };
const PAGES = [...Object.keys(NAMES), 'game'];

/**
 * A line of the log, from the roll that this app stores. The die that advantage or disadvantage drops is left out, because
 * the sum looks wrong with it. An older roll does not say which die that is, so it shows every die.
 */
export const readRoll = (id: string, d: DocumentData): RollDoc => {
  const mod = Number(d['mod'] ?? 0);
  const kept = ((d['dice'] ?? []) as number[]).filter((_, i) => i !== d['dropped']).join('+');
  const stat = d['resource'] || (d['stat'] === 'nothing' ? '' : d['stat']);
  const move = [text(d['moveName']), stat && `+${stat}`].filter(Boolean).join(' ') + (MODES[d['mode']] ?? '');
  const total = Number(d['total'] ?? 0);
  const working = text(d['breakdown']) || `${kept}${mod ? signed(mod) : ''}`;
  const band = d['band'] ? ` (${d['band']})` : '';
  return {
    id,
    characterId: PAGES.includes(d['characterId']) ? '' : text(d['characterId']),
    characterName: text(d['characterName']),
    label: text(d['notation']) || move,
    detail: `${working} = ${total}${band}${d['burned'] ? ' burned brightly' : ''}`,
    total,
    createdAt: Number(d['createdAt']),
  };
};

/** The roll as this app stores it, with its own ID. `data` of a move holds the rest. Dice that a player types have none. */
export const toLogged = ({ data, label, detail, ...roll }: GameRoll): LoggedRoll => ({
  id: `${roll.characterId}-${generateId()}`,
  moveName: '',
  stat: 'nothing',
  dice: [],
  mod: 0,
  mode: 'normal',
  band: null,
  createdAt: Date.now(),
  ...(data ?? { notation: label, breakdown: detail.replace(` = ${roll.total}`, '') }),
  ...roll,
  characterName: NAMES[roll.characterId] ?? roll.characterName, // the title of the page is longer
});
