// /gq command handling. Linking, passwords and claims are every app's (packages/discord-bot); the game's rules are here.
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { MAX_TOTAL } from '../../../../packages/firebase/limits';
import { parseCharacter, type Character } from '../../src/model/character';
import {
  ABILITIES,
  ABILITY_NAMES,
  DEFAULT_DIFFICULTY,
  LEVELS,
  armorClass,
  check,
  checkTarget,
  droppedSlots,
  isDead,
  rested,
  slotCount,
  slotsUsed,
  takeDamage,
  type Ability,
} from '../../src/rules/core';
import { roll as rollDice, rollNotation } from '../../../../packages/dice/index';
import {
  cached,
  choices,
  createBot,
  privately,
  answer,
  rng,
  rollerName,
  type Call,
  type Db,
  type Interaction,
} from '../../../../packages/discord-bot/bot';
import { bold } from '../../../../packages/discord-bot/discord';
import { brief, rollLine, type premiumRefusal, type Roll } from './discord.js';
import { ALIASES } from './commands.js';

const db = () => getFirestore();
class DamagedSheet extends Error {}
const sheetOf = (raw: unknown) => {
  try {
    return parseCharacter(raw);
  } catch {
    throw new DamagedSheet();
  }
};
/** The game's premium check and webhook (index.ts). */
interface Channel {
  refusal: ReturnType<typeof premiumRefusal>;
  connected: (gameId: string) => Promise<boolean>;
}
const nameOf = (d: { get: (f: string) => unknown }) => String(d.get('name') ?? '').trim() || 'Unnamed';

/**
 * Discord shows a failure after 3 seconds, so a command that goes on after a slow renewal would change a sheet the player thinks is
 * untouched. The renewal itself goes on, and the next try finds the new lease.
 */
// shortcut: Cloud Run slows an instance once it has answered, so a very slow renewal can need several tries; defer the answer if that is seen.
const soon = (refusal: Promise<string | undefined>) => {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<string>((done) => {
    timer = setTimeout(() => done('Premium is still being checked. Try again in a few seconds.'), 1500);
  });
  return Promise.race([refusal, late]).finally(() => clearTimeout(timer));
};

/** A roll-log entry this bot writes. */
type Entry = Roll & { characterId: string };
const newRoll = (gameId: string) => db().collection(`games/${gameId}/rolls`).doc();
/** `answered` tells rollToDiscord that the bot already replied in the channel. */
const logged = (e: Entry, viaWebhook: boolean, now: number) => ({
  ...e,
  createdAt: Timestamp.fromMillis(now),
  ...(viaWebhook ? {} : { answered: true }),
});

