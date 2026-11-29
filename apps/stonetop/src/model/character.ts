import type { Creature, FollowerData, PlaybookType } from './content';

/** The Blessed's sacred pouch and earth mother shrine (BlessedSacredPouch.tsx, BlessedEarthMother.tsx) */
interface BlessedFeatures {
  sacredPouchIs?: Record<string, string>;
  sacredPouchTrait?: string;
  // Replaces sacredPouchTrait so Big Magic can add more picks; the legacy single string is still read.
  sacredPouchTraits?: Record<string, boolean>;
  earthMotherShrine?: string;
  earthMotherOfferings?: Record<string, boolean>;
}

/** The Fox's tall tales (fox playbook) */
interface FoxFeatures {
  foxTallTales?: Record<string, boolean>;
}

/** The Heavy's violence (heavy playbook) */
interface HeavyFeatures {
  heavyViolence?: Record<string, boolean>;
}

/** The Judge's chronicle and lawkeeper (judge playbook) */
interface JudgeFeatures {
  judgeChronicle?: Record<string, boolean>;
  judgeLawkeeper?: Record<string, boolean>;
}

/** The Lightbearer's praise and invocations (lightbearer playbook, useInvocationBadge.ts) */
interface LightbearerFeatures {
  lightbearerPraiseTheDay?: Record<string, boolean>;
  lightbearerInvocations?: Record<string, boolean>;
  lightbearerInvocationsBadgeDismissedAt?: number;
}

/** The Marshal's war stories (marshal playbook) */
interface MarshalFeatures {
  marshalWarStories?: Record<string, boolean>;
  marshalWarStoriesAnswers?: Record<string, string>;
}

/** The Marshal's crew (MarshalCrew.tsx, useCrewSave.ts) */
interface CrewFeatures {
  crewHp?: string;
  crewArmor?: string;
  crewTags?: Record<string, boolean>;
  crewTagsCustom?: string[];
  crewInstinct?: string;
  crewInstinctCustom?: string;
  crewCost?: string;
  crewCostCustom?: string;
  crewLoyalty?: number;
  crewInventoryChecked?: Record<string, boolean>;
  crewCustomItems?: { checked: boolean; text: string }[];
  crewSuppliesUses?: number[];
  crewIndividuals?: { name: string; tag: string; traits: string }[];
}

/** The Ranger's something wicked (ranger playbook) */
interface RangerFeatures {
  rangerSomethingWicked?: Record<string, boolean>;
  rangerSomethingWickedAnswers?: Record<string, string>;
}

/** The Ranger's animal companion (RangerAnimalCompanion.tsx) */
interface AnimalCompanionFeatures {
  animalHp?: string;
  animalArmor?: string;
  animalDamage?: string;
  animalName?: string;
  animalDamageTags?: string;
  animalType?: string;
  animalTypePicks?: Record<string, boolean>;
  animalTypeCustom?: Record<string, string>;
  animalTypeCustomChecked?: Record<string, boolean>;
  animalInstinct?: string;
  animalInstinctCustom?: string;
  animalCost?: string;
  animalCostCustom?: string;
  animalLoyalty?: number;
  animalBeastOfLegend?: Record<string, boolean>;
}

/** The Seeker's collection (seeker playbook) */
interface SeekerFeatures {
  seekerCollection?: Record<string, boolean>;
  seekerCollectionAnswers?: Record<string, string>;
}

/** The Would-Be Hero's fear and anger (would-be-hero playbook) */
interface WouldBeHeroFeatures {
  wouldBeHeroFearAnger?: Record<string, boolean>;
  wouldBeHeroFearAngerAnswers?: Record<string, string>;
}

/** The Blessed's initiates of Danu (BlessedInitiatesOfDanu.tsx) */
interface InitiateFeatures {
  initiateHp?: Record<string, string>;
  initiateLoyalty?: Record<string, number>;
  initiatePicks?: Record<string, Record<string, string>>;
  initiateRites?: Record<string, string>;
}

/** The Revenant insert (revenant playbook, useConsequenceCheckboxes.tsx) */
interface RevenantFeatures {
  revenantInstinct?: string;
  revenantPurpose?: string;
  revenantPurposeName?: Record<string, string>;
  revenantConsequences?: Record<string, boolean>;
}

