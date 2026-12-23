import { readFileSync } from 'node:fs';
import { adminDb, seedSupporterGame } from '@dice-jar/admin';
import { answerCall, freshPage } from '@dice-jar/e2e-helpers';
import { newGame } from '@dice-jar/firebase';
import { expect, test } from '@playwright/test';
import { choose, command, counter, log, createCharacter, finishCharacter, startCharacter } from './helpers';

test('a character goes from creation to the crew roll log', async ({ page }) => {
  const { gameUrl } = await createCharacter(page);
  await expect(page.getByText('MARINE · HIGH SCORE 0')).toBeVisible();
  await expect(page.getByText('TRIGGER: YOU PANIC')).toBeVisible(); // the Marine's Trauma Response (PSG p. 4)

  await page.getByRole('button', { name: /^FEAR/ }).click();
  await expect(page.getByRole('status').filter({ hasText: /^LAST ROLL\s*FEAR SAVE \d\d VS \d+\./ })).toBeVisible();

  await command(page, 'roll str');
  await expect(log(page)).toContainText(/STRENGTH \d\d VS \d+\./);
  await command(page, 'roll str +');
  await expect(log(page)).toContainText(/STRENGTH \[\+\] \d\d VS \d+, \d\d DROPPED\./); // Advantage rolls twice (PSG p. 19.1)
  await command(page, 'rest');
  await expect(log(page)).toContainText(/REST SAVE \(\w+\) \d\d VS \d+\./); // the worst Save (PSG p. 20.2)
  await command(page, 'xyzzy');
  await expect(log(page)).toContainText('UNKNOWN COMMAND: XYZZY. TYPE HELP.');

  await page.getByRole('link', { name: '< BACK TO CREW' }).click();
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await expect(page.getByRole('region', { name: 'Characters' }).getByRole('link', { name: 'Okafor' })).toBeVisible();
  await expect(page.getByText(/^HEALTH \d+ · STRESS \d+$/)).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /FEAR SAVE \d\d VS/ })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /STRENGTH \d\d VS/ })).toBeVisible();
  await expect(page.getByText('UNKNOWN COMMAND')).toBeHidden(); // an error stays on the sheet that typed it
});

