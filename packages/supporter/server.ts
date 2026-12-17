// Shared by every app's premium Functions. Functions don't bundle @dice-jar packages, so they import this file by relative path,
// and it imports only other relative files. firebase-functions is installed only in each app's functions/, so the app passes in its SDK parts and its documents.
import { isGameId } from '../game-id/index';

const POLAR_API = 'https://api.polar.sh/v1';
const POLAR_ORG = 'f954a6ba-962e-441c-b0b5-9799cd6c170e';

/** Where the premium Functions run, and where the browser calls them: the region with the Functions image cleanup policy (docs/firebase-project.md, step 4). */
export const REGION = 'us-east1';

// Polar keys for a subscription have no end date, so a game holds a one-day lease, and the page asks `refresh` when it runs out.
const LEASE_MS = 24 * 60 * 60 * 1000;

/** A refusal the player should read. The Function sends it as an HttpsError with the same code. */
class SupporterError extends Error {
  constructor(
    readonly code: 'invalid-argument' | 'not-found' | 'already-exists' | 'unavailable',
    message: string,
  ) {
    super(message);
  }
}

// The parts of the Admin SDK used here, so this file needs no firebase-admin import.
interface Doc {
  get(): Promise<{ exists: boolean; data(): { [field: string]: unknown } | undefined }>;
  create(data: { gameId: string }): Promise<unknown>;
  update(data: { supporterUntil: unknown }): Promise<unknown>;
  delete(): Promise<unknown>;
}
type Held = { get(): Promise<{ docs: { id: string }[] }> };
/** The parts of an Admin SDK transaction used here. */
interface Tx {
  get(doc: Doc): Promise<{ data(): { [field: string]: unknown } | undefined }>;
  get(query: Held): Promise<{ docs: { id: string }[] }>;
  update(doc: Doc, data: { supporterUntil: unknown }): unknown;
}
interface Paths {
  game: (gameId: string) => Doc;
  /** unlocks/{Polar key ID} → { gameId }. The key ID stays the same when the supporter rotates the code in Polar. */
  unlock: (keyId: string) => Doc;
  unlocks: { where(field: 'gameId', op: '==', value: string): { limit(n: 1): Held } };
  /** db.runTransaction */
  transaction: <T>(fn: (t: Tx) => Promise<T>) => Promise<T>;
  /** FieldValue.delete() */
  deleteField: unknown;
}
/** What the browser sends. */
type Input = { gameId?: unknown; key?: unknown } | undefined;