/** The Ghost insert (GhostInsert.tsx, useConsequenceCheckboxes.tsx) */
interface GhostFeatures {
  ghostInstinct?: string;
  ghostPurpose?: string;
  ghostPurposeName?: Record<string, string>;
  ghostConsequences?: Record<string, boolean>;
  ghostPoltergeistFury?: number;
}

/** The Thrall insert (ThrallInsert.tsx) */
interface ThrallFeatures {
  thrallMaster?: string;
  thrallInstinct?: string;
  thrallImpulse?: string;
  thrallImpulseCustom?: string;
  thrallFavor?: number;
  thrallMarksGained?: Record<string, boolean>;
  thrallMarksCrossedOff?: Record<string, boolean>;
}

/** Follower list shared across playbooks (FollowersInsert.tsx) */
interface FollowerFeatures {
  followers?: FollowerData[];
}

// Intentionally flat: Firestore shallow-merge (updateDoc with dot-notation) requires top-level keys.
// Per-playbook namespacing would require a data migration of all existing documents.
export interface PlaybookFeatures
  extends
    BlessedFeatures,
    FoxFeatures,
    HeavyFeatures,
    JudgeFeatures,
    LightbearerFeatures,
    MarshalFeatures,
    CrewFeatures,
    RangerFeatures,
    AnimalCompanionFeatures,
    SeekerFeatures,
    WouldBeHeroFeatures,
    InitiateFeatures,
    RevenantFeatures,
    GhostFeatures,
    ThrallFeatures,
    FollowerFeatures {}

export interface ArcanaMinorEntry {
  id: string;
  requirementsChecked: Record<string, boolean>;
  // Circles marked toward unlocking a marksTracker arcanum (see MinorArcanum.marksTracker); unused
  // by the checkbox-based arcana, which drive their unlock from requirementsChecked.
  marksValue?: number;
  trackerValue?: number;
  // Marked states of the move's statuses group (see ArcanaMove.statuses), keyed by status id.
  statusChecks?: Record<string, boolean>;
  followerHp?: number[];
  // Loyalty marked on the move's follower, for the followers tracked by Loyalty as well as HP
  // (e.g. the cracked flute's andalau). One follower per minor arcanum, so a single value.
  followerLoyalty?: number;
  carried?: boolean;
  notes?: string;
}

export interface ArcanaMajorEntry {
  id: string;
  marksValue: number;
  // Latches true the first time marks reach the unlock threshold. Some arcana (e.g. the Rune-laden
  // Scales, Ineffable Words) instruct the player to erase all marks after each unlock and re-earn them
  // for the next reward; once unlocked, the Mysteries must stay revealed even at 0 marks. Without this
  // flag, `unlocked` (marksValue >= unlockAt) would re-hide the moves and consequence they just earned.
  everUnlocked?: boolean;
  mysteryMovesChecked: Record<string, boolean>;
  consequencesMarked: Record<string, boolean>;
  // Consequences in ACTIONS_ADDED_LATER whose actions this sheet has actually applied: such a box marked before its actions
  // existed changed no stats, so unmarking it must not take a bonus away that was never given.
  consequencesApplied?: Record<string, boolean>;
  // Picked row id for a consequence's roll table: consequenceId -> rowId (e.g. the Mindgem's chosen
  // 1d4 purpose). Drives the row's effect on the creature.
  consequenceTableChoice?: Record<string, string>;
  trackerValues?: Record<string, number>;
  followerHp?: Record<string, number[]>;
  // Per-move (or per-follower) checkbox state: ownerId -> itemId -> checked. Reused by the Servant of
  // Daagon follower for its Traits/Moves option ticks.
  bodyChecks?: Record<string, Record<string, boolean>>;
  // Per-follower write-in state for aspect rows: followerId -> rowId -> value (the Servant's d4 dice).
  bodyInputs?: Record<string, Record<string, string>>;
  // Player's working copy of an arcanum's granted creature (e.g. the Mindgem's Mighty Servant),
  // seeded from the arcanum's back section creature and editable via CreatureCard.
  mysteryCreature?: Creature;
  carried?: boolean;
}

