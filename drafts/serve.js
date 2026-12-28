// Builds the drafts and opens them: `npm run drafts`. Only the build, for the browser checks: `npm run drafts -- --build`.
// No Firebase: a record is in the sessionStorage of its tab, so a new tab starts a new record.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import http from 'node:http';
import { extname, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const PORT = 4300;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
/** The pages of each app that has a draft. */
const PAGES = {
  'mork-borg': ['Corpseroll', { Character: '' }],
  knave: ['Glyph Quest', { Character: '' }],
  mothership: ['Flatline', { Character: '', Ship: '?p=s&s=0' }],
  'delta-green': ['Delta Green', { Agent: '', 'Game panels': '?panels' }],
  stonetop: [
    'Hearthfire',
    {
      'The Blessed': '?s=blessed',
      'The Fox': '?s=fox',
      'The Heavy': '?s=heavy',
      'The Judge': '?s=judge',
      'The Lightbearer': '?s=lightbearer',
      'The Marshal': '?s=marshal',
      'The Ranger': '?s=ranger',
      'The Seeker': '?s=seeker',
      'The Would-be Hero': '?s=would-be-hero',
      Steading: '?p=steading',
      GM: '?p=gm',
      'Game panels': '?panels',
    },
  ],
};

const build = (app) =>
  new Promise((done, fail) => {
    const vite = resolve(root, 'node_modules/vite/bin/vite.js');
    const args = [vite, 'build', '-c', 'drafts/vite.config.ts', '--logLevel', 'error'];
    spawn(process.execPath, args, { cwd: root, env: { ...process.env, APP: app }, stdio: 'inherit' }).on('exit', (code) =>
      code ? fail(new Error(`The build of ${app} failed.`)) : done(),
    );
  });

const index = () => {
  const apps = Object.entries(PAGES).map(([, [name, pages]], i) => {
    const links = Object.entries(pages).map(
      ([page, query]) =>
        `<li><a target="_blank" rel="noopener" href="http://localhost:${PORT + 1 + i}/theme.html${query}">${page}</a></li>`,
    );
    return `<h2>${name}</h2><ul>${links.join('')}</ul>`;
  });
  return `<!doctype html><html lang="en"><head><title>Drafts</title><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body><h1>Drafts of issue 257</h1><p>Each link opens a new tab with a new record. A reload keeps the record.</p>${apps.join('')}</body></html>`;
};

/** One port for each app: the apps use the same storage keys. Only this computer can open it. */
const serve = (port, answer) => http.createServer(answer).listen(port, 'localhost');

await Promise.all(Object.keys(PAGES).map(build));
if (!process.argv.includes('--build')) {
  Object.keys(PAGES).forEach((app, i) => {
    const dist = resolve(root, 'drafts/dist', app);
    const files = new Set(readdirSync(dist, { recursive: true }).map(String));
    serve(PORT + 1 + i, (request, response) => {
      const file = new URL(request.url, 'http://localhost').pathname.slice(1);
      if (!files.has(file) || !existsSync(resolve(dist, file)) || !extname(file)) return response.writeHead(404).end();
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      response.end(readFileSync(resolve(dist, file)));
    });
  });
  serve(PORT, (_, response) => response.writeHead(200, { 'content-type': 'text/html' }).end(index()));
  console.log(`Drafts: http://localhost:${PORT}`);
}
