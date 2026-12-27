// What every app's bot does the same way: link a server to a game (with its password), claim a character, and answer Discord.
// Each app gives its documents and its own commands. Imports only relative files, as packages/supporter/server.ts does.
import { randomInt } from 'node:crypto';
import { isGameId } from '../game-id/index';
import { checkPassword } from '../supporter/server';
import { bold, verifyDiscord } from './discord';

export interface Option {
  name: string;
  type: number;
  value?: string | number | boolean;
  focused?: boolean;
  options?: Option[] | undefined;
}
export interface Interaction {
  type: number; // 1 ping, 2 command, 3 button, 4 autocomplete
  data?: { name?: string; options?: Option[]; custom_id?: string };
  guild_id?: string;
  channel_id?: string;
  member?: { user: { id: string; username?: string; global_name?: string | null }; nick?: string | null; permissions: string };
}

// The parts of the Admin SDK used here, so this file needs no firebase-admin import.
export interface Snap {
  id: string;
  exists: boolean;
  data(): { [field: string]: unknown } | undefined;
  get(field: string): unknown;
}
interface Ref {
  get(): Promise<Snap>;
  set(data: { [field: string]: unknown }): Promise<unknown>;
  delete(): Promise<unknown>;
}
interface Query {
  where(field: string, op: '==', value: unknown): Query;
  get(): Promise<{ docs: (Snap & { ref: Ref })[] }>;
}
interface Collection extends Query {
  select(...fields: string[]): Query;
}
/** getFirestore() */
export interface Db {
  doc(path: string): Ref;
  collection(path: string): Collection;
  runTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
}
interface Tx {
  get(ref: Ref): Promise<Snap>;
  get(query: Query): Promise<{ docs: (Snap & { ref: Ref })[] }>;
  set(ref: Ref, data: { [field: string]: unknown }): unknown;
  update(ref: Ref, data: { [field: string]: unknown }): unknown;
  delete(ref: Ref): unknown;
}

const MANAGE_CHANNELS = 1n << 4n;
const COOLDOWN_MS = 2000;
const NO_PINGS = { allowed_mentions: { parse: [] } };
const message = (content: string, flags: number, components?: unknown[]) => ({
  type: 4,
  data: { content, flags, ...(components && { components }), ...NO_PINGS },
});
/** A message in answer to a command, for everyone in the channel. */
export const reply = (content: string) => message(content, 0);
/** A message only the player sees, optionally with buttons. */
export const privately = (content: string, components?: unknown[]) => message(content, 64, components);
export const choices = (list: { name: string; value: string }[]) => ({ type: 8, data: { choices: list } });
/** Replace the message whose button was pressed (no buttons unless given). */
export const updateTo = (content: string, components: unknown[] = []) => ({ type: 7, data: { content, components, ...NO_PINGS } });
export const canManage = (m: Interaction['member']) => (BigInt(m?.permissions ?? '0') & MANAGE_CHANNELS) !== 0n;
/** Who rolled: the claimed character, else the player's server nickname, display name or username. */
export const rollerName = (character: string | null, m?: Interaction['member']) =>
  character ?? m?.nick ?? m?.user.global_name ?? m?.user.username ?? 'Someone';

const caches = new Set<() => void>();
/**
 * `load` with its answers remembered per key for `ms`, for reads repeated on every autocomplete keystroke and command.
 * A failed load isn't remembered. Per instance: only cache what may be a moment stale (see each use).
 */
export function cached<T>(load: (key: string) => Promise<T>, ms = 5000) {
  const memo = new Map<string, { at: number; v: Promise<T> }>();
  const get = (key: string) => {
    const hit = memo.get(key);
    if (hit && Date.now() - hit.at < ms) return hit.v;
    if (memo.size >= 100) memo.clear();
    const v = load(key);
    memo.set(key, { at: Date.now(), v });
    v.catch(() => {
      if (memo.get(key)?.v === v) memo.delete(key);
    }); // a newer load may have replaced it
    return v;
  };
  const clear = () => memo.clear();
  caches.add(clear);
  return Object.assign(get, { clear });
}
/** Forget everything every cache remembers (tests start from a clean slate). */
export const clearCaches = () => caches.forEach((c) => c());

