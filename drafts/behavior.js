// The browser test: Build the drafts first (`npm run drafts -- --build`), then `node drafts/behavior.js`. The parts run side by side.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { chromium } from '@playwright/test';

const dist = `${import.meta.dirname}/dist`;
const server = http.createServer((q, s) => {
  const f = dist + new URL(q.url, 'http://x').pathname; // the parser removes each `..`
  if (!fs.statSync(f, { throwIfNoEntry: false })?.isFile()) return s.writeHead(404).end();
  s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }).end(
    fs.readFileSync(f),
  );
});
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); // this machine only
  const at = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const open = async (path, { width = 1000, store, key = 'c', context: shared } = {}) => {
    const context = shared ?? (await browser.newContext({ viewport: { width, height: 900 } }));
    const p = await context.newPage();
    p.setDefaultTimeout(5000);
    p.errors = [];
    p.on('pageerror', (e) => p.errors.push(e.message));
    p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && p.errors.push(m.text()));
    if (store) await p.addInitScript(([k, v]) => sessionStorage.getItem(k) ?? sessionStorage.setItem(k, JSON.stringify(v)), [key, store]);
    await p.goto(`${at}/${path}`);
    await p.locator('.section').first().waitFor();
    p.button = (name) => p.getByRole('button', { name });
    p.saved = async (path = 'c') => (await p.waitForTimeout(900), JSON.parse(await p.evaluate((k) => sessionStorage.getItem(k), path)));
    p.result = () => p.locator('.result').innerText();
    p.visible = () => p.locator('.section:visible').count();
    return p;
  };

  const T = {
    async arcana() {
      const hero = (data) => ({ id: 'x', name: 'Wynn', playbook: 'seeker', level: 1, data });
      // Minor: one way to unlock is enough, a follower has full HP, and an unknown one stays visible
      const p = await open('stonetop/theme.html', { store: hero({ arcanaMinor: [{ id: 'gone', requirementsChecked: {} }] }) });
      const minor = p.locator('[data-section=arcana-minor]');
      await minor.getByText('This version cannot show it.').waitFor();
      await minor.getByLabel('Add one of the minor arcana').selectOption('44');
      await minor.getByRole('button', { name: 'Add', exact: true }).click();
      const bottle = minor.locator('.item', { hasText: 'A silvery glass bottle' });
      assert.equal(await bottle.getByText('Witch Bottle').count(), 0);
      await bottle.locator('label', { hasText: 'find one who knows' }).click();
      await bottle.getByRole('button', { name: 'Increase Sway' }).click();
      assert.equal(await minor.getByLabel('Add one of the minor arcana').locator('option[value="44"]').count(), 0, 'only one of each');
      let s = (await p.saved()).data;
      assert.deepEqual(s.arcanaMinor[1], { id: '44', requirementsChecked: { req0: true }, trackerValue: 1 });
      await minor.getByRole('button', { name: 'Add a random minor arcanum' }).click();
      assert.equal((await p.saved()).data.arcanaMinor.length, 3, 'one roll adds one');

      // An arcanum of the player: three kinds of parts, each saved in the list of all custom arcana
      await minor.getByRole('button', { name: 'Create custom arcanum' }).click();
      await minor.getByLabel('Name', { exact: true }).fill('Lantern');
      for (const kind of ['text box', 'checkbox list', 'checkbox track']) await minor.getByRole('button', { name: `Add ${kind}` }).click();
      for (const [i, label] of ['Notes', 'Steps', 'Oil'].entries()) await minor.getByLabel('Label').nth(i).fill(label);
      assert.ok(await minor.getByRole('button', { name: /^Create/ }).isDisabled(), 'a list needs a line');
      await minor.getByLabel('Checkboxes', { exact: true }).fill('Find it\nLight it');
      await minor.getByRole('button', { name: 'Create', exact: true }).click();
      const lantern = minor.locator('.items > .item', { hasText: 'Lantern' });
      await lantern.locator('label', { hasText: 'Light it' }).click();
      await lantern.getByRole('button', { name: 'Increase Oil' }).click();
      await lantern.getByLabel('Notes').fill('Dim');
      s = (await p.saved()).data.customArcana;
      assert.deepEqual(
        [s[0].tab, s[0].parts[0].value, s[0].parts[1].items.map((x) => x.checked), s[0].parts[2].value, s[0].parts[2].max],
        ['minor', 'Dim', [false, true], 1, 3],
      );
      assert.deepEqual(p.errors, []);

      // Major: a consequence gives armor once, opens its child, and takes both back
      const marked = { id: 'staff-of-the-lidless-orb', marksValue: 5, everUnlocked: true, mysteryMovesChecked: {}, consequencesMarked: {} };
      const m = await open('stonetop/theme.html', { store: hero({ statArmor: '1', arcanaMajor: [marked] }) });
      const major = m.locator('[data-section=arcana-major]');
      const box = (text) => major.locator('label', { hasText: text });
      await box('scale-like protrusions').click();
      assert.equal((await m.saved()).data.statArmor, '2');
      await box('scale-like protrusions').click();
      assert.equal((await m.saved()).data.statArmor, '1');
      const child = major.getByRole('checkbox', { name: /Your other eye withers/ });
      assert.ok(await child.isDisabled());
      await box('One of your eyes becomes strange').click();
      await box('Your other eye withers').click();
      assert.equal((await m.saved()).data.debilityMiserable, true);
      await box('One of your eyes becomes strange').click();
      s = (await m.saved()).data;
      assert.deepEqual([s.debilityMiserable, s.arcanaMajor[0].consequencesMarked['orb-eye-1a']], [false, false]);
      assert.deepEqual(m.errors, []);

      // Each major arcanum opens with all its boxes marked
      const all = await open('stonetop/theme.html');
      const names = await all.getByLabel('Add one of the major arcana').locator('option').allInnerTexts();
      const add = all.locator('[data-section=arcana-major]');
      for (const _ of names.slice(1)) {
        await add.getByLabel('Add one of the major arcana').selectOption({ index: 1 });
        await add.getByRole('button', { name: 'Add', exact: true }).click();
      }
      assert.equal(await add.locator('.items > .item').count(), names.length - 1);
      const full = (await all.saved()).data.arcanaMajor.map((e) => ({ ...e, marksValue: 9, everUnlocked: true }));
      const open9 = await open('stonetop/theme.html', { store: hero({ arcanaMajor: full }) });
      const backs = open9.locator('[data-section=arcana-major]');
      await backs.getByText('Consequences').first().waitFor();
      const armor = backs.locator('.counter', { hasText: 'Armor (Made of stone)' });
      await armor.getByRole('button', { name: /Increase/ }).click();
      const saved = (await open9.saved()).data.arcanaMajor.find((e) => e.mysteryCreature).mysteryCreature;
      assert.deepEqual([saved.armor, saved.hp, saved.name], ['5', '24', 'The Mighty Servant']);
      assert.deepEqual([...all.errors, ...open9.errors], []);
    },

    async steading() {
      const p = await open('stonetop/theme.html?p=steading');
      const people = p.locator('[data-section=residents]');
      const add = async (title, name) => {
        await people.getByLabel(`New name: ${title}`).fill(name);
        await people
          .locator('form', { has: p.getByLabel(`New name: ${title}`) })
          .getByRole('button', { name: 'Add', exact: true })
          .click();
      };
      await people.locator('h3').first().waitFor();
      const titles = await people.locator('h3').allInnerTexts();
      await add(titles[0], 'Bryn');
      await people.getByLabel('Name', { exact: true }).press('End');
      await p.keyboard.type('ach');
      assert.equal(await people.getByLabel('Name', { exact: true }).inputValue(), 'Brynach', 'the field keeps the focus');
      await people.getByLabel('Occupation').fill('smith');
      await people.getByLabel('Add a trait of the book').selectOption({ index: 1 });
      await people.getByRole('button', { name: 'Add relationship' }).click();
      assert.ok(await people.getByRole('button', { name: /^Add relationship/ }).isDisabled(), 'fill the empty one first');
      const target = people.getByLabel('Linked to');
      assert.equal(await target.locator('option', { hasText: 'Brynach' }).count(), 0, 'nobody is linked to themselves');
      await people.getByLabel('Type').fill('rival');
      await target.selectOption('pc::x');
      await people.getByRole('button', { name: 'Done with Brynach' }).click();
      assert.match(await people.innerText(), /rival: Wynn/);
      await add(titles[1], 'Aled');
      await people.getByRole('button', { name: 'Done with Aled' }).click();
      let s = await p.saved('steading');
      assert.deepEqual(
        [s.residents[0].name, s.residents[0].occupation, s.residents[0].traits.length, s.residents[0].relationships[0].targetKind],
        ['Brynach', 'smith', 1, 'pc'],
      );
      await people.getByLabel('Only people linked to').selectOption({ index: 1 });
      assert.equal(await people.getByText('Aled', { exact: true }).count(), 0);
      await people.getByRole('button', { name: 'Clear filter' }).click();
      await people.locator('.item', { hasText: 'Aled' }).locator('label', { hasText: 'Dead' }).click();
      s = await p.saved('steading');
      assert.equal(s.neighbors[0].dead, true);
      // A link to a person who is gone: the list shows the placeholder, and the first person can be chosen
      const gone = await open('stonetop/theme.html?p=steading', {
        key: 'steading',
        store: {
          residents: [{ id: 'a', name: 'Bryn', relationships: [{ id: 'r', type: 'rival', targetId: 'gone', targetKind: 'neighbor' }] }],
        },
      });
      await gone.getByRole('button', { name: 'Edit Bryn' }).click();
      assert.equal(await gone.getByLabel('Linked to').inputValue(), '');
      await gone.getByLabel('Linked to').selectOption('pc::x');
      assert.equal((await gone.saved('steading')).residents[0].relationships[0].targetId, 'x');
      // The graph shows the link
      const map = p.locator('[data-section=relationships]');
      assert.match(await map.locator('svg.relationship-graph-svg').innerHTML(), /Brynach/);
      assert.deepEqual(p.errors, []);

      // Threats: groups, limits, an empty name is not saved, Undo of a removal
      const g = await open('stonetop/theme.html?p=gm');
      const threats = g.locator('[data-section=threats]');
      await threats.getByLabel('Name of the new threat').fill('The Hollow King');
      await threats.getByRole('button', { name: 'Add threat' }).click();
      await threats.getByRole('textbox', { name: /^Name/ }).first().fill('');
      await threats.getByText('Enter a name').first().waitFor();
      assert.equal((await g.saved('gm')).threatList[0].name, 'The Hollow King');
      await threats.getByRole('textbox', { name: /^Name/ }).first().fill('The Hollow Queen');
      for (let i = 0; i < 10; i++) await threats.getByRole('button', { name: 'Add portent' }).click();
      assert.ok(await threats.getByRole('button', { name: /^Add portent/ }).isDisabled());
      await threats.getByLabel('Text of portent 1', { exact: true }).fill('Crows gather');
      assert.match(await threats.innerText(), /Next: Crows gather/);
      await threats.getByRole('button', { name: 'Cross off The Hollow Queen' }).click();
      await threats.getByRole('heading', { name: 'Crossed off' }).waitFor();
      await threats.getByRole('button', { name: 'Remove The Hollow Queen' }).click();
      assert.equal((await g.saved('gm')).threatList.length, 0);
      await g.button('Undo').click();
      s = (await g.saved('gm')).threatList[0];
      assert.deepEqual([s.name, s.crossedOff, s.portents.length], ['The Hollow Queen', true, 10]);
      assert.deepEqual(g.errors, []);
    },

    async notes() {
      const one = await open('stonetop/theme.html?p=gm');
      const two = await open('stonetop/theme.html?p=gm', { context: one.context() });
      const text = (p) => p.locator('[data-section=notes]').getByRole('textbox', { name: 'Notes' });
      await text(one).click();
      await one.keyboard.type('The mill burns');
      await two.getByText('Someone is typing…').waitFor();
      assert.equal(await text(two).getAttribute('contenteditable'), 'false');
      await one.locator('h1').first().click(); // leaving the field saves, and keeps the lock
      await two.getByText('The mill burns').waitFor();
      await two.getByText('Someone is typing…').waitFor({ state: 'detached', timeout: 15000 });
      await text(two).click();
      await two.keyboard.press('End');
      await two.keyboard.type(' down');
      await one.getByText('Someone is typing…').waitFor();
      await two.close({ runBeforeUnload: false });
      // The notes of the steading and of a character are other notes
      const s = await open('stonetop/theme.html?p=steading', { context: one.context() });
      assert.equal(
        await text(s)
          .innerText()
          .then((t) => t.trim()),
        '',
      );
      assert.deepEqual([...one.errors, ...s.errors], []);
    },
    async dice() {
      // Corpseroll: the rolls of the table, and what Get better changed
      {
        const p = await open('mork-borg/theme.html');
        for (const name of ['Roll abilities and hit points', 'Roll your equipment', 'Begin'])
          await p.getByRole('button', { name, exact: true }).click();
        assert.equal(await p.locator('.table-rolls li').count(), 2);
        assert.match(await p.locator('.table-rolls').innerText(), /Unnamed · d6/);
        const before = await p.saved();
        await p.button('Get better').click();
        await p.button('Yes').click();
        await p.getByText(/^Max HP (stays \d|\d+ → )/).waitFor();
        const after = await p.saved();
        const text = await p.locator('[data-section=abilities]').innerText();
        assert.ok(text.includes(after.hpMax > before.hpMax ? `Max HP ${before.hpMax} → ${after.hpMax}` : `Max HP stays ${before.hpMax}`));
        assert.match(text, /in the debris/);
        assert.deepEqual(p.errors, []);
        if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: true });
      }

      // Corpseroll: one HTML, two shapes
      const long = await open('mork-borg/theme.html');
      const paged = await open('mork-borg/stepper.html');
      const html = async (p) => (await p.locator('main').innerHTML()).replace(/react-aria\d*-\w+/g, 'react-aria');
      assert.equal(await html(long), await html(paged), 'the HTML does not depend on the theme');
      assert.equal(await long.visible(), 4);
      assert.equal(await paged.visible(), 1);
      await paged.button('Next: Roll your flesh').click();
      await paged.locator('[data-section=flesh]:visible').waitFor();
      assert.equal(await paged.evaluate(() => document.activeElement.textContent), 'Roll your flesh');

      // The creator: two best, an off reason, a step that appears, finish
      assert.ok(await long.button(/Begin/).isDisabled());
      assert.match(await long.button(/Begin/).innerText(), /Roll abilities and hit points/);
      await long.locator('label', { hasText: 'Agility' }).click();
      await long.locator('label', { hasText: 'Presence' }).click();
      assert.ok(await long.getByRole('checkbox', { name: 'Strength' }).isDisabled(), 'two at most');
      await long.button(/^Roll abilities/).click();
      await long.button(/^Roll your equipment/).click();
      assert.equal(await long.visible(), 5);
      await long.getByRole('textbox', { name: 'Name' }).fill('Karg');
      await long.button('Begin').click();
      await long.locator('.sheet').waitFor();

      // Items: the row knows its item, remove takes the right one, undo puts it back
      const inv = long.getByRole('list', { name: 'Inventory' });
      const before = await inv.locator('.item__name').allInnerTexts();
      await long.getByLabel('New item').fill('Knife');
      await long.getByLabel('Note', { exact: true }).fill('d4');
      await long.getByLabel('Note', { exact: true }).press('Enter');
      const strike = (row) => row.getByRole('button', { name: 'Strike' }).count();
      assert.deepEqual(
        [await strike(inv.locator('.item').first()), await strike(inv.locator('.item').last())],
        [0, 1],
        'only a weapon strikes',
      );
      await long.button(`Remove ${before[1]}`).first().click();
      assert.deepEqual(await inv.locator('.item__name').allInnerTexts(), [before[0], ...before.slice(2), 'Knife']);
      await long.button('Undo').click();
      assert.deepEqual(await inv.locator('.item__name').allInnerTexts(), [...before, 'Knife']);

      // Damage, rest, the reason on a button, a field with the limit of the schema
      await long.getByLabel('Damage', { exact: true }).fill('99');
      await long.button('Take damage').click();
      assert.match(await long.result(), /Took damage/);
      assert.match(await long.locator('.error-note').first().innerText(), /Dead/);
      assert.match(await long.button(/Breather/).innerText(), /Already dead/);
      await long.locator('.counter--omens').getByRole('button', { name: 'Increase Omens' }).click();
      assert.ok(await long.button(/^Regain/).isDisabled());
      await long.getByRole('textbox', { name: 'Notes' }).fill('Doomed');
      let s = await long.saved();
      assert.equal(s.name, 'Karg');
      assert.equal(s.notes, 'Doomed');
      assert.ok(s.hp < 0 && s.created && s.omens > 0);
      await long.evaluate(() =>
        sessionStorage.setItem('c', JSON.stringify({ ...JSON.parse(sessionStorage.getItem('c')), food: 99, hp: 5, hpMax: 9 })),
      );
      await long.reload();
      await long.locator('.sheet').waitFor();
      assert.ok(await long.button('Increase Days of food').isDisabled(), 'the schema gives the limit 99');
      // One door for changes: past a limit, nothing is saved and the page says so
      await long.evaluate(() => {
        const c = JSON.parse(sessionStorage.getItem('c'));
        sessionStorage.setItem('full', sessionStorage.getItem('c'));
        sessionStorage.setItem('c', JSON.stringify({ ...c, items: Array.from({ length: 60 }, () => ({ name: 'Donkey', note: '' })) }));
      });
      await long.reload();
      await long.getByLabel('New item').fill('One more');
      await long.getByLabel('Note', { exact: true }).press('Enter');
      assert.ok(await long.getByText('past a limit').isVisible());
      assert.equal((await long.saved()).items.length, 60);
      await long.button('Get better').click();
      await long.button('Yes').click();
      assert.match(await long.result(), /Getting better/);
      for (const [i, field] of ['HP', 'Omens', 'Days of food'].entries()) {
        const c = long.getByRole('group', { name: field, exact: true });
        const n = Number(await c.locator('output').innerText());
        await c.getByRole('button', { name: `Decrease ${field}` }).click();
        assert.equal(await c.locator('output').innerText(), String(n - 1), field);
        assert.equal((await long.saved())[['hp', 'omens', 'food'][i]], n - 1);
      }
      // The slot of each item, and the mark over Strength + 8 (p. 28). A donkey and a sack take no slot
      const change = async (next) => {
        await long.waitForTimeout(900); // the last save is done
        await long.evaluate((v) => sessionStorage.setItem('c', JSON.stringify({ ...JSON.parse(sessionStorage.getItem('c')), ...v })), next);
        await long.reload();
        await long.locator('.section').first().waitFor();
      };
      const things = ['Donkey', 'Knife', 'Rope', 'Torch', 'Crowbar', 'Mirror', 'Chain'].map((name) => ({ name, note: '' }));
      const scores = { str: -3, agi: 1, pre: 0, tou: 0 };
      const lines = () => inv.locator('.item .hint').allInnerTexts();
      await change({ abilities: scores, armor: 2, armorTier: 2, items: things });
      assert.deepEqual(await lines(), ['not carried', 'slot 1', 'slot 2', 'slot 3', 'slot 4', 'slot 5', 'slot 6 · over the free load']);
      const abilities = await long.getByRole('combobox', { name: 'Ability' }).locator('option').allInnerTexts();
      assert.deepEqual([abilities.includes('Strength −3'), abilities.includes('Agility +1')], [true, true], abilities.join());
      await long.screenshot({ path: `${dist}/corpseroll.png`, fullPage: true });
      await change({ created: false, items: [{ name: 'Sack', note: '' }, ...things] });
      assert.deepEqual((await lines()).slice(0, 3), ['adds room for 10', 'not carried', 'slot 1']);
      await long.getByText(/\(−d\d+ damage\)/).waitFor();
      assert.deepEqual([...long.errors, ...paged.errors], []);

      // Flatline: grouped tabs on a phone, all panels on a wide screen, the dial, a logged Wound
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
        stress: 18,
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
      const wide = await open('mothership/tabs.html', { store: crew });
      assert.equal(await wide.visible(), 8);
      const phone = await open('mothership/tabs.html', { store: crew, width: 400 });
      assert.deepEqual(await phone.getByRole('navigation').getByRole('button').allInnerTexts(), ['1 Sheet', '2 Skills', '3 Kit', '4 Log']);
      assert.equal(await phone.visible(), 4, 'vitals, stats, saves, body');
      await phone.button(/combat/).click();
      assert.match(await phone.result(), /COMBAT/);
      await phone.button('Increase Wounds').click();
      assert.match(await phone.result(), /WOUND TAKEN. 1/);
      await phone.button('Decrease Wounds').click();
      assert.match(await phone.result(), /WOUND TAKEN. 1/, 'a plain change does not log');
      while (await phone.button('Increase Stress').isEnabled()) await phone.button('Increase Stress').click(); // a failed check adds 1
      assert.ok(await phone.button('Increase Stress').isDisabled());
      assert.equal(await phone.locator('.dial__tick[data-on]').count(), 21);
      await phone.button('Panic check').click();
      assert.match(await phone.result(), /PANIC CHECK/);
      await phone.button(/Kit/).click();
      await phone.locator('[data-section=kit]:visible').waitFor(); // the router draws the open section a moment later
      assert.equal(await phone.visible(), 2);
      await phone.button(/Stimpak/).click();
      assert.match(await phone.result(), /STIMPAK/);
      await phone.button('Edit character').click();
      assert.ok(await phone.getByRole('textbox', { name: 'Pronouns' }).isVisible());
      await phone.button('Finish character').click();
      await phone.screenshot({ path: `${dist}/flatline-400.png`, fullPage: true });
      await wide.screenshot({ path: `${dist}/flatline-1280.png`, fullPage: true });
      const ship = await open('mothership/tabs.html?p=s&s=0');
      await ship.getByLabel('Captain').fill('Ripley');
      await ship.button('Increase Battle base').click();
      s = await ship.saved('s');
      assert.equal(s.captain, 'Ripley');
      assert.ok(s.make && s.battleBase > 0, 'made from the first book ship');
      assert.match(await ship.evaluate(() => document.body.dataset.starts), /^Blank manifest\|/);
      assert.deepEqual([...wide.errors, ...phone.errors, ...ship.errors], []);

      // Flatline: the creator from the first roll to the sheet, by keyboard where nothing is picked yet
      {
        const p = await open('mothership/stepper.html');
        const press = (name) => p.getByRole('button', { name, exact: true }).click();
        const step = (name) => p.getByRole('navigation').getByRole('button', { name }).click();
        const facts = (id) => p.locator(`[data-section=${id}] .facts`).innerText();
        assert.ok(await p.button(/^Finish character/).isDisabled());
        await press('Roll Stats and Saves');
        assert.doesNotMatch(await facts('rolls'), /--/);
        await step(/Class/);
        await press('Roll Health');
        await press('Roll Health again');
        await p.getByRole('button', { name: 'Roll Health again' }).focus();
        await p.keyboard.press('Tab');
        await p.keyboard.press('Space');
        assert.ok(await p.getByRole('radio', { name: /Marine/ }).isChecked(), 'the keyboard reaches a group with no pick');
        await p.locator('label', { hasText: 'Android' }).click();
        assert.match(await p.locator('.finish').innerText(), /Select the Stat that your class changes/);
        const speed = Number((await facts('so-far')).match(/speed\s+(\d+)/i)[1]);
        await p.locator('[data-section=stat] label', { hasText: 'speed' }).click();
        assert.match(await facts('so-far'), new RegExp(`speed\\s+${speed - 10}\\b`, 'i'));
        await step(/Skills/);
        await p.locator('[data-section=skills] label', { hasText: '2 TRAINED' }).click();
        await p.getByText('Left to pick: 2 Trained, 0 Expert, 0 Master').waitFor();
        assert.equal(await p.getByRole('checkbox', { name: 'Linguistics', exact: true }).count(), 0, 'a skill of the class is not a pick');
        await p.locator('label', { hasText: /^Zoology/ }).click();
        await p.locator('label', { hasText: /^Botany/ }).click();
        assert.ok(await p.getByRole('checkbox', { name: 'Art', exact: true }).isDisabled(), 'nothing left to pick');
        await p.locator('[data-section=skills] label', { hasText: '1 EXPERT' }).click();
        await p.getByText('Left to pick: 0 Trained, 1 Expert, 0 Master').waitFor();
        await p.locator('label', { hasText: /^Hacking/ }).click();
        await step(/Gear/);
        await press('Roll Loadout');
        await press('Roll Trinket, Patch, Credits');
        const before = await p.saved();
        await press('Reroll credits');
        const after = await p.saved();
        assert.deepEqual({ ...after, credits: 0 }, { ...before, credits: 0 }, 'one reroll changes one value');
        assert.ok(after.gear.length && after.credits >= 20);
        await step(/Identity/);
        assert.match(await p.locator('.finish').innerText(), /Enter a name$/);
        await p.getByLabel('Name', { exact: true }).fill('Bishop');
        await p.screenshot({ path: `${dist}/flatline-creator.png`, fullPage: true });
        await press('Finish character');
        await p.locator('.sheet').waitFor();
        const made = await p.saved();
        assert.deepEqual([made.created, made.skills, made.pick, made.health], [true, ['Hacking'], 'speed', made.healthMax]);
        assert.deepEqual(p.errors, []);
      }

      // Flatline: the terminal runs the rules of the buttons
      {
        const p = await open('mothership/long.html', { store: crew });
        const type = async (text) => {
          await p.getByLabel('CREW@FLATLINE:~$').fill(text);
          await p.keyboard.press('Enter');
        };
        const log = p.getByRole('list', { name: 'Crew roll log' });
        assert.match(await log.innerText(), /Grin · d20 14[^]*UNNAMED · 4 = 4|UNNAMED · 4 = 4[^]*Grin · d20 14[^]*BIOMONITOR ONLINE/);
        await type('hp 9');
        assert.match(await p.result(), /^9 HEALTH: HEALTH SET TO 9/, 'a typed plain change is logged');
        await type('hp 9');
        assert.match(await p.result(), /^HEALTH: HEALTH SET TO 9/, 'no change is not logged');
        await type('min +1');
        await p.getByText('Minimum Stress 3.').waitFor();
        await type('add flare gun');
        await type('add stimpak 2');
        await type('nonsense');
        assert.match(await p.result(), /^ERROR: UNKNOWN COMMAND: NONSENSE/);
        const c = await p.saved();
        assert.deepEqual([c.health, c.minStress, c.gear.at(-1), c.stimpaks], [9, 3, 'flare gun', 3]);
        await type('injury gore');
        assert.equal((await p.saved()).injuries.length, 1);
        await type('clear');
        assert.match(await log.innerText(), /^>\s*LOG CLEARED\.$/);
        await type('help');
        await p.getByRole('dialog', { name: 'Terminal commands' }).getByText('DAMAGE <WEAPON>').waitFor();
        await p.button('Close').click();
        assert.deepEqual(p.errors, []);
      }

      // Flatline: every section of the ship
      {
        const p = await open('mothership/long.html?p=s&s=0');
        const section = (id) => p.locator(`[data-section=${id}]`);
        const press = (name) => p.getByRole('button', { name, exact: true }).click();
        assert.match(await section('manifest').innerText(), /J1C-I\b/);
        await press('Mount');
        await press('Mount');
        assert.match(await section('weapons').innerText(), /No free Hardpoint/);
        await p.button('Remove Autocannon').first().click();
        await press('Undo');
        assert.equal(await section('weapons').locator('.item').count(), 2);
        const before = await p.saved('s');
        await p.getByLabel('Upgrade to install').selectOption('Enhanced A.I.');
        await press('Install');
        const fitted = await p.saved('s');
        assert.deepEqual([fitted.systems, fitted.upgrades], [before.systems + 15, ['Enhanced A.I.']]);
        await p.button('Remove Enhanced A.I.').click();
        assert.deepEqual(await p.saved('s'), before, 'an upgrade takes its effect with it');
        await press('Undo');
        assert.deepEqual(await p.saved('s'), fitted, 'Undo installs it again');
        await press('Roll starting repairs');
        await p.button(/^Roll starting repairs The ship has repairs/).waitFor();
        assert.match(await p.result(), /STARTING REPAIRS: \d MAINTENANCE/);
        await p.getByLabel('Cargo', { exact: true }).and(p.getByRole('textbox')).fill(' Ore ');
        await p.keyboard.press('Enter');
        await press('Increase Maximum Hull');
        await press('Increase Hull');
        await press('Decrease Maximum Hull');
        for (let i = 0; i < 5; i++) await press('Increase Crew');
        for (let i = 0; i < 5; i++) await press('Decrease Crew Capacity');
        let s = await p.saved('s');
        assert.deepEqual([s.cargo, s.hull, s.crew, s.crewMax], [['Ore'], 0, 3, 3], 'a lower maximum takes the value down');
        for (let i = 0; i < 5; i++) await press('Increase Incoming MDMG');
        await press('Take hit');
        assert.match(await p.result(), /HIT FOR 6 MDMG\.[^]*LIFE SUPPORT OFFLINE/);
        assert.match(await section('weapons').innerText(), /Weapons offline/);
        assert.equal(await section('megadamage').locator('.facts').first().locator('dt').count(), 6);
        await press('Life support restored');
        await p.getByLabel('CREW@FLATLINE:~$').fill('mdmg 0');
        await p.keyboard.press('Enter');
        await p.getByText('00 All systems normal.').waitFor();
        s = await p.saved('s');
        assert.deepEqual([s.megadamage, s.oxygen], [0, -1]);
        await p.screenshot({ path: `${dist}/flatline-ship.png`, fullPage: true });
        assert.deepEqual(p.errors, []);
      }
    },
    async hearthfire() {
      let s;
      // Hearthfire: own sections by playbook, nested uses, a lock reason, a roll, one letter in a note
      const fox = await open('stonetop/theme.html', {
        store: {
          id: 'x',
          name: 'Wynn',
          playbook: 'fox',
          level: 1,
          data: { statDex: '2', statXp: '9', statLevel: '1', typeMoves: { 'fox-skill-at-arms': true } },
        },
      });
      await fox.locator('.move').first().waitFor();
      assert.ok(await fox.locator('[data-section=foxTallTales]').isVisible());
      assert.equal(await fox.locator('[data-section=judgeChronicle]').count(), 0);
      const move = (name) => fox.locator('.move', { has: fox.getByRole('checkbox', { name }) });
      assert.match(await move(/^Ambush/).innerText(), /Conflicts with/);
      const wrist = move(/^All In The Wrist/);
      assert.equal(await wrist.locator('.counter').count(), 0);
      await wrist.locator('.choice').click();
      await wrist.getByRole('button', { name: 'Increase out' }).click();
      await fox.locator('.move').getByRole('button', { name: 'Roll +DEX' }).first().click();
      assert.match(await fox.result(), /DEX/);
      // The follow-up stays in the move: the same dice again, then the XP
      const total = Number(await fox.locator('.result__total').innerText());
      await fox.button('Burn Brightly (+1)').click();
      assert.equal(Number(await fox.locator('.result__total').innerText()), total + 1);
      await fox.getByLabel('Read the dice').selectOption('adv');
      assert.equal(await fox.button(/Burn/).count(), 0, 'once for each roll');
      s = await fox.saved();
      assert.equal(s.data.statXp, '7');
      assert.deepEqual(
        [s.data.typeMoves['fox-all-in-the-wrist'], s.data.typeMoveUses2['fox-all-in-the-wrist'], s.data.statDex],
        [true, 1, '2'],
      );
      const dex = fox.getByRole('combobox', { name: 'Dexterity' });
      assert.equal(await dex.locator('option', { hasText: '+3' }).count(), 0, '+3 needs Superior Stat');
      await dex.selectOption('1');
      assert.equal((await fox.saved()).data.statDex, '1');
      // A marked debility and an advantage cancel: two dice count, not three
      const weak = await open('stonetop/theme.html', {
        store: {
          id: 'x',
          name: 'W',
          playbook: 'fox',
          level: 1,
          data: { statDex: '2', debilityWeakened: true, typeMoves: { 'fox-skill-at-arms': true } },
        },
      });
      await weak.locator('.move').getByRole('button', { name: 'Roll +DEX' }).first().click();
      const diceOf = async () => (await weak.locator('.result__text').innerText()).match(/: ([\d, ]+)/)[1].split(',').length;
      assert.equal(await diceOf(), 3);
      await weak.getByLabel('Read the dice').selectOption('adv');
      assert.equal(await diceOf(), 2);

      const judge = await open('stonetop/theme.html?p=c&s=judge');
      await judge.locator('[data-section=judgeChronicle] .choice').first().waitFor();
      assert.equal(await judge.locator('[data-section=foxTallTales]').count(), 0);
      assert.doesNotMatch(await judge.evaluate(() => document.body.dataset.starts), /The Fox/, 'a taken playbook is not offered');
      assert.deepEqual(fox.errors, []);
      // An older roll can be read again after another one
      const others = fox.locator('.move:not(:has(select))').getByRole('button', { name: /^Roll/ });
      if (!(await others.count()))
        for (const box of await fox.locator('.move label:not(:has(input:disabled))').all()) {
          if (await others.count()) break;
          if (!(await box.locator('input').isChecked())) await box.click();
        }
      await others.first().click();
      const newer = await fox.result();
      const older = fox.locator('.move', { has: fox.getByRole('checkbox', { name: /^Skill at Arms/i }) });
      await older.getByLabel('Read the dice').selectOption('dis');
      assert.notEqual((await fox.result()).split(':')[0].replace(/^\d+\s*/, ''), newer.split(':')[0].replace(/^\d+\s*/, ''));

      // The crew: numbers as text, the limit of a move that is picked, a granted tag, supplies from the steading
      const crewStore = {
        c: {
          id: 'x',
          name: 'M',
          playbook: 'marshal',
          level: 1,
          data: {
            typeMoves: { 'marshal-veteran-crew': true },
            typeMoveCheckList: { 'marshal-veteran-crew': { 'marshal-vc-hp': true } },
            playbookFeatures: { crewHp: '6' },
          },
        },
      };
      const m = await open('stonetop/theme.html?p=c&s=marshal', { store: crewStore.c });
      const squad = m.locator('[data-section=crew]');
      await squad.locator('.counter', { hasText: 'HP' }).getByRole('button', { name: 'Increase HP' }).click();
      await squad.locator('label', { hasText: 'archers' }).click();
      await squad.locator('label', { hasText: 'brave' }).click();
      assert.ok(await squad.getByRole('checkbox', { name: 'cunning' }).isDisabled(), 'two tags');
      await squad.getByRole('textbox', { name: 'Own item 1' }).fill('Rope');
      await squad.locator('label', { hasText: 'Supplies' }).first().click();
      assert.match(
        await squad.locator('.counter', { hasText: 'individual 1' }).getAttribute('style'),
        /--max: 5/,
        'four and the prosperity',
      );
      await squad.locator('label', { hasText: 'Custom…' }).first().click();
      await squad.getByRole('textbox', { name: 'Own instinct' }).fill('To sing');
      s = (await m.saved()).data.playbookFeatures;
      assert.deepEqual(
        [s.crewHp, s.crewTags, s.crewCustomItems[0], s.crewInstinctCustom],
        ['7', { archers: true, brave: true }, { text: 'Rope', checked: true }, 'To sing'],
      );
      assert.deepEqual(m.errors, []);

      // Two takes of one move are two boxes (one bit each), as stored today
      const taker = await open('stonetop/theme.html?p=c&s=ranger', {
        store: {
          id: 'x',
          name: 'R',
          playbook: 'ranger',
          level: 9,
          data: { typeMoves: { 'ranger-magnificent-specimen': true }, typeMoveTakes: {} },
        },
      });
      const boxes = taker.getByRole('checkbox', { name: /^Take/ });
      await taker.locator('.move').first().waitFor();
      console.log('take boxes', await boxes.count());
      if (await boxes.count()) {
        await taker.locator('label', { hasText: /^Take/ }).last().click();
        s = await taker.saved();
        console.log('takes', JSON.stringify(s.data.typeMoveTakes));
      }

      // Hearthfire: the sheet of each playbook. A new character starts with full HP and empty stats
      {
        const p = await open('stonetop/theme.html?p=c&s=blessed');
        const at = (id) => p.locator(`[data-section=${id}]`);
        const pick = (id, text) => at(id).locator('label', { hasText: text }).first().click();
        const data = async () => (await p.saved()).data;
        assert.equal(await at('initiates').count(), 0);
        await pick('background', /^Initiate/);
        await at('initiates').waitFor();
        await pick('background', 'Seren');
        await at('initiates').locator('label', { hasText: 'Own pronoun' }).click();
        await at('initiates').getByRole('textbox', { name: 'Own pronoun' }).fill('xe');
        await at('initiates').locator('label', { hasText: 'winter' }).click();
        await at('initiates').getByRole('button', { name: 'Decrease HP' }).click();
        s = await data();
        assert.deepEqual([s.statHp, s.statLevel, s.statStr], ['18', '1', undefined]);
        assert.deepEqual([s.background, s.backgroundChoices], ['initiate', ['seren']]);
        const f = s.playbookFeatures;
        assert.deepEqual(
          [f.initiatePicks.seren, f.initiateRites.seren, f.initiateHp.seren],
          [{ pronoun: '___', pronoun_text: 'xe' }, 'winter', '2'],
        );
        // A new background clears the choices, and Undo brings both back
        await pick('background', /^Vessel/);
        assert.deepEqual((await data()).backgroundChoices, []);
        await p.button('Undo').click();
        s = await data();
        assert.deepEqual([s.background, s.backgroundChoices], ['initiate', ['seren']]);
        // Two possessions at most. The dogs open the Followers insert
        await pick('possessions', 'Mastiffs');
        await pick('possessions', 'Apiary');
        assert.ok(
          await at('possessions')
            .getByRole('checkbox', { name: /^Goat herd/ })
            .isDisabled(),
        );
        await at('followers').getByRole('button', { name: 'Add Follower' }).click();
        await at('followers').getByRole('textbox', { name: 'Name' }).pressSequentially('Rex');
        await at('followers').getByRole('textbox', { name: 'Gear 4' }).fill('Tent');
        s = await data();
        assert.deepEqual([s.inserts, s.playbookFeatures.followers.length], [['Followers'], 1], 'one follower for one press');
        assert.deepEqual(
          [s.playbookFeatures.followers[0].name, s.playbookFeatures.followers[0].gear[3]],
          ['Rex', { checked: false, text: 'Tent', weight: 2 }],
        );
        // An insert replaces the instinct of the playbook
        await p.button('Add Revenant').click();
        const undead = at('revenant');
        assert.ok(await undead.getByRole('checkbox', { name: /^Insatiable/i }).isDisabled(), 'Strange Appetites opens it');
        await undead.locator('label', { hasText: 'OBSESSION' }).click();
        assert.match(await at('instinct').innerText(), /Replaced by your Revenant instinct/);
        assert.ok(await at('instinct').getByRole('radio').first().isDisabled());
        await undead.locator('label', { hasText: /^STRANGE APPETITES/ }).click();
        await undead.locator('label', { hasText: 'brains' }).click();
        await undead.locator('label', { hasText: 'eyes' }).click();
        s = (await data()).playbookFeatures.revenantConsequences;
        assert.deepEqual(s, { 'strange-appetites': true, 'appetite:eyes': true });
        // The remove of Followers takes their data
        await p.button('Remove Followers').click();
        await p.getByText('permanently lost').waitFor();
        await p.button('Yes').click();
        s = await data();
        assert.deepEqual([s.inserts, 'followers' in s.playbookFeatures], [['Revenant'], false]);
        await p.button('Remove Revenant').click();
        await p.button('Yes').click();
        assert.ok(await at('instinct').getByRole('radio').first().isEnabled(), 'the playbook has its instinct again');
        assert.deepEqual(p.errors, []);
      }
      {
        const p = await open('stonetop/theme.html?p=c&s=ranger');
        const at = (id) => p.locator(`[data-section=${id}]`);
        // The load: uses of supplies follow the prosperity, and a small item that is put back starts again
        const load = at('load');
        await load.locator('label', { hasText: 'Supplies' }).first().click();
        assert.match(
          await load
            .locator('.counter', { hasText: /supplies/i })
            .first()
            .getAttribute('style'),
          /--max: 5/,
        );
        assert.match(await load.innerText(), /light load/);
        await p.button('Add possession').click();
        await load.getByRole('textbox', { name: 'What it is' }).pressSequentially('Rope');
        await load.locator('label', { hasText: 'Carried' }).click();
        await load.getByRole('combobox', { name: 'Weight' }).selectOption('2');
        const small = at('small');
        const item = small.locator('label:has(input[type=checkbox])').first();
        await item.click();
        s = (await p.saved()).data;
        assert.deepEqual(s.inventoryPossessions, [{ checked: true, text: 'Rope', weight: 2 }]);
        const id = Object.keys(s.inventorySmallChecked)[0];
        await small.getByRole('button', { name: /^Increase .*how many/ }).click();
        assert.equal((await p.saved()).data.inventorySmallCounts[id], 2);
        await item.click();
        s = (await p.saved()).data;
        assert.deepEqual([s.inventorySmallChecked[id], s.inventorySmallCounts[id]], [false, 1]);
        // The companion: a type brings its numbers
        const beast = at('companion');
        await beast.getByRole('radio').first().waitFor();
        await beast.locator('label:has(input[type=radio])').first().click();
        await beast.getByRole('textbox', { name: 'Own option: what it is' }).fill('sings');
        await beast.locator('label', { hasText: 'Own option' }).last().waitFor();
        await beast.locator('label:has(input[type=checkbox])', { hasText: 'Own option' }).click();
        s = (await p.saved()).data.playbookFeatures;
        assert.ok(s.animalType && s.animalHp && s.animalDamage);
        assert.deepEqual([s.animalTypeCustom[s.animalType], s.animalTypeCustomChecked[s.animalType]], ['sings', true]);
        assert.deepEqual(p.errors, []);
      }
      // Older data: an empty HP box is the maximum, and followers have no ID
      {
        const old = { statHp: '', inserts: ['Followers'], playbookFeatures: { followers: [{ name: 'A' }, { name: 'B' }] } };
        const p = await open('stonetop/theme.html?p=c&s=fox', { store: { id: 'x', name: 'O', playbook: 'fox', level: 1, data: old } });
        assert.doesNotMatch(await p.locator('[data-section=stats] .counter', { hasText: 'HP' }).innerText(), /[^\d]0[^\d]/);
        await p.locator('[data-section=followers]').getByRole('textbox', { name: 'Name' }).last().fill('C');
        s = (await p.saved()).data.playbookFeatures.followers;
        assert.deepEqual([s[0].name, s[1].name], ['A', 'C']);
        assert.deepEqual(p.errors, []);
      }
      // A consequence of a major arcanum replaces the instinct
      {
        const orb = { arcanaMajor: [{ id: 'staff-of-the-lidless-orb', consequencesMarked: { 'orb-beauty-a': true } }] };
        const p = await open('stonetop/theme.html?p=c&s=fox', { store: { id: 'x', name: 'O', playbook: 'fox', level: 1, data: orb } });
        const instinct = p.locator('[data-section=instinct]');
        await instinct.getByText('Replaced: Disgust').waitFor();
        assert.ok(await instinct.getByRole('radio').first().isDisabled());
        assert.deepEqual(p.errors, []);
      }
      // Hearthfire: the steading. A removed item of the book stays removed, and Undo brings it back
      {
        const p = await open('stonetop/theme.html?p=steading');
        const at = (id) => p.locator(`[data-section=${id}]`);
        await p.button('Remove Distilling (whisky)').click();
        assert.deepEqual((await p.saved('steading')).removedFixedItems, ['Distilling (whisky)']);
        await p.button('Undo').click();
        assert.deepEqual((await p.saved('steading')).removedFixedItems, []);
        await p.button('Add resource').click();
        await at('resources').getByRole('textbox', { name: 'What it is' }).pressSequentially('Salt');
        await at('improvements').locator('label', { hasText: 'Palisade: done' }).click();
        assert.match(await at('fortifications').innerText(), /Palisade/);
        await at('improvements').locator('label', { hasText: 'Stone Wall: done' }).click();
        assert.doesNotMatch(await at('fortifications').innerText(), /Palisade/);
        await at('improvements').locator('label', { hasText: 'Herd of Horses: done' }).click();
        assert.match(await at('assets').innerText(), /A herd of horses/);
        await p.button('Add place').click();
        await at('places').getByRole('textbox', { name: 'Name' }).last().pressSequentially('Mill');
        await at('places').getByRole('textbox', { name: 'Tags' }).last().pressSequentially('wet, old mill');
        // A row that moves up keeps its own tags
        await p.button('Remove Place 1').click();
        assert.equal(await at('places').getByRole('textbox', { name: 'Tags' }).last().inputValue(), 'wet, old mill');
        await p.button('Undo').last().click();
        await p.button('Increase Surplus').click();
        s = await p.saved('steading');
        assert.deepEqual([s.resources, s.surplus, s.places.length], [['Salt'], 2, 7]);
        assert.deepEqual([s.places[6].name, s.places[6].tags], ['Mill', ['wet', 'old mill']]);
        await p.button('Add improvement').click();
        await at('more-improvements').getByRole('textbox', { name: 'Title' }).fill('Bath house');
        await at('more-improvements').locator('label', { hasText: 'Completed' }).click();
        await at('more-improvements').locator('label', { hasText: 'Resource' }).click();
        await at('resources').getByText('Bath house').waitFor();
        // Two improvements with one title are one resource, and one Remove takes it away
        await p.button('Add improvement').click();
        await at('more-improvements').getByRole('textbox', { name: 'Title' }).last().fill('Bath house');
        await at('more-improvements').locator('label', { hasText: 'Completed' }).last().click();
        await at('more-improvements').locator('label', { hasText: 'Resource' }).last().click();
        await p.button('Remove Bath house').click();
        assert.equal(await at('resources').getByText('Bath house').count(), 0);
        assert.deepEqual(p.errors, []);
      }
      // Hearthfire: the GM page and the panels
      {
        const p = await open('stonetop/theme.html?p=gm');
        await p.getByRole('textbox', { name: 'Questions' }).fill('Who?');
        await p.getByRole('textbox', { name: 'Veiled content' }).fill('Gore');
        s = await p.saved('gm');
        assert.deepEqual([s.iWonder, s.content], ['Who?', { veiled: 'Gore' }]);
        const search = p.locator('[data-section=search]');
        await search.getByRole('searchbox').fill('ambush');
        await search.getByText('1 move found.').waitFor();
        await search.getByRole('searchbox').fill('zzz');
        await search.getByText('No moves match "zzz".').waitFor();
        assert.deepEqual(p.errors, []);
        const q = await open('stonetop/theme.html?panels');
        assert.ok(await q.button('Move Wynn up').isDisabled());
        await q.button('Move Wynn down').click();
        await q.getByText('Wynn moved to position 2 of 3.').waitFor();
        await q.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
        await q.locator('.result', { hasText: 'Backup:' }).waitFor();
        assert.equal(await q.button('Restore this backup').count(), 0);
      }
    },
    async knave() {
      // Glyph Quest: the creator. One tab of the stepper holds several sections
      {
        const p = await open('knave/stepper.html');
        const press = (name) => p.getByRole('button', { name, exact: true }).click();
        const tick = (name) => p.locator('label.choice', { hasText: name }).click();
        const step = (name) => p.getByRole('navigation').getByRole('button', { name });
        const next = (name) => press(`Next: ${name}`);
        assert.equal(await p.visible(), 2, 'the abilities and the summary');
        await step(/Gear complete/).waitFor();
        await step(/Abilities has open items/).waitFor();
        assert.ok(await p.button(/^Open sheet/).isDisabled());
        for (let i = 0; i < 2; i++) await press('Increase STR strength');
        await press('Increase CON constitution');
        assert.ok(await p.button('Increase DEX dexterity').isDisabled(), 'three points at most');
        assert.equal(await p.getByRole('status').filter({ hasText: 'All points placed.' }).count(), 1, 'a screen reader says it');
        await press('Clear');
        await p.evaluate(() => ((window.random = Math.random), (Math.random = () => 0))); // each die gives 1
        await press('Roll 3d6');
        assert.deepEqual((await p.saved()).abilities.str, 3, 'the value saved is the value rolled');
        await p.evaluate(() => (Math.random = window.random));
        await press('Clear');
        for (let i = 0; i < 2; i++) await press('Increase STR strength');
        await press('Increase CON constitution');
        await press('Roll hit points');
        await step(/Abilities complete/).waitFor();

        await next('Careers');
        const second = p.getByLabel('Career 2', { exact: true });
        assert.ok(await second.isDisabled(), 'the first career comes first');
        assert.ok(await p.button(/^Roll career 2/).isDisabled());
        await p.getByLabel('Career 1', { exact: true }).selectOption('acolyte');
        assert.ok(await second.locator('option', { hasText: /^acolyte$/ }).isDisabled());
        await second.selectOption('acrobat');
        await p.getByLabel('Career 1', { exact: true }).selectOption('actor');
        let c = await p.saved();
        assert.deepEqual(
          c.items.map((i) => i.name),
          ['flash powder', 'balls', 'lamp oil', 'wig', 'makeup', 'costume'],
          'a new career swaps its items',
        );
        await p.getByLabel('Career 1', { exact: true }).selectOption('acolyte');
        await press('Roll career 2');
        assert.equal((await p.saved()).careers.length, 2);
        await second.selectOption('acrobat');

        await next('Gear');
        const slots = p.locator('[data-section=gear]').getByText(/^Slots:/);
        await tick('Helmet');
        await press('Roll coins');
        assert.match(await slots.innerText(), /Slots: 7 of 11/);
        const censer = p.getByRole('checkbox', { name: 'censer' });
        assert.ok(await censer.isChecked(), 'the items of a career are packed');
        const two = p.button(/^Add two-handed weapon/);
        await two.click();
        await two.click();
        assert.match(await slots.innerText(), /11 of 11/);
        assert.ok(await p.button(/^Add one-handed weapon/).isDisabled());
        assert.ok(await p.getByRole('checkbox', { name: 'Shield' }).isDisabled());
        assert.ok(await p.getByRole('checkbox', { name: 'Helmet' }).isEnabled(), 'what is carried can be left');
        await p.getByLabel('New item').fill('idol');
        assert.ok(await p.button(/^Add item/).isDisabled());
        await tick('candlestick');
        await p.button(/^Add item/).click();
        assert.ok(await p.getByRole('checkbox', { name: 'candlestick' }).isDisabled());
        await p.button('Remove idol').click();
        await tick('candlestick');
        await p
          .button(/^Remove Two-handed/)
          .first()
          .click();
        const draw = p.button(/^Draw a random spell book/);
        assert.ok(await draw.isDisabled(), 'INT 0, so no spell book');
        assert.match(await draw.innerText(), /One for each point of INT/);

        await next('Details');
        assert.match(await p.locator('.finish').innerText(), /Name your character$/);
        await p.getByLabel('Name', { exact: true }).fill('Wren');
        await p.getByLabel('Description').fill('Tall and grim');
        await press('Open sheet');
        await p.locator('.sheet').waitFor();
        assert.equal((await p.saved()).created, true);
        assert.deepEqual(p.errors, []);
      }

      // Glyph Quest: the sheet. Each roll of a rule is made once
      {
        const made = {
          ...{ version: 1, created: true, name: 'Wren', description: 'Tall', careers: ['acolyte', 'acrobat'], level: 1, xp: 0 },
          abilities: { str: 2, dex: 0, con: 1, int: 0, wis: 0, cha: 0 },
          ...{ hp: 4, hpMax: 4, wounds: 0, coins: 40, notes: '' },
          items: [
            { name: 'candlestick', slots: 1, armor: false },
            { name: 'Helmet', slots: 1, armor: true },
          ],
        };
        const p = await open('knave/theme.html', { store: made });
        const press = (name) => p.getByRole('button', { name, exact: true }).click();
        const text = (id) => p.locator(`[data-section=${id}]`).innerText();
        assert.match(await text('vitals'), /Armor Class\s*12[^]*Slots used\s*2 of 11/i);
        assert.match(await text('character'), /1 Wretch[^]*acolyte, acrobat[^]*Tall/);
        await press('Roll d20');
        assert.match(await p.result(), /Check \(STR\): d20 \d+ \+ 2 STR = \d+ against 16/);
        await p.getByLabel('Roll type').selectOption('attack');
        await p.getByLabel('Advantage').selectOption('-5');
        await p.getByLabel('Ability').selectOption('none');
        await press('Roll d20');
        assert.match(await p.result(), /Attack: d20 \d+ − 5 disadvantage = -?\d+ against 12/);
        await p.getByLabel('Dice', { exact: true }).fill('2d6+1');
        await press('Roll dice');
        assert.match(await p.result(), /2d6\+1: /);
        await p.getByLabel('Dice', { exact: true }).fill('nope');
        await press('Roll dice');
        assert.match(await p.result(), /^Dice: /);
        assert.equal(await p.locator('.result__total').count(), 0, 'an error is not logged');

        await press('Decrease HP');
        await press('Rest: HP to maximum');
        await press('Increase Wounds');
        await press('Safe haven: heal a wound');
        assert.ok(await p.button(/^Safe haven/).isDisabled());
        for (let i = 0; i < 4; i++) await press('Decrease HP');
        assert.match(await text('vitals'), /At 0 HP/);
        for (let i = 0; i < 11; i++) await press('Increase Wounds');
        assert.match(await text('vitals'), /this character is dead/);
        assert.ok(await p.button(/^Rest/).isDisabled());

        assert.equal(await p.locator('[data-section=level-up]').count(), 0);
        await p.getByLabel('XP', { exact: true }).fill('1999.6');
        await p.keyboard.press('Tab');
        await p.locator('[data-section=level-up]').waitFor();
        assert.ok(await p.button(/^Level up/).isDisabled());
        for (const a of ['STR', 'DEX', 'INT']) await p.locator('label.choice', { hasText: new RegExp(`^${a} `) }).click();
        assert.ok(await p.getByRole('checkbox', { name: /^WIS/ }).isEnabled());
        await p.evaluate(() => (Math.random = () => 0.999));
        await press('Level up');
        assert.match(await p.result(), /Level 2: maximum HP 4 → 12/);
        let c = await p.saved();
        assert.deepEqual([c.level, c.hpMax, c.xp, c.abilities.str, c.abilities.int], [2, 12, 2000, 3, 1]);

        await p.button('Remove candlestick').click();
        await p.button('Undo').click();
        assert.equal((await p.saved()).items[0].name, 'candlestick');
        await p.getByRole('textbox', { name: 'Notes' }).fill('Owes the innkeeper');
        await p.getByLabel('Name', { exact: true }).fill('');
        await p.getByRole('heading', { level: 1, name: 'Unnamed' }).waitFor();
        c = await p.saved();
        assert.deepEqual([c.notes, c.name, c.created], ['Owes the innkeeper', '', true]);
        await p.screenshot({ path: `${dist}/knave.png`, fullPage: true });

        // Two scores left to raise: the panel asks for two
        await p.evaluate(() => {
          const c = JSON.parse(sessionStorage.getItem('c'));
          const abilities = { str: 10, dex: 10, con: 10, int: 10, wis: 1, cha: 1 };
          sessionStorage.setItem('c', JSON.stringify({ ...c, abilities, xp: 4000 }));
        });
        await p.reload();
        assert.match(await text('level-up'), /two different abilities/);
        assert.ok(await p.getByRole('checkbox', { name: /^STR 10/ }).isDisabled());
        await press('Pick two at random and level up');
        c = await p.saved();
        assert.deepEqual([c.level, c.abilities.wis, c.abilities.cha], [3, 2, 2]);
        await p.screenshot({ path: `${dist}/knave-sheet.png`, fullPage: true });
        assert.deepEqual(p.errors, []);
      }
    },
    async deltaGreen() {
      // Delta Green
      const sheet = {
        ...{ hp: 10, wp: 10, san: 50, bp: 40, bonds: [10, 10, 10, 10], notes: '', penalty: 0, exhausted: false, adapt: { v: 0, h: 0 } },
        ...{ statMod: {}, statLoss: {}, checked: [], advance: {}, disorders: [], dropped: [] },
        spent: { healHp: null, injuryHp: null, rest: false, sleep: false },
      };
      const character = {
        version: 1,
        stats: { STR: 10, DEX: 10, CON: 10, INT: 10, POW: 10, CHA: 10 },
        professionId: 'anthropologist',
        bonus: Array(8).fill(''),
        bonds: [0, 1, 2, 3].map((i) => ({ name: `Person ${i}`, note: '' })),
        motivations: ['Truth', 'Family'],
        details: { name: 'Ada' },
      };
      const dg = await open('delta-green/theme.html', { store: { character, live: sheet } });
      await dg.evaluate(() => ((window.q = []), (Math.random = () => window.q.shift() ?? 0.5)));
      const dice = (...q) => dg.evaluate((v) => (window.q = v), q);
      const live = async () => (await dg.saved()).live;
      await dg.getByLabel('Loss', { exact: true }).fill('1/1D6');
      await dice(0.1, 0.995); // reading the text of the loss uses one; then a fumble: the most possible loss, and the four costs, at once
      await dg.button('Roll SAN loss').click();
      console.log('DG loss:', await dg.result());
      assert.match(await dg.locator('.pending').innerText(), /6 SAN to lose/);
      assert.equal(await dg.locator('.fumble').count(), 1, 'the loss and the costs together');
      await dg.button(/^Distraction/).click();
      assert.match(await dg.locator('.pending').innerText(), /6 SAN to lose/, 'an answer to one does not drop the other');
      await dice(0.3);
      await dg
        .locator('[data-section=stats]')
        .getByRole('button', { name: /^Strength/ })
        .click();
      const first = await dg.result();
      await dg
        .locator('[data-section=stats]')
        .getByRole('button', { name: /^Strength/ })
        .click();
      console.log('DG distracted test:', first, '| next:', await dg.result());
      assert.match(await dg.locator('.pending').innerText(), /6 SAN to lose/, 'another roll does not drop the loss');
      await dg.button('Increase Breaking pt').click();
      const s0 = await live();
      await dice(0.5);
      await dg.button(/^Project/).click();
      assert.match(await dg.locator('.pending').innerText(), /3 SAN to lose/);
      const s1 = await live();
      assert.deepEqual([s0.wp - s1.wp, s0.san], [3, s1.san]);
      await dg.button('Apply').click();
      assert.equal((await live()).san, s0.san - 3);
      assert.equal(await dg.locator('.pending').count(), 0);
      await dice(0.5, 0.3);
      await dg.button(/^Repress/).click();
      console.log('DG repress:', await dg.result());
      assert.ok(await dg.button(/^CON×5 injury/).isDisabled(), 'no injury above 2 HP');
      while ((await live()).hp > 2) await dg.button('Decrease HP').click();
      await dice(0.94);
      await dg.button(/^CON×5 injury/).click();
      assert.ok(await dg.button(/^CON×5 injury/).isDisabled());
      await dg.locator('.injury').getByRole('button', { name: 'DEX', exact: true }).click();
      console.log('DG injury:', await dg.result());
      await dg.button('Increase HP').click();
      await dg.button('Decrease HP').click();
      assert.ok(await dg.button(/^CON×5 injury/).isEnabled(), 'a new drop is a new injury');
      await dice(0.99);
      await dg.getByRole('button', { name: /^Anthropology/ }).click();
      assert.equal(await dg.getByText('Failed this session').count(), 1);

      // Delta Green: healing, rest, the penalties, a disorder, the end of a session
      const once = dg.button(/^Heal 1D4/);
      await dice(0.5);
      await once.click();
      assert.match(await dg.result(), /Healed 3 HP/);
      assert.ok(await once.isDisabled(), 'first aid once for each injury');
      await dg.button('Decrease HP').click();
      assert.ok(await once.isEnabled());
      await dg.button('Decrease HP').click(); // from 5 to 3: the injury test is open again
      assert.equal((await live()).spent.injuryHp, null);
      await dg.button('Increase STR lost').click();
      await dg.button('Increase STR lost').click();
      await dice(0.99);
      await dg.button(/^Strength/).click(); // 100: a fumble
      await dice(0);
      await dg.button('Exhaustion').click();
      await dg.getByText(/^Exhausted: −20%/).waitFor();
      await dg.button('Increase Penalty %').click();
      await dice(0.5);
      await dg.button(/^Luck/).click();
      assert.match(await dg.result(), /Luck: 50% failure/, 'no penalty on Luck');
      await dice(0.3);
      await dg.button(/^Anthropology/).click();
      assert.match(await dg.result(), /Anthropology: 20% failure/, 'penalty 10 and exhausted 20 come off');
      await dice(0.5);
      await dg.button("Full night's sleep").click();
      const slept = await live();
      assert.deepEqual([slept.exhausted, slept.statLoss.STR, slept.spent.sleep], [false, 1, true]);
      assert.ok(await dg.button(/^Full night's sleep/).isDisabled());
      await dg.getByRole('button', { name: 'New day', exact: true }).click();
      assert.ok(await dg.button("Full night's sleep").isEnabled());
      await dg.getByLabel('New disorder').fill('Paranoia');
      await dg.getByLabel('Motivation it replaces').selectOption('Truth');
      await dg.button('Add disorder').click();
      assert.match(await dg.locator('[data-section=mind] .facts').innerText(), /Family\s*Disorders\s*Paranoia/);
      await dg.getByLabel('Dice', { exact: true }).fill('1d4-5');
      await dg.button('Roll').and(dg.locator('[data-section=dice] button')).click();
      assert.match(await dg.result(), /1D4-5: .* → 0/);
      await dg.button(/^End session: advance 1 checked/).click();
      assert.match(await dg.result(), /Anthropology \+\d/);
      assert.deepEqual((await live()).checked, []);
      await dg.getByLabel('Loss', { exact: true }).fill('lots');
      await dg.button('Roll SAN loss').click();
      assert.match(await dg.result(), /must be written success\/failure/);
      await dg.getByRole('textbox', { name: 'Notes' }).fill('Cell B');
      assert.equal((await live()).notes, 'Cell B');
      assert.deepEqual(dg.errors, []);

      // Delta Green: the creator, from a blank Agent to the sheet and back
      {
        const p = await open('delta-green/theme.html');
        const exact = (name) => p.getByRole('button', { name, exact: true });
        const agent = async () => (await p.saved()).character;
        await exact('Roll six scores').click();
        await exact('Roll six scores').click();
        await exact('Undo roll').click();
        assert.deepEqual(new Set(Object.values((await agent()).stats)), new Set([10]), 'back to the scores before the first roll');
        await p.locator('label.choice', { hasText: 'Assignable set' }).click();
        await p.button(/^Focused/).click();
        await p.getByLabel('Swap', { exact: true }).selectOption('STR');
        await p.getByLabel('With', { exact: true }).selectOption('CHA');
        await exact('Swap scores').click();
        assert.match(await p.result(), /STR 10, CHA 15/);
        await p.locator('label.choice', { hasText: 'Computer Scientist' }).click();
        await p.locator('[data-section=optional] label.choice').first().click();
        const picks = (await agent()).picks;
        assert.equal(picks.length, 1);
        await p.locator('label.choice', { hasText: 'Physician' }).click();
        assert.deepEqual((await agent()).picks, []);
        await p.getByLabel('Employer').fill('FBI');
        await exact('Undo').click();
        assert.deepEqual([(await agent()).professionId, (await agent()).picks], ['computer-scientist', picks]);
        assert.equal((await agent()).details.employer, 'FBI', 'the undo keeps later edits');
        await p.locator('label.choice', { hasText: 'Build a new profession' }).click();
        await p.getByLabel('Profession name').fill('Clerk');
        await p.getByLabel('Number of Bonds').selectOption('1');
        const skills = [
          'Accounting',
          'Bureaucracy',
          'Demolitions',
          'Disguise',
          'Forensics',
          'HUMINT',
          'Law',
          'Medicine',
          'Pharmacy',
          'SIGINT',
        ];
        for (const [i, skill] of skills.entries()) {
          await p.getByLabel(`Skill ${i + 1}`, { exact: true }).selectOption(skill);
          await p.getByLabel(`Points ${i + 1}`, { exact: true }).fill('50');
        }
        await p.getByLabel('Package (p. 27)').selectOption('mba');
        for (const i of [6, 7]) await p.getByLabel(`Bonus ${i} (+20)`, { exact: true }).selectOption('Occult');
        await p.getByLabel('Bonus 8 (+20)', { exact: true }).selectOption('Craft');
        assert.match(await p.locator('[data-section=profession-open]').innerText(), /Name the type/);
        await p.getByLabel('Bonus 8 (+20) type').fill('Knitting');
        assert.equal(await p.locator('[data-section=profession-open]').count(), 0);
        await p.getByLabel('Adjust skill', { exact: true }).selectOption('Swim');
        await exact('Add adjustment').click();
        assert.equal((await agent()).adjust.Swim, 10);
        await exact('Remove Swim').click();
        assert.deepEqual((await agent()).adjust, {});
        await exact('Undo').last().click();
        assert.deepEqual((await agent()).adjust, { Swim: 10 });
        await p.getByLabel(/^Bond 1, score/).fill('Sam');
        await exact('Roll motivation 2').click();
        assert.equal((await agent()).motivations.length, 2);
        await p.locator('label.choice', { hasText: 'Things Man Was Not' }).click();
        assert.equal((await p.saved()).live, null, 'no sheet before the character is complete');
        await p.getByLabel('New disorder (p. 72)').fill('Amnesia');
        await p.keyboard.press('Tab'); // closes the suggestions, which hide the page behind them
        await exact('Roll Name').click();
        const made = await p.saved();
        assert.deepEqual([made.live.disorders, made.live.hp], [['Amnesia'], 11], 'the sheet starts when the character is complete');
        await p.getByLabel('CON Constitution').fill('15');
        await p.getByLabel('CON Constitution').blur();
        assert.equal((await p.saved()).live.hp, 13, 'the sheet follows until it is played');
        await p.getByLabel('CON Constitution').fill('12');
        await p.getByLabel('CON Constitution').blur();
        await p.button(/^4 Details/).click();
        await exact('Live sheet').click();
        await p.locator('.sheet').waitFor();
        await exact('Decrease HP').click();
        await exact('Edit agent').click();
        await p.locator('.create').waitFor();
        assert.equal(await p.evaluate(() => location.hash), '#details', 'the creator opens at the last step');
        const before = await p.saved();
        await p.locator('body').press('Alt+i');
        const chooser = p.waitForEvent('filechooser');
        await p.getByRole('alertdialog').getByRole('button', { name: 'Import', exact: true }).click();
        const other = {
          ...character,
          stats: { ...character.stats, STR: 3, CON: 3 },
          details: { ...before.character.details, name: 'Grace' },
        };
        await (await chooser).setFiles({ name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(other)) });
        await p.getByRole('heading', { level: 1, name: 'Grace' }).or(p.getByText('Imported an agent')).first().waitFor();
        assert.equal((await agent()).details.name, 'Grace');
        assert.equal((await p.saved()).live.hp, 3);
        await exact('Undo').last().click();
        assert.deepEqual(await p.saved(), before, 'the undo also gives back the HP that the weaker Agent cut off');
        assert.deepEqual(p.errors, []);
      }

      // Delta Green: "Undo roll" on a played Agent gives back what lower scores cut off
      {
        const played = { ...sheet, hp: 9, checked: ['Law'] };
        const p = await open('delta-green/theme.html', { store: { character: { ...character, statMethod: 'roll' }, live: played } });
        await p.button('Edit agent').click();
        const start = await p.saved();
        await p.evaluate(() => (Math.random = () => 0)); // each die gives 1
        await p.getByRole('button', { name: 'Roll six scores', exact: true }).click();
        assert.equal((await p.saved()).live.hp, 3);
        await p.getByRole('button', { name: 'Undo roll', exact: true }).click();
        const back = await p.saved();
        assert.deepEqual([back.live, back.character.stats], [start.live, start.character.stats], 'the roll undo gives back the sheet');
        assert.deepEqual(p.errors, []);
      }

      // Delta Green: a complete Agent without a sheet, the panels, an old sheet link
      {
        const done = { ...character, professionId: 'custom', bonds: [{ name: 'Sam', note: '' }] };
        done.custom = {
          ...{ name: 'Clerk', bonds: 1, points: Array(10).fill(50) },
          skills: ['Accounting', 'Bureaucracy', 'Demolitions', 'Disguise', 'Forensics', 'HUMINT', 'Law', 'Medicine', 'Pharmacy', 'SIGINT'],
        };
        done.bonus = Array(8).fill('Occult').fill('Search', 2).fill('Drive', 4).fill('Swim', 6);
        const p = await open('delta-green/theme.html', { store: { character: done, live: null } });
        assert.equal(await p.locator('.sheet').count(), 1, 'a complete Agent opens in the sheet');
        await p.emulateMedia({ media: 'print' });
        assert.deepEqual(
          [await p.getByText('Accounting', { exact: true }).isVisible(), await p.getByText('Edit agent').isVisible()],
          [true, false],
          'print shows the skills and no buttons',
        );
        const q = await open('delta-green/theme.html?panels');
        await q.locator('.box').first().waitFor();
        const text = await q.locator('[data-section=handler]').innerText();
        assert.match(text, /ALPHA\s*DEX 07/, 'initiative uses the DEX that is left');
        assert.ok(!/Bo\b|Cy\b/.test(text), 'no sheet yet, or a damaged one');
        await q.getByText('Show the quick rules').click();
        assert.equal(await q.locator('[data-section=screen] .box').count(), 15);
        await q.getByLabel('Sheet link').fill('nothing');
        await q.button('Add sheet').click();
        await q.getByText('That is not a sheet link.').waitFor();
        const hash = Buffer.from(JSON.stringify({ c: character, l: { ...sheet, hp: 7 } })).toString('base64url');
        const r = await q.context().newPage();
        await r.goto(`${at}/delta-green/theme.html#sheet=${hash}`);
        await r.getByRole('heading', { name: 'Ada' }).waitFor();
        assert.match(await r.locator('main').innerText(), /HP 7/);
        assert.equal(await r.getByRole('button', { name: 'Open in a new game' }).count(), 1);
        assert.deepEqual([...p.errors, ...q.errors.filter((e) => !/ERR_|Failed to load/.test(e))], []);
      }
    },
  };
  const only = process.argv[2]; // `node drafts/behavior.js hearthfire` runs one part
  if (only && !T[only]) throw new Error(`no part ${only}`);
  await Promise.all(Object.keys(T).map((name) => (!only || only === name) && T[name]()));
  console.log('all passed');
  await browser.close();
  server.close();
})().catch((e) => (console.error(e), process.exit(1)));
