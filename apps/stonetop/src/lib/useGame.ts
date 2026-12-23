import { collection, doc, onSnapshot, runTransaction, updateDoc, type FirestoreError } from 'firebase/firestore';
import { useCallback, useMemo, useRef } from 'react';
import { useSub, type Sub } from '@dice-jar/browser';
import { isLocked } from '@dice-jar/supporter';
import { watchDoc, watchNewest } from '@dice-jar/firebase';
import { useLatest } from '@dice-jar/browser';
import { db } from '@/lib/firebase';
import { useSaveStatusOptional } from '@/ui/SaveStatus/SaveStatusContext';
import { useToastOptional } from '@dice-jar/browser';
import { SAVE_ERROR_MESSAGE } from '@dice-jar/browser';
import { GAMES_COLLECTION } from '@/lib/constants';
import { isBoolean, isNumber, isPlainObject, isRecord } from '@/lib/typeGuards';
import { NOTES_CLIENT_ID, NOTES_STALE_MS } from '@/lib/sharedNotes';
import { parseGameSession, parseSteading } from '@/lib/gameParsing';
import {
  FIRESTORE_ERROR_MESSAGES,
  friendlyFirestoreError,
  isFirestoreError,
  mergeById,
  UserFacingError,
  patchCharacterData,
  STEADING_ID_ARRAY_FIELDS,
  stripUndefined,
} from '@/lib/gameMutations';
import { applyStatDeltas, type SheetGuard } from '@/lib/statDeltas';
import * as v2 from '@/lib/gameV2';
import { assembleGame, type Stored } from '@/lib/gameShape';
import type { AdditiveStat, Character, CharacterData, ContentLists, GameSession, LoggedRoll, SteadingData, Threat } from '@/model';

export interface UseGameResult {
  game: GameSession | null;
  loading: boolean;
  error: string | null;
  /** The game has a password this browser has not given: the page asks for it. */
  locked: boolean;
  /** Changes with every restore of a backup, so a page can drop what it kept of the game before. */
  restoreToken: string | undefined;
  updateGameName: (name: string) => Promise<void>;
  updateCharacterName: (characterId: string, name: string) => Promise<void>;
  updateCharacterData: (characterId: string, data: Partial<CharacterData>, onlyMissing?: boolean) => Promise<void>;
  adjustCharacterStats: (characterId: string, deltas: Partial<Record<AdditiveStat, number>>, guard?: SheetGuard) => Promise<void>;
  updateContent: (field: keyof ContentLists, value: string) => Promise<void>;
  updateIWonder: (value: string) => Promise<void>;
  updateSteading: (patch: Partial<SteadingData>) => Promise<void>;
  addCharacter: (character: Character) => Promise<void>;
  removeCharacter: (characterId: string) => Promise<void>;
  reorderCharacters: (characters: Character[]) => Promise<void>;
  logRoll: (roll: LoggedRoll) => Promise<void>;
  addThreat: (threat: Threat) => Promise<void>;
  updateThreat: (threatId: string, transform: (t: Threat) => Threat) => Promise<void>;
  removeThreat: (threatId: string) => Promise<void>;
  updateNotes: (key: string, html: string) => Promise<void>;
  claimNotesLock: (key: string, quiet?: boolean) => Promise<boolean>;
  refreshNotesLock: (key: string) => Promise<void>;
  releaseNotesLock: (key: string, html: string) => Promise<void>;
  replaceGameData: (game: Record<string, unknown>) => Promise<void>;
}

// A game saved without a name fails firestore.rules on every write but a rename: give it the empty name the parser already shows.
// A transaction, so a copy from the offline cache cannot overwrite a name another device has set since; a failure retries on the next open.
const nameMissingGame = (gameRef: ReturnType<typeof doc>) =>
  runTransaction(db, async (tx) => {
    const snap = await tx.get(gameRef);
    if (snap.exists() && typeof snap.data()['name'] !== 'string') tx.update(gameRef, { name: '' });
  }).catch(() => {});

