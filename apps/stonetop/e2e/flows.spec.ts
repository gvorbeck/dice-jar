// What a table does: start a game, build a party, come back later (or from another device) and find it as left.
import { expectAccessible, freshPage } from '@dice-jar/e2e-helpers';
import { expect, test } from '@playwright/test';
import {
  addCharacter,
  addInsert,
  addResident,
  createGame,
  openMoves,
  openTab,
  party,
  partyOrder,
  removeCharacter,
  serverGame,
  startResident,
  undoRemoval,
} from './helpers';

test('a game and its party survive a visit from another device', async ({ page, browser }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await addCharacter(page, 'The Fox');
  await expect(party(page).getByRole('link', { name: 'The Blessed' })).toBeVisible();

  const other = await freshPage(browser); // its own cache: it sees only what reached the server
  await other.goto(`/g/${id}`);
  await expect(party(other).getByRole('link', { name: 'The Blessed' })).toBeVisible();
  await expect(party(other).getByRole('link', { name: 'The Fox' })).toBeVisible();
  await other.context().close();
});

test('the order of the party can be changed from the keyboard buttons and is saved', async ({ page, browser }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await addCharacter(page, 'The Fox');

  await expectAccessible(page); // the list with its grips and move buttons
  await page.getByRole('button', { name: /^Move The Blessed down$/ }).focus();
  await page.keyboard.press('Enter');

  await expect(partyOrder(page).first()).toContainText('The Fox');

  const other = await freshPage(browser);
  await other.goto(`/g/${id}`);
  await expect(partyOrder(other).first()).toContainText('The Fox');
  await other.context().close();
});

test('a character can be removed after confirming', async ({ page }) => {
  await createGame(page);
  await addCharacter(page, 'The Blessed');
  await removeCharacter(page, 'The Blessed');
  await expect(party(page).getByRole('link', { name: 'The Blessed' })).toBeHidden();
  await expect(page.getByText('Your party roster is empty. Add a character to get started.')).toBeVisible();
});

test('the pencil beside the name of a game renames it for everyone', async ({ page, browser }) => {
  const id = await createGame(page);
  await page.getByRole('button', { name: 'Edit game name' }).click();
  await expectAccessible(page); // the title as an input
  await page.keyboard.type('Winter at the hearth');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Edit game name' })).toBeFocused();
  await expect(page.getByRole('heading', { level: 1, name: 'Winter at the hearth' })).toBeVisible();
  await expect.poll(async () => (await serverGame(id)).game?.['name']).toBe('Winter at the hearth');
  const other = await freshPage(browser);
  await other.goto(`/g/${id}`);
  await expect(other.getByRole('heading', { level: 1, name: 'Winter at the hearth' })).toBeVisible();
  await other.context().close();
});

test('an existing game can be joined from the home page by its ID', async ({ page, browser }) => {
  const id = await createGame(page);
  const other = await freshPage(browser);
  await other.goto('/');
  await other.getByLabel('Game ID').fill(id);
  await other.getByRole('button', { name: 'Join', exact: true }).click();
  await other.waitForURL(new RegExp(`/g/${id}$`));
  await expect(other.getByRole('heading', { name: 'Characters' })).toBeVisible();
  await other.context().close();
});

test('a character sheet edit is saved for the next visitor', async ({ page, browser }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await page.goto(`/g/${id}/c/blessed`);
  const xp = page.getByLabel('XP', { exact: true });
  await xp.fill('3');
  await xp.blur();

  const other = await freshPage(browser);
  await other.goto(`/g/${id}/c/blessed`);
  await expect(other.getByLabel('XP', { exact: true })).toHaveValue('3');
  await other.context().close();
});

