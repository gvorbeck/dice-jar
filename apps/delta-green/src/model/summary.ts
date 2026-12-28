import { diffPaths } from '@dice-jar/diff';
import { professionOf } from '@/rules';
import type { Agent } from './agent';
import { newCharacter } from './character';

/** Beside the record in its document, for the list of the Game page, so that page never reads a whole sheet. */
export const summary = ({ character: c }: Agent) => ({
  name: c.details.name.trim(),
  codename: c.details.codename.trim(),
  profession: professionOf(c)?.name ?? '',
});

/** Nothing chosen or written yet. An Agent left like this is deleted, so the game keeps no card that nobody made. */
export const isBlankAgent = ({ character, live }: Agent) => live === null && !diffPaths(newCharacter(), character).length;
