import { sheetStore } from '@dice-jar/firebase';
import { isBlank, newCharacter, parseCharacter, summary, type Character } from '@/model/character';
import { characterRef, charactersCol } from './games';

const sheets = sheetStore<Character>({ collection: charactersCol, ref: characterRef, parse: parseCharacter, summary, field: 'character' });

export const createCharacter = (g: string, c: Character = newCharacter()) => sheets.create(g, c);
export const saveCharacter = sheets.save;
export const loadCharacter = sheets.load;
export const watchCharacter = sheets.watch;

export const deleteCharacterIfBlank = (g: string, c: string) => sheets.deleteIfBlank(g, c, isBlank);
