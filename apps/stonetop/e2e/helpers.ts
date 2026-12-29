import { expect, test, type Page } from '@playwright/test';
import { adminDb } from '@dice-jar/admin';
import { serveAlerts } from '@dice-jar/e2e-helpers';
import { migrateGame } from '../scripts/migrateCore.ts';

test.beforeEach(({ context }) => serveAlerts(context));

/** Creates a game from the home page and returns its ID. Ends on the game page. */
export const createGame = async (page: Page) => {
  // A dialog in the first render of a page makes the header inert before React Aria checks its buttons.
  const focusWarnings: string[] = [];
  page.on('console', (m) => m.text().includes('<Focusable>') && focusWarnings.push(m.text()));
  await page.goto('/');
  await page.getByRole('button', { name: 'Create Game' }).click();
  await page.waitForURL(/\/g\/[^/]+$/);
  await page.getByRole('button', { name: 'Got it' }).click(); // a new game shows its ID once
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible();
  expect(focusWarnings).toEqual([]);
  return new URL(page.url()).pathname.split('/').pop()!;
};

/** The list of characters on the game page. The roll log can hold a link with the same name. */
export const party = (page: Page) => page.getByRole('region', { name: 'Characters', exact: true });

/** The characters in the order of the party. */
export const partyOrder = (page: Page) => party(page).getByRole('gridcell').getByRole('link');

/** Opens the form of a new character and picks a playbook. */
export const startCharacter = async (page: Page, playbook: string) => {
  await party(page).getByRole('button', { name: 'Add Character Playbook' }).click();
  await page.getByRole('dialog').getByLabel('Playbook').selectOption({ label: playbook });
};

/** Presses Delete on the card, then in the question. */
export const removeCharacter = async (page: Page, name: string) => {
  await party(page)
    .getByRole('button', { name: `Delete ${name}` })
    .click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
};

/** Presses Undo in the message of a removal. A record page has an Undo button too. */
export const undoRemoval = (page: Page) => page.locator('.toast').getByRole('button', { name: 'Undo' }).last().click();

/** Opens a tab of a playbook. */
export const openTab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name, exact: true }).click();

/** Opens the group of the moves that everybody has. The button "Roll +STR" is in it. */
export const openMoves = (page: Page) => page.getByRole('button', { name: 'Basic Moves', exact: true }).click();

/** Opens the form of a new resident of the steading, with this name. */
export const startResident = async (page: Page, name: string) => {
  const residents = page.getByRole('region', { name: 'Residents of Stonetop' });
  await residents.getByRole('button', { name: 'Add NPC' }).click();
  await page.getByRole('textbox', { name: 'Name *' }).fill(name);
};

/** Adds a resident of the steading. */
export const addResident = async (page: Page, name: string) => {
  await startResident(page, name);
  await page.getByRole('button', { name: 'Save NPC' }).click();
};

/** Adds an insert with the "+" beside the tabs. */
export const addInsert = async (page: Page, name: string) => {
  await page.getByRole('button', { name: 'Add an insert' }).click();
  await page.locator('label.choice', { hasText: name }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
};

/** Adds a character with the given playbook label from the game page, and comes back to that page. */
export const addCharacter = async (page: Page, playbook: string) => {
  const id = new URL(page.url()).pathname.split('/')[2]!; // /g/<id>
  const before = (await serverGame(id)).characters.length;
  await startCharacter(page, playbook);
  await page.getByRole('button', { name: 'Add Character', exact: true }).click();
  await page.waitForURL(/\/c\/[^/]+$/); // a new character opens at once
  await expect.poll(async () => (await serverGame(id)).characters.length).toBe(before + 1);
  await page.goBack();
  await expect(party(page).getByRole('link', { name: playbook })).toBeVisible();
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
