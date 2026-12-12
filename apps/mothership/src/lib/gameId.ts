import { newGameId } from '@dice-jar/game-id';
import { SKILLS } from '@/rules/data/skills';

// IDs read like "zoology-firearms-7f3k2a": two skills and six random characters.
const WORDS = SKILLS.map((s) => s.name.toLowerCase().replace(/[^a-z]+/g, '-'));
export const makeGameId = () => newGameId(WORDS);

/** localStorage key of the crews this browser opened. */
export const RECENT_GAMES = 'ms.games';
