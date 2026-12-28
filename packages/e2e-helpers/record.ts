import { adminDb, seedSupporterGame } from '@dice-jar/admin';
import { newGame } from '@dice-jar/firebase';
import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, freshPage, serveAlerts } from './index';

interface Facts {
  /** The demo project of the emulators: `demo-<app>`. */
  project: string;
  /** The record as `game.ts` defines it. */
  path: string;
  collection: string;
  field: string;
  noun: string;
  /** A complete one as the live app stores it (`test/stored.ts`). It opens as the sheet. */
  stored: object;
  /** Two fields of the sheet: a text field and a counter, by label and by name. The summary holds neither. */
  text: { label: string; name: string };
  counter: { label: string; name: string };
  /** A button of the sheet that rolls. */
  roll: string;
  /** The sections that the first and the last link open. Default: the first and the last section. */
  tabs?: [string, string];
}

/** The tests that the page of every record shares. `apps/<app>/e2e/game.spec.ts` calls it once for each record. */
export const recordSuite = (facts: Facts) => test.describe(facts.noun, () => suite(facts));

const suite = ({ project, path, collection, field, noun, stored, text, counter, roll, tabs }: Facts) => {
  test.beforeEach(({ context }) => serveAlerts(context));

  /** A game with the stored record, written past the rules. A retry gets a new game. */
  const seed = async (what: string, { premium = false, record = stored } = {}) => {
    const id = `e2e-${what}-${Date.now()}`;
    const game = adminDb(project).doc(`games/${id}`);
    await (premium ? seedSupporterGame(game, newGame()) : game.set(newGame()));
    const ref = game.collection(collection).doc('seed');
    await ref.set(record);
    return { ref, url: `/g/${id}/${path}/seed`, gameUrl: `/g/${id}`, read: async () => (await ref.get()).data()! };
  };
  const words = (page: Page) => page.getByRole('textbox', { name: text.label, exact: true });
  const number = (page: Page) => page.getByRole('group', { name: counter.label, exact: true }).locator('output');
  const less = (page: Page) => page.getByRole('button', { name: `Decrease ${counter.label}`, exact: true }).click();
  const sheet = (stored as Record<string, Record<string, unknown>>)[field]!;
  const count = sheet[counter.name] as number;

  test(`a stored ${noun} opens without a write, and a change writes only itself`, async ({ page }) => {
    const { url, gameUrl, read } = await seed('same');
    await page.goto(url);
    await expect(number(page)).toHaveText(String(count));
    await page.waitForTimeout(1500); // a save comes 600 ms after a change
    await page.getByRole('link', { name: /^Back to/ }).click();
    await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
    await page.waitForTimeout(500);
    expect(await read()).toEqual(stored);

    await page.goto(url);
    await less(page);
    await expect(page.getByText('· Saved')).toBeVisible();
    await expect.poll(async () => (await read())[field][counter.name]).toBe(count - 1);
    const { updatedAt, ...rest } = await read();
    expect(updatedAt).toBeGreaterThan((stored as { updatedAt: number }).updatedAt);
    expect({ ...rest, updatedAt: 0 }).toEqual({ ...stored, updatedAt: 0, [field]: { ...sheet, [counter.name]: count - 1 } });
  });

  test(`two browsers change two fields of a ${noun}, and both see both`, async ({ page, browser }) => {
    const { url } = await seed('two');
    const other = await freshPage(browser);
    await Promise.all([page.goto(url), other.goto(url)]);
    await expect(number(other)).toHaveText(String(count));
    await words(page).fill('Written here');
    await expect(words(other)).toHaveValue('Written here');
    await less(other);
    for (const p of [page, other]) {
      await expect(number(p)).toHaveText(String(count - 1));
      await expect(words(p)).toHaveValue('Written here');
    }
    await other.context().close();
  });

  test('a change that is not saved yet stays when another one arrives', async ({ page, context }) => {
    const { url, ref, read } = await seed('late');
    await page.goto(url);
    await expect(number(page)).toHaveText(String(count));
    await context.setOffline(true);
    await words(page).fill('Written offline');
    await page.waitForTimeout(1000); // past the 600 ms, so the write waits in the queue
    await ref.update({ [`${field}.${counter.name}`]: count + 1 });
    await context.setOffline(false);
    await expect(number(page)).toHaveText(String(count + 1), { timeout: 20_000 });
    await expect(words(page)).toHaveValue('Written offline');
    await expect.poll(async () => (await read())[field][text.name], { timeout: 20_000 }).toBe('Written offline');
    expect((await read())[field][counter.name]).toBe(count + 1);
  });

  test(`Undo puts the last change of a ${noun} back, and a save of someone else ends it`, async ({ page }) => {
    const { url, ref, read } = await seed('undo');
    await page.goto(url);
    const undo = page.getByRole('button', { name: /^Undo/ });
    await expect(undo).toBeDisabled();
    await words(page).fill('Typed');
    await less(page);
    await expect(number(page)).toHaveText(String(count - 1));
    await undo.click();
    await expect(number(page)).toHaveText(String(count));
    await expect(undo).toBeDisabled();
    await expect(page.locator('main')).toBeFocused();
    await expect.poll(async () => (await read())[field][text.name]).toBe('Typed');
    await less(page);
    await expect(page.getByText('· Saved')).toBeVisible();
    await expect(undo).toBeEnabled();
    await ref.update({ [`${field}.${counter.name}`]: count + 1 });
    await expect(number(page)).toHaveText(String(count + 1));
    await expect(undo).toBeDisabled();
  });

  test(`a ${noun} that is damaged or not there says so, with a way back`, async ({ page }) => {
    const { url, gameUrl } = await seed('bad', { record: { ...stored, [field]: { version: 1 } } });
    await page.goto(url);
    await expect(page.getByRole('heading', { level: 1, name: `Cannot open ${noun}` })).toBeVisible();
    await expect(page.getByText(/saved data is damaged/)).toBeVisible();
    await page.goto(`${gameUrl}/${path}/nobody`);
    await expect(page.getByRole('heading', { level: 1, name: `No such ${noun}` })).toBeVisible();
    await page.getByRole('link', { name: /^Back to/ }).click();
    await expect(page).toHaveURL(new RegExp(`${gameUrl}$`));
  });

  test(`the sheet of a ${noun} has no accessibility violations after a roll, and the result never hides the focus`, async ({ page }) => {
    const { url } = await seed('focus');
    await page.setViewportSize({ width: 390, height: 700 });
    await page.goto(url);
    await page.getByRole('button', { name: roll, exact: true }).click();
    await expect(page.locator('.result:not(:empty)')).toBeInViewport();
    expect(await page.locator('.result').evaluate((bar) => ((bar.scrollTop = 99), bar.scrollTop))).toBe(0); // no scroll bar
    await expectAccessible(page);
    const hidden: string[] = [];
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab');
      const name = await page.evaluate(() => {
        const e = document.activeElement!;
        const bar = document.querySelector('.result')!;
        if (getComputedStyle(bar).position !== 'fixed' || !e.closest('main')) return '';
        const [a, b] = [e.getBoundingClientRect(), bar.getBoundingClientRect()];
        return a.height < 300 && a.bottom > b.top + 1 ? e.outerHTML.slice(0, 90) : '';
      });
      if (name) hidden.push(name);
    }
    expect(hidden).toEqual([]);
  });

  test(`a link of the sheet opens its section, and Back returns to the one before`, async ({ page }) => {
    const { url } = await seed('hash');
    await page.setViewportSize({ width: 390, height: 844 }); // a wide sheet may show every section and no links
    await page.goto(url);
    const links = page.getByRole('navigation', { name: 'Sections' }).getByRole('button');
    const sections = page.locator('main .section');
    const ends = [await sections.first().getAttribute('data-section'), await sections.last().getAttribute('data-section')];
    const [first, last] = tabs ?? ends;
    const opened = page.locator(`main [data-section="${last}"]`);
    await links.last().click();
    await expect(page).toHaveURL(new RegExp(`#${last}$`));
    await expect(opened.getByRole('heading', { level: 2 })).toBeFocused();
    await links.first().click();
    await expect(page).toHaveURL(new RegExp(`#${first}$`));
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`#${last}$`));
    await expect(opened).toHaveAttribute('data-current', 'true');
    await page.reload();
    await expect(opened.getByRole('heading', { level: 2 })).toBeFocused();
  });

  test(`a printed ${noun} has every section, and none of the page around it`, async ({ page }) => {
    const { url } = await seed('print', { premium: true });
    await page.goto(url);
    await expect(page.getByRole('button', { name: 'Print / PDF' })).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(words(page)).toBeVisible();
    await expect(number(page)).toBeVisible();
    for (const gone of ['.header', '.footer', '.result', '.btn--print']) await expect(page.locator(gone)).toBeHidden();
  });
};
