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
    p.dialog = p.getByRole('dialog');
    // Opens the dialog of a button, picks one line of the list, and adds it
    p.pick = async (button, line) => {
      await p.getByRole('button', { name: button, exact: true }).click();
      await p.dialog.locator('label.choice', { hasText: line }).click();
      await p.dialog.getByRole('button', { name: 'Add', exact: true }).click();
    };
    return p;
  };

  const T = {
    async arcana() {
      const hero = (data) => ({ id: 'x', name: 'Wynn', playbook: 'seeker', level: 1, data });
      // Minor: one way to unlock is enough, a follower has full HP, and an unknown one stays visible
      const p = await open('stonetop/long.html', { store: hero({ arcanaMinor: [{ id: 'gone', requirementsChecked: {} }] }) });
      const minor = p.locator('[data-section=arcana]');
      await minor.getByText('This version cannot show it.').waitFor();
      await p.pick('Add Minor Arcanum', 'A silvery glass bottle');
      const bottle = minor.locator('.item', { hasText: 'A silvery glass bottle' });
      assert.equal(await bottle.getByText('Witch Bottle').count(), 0);
      await bottle.locator('label', { hasText: 'find one who knows' }).click();
      await bottle.getByRole('button', { name: 'Increase Sway' }).click();
      await p.button('Add Minor Arcanum').click();
      await p.dialog.getByRole('radio').first().waitFor();
      assert.equal(await p.dialog.getByText('A silvery glass bottle').count(), 0, 'only one of each');
      await p.dialog.getByRole('button', { name: 'Cancel' }).click();
      let s = (await p.saved()).data;
      assert.deepEqual(s.arcanaMinor[1], { id: '44', requirementsChecked: { req0: true }, trackerValue: 1 });
      await minor.getByRole('button', { name: 'Add a random minor arcanum' }).click();
      assert.equal((await p.saved()).data.arcanaMinor.length, 3, 'one roll adds one');

      // An arcanum of the player: three kinds of parts, each saved in the list of all custom arcana
      await p.button('Create custom arcanum').click();
      const form = p.dialog;
      await form.getByLabel('Name *').fill('Lantern');
      for (const [kind, label] of Object.entries({ 'Text box': 'Notes', 'Checkbox list': 'Steps', 'Checkbox track': 'Oil' })) {
        await form.getByRole('button', { name: kind, exact: true }).click();
        await form.getByRole('textbox', { name: `${kind} label` }).fill(label);
      }
      assert.ok(await form.getByRole('button', { name: /^Create/ }).isDisabled(), 'a list needs a line');
      await form.getByRole('textbox', { name: 'Checkboxes', exact: true }).fill('Find it\nLight it');
      await form.getByRole('button', { name: 'Create', exact: true }).click();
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
      const m = await open('stonetop/long.html#arcana&major', { store: hero({ statArmor: '1', arcanaMajor: [marked] }) });
      const major = m.locator('[data-section=arcana]');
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
      const all = await open('stonetop/long.html#arcana&major');
      const add = all.locator('[data-section=arcana]');
      await all.button('Add Major Arcanum').click();
      await all.dialog.getByRole('radio').first().waitFor(); // `count` does not wait
      const count = await all.dialog.getByRole('radio').count();
      await all.dialog.getByRole('button', { name: 'Cancel' }).click();
      for (let i = 0; i < count; i++) {
        await all.button('Add Major Arcanum').click();
        await all.dialog.locator('label.choice').first().click();
        await all.dialog.getByRole('button', { name: 'Add', exact: true }).click();
      }
      assert.equal(await add.locator('.items > .item').count(), count);
      const full = (await all.saved()).data.arcanaMajor.map((e) => ({ ...e, marksValue: 9, everUnlocked: true }));
      const open9 = await open('stonetop/long.html#arcana&major', { store: hero({ arcanaMajor: full }) });
      const backs = open9.locator('[data-section=arcana]');
      await backs.getByText('Consequences').first().waitFor();
      await backs.getByRole('textbox', { name: 'Armor' }).fill('5');
      await backs.getByRole('textbox', { name: 'Armor' }).press('Tab');
      const saved = (await open9.saved()).data.arcanaMajor.find((e) => e.mysteryCreature).mysteryCreature;
      assert.deepEqual([saved.armor, saved.hp, saved.name], ['5', '24', 'The Mighty Servant']);
      assert.deepEqual([...all.errors, ...open9.errors], []);
    },

    async steading() {
      const p = await open('stonetop/long.html?p=steading');
      const add = async (list, name) => {
        await p.locator(`[data-section=${list}]`).getByRole('button', { name: 'Add NPC' }).click();
        await p.dialog.getByLabel('Name *').fill(name);
      };
      const save = () => p.dialog.getByRole('button', { name: 'Save NPC' }).click();
      await add('residents', 'Bryn');
      await save();
      await p.button('Edit Bryn').click();
      await p.dialog.getByLabel('Name *').press('End');
      await p.keyboard.type('ach');
      assert.equal(await p.dialog.getByLabel('Name *').inputValue(), 'Brynach', 'the field keeps the focus');
      await p.dialog.getByLabel('Occupation').fill('smith');
      await p.dialog.getByRole('combobox', { name: 'Traits' }).fill('all th');
      await p.getByRole('option', { name: 'all thumbs' }).click();
      await p.dialog.getByRole('button', { name: 'Add relationship' }).click();
      assert.ok(await p.dialog.getByRole('button', { name: /^Add relationship/ }).isDisabled(), 'fill the empty one first');
      const target = p.dialog.getByLabel('Relationship 1 linked character');
      assert.equal(await target.locator('option', { hasText: 'Brynach' }).count(), 0, 'nobody is linked to themselves');
      await p.dialog.getByLabel('Relationship 1 type').fill('rival');
      await target.selectOption('pc::x');
      await save();
      assert.match(await p.locator('[data-section=residents]').innerText(), /rival: Wynn/);
      await add('neighbors', 'Aled');
      await save();
      let s = await p.saved('steading');
      assert.deepEqual(
        [s.residents[0].name, s.residents[0].occupation, s.residents[0].traits.length, s.residents[0].relationships[0].targetKind],
        ['Brynach', 'smith', 1, 'pc'],
      );
      await p.getByLabel('Filter NPCs by relationship').selectOption({ index: 1 });
      await p.button('Edit Aled').waitFor({ state: 'detached' });
      await p.button('Clear filter').click();
      await p.button('Mark Aled as dead').click();
      s = await p.saved('steading');
      assert.equal(s.neighbors[0].dead, true);
      // A link to a person who is gone: the list shows the placeholder, and the first person can be chosen
      const gone = await open('stonetop/long.html?p=steading', {
        key: 'steading',
        store: {
          residents: [{ id: 'a', name: 'Bryn', relationships: [{ id: 'r', type: 'rival', targetId: 'gone', targetKind: 'neighbor' }] }],
        },
      });
      await gone.getByRole('button', { name: 'Edit Bryn' }).click();
      assert.equal(await gone.getByLabel('Relationship 1 linked character').inputValue(), '');
      await gone.getByLabel('Relationship 1 linked character').selectOption('pc::x');
      await gone.button('Save NPC').click();
      assert.equal((await gone.saved('steading')).residents[0].relationships[0].targetId, 'x');
      // The graph shows the link
      const map = p.locator('[data-section=relationships]');
      assert.match(await map.locator('svg.relationship-graph-svg').innerHTML(), /Brynach/);
      assert.deepEqual(p.errors, []);

      // Threats: groups, limits, an empty name is not saved, Undo of a removal
      const g = await open('stonetop/long.html?p=gm');
      const threats = g.locator('[data-section=threats]');
      await threats.getByRole('button', { name: 'Add threat' }).click();
      await g.dialog.getByLabel('Name *').fill('The Hollow King');
      await g.dialog.getByRole('button', { name: 'Save threat' }).click();
      await threats.getByRole('button', { name: /^The Hollow King/ }).click();
      await threats.getByRole('textbox', { name: /^Name/ }).first().fill('');
      await threats.getByText('Enter a name').first().waitFor();
      assert.equal((await g.saved('gm')).threatList[0].name, 'The Hollow King');
      await threats.getByRole('textbox', { name: /^Name/ }).first().fill('The Hollow Queen');
      for (let i = 0; i < 10; i++) await threats.getByRole('button', { name: 'Add portent' }).click();
      assert.ok(await threats.getByRole('button', { name: /^Add portent/ }).isDisabled());
      await threats.getByLabel('Text of portent 1', { exact: true }).fill('Crows gather');
      assert.match(await threats.innerText(), /Next: Crows gather/);
      await threats.getByRole('button', { name: 'Cross off The Hollow Queen' }).click();
      await threats.getByRole('button', { name: 'Crossed off (1)' }).click();
      await threats.getByRole('button', { name: /^The Hollow Queen/ }).click();
      await threats.getByRole('button', { name: 'Remove The Hollow Queen' }).click();
      assert.equal((await g.saved('gm')).threatList.length, 0);
      await g.getByRole('button', { name: 'Undo', exact: true }).click();
      s = (await g.saved('gm')).threatList[0];
      assert.deepEqual([s.name, s.crossedOff, s.portents.length], ['The Hollow Queen', true, 10]);
      assert.deepEqual(g.errors, []);
    },

    async notes() {
      const one = await open('stonetop/long.html?p=gm');
      const two = await open('stonetop/long.html?p=gm', { context: one.context() });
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
      const s = await open('stonetop/long.html?p=steading', { context: one.context() });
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
        const p = await open('mork-borg/long.html');
        for (const name of ['Roll abilities and hit points', 'Roll your equipment', 'Begin'])
          await p.getByRole('button', { name, exact: true }).click();
        assert.equal(await p.locator('.log__line').count(), 2);
        assert.match(await p.locator('.log').innerText(), /Unnamed\s+d6/i);
        const before = await p.saved();
        await p.button('Get better').click();
        await p.getByRole('button', { name: 'Yes', exact: true }).click();
        await p.getByText(/^Max HP (stays \d|\d+ → )/).waitFor();
        const after = await p.saved();
        const text = await p.locator('[data-section=abilities]').innerText();
        assert.ok(text.includes(after.hpMax > before.hpMax ? `Max HP ${before.hpMax} → ${after.hpMax}` : `Max HP stays ${before.hpMax}`));
        assert.match(text, /in the debris/);
        assert.deepEqual(p.errors, []);
        if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: true });
      }

      // Corpseroll: one HTML, two shapes
      const long = await open('mork-borg/long.html');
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
      await long.getByRole('button', { name: 'Undo', exact: true }).click();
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
      await long.getByRole('button', { name: 'Yes', exact: true }).click();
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
      await phone.getByRole('button', { name: 'Edit character', exact: true }).click();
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
        await p.getByText('MIN 3', { exact: true }).waitFor();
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
      const fox = await open('stonetop/long.html', {
        store: {
          id: 'x',
          name: 'Wynn',
          playbook: 'fox',
          level: 1,
          data: { statDex: '2', statXp: '9', statLevel: '1', typeMoves: { 'fox-skill-at-arms': true } },
        },
      });
      await fox.getByRole('checkbox', { name: /^Ambush/ }).waitFor();
      assert.ok(await fox.locator('[data-section=foxTallTales]').isVisible());
      assert.equal(await fox.locator('[data-section=judgeChronicle]').count(), 0);
      const move = (name) => fox.locator('.move', { has: fox.getByRole('checkbox', { name }) });
      assert.match(await move(/^Ambush/).innerText(), /Conflicts with/);
      const wrist = move(/^All In The Wrist/);
      assert.equal(await wrist.getByRole('button', { name: 'Increase out' }).isEnabled(), false);
      await wrist.locator('.choice').first().click();
      await wrist.getByRole('button', { name: 'Increase out' }).click();
      await fox.locator('.move').getByRole('button', { name: 'Roll +DEX' }).first().click();
      const total = async (p = fox) => Number((await p.locator('.roll__total').innerText()).match(/\d+/)[0]);
      const before = await total();
      // The follow-up stays in the move: the same dice again, then the XP
      await fox.button(/^Burn Brightly/).click();
      await fox.button(/^Burn Brightly/).waitFor({ state: 'detached' });
      assert.equal(await total(), before + 1);
      const read = (at, how) =>
        at
          .locator('label', { has: at.page().getByRole('radio', { name: how, exact: true }) })
          .first()
          .click();
      await read(move(/^Skill at Arms/), 'Advantage');
      assert.equal(await fox.button(/Burn/).count(), 0, 'once for each roll');
      s = await fox.saved();
      assert.deepEqual(
        [s.data.typeMoves['fox-all-in-the-wrist'], s.data.typeMoveUses2['fox-all-in-the-wrist'], s.data.statDex],
        [true, 1, '2'],
      );
      const dex = fox.getByRole('textbox', { name: 'Dexterity' });
      await dex.fill('3');
      await dex.press('Tab');
      assert.equal(await dex.inputValue(), '2', '+3 needs Superior Stat');
      await dex.fill('1');
      await dex.press('Tab');
      assert.equal((await fox.saved()).data.statDex, '1');
      // A marked debility and an advantage cancel: two dice count, not three
      const weak = await open('stonetop/long.html', {
        store: {
          id: 'x',
          name: 'W',
          playbook: 'fox',
          level: 1,
          data: { statDex: '2', debilityWeakened: true, typeMoves: { 'fox-skill-at-arms': true } },
        },
      });
      await weak.locator('.move').getByRole('button', { name: 'Roll +DEX' }).first().click();
      const diceOf = () => weak.locator('.roll__die').count();
      assert.equal(await diceOf(), 3);
      await read(weak.locator('.move', { has: weak.getByRole('checkbox', { name: /^Skill at Arms/ }) }), 'Advantage');
      assert.equal(await diceOf(), 2);

      const judge = await open('stonetop/long.html?p=c&s=judge');
      await judge.locator('[data-section=judgeChronicle] .choice').first().waitFor();
      assert.equal(await judge.locator('[data-section=foxTallTales]').count(), 0);
      assert.doesNotMatch(await judge.evaluate(() => document.body.dataset.starts), /The Fox/, 'a taken playbook is not offered');
      assert.deepEqual(fox.errors, []);
      // An older roll can be read again after another one
      const lastRoll = () => fox.locator('[role=status], output').allInnerTexts();
      await move(/^All In The Wrist/)
        .locator('.choice')
        .first()
        .click();
      await fox.button('Basic Moves').click();
      await fox.locator('.move', { hasText: 'Clash' }).getByRole('button', { name: /^Roll/ }).first().click();
      const newer = (await lastRoll()).join();
      await read(move(/^Skill at Arms/), 'Disadvantage');
      assert.notEqual((await lastRoll()).join(), newer);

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
      const m = await open('stonetop/long.html?p=c&s=marshal', { store: crewStore.c });
      const at = (id) => m.locator(`[data-section=${id}]`);
      await at('crew').getByLabel('HP').fill('7');
      await at('crew').getByLabel('HP').press('Tab');
      await at('crew-tags').locator('label', { hasText: 'archers' }).click();
      await at('crew-tags').locator('label', { hasText: 'brave' }).click();
      assert.ok(await at('crew-tags').getByRole('checkbox', { name: 'cunning' }).isDisabled(), 'two tags');
      await at('crew-inventory').getByRole('textbox', { name: 'Own item 1' }).fill('Rope');
      await at('crew-inventory').locator('label', { hasText: 'Supplies' }).first().click();
      assert.match(
        await at('crew-inventory').locator('.counter', { hasText: 'individual 1' }).getAttribute('style'),
        /--max: 5/,
        'four and the prosperity',
      );
      await at('crew-instinct').locator('label', { hasText: 'Custom…' }).click();
      await at('crew-instinct').getByRole('textbox').fill('To sing');
      s = (await m.saved()).data.playbookFeatures;
      assert.deepEqual(
        [s.crewHp, s.crewTags, s.crewCustomItems[0], s.crewInstinctCustom],
        ['7', { archers: true, brave: true }, { text: 'Rope', checked: true }, 'To sing'],
      );
      assert.deepEqual(m.errors, []);

      // Two takes of one move are two boxes (one bit each), as stored today
      const taker = await open('stonetop/long.html?p=c&s=ranger', {
        store: {
          id: 'x',
          name: 'R',
          playbook: 'ranger',
          level: 9,
          data: { typeMoves: { 'ranger-magnificent-specimen': true }, typeMoveTakes: {} },
        },
      });
      const specimen = taker.locator('.move', { has: taker.getByRole('checkbox', { name: /^Magnificent Specimen/i }) });
      await specimen.getByRole('checkbox', { name: /^Take/ }).last().press('Space');
      s = await taker.saved();
      assert.equal(s.data.typeMoveTakes['ranger-magnificent-specimen'], 1);

      // Hearthfire: the sheet of each playbook. A new character starts with full HP and empty stats
      {
        const p = await open('stonetop/long.html?p=c&s=blessed');
        const at = (id) => p.locator(`[data-section=${id}]`);
        const pick = (id, text) => at(id).locator('label', { hasText: text }).first().click();
        const data = async () => (await p.saved()).data;
        assert.equal(await at('initiate-seren').count(), 0);
        await pick('background', /^Initiate/);
        await pick('background', 'Seren');
        await p.getByRole('button', { name: 'Initiates of Danu' }).waitFor();
        await at('initiate-seren').getByRole('textbox', { name: 'Own pronoun' }).fill('xe');
        await at('initiate-seren').locator('label', { hasText: 'winter' }).click();
        await at('initiate-seren').getByLabel(/^HP/).fill('2');
        await at('initiate-seren').getByLabel(/^HP/).press('Tab');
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
        await p.getByRole('button', { name: 'Undo', exact: true }).click();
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
        await at('Followers-list').getByRole('button', { name: 'Add Follower' }).click();
        await at('Followers-list').getByRole('textbox', { name: 'Name' }).pressSequentially('Rex');
        await at('Followers-list').getByRole('textbox', { name: 'Own item 4' }).fill('Tent');
        s = await data();
        assert.deepEqual([s.inserts, s.playbookFeatures.followers.length], [['Followers'], 1], 'one follower for one press');
        assert.deepEqual(
          [s.playbookFeatures.followers[0].name, s.playbookFeatures.followers[0].gear[3]],
          ['Rex', { checked: false, text: 'Tent', weight: 2 }],
        );
        // An insert replaces the instinct of the playbook
        await p.pick('Add an insert', 'Revenant');
        const undead = p.locator('main');
        await undead.getByRole('checkbox', { name: /^Insatiable/i }).waitFor();
        assert.ok(await undead.getByRole('checkbox', { name: /^Insatiable/i }).isDisabled(), 'Strange Appetites opens it');
        await undead.locator('label', { hasText: 'OBSESSION' }).click();
        assert.match(await at('instinct').innerText(), /Replaced by your Revenant instinct/);
        assert.equal(await at('instinct').locator('input:enabled').count(), 0);
        await undead.locator('label', { hasText: /^STRANGE APPETITES/ }).click();
        await undead.locator('label', { hasText: 'brains' }).click();
        await undead.locator('label', { hasText: 'eyes' }).click();
        s = (await data()).playbookFeatures.revenantConsequences;
        assert.deepEqual(s, { 'strange-appetites': true, 'appetite:eyes': true });
        // The remove of Followers takes their data
        await p.button('Remove Followers').click();
        await p.getByText('permanently lost').waitFor();
        await p.getByRole('button', { name: 'Yes', exact: true }).click();
        s = await data();
        assert.deepEqual([s.inserts, 'followers' in s.playbookFeatures], [['Revenant'], false]);
        await p.button('Remove Revenant').click();
        await p.getByRole('button', { name: 'Yes', exact: true }).click();
        assert.ok(await at('instinct').getByRole('radio').first().isEnabled(), 'the playbook has its instinct again');
        assert.deepEqual(p.errors, []);
      }
      {
        const p = await open('stonetop/long.html?p=c&s=ranger');
        const at = (id) => p.locator(`[data-section=${id}]`);
        // The load: uses of supplies follow the prosperity, and a small item that is put back starts again
        const load = at('inventory');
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
        const beast = at('animal-type');
        await beast.getByRole('radio').first().waitFor();
        await beast.locator('label:has(input[type=radio])').first().click();
        await beast.getByPlaceholder('Custom pick…').first().fill('sings');
        await beast.getByRole('checkbox', { name: 'Own option' }).first().press('Space');
        s = (await p.saved()).data.playbookFeatures;
        assert.ok(s.animalType && s.animalHp && s.animalDamage);
        assert.deepEqual([s.animalTypeCustom[s.animalType], s.animalTypeCustomChecked[s.animalType]], ['sings', true]);
        assert.deepEqual(p.errors, []);
      }
      // Older data: followers have no ID
      {
        const old = { inserts: ['Followers'], playbookFeatures: { followers: [{ name: 'A' }, { name: 'B' }] } };
        const p = await open('stonetop/long.html?p=c&s=fox', { store: { id: 'x', name: 'O', playbook: 'fox', level: 1, data: old } });
        await p.locator('[data-section=Followers-list]').getByRole('textbox', { name: 'Name' }).last().fill('C');
        s = (await p.saved()).data.playbookFeatures.followers;
        assert.deepEqual([s[0].name, s[1].name], ['A', 'C']);
        assert.deepEqual(p.errors, []);
      }
      // A consequence of a major arcanum replaces the instinct
      {
        const orb = { arcanaMajor: [{ id: 'staff-of-the-lidless-orb', consequencesMarked: { 'orb-beauty-a': true } }] };
        const p = await open('stonetop/long.html?p=c&s=fox', { store: { id: 'x', name: 'O', playbook: 'fox', level: 1, data: orb } });
        const instinct = p.locator('[data-section=instinct]');
        await instinct.getByText('Replaced: Disgust').waitFor();
        assert.equal(await instinct.locator('input:enabled').count(), 0);
        assert.deepEqual(p.errors, []);
      }
      // Hearthfire: the steading. A removed item of the book stays removed, and Undo brings it back
      {
        const p = await open('stonetop/long.html?p=steading');
        const at = (id) => p.locator(`[data-section=${id}]`);
        await p.button('Remove Distilling (whisky)').click();
        assert.deepEqual((await p.saved('steading')).removedFixedItems, ['Distilling (whisky)']);
        await p.getByRole('button', { name: 'Undo', exact: true }).click();
        assert.deepEqual((await p.saved('steading')).removedFixedItems, []);
        await p.button('Add resource').click();
        await at('resources').getByRole('textbox', { name: 'What it is' }).pressSequentially('Salt');
        const finish = (name) => at('improvements').getByRole('checkbox', { name, exact: true }).first().press('Space');
        await finish('Palisade');
        assert.match(await at('fortifications').innerText(), /Palisade/);
        await finish('Stone Wall');
        assert.doesNotMatch(await at('fortifications').innerText(), /Palisade/);
        await finish('Herd of Horses');
        assert.match(await at('assets').innerText(), /A herd of horses/);
        await p.button('Add place').click();
        await p.dialog.getByLabel('Name *').fill('Mill');
        for (const tag of ['wet', 'old mill']) {
          await p.dialog.getByRole('combobox', { name: 'Tags' }).fill(tag);
          await p.keyboard.press('Enter');
        }
        await p.button('Save place').click();
        // A row that moves up keeps its own tags
        await p.button('Remove The Stone').click();
        assert.match(await at('places').locator('.item', { hasText: 'Mill' }).innerText(), /wet\s*old mill/);
        await p.getByRole('button', { name: 'Undo', exact: true }).last().click();
        await p.button('Increase Surplus').click();
        s = await p.saved('steading');
        assert.deepEqual([s.resources, s.surplus, s.places.length], [['Salt'], 2, 7]);
        assert.deepEqual([s.places[6].name, s.places[6].tags], ['Mill', ['wet', 'old mill']]);
        const improve = async (n) => {
          await p.button('Add improvement').click();
          await at('improvements').getByRole('textbox', { name: 'Improvement name' }).nth(n).fill('Bath house');
          await at('improvements').getByRole('checkbox', { name: 'Completed' }).nth(n).press('Space');
          await at('improvements').getByRole('radio', { name: 'Resource' }).nth(n).press('Space');
        };
        await improve(0);
        await at('resources').getByText('Bath house').waitFor();
        // Two improvements with one title are one resource, and one Remove takes it away
        await improve(1);
        await at('resources').getByRole('button', { name: 'Remove Bath house' }).click();
        assert.equal(await at('resources').getByText('Bath house').count(), 0);
        assert.deepEqual(p.errors, []);
      }
      // Hearthfire: the GM page and the panels
      {
        const p = await open('stonetop/long.html?p=gm');
        await p.getByRole('textbox', { name: 'Questions' }).fill('Who?');
        await p.getByRole('textbox', { name: 'Veiled content' }).fill('Gore');
        s = await p.saved('gm');
        assert.deepEqual([s.iWonder, s.content], ['Who?', { veiled: 'Gore' }]);
        const search = p.locator('[data-section=move-search]');
        await search.getByRole('searchbox').fill('ambush');
        await search.getByText('1 move found.').waitFor();
        await search.getByRole('searchbox').fill('zzz');
        await search.getByText('No moves match "zzz".').waitFor();
        assert.deepEqual(p.errors, []);
        const q = await open('stonetop/long.html?panels');
        assert.equal(await q.getByRole('link', { name: /^Open/ }).count(), 2, 'the steading and the GM have their own panels');
        assert.deepEqual(q.errors, []);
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
        await p.getByRole('button', { name: 'Undo', exact: true }).click();
        assert.equal((await p.saved()).items[0].name, 'candlestick');
        await p.getByRole('textbox', { name: 'Notes' }).fill('Owes the innkeeper');
        await p.button('Edit character name').click();
        await p.getByLabel('Name of the character').fill('');
        await p.keyboard.press('Enter');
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
      const dg = await open('delta-green/long.html', { store: { character, live: sheet } });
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
      await dg.button('Roll dice').click();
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
        const p = await open('delta-green/long.html');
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
        const p = await open('delta-green/long.html', { store: { character: { ...character, statMethod: 'roll' }, live: played } });
        await p.getByRole('button', { name: 'Edit agent', exact: true }).click();
        const start = await p.saved();
        await p.evaluate(() => (Math.random = () => 0)); // each die gives 1
        await p.getByRole('button', { name: 'Roll six scores', exact: true }).click();
        assert.equal((await p.saved()).live.hp, 3);
        await p.getByRole('button', { name: 'Undo roll', exact: true }).click();
        const back = await p.saved();
        assert.deepEqual([back.live, back.character.stats], [start.live, start.character.stats], 'the roll undo gives back the sheet');
        assert.deepEqual(p.errors, []);
      }

      // Delta Green: a complete Agent without a sheet, and the panels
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
        const q = await open('delta-green/long.html?panels');
        await q.locator('.box').first().waitFor();
        const text = await q.locator('[data-section=handler]').innerText();
        assert.match(text, /ALPHA\s*DEX 07/, 'initiative uses the DEX that is left');
        assert.ok(!/Bo\b|Cy\b/.test(text), 'no sheet yet, or a damaged one');
        await q.getByText('Show the quick rules').click();
        assert.equal(await q.locator('[data-section=screen] .box').count(), 15);
        await q.getByLabel('Sheet link').fill('nothing');
        await q.button('Add sheet').click();
        await q.getByText('That is not a sheet link.').waitFor();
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
