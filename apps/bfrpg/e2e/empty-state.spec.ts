import { expect, test } from './fixtures';

test('a new game with no players says it is ready to play', async ({ page }) => {
  await page.goto('/new-game');
  await page.getByLabel('Game Name').fill('Empty Table');
  await page.getByRole('button', { name: 'Create Game' }).click();
  await expect(page.locator('.empty-state', { hasText: 'Ready to Play Empty Table!' })).toBeVisible();
});
