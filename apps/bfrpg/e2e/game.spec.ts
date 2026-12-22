import { expect, test } from './fixtures';

test('a wilderness encounter goes to the combat tracker with the Armor Class of the monster', async ({ page }) => {
  await page.getByRole('tab', { name: 'Games' }).click();
  await page.getByRole('link', { name: /Ruins of the Ancient Temple/ }).click();
  await page.getByRole('button', { name: 'Generate random encounters' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Wilderness' }).click();

  // The lowest roll of every die: an encounter happens, and it is the first row, a Plains Dragon on 2 (Core Rules p. 181).
  await page.evaluate(() => {
    Math.random = () => 0;
  });
  await dialog.getByRole('button', { name: /Generate/ }).click();
  await expect(dialog.getByText('Dragon, Plains').first()).toBeVisible();
  await dialog.getByRole('button', { name: 'Add Dragon, Plains to combat tracker' }).click();
  await expect(page.getByText('Game "Ruins of the Ancient Temple" updated.').first()).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Open combat tracker' }).click();
  await expect(page.getByRole('cell', { name: 'Dragon, Plains AC 16' })).toBeVisible();
});
