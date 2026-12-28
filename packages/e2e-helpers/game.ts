import { expect, test } from '@playwright/test';
import { expectAccessible, expectDiceJarCredit, expectSkipLink, serveAlerts } from './index';

interface Facts {
  /** The word of the game for a game: "Crew". */
  word: string;
  /** The button that makes one. */
  create: string;
  /** The main heading of the page of a game. */
  heading: (id: string) => string;
  /** The localStorage key of the games that a browser opened, written out: a new key loses the list of every player. */
  recentKey: string;
  /** A part of the credits of the footer. */
  credit: string;
}

/** The tests that every game app shares. `apps/<app>/e2e/game.spec.ts` calls it. */
export const gameSuite = ({ word, create, heading, recentKey, credit }: Facts) => {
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
};
