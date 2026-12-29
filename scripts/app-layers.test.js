import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';

const root = resolve(import.meta.dirname, '..');
const shared = join(root, 'packages/app');
const apps = readdirSync(join(root, 'apps'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'dice-jar')
  .map((d) => d.name);
const read = (file) => readFileSync(file, 'utf8');
const code = readdirSync(shared).filter((f) => /\.(tsx?|css)$/.test(f) && !f.includes('.test.'));

/** What a file imports when it loads. An `import type` and an `import()` load nothing then. */
const valueImports = (src) =>
  [...src.matchAll(/^(?:import|export)\s+(?!type\b)(?:[^;'"]*?\s+from\s+)?['"]([^'"]+)['"]/gm)].map(([, spec]) => spec);

test('the scan finds value imports only', () => {
  const src = `import a from 'a';\nimport type { B } from 'b';\nimport {\n  c,\n} from 'c';\nimport 'd';\nexport { e } from 'e';\nconst f = () => import('f');`;
  assert.deepEqual(valueImports(src), ['a', 'c', 'd', 'e']);
});

// The layers of AGENTS.md. A package imports from its own layer and from the layers under it, a type too.
const LAYERS = [
  ['budget', 'clamp', 'dice', 'diff', 'discord-bot', 'firebase', 'game-id', 'supporter'], // base: servers use it too, so no screen parts
  ['browser'], // controls
  ['app'], // pages
];
const TOOLS = ['admin', 'e2e-helpers']; // scripts and tests only
const layerOf = (name) => LAYERS.findIndex((layer) => layer.includes(name));
const packages = readdirSync(join(root, 'packages'));
const packageCode = (name) => readdirSync(join(root, 'packages', name)).filter((f) => /\.tsx?$/.test(f) && !/\.(test|config)\./.test(f));
/** Every module that a file names, with types and `import()`. */
const allImports = (src) => [...src.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"]([^'"]+)['"]/g)].map(([, spec]) => spec);
const packageIn = (spec) => spec.match(/^@dice-jar\/([\w-]+)/)?.[1] ?? spec.match(/^\.\.\/([\w-]+)/)?.[1];

test('every package has a layer', () => {
  assert.deepEqual([...LAYERS.flat(), ...TOOLS].sort(), packages.sort());
});

for (const name of LAYERS.flat())
  test(`packages/${name} imports from its own layer and the layers under it`, () => {
    for (const file of packageCode(name))
      for (const spec of allImports(read(join(root, 'packages', name, file)))) {
        const used = packageIn(spec);
        if (used) assert.ok(layerOf(used) !== -1 && layerOf(used) <= layerOf(name), `packages/${name}/${file} imports ${spec}`);
      }
  });

test('the base layer has no screen parts, and the controls know no saving', () => {
  const none = (name, pattern) => {
    for (const file of packageCode(name))
      for (const spec of allImports(read(join(root, 'packages', name, file))))
        assert.doesNotMatch(spec, pattern, `packages/${name}/${file}`);
  };
  for (const name of LAYERS[0]) {
    none(name, /^react/);
    assert.deepEqual(
      packageCode(name).filter((f) => f.endsWith('.tsx')),
      [],
      `packages/${name}`,
    );
  }
  none('browser', /^(firebase|zod|@dice-jar\/(firebase|supporter|discord-bot))/);
});

test('packages/app imports nothing from an app', () => {
  for (const file of code) assert.doesNotMatch(read(join(shared, file)), /(from|import)\s*\(?\s*['"](@\/|[./]*apps\/)/, file);
});

// The name in the page and the name of the folder: a shared page that knows its game is a page of one game.
test('packages/app holds the name of no game', () => {
  const names = apps.flatMap((app) => [app, read(join(root, 'apps', app, 'index.html')).match(/og:site_name" content="([^"]+)"/)[1]]);
  for (const file of code)
    for (const name of names) assert.ok(!read(join(shared, file)).toLowerCase().includes(name.toLowerCase()), `${file} holds "${name}"`);
});

test('packages/app/types.ts imports types only', () => {
  assert.deepEqual(valueImports(read(join(shared, 'types.ts'))), []);
});

// game.ts is in the first download of every page.
const HEAVY = /^(firebase|zod|react-aria|@dice-jar\/(firebase|supporter|app\/firebase))/;
const MOST = 16_000;
const fileAt = (base) => ['.ts', '.tsx', '/index.ts'].map((end) => base + end).find(existsSync);
for (const app of apps.filter((a) => existsSync(join(root, 'apps', a, 'src/game.ts'))))
  test(`${app}: src/game.ts loads nothing heavy`, () => {
    const src = join(root, 'apps', app, 'src');
    const seen = new Set();
    const visit = (file) => {
      if (seen.has(file)) return;
      seen.add(file);
      for (const spec of valueImports(read(file))) {
        assert.doesNotMatch(spec, HEAVY, `${relative(root, file)} imports ${spec}: load it with import()`);
        const base = spec.startsWith('@/') ? join(src, spec.slice(2)) : spec.startsWith('.') && resolve(dirname(file), spec);
        const next = base && fileAt(base);
        if (next) visit(next);
      }
    };
    visit(join(src, 'game.ts'));
    const size = [...seen].reduce((sum, file) => sum + read(file).length, 0);
    assert.ok(size < MOST, `${app}: game.ts and the files that it loads hold ${size} characters, and ${MOST} is the most`);
  });
