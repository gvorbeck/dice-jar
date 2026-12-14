// Every page, scanned with axe: the home page, each creation step, the sheet, the Commands dialog, the crew page and the phone sheet.
import { expect, test } from '@playwright/test';
import { expectAccessible, expectDiceJarCredit, expectSkipLink } from '@dice-jar/e2e-helpers';
import { command, createCharacter, startCharacter } from './helpers';

test('home, creation steps, sheet and crew page have no accessibility violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'CREATE CREW' })).toBeVisible();
  await expectAccessible(page);
  await expectDiceJarCredit(page);

  const { gameUrl } = await startCharacter(page, expectAccessible); // stats, class, skills, gear
  await expectAccessible(page); // identity
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Okafor');
  await page.getByRole('button', { name: 'FINISH CHARACTER' }).click();
  await expect(page.getByRole('heading', { name: 'Okafor' })).toBeVisible();
  await expectAccessible(page); // sheet
  await expectDiceJarCredit(page);

  await command(page, 'help');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'CLOSE' }).click();

  await page.getByRole('link', { name: '< BACK TO CREW' }).click();
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await expect(page.getByRole('heading', { name: 'CREW VITALS' })).toBeVisible();
  await expectAccessible(page);
  await expectDiceJarCredit(page);
});

test('the phone sheet has no accessibility violations', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createCharacter(page);
  await expect(page.getByRole('tablist', { name: 'Sheet sections' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('tab', { name: 'LOG' }).click();
  await expectAccessible(page);
});

test('the skip link moves focus to the page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'CREATE CREW' })).toBeVisible();
  await expectSkipLink(page);
});

test('the ship manifest and the crew page with a ship have no accessibility violations', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'CREATE CREW' }).click();
  await page.getByRole('combobox', { name: 'Ship to add' }).selectOption({ label: 'Corvette (Gauss FAC-Grendel)' });
  await page.getByRole('button', { name: 'ADD SHIP' }).click();
  await expect(page.getByRole('textbox', { name: 'Ship Identifier' })).toBeVisible();
  await page.getByRole('button', { name: 'ROLL STARTING REPAIRS' }).click();
  await page.getByRole('button', { name: 'Increase Incoming MDMG' }).click();
  await page.getByRole('button', { name: 'TAKE HIT' }).click();
  await expectAccessible(page);
  await page.getByRole('link', { name: '< BACK TO CREW' }).click();
  await expect(page.getByRole('heading', { name: 'SHIPS' })).toBeVisible();
  await expectAccessible(page);
});