// The line a failed save shows: the one a player can act on if there is one, else the generic one. The debounce hook's toast uses the same strings, so the Toast dedupe collapses the two.
const saveErrorMessage = (error: unknown): string =>
  error instanceof UserFacingError
    ? error.message
    : isFirestoreError(error) && FIRESTORE_ERROR_MESSAGES[error.code]
      ? FIRESTORE_ERROR_MESSAGES[error.code]!
      : SAVE_ERROR_MESSAGE;

const stored = (snap: { docs: { id: string; data: () => unknown }[] }): Stored[] =>
  snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));

// data: the game document, or null when it does not exist.
const subGame: Sub<Record<string, unknown> | null> = (id, ok, bad) => {
  const gameRef = doc(db, GAMES_COLLECTION, id);
  let nameTried = false;
  return watchDoc(
    gameRef,
    (snapshot) => {
      const data = snapshot.exists() ? (snapshot.data() as Record<string, unknown>) : null;
      if (data?.['schemaVersion'] === 2 && typeof data['name'] !== 'string' && !nameTried) {
        nameTried = true; // once per open: a write the rules refuse is not retried on every snapshot
        nameMissingGame(gameRef);
      }
      ok(data);
    },
    bad,
  );
};
// An empty id means the game is missing or not moved yet: nothing to listen to, and a rules refusal on its subcollections must not hide that.
const nothing = () => () => {};

// The steading fields updateSteading merges with the server's copy, so only a save that has one needs a transaction.
const MERGED_STEADING_FIELDS = new Set<string>([...Object.keys(STEADING_ID_ARRAY_FIELDS), 'removedFixedItems']);
const subCharacters: Sub<Stored[]> = (id, ok, bad) =>
  id ? onSnapshot(collection(db, GAMES_COLLECTION, id, 'characters'), (snap) => ok(stored(snap)), bad) : nothing();
// The log keeps every roll; the page listens to the newest 50 only.
const subRolls: Sub<Stored[]> = (id, ok, bad) =>
  id ? watchNewest(collection(db, GAMES_COLLECTION, id, 'rolls'), (rid, data) => ({ id: rid, data }), ok, bad) : nothing();
const subThreats: Sub<Stored[]> = (id, ok, bad) =>
  id ? onSnapshot(collection(db, GAMES_COLLECTION, id, 'threats'), (snap) => ok(stored(snap)), bad) : nothing();

