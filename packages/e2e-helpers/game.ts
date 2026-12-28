import { readFileSync } from 'node:fs';
import { adminDb, seedSupporterGame } from '@dice-jar/admin';
import { newGame } from '@dice-jar/firebase';
import { expect, test, type Page } from '@playwright/test';
import { answerCall, expectAccessible, expectDiceJarCredit, expectSkipLink, serveAlerts } from './index';

interface Facts {
  /** The demo project of the emulators: `demo-<app>`. */
  project: string;
  /** The name of the app, as a backup file holds it. */
  site: string;
  /** The word of the game for a game: "Crew". */
  word: string;
  /** The button that makes one. */
  create: string;
  /** The localStorage key of the games that a browser opened, written out: a new key loses the list of every player. */
  recentKey: string;
  /** A part of the credits of the footer. */
  credit: string;
  /** A complete character as the live app stores it (`test/stored.ts`). */
  character: { name: string };
}

/** The tests that every game app shares. `apps/<app>/e2e/game.spec.ts` calls it. */
export const gameSuite = ({ project, site, word, create, recentKey, credit, character }: Facts) => {
  const noun = word.toLowerCase();
  const heading = (id: string) => `${word} ${id}`;
  const db = () => adminDb(project);
  test.beforeEach(({ context }) => serveAlerts(context));

  test('Home makes a game, remembers it, and opens it by ID', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: create }).click();
    await expect(page).toHaveURL(/\/g\/[a-z]+(-[a-z]+)+-[a-z0-9]{6}$/);
    const id = new URL(page.url()).pathname.split('/').pop()!;
    await expect(page.getByRole('heading', { name: heading(id), exact: true })).toBeVisible();
    // The browser remembers a game once it has loaded.
    await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), recentKey)).toBe(JSON.stringify([id]));
    await page.goto('/');
    await expect(page.getByRole('link', { name: id })).toBeVisible();
    await page.getByLabel(`${word} ID`).fill(id);
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/g/${id}$`));
  });

  test('a list of games that an older version saved still shows', async ({ page }) => {
    await page.addInitScript((key) => localStorage.setItem(key, '["old-one-7f3k2a","old-two-7f3k2a"]'), recentKey);
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'old-one-7f3k2a' })).toHaveAttribute('href', '/g/old-one-7f3k2a');
    await expect(page.getByRole('link', { name: 'old-two-7f3k2a' })).toHaveAttribute('href', '/g/old-two-7f3k2a');
    await expectAccessible(page); // the list is a part of the page that a new player never sees
  });

  test('the skip link moves focus to the page', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: create })).toBeVisible();
    await expectSkipLink(page);
  });

  test('the footer has the Dice Jar line and the credits of the game', async ({ page }) => {
    await page.goto('/');
    await expectDiceJarCredit(page);
    await expect(page.getByRole('contentinfo')).toContainText(credit);
  });

  const lists = (page: Page) => page.getByRole('region', { name: 'Characters', exact: true });
  const log = (page: Page) => page.locator('[data-section="log"]');
  /** A game with characters and rolls, written past the rules. `premium` turns premium on. A retry gets a new game. */
  const seed = async (what: string, { premium = false, characters = [] as object[], rolls = [] as object[] } = {}) => {
    const id = `e2e-${what}-${Date.now()}`;
    const game = db().doc(`games/${id}`);
    await (premium ? seedSupporterGame(game, newGame()) : game.set(newGame()));
    const start = Date.now() - 60 * 60 * 1000;
    await Promise.all([
      ...characters.map((c, i) =>
        game
          .collection('characters')
          .doc(`seed-${i}`)
          .set({ ...c, createdAt: start + i }),
      ),
      ...rolls.map((r, i) =>
        game
          .collection('rolls')
          .doc(`seed-${i}`)
          .set({
            characterId: 'nobody',
            characterName: `Seed ${i}`,
            label: 'Check',
            detail: '',
            total: 1,
            createdAt: new Date(start + i * 1000),
            ...r,
          }),
      ),
    ]);
    return { id, game };
  };
  const many = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `Seed ${i}` }));
  /** Presses Delete on the card, then in the question. */
  const remove = async (page: Page, name: string) => {
    await lists(page)
      .getByRole('button', { name: `Delete ${name}` })
      .click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  };

  test('a game that does not exist is created with a random ending', async ({ page }) => {
    await page.goto('/g/brand-new-one');
    await expect(page.getByRole('heading', { name: `No such ${noun}` })).toBeVisible();
    await page.getByRole('button', { name: `Create ${noun} brand-new-one` }).click();
    await expect(page).toHaveURL(/\/g\/brand-new-one-[a-z0-9]{4}$/);
    await expect(page.getByRole('heading', { level: 1, name: new RegExp(`^${word} brand-new-one-[a-z0-9]{4}$`) })).toBeVisible();
  });

  test('New makes a character and opens it', async ({ page }) => {
    const { id } = await seed('new');
    await page.goto(`/g/${id}`);
    await lists(page).getByRole('button', { name: 'New character' }).click();
    await expect(page).toHaveURL(new RegExp(`/g/${id}/c/[^/]+$`));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^(No such|Cannot open)/ })).toHaveCount(0);
  });

  test('a stored character shows, opens and can be deleted for everyone', async ({ page }) => {
    const { id, game } = await seed('list', { characters: [character] });
    await page.goto(`/g/${id}`);
    await expect(lists(page).getByRole('link', { name: character.name })).toHaveAttribute('href', `/g/${id}/c/seed-0`);
    await remove(page, character.name);
    await expect(page.getByText('No characters yet.')).toBeVisible();
    await expect(lists(page).getByRole('button', { name: 'New character' })).toBeFocused(); // the row that had the focus is gone
    await expect.poll(async () => (await game.collection('characters').get()).size).toBe(0);
  });

  test('a character of an older build, that lacks a value of its card, still has a clean card', async ({ page }) => {
    const { character: _sheet, ...summary } = character as Record<string, unknown>;
    const older = Object.keys(summary).map((gone) => Object.fromEntries(Object.entries(summary).filter(([key]) => key !== gone)));
    const { id } = await seed('older', { characters: older });
    await page.goto(`/g/${id}`);
    await expect(lists(page).getByRole('listitem')).toHaveCount(older.length);
    await expect(lists(page)).not.toContainText(/undefined|NaN/);
  });

  test('the link of the game can be copied', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const { id } = await seed('copy');
    await page.goto(`/g/${id}?from=mail`);
    await page.getByRole('button', { name: `Copy ${noun} link` }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(new RegExp(`^http://localhost:\\d+/g/${id}$`));
  });

  test('a game page with a character, a roll and premium has no accessibility violations', async ({ page }) => {
    const { id } = await seed('axe', { premium: true, characters: [character, { name: '' }], rolls: [{ characterId: 'seed-0' }, {}] });
    await page.goto(`/g/${id}`);
    await expect(lists(page).getByRole('link', { name: character.name })).toBeVisible();
    await expect(log(page).getByRole('listitem')).toHaveCount(2);
    await expectAccessible(page);
    await expectDiceJarCredit(page);
  });

  test('the roll log links a character of the game, and marks a deleted one', async ({ page }) => {
    const { id } = await seed('who', {
      characters: [character],
      rolls: [
        { characterId: 'seed-0', characterName: character.name, label: 'Jump', detail: 'over the pit', total: 17 },
        { characterName: 'Gone' },
      ],
    });
    await page.goto(`/g/${id}`);
    const rows = log(page).getByRole('listitem');
    await expect(rows.first()).toContainText('Gone (deleted)'); // the newest is first
    await expect(rows.first().getByRole('link')).toHaveCount(0);
    await expect(rows.last().getByRole('link', { name: character.name })).toHaveAttribute('href', `/g/${id}/c/seed-0`);
    await expect(rows.last()).toContainText('over the pit');
  });

  test('the roll log shows the newest 50, and a game with premium pages back through every older roll', async ({ page }) => {
    const rows = log(page).getByRole('listitem');
    const older = page.getByRole('button', { name: 'Show older rolls' });
    const free = await seed('free-log', { rolls: many(55).map(() => ({})) });
    await page.goto(`/g/${free.id}`);
    await expect(rows).toHaveCount(50);
    await expect(older).toHaveCount(0);

    const long = await seed('long-log', { premium: true, rolls: many(105).map(() => ({})) });
    await page.goto(`/g/${long.id}`);
    await expect(rows).toHaveCount(50);
    await older.click();
    await expect(rows).toHaveCount(100);
    await older.click();
    await expect(rows).toHaveCount(105);
    await expect(rows.last()).toContainText('Seed 0');
    await expect(older).toHaveCount(0);
  });

  test('a free game holds 5 characters, keeps a sixth it already has, and premium lifts the limit', async ({ page }) => {
    const add = lists(page).getByRole('button', { name: 'New character' });
    const limit = page.getByText('A free game holds 5 characters. Premium removes the limit.');
    const free = await seed('free-cap', { characters: many(4) });
    await page.goto(`/g/${free.id}`);
    await expect(lists(page).getByRole('link', { name: 'Seed 3' })).toBeVisible();
    await expect(add).toBeEnabled();
    await expect(limit).toHaveCount(0);
    // Over the limit, as a game from before it.
    for (const i of [4, 5])
      await free.game
        .collection('characters')
        .doc(`seed-${i}`)
        .set({ name: `Seed ${i}`, createdAt: Date.now() + i });
    await expect(lists(page).getByRole('link', { name: 'Seed 5' })).toBeVisible();
    await expect(add).toBeDisabled();
    await expect(limit).toBeVisible();
    await remove(page, 'Seed 5');
    await expect(lists(page).getByRole('link', { name: 'Seed 5' })).toHaveCount(0);
    await expect(add).toBeDisabled(); // the freed slot is past the limit

    const premium = await seed('premium-cap', { premium: true, characters: many(6) });
    await page.goto(`/g/${premium.id}`);
    await expect(lists(page).getByRole('link', { name: 'Seed 5' })).toBeVisible();
    await expect(add).toBeEnabled();
    await expect(limit).toHaveCount(0);
  });

  test('a free game has a premium section, open, and no backup', async ({ page }) => {
    const { id } = await seed('free');
    await page.goto(`/g/${id}`);
    const premium = page.getByRole('region', { name: 'Premium', exact: true });
    await expect(premium.getByText(/Premium is off/)).toBeVisible();
    await expect(premium.getByRole('button', { name: 'Turn on' })).toBeVisible();
    await expect(premium.getByRole('link', { name: 'Get a supporter code' })).toHaveAttribute(
      'href',
      /^https:\/\/buy\.polar\.sh\/polar_cl_/,
    );
    await expect(premium.getByRole('link', { name: 'Manage subscription' })).toHaveAttribute('href', 'https://polar.sh/dice-jar/portal');
    await expect(page.getByRole('button', { name: 'New character' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download game backup' })).toHaveCount(0);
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
    const { id } = await seed('code');
    await page.goto(`/g/${id}`);
    await page.getByLabel('Supporter code').fill('DICE-1');
    await page.getByRole('button', { name: 'Turn on' }).click();
    await expect(page.locator('.supporter__submit .btn__spinner')).toBeVisible();
    answer();
    await expect(page.getByText('That code is not valid.')).toBeVisible();
    await expect(page.locator('.btn__spinner')).toHaveCount(0);
  });

  test('a game with premium is marked, and its premium section is last and closed', async ({ page }) => {
    const { id } = await seed('premium', { premium: true });
    await page.goto(`/g/${id}`);
    await expect(page.getByRole('heading', { level: 1 }).getByRole('img', { name: 'Premium game' })).toBeVisible();
    const premium = page.getByRole('region', { name: 'Premium: Active' });
    await expect(page.locator('main section').last()).toHaveAttribute('aria-labelledby', (await premium.getAttribute('aria-labelledby'))!);
    await expect(premium.getByText(/^Premium is on/)).toBeHidden();
    await premium.getByRole('button', { name: 'Premium: Active' }).click();
    await expect(premium.getByText(/^Premium is on for everyone in this game\./)).toBeVisible();
    await expect(premium.getByRole('button', { name: 'Revoke' })).toBeVisible();
  });

  test('a game with premium downloads a backup, and its characters come back from the file without copies', async ({ page }) => {
    const { id: gameId, game } = await seed('backup', { premium: true, characters: [character] });
    await page.goto(`/g/${gameId}`);
    const backup = page.getByRole('region', { name: 'Backup' });
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      backup.getByRole('button', { name: 'Download game backup' }).click(),
    ]);
    const path = await download.path();
    expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({ app: site, gameId, characters: [{ name: character.name }] });
    await backup.getByLabel('Backup file').setInputFiles(path);
    await expect(backup.getByRole('status')).toHaveText('Added 0 characters. 1 character was already in this game.');
    await remove(page, character.name);
    await expect(page.getByText('No characters yet.')).toBeVisible();
    await expect.poll(async () => (await game.collection('characters').get()).size).toBe(0); // the list is empty before the server is
    await backup.getByLabel('Backup file').setInputFiles(path);
    await expect(backup.getByRole('status')).toHaveText('Added 1 character.');
    await expect(lists(page).getByRole('link', { name: character.name })).toBeVisible();
  });

  test('a locked game asks for its password, and the right one lets this browser in', async ({ page }) => {
    const { id, game } = await seed('locked', { premium: true });
    await game.update({ locked: true });
    await answerCall(page, 'supporterRefresh', async () => ({ until: Date.now() + 60 * 60 * 1000 }));
    await answerCall(page, 'gameUnlock', async (uid) => {
      await game.collection('members').doc(uid).set({ at: Date.now() });
      return { locked: true };
    });
    await page.goto(`/g/${id}/c/someone`);
    await expect(page.getByRole('button', { name: 'Unlock' })).toBeVisible(); // a sheet in the game is locked too
    await page.goto(`/g/${id}`);
    await expect(page.getByRole('heading', { name: `Locked ${noun}` })).toBeVisible();
    await page.getByLabel('Password', { exact: true }).fill('open sesame');
    await page.getByRole('button', { name: 'Unlock' }).click();
    await expect(page.getByRole('heading', { name: heading(id) })).toBeVisible();
    await expect(page.getByText(/^Only players who typed the password/)).toBeVisible();
  });

  test('a premium game sets a password, and the browser that set it stays in', async ({ page }) => {
    const { id, game } = await seed('lock', { premium: true });
    await answerCall(page, 'gameLock', async (uid) => {
      await game.collection('members').doc(uid).set({ at: Date.now() });
      await game.update({ locked: true });
      return { locked: true };
    });
    await page.goto(`/g/${id}`);
    const lock = page.getByRole('region', { name: 'Password' });
    await expect(lock.getByText(/^With a password, only players who type it/)).toBeVisible();
    await lock.getByLabel('New password').fill('open sesame');
    await lock.getByRole('button', { name: 'Set password' }).click();
    await expect(lock.getByRole('button', { name: 'Remove password' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: heading(id) })).toBeVisible();
  });
};
