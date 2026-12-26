// /dg command handling. Discord sends each command (and each autocomplete keystroke) here; the reply goes back in the HTTP response.
import { randomInt } from 'node:crypto';
import { FieldPath, FieldValue, getFirestore, Timestamp, type DocumentData, type DocumentReference } from 'firebase-admin/firestore';
import { REMOVED, type Change } from '../../../../packages/diff/index';
import { SAN_KINDS, type SanKind } from '../../src/model/live';
import { agentLabel } from '../../src/model/names';
import { canImprove, diceText, isSuccess, parseDice, rollExpression } from '../../src/rules';
import {
  agentOf,
  applyHit,
  bondsOf,
  canProject,
  choicesFor,
  diceEntry,
  findTest,
  finishSan,
  isDice,
  planSan,
  rollAgainst,
  rollTest,
  sheetLines,
  type Agent,
  type Loss,
  type SanStake,
} from './dg.js';
import { formatEntry, formatRoll, type Roll } from './discord.js';
import { bold, plain } from '../../../../packages/discord-bot/discord';
import {
  cached,
  clearCaches,
  choices,
  canManage,
  createBot,
  privately,
  reply,
  rollerName,
  updateTo,
  type Call,
  type Db,
  type Interaction,
} from '../../../../packages/discord-bot/bot';
import { ALIASES } from './commands.js';
import { agentPath, agentsPath, gamePath, lockPath, pendingSanPath, rollsPath, secretPath } from '../../src/lib/paths';

const db = () => getFirestore();
const SETTLED = 'This SAN loss is already settled.';
const POSTED = "\n-# Posted to the game's dice channel.";

/** An agent doc's list name, from its summary fields, so a sheet that won't parse still has one. */
const labelOf = (d: { get: (f: string) => unknown }) => agentLabel(d.get('codename'), d.get('name'));
/**
 * Linking, passwords and claims are every app's (packages/discord-bot):
 * discordGuilds/{guildId}: { gameId, linkedBy, linkedAt, pass? }, so /dg works in every channel of the server.
 * discordClaims/{gameId}_{userId}: { gameId, userId, agentId, claimedAt }.
 */
const bot = createBot({
  db: db as unknown as () => Db,
  command: 'dg',
  noun: { one: 'Agent', a: 'an Agent' },
  claimField: 'agentId',
  address: 'yourcodena.me/g/',
  paths: { game: gamePath, lock: lockPath, characters: agentsPath },
  label: { fields: ['name', 'codename'], of: labelOf },
});
const { claimId, claimed, gone } = bot;
const agentRef = (gameId: string, agentId: string) => db().doc(agentPath(gameId, agentId));
async function myAgent(gameId: string, user: string): Promise<{ id: string; agent: Agent } | null> {
  const id = await claimId(gameId, user);
  if (!id) return null;
  const doc = await agentRef(gameId, id).get();
  if (doc.exists) return { id: doc.id, agent: agentOf(doc.data()!) };
  await bot.claimRef(gameId, user).delete(); // the agent was deleted from the game: drop the stale claim
  return null;
}
/** The claimed Agent for autocomplete only (key "gameId user"): a moment-old sheet is fine for suggesting tests; commands read it fresh. */
const suggestAgent = cached((key) => {
  const [g = '', u = ''] = key.split(' ');
  return myAgent(g, u);
});
const face = (sides: number) => randomInt(1, sides + 1);
/** Math.random-shaped, from the crypto generator, for the shared rules code (SAN loss). */
const rng = () => randomInt(0, 2 ** 47) / 2 ** 47;
/** Agent-doc leaves as Firestore update arguments: field path, value, field path, value… */
export const toPairs = (leaves: Change[]) =>
  leaves.flatMap(([path, v]) => [new FieldPath(...path), v === REMOVED ? FieldValue.delete() : v]);
/** A number typed into `test:` ("45") is a plain d% roll against it. */
const TARGET = /^\d{1,3}$/;
// Read fresh every time: the game page and toDiceChannel change it, and a stale "yes" would post a roll nowhere.
const hasWebhook = async (gameId: string) => Boolean((await db().doc(secretPath(gameId)).get()).get('webhookUrl'));
/**
 * With a webhook, a trigger posts the result to its channel and the player gets a private copy where they typed.
 * Without one, the bot answers in the channel.
 */
