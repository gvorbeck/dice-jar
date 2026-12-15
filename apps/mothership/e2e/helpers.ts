import { serveAlerts } from '@dice-jar/e2e-helpers';
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(({ context }) => serveAlerts(context));

const next = (page: Page) => page.getByRole('button', { name: 'NEXT >', exact: true }).click();
/** Ticks a Check or a radio Choice: React Aria hides the input, so the click goes to its label. */
export const choose = (page: Page, text: string | RegExp) => page.locator('label.choice', { hasText: text }).first().click();
export const counter = (page: Page, name: string) => page.getByRole('group', { name, exact: true }).locator('output');

/** Makes a crew and a new Marine, and goes through every creation step but the last; ends on Identity, unnamed. `atStep` runs on each step's page. */
export async function startCharacter(page: Page, atStep?: (page: Page) => Promise<void>) {
  await page.goto('/');
  await page.getByRole('button', { name: 'CREATE CREW' }).click();
  await page.getByRole('button', { name: 'NEW CHARACTER' }).click();
  await page.waitForURL(/\/g\/[^/]+\/c\/[^/]+$/);
  const [gameId, characterId] = new URL(page.url()).pathname.match(/^\/g\/([^/]+)\/c\/([^/]+)$/)!.slice(1) as [string, string];

  await atStep?.(page);
  await page.getByRole('button', { name: 'ROLL STATS AND SAVES' }).click();
  await next(page);

  await atStep?.(page);
  await choose(page, /^MARINE/);
  await page.getByRole('button', { name: 'ROLL HEALTH' }).click();
  await next(page);

  await atStep?.(page);
  await choose(page, /^Firearms/);
  await next(page);

  await atStep?.(page);
  await page.getByRole('button', { name: 'ROLL LOADOUT' }).click();
  await page.getByRole('button', { name: 'ROLL TRINKET, PATCH, CREDITS' }).click();
  await next(page);
  return { gameId, characterId, gameUrl: `/g/${gameId}` };
}

/** Names the character started by startCharacter and opens the sheet. */
export async function finishCharacter(page: Page) {
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Okafor');
  await page.getByRole('button', { name: 'FINISH CHARACTER' }).click();
  await expect(page.getByRole('heading', { name: 'Okafor' })).toBeVisible();
}

/** A complete Marine in a new crew; ends on the sheet. */
export async function createCharacter(page: Page) {
  const ids = await startCharacter(page);
  await finishCharacter(page);
  return { ...ids, characterUrl: page.url() };
}

/** The sheet terminal's roll log. */
export const log = (page: Page) => page.getByRole('list', { name: 'TERMINAL', exact: true });

/** Types a line at the terminal's prompt. */
export async function command(page: Page, text: string) {
  const prompt = page.getByRole('textbox', { name: 'CREW@FLATLINE:~$' });
  await prompt.fill(text);
  await prompt.press('Enter');
}
