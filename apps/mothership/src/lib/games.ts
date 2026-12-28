import { collection, deleteDoc, doc } from 'firebase/firestore';
import { useSub } from '@dice-jar/browser';
import { gameStore } from '@dice-jar/firebase';
import { db } from './firebase';
import { game } from '@/game';

// The app owns its Firestore paths (rules in firestore.rules): games/{id}, with characters, ships and rolls beneath it.
export const charactersCol = (g: string) => collection(db, `games/${g}/characters`);
export const characterRef = (g: string, c: string) => doc(db, `games/${g}/characters/${c}`);
export const shipsCol = (g: string) => collection(db, `games/${g}/ships`);
export const shipRef = (g: string, s: string) => doc(db, `games/${g}/ships/${s}`);

const store = gameStore({
  game: (g) => doc(db, `games/${g}`),
  characters: charactersCol,
  character: characterRef,
  rolls: (g) => collection(db, `games/${g}/rolls`),
  toCard: (id) => id,
  app: game.site.name,
});
export const { createGame, deleteCharacter, logRoll } = store;

/** data: the game, with its premium date, or null when it does not exist. */
export const useGame = (g: string) => useSub(g, store.subGame);
export const useRolls = (g: string) => useSub(g, store.subRolls);
export const deleteShip = (g: string, s: string) => deleteDoc(shipRef(g, s));
