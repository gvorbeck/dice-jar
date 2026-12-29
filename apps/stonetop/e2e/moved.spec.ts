// Games live in subcollections (MIGRATION.md); a game still in the old shape is refused rather than shown half-empty.
import { freshPage } from '@dice-jar/e2e-helpers';
import { expect, test } from '@playwright/test';
import { addCharacter, addStoredCharacter, createGame, createOldShapeGame, moveGame, serverGame } from './helpers';

test('a new game shows its party to another device, and that device can change it', async ({ page, browser }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await addCharacter(page, 'The Fox');

  await expect.poll(async () => (await serverGame(id)).characters.length).toBe(2); // the other device only sees what reached the server
  const other = await freshPage(browser);
  await other.goto(`/g/${id}`);
  await expect(other.getByRole('link', { name: /The Blessed Playbook/ })).toBeVisible();
  await expect(other.getByRole('link', { name: /The Fox Playbook/ })).toBeVisible();

  await addCharacter(other, 'The Judge');
  await expect(other.getByRole('link', { name: /The Judge Playbook/ })).toBeVisible();

  // The first device sees the new character without reloading.
  await expect(page.getByRole('link', { name: /The Judge Playbook/ })).toBeVisible();

  const { game, characters } = await serverGame(id);
  expect(characters.map((c) => c.playbook)).toEqual(['blessed', 'fox', 'judge']);
  expect(game?.['characters']).toEqual([]); // nothing was saved back into the old array
  expect(game?.['schemaVersion']).toBe(2);
  await other.context().close();
});

test('the order of a new game party can be changed and is saved', async ({ page, browser }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await addCharacter(page, 'The Fox');
  await expect(page.getByRole('link', { name: /The Fox Playbook/ })).toBeVisible();

  await page.getByRole('button', { name: /^Move The Blessed .* down$/ }).focus();
  await page.keyboard.press('Enter');
  const links = (p: typeof page) => p.getByRole('gridcell').getByRole('link');
  await expect(links(page).first()).toContainText('The Fox');

  await expect.poll(async () => (await serverGame(id)).characters.map((c) => c.playbook)).toEqual(['fox', 'blessed']);
  const other = await freshPage(browser);
  await other.goto(`/g/${id}`);
  await expect(links(other).first()).toContainText('The Fox');
  expect((await serverGame(id)).characters.map((c) => c.playbook)).toEqual(['fox', 'blessed']);
  await other.context().close();
});

test('a character can be removed from a new game', async ({ page }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await addCharacter(page, 'The Fox');
  await expect(page.getByRole('link', { name: /The Fox Playbook/ })).toBeVisible();

  await page.getByRole('button', { name: /^Remove The Blessed/ }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /^Remove/ })
    .click();
  await expect(page.getByRole('link', { name: /The Blessed Playbook/ })).toBeHidden();
  await expect.poll(async () => (await serverGame(id)).characters.map((c) => c.playbook)).toEqual(['fox']);
});

test('a character sheet edit on a new game is saved to that character', async ({ page, browser }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');

  await page.goto(`/g/${id}/c/blessed`);
  const xp = page.getByLabel('XP', { exact: true });
  await xp.fill('3');
  await xp.blur();

  const other = await freshPage(browser);
  await other.goto(`/g/${id}/c/blessed`);
  await expect(other.getByLabel('XP', { exact: true })).toHaveValue('3');
  await expect.poll(async () => (await serverGame(id)).characters[0]?.data?.statXp).toBe('3');
  await other.context().close();
});

