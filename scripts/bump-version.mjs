#!/usr/bin/env node
// Cache-busting version bumps for the ?v= query strings.
//
// Every module and stylesheet is loaded with a ?v= query, and GitHub Pages
// lets browsers cache each URL for minutes. So a changed file needs a new
// version, and every file whose import line changes because of that needs
// one too, all the way up to the HTML entry points. This script does that
// cascade, compared with a git base: what is published, meaning the commit where
// this branch left origin/main (HEAD when there is no such branch). Players hold
// the published files, so a change that is already committed still counts:
//
//   npm run bump                  bump every file changed since then, cascading
//   npm run bump -- <file> ...    also treat the named files as changed
//   npm run bump -- --dry-run     print the bumps without writing
//   npm run bump -- --base <ref>  compare with <ref> instead
//   npm run check:versions        exit 1 when a changed file still needs a bump
//
// Rules it keeps:
// - Versions step by 0.1 (9.9 -> 10.0). A file already bumped since the base
//   is left alone, so running the script twice changes nothing.
// - Core modules (js/) share one release version: if any of them changes,
//   all of them move together and RELEASE_MODULE_VERSION in
//   tests/core.test.mjs follows.
// - Version pins that tests spell out by hand (a file name followed by ?v=,
//   plain or regex-escaped) follow their module.
// - New files keep the version their author gave them.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_DIRS = new Set(['node_modules', '.git', '.claude', '.github', 'legacy', 'lib', '_site', '_site_test']);
const SCANNED = /\.(?:m?js|html|css)$/;
const CORE_PREFIX = `js${sep}`;
const TESTS_PREFIX = `tests${sep}`;
const CORE_TEST = join('tests', 'core.test.mjs');
const RELEASE_RE = /(const RELEASE_MODULE_VERSION = ')([^']+)(')/;
// Quote-delimited specifier with a ?v= query, after from / import( / import / src= / href= / @import.
const SPECIFIER_RE = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\bsrc\s*=\s*|\bhref\s*=\s*|@import\s+(?:url\(\s*)?)(['"])([^'"?]+?\.(?:m?js|css))\?v=([^'"]+)\2/g;

export function nextVersion(version) {
  let tenths;
  if (/^\d+\.\d$/.test(version)) tenths = Math.round(Number(version) * 10);
  else if (/^\d+$/.test(version)) tenths = Number(version) * 10;
  else throw new Error(`cannot step version "${version}" (expected N or N.N)`);
  return ((tenths + 1) / 10).toFixed(1);
}

const one = (set) => (set && set.size === 1 ? [...set][0] : null);
const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isRemote = (spec) => /^[a-z]+:/i.test(spec) || spec.startsWith('/');
const posix = (file) => file.split(sep).join('/');

function walk(root, dir = root, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(root, path, out);
    } else if (SCANNED.test(entry.name)) {
      out.push(relative(root, path));
    }
  }
  return out;
}

// target (root-relative path of an existing file) -> Set of ?v= strings used for it.
function versionsIn(root, sources) {
  const versions = new Map();
  for (const [file, text] of sources) {
    for (const m of text.matchAll(SPECIFIER_RE)) {
      if (isRemote(m[3])) continue;
      const target = relative(root, resolve(root, dirname(file), m[3]));
      if (!existsSync(join(root, target))) continue; // e.g. an HTML snippet quoted inside a test
      if (!versions.has(target)) versions.set(target, new Set());
      versions.get(target).add(m[4]);
    }
  }
  return versions;
}

// Points every specifier of `target` at `to`, plus the hand-written pins in tests.
function rewrite(root, sources, target, from, to, pinsByName) {
  const name = basename(target);
  const plainPin = new RegExp(`(?<![\\w.-])${escapeRe(name)}\\?v=${escapeRe(from)}(?!\\.?\\d)`, 'g');
  const escapedPin = new RegExp(`(?<![\\w.-])${escapeRe(escapeRe(name))}\\\\\\?v=${escapeRe(escapeRe(from))}(?!\\d)`, 'g');
  for (const [file, text] of sources) {
    let next = text.replace(SPECIFIER_RE, (whole, lead, quote, spec) => {
      if (isRemote(spec) || relative(root, resolve(root, dirname(file), spec)) !== target) return whole;
      return `${lead}${quote}${spec}?v=${to}${quote}`;
    });
    if (file.startsWith(TESTS_PREFIX) && pinsByName) {
      next = next
        .replace(plainPin, `${name}?v=${to}`)
        .replace(escapedPin, `${escapeRe(name)}\\?v=${escapeRe(to)}`);
    }
    if (next !== text) sources.set(file, next);
  }
}