test("a player can carry two of a small item and track a whisky skin's uses, and the server keeps both", async ({ page, browser }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await page.goto(`/g/${id}/c/blessed`);
  await openTab(page, 'Inventory');
  await page.locator('label.choice', { hasText: 'Waterskin' }).click();
  await page.getByRole('button', { name: 'Increase Waterskin: how many' }).click();
  const skins = (p: typeof page) => p.getByRole('group', { name: 'Waterskin: how many' }).getByRole('status');
  await expect(skins(page)).toHaveText('2');
  await page.locator('label.choice', { hasText: /^Whisky, skin/ }).click();
  await page.getByRole('button', { name: 'Increase Whisky: uses' }).click();

  const other = await freshPage(browser);
  await other.goto(`/g/${id}/c/blessed`);
  await openTab(other, 'Inventory');
  await expect(skins(other)).toHaveText('2', { timeout: 15_000 });
  await expect(other.getByRole('group', { name: 'Whisky: uses' }).getByRole('status')).toHaveText('1', { timeout: 15_000 });

  // a dropped item starts again at one when it is marked again
  await page.locator('label.choice', { hasText: 'Waterskin' }).click();
  await page.locator('label.choice', { hasText: 'Waterskin' }).click();
  await expect(skins(page)).toHaveText('1');
  await expect(skins(other)).toHaveText('1', { timeout: 15_000 });
  await other.context().close();
});

test('a removed sheet row can be brought back with Undo, and the server follows both steps', async ({ page, browser }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await page.goto(`/g/${id}/c/blessed`);
  await openTab(page, 'Inventory');
  await page.getByRole('button', { name: 'Add small item' }).click();
  const coin = (p: typeof page) => p.getByRole('list', { name: 'Own small items' }).getByRole('textbox', { name: 'What it is' });
  await coin(page).fill('Lucky coin');

  await page.getByRole('button', { name: 'Remove Small item 1' }).click();
  await expect(coin(page)).toBeHidden();
  const other = await freshPage(browser); // its own cache: only what the server has
  await other.goto(`/g/${id}/c/blessed`);
  await openTab(other, 'Inventory');
  await expect(coin(other)).toBeHidden();

  await undoRemoval(page);
  await expect(coin(page)).toHaveValue('Lucky coin');
  await expect(coin(other)).toHaveValue('Lucky coin', { timeout: 15_000 });
  await other.context().close();
});

test('a removed NPC can be brought back with Undo, and another device sees it', async ({ page, browser }) => {
  const id = await createGame(page);
  await page.goto(`/g/${id}/steading`);
  await openTab(page, 'NPCs');
  await addResident(page, 'Mara');
  await expect(page.getByRole('button', { name: 'Remove Mara' })).toBeVisible();

  await page.getByRole('button', { name: 'Remove Mara' }).click();
  await expect(page.getByRole('button', { name: 'Remove Mara' })).toBeHidden();
  await undoRemoval(page);
  await expect(page.getByRole('button', { name: 'Remove Mara' })).toBeVisible();

  const other = await freshPage(browser); // its own cache: only what the server has
  await other.goto(`/g/${id}/steading`);
  await openTab(other, 'NPCs');
  await expect(other.getByRole('button', { name: 'Remove Mara' })).toBeVisible({ timeout: 15_000 });
  await other.context().close();
});

test('two devices each add a resident at the same time, and both stay on both', async ({ page, browser }) => {
  const id = await createGame(page);
  const other = await freshPage(browser);
  const pages = [page, other];
  for (const p of pages) await p.goto(`/g/${id}/steading#npcs`);
  await Promise.all(pages.map((p, i) => addResident(p, ['Mara', 'Dewi'][i]!)));
  for (const p of pages)
    for (const name of ['Mara', 'Dewi']) await expect(p.getByRole('button', { name: `Remove ${name}` })).toBeVisible({ timeout: 15_000 });
  const saved = async () => ((await serverGame(id)).game?.['steading']?.residents ?? []).map((n: { name: string }) => n.name).sort();
  await expect.poll(saved).toEqual(['Dewi', 'Mara']);
  await other.context().close();
});

test('a place with a tag can be linked to an NPC, and another device sees both', async ({ page, browser }) => {
  const id = await createGame(page);
  await page.goto(`/g/${id}/steading`);
  await page.getByRole('button', { name: 'Add place' }).click();
  const place = (p: typeof page) => p.getByRole('list', { name: 'Places of interest list' }).getByRole('listitem').last();
  await page.getByRole('textbox', { name: 'Name *' }).fill('Old Mill');
  await page
    .getByRole('combobox', { name: 'Tags' })
    .or(page.getByRole('textbox', { name: 'Tags' }))
    .fill('ruin');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Save place' }).click();

  await openTab(page, 'NPCs');
  await startResident(page, 'Mara');
  const mara = (p: typeof page) => p.getByRole('listitem').filter({ hasText: 'Mara' }).first();
  await page.getByRole('combobox', { name: 'Tags' }).fill('miller');
  await page.keyboard.press('Enter');
  await page.getByRole('combobox', { name: 'Place' }).selectOption({ label: 'Old Mill' });
  await page.getByRole('button', { name: 'Save NPC' }).click();
  await expect(mara(page).getByText('miller')).toBeVisible();
  await expect(mara(page).getByText('Old Mill')).toBeVisible();

  const other = await freshPage(browser); // its own cache: only what the server has
  await other.goto(`/g/${id}/steading`);
  await expect(place(other).getByText('Old Mill').first()).toBeVisible({ timeout: 15_000 });
  await expect(place(other).getByText('ruin')).toBeVisible({ timeout: 15_000 });
  await openTab(other, 'NPCs');
  await expect(mara(other).getByText('Old Mill')).toBeVisible({ timeout: 15_000 });
  await other.context().close();
});

