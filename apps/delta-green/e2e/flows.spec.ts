// Core player flows, run against the Firestore emulator (see playwright.config.ts).
// Checks that need "did it reach the server?" use a second browser context: it has its own offline cache, so it can only see saved data.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { expectAccessible, expectSkipLink, serveAlerts } from '@dice-jar/e2e-helpers';
import { agentDoc, createAgent, freshPage, hp, savedHp, serverHp, startAgent } from './helpers';
import { newCharacter } from '../src/model/character';
import { encodeSheet, freshLive } from '../src/model/live';

test('a new agent goes through creation and shows on the game page', async ({ page }) => {
  const { gameUrl } = await createAgent(page);
  await expect(hp(page)).toHaveText('13 / 13');
  await expect(page.getByRole('navigation', { name: 'Application' }).getByRole('link', { name: 'YOURCODENA.ME' })).toBeVisible(); // the live sheet keeps the way home
  await page.getByRole('button', { name: /PERSONNEL FILE/ }).click(); // starts collapsed
  await expect(page.getByRole('region', { name: 'PERSONNEL FILE' })).toContainText('Codename: LAMP');
  await expect(page.getByRole('group', { name: 'Unnatural' })).toHaveAccessibleDescription(/maximum SAN is 99 minus it/); // counter notes reach screen readers

  await page.getByRole('link', { name: '< Game' }).click();
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  const row = page.getByRole('listitem').filter({ hasText: 'Ada Rourke' });
  await expect(row).toContainText('Physician');
  await expect(row).toContainText('HP 13 · WP 11 · SAN 55');
  await expect(page.getByRole('region', { name: 'INITIATIVE' }).getByRole('listitem').filter({ hasText: 'LAMP' })).toContainText(
    /DEX \d\d/,
  );
  await expect(page.getByRole('region', { name: 'TOP SKILLS' }).getByRole('listitem').filter({ hasText: 'Medicine' })).toContainText(
    'LAMP',
  );
  await expect(page.getByRole('region', { name: 'SANITY' })).toContainText('SAN 55 / BP 44');
});

// Links from before the shared address of a character are in chats, so they keep working.
test('an old link to an agent opens it at its new address, and Back does not stop on the old one', async ({ page }) => {
  const { gameId, agentId, gameUrl } = await createAgent(page);
  await savedHp(page, gameId, agentId, 13);
  await expect(page).toHaveURL(new RegExp(`${gameUrl}/c/${agentId}$`));
  await page.goto('/');
  await page.goto(`${gameUrl}/a/${agentId}`);
  await expect(hp(page)).toHaveText('13 / 13');
  await expect(page).toHaveURL(new RegExp(`${gameUrl}/c/${agentId}$`));
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Generate game' })).toBeVisible();
});

test('live sheet changes are saved to the server', async ({ page, browser }) => {
  const { gameId, agentId, agentUrl } = await createAgent(page);
  await savedHp(page, gameId, agentId, 13);
  await page.getByRole('button', { name: 'Decrease HP' }).click();
  await page.getByRole('button', { name: 'Decrease HP' }).click();
  await expect(hp(page)).toHaveText('11 / 13');
  await savedHp(page, gameId, agentId, 11);

  const other = await freshPage(browser);
  await other.goto(agentUrl);
  await expect(hp(other)).toHaveText('11 / 13');
});

test('edits made offline, one after another, survive closing the tab and reach the server later', async ({ page }) => {
  const { gameId, agentId, agentUrl } = await createAgent(page);
  await savedHp(page, gameId, agentId, 13);
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Decrease HP' }).click();
  await expect(hp(page)).toHaveText('12 / 13');
  await page.waitForTimeout(1000); // past the save delay, so the first edit is written and the second must not wait behind it
  await page.getByRole('button', { name: 'Decrease HP' }).click();
  await expect(hp(page)).toHaveText('11 / 13');
  await page.waitForTimeout(1000);
  await page.close();

  const context = page.context();
  await context.setOffline(false);
  const back = await context.newPage();
  await back.goto(agentUrl);
  await serverHp(gameId, agentId, 11); // `back` only reads; the closed tab's queue sends the writes
});

