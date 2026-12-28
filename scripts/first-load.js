// The gzip size of the JavaScript and CSS that one page loads first: `node scripts/first-load.js <app> <page file>`, for example `mork-borg pages/Home.tsx`.
// Build first: `npx vite build --manifest` in the app. `npm run first-load -- <app> <page file>` runs it too.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const [app, ...pages] = process.argv.slice(2);
const dist = process.env.DIST ?? `apps/${app}/dist`;
const manifest = JSON.parse(readFileSync(`${dist}/.vite/manifest.json`, 'utf8'));
const files = new Set();
const visit = (key) => {
  const { file, css = [], imports = [] } = manifest[key];
  if (files.has(file)) return;
  [file, ...css].forEach((f) => files.add(f));
  imports.forEach(visit);
};
visit('index.html');
for (const page of pages) visit(Object.keys(manifest).find((key) => key.endsWith(page)) ?? page);
const bytes = [...files].reduce((sum, f) => sum + gzipSync(readFileSync(`${dist}/${f}`)).length, 0);
console.log(`${app} ${pages.join(' + ')}: ${(bytes / 1000).toFixed(1)} kB gzip in ${files.size} files`);
