import { test, expect } from './fixtures';

test.describe('Modal', () => {
  test('closes on Escape and on outside click, and returns focus to the opener', async ({ page }) => {
    await page.goto('/');
    const opener = page.getByRole('button', { name: 'Import' });
    const dialog = page.getByRole('dialog');

    await opener.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();

    await opener.click();
    await expect(dialog).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });
});

test('a toast shows above the open modal and its blur', async ({ page }) => {
  await page.goto('/');
  await page.locator('a[href^="/u/"][href*="/c/"]').first().click();
  await page.getByRole('button', { name: 'Open dice roller' }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('1d20');
  await page.getByRole('dialog').getByRole('button', { name: 'Roll' }).click();

  await expect(page.locator('.notification', { hasText: 'Roll result' })).toBeVisible();
  // Both layers are children of <body>, so z-index sets which one paints on top. A hit test cannot tell: the modal makes the toasts inert.
  const z = (selector: string) => page.locator(selector).evaluate((el) => Number(getComputedStyle(el).zIndex));
  expect(await z('.toast-region')).toBeGreaterThan(await z('.modal'));
});
