import { expect, test } from './fixtures';

test('XP typed with a thousands comma is saved whole', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /^View Thorin/ }).click();
  const xp = page.getByRole('textbox', { name: 'Experience Points' });
  await xp.fill('1,500');
  await xp.press('Enter');
  await expect(xp).toHaveValue('1500');
  await page.reload();
  await expect(xp).toHaveValue('1500');
});
