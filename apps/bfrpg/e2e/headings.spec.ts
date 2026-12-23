import type { Page } from '@playwright/test';
import { expect, rollHigh, test } from './fixtures';

// A screen reader user moves by heading, so a part of a section needs a level under it.
test('the headings of character creation nest', async ({ page }) => {
  await page.goto('/new-character');
  await rollHigh(page);
  await page.getByRole('button', { name: 'Roll All Abilities' }).click();
  const next = page.getByRole('button', { name: /next/i });
  await next.click();
  await page.getByLabel('Race*').selectOption('human');
  await expect(page.getByRole('heading', { level: 5, name: 'Lifespan' })).toBeVisible();
  await next.click();
  await page.getByLabel('Class*').selectOption('magic-user');
  await expect(page.getByRole('heading', { level: 5, name: 'Hit Die' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 5, name: /Your Starting Cantrips/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 6, name: 'Flare' })).toBeVisible();
  await page.getByLabel('Choose your starting spell').selectOption({ index: 1 });
  await expect(page.getByRole('heading', { level: 5, name: /Level 1/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 6, name: 'Range' })).toBeVisible();

  await page.getByLabel('Class*').selectOption('fighter');
  await next.click();
  await page.getByRole('button', { name: /roll.*d8/i }).click();
  await expect(page.getByRole('heading', { level: 6, name: 'Breakdown' })).toBeVisible();
  await next.click();
  await expect(page.getByText('Gold Information')).toHaveCSS('font-family', /Wellfleet/);
  await page.getByRole('tab', { name: 'Individual Items' }).click();
  await expect(page.getByRole('heading', { level: 5, name: 'Available Equipment' })).toBeVisible();

  // An equipped pack takes the list of packs away, so its name sits right under "Equipment Selection".
  await page.getByRole('button', { name: /Roll 3d6/ }).click();
  await page.getByRole('tab', { name: 'Equipment Packs' }).click();
  await page.getByRole('button', { name: 'Choose Bag Option 1' }).click();
  await page.getByRole('button', { name: /Equip This Pack/ }).click();
  await expect(page.getByRole('heading', { level: 5, name: 'Bag Option 1' })).toBeVisible();

  await next.click();
  await expect(page.getByRole('heading', { level: 5, name: 'Unnamed Character' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 6, name: 'Race' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 5, name: 'Automatic Languages' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 5, name: 'Stock Avatars' })).toBeVisible();
});

// A popup's title is a heading too, so what is under it starts one level down.
const expectNested = async (page: Page) => {
  // The last one is on top.
  const dialog = page.getByRole('dialog').last();
  const open = await page.getByRole('dialog').count();
  await expect(dialog.getByRole('heading').nth(1)).toBeAttached();
  const levels = await dialog
    .getByRole('heading', { includeHidden: true })
    .evaluateAll((all) => all.map((h) => Number(h.getAttribute('aria-level') ?? h.tagName[1])));
  levels.forEach((level, i) => expect(level, `heading ${i} of ${levels.join(' ')}`).toBeLessThanOrEqual((levels[i - 1] ?? 6) + 1));
  // Escape reaches the popup only with the focus in it, and focus comes back a moment after a popup above closes.
  await expect.poll(() => dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(open - 1);
};

test('the headings of the popups on a sheet nest', async ({ page }) => {
  await page.getByRole('link', { name: 'View Elara Moonwhisper' }).click();
  // Enough XP to level up, so the window shows its parts.
  const xp = page.getByRole('textbox', { name: 'Experience Points' });
  await xp.fill('2500');
  await xp.press('Enter');
  await page.getByRole('button', { name: 'Change avatar' }).click();
  await expectNested(page);
  await page.getByRole('button', { name: 'Level up character' }).click();
  await expectNested(page);
  await page.getByRole('tab', { name: 'Languages' }).click();
  await page.getByRole('button', { name: 'Edit Languages' }).click();
  await expectNested(page);
  await page.getByRole('button', { name: 'Add Spell' }).click();
  await page.getByRole('dialog').getByLabel('Level 1 Spells').selectOption({ index: 1 });
  await expectNested(page);
  await page.getByRole('button', { name: 'Open character settings' }).click();
  await page.getByRole('dialog').getByText('Show Cantrips').click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Edit Cantrips' }).click();
  await page.getByRole('button', { name: /^Add or change / }).click();
  await page
    .getByRole('dialog')
    .last()
    .getByLabel(/^Available /)
    .selectOption({ index: 1 });
  await expectNested(page);
  await expectNested(page);
});
