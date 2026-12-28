import { collection, deleteDoc, doc, type DocumentData } from 'firebase/firestore';
import { useSub } from '@dice-jar/browser';
import { gameStore, watchAll } from '@dice-jar/firebase';
import { gameUrl } from '@dice-jar/game-id';
import { db } from './firebase';
import { game } from '@/game';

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

// The summary fields a ship document keeps beside its manifest, for the same reason.
export interface ShipCard {
  id: string;
  name: string;
  type: string;
  jump: number;
  shipClass: number;
  megadamage: number;
}
const toShipCard = (id: string, d: DocumentData): ShipCard => ({
  id,
  name: d['name'] ?? '',
  type: d['type'] ?? '',
  jump: d['jump'] ?? 0,
  shipClass: d['shipClass'] ?? 0,
  megadamage: d['megadamage'] ?? 0,
});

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
  toCard,
  app: game.site.name,
});
export const { createGame, deleteCharacter, logRoll, exportGame, addCharacters, olderRolls } = store;

/** data: the game, with its premium date, or null when it does not exist. */
export const useGame = (g: string) => useSub(g, store.subGame);
export const useCharacters = (g: string) => useSub(g, store.subCharacters);
export const useRolls = (g: string) => useSub(g, store.subRolls);

const subShips = (g: string, ok: (v: ShipCard[]) => void, bad: (e: Error) => void) => watchAll(shipsCol(g), toShipCard, ok, bad);
export const useShips = (g: string) => useSub(g, subShips);
/** A ship's manifest page, beside characterUrl. */
export const shipUrl = (g: string, s: string) => `${gameUrl(g)}/s/${s}`;
export const deleteShip = (g: string, s: string) => deleteDoc(shipRef(g, s));
