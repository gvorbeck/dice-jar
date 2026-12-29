// What the character sheet keeps, read on the server: the lists that two devices share, and the changes that touch more than one field.
import { expect, test, type Page } from '@playwright/test';
import { adminDb } from '@dice-jar/admin';
import { freshPage } from '@dice-jar/e2e-helpers';
import { createGame, openTab } from './helpers';

const sheetOf = (id: string) => adminDb('demo-stonetop').doc(`games/${id}/characters/hero`);
const dataOf = async (id: string) => (await sheetOf(id).get()).data()!['data'] as Record<string, unknown>;
/** Opens a sheet that has these values. */
const openSheet = async (page: Page, playbook: string, data: Record<string, unknown>) => {
  const id = await createGame(page);
  await sheetOf(id).set({ id: 'hero', name: 'Wren', playbook, level: 1, order: 0, data: { statXp: '0', statLevel: '1', ...data } });
  await page.goto(`/g/${id}/c/hero`);
  return id;
};

test('two devices each add a follower and an arcanum at the same time, and the server keeps all four', async ({ page, browser }) => {
  const id = await openSheet(page, 'fox', { inserts: ['Followers'] });
  const other = await freshPage(browser);
  await other.goto(`/g/${id}/c/hero`);
  const both = [page, other];

  await Promise.all(both.map((p) => openTab(p, 'Followers')));
  await Promise.all(both.map((p) => p.getByRole('button', { name: 'Add Follower' }).click()));
  const followers = async () => ((await dataOf(id))['playbookFeatures'] as { followers?: unknown[] } | undefined)?.followers?.length;
  await expect.poll(followers, { timeout: 15_000 }).toBe(2);

  await Promise.all(both.map((p) => openTab(p, 'Arcana')));
  await page.evaluate(() => (Math.random = () => 0)); // the two devices draw different arcana
  await other.evaluate(() => (Math.random = () => 0.99));
  await Promise.all(both.map((p) => p.getByRole('button', { name: /^Add a? ?random minor arcanum$/ }).click()));
  await expect.poll(async () => ((await dataOf(id))['arcanaMinor'] as unknown[] | undefined)?.length, { timeout: 15_000 }).toBe(2);
  expect(await followers()).toBe(2);
  await other.context().close();
});

test('a dog opens the Followers insert, and the removal of the insert takes its followers after a warning', async ({ page }) => {
  const id = await openSheet(page, 'blessed', {});
  await page.locator('label', { hasText: 'Mastiffs' }).click();
  await expect.poll(async () => (await dataOf(id))['inserts']).toEqual(['Followers']);
  await openTab(page, 'Followers');
  await page.getByRole('button', { name: 'Add Follower' }).click();
  await expect.poll(async () => JSON.stringify((await dataOf(id))['playbookFeatures'])).toContain('followers');

  await page.getByRole('button', { name: 'Remove Followers' }).click();
  await expect(page.getByText('All followers and their data will be permanently lost.')).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Yes' }).click();
  await expect.poll(async () => (await dataOf(id))['inserts']).toEqual([]);
  await expect.poll(async () => (await dataOf(id))['playbookFeatures'] ?? {}).toEqual({});
});

test('a new background clears the choices of the old one, and Undo brings both back', async ({ page }) => {
  const id = await openSheet(page, 'blessed', { background: 'initiate', backgroundChoices: ['seren'] });
  const background = async () => {
    const { background, backgroundChoices } = await dataOf(id);
    return [background, backgroundChoices];
  };
  await expect(page.getByRole('radio', { name: 'Initiate' })).toBeChecked();
  await page.getByRole('region', { name: 'Background' }).getByRole('button', { name: 'Background' }).click(); // the panel shows only the choice until it opens
  await page.locator('label', { hasText: 'Vessel' }).click();
  await expect.poll(background).toEqual(['vessel', []]);
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  await expect.poll(background).toEqual(['initiate', ['seren']]);
});

// Staff of the Lidless Orb: the second mark locks a debility, and it hangs from the first one.
test('a consequence locks a debility, and the mark above it takes both back', async ({ page }) => {
  const orb = { id: 'staff-of-the-lidless-orb', marksValue: 5, everUnlocked: true, mysteryMovesChecked: {} };
  const id = await openSheet(page, 'seeker', { arcanaMajor: [{ ...orb, consequencesMarked: { 'orb-eye-1': true } }] });
  const kept = async () => {
    const { debilityMiserable, debilityMiserableLocked, arcanaMajor } = await dataOf(id);
    const marks = (arcanaMajor as { consequencesMarked: Record<string, boolean> }[])[0]!.consequencesMarked;
    return [debilityMiserable, debilityMiserableLocked, marks['orb-eye-1'], marks['orb-eye-1a']];
  };
  await openTab(page, 'Arcana');
  await page.getByRole('tab', { name: /^Major Arcana/ }).click();
  await page.locator('label.choice', { hasText: 'Your other eye withers' }).click();
  await expect.poll(kept).toEqual([true, true, true, true]);
  await openTab(page, 'PC Playbook');
  await expect(page.getByRole('checkbox', { name: /miserable/ })).toBeDisabled();

  await openTab(page, 'Arcana');
  await page.getByRole('tab', { name: /^Major Arcana/ }).click();
  await page.locator('label.choice', { hasText: 'One of your eyes becomes' }).click();
  await expect.poll(kept).toEqual([false, false, false, false]);
});
