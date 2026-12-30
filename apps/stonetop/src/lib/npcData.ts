import { getPlaybook } from '@/lib/constants';
import type { Character, GameSession, NpcRelationship } from '@/model';
import { type SelectGroup } from '@dice-jar/browser';

export type RelTarget = `${'pc' | 'resident' | 'neighbor'}::${string}`;

export const encodeTarget = (rel: NpcRelationship): RelTarget | '' =>
  rel.targetId ? (`${rel.targetKind}::${rel.targetId}` as RelTarget) : '';

export const decodeTarget = (value: RelTarget): { targetId: string; targetKind: 'pc' | 'resident' | 'neighbor' } => {
  const sep = value.indexOf('::');
  return {
    targetKind: value.slice(0, sep) as 'pc' | 'resident' | 'neighbor',
    targetId: value.slice(sep + 2),
  };
};

export const NPC_CONFIG = {
  residents: {
    title: 'Residents of Stonetop',
    description:
      'Add each NPC that is named during introductions or play. Give each an occupation (even if just farmer or homemaker) and at least 1 trait.',
  },
  neighbors: {
    title: 'Notable Neighbors',
    description:
      "Add NPCs from neighboring areas (Marshedge, Gordin's Delve, the Steplands, Lygos, etc.) when instructed by a playbook or as needed.",
  },
} as const;

/** Everyone that a relationship can link to. A `GameSession` is one of these. */
export interface People {
  characters: Pick<Character, 'id' | 'name' | 'playbook'>[];
  steading?: GameSession['steading'];
}

export const buildGroups = (game: People): SelectGroup<RelTarget>[] => {
  const pcs = game.characters.map((c) => ({
    value: `pc::${c.id}` as RelTarget,
    label: `${c.name} (${getPlaybook(c.playbook)?.label ?? c.playbook})`,
  }));
  const residents = (game.steading?.residents ?? []).map((r) => ({
    value: `resident::${r.id}` as RelTarget,
    label: r.name,
  }));
  const neighbors = (game.steading?.neighbors ?? []).map((n) => ({
    value: `neighbor::${n.id}` as RelTarget,
    label: n.name,
  }));

  const groups: SelectGroup<RelTarget>[] = [];
  if (pcs.length > 0) groups.push({ label: 'Player Characters', options: pcs });
  if (residents.length > 0) groups.push({ label: 'Stonetop Residents', options: residents });
  if (neighbors.length > 0) groups.push({ label: 'Notable Neighbors', options: neighbors });
  return groups;
};

/*
 * Drop options whose encoded value is in `taken` (targets already linked by
 * other relationship rows), so a character can't be linked twice. Groups left
 * with no options are dropped. Used to keep each relationship row's dropdown from
 * offering a character another row already points at.
 */
export const filterLinkedTargets = (groups: SelectGroup<RelTarget>[], taken: Set<string>): SelectGroup<RelTarget>[] =>
  groups
    .map((group) => ({ ...group, options: group.options.filter((opt) => !taken.has(opt.value)) }))
    .filter((group) => group.options.length > 0);

export const buildNameMap = (game: People): Map<string, string> => {
  const map = new Map<string, string>();
  for (const c of game.characters) map.set(c.id, c.name);
  for (const r of game.steading?.residents ?? []) map.set(r.id, r.name);
  for (const n of game.steading?.neighbors ?? []) map.set(n.id, n.name);
  return map;
};

/** The chosen filter while it is still offered: its last link can go away, and the control with it. */
export const activeFilter = (groups: SelectGroup<string>[], chosen: string): string =>
  groups.some((g) => g.options.some((o) => o.value === chosen)) ? chosen : '';

/** The people that somebody is linked to, as the options of the filter. */
export const buildFilterGroups = (g: People): SelectGroup<string>[] => {
  const residents = g.steading?.residents ?? [];
  const neighbors = g.steading?.neighbors ?? [];
  const referencedIds = new Set(
    [...residents, ...neighbors].flatMap((n) => (n.relationships ?? []).map((r) => r.targetId).filter(Boolean)),
  );

  const pcs = g.characters
    .filter((c) => referencedIds.has(c.id))
    .map((c) => ({ value: c.id, label: `${c.name} (${getPlaybook(c.playbook)?.label ?? c.playbook})` }));
  const residentOpts = residents.filter((r) => referencedIds.has(r.id)).map((r) => ({ value: r.id, label: r.name }));
  const neighborOpts = neighbors.filter((n) => referencedIds.has(n.id)).map((n) => ({ value: n.id, label: n.name }));

  const groups: SelectGroup<string>[] = [];
  if (pcs.length > 0) groups.push({ label: 'Player Characters', options: pcs });
  if (residentOpts.length > 0) groups.push({ label: 'Stonetop Residents', options: residentOpts });
  if (neighborOpts.length > 0) groups.push({ label: 'Notable Neighbors', options: neighborOpts });
  return groups;
};