test('a game still in the old shape is not shown with its characters missing, and opens once it is moved', async ({ page }) => {
  const id = `old-shape-${Date.now()}`;
  await createOldShapeGame(id);
  await page.goto(`/g/${id}`);
  await expect(page.getByText(/couldn't be read/)).toBeVisible();

  await moveGame(id); // the open page finds out from its own listener
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible();
  await addCharacter(page, 'The Fox');
  await expect.poll(async () => (await serverGame(id)).characters.map((c) => c.playbook)).toEqual(['fox']);
});

test('sheet edits made offline are kept, and the last one is saved when the connection returns', async ({ page }) => {
  test.setTimeout(90_000); // the client waits out a reconnect backoff
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await expect.poll(async () => (await serverGame(id)).characters.length).toBe(1);

  await page.goto(`/g/${id}/c/blessed`);
  const xp = page.getByLabel('XP', { exact: true });
  await expect(xp).toBeVisible();
  await expect.poll(async () => (await serverGame(id)).characters[0]?.data?.statXp).toBe('0'); // the sheet's starting values have been saved
  await page.context().setOffline(true);
  for (const value of ['4', '5']) {
    await xp.fill(value);
    await xp.blur();
  }
  await expect(xp).toHaveValue('5');

  await page.context().setOffline(false);
  await expect.poll(async () => (await serverGame(id)).characters[0]?.data?.statXp, { timeout: 45_000 }).toBe('5');
});

test('two devices that pick the same playbook at once make one character', async ({ page, browser }) => {
  const id = await createGame(page);
  const other = await freshPage(browser);
  await other.goto(`/g/${id}`);
  // Both choose before either adds: the list drops a playbook once the party has it.
  for (const p of [page, other]) {
    await p.getByRole('button', { name: 'Add Character Playbook' }).click();
    await p.getByRole('dialog').getByLabel('Playbook').selectOption({ label: 'The Fox' });
  }
  await Promise.all([page, other].map((p) => p.getByRole('dialog').getByRole('button', { name: /^Add/ }).click()));
  await expect.poll(async () => (await serverGame(id)).characters.map((c) => c.playbook)).toEqual(['fox']);
  await expect(other.getByRole('link', { name: /The Fox Playbook/ })).toHaveCount(1);
  await other.context().close();
});

test('a playbook that is added again starts with no notes of the removed character', async ({ page }) => {
  test.setTimeout(90_000);
  const id = await createGame(page);
  await addCharacter(page, 'The Fox');
  await page.getByRole('link', { name: /The Fox Playbook/ }).click();
  const notes = page.getByRole('textbox', { name: 'Notes', exact: true });
  await notes.click();
  await page.keyboard.type('Owes the miller');
  await notes.blur();
  // A note saves on blur only once its typing lock is taken, and else when typing has paused a while.
  await expect.poll(async () => JSON.stringify((await serverGame(id)).game?.['notes']), { timeout: 30_000 }).toContain('Owes the miller');

  await page.goto(`/g/${id}`);
  await page.getByRole('button', { name: /^Remove The Fox/ }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /^Remove/ })
    .click();
  await expect.poll(async () => (await serverGame(id)).characters.length).toBe(0);
  await addCharacter(page, 'The Fox');
  expect((await serverGame(id)).game?.['notes']).toEqual({});
});

test('old links of a game go to its new address, keep the open tab, and Back does not stop on the old one', async ({ page }) => {
  const id = await createGame(page);
  for (const [old, now] of [
    ['', ''],
    ['/gm#threats', '/gm#threats'],
    ['/steading', '/steading'],
  ]) {
    await page.goto('/');
    await page.goto(`/game/${id}${old}`);
    await expect(page).toHaveURL(new RegExp(`/g/${id}${now}(#|$)`));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('button', { name: 'Create Game' })).toBeVisible();
  }
});

test('an old link to a playbook opens the character that has it, whatever its ID is, or the game when nobody has it', async ({ page }) => {
  const id = await createGame(page);
  await page.goto('/'); // the copy of this browser has no character yet
  await addStoredCharacter(id, { id: 'char-1', name: 'Wren', playbook: 'blessed' });
  await page.goto(`/game/${id}/blessed#inventory`);
  await expect(page).toHaveURL(new RegExp(`/g/${id}/c/char-1#inventory$`));
  await expect(page.getByRole('heading', { name: 'Wren' })).toBeVisible();

  await page.goto(`/game/${id}/fox`);
  await expect(page).toHaveURL(new RegExp(`/g/${id}$`));
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible();
});
