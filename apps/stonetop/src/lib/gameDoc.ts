// What the steading and the GM playbook share: each is a part of the game document.
import { getDoc, type DocumentData, type DocumentReference } from 'firebase/firestore';
import { DamagedSheet } from '@dice-jar/firebase';
import { nameMissingGame } from './gameV2';
import { SCHEMA_VERSION } from './schemaVersion';

/** The game document, or null when there is no such game. */
export const readGame = async (ref: DocumentReference): Promise<DocumentData | null> => {
  const stored = (await getDoc(ref)).data();
  if (!stored) return null;
  if (stored['schemaVersion'] !== SCHEMA_VERSION) throw new DamagedSheet();
  if (typeof stored['name'] !== 'string') void nameMissingGame(ref.id); // the rules refuse other saves until it has one
  return stored;
};

/** A part of the game document is made and deleted with its game. */
export const withGame = {
  create: () => Promise.reject(new Error('It is made with its game')),
  deleteIfBlank: () => Promise.resolve(),
};
