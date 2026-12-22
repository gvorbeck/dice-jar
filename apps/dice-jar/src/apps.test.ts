import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APPS, host } from './apps';

describe('APPS', () => {
  it('links every live app over https, at its site root', () => {
    for (const { url } of APPS.filter((a) => a.url)) expect(url).toMatch(/^https:\/\/[^/]+\/$/);
  });

  it('lists the apps alphabetically by name', () => {
    const names = APPS.map((a) => a.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
  });

  it('names each app once', () => {
    expect(new Set(APPS.map((a) => a.name)).size).toBe(APPS.length);
  });
});

describe('host', () => {
  it('drops the scheme and path', () => {
    expect(host('https://hearthfire.camp/')).toBe('hearthfire.camp');
  });
});

// Crawlers that do not run JavaScript read these two copies of the list (issue #228).
describe.each([
  ['index.html', (name: string, url: string) => `<a href="${url}">${name}</a>`],
  ['public/llms.txt', (name: string, url: string) => `- [${name}](${url}):`],
])('%s', (file, link) => {
  const text = readFileSync(file, 'utf8');

  it.each(APPS.filter((a) => a.url))('links $name', ({ name, url }) => {
    expect(text).toContain(link(name, url!));
  });
});