/** The Polar key ID, while the subscription behind the key is active. */
async function polar(token: string, path: string, body?: object): Promise<string | undefined> {
  const res = await fetch(`${POLAR_API}/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    ...(body && { body: JSON.stringify(body) }),
  });
  if (res.status === 404) return undefined; // unknown, disabled or revoked
  if (res.status >= 500 || res.status === 429)
    throw new SupporterError('unavailable', 'The payment service did not answer. Try again in a minute.');
  if (!res.ok) throw new Error(`Polar answered ${res.status}`); // a bad token or request: the Function logs it, and the player sees "internal"
  const key = (await res.json()) as { id: string; status: string };
  return key.status === 'granted' ? key.id : undefined;
}

// The owner code's unlock IDs start with this. Polar key IDs are UUIDs, so they never do.
const OWNER_PREFIX = 'owner-';
// Web Crypto, not node:crypto: the game pages import REGION from this file, and a browser has no node:crypto.
const sha256 = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
// A short secret could be guessed through the Functions, so one under 20 characters turns the owner code off.
// Hashes of equal length, compared byte by byte to the end, so the time taken tells nothing about the code.
// The secret is trimmed as the typed code is: a secret stored with a trailing newline must still match.
const isOwner = async (key: string, owner: string) => {
  if (owner.trim().length < 20) return false;
  const [a, b] = await Promise.all([sha256(key), sha256(owner.trim())]);
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]!), 0) === 0;
};
// The ID carries a hash of the secret, so a new OWNER_CODE ends premium for every game on the old one at its next refresh.
const ownerKeyId = async (gameId: string, owner: string) =>
  `${OWNER_PREFIX}${[...(await sha256(owner.trim())).subarray(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('')}-${gameId}`;

/** The three Functions' bodies. Each returns the game's new `supporterUntil`, or null when premium is off. */
function supporterStore(paths: Paths) {
  const gameOf = async (input: Input) => {
    const id = input?.gameId;
    if (typeof id !== 'string' || !isGameId(id)) throw new SupporterError('invalid-argument', 'Bad game ID.');
    const game = paths.game(id);
    if (!(await game.get()).exists) throw new SupporterError('not-found', 'No such game.');
    return { id, game };
  };
  const keyIdOf = async (input: Input, gameId: string, token: string, owner: string) => {
    const key = typeof input?.key === 'string' ? input.key.trim() : '';
    if (!key || key.length > 200) throw new SupporterError('invalid-argument', 'Type the code from your Polar email.');
    if (await isOwner(key, owner)) return ownerKeyId(gameId, owner); // the owner's own code: premium with no subscription, on as many games as the owner likes
    const keyId = await polar(token, 'license-keys/validate', { key, organization_id: POLAR_ORG });
    if (!keyId) throw new SupporterError('not-found', 'That code is not valid, or its subscription has ended.');
    return keyId;
  };
  const lease = async (game: Doc) => {
    const until = Date.now() + LEASE_MS;
    await game.update({ supporterUntil: until });
    return { until };
  };
  const end = async (game: Doc) => {
    await game.update({ supporterUntil: paths.deleteField });
    return { until: null };
  };
  const held = (gameId: string) => paths.unlocks.where('gameId', '==', gameId).limit(1);
  const unlockOf = async (gameId: string) => (await held(gameId).get()).docs[0]?.id;
  const granted = async (token: string, owner: string, keyId: string, gameId: string) =>
    keyId.startsWith(OWNER_PREFIX) ? keyId === (await ownerKeyId(gameId, owner)) : !!(await polar(token, `license-keys/${keyId}`));

  return {
    activate: async (input: Input, token: string, owner: string) => {
      const { id, game } = await gameOf(input);
      const keyId = await keyIdOf(input, id, token, owner);
      // shortcut: two different codes activated on one game in the same instant can both hold it; add a transaction if that is ever seen.
      const held = await unlockOf(id);
      if (held && held !== keyId) {
        if (await granted(token, owner, held, id))
          throw new SupporterError('already-exists', 'This game already has premium. Revoke that code first.');
        await paths.unlock(held).delete(); // its subscription ended, and Polar no longer validates it, so revoke can't remove it
      }
      const unlock = paths.unlock(keyId);
      // `create` fails when the code already has an unlock, so two games can't take one code at once.
      await unlock.create({ gameId: id }).catch(async (e: unknown) => {
        const taken = (await unlock.get()).data();
        if (!taken) throw e;
        if (taken['gameId'] !== id)
          throw new SupporterError('already-exists', 'That code is in use on another game. Revoke it there first.');
      });
      return lease(game);
    },
    revoke: async (input: Input, token: string, owner: string) => {
      const { id, game } = await gameOf(input);
      const unlock = paths.unlock(await keyIdOf(input, id, token, owner));
      if ((await unlock.get()).data()?.['gameId'] !== id) throw new SupporterError('not-found', 'That code is not in use on this game.');
      await unlock.delete();
      return end(game);
    },
    // The unlock stays when the subscription ends: if Polar grants the same key again, the key still belongs to this game.
    refresh: async (input: Input, token: string, owner: string) => {
      const { id, game } = await gameOf(input);
      const keyId = await unlockOf(id);
      const active = !!keyId && (await granted(token, owner, keyId, id));
      // An activate or revoke can finish while Polar answers. The write goes through only while the game still holds the same code.
      return paths.transaction(async (t) => {
        if ((await t.get(held(id))).docs[0]?.id !== keyId) {
          const until = (await t.get(game)).data()?.['supporterUntil'];
          return { until: typeof until === 'number' ? until : null };
        }
        const until = active ? Date.now() + LEASE_MS : null;
        t.update(game, { supporterUntil: until ?? paths.deleteField });
        return { until };
      });
    },
  };
}

type Body = (input: Input, token: string, owner: string) => Promise<{ until: number | null }>;
interface Sdk<Fn, Secret extends { value(): string }> {
  onCall: (
    options: { region: string; enforceAppCheck: boolean; secrets: Secret[]; maxInstances: number },
    handler: (req: { data: Input }) => Promise<{ until: number | null }>,
  ) => Fn;
  HttpsError: new (code: SupporterError['code'], message: string) => Error;
  /** defineSecret('POLAR_TOKEN') */
  token: Secret;
  /** defineSecret('OWNER_CODE'): the owner's code, which turns premium on for any game with no subscription. */
  owner: Secret;
}

/** The app's premium Functions, to export as they are. The app passes in `onCall`, `HttpsError`, its Polar token, its owner code and its documents. */
export function supporterFunctions<Fn, Secret extends { value(): string }>(sdk: Sdk<Fn, Secret>, paths: Paths) {
  const store = supporterStore(paths);
  const callable = (body: Body) =>
    sdk.onCall({ region: REGION, enforceAppCheck: true, secrets: [sdk.token, sdk.owner], maxInstances: 5 }, async (req) => {
      try {
        return await body(req.data, sdk.token.value(), sdk.owner.value());
      } catch (e) {
        throw e instanceof SupporterError ? new sdk.HttpsError(e.code, e.message) : e;
      }
    });
  return {
    /** Turns premium on for a game with a Polar code. */
    supporterActivate: callable(store.activate),
    /** Turns premium off for a game and frees the code. Needs the code. */
    supporterRevoke: callable(store.revoke),
    /** Called by the page when the game's lease has run out: renews it while the subscription is active. */
    supporterRefresh: callable(store.refresh),
  };
}