test('a removed starting fortification can be brought back with Undo, and another device sees it back', async ({ page, browser }) => {
  const id = await createGame(page);
  await page.goto(`/g/${id}/steading`);
  const militia = (p: typeof page) => p.getByText('Village militia', { exact: true });
  await expect(militia(page)).toBeVisible();

  await page.getByRole('button', { name: 'Remove Village militia' }).click();
  await expect(militia(page)).toBeHidden();
  const other = await freshPage(browser); // its own cache: only what the server has
  await other.goto(`/g/${id}/steading`);
  await expect(militia(other)).toBeHidden({ timeout: 15_000 });

  await undoRemoval(page);
  await expect(militia(page)).toBeVisible();
  await expect(militia(other)).toBeVisible({ timeout: 15_000 });
  await other.context().close();
});

test('Seasons Change notes are saved per season, and another device sees them', async ({ page, browser }) => {
  const id = await createGame(page);
  await page.goto(`/g/${id}/steading#seasons`);
  await page.getByRole('textbox', { name: 'Spring notes' }).fill('Mill: 1 Surplus on a 7+');
  await page.getByRole('textbox', { name: 'Winter notes' }).fill('Smokehouse: consume 1 less');
  await page.getByRole('textbox', { name: 'Spring notes' }).click(); // blur winter, so it saves now

  const other = await freshPage(browser); // its own cache: only what the server has
  await other.goto(`/g/${id}/steading#seasons`);
  await expect(other.getByRole('textbox', { name: 'Spring notes' })).toHaveValue('Mill: 1 Surplus on a 7+', { timeout: 15_000 });
  await expect(other.getByRole('textbox', { name: 'Winter notes' })).toHaveValue('Smokehouse: consume 1 less', { timeout: 15_000 });

  // The other device writes a different season; neither device loses a season to the other's save.
  await other.getByRole('textbox', { name: 'Summer notes' }).fill('Orchard: pick 1 more gain');
  await other.getByRole('textbox', { name: 'Spring notes' }).click(); // blur summer, so it saves now
  for (const p of [page, other]) {
    await expect(p.getByRole('textbox', { name: 'Summer notes' })).toHaveValue('Orchard: pick 1 more gain');
    await expect(p.getByRole('textbox', { name: 'Spring notes' })).toHaveValue('Mill: 1 Surplus on a 7+');
    await expect(p.getByRole('textbox', { name: 'Winter notes' })).toHaveValue('Smokehouse: consume 1 less');
  }
  await other.context().close();
});

test('each page sets its own tab title', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Hearthfire — Stonetop Party Tracker');
  const id = await createGame(page);
  await expect(page).toHaveTitle(/ — Hearthfire$/);
  await page.goto(`/g/${id}/gm`);
  await expect(page).toHaveTitle(/^GM Playbook — /);
});

test('Burn Brightly spends 2 XP for +1 once the character can level up, and the XP is saved', async ({ page, browser }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await page.goto(`/g/${id}/c/blessed`);
  const xp = page.getByLabel('XP', { exact: true });
  await xp.fill('3');
  await xp.blur();

  await openMoves(page);
  await page.getByRole('button', { name: 'Roll +STR' }).first().click();
  await expect.poll(async () => (await serverGame(id)).rolls.length).toBe(1);
  const burn = page.getByRole('button', { name: /^Burn Brightly/ });
  await expect(burn).toBeHidden(); // 3 XP is short of the 8 needed at level 1

  await xp.fill('8');
  await xp.blur();
  await burn.click(); // the roll stays, and the new XP opens the button
  await expect(burn).toBeHidden(); // once for each roll
  await expect(xp).toHaveValue('6');

  const other = await freshPage(browser);
  await other.goto(`/g/${id}/c/blessed`);
  await expect(other.getByLabel('XP', { exact: true })).toHaveValue('6');
  await other.context().close();
});