test("a change saved elsewhere is not replayed over the player's own fix when the sheet is reopened", async ({ page }) => {
  const { gameId, agentId } = await createAgent(page);
  await savedHp(page, gameId, agentId, 13);
  await (await agentDoc(gameId, agentId)).ref.update({ 'live.hp': 10 }); // Discord damage
  await expect(hp(page)).toHaveText('10 / 13');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Increase HP' }).click(); // healed back to 13
  await expect(hp(page)).toHaveText('13 / 13');
  await savedHp(page, gameId, agentId, 13);

  await page.getByRole('button', { name: 'Edit agent' }).click();
  await page.getByRole('button', { name: 'Live Sheet' }).click();
  await expect(hp(page)).toHaveText('13 / 13');
  await expect.poll(async () => (await agentDoc(gameId, agentId)).get('live.hp')).toBe(13);
});

test('a roll on the live sheet appears in the game roll log', async ({ page, browser }) => {
  const { gameUrl } = await createAgent(page);
  await page
    .getByRole('button', { name: /^Medicine/ })
    .first()
    .click();

  const other = await freshPage(browser);
  await other.goto(gameUrl);
  const entry = other.getByRole('region', { name: 'ROLL LOG' }).getByRole('listitem').filter({ hasText: 'Medicine' });
  await expect(entry).toContainText('LAMP');
  await expect(entry).toContainText(/critical success|success|failure|fumble/i);
});

test('an open sheet picks up changes saved from another device', async ({ page, browser }) => {
  const { gameId, agentId, agentUrl } = await createAgent(page);
  await savedHp(page, gameId, agentId, 13);
  const other = await freshPage(browser);
  await other.goto(agentUrl);
  await expect(hp(other)).toHaveText('13 / 13');

  await page.getByRole('button', { name: 'Decrease HP' }).click();
  await expect(hp(other)).toHaveText('12 / 13');
});

test('the game page advances every checked skill at the end of a session', async ({ page }) => {
  const { gameId, agentId, gameUrl } = await createAgent(page);
  await savedHp(page, gameId, agentId, 13);
  await (await agentDoc(gameId, agentId)).ref.update({ 'live.checked': ['Medicine', 'Unnatural'] }); // as if failed from Discord

  await page.goto(gameUrl);
  await page.getByRole('button', { name: 'End session: advance all checked skills' }).click();
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Skills advanced' })).toContainText(/LAMP: Medicine \+[1-4]\./);

  await expect.poll(async () => (await agentDoc(gameId, agentId)).get('live.checked')).toEqual([]);
  const advance = (await agentDoc(gameId, agentId)).get('live.advance');
  expect(Object.keys(advance)).toEqual(['Medicine']); // Unnatural never advances (p. 29)
});

test('initiative and conditions show DEX as played: permanent injury and temporary loss', async ({ page }) => {
  const { gameId, agentId, gameUrl } = await createAgent(page);
  await savedHp(page, gameId, agentId, 13);
  const doc = await agentDoc(gameId, agentId);
  const dex: number = doc.get('character.stats.DEX');
  await doc.ref.update({ 'live.statMod': { DEX: -2 }, 'live.statLoss': { DEX: 1 }, 'live.exhausted': true }); // as if hurt from Discord

  await page.goto(gameUrl);
  const row = page.getByRole('region', { name: 'INITIATIVE' }).getByRole('listitem').filter({ hasText: 'LAMP' });
  await expect(row).toContainText(`DEX ${String(dex - 3).padStart(2, '0')}`);
  const conditions = page.getByRole('region', { name: 'CONDITIONS' }).getByRole('listitem').filter({ hasText: 'LAMP' });
  await expect(conditions).toContainText('DEX −1 (temporary)');
  await expect(conditions).toContainText('DEX −2 (permanent)');
  await expect(conditions).toContainText('−20% to tests');
  await expect(conditions).toContainText('Exhausted −20%');
});