test('a crew card keeps all its text inside the monitor, and a click anywhere on it opens the sheet', async ({ page }) => {
  const { gameUrl } = await createCharacter(page);
  await page.getByRole('link', { name: '< BACK TO CREW' }).click();
  const box = page.locator('.crew-card .monitor');
  await expect(box.getByRole('link', { name: 'Okafor' })).toBeVisible();
  await expect(box.getByText('MARINE', { exact: true })).toBeVisible();
  await expect(box.getByText(/^HEALTH \d+ · STRESS \d+$/)).toBeVisible();
  await box.getByRole('button', { name: 'Delete Okafor' }).click(); // Delete sits above the link that covers the box
  await expect(page.getByRole('button', { name: 'Delete', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await box.click({ position: { x: 20, y: 70 } }); // on the trace, away from the name
  await expect(page).toHaveURL(new RegExp(`${gameUrl}/c/[^/]+$`));
});

test('Finish character shows only once creation is complete', async ({ page }) => {
  await startCharacter(page);
  await expect(page.getByRole('button', { name: 'FINISH CHARACTER' })).toBeHidden();
  await expect(page.getByText('Enter a name.')).toBeVisible();
  await finishCharacter(page);
});

test('a new class clears the class picks but keeps the rolls', async ({ page }) => {
  await startCharacter(page);
  await page.getByRole('button', { name: /^2 CLASS/ }).click();
  await choose(page, /^TEAMSTER/);
  await page.getByRole('button', { name: /^5 IDENTITY/ }).click();
  for (const line of ['Choose your bonus Skills.', 'Roll your Loadout.', 'Enter a name.'])
    await expect(page.getByText(line, { exact: true })).toBeVisible();
  await expect(page.getByText(/^Roll your (Stats|Saves|Health)/)).toBeHidden();
});

test("an Android's monitor reads a signal in Hz, not a pulse", async ({ page }) => {
  await startCharacter(page);
  await page.getByRole('link', { name: '< BACK TO CREW' }).click();
  await expect(page.getByRole('img', { name: /^Heart monitor: \d+ beats per minute/ })).toBeVisible(); // the Marine startCharacter makes
  await page.getByRole('link', { name: 'UNNAMED' }).click();
  await page.getByRole('button', { name: /^2 CLASS/ }).click();
  await choose(page, /^ANDROID/);
  await page.getByRole('link', { name: '< BACK TO CREW' }).click();
  await expect(page.getByRole('img', { name: /^Signal monitor: \d+ hertz/ })).toBeVisible();
  await expect(page.locator('.crew-card .monitor__reading')).toContainText('HZ');
});

test('Health at zero gives a Wound and resets Health, and Max Wounds calls for a Death Save', async ({ page }) => {
  await createCharacter(page);
  await command(page, 'hp 0');
  await expect(log(page)).toContainText('HEALTH AT ZERO. WOUND 1 OF 3. ROLL ON WOUND TABLE. HEALTH RESET.');
  await expect(counter(page, 'Wounds')).toHaveText('1 / 3');
  await page.getByRole('button', { name: 'Increase Wounds' }).click();
  await page.getByRole('button', { name: 'Increase Wounds' }).click();
  await expect(log(page)).toContainText('WOUND TAKEN. 3 OF 3. WARDEN MAKES A DEATH SAVE.');
  await expect(page.getByText('DEATH SAVE', { exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: /no pulse/ })).toBeVisible();
});

test('the Commands dialog opens from HELP and gives focus back', async ({ page }) => {
  await createCharacter(page);
  await page.getByRole('button', { name: 'COMMANDS' }).click();
  await expect(page.getByRole('dialog', { name: 'TERMINAL COMMANDS' })).toBeVisible();
  for (const name of ['MIN', 'INJURY', 'ADD']) await expect(page.getByRole('term').filter({ hasText: name })).toBeVisible(); // every command is listed
  const list = page.locator('.commands');
  expect(await list.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true); // no sideways scroll bar
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: 'COMMANDS' })).toBeFocused();
});

test('Edit character opens the creator on the saved character', async ({ page }) => {
  await createCharacter(page);
  await page.getByRole('button', { name: 'EDIT CHARACTER' }).click();
  await expect(page.getByRole('heading', { name: 'NEW CREW RECORD' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'ROLL AGAIN' })).toBeVisible();
  await page.getByRole('button', { name: /^5 IDENTITY/ }).click();
  await page.getByRole('textbox', { name: 'Pronouns', exact: true }).fill('she/her');
  await expect(page.getByRole('banner')).toContainText(/CREW \S+ · SAVED/); // a finished character saves to the live sheet, not a draft
});

test('the sheet shows the trinket and the patch that were rolled', async ({ page }) => {
  await createCharacter(page);
  await expect(page.getByRole('term').filter({ hasText: 'TRINKET' })).toBeVisible();
  await expect(page.getByRole('term').filter({ hasText: 'PATCH' })).toBeVisible();
  await expect(page.getByRole('definition')).toHaveText([/\S/, /\S/]);
});

test('Minimum Stress can rise, as Panic results ask, and lifts Stress with it', async ({ page }) => {
  await createCharacter(page);
  await command(page, 'min +2');
  await expect(page.getByText('MIN 4', { exact: true })).toBeVisible();
  await expect(counter(page, 'Stress')).toHaveText('4');
  await expect(page.getByRole('button', { name: 'Decrease Stress' })).toBeDisabled();
});

test('ADD and DROP change the kit, and the Stimpak tile shows only when there are Stimpaks', async ({ page }) => {
  await createCharacter(page);
  await command(page, 'add Rope');
  await expect(page.locator('.kit__other li', { hasText: 'Rope' })).toBeVisible();
  await command(page, 'drop rope');
  await expect(page.locator('.kit__other li', { hasText: 'Rope' })).toBeHidden();
  await command(page, 'drop stimpak 99');
  await expect(page.getByRole('button', { name: /^STIMPAK/ })).toBeHidden();
  await command(page, 'add stimpak 2');
  await expect(page.getByRole('button', { name: /^STIMPAK/ })).toContainText('x2');
});

