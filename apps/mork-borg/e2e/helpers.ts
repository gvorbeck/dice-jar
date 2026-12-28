import { serveAlerts } from '@dice-jar/e2e-helpers';
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(({ context }) => serveAlerts(context));

/** The value of a − / + counter, by its label. */
export const counter = (page: Page, name: string) => page.getByRole('group', { name, exact: true }).locator('output');

/** Makes a game and a new character, picks a class (react-aria hides the radio under its label), and rolls everything. Ends unnamed, before Begin. */
export async function startCharacter(page: Page, cls = 'Heretical Priest', atStep?: (page: Page) => Promise<void>) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New character' }).click();
  await page.waitForURL(/\/g\/[^/]+\/c\/[^/]+$/);
  const [gameId, characterId] = new URL(page.url()).pathname.match(/^\/g\/([^/]+)\/c\/([^/]+)$/)!.slice(1) as [string, string];

  await atStep?.(page);
  await page.locator('label.choice', { hasText: cls }).click();
  await page.getByRole('button', { name: 'Roll abilities and hit points', exact: true }).click();
  await atStep?.(page);
  await page.getByRole('button', { name: 'Roll your equipment', exact: true }).click();
  await expect(page.getByText('Silver', { exact: true }).first()).toBeVisible();
  await atStep?.(page);
  return { gameId, characterId, gameUrl: `/g/${gameId}` };
}

/** Names the character started by startCharacter and opens the sheet. */
export async function finishCharacter(page: Page) {
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Karg');
  await page.getByRole('button', { name: 'Begin', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Karg', level: 1 })).toBeVisible();
}

/** A complete character in a new game; ends on the sheet. */
export async function createCharacter(page: Page, cls?: string) {
  const ids = await startCharacter(page, cls);
  await finishCharacter(page);
  return { ...ids, characterUrl: page.url() };
}
