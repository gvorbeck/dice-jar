import { expect, test } from './fixtures';

test('a number typed and not yet left is saved when the page reloads', async ({ page }) => {
  await page.getByRole('link', { name: 'View Elara Moonwhisper' }).click();
  // A real server takes a moment to send the new page, and the old one still runs in that time.
  await page.route('**/*', async (route) => {
    if (route.request().isNavigationRequest()) await new Promise((done) => setTimeout(done, 100));
    await route.continue();
  });
  const xp = page.getByRole('textbox', { name: 'Experience Points' });
  await expect(xp).toHaveValue('750');
  await xp.fill('900');
  await page.reload();
  await expect(xp).toHaveValue('900');
  const coin = page.getByRole('button', { name: /gold pieces \(click to edit\)/i });
  await coin.click();
  await page.getByRole('textbox', { name: /gold pieces/i }).fill('77');
  await page.reload();
  await expect(coin).toHaveText('77');
});
