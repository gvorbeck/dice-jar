// The home page and the game pages share one page width, so the page does not jump when the player leaves home.
import { expect, test } from '@playwright/test';
import { serveAlerts } from '@dice-jar/e2e-helpers';

test.beforeEach(({ context }) => serveAlerts(context));

test('the home page and the crew page have the same width', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/');
  const home = await page.locator('.page').boundingBox();

  await page.getByRole('button', { name: 'CREATE CREW' }).click();
  await expect(page.getByRole('heading', { name: 'CREW VITALS' })).toBeVisible();
  const crew = await page.locator('.page').boundingBox();
  expect(crew?.width).toBe(home?.width);
});
