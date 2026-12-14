import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const root = resolve(import.meta.dirname, '..');
const dirs = ['.', ...['apps', 'packages'].flatMap((group) => readdirSync(join(root, group)).map((name) => `${group}/${name}`))];
// An app's functions/ is not a workspace, but it has its own manifest.
const manifests = dirs.flatMap((dir) => [dir, `${dir}/functions`]).filter((dir) => existsSync(join(root, dir, 'package.json')));

// shortcut: a peerDependencies range counts like any other, so a peer range wider than its devDependencies copy fails; add an exception if one is meant to be wider.
const ranges = new Map(); // dependency name -> range -> the manifests that ask for it
for (const dir of manifests) {
  const manifest = JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8'));
  for (const section of ['dependencies', 'devDependencies', 'peerDependencies'])
    for (const [name, range] of Object.entries(manifest[section] ?? {})) {
      if (range === '*') continue; // a workspace package, always the one in this repo
      const byRange = ranges.get(name) ?? new Map();
      byRange.set(range, [...(byRange.get(range) ?? []), dir]);
      ranges.set(name, byRange);
    }
}

// shortcut: an exception skips the whole dependency, so a third range would pass; list the allowed ranges here if that happens.
const exceptions = {
  // typescript-eslint 8 does not allow typescript 7, so the root stays on 5. Drop this with the typescript ignore in .github/dependabot.yml.
  typescript: 'root on 5, functions/ on 7',
};

test('one dependency has one range in every manifest', () => {
  const drift = [...ranges]
    .filter(([name, byRange]) => byRange.size > 1 && !(name in exceptions))
    .map(([name, byRange]) => `${name}: ${[...byRange].map(([range, where]) => `${range} in ${where.join(', ')}`).join('; ')}`);
  assert.deepEqual(drift, [], 'use one range for each dependency, or give the reason in `exceptions`');
});

test('every exception is still needed', () => {
  for (const name of Object.keys(exceptions))
    assert.ok(ranges.get(name)?.size > 1, `${name} has one range now: delete it from \`exceptions\``);
});
