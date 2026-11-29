import type { Character } from './character';
import type { RollStat } from './content';

export interface ContentLists {
  excluded: string;
  veiled: string;
  specialHandling: string;
}

interface SteadingDebilities {
  diminished?: boolean | undefined;
  lacking?: boolean | undefined;
  malcontent?: boolean | undefined;
}

export interface NpcRelationship {
  id: string;
  type: string;
  targetId: string;
  targetKind: 'pc' | 'resident' | 'neighbor';
}

export interface SteadingNPC {
  id: string;
  name: string;
  pronouns?: string | undefined;
  occupation?: string | undefined;
  traits?: string[] | undefined;
  relationships?: NpcRelationship[] | undefined;
  notes?: string | undefined;
  dead?: boolean | undefined;
}

export type SteadingSize = 'hamlet' | 'village' | 'town' | 'city';

export interface GmImprovement {
  id: string;
  title: string;
  summary: string;
  requirements: string;
  effects: string;
  completed: boolean;
  category?: 'resource' | 'fortification' | 'asset' | null | undefined;
}

export interface SteadingData {
  size?: SteadingSize | undefined;
  fortunes?: number | undefined;
  population?: number | undefined;
  prosperity?: number | undefined;
  defenses?: number | undefined;
  surplus?: number | undefined;
  debilities?: SteadingDebilities | undefined;
  resources?: string[] | undefined;
  fortifications?: string[] | undefined;
  improvements?: Record<string, boolean> | undefined;
  gmImprovements?: GmImprovement[] | undefined;
  assetsList?: string[] | undefined;
  silverPurses?: number | undefined;
  silverHandfuls?: number | undefined;
  silverCoins?: number | undefined;
  goldPurses?: number | undefined;
  goldHandfuls?: number | undefined;
  goldCoins?: number | undefined;
  residents?: SteadingNPC[] | undefined;
  neighbors?: SteadingNPC[] | undefined;
  neighborNotes?: Record<string, string> | undefined;
  placesOfInterest?: string[] | undefined;
  // Explicit deletion sentinels for updateSteading's id-keyed array merge: an id named
  // here is removed from the merged array even though the merge is additive. Omitting
  // an entry is NOT deletion — the freshly-read doc's entry for that id survives the
  // merge and reappears (mirrors CharacterData's deleteFeatureKeys/removedArcana*Ids).
  removedResidentIds?: string[] | undefined;
  removedNeighborIds?: string[] | undefined;
  removedGmImprovementIds?: string[] | undefined;
  // Labels of fixed/improvement-derived resources, fortifications, and assets the GM has
  // removed (e.g. a requisitioned horse died, a trade fell through). Unlike the sentinels
  // above, this is a normal persisted field read back on every load — fixed items are
  // hard-coded constants, not Firestore records, so there's no id to merge against; the
  // label itself is the key, and this array is overwritten (not id-merged) on save.
  removedFixedItems?: string[] | undefined;
}

// A dice roll made from a move card, appended to the shared game doc so the GM sees the party's rolls
// live. Ephemeral by nature: the log is capped and old rolls fall off (see useGame.logRoll).
export interface LoggedRoll {
  id: string; // `${characterId}-${rollId}` — stable across an advantage/disadvantage change to the roll
  characterId: string;
  characterName: string;
  moveName: string;
  stat: RollStat;
  // The non-stat resource the roll was against (+Favor, +Prosperity, …), when there was one. Without it
  // the log can't say what the modifier stood for.
  resource?: string | undefined;
  dice: number[];
  // Index into `dice` of the die advantage/disadvantage discarded, so the log can leave it out of the
  // arithmetic. Absent on normal rolls and on entries logged before this was recorded.
  dropped?: number | null;
  mod: number;
  total: number;
  mode: 'normal' | 'adv' | 'dis';
  burned?: boolean | undefined; // the player spent 2 XP to Burn Brightly: `mod` and `total` already include the +1
  band: string | null; // the outcome band label the total landed in, e.g. '7-9'
  // Set on free-form rolls from the dice roller drawer (any dice notation) instead of a move roll:
  // `notation` is what was rolled ("4d6kh3+2"), `breakdown` the working ("[6, 5, 3, (1)] + 2"). On
  // these entries `stat` is 'nothing', `dice`/`mod` are empty, and `moveName` is unused.
  notation?: string;
  breakdown?: string;
  createdAt: number;
}

// Who is currently typing in a shared notes editor. `clientId` identifies a browser tab (there's no
// auth); `at` is the holder's clock at the last heartbeat, used only to spot an abandoned lock when
// another tab tries to claim it. Cleared to null on release.
export interface NotesLock {
  clientId: string;
  at: number;
}

export interface GameSession {
  id: string;
  name: string;
  createdAt: number;
  characters: Character[];
  content?: ContentLists | undefined;
  threats?: string | undefined;
  iWonder?: string | undefined;
  steading?: SteadingData | undefined;
  // Shared roll log, newest-last, capped to the most recent rolls. Id-merged like the steading arrays;
  // `removedDiceRollIds` is the explicit-removal sentinel (a trimmed-off id must not resurrect on merge).
  diceRolls?: LoggedRoll[] | undefined;
  removedDiceRollIds?: string[] | undefined;
  // Shared rich-text notes (HTML) at the bottom of each playbook page, keyed by 'gm', 'steading', or a
  // character id. `notesLocks` holds the matching typing lock for each key (see NotesLock).
  notes?: Record<string, string> | undefined;
  notesLocks?: Record<string, NotesLock> | undefined;
}
