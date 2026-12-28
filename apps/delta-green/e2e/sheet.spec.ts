// The rules of the live sheet that a player sees, on a stored Agent: HP, WP and every stat 10, SAN 50, Breaking Point 40, one Bond.
import { adminDb } from '@dice-jar/admin';
import { serveAlerts } from '@dice-jar/e2e-helpers';
import { newGame } from '@dice-jar/firebase';
import { expect, test, type Page } from '@playwright/test';
import { hp } from './helpers';
import { agent } from '../test/stored';

test.beforeEach(({ context }) => Promise.all([context.route('**/*.cloudfunctions.net/**', (r) => r.abort()), serveAlerts(context)]));

/** Opens the stored Agent with some values of its sheet changed. */
const open = async (page: Page, what: string, live: Partial<typeof agent.live> = {}) => {
  const id = `e2e-${what}-${Date.now()}`;
  const game = adminDb('demo-delta-green').doc(`games/${id}`);
  await game.set(newGame());
  await game
    .collection('agents')
    .doc('a')
    .set({ ...agent, live: { ...agent.live, ...live } });
  await page.goto(`/g/${id}/c/a`);
  await expect(hp(page)).toBeVisible();
  return { id, game, labels: async () => (await game.collection('rolls').get()).docs.map((d) => d.get('label') as string) };
};
/** Every die of the page falls the same from now on: 0 is the lowest face, 0.999 the highest. */
const dice = (page: Page, at: number) => page.evaluate((value) => void (Math.random = () => value), at);
const press = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, ...(typeof name === 'string' && { exact: true }) }).click();
const value = (page: Page, name: string) => page.getByRole('group', { name, exact: true }).locator('output');
const result = (page: Page) => page.locator('.result');

// Agent's Handbook p. 44
test('a fumble shows its costs until one is paid, it is dismissed, or the next roll comes', async ({ page }) => {
  await open(page, 'fumble');
  const costs = page.locator('.fumble');
  await expect(costs).toHaveCount(0);
  await dice(page, 0.999);
  await press(page, /^Medicine/);
  await expect(costs).toContainText('Fumble on Medicine');
  for (const cost of ['Strain: −1D6 HP', 'Burnout: −1D6 WP', 'Exhaustion', 'Distraction: next test −20%'])
    await expect(costs.getByRole('button', { name: cost, exact: true })).toBeVisible();
  await press(page, 'Dismiss');
  await expect(costs).toHaveCount(0);

  await press(page, /^Medicine/);
  await expect(costs).toBeVisible();
  await dice(page, 0);
  await press(page, /^Medicine/);
  await expect(costs).toHaveCount(0);

  await dice(page, 0.999);
  await press(page, /^Medicine/);
  await press(page, 'Strain: −1D6 HP');
  await expect(hp(page)).toHaveText('4 / 10');
  await expect(costs).toHaveCount(0);
});

test('distraction takes 20% from the next test, and Luck does not use it up', async ({ page }) => {
  await open(page, 'distraction');
  await dice(page, 0.999);
  await press(page, /^Strength/);
  await press(page, 'Distraction: next test −20%');
  const note = page.getByText('Distracted: the next test is at −20%.');
  await expect(note).toBeVisible();
  await dice(page, 0.5);
  await press(page, /^Luck/);
  await expect(result(page)).toContainText('Luck: 50%');
  await expect(note).toBeVisible();
  await press(page, /^Strength/);
  await expect(result(page)).toContainText(/: 30%/);
  await expect(note).toBeHidden();
  await press(page, /^Strength/);
  await expect(result(page)).toContainText(/: 50%/);
});

test('penalties add up, and at 0 WP no test succeeds (p. 47)', async ({ page }) => {
  await open(page, 'penalty', { exhausted: true, wp: 2 });
  await expect(page.getByText(/^Exhausted: −20%/)).toBeVisible();
  await expect(page.getByText(/^1–2 WP: emotional breakdown/)).toBeVisible();
  await press(page, 'Increase Penalty %');
  await press(page, /^Medicine/);
  const full = agent.character.custom.points[7]!; // Medicine has a base of 0%
  await expect(result(page)).toContainText(`Medicine: ${full - 50}%`);
  await press(page, 'Decrease WP');
  await press(page, 'Decrease WP');
  await expect(page.getByText(/^0 WP: the Handler controls the Agent/)).toBeVisible();
  await dice(page, 0);
  await press(page, /^Strength/);
  await expect(result(page)).toContainText(/fail|fumble/i);
});

test('a failed skill gets a check that the player can remove, and Undo brings it back (p. 28)', async ({ page }) => {
  await open(page, 'check');
  const check = page.locator('label.choice', { hasText: 'Failed this session' });
  await dice(page, 0.9);
  await press(page, /^Medicine/);
  await expect(check).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'End session: advance 1 checked' })).toBeEnabled();
  await check.click();
  await expect(check).toHaveCount(0);
  await press(page, /^Undo/);
  await expect(check).toHaveCount(1);
  await dice(page, 0);
  await press(page, 'End session: advance 1 checked');
  await expect(result(page)).toContainText('Medicine +1');
  await expect(check).toHaveCount(0);
});

