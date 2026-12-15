import { sheetStore } from '@dice-jar/firebase';
import { parseShip, summary, type Ship } from '@/model/ship';
import { shipRef, shipsCol } from './games';

// Kept apart from games.ts so the game page only loads the manifest model when a ship is added or opened.

const sheets = sheetStore<Ship>({ collection: shipsCol, ref: shipRef, parse: parseShip, summary, field: 'ship' });

export const createShip = (g: string, s: Ship) => sheets.create(g, s);
export const saveShip = sheets.save;
export const loadShip = sheets.load;
