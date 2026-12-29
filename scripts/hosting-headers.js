// The security headers of every app's firebase.json: one baseline plus what each app adds. `node scripts/hosting-headers.js` replaces the whole `hosting.headers` list of each file with them; the test fails on a drift.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const recaptcha = 'https://www.google.com/recaptcha/';
// Firebase Auth: Google sign-in in bfrpg, and the anonymous sign-in of a locked game's members.
const auth = ['https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com'];

// The directives of the Content-Security-Policy, in output order.
const policy = {
  'default-src': ["'self'"],
  'script-src': ["'self'", recaptcha, 'https://www.gstatic.com/recaptcha/'],
  // shortcut: 'unsafe-inline' stays, React Aria adds a <style> at run time and a static host sends no nonce, upgrade to a hash for each <style>.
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

// What one app adds. `noindex` is the path or paths of the shared pages, which a search engine skips. `headers` replaces a baseline value.
const apps = {
  bfrpg: {
    noindex: ['/u/*/c/**', '/u/*/g/**'],
    headers: { 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups' }, // the Google sign-in popup needs to talk back to the page
    policy: {
      'script-src': ['https://apis.google.com'],
      'img-src': ['https://firebasestorage.googleapis.com'],
      'connect-src': auth,
      'frame-src': ['https://codex-quest.firebaseapp.com'],
    },
  },
  'delta-green': {
    noindex: '/g/**',
    policy: {
      'connect-src': ['https://us-central1-codename-dg.cloudfunctions.net', 'https://us-east1-codename-dg.cloudfunctions.net', ...auth],
    },
  },
  knave: { noindex: '/g/**', policy: { 'connect-src': ['https://us-east1-glyph-quest.cloudfunctions.net', ...auth] } },
  'mork-borg': { noindex: '/g/**', policy: { 'connect-src': ['https://us-east1-corpseroll-4a4e4.cloudfunctions.net', ...auth] } },
  mothership: { noindex: '/g/**', policy: { 'connect-src': ['https://us-east1-flatline-cac94.cloudfunctions.net', ...auth] } },
  stonetop: {
    noindex: ['/g/**', '/game/**'],
    policy: {
      'connect-src': ['https://us-east1-stonetop-d76fb.cloudfunctions.net', 'https://firebaseinstallations.googleapis.com', ...auth],
    },
  },
};

const entries = (object) => Object.entries(object).map(([key, value]) => ({ key, value }));

export function headersFor(app, extra = apps[app]) {
  if (!extra?.noindex) throw new Error(`${app} needs an entry with noindex in scripts/hosting-headers.js`);
  const unknown = Object.keys(extra.policy ?? {}).filter((directive) => !(directive in policy));
  if (unknown.length) throw new Error(`${app} adds to ${unknown.join(', ')}, which the baseline policy lacks`);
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
    ...[extra.noindex].flat().map((source) => ({ source, headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] })),
    { source: '/assets/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
  ];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(import.meta.dirname, '..');
  const files = Object.keys(apps).map((app) => join(root, 'apps', app, 'firebase.json'));
  const configs = Object.keys(apps).map((app, i) => {
    const config = JSON.parse(readFileSync(files[i], 'utf8')); // a missing file stops the run before any write
    config.hosting.headers = headersFor(app);
    return config;
  });
  files.forEach((file, i) => writeFileSync(file, `${JSON.stringify(configs[i], null, 2)}\n`));
  execFileSync('npx', ['prettier', '--write', ...files], { cwd: root, stdio: 'inherit' }); // the files keep the repo's format
}
