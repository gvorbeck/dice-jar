import { adminDb, seedSupporterGame } from '@dice-jar/admin';
import { freshPage, rename } from '@dice-jar/e2e-helpers';
import { newGame } from '@dice-jar/firebase';
import { expect, test } from '@playwright/test';
import { createCharacter, finishCharacter, hp, openStep, startCharacter } from './helpers';

test('a character goes from creation to the roll log', async ({ page }) => {
  const { gameUrl } = await createCharacter(page);
  await expect(page.getByText(/Armor Class\s*12/)).toBeVisible(); // 11 + a helmet (p. 38)
  await expect(page.getByRole('listitem').filter({ hasText: 'candlestick' })).toBeVisible(); // acolyte's items

  await page.getByRole('button', { name: 'Roll d20' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Check (STR)' })).toBeVisible();

  await page.getByLabel('Dice', { exact: true }).fill('2d6+1');
  await page.getByRole('button', { name: 'Roll dice' }).click();
  await expect(page.getByRole('status').filter({ hasText: '2d6+1' })).toBeVisible();
  await page.getByLabel('Dice', { exact: true }).fill('nope');
  await page.getByRole('button', { name: 'Roll dice' }).click();
  await expect(page.getByRole('status').filter({ hasText: /^\s*Dice:/ })).toBeVisible();

  await page.getByRole('link', { name: /Back to game/ }).click();
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await expect(page.getByRole('link', { name: 'Wren' }).first()).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /Check \(STR\)/ })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /2d6\+1/ })).toBeVisible();
});

