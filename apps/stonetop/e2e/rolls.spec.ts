import { adminDb, seedSupporterGame } from '@dice-jar/admin';
import { expectAccessible } from '@dice-jar/e2e-helpers';
import { expect, test } from '@playwright/test';
import { addCharacter, createGame, serverGame } from './helpers';

// Rolls already in the log, oldest first, in the shape the rules allow.
const seedRolls = async (id: string, count = 50) => {
  const rolls = adminDb('demo-stonetop').collection(`games/${id}/rolls`);
  const start = Date.now() - 60 * 60 * 1000;
  await Promise.all(
    Array.from({ length: count }, (_, i) =>
      rolls.doc(`seed-${i}`).set({
        id: `seed-${i}`,
        characterId: 'nobody',
        characterName: `Seed ${i}`,
        moveName: 'Defy Danger',
        stat: 'STR',
        dice: [3, 3],
        mod: 0,
        total: 6,
        mode: 'normal',
        createdAt: start + i * 1000,
        order: i,
      }),
    ),
  );
};

test('the server keeps every roll, and the game page shows the newest 50', async ({ page }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await seedRolls(id);
  await page.goto(`/g/${id}/c/blessed`);
  await page.getByRole('button', { name: 'Basic Moves' }).click();
  await page.getByRole('button', { name: 'Roll +STR' }).first().click();
  await expect.poll(async () => (await serverGame(id)).rolls.length, { timeout: 15_000 }).toBe(51);
  await page.waitForTimeout(2000); // a trim, if any, runs after the server accepts the roll
  expect((await serverGame(id)).rolls.length).toBe(51);

  await page.goto(`/g/${id}`);
  const log = page.locator('.log__line');
  await expect(log).toHaveCount(50);
  await expect(log.first()).not.toContainText('Seed');
  await expect(page.getByText('Seed 0', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Show older rolls' })).toHaveCount(0);
});

test('a game with premium pages back through every older roll', async ({ page }) => {
  const id = `long-log-${Date.now()}`; // a retry gets a new game
  const game = { name: 'Long Log', createdAt: Date.now(), characters: [], schemaVersion: 2 };
  await seedSupporterGame(adminDb('demo-stonetop').doc(`games/${id}`), game);
  await seedRolls(id, 105);
  await page.goto(`/g/${id}`);
  const log = page.locator('.log__line');
  const older = page.getByRole('button', { name: 'Show older rolls' });
  await expect(log).toHaveCount(50);
  await older.click();
  await expect(log).toHaveCount(100);
  await older.click();
  await expect(log).toHaveCount(105);
  await expect(log.last()).toContainText('Seed 0');
  await expect(older).toHaveCount(0);
});

test('a restore drops the older rolls the page had shown', async ({ page }) => {
  const id = `restored-log-${Date.now()}`;
  const db = adminDb('demo-stonetop');
  const game = { name: 'Restored Log', createdAt: Date.now(), characters: [], schemaVersion: 2 };
  await seedSupporterGame(db.doc(`games/${id}`), game);
  await seedRolls(id, 105);
  await page.goto(`/g/${id}`);
  const log = page.locator('.log__line');
  await page.getByRole('button', { name: 'Show older rolls' }).click();
  await expect(log).toHaveCount(100);
  // A restore from another device: a new restore token, and a log without the older rolls.
  await Promise.all(Array.from({ length: 55 }, (_, i) => db.doc(`games/${id}/rolls/seed-${i}`).delete()));
  await db.doc(`games/${id}`).update({ restoreToken: 'another-restore' });
  await expect(log).toHaveCount(50);
  await expect(page.getByText('Seed 0', { exact: true })).toHaveCount(0);
});

test('rolls of the GM and the steading have their own names in the log', async ({ page }) => {
  const id = await createGame(page);
  for (const [i, path] of ['gm', 'steading'].entries()) {
    await page.goto(`/g/${id}/${path}`);
    await page.getByRole('button', { name: 'Dice', exact: true }).click();
    await page.getByRole('button', { name: 'd6', exact: true }).click();
    await page.getByRole('button', { name: 'Roll dice' }).click();
    await expect.poll(async () => (await serverGame(id)).rolls.length).toBe(i + 1);
  }
  await page.goto(`/g/${id}`);
  await expect(page.locator('.log__line', { hasText: 'GM' })).toHaveCount(1);
  await expect(page.locator('.log__line', { hasText: 'Steading' })).toHaveCount(1);
});

test('the dice wait at the edge of the screen, in reach from the top of the GM page', async ({ page }) => {
  const id = await createGame(page);
  await page.goto(`/g/${id}/gm`);
  const tab = page.getByRole('button', { name: 'Dice', exact: true });
  const roll = page.getByRole('button', { name: 'Roll dice' });
  await expect(tab).toBeInViewport();
  await expect(roll).toBeHidden();
  const above = await tab.evaluate((e) => {
    const { left, top } = e.getBoundingClientRect();
    return !!document.elementFromPoint(left + 20, top - 40)?.closest('.drawer');
  });
  expect(above, 'the closed drawer takes no click above its tab').toBe(false);
  await tab.click();
  await expect(roll).toBeInViewport();
  await page.getByRole('button', { name: 'd8', exact: true }).click();
  await roll.click();
  await expect(page.locator('.drawer').getByRole('listitem')).toHaveText(/d8.*\d/);
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(roll).toBeHidden();
  await expect(tab).toBeFocused();
});
