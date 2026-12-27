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
type Code =
  | 'invalid-argument'
  | 'not-found'
  | 'already-exists'
  | 'unavailable'
  | 'unauthenticated'
  | 'permission-denied'
  | 'failed-precondition'
  | 'resource-exhausted';
class SupporterError extends Error {
  constructor(
    readonly code: Code,
    message: string,
  ) {
    super(message);
  }
}

// The parts of the Admin SDK used here, so this file needs no firebase-admin import.
interface Doc {
  get(): Promise<{ exists: boolean; data(): { [field: string]: unknown } | undefined }>;
  create(data: { gameId: string }): Promise<unknown>;
  update(data: { [field: string]: unknown }): Promise<unknown>;
  set(data: { [field: string]: unknown }): Promise<unknown>;
  delete(): Promise<unknown>;
}
type Held = { get(): Promise<{ docs: { id: string }[] }> };
/** The parts of an Admin SDK transaction used here. */
interface Tx {
  get(doc: Doc): Promise<{ data(): { [field: string]: unknown } | undefined }>;
  get(query: Held): Promise<{ docs: { id: string }[] }>;
  update(doc: Doc, data: { [field: string]: unknown }): unknown;
}
interface Paths {
  game: (gameId: string) => Doc;
  /** unlocks/{Polar key ID} → { gameId }. The key ID stays the same when the supporter rotates the code in Polar. */
  unlock: (keyId: string) => Doc;
  unlocks: { where(field: 'gameId', op: '==', value: string): { limit(n: 1): Held } };
  /** locks/{gameId} → { salt, hash, failures, failedSince }: the password of a locked game. No browser reads it. */
  lock: (gameId: string) => Doc;
  /** games/{gameId}/members/{uid}: a browser's anonymous sign-in that gave the password. The rules let only these into a locked game. */
  member: (gameId: string, uid: string) => Doc;
  members: (gameId: string) => { get(): Promise<{ docs: { id: string; ref: { delete(): Promise<unknown> } }[] }> };
  /** db.runTransaction */
  transaction: <T>(fn: (t: Tx) => Promise<T>) => Promise<T>;
  /** FieldValue.delete() */
  deleteField: unknown;
}
/** The documents a game password needs, for an app with or without premium. */
type LockPaths = Pick<Paths, 'game' | 'lock' | 'member' | 'members' | 'transaction' | 'deleteField'>;
/** What the browser sends. */
type Input = { gameId?: unknown; key?: unknown; password?: unknown } | undefined;
/** A call: what the browser sends, and its anonymous sign-in, if any. */
type Req = { data: Input; auth?: { uid: string } };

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
// A password is stretched with PBKDF2 (Web Crypto, as above) and a random salt, so a stolen locks/{gameId} is slow to guess from.
const PBKDF2_ROUNDS = 100_000;
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const hashOf = async (password: string, salt: string) => {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: PBKDF2_ROUNDS },
    key,
    256,
  );
  return hex(new Uint8Array(bits));
};
// Equal-length hex strings, compared to the end, so the time taken tells nothing about the hash.
const sameHash = (a: string, b: string) =>
  a.length === b.length && [...a].reduce((diff, c, i) => diff | (c.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0;
// 10 wrong passwords in 15 minutes stop the tries on a game until the 15 minutes end.
const MAX_TRIES = 10;
const TRY_WINDOW_MS = 15 * 60 * 1000;

/** Whether `password` opens the game whose locks/{gameId} this is. A wrong one counts against the limit. */
export async function checkPassword(lock: Doc, password: string, transaction: Paths['transaction']): Promise<'ok' | 'wrong' | 'limit'> {
  // The try is counted before the slow hash, so a burst of guesses cannot all pass the limit.
  // shortcut: a check holds one of the 10 places while it hashes, so right passwords at the same moment near the limit can be refused; an
  // immediate retry works.
  const tried = await transaction(async (t) => {
    const stored = (await t.get(lock)).data() ?? {};
    const now = Date.now();
    const fresh = now - Number(stored['failedSince'] ?? 0) >= TRY_WINDOW_MS;
    const failures = fresh ? 0 : Number(stored['failures'] ?? 0);
    if (failures >= MAX_TRIES) return 'limit';
    const { salt, hash } = stored;
    if (typeof salt !== 'string' || typeof hash !== 'string') return 'wrong'; // the lock is gone
    const since = failures ? Number(stored['failedSince']) : now;
    t.update(lock, { failures: failures + 1, failedSince: since });
    return { salt, hash, since };
  });
  if (typeof tried === 'string') return tried;
  if (!sameHash(await hashOf(password, tried.salt), tried.hash)) return 'wrong';
  // A right password is not a failure: its try comes off, unless the password or the 15 minutes changed meanwhile.
  await transaction(async (t) => {
    const stored = (await t.get(lock)).data();
    if (stored?.['salt'] === tried.salt && stored['failedSince'] === tried.since)
      t.update(lock, { failures: Number(stored['failures']) - 1 });
  }).catch(() => {}); // the password is right: one try stays counted
  return 'ok';
}

// The ID carries a hash of the secret, so a new OWNER_CODE ends premium for every game on the old one at its next refresh.
const ownerKeyId = async (gameId: string, owner: string) => `${OWNER_PREFIX}${hex((await sha256(owner.trim())).subarray(0, 8))}-${gameId}`;

const gameReader = (paths: Pick<Paths, 'game'>) => async (input: Input) => {
  const id = input?.gameId;
  if (typeof id !== 'string' || !isGameId(id)) throw new SupporterError('invalid-argument', 'Bad game ID.');
  const game = paths.game(id);
  const snap = await game.get();
  if (!snap.exists) throw new SupporterError('not-found', 'No such game.');
  return { id, game, data: snap.data() ?? {} };
};

/** Who may set a password, and who may reset a forgotten one. Each throws for a refusal. */
interface LockRules {
  mayLock: (game: { [field: string]: unknown }) => void;
  mayReset: (input: Input, gameId: string, token: string, owner: string) => Promise<void>;
}

/** The password Functions' bodies. They return whether the game is locked. */
function lockStore(paths: LockPaths, rules: LockRules) {
  const gameOf = gameReader(paths);
  const uidOf = (req: Req) => {
    if (!req.auth?.uid) throw new SupporterError('unauthenticated', 'Could not sign in. Reload the page and try again.');
    return req.auth.uid;
  };
  const passwordOf = (input: Input) => (typeof input?.password === 'string' ? input.password : '');
  const checkLength = (password: string) => {
    if (password.length < 8 || password.length > 200) throw new SupporterError('invalid-argument', 'A password needs 8 to 200 characters.');
    // Discord drops them from what /dg link sends.
    if (password !== password.trim()) throw new SupporterError('invalid-argument', 'A password cannot start or end with a space.');
  };
  const clearMembers = async (gameId: string, keep?: string) => {
    await Promise.all((await paths.members(gameId).get()).docs.filter((d) => d.id !== keep).map((d) => d.ref.delete()));
  };
  // A new password sends every member out but the caller, so an old password holder is out too. The new password goes in first, so the
  // old one cannot let anyone back in, and the caller stays a member throughout, so its open page is never refused.
  const setPassword = async (gameId: string, game: Doc, uid: string, password: string) => {
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    await paths.lock(gameId).set({ salt, hash: await hashOf(password, salt), failures: 0, failedSince: 0 });
    await paths.member(gameId, uid).set({ at: Date.now() });
    await clearMembers(gameId, uid);
    await game.update({ locked: true });
    return { locked: true };
  };
  const open = async (gameId: string, game: Doc) => {
    await game.update({ locked: paths.deleteField });
    await Promise.all([paths.lock(gameId).delete(), clearMembers(gameId)]);
    return { locked: false };
  };
  return {
    open,
    /** Sets, changes or (with an empty password) removes a premium game's password. Only a browser that can enter the game may. */
    lock: async (req: Req) => {
      const uid = uidOf(req);
      const { id, game, data } = await gameOf(req.data);
      if (data['locked'] && !(await paths.member(id, uid).get()).exists)
        throw new SupporterError('permission-denied', 'Only a player in this game can change its password.');
      const password = passwordOf(req.data);
      if (!password) return open(id, game);
      rules.mayLock(data);
      checkLength(password);
      return setPassword(id, game, uid, password);
    },
    /** Lets the caller's browser into a locked game when the password matches. */
    unlock: async (req: Req) => {
      const uid = uidOf(req);
      const { id, data } = await gameOf(req.data);
      if (!data['locked']) return { locked: false };
      const result = await checkPassword(paths.lock(id), passwordOf(req.data), paths.transaction);
      if (result === 'limit') throw new SupporterError('resource-exhausted', 'Too many wrong passwords. Try again in 15 minutes.');
      if (result === 'wrong') throw new SupporterError('permission-denied', 'That password is wrong.');
      await paths.member(id, uid).set({ at: Date.now() });
      return { locked: true };
    },
    /** Sets a new password: the way back in after a forgotten one. */
    reset: async (req: Req, token: string, owner: string) => {
      const uid = uidOf(req);
      const { id, game } = await gameOf(req.data);
      await rules.mayReset(req.data, id, token, owner);
      const password = passwordOf(req.data);
      checkLength(password);
      return setPassword(id, game, uid, password);
    },
  };
}

/** The premium Functions' bodies. They return the game's new `supporterUntil`, or null when premium is off. */
function supporterStore(paths: Paths) {
  const gameOf = gameReader(paths);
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

  const locks = lockStore(paths, {
    mayLock: (data) => {
      const until = data['supporterUntil'];
      if (typeof until !== 'number' || until <= Date.now())
        throw new SupporterError('failed-precondition', 'Only a premium game can have a password.');
    },
    // With the supporter code (or the owner code) that holds the game's premium.
    mayReset: async (input, gameId, token, owner) => {
      const keyId = await keyIdOf(input, gameId, token, owner);
      if ((await paths.unlock(keyId).get()).data()?.['gameId'] !== gameId)
        throw new SupporterError('permission-denied', "That code does not hold this game's premium.");
    },
  });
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
      const { id, game, data } = await gameOf(input);
      const unlock = paths.unlock(await keyIdOf(input, id, token, owner));
      if ((await unlock.get()).data()?.['gameId'] !== id) throw new SupporterError('not-found', 'That code is not in use on this game.');
      await unlock.delete();
      if (data['locked']) await locks.open(id, game);
      return end(game);
    },
    // The unlock stays when the subscription ends: if Polar grants the same key again, the key still belongs to this game.
    refresh: async (input: Input, token: string, owner: string) => {
      const { id, game, data } = await gameOf(input);
      const keyId = await unlockOf(id);
      const active = !!keyId && (await granted(token, owner, keyId, id));
      // An activate or revoke can finish while Polar answers. The write goes through only while the game still holds the same code.
      const result = await paths.transaction(async (t) => {
        if ((await t.get(held(id))).docs[0]?.id !== keyId) {
          const until = (await t.get(game)).data()?.['supporterUntil'];
          return { until: typeof until === 'number' ? until : null };
        }
        const until = active ? Date.now() + LEASE_MS : null;
        t.update(game, { supporterUntil: until ?? paths.deleteField });
        return { until };
      });
      // A password is premium: when premium ends, the game opens again.
      if (result.until === null && data['locked']) await locks.open(id, game);
      return result;
    },
    lock: locks.lock,
    unlock: locks.unlock,
    reset: locks.reset,
  };
}