/** The commit players have: where HEAD left the published branch, or HEAD itself without one. */
export function publishedBase(root = REPO_ROOT) {
  try {
    return execFileSync('git', ['merge-base', 'HEAD', 'refs/remotes/origin/main'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || 'HEAD';
  } catch {
    return 'HEAD';
  }
}

export function planBumps({ root = REPO_ROOT, base = publishedBase(root), files = [] } = {}) {
  const git = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const tracked = new Set(git(['ls-tree', '-r', '--name-only', base]).split('\n').filter(Boolean));
  const scanned = walk(root);
  const original = new Map(scanned.map((f) => [f, readFileSync(join(root, f), 'utf8')]));
  const baseText = new Map();
  for (const file of scanned) {
    if (tracked.has(posix(file))) baseText.set(file, git(['show', `${base}:${posix(file)}`]));
  }
  const baseVersions = versionsIn(root, baseText);
  const sources = new Map(original);
  const forced = new Set(files);
  const bumps = new Map(); // target -> { from, to }
  const isChanged = (file) => forced.has(file) || (baseText.has(file) && sources.get(file) !== baseText.get(file));

  for (;;) {
    const now = versionsIn(root, sources);
    for (const [target, set] of now) {
      if (set.size > 1) throw new Error(`${target} is imported with more than one ?v= (${[...set].join(', ')}); make them agree first`);
    }
    const nameCount = new Map();
    for (const target of now.keys()) nameCount.set(basename(target), (nameCount.get(basename(target)) || 0) + 1);

    // Due: changed since base and still on its base version. New files have no base version.
    const due = [...now.keys()].filter((target) => {
      const fromBase = one(baseVersions.get(target));
      return !bumps.has(target) && fromBase && one(now.get(target)) === fromBase && isChanged(target);
    });
    if (due.length === 0) break;

    const batch = due.filter((t) => !t.startsWith(CORE_PREFIX));
    if (due.some((t) => t.startsWith(CORE_PREFIX))) {
      const coreTargets = [...now.keys()].filter((t) => t.startsWith(CORE_PREFIX));
      const release = one(new Set(coreTargets.map((t) => one(now.get(t)))));
      if (!release) throw new Error('core modules (js/) do not share one ?v= release version');
      batch.push(...coreTargets.filter((t) => !bumps.has(t)));
      const coreTest = sources.get(CORE_TEST);
      if (coreTest && RELEASE_RE.test(coreTest)) sources.set(CORE_TEST, coreTest.replace(RELEASE_RE, `$1${nextVersion(release)}$3`));
    }
    if (batch.length === 0) throw new Error(`no bump chosen for ${due.join(', ')}`); // never loop forever
    for (const target of batch) {
      const from = one(now.get(target));
      const to = nextVersion(from);
      bumps.set(target, { from, to });
      rewrite(root, sources, target, from, to, nameCount.get(basename(target)) === 1);
    }
  }

  const writes = [...sources].filter(([f, text]) => text !== original.get(f));
  return { bumps, writes };
}

export function applyWrites(writes, root = REPO_ROOT) {
  for (const [file, text] of writes) writeFileSync(join(root, file), text);
}

function parseArgs(argv) {
  const opts = { base: publishedBase(), dryRun: false, check: false, help: false, files: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--check') opts.check = true;
    else if (a === '--base') opts.base = argv[++i];
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else opts.files.push(relative(REPO_ROOT, resolve(process.cwd(), a)));
  }
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    const header = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 27);
    console.log(header.map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    return;
  }
  const { bumps, writes } = planBumps(opts);
  if (bumps.size === 0) {
    console.log(opts.check ? 'versions ok: every changed file already has a new ?v=' : 'nothing to bump');
    return;
  }
  const width = Math.max(...[...bumps.keys()].map((t) => t.length));
  for (const [target, { from, to }] of [...bumps].sort()) console.log(`${posix(target).padEnd(width)}  ${from} -> ${to}`);
  if (opts.check) {
    console.error(`\n${bumps.size} file(s) changed since ${opts.base} still need a ?v= bump: run npm run bump`);
    process.exitCode = 1;
  } else if (opts.dryRun) {
    console.log(`\ndry run: would rewrite ${writes.length} file(s)`);
  } else {
    applyWrites(writes);
    console.log(`\nrewrote ${writes.length} file(s)`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(`bump-version: ${err.message}`);
    process.exitCode = 2;
  }
}
