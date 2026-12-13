import { collection, doc, type DocumentData } from 'firebase/firestore';
import { useSub } from '@dice-jar/browser';
import { gameStore } from '@dice-jar/firebase';
import { db } from './firebase';

// The summary fields a character document keeps beside its sheet, so the game page lists characters without reading sheets.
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

// The app owns its Firestore paths (rules in firestore.rules): games/{id}, with characters and rolls beneath it.
export const charactersCol = (g: string) => collection(db, `games/${g}/characters`);
export const characterRef = (g: string, c: string) => doc(db, `games/${g}/characters/${c}`);

const store = gameStore({
  game: (g) => doc(db, `games/${g}`),
  characters: charactersCol,
  character: characterRef,
  rolls: (g) => collection(db, `games/${g}/rolls`),
  toCard,
});
export const { createGame, deleteCharacter, logRoll } = store;

/** data: whether the game exists. */
export const useGameExists = (g: string) => useSub(g, store.subGame);
export const useCharacters = (g: string) => useSub(g, store.subCharacters);
export const useRolls = (g: string) => useSub(g, store.subRolls);
