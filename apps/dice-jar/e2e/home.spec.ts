import { expect, test } from '@playwright/test';
import { expectAccessible } from '@dice-jar/e2e-helpers';

test('the landing page links each live app and has no accessibility violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Dice Jar' })).toBeVisible();
  const apps = page.getByRole('region', { name: 'The apps' });
  await expect(apps.getByRole('link', { name: 'YOURCODENA.ME' })).toHaveAttribute('href', 'https://yourcodena.me/');
  await expect(apps.getByRole('link', { name: 'Hearthfire' })).toHaveAttribute('href', 'https://hearthfire.camp/');
  await expect(apps.getByRole('link', { name: 'Codex.Quest' })).toHaveAttribute('href', 'https://codex.quest/');
  await expect(apps.getByRole('link', { name: 'Glyph Quest' })).toHaveAttribute('href', 'https://glyph.quest/');
  await expect(apps.getByRole('link', { name: 'Corpseroll' })).toHaveAttribute('href', 'https://corpseroll.dicejar.games/');
  await expect(apps.getByRole('link', { name: 'Flatline' })).toHaveAttribute('href', 'https://flatline.dicejar.games/');
  await expectAccessible(page);
});

test('each card stays inside the page gutters on a phone at a larger default font', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  // A reader who raised the browser's default font to 20px: the page's 1.0625rem root then comes to 21.25px.
  await page.addStyleTag({ content: 'html { font-size: 21.25px; }' });
  const list = (await page.locator('.cards').boundingBox())!;
  for (const card of await page.locator('.card').all()) {
    const box = (await card.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(list.x + list.width); // inside the page's side gutter
  }
});

// WCAG contrast of two `rgb(...)` colors; axe skips text over a gradient, so the tests below check it themselves.
const rgb = (c: string) =>
  c
    .match(/[\d.]+/g)!
    .slice(0, 3)
    .map(Number);
const lum = (c: number[]) =>
  c
    .map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i]!, 0);
const ratio = (a: number[], b: number[]) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

test('the Delta Green card keeps AA contrast over its scan lines', async ({ page }) => {
  await page.goto('/');
  const { panel, fg, mix, texts } = await page.locator(".card[data-look='dg']").evaluate((card) => ({
    panel: getComputedStyle(card).backgroundColor,
    fg: getComputedStyle(card).color,
    mix: parseFloat(getComputedStyle(card).getPropertyValue('--dg-scan-mix')) / 100,
    // The eyebrow sits on its own solid bar, which axe does check.
    texts: [...card.querySelectorAll('p:not(.eyebrow), h3')].map((el) => getComputedStyle(el).color),
  }));
  if (!(mix > 0)) throw new Error('--dg-scan-mix is missing'); // a renamed token must fail the test, not check 0%
  const scan = rgb(panel).map((p, i) => p * (1 - mix) + rgb(fg)[i]! * mix); // --dg-scan over the panel
  for (const text of texts) {
    expect(ratio(rgb(text), rgb(panel))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(rgb(text), scan)).toBeGreaterThanOrEqual(4.5);
  }
});

// The title is transparent text over its gradient; every stop must reach 3:1 (large text) on the paper.
test('the Glyph Quest title keeps AA contrast across its gradient', async ({ page }) => {
  await page.goto('/');
  const card = page.locator(".card[data-look='gq']");
  const paper = await card.evaluate((el) => getComputedStyle(el).backgroundColor);
  const gradient = await card.locator('h3').evaluate((el) => getComputedStyle(el).backgroundImage);
  const stops = gradient.match(/rgba?\([^)]*\)/g) ?? [];
  expect(stops.length).toBeGreaterThanOrEqual(3);
  for (const stop of stops) expect(ratio(rgb(stop), rgb(paper))).toBeGreaterThanOrEqual(3);
});

test('the cards in a row line up their address labels at the bottom', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const rows = await page.locator('.card').evaluateAll((cards) => {
    const byRow: Record<number, Set<number>> = {};
    for (const card of cards)
      (byRow[Math.round(card.getBoundingClientRect().top)] ??= new Set()).add(
        Math.round(card.querySelector('.card-meta')!.getBoundingClientRect().bottom),
      );
    return Object.values(byRow).map((bottoms) => bottoms.size);
  });
  expect(rows.every((n) => n === 1)).toBe(true);
});

test('every card has the same size, in the second row too', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const sizes = await page.locator('.card').evaluateAll((cards) =>
    cards.map((card) => {
      const { width, height } = card.getBoundingClientRect();
      return `${Math.round(width)}x${Math.round(height)}`;
    }),
  );
  expect(new Set(sizes).size).toBe(1);
});