export const useGame = (gameId: string): UseGameResult => {
  const { data: docRaw, error: gameError } = useSub(gameId, subGame);
  // A game keeps its characters, rolls and threats in their own documents (MIGRATION.md).
  const moved = v2.isMoved(docRaw ?? undefined);
  const { data: characterDocs, error: characterError } = useSub(moved ? gameId : '', subCharacters);
  const { data: rollDocs, error: rollError } = useSub(moved ? gameId : '', subRolls);
  const { data: threatDocs, error: threatError } = useSub(moved ? gameId : '', subThreats);
  const failure = gameError ?? characterError ?? rollError ?? threatError;
  const loadError = failure ? friendlyFirestoreError(failure as FirestoreError) : null;

  const gameRef = useMemo(() => doc(db, GAMES_COLLECTION, gameId), [gameId]);

  // Report every persisted write to the app-wide save-status indicator and the
  // error Toast. Held in refs so wrapping a mutation doesn't add the (per-render)
  // context objects to its dependency array — the callbacks stay stable.
  const saveStatus = useSaveStatusOptional();
  const saveStatusRef = useLatest(saveStatus);
  const addToast = useToastOptional()?.addToast;
  const addToastRef = useLatest(addToast);

  // Wraps a write so the indicator shows "Saving…" while it runs and "Saved"
  // once it settles. On failure it surfaces SAVE_ERROR_MESSAGE — every save path
  // funnels through here, so direct callers (radios, checkboxes) fail loud just
  // like debounced fields — then re-throws so callers' own .catch and the
  // debounce hook's retry still run. The shared constant keeps this and the
  // debounce hook on one string, so the Toast dedupe collapses them to one.
  const reportSave = useCallback(
    async (write: () => Promise<void>): Promise<void> => {
      saveStatusRef.current?.reportSaveStart();
      let succeeded = false;
      try {
        await write();
        succeeded = true;
      } catch (error) {
        const message = saveErrorMessage(error);
        addToastRef.current?.(message, 'error');
        throw error;
      } finally {
        saveStatusRef.current?.reportSaveSettled(succeeded);
      }
    },
    [addToastRef, saveStatusRef],
  );

  const { game, loading, parseFailed } = useMemo(() => {
    const waiting = docRaw === undefined || (moved && (characterDocs === undefined || rollDocs === undefined || threatDocs === undefined));
    if (waiting || !docRaw) return { game: null, loading: waiting && !loadError, parseFailed: false };
    // Every game was moved to subcollections (MIGRATION.md); a document still in the old shape is not read, so its characters are never shown as missing.
    if (!moved) return { game: null, loading: false, parseFailed: true };
    try {
      return {
        game: parseGameSession(assembleGame(docRaw, characterDocs ?? [], rollDocs ?? [], threatDocs ?? []), gameId),
        loading: false,
        parseFailed: false,
      };
    } catch {
      return { game: null, loading: false, parseFailed: true };
    }
  }, [docRaw, characterDocs, rollDocs, threatDocs, moved, gameId, loadError]);
  // A parse failure means the stored document is malformed: say so in words a player can use.
  const error = loadError ?? (parseFailed ? "This game's data couldn't be read. Please try again or contact your GM." : null);

  // What a write the server refuses after its save was reported done does: take the "Saved" back and show the error.
  const refused = useCallback(
    (error: unknown) => {
      saveStatusRef.current?.reportSaveRefused();
      addToastRef.current?.(saveErrorMessage(error), 'error');
    },
    [addToastRef, saveStatusRef],
  );

  // Resolves once the write is queued, like editCharacter: offline the server never answers, and the debounce hook would hold every later edit back in memory, where closing the tab loses it.
  const queueGameWrite = useCallback(
    (patch: Record<string, unknown>) => reportSave(async () => void updateDoc(gameRef, patch).catch(refused)),
    [gameRef, reportSave, refused],
  );

  const updateGameName = useCallback((name: string) => queueGameWrite({ name }), [queueGameWrite]);

  const updateContent = useCallback(
    (field: keyof ContentLists, value: string) => queueGameWrite({ [`content.${field}`]: value }),
    [queueGameWrite],
  );

  const updateIWonder = useCallback((value: string) => queueGameWrite({ iWonder: value }), [queueGameWrite]);

  // Changes one character on this tab's local copy, writing only the fields that changed. The save is reported done once it is queued
  // (shortcut: "Saved" then means queued on this device, so offline it is not on the server yet, upgrade: show a separate offline state);
  // a write the server refuses later takes the "Saved" back and shows the error.
  const editCharacter = useCallback(
    (characterId: string, transform: (c: Character) => Character, confirmed = false) =>
      v2.editCharacter(gameId, characterId, transform, refused, confirmed),
    [gameId, refused],
  );

  const partyLoadedRef = useLatest(characterDocs !== undefined);

  const addCharacter = useCallback(
    async (character: Character) => {
      await reportSave(async () => {
        // Whether the id is taken is read from this tab's copy of the party, and an empty copy that has not loaded yet would say it is free.
        if (!partyLoadedRef.current) throw new UserFacingError('This game is still loading. Try again in a moment.');
        await v2.addCharacter(gameId, character, refused);
      });
    },
    [gameId, reportSave, refused, partyLoadedRef],
  );

  const threatsLoadedRef = useLatest(threatDocs !== undefined);

  const addThreat = useCallback(
    async (threat: Threat) => {
      await reportSave(async () => {
        // Whether the id is taken is read from this tab's copy of the threats, and an empty copy that has not loaded yet would say it is free.
        if (!threatsLoadedRef.current) throw new UserFacingError('This game is still loading. Try again in a moment.');
        await v2.addThreat(gameId, threat, refused);
      });
    },
    [gameId, reportSave, refused, threatsLoadedRef],
  );

  const updateThreat = useCallback(
    (threatId: string, transform: (t: Threat) => Threat) => reportSave(() => v2.editThreat(gameId, threatId, transform, refused)),
    [gameId, reportSave, refused],
  );

  const removeThreat = useCallback(
    async (threatId: string) => {
      await reportSave(() => v2.removeThreat(gameId, threatId));
    },
    [gameId, reportSave],
  );

  const removeCharacter = useCallback(
    async (characterId: string) => {
      await reportSave(() => v2.removeCharacter(gameId, characterId));
    },
    [gameId, reportSave],
  );

  const reorderCharacters = useCallback(
    async (characters: Character[]) => {
      const ids = characters.map((c) => c.id);
      await reportSave(() => v2.reorderCharacters(gameId, ids, refused));
    },
    [gameId, reportSave, refused],
  );

  const updateCharacterName = useCallback(
    async (characterId: string, name: string) => {
      await reportSave(() => editCharacter(characterId, (c) => ({ ...c, name })));
    },
    [editCharacter, reportSave],
  );

  const updateCharacterData = useCallback(
    async (characterId: string, data: Partial<CharacterData>, onlyMissing = false) => {
      // Arcana lists id-merge, so they must merge into the server's copy, not a stale cached one. So must defaults (`onlyMissing`),
      // or a sheet opened from a copy that predates another device's save would reset what that save wrote.
      // shortcut: a default is written online only, so a new sheet opened offline shows a save error and is filled when it reopens online, upgrade: queue it if that proves noisy.
      const confirmed = onlyMissing || !!(data.arcanaMinor || data.arcanaMajor || data.customArcana);
      const patch = (c: Character) =>
        patchCharacterData(
          c,
          onlyMissing ? Object.fromEntries(Object.entries(data).filter(([key]) => !c.data?.[key as keyof CharacterData])) : data,
        );
      // Followers merge into the server's copy too, but a follower edit must not be lost offline, so offline it queues on the cached copy.
      // shortcut: two devices that edit different followers while one is offline can undo each other's edit, upgrade: keep a queue of follower changes.
      const queued = () => editCharacter(characterId, patch);
      const followers = () =>
        navigator.onLine
          ? editCharacter(characterId, patch, true).catch((error: { code?: string }) =>
              error.code === 'unavailable' ? queued() : Promise.reject(error),
            )
          : queued();
      await reportSave(() => (!confirmed && data.playbookFeatures?.followers ? followers() : editCharacter(characterId, patch, confirmed)));
    },
    [editCharacter, reportSave],
  );

  // Reads each stat off this tab's local copy (which holds its own unconfirmed writes), not a caller's snapshot, so a rapid check-then-uncheck can't start from a stale number.
  const adjustCharacterStats = useCallback(
    async (characterId: string, deltas: Partial<Record<AdditiveStat, number>>, guard?: SheetGuard) => {
      // A guarded change is a payment (Burn Brightly): the caller's bonus must wait for the server to accept it.
      await reportSave(() => editCharacter(characterId, (c) => ({ ...c, data: applyStatDeltas(c.data ?? {}, deltas, guard) }), !!guard));
    },
    [editCharacter, reportSave],
  );

  const mergedWrites = useRef<Promise<unknown>>(Promise.resolve());
  const updateSteading = useCallback(
    async (patch: Partial<SteadingData>) => {
      const writes = (existing: SteadingData) => {
        const idArrayFields: Record<string, keyof SteadingData> = STEADING_ID_ARRAY_FIELDS;
        // The write-only sentinel keys (paired to an id-array field above) are consumed via
        // patch[idArrayFields[k]] below and never written under their own name — unlike
        // removedFixedItems, which has no paired incoming array and is a real persisted field.
        // restoredFixedItems is write-only too: it is read below, with removedFixedItems.
        const sentinelKeys = new Set<string>([...Object.values(idArrayFields), 'restoredFixedItems']);

        const dotted: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(patch)) {
          if (k === 'improvements' && isRecord(v)) {
            // Only write entries whose value is actually boolean — the patch is
            // cast at the Firestore boundary, so guard against a non-boolean slipping
            // into the dotted write.
            for (const [ik, iv] of Object.entries(v)) {
              if (isBoolean(iv)) dotted[`steading.improvements.${ik}`] = iv;
            }
          } else if (MERGED_STEADING_FIELDS.has(k) && Array.isArray(v)) {
            if (k in idArrayFields) {
              // Id-merge instead of overwriting the whole array, so a concurrent edit to a
              // different entry (e.g. another NPC) survives rather than being reverted by a
              // stale snapshot. Removal uses the explicit removedXIds sentinel.
              const removedIds = patch[idArrayFields[k]!] as string[] | undefined;
              const merged = mergeById(
                existing[k as keyof SteadingData] as { id: string }[] | undefined,
                v as { id: string }[],
                removedIds,
              );
              dotted[`steading.${k}`] = stripUndefined(merged);
            } else {
              // removedFixedItems: union against the freshly-read doc rather than overwrite: the Resources,
              // Fortifications, and Assets sections each hold their own optimistic copy of this
              // one shared field, so a stale copy's write must not drop another section's
              // concurrent removal (or another client's).
              // A label in restoredFixedItems (an Undo) is taken back out of the union.
              // shortcut: a stale tab that still lists the label re-adds it on its next save, upgrade: only if that shows up in practice.
              const restored = new Set(patch.restoredFixedItems);
              const merged = new Set([...(existing.removedFixedItems ?? []), ...(v as string[])]);
              dotted[`steading.${k}`] = [...merged].filter((label) => !restored.has(label));
            }
          } else if (!(k in idArrayFields) && !sentinelKeys.has(k)) {
            dotted[`steading.${k}`] = Array.isArray(v) || isPlainObject(v) ? stripUndefined(v) : v;
          }
        }
        return dotted;
      };
      // Only the merged lists need the server's copy; every other field is its own path, so it queues offline like the game's other text.
      if (!Object.keys(patch).some((k) => MERGED_STEADING_FIELDS.has(k))) return queueGameWrite(writes({}));
      // One at a time, in the order made: an Undo that reached the server before the removal it undoes would be undone by it.
      const run = mergedWrites.current.then(() =>
        reportSave(() =>
          runTransaction(db, async (tx) => {
            const snap = await tx.get(gameRef);
            if (!snap.exists()) throw new Error('Game not found — it may have been deleted.');
            tx.update(gameRef, writes(parseSteading(snap.data()['steading']) ?? {}));
          }),
        ),
      );
      mergedWrites.current = run.catch(() => {}); // a refused write does not hold back the next one
      await run;
    },
    [gameRef, reportSave, queueGameWrite],
  );

  // Append a roll to the shared log: a discrete event, written straight through (not debounced).
  const logRoll = useCallback(
    async (roll: LoggedRoll) => {
      await reportSave(() => v2.logRoll(gameId, roll, refused));
    },
    [gameId, reportSave, refused],
  );

  // Shared notes: a plain save (on blur) plus a typing lock so only one tab edits a given notes key at
  // a time. Every write keys on `notes.<key>` / `notesLocks.<key>`, so notes for different pages never
  // touch each other. Keys are 'gm', 'steading', or a character id (a UUID) — no dots.
  const updateNotes = useCallback(
    async (key: string, html: string) => {
      await reportSave(() => updateDoc(gameRef, { [`notes.${key}`]: html }));
    },
    [gameRef, reportSave],
  );

  // Resolves true if this tab now holds the lock. Transactional so two tabs whose first keystrokes
  // cross can't both win. The staleness check compares the holder's clock to ours — a skew of a few
  // seconds only shortens or lengthens the abandoned-lock window, it can't break a live lock.
  const claimNotesLock = useCallback(
    async (key: string, quiet = false): Promise<boolean> => {
      let claimed = false;
      const claim = () =>
        runTransaction(db, async (tx) => {
          // Reset per attempt — Firestore re-runs the updater when a concurrent write lands.
          claimed = false;
          const snap = await tx.get(gameRef);
          if (!snap.exists()) throw new Error('Game not found — it may have been deleted.');
          const locks = snap.data()['notesLocks'];
          const lock = isPlainObject(locks) ? locks[key] : undefined;
          const heldByOther =
            isPlainObject(lock) && lock['clientId'] !== NOTES_CLIENT_ID && isNumber(lock['at']) && Date.now() - lock['at'] < NOTES_STALE_MS;
          if (heldByOther) return;
          tx.update(gameRef, { [`notesLocks.${key}`]: { clientId: NOTES_CLIENT_ID, at: Date.now() } });
          claimed = true;
        });
      await (quiet ? claim() : reportSave(claim));
      return claimed;
    },
    [gameRef, reportSave],
  );

  // Heartbeat while typing. Deliberately not routed through reportSave: it fires every few seconds and
  // isn't a user-visible save, and a missed beat is harmless (the release write clears the lock anyway).
  const refreshNotesLock = useCallback(
    async (key: string) => {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(gameRef);
        if (!snap.exists()) return;
        const locks = snap.data()['notesLocks'];
        const lock = isPlainObject(locks) ? locks[key] : undefined;
        // Only re-stamp our own lock — never extend (or recreate) one another tab has since taken.
        if (!isPlainObject(lock) || lock['clientId'] !== NOTES_CLIENT_ID) return;
        tx.update(gameRef, { [`notesLocks.${key}.at`]: Date.now() });
      });
    },
    [gameRef],
  );

  // Save the final content and drop the lock in one write, so other tabs see the new text arrive in
  // the same snapshot that re-enables their editor. The content is written even if another tab has
  // since taken over an abandoned lock, so this tab's edit is never silently dropped.
  const releaseNotesLock = useCallback(
    async (key: string, html: string) => {
      await reportSave(() =>
        runTransaction(db, async (tx) => {
          const snap = await tx.get(gameRef);
          if (!snap.exists()) throw new Error('Game not found — it may have been deleted.');
          const locks = snap.data()['notesLocks'];
          const lock = isPlainObject(locks) ? locks[key] : undefined;
          const ours = isPlainObject(lock) && lock['clientId'] === NOTES_CLIENT_ID;
          tx.update(gameRef, {
            [`notes.${key}`]: html,
            ...(ours ? { [`notesLocks.${key}`]: null } : {}),
          });
        }),
      );
    },
    [gameRef, reportSave],
  );

  // Replace the whole game with a validated backup payload (see readImportFile). Deliberately an overwrite, not a merge:
  // restoring a backup has to be able to remove things too. The only caller confirms through a destructive-action dialog
  // and downloads a safety copy of the live game first.
  const replaceGameData = useCallback(
    async (game: Record<string, unknown>) => {
      await reportSave(() => v2.replaceGame(gameId, game));
    },
    [gameId, reportSave],
  );

  return {
    game,
    loading,
    error,
    locked: isLocked(gameError),
    restoreToken: typeof docRaw?.['restoreToken'] === 'string' ? docRaw['restoreToken'] : undefined,
    updateGameName,
    updateCharacterName,
    updateCharacterData,
    adjustCharacterStats,
    updateContent,
    updateIWonder,
    updateSteading,
    addCharacter,
    removeCharacter,
    reorderCharacters,
    logRoll,
    addThreat,
    updateThreat,
    removeThreat,
    updateNotes,
    claimNotesLock,
    refreshNotesLock,
    releaseNotesLock,
    replaceGameData,
  };
};