/** For server code that finds a game's lease run out: asks Polar again, as the page does. Returns the new end, or null. */
export const refreshPremium = async (paths: Paths, gameId: string, token: string, owner: string) =>
  (await supporterStore(paths).refresh({ gameId }, token, owner)).until;

type Body = (req: Req, token: string, owner: string) => Promise<object>;
/** What a password-only app passes in. */
interface LockSdk<Fn, Secret extends { value(): string }> {
  onCall: (
    options: { region: string; enforceAppCheck: boolean; secrets: Secret[]; maxInstances: number },
    handler: (req: Req) => Promise<object>,
  ) => Fn;
  HttpsError: new (code: SupporterError['code'], message: string) => Error;
  /** defineSecret('OWNER_CODE'): the owner's code, which turns premium on for any game with no subscription. */
  owner: Secret;
}
interface Sdk<Fn, Secret extends { value(): string }> extends LockSdk<Fn, Secret> {
  /** defineSecret('POLAR_TOKEN') */
  token: Secret;
}

const callableIn =
  <Fn, Secret extends { value(): string }>(sdk: LockSdk<Fn, Secret> & { token?: Secret }) =>
  (body: Body) =>
    sdk.onCall(
      { region: REGION, enforceAppCheck: true, secrets: sdk.token ? [sdk.token, sdk.owner] : [sdk.owner], maxInstances: 5 },
      async (req) => {
        try {
          return await body(req, sdk.token?.value() ?? '', sdk.owner.value());
        } catch (e) {
          throw e instanceof SupporterError ? new sdk.HttpsError(e.code, e.message) : e;
        }
      },
    );

