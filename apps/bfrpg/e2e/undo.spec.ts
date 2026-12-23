import type { Page } from '@playwright/test';
import { expect, stored, test } from './fixtures';

// Equipment is grouped by category, and a closed group hides its buttons.
const openGroups = async (page: Page) => {
  await page.locator('.accordion__head').first().waitFor();
  const heads = page.locator('.accordion__head');
  for (let i = 0; i < (await heads.count()); i++) {
    if ((await heads.nth(i).getAttribute('aria-expanded')) === 'false') await heads.nth(i).click();
  }
};

test('removed equipment can be brought back with Undo, and it is saved', async ({ page }) => {
  await page.goto('/');
  const href = await page.locator('a[href^="/u/"][href*="/c/"]').first().getAttribute('href');
  if (!href) throw new Error('no character link on the home page; is the sample data seeded?');
  await page.goto(href);
  await openGroups(page);

  // Take the last item, so a stack of one is removed whole.
  const remove = page.getByRole('button', { name: /^Remove / }).last();
  const label = (await remove.getAttribute('aria-label'))!;
  const name = label.replace('Remove ', '');
  const before = await page.getByRole('button', { name: label }).count();

  await remove.click();
  await expect(
    page.getByRole('group', { name: 'info notification' }).filter({ hasText: 'Removed' }).filter({ hasText: name }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  // Wait for the save first: the row's group comes back closed, and it must be on the screen to be opened.
  await expect.poll(stored(page)).toMatchObject({ equipment: expect.arrayContaining([expect.objectContaining({ name })]) });
  await openGroups(page);
  await expect(page.getByRole('button', { name: label })).toHaveCount(before);
  // Reload to see what was saved, not what the page remembers.
  await page.reload();
  await openGroups(page);
  await expect(page.getByRole('button', { name: label })).toHaveCount(before);
});

test('Undo after a purchase keeps the gold that was spent', async ({ page }) => {
  await page.goto('/');
  const href = await page.locator('a[href^="/u/"][href*="/c/"]').first().getAttribute('href');
  if (!href) throw new Error('no character link on the home page; is the sample data seeded?');
  await page.goto(href);
  await openGroups(page);
  const gold = page.locator('[data-coin="gold"] .coin__value');
  const before = Number((await gold.innerText()).replace(/,/g, ''));

  const remove = page.getByRole('button', { name: /^Remove / }).last();
  const label = (await remove.getAttribute('aria-label'))!;
  const count = await page.getByRole('button', { name: label }).count();
  await remove.click();
  // A lantern costs 5 gp (equipment.json).
  await page.getByRole('button', { name: 'Add Equipment' }).click();
  await page.locator('#equipment-selector').getByLabel('Filter accordion items').fill('Lantern');
  await page
    .locator('#equipment-selector .shop__item')
    .filter({ has: page.getByText('Lantern', { exact: true }) })
    .getByRole('button', { name: 'Add' })
    .click();
  await expect(gold).toHaveText(String(before - 5));
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Undo' }).click();
  // Wait for the save first: the row's group comes back closed, and it must be on the screen to be opened.
  await expect
    .poll(stored(page))
    .toMatchObject({ equipment: expect.arrayContaining([expect.objectContaining({ name: label.replace('Remove ', '') })]) });
  await openGroups(page);
  await expect(page.getByRole('button', { name: label })).toHaveCount(count);
  await expect(gold).toHaveText(String(before - 5));

  await expect.poll(stored(page)).toMatchObject({
    currency: { gold: before - 5 },
    equipment: expect.arrayContaining([expect.objectContaining({ name: label.replace('Remove ', '') })]),
  });
  // Reload to see what was saved, not what the page remembers.
  await page.reload();
  await openGroups(page);
  await expect(page.getByRole('button', { name: label })).toHaveCount(count);
  await expect(gold).toHaveText(String(before - 5));
});
