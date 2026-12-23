import { adminDb, seedSupporterGame } from '@dice-jar/admin';
import { answerCall } from '@dice-jar/e2e-helpers';
import { expect, test, type Page } from '@playwright/test';
import { addCharacter, createGame } from './helpers';

// A new game as the app makes it (src/lib/game.ts), with a year of premium.
const premiumGame = async (id: string) => {
  const game = { name: 'Premium Steading', createdAt: Date.now(), characters: [], schemaVersion: 2 };
  await seedSupporterGame(adminDb('demo-stonetop').doc(`games/${id}`), game);
};
const mark = (page: Page) => page.getByRole('heading', { level: 2 }).getByRole('img', { name: 'Premium game' });

test('a new game has no export or import, and its premium section is open', async ({ page }) => {
  await createGame(page);
  await expect(page.getByRole('button', { name: 'Export game data' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Import game data from a backup file' })).toHaveCount(0);
  const premium = page.getByRole('region', { name: 'Premium', exact: true });
  await expect(premium.getByText('Premium is off. A supporter code turns on these features for everyone in this game:')).toBeVisible();
  await expect(premium.getByRole('listitem')).toHaveText([
    'Game backups',
    'Printable character sheets',
    'The whole roll log',
    'More than 5 characters',
    'A password for the game',
  ]);
  await expect(premium.getByRole('link', { name: 'Get a supporter code' })).toHaveAttribute('href', /^https:\/\/buy\.polar\.sh\/polar_cl_/);
  await expect(premium.getByRole('link', { name: 'Manage subscription' })).toHaveAttribute('href', 'https://polar.sh/dice-jar/portal');
  await expect(page.getByRole('img', { name: 'Premium game' })).toHaveCount(0);
});

test('the Turn on button shows a spinner while the code is checked', async ({ page }) => {
  let answer = () => {};
  const asked = new Promise<void>((done) => (answer = done));
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await page.route('**/supporterActivate', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    await asked;
    return route.fulfill({
      status: 400,
      headers: cors,
      json: { error: { status: 'INVALID_ARGUMENT', message: 'That code is not valid.' } },
    });
  });
  await createGame(page);
  await page.getByLabel('Supporter code').fill('DICE-1');
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.locator('.supporter__submit .btn__spinner')).toBeVisible();
  // The shared Button reads out its waiting text without drawing it under the spinner.
  expect((await page.locator('.supporter__submit').getByText('Loading...').boundingBox())?.width).toBeLessThanOrEqual(1);
  answer();
  await expect(page.getByText('That code is not valid.')).toBeVisible();
  await expect(page.locator('.btn__spinner')).toHaveCount(0);
});

test('a game with premium is marked, and its premium section is last and closed', async ({ page }) => {
  await premiumGame('e2e-premium');
  await page.goto('/game/e2e-premium');
  await expect(mark(page)).toBeVisible();
  const premium = page.getByRole('region', { name: 'Premium: Active' });
  await expect(page.locator('main section').last()).toHaveAttribute('aria-labelledby', (await premium.getAttribute('aria-labelledby'))!);
  await expect(premium.getByText(/^Premium is on/)).toBeHidden();
  await premium.getByRole('button', { name: 'Premium: Active' }).click();
  await expect(premium.getByText(/^Premium is on for everyone in this game\./)).toBeVisible();
  await expect(premium.getByRole('button', { name: 'Revoke' })).toBeVisible();
});

test('a game with premium exports a file that imports back, and keeps premium', async ({ page }) => {
  await premiumGame('e2e-premium-io');
  await page.goto('/game/e2e-premium-io');
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export game data' }).click();
  const file = await (await downloaded).path();

  await page.locator('input[type="file"]').setInputFiles(file);
  await page.getByRole('button', { name: 'Replace game data' }).click();
  await expect(page.getByText('Game data restored from backup.').first()).toBeVisible();

  // Reload to see what was saved, not what the page remembers.
  await page.reload();
  await expect(mark(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Export game data' })).toBeVisible();
});

test('a character sheet prints only when the game has premium', async ({ page }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Fox');
  await page.goto(`/game/${id}/fox`);
  const print = page.getByRole('button', { name: 'Print / PDF' });
  await expect(page.getByRole('heading', { level: 2 })).toBeVisible();
  await expect(print).toHaveCount(0);
  await premiumGame(id);
  await page.evaluate(() => (window.print = () => document.body.setAttribute('data-printed', '')));
  await print.click();
  await expect(page.locator('body[data-printed]')).toHaveCount(1);
});

test('a printed sheet hides the page tools and keeps each move and choice on one page', async ({ page }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Fox');
  await page.goto(`/game/${id}/fox`);
  await expect(page.getByRole('heading', { level: 2 })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  for (const tool of [
    page.locator('.save-status'),
    page.getByRole('toolbar', { name: 'Formatting' }),
    page.getByRole('button', { name: 'Collapse Introductions' }),
    page.getByText('Selected only'),
    page.getByRole('button', { name: 'Basic Moves' }), // a closed group prints nothing
  ])
    await expect(tool).toBeHidden();
  const breaks = await page.evaluate(() =>
    ['.move', '.radio-label', '.checkbox-label', '.stats-stat-row'].map((s) => getComputedStyle(document.querySelector(s)!).breakInside),
  );
  expect(breaks).toEqual(['avoid', 'avoid', 'avoid', 'avoid']);
  const hint = await page
    .getByPlaceholder(/^Write your answer/)
    .first()
    .evaluate((el) => getComputedStyle(el, '::placeholder').color);
  expect(hint).toBe('rgba(0, 0, 0, 0)'); // paper has no empty-field hints
});

test('a free game holds 5 characters, premium lifts the limit, and a game that loses premium keeps its sixth', async ({ page }) => {
  test.setTimeout(90_000);
  const add = page.getByRole('button', { name: 'Add Character Playbook' });
  const limit = page.getByText('A free game holds 5 characters. Premium removes the limit.');
  const id = await createGame(page);
  for (const playbook of ['The Blessed', 'The Fox', 'The Heavy', 'The Judge']) await addCharacter(page, playbook);
  await expect(limit).toHaveCount(0);
  await addCharacter(page, 'The Lightbearer');
  await expect(add).toBeDisabled();
  await expect(limit).toBeVisible();

  const game = adminDb('demo-stonetop').doc(`games/${id}`);
  await game.update({ supporterUntil: Date.now() + 60 * 60 * 1000 });
  await expect(add).toBeEnabled();
  await expect(limit).toHaveCount(0);
  await addCharacter(page, 'The Marshal');

  await game.update({ supporterUntil: Date.now() - 1000 }); // premium ends
  await expect(page.getByRole('link', { name: /The Marshal Playbook/ })).toBeVisible();
  await expect(add).toBeDisabled();
  await page.getByRole('button', { name: /^Remove The Marshal/ }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /^Remove/ })
    .click();
  await expect(page.getByRole('link', { name: /The Marshal Playbook/ })).toBeHidden();
  await expect(add).toBeDisabled(); // the freed slot is past the limit
  await expect(limit).toBeVisible();
});

test('a locked game asks for its password, and the right one lets this browser in', async ({ page }) => {
  const gameId = `e2e-locked-${Date.now()}`;
  const game = adminDb('demo-stonetop').doc(`games/${gameId}`);
  await premiumGame(gameId);
  await game.update({ locked: true });
  await answerCall(page, 'supporterRefresh', async () => ({ until: Date.now() + 60 * 60 * 1000 }));
  await answerCall(page, 'gameUnlock', async (uid) => {
    await game.collection('members').doc(uid).set({ at: Date.now() });
    return { locked: true };
  });
  await page.goto(`/game/${gameId}/gm`);
  await expect(page.getByRole('button', { name: 'Unlock' })).toBeVisible(); // a sheet in the game is locked too
  await page.goto(`/game/${gameId}`);
  await expect(page.getByRole('heading', { name: 'Locked game' })).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill('open sesame');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('heading', { name: /Premium Steading/ }).first()).toBeVisible();
});

test('a premium game sets a password, and the browser that set it stays in', async ({ page }) => {
  const gameId = `e2e-lock-${Date.now()}`;
  const game = adminDb('demo-stonetop').doc(`games/${gameId}`);
  await premiumGame(gameId);
  await answerCall(page, 'gameLock', async (uid) => {
    await game.collection('members').doc(uid).set({ at: Date.now() });
    await game.update({ locked: true });
    return { locked: true };
  });
  await page.goto(`/game/${gameId}`);
  const lock = page.getByRole('region', { name: 'Password' });
  await expect(lock.getByText(/^With a password, only players who type it/)).toBeVisible();
  await lock.getByLabel('New password').fill('open sesame');
  await lock.getByRole('button', { name: 'Set password' }).click();
  await expect(lock.getByRole('button', { name: 'Remove password' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: /Premium Steading/ }).first()).toBeVisible();
});