export function gq({ refusal, connected }: Channel) {
  const bot = createBot({
    db: db as unknown as () => Db,
    command: 'gq',
    noun: { one: 'character', a: 'a character' },
    claimField: 'characterId',
    address: 'glyph.quest/g/',
    paths: { game: (g) => `games/${g}`, lock: (g) => `locks/${g}`, characters: (g) => `games/${g}/characters` },
    label: { fields: ['name'], of: nameOf },
    refusal: (gameId, game) => soon(refusal(gameId, game)),
  });
  const claimFirst = () => privately('Claim your character first (`/gq claim`).');

  /** The character was deleted: drop the claim on it and say so. */
  const dropClaim = async (gameId: string, user: string) => {
    await bot.claimRef(gameId, user).delete();
    return bot.gone();
  };

  /** The claimed sheet; null with no claim, and 'gone' when the character was deleted. Changes nothing, so typing can call it. */
  const mySheet = async (gameId: string, user: string) => {
    const doc = await bot.claimedDoc(gameId, user);
    if (!doc) return null;
    if (doc.exists) return { id: doc.id, name: nameOf(doc), c: sheetOf(doc.get('character')) };
    return 'gone' as const;
  };

  /** Changes the claimed sheet's HP and wounds and logs it, in one transaction, so two losses at once both count. */
  async function change(
    { gameId, user, now }: Call,
    rule: (c: Character) => { hp: number; wounds: number; label: string; detail: string; total: number } | { error: string },
  ) {
    const id = await bot.claimId(gameId, user);
    if (!id) return claimFirst();
    const ref = db().doc(`games/${gameId}/characters/${id}`);
    const viaWebhook = await connected(gameId);
    const entry = await db().runTransaction(async (tx) => {
      const doc = await tx.get(ref);
      if (!doc.exists) return null;
      const after = rule(sheetOf(doc.get('character')));
      if ('error' in after) return after;
      const { hp, wounds, ...rest } = after;
      tx.update(ref, { 'character.hp': hp, 'character.wounds': wounds, hp, updatedAt: now });
      const e: Entry = { characterId: id, characterName: nameOf(doc), ...rest };
      tx.set(newRoll(gameId), logged(e, viaWebhook, now));
      return e;
    });
    if (!entry) return dropClaim(gameId, user);
    return 'error' in entry ? privately(entry.error) : answer(rollLine(entry), viaWebhook);
  }

  async function roll({ i, gameId, user, str, num, now }: Call) {
    const typed = str('test').trim();
    const word = typed.toLowerCase();
    const ability = word === 'none' ? 'none' : ABILITIES.find((a) => a === word || ABILITY_NAMES[a] === word);
    let entry: Entry;
    if (ability) {
      if (num('ac') && str('difficulty') !== '') return privately('`difficulty` and `ac` cannot go together.');
      // A check with no ability reads nothing from the sheet, so a damaged one cannot block it.
      const me = ability === 'none' ? null : await mySheet(gameId, user);
      if (me === 'gone') return dropClaim(gameId, user);
      if (!me && ability !== 'none') return claimFirst();
      const who = me ?? (await bot.claimed(gameId, user));
      const ac = num('ac');
      const r = check({
        d20: rollDice('d20', rng).total,
        ability,
        score: ability === 'none' ? 0 : me!.c.abilities[ability as Ability],
        edge: num('advantage'),
        target: ac || checkTarget(str('difficulty') === '' ? DEFAULT_DIFFICULTY : num('difficulty')),
        attack: !!ac,
      });
      entry = { characterId: who?.id ?? '', characterName: who?.name ?? rollerName(null, i.member), ...r };
    } else {
      if (num('ac') || str('difficulty') !== '' || num('advantage'))
        return privately('`difficulty`, `ac` and `advantage` go with an ability test, not with dice.');
      const r = rollNotation(typed, rng);
      if (!r.ok) return privately(r.error);
      const { notation, breakdown, total } = r.outcome;
      if (Math.abs(total) > MAX_TOTAL) return privately('That total is too large to log.');
      const mine = await bot.claimed(gameId, user);
      entry = {
        characterId: mine?.id ?? '',
        characterName: mine?.name ?? rollerName(null, i.member),
        label: notation.slice(0, 120),
        detail: `${brief(breakdown)} = ${total}`,
        total,
      };
    }
    const viaWebhook = await connected(gameId);
    await newRoll(gameId).set(logged(entry, viaWebhook, now));
    return answer(rollLine(entry), viaWebhook);
  }

  async function command(call: Call) {
    const { sub, gameId, user, str, flag } = call;
    if (sub.name === 'roll') return roll(call);
    if (sub.name === 'damage') {
      const hit = rollNotation(str('dice'), rng);
      if (!hit.ok || hit.outcome.total < 0 || hit.outcome.total > MAX_TOTAL) return privately('Use dice like `d6`, or a number like `7`.');
      const { total, breakdown } = hit.outcome;
      return change(call, (c) => {
        const after = takeDamage(c, total, flag('direct'));
        const slots = slotCount(c.abilities.con);
        const drop = droppedSlots(slotsUsed(c.items, c.coins), slots, after.wounds);
        const notes = [
          `${flag('direct') ? 'direct damage ' : ''}${brief(breakdown)}`,
          `HP ${c.hp} → ${after.hp}`,
          `wounds ${c.wounds} → ${after.wounds} of ${slots}`,
          after.wounds >= slots && 'dead (p. 6)',
          after.wounds < slots && drop > 0 && `drop ${drop} slots of gear (p. 6)`,
        ];
        return { ...after, label: 'Damage', detail: notes.filter(Boolean).join(' · '), total };
      });
    }
    if (sub.name === 'rest')
      return change(call, (c) => {
        if (isDead(c)) return { error: 'This character is dead (p. 6).' };
        const after = rested(c, flag('safe'));
        const detail = `HP ${c.hp} → ${after.hp} · wounds ${c.wounds} → ${after.wounds}`;
        return { ...after, label: flag('safe') ? 'Rest in a safe haven' : 'Rest', detail, total: after.hp };
      });
    if (sub.name === 'sheet') {
      const me = await mySheet(gameId, user);
      if (me === 'gone') return dropClaim(gameId, user);
      if (!me) return claimFirst();
      const { c } = me;
      const slots = slotCount(c.abilities.con);
      return privately(
        [
          `${bold(me.name)} · Level ${c.level} ${LEVELS[c.level - 1]?.title ?? ''}`,
          `HP ${c.hp} of ${c.hpMax} · wounds ${c.wounds} of ${slots} · AC ${armorClass(c.items)}`,
          ABILITIES.map((a) => `${a.toUpperCase()} ${c.abilities[a]}`).join(' · '),
          `Slots used ${slotsUsed(c.items, c.coins)} of ${slots} · ${c.coins} coins · ${c.xp} XP`,
        ].join('\n'),
      );
    }
    return privately('Unknown command.');
  }

  // Keystrokes arrive together: they share one read of the sheet.
  const suggested = cached((key) => {
    const [gameId = '', user = ''] = key.split(' ');
    return mySheet(gameId, user);
  });

  /** Under `test:`, the abilities with the claimed character's scores, and typed dice. */
  async function suggest({ sub, gameId, user }: Call, typed: string) {
    if (sub.name !== 'roll') return null;
    const found = await suggested(`${gameId} ${user}`).catch(() => null);
    const me = found === 'gone' ? null : found;
    const t = typed.trim().toLowerCase();
    const abilities = [
      ...ABILITIES.map((a) => ({ name: me ? `${a.toUpperCase()} ${me.c.abilities[a]}` : a.toUpperCase(), value: a as string })),
      { name: 'No ability', value: 'none' },
    ].filter((c) => c.name.toLowerCase().includes(t) || (c.value !== 'none' && ABILITY_NAMES[c.value as Ability].startsWith(t)));
    // Discord caps a choice at 100 characters.
    const dice = t.length <= 90 && /d/.test(t) && rollNotation(t, () => 0).ok ? [{ name: `Roll ${t}`, value: t }] : [];
    return choices([...dice, ...abilities].slice(0, 25));
  }

  const guarded = (call: Call) =>
    command(call).catch((e: unknown) => {
      if (e instanceof DamagedSheet) return privately("This character's saved data is damaged and can't be read.");
      throw e;
    });

  return (i: Interaction, now?: number) => bot.handle({ aliases: ALIASES, command: guarded, suggest }, i, now);
}
