// Node runs the `local-sub.ts` of an app without a bundler, so each import that it reaches must have its full file name.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const root = resolve(import.meta.dirname, '../apps');
const { FIRESTORE_EMULATOR_HOST: _, GOOGLE_APPLICATION_CREDENTIALS: __, ...env } = process.env;

for (const app of readdirSync(root).filter((name) => existsSync(join(root, name, 'scripts/local-sub.ts'))))
  test(`Node loads the premium script of ${app}`, () => {
    const { stderr } = spawnSync('node', ['scripts/local-sub.ts'], { cwd: join(root, app), env, encoding: 'utf8' });
    assert.match(stderr, /Set GOOGLE_APPLICATION_CREDENTIALS/); // it loaded, and refuses to work without the emulator
  });