// Book 1, pp. 40, 52, 230: stats stop at +2, and a debility's disadvantage is cancelled by advantage.
test('a stat stops at +2, and advantage cancels a marked debility', async ({ page }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await page.goto(`/g/${id}/c/blessed`);

  const str = page.getByLabel('Strength', { exact: true });
  await str.fill('3');
  await str.blur();
  await expect(str).toHaveValue('2');

  await page.locator('label', { hasText: 'weakened' }).first().click();
  await openMoves(page);
  await page.getByRole('button', { name: 'Roll +STR' }).first().click();
  await expect(page.getByText('Debility: disadvantage.').first()).toBeVisible();
  await page
    .locator('label')
    .filter({ has: page.getByRole('radio', { name: 'Advantage', exact: true }) })
    .first()
    .click();
  await expect(page.getByText('Advantage cancels your debility.')).toHaveCount(1);
});

test('an ID that no game has is named before a game is made, and the open tab shows its state as a data attribute', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Game ID').fill('no-such-game-zz');
  await expect(page.getByText('No game found with that ID.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Join', exact: true })).toBeDisabled();
  await page.goto('/g/no-such-game-zz');
  await expect(page.getByRole('heading', { name: 'No such game' })).toBeVisible();

  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await page.goto(`/g/${id}/c/blessed`);
  const inventory = page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Inventory' });
  await inventory.click();
  await expect(inventory).toHaveAttribute('aria-current', 'step');
  await expect(page.locator('[data-section="inventory"]')).toHaveAttribute('data-current', 'true');
});

test('an insert is added as a tab and removed again', async ({ page }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await page.goto(`/g/${id}/c/blessed`);
  await addInsert(page, 'Revenant');
  await expect(page.getByRole('heading', { name: 'Terrible Purpose' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove Revenant' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Yes' }).click();
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Revenant' })).toHaveCount(0);
});

test('empty lists on the character sheet say what to do next', async ({ page }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await page.goto(`/g/${id}/c/blessed`);
  await openTab(page, 'Arcana');
  await expect(page.locator('.empty-state', { hasText: 'No minor arcana yet' })).toBeVisible();
});

test('a custom arcanum is created, marked, and seen from another device', async ({ page, browser }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await page.goto(`/g/${id}/c/blessed`);
  await openTab(page, 'Arcana');
  await page.getByRole('button', { name: 'Create custom arcanum' }).first().click();
  await page.getByRole('textbox', { name: 'Name *' }).fill('Moon Lens');
  await page.getByRole('button', { name: 'Checkbox list' }).click();
  await page.getByRole('textbox', { name: 'Checkbox list label' }).fill('Rites');
  await page.getByRole('textbox', { name: 'Checkboxes' }).fill('Face east\nSpeak a name');
  await page.getByRole('button', { name: 'Checkbox track' }).click();
  await page.getByRole('textbox', { name: 'Checkbox track label' }).fill('Charge');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await page.locator('label.choice', { hasText: 'Face east' }).click();
  const more = page.getByRole('button', { name: 'Increase Charge' });
  await more.click();
  await more.click();

  const other = await freshPage(browser);
  await other.goto(`/g/${id}/c/blessed`);
  await openTab(other, 'Arcana');
  await expect(other.getByText('Moon Lens')).toBeVisible();
  await expect(other.getByLabel('Face east')).toBeChecked();
  await expect(other.getByRole('group', { name: 'Charge' }).getByRole('status')).toHaveText('2');
  await other.context().close();
});

test('a move search with no match says so', async ({ page }) => {
  const id = await createGame(page);
  await page.goto(`/g/${id}/gm`);
  await openTab(page, 'Move Search');
  await page.getByRole('searchbox', { name: 'Search moves by name' }).fill('zzzzqq');
  await expect(page.locator('.empty-state', { hasText: 'No moves match "zzzzqq".' })).toBeVisible();
});

test('on a phone the GM tab strip scrolls to the last tab, which then opens and shows whole', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const id = await createGame(page);
  await page.goto(`/g/${id}/gm`);
  const list = page.getByRole('navigation', { name: 'Sections' }).getByRole('list');
  expect(await list.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true); // not all five fit

  await list.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
  const tab = list.getByRole('button', { name: 'Move Search' });
  await tab.click();
  await expect(tab).toHaveAttribute('aria-current', 'step');
  const [strip, box] = await Promise.all([list.boundingBox(), tab.boundingBox()]);
  expect(box!.x).toBeGreaterThanOrEqual(strip!.x);
  expect(box!.x + box!.width).toBeLessThanOrEqual(strip!.x + strip!.width + 1);
});

