#!/usr/bin/env node
// ============================================================================
// Builds the deployable site in _site/: every tracked file the game serves,
// with each JavaScript and CSS file minified on its own by esbuild.
//
// Nothing is bundled: every file keeps its own module, and its import lines
// keep their exact specifiers, ?v= strings included. So the module graph, the
// cache busting (scripts/bump-version.mjs) and the modulepreload lists
// (scripts/sync-preloads.mjs) work on the deployed files exactly as they do
// on the sources. Already-minified files (*.min.js) and the legacy/ archive
// are copied as they are; tests, scripts and tooling are left out.
//
//   node scripts/build-site.mjs [--out _site] [--no-minify] [--quiet]
//
// GitHub Actions runs it before uploading the Pages artifact, then runs the
// runtime tests against the result (scripts/test-site.mjs).
// ============================================================================
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Tracked paths that are not part of the site. */
const LEAVE_OUT = [/^tests\//, /^scripts\//, /^\.github\//, /^\.claude\//, /^package(-lock)?\.json$/, /^\.gitignore$/, /^README\.md$/];
/** Files copied byte for byte: already minified, or archived old builds. */
const COPY_AS_IS = [/\.min\.js$/, /^legacy\//];

/** Tracked files plus new ones git does not ignore (so a build before committing is complete). */
export function siteFiles(root = ROOT) {
  const out = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' });
  return [...new Set(out.split('\0'))]
    .filter((f) => f && !LEAVE_OUT.some((re) => re.test(f)) && existsSync(join(root, f)))
    .sort();
}

/** The minified text of one file, or null when it is copied unchanged. */
export async function minifyFile(rel, source, esbuild) {
  if (COPY_AS_IS.some((re) => re.test(rel))) return null;
  const loader = rel.endsWith('.js') || rel.endsWith('.mjs') ? 'js' : rel.endsWith('.css') ? 'css' : null;
  if (!loader) return null;
  const result = await esbuild.transform(source, {
    loader,
    minify: true,
    charset: 'utf8',       // keep emoji and arrows as they are (escapes are longer)
    legalComments: 'none',
    treeShaking: false,    // never drop code: a file is one module, not a bundle
    ...(loader === 'js' ? { format: 'esm' } : {}),
    sourcefile: rel
  });
  return result.code;
}

export async function buildSite({ root = ROOT, out = join(ROOT, '_site'), minify = true } = {}) {
  const esbuild = minify ? await import('esbuild') : null;
  rmSync(out, { recursive: true, force: true });
  const stats = { files: 0, minified: 0, before: 0, after: 0, gzBefore: 0, gzAfter: 0, perFile: new Map() };
  for (const rel of siteFiles(root)) {
    const from = join(root, rel);
    const to = join(out, rel);
    mkdirSync(dirname(to), { recursive: true });
    stats.files++;
    const code = minify ? await minifyFile(rel, readFileSync(from, 'utf8'), esbuild) : null;
    if (code === null) {
      copyFileSync(from, to);
      continue;
    }
    writeFileSync(to, code);
    const src = readFileSync(from);
    const b = src.length;
    const a = Buffer.byteLength(code);
    const gb = gzipSync(src, { level: 9 }).length;
    const ga = gzipSync(code, { level: 9 }).length;
    stats.minified++;
    stats.before += b;
    stats.after += a;
    stats.gzBefore += gb;
    stats.gzAfter += ga;
    stats.perFile.set(rel, { before: b, after: a, gzBefore: gb, gzAfter: ga });
  }
  return stats;
}

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const pct = (a, b) => `${Math.round((1 - a / b) * 100)}%`;

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const out = resolve(ROOT, outIdx >= 0 ? args[outIdx + 1] : '_site');
  const stats = await buildSite({ out, minify: !args.includes('--no-minify') });
  if (!args.includes('--quiet')) {
    console.log(`Built ${stats.files} files into ${out}`);
    if (stats.minified) {
      console.log(`Minified ${stats.minified} JS/CSS files: ${kb(stats.before)} -> ${kb(stats.after)} (-${pct(stats.after, stats.before)}); gzipped ${kb(stats.gzBefore)} -> ${kb(stats.gzAfter)} (-${pct(stats.gzAfter, stats.gzBefore)})`);
    }
  }
  // Sanity: nothing the pages load may be missing.
  for (const page of ['index.html', '3d/index.html']) statSync(join(out, page));
}
