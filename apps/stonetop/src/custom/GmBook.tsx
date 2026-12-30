// The pages of the book that have no control. The texts are in `rules/gm`, and `markdown.tsx` says how to write one.
import { NAMES } from '@/lib/npcNames';
import coreLoop from '@/rules/gm/core-loop.md?raw';
import damage from '@/rules/gm/damage-and-debilities.md?raw';
import discoveries from '@/rules/gm/discoveries.md?raw';
import expeditions from '@/rules/gm/expeditions.md?raw';
import followers from '@/rules/gm/followers.md?raw';
import gmMoves from '@/rules/gm/gm-moves.md?raw';
import hazards from '@/rules/gm/hazards.md?raw';
import homefront from '@/rules/gm/homefront.md?raw';
import monsters from '@/rules/gm/monsters.md?raw';
import names from '@/rules/gm/names.md?raw';
import npcs from '@/rules/gm/npcs.md?raw';
import principles from '@/rules/gm/principles.md?raw';
import sites from '@/rules/gm/sites.md?raw';
import threatGuide from '@/rules/gm/threat-guide.md?raw';
import { TRAITS_COL_A, TRAITS_COL_B } from '@/rules/steading';
import { THREAT_TYPES } from '@/rules/threats';
import { parseMarkdown } from './markdown';

const bullets = (items: readonly string[]) => items.map((x) => `- ${x}`).join('\n');

/** Lists that the app also uses elsewhere. A page has their name in braces. */
const LISTS: Record<string, string> = {
  ...NAMES,
  moves: THREAT_TYPES.map((t) => `#### ${t.label}\n${bullets(t.moves)}`).join('\n\n'),
};

const page = (text: string, look?: 'small' | 'traits') => {
  const filled = text.replace(/\{(\w+)\}/g, (_, name: string) => LISTS[name]!);
  return function Page() {
    return (
      <div className="gm-book" data-look={look}>
        {parseMarkdown(filled)}
      </div>
    );
  };
};

export const CoreLoop = page(coreLoop);
export const DamageAndDebilities = page(damage);
export const Discoveries = page(discoveries);
export const Expeditions = page(expeditions);
export const Followers = page(followers);
export const GmMoves = page(gmMoves);
export const Hazards = page(hazards);
export const Homefront = page(homefront);
export const Monsters = page(monsters);
export const NPCs = page(npcs);
export const Principles = page(principles);
export const Sites = page(sites);
export const ThreatGuide = page(threatGuide, 'small');

/** Two pages of the steading. */
export const Names = page(names, 'small');
export const Traits = page(
  `> Assign as needed; choose from this list or make up your own.\n\n:::grid\n${bullets(TRAITS_COL_A)}\n\n${bullets(TRAITS_COL_B)}\n:::`,
  'traits',
);
export { FlowOfPlay } from './FlowOfPlay';
