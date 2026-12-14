/** A live app has a url and a look (its card's `data-look`, dressing it as that app); one still coming has neither. */
export type GameApp = { name: string; game: string; blurb: string } & (
  { url: string; look: 'dg' | 'st' | 'cq' | 'gq' | 'cr' | 'fl' } | { url?: undefined; look?: undefined }
);

/** Alphabetical by name, ignoring case. */
export const APPS: GameApp[] = [
  {
    name: 'Codex.Quest',
    game: 'Basic Fantasy RPG',
    blurb: 'Roll up a Basic Fantasy RPG character step by step, then bring your party into a shared game, combat included.',
    url: 'https://codex.quest/',
    look: 'cq',
  },
  {
    name: 'Corpseroll',
    game: 'Mörk Borg',
    blurb: 'Roll a Mörk Borg wretch the way the book does, with or without a class, then keep the party and every roll in a shared game.',
    url: 'https://corpseroll.dicejar.games/',
    look: 'cr',
  },
  {
    name: 'Flatline',
    game: 'Mothership',
    blurb: 'Build a Mothership character in book order, then track Stress, Wounds and every roll for the whole crew from a ship terminal.',
    url: 'https://flatline.dicejar.games/',
    look: 'fl',
  },
  {
    name: 'Glyph Quest',
    game: 'Knave',
    blurb: 'Make a Knave character in book order, then keep your party and every roll together in a shared game.',
    url: 'https://glyph.quest/',
    look: 'gq',
  },
  {
    name: 'Hearthfire',
    game: 'Stonetop',
    blurb: 'Track a Stonetop campaign: the characters, the GM playbook and the steading, shared with the whole table.',
    url: 'https://hearthfire.camp/',
    look: 'st',
  },
  {
    name: 'YOURCODENA.ME',
    game: 'Delta Green',
    blurb: "Create an Agent step by step, following the Agent's Handbook, and keep your Agents and roll log together in a shared game.",
    url: 'https://yourcodena.me/',
    look: 'dg',
  },
];

/** The host a card shows under its link, e.g. "hearthfire.camp". */
export const host = (url: string) => new URL(url).host;
