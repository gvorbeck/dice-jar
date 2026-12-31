// Starts every app at once, each in its own browser tab, against one local emulator. `npm run all:local` and `npm run all:local-sub` call it.
//   node scripts/local-all.js [--sub]   inside `firebase emulators:exec`; --sub opens a premium game in each app that sells premium
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '../apps');
const sub = process.argv.includes('--sub');
const { GCLOUD_PROJECT: _, ...env } = process.env; // the emulator names one project here, and each app seeds its own

// Finder leaves a .DS_Store beside the apps.
const apps = readdirSync(root)
  .filter((name) => existsSync(join(root, name, 'package.json')))
  .sort();
const servers = [];
for (const [i, name] of apps.entries()) {
  const app = join(root, name);
  const rules = join(app, 'firestore.rules');
  // The emulator reads the rules of one app only.
  // shortcut: a change in the rules of another app needs a restart here; use the `:local` script of that app to work on its rules.
  if (existsSync(rules)) {
    const answer = await fetch(`http://${env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/demo-${name}:securityRules`, {
      method: 'PUT',
      body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: readFileSync(rules, 'utf8') }] } }),
    });
    if (!answer.ok) throw new Error(`${name}: ${await answer.text()}`);
  }
  const seed = join(app, 'scripts/local-sub.ts');
  const premium = sub && existsSync(seed);
  if (premium && spawnSync('node', [seed], { cwd: app, env, stdio: 'inherit' }).status !== 0) process.exit(1);
  // A port for each app, so that a browser keeps its list of games.
  const server = await createServer({
    root: app,
    mode: 'emulator',
    server: { port: 5173 + i, open: premium ? '/g/supporter-demo' : true },
  });
  servers.push([name, await server.listen()]);
}
for (const [name, server] of servers) console.log(name.padEnd(12), server.resolvedUrls.local[0]);
