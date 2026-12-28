import { readFileSync } from 'node:fs';
import { adminDb, seedSupporterGame } from '@dice-jar/admin';
import { answerCall, freshPage } from '@dice-jar/e2e-helpers';
import { newGame } from '@dice-jar/firebase';
import { expect, test } from '@playwright/test';
import { createCharacter, finishCharacter, hp, startCharacter } from './helpers';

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
  await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toBeVisible();

  await page.getByRole('link', { name: /Back to game/ }).click();
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await expect(page.getByRole('link', { name: 'Wren' }).first()).toBeVisible();
  await expect(page.getByRole('cell', { name: /Check \(STR\)/ })).toBeVisible();
  await expect(page.getByRole('cell', { name: /2d6\+1/ })).toBeVisible();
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
  await page.getByRole('button', { name: 'Roll hit points' }).click();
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

  await page.getByRole('button', { name: /Careers/ }).click();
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
  await expect(page.getByRole('button', { name: 'Level up', exact: true })).toBeDisabled();
  for (const a of ['STR', 'DEX', 'INT']) await page.locator('label.choice', { hasText: new RegExp(`^${a} `) }).click();
  await page.getByRole('button', { name: 'Level up', exact: true }).click();
  await expect(page.getByText(/Level 2 Lowlife/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Creation steps' })).toBeHidden(); // its rolls would overwrite a played sheet
  await expect(page.getByRole('heading', { name: 'LEVEL UP' })).toBeHidden();
});

