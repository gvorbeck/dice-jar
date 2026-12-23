import { doc, getDoc, onSnapshot, setDoc, type Unsubscribe } from 'firebase/firestore';
import { newCharacter, parseCharacter, type Character } from '@/model/character';
import { characterFrom } from '@/model/greenagent';
import { advanceSkills, parseLive, type Live } from '@/model/live';
import { professionOf } from '@/rules';
import { diffPaths } from '@dice-jar/diff';
import { DamagedSheet, backupId, createSaver, deleteIfBlank, readBackup } from '@dice-jar/firebase';
import { agentRef, agentsCol } from './games';
import { SITE } from './site';

// Kept apart from games.ts so the game page only loads the sheet model (and its rules) when an agent is created or opened.

/** Denormalized for the game page's list, so it never has to parse a whole sheet. */
const summary = (c: Character) => ({
  name: c.details.name.trim(),
  codename: c.details.codename.trim(),
  profession: professionOf(c)?.name ?? '',
});

// shortcut: the write is not awaited (the promise only settles once the server acknowledges it, which never happens offline). The agent page
// reads it back from the local cache; a write the rules reject shows up there as "no such agent". Add a toast if that proves confusing.
export const createAgent = (g: string, c: Character = newCharacter(), live: Live | null = null) => {
  const ref = doc(agentsCol(g));
  setDoc(ref, agentDoc(c, live)).catch(console.error);
  return ref.id;
};

const agentDoc = (c: Character, live: Live | null) => {
  const now = Date.now();
  return { ...summary(c), character: c, live, createdAt: now, updatedAt: now };
};

/** Nothing chosen or written yet: a new, untouched sheet with no live sheet. An agent left like this is deleted, so the game keeps no card nobody made. */
export const isBlankAgent = (c: Character, live: Live | null) => live == null && !diffPaths(newCharacter(), c).length;

/** Deletes the agent only if the stored one is still blank (see deleteIfBlank). */
export const deleteAgentIfBlank = (g: string, a: string) =>
  deleteIfBlank(agentRef(g, a), (d) => isBlankAgent(parseCharacter(d['character']), d['live']));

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
  if (!list) return [{ id: undefined, data: agentDoc(characterFrom(raw), null) }];
  if (!list.length) throw new Error('no agents in file');
  return list.map((a) => ({ id: backupId(a), data: agentDoc(parseCharacter(a['character']), a['live'] ? parseLive(a['live']) : null) }));
}

/** What this tab last read or wrote, per agent field. */
const saver = createSaver();
const slot = (g: string, a: string, field: string) => `${g}/${a}/${field}`;

// Arrays in `live` that other writers also add to (the Discord bot checks failed skills): saved and merged as additions and removals, not replaced.
export const LIVE_SETS = ['checked'];

// shortcut: with no live sheet on the server yet, the first one is written whole, so if the Discord bot or another device writes
// one in the same second, the last write wins (watchLive merges any that arrive first). A transaction would close it, but not offline.
const saveField = (g: string, a: string, field: 'character' | 'live', value: unknown, extra: Record<string, unknown> = {}) =>
  saver.save(agentRef(g, a), slot(g, a, field), value, {
    prefix: [field],
    extra: { updatedAt: Date.now(), ...extra },
    ...(field === 'live' && { sets: LIVE_SETS }),
  });

/**
 * Calls `onRemote(remote, base)` whenever the agent's `live` on the server differs from what this tab last read or
 * wrote: someone else saved it (Discord damage, a skill checked from Discord, another device). The caller merges.
 * Own writes still in flight are skipped; their echo merges harmlessly because those leaves are local changes too.
 * `base` is null when this tab has no live sheet on the server yet: the remote one is someone else's first (the Discord bot
 * starts one from the fresh sheet), and remembering it makes this tab's next save send only its own changes, not a whole sheet.
 */
export function watchLive(g: string, a: string, onRemote: (remote: Live, base: Live | null) => void): Unsubscribe {
  const k = slot(g, a, 'live');
  return onSnapshot(
    agentRef(g, a),
    (snap) => {
      const base = saver.base(k) as Live | null | undefined;
      if (snap.metadata.hasPendingWrites || !snap.exists() || base === undefined) return; // not loaded yet
      let remote: Live;
      try {
        remote = parseLive(snap.get('live'));
      } catch {
        return;
      } // missing or unreadable: keep what's on screen
      if (base && !diffPaths(base, remote).length) return; // nothing new (key order doesn't matter)
      saver.read(k, remote);
      onRemote(remote, base);
    },
    () => {},
  ); // offline or denied: the page keeps working from its own state
}

export const saveCharacter = (g: string, a: string, c: Character) => saveField(g, a, 'character', c, summary(c));
export const saveLive = (g: string, a: string, live: Live) => saveField(g, a, 'live', live);

/** One read, not a subscription: the open page is the source of truth while editing, so a snapshot echo can't clobber typing. */
export const loadAgent = async (g: string, a: string): Promise<{ c: Character; live: Live | null } | null> => {
  const snap = await getDoc(agentRef(g, a));
  if (!snap.exists()) return null;
  const d = snap.data();
  let c: Character, live: Live | null;
  try {
    c = parseCharacter(d['character']);
    live = d['live'] ? parseLive(d['live']) : null;
  } catch {
    throw new DamagedSheet();
  }
  saver.read(slot(g, a, 'character'), c);
  saver.read(slot(g, a, 'live'), live);
  return { c, live };
};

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
        const a = await loadAgent(g, id).catch((e) => {
          if (e instanceof DamagedSheet) return null;
          throw e;
        });
        if (!a?.live?.checked.length) return;
        const r = advanceSkills(a.c, a.live);
        // shortcut: awaited, so offline the button stays busy until the writes reach the server; fine while the Handler runs it online.
        await saveLive(g, id, r.live); // a diff: checks added from Discord meanwhile survive
        gains[id] = r.gains;
      } catch {
        failed.push(id);
      }
    }),
  );
  return { gains, failed };
}
