import type { RollMode } from '@dice-jar/dice';
import type { Character } from './character';
import type { RollStat } from './content';

export type ThreatType = 'affliction' | 'beast' | 'institution' | 'macguffin' | 'magical-entity' | 'rabble' | 'villain' | 'wildcard';
export type ThreatTracker = 'homefront' | 'nearby' | 'distant';

// A grim portent: a sign that the threat is moving toward its impending doom, ticked off when it comes to pass (Book 1, p. 290).
export interface Portent {
  id: string;
  text: string;
  done: boolean;
}

// A threat of the GM playbook (Book 1, pp. 277-290). One document in `games/{id}/threats/{id}`.
export interface Threat {
  id: string;
  name: string;
  type: ThreatType;
  tracker: ThreatTracker;
  instinct?: string;
  description?: string;
  portents?: Portent[];
  impendingDoom?: string;
  stakes?: string;
  crossedOff?: boolean;
}

export interface ContentLists {
  excluded: string;
  veiled: string;
  specialHandling: string;
}

interface SteadingDebilities {
  diminished?: boolean;
  lacking?: boolean;
  malcontent?: boolean;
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
  pronouns?: string;
  occupation?: string;
  traits?: string[];
  relationships?: NpcRelationship[];
  notes?: string;
  tags?: string[];
  // The id of a SteadingPlace. A place that was removed leaves a link that shows nothing.
  placeId?: string;
  dead?: boolean;
}

export interface SteadingPlace {
  id: string;
  name: string;
  tags?: string[];
  notes?: string;
}

export type SteadingSize = 'hamlet' | 'village' | 'town' | 'city';

export interface GmImprovement {
  id: string;
  title: string;
  summary: string;
  requirements: string;
  effects: string;
  completed: boolean;
  category?: 'resource' | 'fortification' | 'asset' | null;
}

export interface SteadingData {
  size?: SteadingSize;
  fortunes?: number;
  population?: number;
  prosperity?: number;
  defenses?: number;
  surplus?: number;
  debilities?: SteadingDebilities;
  resources?: string[];
  fortifications?: string[];
  improvements?: Record<string, boolean>;
  gmImprovements?: GmImprovement[];
  assetsList?: string[];
  silverPurses?: number;
  silverHandfuls?: number;
  silverCoins?: number;
  goldPurses?: number;
  goldHandfuls?: number;
  goldCoins?: number;
  residents?: SteadingNPC[];
  neighbors?: SteadingNPC[];
  neighborNotes?: Record<string, string>;
  places?: SteadingPlace[];
  // The places list before `places` existed. Read once to seed `places`, never written.
  placesOfInterest?: string[];
  // Free-text reminders shown under the Seasons Change move, one field per season so each saves on its own path.
  springNotes?: string;
  summerNotes?: string;
  autumnNotes?: string;
  winterNotes?: string;
  // Explicit deletion sentinels for updateSteading's id-keyed array merge: an id named
  // here is removed from the merged array even though the merge is additive. Omitting
  // an entry is NOT deletion — the freshly-read doc's entry for that id survives the
  // merge and reappears (mirrors CharacterData's deleteFeatureKeys/removedArcana*Ids).
  removedResidentIds?: string[];
  removedNeighborIds?: string[];
  removedPlaceIds?: string[];
  removedGmImprovementIds?: string[];
  // Labels of fixed/improvement-derived resources, fortifications, and assets the GM has
  // removed (e.g. a requisitioned horse died, a trade fell through). Unlike the sentinels
  // above, this is a normal persisted field read back on every load — fixed items are
  // hard-coded constants, not Firestore records, so there's no id to merge against; the
  // label itself is the key. updateSteading unions it with the stored list on save.
  removedFixedItems?: string[];
  // Write-only, like the sentinels above and never stored: labels to take back out of
  // removedFixedItems, which the union would otherwise keep forever (the Undo of a removal).
  restoredFixedItems?: string[];
}

// A dice roll made from a move card, appended to the shared game doc so the GM sees the party's rolls
// live. The server keeps every roll; the page listens to the newest 50 (see useGame.subRolls).
export interface LoggedRoll {
  id: string; // `${characterId}-${rollId}` — stable across an advantage/disadvantage change to the roll
  characterId: string;
  characterName: string;
  moveName: string;
  stat: RollStat;
  // The non-stat resource the roll was against (+Favor, +Prosperity, …), when there was one. Without it
  // the log can't say what the modifier stood for.
  resource?: string;
  dice: number[];
  // Index into `dice` of the die advantage/disadvantage discarded, so the log can leave it out of the
  // arithmetic. Absent on normal rolls and on entries logged before this was recorded.
  dropped?: number | null;
  mod: number;
  total: number;
  mode: RollMode;
  burned?: boolean; // the player spent 2 XP to Burn Brightly: `mod` and `total` already include the +1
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
  content?: ContentLists;
  // The GM's threats, in the order the GM keeps them: one document each (see Threat).
  threatList?: Threat[];
  iWonder?: string;
  steading?: SteadingData;
  // Shared roll log, newest-last: the newest 50 rolls. Id-merged like the steading arrays;
  // `removedDiceRollIds` is the explicit-removal sentinel (a trimmed-off id must not resurrect on merge).
  diceRolls?: LoggedRoll[];
  removedDiceRollIds?: string[];
  // Shared rich-text notes (HTML) at the bottom of each playbook page, keyed by 'gm', 'steading', or a
  // character id. `notesLocks` holds the matching typing lock for each key (see NotesLock).
  notes?: Record<string, string>;
  notesLocks?: Record<string, NotesLock>;
  // Premium lasts until this time (ms). Only a Function writes it (issue #135).
  supporterUntil?: number;
  // The game has a password. Only a Function writes it.
  locked?: boolean;
}
