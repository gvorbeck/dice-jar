import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(import.meta.dirname);

const file = (path: string) =>
  [path, `${path}.ts`, `${path}.tsx`, join(path, 'index.ts')].find((p) => existsSync(p) && statSync(p).isFile());

/** Every file of this app that the browser loads before it shows a page: static imports only, from main.tsx. */
const startup = (from = join(SRC, 'main.tsx'), seen = new Set<string>()) => {
  if (seen.has(from)) return seen;
  seen.add(from);
  const code = readFileSync(from, 'utf8');
  for (const [, type, spec] of code.matchAll(/^(?:import|export)\s+(type\s)?(?:[^'";]*?\sfrom\s+)?'((?:\.|@\/)[^']*)'/gm)) {
    if (type || !spec) continue;
    const to = file(spec.startsWith('@/') ? join(SRC, spec.slice(2)) : resolve(dirname(from), spec));
    if (to && /\.tsx?$|\.json$/.test(to)) startup(to, seen);
  }
  return seen;
};

describe('the first load', () => {
  it('holds no game data and no rules code', () => {
    const heavy = [...startup()].map((f) => f.slice(SRC.length + 1)).filter((f) => /^(data|utils|validation)\//.test(f));
    expect(heavy).toEqual([]);
  });
});
