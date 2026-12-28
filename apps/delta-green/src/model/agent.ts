import { mergeRemote } from '@dice-jar/diff';
import { z } from 'zod';
import { characterSchema, type Character } from './character';
import { followCharacter, freshLive, liveSchema, reconcile, refreshSpent, type Live } from './live';

/** The record of an Agent. `live` is null until the character is complete. */
export interface Agent {
  character: Character;
  live: Live | null;
}
/** What the sheet gets: the creator goes away only when `live` exists. */
export interface Played extends Agent {
  live: Live;
}

/** A complete Agent saved without a sheet gets one here, and HP above 2 opens the injury test again. */
export const withSheet = ({ character, live }: Agent): Agent => {
  const sheet = live ?? followCharacter(null, character, character);
  return { character, live: sheet && refreshSpent(sheet) };
};
export const agentSchema = z.object({ character: characterSchema, live: liveSchema.nullable() }).transform(withSheet);

/** Arrays that the Discord bot also adds to: it checks the skills that fail. */
export const SETS = ['live.checked'];

/**
 * Puts a save of someone else into the open Agent. When this tab has no sheet on the server yet, the other one started from the fresh
 * sheet (the Discord bot does so), so only what changed since then counts. An Agent still in creation takes that sheet whole.
 * An open sheet never goes away: an undo of an import on another device saves an Agent without one.
 */
export function mergeAgents(base: Agent, local: Agent, remote: Agent): Agent {
  const first = !base.live && local.live && remote.live;
  const merged = mergeRemote(first ? { ...base, live: freshLive(local.character) } : base, local, remote, local.live ? SETS : []);
  const live = remote.live ? merged.live : local.live;
  return { ...merged, live: live && refreshSpent(live) };
}

/**
 * The sheet after an undo in the creator. `now` is the Agent before the undo, and `c` its character after it. The sheet of `before` follows
 * the character again. What differs from the sheet that the changes of this tab give came from someone else, and it stays.
 * shortcut: with two changes that both cut a played sheet, the undo of the first leaves the cut, because it looks like a hit. Keep each sheet if that matters.
 */
export function liveBefore({ character, live }: Agent, now: Agent, c: Character): Live | null {
  const mine = followCharacter(live, character, now.character);
  const merged = mergeRemote(mine, now.live, followCharacter(live, character, c));
  return merged && reconcile(merged, c);
}