test('INJURY rolls the Wound table, keeps the result on the sheet and HEAL removes it', async ({ page }) => {
  await createCharacter(page);
  await command(page, 'injury blunt');
  await expect(page.getByRole('list', { name: 'Injuries' }).getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('list', { name: 'Injuries' })).toContainText('Blunt:');
  await command(page, 'injury heal blunt');
  await expect(page.getByRole('list', { name: 'Injuries' })).toBeHidden();
});

test('a failed Panic Check rolls the Panic table', async ({ page }) => {
  await createCharacter(page);
  await command(page, 'stress 20');
  await command(page, 'panic');
  await expect(log(page)).toContainText(/PANIC CHECK \d+ VS STRESS 20\. PANIC\. \d\d [A-Z]/); // any d20 is at or under 20 Stress (PSG p. 21)
});

test('CREDITS spends and earns credits, and cannot spend more than the character has', async ({ page }) => {
  await createCharacter(page);
  await command(page, 'credits 1200');
  await expect(page.locator('.credits__value')).toHaveText('001200');
  await command(page, 'cr -200');
  await expect(page.locator('.credits__value')).toHaveText('001000');
  await command(page, 'credits -5000');
  await expect(log(page)).toContainText('ONLY 1000CR. CREDITS UNCHANGED.');
  await expect(page.locator('.credits__value')).toHaveText('001000');
});

test('ROLL takes dice notation as well as a stat', async ({ page }) => {
  await createCharacter(page);
  await command(page, 'roll 2d6+3');
  await expect(
    log(page)
      .getByRole('listitem')
      .filter({ hasText: /^> ROLL 2D6\+3: / }),
  ).toBeVisible();
  await command(page, 'roll 1d');
  await expect(page.locator('.last-roll')).toContainText('TRY ROLL 1D20'); // bad notation is an error line on this sheet
  await expect(page.locator('.last-roll .log-text')).toHaveAttribute('data-alert'); // and shows as one
  await expect(
    log(page)
      .getByRole('listitem')
      .filter({ hasText: /> ROLL 1D:/ }),
  ).toBeHidden(); // and never a log entry
});

test('what changes on the sheet reaches the server', async ({ page, browser }) => {
  const { characterUrl } = await createCharacter(page);
  await command(page, 'stress 9');
  await page.getByRole('textbox', { name: 'Personal notes' }).fill('Owes the teamster 20 credits.');

  const other = await freshPage(browser); // its own cache: only what the server has
  await expect(async () => {
    await other.goto(characterUrl);
    await expect(counter(other, 'Stress')).toHaveText('9', { timeout: 1000 });
    await expect(other.getByRole('textbox', { name: 'Personal notes' })).toHaveValue('Owes the teamster 20 credits.', { timeout: 1000 });
  }).toPass();
  await other.context().close();
});

test('a character left blank is deleted, so the crew keeps no empty card', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'CREATE CREW' }).click();
  await page.getByRole('button', { name: 'NEW CHARACTER' }).click();
  await expect(page.getByRole('heading', { name: 'NEW CREW RECORD' })).toBeVisible();
  await page.getByRole('link', { name: '< BACK TO CREW' }).click();
  await expect(page.getByText('No characters yet.')).toBeVisible();
});

test('the Trauma Response sits under the heart monitor, not in a panel of its own', async ({ page }) => {
  await createCharacter(page);
  await expect(page.locator('.monitor')).toContainText('TRAUMA RESPONSE');
  await expect(page.getByRole('heading', { name: 'TRAUMA RESPONSE' })).toBeHidden();
});

