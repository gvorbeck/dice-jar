import type { FirestoreError } from 'firebase/firestore';
import { INVALID_WRITE_MESSAGE, SAVE_ERROR_MESSAGE } from '@dice-jar/browser';
import { isPlainObject, isRecord, isString } from '@/lib/typeGuards';
import type { Character, CharacterData, CustomArcanum } from '@/model';

// Map raw Firestore error codes to messages a player can act on — the raw
// strings (e.g. "Missing or insufficient permissions") are infra noise. Any
// unmapped code falls through to a generic line, so raw text never reaches the UI.
const FIRESTORE_ERROR_MESSAGES: Partial<Record<FirestoreError['code'], string>> = {
  'permission-denied': "You don't have access to this game.",
  unavailable: "Can't reach the server — check your connection and try again.",
  'deadline-exceeded': 'The server took too long to respond — try again.',
  unauthenticated: 'Your session expired — reload the page and try again.',
  // Covers both a write that exceeds Firestore's 1 MiB per-doc ceiling and a malformed value
  // (e.g. an app bug leaving `undefined` in the payload) — Firestore uses the same code for
  // both, and the client can't reliably tell them apart (see INVALID_WRITE_MESSAGE). Without
  // this it fell through to the generic "check your connection" line, which is wrong for either
  // cause and offers no recovery path.
  'invalid-argument': INVALID_WRITE_MESSAGE,
};

export const friendlyFirestoreError = (err: FirestoreError): string =>
  FIRESTORE_ERROR_MESSAGES[err.code] ?? 'Something went wrong loading this game. Please try again.';

// A FirestoreError carries a string `code`; other throws (network, mock) don't.
const isFirestoreError = (err: unknown): err is FirestoreError => isRecord(err) && isString(err['code']);

// Merge an id-keyed array against the freshly-read doc's version so a save only touches the
// entries it names. `incoming` wins for ids it names (edited or added); every other stored entry
// is kept as stored, UNLESS it's named in `removedIds` — the explicit sentinel for intentional
// removal (mirrors deleteFeatureKeys), since omitting an id from `incoming` alone is ambiguous
// between "removed" and "never seen". Stored order is kept, and new ids go on the end, so an edit
// never reshuffles the list.
export const mergeById = <T extends { id: string }>(existing: T[] | undefined, incoming: T[], removedIds?: string[]): T[] => {
  const removed = new Set(removedIds ?? []);
  const incomingById = new Map(incoming.map((e) => [e.id, e]));
  const kept = (existing ?? []).filter((e) => !removed.has(e.id)).map((e) => incomingById.get(e.id) ?? e);
  const keptIds = new Set(kept.map((e) => e.id));
  return [...kept, ...incoming.filter((e) => !keptIds.has(e.id) && !removed.has(e.id))];
};

// The entries of `next` that are new or differ from the same id in `prev` (what this tab last read).
// Send these, not the whole list, to a save that id-merges: the rest of the list is other tabs' to change.
export const changedById = <T extends { id: string }>(prev: T[], next: T[]): T[] => {
  const before = new Map(prev.map((e) => [e.id, JSON.stringify(e)]));
  return next.filter((e) => before.get(e.id) !== JSON.stringify(e));
};

// What a custom-arcana save sends: each new or changed arcanum, carrying only its changed parts, so the
// merge below leaves another tab's edit to a different part alone.
export const changedCustomArcana = (prev: CustomArcanum[], next: CustomArcanum[]): CustomArcanum[] => {
  const before = new Map(prev.map((a) => [a.id, a]));
  return next.flatMap((a) => {
    const old = before.get(a.id);
    if (!old) return [a];
    const parts = changedById(old.parts, a.parts);
    const sameFields = JSON.stringify({ ...a, parts: [] }) === JSON.stringify({ ...old, parts: [] });
    return parts.length === 0 && sameFields ? [] : [{ ...a, parts }];
  });
};

