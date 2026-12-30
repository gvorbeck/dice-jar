import { adminDb, seedSupporterGame } from '@dice-jar/admin';
import { newGame } from '@dice-jar/firebase';
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { baseOf, serveAlerts } from './index';

interface Facts {
  /** The demo project of the emulator, as in "demo-knave". */
  project: string;
  /** The fields of the game document that only this game has. */
  game?: object;
  /** The documents of the game: the path under the game, and the data. */
  docs: Record<string, object>;
  /** The pages: a name, and the path under the game. */
  pages: Record<string, string>;
}

const GAME = 'oak-field-abc123';
const LOOKS = {
  'phone-light': { width: 390, height: 844, colorScheme: 'light' },
  'phone-dark': { width: 390, height: 844, colorScheme: 'dark' },
  'desktop-light': { width: 1280, height: 900, colorScheme: 'light' },
  print: { width: 816, height: 1056, colorScheme: 'light', media: 'print' },
} as const;

/** The page, once two pictures in a row are the same: fonts and lists that arrive late do not make a difference. */
const picture = async (page: Page, url: string) => {
  await page.goto('about:blank'); // a new hash alone does not load the page again
  await page.goto(url);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await expect(page.getByText(/^Loading/)).toHaveCount(0);
  await page.addStyleTag({ content: 'canvas { visibility: hidden }' }); // Flatline draws stars and monitors with random numbers
  let last: Buffer = Buffer.alloc(0);
  await expect(async () => {
    const before = last;
    await page.evaluate(() => {
      scrollTo(0, 0); // a hash can scroll the page, and a fixed part stands where the scroll is
      const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) texts.currentNode.nodeValue = texts.currentNode.nodeValue!.replace(location.host, 'localhost'); // the two apps have a port each
    });
    last = await page.screenshot({ fullPage: true, animations: 'disabled' });
    expect(last.equals(before)).toBe(true);
  }).toPass({ intervals: [1000] });
  return last;
};

/**
 * Compares the look of every page with the look of another checkout, `PICTURES_BASE` (see `e2eConfig`). Both apps run at the same time on
 * the same data, so no picture is stored in the repo. A difference puts three pictures (before, now, difference) in test-results/.
 */
export const pictureSuite = ({ project, game, docs, pages }: Facts) => {
  // A slow computer can take the picture before the last list is there. A real difference fails each time.
  test.describe.configure({ retries: 2 });

  test.beforeAll(async () => {
    const ref = adminDb(project).doc(`games/${GAME}`);
    await seedSupporterGame(ref, { ...newGame(), ...game });
    await Promise.all(Object.entries(docs).map(([path, data]) => ref.firestore.doc(`${ref.path}/${path}`).set(data)));
  });

  for (const [look, { width, height, ...media }] of Object.entries(LOOKS))
    for (const [name, path] of Object.entries({ home: '/', ...pages }))
      test(`${name} ${look}`, async ({ page, baseURL }, info) => {
        await serveAlerts(page.context());
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ ...media, reducedMotion: 'reduce' });
        const url = path === '/' ? path : `/g/${GAME}${path}`;
        const file = info.snapshotPath(`${name}-${look}.png`);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, await picture(page, baseOf(baseURL!) + url));
        expect(await picture(page, url)).toMatchSnapshot(`${name}-${look}.png`, { threshold: 0 });
      });
};
