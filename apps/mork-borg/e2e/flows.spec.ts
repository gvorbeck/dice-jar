import { readFileSync } from 'node:fs';
import { adminDb, seedSupporterGame } from '@dice-jar/admin';
import { answerCall, freshPage } from '@dice-jar/e2e-helpers';
import { newGame } from '@dice-jar/firebase';
import { expect, test } from '@playwright/test';
import { counter, createCharacter, finishCharacter, startCharacter } from './helpers';

test('a character goes from creation to the roll log', async ({ page }) => {
  const { gameUrl } = await createCharacter(page);
  await expect(page.getByText('Heretical Priest').first()).toBeVisible();
  await expect(page.getByText('May use Powers while wearing medium armor (p. 54).').first()).toBeVisible();

  await page.getByRole('button', { name: 'Roll d20' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Test (STR)' })).toBeVisible();
  await page.getByLabel('Roll type').selectOption('defence');
  await page.getByRole('button', { name: 'Roll d20' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Defence (AGI)' })).toBeVisible();

  await page.getByLabel('Dice', { exact: true }).fill('2d6+1');
  await page.getByRole('button', { name: 'Roll dice' }).click();
  await expect(page.getByRole('status').filter({ hasText: '2d6+1' })).toBeVisible();
  await page.getByLabel('Dice', { exact: true }).fill('nope');
  await page.getByRole('button', { name: 'Roll dice' }).click();
  await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toBeVisible();

  await page.getByRole('link', { name: /Back to game/ }).click();
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await expect(page.getByRole('link', { name: 'Karg' }).first()).toBeVisible();
  await expect(page.getByText(/Test \(STR\)/)).toBeVisible();
  await expect(page.getByText(/Defence \(AGI\)/)).toBeVisible();
});

test('a name is optional, but the rolls are not', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New character' }).click();
  await expect(page.getByRole('button', { name: 'Begin' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Roll your abilities first' })).toBeDisabled();
  await page.getByRole('button', { name: 'Roll abilities and hit points' }).click();
  await page.getByRole('button', { name: 'Roll your equipment' }).click();
  await page.getByRole('button', { name: 'Begin' }).click();
  await expect(page.getByRole('heading', { name: 'Unnamed', level: 1 })).toBeVisible();
  await expect(page.getByText(/^Classless( · Sav)?/)).toBeVisible(); // the class line, with or without its save mark
});

test('the name can be rolled from the book', async ({ page }) => {
  await startCharacter(page);
  await page.getByRole('button', { name: 'Roll name' }).click();
  await expect(page.getByRole('textbox', { name: 'Name', exact: true })).not.toHaveValue('');
});

test('changing the class starts the rolls over', async ({ page }) => {
  await startCharacter(page);
  await page.locator('label.choice', { hasText: 'Pale One' }).click();
  await expect(page.getByRole('button', { name: 'Roll abilities and hit points' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Begin' })).toBeDisabled();
});

test('a classless character picks at most two abilities for 4d6', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New character' }).click();
  for (const a of ['Strength', 'Agility']) await page.locator('label.choice', { hasText: a }).click();
  await expect(page.getByRole('checkbox', { name: 'Presence' })).toBeDisabled();
});

test('what changes on the sheet reaches the server', async ({ page, browser }) => {
  const { characterUrl } = await createCharacter(page);
  const before = Number(await counter(page, 'HP').textContent());
  await page.getByRole('button', { name: 'Decrease HP' }).click();
  await page.locator('label.choice', { hasText: 'Infected' }).click();
  await page.getByRole('textbox', { name: 'Notes' }).fill('Owes the gravedigger');

  const other = await freshPage(browser); // its own cache: only what the server has
  await expect(async () => {
    await other.goto(characterUrl);
    await expect(counter(other, 'HP')).toHaveText(String(before - 1), { timeout: 1000 });
    await expect(other.getByRole('textbox', { name: 'Notes' })).toHaveValue('Owes the gravedigger', { timeout: 1000 });
  }).toPass();
  await expect(other.getByRole('checkbox', { name: 'Infected' })).toBeChecked();
  await other.context().close();
});

test('an infected character cannot rest; at 0 HP the broken table appears, and below 0 is dead', async ({ page }) => {
  await createCharacter(page);
  await page.locator('label.choice', { hasText: 'Infected' }).click();
  await expect(page.getByRole('button', { name: 'Breather +d4' })).toBeDisabled();
  await page.locator('label.choice', { hasText: 'Infected' }).click();
  await expect(page.getByRole('button', { name: 'Breather +d4' })).toBeEnabled();
  const hp = Number(await counter(page, 'HP').textContent());
  for (let i = 0; i < hp; i++) await page.getByRole('button', { name: 'Decrease HP' }).click();
  await expect(page.getByRole('button', { name: 'Roll on Broken' })).toBeVisible();
  await page.getByRole('button', { name: 'Decrease HP' }).click();
  await expect(page.getByText('Dead').first()).toBeVisible();
  await expect(page.getByRole('button', { name: "Night's sleep +d6" })).toBeDisabled();
});

test('getting better and omens are logged', async ({ page }) => {
  const { gameUrl } = await createCharacter(page);
  await page.getByRole('button', { name: 'Get better' }).click();
  await page.getByRole('button', { name: 'Roll it' }).click(); // it can't be undone, so it asks first
  await expect(page.getByRole('status').filter({ hasText: /Max HP/ })).toBeVisible(); // and says what changed
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: 'Omens remain' })).toBeDisabled();
  while (Number(await counter(page, 'Omens').textContent()) > 0) await page.getByRole('button', { name: 'Spend an Omen' }).first().click();
  await page.getByRole('button', { name: /^Regain d4/ }).click(); // Heretical Priest: d4 Omens (p. 54)
  await expect(counter(page, 'Omens')).not.toHaveText('0');
  await page.goto(gameUrl);
  await expect(page.getByText('Getting better')).toBeVisible();
  await expect(page.getByText('Omens regained')).toBeVisible();
});

test('a game lists its characters, and a character can be deleted', async ({ page }) => {
  const { gameUrl } = await createCharacter(page);
  await page.getByRole('link', { name: /Back to game/ }).click();
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await page.getByRole('button', { name: 'Delete Karg' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('No characters. Empty, for now.')).toBeVisible();
});

test('a game that does not exist offers to create it', async ({ page }) => {
  await page.goto('/g/brand-new-game');
  await expect(page.getByRole('heading', { name: 'No such game' })).toBeVisible();
  await page.getByRole('button', { name: 'Create game brand-new-game' }).click();
  await expect(page.getByRole('heading', { name: 'Game brand-new-game' })).toBeVisible();
});

test('the home page opens a game by ID and remembers it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await expect(page).toHaveURL(/\/g\/[^/]+$/);
  const id = new URL(page.url()).pathname.split('/').pop()!;
  await expect(page.getByRole('heading', { name: `Game ${id}` })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('link', { name: id })).toBeVisible();
  await page.getByLabel('Game ID').fill(id);
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/g/${id}$`));
});

test('a played sheet opens as the sheet, not the creator', async ({ page, browser }) => {
  const { characterUrl } = await createCharacter(page);
  const other = await freshPage(browser);
  await expect(async () => {
    await other.goto(characterUrl);
    await expect(other.getByRole('heading', { name: 'Karg', level: 1 })).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(other.getByRole('heading', { name: 'A new wretch' })).toBeHidden();
  await other.context().close();
});

test('a finished character can still be started and finished', async ({ page }) => {
  await startCharacter(page, 'Shedding Vicar');
  await expect(page.getByText('No armor').first()).toBeVisible(); // Heretic p. 14
  await finishCharacter(page);
});

test('the sheet rolls from abilities and weapons, and shows the result', async ({ page }) => {
  await createCharacter(page);
  await page.getByRole('button', { name: /^Test STR/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Test (STR)' })).toBeVisible();
  const weapon = page.getByRole('button', { name: /^(Strike|Shoot) with / }).first();
  const name = (await weapon.textContent())!.replace(/^(Strike|Shoot) with /, '');
  await weapon.click();
  await expect(page.getByRole('status').filter({ hasText: `attack with ${name}` })).toBeVisible();
  await page.getByRole('button', { name: new RegExp(`damage with ${name}$`) }).click();
  await expect(page.getByRole('status').filter({ hasText: `Damage with ${name}` })).toBeVisible();
});

test('damage goes through the HP in one go', async ({ page }) => {
  await createCharacter(page);
  const before = Number(await counter(page, 'HP').textContent());
  await page.getByRole('combobox', { name: 'Armor' }).selectOption('0'); // no armor, so the damage is exact
  await page.getByRole('textbox', { name: 'Damage' }).fill('2');
  const soak = page.getByRole('checkbox', { name: /shield/ }); // a rolled shield still takes 1
  if (await soak.count()) await page.locator('label.choice', { hasText: /shield/ }).click();
  await page.getByRole('button', { name: 'Take damage' }).click();
  await expect(counter(page, 'HP')).toHaveText(String(before - 2));
  await expect(page.getByRole('status').filter({ hasText: 'Took damage' })).toBeVisible();
});

test('a dropped item can be put back, and silver cannot go below nothing', async ({ page }) => {
  await createCharacter(page);
  const first = page.getByRole('button', { name: /^Remove / }).first();
  const item = (await first.getAttribute('aria-label'))!.replace('Remove ', '');
  await first.click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: `Remove ${item}` })).toBeVisible();

  await page.getByRole('textbox', { name: 'Amount' }).fill('99999');
  await expect(page.getByRole('button', { name: 'Not that much silver' })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Amount' }).fill('5');
  await page.getByRole('button', { name: 'Gain' }).click();
});

test('the name is changed from the top of the sheet', async ({ page }) => {
  await createCharacter(page);
  await page.getByRole('button', { name: 'Rename' }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Grym');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('heading', { name: 'Grym', level: 1 })).toBeVisible();
  await expect(page.getByText('· Saved')).toBeVisible();
});

test('the past is rolled, rerolled or written in, and what you carry follows it into the gear', async ({ page }) => {
  await startCharacter(page, 'Gutterborn Scum');
  await page.getByRole('button', { name: 'Roll your past' }).click();
  await expect(page.getByRole('textbox', { name: 'Stench' })).not.toHaveValue('');
  await page.getByRole('button', { name: 'Roll stench' }).click();
  await page.getByRole('textbox', { name: 'Hidden in your rags' }).fill('Rusty spoon');
  await expect(page.getByRole('button', { name: 'Remove Rusty spoon' })).toBeVisible();
  await finishCharacter(page);
  await expect(page.getByRole('button', { name: 'Remove Rusty spoon' })).toBeVisible();
  await expect(page.getByText('Stench', { exact: true })).toBeVisible();
});

test('a test roll marks its result on the roll panel', async ({ page }) => {
  await createCharacter(page);
  await expect(page.locator('.last-roll')).not.toHaveAttribute('data-result');
  await page.getByRole('button', { name: /Test.*Strength/ }).click();
  await expect(page.locator('.last-roll[data-result]')).toBeVisible();
});

test('a character at 0 HP is marked broken on the sheet and in the game list', async ({ page }) => {
  await createCharacter(page);
  await expect(page.locator('.hp')).not.toHaveAttribute('data-broken');
  while ((await counter(page, 'HP').textContent()) !== '0') await page.getByRole('button', { name: 'Decrease HP' }).click();
  await expect(page.locator('.hp')).toHaveAttribute('data-broken', 'true');
  await expect(page.locator('.heart[data-lost]')).not.toHaveCount(0);
  await page.getByRole('link', { name: /Back to game/ }).click(); // in the app, so the save is not lost on the way
  await expect(page.locator('.card[data-status="broken"]')).toBeVisible();
});

test('without food, rest heals nothing', async ({ page }) => {
  await createCharacter(page);
  while (Number(await counter(page, 'Days of food').textContent()) > 0)
    await page.getByRole('button', { name: 'Decrease Days of food' }).click();
  await expect(page.getByRole('button', { name: 'No food: no healing' })).toBeDisabled();
});

test('on a phone, a roll made below the roll panel shows at the bottom of the screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createCharacter(page, 'Fanged Deserter');
  const bar = page.locator('.roll-bar');
  await expect(bar).toHaveCount(0); // nothing rolled yet
  const strength = page.getByRole('button', { name: /Test.*Strength/ });
  await strength.scrollIntoViewIfNeeded();
  await strength.click();
  await expect(bar).toBeInViewport();
  await expect(bar).toContainText('Test (STR)');
  await page.locator('.last-roll').scrollIntoViewIfNeeded();
  await expect(bar).toHaveCount(0); // the panel itself is in sight again
});

test('a character left before anything is rolled leaves no card behind', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New character' }).click();
  await page.locator('label.choice', { hasText: 'Pale One' }).click(); // a class alone is not worth keeping
  await page.getByRole('link', { name: /Back to game/ }).click();
  await expect(page.getByText('No characters. Empty, for now.')).toBeVisible();

  await page.getByRole('button', { name: 'New character' }).click();
  await page.getByRole('button', { name: 'Roll abilities and hit points' }).click();
  await page.getByRole('link', { name: /Back to game/ }).click();
  await expect(page.getByText('Not yet born.')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Unnamed' })).toBeVisible(); // rolled, so it stays
});

test('leaving a character that looks blank in this tab keeps what another tab saved', async ({ page, browser }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New character' }).click();
  await page.waitForURL(/\/g\/[^/]+\/c\/[^/]+$/);
  const characterUrl = page.url();
  const gameUrl = characterUrl.replace(/\/c\/[^/]+$/, '');

  const stale = await freshPage(browser); // opens the character while it is still blank, and keeps that copy
  await stale.goto(characterUrl);
  await expect(stale.getByRole('button', { name: 'Roll abilities and hit points' })).toBeVisible();

  await page.getByRole('button', { name: 'Roll abilities and hit points' }).click();
  await page.getByRole('link', { name: /Back to game/ }).click();
  const server = await freshPage(browser); // its own cache: only what the server has
  await expect(async () => {
    await server.goto(gameUrl);
    await expect(server.getByText(/of \d+ HP/)).toBeVisible({ timeout: 1000 });
  }).toPass();

  await stale.getByRole('link', { name: /Back to game/ }).click();
  await expect(stale.getByText(/of \d+ HP/)).toBeVisible();
  await stale.waitForTimeout(1500); // a wrong delete lands a moment after leaving
  await expect(stale.getByText(/of \d+ HP/)).toBeVisible();
  await stale.context().close();
  await server.context().close();
});

test('the sheet says when a change is still being saved', async ({ page }) => {
  await createCharacter(page);
  await expect(page.getByText('· Saving…')).toHaveCount(0); // nothing changed yet
  await page.getByRole('button', { name: 'Decrease HP' }).click();
  await expect(page.getByText('· Saving…')).toBeVisible();
  await expect(page.getByText('· Saved')).toBeVisible();
});

test('every class is in sight on a phone, without scrolling sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startCharacter(page);
  const group = (await page.getByRole('radiogroup', { name: 'Class' }).boundingBox())!;
  for (const tile of await page.locator('label.choice.tile').all()) {
    const box = (await tile.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(group.x - 1);
    expect(box.x + box.width).toBeLessThanOrEqual(group.x + group.width + 1);
  }
});

test('a new game offers no backup, a premium feature', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await expect(page.getByRole('button', { name: 'New character' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download game backup' })).toHaveCount(0);
});

test('a game page has a premium section, open while premium is off', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  const premium = page.getByRole('region', { name: 'Premium', exact: true });
  await expect(premium.getByText(/Premium is off/)).toBeVisible();
  await expect(premium.getByRole('button', { name: 'Turn on' })).toBeVisible();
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
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByLabel('Supporter code').fill('DICE-1');
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.locator('.supporter__submit .btn__spinner')).toBeVisible();
  answer();
  await expect(page.getByText('That code is not valid.')).toBeVisible();
  await expect(page.locator('.btn__spinner')).toHaveCount(0);
});

test('a game with premium is marked, and its premium section is last and closed', async ({ page }) => {
  await seedSupporterGame(adminDb('demo-mork-borg').doc('games/e2e-premium'), newGame());
  await page.goto('/g/e2e-premium');
  await expect(page.getByRole('heading', { level: 1 }).getByRole('img', { name: 'Premium game' })).toBeVisible();
  const premium = page.getByRole('region', { name: 'Premium: Active' });
  await expect(page.locator('main section').last()).toHaveAttribute('aria-labelledby', (await premium.getAttribute('aria-labelledby'))!);
  await expect(premium.getByText(/^Premium is on/)).toBeHidden();
  await premium.getByRole('button', { name: 'Premium: Active' }).click();
  await expect(premium.getByText(/^Premium is on for everyone in this game\./)).toBeVisible();
  await expect(premium.getByRole('button', { name: 'Revoke' })).toBeVisible();
});

test('a sheet prints only when the game has premium', async ({ page }) => {
  const { gameId } = await createCharacter(page);
  const print = page.getByRole('button', { name: 'Print / PDF' });
  await expect(print).toHaveCount(0);
  await seedSupporterGame(adminDb('demo-mork-borg').doc(`games/${gameId}`), newGame());
  await page.evaluate(() => (window.print = () => document.body.setAttribute('data-printed', '')));
  await print.click();
  await expect(page.locator('body[data-printed]')).toHaveCount(1);
});

test('a game with premium downloads a backup, and its characters come back from the file without copies', async ({ page }) => {
  const { gameId, gameUrl } = await createCharacter(page);
  await page.getByRole('link', { name: /Back to game/ }).click(); // in-app, so the sheet's autosave flushes first
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await seedSupporterGame(adminDb('demo-mork-borg').doc(`games/${gameId}`), newGame());
  const backup = page.getByRole('region', { name: 'Backup' });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    backup.getByRole('button', { name: 'Download game backup' }).click(),
  ]);
  const path = await download.path();
  expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({ gameId, characters: [{ name: 'Karg' }] });
  await backup.getByLabel('Backup file').setInputFiles(path);
  await expect(backup.getByRole('status')).toHaveText('Added 0 characters. 1 character was already in this game.');
  await page.getByRole('button', { name: 'Delete Karg' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('No characters. Empty, for now.')).toBeVisible();
  await backup.getByLabel('Backup file').setInputFiles(path);
  await expect(backup.getByRole('status')).toHaveText('Added 1 character.');
  await expect(page.getByRole('link', { name: 'Karg' })).toBeVisible();
});

// Rolls already in a game's log, oldest first, in the shape the rules allow.
const seedRolls = async (gameId: string, count: number) => {
  const rolls = adminDb('demo-mork-borg').collection(`games/${gameId}/rolls`);
  const start = Date.now() - 60 * 60 * 1000;
  await Promise.all(
    Array.from({ length: count }, (_, i) =>
      rolls.doc(`seed-${i}`).set({
        characterId: 'nobody',
        characterName: `Seed ${i}`,
        label: 'Check',
        detail: '',
        total: 1,
        createdAt: new Date(start + i * 1000),
      }),
    ),
  );
};

test('the roll log shows the newest 50, and a game with premium pages back through every older roll', async ({ page }) => {
  const rows = page.locator('section[aria-labelledby="log"] li');
  const older = page.getByRole('button', { name: 'Show older rolls' });
  const free = `free-log-${Date.now()}`; // a retry gets new games
  const long = `long-log-${Date.now()}`;
  await adminDb('demo-mork-borg').doc(`games/${free}`).set(newGame());
  await seedRolls(free, 55);
  await page.goto(`/g/${free}`);
  await expect(rows).toHaveCount(50);
  await expect(older).toHaveCount(0);

  await seedSupporterGame(adminDb('demo-mork-borg').doc(`games/${long}`), newGame());
  await seedRolls(long, 105);
  await page.goto(`/g/${long}`);
  await expect(rows).toHaveCount(50);
  await older.click();
  await expect(rows).toHaveCount(100);
  await older.click();
  await expect(rows).toHaveCount(105);
  await expect(rows.last()).toContainText('Seed 0');
  await expect(older).toHaveCount(0);
});

// Characters already in a game, written past the rules as an older game could have them.
const seedCharacters = async (gameId: string, count: number) => {
  const characters = adminDb('demo-mork-borg').collection(`games/${gameId}/characters`);
  await Promise.all(
    Array.from({ length: count }, (_, i) => characters.doc(`seed-${i}`).set({ name: `Seed ${i}`, createdAt: Date.now() + i })),
  );
};

test('a free game holds 5 characters, keeps a sixth it already has, and premium lifts the limit', async ({ page }) => {
  const add = page.getByRole('button', { name: 'New character' });
  const limit = page.getByText('A free game holds 5 characters. Premium removes the limit.');
  const free = `free-cap-${Date.now()}`; // a retry gets new games
  await adminDb('demo-mork-borg').doc(`games/${free}`).set(newGame());
  await seedCharacters(free, 4);
  await page.goto(`/g/${free}`);
  await expect(add).toBeEnabled();
  await expect(limit).toHaveCount(0);
  await seedCharacters(free, 6); // over the limit, as a game from before it
  await expect(page.getByRole('link', { name: 'Seed 5' })).toBeVisible();
  await expect(add).toBeDisabled();
  await expect(limit).toBeVisible();
  await page.getByRole('button', { name: 'Delete Seed 5' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Seed 5' })).toHaveCount(0);
  await expect(add).toBeDisabled(); // the freed slot is past the limit

  const premium = `premium-cap-${Date.now()}`;
  await seedSupporterGame(adminDb('demo-mork-borg').doc(`games/${premium}`), newGame());
  await seedCharacters(premium, 6);
  await page.goto(`/g/${premium}`);
  await expect(page.getByRole('link', { name: 'Seed 5' })).toBeVisible();
  await expect(add).toBeEnabled();
  await expect(limit).toHaveCount(0);
});

test('a locked game asks for its password, and the right one lets this browser in', async ({ page }) => {
  const gameId = `e2e-locked-${Date.now()}`;
  const game = adminDb('demo-mork-borg').doc(`games/${gameId}`);
  await seedSupporterGame(game, newGame());
  await game.update({ locked: true });
  await answerCall(page, 'supporterRefresh', async () => ({ until: Date.now() + 60 * 60 * 1000 }));
  await answerCall(page, 'gameUnlock', async (uid) => {
    await game.collection('members').doc(uid).set({ at: Date.now() });
    return { locked: true };
  });
  await page.goto(`/g/${gameId}/c/someone`);
  await expect(page.getByRole('button', { name: 'Unlock' })).toBeVisible(); // a sheet in the game is locked too
  await page.goto(`/g/${gameId}`);
  await expect(page.getByRole('heading', { name: 'Locked game' })).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill('open sesame');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('heading', { name: `Game ${gameId}` })).toBeVisible();
  await expect(page.getByText(/^Only players who typed the password/)).toBeVisible();
});

test('a premium game sets a password, and the browser that set it stays in', async ({ page }) => {
  const gameId = `e2e-lock-${Date.now()}`;
  const game = adminDb('demo-mork-borg').doc(`games/${gameId}`);
  await seedSupporterGame(game, newGame());
  await answerCall(page, 'gameLock', async (uid) => {
    await game.collection('members').doc(uid).set({ at: Date.now() });
    await game.update({ locked: true });
    return { locked: true };
  });
  await page.goto(`/g/${gameId}`);
  const lock = page.getByRole('region', { name: 'Password' });
  await expect(lock.getByText(/^With a password, only players who type it/)).toBeVisible();
  await lock.getByLabel('New password').fill('open sesame');
  await lock.getByRole('button', { name: 'Set password' }).click();
  await expect(lock.getByRole('button', { name: 'Remove password' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: `Game ${gameId}` })).toBeVisible();
});
