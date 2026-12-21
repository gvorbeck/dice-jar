import { expectAccessible } from '@dice-jar/e2e-helpers';
import { expect, test } from './fixtures';

for (const [what, tab] of [
  ['character', 'Characters'],
  ['game', 'Games'],
] as const)
  test(`a ${what} is deleted only after its owner types DELETE`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('tab', { name: tab }).click();
    const remove = page.getByRole('button', { name: /^Delete / }).first();
    const label = (await remove.getAttribute('aria-label')) ?? '';
    await remove.click();

    const dialog = page.getByRole('alertdialog', { name: `Delete this ${what}?` });
    const confirm = dialog.getByRole('button', { name: 'Delete' });
    await expect(confirm).toBeDisabled();
    await expectAccessible(page);

    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: label })).toHaveCount(1);

    await remove.click();
    await dialog.getByRole('textbox', { name: 'Type DELETE to confirm' }).fill('delete');
    await confirm.click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: label })).toHaveCount(0);
  });