export const answer = (text: string, viaWebhook: boolean) => (viaWebhook ? privately(text + POSTED) : reply(text));

/** A roll-log entry as written; `answered` tells rollToDiscord the bot already posted it in the channel. A Timestamp, like the site's rolls, so both sort together. */
const logged = (e: Roll, agentId: string, viaWebhook: boolean, now: number) => ({
  ...e,
  agentId,
  createdAt: Timestamp.fromMillis(now),
  source: 'discord',
  ...(viaWebhook ? {} : { answered: true }),
});
const rollsOf = (gameId: string) => db().collection(rollsPath(gameId));

/**
 * The one transaction for `/dg damage` and `/dg san`: apply `rule` to the stored agent doc, write only the leaves it
 * changed (an open sheet merges them in, pages/Agent.tsx), and log the entry, so two losses landing at once both count.
 * `settles` is a held SAN loss to clear in the same transaction, named by its `createdAt`; if it's already gone (a double click)
 * or has been replaced by a newer loss (an old button), nothing happens.
 * `test` is the SAN test that decided the loss, logged with it so one is never on record without the other.
 * Null when the Agent is no longer in the game.
 */
async function commitLoss(
  gameId: string,
  agentId: string,
  viaWebhook: boolean,
  now: number,
  rule: (d: DocumentData, agentName: string) => Loss | { error: string },
  settles?: { ref: DocumentReference; at: number },
  test?: Roll,
): Promise<Loss | { error: string } | null> {
  const ref = agentRef(gameId, agentId);
  return db().runTransaction(async (tx) => {
    const [snap, held] = await Promise.all([tx.get(ref), settles && tx.get(settles.ref)]);
    if (settles && held?.get('createdAt') !== settles.at) return { error: SETTLED };
    if (!snap.exists) return null;
    const r = rule(snap.data()!, labelOf(snap));
    if ('error' in r) return r;
    const [field, value, ...rest] = [...toPairs(r.leaves), 'updatedAt', now];
    tx.update(ref, field as FieldPath, value, ...rest);
    // Triggers run in no fixed order, so the test rides along with its loss for the webhook post (rollToDiscord).
    if (test) tx.create(rollsOf(gameId).doc(), logged(test, agentId, false, now));
    tx.create(rollsOf(gameId).doc(), {
      ...logged(r.entry, agentId, viaWebhook, now),
      ...(test && viaWebhook ? { testLine: formatEntry(test) } : {}),
    });
    if (settles) {
      tx.delete(settles.ref);
      tx.delete(heldCopy(gameId, agentId));
    }
    return r;
  });
}

// ---- /dg san with projection (p. 74). A failed SAN loss that projecting could reduce is held in discordPending/{agentId}
// while the player decides, in a private message with buttons: project or take it, then (after the 1D4 WP roll) which
// Bond. Only then is it applied and posted for everyone. The SAN test itself is logged and posted straight away, so it's
// on record and can't be re-rolled; `/dg san` while one is held shows the same choice again.
interface HeldSan extends SanStake {
  gameId: string;
  agentId: string;
  userId: string;
  testLine: string;
  createdAt: number;
  n?: number;
}
const heldRef = (agentId: string) => db().doc(`discordPending/${agentId}`);
/** What the site may see of a held loss (rules: browsers read, only Functions write). Written and cleared with heldRef, never alone. */
const heldCopy = (gameId: string, agentId: string) => db().doc(`${pendingSanPath(gameId)}/${agentId}`);
type Button = { type: 2; style: 1 | 2; label: string; custom_id: string };
const rows = (buttons: Button[]) =>
  Array.from({ length: Math.ceil(buttons.length / 5) }, (_, r) => ({ type: 1, components: buttons.slice(r * 5, r * 5 + 5) })).slice(0, 5);

