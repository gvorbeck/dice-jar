import { doc } from 'firebase/firestore';
import { createOnce, newGame } from '@dice-jar/firebase';
import { db } from './firebase';

/** Rejects with Error('taken') when the ID is in use. */
export const createGame = (id: string) => createOnce(doc(db, `games/${id}`), newGame());