test('each creation step says whether it still has open items', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New character' }).click();
  const step = (name: string, status: 'has open items' | 'complete') => page.getByRole('button', { name: `${name} ${status}` });
  await expect(step('Abilities', 'has open items')).toBeVisible();
  await expect(step('Careers', 'has open items')).toBeVisible();
  await expect(step('Gear', 'complete')).toBeVisible(); // nothing carried, nothing over the slots
  await expect(step('Details', 'has open items')).toBeVisible();

  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Increase STR strength' }).click();
  await page.getByRole('button', { name: 'Roll hit points', exact: true }).click();
  await expect(step('Abilities', 'complete')).toBeVisible();
  await expect(step('Careers', 'has open items')).toBeVisible();
  // The open step is dark with a paper chip for its mark, so the mark needs its own ink.
  await expect(step('Abilities', 'complete')).toHaveAttribute('aria-current', 'step');
  const contrast = await step('Abilities', 'complete')
    .locator('.steps__flag')
    .evaluate((el) => {
      const lum = (css: string) => {
        const [r, g, b] = css
          .match(/\d+/g)!
          .slice(0, 3)
          .map((v) => {
            const c = Number(v) / 255;
            return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const [a, b] = [lum(getComputedStyle(el).color), lum(getComputedStyle(el).backgroundColor)];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
  expect(contrast).toBeGreaterThanOrEqual(3); // WCAG 1.4.11 for a graphic mark

  await openStep(page, 'Careers');
  await page.getByLabel('Career 1', { exact: true }).selectOption('acolyte');
  await page.getByLabel('Career 2', { exact: true }).selectOption('acrobat');
  await expect(step('Careers', 'complete')).toBeVisible();
});

test('the sheet blocks Open sheet until creation is complete', async ({ page }) => {
  await startCharacter(page);
  await expect(page.getByRole('button', { name: 'Open sheet' })).toBeDisabled();
  await expect(page.getByText('Name your character')).toBeVisible();
  await finishCharacter(page);
});

test('a creation counter is a card, and the home page is wide', async ({ page }) => {
  await page.goto('/');
  const main = await page.getByRole('main').boundingBox();
  const footer = await page.getByRole('contentinfo').boundingBox();
  expect(main?.width).toBe(footer?.width); // the footer fills the column, and a reading page is narrower
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New character' }).click();
  await expect(page.getByRole('group', { name: 'STR strength' })).toHaveClass(/counter--card/);
});

test('a counter warns at 0 HP and when there are wounds', async ({ page }) => {
  await createCharacter(page);
  await expect(hp(page)).not.toHaveAttribute('data-warn');
  const decrease = page.getByRole('button', { name: 'Decrease HP' });
  while (await decrease.isEnabled()) await decrease.click();
  await expect(hp(page)).toHaveText('0');
  await expect(hp(page)).toHaveAttribute('data-warn', 'true');
  await page.getByRole('button', { name: 'Increase Wounds' }).click();
  await expect(page.getByRole('group', { name: 'Wounds' }).locator('output')).toHaveAttribute('data-warn', 'true');
});

test('what changes on the sheet reaches the server', async ({ page, browser }) => {
  const { characterUrl } = await createCharacter(page);
  const before = Number(await hp(page).textContent());
  await page.getByRole('button', { name: 'Decrease HP' }).click();
  await page.getByRole('button', { name: 'Increase Wounds' }).click();
  await page.getByRole('textbox', { name: 'Notes' }).fill('Owes the innkeeper');

  const other = await freshPage(browser); // its own cache: only what the server has
  await expect(async () => {
    await other.goto(characterUrl);
    await expect(hp(other)).toHaveText(String(before - 1), { timeout: 1000 });
    await expect(other.getByRole('textbox', { name: 'Notes' })).toHaveValue('Owes the innkeeper', { timeout: 1000 });
  }).toPass();
  await expect(other.getByRole('group', { name: 'Wounds' }).locator('output')).toHaveText('1');
  await other.context().close();
});

test('a character with the XP for the next level levels up', async ({ page }) => {
  await createCharacter(page);
  await expect(page.getByRole('button', { name: 'Creation steps' })).toBeHidden(); // its rolls would overwrite a played sheet
  await page.getByRole('textbox', { name: 'XP' }).fill('2000');
  await page.getByRole('textbox', { name: 'XP' }).press('Tab');
  await expect(page.getByRole('heading', { name: 'LEVEL UP' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Level up/ })).toBeDisabled();
  for (const a of ['STR', 'DEX', 'INT']) await page.locator('label.choice', { hasText: new RegExp(`^${a} `) }).click();
  await page.getByRole('button', { name: 'Level up', exact: true }).click();
  await expect(page.getByText(/^Level\s*2 Lowlife$/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Creation steps' })).toBeHidden(); // its rolls would overwrite a played sheet
  await expect(page.getByRole('heading', { name: 'LEVEL UP' })).toBeHidden();
});

test('a sheet whose name was cleared still opens as the sheet, not the creator', async ({ page, browser }) => {
  const { characterUrl } = await createCharacter(page);
  await rename(page, 'character', '');
  await expect(page.getByRole('heading', { name: 'Unnamed' })).toBeVisible();

  const other = await freshPage(browser); // its own cache: only what the server has
  await expect(async () => {
    await other.goto(characterUrl);
    await expect(other.getByRole('heading', { name: 'Unnamed' })).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(other.getByRole('navigation', { name: 'Creation steps' })).toBeHidden();
  await other.context().close();
});

test('the same career cannot be picked twice', async ({ page }) => {
  await startCharacter(page); // acolyte and acrobat
  await openStep(page, 'Careers');
  const second = page.getByLabel('Career 2', { exact: true });
  await expect(second.locator('option', { hasText: /^acolyte$/ })).toBeDisabled();
  await expect(second.locator('option', { hasText: /^actor$/ })).toBeEnabled();
});

test("a career's items are listed on Gear and can be left behind", async ({ page }) => {
  await startCharacter(page); // acolyte and acrobat
  await openStep(page, 'Gear');
  const box = page.getByRole('checkbox', { name: 'candlestick' });
  await expect(box).toBeChecked();
  await expect(page.getByText(/Slots:\s*7 of/)).toBeVisible(); // six career items and the helmet
  await page.locator('label.choice', { hasText: 'candlestick' }).click();
  await expect(box).not.toBeChecked();
  await expect(page.getByText(/Slots:\s*6 of/)).toBeVisible();
});

test('changing a career swaps its items', async ({ page }) => {
  await startCharacter(page); // acolyte and acrobat
  await openStep(page, 'Careers');
  await page.getByLabel('Career 1', { exact: true }).selectOption('actor');
  await openStep(page, 'Gear');
  await expect(page.getByRole('checkbox', { name: 'wig' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'candlestick' })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'lamp oil' })).toBeChecked(); // the second career stays
});

test('gear that does not fit in the free slots cannot be added', async ({ page }) => {
  await startCharacter(page); // CON 1 gives 11 slots; six career items and the helmet fill 7
  await openStep(page, 'Gear');
  const twoHanded = page.getByRole('button', { name: /Add two-handed weapon/ });
  await twoHanded.click();
  await twoHanded.click();
  await expect(page.getByText(/Slots:\s*11 of/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Add one-handed weapon/ })).toBeDisabled();
  await expect(page.getByRole('checkbox', { name: 'Shield' })).toBeDisabled();
  await expect(page.getByRole('checkbox', { name: 'Helmet' })).toBeEnabled(); // what is carried can always be left
  await page.getByRole('textbox', { name: 'New item' }).fill('idol');
  await expect(page.getByRole('button', { name: 'Add item' })).toBeDisabled();
  await page.locator('label.choice', { hasText: 'candlestick' }).click();
  await expect(page.getByRole('button', { name: 'Add item' })).toBeEnabled();
  await page.getByRole('button', { name: 'Add item' }).click(); // full again, with the candlestick left out
  await expect(page.getByRole('checkbox', { name: 'candlestick' })).toBeDisabled();
  await expect(page.getByRole('checkbox', { name: 'censer' })).toBeEnabled();
});

test('a dead character cannot rest', async ({ page }) => {
  await createCharacter(page); // CON 1: 11 slots
  const rest = page.getByRole('button', { name: 'Rest: HP to maximum' });
  await expect(rest).toBeEnabled();
  for (let i = 0; i < 11; i++) await page.getByRole('button', { name: 'Increase Wounds' }).click();
  await expect(page.getByText(/this character is dead/)).toBeVisible();
  await expect(rest).toBeDisabled();
});

test('removed gear can be brought back with Undo', async ({ page }) => {
  await createCharacter(page);
  const row = page.getByRole('listitem').filter({ hasText: 'candlestick' });
  await expect(row).toBeVisible();

  await page.getByRole('button', { name: 'Remove candlestick' }).click();
  await expect(row).toBeHidden();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(row).toBeVisible();
});

test('a character left before anything is placed or rolled leaves no card behind', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New character' }).click();
  await page.waitForURL(/\/g\/[^/]+\/c\/[^/]+$/);
  await page.getByRole('link', { name: /Back to game/ }).click();
  await expect(page.getByText('No characters yet.')).toBeVisible();

  await page.getByRole('button', { name: 'New character' }).click();
  await page.getByRole('button', { name: 'Increase STR strength' }).click();
  await page.getByRole('link', { name: /Back to game/ }).click();
  await expect(page.getByRole('link', { name: 'Unnamed' })).toBeVisible(); // a point placed, so it stays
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
  await expect(stale.getByRole('button', { name: 'Roll hit points', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Increase STR strength' }).click();
  await page.getByRole('link', { name: /Back to game/ }).click();
  const server = await freshPage(browser); // its own cache: only what the server has
  await expect(async () => {
    await server.goto(gameUrl);
    await expect(server.getByRole('link', { name: 'Unnamed' })).toBeVisible({ timeout: 1000 });
  }).toPass();

  await stale.getByRole('link', { name: /Back to game/ }).click();
  await stale.waitForTimeout(1500); // a wrong delete lands a moment after leaving
  await expect(stale.getByRole('link', { name: 'Unnamed' })).toBeVisible();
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

test('a long reason of a button that is off takes its own line on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await page.getByRole('button', { name: 'New character' }).click();
  await page.waitForURL(/\/c\/[^/]+$/);
  await page.goto(`${page.url()}#details`); // with every step before it still open
  const finish = page.getByRole('button', { name: /^Open sheet.*Name your character/ });
  const button = (await finish.boundingBox())!;
  const why = (await finish.locator('.btn__why').boundingBox())!;
  expect(why.x - button.x).toBeLessThan(40); // it starts at the left, not in a column beside the label
});

test('a sheet prints only when the game has premium', async ({ page }) => {
  const { gameId } = await createCharacter(page);
  const print = page.getByRole('button', { name: 'Print / PDF' });
  await expect(print).toHaveCount(0);
  await seedSupporterGame(adminDb('demo-knave').doc(`games/${gameId}`), newGame());
  await page.evaluate(() => (window.print = () => document.body.setAttribute('data-printed', '')));
  await print.click();
  await expect(page.locator('body[data-printed]')).toHaveCount(1);
  // A browser prints the drawn layers as white paper over the text, unless the player asks for the background.
  await page.emulateMedia({ media: 'print' });
  const covers = await page.locator('body, .section').evaluateAll((all) => all.map((e) => getComputedStyle(e, '::after').display));
  expect(new Set(covers)).toEqual(new Set(['none']));
  await expect(page.locator('.section__title').first()).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  // Paper shows the values, and no button: all games share this rule (packages/app/structure.css).
  await expect(page.getByRole('main').getByRole('button')).toHaveCount(0);
  await expect(page.locator('.counter__value').first()).toBeVisible();
});

test('the footer names Glyph Quest as the independent production', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('contentinfo')).toContainText(
    'Glyph Quest is an independent production of J. Garrett Vorbeck and is not affiliated with Questing Beast LLC.',
  );
});

test('the footer links the premium section of dicejar.games', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Subscribe to premium' })).toHaveAttribute(
    'href',
    'https://dicejar.games/#premium',
  );
});

test('a decimal typed in a number box saves as a whole number', async ({ page }) => {
  await createCharacter(page);
  const xp = page.getByRole('textbox', { name: 'XP', exact: true });
  await xp.fill('');
  await xp.pressSequentially('1.5'); // key by key, so a refused "." would show as 15
  await xp.press('Tab');
  await expect(xp).toHaveValue('2');
  await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toHaveCount(0);
  await expect(page.getByText('· Saved')).toBeVisible();
  await page.reload();
  await expect(xp).toHaveValue('2');
});

// p. 6: a level raises three different scores, and 10 is the most a score can be.
test('a level-up cannot spend a point on a score that is already 10', async ({ page }) => {
  await createCharacter(page);
  const [, gameId, id] = /\/g\/([^/]+)\/c\/([^/?#]+)/.exec(page.url())!;
  // Only level-ups raise a score on the sheet, so set one up in the database.
  const doc = adminDb('demo-knave').doc(`games/${gameId}/characters/${id}`);
  await expect.poll(async () => (await doc.get()).data()).toMatchObject({ character: { created: true, name: 'Wren' } }); // the last creation save
  await doc.update({ 'character.abilities.str': 10, 'character.xp': 2000 });
  await page.reload();
  await expect(page.getByRole('checkbox', { name: /^STR 10/ })).toBeDisabled();

  // With fewer than three scores left to raise, the panel asks for that many.
  await doc.update({ 'character.abilities': { str: 10, dex: 10, con: 10, int: 10, wis: 1, cha: 1 } });
  await page.reload();
  await expect(page.getByText(/Add 1 to two different abilities/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pick two at random and level up' })).toBeVisible();
  await doc.update({ 'character.abilities.wis': 10 });
  await page.reload();
  await expect(page.getByText(/Add 1 to one ability/)).toBeVisible();
});

test('a page not opened yet is fetched at the start, so it also opens without a connection', async ({ page }) => {
  const later = page.waitForResponse(/src\/character\.tsx/);
  await page.goto('/');
  await later;
});

test('an open sheet takes in what someone else saves, such as damage from Discord', async ({ page }) => {
  const { gameId, characterUrl } = await createCharacter(page);
  const characterId = characterUrl.split('/').at(-1)!;
  await expect(page.getByText('· Saved')).toBeVisible();
  await adminDb('demo-knave').doc(`games/${gameId}/characters/${characterId}`).update({ 'character.hp': 0, hp: 0 });
  await expect(hp(page)).toHaveText(/^0/);
});

test('a premium game connects a Discord webhook, and a free game has no Discord section', async ({ page }) => {
  const sent: { url?: string }[] = [];
  // The real Function is unreachable in tests, so a page route answers for it.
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
  await page.waitForURL(/\/g\/[^/]+$/);
  const gameId = page.url().split('/').at(-1)!;
  const section = page.getByRole('region', { name: 'Discord' });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(section).toHaveCount(0);

  await seedSupporterGame(adminDb('demo-knave').doc(`games/${gameId}`), newGame());
  await section.getByLabel('Webhook URL', { exact: true }).fill('  https://discord.com/api/webhooks/1/abc  ');
  await section.getByRole('button', { name: 'Connect' }).click();
  await expect(section.getByText('Rolls post to Discord as')).toContainText('Table channel');
  expect(sent.at(-1)?.url).toBe('https://discord.com/api/webhooks/1/abc'); // trimmed
  await section.getByRole('button', { name: 'Disconnect' }).click();
  await expect(section.getByText('Disconnected. Rolls no longer post to Discord.')).toBeVisible();
});
