import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const apps = resolve(import.meta.dirname, '../apps');
// The Dice Jar landing page keeps its own look and its own page width.
const gameApps = readdirSync(apps, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'dice-jar');

const cssFiles = (dir) => readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.css'));

for (const app of gameApps) {
  const src = join(apps, app.name, 'src');

  test(`${app.name} imports the shared layout tokens`, () => {
    assert.match(readFileSync(join(src, 'main.tsx'), 'utf8'), /^import '@dice-jar\/browser\/layout\.css';$/m);
  });

  // An app may override --page-w, but the line says why.
  test(`${app.name} explains each --page-w override`, () => {
    for (const file of cssFiles(src))
      for (const line of readFileSync(join(src, file), 'utf8').split('\n'))
        if (/^\s*--page-w\s*:/.test(line))
          assert.match(line, /\/\*.+\*\//, `${app.name}/${file}: say why --page-w differs from the shared value`);
  });
}