test('a waiting SAN loss survives other rolls, goes onto a Bond more than once, and is then taken (p. 74)', async ({ page }) => {
  const { labels } = await open(page, 'loss');
  const waits = page.locator('.pending');
  await page.getByRole('textbox', { name: 'Loss', exact: true }).fill('nonsense');
  await press(page, 'Roll SAN loss');
  await expect(waits).toHaveCount(0);
  await expect(result(page)).toContainText('SAN (loss):');
  await page.getByRole('textbox', { name: 'Loss', exact: true }).fill('0/1D6');
  await dice(page, 0.8); // a failed test, and 5 on the die
  await press(page, 'Roll SAN loss');
  await expect(waits).toContainText('5 SAN to lose (violence)');
  await press(page, /^Luck/);
  await expect(waits).toContainText('5 SAN to lose');
  await dice(page, 0);
  await press(page, 'Project onto Bond (1D4 WP)');
  await expect(waits).toContainText('4 SAN to lose');
  await press(page, 'Project onto Bond (1D4 WP)');
  await expect(waits).toContainText('3 SAN to lose');
  await expect(value(page, 'WP')).toHaveText('8 / 10');
  await expect(value(page, 'Ada')).toHaveText('8 / 10');
  await press(page, 'Apply');
  await expect(waits).toHaveCount(0);
  await expect(value(page, 'SAN')).toHaveText('47 / 99');
  await press(page, 'Repress insanity (1D4 WP)');
  await expect(value(page, 'WP')).toHaveText('7 / 10');
  // The bot writes the same labels, so one log reads as one.
  await expect.poll(async () => (await labels()).sort()).toEqual(['Luck', 'SAN (loss)', 'SAN (repress)']);
});

test('rest and sleep are once a day, first aid is once for each injury, and New day opens the day again (pp. 47, 55)', async ({ page }) => {
  await open(page, 'rest', { hp: 5, wp: 5, exhausted: true, statLoss: { STR: 2 } });
  await dice(page, 0);
  await press(page, 'Heal 1D4');
  await expect(hp(page)).toHaveText('6 / 10');
  await expect(page.getByRole('button', { name: /^Heal 1D4/ })).toBeDisabled();
  await press(page, "Full night's sleep");
  await expect(value(page, 'WP')).toHaveText('6 / 10');
  await expect(value(page, 'STR lost')).toHaveText('1');
  await expect(page.getByText(/^Exhausted: −20%/)).toBeHidden();
  await expect(page.getByRole('button', { name: /^Full night's sleep/ })).toBeDisabled();
  await press(page, 'New day');
  await expect(page.getByRole('button', { name: /^Full night's sleep/ })).toBeEnabled();
  await press(page, 'Decrease HP');
  await expect(page.getByRole('button', { name: /^Heal 1D4/ })).toBeEnabled();
});

test('the sheet warns at low HP and at the Breaking Point, and a failed injury test costs a stat (p. 55)', async ({ page }) => {
  await open(page, 'injury', { hp: 3, san: 41 });
  const injury = page.getByRole('button', { name: /^CON×5 injury test/ });
  await expect(injury).toBeDisabled();
  await press(page, 'Decrease HP');
  await expect(page.getByText(/^2 HP or fewer: unconscious/)).toBeVisible();
  await dice(page, 0.9);
  await injury.click();
  await expect(injury).toBeDisabled();
  await page.locator('.injury').getByRole('button', { name: 'DEX', exact: true }).click();
  await expect(page.locator('.injury')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Dexterity/ })).not.toContainText('10 · 50%');
  await press(page, 'Decrease HP');
  await press(page, 'Decrease HP');
  await expect(page.getByText(/^0 HP: dead/)).toBeVisible();
  await expect(page.getByText('SAN at or below breaking point.')).toBeHidden();
  await press(page, 'Decrease SAN');
  await expect(page.getByText('SAN at or below breaking point.')).toBeVisible();
});

test('a disorder can take the place of a motivation (p. 69)', async ({ page }) => {
  const { game } = await open(page, 'mind');
  await game
    .collection('agents')
    .doc('a')
    .update({ 'character.motivations': ['My garden'] });
  const mind = page.getByRole('region', { name: 'Mind' });
  await expect(mind.getByRole('definition').first()).toHaveText('My garden');
  await mind.getByLabel('New disorder').fill('Insomnia');
  await mind.getByLabel('Motivation it replaces').selectOption('My garden');
  await press(page, 'Add disorder');
  await expect(mind.getByRole('definition')).toHaveText(['none left', 'Insomnia']);
});

test('the search finds a skill, and the link of the agent can be copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, 'link');
  const skills = page.getByRole('region', { name: 'Skills' });
  await page.getByRole('searchbox', { name: 'Search skills' }).fill('medic');
  await expect(skills.locator('.score')).toHaveCount(1);
  await page.getByRole('searchbox', { name: 'Search skills' }).fill('zzz');
  await expect(skills).toContainText('No skill matches “zzz”.');
  await press(page, 'Copy agent link');
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
});

test('the creator opens at the step where the player left it, and Alt+I asks before an import', async ({ page }) => {
  await open(page, 'step');
  await press(page, 'Edit agent');
  await page.getByRole('button', { name: /Bonds/ }).click();
  await expect(page).toHaveURL(/#bonds$/);
  await page.getByRole('link', { name: /^Back to game/ }).click();
  await page.getByRole('link', { name: 'Grace' }).first().click();
  await press(page, 'Edit agent');
  await expect(page).toHaveURL(/#bonds$/);
  await page.keyboard.press('Alt+KeyI');
  const ask = page.getByRole('alertdialog', { name: 'Import an agent' });
  await expect(ask).toBeVisible();
  await ask.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('textbox', { name: 'Bond 1, score 10' }).press('Alt+KeyI'); // a letter on some keyboards
  await expect(ask).toBeHidden();
});
