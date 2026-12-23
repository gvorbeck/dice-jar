/** A uniform integer in [0, n). Draws at or above the largest multiple of n are redrawn, so no result is more likely than another. */
export const randomInt = (n: number) => {
  const limit = 2 ** 32 - (2 ** 32 % n),
    buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0]! >= limit);
  return buf[0]! % n;
};

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const randomChars = (n: number) => Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

/** Like `kestrel-lantern-7f3k2a`: two words from the app's list and 6 random characters, ~40 bits. An unlisted link, not a secret (the rules deny listing games). */
export const newGameId = (words: readonly string[]) => {
  const word = () => words[randomInt(words.length)]!.toLowerCase();
  return `${word()}-${word()}-${randomChars(6)}`;
};

/** The longest game ID: the Open box (slugifyGameId, isOpenableId) and the Functions (isGameId) hold to it; the rules do not check it. */
export const MAX_ID = 100;
const GAME_ID = new RegExp(`^[a-z0-9-]{1,${MAX_ID}}$`);
/** Server-side check (Functions): any ID an app could have made, older short ones included. */
export const isGameId = (s: string) => GAME_ID.test(s);

export const gameUrl = (g: string) => `/g/${g}`;
export const characterUrl = (g: string, c: string) => `${gameUrl(g)}/c/${c}`;

/** What an Open box accepts: lowercase letters, digits and single dashes, so an ID is always a safe URL segment. */
export const slugifyGameId = (raw: string) =>
  raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_ID)
    .replace(/^-+|-+$/g, '');

/** The shortest game ID an app creates or opens. */
export const MIN_GAME_ID = 3;

/** An ID an app would create or open: already in slug form (so at most MAX_ID long) and at least MIN_GAME_ID long. */
export const isOpenableId = (id: string) => id.length >= MIN_GAME_ID && slugifyGameId(id) === id;

/** A player's own ID for a new game, like `goblins-k3f9`: a name alone is easy to guess, and the ID is what keeps a game private. */
export const withRandomEnding = (id: string) => `${id.slice(0, MAX_ID - 5).replace(/-+$/, '')}-${randomChars(4)}`;
