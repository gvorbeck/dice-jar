import { adminDb, seedSupporterGame } from '@dice-jar/admin';
import { freshPage } from '@dice-jar/e2e-helpers';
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
  await expect(page.getByRole('status').filter({ hasText: /^\s*Dice:/ })).toBeVisible();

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
  await page.getByRole('button', { name: 'Roll abilities and hit points', exact: true }).click();
  await page.getByRole('button', { name: 'Roll your equipment', exact: true }).click();
  await page.getByRole('button', { name: 'Begin', exact: true }).click();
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
  await expect(page.getByRole('button', { name: 'Roll abilities and hit points', exact: true })).toBeVisible();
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
  await page.getByRole('button', { name: 'Yes' }).click(); // it can't be undone, so it asks first
  await expect(page.locator('[data-section="abilities"]').getByText(/Max HP/)).toBeVisible(); // and says what changed
  await expect(page.getByRole('button', { name: 'Omens remain' })).toBeDisabled();
  while (Number(await counter(page, 'Omens').textContent()) > 0) await page.getByRole('button', { name: 'Decrease Omens' }).click();
  await page.getByRole('button', { name: /^Regain d4/ }).click(); // Heretical Priest: d4 Omens (p. 54)
  await expect(counter(page, 'Omens')).not.toHaveText('0');
  await page.goto(gameUrl);
  await expect(page.getByText('Getting better')).toBeVisible();
  await expect(page.getByText('Omens regained')).toBeVisible();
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
  await page.getByRole('button', { name: /^Strength/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Test (STR)' })).toBeVisible();
  const weapon = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('button', { name: /^(Strike|Shoot)$/ }) })
    .first();
  const name = (await weapon.locator('.item__name').textContent())!;
  await weapon.getByRole('button', { name: /^(Strike|Shoot)$/ }).click();
  await expect(page.getByRole('status').filter({ hasText: `attack with ${name}` })).toBeVisible();
  await weapon.getByRole('button', { name: /^\d*d\d/ }).click();
  await expect(page.getByRole('status').filter({ hasText: `Damage with ${name}` })).toBeVisible();
});