export interface CharacterData {
  inventoryChecked?: Record<string, boolean> | undefined;
  inventoryUses?: Record<string, number> | undefined;
  inventorySmallChecked?: Record<string, boolean> | undefined;
  inventorySmallCustom?: { checked: boolean; text: string }[] | undefined;
  inventoryUndefined?: number | undefined;
  inventorySmallUndefined?: number | undefined;
  inventoryOtherThings?: string | undefined;
  inventoryPossessions?: { checked: boolean; text: string; weight: 1 | 2 }[] | undefined;
  background?: string | undefined;
  backgroundChoices?: string[] | undefined;
  backgroundFreeText?: Record<string, string> | undefined;
  backgroundUses?: Record<string, number> | undefined;
  instinct?: string | undefined;
  instinctCustom?: string | undefined;
  appearance?: Record<string, string> | undefined;
  appearanceCustom?: string | undefined;
  placeOfOrigin?: string | undefined;
  statStr?: string | undefined;
  statDex?: string | undefined;
  statInt?: string | undefined;
  statWis?: string | undefined;
  statCon?: string | undefined;
  statCha?: string | undefined;
  debilityWeakened?: boolean | undefined;
  debilityDazed?: boolean | undefined;
  debilityMiserable?: boolean | undefined;
  // Set by a consequence's permanentDebility action: the matching debility box is force-checked and
  // disabled in Stats while marked. Cleared (and the debility unmarked) when the consequence is unchecked.
  debilityWeakenedLocked?: boolean | undefined;
  debilityDazedLocked?: boolean | undefined;
  debilityMiserableLocked?: boolean | undefined;
  statHp?: string | undefined;
  statArmor?: string | undefined;
  statXp?: string | undefined;
  statLevel?: string | undefined;
  typeMoves?: Record<string, boolean> | undefined;
  typeMoveUses?: Record<string, number> | undefined;
  typeMoveUses2?: Record<string, number> | undefined;
  typeMoveTakes?: Record<string, number> | undefined;
  typeMoveCheckList?: Record<string, Record<string, boolean>> | undefined;
  typeMoveCheckListLevels?: Record<string, Record<string, number>> | undefined;
  typeMoveTakeNotes?: Record<string, string> | undefined;
  // Player-authored moves, shown in the Custom Moves collapse. `text` is inline-markdown prose.
  customMoves?: { id: string; name: string; text: string }[] | undefined;
  specialPossessions?: Record<string, boolean> | undefined;
  specialPossessionUses?: Record<string, number> | undefined;
  specialPossessionCustom?: string | undefined;
  sacredPouchStock?: number | undefined;
  herbGardenStock?: number | undefined;
  introductionQuestions?: Record<string, boolean> | undefined;
  introductionAnswers?: Record<string, string> | undefined;
  inserts?: string[] | undefined;
  playbookFeatures?: PlaybookFeatures | undefined;
  arcanaMinor?: ArcanaMinorEntry[] | undefined;
  arcanaMajor?: ArcanaMajorEntry[] | undefined;
  // Explicit deletion sentinel for updateCharacterData's playbookFeatures merge: keys
  // named here are deleted from the merged result even though the merge is additive.
  // Omitting a key from playbookFeatures is NOT deletion — the freshly-read doc's value
  // for that key survives the spread and reappears.
  deleteFeatureKeys?: (keyof PlaybookFeatures)[] | undefined;
  // Explicit deletion sentinels for updateCharacterData's id-keyed arcana merge: an id
  // named here is removed from the merged array even though the merge is additive.
  // Omitting an entry from arcanaMinor/arcanaMajor is NOT deletion — the freshly-read
  // doc's entry for that id survives the merge and reappears.
  removedArcanaMinorIds?: string[] | undefined;
  removedArcanaMajorIds?: string[] | undefined;
}

export interface PlaybookSectionProps {
  data: CharacterData | undefined;
  onSave: (data: Partial<CharacterData>) => Promise<void>;
}

export interface Character {
  id: string;
  name: string;
  playbook: PlaybookType;
  level: number;
  data?: CharacterData | undefined;
}

// Numeric sheet fields that change by a delta, read-modify-written in one transaction so concurrent edits add up.
export type AdditiveStat = 'statArmor' | 'statHp' | 'statXp';
