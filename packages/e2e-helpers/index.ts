import AxeBuilder from '@axe-core/playwright';
import { defineConfig, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

/** Fails with the list of accessibility violations (axe) on whatever the page shows now. */
export const expectAccessible = async (page: Page) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // entrance animations start at opacity 0, which axe reads as low contrast
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' }); // axe reads a colour mid-transition
  await expect(page.getByRole('main')).toBeVisible(); // past the loading fallback
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible(); // the loading fallback has a <main> too; axe fails page-has-heading-one if it runs before the header renders
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} (${n.any[0]?.message ?? ''})`).join(' | ')}`)).toEqual([]);
};

/** Changes the name in the title of a page: the pencil, the input, Enter. `what` is the word of the button, as in "Edit ship name". */
export const rename = async (page: Page, what: string, name: string) => {
  await page.getByRole('button', { name: `Edit ${what} name` }).click();
  await page.getByRole('textbox', { name: `Name of the ${what}` }).fill(name);
  await page.keyboard.press('Enter');
};

/** Presses the button that makes a game, and closes the window that shows the ID of the new game once. */
export const makeGame = async (page: Page, button: string | RegExp) => {
  await page.getByRole('button', { name: button }).click();
  await page
    .getByRole('dialog', { name: /^Your .+ ID$/ })
    .getByRole('button', { name: 'Got it' })
    .click();
};

/** Every game app's footer credits the Dice Jar (the landing page itself does not). */
export const expectDiceJarCredit = (page: Page) =>
  expect(page.getByRole('link', { name: 'Dice Jar', exact: true })).toHaveAttribute('href', 'https://dicejar.games');

/** From a fresh load, the first Tab reaches "Skip to content", and Enter moves focus to <main>. */
export const expectSkipLink = async (page: Page) => {
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
};

/** Serves `alerts` as the global alerts file, so no test reads the live one. */
export const serveAlerts = (context: BrowserContext, alerts: object[] = []) =>
  context.route('https://dicejar.games/alerts.json', (r) =>
    r.fulfill({ json: { alerts }, headers: { 'access-control-allow-origin': '*' } }),
  );

/** A page in a new browser context: its own offline cache, so it only sees what reached the server. Close it with `await page.context().close()` when the test is done. */
export const freshPage = async (browser: Browser) => {
  const context = await browser.newContext();
  await serveAlerts(context);
  return context.newPage();
};

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
/**
 * Answers the callable Function `name` as the server would: `act` gets the caller's anonymous user ID (from the call's ID token) and the
 * data sent, does the server's write through the Admin SDK, and returns the Function's result. The emulator scripts start no Functions.
 */
export const answerCall = (page: Page, name: string, act: (uid: string, data: Record<string, unknown>) => Promise<object>) =>
  page.route(`**/${name}`, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const token = route.request().headers()['authorization']?.split('.')[1];
    const uid = token ? (JSON.parse(Buffer.from(token, 'base64url').toString()) as { user_id: string }).user_id : '';
    return route.fulfill({
      headers: cors,
      json: { result: await act(uid, (route.request().postDataJSON() as { data: Record<string, unknown> }).data) },
    });
  });

/** The address of the other checkout in a picture test: its port is the port of the app plus 100. */
export const baseOf = (url: string) => url.replace(/\d+$/, (port) => String(Number(port) + 100));

const server = (port: number, cwd?: string) => ({
  command: `npx vite --mode emulator --port ${port} --strictPort`,
  url: `http://localhost:${port}`,
  reuseExistingServer: !process.env['CI'],
  ...(cwd && { cwd }),
});

/**
 * Playwright for one app. `npm run test:e2e` starts the Firebase emulators, then Playwright starts the app pointed at them. The demo-* project
 * ID and dummy keys reach no real project. Each app has its own port: a server that another app left running would be the wrong app.
 * With `PICTURES_BASE=<folder of the same app in another checkout>`, only the picture tests run (pictures.ts), with both apps.
 */
export const e2eConfig = (port: number) => {
  const other = process.env['PICTURES_BASE'];
  return defineConfig({
    testDir: 'e2e',
    testIgnore: other ? /\/(?!pictures)\w+\.spec\.ts$/ : /\/pictures\.spec\.ts$/,
    snapshotPathTemplate: 'test-results/before/{arg}{ext}', // git-ignored: no picture goes into the repo
    fullyParallel: true,
    forbidOnly: !!process.env['CI'],
    retries: process.env['CI'] ? 1 : 0,
    reporter: process.env['CI'] ? 'github' : 'list',
    use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
    webServer: [server(port), ...(other ? [server(Number(new URL(baseOf(`http://localhost:${port}`)).port), other)] : [])],
  });
};