// The title link's overlay makes the whole card clickable; a filter or transform on the h3 would shrink it to the title,
// and a decoration without pointer-events: none (such as the Glyph Quest corners) would block its strip.
// The label is hovered first: a card that moves it on hover (a transform) would lift it above the overlay.
test('clicking a card anywhere, its address label included, follows its link', async ({ page }) => {
  await page.goto('/');
  const hits: (string | undefined)[][] = [];
  for (const card of await page.locator(".card:not([data-look='soon'])").all()) {
    await card.scrollIntoViewIfNeeded();
    const meta = (await card.locator('.card-meta').boundingBox())!;
    await page.mouse.move(meta.x + meta.width / 2, meta.y + meta.height / 2); // not hover(): it waits for the overlay to let it through
    await expect.poll(() => card.evaluate((el) => el.matches(':hover'))).toBe(true);
    await page.waitForTimeout(200); // the label's hover transition (60ms) has settled
    hits.push(
      await card.evaluate((el) => {
        const c = el.getBoundingClientRect();
        const points = [...el.querySelectorAll('.eyebrow, .card-meta')].map((e) => {
          const r = e.getBoundingClientRect();
          return [r.x + r.width / 2, r.y + r.height / 2];
        });
        points.push([c.x + 8, c.y + 8], [c.right - 8, c.y + 8]); // the top corners
        return [...new Set(points.map(([x, y]) => document.elementFromPoint(x!, y!)?.closest('a')?.href))];
      }),
    );
  }
  expect(hits).toStrictEqual([
    ['https://codex.quest/'],
    ['https://corpseroll.dicejar.games/'],
    ['https://flatline.dicejar.games/'],
    ['https://glyph.quest/'],
    ['https://hearthfire.camp/'],
    ['https://yourcodena.me/'],
  ]);
});

test('the privacy page covers every app and payments, and the landing footer links it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
  for (const name of ['Apps without accounts', 'Codex.Quest accounts', 'Payments', 'Services', 'Deletion and questions'])
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
  await expectAccessible(page);
});

test('the terms page covers the free apps, the subscription and refunds, and the landing footer links it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Terms' }).click();
  await expect(page).toHaveURL(/\/terms$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Terms' })).toBeVisible();
  for (const name of ['The apps', 'Supporter subscription', 'Cancelling and refunds', 'Publishers'])
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
  await expect(page.getByText(/In Hearthfire it also gives a way to restore the whole game/)).toBeVisible();
  await expect(page.getByText('YOURCODENA.ME (Delta Green) is free and is not part of this subscription.', { exact: false })).toBeVisible();
  await expect(
    page.getByText(/^Corpseroll is an independent production by J\. Garrett Vorbeck and is not affiliated with Ockult/),
  ).toBeVisible();
  await expect(
    page.getByText(/^Flatline is an independent production by J\. Garrett Vorbeck and is not affiliated with Tuesday Knight Games\./),
  ).toBeVisible();
  await expect(
    page.getByText(
      /^Hearthfire is unofficial fan content by J\. Garrett Vorbeck and is not affiliated with or endorsed by the Stonetop team\./,
    ),
  ).toBeVisible();
  await expect(page.getByText('Premium is on in Glyph Quest, Hearthfire, Corpseroll and Flatline.', { exact: false })).toBeVisible();
  await expectAccessible(page);
});

test('the landing footer links the Bluesky profile and the GitHub repo', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByRole('link', { name: 'Bluesky' })).toHaveAttribute('href', 'https://bsky.app/profile/dicejar.games');
  await expect(footer.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/gvorbeck/dice-jar');
});

test('the footer links stay inside the page gutters on a small phone at a larger default font', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.addStyleTag({ content: 'html { font-size: 21.25px; }' });
  const footer = (await page.getByRole('contentinfo').boundingBox())!;
  for (const link of await page.getByRole('contentinfo').getByRole('link').all()) {
    const box = (await link.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(footer.x + footer.width);
  }
});

test('the premium section under the apps gives the price, the features and a link to Polar, and #premium opens it', async ({ page }) => {
  await page.goto('/#premium');
  const premium = page.getByRole('region', { name: 'Premium' });
  await expect(premium).toBeInViewport();
  await expect(premium).toContainText('$3 a month');
  await expect(premium.getByRole('listitem')).toHaveText([
    /backup file/,
    /^Printable character sheets/,
    /^The whole roll log/,
    /^In Glyph Quest, Corpseroll and Flatline: .*add characters back/,
    /^In Hearthfire: .*restore the whole game/,
  ]);
  await expect(premium.getByRole('link', { name: 'Glyph Quest' })).toHaveAttribute('href', 'https://glyph.quest/');
  await expect(premium.getByRole('link', { name: 'Hearthfire' })).toHaveAttribute('href', 'https://hearthfire.camp/');
  await expect(premium.getByRole('link', { name: 'Corpseroll' })).toHaveAttribute('href', 'https://corpseroll.dicejar.games/');
  await expect(premium.getByRole('link', { name: 'Flatline' })).toHaveAttribute('href', 'https://flatline.dicejar.games/');
  const cta = premium.getByRole('link', { name: 'Become a supporter' });
  await expect(cta).toHaveAttribute('href', /^https:\/\/buy\.polar\.sh\/polar_cl_/);
  await expect(cta).toHaveAttribute('target', '_blank');
  const sections = await page.locator('main section').evaluateAll((s) => s.map((e) => e.id || e.getAttribute('aria-labelledby')));
  expect(sections.indexOf('premium')).toBe(sections.indexOf('apps-heading') + 1);
  await expectAccessible(page);
});

test('a link with a broken escape in its hash still shows the page', async ({ page }) => {
  await page.goto('/#100%');
  await expect(page.getByRole('heading', { level: 1, name: 'Dice Jar' })).toBeVisible();
});
