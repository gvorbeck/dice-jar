import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, type DocumentData } from 'firebase/firestore';
import { useSub, type Sub } from '@dice-jar/browser';
import { createOnce, watchDoc, watchNewest } from '@dice-jar/firebase';
import { db } from './firebase';
import { characterPath, charactersPath, gamePath, rollsPath } from './paths';

/*
 * Firestore layout (rules in firestore.rules):
 *   games/{gameId}                        { createdAt, schemaVersion }                 immutable
 *   games/{gameId}/characters/{id}        { name, className, health, healthMax,        summary fields for the crew page
 *                                           stress, wounds, woundsMax,
 *                                           character,                                 the sheet itself (model/character)
 *                                           createdAt, updatedAt }
 *   games/{gameId}/rolls/{id}             { characterId, characterName, label, detail, total, createdAt }   append-only
 * Anything new at game level becomes another sibling subcollection.
 */
export const SCHEMA_VERSION = 1;

export const gameRef = (g: string) => doc(db, gamePath(g));
export const charactersCol = (g: string) => collection(db, charactersPath(g));
export const characterRef = (g: string, c: string) => doc(db, characterPath(g, c));
export const deleteCharacter = (g: string, c: string) => deleteDoc(characterRef(g, c));
const rollsCol = (g: string) => collection(db, rollsPath(g));

/** Rejects with Error('taken') when the ID is in use. */
export const createGame = (id: string) => createOnce(gameRef(id), { createdAt: Date.now(), schemaVersion: SCHEMA_VERSION });

export interface Roll {
  characterId: string;
  characterName: string;
  label: string;
  /** The log line, so the crew sees how the total came about: "FEAR SAVE 71 VS 45. FAILURE. STRESS +1." */ detail: string;
  total: number;
}
export type RollDoc = Roll & { id: string; createdAt: number };
/** Server time, so devices with wrong clocks still log in order. A long label or breakdown (free dice can be 500 characters) is cut to what the rules allow. */
export const logRoll = (g: string, r: Roll) =>
  addDoc(rollsCol(g), { ...r, label: r.label.slice(0, 120), detail: r.detail.slice(0, 1000), createdAt: serverTimestamp() });

export interface CharacterCard {
  id: string;
  name: string;
  className: string;
  health: number;
  healthMax: number;
  stress: number;
  wounds: number;
  woundsMax: number;
}
const toCard = (id: string, d: DocumentData): CharacterCard => ({
  id,
  name: d['name'] ?? '',
  className: d['className'] ?? '',
  health: d['health'] ?? 0,
  healthMax: d['healthMax'] ?? 0,
  stress: d['stress'] ?? 2,
  wounds: d['wounds'] ?? 0,
  woundsMax: d['woundsMax'] ?? 2,
});
const toRoll = (id: string, d: DocumentData) => ({ ...d, id, createdAt: d['createdAt'].toMillis() }) as RollDoc;

const subGame: Sub<boolean> = (g, ok, bad) => watchDoc(gameRef(g), (s) => ok(s.exists()), bad);
const subCharacters: Sub<CharacterCard[]> = (g, ok, bad) =>
  onSnapshot(query(charactersCol(g), orderBy('createdAt')), (s) => ok(s.docs.map((d) => toCard(d.id, d.data()))), bad);
const subRolls: Sub<RollDoc[]> = (g, ok, bad) => watchNewest(rollsCol(g), toRoll, ok, bad);

/** data: whether the game exists. */
export const useGameExists = (g: string) => useSub(g, subGame);
export const useCharacters = (g: string) => useSub(g, subCharacters);
export const useRolls = (g: string) => useSub(g, subRolls);