test('the sheet panels sit in three columns when wide and in two below that', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await createCharacter(page);
  const left = async (name: string) => (await page.getByRole('heading', { name, exact: true }).boundingBox())!.x;
  const [stats, body, kit] = [await left('STATS'), await left('BODY'), await left('KIT')];
  expect(stats < body && body < kit).toBe(true);
  // After each resize the layout settles over a frame or two, so each check retries until it does.
  await page.setViewportSize({ width: 900, height: 900 });
  await expect(async () => {
    const [stats2, saves2, body2, kit2] = [await left('STATS'), await left('SAVES'), await left('BODY'), await left('KIT')];
    expect([saves2, body2]).toEqual([stats2, stats2]); // STATS, SAVES and BODY share the left column
    expect(kit2).toBeGreaterThan(stats2); // KIT has the right one
    expect(await left('SKILLS')).toBe(kit2); // SKILLS sits under KIT
  }).toPass();
  await page.setViewportSize({ width: 1200, height: 900 });
  await expect(async () => {
    expect(await left('STATS')).toBeLessThan(await left('BODY')); // back to three columns, every panel still there
    expect(await left('SKILLS')).toBe(await left('BODY')); // SKILLS sits under BODY when wide
  }).toPass();
  await page.setViewportSize({ width: 725, height: 900 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true); // two columns at the narrowest still fit
});

test('a phone shows one section of the sheet at a time', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createCharacter(page);
  await expect(page.getByRole('button', { name: /^STRENGTH/ })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'CREW@FLATLINE:~$' })).toBeHidden();
  await expect(page.getByText('MIN +1 or MIN -1 on the LOG tab.')).toBeVisible();
  await page.getByRole('tab', { name: 'KIT' }).click();
  await expect(page.getByText(/^Type ADD or DROP on the LOG tab/)).toBeVisible();
  await page.getByRole('tab', { name: 'LOG' }).click();
  await command(page, 'panic');
  await expect(log(page)).toContainText(/PANIC CHECK \d+ VS STRESS 2\./);
});

test('the Loadout list always has five rows, the most a loadout holds, so a roll never moves the page', async ({ page }) => {
  let rows: number[] = [];
  await startCharacter(page, async (p) => {
    if (await p.getByRole('button', { name: 'ROLL LOADOUT' }).isVisible()) rows = [await p.locator('.loadout li').count()];
  });
  await page.getByRole('button', { name: '< BACK', exact: true }).click();
  rows.push(await page.locator('.loadout li').count());
  expect(rows).toEqual([5, 5]);
});

test('Health and Stress sit above the Class box, so picking a class does not move them', async ({ page }) => {
  let order: string[] = [];
  await startCharacter(page, async (p) => {
    if (!(await p.getByRole('button', { name: 'ROLL HEALTH' }).isVisible())) return;
    const top = async (text: string) => (await p.getByText(text, { exact: true }).boundingBox())!.y;
    order = (await top('HEALTH AND STRESS')) < (await top('2. CLASS')) ? ['health', 'class'] : ['class', 'health'];
  });
  expect(order).toEqual(['health', 'class']);
});

test('the creator asks one-of-a-list picks as radios and skills as checkboxes', async ({ page }) => {
  await startCharacter(page);
  await page.getByRole('button', { name: /^2 CLASS/ }).click();
  await expect(page.getByRole('radiogroup', { name: 'Class' }).getByRole('radio', { name: /^MARINE/ })).toBeChecked();
  await choose(page, /^ANDROID/);
  await expect(page.getByRole('radio', { name: /^ANDROID/ })).toBeChecked();
  await choose(page, /^INTELLECT/);
  await expect(page.getByRole('radiogroup', { name: '-10 TO ONE STAT' }).getByRole('radio', { name: 'INTELLECT' })).toBeChecked();
  await page.getByRole('button', { name: /^3 SKILLS/ }).click();
  await expect(page.getByRole('radiogroup', { name: 'Skill path' }).getByRole('radio')).toHaveCount(2);
  await expect(page.getByRole('checkbox', { name: /^Linguistics/ })).toBeVisible();
});

