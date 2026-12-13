import { addDoc, collection, doc, getDocs, onSnapshot, orderBy, query, serverTimestamp, type DocumentData } from 'firebase/firestore';
import { useSub, type Sub } from '@dice-jar/browser';
import { gameStore, toRoll } from '@dice-jar/firebase';
import { agentLabel } from '@/model/names';
import { db } from './firebase';
import { agentPath, agentsPath, gamePath, pendingSanPath, rollsPath } from './paths';
import type { RollEntry, TestEntry } from '@/rules/outcome';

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

/** A roll-log entry (a d% test, or plain dice / HP lost from the Discord bot; see rules/outcome.ts). agentId is '' when no Agent was claimed. */
type Entry = RollEntry & { agentId: string };
export type RollDoc = Entry & { id: string; createdAt: number };

export interface AgentCard {
  id: string;
  /** What to call the agent: codename, else name. */ label: string;
  name: string;
  codename: string;
  profession: string;
  vitals: { hp: number; wp: number; san: number } | null;
  character: unknown;
  live: unknown;
}
const toAgent = (id: string, d: DocumentData): AgentCard => ({
  id,
  label: agentLabel(d['codename'], d['name']),
  name: d['name'] ?? '',
  codename: d['codename'] ?? '',
  profession: d['profession'] ?? '',
  vitals: d['live'] ? { hp: d['live'].hp, wp: d['live'].wp, san: d['live'].san } : null,
  character: d['character'],
  live: d['live'], // raw: HandlerPanels parses them
});

const store = gameStore<AgentCard, Entry>({
  game: (g) => doc(db, gamePath(g)),
  characters: agentsCol,
  character: agentRef,
  rolls: rollsCol,
  toCard: toAgent,
});
/** Rejects with Error('taken') when the ID is in use. */
export const createGame = store.createGame;
export const deleteAgent = store.deleteCharacter;
/** The live sheet only logs d% tests; dice and damage entries come from the Discord bot. Server time, so devices with wrong clocks still log in order. */
export const logRoll = (g: string, r: Omit<TestEntry, 'kind'> & { agentId: string }) =>
  addDoc(rollsCol(g), { ...r, createdAt: serverTimestamp() });

/**
 * The whole game as plain data, for a backup file: every Agent (sheet and live play) and the full roll log, oldest first.
 * shortcut: reads every roll, fine at table size; page it or leave the rolls out if logs grow past a few thousand.
 */
export async function exportGame(g: string) {
  const [agents, rolls] = await Promise.all([getDocs(agentsCol(g)), getDocs(query(rollsCol(g), orderBy('createdAt')))]);
  return {
    app: 'yourcodena.me',
    gameId: g,
    exportedAt: Date.now(),
    agents: agents.docs.map((d) => ({ id: d.id, ...d.data() })),
    rolls: rolls.docs.map((d) => toRoll<Entry>(d.id, d.data({ serverTimestamps: 'estimate' }))),
  };
}

/** A SAN loss the Discord bot is holding until its player chooses (project onto a Bond or take it). */
export interface HeldSan {
  amount: number;
  kind: string;
}
const subHeld: Sub<Record<string, HeldSan>> = (g, ok, bad) =>
  onSnapshot(collection(db, pendingSanPath(g)), (s) => ok(Object.fromEntries(s.docs.map((d) => [d.id, d.data() as HeldSan]))), bad);

/** data: whether the game exists. */
export const useGameExists = (g: string) => useSub(g, store.subGame);
export const useAgents = (g: string) => useSub(g, store.subCharacters);
export const useRolls = (g: string) => useSub(g, store.subRolls);
/** data: held SAN losses by Agent ID. */
export const useHeldSan = (g: string) => useSub(g, subHeld);
