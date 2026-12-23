import { expect, rollHigh, test } from './fixtures';

// A screen reader user moves by heading, so a part of a section needs a level under it.
test('the headings of character creation nest', async ({ page }) => {
  await page.goto('/new-character');
  await rollHigh(page);
  await page.getByRole('button', { name: 'Roll All Abilities' }).click();
  const next = page.getByRole('button', { name: /next/i });
  await next.click();
  await page.getByLabel('Race*').selectOption('human');
  await next.click();
  await page.getByLabel('Class*').selectOption('magic-user');
  await expect(page.getByRole('heading', { level: 5, name: /Your Starting Cantrips/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 6, name: 'Flare' })).toBeVisible();

  await page.getByLabel('Class*').selectOption('fighter');
  await next.click();
  await page.getByRole('button', { name: /roll.*d8/i }).click();
  await next.click();
  await expect(page.getByText('Gold Information')).toHaveCSS('font-family', /Wellfleet/);
  await page.getByRole('tab', { name: 'Individual Items' }).click();
  await expect(page.getByRole('heading', { level: 5, name: 'Available Equipment' })).toBeVisible();
});

test('the buttons of a section go below its title on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await page.getByRole('link', { name: /^View Thorin/ }).click();
  const title = await page.getByRole('heading', { name: 'Equipment', exact: true }).boundingBox();
  const button = await page.getByRole('button', { name: 'Add Equipment' }).boundingBox();
  expect(button!.y).toBeGreaterThan(title!.y + title!.height);
});