/** The private choice for a held loss: project or take it, or (once the 1D4 is rolled) which Bond. */
export function sanChoice(h: HeldSan, a: Agent, name: string) {
  const after = Math.max(0, a.l.san - h.amount);
  if (h.n === undefined)
    return {
      content:
        `${h.testLine ? `${h.testLine}\n` : ''}${bold(name)} is about to lose **${h.amount} SAN** (${h.kind}) · SAN ${a.l.san} → ${after}.\n` +
        `Project it onto a Bond? You spend 1D4 WP (you have ${a.l.wp}). If you keep at least 1 WP, the loss and one Bond both drop by that much (p. 74).`,
      components: rows([
        { type: 2, style: 1, label: 'Project onto a Bond (1D4 WP)', custom_id: `san:project:${h.agentId}:${h.createdAt}` },
        { type: 2, style: 2, label: 'Take the loss', custom_id: `san:take:${h.agentId}:${h.createdAt}` },
      ]),
    };
  const n = h.n,
    bonds = bondsOf(a),
    fit = bonds.filter((b) => b.score >= n),
    pick = fit.length ? fit : bonds;
  if (!bonds.length)
    // spent on another device after the choice was shown: nothing to project onto, so the loss can only be taken
    return {
      content: `Rolled **${n}**, but no Bond has points left to project onto. Take the loss: ${h.amount} SAN (${h.kind}) · SAN ${a.l.san} → ${after}.`,
      components: rows([{ type: 2, style: 2, label: 'Take the loss', custom_id: `san:take:${h.agentId}:${h.createdAt}` }]),
    };
  return {
    content:
      `Rolled **${n}**: spend ${n} WP (${a.l.wp} → ${a.l.wp - n}) and lose ${n} less SAN (${h.amount} → ${Math.max(0, h.amount - n)}). Which Bond takes ${n}?` +
      (fit.length ? '' : '\nNo Bond has that many points: the one you pick drops to 0.'),
    components: rows(
      pick.map((b) => ({
        type: 2,
        style: 1,
        label: `${b.name} (${b.score} → ${Math.max(0, b.score - n)})`.slice(0, 80),
        custom_id: `san:bond:${h.agentId}:${h.createdAt}:${b.i}`,
      })),
    ),
  };
}

/** The settled loss: privately where the buttons were (with a webhook, which posts it) or publicly as a new message. */
function sanSettled(out: Loss | { error: string } | null, testLine: string, viaWebhook: boolean, fromButton: boolean) {
  if (!out) return gone();
  if ('error' in out) return fromButton ? updateTo(out.error) : privately(out.error);
  const text = formatEntry(out.entry);
  if (!viaWebhook) return reply(testLine ? `${testLine}\n${text}` : text); // nothing else will post the SAN test
  return fromButton ? updateTo(text + POSTED) : answer(text, true);
}

/**
 * Who may settle a held loss: the player who rolled it, whoever claims that Agent now (the old player may have left),
 * or anyone with Manage Channels (the Handler), so a held loss can never get stuck.
 */
const maySettle = (h: { userId: string }, presser: string, claimsAgent: boolean, manage: boolean) =>
  h.userId === presser || claimsAgent || manage;

/** A press on one of sanChoice's buttons. */
async function sanButton(i: Interaction, now: number, may: (gameId: string) => Promise<object | undefined>): Promise<object> {
  const [, action, agentId = '', at, bond] = String(i.data?.custom_id ?? '').split(':');
  const presser = i.member?.user.id ?? '';
  if (!agentId) return updateTo(SETTLED);
  const ref = heldRef(agentId),
    held = await ref.get();
  if (!held.exists) return updateTo(SETTLED);
  const h = held.data() as HeldSan;
  if (String(h.createdAt) !== at) return updateTo('That button is from an earlier SAN loss. Run `/dg san` to see the one waiting now.'); // also buttons posted before ids carried the loss
  const no = await may(h.gameId);
  if (no) return no;
  const manage = canManage(i.member);
  const [viaWebhook, claim, doc] = await Promise.all([hasWebhook(h.gameId), claimId(h.gameId, presser), agentRef(h.gameId, agentId).get()]);
  if (!maySettle(h, presser, claim === agentId, manage))
    return privately('Only the player of this Agent (or someone with Manage Channels) can decide this SAN loss.');
  if (!doc.exists) {
    await Promise.all([ref.delete(), heldCopy(h.gameId, agentId).delete()]);
    return updateTo('That Agent is no longer in the game.');
  }
  const settle = async (projection: { bond: number; n: number } | null) =>
    sanSettled(
      await commitLoss(h.gameId, agentId, viaWebhook, now, (d, name) => finishSan(agentOf(d), h, projection, name, rng), {
        ref,
        at: h.createdAt,
      }),
      h.testLine,
      viaWebhook,
      true,
    );
  if (action === 'take') return settle(null);
  const a = agentOf(doc.data()!),
    name = labelOf(doc);
  if (action === 'project') {
    // Rolled once, inside a transaction: a double click gets the same roll back, never a second one.
    const n = await db().runTransaction(async (tx) => {
      const s = await tx.get(ref);
      if (s.get('createdAt') !== h.createdAt) return null;
      if (typeof s.get('n') === 'number') return s.get('n') as number;
      const rolled = face(4);
      tx.update(ref, { n: rolled });
      return rolled;
    });
    if (n === null) return updateTo(SETTLED);
    if (a.l.wp - n < 1) return settle({ bond: bondsOf(a)[0]?.i ?? 0, n }); // WP runs out: it's spent and the loss stands
    const c = sanChoice({ ...h, n }, a, name);
    return updateTo(c.content, c.components);
  }
  if (action === 'bond' && h.n !== undefined) return settle({ bond: Number(bond), n: h.n });
  return updateTo('That choice has expired. Run `/dg san` again to see it.');
}

