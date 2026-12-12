// PSG p. 4 (the sheet, step 3 and step 6) and p. 5 (step 7). Trauma responses are paraphrased.

export const STATS = ['strength', 'speed', 'intellect', 'combat'] as const;
export const SAVES = ['sanity', 'fear', 'body'] as const;
export type Stat = (typeof STATS)[number];
export type Save = (typeof SAVES)[number];

/** Bonus skills a class picks: how many of each rank. Scientist's Master needs its Expert and Trained chain, so its need is 1 Trained + 1 Expert + 1 Master, plus 1 more Trained. */
export interface SkillPath {
  label: string;
  need: readonly [trained: number, expert: number, master: number];
}

export interface ClassInfo {
  id: 'marine' | 'android' | 'scientist' | 'teamster';
  name: string;
  stats: Record<Stat, number>;
  saves: Record<Save, number>;
  /** Added to one Stat the player picks. */
  pick?: number;
  maxWounds: number;
  adjust: string;
  trigger: string;
  trauma: string;
  skills: readonly string[];
  paths: readonly SkillPath[];
}

const none = { strength: 0, speed: 0, intellect: 0, combat: 0 };

/** Every class starts with 2 Maximum Wounds; Marines and Androids gain 1 (PSG p. 4). */
export const CLASSES: readonly ClassInfo[] = [
  {
    id: 'marine',
    name: 'Marine',
    stats: { ...none, combat: 10 },
    saves: { sanity: 0, fear: 20, body: 10 },
    maxWounds: 3,
    adjust: '+10 Combat, +10 Body, +20 Fear, +1 Max Wounds',
    trigger: 'YOU PANIC',
    trauma: 'Every close friendly player makes a Fear Save.',
    skills: ['Military Training', 'Athletics'],
    paths: [
      { label: '1 EXPERT', need: [0, 1, 0] },
      { label: '2 TRAINED', need: [2, 0, 0] },
    ],
  },
  {
    id: 'android',
    name: 'Android',
    stats: { ...none, intellect: 20 },
    saves: { sanity: 0, fear: 60, body: 0 },
    pick: -10,
    maxWounds: 3,
    adjust: '+20 Intellect, +60 Fear, +1 Max Wounds, -10 to one Stat',
    trigger: 'CLOSE PLAYERS MAKE FEAR SAVES',
    trauma: 'Fear Saves made by close friendly players are at Disadvantage.',
    skills: ['Linguistics', 'Computers', 'Mathematics'],
    paths: [
      { label: '1 EXPERT', need: [0, 1, 0] },
      { label: '2 TRAINED', need: [2, 0, 0] },
    ],
  },
  {
    id: 'scientist',
    name: 'Scientist',
    stats: { ...none, intellect: 10 },
    saves: { sanity: 30, fear: 0, body: 0 },
    pick: 5,
    maxWounds: 2,
    adjust: '+10 Intellect, +30 Sanity, +5 to one Stat',
    trigger: 'YOU FAIL A SANITY SAVE',
    trauma: 'All close friendly players gain 1 Stress.',
    skills: [],
    paths: [{ label: '1 MASTER CHAIN + 1 TRAINED', need: [2, 1, 1] }],
  },
  {
    id: 'teamster',
    name: 'Teamster',
    stats: { strength: 5, speed: 5, intellect: 5, combat: 5 },
    saves: { sanity: 10, fear: 10, body: 10 },
    maxWounds: 2,
    adjust: '+5 to all Stats, +10 to all Saves',
    trigger: 'ONCE PER SESSION',
    trauma: 'You may take Advantage on a Panic Check.',
    skills: ['Industrial Equipment', 'Zero-G'],
    paths: [{ label: '1 TRAINED + 1 EXPERT', need: [1, 1, 0] }],
  },
];

export const classById = (id: string) => CLASSES.find((c) => c.id === id);
