// What the bot (bot.ts) and the posts to a game's channel (index.ts) both need: who may use Discord, and how a roll reads there.
import { cached } from '../../../../packages/discord-bot/bot';
import { bold, plain } from '../../../../packages/discord-bot/discord';

export const PREMIUM = 'The Discord bot is part of premium. Turn premium on for this game on its page, then try again.';

/** `renew` asks Polar again for a game whose premium lease ran out, and gives the new end, or null. */
export function premiumRefusal(renew: (gameId: string) => Promise<number | null>) {
  // Keystrokes arrive together: they share one call to Polar.
  const renewed = cached(renew, 2000);
  return async (gameId: string, game: { get(field: string): unknown }) => {
    const until = game.get('supporterUntil');
    if (typeof until !== 'number') return PREMIUM;
    // A lease lasts a day, and only the game page renews it otherwise.
    return until > Date.now() || (await renewed(gameId)) !== null ? undefined : PREMIUM;
  };
}

/** A roll-log entry, in the shape the site writes and reads. */
export interface Roll {
  characterName: string;
  label: string;
  detail: string;
  total: number;
}

/** A long dice list is cut, so what follows it (the total, what the damage did) still shows. */
export const brief = (breakdown: string) => (breakdown.length > 300 ? `${breakdown.slice(0, 301).replace(/(\d+|.)$/, '')}…` : breakdown);

export function rollLine({ characterName, label, detail, total }: Roll) {
  const shown = detail.length > 500 ? `${brief(detail)} = ${total}` : detail;
  return `${bold(characterName, 'Someone')} · ${plain(label)} · ${plain(shown, 600)}`;
}