test('an ability under the pointer is a light card with dark text, its note too, and the note rolls as well', async ({ page }) => {
  await createCharacter(page);
  await page.getByLabel('Armor', { exact: true }).selectOption({ label: 'Heavy armor' }); // tests Agility at a higher DR
  const card = page.locator('.score', { has: page.getByRole('button', { name: /^Agility/ }) });
  const note = card.getByText(/^tests at DR/);
  await note.scrollIntoViewIfNeeded();
  const box = (await note.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + 5);
  const dark = 'rgb(11, 10, 9)';
  await expect(card).toHaveCSS('background-color', 'rgb(236, 228, 208)');
  for (const text of [card.locator('.score__name'), card.locator('.score__value'), note]) await expect(text).toHaveCSS('color', dark);
  await page.mouse.click(box.x + 10, box.y + 5);
  await expect(page.getByRole('status').filter({ hasText: 'Test (AGI)' })).toBeVisible();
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
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByRole('button', { name: `Remove ${item}` })).toBeVisible();

  await page.getByRole('textbox', { name: 'Amount' }).fill('99999');
  await expect(page.getByRole('button', { name: 'Not that much silver' })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Amount' }).fill('5');
  await page.getByRole('button', { name: 'Gain', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Amount' })).toHaveValue('');
});

test('the name is changed on the sheet', async ({ page }) => {
  await createCharacter(page);
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Grym');
  await expect(page.getByRole('heading', { name: 'Grym', level: 1 })).toBeVisible();
  await expect(page.getByText('· Saved')).toBeVisible();
});

test('a test roll marks its result', async ({ page }) => {
  await createCharacter(page);
  await expect(page.locator('.result')).not.toHaveAttribute('data-tone');
  await page.getByRole('button', { name: /^Strength/ }).click();
  await expect(page.locator('.result[data-tone]')).toBeVisible();
});

test('a character at 0 HP is marked broken on the sheet and in the game list', async ({ page }) => {
  await createCharacter(page);
  await expect(counter(page, 'HP')).not.toHaveAttribute('data-warn');
  while ((await counter(page, 'HP').textContent()) !== '0') await page.getByRole('button', { name: 'Decrease HP' }).click();
  await expect(counter(page, 'HP')).toHaveAttribute('data-warn', 'true');
  await expect(page.locator('.counter--hp')).toHaveAttribute('style', /--value: 0;/); // the stylesheet draws each heart from it
  await page.getByRole('link', { name: /Back to game/ }).click(); // in the app, so the save is not lost on the way
  await expect(page.locator('.card[data-warn]').getByText('Broken')).toBeVisible();
});

test('without food, rest heals nothing', async ({ page }) => {
  await createCharacter(page);
  while (Number(await counter(page, 'Days of food').textContent()) > 0)
    await page.getByRole('button', { name: 'Decrease Days of food' }).click();
  await expect(page.getByRole('button', { name: 'No food: no healing' }).first()).toBeDisabled();
});

test('on a phone, a roll made below the roll panel shows at the bottom of the screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createCharacter(page, 'Fanged Deserter');
  const bar = page.locator('.result:not(:empty)');
  await expect(bar).toHaveCount(0); // nothing rolled yet
  const strength = page.getByRole('button', { name: /^Strength/ });
  await strength.scrollIntoViewIfNeeded();
  await strength.click();
  await expect(bar).toBeInViewport();
  await expect(bar).toContainText('Test (STR)');
  await page.getByRole('button', { name: 'Roll d20' }).scrollIntoViewIfNeeded();
  await expect(bar).toBeInViewport(); // the one place for a result, so it stays
});

test('a character left before anything is rolled leaves no card behind', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New character' }).click();
  await page.locator('label.choice', { hasText: 'Pale One' }).click(); // a class alone is not worth keeping
  await page.getByRole('link', { name: /Back to game/ }).click();
  await expect(page.getByText('No characters yet.')).toBeVisible();

  await page.getByRole('button', { name: 'New character' }).click();
  await page.getByRole('button', { name: 'Roll abilities and hit points', exact: true }).click();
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
  await expect(stale.getByRole('button', { name: 'Roll abilities and hit points', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Roll abilities and hit points', exact: true }).click();
  await page.getByRole('link', { name: /Back to game/ }).click();
  const server = await freshPage(browser); // its own cache: only what the server has
  await expect(async () => {
    await server.goto(gameUrl);
    await expect(server.getByText(/^HP \d+\/\d+$/)).toBeVisible({ timeout: 1000 });
  }).toPass();

  await stale.getByRole('link', { name: /Back to game/ }).click();
  await expect(stale.getByText(/^HP \d+\/\d+$/)).toBeVisible();
  await stale.waitForTimeout(1500); // a wrong delete lands a moment after leaving
  await expect(stale.getByText(/^HP \d+\/\d+$/)).toBeVisible();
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
  for (const tile of await page.locator('label.choice--radio').all()) {
    const box = (await tile.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(group.x - 1);
    expect(box.x + box.width).toBeLessThanOrEqual(group.x + group.width + 1);
  }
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

test('a very long roll leaves the page in sight on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createCharacter(page, 'Fanged Deserter');
  await page.getByLabel('Dice', { exact: true }).fill('100d1000+100d1000');
  await page.getByRole('button', { name: 'Roll dice' }).click();
  const bar = page.locator('.result:not(:empty)');
  await expect(bar).toContainText('100d1000');
  expect((await bar.boundingBox())!.height).toBeLessThan(150);
});

test('the logo shows no text of its own under the pointer', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  const home = page.getByRole('banner').getByRole('link', { name: 'Corpseroll' });
  await home.hover();
  await expect(home).toHaveCSS('color', 'rgba(0, 0, 0, 0)');
});

test('a page not opened yet is fetched at the start, so it also opens without a connection', async ({ page }) => {
  const later = page.waitForResponse(/app\/OpenRecord\.tsx/);
  await page.goto('/');
  await later;
});