interface Config {
  db: () => Db;
  /** The slash command: 'dg' is /dg. */
  command: string;
  /** What a player claims: 'Agent', 'character'. Its lower case is the claim and unclaim option. */
  noun: { one: string; a: string };
  /** The claim document's field for the character's ID. */
  claimField: string;
  /** Where the game pages are, for the player to copy a game ID from: 'yourcodena.me/g/'. */
  address: string;
  paths: { game: (g: string) => string; lock: (g: string) => string; characters: (g: string) => string };
  /** A character's list name, from these fields of its document. */
  label: { fields: string[]; of: (d: { get: (field: string) => unknown }) => string };
  /** Why this game may not use the bot, or undefined. */
  refusal?: (gameId: string, game: Snap) => Promise<string | undefined>;
}

/** A command or keystroke in a server linked to a game it may use. */
export interface Call {
  i: Interaction;
  sub: Option;
  user: string;
  gameId: string;
  now: number;
  str: (option: string) => string;
  num: (option: string) => number;
  flag: (option: string) => boolean;
}

interface App {
  /** A command of the app's own. */
  command: (call: Call) => Promise<object>;
  /** Suggestions for the app's own options, or null for the list of characters. */
  suggest?: (call: Call, typed: string) => Promise<object | null>;
  /** A press on one of the app's buttons. `may` says whether this server may still act for the game. */
  button?: (i: Interaction, now: number, may: (gameId: string) => Promise<object | undefined>) => Promise<object>;
  /** Short command name → the full command and its option names. */
  aliases: Record<string, { name: string; options: Record<string, string> }>;
}

