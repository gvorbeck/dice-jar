// One baseline for the security headers of every app's firebase.json, plus what each app adds. A header change is made here.
//   node scripts/hosting-headers.js   writes the headers into each app's firebase.json
// scripts/hosting-headers.test.js fails when a firebase.json differs from this file.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const recaptcha = 'https://www.google.com/recaptcha/';

// The directives of the Content-Security-Policy, in output order.
const policy = {
  'default-src': ["'self'"],
  'script-src': ["'self'", recaptcha, 'https://www.gstatic.com/recaptcha/'],
  // shortcut: 'unsafe-inline' stays. React Aria's usePress adds a <style> at run time, and bfrpg's index.html and every 404.html hold one. A static host sends no nonce. Upgrade: a hash for each <style>.
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:'],
  'font-src': ["'self'"],
  'connect-src': [
    "'self'",
    'https://dicejar.games',
    'https://firestore.googleapis.com',
    'https://firebaseappcheck.googleapis.com',
    'https://content-firebaseappcheck.googleapis.com',
    recaptcha,
  ],
  'frame-src': [recaptcha, 'https://recaptcha.google.com/recaptcha/'],
  'frame-ancestors': ["'none'"],
  'base-uri': ["'self'"],
  'object-src': ["'none'"],
  'form-action': ["'self'"],
};

const headers = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

// What one app adds. `noindex` is the path of a shared character, which a search engine skips. `headers` replaces a baseline value.
const apps = {
  bfrpg: {
    noindex: '/u/*/g/**',
    headers: { 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups' }, // the Google sign-in popup needs to talk back to the page
    policy: {
      'script-src': ['https://apis.google.com'],
      'img-src': ['https://firebasestorage.googleapis.com'],
      'connect-src': ['https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com'],
      'frame-src': ['https://codex-quest.firebaseapp.com'],
    },
  },
  'delta-green': { noindex: '/g/**', policy: { 'connect-src': ['https://us-central1-codename-dg.cloudfunctions.net'] } },
  knave: { noindex: '/g/**', policy: { 'connect-src': ['https://us-east1-glyph-quest.cloudfunctions.net'] } },
  'mork-borg': { noindex: '/g/**', policy: { 'connect-src': ['https://us-east1-corpseroll-4a4e4.cloudfunctions.net'] } },
  mothership: { noindex: '/g/**', policy: { 'connect-src': ['https://us-east1-flatline-cac94.cloudfunctions.net'] } },
  stonetop: {
    noindex: '/game/**',
    policy: { 'connect-src': ['https://us-east1-stonetop-d76fb.cloudfunctions.net', 'https://firebaseinstallations.googleapis.com'] },
  },
};

const entries = (object) => Object.entries(object).map(([key, value]) => ({ key, value }));

export function headersFor(app) {
  const extra = apps[app];
  if (!extra) throw new Error(`${app} has no entry in scripts/hosting-headers.js`);
  const csp = Object.entries(policy)
    .map(([directive, sources]) => [directive, ...sources, ...(extra.policy?.[directive] ?? [])].join(' '))
    .join('; ');
  return [
    {
      source: '**',
      headers: [
        { key: 'Cache-Control', value: 'no-cache' },
        { key: 'Content-Security-Policy', value: csp },
        ...entries({ ...headers, ...extra.headers }),
      ],
    },
    { source: extra.noindex, headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
    { source: '/assets/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
  ];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(import.meta.dirname, '..');
  const files = Object.keys(apps)
    .map((app) => join(root, 'apps', app, 'firebase.json'))
    .filter((file) => existsSync(file));
  for (const file of files) {
    const config = JSON.parse(readFileSync(file, 'utf8'));
    config.hosting.headers = headersFor(file.split('/').at(-2));
    writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`);
  }
  execFileSync('npx', ['prettier', '--write', ...files], { stdio: 'inherit' }); // the files keep the repo's format
}
