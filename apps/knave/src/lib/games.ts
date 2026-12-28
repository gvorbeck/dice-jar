import { collection, doc, type DocumentData } from 'firebase/firestore';
import { useSub } from '@dice-jar/browser';
import { gameStore } from '@dice-jar/firebase';
import { db } from './firebase';
import { game } from '@/game';

// The summary fields a character document keeps beside its sheet, so the game page lists characters without reading sheets.
export interface CharacterCard {
  id: string;
  name: string;
  careers: string;
  level: number;
  hp: number;
  hpMax: number;
}
const toCard = (id: string, d: DocumentData): CharacterCard => ({
  id,
  name: d['name'] ?? '',
  careers: d['careers'] ?? '',
  level: d['level'] ?? 1,
  hp: d['hp'] ?? 0,
  hpMax: d['hpMax'] ?? 0,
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
  app: game.site.name,
});
export const { createGame, deleteCharacter, logRoll, exportGame, addCharacters, olderRolls } = store;

/** data: the game, with its premium date, or null when it does not exist. */
export const useGame = (g: string) => useSub(g, store.subGame);
export const useCharacters = (g: string) => useSub(g, store.subCharacters);
export const useRolls = (g: string) => useSub(g, store.subRolls);
