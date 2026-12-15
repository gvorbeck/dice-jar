import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { SITE } from './site';

it('matches the <title> in index.html', () => {
  const html = readFileSync('index.html', 'utf8');
  expect(html).toContain(`<title>${SITE.home}</title>`);
});
