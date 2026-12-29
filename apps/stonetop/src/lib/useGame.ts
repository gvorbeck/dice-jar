import { collection, doc, onSnapshot, type FirestoreError } from 'firebase/firestore';
import { useCallback, useMemo } from 'react';
import { useSub, type Sub } from '@dice-jar/browser';
import { isLocked } from '@dice-jar/supporter';
import { watchDoc, watchNewest } from '@dice-jar/firebase';
import { useLatest } from '@dice-jar/browser';
import { db } from '@/lib/firebase';
import { useSaveStatusOptional } from '@/ui/SaveStatus/SaveStatusContext';
import { useToastOptional } from '@dice-jar/browser';
import { GAMES_COLLECTION } from '@/lib/constants';
import * as notes from '@/lib/notes';
import { parseGameSession } from '@/lib/gameParsing';
import { friendlyFirestoreError, saveErrorMessage, patchCharacterData } from '@/lib/gameMutations';
import { applyStatDeltas, type SheetGuard } from '@/lib/statDeltas';
import * as v2 from '@/lib/gameV2';
import { assembleGame, type Stored } from '@/lib/gameShape';
import type { AdditiveStat, Character, CharacterData, GameSession, LoggedRoll } from '@/model';

export interface UseGameResult {
  game: GameSession | null;
  loading: boolean;
  error: string | null;
  /** The game has a password this browser has not given: the page asks for it. */
  locked: boolean;
  updateCharacterName: (characterId: string, name: string) => Promise<void>;
  updateCharacterData: (characterId: string, data: Partial<CharacterData>, onlyMissing?: boolean) => Promise<void>;
  adjustCharacterStats: (characterId: string, deltas: Partial<Record<AdditiveStat, number>>, guard?: SheetGuard) => Promise<void>;
  logRoll: (roll: LoggedRoll) => Promise<void>;
  updateNotes: (key: string, html: string) => Promise<void>;
  claimNotesLock: (key: string, quiet?: boolean) => Promise<boolean>;
  refreshNotesLock: (key: string) => Promise<void>;
  releaseNotesLock: (key: string, html: string) => Promise<void>;
}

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
        void v2.nameMissingGame(id);
      }
      ok(data);
    },
    bad,
  );
};
// An empty id means the game is missing or not moved yet: nothing to listen to, and a rules refusal on its subcollections must not hide that.
const nothing = () => () => {};

const subCharacters: Sub<Stored[]> = (id, ok, bad) =>
  id ? onSnapshot(collection(db, GAMES_COLLECTION, id, 'characters'), (snap) => ok(stored(snap)), bad) : nothing();
// The log keeps every roll; the page listens to the newest 50 only.
const subRolls: Sub<Stored[]> = (id, ok, bad) =>
  id ? watchNewest(collection(db, GAMES_COLLECTION, id, 'rolls'), (rid, data) => ({ id: rid, data }), ok, bad) : nothing();

export const useGame = (gameId: string): UseGameResult => {
  const { data: docRaw, error: gameError } = useSub(gameId, subGame);
  // A game keeps its characters and rolls in their own documents (MIGRATION.md). The threats are for the GM playbook only (gmStore.ts).
  const moved = v2.isMoved(docRaw ?? undefined);
  const { data: characterDocs, error: characterError } = useSub(moved ? gameId : '', subCharacters);
  const { data: rollDocs, error: rollError } = useSub(moved ? gameId : '', subRolls);
  const failure = gameError ?? characterError ?? rollError;
  const loadError = failure ? friendlyFirestoreError(failure as FirestoreError) : null;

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
    const waiting = docRaw === undefined || (moved && (characterDocs === undefined || rollDocs === undefined));
    if (waiting || !docRaw) return { game: null, loading: waiting && !loadError, parseFailed: false };
    // Every game was moved to subcollections (MIGRATION.md); a document still in the old shape is not read, so its characters are never shown as missing.
    if (!moved) return { game: null, loading: false, parseFailed: true };
    try {
      return {
        game: parseGameSession(assembleGame(docRaw, characterDocs ?? [], rollDocs ?? [], []), gameId),
        loading: false,
        parseFailed: false,
      };
    } catch {
      return { game: null, loading: false, parseFailed: true };
    }
  }, [docRaw, characterDocs, rollDocs, moved, gameId, loadError]);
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

  // Changes one character on this tab's local copy, writing only the fields that changed. The save is reported done once it is queued
  // (shortcut: "Saved" then means queued on this device, so offline it is not on the server yet, upgrade: show a separate offline state);
  // a write the server refuses later takes the "Saved" back and shows the error.
  const editCharacter = useCallback(
    (characterId: string, transform: (c: Character) => Character, confirmed = false) =>
      v2.editCharacter(gameId, characterId, transform, refused, confirmed),
    [gameId, refused],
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

  // Append a roll to the shared log: a discrete event, written straight through (not debounced).
  const logRoll = useCallback(
    async (roll: LoggedRoll) => {
      await reportSave(() => v2.logRoll(gameId, roll, refused));
    },
    [gameId, reportSave, refused],
  );

  // Shared notes: the writes are in lib/notes.ts. Keys are 'gm', 'steading', or a character id.
  const updateNotes = useCallback(
    (key: string, html: string) => reportSave(() => notes.saveNotes(gameId, key, html)),
    [gameId, reportSave],
  );
  const claimNotesLock = useCallback(
    async (key: string, quiet = false): Promise<boolean> => {
      let claimed = false;
      const claim = async () => {
        claimed = await notes.claimNotes(gameId, key);
      };
      await (quiet ? claim() : reportSave(claim));
      return claimed;
    },
    [gameId, reportSave],
  );
  // Not routed through reportSave: a missed beat is harmless, because the release write clears the lock anyway.
  const refreshNotesLock = useCallback((key: string) => notes.refreshNotes(gameId, key), [gameId]);
  const releaseNotesLock = useCallback(
    (key: string, html: string) => reportSave(() => notes.releaseNotes(gameId, key, html)),
    [gameId, reportSave],
  );

  return {
    game,
    loading,
    error,
    locked: isLocked(gameError),
    updateCharacterName,
    updateCharacterData,
    adjustCharacterStats,
    logRoll,
    updateNotes,
    claimNotesLock,
    refreshNotesLock,
    releaseNotesLock,
  };
};
