// Every page, scanned with axe: the home page, each creation step, the review, the live sheet, the game page and the page of an old sheet link.
import { expect, test } from '@playwright/test';
import { expectAccessible, expectDiceJarCredit, expectSkipLink } from '@dice-jar/e2e-helpers';
import { createAgent, finishAgent, startAgent } from './helpers';
import { newCharacter } from '../src/model/character';
import { encodeSheet, freshLive } from '../src/model/live';

test('home, creation steps, review, live sheet and game page have no accessibility violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Generate game' })).toBeVisible();
  await expectAccessible(page);
  await expectDiceJarCredit(page);

  const { gameUrl } = await startAgent(page, expectAccessible); // stats, profession, bonds
  await expectAccessible(page); // final details
  await finishAgent(page);
  await expectAccessible(page); // live sheet
  await expectDiceJarCredit(page);

  await page.getByRole('link', { name: /^Back to game/ }).click();
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await expect(page.getByRole('region', { name: 'SANITY' })).toBeVisible();
  await expectAccessible(page);
  await expectDiceJarCredit(page);
});

test('the review and the page of an old sheet link have no accessibility violations', async ({ page }) => {
  await createAgent(page);
  await page.getByRole('button', { name: 'Edit agent', exact: true }).click();
  await page.getByRole('button', { name: /Review/ }).click();
  await expect(page.getByText('Cleared', { exact: true })).toBeVisible();
  await expectAccessible(page);
  await expectDiceJarCredit(page);

  const c = newCharacter();
  await page.goto('/' + encodeSheet(c, freshLive(c)));
  await expect(page.getByRole('main')).toBeVisible();
  await expectAccessible(page);
  await expectDiceJarCredit(page);
  const [main, footer] = await Promise.all([page.getByRole('main').boundingBox(), page.getByRole('contentinfo').boundingBox()]);
  expect(footer!.y).toBeGreaterThanOrEqual(main!.y + main!.height); // the footer must come last
});

test('the home page, live sheet and game page have no accessibility violations in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expectAccessible(page);

  const { gameUrl } = await createAgent(page);
  await expectAccessible(page);
  await page.getByRole('link', { name: /^Back to game/ }).click();
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await expect(page.getByRole('region', { name: 'SANITY' })).toBeVisible();
  await expectAccessible(page);
});

test('the skip link moves focus past the menu bar to the page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Generate game' })).toBeVisible();
  await expectSkipLink(page);
});
