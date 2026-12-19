import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { headersFor } from './hosting-headers.js';

const apps = resolve(import.meta.dirname, '../apps');
const hosted = readdirSync(apps).filter((name) => existsSync(join(apps, name, 'firebase.json')));

const onDisk = (name) => JSON.parse(readFileSync(join(apps, name, 'firebase.json'), 'utf8')).hosting.headers;

test('every hosted app is found', () => {
  assert.ok(hosted.length >= 6, `found ${hosted.join(', ')}`);
});

for (const name of hosted)
  test(`${name} firebase.json has the headers of the baseline`, () => {
    assert.deepEqual(onDisk(name), headersFor(name), `run "node scripts/hosting-headers.js" to rewrite ${name}/firebase.json`);
  });

test('an app that is not in the list has no headers', () => {
  assert.throws(() => headersFor('no-such-app'), /no-such-app/);
});

test('a directive the baseline lacks is an error', () => {
  assert.throws(() => headersFor('knave', { noindex: '/g/**', policy: { 'worker-src': ["'self'"] } }), /worker-src/);
});

// What no app may loosen.
for (const name of hosted)
  test(`${name} keeps the baseline frame and sniffing headers`, () => {
    const values = Object.fromEntries(onDisk(name)[0].headers.map((h) => [h.key, h.value]));
    assert.equal(values['X-Frame-Options'], 'DENY');
    assert.equal(values['X-Content-Type-Options'], 'nosniff');
  });

for (const name of hosted)
  test(`${name} policy keeps the locked directives`, () => {
    const csp = onDisk(name)[0].headers.find((h) => h.key === 'Content-Security-Policy').value;
    for (const locked of ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"])
      assert.ok(csp.split('; ').includes(locked), `${locked} is in the policy`);
  });