export const handle = (i: Interaction, now?: number) => bot.handle({ aliases: ALIASES, suggest, command, button: sanButton }, i, now);

async function suggest({ sub, user, gameId }: Call, typed: string) {
  if (sub.name !== 'roll') return null;
  // Typed dice ("2d6+1") or a number ("45") come first as their own choice; the Agent's tests follow.
  const p = parseDice(typed),
    n = TARGET.test(typed.trim()) ? Number(typed) : 0;
  const extra = p?.sides
    ? [{ name: `Roll ${diceText(p)}`, value: diceText(p) }]
    : n >= 1 && n <= 100
      ? [{ name: `Roll d% against ${n}%`, value: String(n) }]
      : [];
  // A sheet that won't parse just means no tests to suggest; dice still work without one.
  const me = await suggestAgent(`${gameId} ${user}`).catch(() => null);
  return choices([...extra, ...(me ? choicesFor(me.agent, typed) : [])].slice(0, 25));
}

async function command({ i, sub, user, gameId, now, str, num }: Call): Promise<object> {
  const logEntry = (e: Roll, agentId: string, viaWebhook: boolean) => logged(e, agentId, viaWebhook, now);

  // `/dg roll test:2D6+1` (plain dice for anything rolled outward: damage dealt, a random table) and `/dg roll test:45`
  // (d% against a number). No claim needed, so the Handler can roll too.
  const typed = str('test').trim();
  if (sub.name === 'roll' && (isDice(typed) || TARGET.test(typed))) {
    const target = Number(typed);
    if (!isDice(typed) && (target < 1 || target > 100)) return privately('A d% roll needs a number from 1 to 100.');
    const [mine, viaWebhook] = await Promise.all([claimed(gameId, user), hasWebhook(gameId)]);
    const name = rollerName(mine?.name ?? null, i.member);
    const e: Roll = isDice(typed)
      ? diceEntry(rollExpression(typed, face)!, name)
      : { ...rollAgainst(target, randomInt(1, 101), num('modifier')), agentName: name };
    await rollsOf(gameId).add(logEntry(e, mine?.id ?? '', viaWebhook));
    return answer(formatEntry(e), viaWebhook);
  }

  const claimFirst = () => privately('Claim your Agent first (`/dg claim`), so it comes off the right sheet.');

  // `/dg damage dice:1D10`: your Agent gets hurt (HP never below 0, p. 55).
  if (sub.name === 'damage') {
    const hit = rollExpression(str('dice'), face);
    if (!hit) return privately('Use dice like `1D10` or `2D6+1`, or a number like `7`.');
    const [agentId, viaWebhook] = await Promise.all([claimId(gameId, user), hasWebhook(gameId)]);
    if (!agentId) return claimFirst();
    const out = await commitLoss(gameId, agentId, viaWebhook, now, (d, name) => applyHit(d, hit, name));
    if (!out) return gone();
    return 'error' in out ? privately(out.error) : answer(formatEntry(out.entry), viaWebhook);
  }

  // `/dg san loss:0/1D6 kind:violence`: SAN test and loss with the live sheet's rules (pp. 66–74), holding the loss for
  // a private projection choice when projecting could reduce it (see sanChoice).
  if (sub.name === 'san') {
    const kind = str('kind') as SanKind;
    if (!SAN_KINDS.includes(kind)) return privately('Pick violence, helplessness or unnatural.');
    const [agentId, viaWebhook] = await Promise.all([claimId(gameId, user), hasWebhook(gameId)]);
    if (!agentId) return claimFirst();
    const [doc, held] = await Promise.all([agentRef(gameId, agentId).get(), heldRef(agentId).get()]);
    if (!doc.exists) return gone();
    const a = agentOf(doc.data()!),
      name = labelOf(doc);
    // One loss at a time: settle the waiting one first. Say so, so the new loss isn't mistaken for handled.
    const waiting = (h: HeldSan) => {
      const c = sanChoice(h, a, name);
      return privately(
        `A SAN loss is already waiting for ${bold(name)}. Settle it first; your new loss (\`${plain(str('loss'), 20)}\`) wasn't rolled.\n\n${c.content}`,
        c.components,
      );
    };
    if (held.exists) return waiting(held.data() as HeldSan);
    const plan = planSan(a, str('loss'), kind, rng);
    if ('error' in plan) return privately(plan.error);
    const test: Roll | undefined = plan.test ? { ...plan.test, agentName: name } : undefined;
    const testLine = test ? formatEntry(test) : '';
    // The test is written together with its loss (or the held loss), so a crash in between can't leave a re-rollable test.
    if (!canProject(a, plan.stake.amount)) {
      return sanSettled(
        await commitLoss(gameId, agentId, viaWebhook, now, (d, n) => finishSan(agentOf(d), plan.stake, null, n, rng), undefined, test),
        testLine,
        viaWebhook,
        false,
      );
    }
    const h: HeldSan = { ...plan.stake, gameId, agentId, userId: user, testLine, createdAt: now };
    const batch = db().batch();
    if (test) batch.create(rollsOf(gameId).doc(), logged(test, agentId, viaWebhook, now));
    batch.create(heldRef(agentId), h); // create, not set: a second /dg san racing this one fails here instead of replacing it
    batch.set(heldCopy(gameId, agentId), { amount: h.amount, kind: h.kind, createdAt: now });
    try {
      await batch.commit();
    } catch (e) {
      if ((e as { code?: number }).code !== 6) throw e; // 6: ALREADY_EXISTS
      const raced = await heldRef(agentId).get();
      return raced.exists
        ? waiting(raced.data() as HeldSan)
        : privately(`Another SAN loss for ${bold(name)} was settled just now. Run \`/dg san\` again for this one.`);
    }
    const c = sanChoice(h, a, name);
    return privately(c.content, c.components);
  }

  const me = await myAgent(gameId, user);
  if (!me) return privately("You haven't claimed an Agent in this game. Use `/dg claim` first.");

  if (sub.name === 'sheet') {
    const [name = '', ...rest] = sheetLines(me.agent);
    return privately([bold(name), ...rest.map((l) => plain(l, 1900))].join('\n'));
  }
  if (sub.name === 'roll') {
    const t = findTest(me.agent, str('test'));
    if (!t) return privately('No stat, skill or test by that name. Pick one from the list.');
    const r = rollTest(me.agent, t, randomInt(1, 101), num('modifier'));
    // Same as the live sheet: a failed skill earns a check toward end-of-session advancement (p. 28).
    const check =
      t.skill && canImprove(t.label, t.chance) && !isSuccess(r.outcome) && me.agent.hasLive && !me.agent.l.checked.includes(t.label);
    // rollToDiscord posts it when there's a webhook; otherwise `answered` tells it the bot already replied in the channel.
    const viaWebhook = await hasWebhook(gameId);
    const batch = db().batch();
    batch.create(rollsOf(gameId).doc(), logEntry({ ...r, agentName: me.agent.name }, me.id, viaWebhook));
    if (check) batch.update(agentRef(gameId, me.id), { 'live.checked': FieldValue.arrayUnion(t.label), updatedAt: now });
    await batch.commit();
    const text = formatRoll({ ...r, agentName: me.agent.name }) + (check ? ' · marked for improvement' : '');
    return answer(text, viaWebhook);
  }
  return privately('Unknown command.');
}

export { cached, clearCaches, privately, rollerName, type Interaction };
