import { adminDb, seedSupporterGame } from '@dice-jar/admin';
import { freshPage } from '@dice-jar/e2e-helpers';
import { newGame } from '@dice-jar/firebase';
import { expect, test, type Page } from '@playwright/test';
import { choose, command, counter, log, result, createCharacter, finishCharacter, startCharacter } from './helpers';

/** The value of one line of the facts in a section. */
const fact = (page: Page, section: string, name: string | RegExp) =>
  page
    .getByRole('region', { name: section, exact: true })
    .locator('dl > div', { has: page.getByRole('term').filter({ hasText: name }) })
    .getByRole('definition');

test('a character goes from creation to the crew roll log', async ({ page }) => {
  const { gameUrl } = await createCharacter(page);
  await expect(page.getByText('MARINE · HIGH SCORE 0')).toBeVisible();
  await expect(page.getByText('TRIGGER: YOU PANIC')).toBeVisible(); // the Marine's Trauma Response (PSG p. 4)

  await page.getByRole('button', { name: /^fear/ }).click();
  await expect(result(page)).toContainText(/FEAR SAVE \d\d VS \d+\./);

  await command(page, 'roll str');
  await expect(log(page)).toContainText(/STRENGTH \d\d VS \d+\./);
  await command(page, 'roll str +');
  await expect(log(page)).toContainText(/STRENGTH \[\+\] \d\d VS \d+, \d\d DROPPED\./); // Advantage rolls twice (PSG p. 19.1)
  await command(page, 'rest');
  await expect(log(page)).toContainText(/REST SAVE \(\w+\) \d\d VS \d+\./); // the worst Save (PSG p. 20.2)
  await command(page, 'xyzzy');
  await expect(result(page)).toContainText('UNKNOWN COMMAND: XYZZY. TYPE HELP.');

  await page.getByRole('link', { name: 'Back to crew' }).click();
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  await expect(page.getByRole('region', { name: 'Characters' }).getByRole('link', { name: 'Okafor' })).toBeVisible();
  await expect(page.getByText(/^HEALTH \d+ · STRESS \d+$/)).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /FEAR SAVE \d\d VS/ })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /STRENGTH \d\d VS/ })).toBeVisible();
  await expect(page.getByText('UNKNOWN COMMAND')).toBeHidden(); // an error stays on the sheet that typed it
});

