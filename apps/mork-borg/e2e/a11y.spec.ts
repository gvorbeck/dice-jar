// Every page, scanned with axe: the home page, the creator as it fills in, the sheet and the game page.
import { expectAccessible, expectDiceJarCredit } from '@dice-jar/e2e-helpers';
import { expect, test } from '@playwright/test';
import { finishCharacter, startCharacter } from './helpers';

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
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible();
  await expectAccessible(page);
  await expectDiceJarCredit(page);
});
