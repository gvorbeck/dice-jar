// Every page, scanned with axe: the home page, the creator as it fills in, the sheet and the game page.
import { serveAlerts, expectAccessible, expectDiceJarCredit, expectSkipLink } from '@dice-jar/e2e-helpers';
import { expect, test } from '@playwright/test';
import { finishCharacter, startCharacter } from './helpers';

test.beforeEach(({ context }) => serveAlerts(context));

test('home, creator, sheet and game page have no accessibility violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Generate game' })).toBeVisible();
  await expectAccessible(page);
  await expectDiceJarCredit(page);

  const { gameUrl } = await startCharacter(page, 'Classless', expectAccessible);
  await finishCharacter(page);
  await expectAccessible(page); // sheet
  await expectDiceJarCredit(page);

  await page.getByRole('link', { name: /Back to game/ }).click();
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await expect(page.getByRole('heading', { name: 'The party' })).toBeVisible();
  await expectAccessible(page);
  await expectDiceJarCredit(page);
});

test('the skip link moves focus to the page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Generate game' })).toBeVisible();
  await expectSkipLink(page);
});
