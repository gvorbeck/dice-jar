import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const apps = resolve(import.meta.dirname, '../apps');
const folders = readdirSync(apps)
  .map((name) => `${name}/functions`)
  .filter((dir) => existsSync(join(apps, dir, 'package-lock.json')));

// An app's functions/ is not a workspace, so Dependabot bumps each lockfile on its own. Same manifest, same lockfile keeps a security fix from reaching only some apps.
test('functions folders with the same manifest have the same lockfile', () => {
  const byManifest = new Map(); // manifest text -> lockfile text -> the folders
  for (const dir of folders) {
    const manifest = readFileSync(join(apps, dir, 'package.json'), 'utf8');
    const lock = readFileSync(join(apps, dir, 'package-lock.json'), 'utf8');
    const byLock = byManifest.get(manifest) ?? new Map();
    byLock.set(lock, [...(byLock.get(lock) ?? []), dir]);
    byManifest.set(manifest, byLock);
  }
  const drift = [...byManifest.values()]
    .filter((byLock) => byLock.size > 1)
    .map((byLock) => [...byLock.values()].map((dirs) => dirs.join(', ')).join(' | '));
  assert.deepEqual(drift, [], 'run `npm install` in one folder, then copy its package-lock.json to the others with the same package.json');
});
