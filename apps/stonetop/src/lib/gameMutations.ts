import type { FirestoreError } from 'firebase/firestore';
import { INVALID_WRITE_MESSAGE, SAVE_ERROR_MESSAGE } from '@dice-jar/browser';
import { isRecord, isString } from '@/lib/typeGuards';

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

// A FirestoreError carries a string `code`; other throws (network, mock) don't.
const isFirestoreError = (err: unknown): err is FirestoreError => isRecord(err) && isString(err['code']);

// Strip undefined-valued keys (e.g. parsed NPCs' optional fields, or debilities'
// untouched keys from parseDebilities) before writing to Firestore, which rejects
// undefined values outright.
export const stripUndefined = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/** An error whose message is meant for the player, so a save shows it instead of the generic "couldn't save". */
export class UserFacingError extends Error {}

// The line a failed save shows: the one a player can act on if there is one, else the generic one.
export const saveErrorMessage = (error: unknown): string =>
  error instanceof UserFacingError
    ? error.message
    : isFirestoreError(error) && FIRESTORE_ERROR_MESSAGES[error.code]
      ? FIRESTORE_ERROR_MESSAGES[error.code]!
      : SAVE_ERROR_MESSAGE;