export function createBot(config: Config) {
  const { db, command, noun, claimField, paths } = config;
  const a = noun.one.toLowerCase();
  const slash = (sub: string) => `\`/${command} ${sub}\``;
  // shortcut: per-instance memory, so with several instances a user could squeeze in a few extra; move to Firestore if that's ever abused.
  const lastCommand = new Map<string, number>();

  const guildRef = (guild: string) => db().doc(`discordGuilds/${guild}`);
  // shortcut: after link or unlink, other instances can use the old game for up to 2 s; add a version to the guild doc if that ever bites.
  const linkedGame = cached(async (guild) => {
    const d = await guildRef(guild).get();
    return { id: d.get('gameId') as string | undefined, pass: d.get('pass') as string | undefined };
  }, 2000);
  /**
   * Why a server may not act for the game, or undefined. The bot skips the database rules, so it asks for the password itself:
   * `pass` is the salt of the password the server linked with, and every new password has a new salt.
   */
  async function refused(gameId: string, pass: string | undefined) {
    const game = await db().doc(paths.game(gameId)).get();
    const why = await config.refusal?.(gameId, game);
    if (why) return why;
    if (!game.get('locked')) return undefined;
    if (pass && (await db().doc(paths.lock(gameId)).get()).get('salt') === pass) return undefined;
    return `This game has a password. Someone with Manage Channels can run ${slash('link')} again and fill in \`password\`.`;
  }

  const claimRef = (gameId: string, user: string) => db().doc(`discordClaims/${gameId}_${user}`);
  const claimsQuery = (gameId: string, id: string) =>
    db().collection('discordClaims').where('gameId', '==', gameId).where(claimField, '==', id);
  const charactersOf = cached(async (gameId) =>
    (
      await db()
        .collection(paths.characters(gameId))
        .select(...config.label.fields)
        .get()
    ).docs.map((d) => ({ id: d.id, label: config.label.of(d) })),
  );
  const find = async (gameId: string, value: string) =>
    (await charactersOf(gameId)).find((c) => c.id === value || c.label.trim().toLowerCase() === value.trim().toLowerCase()) ?? null;
  const characterRef = (gameId: string, id: string) => db().doc(`${paths.characters(gameId)}/${id}`);
  /** Just the claimed character's ID. */
  const claimId = async (gameId: string, user: string) => (await claimRef(gameId, user).get()).get(claimField) as string | undefined;
  /** The claimed character's doc; null with no claim, and `exists` is false when it was deleted from the game. */
  const claimedDoc = async (gameId: string, user: string) => {
    const id = await claimId(gameId, user);
    return id ? characterRef(gameId, id).get() : null;
  };
  /** Claimed character's id and name, so a sheet that won't parse can't block a dice roll. */
  const claimed = async (gameId: string, user: string) => {
    const doc = await claimedDoc(gameId, user);
    return doc?.exists ? { id: doc.id, name: config.label.of(doc) } : null;
  };

  async function link(i: Interaction, user: string, str: Call['str'], now: number) {
    // Not a regular expression: those are slow on a long text of slashes.
    const id = str('game').trim().toLowerCase().split('/g/').at(-1)!.split('/')[0]!;
    const game = isGameId(id) ? await db().doc(paths.game(id)).get() : null;
    if (!game?.exists) return privately(`No game has that ID. Copy it from the game page address: ${config.address}<game ID>.`);
    const why = await config.refusal?.(id, game);
    if (why) return privately(why);
    let salt: unknown;
    if (game.get('locked')) {
      const password = str('password');
      if (!password) return privately(`That game has a password. Run ${slash('link')} again and fill in \`password\`.`);
      const lock = db().doc(paths.lock(id));
      salt = (await lock.get()).get('salt'); // read before the check: a password changed meanwhile then shuts this server out
      const result = await checkPassword(lock as never, password, (fn) => db().runTransaction(fn as never));
      if (result === 'limit') return privately('Too many wrong passwords. Try again in 15 minutes.');
      if (result === 'wrong') return privately('That password is wrong.');
    }
    await guildRef(i.guild_id!).set({ gameId: id, linkedBy: user, linkedAt: now, ...(typeof salt === 'string' && { pass: salt }) });
    linkedGame.clear();
    const linked = `This server now plays game \`${id}\`. Players: ${slash('claim')} your ${noun.one}, then ${slash('roll')} in any channel.`;
    // Discord shows a public command to the channel with its options, so with the password.
    return str('password') ? privately(linked) : reply(linked);
  }

  async function claim({ i, user, gameId, str, now }: Call) {
    const c = await find(gameId, str(a));
    if (!c) return privately(`No ${noun.one} by that name in this game.`);
    // A transaction, so two players claiming the same one at once can't both win.
    const holder = await db().runTransaction(async (tx) => {
      const others = (await tx.get(claimsQuery(gameId, c.id))).docs.filter((d) => d.get('userId') !== user);
      if (others.length && !canManage(i.member)) return String(others[0]!.get('userId'));
      others.forEach((d) => tx.delete(d.ref));
      tx.set(claimRef(gameId, user), { gameId, userId: user, [claimField]: c.id, claimedAt: now });
      return null;
    });
    if (holder)
      return privately(
        `${bold(c.label)} is played by <@${holder}>. They can ${slash('unclaim')}, or someone with Manage Channels can take it over.`,
      );
    return reply(`<@${user}> now plays ${bold(c.label)}.`);
  }

  async function unclaim({ i, sub, user, gameId }: Call) {
    const value = sub.options?.find((o) => o.name === a)?.value;
    if (value === undefined) {
      await claimRef(gameId, user).delete();
      return reply(`<@${user}> no longer plays ${noun.a} here.`);
    }
    const c = await find(gameId, String(value));
    if (!c) return privately(`No ${noun.one} by that name in this game.`);
    const claims = (await claimsQuery(gameId, c.id).get()).docs;
    if (claims.some((d) => d.get('userId') !== user) && !canManage(i.member))
      return privately(`Releasing someone else's ${noun.one} needs the Manage Channels permission.`);
    await Promise.all(claims.map((d) => d.ref.delete()));
    return reply(`${bold(c.label)} is free to claim.`);
  }

  /** The short forms registered with Discord, as their full command. */
  const expand = (aliases: App['aliases'], o: Option): Option => {
    const alias = aliases[o.name];
    return alias ? { ...o, name: alias.name, options: o.options?.map((x) => ({ ...x, name: alias.options[x.name] ?? x.name })) } : o;
  };

  async function handle(app: App, i: Interaction, now = Date.now()): Promise<object> {
    if (i.type === 1) return { type: 1 };
    if (i.type === 3 && app.button)
      return app.button(i, now, async (gameId) => {
        const linked = i.guild_id ? await linkedGame(i.guild_id) : undefined;
        const why = await refused(gameId, linked?.id === gameId ? linked.pass : undefined);
        return why ? privately(why) : undefined;
      });
    const raw = i.data?.options?.[0];
    const sub = raw && expand(app.aliases, raw);
    const user = i.member?.user.id;
    if (!sub || !user || !i.guild_id || !i.channel_id) return privately(`Use /${command} in a server channel.`);
    const value = (name: string) => sub.options?.find((o) => o.name === name)?.value;
    const str = (name: string) => String(value(name) ?? '');
    const num = (name: string) => Number(value(name) ?? 0);
    const flag = (name: string) => value(name) === true;
    const { id: gameId, pass } = await linkedGame(i.guild_id);
    const call = { i, sub, user, gameId: gameId ?? '', now, str, num, flag };

    if (i.type === 4) {
      const typed = String(sub.options?.find((o) => o.focused)?.value ?? '');
      // A list cannot show an error, so a failed check offers nothing.
      if (!gameId || (await refused(gameId, pass).catch(() => 'failed'))) return choices([]);
      return (
        (await app.suggest?.(call, typed)) ??
        choices(
          (await charactersOf(gameId))
            .filter((c) => c.label.toLowerCase().includes(typed.trim().toLowerCase()))
            .slice(0, 25)
            .map((c) => ({ name: c.label.slice(0, 100), value: c.id })),
        )
      );
    }

    if (now - (lastCommand.get(user) ?? 0) < COOLDOWN_MS) return privately('One command every 2 seconds, please.');
    if (lastCommand.size >= 1000) for (const [u, t] of lastCommand) if (now - t >= COOLDOWN_MS) lastCommand.delete(u);
    lastCommand.set(user, now);

    if (sub.name === 'link') {
      if (!canManage(i.member)) return privately('Linking needs the Manage Channels permission.');
      return link(i, user, str, now);
    }
    if (sub.name === 'unlink') {
      if (!canManage(i.member)) return privately('Unlinking needs the Manage Channels permission.');
      await guildRef(i.guild_id).delete();
      linkedGame.clear();
      return reply('This server is no longer linked to a game.');
    }
    if (!gameId) return privately(`This server isn't linked to a game. Someone with Manage Channels can run ${slash('link')}.`);
    const why = await refused(gameId, pass);
    if (why) return privately(why);
    if (sub.name === 'claim') return claim(call);
    if (sub.name === 'unclaim') return unclaim(call);
    return app.command(call);
  }

  return {
    handle,
    claimRef,
    claimId,
    claimed,
    claimedDoc,
    characterRef,
    charactersOf,
    gone: () => privately(`Your claimed ${noun.one} is no longer in this game. Use ${slash('claim')} again.`),
  };
}