/** The password Functions of an app with no premium: any game may have a password, and only the owner code resets a forgotten one. */
export function lockFunctions<Fn, Secret extends { value(): string }>(sdk: LockSdk<Fn, Secret>, paths: LockPaths) {
  const store = lockStore(paths, {
    mayLock: () => {},
    mayReset: async (input, _gameId, _token, owner) => {
      const key = typeof input?.key === 'string' ? input.key.trim() : '';
      if (!(await isOwner(key, owner))) throw new SupporterError('permission-denied', 'That code is wrong.');
    },
  });
  const callable = callableIn(sdk);
  return { gameLock: callable(store.lock), gameUnlock: callable(store.unlock), gameLockReset: callable(store.reset) };
}

/** The app's premium Functions, to export as they are. The app passes in `onCall`, `HttpsError`, its Polar token, its owner code and its documents. */
export function supporterFunctions<Fn, Secret extends { value(): string }>(sdk: Sdk<Fn, Secret>, paths: Paths) {
  const store = supporterStore(paths);
  const callable = callableIn(sdk);
  return {
    /** Turns premium on for a game with a Polar code. */
    supporterActivate: callable((req, token, owner) => store.activate(req.data, token, owner)),
    /** Turns premium off for a game and frees the code. Needs the code. Opens a locked game. */
    supporterRevoke: callable((req, token, owner) => store.revoke(req.data, token, owner)),
    /** Called by the page when the game's lease has run out: renews it while the subscription is active. Opens a locked game once premium has ended. */
    supporterRefresh: callable((req, token, owner) => store.refresh(req.data, token, owner)),
    /** Sets, changes or removes a premium game's password. */
    gameLock: callable(store.lock),
    /** Lets the caller's browser into a locked game with its password. */
    gameUnlock: callable(store.unlock),
    /** Sets a new password with the code that holds the game's premium. */
    gameLockReset: callable(store.reset),
  };
}
