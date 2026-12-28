import { DamagedSheet, readBackup, sheetStore } from '@dice-jar/firebase';
import type { Paths } from '@dice-jar/app';
import { mergeAgents, SETS, withSheet, type Agent } from '@/model/agent';
import { newCharacter, parseCharacter, type Character } from '@/model/character';
import { characterFrom } from '@/model/greenagent';
import { advanceSkills, parseLive, type Live } from '@/model/live';
import { summary } from '@/model/summary';
import { agentRef, agentsCol } from './games';
import { SITE } from './site';

// Kept apart from games.ts so the game page only loads the sheet model (and its rules) when an agent is created or opened.

/** An Agent as its document holds it. `live` is null until the character is complete. */
const readAgent = (raw: unknown): Agent => {
  const { character, live } = raw as Record<string, unknown>;
  return { character: parseCharacter(character), live: live ? parseLive(live) : null };
};

/**
 * The shared store, with the sheet that a complete Agent always has. The store keeps the Agent as the server has it, so the first
 * save sends a sheet that the page made whole.
 * shortcut: if the Discord bot or another device writes the first sheet in the same second, the last write wins (`mergeAgents` takes in
 * one that arrives first). A transaction would close it, but not offline.
 */
export const agentStore = (at: Paths) => {
  const sheets = sheetStore<Agent>({ ...at, parse: readAgent, summary, sets: SETS, merge: mergeAgents });
  return {
    ...sheets,
    load: async (g: string, id: string) => {
      const agent = await sheets.load(g, id);
      return agent && withSheet(agent);
    },
  };
};
export const agents = agentStore({ collection: agentsCol, ref: agentRef });

export const createAgent = (g: string, character: Character = newCharacter(), live: Live | null = null) =>
  agents.create(g, { character, live });

/**
 * A game backup, an exported Agent or a Green Agent file → the Agent documents to add, with the IDs of this game's own backup (see readBackup).
 * Throws for anything else, or a backup with no Agents.
 */
export function readImport(raw: unknown, gameId: string) {
  const r = raw as { agents?: unknown; characters?: unknown; gameId?: unknown } | null;
  // agents: a backup made before the shared format, which every app now writes (exportGame). Its IDs follow readBackup's rule.
  const old = Array.isArray(r?.agents) ? (r.agents as Record<string, unknown>[]) : null;
  const list = old
    ? r?.gameId === gameId
      ? old
      : old.map(({ id: _id, ...a }) => a)
    : r?.characters
      ? readBackup(raw, SITE.name, gameId)
      : null;
  if (!list) return [{ id: undefined, data: agents.fromBackup({ character: characterFrom(raw), live: null }).data }];
  if (!list.length) throw new Error('no agents in file');
  return list.map((a) => agents.fromBackup(a));
}

/**
 * End of session for every agent in the game (p. 28): each checked skill gains 1D4. Returns the gains of agents that had any,
 * and the agents that failed to load or save; those keep their checks, so running it again is safe.
 */
export async function advanceAll(g: string, ids: string[]) {
  const gains: Record<string, [string, number][]> = {},
    failed: string[] = [];
  await Promise.all(
    ids.map(async (id) => {
      try {
        const a = await agents.load(g, id).catch((e) => {
          if (e instanceof DamagedSheet) return null;
          throw e;
        });
        if (!a?.live?.checked.length) return;
        const r = advanceSkills(a.character, a.live);
        // shortcut: awaited, so offline the button stays busy until the writes reach the server; fine while the Handler runs it online.
        await agents.save(g, id, { ...a, live: r.live }); // a diff: checks added from Discord meanwhile survive
        gains[id] = r.gains;
      } catch {
        failed.push(id);
      }
    }),
  );
  return { gains, failed };
}
