import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const apps = resolve(import.meta.dirname, '../apps');
// The landing page is the Dice Jar, so it is the one app without the credit.
const gameApps = readdirSync(apps, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'dice-jar');

const sources = (dir) =>
  readdirSync(dir, { recursive: true })
    .filter((f) => /\.tsx$/.test(f) && !/\.test\.tsx$/.test(f))
    .map((f) => readFileSync(join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')); // comments don't count; a `//` inside a string is not one

// An app on the shared frame draws no footer and sets no home title itself: Frame.tsx has the credit, startApp keeps the <title>.
const onFrame = (app) => readFileSync(join(apps, app, 'src/main.tsx'), 'utf8').includes('startApp(');

test('the shared frame shows "Another app pulled from the Dice Jar"', () => {
  assert.ok(readFileSync(resolve(apps, '../packages/app/Frame.tsx'), 'utf8').includes('<DiceJarFooter'));
});

// shortcut: any file in src counts, not each page; the apps' e2e tests check every page, upgrade if a page ships without it.
for (const app of gameApps.filter((a) => !onFrame(a.name)))
  test(`${app.name} shows "Another app pulled from the Dice Jar"`, () => {
    assert.ok(
      sources(join(apps, app.name, 'src')).some((s) => s.includes('<DiceJarFooter')),
      `render <DiceJarFooter /> from @dice-jar/browser in ${app.name}'s footer`,
    );
  });

const allApps = readdirSync(apps, { withFileTypes: true }).filter((d) => d.isDirectory());
const head = (app) => readFileSync(join(apps, app, 'index.html'), 'utf8');
// Regexes match the attribute order and double quotes the pages use today; adjust them if a tag is reordered.
const seo = {
  lang: /<html lang="\w+/,
  title: /<title>[^<]+<\/title>/,
  description: /<meta\s+name="description"\s+content="[^"]+"/,
  canonical: /<link rel="canonical"/,
  'apple-touch-icon': /<link rel="apple-touch-icon" href="[^"]+\.png"/, // what a phone puts on its home screen; iOS wants a PNG
  'color-scheme': /<meta name="color-scheme"/,
  'theme-color': /<meta name="theme-color"/,
  'og:title': /<meta property="og:title"/,
  'og:site_name': /<meta property="og:site_name"/,
  'og:image:alt': /<meta property="og:image:alt" content="[^"]+"/,
  'og:image': /<meta property="og:image" content="https:\/\/[^"]+"/, // the card a shared link shows; unfurlers need an absolute URL
  'twitter:card': /<meta name="twitter:card" content="summary_large_image"/,
  noscript: /<noscript>[\s\S]*\S[\s\S]*<\/noscript>/, // what crawlers that don't run JavaScript read
};
for (const app of allApps)
  test(`${app.name}'s index.html has the shared SEO tags`, () => {
    for (const [tag, re] of Object.entries(seo)) assert.match(head(app.name), re, `${app.name}/index.html: add ${tag}`);
    const image = new URL(head(app.name).match(/<meta property="og:image" content="([^"]+)"/)?.[1] ?? '', 'https://x').pathname;
    assert.ok(
      statSync(join(apps, app.name, 'public', image), { throwIfNoEntry: false })?.isFile(),
      `${app.name}: og:image points at ${image}, which is not in public/`,
    );
  });

// useSiteTitle shows SITE.home on the home page, so a tab doesn't change its title once the page loads.
for (const app of gameApps.filter((a) => !onFrame(a.name)))
  test(`${app.name}'s home title in src/lib/site.ts is the <title> in index.html`, () => {
    const home = readFileSync(join(apps, app.name, 'src/lib/site.ts'), 'utf8').match(/home: '([^']+)'/)?.[1];
    assert.ok(home, `${app.name}: src/lib/site.ts must set SITE.home in single quotes`);
    assert.ok(head(app.name).includes(`<title>${home}</title>`), `${app.name}/index.html: the <title> must be "${home}"`);
  });

