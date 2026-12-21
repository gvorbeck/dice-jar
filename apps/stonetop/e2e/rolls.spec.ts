import { adminDb } from '@dice-jar/admin';
import { expect, test } from '@playwright/test';
import { addCharacter, createGame, serverGame } from './helpers';

// Fifty rolls already in the log, oldest first, in the shape the rules allow.
const seedRolls = async (id: string) => {
  const rolls = adminDb('demo-stonetop').collection(`games/${id}/rolls`);
  const start = Date.now() - 60 * 60 * 1000;
  await Promise.all(
    Array.from({ length: 50 }, (_, i) =>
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
  await page.goto(`/game/${id}/blessed`);
  await page.getByRole('button', { name: 'Basic Moves' }).click();
  await page.getByRole('button', { name: 'Roll +STR' }).first().click();
  await expect.poll(async () => (await serverGame(id)).rolls.length, { timeout: 15_000 }).toBe(51);
  await page.waitForTimeout(2000); // a trim, if any, runs after the server accepts the roll
  expect((await serverGame(id)).rolls.length).toBe(51);

  await page.goto(`/game/${id}`);
  const log = page.locator('.roll-log-row');
  await expect(log).toHaveCount(50);
  await expect(log.first()).not.toContainText('Seed');
  await expect(page.getByText('Seed 0', { exact: true })).toHaveCount(0);
});
