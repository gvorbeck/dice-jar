import { runTransaction } from 'firebase/firestore';
import { sheetStore } from '@dice-jar/firebase';
import { isBlank, newCharacter, parseCharacter, summary, type Character } from '@/model/character';
import { db } from './firebase';
import { characterRef, charactersCol } from './games';

// Kept apart from games.ts so the game page only loads the sheet model when a character is created or opened.

const sheets = sheetStore<Character>({ collection: charactersCol, ref: characterRef, parse: parseCharacter, summary });

export const createCharacter = (g: string, c: Character = newCharacter()) => sheets.create(g, c);
export const saveCharacter = sheets.save;
export const loadCharacter = sheets.load;

/**
 * Deletes the character only if what is stored is still blank: a tab that opened it blank may be leaving after another tab filled it in.
 * A sheet that can't be read is left alone.
 * shortcut: a transaction needs the server, so a blank character left while offline stays as a stray card; sweep strays from the game page if they pile up.
 */
export const deleteCharacterIfBlank = (g: string, c: string) =>
  runTransaction(db, async (tx) => {
    const snap = await tx.get(characterRef(g, c));
    if (!snap.exists()) return;
    try {
      if (!isBlank(parseCharacter(snap.data()['character']))) return;
    } catch {
      return;
    }
    tx.delete(snap.ref);
  });
