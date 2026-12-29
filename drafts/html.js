// The checks of the shared HTML: shapes, axe, keyboard, focus, live region, print, motion, zoom, pinned bar, hash. `node drafts/html.js`
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';

const dist = `${import.meta.dirname}/dist`;
const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const server = http.createServer((q, s) => {
  const f = dist + new URL(q.url, 'http://x').pathname; // the parser removes each `..`
  if (!fs.statSync(f, { throwIfNoEntry: false })?.isFile()) return s.writeHead(404).end();
  s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }).end(fs.readFileSync(f));
});
let bad = 0;
const pageErrors = [];
const is = (what, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', what, ok ? '' : `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
const crew = {
  version: 1,
  created: true,
  name: 'Ada',
  pronouns: '',
  notes: '',
  className: 'marine',
  stats: { strength: 40, speed: 35, intellect: 30, combat: 45 },
  saves: { sanity: 20, fear: 25, body: 30 },
  pick: '',
  health: 6,
  healthMax: 15,
  wounds: 0,
  stress: 5,
  minStress: 2,
  skills: ['Computers', 'Rimwise'],
  path: 1,
  injuries: [],
  loadout: 0,
  gear: ['Pulse Rifle', 'Rope'],
  trinket: 3,
  patch: 4,
  credits: 50,
  stimpaks: 1,
  doses: 0,
  highScore: 0,
  conditions: '',
};
const fox = {
  id: 'x',
  name: 'Wynn',
  playbook: 'fox',
  level: 1,
  data: { statDex: '2', statXp: '9', statLevel: '1', typeMoves: { 'fox-skill-at-arms': true } },
};
const knave = {
  version: 1,
  created: true,
  name: 'Wren',
  description: '',
  abilities: { str: 1, dex: 0, con: 2, int: 0, wis: 0, cha: 0 },
  careers: ['acolyte', 'acrobat'],
  level: 1,
  xp: 2000,
  hp: 4,
  hpMax: 4,
  wounds: 0,
  coins: 40,
  items: [{ name: 'candlestick', slots: 1, armor: false }],
  notes: '',
};
const agent = {
  character: {
    version: 1,
    stats: { STR: 10, DEX: 10, CON: 10, INT: 10, POW: 10, CHA: 10 },
    professionId: 'anthropologist',
    bonus: Array(8).fill(''),
    bonds: [{ name: 'Sam', note: '' }],
    details: { name: 'Ada' },
  },
  live: { hp: 2, wp: 2, san: 40, bp: 40, bonds: [10, 10, 10, 10], checked: ['Law'], exhausted: true },
};
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); // this machine only
  const at = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const open = async (path, { width = 1000, height = 900, store } = {}) => {
    const context = await browser.newContext({ viewport: { width, height } });
    const p = await context.newPage();
    p.setDefaultTimeout(4000);
    p.errors = [];
    p.on('pageerror', (e) => p.errors.push(e.message));
    p.on('pageerror', (e) => pageErrors.push(`${path}: ${e.message}`));
    if (store) await p.addInitScript((v) => sessionStorage.getItem('c') ?? sessionStorage.setItem('c', JSON.stringify(v)), store);
    await p.goto(`${at}/${path}`);
    await p.locator('.section').first().waitFor();
    await p.waitForTimeout(200);
    p.button = (name) => p.getByRole('button', { name });
    p.visible = () => p.locator('.section:visible').evaluateAll((l) => l.map((s) => s.dataset.section));
    p.focused = () =>
      p.evaluate(() => {
        const e = document.activeElement;
        return e.id || e.getAttribute('aria-label') || e.textContent.slice(0, 40) || e.tagName;
      });
    p.tick = () => p.waitForTimeout(150);
    p.axe = async () => {
      await p.evaluate(axeSource);
      return (await p.evaluate(() => axe.run())).violations.map(
        (v) =>
          `${v.id}: ${v.nodes
            .map((n) => n.target.join(' '))
            .slice(0, 3)
            .join(' | ')}`,
      );
    };
    return p;
  };
  const make = async (p) => {
    // a finished Corpseroll character
    await p.button(/^Roll abilities/).click();
    await p.button(/^Roll your equipment/).click();
    await p.button('Begin').click();
    await p.locator('.sheet').waitFor();
    await p.tick();
  };
  const T = {
    async shapes() {
      const clean = async (p) => (await p.locator('main').innerHTML()).replace(/react-aria[-\w]*|_r_\w+_/g, 'id');
      const [l, s, t] = [await open('mork-borg/long.html'), await open('mork-borg/stepper.html'), await open('mork-borg/tabs.html')];
      is('one HTML for three shapes', [(await clean(l)) === (await clean(s)), (await clean(l)) === (await clean(t))], [true, true]);
      is('creator, long', (await l.visible()).length, 4);
      is('creator, stepper', await s.visible(), ['class']);
      for (const [w, n] of [
        [400, 4],
        [1000, 8],
      ])
        is(`sheet, tabs ${w}`, (await (await open('mothership/tabs.html', { store: crew, width: w })).visible()).length, n);
      is('sheet, long', (await (await open('mothership/long.html', { store: crew, width: 400 })).visible()).length, 8);
    },
    async axe() {
      for (const [app, store, query = ''] of [
        ['mork-borg'],
        ['knave'],
        ['knave', knave],
        ['mothership', crew],
        ['mothership'],
        ['mothership', undefined, '?p=s&s=0'],
        ['stonetop', fox],
        ['stonetop', undefined, '?p=steading'],
        ['stonetop', undefined, '?p=gm'],
        ['stonetop', undefined, '?panels'],
        ['delta-green'],
        ['delta-green', agent],
        ['delta-green', undefined, '?panels'],
      ])
        for (const shape of ['long', 'stepper', 'tabs', 'long-pinned']) {
          const p = await open(`${app}/${shape}.html${query}`, { store, width: 400 });
          is(`axe ${app} ${query || (store ? 'sheet' : 'creator')} ${shape}`, await p.axe(), []);
          if (app === 'mork-borg' && shape === 'long') {
            await make(p);
            is('axe mork-borg sheet long', await p.axe(), []);
          }
          await p.context().close();
        }
    },
    async headings() {
      for (const [app, store] of [
        ['mork-borg'],
        ['knave'],
        ['knave', knave],
        ['mothership', crew],
        ['stonetop', fox],
        ['delta-green'],
        ['delta-green', agent],
      ]) {
        const p = await open(`${app}/long.html`, { store });
        const own = ['mothership', 'stonetop'].includes(app) ? ',H3' : ''; // Stress in Flatline and the names in Hearthfire, from custom/
        const tags = await p.locator('h1,h2,h3,h4').evaluateAll((l) => l.map((h) => h.tagName));
        is(`headings ${app}`, [...new Set(tags)].join(), `H1,H2${own}`);
        is(`one h1 ${app}`, await p.locator('h1').count(), 1);
      }
    },
    async hash() {
      const p = await open('mothership/tabs.html', { store: crew, width: 400 });
      await p.button(/Log/).click();
      await p.tick();
      is('link: focus on the title', await p.focused(), 'section-terminal');
      is('hash', await p.evaluate(() => location.hash), '#terminal');
      await p.button(/Log/).focus();
      await p.keyboard.press('Enter');
      await p.tick();
      is('same link again: focus on the title', await p.focused(), 'section-terminal');
      await p.reload();
      await p.locator('.section').first().waitFor();
      await p.tick();
      is('reload keeps the section', (await p.visible()).includes('notes'), true);
      await p.button(/Kit/).click();
      await p.tick();
      await p.goBack();
      await p.tick();
      is('Back opens the section before', (await p.visible()).includes('notes'), true);
      await p.goto(p.url().replace(/#.*/, '#saves'));
      await p.tick();
      is(
        'a link to a section in a group opens the group',
        [(await p.visible()).includes('saves'), await p.focused()],
        [true, 'section-saves'],
      );
    },
    async focus() {
      const p = await open('mork-borg/stepper.html', { width: 400, height: 700 });
      for (const [i, to] of ['section-flesh', 'section-gear'].entries()) {
        await p.locator('.steps__next').focus();
        await p.keyboard.press('Enter');
        await p.tick();
        is(`Next ${i + 1}: focus on the title`, await p.focused(), to);
      }
      const l = await open('mork-borg/long.html', { width: 400, height: 700 });
      await l.button(/^Roll abilities/).click();
      await l.button(/^Roll your equipment/).click();
      await l.button('Begin').focus();
      await l.keyboard.press('Enter');
      await l.tick();
      is(
        'finish: focus on main, title on the screen',
        [
          await l.focused(),
          await l.locator('h1').evaluate((e) => e.getBoundingClientRect().top >= 0 && e.getBoundingClientRect().top < 200),
        ],
        ['main', true],
      );
      const rm = l.locator('.item__remove').first();
      await rm.focus();
      await l.keyboard.press('Enter');
      await l.tick();
      is('remove: focus on the list', await l.focused(), 'Inventory');
      await l.keyboard.press('Tab');
      console.log('     Tab after remove:', await l.focused());
      const e = await open('mothership/long.html', { store: crew });
      await e.getByRole('button', { name: 'Edit character', exact: true }).focus();
      await e.keyboard.press('Enter');
      await e.tick();
      is('edit: focus on main', await e.focused(), 'main');
      const f = await open('stonetop/long.html', { store: fox });
      await f.locator('.move:visible').first().waitFor();
      await f.locator('.move').getByRole('button', { name: 'Roll +DEX' }).first().click();
      await f.button(/^Burn Brightly/).focus();
      await f.keyboard.press('Enter');
      await f.tick();
      console.log('     focus after the last answer:', await f.focused());
      await f.keyboard.press('Tab');
      console.log('     Tab after it:', await f.focused());
    },
    async live() {
      const p = await open('mothership/long.html', { store: crew });
      await p.evaluate(() => {
        window.log = [];
        for (const o of document.querySelectorAll('output, [role=status], [role=alert]'))
          new MutationObserver(() => log.push([o.className, o.textContent])).observe(o, {
            childList: true,
            subtree: true,
            characterData: true,
          });
      });
      await p.evaluate(() => {
        Math.random = () => 0.5;
        crypto.getRandomValues = (a) => a.fill(7);
      });
      const b = p.getByRole('button', { name: /combat/ });
      for (let i = 0; i < 5; i++) await b.click({ delay: 0 });
      await p.tick();
      const log = await p.evaluate(() => window.log);
      is('5 equal rolls change the live region 5 times', log.length, 5);
      console.log('     ', JSON.stringify(log[0]), JSON.stringify(log.at(-1)));
      await p.evaluate(() => (window.log.length = 0));
      await p.button('Increase Wounds').click();
      await p.tick();
      console.log('      Wound press:', JSON.stringify(await p.evaluate(() => window.log)));
    },
    async refusal() {
      const p = await open('mork-borg/long-pinned.html', { width: 400, height: 700 });
      await make(p);
      await p.waitForTimeout(800);
      await p.evaluate(() => {
        const c = JSON.parse(sessionStorage.getItem('c'));
        sessionStorage.setItem('c', JSON.stringify({ ...c, items: Array.from({ length: 60 }, () => ({ name: 'Donkey', note: '' })) }));
      });
      await p.reload();
      await p.getByLabel('New item').fill('One more');
      await p.getByLabel('Note', { exact: true }).press('Enter');
      await p.tick();
      const m = p.getByText('past a limit');
      const box = await m.boundingBox();
      is('refusal is on the screen', !!box && box.y >= 0 && box.y < 700, true);
      is('refusal is in a live region', await m.evaluate((e) => !!e.closest('output,[role=alert],[role=status]')), true);
    },
    async names() {
      const p = await open('mork-borg/plain.html');
      console.log(
        '      ',
        await p.locator('.finish').ariaSnapshot(),
        '\n      ',
        (await p.locator('.steps').ariaSnapshot()).split('\n')[2],
      );
      console.log('      ', (await p.locator('[data-section=class] .choice').nth(1).ariaSnapshot()).slice(0, 160));
    },
    async print() {
      for (const shape of ['long', 'stepper', 'tabs', 'stepper-pinned']) {
        const p = await open(`mothership/${shape}.html`, { store: crew, width: 400 });
        await p.locator('button.score__roll').first().click(); // the bar is out of sight until the first roll
        await p.emulateMedia({ media: 'print' });
        is(`print ${shape} shows all`, (await p.visible()).length, 8);
        is(`print ${shape}: bar in the flow`, await p.locator('.result').evaluate((e) => getComputedStyle(e).position), 'static');
        const c = await open(`mork-borg/${shape}.html`);
        await c.emulateMedia({ media: 'print' });
        is(`print creator ${shape}`, (await c.visible()).length, 4);
        const k = await open(`knave/${shape}.html`, { store: knave });
        await k.emulateMedia({ media: 'print' });
        is(`print knave ${shape} shows all`, (await k.visible()).length, 8);
      }
    },
    async motion() {
      const p = await open('mothership/long.html', { store: crew });
      await p.addStyleTag({
        content: '@keyframes x{to{opacity:.5}} .section{animation:x 1s infinite;transition:opacity 1s} html{scroll-behavior:smooth}',
      });
      const n = () => p.evaluate(() => [document.getAnimations().length, getComputedStyle(document.documentElement).scrollBehavior]);
      is('motion as the theme wants', await n(), [8, 'smooth']);
      await p.emulateMedia({ reducedMotion: 'reduce' });
      is('reduced motion stops all', await n(), [0, 'auto']);
    },
    async zoom() {
      for (const [app, store] of [
        ['mork-borg'],
        ['knave'],
        ['knave', knave],
        ['mothership', crew],
        ['stonetop', fox],
        ['delta-green'],
        ['delta-green', agent],
      ])
        for (const [name, width, height] of [
          ['400 px', 400, 800],
          ['200% of 1280', 640, 400],
          ['320 px', 320, 640],
        ]) {
          const p = await open(`${app}/long-pinned.html`, { store, width, height });
          if (app === 'mork-borg') await make(p);
          if (app === 'stonetop') await p.locator('.move:visible').first().waitFor();
          const wide = await p.evaluate(() =>
            [...document.querySelectorAll('main *')]
              .filter(
                (e) =>
                  e.getBoundingClientRect().right > innerWidth + 1 &&
                  !e.closest('.sr-only,[data-react-aria-prevent-focus]') &&
                  getComputedStyle(e).position !== 'absolute',
              )
              .map((e) => `${e.tagName}.${e.className}`)
              .slice(0, 3),
          );
          is(`${app} ${name}: no sideways scroll`, wide, []);
        }
    },
    async pinned() {
      for (const [app, store] of [
        ['mork-borg'],
        ['knave'],
        ['knave', knave],
        ['mothership', crew],
        ['stonetop', fox],
        ['delta-green'],
        ['delta-green', agent],
      ])
        for (const [name, width, height] of [
          ['400 px', 400, 700],
          ['200% zoom', 640, 400],
        ]) {
          const p = await open(`${app}/long-pinned.html`, { store, width, height });
          if (app === 'mork-borg') {
            await make(p);
            await p.getByLabel('Damage', { exact: true }).fill('2');
            await p.button('Take damage').click();
          }
          if (app === 'mothership') await p.button(/combat/).click();
          if (app === 'knave' && store) await p.button('Roll d20').click();
          if (app === 'stonetop') {
            await p.locator('.move:visible').first().waitFor();
            await p.locator('.move').getByRole('button', { name: 'Roll +DEX' }).first().click();
          }
          await p.tick();
          const walk = async (key) => {
            await p.evaluate(() => {
              window.seen = [];
            });
            let hidden = [],
              n = 0;
            for (; n < 400; n++) {
              await p.keyboard.press(key);
              const r = await p.evaluate(() => {
                const e = document.activeElement;
                if (e === document.body) return 'end';
                if (window.seen.includes(e)) return 'end';
                window.seen.push(e);
                const bar = document.querySelector('.result').getBoundingClientRect(),
                  box = (e.closest('label') ?? e).getBoundingClientRect();
                if (e.closest('.result')) return '';
                return box.top >= bar.top && box.bottom <= bar.bottom ? e.outerHTML.slice(0, 60) : '';
              });
              if (r === 'end') break;
              if (r) hidden.push(r);
            }
            return [n, hidden.length];
          };
          await p
            .locator('h2')
            .first()
            .evaluate((e) => ((e.tabIndex = -1), e.focus()));
          const down = await walk('Tab');
          const upw = await walk('Shift+Tab');
          const h = Math.round(await p.locator('.result').evaluate((e) => e.getBoundingClientRect().height));
          is(`${app} ${name}: bar ${h}px hides 0 of ${down[0]} down, ${upw[0]} up`, [down[1], upw[1]], [0, 0]);
        }
    },
  };
  for (const [name, run] of Object.entries(T)) {
    if (process.argv[2] && !process.argv[2].split(',').includes(name)) continue;
    console.log(`# ${name}`);
    try {
      await run();
    } catch (e) {
      bad++;
      console.log('FAIL', name, e.message.split('\n').slice(0, 4).join(' '));
    }
  }
  is('no page errors', pageErrors, []);
  if (process.argv[2]?.split(',').some((name) => !T[name])) is('each part name exists', process.argv[2], Object.keys(T).join());
  console.log(bad ? `${bad} failed` : 'all passed');
  await browser.close();
  server.close();
  process.exit(bad ? 1 : 0);
})();
