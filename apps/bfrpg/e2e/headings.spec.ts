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