/** The claim, unclaim, link and unlink subcommands, as registered with Discord. Option types: 1 subcommand, 3 string. */
export const sessionCommands = (noun: { one: string; a: string }, address: string) => {
  const name = noun.one.toLowerCase();
  return [
    {
      type: 1,
      name: 'claim',
      description: `Play ${noun.a} from the linked game`,
      options: [{ type: 3, name, description: noun.one, required: true, autocomplete: true }],
    },
    {
      type: 1,
      name: 'unclaim',
      description: `Release your ${noun.one} (or, with Manage Channels, anyone's)`,
      options: [{ type: 3, name, description: `${noun.one} to release (leave empty for your own)`, autocomplete: true }],
    },
    {
      type: 1,
      name: 'link',
      description: `Link this server to a game (needs Manage Channels)`,
      options: [
        { type: 3, name: 'game', description: `Game ID, as in ${address}<game ID>`, required: true },
        { type: 3, name: 'password', description: "The game's password, if it has one. Only you see what you type.", max_length: 200 },
      ],
    },
    { type: 1, name: 'unlink', description: 'Unlink this server from its game (needs Manage Channels)' },
  ];
};

/** `/x r t:` for `/x roll test:`: the short subcommands to register and, for handle(), what each one stands for. */
export function shortCommands<
  S extends { of: { name: string; options: { name: string; description: string }[] }; name: string; options: Record<string, string> },
