import { readBackup, sheetStore } from '@dice-jar/firebase';
import { isBlank, newCharacter, parseCharacter, summary, type Character } from '@/model/character';
import { characterRef, charactersCol } from './games';
import { game } from '@/game';

// Kept apart from games.ts so the game page only loads the sheet model when a character is created or opened.

const sheets = sheetStore<Character>({ collection: charactersCol, ref: characterRef, parse: parseCharacter, summary, field: 'character' });

export const createCharacter = (g: string, c: Character = newCharacter()) => sheets.create(g, c);
export const saveCharacter = sheets.save;
export const loadCharacter = sheets.load;
export const watchCharacter = sheets.watch;

/** The character documents in a backup file, made again from their sheets. Throws for a file this app cannot read. */
export const readBackupFile = (raw: unknown, gameId: string) => readBackup(raw, game.site.name, gameId).map(sheets.fromBackup);

export const deleteCharacterIfBlank = (g: string, c: string) => sheets.deleteIfBlank(g, c, isBlank);
