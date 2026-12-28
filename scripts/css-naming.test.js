import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

// The class-name pattern from docs/css-naming.md: block, block__element, block--modifier, or block__element--modifier.
// shortcut: checks shape only, so a flat name like card-header passes as a block; upgrade if names drift in meaning.
const word = '[a-z][a-z0-9]*(?:-[a-z0-9]+)*';
const bem = new RegExp(`^${word}(?:__${word})?(?:--${word})?$`);
// Classes a library puts on its own elements. We can style them but not name them.
const vendor = /^(ProseMirror|tsqd-)/;

const apps = resolve(import.meta.dirname, '../apps');
const packages = resolve(import.meta.dirname, '../packages');

const classesIn = (dir) => {
  const found = new Set();
  for (const file of readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.css') && !/node_modules|coverage/.test(f))) {
    const css = readFileSync(join(dir, file), 'utf8').replace(/\/\*[\s\S]*?\*\/|url\((?:"[^"]*"|'[^']*'|[^)]*)\)|"[^"]*"|'[^']*'/g, ''); // comments, strings and urls hold dots that are not classes
    for (const [, name] of css.matchAll(/\.([a-zA-Z_][\w-]*)/g)) found.add(name);
  }
  return found;
};

test('the pattern accepts BEM names and rejects the rest', () => {
  for (const ok of ['card', 'roll-panel', 'card__title', 'card--unfinished', 'card__title--big', 'card__title-icon'])
    assert.match(ok, bem, ok);
  for (const bad of ['cardTitle', 'card_title', 'Card', 'card__header__title', 'card--a--b', 'card__', '-card', 'card__Title'])
    assert.doesNotMatch(bad, bem, bad);
});

const styled = readdirSync(apps, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => [d.name, join(apps, d.name, 'src')]);
for (const [name, dir] of [...styled, ['packages/app', join(packages, 'app')]])
  test(`${name}'s CSS class names are BEM`, () => {
    const classes = classesIn(dir);
    assert.ok(classes.size > 0, `${name}: found no classes, so the scan is broken`);
    const bad = [...classes].filter((c) => !bem.test(c) && !vendor.test(c)).sort();
    assert.deepEqual(bad, [], `${name}: rename to block__element--modifier (docs/css-naming.md)`);
  });

const codeIn = (dir) =>
  readdirSync(dir, { recursive: true })
    .filter((f) => /\.tsx?$/.test(f) && !f.includes('node_modules') && !/\.test\./.test(f))
    .map((f) => readFileSync(join(dir, f), 'utf8'))
    .join('\n');

// shortcut: a class counts as used when its name is anywhere in the code, also in a comment; upgrade if dead rules get past it.
// shortcut: bfrpg and the landing page are not in the list; add them when they join the shared pages.
for (const app of ['delta-green', 'knave', 'mork-borg', 'mothership', 'stonetop'])
  test(`${app}: each class in the CSS is in the code`, () => {
    const code = codeIn(join(apps, app, 'src')) + codeIn(packages);
    // `score--${id}` in the code covers score--combat.
    const used = (name) =>
      new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(code) || (/--/.test(name) && code.includes(`${name.split('--')[0]}--\${`));
    const dead = [...classesIn(join(apps, app, 'src'))].filter((c) => !used(c) && !vendor.test(c)).sort();
    assert.deepEqual(dead, [], `${app}: delete the rules of these classes`);
  });
