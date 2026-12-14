import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, before, test } from 'node:test';

const runner = resolve(import.meta.dirname, 'workspaces.js');
let root;

// A throwaway monorepo with the same shape as this one; each workspace's script prints a marker or fails.
function workspace(path, scripts) {
  mkdirSync(join(root, path), { recursive: true });
  writeFileSync(join(root, path, 'package.json'), JSON.stringify({ name: path.replace('/', '-'), private: true, scripts }));
}
const prints = (marker) => `node -e "console.log('${marker}')"`;
// CHANGED_SINCE cleared: the pre-push hook sets it, and these tests mean every workspace.
const env = { ...process.env, CHANGED_SINCE: '' };
const run = (...args) => spawnSync(process.execPath, [runner, ...args], { cwd: root, encoding: 'utf8', env });

before(() => {
  root = mkdtempSync(join(tmpdir(), 'workspaces-'));
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'tmp', private: true, workspaces: ['apps/*', 'packages/*'] }));
  mkdirSync(join(root, 'apps'));
  mkdirSync(join(root, 'packages'));
  writeFileSync(join(root, 'apps/.gitkeep'), '');
});
after(() => rmSync(root, { recursive: true, force: true }));

test('succeeds when there are no workspaces', () => {
  assert.equal(run('typecheck').status, 0);
});

test('runs the script in workspaces that have it, packages first, and skips the rest', () => {
  workspace('apps/app', { go: prints('RAN-app'), other: prints('RAN-other') });
  workspace('packages/pkg', { go: prints('RAN-pkg') });
  workspace('packages/idle', { unrelated: prints('RAN-idle') });
  const { status, stdout } = run('go');
  assert.equal(status, 0);
  assert.ok(stdout.indexOf('RAN-pkg') !== -1 && stdout.indexOf('RAN-pkg') < stdout.indexOf('RAN-app'), 'packages run before apps');
  assert.ok(!stdout.includes('RAN-other') && !stdout.includes('RAN-idle'));
});

test('a failing workspace does not stop the others, and the run fails naming it', () => {
  workspace('apps/broken', { boom: 'node -e "process.exit(3)"' });
  workspace('apps/fine', { boom: prints('RAN-fine') });
  const { status, stdout, stderr } = run('boom');
  assert.equal(status, 1);
  assert.ok(stdout.includes('RAN-fine'));
  assert.ok(stderr.includes('apps/broken') && !stderr.includes('apps/fine'));
});

test('runs only the workspaces named after the script', () => {
  workspace('apps/named', { pick: prints('RAN-named') });
  workspace('apps/unnamed', { pick: prints('RAN-unnamed') });
  const { status, stdout } = run('pick', 'apps/named');
  assert.equal(status, 0);
  assert.ok(stdout.includes('RAN-named') && !stdout.includes('RAN-unnamed'));
});

test('a named workspace that does not exist fails instead of checking nothing', () => {
  const { status, stderr } = run('pick', 'apps/named/');
  assert.equal(status, 1);
  assert.match(stderr, /No such workspace: apps\/named\//);
});

// A throwaway git repo holding `files` (path to content). affected(ref) is what --affected prints for a branch cut at ref.
function fixtureRepo(files) {
  const repo = mkdtempSync(join(tmpdir(), 'changed-'));
  const git = (...args) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: repo });
  const write = (file, content) => {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), content);
  };
  for (const [file, content] of Object.entries(files)) write(file, content);
  git('init', '-q', '-b', 'dev');
  git('add', '.');
  git('commit', '-q', '-m', 'base');
  const commit = (file) => {
    write(file, 'x');
    git('add', '.');
    git('commit', '-q', '-m', file);
  };
  const affected = (since) =>
    JSON.parse(
      spawnSync(process.execPath, [runner, '--affected'], {
        cwd: repo,
        encoding: 'utf8',
        env: { ...process.env, CHANGED_SINCE: since },
      }).stdout,
    );
  return { repo, git, commit, affected };
}