for (const app of allApps)
  test(`${app.name} describes itself to search engines and AI crawlers`, () => {
    assert.match(head(app.name), /<script type="application\/ld\+json">/, `${app.name}/index.html: add JSON-LD`);
    assert.ok(readFileSync(join(apps, app.name, 'public/llms.txt'), 'utf8').startsWith('# '), `add ${app.name}/public/llms.txt`);
  });

for (const app of allApps)
  test(`${app.name} has a robots.txt, a sitemap of its home page and a real 404 page`, () => {
    const file = (name) => readFileSync(join(apps, app.name, 'public', name), 'utf8');
    const home = head(app.name).match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    assert.ok(
      file('robots.txt').includes(`Sitemap: ${home}sitemap.xml`),
      `${app.name}/public/robots.txt: add "Sitemap: ${home}sitemap.xml"`,
    );
    assert.ok(file('sitemap.xml').includes(`<loc>${home}</loc>`), `${app.name}/public/sitemap.xml: list ${home}`);
    assert.match(file('404.html'), /<meta name="robots" content="noindex" \/>/, `${app.name}/public/404.html: add noindex`);
    // Rewriting every path to the app answers 200 for pages that don't exist, which search engines index as copies of the home page.
    const config = join(apps, app.name, 'firebase.json');
    if (!statSync(config, { throwIfNoEntry: false })) return;
    const sources = JSON.parse(readFileSync(config, 'utf8')).hosting.rewrites.map((r) => r.source);
    assert.ok(!sources.includes('**'), `${app.name}/firebase.json: rewrite only the app's own routes, so anything else is a 404`);
  });

// A Content-Security-Policy blocks the fetch of the global alerts file unless its host is listed, and the banner hides that failure.
for (const app of gameApps) {
  const file = join(apps, app.name, 'firebase.json');
  const csp = statSync(file, { throwIfNoEntry: false })
    ? JSON.stringify(JSON.parse(readFileSync(file, 'utf8')).hosting).match(/Content-Security-Policy","value":"([^"]*)"/)?.[1]
    : undefined;
  if (csp)
    test(`${app.name}'s Content-Security-Policy lets the page fetch the global alerts file`, () => {
      const connect = csp.split(';').find((d) => d.trim().startsWith('connect-src')) ?? '';
      assert.ok(
        connect.split(/\s+/).includes('https://dicejar.games'),
        `${app.name}/firebase.json: add https://dicejar.games to connect-src`,
      );
    });
}

// Hosting headers every Firebase app sends, so one app can't quietly ship without them (the landing page is on GitHub Pages, which sets none).
const securityHeaders = [
  'Cache-Control',
  'X-Frame-Options',
  'X-Content-Type-Options',
  'Referrer-Policy',
  'Permissions-Policy',
  'Cross-Origin-Opener-Policy',
];
for (const app of gameApps) {
  const file = join(apps, app.name, 'firebase.json');
  if (!statSync(file, { throwIfNoEntry: false })) continue;
  test(`${app.name} sends the shared security headers and caches built assets`, () => {
    const headers = JSON.parse(readFileSync(file, 'utf8')).hosting.headers;
    const keys = headers.find((h) => h.source === '**')?.headers.map((h) => h.key) ?? [];
    for (const key of securityHeaders) assert.ok(keys.includes(key), `${app.name}/firebase.json: add ${key} to the "**" headers`);
    assert.ok(keys.includes('Content-Security-Policy'), `${app.name}/firebase.json: add a Content-Security-Policy to the "**" headers`);
    // Firebase applies the last matching rule, so the long-lived assets rule has to come after the "**" no-cache one.
    assert.ok(
      headers.findIndex((h) => h.source === '/assets/**') > headers.findIndex((h) => h.source === '**'),
      `${app.name}/firebase.json: put the "/assets/**" rule after "**"`,
    );
    const assets = headers.find((h) => h.source === '/assets/**')?.headers.find((h) => h.key === 'Cache-Control')?.value ?? '';
    assert.match(assets, /immutable/, `${app.name}/firebase.json: serve /assets/** with an immutable Cache-Control`);
  });
}