// Merges by arcanum id, then by part id. A part's own list items are not merged.
// shortcut: an edit to an arcanum another device just removed brings it back with only the parts edited, upgrade: only if that shows up in practice.
const mergeCustomArcana = (existing: CustomArcanum[] | undefined, incoming: CustomArcanum[], removedIds?: string[]): CustomArcanum[] => {
  const stored = new Map((existing ?? []).map((a) => [a.id, a]));
  return mergeById(existing, incoming, removedIds).map((a) => {
    const old = stored.get(a.id);
    return old ? { ...a, parts: mergeById(old.parts, a.parts) } : a;
  });
};

// Strip undefined-valued keys (e.g. parsed NPCs' optional fields, or debilities'
// untouched keys from parseDebilities) before writing to Firestore, which rejects
// undefined values outright.
export const stripUndefined = <T>(v: T): T => JSON.parse(JSON.stringify(v));

// steading array fields that are id-merged (not overwritten) against the freshly-read doc,
// each paired with its SteadingData sentinel field for explicit-removal ids.
export const STEADING_ID_ARRAY_FIELDS = {
  residents: 'removedResidentIds',
  neighbors: 'removedNeighborIds',
  places: 'removedPlaceIds',
  gmImprovements: 'removedGmImprovementIds',
} as const;

/** An error whose message is meant for the player, so a save shows it instead of the generic "couldn't save". */
export class UserFacingError extends Error {}

// The line a failed save shows: the one a player can act on if there is one, else the generic one. The debounce hook's toast uses the same strings, so the Toast dedupe collapses the two.
export const saveErrorMessage = (error: unknown): string =>
  error instanceof UserFacingError
    ? error.message
    : isFirestoreError(error) && FIRESTORE_ERROR_MESSAGES[error.code]
      ? FIRESTORE_ERROR_MESSAGES[error.code]!
      : SAVE_ERROR_MESSAGE;

// Applies a partial CharacterData save to the freshly-read character, so a stale save only touches what it names.
export const patchCharacterData = (c: Character, data: Partial<CharacterData>): Character => {
  // Shallow-merge plain-object fields so a concurrent save to a sibling key can't be clobbered; arrays are id-merged below.
  const next = { ...c.data, ...data };
  for (const key of Object.keys(data) as (keyof CharacterData)[]) {
    const incoming = data[key];
    const existing = c.data?.[key];
    if (isPlainObject(incoming) && isPlainObject(existing)) {
      (next as Record<string, unknown>)[key] = { ...existing, ...incoming };
    }
  }
  // Omitting a playbookFeatures key merges as "unchanged"; deletion needs the explicit deleteFeatureKeys sentinel.
  if (data.deleteFeatureKeys?.length && next.playbookFeatures) {
    next.playbookFeatures = { ...next.playbookFeatures };
    for (const key of data.deleteFeatureKeys) delete next.playbookFeatures[key];
  }
  delete next.deleteFeatureKeys;
  // Followers id-merge like arcana. One saved before followers had ids is replaced: the save that edits it carries it.
  const followers = data.playbookFeatures?.followers;
  if (followers) {
    const stored = c.data?.playbookFeatures?.followers?.filter((f) => f.id);
    const merged = mergeById(stored, followers, data.removedFollowerIds);
    // The order of this tab, so an Undo returns a follower to its place. A follower it does not know stays last.
    const order = data.followerOrder;
    const at = (id: string) => (order!.indexOf(id) + 1 || order!.length + 1) - 1;
    next.playbookFeatures = { ...next.playbookFeatures, followers: order ? [...merged].sort((a, b) => at(a.id!) - at(b.id!)) : merged };
  }
  delete next.removedFollowerIds;
  delete next.followerOrder;
  // Arcana entries id-merge so a concurrent edit to another entry survives; removal uses the removedArcana*Ids sentinels.
  if (data.arcanaMinor) next.arcanaMinor = mergeById(c.data?.arcanaMinor, data.arcanaMinor, data.removedArcanaMinorIds);
  if (data.arcanaMajor) next.arcanaMajor = mergeById(c.data?.arcanaMajor, data.arcanaMajor, data.removedArcanaMajorIds);
  if (data.customArcana) next.customArcana = mergeCustomArcana(c.data?.customArcana, data.customArcana, data.removedCustomArcanaIds);
  delete next.removedCustomArcanaIds;
  delete next.removedArcanaMinorIds;
  delete next.removedArcanaMajorIds;
  return { ...c, data: next };
};
