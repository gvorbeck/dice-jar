import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';

const root = resolve(import.meta.dirname, '..');
const sources = [...readdirSync(join(root, 'apps')).map((app) => join(root, 'apps', app, 'src')), join(root, 'packages')].filter(
  existsSync,
);

// Markdown holds text, and text holds markdown: this one loop is the recursion itself.
const RECURSION = 'apps/stonetop/src/lib/parseMarkdown.tsx';

const isCode = (file) => /\.tsx?$/.test(file) && !/(\.test\.|node_modules|coverage)/.test(file);

const fileAt = (base) =>
  ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((end) => base + end).find((path) => existsSync(path) && statSync(path).isFile());

// The files a module loads when it loads. A type import and a dynamic import load nothing then.
function loads(file, src) {
  const found = [];
  for (const [, clause, spec] of readFileSync(file, 'utf8').matchAll(
    /^(?:import|export)\s+(?!type\b)(?:([^;'"]*?)\s+from\s+)?['"]([^'"]+)['"]/gm,
  )) {
    const names = clause?.match(/^\{([^}]*)\}$/s)?.[1];
    if (names && names.split(',').every((name) => /^\s*(type\s|$)/.test(name))) continue;
    const base = spec.startsWith('@/') ? join(src, spec.slice(2)) : spec.startsWith('.') && resolve(dirname(file), spec);
    const target = base && fileAt(base);
    if (target && isCode(target)) found.push(target);
  }
  return found;
}

function loopsIn(src) {
  const graph = new Map(
    readdirSync(src, { recursive: true })
      .map((name) => join(src, name))
      .filter((file) => isCode(file) && statSync(file).isFile())
      .map((file) => [file, loads(file, src)]),
  );
  const done = new Set();
  const path = [];
  const loops = [];
  const visit = (file) => {
    if (path.includes(file)) {
      const loop = path.slice(path.indexOf(file)).map((f) => relative(root, f));
      if (!loop.includes(RECURSION)) loops.push(loop.join(' -> '));
      return;
    }
    if (done.has(file)) return;
    path.push(file);
    for (const next of graph.get(file) ?? []) visit(next);
    path.pop();
    done.add(file);
  };
  for (const file of graph.keys()) visit(file);
  return loops;
}

for (const src of sources)
  test(`${relative(root, src)} has no import loop`, () => {
    assert.deepEqual(loopsIn(src), []);
  });
