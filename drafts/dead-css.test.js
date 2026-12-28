// Step 2d moves this file to scripts/ and deletes the classes that it finds. Until then it fails.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const root = process.env.ROOT ?? resolve(import.meta.dirname, '..');
const read = (dir, ends) =>
  readdirSync(join(root, dir), { recursive: true })
    .filter((f) => ends.test(f) && !f.includes('node_modules') && !/\.test\./.test(f))
    .map((f) => readFileSync(join(root, dir, f), 'utf8'))
    .join('\n');
const shared = read('packages', /\.tsx?$/);
const vendor = /^(ProseMirror|tsqd-)/;

// shortcut: a class counts as used when its name is anywhere in the code, also in a comment. Upgrade if dead rules get past it.
for (const app of ['delta-green', 'knave', 'mork-borg', 'mothership', 'stonetop'])
  test(`${app}: each class in the CSS is in the code`, () => {
    const code = read(`apps/${app}/src`, /\.tsx?$/) + shared;
    const css = read(`apps/${app}/src`, /\.css$/).replace(/\/\*[\s\S]*?\*\/|url\((?:"[^"]*"|'[^']*'|[^)]*)\)|"[^"]*"|'[^']*'/g, '');
    const names = new Set([...css.matchAll(/\.([a-zA-Z_][\w-]*)/g)].map((m) => m[1]));
    // `score--${id}` in the code covers score--combat.
    const used = (name) =>
      new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(code) || (/--/.test(name) && code.includes(`${name.split('--')[0]}--\${`));
    assert.deepEqual(
      [...names].filter((n) => !used(n) && !vendor.test(n)),
      [],
    );
  });
