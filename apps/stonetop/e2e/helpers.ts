import { expect, test, type Page } from '@playwright/test';
import { adminDb } from '@dice-jar/admin';
import { serveAlerts } from '@dice-jar/e2e-helpers';
import { migrateGame } from '../scripts/migrateCore.ts';

test.beforeEach(({ context }) => serveAlerts(context));

/** Creates a game from the home page and returns its ID. Ends on the game page. */
export const createGame = async (page: Page) => {
  // The ID dialog used to open in the page's first render, making the header inert before React Aria checked its buttons.
  const focusWarnings: string[] = [];
  page.on('console', (m) => m.text().includes('<Focusable>') && focusWarnings.push(m.text()));
  await page.goto('/');
  await page.getByRole('button', { name: 'Create Game' }).click();
  await page.waitForURL(/\/g\/[^/]+$/);
  await page.getByRole('button', { name: 'Got it' }).click(); // the new-game ID dialog
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible();
  expect(focusWarnings).toEqual([]);
  return new URL(page.url()).pathname.split('/').pop()!;
};

/** Adds a character with the given playbook label from the game page. */
export const addCharacter = async (page: Page, playbook: string) => {
  const id = new URL(page.url()).pathname.split('/')[2]!; // /g/<id>
  const before = (await serverGame(id)).characters.length;
  await page.getByRole('button', { name: 'Add Character Playbook' }).click();
  await page.getByRole('dialog').getByLabel('Playbook').selectOption({ label: playbook });
  await page.getByRole('dialog').getByRole('button', { name: /^Add/ }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  // The save runs after the dialog closes. A reload or another device only sees what reached the server, and otherwise shows "Character not found".
  await expect.poll(async () => (await serverGame(id)).characters.length).toBe(before + 1);
};

/** A game as the app created it before Release D: no schemaVersion, characters in the document. */
export const createOldShapeGame = async (id: string) => {
  await adminDb('demo-stonetop').doc(`games/${id}`).set({ name: '', createdAt: Date.now(), characters: [] });
};

/** A character whose ID is not its playbook, as games from before Release D have them. */
export const addStoredCharacter = async (gameId: string, character: { id: string; name: string; playbook: string }) => {
  await adminDb('demo-stonetop')
    .doc(`games/${gameId}/characters/${character.id}`)
    .set({ ...character, level: 1, order: 0 });
};

/** The real migration, run against the emulator: the game's characters and rolls become documents of their own. */
export const moveGame = async (id: string) => {
  const outcome = await migrateGame(adminDb('demo-stonetop'), id);
  if (outcome.status !== 'moved') throw new Error(`The game did not move: ${outcome.status}`);
};

/** The game as the server has it: the document, and the names of its characters in order. */
export const serverGame = async (id: string) => {
  const ref = adminDb('demo-stonetop').doc(`games/${id}`);
  const [game, characters, rolls] = await Promise.all([
    ref.get(),
    ref.collection('characters').orderBy('order').get(),
    ref.collection('rolls').get(),
  ]);
  return {
    game: game.data(),
    rolls: rolls.docs.map((d) => ({ id: d.id, ...d.data() }) as { id: string; notation?: string }),
    characters: characters.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as { id: string; name: string; playbook: string; data?: { statXp?: string } },
    ),
  };
};