test('the GM screen opens to the rules boxes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  const toggle = page.getByText('Show the quick rules');
  await expect(toggle).toBeVisible(); // so the hidden check below sees the screen, not an empty page
  const lethality = page.getByRole('region', { name: 'LETHALITY' });
  await expect(lethality).toBeHidden();
  await toggle.click();
  await expect(lethality).toContainText('1D6 per 3%');
  await expect(lethality.locator('.box__term').first()).toHaveText('Hit'); // 'Hit: …' rows show the term as its own heading
});

test('the live sheet rolls plain dice', async ({ page }) => {
  await createAgent(page);
  await page.getByLabel('Dice', { exact: true }).fill('2d6 + 1');
  await page.getByRole('button', { name: 'Roll', exact: true }).click();
  await expect(page.locator('output').filter({ hasText: /^#1 2D6\+1 \[\d, \d\] \+ 1 → \d+$/ })).toBeVisible(); // typed loosely, shown normalized
  await page.getByLabel('Dice', { exact: true }).fill('nope');
  await page.getByRole('button', { name: 'Roll', exact: true }).click();
  await expect(page.locator('output').filter({ hasText: /^#2 Unexpected "n"\.$/ })).toBeVisible();
});

test('the Sanity box shows how far an agent is toward adapting', async ({ page }) => {
  const { gameId, agentId, gameUrl } = await createAgent(page);
  await savedHp(page, gameId, agentId, 13);
  await (await agentDoc(gameId, agentId)).ref.update({ 'live.adapt.v': 2 });
  await page.goto(gameUrl);
  const sanity = page.getByRole('region', { name: 'SANITY' }).getByRole('listitem').filter({ hasText: 'LAMP' });
  await expect(sanity).toContainText(/violence 2\/3/i);
});

test('the Handler boxes flag a downed agent and list bonds and disorders', async ({ page }) => {
  const { gameId, agentId, gameUrl } = await createAgent(page);
  await savedHp(page, gameId, agentId, 13);
  await (await agentDoc(gameId, agentId)).ref.update({ 'live.hp': 2, 'live.disorders': ['Insomnia'] }); // as if from Discord

  await page.goto(gameUrl);
  const health = page.getByRole('region', { name: 'HEALTH' }).getByRole('listitem').filter({ hasText: 'LAMP' });
  await expect(health).toContainText('HP 02/13');
  await expect(health).toContainText(/Unconscious, CON×5 test/i);
  const bonds = page.getByRole('region', { name: 'BONDS & DISORDERS' }).getByRole('listitem').filter({ hasText: 'LAMP' });
  await expect(bonds).toContainText(/Sister\s*11/i);
  await expect(bonds).toContainText(/Insomnia/i);
});

test('the Discord panel connects a webhook and shows it connected', async ({ page }) => {
  const sent: { url?: string }[] = [];
  // The real Function is unreachable in tests (helpers.ts aborts cloudfunctions.net); a page route is matched before that one.
  await page.route('**/discordWebhook', async (route) => {
    const req = route.request();
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': (await req.headerValue('access-control-request-headers')) ?? '',
    };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const { data } = req.postDataJSON();
    sent.push(data);
    await route.fulfill({
      headers: cors,
      json: { result: data.url ? { connected: true, name: 'Table channel' } : { connected: false, name: '' } },
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.waitForURL(/\/g\//);
  await page.getByLabel('Webhook URL', { exact: true }).fill('  https://discord.com/api/webhooks/1/abc  ');
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByText('Rolls post to Discord as')).toContainText('Table channel');
  expect(sent.at(-1)?.url).toBe('https://discord.com/api/webhooks/1/abc'); // trimmed
  await page.getByRole('button', { name: 'Disconnect' }).click();
  await expect(page.getByText('Disconnected. Rolls no longer post to Discord.')).toBeVisible();
});

test('importing an agent file in the editor replaces the agent, and a bad file says so', async ({ page }) => {
  await startAgent(page);
  const fresh = newCharacter();
  const file = (body: string) => ({ name: 'agent.json', mimeType: 'application/json', buffer: Buffer.from(body) });
  const importFile = async (f: ReturnType<typeof file>) => {
    await page.getByRole('button', { name: /Import agent/ }).click();
    await page.getByRole('button', { name: 'Import', exact: true }).click(); // confirms the replace
    await page.locator('input[type=file]').setInputFiles(f);
  };
  await importFile(file('nope'));
  await expect(page.getByText('Not a valid Agent file.')).toBeVisible();
  await importFile(file(JSON.stringify({ ...fresh, details: { ...fresh.details, name: 'Imported Person' } })));
  await expect(page.getByText('Agent: Imported Person')).toBeVisible();
  await expect(page.getByText('Not a valid Agent file.')).toBeHidden();
});

test('a Handler adjustment takes a typed skill like Foreign Language(Spanish)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New agent' }).click();
  await page.waitForURL(/\/c\//);
  await page.getByRole('button', { name: 'Next >' }).click();
  await page.getByLabel('Adjust skill', { exact: true }).selectOption('Foreign Language');
  await page.getByRole('combobox', { name: 'Adjust skill type' }).click();
  await page.keyboard.type('Spanish');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.locator('.row.row--adjust')).toContainText('Foreign Language(Spanish)');
});

test('a removed Handler adjustment can be brought back with Undo', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New agent' }).click();
  await page.waitForURL(/\/c\//);
  await page.getByRole('button', { name: 'Next >' }).click();
  await page.getByLabel('Adjust skill', { exact: true }).selectOption('Accounting');
  const adjustment = page.getByRole('textbox', { name: 'Accounting adjustment' });
  await adjustment.fill('15');
  await adjustment.blur();

  await page.locator('.row.row--adjust').getByRole('button', { name: 'Remove' }).click();
  await expect(page.locator('.row.row--adjust')).toBeHidden();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.row.row--adjust')).toContainText('Accounting');
  await expect(page.getByRole('textbox', { name: 'Accounting adjustment' })).toHaveValue('15');
});

test('a game this browser cannot reach is not reported as missing', async ({ page, browser }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.waitForURL(/\/g\/[^/]+$/);
  const blocked = await browser.newContext();
  await serveAlerts(blocked);
  await blocked.route(/127\.0\.0\.1:8080/, (r) => r.abort());
  const p = await blocked.newPage();
  await p.goto(page.url());
  await expect(p.getByText('Still trying to reach the game')).toBeVisible({ timeout: 15_000 }); // long after the cache has answered "no such document"
  await expect(p.getByRole('heading', { name: 'NO SUCH GAME' })).toHaveCount(0);
  await expect(p.getByText('Loading game…')).toBeVisible();
});

test('a game ID nobody created says so online, and can be created from there', async ({ page }) => {
  await page.goto(`/g/never-made-${Date.now()}`);
  await expect(page.getByRole('heading', { name: 'NO SUCH GAME' })).toBeVisible();
  await page.getByRole('button', { name: /^Create game/ }).click();
  await expect(page.getByRole('heading', { name: /^Game never-made-/ })).toBeVisible();
});

test("Luck is pure chance: the sheet's penalty does not touch it", async ({ page }) => {
  await createAgent(page);
  await page.getByRole('button', { name: 'Increase Penalty %' }).click();
  await page.getByRole('button', { name: 'Luck', exact: true }).click();
  await expect(page.locator('.rollbar [data-latest]')).toContainText('Luck 50%:');
});

test('undo drops a half-resolved SAN loss but keeps the typed loss', async ({ page }) => {
  await createAgent(page);
  await page.getByLabel('SAN loss as success/failure, like 0/1D4').fill('0/1D6');
  await page.getByRole('button', { name: 'Roll SAN loss' }).click();
  await expect(page.getByRole('button', { name: 'Apply', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Decrease HP' }).click();
  await page.getByRole('button', { name: /^Undo/ }).click();
  await expect(page.getByRole('button', { name: 'Apply', exact: true })).toHaveCount(0);
  await expect(page.getByLabel('SAN loss as success/failure, like 0/1D4')).toHaveValue('0/1D6');
});

test('a standalone sheet keeps its changes in the link', async ({ page }) => {
  const c = newCharacter();
  c.details.name = 'Solo';
  await page.goto('/' + encodeSheet(c, freshLive(c)));
  await expect(hp(page)).toHaveText('10 / 10');
  const before = page.url();
  await page.getByRole('button', { name: 'Decrease HP' }).click();
  await expect.poll(() => page.url()).not.toBe(before); // the link is the save file
  await page.reload();
  await expect(hp(page)).toHaveText('9 / 10');
});

test('a standalone sheet has the menu bar, and its logo asks before leaving the sheet', async ({ page }) => {
  const c = newCharacter();
  await page.goto('/' + encodeSheet(c, freshLive(c)));
  await expect(hp(page)).toHaveText('10 / 10'); // past the loading fallback
  await expectSkipLink(page);
  const sheet = page.url();
  await page.getByRole('navigation', { name: 'Application' }).getByRole('link', { name: 'YOURCODENA.ME' }).click();
  await expect(page.getByRole('alertdialog', { name: 'Leave this sheet?' })).toBeVisible();
  expect(page.url()).toBe(sheet); // nothing lost until Leave is confirmed
});

test('a SAN loss waiting for a decision keeps its buttons out of the announced region', async ({ page }) => {
  await createAgent(page);
  await page.getByRole('button', { name: 'Roll SAN loss' }).click();
  await expect(page.getByRole('button', { name: 'Apply', exact: true })).toBeVisible();
  await expect(page.locator('[role=status]').getByRole('button')).toHaveCount(0);
});

test('a game backup downloads, and its agents come back from the file without copies', async ({ page }) => {
  await createAgent(page);
  await page.getByRole('link', { name: '< Game' }).click(); // in-app, so the sheet's autosave flushes first
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download game backup' }).click()]);
  const path = await download.path();
  expect(JSON.parse(readFileSync(path, 'utf8')).characters).toHaveLength(1);
  await page.getByLabel('Backup file').setInputFiles(path);
  await expect(page.getByRole('status').filter({ hasText: 'Added 0 agents. 1 agent was already in this game.' })).toBeVisible();
  await expect(page.locator('ul.cards > li').filter({ hasText: 'LAMP' })).toHaveCount(1);
  await page.getByRole('button', { name: /^Delete / }).click();
  await page.getByRole('alertdialog', { name: 'Delete this agent?' }).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.locator('ul.cards > li').filter({ hasText: 'LAMP' })).toHaveCount(0);
  await page.getByLabel('Backup file').setInputFiles(path);
  await expect(page.getByRole('status').filter({ hasText: 'Added 1 agent.' })).toBeVisible();
  await expect(page.locator('ul.cards > li').filter({ hasText: 'LAMP' })).toHaveCount(1);
});

test('a standalone sheet link can be added to a game, live play and all', async ({ page }) => {
  const c = newCharacter();
  c.details.name = 'Solo';
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.waitForURL(/\/g\/[^/]+$/);
  await page.getByLabel('Sheet link').fill(`https://yourcodena.me/${encodeSheet(c, { ...freshLive(c), hp: 7 })}`);
  await page.getByRole('button', { name: 'Add sheet' }).click();
  await expect(page.locator('ul.cards > li').filter({ hasText: 'Solo' })).toContainText('HP 7');
  await page.getByLabel('Sheet link').fill('https://example.com/nothing');
  await page.getByRole('button', { name: 'Add sheet' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'not a sheet link' })).toBeVisible();
});

test('a backup from before the shared format opens, and the Handler part waits for an agent with a sheet', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await expect(page.getByText('No agents yet.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Handler', exact: true })).toBeHidden();
  const c = newCharacter();
  c.details.name = 'Solo';
  const old = { gameId: 'another-game', agents: [{ id: 'x', character: c, live: { ...freshLive(c), hp: 7 } }], rolls: [] };
  await page
    .getByLabel('Backup file')
    .setInputFiles({ name: 'old.dg-game.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
  await expect(page.getByRole('status').filter({ hasText: 'Added 1 agent.' })).toBeVisible();
  await expect(page.locator('ul.cards > li').filter({ hasText: 'Solo' })).toContainText('HP 7');
  await expect(page.getByRole('region', { name: 'Handler', exact: true })).toContainText('HP 07/10');
});

test('a standalone sheet link opens from the home page too, and one that holds no sheet leaves the home page', async ({ page }) => {
  await page.goto('/#sheet=nothing');
  await expect(page.getByRole('button', { name: 'Generate game' })).toBeVisible();
  const c = newCharacter();
  await page.goto('/' + encodeSheet(c, { ...freshLive(c), hp: 7 })); // only the hash changes, so the browser loads nothing itself
  await expect(hp(page)).toHaveText('7 / 10');
});

test('a sheet link that hits an error offers a way home', async ({ page }) => {
  // The sheet writes itself as a link while it draws, so an error there breaks its page.
  await page.addInitScript(() => {
    window.btoa = () => {
      throw new Error('broken on purpose');
    };
  });
  const c = newCharacter();
  await page.goto('/' + encodeSheet(c, freshLive(c)));
  await expect(page.getByText('This page hit an error.')).toBeVisible();
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Generate game' })).toBeVisible();
});

test('an unfinished agent is listed redacted and cannot open the live sheet, and the review hides empty sections', async ({ page }) => {
  const { gameUrl } = await startAgent(page);
  await page.getByRole('button', { name: /Review & output/i }).click();
  await expect(page.getByRole('button', { name: 'Live sheet >' })).toBeDisabled();
  await expect(page.getByText(/^Employer:/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Motivations' })).toHaveCount(0);
  await page.getByRole('link', { name: /^< Game/ }).click();
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await expect(page.locator('ul.cards .card__name')).toHaveText('Unnamed agent');
});

test('open steps and the SAN loss alert are marked with attributes', async ({ page }) => {
  await startAgent(page);
  await expect(page.locator('.steps__flag[data-warn]')).not.toHaveCount(0);
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Ada Rourke');
  await page.getByRole('button', { name: 'Next >' }).click();
  await expect(page.getByText('All steps complete')).toHaveAttribute('data-ok', 'true');
  await page.getByRole('button', { name: 'Live Sheet' }).click();
  await expect(page.locator('.alerts[data-active]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Roll SAN loss' }).click();
  // A failed or fumbled SAN test also opens the sheet's own alert, so pick the loss panel by its text.
  await expect(page.locator('.alerts[data-active]').filter({ hasText: 'SAN to lose' })).toBeVisible();
});

test('HP turns red at 2 or fewer, SAN only at the Breaking Point, and each roll replaces the latest one', async ({ page }) => {
  await createAgent(page);
  const san = page.getByRole('group', { name: 'SAN', exact: true }).locator('output');
  await expect(san).not.toHaveAttribute('data-warn');
  for (let i = 0; i < 11; i++) await page.getByRole('button', { name: 'Decrease HP' }).click(); // 13 -> 2
  await expect(hp(page)).toHaveAttribute('data-warn', 'true');
  await page.getByRole('button', { name: 'Increase HP' }).click();
  await expect(hp(page)).not.toHaveAttribute('data-warn');
  await page.getByRole('button', { name: 'Luck', exact: true }).click();
  await page.getByRole('button', { name: 'Luck', exact: true }).click();
  await expect(page.locator('.rollbar [data-latest]')).toHaveCount(1);
  await expect(page.locator('.rollbar > span')).toHaveCount(2);
});

test('a bad file on the game page says so inside the backup box', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.waitForURL(/\/g\/[^/]+$/);
  await page.getByLabel('Backup file').setInputFiles({ name: 'nope.json', mimeType: 'application/json', buffer: Buffer.from('nope') });
  await expect(page.getByRole('region', { name: 'Backup' }).getByRole('alert')).toHaveText('That file is not one this app can read.');
});

test('a global message shows on the home page and stays dismissed after a reload', async ({ page, context }) => {
  await serveAlerts(context, [{ id: 'e2e', type: 'warning', message: 'Maintenance tonight', dismissible: true }]); // the later route wins over the empty one
  await page.goto('/');
  await expect(page.getByRole('status').filter({ hasText: 'Maintenance tonight' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Dismiss: Maintenance tonight' }).click();
  await expect(page.getByText('Maintenance tonight')).toBeHidden();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Generate game' })).toBeVisible();
  await expect(page.getByText('Maintenance tonight')).toBeHidden();
});

test('an agent is deleted only after the dialog is confirmed', async ({ page }) => {
  const { gameUrl } = await createAgent(page);
  await page.goto(gameUrl);
  const dialog = page.getByRole('alertdialog', { name: 'Delete this agent?' });
  await page.getByRole('button', { name: /^Delete / }).click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: /^Delete / })).toHaveCount(1);
  await page.getByRole('button', { name: /^Delete / }).click();
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Delete / })).toHaveCount(0);
});

test('an agent left before anything is chosen or written leaves no card behind', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New agent' }).click();
  await page.waitForURL(/\/g\/[^/]+\/c\/[^/]+$/);
  await page.getByRole('link', { name: /^< Game/ }).click();
  await expect(page.getByText('No agents yet.')).toBeVisible();

  await page.getByRole('button', { name: 'New agent' }).click();
  await page.locator('label.choice', { hasText: 'Assignable set' }).first().click();
  await page.getByRole('button', { name: /Well-rounded/ }).click();
  await page.getByRole('link', { name: /^< Game/ }).click();
  await expect(page.locator('ul.cards .card__name')).toHaveText('Unnamed agent'); // stats chosen, so it stays
});

test('leaving an agent that looks blank in this tab keeps what another tab saved', async ({ page, browser }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New agent' }).click();
  await page.waitForURL(/\/g\/[^/]+\/c\/[^/]+$/);
  const agentUrl = page.url();
  const gameUrl = agentUrl.replace(/\/c\/[^/]+$/, '');

  const stale = await freshPage(browser); // opens the agent while it is still blank, and keeps that copy
  await stale.goto(agentUrl);
  await expect(stale.getByRole('button', { name: /Well-rounded/ })).toBeHidden();
  await expect(stale.locator('label.choice', { hasText: 'Assignable set' })).toBeVisible();

  await page.locator('label.choice', { hasText: 'Assignable set' }).first().click();
  await page.getByRole('button', { name: /Well-rounded/ }).click();
  await page.getByRole('link', { name: /^< Game/ }).click();
  const server = await freshPage(browser); // its own cache: only what the server has
  await expect(async () => {
    await server.goto(gameUrl);
    await expect(server.locator('ul.cards .card__name')).toHaveText('Unnamed agent', { timeout: 1000 });
  }).toPass();

  await stale.getByRole('link', { name: /^< Game/ }).click();
  await stale.waitForTimeout(1500); // a wrong delete lands a moment after leaving
  await expect(stale.locator('ul.cards .card__name')).toHaveText('Unnamed agent');
  await stale.context().close();
  await server.context().close();
});

test('the editor and the live sheet say when a change is still being saved', async ({ page }) => {
  await startAgent(page);
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Ada Rourke');
  await expect(page.getByText(/· Saving…/)).toBeVisible();
  await expect(page.getByText(/· Saved/)).toBeVisible();

  await page.getByRole('textbox', { name: 'Codename (optional)' }).fill('LAMP');
  await page.getByRole('button', { name: 'Next >' }).click();
  await page.getByRole('button', { name: 'Live Sheet' }).click();
  await page.getByRole('button', { name: 'Decrease HP' }).click();
  await expect(page.getByText(/· Saving…/)).toBeVisible();
  await expect(page.getByText(/· Saved/)).toBeVisible();
});

test('a new profession, a bonus package and an imported agent can each be undone', async ({ page }) => {
  await startAgent(page);
  await page.getByRole('button', { name: /Profession.*skills/ }).click();
  const undo = () => page.getByRole('button', { name: 'Undo', exact: true }).last().click();
  const chosen = (name: RegExp) => page.locator('label.choice', { hasText: name }).first().locator('input');

  await page
    .locator('label.choice', { hasText: /^Scientist/ })
    .first()
    .click();
  await undo();
  await expect(chosen(/^Physician/)).toBeChecked();
  await expect(chosen(/^Forensics/)).toBeChecked();

  const pack = page.getByLabel('Package (p. 27)');
  const skills = () => page.getByLabel(/^Bonus \d/).evaluateAll((all) => all.map((e) => (e as HTMLSelectElement).value));
  const before = await skills();
  await pack.selectOption({ label: 'Gangster or Deep Cover' });
  await expect.poll(skills).not.toEqual(before);
  await undo();
  await expect.poll(skills).toEqual(before);

  await page.getByRole('button', { name: /Import agent/ }).click();
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  const body = JSON.stringify({ ...newCharacter(), details: { ...newCharacter().details, name: 'Imported Person' } });
  await page.locator('input[type=file]').setInputFiles({ name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(body) });
  await expect(page.getByText('Agent: Imported Person')).toBeVisible();
  await undo();
  await expect(page.getByText('Agent: Imported Person')).toBeHidden();
  await page.getByRole('button', { name: /Profession.*skills/ }).click();
  await expect(chosen(/^Physician/)).toBeChecked();
});

test('a game that does not exist is created with a random ending', async ({ page }) => {
  await page.goto('/g/brand-new-game');
  await page.getByRole('button', { name: 'Create game brand-new-game' }).click();
  await expect(page).toHaveURL(/\/g\/brand-new-game-[a-z0-9]{4}$/);
  await expect(page.getByRole('button', { name: 'New agent' })).toBeVisible();
});

// Agent's Handbook p. 14: the player assigns the six scores to the stats as they like.
test('two scores can trade places in one step', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New agent' }).click();
  await page.locator('label.choice', { hasText: 'Assignable set' }).first().click();
  await page.getByRole('button', { name: /Focused/ }).click();
  const str = page.getByRole('textbox', { name: /^STR/ });
  const cha = page.getByRole('textbox', { name: /^CHA/ });
  const [first, last] = [await str.inputValue(), await cha.inputValue()];

  // Choosing does nothing until the button: arrow keys change a closed list on some systems.
  await page.getByRole('combobox', { name: 'Swap', exact: true }).selectOption('STR');
  await page.getByRole('combobox', { name: 'With', exact: true }).selectOption('CHA');
  await expect(str).toHaveValue(first);
  await page.getByRole('button', { name: 'Swap scores' }).click();
  await expect(str).toHaveValue(last);
  await expect(cha).toHaveValue(first);
  // The new scores are in the message, so the same swap made again is read again.
  await expect(page.getByRole('status').filter({ hasText: `STR and CHA swapped: STR ${last}, CHA ${first}.` })).toBeAttached();
  await expect(page.getByText(/Scores must be exactly/)).toBeHidden();
});

// Agent's Handbook p. 38: an experienced Agent may carry more than one past experience.
test('an agent can have two past experiences, and drop one', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New agent' }).click();
  await page.getByRole('button', { name: /Final details/ }).click();
  const violence = page.locator('label.choice', { hasText: 'Extreme Violence' });
  const captivity = page.locator('label.choice', { hasText: 'Captivity' });
  await violence.click();
  await captivity.click();
  await expect(violence).toHaveAttribute('data-selected', 'true');
  await expect(captivity).toHaveAttribute('data-selected', 'true');
  await violence.click();
  await expect(violence).not.toHaveAttribute('data-selected');
  await expect(captivity).toHaveAttribute('data-selected', 'true');
});

test('a page not opened yet is fetched at the start, so it also opens without a connection', async ({ page }) => {
  const later = page.waitForResponse(/pages\/(Agent\/)?Agent\.tsx/);
  await page.goto('/');
  await later;
});
