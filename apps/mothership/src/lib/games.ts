import type { DocumentData } from 'firebase/firestore';
import { useSub } from '@dice-jar/browser';
import { gameStore } from '@dice-jar/firebase';
import { db } from './firebase';

// The layout is in gameStore. A character document keeps these card fields beside the sheet, for the game page.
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

const store = gameStore(db, toCard);
export const { characterRef, charactersCol, createGame, deleteCharacter, logRoll } = store;

/** data: whether the game exists. */
export const useGameExists = (g: string) => useSub(g, store.subGame);
export const useCharacters = (g: string) => useSub(g, store.subCharacters);
export const useRolls = (g: string) => useSub(g, store.subRolls);
