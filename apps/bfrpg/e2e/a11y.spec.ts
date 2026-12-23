// Every page, scanned with axe: home, both tabs, the creation steps, a character sheet, a game sheet and the not-found page.
import type { Page } from '@playwright/test';
import { expectAccessible, expectSkipLink } from '@dice-jar/e2e-helpers';
import { expect, rollHigh, test } from './fixtures';

const hrefOf = async (page: Page, pattern: string, tab?: string) => {
  await page.goto('/');
  if (tab) await page.getByRole('tab', { name: tab }).click();
  const href = await page.locator(`a[href^="/u/"][href*="${pattern}"]`).first().getAttribute('href');
  if (!href) throw new Error(`no link containing ${pattern} on the home page; is the sample data seeded?`);
  return href;
};

test('every page has no accessibility violations', async ({ page }) => {
  await page.goto('/');
  await expectAccessible(page);
  await page.getByRole('tab', { name: 'Games' }).click();
  await expect(page.getByRole('heading', { name: 'Your Games' })).toBeVisible();
  await expectAccessible(page);

  await page.goto('/new-game');
  await expectAccessible(page);

  await page.goto(await hrefOf(page, '/c/'));
  await expectAccessible(page);
  await page.goto(await hrefOf(page, '/g/', 'Games'));
  await expectAccessible(page);

  for (const missing of ['/no/such/page', '/u/nobody/c/none', '/u/nobody/g/none']) {
    await page.goto(missing);
    await expectAccessible(page);
  }
  // The last one is another owner's game, which the database refuses.
  await expect(page.getByText('Only its owner can open a game.')).toBeVisible();
});

test('each character creation step has no accessibility violations', async ({ page }) => {
  await page.goto('/new-character');
  await rollHigh(page);
  await page.getByRole('button', { name: 'Roll All Abilities' }).click();
  const next = page.getByRole('button', { name: /next/i });
  await expect(next).toBeEnabled();
  await expectAccessible(page); // abilities
  await next.click();
  await page.getByLabel('Race*').selectOption('human');
  await expectAccessible(page);
  await next.click();
  await page.getByLabel('Class*').selectOption('fighter');
  await expectAccessible(page);
  await next.click();
  await page.getByRole('button', { name: /roll.*d8/i }).click();
  await expectAccessible(page);
  await next.click();
  await expectAccessible(page); // equipment
  await next.click();
  await page.getByLabel(/character name/i).fill('Test Fighter');
  await expectAccessible(page); // review
});

test('a hovered and a pressed secondary button have enough contrast', async ({ page }) => {
  await page.goto('/new-character');
  await rollHigh(page);
  await page.getByRole('button', { name: 'Roll All Abilities' }).click();
  const flip = page.getByRole('button', { name: 'Flip All Scores' });
  await flip.hover();
  await expectAccessible(page);
  await page.mouse.down();
  await expectAccessible(page);
  await page.mouse.up();
});

// axe does not check an icon, so the dice button's contrast is computed here (3:1 is the WCAG minimum for a control's graphic).
test('the dice roller button has enough contrast, hovered or not', async ({ page }) => {
  await page.goto(await hrefOf(page, '/c/'));
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' }); // a colour read mid-transition is a blend
  const fab = page.getByRole('button', { name: 'Open dice roller' });
  const contrast = () =>
    fab.evaluate((el) => {
      const rgb = (css: string) => {
        const ctx = document.createElement('canvas').getContext('2d')!;
        ctx.fillStyle = css;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)];
      };
      const lum = (c: number[]) => {
        const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const style = getComputedStyle(el);
      const [a, b] = [lum(rgb(style.color)), lum(rgb(style.backgroundColor))];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
  expect(await contrast()).toBeGreaterThanOrEqual(3);
  await fab.hover();
  expect(await contrast()).toBeGreaterThanOrEqual(3);
});

test('the skip link moves focus to the page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('tab', { name: 'Games' })).toBeVisible();
  await expectSkipLink(page);
});

test('focus moves to the page after in-app navigation', async ({ page }) => {
  await page.goto('/');
  await page.locator('a[href^="/u/"][href*="/c/"]').first().click();
  await expect(page).toHaveURL(/\/c\//);
  await expect(page.getByRole('main')).toBeFocused();
});
