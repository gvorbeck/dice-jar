// Shared by every app's premium Functions. Functions don't bundle @dice-jar packages, so they import this file by relative path,
// and it imports only other relative files. The Firestore SDK calls stay in the app, which passes its documents in.
import { isGameId } from '../game-id/index';

// shortcut: the Polar sandbox, so no real payment can turn premium on; switch both to the live API and organization at launch (issue #135, item 5).
const POLAR_API = 'https://sandbox-api.polar.sh/v1';
const POLAR_ORG = 'de0f15b0-fa0e-4c38-a20f-2b83c27e608f';

// Polar keys for a subscription have no end date, so a game holds a one-day lease, and the page asks `refresh` when it runs out.
const LEASE_MS = 24 * 60 * 60 * 1000;

/** The Function turns it into an HttpsError with the same code, so the player sees the message. */
export class SupporterError extends Error {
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
interface Paths {
  game: (gameId: string) => Doc;
  /** unlocks/{Polar key ID} → { gameId }. The key ID stays the same when the supporter rotates the code in Polar. */
  unlock: (keyId: string) => Doc;
  unlocks: { where(field: 'gameId', op: '==', value: string): { limit(n: 1): { get(): Promise<{ docs: { id: string }[] }> } } };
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

/** The app's documents in, the three Functions' bodies out. Each returns the game's new `supporterUntil`, or null when premium is off. */
export function supporterStore(paths: Paths) {
  const gameOf = async (input: Input) => {
    const id = input?.gameId;
    if (typeof id !== 'string' || !isGameId(id)) throw new SupporterError('invalid-argument', 'Bad game ID.');
    const game = paths.game(id);
    if (!(await game.get()).exists) throw new SupporterError('not-found', 'No such game.');
    return { id, game };
  };
  const keyIdOf = async (input: Input, token: string) => {
    const key = typeof input?.key === 'string' ? input.key.trim() : '';
    if (!key || key.length > 200) throw new SupporterError('invalid-argument', 'Type the code from your Polar email.');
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
  const unlockOf = async (gameId: string) => (await paths.unlocks.where('gameId', '==', gameId).limit(1).get()).docs[0]?.id;

  return {
    activate: async (input: Input, token: string) => {
      const { id, game } = await gameOf(input);
      const keyId = await keyIdOf(input, token);
      // shortcut: two different codes activated on one game in the same instant can both hold it; add a transaction if that is ever seen.
      const held = await unlockOf(id);
      if (held && held !== keyId) {
        if (await polar(token, `license-keys/${held}`))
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
    revoke: async (input: Input, token: string) => {
      const { id, game } = await gameOf(input);
      const unlock = paths.unlock(await keyIdOf(input, token));
      if ((await unlock.get()).data()?.['gameId'] !== id) throw new SupporterError('not-found', 'That code is not in use on this game.');
      await unlock.delete();
      return end(game);
    },
    // The unlock stays when the subscription ends: if Polar grants the same key again, the key still belongs to this game.
    refresh: async (input: Input, token: string) => {
      const { id, game } = await gameOf(input);
      const keyId = await unlockOf(id);
      return keyId && (await polar(token, `license-keys/${keyId}`)) ? lease(game) : end(game);
    },
  };
}
