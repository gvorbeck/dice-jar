import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '../..');

// The browser tests cannot see this: the development server loads the windows anyway.
describe('the windows downloaded ahead', () => {
  it('are every window that loads on first use', () => {
    const windows = (file: string) =>
      [...readFileSync(join(SRC, file), 'utf8').matchAll(/import\('[^']*\/(\w+Modal)'\)/g)].map((m) => m[1]);
    const lazy = windows('components/modals/LazyModals.tsx');
    expect(lazy.length).toBeGreaterThan(0);
    expect(windows('hooks/data/useAppData.ts').sort()).toEqual(lazy.sort());
  });
});