test('CHANGED_SINCE picks the apps a branch changed, and everything once it changes a file no workspace owns', () => {
  const { repo, git, commit, affected } = fixtureRepo({
    'apps/one/package.json': '{}',
    'apps/two/package.json': '{}',
    'packages/lib/package.json': '{}',
  });
  commit('apps/one/a.ts');
  commit('README.md');
  assert.deepEqual(affected('HEAD~2'), ['apps/one'], 'one app and root Markdown: only that app');
  commit('package-lock.json');
  assert.deepEqual(affected('HEAD~3'), ['apps/one', 'apps/two'], 'a root file: every app');
  assert.deepEqual(affected('no-such-ref'), ['apps/one', 'apps/two'], 'an unknown ref: every app');
  git('mv', 'apps/one/a.ts', 'apps/two/a.ts');
  git('commit', '-q', '-m', 'move');
  assert.deepEqual(affected('HEAD~1'), ['apps/one', 'apps/two'], 'a file moved between apps: both apps');
  rmSync(repo, { recursive: true, force: true });
});

test('a package change picks the apps that use the package, directly, through another package, or by a Functions import', () => {
  const uses = (...names) => JSON.stringify({ dependencies: Object.fromEntries(names.map((n) => [`@dice-jar/${n}`, '*'])) });
  const { repo, commit, affected } = fixtureRepo({
    'apps/four/package.json': JSON.stringify({ devDependencies: { '@dice-jar/dev': '*' } }),
    'apps/one/package.json': uses('lib'),
    'apps/three/package.json': '{}',
    'apps/three/functions/src/index.ts': "import { x } from '../../../../packages/rel';",
    'apps/two/package.json': uses('other'),
    'packages/deep/package.json': '{}',
    'packages/dev/package.json': '{}',
    'packages/lib/package.json': uses('deep'),
    'packages/other/package.json': '{}',
    'packages/rel/package.json': '{}',
    'packages/unused/package.json': '{}',
  });
  const picks = (file) => {
    commit(file);
    return affected('HEAD~1');
  };
  assert.deepEqual(picks('packages/lib/a.ts'), ['apps/one'], 'a dependency in package.json');
  assert.deepEqual(picks('packages/dev/a.ts'), ['apps/four'], 'a devDependency in package.json');
  assert.deepEqual(picks('packages/deep/a.ts'), ['apps/one'], 'a dependency of a dependency');
  assert.deepEqual(picks('packages/rel/a.ts'), ['apps/three'], 'a path import from an app functions/');
  assert.deepEqual(picks('packages/unused/a.ts'), [], 'no app uses it');
  assert.deepEqual(picks('packages/stray.json'), ['apps/four', 'apps/one', 'apps/three', 'apps/two'], 'a file no workspace owns');
  rmSync(repo, { recursive: true, force: true });
});

// The branch guards in .husky/: GitHub's rulesets are the real wall, these catch it earlier on a developer's machine.
const hook = (name) => resolve(import.meta.dirname, '../.husky', name);

test('pre-push refuses to update main on GitHub', () => {
  const input = 'refs/heads/main 1111111 refs/heads/main 2222222\n';
  const { status, stderr } = spawnSync('sh', [hook('pre-push')], { input, encoding: 'utf8' });
  assert.equal(status, 1);
  assert.match(stderr, /Don't push to main/);
});

test('pre-push refuses to push a feature branch onto dev, but dev itself may update dev', () => {
  // A stand-in `npm` that succeeds at once, so the allowed cases do not run the whole check.
  const bin = mkdtempSync(join(tmpdir(), 'npm-'));
  writeFileSync(join(bin, 'npm'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  const push = (input) =>
    spawnSync('sh', [hook('pre-push')], { input, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
  const refused = push('refs/heads/stonetop-x 1111111 refs/heads/dev 2222222\n');
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /onto dev/);
  assert.equal(push('refs/heads/stonetop-x 1111111 refs/heads/stonetop-x 0000000\n').status, 0);
  assert.equal(push('refs/heads/dev 1111111 refs/heads/dev 2222222\n').status, 0);
});

test('pre-commit refuses a commit on main once origin/main exists', () => {
  const repo = mkdtempSync(join(tmpdir(), 'hook-'));
  const git = (...args) =>
    execFileSync(
      'git',
      ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args],
      { cwd: repo },
    );
  git('init', '-q', '-b', 'main');
  git('commit', '-q', '--allow-empty', '-m', 'x');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  const { status, stderr } = spawnSync('sh', [hook('pre-commit')], { cwd: repo, encoding: 'utf8' });
  rmSync(repo, { recursive: true, force: true });
  assert.equal(status, 1);
  assert.match(stderr, /Don't commit to main/);
});
