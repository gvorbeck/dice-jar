// /gq command handling. Linking, passwords and claims are every app's (packages/discord-bot); the game's rules are here.
import { randomInt } from 'node:crypto';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { parseCharacter, MAX_TOTAL, type Character } from '../../src/model/character';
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
import { rollNotation } from '../../../../packages/dice/index';
import {
  cached,
  choices,
  createBot,
  privately,
  reply,
  rollerName,
  type Call,
  type Db,
  type Interaction,
} from '../../../../packages/discord-bot/bot';
import { bold, plain } from '../../../../packages/discord-bot/discord';
import { ALIASES } from './commands.js';

const db = () => getFirestore();
const rng = () => randomInt(0, 2 ** 47) / 2 ** 47;
const nameOf = (d: { get: (f: string) => unknown }) => String(d.get('name') ?? '').trim() || 'Unnamed';
const PREMIUM = 'The Discord bot is part of premium. Turn premium on for this game on its page, then try again.';

/** A roll-log entry, in the shape the site writes and reads. */
interface Entry {
  characterId: string;
  characterName: string;
  label: string;
  detail: string;
  total: number;
}
const line = (e: Entry) => `${bold(e.characterName)} · ${plain(e.label)} · ${plain(e.detail, 500)}`;
const newRoll = (gameId: string) => db().collection(`games/${gameId}/rolls`).doc();
const logged = (e: Entry, now: number) => ({ ...e, createdAt: Timestamp.fromMillis(now) });

/** `renew` asks Polar again for a game whose premium lease ran out, and gives the new end, or null. */
export function gq(renew: (gameId: string) => Promise<number | null>) {
  // Keystrokes arrive together: they share one call to Polar.
  const renewed = cached(renew, 2000);
  const bot = createBot({
    db: db as unknown as () => Db,
    command: 'gq',
    noun: { one: 'character', a: 'a character' },
    claimField: 'characterId',
    address: 'glyph.quest/g/',
    paths: { game: (g) => `games/${g}`, lock: (g) => `locks/${g}`, characters: (g) => `games/${g}/characters` },
    label: { fields: ['name'], of: nameOf },
    refusal: async (gameId, game) => {
      const until = game.get('supporterUntil');
      if (typeof until !== 'number') return PREMIUM;
      // A lease lasts a day, and only the game page renews it otherwise.
      return until > Date.now() || (await renewed(gameId)) !== null ? undefined : PREMIUM;
    },
  });
  const claimFirst = () => privately('Claim your character first (`/gq claim`).');

  /** The claimed sheet; null with no claim, and 'gone' when the character was deleted, which also drops the claim. */
  const mySheet = async (gameId: string, user: string) => {
    const doc = await bot.claimedDoc(gameId, user);
    if (!doc) return null;
    if (doc.exists) return { id: doc.id, name: nameOf(doc), c: parseCharacter(doc.get('character')) };
    await bot.claimRef(gameId, user).delete();
    return 'gone' as const;
  };

  /** Changes the claimed sheet's HP and wounds and logs it, in one transaction, so two losses at once both count. */
  // shortcut: an open sheet does not take this change in until a reload, and can save over it. Merge remote changes into the open sheet
  // before the bot is turned on (.env.glyph-quest).
  async function change(
    { gameId, user, now }: Call,
    rule: (c: Character) => { hp: number; wounds: number; label: string; detail: string; total: number } | { error: string },
  ) {
    const id = await bot.claimId(gameId, user);
    if (!id) return claimFirst();
    const ref = db().doc(`games/${gameId}/characters/${id}`);
    const entry = await db().runTransaction(async (tx) => {
      const doc = await tx.get(ref);
      if (!doc.exists) return null;
      const after = rule(parseCharacter(doc.get('character')));
      if ('error' in after) return after;
      const { hp, wounds, ...rest } = after;
      tx.update(ref, { 'character.hp': hp, 'character.wounds': wounds, hp, updatedAt: now });
      const e: Entry = { characterId: id, characterName: nameOf(doc), ...rest };
      tx.set(newRoll(gameId), logged(e, now));
      return e;
    });
    if (!entry) return bot.gone();
    return 'error' in entry ? privately(entry.error) : reply(line(entry));
  }

  async function roll({ i, gameId, user, str, num, now }: Call) {
    const typed = str('test').trim();
    const word = typed.toLowerCase();
    const ability = word === 'none' ? 'none' : ABILITIES.find((a) => a === word || ABILITY_NAMES[a] === word);
    let entry: Entry;
    if (ability) {
      // A check with no ability reads nothing from the sheet, so a damaged one cannot block it.
      const me = ability === 'none' ? null : await mySheet(gameId, user);
      if (me === 'gone') return bot.gone();
      if (!me && ability !== 'none') return claimFirst();
      const who = me ?? (await bot.claimed(gameId, user));
      const ac = num('ac');
      const r = check({
        d20: randomInt(1, 21),
        ability,
        score: ability === 'none' ? 0 : me!.c.abilities[ability as Ability],
        edge: num('advantage'),
        target: ac || checkTarget(str('difficulty') === '' ? DEFAULT_DIFFICULTY : num('difficulty')),
        attack: !!ac,
      });
      entry = { characterId: who?.id ?? '', characterName: who?.name ?? rollerName(null, i.member), ...r };
    } else {
      const r = rollNotation(typed, rng);
      if (!r.ok) return privately(r.error);
      const { notation, breakdown, total } = r.outcome;
      if (Math.abs(total) > MAX_TOTAL) return privately('That total is too large to log.');
      const mine = await bot.claimed(gameId, user);
      entry = {
        characterId: mine?.id ?? '',
        characterName: mine?.name ?? rollerName(null, i.member),
        label: notation.slice(0, 120),
        detail: `${breakdown} = ${total}`.slice(0, 1000),
        total,
      };
    }
    await newRoll(gameId).set(logged(entry, now));
    return reply(line(entry));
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
          `${flag('direct') ? 'direct damage ' : ''}${breakdown}`,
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
      if (me === 'gone') return bot.gone();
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

  /** Under `test:`, the abilities with the claimed character's scores, and typed dice. */
  async function suggest({ sub, gameId, user }: Call, typed: string) {
    if (sub.name !== 'roll') return null;
    const found = await mySheet(gameId, user).catch(() => null);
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

  return (i: Interaction, now?: number) => bot.handle({ aliases: ALIASES, command, suggest }, i, now);
}
