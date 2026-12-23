import { test, expect, rollHigh } from './fixtures';

test.describe('Equipment Selection Workflow', () => {
  test('buying an item spends gold and adds its weight and cost', async ({ page }) => {
    await page.goto('/new-character');
    const next = page.getByRole('button', { name: /^Go to next step/ });

    await rollHigh(page);
    await page.getByRole('button', { name: 'Roll All Abilities' }).click();
    await next.click();
    await page.getByLabel('Race*').selectOption('human');
    await next.click();
    await page.getByLabel('Class*').selectOption('fighter');
    await next.click();
    await page
      .getByRole('button', { name: /roll.*d8/i })
      .first()
      .click();
    await next.click();
    await expect(page.locator('#step-content-heading').filter({ hasText: 'Equipment' })).toBeVisible();

    const gold = page.getByRole('textbox', { name: /Result of 3d6\*10 roll/ });
    await gold.fill('100');
    await gold.press('Enter');
    await expect(page.getByText('Current: 100 gp')).toBeVisible();

    await page.getByRole('tab', { name: 'Individual Items' }).click();
    await page.getByLabel('Filter accordion items').fill('Dagger');
    // A dagger costs 2 gp and weighs 1 lb (equipment.json).
    await page
      .locator('.shop__item')
      .filter({ has: page.getByText('Dagger', { exact: true }) })
      .getByRole('button', { name: 'Add' })
      .click();

    await expect(page.getByText('Current: 98 gp')).toBeVisible();
    const inventory = page.locator('.kit-inventory');
    await expect(inventory.getByText('Dagger', { exact: true })).toBeVisible();
    const stat = (label: string) => inventory.locator('.stat').filter({ hasText: label }).locator('.stat__value');
    await expect(stat('Total Weight')).toHaveText('1 lbs');
    await expect(stat('Total Value')).toHaveText('2 gp');
  });
});

test.describe('Shop on the character sheet', () => {
  test('buying takes gold, looting does not, and both are saved', async ({ page }) => {
    await page.goto('/');
    const href = await page.locator('a[href^="/u/"][href*="/c/"]').first().getAttribute('href');
    if (!href) throw new Error('no character link on the home page; is the sample data seeded?');
    await page.goto(href);

    const gold = page.locator('[data-coin="gold"] .coin__value');
    const before = Number((await gold.innerText()).replace(/,/g, ''));
    const lantern = () =>
      page
        .locator('#equipment-selector .shop__item')
        .filter({ has: page.getByText('Lantern', { exact: true }) })
        .getByRole('button', { name: 'Add' });

    await page.getByRole('button', { name: 'Add Equipment' }).click();
    await page.locator('#equipment-selector').getByLabel('Filter accordion items').fill('Lantern');

    // A lantern costs 5 gp (equipment.json), and no class is barred from one. Buying is the default.
    await expect(page.getByText('Buying takes the cost from your coins')).toBeVisible();
    await lantern().click();
    await expect(gold).toHaveText(String(before - 5));

    await page.getByText('Loot mode', { exact: true }).click();
    await expect(page.getByRole('switch', { name: 'Loot mode' })).toBeChecked();
    await expect(page.getByText('Looting adds items for free')).toBeVisible();
    await lantern().click();
    await expect(gold).toHaveText(String(before - 5));

    // Reload to see what was saved, not what the page remembers.
    await page.reload();
    await expect(gold).toHaveText(String(before - 5));
  });
});

test.describe('Shields on the character sheet', () => {
  // Armor and Shields p. 1-2: a tower shield gives +1 AC in melee and +3 against missiles.
  test('a worn tower shield shows a Missile AC above the AC', async ({ page }) => {
    await page.goto('/');
    const href = await page.locator('a[href^="/u/"][href*="/c/"]').first().getAttribute('href');
    if (!href) throw new Error('no character link on the home page; is the sample data seeded?');
    await page.goto(href);

    const value = (label: string) =>
      page
        .locator('.details__row')
        .filter({ has: page.getByText(label, { exact: true }) })
        .locator('.details__content');
    await expect(value('Missile AC')).toHaveCount(0);

    await page.getByRole('button', { name: 'Add Equipment' }).click();
    await page.getByText('Loot mode', { exact: true }).click();
    await page.locator('#equipment-selector').getByLabel('Filter accordion items').fill('Tower Shield');
    await page
      .locator('#equipment-selector .shop__item')
      .filter({ has: page.getByText('Tower Shield', { exact: true }) })
      .getByRole('button', { name: 'Add' })
      .click();
    await page.getByRole('button', { name: 'Shields (1)', expanded: false }).click(); // the sheet's own list, closed at first
    await page
      .locator('label')
      .filter({ has: page.getByRole('switch', { name: 'Toggle wearing Tower Shield' }) })
      .click(); // React Aria hides the input itself

    await expect(value('Missile AC')).toBeVisible(); // the sheet has caught up with the switch
    const melee = Number(await value('Armor Class').innerText());
    await expect(value('Missile AC')).toHaveText(String(melee + 2));
  });
});
