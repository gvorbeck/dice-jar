// PSG pp. 22-23 (names and ranks) and p. 5 (the skill tree on the sheet).
// shortcut: the rules server's text of p. 5 has no arrows, so the prerequisites follow the design's reading of the sheet; check them against the printed sheet when one is at hand.

export type Rank = 1 | 2 | 3;
/** Skill bonus by rank: Trained +10, Expert +15, Master +20 (PSG pp. 22-23). */
export const BONUS: Record<Rank, number> = { 1: 10, 2: 15, 3: 20 };
export const RANK_NAMES: Record<Rank, string> = { 1: 'TRAINED', 2: 'EXPERT', 3: 'MASTER' };

export interface Skill {
  name: string;
  rank: Rank;
  /** Taking an Expert or Master skill needs at least one of these first. */
  from: readonly string[];
}

const t = (name: string): Skill => ({ name, rank: 1, from: [] });
const e = (name: string, ...from: string[]): Skill => ({ name, rank: 2, from });
const m = (name: string, ...from: string[]): Skill => ({ name, rank: 3, from });

export const SKILLS: readonly Skill[] = [
  t('Linguistics'),
  t('Zoology'),
  t('Botany'),
  t('Geology'),
  t('Industrial Equipment'),
  t('Jury-Rigging'),
  t('Chemistry'),
  t('Computers'),
  t('Zero-G'),
  t('Mathematics'),
  t('Art'),
  t('Archaeology'),
  t('Theology'),
  t('Military Training'),
  t('Rimwise'),
  t('Athletics'),
  e('Psychology', 'Linguistics', 'Zoology', 'Botany'),
  e('Pathology', 'Zoology', 'Botany'),
  e('Field Medicine', 'Zoology', 'Botany'),
  e('Ecology', 'Botany', 'Geology'),
  e('Asteroid Mining', 'Geology', 'Industrial Equipment'),
  e('Mechanical Repair', 'Industrial Equipment', 'Jury-Rigging'),
  e('Explosives', 'Jury-Rigging', 'Chemistry', 'Military Training'),
  e('Pharmacology', 'Chemistry'),
  e('Hacking', 'Computers'),
  e('Piloting', 'Zero-G'),
  e('Physics', 'Mathematics'),
  e('Mysticism', 'Art', 'Archaeology', 'Theology'),
  e('Wilderness Survival', 'Botany', 'Military Training'),
  e('Firearms', 'Military Training', 'Rimwise'),
  e('Hand-to-Hand Combat', 'Military Training', 'Rimwise', 'Athletics'),
  m('Sophontology', 'Psychology'),
  m('Exobiology', 'Pathology'),
  m('Surgery', 'Pathology', 'Field Medicine'),
  m('Planetology', 'Ecology', 'Asteroid Mining'),
  m('Robotics', 'Mechanical Repair'),
  m('Engineering', 'Mechanical Repair'),
  m('Cybernetics', 'Mechanical Repair'),
  m('Artificial Intelligence', 'Hacking'),
  m('Hyperspace', 'Piloting', 'Physics', 'Mysticism'),
  m('Xenoesotericism', 'Mysticism'),
  m('Command', 'Piloting', 'Firearms'),
];

export const skillByName = (name: string) => SKILLS.find((s) => s.name === name);
