// Runs an npm script in every workspace that has it, packages before the apps that use them. `npm run --workspaces` fails while there are no workspaces yet.
//   node scripts/workspaces.js <script> [dir...]   only the given workspaces
//   CHANGED_SINCE=<ref> node scripts/workspaces.js <script>   only the workspaces changed since <ref>
//   CHANGED_SINCE=<ref> node scripts/workspaces.js --affected   prints those apps as JSON, for the CI matrix
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const all = ['packages', 'apps'].flatMap((root) =>
  existsSync(root)
    ? readdirSync(root)
        .sort()
        .map((name) => `${root}/${name}`)
    : [],
);

// A change in one app affects only that app. Anything else (packages, root config, the lockfile, scripts, workflows)
// can affect every app, so it runs everything; Markdown outside the apps can't. --no-renames lists a moved file at both
// its old and new path, so the workspace it left is checked too.
function changedSince(ref) {
  const diff = spawnSync('git', ['diff', '--name-only', '--no-renames', `${ref}...HEAD`], { encoding: 'utf8' });
  if (diff.status !== 0) return all; // unknown ref, e.g. origin/dev not fetched: check everything
  const files = diff.stdout.split('\n').filter(Boolean);
  if (files.some((f) => !f.startsWith('apps/') && !f.endsWith('.md'))) return all;
  return all.filter((dir) => files.some((f) => f.startsWith(`${dir}/`)));
}

const [script, ...dirs] = process.argv.slice(2);
const since = process.env.CHANGED_SINCE;
const unknown = dirs.filter((dir) => !all.includes(dir));
if (unknown.length) {
  console.error(`No such workspace: ${unknown.join(', ')}`); // e.g. a typo or a trailing slash, which would otherwise check nothing and pass
  process.exit(1);
}
const selected = dirs.length ? dirs : since ? changedSince(since) : all;

if (script === '--affected') {
  console.log(JSON.stringify(selected.filter((dir) => dir.startsWith('apps/') && existsSync(`${dir}/package.json`))));
  process.exit(0);
}

const failed = [];
// shortcut: spawns npm directly, which fails on native Windows; use WSL, or add shell: true if Windows support is wanted
// shortcut: packages run alphabetically, not by their dependencies on each other; order them once one package needs another built first
for (const dir of all.filter((d) => selected.includes(d))) {
  const pkg = `${dir}/package.json`;
  if (!existsSync(pkg) || !JSON.parse(readFileSync(pkg, 'utf8')).scripts?.[script]) continue;
  if (spawnSync('npm', ['run', script, '-w', dir], { stdio: 'inherit' }).status !== 0) failed.push(dir);
}
if (failed.length) {
  console.error(`\n${script} failed in: ${failed.join(', ')}`);
  process.exit(1);
}
