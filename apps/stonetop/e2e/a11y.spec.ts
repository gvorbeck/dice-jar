// Every page, scanned with axe: home, game, GM playbook, steading, a character sheet and the not-found page.
import { expect, test } from '@playwright/test';
import { expectAccessible, expectDiceJarCredit, expectSkipLink } from '@dice-jar/e2e-helpers';
import { addCharacter, createGame, openMoves, openTab, party, startResident } from './helpers';

test('every page has no accessibility violations', async ({ page }) => {
  test.setTimeout(120_000); // fifteen axe scans in one test overrun the 30 s default on a CI runner
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Create Game' })).toBeVisible();
  await expectAccessible(page);
  await expectDiceJarCredit(page);

  const id = await createGame(page);
  await expectAccessible(page); // empty game
  await expectDiceJarCredit(page);

  await addCharacter(page, 'The Blessed');
  await expectAccessible(page); // game with a character
  await expectDiceJarCredit(page);

  await page.goto(`/g/${id}/c/blessed`);
  await expectAccessible(page);
  await expectDiceJarCredit(page);
  await openMoves(page);
  await expectAccessible(page); // the moves that everybody has
  for (const tab of ['Inventory', 'Arcana']) {
    await openTab(page, tab);
    await expectAccessible(page);
  }

  await page.getByRole('tab', { name: /^Major Arcana/ }).click();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Add an insert' }).click();
  await expectAccessible(page); // the list of inserts
  await page.getByRole('button', { name: 'Cancel' }).click();

  await page.goto(`/g/${id}/gm`);
  await expectAccessible(page);
  await expectDiceJarCredit(page);

  await page.goto(`/g/${id}/gm#threats`);
  await page.getByRole('button', { name: 'Add threat' }).click();
  await page.getByRole('textbox', { name: 'Name *' }).fill('The Blight');
  await expectAccessible(page); // the form of a threat
  await page.getByRole('button', { name: 'Save threat' }).click();
  await page.getByRole('button', { name: /^The Blight/ }).click();
  await page.getByRole('button', { name: 'Add portent' }).click();
  await expectAccessible(page); // a threat open, with a portent

  await page.goto(`/g/${id}/steading`);
  await expectAccessible(page);
  await openTab(page, 'NPCs');
  await startResident(page, 'Mara');
  await expectAccessible(page); // the form of a person
  await page.getByRole('button', { name: 'Save NPC' }).click();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Mark Mara as dead' }).click();
  await expectAccessible(page);
  await expectDiceJarCredit(page);

  await page.goto('/no/such/page');
  await expectAccessible(page);
  await expectDiceJarCredit(page);
});

test('home, game and a character sheet have no accessibility violations in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expectAccessible(page);
  const id = await createGame(page);
  await expectAccessible(page);
  await addCharacter(page, 'The Blessed');
  await page.goto(`/g/${id}/c/blessed`);
  await expectAccessible(page);
});

test('the skip link moves focus past the header, and navigating focuses the new page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Create Game' })).toBeVisible();
  await expectSkipLink(page);

  await createGame(page);
  await addCharacter(page, 'The Blessed');
  await party(page).getByRole('link', { name: 'The Blessed' }).click(); // an in-app navigation
  await expect(page).toHaveURL(/\/blessed$/);
  await expect(page.getByRole('main')).toBeFocused();
});
