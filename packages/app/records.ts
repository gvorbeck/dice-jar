import { createContext, use } from 'react';
import type { DocumentData } from 'firebase/firestore';
import type { RollDoc } from '@dice-jar/firebase';

/** A reason that a store does not make a record. The player reads the message. */
export class Refusal extends Error {}

export interface Stored {
  id: string;
  data: DocumentData;
}
/** The live lists of a game, by the path of the record. No data and no error: not loaded yet. */
export type Lists = Record<string, { data?: Stored[]; error?: Error }>;

export const RecordsContext = createContext<Lists>({});

/**
 * The other records of this game, live and as stored. undefined: not loaded yet. `path` is the path of the record. The Game page and
 * the page of a `single` record have them, and so does a record with `lists`.
 */
export const useRecords = (path: string): Stored[] | undefined => use(RecordsContext)[path]?.data;

export const GameDocContext = createContext<DocumentData | undefined>(undefined);

/** The document of this game, live and as stored: check a value before use. undefined: not loaded yet, which only a record page sees. */
export const useGameDoc = (): DocumentData | undefined => use(GameDocContext);

export const RollsContext = createContext<readonly RollDoc[] | undefined>(undefined);

/** The newest rolls of this game, live, newest first. undefined: not loaded yet. */
export const useRolls = (): readonly RollDoc[] | undefined => use(RollsContext);
