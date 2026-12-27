// A game's Discord webhook: the game page connects it, and rolls made on the site post to its channel. Shared by every app's Functions,
// which import it by relative path.
import { isGameId } from '../game-id/index';

const WEBHOOK = /^https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d{15,25}\/[\w-]{20,100}$/;
export const isWebhookUrl = (url: string) => WEBHOOK.test(url);

/** Posts one message. Returns Discord's HTTP status: 204 sent, 404 webhook deleted, 429 rate limited. */
export async function postWebhook(url: string, content: string, f: typeof fetch = fetch): Promise<number> {
  const res = await f(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
    signal: AbortSignal.timeout(5000),
  });
  return res.status;
}

/** The webhook's name as set in Discord, or null when Discord doesn't know the URL. */
export async function webhookName(url: string, f: typeof fetch = fetch): Promise<string | null> {
  const res = await f(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) return null;
  const body = (await res.json()) as { name?: unknown };
  return typeof body.name === 'string' ? body.name : '';
}

interface Snap {
  exists: boolean;
  get(field: string): unknown;
}
interface Ref {
  get(): Promise<Snap>;
  set(value: Record<string, unknown>): Promise<unknown>;
  update(value: Record<string, unknown>): Promise<unknown>;
  delete(): Promise<unknown>;
}
type Code = 'invalid-argument' | 'not-found' | 'permission-denied' | 'failed-precondition' | 'unavailable';

interface Config {
  game(gameId: string): Ref;
  member(gameId: string, uid: string): Ref;
  /** gameSecrets/{gameId}: { webhookUrl, webhookName, updatedAt }. Rules deny all browser access. */
  secret(gameId: string): Ref;
  /** The test message a new webhook gets. */
  hello(gameId: string): string;
  /** Why the game may not post, or undefined: premium, in an app that has it. */
  refusal?(gameId: string, game: Snap): Promise<string | undefined>;
  deleteField: unknown;
  HttpsError: new (code: Code, message: string) => Error;
  warn(message: string, data: object): void;
}

export function discordChannel(config: Config) {
  const { HttpsError } = config;
  const urlOf = async (gameId: string) => (await config.secret(gameId).get()).get('webhookUrl') as string | undefined;
  /** The game's webhook, when the game may post to it. */
  const usable = async (gameId: string) => {
    const url = await urlOf(gameId);
    if (!url || !config.refusal) return url;
    return (await config.refusal(gameId, await config.game(gameId).get())) === undefined ? url : undefined;
  };

  return {
    /**
     * The handler of the `discordWebhook` callable. `url` omitted: report status. `url: ''`: disconnect. Otherwise check the URL with
     * Discord, post a hello, and save it. The URL is never sent back. A locked game takes it only from a browser that gave the password.
     * shortcut: anyone who can enter the game can change the webhook; add a game owner's role when a table needs one.
     */
    async panel(req: { data: unknown; auth?: { uid: string } | undefined }) {
      const { gameId, url } = (req.data ?? {}) as { gameId?: unknown; url?: unknown };
      if (typeof gameId !== 'string' || !isGameId(gameId)) throw new HttpsError('invalid-argument', 'Bad game ID.');
      const game = await config.game(gameId).get();
      if (!game.exists) throw new HttpsError('not-found', 'No such game.');
      // Functions skip the database rules, so this asks the rules' own question.
      const uid = req.auth?.uid;
      if (game.get('locked') && !(uid && (await config.member(gameId, uid).get()).exists))
        throw new HttpsError('permission-denied', 'This game has a password.');
      const refused = await config.refusal?.(gameId, game);
      if (refused) throw new HttpsError('failed-precondition', refused);

      const secret = config.secret(gameId);
      if (url === undefined) {
        const s = await secret.get();
        return { connected: !!s.get('webhookUrl'), name: (s.get('webhookName') as string | undefined) ?? '' };
      }
      if (url === '') {
        await secret.delete();
        return { connected: false, name: '' };
      }
      if (typeof url !== 'string' || !isWebhookUrl(url.trim()))
        throw new HttpsError('invalid-argument', "That isn't a Discord webhook URL.");
      const hook = url.trim();
      const name = await webhookName(hook);
      if (name === null) throw new HttpsError('failed-precondition', "Discord doesn't recognise that webhook. Was it deleted?");
      const status = await postWebhook(hook, config.hello(gameId));
      if (status !== 204) throw new HttpsError('unavailable', `Discord refused the test message (${status}). Try again in a minute.`);
      await secret.set({ webhookUrl: hook, webhookName: name, updatedAt: Date.now() });
      return { connected: true, name };
    },

    /** Read fresh every time: the game page and `post` change it, and a stale "yes" would post a roll nowhere. */
    connected: async (gameId: string) => !!(await usable(gameId)),

    /**
     * Posts to the game's channel, if it may. Never retries: the roll log keeps every entry.
     * A webhook deleted in Discord is forgotten.
     */
    async post(gameId: string, content: string) {
      const url = await usable(gameId);
      if (!url) return;
      const status = await postWebhook(url, content);
      if (status === 404) await config.secret(gameId).update({ webhookUrl: config.deleteField });
      else if (status !== 204) config.warn('Discord did not take a post', { gameId, status });
    },
  };
}
