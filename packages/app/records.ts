import { createContext, use } from 'react';
import type { DocumentData } from 'firebase/firestore';
import type { RollDoc } from '@dice-jar/firebase';

export interface Stored {
  id: string;
  data: DocumentData;
}
// shortcut: the test page gives the records; step 4c makes this one `watchAll` (or `watchDoc` for `single`) on the game of the link.
export const RecordsContext = createContext<Record<string, Stored[]>>({});

/** The other records of this game, live and as stored. undefined: not loaded yet. `path` is the path of the record. */
export const useRecords = (path: string): Stored[] | undefined => use(RecordsContext)[path];

export const RollsContext = createContext<readonly RollDoc[] | undefined>(undefined);

/** The newest rolls of this game, live, newest first. undefined: not loaded yet. */
export const useRolls = (): readonly RollDoc[] | undefined => use(RollsContext);
