import { collection, doc, onSnapshot } from 'firebase/firestore';
import { useSub, type Sub } from '@dice-jar/browser';
import { gameStore } from '@dice-jar/firebase';
import { db } from './firebase';
import { SITE } from './site';
import { agentPath, agentsPath, gamePath, pendingSanPath, rollsPath } from './paths';
import type { TestEntry } from '@/rules/outcome';

/*
 * Firestore layout (rules in firestore.rules):
 *   games/{gameId}                  { createdAt, schemaVersion }       immutable
 *   games/{gameId}/agents/{agentId} { name, codename, profession,      summary fields for the game page
 *                                     character, live | null,          the sheet itself (model/character, model/live)
 *                                     createdAt, updatedAt }
 *   games/{gameId}/rolls/{rollId}   { agentId, agentName, label, chance, penalty, roll, outcome, createdAt }   append-only
 * Anything new at game level (NPCs, session notes) becomes another sibling subcollection.
 */
export const agentsCol = (g: string) => collection(db, agentsPath(g));
export const agentRef = (g: string, a: string) => doc(db, agentPath(g, a));
const rollsCol = (g: string) => collection(db, rollsPath(g));

const store = gameStore<null, TestEntry & { agentId: string }>({
  game: (g) => doc(db, gamePath(g)),
  characters: agentsCol,
  character: agentRef,
  rolls: rollsCol,
  toCard: () => null,
  app: SITE.name,
});
/** Rejects with Error('taken') when the ID is in use. */
export const createGame = store.createGame;
/** The live sheet only logs d% tests; dice and damage entries come from the Discord bot. */
export const logRoll: (g: string, r: Omit<TestEntry, 'kind'> & { agentId: string }) => Promise<unknown> = store.logRoll;

/** A SAN loss the Discord bot is holding until its player chooses (project onto a Bond or take it). */
export interface HeldSan {
  amount: number;
  kind: string;
}
const subHeld: Sub<Record<string, HeldSan>> = (g, ok, bad) =>
  onSnapshot(collection(db, pendingSanPath(g)), (s) => ok(Object.fromEntries(s.docs.map((d) => [d.id, d.data() as HeldSan]))), bad);

/** data: held SAN losses by Agent ID. */
export const useHeldSan = (g: string) => useSub(g, subHeld);