test('a crew card keeps all its text inside the monitor, and a click anywhere on it opens the sheet', async ({ page }) => {
  const { gameUrl } = await createCharacter(page);
  await page.getByRole('link', { name: 'Back to crew' }).click();
  const box = page.locator('.crew-card .monitor');
  await expect(box.getByRole('link', { name: 'Okafor' })).toBeVisible();
  await expect(box.getByText('MARINE', { exact: true })).toBeVisible();
  await expect(box.getByText(/^HEALTH \d+ · STRESS \d+$/)).toBeVisible();
  await page.getByRole('button', { name: 'Delete Okafor' }).click(); // in the list under the monitors
  await expect(page.getByRole('button', { name: 'Delete', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await box.click({ position: { x: 20, y: 70 } }); // on the trace, away from the name
  await expect(page).toHaveURL(new RegExp(`${gameUrl}/c/[^/]+$`));
});

test('a roll button and the finish button have dark text on their light face under the pointer', async ({ page }) => {
  await startCharacter(page);
  const finish = page.getByRole('button', { name: 'Finish character' });
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Okafor');
  await finish.hover();
  await expect(finish).toHaveCSS('color', 'rgb(22, 26, 22)');
  await finishCharacter(page);
  const panic = page.getByRole('button', { name: 'Panic check' });
  await panic.hover();
  await expect(panic).toHaveCSS('background-color', 'rgb(255, 137, 124)');
  await expect(panic).toHaveCSS('color', 'rgb(22, 26, 22)');
});

test('Finish character works only once creation is complete', async ({ page }) => {
  await startCharacter(page);
  await expect(page.getByRole('button', { name: 'FINISH CHARACTER' })).toBeDisabled();
  await expect(page.getByText('Enter a name')).toBeVisible();
  await finishCharacter(page);
});

test('a new class clears the class picks but keeps the rolls', async ({ page }) => {
  await startCharacter(page);
  await page.getByRole('button', { name: /^2 Class/ }).click();
  await choose(page, /^Teamster/);
  await page.getByRole('button', { name: /^5 Identity/ }).click();
  const finish = page.getByRole('button', { name: 'Finish character' }); // it names what is missing
  for (const line of ['Choose your bonus Skills', 'Roll your Loadout', 'Enter a name']) await expect(finish).toContainText(line);
  await expect(finish).not.toContainText(/Roll your (Stats|Saves|Health)/);
});

test("an Android's monitor reads a signal in Hz, not a pulse", async ({ page }) => {
  await startCharacter(page);
  await page.getByRole('link', { name: 'Back to crew' }).click();
  await expect(page.getByRole('img', { name: /^Heart monitor: \d+ beats per minute/ })).toBeVisible(); // the Marine startCharacter makes
  await page.getByRole('link', { name: 'UNNAMED' }).first().click();
  await page.getByRole('button', { name: /^2 Class/ }).click();
  await choose(page, /^Android/);
  await page.getByRole('link', { name: 'Back to crew' }).click();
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
  await expect(page.getByText('Death save', { exact: true })).toBeVisible();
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
  await page.getByRole('button', { name: 'Edit character', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Creation steps' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Roll Stats and Saves again' })).toBeVisible();
  await page.getByRole('button', { name: /^5 Identity/ }).click();
  await page.getByRole('textbox', { name: 'Pronouns', exact: true }).fill('she/her');
  await expect(page.getByRole('banner')).toContainText(/crew \S+ · Saved/); // a finished character saves to the live sheet, not a draft
});

test('the sheet shows the trinket and the patch that were rolled', async ({ page }) => {
  await createCharacter(page);
  for (const name of ['Trinket', 'Patch']) {
    await expect(page.getByRole('term').filter({ hasText: name })).toBeVisible();
    await expect(fact(page, 'Kit', name)).toHaveText(/[a-z]/); // a name from the table, not "--"
  }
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
  await expect(page.getByRole('button', { name: /^Stimpak/ })).toBeHidden();
  await command(page, 'add stimpak 2');
  await expect(page.getByRole('button', { name: /^Stimpak/ })).toContainText('x2');
});

test('INJURY rolls the Wound table, keeps the result on the sheet and HEAL removes it', async ({ page }) => {
  await createCharacter(page);
  await command(page, 'injury blunt');
  await expect(fact(page, 'Body', /^Injury/)).toHaveCount(1);
  await expect(fact(page, 'Body', /^Injury/)).toContainText('Blunt:');
  await command(page, 'injury heal blunt');
  await expect(fact(page, 'Body', /^Injury/)).toBeHidden();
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
  await expect(fact(page, 'Kit', 'Credits')).toHaveText('001200');
  await command(page, 'cr -200');
  await expect(fact(page, 'Kit', 'Credits')).toHaveText('001000');
  await command(page, 'credits -5000');
  await expect(result(page)).toContainText('ONLY 1000CR. CREDITS UNCHANGED.');
  await expect(fact(page, 'Kit', 'Credits')).toHaveText('001000');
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
  await expect(result(page)).toContainText('TRY ROLL 1D20'); // bad notation is an error line on this sheet
  await expect(result(page)).toHaveCSS('color', 'rgb(255, 137, 124)'); // and shows as one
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
  await expect(page.getByRole('navigation', { name: 'Creation steps' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to crew' }).click();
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
  const [stats, body, kit] = [await left('Stats'), await left('Body'), await left('Kit')];
  expect(stats < body && body < kit).toBe(true);
  // After each resize the layout settles over a frame or two, so each check retries until it does.
  await page.setViewportSize({ width: 900, height: 900 });
  await expect(async () => {
    const [stats2, saves2, body2, kit2] = [await left('Stats'), await left('Saves'), await left('Body'), await left('Kit')];
    expect([saves2, body2]).toEqual([stats2, stats2]); // STATS, SAVES and BODY share the left column
    expect(kit2).toBeGreaterThan(stats2); // KIT has the right one
    expect(await left('Skills')).toBe(kit2); // SKILLS sits under KIT
  }).toPass();
  await page.setViewportSize({ width: 1200, height: 900 });
  await expect(async () => {
    expect(await left('Stats')).toBeLessThan(await left('Body')); // back to three columns, every panel still there
    expect(await left('Skills')).toBe(await left('Body')); // SKILLS sits under BODY when wide
  }).toPass();
  await page.setViewportSize({ width: 725, height: 900 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true); // two columns at the narrowest still fit
});

test('a phone shows one section of the sheet at a time', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createCharacter(page);
  await expect(page.getByRole('button', { name: /^strength/ })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'CREW@FLATLINE:~$' })).toBeHidden();
  await expect(page.locator('.stress p')).toHaveText(/MIN \+1 or MIN -1 on the LOG tab\.$/, { useInnerText: true });
  await page.getByRole('button', { name: 'Kit', exact: true }).click();
  await expect(page.getByText(/^Type ADD or DROP/)).toHaveText(/^Type ADD or DROP on the LOG tab/, { useInnerText: true });
  await page.getByRole('button', { name: 'Log', exact: true }).click();
  await command(page, 'panic');
  await expect(log(page)).toContainText(/PANIC CHECK \d+ VS STRESS 2\./);
});

test('the Loadout list always has five rows, the most a loadout holds, so a roll never moves the page', async ({ page }) => {
  let rows: number[] = [];
  await startCharacter(page, async (p) => {
    if (await p.getByRole('button', { name: 'ROLL LOADOUT' }).isVisible())
      rows = [await p.getByRole('term').filter({ hasText: /^Item/ }).count()];
  });
  await page.getByRole('button', { name: /^4 Gear/ }).click();
  await expect(page.getByRole('button', { name: 'Roll Loadout again' })).toBeVisible();
  rows.push(await page.getByRole('term').filter({ hasText: /^Item/ }).count());
  expect(rows).toEqual([5, 5]);
});

test('Health and Stress sit above the Class box, so picking a class does not move them', async ({ page }) => {
  let order: string[] = [];
  await startCharacter(page, async (p) => {
    if (!(await p.getByRole('button', { name: 'ROLL HEALTH' }).isVisible())) return;
    const top = async (text: string) => (await p.getByRole('heading', { name: text, exact: true }).boundingBox())!.y;
    order = (await top('Health and Stress')) < (await top('Class')) ? ['health', 'class'] : ['class', 'health'];
  });
  expect(order).toEqual(['health', 'class']);
});

test('the creator asks one-of-a-list picks as radios and skills as checkboxes', async ({ page }) => {
  await startCharacter(page);
  await page.getByRole('button', { name: /^2 Class/ }).click();
  await expect(page.getByRole('radiogroup', { name: 'Class' }).getByRole('radio', { name: /^Marine/ })).toBeChecked();
  await choose(page, /^Android/);
  await expect(page.getByRole('radio', { name: /^Android/ })).toBeChecked();
  await choose(page, /^intellect/);
  await expect(page.getByRole('radiogroup', { name: 'One Stat' }).getByRole('radio', { name: 'intellect' })).toBeChecked();
  await page.getByRole('button', { name: /^3 Skills/ }).click();
  await expect(page.getByRole('radiogroup', { name: 'Skill path' }).getByRole('radio')).toHaveCount(2);
  await expect(page.getByRole('checkbox', { name: /^Zoology/ })).toBeVisible();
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

test('a sheet prints only when the game has premium', async ({ page }) => {
  const { gameId } = await createCharacter(page);
  const print = page.getByRole('button', { name: 'PRINT / PDF' });
  await expect(print).toHaveCount(0);
  await seedSupporterGame(adminDb('demo-mothership').doc(`games/${gameId}`), newGame());
  await page.evaluate(() => (window.print = () => document.body.setAttribute('data-printed', '')));
  await print.click();
  await expect(page.locator('body[data-printed]')).toHaveCount(1);
  // A browser prints the drawn layers as white paper over the text, unless the player asks for the background.
  await page.emulateMedia({ media: 'print' });
  const covers = await page.evaluate(() => [
    getComputedStyle(document.body, '::after').display,
    getComputedStyle(document.querySelector('.section__body')!, '::before').display,
  ]);
  expect(covers).toEqual(['none', 'none']);
  await expect(page.locator('.section__title').first()).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
});

test('a page not opened yet is fetched at the start, so it also opens without a connection', async ({ page }) => {
  const later = page.waitForResponse(/src\/ship\.tsx/);
  await page.goto('/');
  await later;
});