test('a game lists its characters, and a character can be deleted', async ({ page }) => {
  const { gameUrl } = await createCharacter(page);
  await page.getByRole('link', { name: /Back to game/ }).click();
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await page.getByRole('button', { name: 'Delete Wren' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('No characters yet.')).toBeVisible();
});

test('a game that does not exist offers to create it', async ({ page }) => {
  await page.goto('/g/brand-new-game');
  await expect(page.getByRole('heading', { name: 'No such game' })).toBeVisible();
  await page.getByRole('button', { name: 'Create game brand-new-game' }).click();
  await expect(page.getByRole('heading', { name: /^brand-new-game-[a-z0-9]{4}$/ })).toBeVisible();
});

test('the home page opens a game by ID and remembers it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  await expect(page).toHaveURL(/\/g\/[^/]+$/);
  const id = new URL(page.url()).pathname.split('/').pop()!;
  await expect(page.getByRole('heading', { name: id, exact: true })).toBeVisible(); // the game is remembered once it has loaded
  await page.goto('/');
  await expect(page.getByRole('link', { name: id })).toBeVisible();
  await page.getByLabel('Game ID').fill(id);
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/g/${id}$`));
});

test('a sheet whose name was cleared still opens as the sheet, not the creator', async ({ page, browser }) => {
  const { characterUrl } = await createCharacter(page);
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('');
  await expect(page.getByRole('heading', { name: 'Unnamed' })).toBeVisible();

  const other = await freshPage(browser); // its own cache: only what the server has
  await expect(async () => {
    await other.goto(characterUrl);
    await expect(other.getByRole('heading', { name: 'Unnamed' })).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(other.getByRole('heading', { name: 'Create a character' })).toBeHidden();
  await other.context().close();
});

test('the same career cannot be picked twice', async ({ page }) => {
  await startCharacter(page); // acolyte and acrobat
  await page.getByRole('button', { name: /Careers/ }).click();
  const second = page.getByLabel('Career 2', { exact: true });
  await expect(second.locator('option', { hasText: /^acolyte$/ })).toBeDisabled();
  await expect(second.locator('option', { hasText: /^actor$/ })).toBeEnabled();
});

test("a career's items are listed on Gear and can be left behind", async ({ page }) => {
  await startCharacter(page); // acolyte and acrobat
  await page.getByRole('button', { name: /Gear/ }).click();
  const box = page.getByRole('checkbox', { name: 'candlestick' });
  await expect(box).toBeChecked();
  await expect(page.getByText(/Slots:\s*7 of/)).toBeVisible(); // six career items and the helmet
  await page.locator('label.choice', { hasText: 'candlestick' }).click();
  await expect(box).not.toBeChecked();
  await expect(page.getByText(/Slots:\s*6 of/)).toBeVisible();
});

test('changing a career swaps its items', async ({ page }) => {
  await startCharacter(page); // acolyte and acrobat
  await page.getByRole('button', { name: /Careers/ }).click();
  await page.getByLabel('Career 1', { exact: true }).selectOption('actor');
  await page.getByRole('button', { name: /Gear/ }).click();
  await expect(page.getByRole('checkbox', { name: 'wig' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'candlestick' })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'lamp oil' })).toBeChecked(); // the second career stays
});

test('gear that does not fit in the free slots cannot be added', async ({ page }) => {
  await startCharacter(page); // CON 1 gives 11 slots; six career items and the helmet fill 7
  await page.getByRole('button', { name: /Gear/ }).click();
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
  await page.getByRole('button', { name: 'Undo' }).click();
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
  await expect(stale.getByRole('button', { name: 'Roll hit points' })).toBeVisible();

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

test('a game page has a premium section, off until a supporter code turns it on', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate game' }).click();
  const premium = page.getByRole('region', { name: 'Premium', exact: true });
  await expect(premium.getByText(/Premium is off/)).toBeVisible();
  await expect(premium.getByRole('button', { name: 'Turn on' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download game backup' })).toHaveCount(0); // a premium feature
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

test('a game with premium downloads a backup, and its characters come back from the file without copies', async ({ page }) => {
  const { gameId, gameUrl } = await createCharacter(page);
  await page.getByRole('link', { name: /Back to game/ }).click(); // in-app, so the sheet's autosave flushes first
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await seedSupporterGame(adminDb('demo-knave').doc(`games/${gameId}`), newGame());
  const backup = page.getByRole('region', { name: 'BACKUP' });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    backup.getByRole('button', { name: 'Download game backup' }).click(),
  ]);
  const path = await download.path();
  expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({ app: 'Glyph Quest', gameId, characters: [{ name: 'Wren' }] });
  await backup.getByLabel('Backup file').setInputFiles(path);
  await expect(backup.getByRole('status')).toHaveText('Added 0 characters. 1 character was already in this game.');
  await page.getByRole('button', { name: 'Delete Wren' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('No characters yet.')).toBeVisible();
  await backup.getByLabel('Backup file').setInputFiles(path);
  await expect(backup.getByRole('status')).toHaveText('Added 1 character.');
  await expect(page.getByRole('link', { name: 'Wren' })).toBeVisible();
});

test('a sheet prints only when the game has premium', async ({ page }) => {
  const { gameId } = await createCharacter(page);
  const print = page.getByRole('button', { name: 'Print / PDF' });
  await expect(print).toHaveCount(0);
  await seedSupporterGame(adminDb('demo-knave').doc(`games/${gameId}`), newGame());
  await page.evaluate(() => (window.print = () => document.body.setAttribute('data-printed', '')));
  await print.click();
  await expect(page.locator('body[data-printed]')).toHaveCount(1);
});

test('a game with premium says so last on the page, closed, and offers Revoke', async ({ page }) => {
  await seedSupporterGame(adminDb('demo-knave').doc('games/e2e-premium'), newGame());
  await page.goto('/g/e2e-premium');
  await expect(page.getByRole('heading', { level: 1 }).getByRole('img', { name: 'Premium game' })).toBeVisible();
  const premium = page.getByRole('region', { name: 'Premium: Active' });
  await expect(page.locator('main section').last()).toHaveAttribute('aria-labelledby', (await premium.getAttribute('aria-labelledby'))!);
  await expect(premium.getByText(/^Premium is on/)).toBeHidden();
  await premium.getByRole('button', { name: 'Premium: Active' }).click();
  await expect(premium.getByText(/^Premium is on for everyone in this game\./)).toBeVisible();
  await expect(premium.getByRole('button', { name: 'Revoke' })).toBeVisible();
});

test('the footer names Glyph Quest as the independent production', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('contentinfo')).toContainText(
    'Glyph Quest is an independent production of J. Garrett Vorbeck and is not affiliated with Questing Beast LLC.',
  );
});

test('the footer links the premium section of dicejar.games, and the game premium section links Polar', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Subscribe to premium' })).toHaveAttribute(
    'href',
    'https://dicejar.games/#premium',
  );
  await page.getByRole('button', { name: 'Generate game' }).click();
  const premium = page.getByRole('region', { name: 'Premium', exact: true });
  await expect(premium.getByRole('link', { name: 'Get a supporter code' })).toHaveAttribute('href', /^https:\/\/buy\.polar\.sh\/polar_cl_/);
  await expect(premium.getByRole('link', { name: 'Manage subscription' })).toHaveAttribute('href', 'https://polar.sh/dice-jar/portal');
});

// Rolls already in a game's log, oldest first, in the shape the rules allow.
const seedRolls = async (gameId: string, count: number) => {
  const rolls = adminDb('demo-knave').collection(`games/${gameId}/rolls`);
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
  const free = `free-log-${Date.now()}`; // a retry gets new games
  const long = `long-log-${Date.now()}`;
  await adminDb('demo-knave').doc(`games/${free}`).set(newGame());
  await seedRolls(free, 55);
  await page.goto(`/g/${free}`);
  const log = page.getByRole('region', { name: 'ROLL LOG' });
  await expect(log.getByRole('row')).toHaveCount(51); // the header and the newest 50
  await expect(log.getByRole('button', { name: 'Show older rolls' })).toHaveCount(0);

  await seedSupporterGame(adminDb('demo-knave').doc(`games/${long}`), newGame());
  await seedRolls(long, 105);
  await page.goto(`/g/${long}`);
  await expect(log.getByRole('row')).toHaveCount(51);
  await log.getByRole('button', { name: 'Show older rolls' }).click();
  await expect(log.getByRole('row')).toHaveCount(101);
  await log.getByRole('button', { name: 'Show older rolls' }).click();
  await expect(log.getByRole('row')).toHaveCount(106);
  await expect(log.getByRole('row').last()).toContainText('Seed 0');
  await expect(log.getByRole('button', { name: 'Show older rolls' })).toHaveCount(0);
});

// Characters already in a game, written past the rules as an older game could have them.
const seedCharacters = async (gameId: string, count: number) => {
  const characters = adminDb('demo-knave').collection(`games/${gameId}/characters`);
  await Promise.all(
    Array.from({ length: count }, (_, i) => characters.doc(`seed-${i}`).set({ name: `Seed ${i}`, createdAt: Date.now() + i })),
  );
};

test('a free game holds 5 characters, keeps a sixth it already has, and premium lifts the limit', async ({ page }) => {
  const add = page.getByRole('button', { name: 'New character' });
  const limit = page.getByText('A free game holds 5 characters. Premium removes the limit.');
  const free = `free-cap-${Date.now()}`; // a retry gets new games
  await adminDb('demo-knave').doc(`games/${free}`).set(newGame());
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
  await seedSupporterGame(adminDb('demo-knave').doc(`games/${premium}`), newGame());
  await seedCharacters(premium, 6);
  await page.goto(`/g/${premium}`);
  await expect(page.getByRole('link', { name: 'Seed 5' })).toBeVisible();
  await expect(add).toBeEnabled();
  await expect(limit).toHaveCount(0);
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

test('a locked game asks for its password, and the right one lets this browser in', async ({ page }) => {
  const gameId = `e2e-locked-${Date.now()}`;
  const game = adminDb('demo-knave').doc(`games/${gameId}`);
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
  await expect(page.getByRole('heading', { name: gameId })).toBeVisible();
  await expect(page.getByText(/^Only players who typed the password/)).toBeVisible();
});

test('a premium game sets a password, and the browser that set it stays in', async ({ page }) => {
  const gameId = `e2e-lock-${Date.now()}`;
  const game = adminDb('demo-knave').doc(`games/${gameId}`);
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
  await expect(page.getByRole('heading', { name: gameId })).toBeVisible();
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
  const later = page.waitForResponse(/pages\/(Character\/)?Character\.tsx/);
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
  const section = page.getByRole('region', { name: 'DISCORD' });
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
