import type { SectionProps } from '@dice-jar/app';
import type { PlaybookFeatures } from '@/model';
import type { Sheet } from './character';

/** Hearthfire stores a set of marks as `{ id: true }`. */
export const onIds = (marks: Record<string, boolean> | undefined) => Object.keys(marks ?? {}).filter((id) => marks![id]);
/** Makes `ids` the marked ones. Touches no mark that stays as it is. */
export const toggle = (marks: Record<string, boolean>, ids: readonly string[]) => {
  for (const id of new Set([...onIds(marks), ...ids])) marks[id] = ids.includes(id);
};

/** A change of the fields that only some playbooks and inserts have. */
export const editFeatures = (up: SectionProps<Sheet>['up']) => (change: (f: PlaybookFeatures) => void) =>
  up((c) => change((c.data.playbookFeatures ??= {})));

/** Changes the shown part of a list, for `Items`. The rest stays, also when a filter hides it. */
export const editPart = <T>(list: readonly T[], shown: readonly T[], change: (part: T[]) => T[]): T[] => [
  ...list.filter((x) => !shown.includes(x)),
  ...change([...shown]),
];

/** For a list that holds each ID once: Undo does not put a row back that the player added again. */
export const editUnique = <T extends { id: string }>(list: readonly T[] = [], change: (list: T[]) => T[]): T[] =>
  change([...list]).filter((x) => list.includes(x) || !list.some((o) => o.id === x.id));