test('a new game offers no backup, a premium feature', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'CREATE CREW' }).click();
  await expect(page.getByRole('button', { name: 'NEW CHARACTER' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download game backup' })).toHaveCount(0);
});

test('a game page has a premium section, open while premium is off', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'CREATE CREW' }).click();
  const premium = page.getByRole('region', { name: 'Premium', exact: true });
  await expect(premium.getByText(/Premium is off/)).toBeVisible();
  await expect(premium.getByRole('button', { name: 'Turn on' })).toBeVisible();
  await expect(premium.getByRole('link', { name: 'Get a supporter code' })).toHaveAttribute('href', /^https:\/\/buy\.polar\.sh\/polar_cl_/);
  await expect(premium.getByRole('link', { name: 'Manage subscription' })).toHaveAttribute('href', 'https://polar.sh/dice-jar/portal');
  await expect(page.getByRole('img', { name: 'Premium game' })).toHaveCount(0);
});

test('the premium toggle shows a focus ring from the keyboard', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'CREATE CREW' }).click();
  const toggle = page.getByRole('button', { name: 'Premium', exact: true });
  await toggle.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(toggle).toBeFocused();
  await expect(page.locator('.supporter__title')).toHaveCSS('outline-style', 'solid');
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
  await page.getByRole('button', { name: 'CREATE CREW' }).click();
  await page.getByLabel('Supporter code').fill('DICE-1');
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.locator('.supporter__submit .btn__spinner')).toBeVisible();
  answer();
  await expect(page.getByText('That code is not valid.')).toBeVisible();
  await expect(page.locator('.btn__spinner')).toHaveCount(0);
});

test('a game with premium is marked, and its premium section is last and closed', async ({ page }) => {
  await seedSupporterGame(adminDb('demo-mothership').doc('games/e2e-premium'), newGame());
  await page.goto('/g/e2e-premium');
  await expect(page.locator('.topbar__status').getByRole('img', { name: 'Premium game' })).toBeVisible();
  const premium = page.getByRole('region', { name: 'Premium: Active' });
  await expect(page.locator('main section').last()).toHaveAttribute('aria-labelledby', (await premium.getAttribute('aria-labelledby'))!);
  await expect(premium.getByText(/^Premium is on/)).toBeHidden();
  await premium.getByRole('button', { name: 'Premium: Active' }).click();
  await expect(premium.getByText(/^Premium is on for everyone in this game\./)).toBeVisible();
  await expect(premium.getByRole('button', { name: 'Revoke' })).toBeVisible();
});

test('a sheet prints only when the game has premium', async ({ page }) => {
  const { gameId } = await createCharacter(page);
  const print = page.getByRole('button', { name: 'PRINT / PDF' });
  await expect(print).toHaveCount(0);
  await seedSupporterGame(adminDb('demo-mothership').doc(`games/${gameId}`), newGame());
  await page.evaluate(() => (window.print = () => document.body.setAttribute('data-printed', '')));
  await print.click();
  await expect(page.locator('body[data-printed]')).toHaveCount(1);
});

test('a game with premium downloads a backup, and its characters come back from the file without copies', async ({ page }) => {
  const { gameId, gameUrl } = await createCharacter(page);
  await page.getByRole('link', { name: '< BACK TO CREW' }).click(); // in-app, so the sheet's autosave flushes first
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await seedSupporterGame(adminDb('demo-mothership').doc(`games/${gameId}`), newGame());
  const backup = page.getByRole('region', { name: 'BACKUP' });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    backup.getByRole('button', { name: 'Download game backup' }).click(),
  ]);
  const path = await download.path();
  expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({ gameId, characters: [{ name: 'Okafor' }] });
  await backup.getByLabel('Backup file').setInputFiles(path);
  await expect(backup.getByRole('status')).toHaveText('Added 0 characters. 1 character was already in this game.');
  await page.getByRole('button', { name: 'Delete Okafor' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('No characters yet.')).toBeVisible();
  await backup.getByLabel('Backup file').setInputFiles(path);
  await expect(backup.getByRole('status')).toHaveText('Added 1 character.');
  await expect(page.getByRole('link', { name: 'Okafor' })).toBeVisible();
});

