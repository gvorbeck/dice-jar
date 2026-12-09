// Runs an npm script in every workspace that has it, packages before the apps that use them. `npm run --workspaces` fails while there are no workspaces yet.
//   node scripts/workspaces.js <script> [dir...]   only the given workspaces
//   CHANGED_SINCE=<ref> node scripts/workspaces.js <script>   only the workspaces changed since <ref>, and those that use them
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

// The packages a workspace uses: its @dice-jar/* dependencies, plus any an app's functions/ imports by path (functions/ is
// not a workspace, so its imports are not in package.json).
// shortcut: reads dependencies and devDependencies, and only functions/src for path imports; widen it when a package is used another way.
function usedPackages(dir) {
  const manifest = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8'));
  const used = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })
    .filter((name) => name.startsWith('@dice-jar/'))
    .map((name) => `packages/${name.slice('@dice-jar/'.length)}`);
  const functionsSrc = `${dir}/functions/src`;
  if (existsSync(functionsSrc)) {
    for (const file of readdirSync(functionsSrc, { recursive: true, encoding: 'utf8' })) {
      if (!/\.[cm]?[jt]sx?$/.test(file)) continue;
      for (const [, name] of readFileSync(`${functionsSrc}/${file}`, 'utf8').matchAll(/\.\.\/packages\/([\w-]+)/g))
        used.push(`packages/${name}`);
    }
  }
  return used.filter((pkg) => all.includes(pkg));
}

// The workspaces to check for the changed ones: those themselves, plus every workspace that uses one of them, directly or
// through another package. A file that no workspace owns (root config, the lockfile, scripts, workflows) can affect every
// app, so it selects everything; Markdown outside the workspaces can't. --no-renames lists a moved file at both its old
// and new path, so the workspace it left is checked too.
function changedSince(ref) {
  const diff = spawnSync('git', ['diff', '--name-only', '--no-renames', `${ref}...HEAD`], { encoding: 'utf8' });
  if (diff.status !== 0) return all; // unknown ref, e.g. origin/dev not fetched: check everything
  const files = diff.stdout.split('\n').filter(Boolean);
  const owner = (file) => all.find((dir) => file.startsWith(`${dir}/`));
  if (files.some((file) => !owner(file) && !file.endsWith('.md'))) return all;
  const affected = new Set(files.map(owner).filter(Boolean));
  const uses = new Map(all.map((dir) => [dir, usedPackages(dir)]));
  // Repeat until nothing new joins, so a chain of packages (app, browser, stale-build) is followed to its end.
  for (let grew = true; grew;) {
    grew = false;
    for (const dir of all) {
      if (!affected.has(dir) && uses.get(dir).some((used) => affected.has(used))) {
        affected.add(dir);
        grew = true;
      }
    }
  }
  return all.filter((dir) => affected.has(dir));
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
