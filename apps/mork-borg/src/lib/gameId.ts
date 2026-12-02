import { newGameId } from '@dice-jar/game-id';
import { NAMES } from '@/rules/data/tables';

// IDs read like "karg-wemut-7f3k2a": two names from the book's table (p. 2) and six random characters. Names a URL can't hold as they are (Börda, Aerg-Tval) are left out.
const WORDS = NAMES.flat()
  .map((n) => n.toLowerCase())
  .filter((n) => /^[a-z]+$/.test(n));
export const makeGameId = () => newGameId(WORDS);

/** localStorage key of the games this browser opened. */
export const RECENT_GAMES = 'mb.games';
