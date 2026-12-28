import { z } from 'zod';
import { characterSchema, type Character } from './character';
import { followCharacter, liveSchema, refreshSpent, type Live } from './live';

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
export const agentSchema = z.object({ character: characterSchema, live: liveSchema.nullable() }).transform(({ character, live }): Agent => {
  const sheet = live ?? followCharacter(null, character, character);
  return { character, live: sheet && refreshSpent(sheet) };
});
