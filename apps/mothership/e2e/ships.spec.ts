// Ships: added from the crew page, kept on a Ship Manifest page, rolled into the crew log (Shipbreaker's Toolkit).
import { freshPage, rename, makeGame } from '@dice-jar/e2e-helpers';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { choose, command, counter, log, result } from './helpers';

/** Makes a crew and adds a book Freighter (SBT p. 14); ends on its manifest. */
async function addFreighter(page: Page) {
  await page.goto('/');
  await makeGame(page, 'CREATE CREW');
  await expect(page.getByRole('heading', { name: 'CREW VITALS' })).toBeVisible();
  const gameUrl = new URL(page.url()).pathname;
  await page.getByRole('button', { name: 'NEW SHIP' }).click();
  await page.getByRole('combobox', { name: 'Start with' }).selectOption({ label: 'Freighter (Valecore T9LC Platypus)' });
  await page.getByRole('button', { name: 'CREATE SHIP' }).click();
  await page.waitForURL(/\/g\/[^/]+\/s\/[^/]+$/);
  return { gameUrl, shipUrl: new URL(page.url()).pathname };
}

test('a book ship starts from its stat block, and its name and checks reach the server and the crew page', async ({ page, browser }) => {
  const { gameUrl, shipUrl } = await addFreighter(page);
  await expect(page.getByText('J1C-II').first()).toBeVisible();
  await expect(counter(page, 'Thrusters')).toHaveText('25');
  await expect(counter(page, 'Fuel')).toHaveText('12 / 12');

  await rename(page, 'ship', 'Falstaff');
  await expect(page.getByRole('heading', { name: 'Falstaff' })).toBeVisible();
  await page.getByRole('button', { name: /^Systems/ }).click();
  await expect(result(page)).toContainText(/SYSTEMS \d\d VS 20\./);

  const other = await freshPage(browser); // its own cache: only what the server has
  await expect(async () => {
    await other.goto(shipUrl);
    await expect(other.getByRole('heading', { name: 'Falstaff', level: 1 })).toBeVisible({ timeout: 1000 });
  }).toPass();
  await other.context().close();

  await page.getByRole('link', { name: 'Back to crew' }).click();
  await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  const card = page.getByRole('listitem').filter({ hasText: 'FREIGHTER' });
  await expect(card).toContainText('J1C-II');
  await expect(card.getByRole('link', { name: 'Falstaff' })).toHaveAttribute('href', shipUrl);
  await expect(page.locator('.log').getByRole('link', { name: 'Falstaff' })).toHaveAttribute('href', shipUrl);

  await card.getByRole('button', { name: 'Delete Falstaff' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(card).toHaveCount(0);
});

test('an upgrade changes the manifest when installed and back when removed, and a weapon adds to Battle', async ({ page }) => {
  await addFreighter(page);
  await page.getByRole('combobox', { name: 'Upgrade to install' }).selectOption('Dedicated Reactor');
  await page.getByRole('button', { name: 'INSTALL' }).click();
  await expect(counter(page, 'Systems')).toHaveText('30');
  await page.getByRole('button', { name: 'Remove Dedicated Reactor' }).click();
  await expect(counter(page, 'Systems')).toHaveText('20');

  // The Freighter's 1d5 steps up once to 1d10, the top, so a second would take back more than it gave on removal.
  await page.getByRole('combobox', { name: 'Upgrade to install' }).selectOption('Increased MDMG Output');
  await page.getByRole('button', { name: 'INSTALL' }).click();
  await expect(page.getByRole('button', { name: 'INSTALL' })).toBeDisabled();
  await page.getByRole('button', { name: 'Remove Increased MDMG Output' }).click();
  await expect(page.getByRole('button', { name: 'INSTALL' })).toBeEnabled();

  await expect(page.getByRole('button', { name: /^Battle/ })).toContainText('20');
  await page.getByRole('combobox', { name: 'Weapon to mount' }).selectOption('Laser Cannon');
  await page.getByRole('button', { name: 'MOUNT' }).click();
  await expect(page.getByRole('button', { name: /^Battle/ })).toContainText('21');
  await expect(page.getByRole('button', { name: 'MOUNT' })).toBeDisabled(); // the Freighter has 1 Hardpoint
});

test('a hit adds Megadamage and lists its effects, and Weapons offline fails Battle at once', async ({ page }) => {
  await addFreighter(page);
  await page.getByRole('button', { name: 'Increase Incoming MDMG' }).click();
  await page.getByRole('button', { name: 'TAKE HIT' }).click();
  await expect(counter(page, 'Megadamage')).toHaveText('2');
  await expect(result(page)).toContainText('HIT FOR 2 MDMG. MEGADAMAGE 02: WEAPONS OFFLINE');
  await expect(page.getByRole('region', { name: 'Megadamage' }).getByRole('term').filter({ hasText: 'Weapons offline' })).toBeVisible();
  await page.getByRole('button', { name: /^Battle/ }).click();
  await expect(result(page)).toContainText('BATTLE: NO WEAPONS. AUTOMATIC FAILURE.');
});

test('starting repairs roll 1d5+1 issues once', async ({ page }) => {
  await addFreighter(page);
  await page.getByRole('button', { name: 'ROLL STARTING REPAIRS' }).click();
  const issues = page.getByRole('list', { name: /repairs$/ }).getByRole('listitem');
  await expect(issues.first()).toBeVisible();
  expect(await issues.count()).toBeGreaterThanOrEqual(2);
  expect(await issues.count()).toBeLessThanOrEqual(6);
  await expect(page.getByRole('button', { name: 'ROLL STARTING REPAIRS' })).toBeDisabled();
});

test('the ship terminal runs ship commands, and sits across the whole page under the panels', async ({ page }) => {
  await addFreighter(page);
  await command(page, 'fuel -1');
  await expect(counter(page, 'Fuel')).toHaveText('11 / 12');
  await command(page, 'hit 2');
  await expect(counter(page, 'Megadamage')).toHaveText('2');
  await expect(log(page)).toContainText('HIT FOR 2 MDMG. MEGADAMAGE 02: WEAPONS OFFLINE');
  await command(page, 'fuel -1');
  await expect(result(page)).toContainText('FUEL 9 OF 12. EMERGENCY FUEL LEAK: 1 MORE SPENT.');
  await command(page, 'roll sys +');
  await expect(result(page)).toContainText(/SYSTEMS \[\+\] \d\d VS 20, \d\d DROPPED\./);
  await command(page, 'add 40 crates of ore');
  await expect(page.getByRole('list', { name: 'Cargo' })).toContainText('40 crates of ore');
  await command(page, 'o2 -5');
  await expect(result(page)).toContainText('LIFE SUPPORT IS ONLINE: NO O2 TO TRACK.');

  const terminal = await page.getByRole('region', { name: 'Terminal' }).boundingBox();
  const panels = await page.locator('.sections').boundingBox();
  const ends = await page
    .locator('.section:not([data-section="terminal"])')
    .evaluateAll((all) => all.map((e) => e.getBoundingClientRect().bottom + scrollY));
  const scrolled = await page.evaluate(() => scrollY);
  expect(terminal!.width).toBeCloseTo(panels!.width, 0);
  expect(terminal!.y + scrolled).toBeGreaterThan(Math.max(...ends));
});

test('the sensor scope sits beside the ship name and follows the transponder and Megadamage', async ({ page }) => {
  await addFreighter(page);
  const scope = page.getByRole('region', { name: 'Sensors' }).getByRole('img', { name: /^Sensor scope/ });
  await expect(scope).toHaveAccessibleName('Sensor scope: sweeping, transponder pinging');
  const [frame, name] = [await page.locator('.scope').boundingBox(), await page.getByRole('heading', { level: 1 }).boundingBox()];
  expect(frame!.y).toBeLessThan(name!.y + name!.height); // beside the name, not under it
  await expect(page.getByRole('checkbox', { name: 'TRANSPONDER' })).toBeChecked();
  await choose(page, 'TRANSPONDER');
  await expect(scope).toHaveAccessibleName('Sensor scope: sweeping, transponder silent');
  await command(page, 'mdmg 3');
  await expect(scope).toHaveAccessibleName('Sensor scope: stuttering, transponder silent');
  await expect(page.locator('.scope')).toContainText('NAVIGATION OFFLINE');
  await command(page, 'mdmg 9');
  await expect(scope).toHaveAccessibleName('Sensor scope: stopped, transponder silent');
  await expect(page.locator('.scope')).toContainText('ABANDON SHIP!');
});

test('a ship card on the crew page has the panel frame, corner brackets included, like a crew card', async ({ page }) => {
  await addFreighter(page);
  await page.getByRole('link', { name: 'Back to crew' }).click();
  const card = page.getByRole('listitem').filter({ hasText: 'FREIGHTER' });
  const corners = (at: Locator) =>
    at.evaluate((e) => {
      const { backgroundSize, backgroundPosition } = getComputedStyle(e, '::before');
      return { size: backgroundSize.split(', '), at: backgroundPosition.split(', ') };
    });
  // Each corner is two strokes, and a section has the same.
  const strokes = ['0px 0px', '100% 0px', '0px 100%', '100% 100%'].flatMap((corner) => [corner, corner]);
  expect(await corners(card)).toEqual({ size: Array(4).fill(['12px 4px', '4px 12px']).flat(), at: strokes });
  expect(await corners(page.locator('.section__body').first())).toEqual(await corners(card));
});

test('Undo brings back a removed cargo line, weapon or upgrade, in its place and with its effect', async ({ page }) => {
  await addFreighter(page);
  const cargo = page.getByRole('textbox', { name: 'Cargo' });
  for (const line of ['ore', 'ice', 'tea']) {
    await cargo.fill(line);
    await page.getByRole('button', { name: 'Add to Cargo' }).click();
  }
  await page.getByRole('button', { name: 'Remove ice' }).click();
  await expect(page.getByRole('list', { name: 'Cargo' }).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Cargo' }).getByRole('listitem')).toHaveText([/^ore/, /^ice/, /^tea/]);

  await page.getByRole('combobox', { name: 'Upgrade to install' }).selectOption('Dedicated Reactor');
  await page.getByRole('button', { name: 'INSTALL' }).click();
  await page.getByRole('button', { name: 'Remove Dedicated Reactor' }).click();
  await expect(counter(page, 'Systems')).toHaveText('20');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(counter(page, 'Systems')).toHaveText('30');
  await expect(page.getByRole('list', { name: 'Installed upgrades' })).toContainText('Dedicated Reactor');

  await page.getByRole('combobox', { name: 'Upgrade to install' }).selectOption('Expanded Fuel Bay');
  await page.getByRole('button', { name: 'INSTALL' }).click();
  await page.getByRole('button', { name: 'Increase Fuel', exact: true }).click();
  await expect(counter(page, 'Fuel')).toHaveText('13 / 24');
  await page.getByRole('button', { name: 'Remove Expanded Fuel Bay' }).click();
  await expect(counter(page, 'Fuel')).toHaveText('12 / 12');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(counter(page, 'Fuel')).toHaveText('13 / 24');

  await page.getByRole('combobox', { name: 'Weapon to mount' }).selectOption('Laser Cannon');
  await page.getByRole('button', { name: 'MOUNT' }).click();
  await page.getByRole('button', { name: 'Remove Laser Cannon' }).click();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Mounted weapons' })).toContainText('Laser Cannon');
});

test('no page of a game is wider than a very narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const { gameUrl } = await addFreighter(page);
  const extra = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await expect.poll(extra).toBe(0); // the page is wider for a moment while it loads
  await page.goto(gameUrl);
  await expect(page.getByRole('heading', { name: 'CREW VITALS' })).toBeVisible();
  await expect.poll(extra).toBe(0);
  await page.goto('/g/artificial-intelligence-athletics'); // a random ID can hold words as long as these
  await makeGame(page, /^Create crew/);
  await expect(page.getByRole('heading', { name: 'CREW VITALS' })).toBeVisible();
  await expect.poll(extra).toBe(0);
});