// Rolls already in a game's log, oldest first, in the shape the rules allow.
const seedRolls = async (gameId: string, count: number) => {
  const rolls = adminDb('demo-mothership').collection(`games/${gameId}/rolls`);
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
  const rows = page.getByRole('region', { name: 'TERMINAL' }).getByRole('listitem');
  const older = page.getByRole('button', { name: 'Show older rolls' });
  const free = `free-log-${Date.now()}`; // a retry gets new games
  const long = `long-log-${Date.now()}`;
  await adminDb('demo-mothership').doc(`games/${free}`).set(newGame());
  await seedRolls(free, 55);
  await page.goto(`/g/${free}`);
  await expect(rows).toHaveCount(50);
  await expect(older).toHaveCount(0);

  await seedSupporterGame(adminDb('demo-mothership').doc(`games/${long}`), newGame());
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
  const characters = adminDb('demo-mothership').collection(`games/${gameId}/characters`);
  await Promise.all(
    Array.from({ length: count }, (_, i) => characters.doc(`seed-${i}`).set({ name: `Seed ${i}`, createdAt: Date.now() + i })),
  );
};

test('a free game holds 5 characters, keeps a sixth it already has, and premium lifts the limit', async ({ page }) => {
  const add = page.getByRole('button', { name: 'NEW CHARACTER' });
  const limit = page.getByText('A free game holds 5 characters. Premium removes the limit.');
  const free = `free-cap-${Date.now()}`; // a retry gets new games
  await adminDb('demo-mothership').doc(`games/${free}`).set(newGame());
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
  await seedSupporterGame(adminDb('demo-mothership').doc(`games/${premium}`), newGame());
  await seedCharacters(premium, 6);
  await page.goto(`/g/${premium}`);
  await expect(page.getByRole('link', { name: 'Seed 5' })).toBeVisible();
  await expect(add).toBeEnabled();
  await expect(limit).toHaveCount(0);
});

test('a locked game asks for its password, and the right one lets this browser in', async ({ page }) => {
  const gameId = `e2e-locked-${Date.now()}`;
  const game = adminDb('demo-mothership').doc(`games/${gameId}`);
  await seedSupporterGame(game, newGame());
  await game.update({ locked: true });
  await answerCall(page, 'supporterRefresh', async () => ({ until: Date.now() + 60 * 60 * 1000 }));
  await answerCall(page, 'gameUnlock', async (uid) => {
    await game.collection('members').doc(uid).set({ at: Date.now() });
    return { locked: true };
  });
  await page.goto(`/g/${gameId}/s/someship`);
  await expect(page.getByRole('button', { name: 'Unlock' })).toBeVisible(); // a sheet in the game is locked too
  await page.goto(`/g/${gameId}`);
  await expect(page.getByRole('heading', { name: 'LOCKED CREW' })).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill('open sesame');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('heading', { name: 'CREW VITALS' })).toBeVisible();
  await expect(page.getByText(/^Only players who typed the password/)).toBeVisible();
});

test('a premium game sets a password, and the browser that set it stays in', async ({ page }) => {
  const gameId = `e2e-lock-${Date.now()}`;
  const game = adminDb('demo-mothership').doc(`games/${gameId}`);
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
  await expect(page.getByRole('heading', { name: 'CREW VITALS' })).toBeVisible();
});

test('a crew that does not exist is created with a random ending', async ({ page }) => {
  await page.goto('/g/brand-new-crew');
  await page.getByRole('button', { name: 'CREATE CREW brand-new-crew' }).click();
  await expect(page).toHaveURL(/\/g\/brand-new-crew-[a-z0-9]{4}$/);
  await expect(page.getByRole('button', { name: 'COPY CREW LINK' })).toBeVisible();
});

test('a page not opened yet is fetched at the start, so it also opens without a connection', async ({ page }) => {
  const later = page.waitForResponse(/pages\/(Ship\/)?Ship\.tsx/);
  await page.goto('/');
  await later;
});
