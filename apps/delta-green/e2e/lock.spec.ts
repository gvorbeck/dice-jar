import { answerCall, serveAlerts } from '@dice-jar/e2e-helpers';
import { adminDb } from '@dice-jar/admin';
import { expect, test } from '@playwright/test';

// Offline apart from the emulators; a test's own answerCall routes come later, so they win.
test.beforeEach(({ context }) => Promise.all([context.route('**/*.cloudfunctions.net/**', (r) => r.abort()), serveAlerts(context)]));

const newGame = async (locked: boolean) => {
  const id = `e2e-lock-${Date.now()}-${locked}`;
  const game = adminDb('demo-delta-green').doc(`games/${id}`);
  await game.set({ createdAt: Date.now(), schemaVersion: 1, ...(locked && { locked }) });
  return { id, game };
};

test('a locked game asks for its password, and the right one lets this browser in', async ({ page }) => {
  const { id, game } = await newGame(true);
  await answerCall(page, 'gameUnlock', async (uid) => {
    await game.collection('members').doc(uid).set({ at: Date.now() });
    return { locked: true };
  });
  await page.goto(`/g/${id}/a/someagent`);
  await expect(page.getByRole('button', { name: 'Unlock' })).toBeVisible(); // a sheet in the game is locked too
  await page.goto(`/g/${id}`);
  await page.getByLabel('Password', { exact: true }).fill('open sesame');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('button', { name: 'New agent' })).toBeVisible();
});

test('a game sets a password, and the browser that set it stays in', async ({ page }) => {
  const { id, game } = await newGame(false);
  await answerCall(page, 'gameLock', async (uid) => {
    await game.collection('members').doc(uid).set({ at: Date.now() });
    await game.update({ locked: true });
    return { locked: true };
  });
  await page.goto(`/g/${id}`);
  await page.getByRole('button', { name: /PASSWORD/ }).click();
  await page.getByLabel('New password').fill('open sesame');
  await page.getByRole('button', { name: 'Set password' }).click();
  await expect(page.getByRole('button', { name: 'Remove password' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'New agent' })).toBeVisible();
});
