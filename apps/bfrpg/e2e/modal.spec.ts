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

test('a toast shows above the open modal, and its close button leaves the modal open', async ({ page }) => {
  await page.goto('/');
  await page.locator('a[href^="/u/"][href*="/c/"]').first().click();
  await page.getByRole('button', { name: 'Open dice roller' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('1d20');
  await dialog.getByRole('button', { name: 'Roll' }).click();

  const toast = page.locator('.notification', { hasText: 'Roll result' });
  // Polls, because the toast slides in from off screen.
  const onTopAtCenter = () =>
    toast.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    });
  await expect.poll(onTopAtCenter).toBe(true);

  await toast.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect(toast).toBeHidden();
  await expect(dialog).toBeVisible();
});