test('on a phone the Dice tab is a small icon button that still has its name', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const id = await createGame(page);
  await addCharacter(page, 'The Blessed');
  await page.goto(`/g/${id}/c/blessed`);
  const tab = page.getByRole('button', { name: 'Dice', exact: true });
  await expect(tab).toBeVisible();
  expect((await tab.boundingBox())!.width).toBeLessThanOrEqual(48);
});

test('on a phone a link to the last GM tab scrolls the strip to show it whole', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const id = await createGame(page);
  await page.goto(`/g/${id}/gm#move-search`);
  const list = page.getByRole('navigation', { name: 'Sections' }).getByRole('list');
  const tab = list.getByRole('button', { name: 'Move Search' });
  await expect(tab).toHaveAttribute('aria-current', 'step');
  await expect
    .poll(async () => {
      const [strip, box] = await Promise.all([list.boundingBox(), tab.boundingBox()]);
      return box!.x >= strip!.x && box!.x + box!.width <= strip!.x + strip!.width + 1;
    })
    .toBe(true);
});

test('a note typed with no connection is kept, and saved when the connection returns', async ({ page, context, browser }) => {
  test.setTimeout(90_000);
  const id = await createGame(page);
  await page.goto(`/g/${id}/gm`);
  const notes = page.getByRole('textbox', { name: 'Notes', exact: true });
  await expect(notes).toBeVisible();
  await page.waitForTimeout(1500); // the first load settles, so only the later writes meet the lost connection

  await context.setOffline(true);
  await notes.click();
  await page.keyboard.type('The well is dry');
  // The claim on the typing lock fails only after Firestore gives up. The text must still be there after that.
  await page.waitForTimeout(20_000);
  await expect(notes).toHaveText('The well is dry');
  await context.setOffline(false);
  await notes.blur();

  const other = await freshPage(browser);
  await other.goto(`/g/${id}/gm`);
  await expect(other.getByRole('textbox', { name: 'Notes', exact: true })).toHaveText('The well is dry', { timeout: 30_000 });
  await other.context().close();
});

test('crew text is saved when the player leaves the page at once', async ({ page }) => {
  const id = await createGame(page);
  await addCharacter(page, 'The Marshal');
  await party(page).getByRole('link', { name: 'The Marshal' }).click();
  await openTab(page, 'Crew');
  await page.getByRole('textbox', { name: 'Custom tag 1' }).fill('torchbearers');
  // Back twice: the tab, then the page. Both within the one second the save waits.
  await page.evaluate(() => history.go(-2));
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible();

  await expect.poll(async () => JSON.stringify((await serverGame(id)).characters)).toContain('torchbearers');
});

test('a game with a typed name gets a random ending', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Custom game name').fill('Barrow Friends');
  await expect(page.getByText(/a short random ending is added/i)).toBeVisible();
  await page.getByRole('button', { name: /create game/i }).click();
  await expect(page).toHaveURL(/\/g\/barrow-friends-[a-z0-9]{4}$/);
});

test('a page not opened yet is fetched at the start, so it also opens without a connection', async ({ page }) => {
  // A tab of the sheet, the moves of a playbook and the inserts.
  const later = [/src\/minor-arcana\.tsx/, /rules\/moves\/fox\.ts/, /src\/inserts\.tsx/];
  const fetched = Promise.all(later.map((file) => page.waitForResponse(file)));
  await page.goto('/');
  await fetched;
});

test('a sheet is not wider than a very narrow phone', async ({ page }) => {
  await createGame(page);
  await addCharacter(page, 'The Fox');
  await page.setViewportSize({ width: 320, height: 700 });
  await party(page).getByRole('link', { name: 'The Fox' }).click();
  await expect(page.getByText('Selected only').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