>(list: S[], command: string) {
  return {
    commands: list.map(({ of, name, options }) => ({
      ...of,
      name,
      description: `Short for /${command} ${of.name}`,
      options: of.options.map((o) => ({
        ...o,
        name: options[o.name] ?? o.name,
        description: options[o.name] ? `${o.name.charAt(0).toUpperCase()}${o.name.slice(1)}: ${o.description}` : o.description,
      })),
    })) as S['of'][],
    aliases: Object.fromEntries(
      list.map((s) => [
        s.name,
        { name: s.of.name, options: Object.fromEntries(Object.entries(s.options).map(([long, short]) => [short, long])) },
      ]),
    ),
  };
}

/** A random number in [0, 1) from the crypto generator, for the shared dice and rules code. */
export const rng = () => randomInt(0, 2 ** 47) / 2 ** 47;

interface Request {
  method: string;
  get(header: string): string | undefined;
  rawBody: Buffer;
  body: unknown;
}
interface Response_ {
  status(code: number): Response_;
  end(): unknown;
  send(body: string): unknown;
  json(body: unknown): unknown;
}

/** The handler for Discord's Interactions Endpoint. Only posts signed with the app's key get through. */
export const endpoint =
  (publicKey: () => string, handle: (i: Interaction) => Promise<unknown>, logError: (message: string, error: unknown) => void) =>
  async (req: Request, res: Response_) => {
    if (req.method !== 'POST') {
      res.status(405).end();
      return;
    }
    if (!verifyDiscord(publicKey(), req.get('X-Signature-Ed25519') ?? '', req.get('X-Signature-Timestamp') ?? '', req.rawBody)) {
      res.status(401).send('Bad signature');
      return;
    }
    try {
      res.json(await handle(req.body as Interaction));
    } catch (e) {
      logError('discordBot failed', e);
      res.json(privately('Something went wrong. Try again.'));
    }
  };

/**
 * Discord gives the bot 3 seconds, and a cold start alone took 2–9 s in Delta Green's logs of October 2026 (every one after 17+ idle
 * minutes), so the first command after a break often failed while its write still landed. Cloud Run keeps an idle instance for about
 * 15 minutes; a ping every 5 keeps one warm. Each ping is a 405, well inside the free tier.
 */
export const keepWarm = async (region: string, projectId: string) =>
  void (await fetch(`https://${region}-${projectId}.cloudfunctions.net/discordBot`, { signal: AbortSignal.timeout(8000) }));

export const POSTED = "\n-# Posted to the game's dice channel.";
/**
 * With a webhook, a trigger posts the result to its channel and the player gets a private copy where they typed.
 * Without one, the bot answers in the channel.
 */
export const answer = (text: string, viaWebhook: boolean) => (viaWebhook ? privately(text + POSTED) : reply(text));
