/** A live app has a url and a look (its card's class, dressing it as that app); one still coming has neither. */
export type GameApp = { name: string; game: string; blurb: string } & (
  { url: string; look: 'dg' | 'st' | 'cq' | 'gq' } | { url?: undefined; look?: undefined }
);

export const APPS: GameApp[] = [
  {
    name: 'YOURCODENA.ME',
    game: 'Delta Green',
    blurb: "Create an Agent step by step, following the Agent's Handbook, and keep your Agents and roll log together in a shared game.",
    url: 'https://yourcodena.me/',
    look: 'dg',
  },
  {
    name: 'Hearthfire',
    game: 'Stonetop',
    blurb: 'Track a Stonetop campaign: the characters, the GM playbook and the steading, shared with the whole table.',
    url: 'https://hearthfire.camp/',
    look: 'st',
  },
  {
    name: 'Codex.Quest',
    game: 'Basic Fantasy RPG',
    blurb: 'Roll up a Basic Fantasy RPG character step by step, then bring your party into a shared game, combat included.',
    url: 'https://codex.quest/',
    look: 'cq',
  },
  {
    name: 'Glyph Quest',
    game: 'Knave',
    blurb: 'Make a Knave character in book order, then keep your party and every roll together in a shared game.',
    url: 'https://glyph.quest/',
    look: 'gq',
  },
  // Coming soon until corpseroll.dicejar.games is live; then add its url and a look (apps/mork-borg/README.md "Deploying").
  {
    name: 'Corpseroll',
    game: 'Mörk Borg',
    blurb: 'Roll a Mörk Borg wretch the way the book does, with or without a class, then keep the party and every roll in a shared game.',
  },
];

/** The host a card shows under its link, e.g. "hearthfire.camp". */
export const host = (url: string) => new URL(url).host;
