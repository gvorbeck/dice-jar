import type { Character, DetailKey } from '@/model/character';
import { duplicatesKit, professionOf, roll4d6dl, slotsOf, veteransOf } from '.';
import { PACKAGES, STATS, STAT_SETS, VETERANS } from './data/creation';
import * as R from './data/random';
import { randomInt } from '@dice-jar/game-id';

// The changes of the editor that touch more than one field. Each one changes a draft. The rolls come first and return a value.

export const rollStats = (): Character['stats'] => Object.fromEntries(STATS.map((s) => [s, roll4d6dl()])) as Character['stats'];

export function setStatSet(c: Character, id: string) {
  const set = STAT_SETS.find((s) => s.id === id);
  if (!set) return;
  c.statSet = id;
  STATS.forEach((s, i) => (c.stats[s] = set.values[i]!));
}

/** The choices of the old kit do not fit the new one. */
export const setProfession = (c: Character, id: string) => void Object.assign(c, { professionId: id, orPicks: {}, picks: [], types: {} });

/** p. 20: an optional skill that the new choice also gives is cleared. */
export function chooseAlt(c: Character, slot: string, alt: number) {
  c.orPicks[slot] = alt;
  const p = professionOf(c);
  if (p) c.picks = c.picks.filter((id) => slotsOf(p).options.some((o) => o.id === id && !duplicatesKit(c, o)));
}

/** p. 27: a package fills the bonus skills. '' is "custom" and leaves them. */
export function setPackage(c: Character, id: string) {
  c.bonusPackage = id;
  const pack = PACKAGES.find((p) => p.id === id);
  if (pack) c.bonus = pack.skills.map((s) => (s === '?' ? '' : s.replaceAll('*', '')));
}

/** p. 38. What belonged to an experience that is gone must not come back with it. */
export function setVeterans(c: Character, ids: readonly string[]) {
  const gone = veteransOf(c).filter((v) => !ids.includes(v.id));
  [c.veteran = '', ...c.moreVeterans] = VETERANS.map((v) => v.id).filter((id) => ids.includes(id));
  if (gone.some((v) => v.extraSkills)) c.veteranSkills = [];
  if (gone.some((v) => v.id === 'unnatural')) c.disorder = '';
}

/** Sets one line of a list that can be shorter than its form. */
export const setLine = (list: string[], i: number, value: string) => {
  while (list.length <= i) list.push('');
  list[i] = value;
};

/** A motivation that the Agent does not have, or undefined when none is left. */
export const rollMotivation = (c: Character): string | undefined => {
  const free = R.MOTIVATIONS.filter((m) => !c.motivations.includes(m));
  return free.length ? R.pick(free) : undefined;
};

const DETAILS: Partial<Record<DetailKey, (profession: string) => string>> = {
  name: () => `${R.pick(R.FIRST)} ${R.pick(R.LAST)}`,
  codename: () => R.pick(R.CODENAMES),
  age: () => String(24 + randomInt(40)),
  sex: () => R.pick(['Female', 'Male', 'Nonbinary']),
  nationality: () => R.pick(R.NATIONALITIES),
  rank: (p) => p,
  education: (p) => p && `Trained and worked as ${p.toLowerCase()}.`,
  appearance: () => R.pick(R.APPEARANCE),
  personality: () => R.pick(R.PERSONALITY),
  admires: () => R.pick(R.ADMIRES),
  dislikes: () => R.pick(R.DISLIKES),
  trust: () => R.pick(R.TRUST),
  helps: () => R.pick(R.HELPS),
};
/** A random value for one detail. '' when there is none: the employer, or a rank with no profession. */
export const rollDetail = (c: Character, key: DetailKey) => DETAILS[key]?.(professionOf(c)?.name ?? '') ?? '';
/** The employer has no table. The rank and the education come from the profession. */
export const canRollDetail = (c: Character, key: DetailKey) =>
  !!DETAILS[key] && (!!professionOf(c) || !['rank', 'education'].includes(key));
