import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { applyWrites, nextVersion, planBumps, publishedBase } from '../scripts/bump-version.mjs';

// Fixture sources are assembled at runtime so the repo-wide ?v= scans in the
// other tests (and the bump script itself) never read them as real imports.
const FROM = ['fr', 'om'].join('');
const SRC = ['sr', 'c='].join('');
const HREF = ['hr', 'ef='].join('');
const imp = (name, path, v) => `import { ${name} } ${FROM} '${path}?v=${v}';\n`;

function makeRepo() {
  const root = mkdtempSync(join(tmpdir(), 'bump-version-'));
  const files = {
    'index.html': `<link rel="stylesheet" ${HREF}"app/fx_style.css?v=2.0">\n`
      + `<link rel="modulepreload" ${HREF}"app/fx_entry.js?v=1.0">\n`
      + `<script type="module" ${SRC}"app/fx_entry.js?v=1.0"></script>\n`,
    'app/fx_entry.js': imp('leaf', './fx_leaf.js', '3.9') + imp('core', '../js/fx_core.js', '9.9'),
    'app/fx_leaf.js': 'export const leaf = 1;\n',
    'app/fx_style.css': 'body{color:red}\n',
    'js/fx_core.js': imp('util', './fx_util.js', '9.9') + 'export const core = util;\n',
    'js/fx_util.js': 'export const util = 1;\n',
    'tests/core.test.mjs': "const RELEASE_MODULE_VERSION = '9.9';\n",
    'tests/pins.test.mjs': `const a = /${SRC}"app\\/fx_entry\\.js\\?v=1\\.0"/;\nconst b = 'fx_leaf.js?v=3.9';\n`
  };
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  const git = (...args) => execFileSync('git', ['-c', 'init.defaultBranch=main', '-c', 'user.name=fixture',
    '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd: root, stdio: 'pipe' });
  git('init', '-q');
  git('add', '-A');
  git('commit', '-qm', 'base');
  return { root, git, read: (f) => readFileSync(join(root, f), 'utf8'), edit: (f, extra) => writeFileSync(join(root, f), readFileSync(join(root, f), 'utf8') + extra) };
}

const summary = (bumps) => Object.fromEntries([...bumps].map(([t, { from, to }]) => [t.split('\\').join('/'), `${from}->${to}`]));

test('nextVersion steps by a tenth and carries into the next whole number', () => {
  assert.equal(nextVersion('9.9'), '10.0');
  assert.equal(nextVersion('1.0'), '1.1');
  assert.equal(nextVersion('12'), '12.1');
  assert.throws(() => nextVersion('1.2.3'));
});

test('a changed leaf module bumps itself and its importers up to the HTML, test pins included', () => {
  const repo = makeRepo();
  try {
    repo.edit('app/fx_leaf.js', '// changed\n');
    const { bumps, writes } = planBumps({ root: repo.root });
    assert.deepEqual(summary(bumps), { 'app/fx_leaf.js': '3.9->4.0', 'app/fx_entry.js': '1.0->1.1' });
    applyWrites(writes, repo.root);
    assert.match(repo.read('app/fx_entry.js'), /fx_leaf\.js\?v=4\.0'/);
    assert.match(repo.read('app/fx_entry.js'), /fx_core\.js\?v=9\.9'/, 'core keeps its release version');
    assert.equal((repo.read('index.html').match(/fx_entry\.js\?v=1\.1"/g) || []).length, 2, 'script src and modulepreload both move');
    assert.match(repo.read('tests/pins.test.mjs'), /fx_entry\\\.js\\\?v=1\\\.1/);
    assert.match(repo.read('tests/pins.test.mjs'), /'fx_leaf\.js\?v=4\.0'/);
    assert.equal(planBumps({ root: repo.root }).bumps.size, 0, 'a second run changes nothing');
  } finally {
    rmSync(repo.root, { recursive: true, force: true });
  }
});

test('a core change moves every core module and the release constant together', () => {
  const repo = makeRepo();
  try {
    repo.edit('js/fx_util.js', '// changed\n');
    const { bumps, writes } = planBumps({ root: repo.root });
    assert.deepEqual(summary(bumps), { 'js/fx_util.js': '9.9->10.0', 'js/fx_core.js': '9.9->10.0', 'app/fx_entry.js': '1.0->1.1' });
    applyWrites(writes, repo.root);
    assert.match(repo.read('tests/core.test.mjs'), /RELEASE_MODULE_VERSION = '10\.0'/);
    assert.match(repo.read('app/fx_entry.js'), /fx_leaf\.js\?v=3\.9'/, 'unchanged leaf keeps its version');
  } finally {
    rmSync(repo.root, { recursive: true, force: true });
  }
});

test('a stylesheet change only rewrites the pages that link it', () => {
  const repo = makeRepo();
  try {
    repo.edit('app/fx_style.css', 'p{}\n');
    const { bumps, writes } = planBumps({ root: repo.root });
    assert.deepEqual(summary(bumps), { 'app/fx_style.css': '2.0->2.1' });
    assert.deepEqual(writes.map(([f]) => f), ['index.html']);
  } finally {
    rmSync(repo.root, { recursive: true, force: true });
  }
});

test('mismatched ?v= strings for one module stop the bump with a clear error', () => {
  const repo = makeRepo();
  try {
    repo.edit('js/fx_core.js', imp('leaf', '../app/fx_leaf.js', '3.8'));
    assert.throws(() => planBumps({ root: repo.root }), /fx_leaf\.js is imported with more than one \?v=/);
  } finally {
    rmSync(repo.root, { recursive: true, force: true });
  }
});

test('the default base is what is published, so a committed change without a bump is still caught', () => {
  const repo = makeRepo();
  try {
    assert.equal(publishedBase(repo.root), 'HEAD', 'no published branch to compare with');
    repo.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    repo.edit('app/fx_leaf.js', '// changed\n');
    repo.git('commit', '-qam', 'forgot the bump');
    assert.equal(planBumps({ root: repo.root, base: 'HEAD' }).bumps.size, 0, 'HEAD alone sees nothing');
    assert.deepEqual(summary(planBumps({ root: repo.root }).bumps), { 'app/fx_leaf.js': '3.9->4.0', 'app/fx_entry.js': '1.0->1.1' });
  } finally {
    rmSync(repo.root, { recursive: true, force: true });
  }
});

test('the real repo has no pending bumps against its own HEAD when the tree is clean', (t) => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const dirty = execFileSync('git', ['status', '--porcelain', '--', 'index.html', '2d', '3d', 'js', 'css', 'tests'], { cwd: root, encoding: 'utf8' });
  if (dirty.trim()) {
    t.skip('uncommitted changes: npm run check:versions covers work in progress');
    return;
  }
  assert.equal(planBumps().bumps.size, 0);
});
