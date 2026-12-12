#!/usr/bin/env node
// ============================================================================
// Rewrites each page's modulepreload block so the browser fetches every module
// of the page's startup graph at once. Without it, a module is only requested
// after the module importing it has arrived, which cost the live 3D page two
// extra network round trips (three download waves).
//
// The block sits between <!-- modulepreload:start --> and <!-- modulepreload:end -->.
// The page's entry scripts come first, in page order, then the largest files,
// so the long downloads start soonest. Run by `npm run bump`;
// tests/startup-3d.test.mjs checks it.
//
//   node scripts/sync-preloads.mjs [--check]
// ============================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hrefFrom, staticImportGraph } from './module-graph.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const START = '<!-- modulepreload:start -->';
const END = '<!-- modulepreload:end -->';

/** Pages that preload their startup graph: the 3D edition and the 2D edition. */
export const PRELOAD_PAGES = Object.freeze(['3d/index.html', 'index.html']);

/** The preload lines a page should carry: its entry scripts first, then by size. */
export function expectedPreloads(root = ROOT, page = '3d/index.html') {
  const pagePath = join(root, page);
  const pageDir = dirname(pagePath);
  const html = readFileSync(pagePath, 'utf8');
  const entries = [...html.matchAll(/<script type="module" src="([^"?]+)(\?[^"]*)?"><\/script>/g)];
  if (!entries.length) throw new Error(`${page} has no module script`);
  const seen = new Map();
  const first = [];
  for (const [, src, query = ''] of entries) {
    const graph = staticImportGraph(join(pageDir, src));
    graph[0].query = query;
    for (const m of graph) if (!seen.has(m.file)) seen.set(m.file, m);
    first.push(seen.get(graph[0].file));
  }
  const rest = [...seen.values()].filter((m) => !first.includes(m)).sort((a, b) => b.bytes - a.bytes);
  return [...first, ...rest].map((m) => `<link rel="modulepreload" href="${hrefFrom(pageDir, m.file, m.query)}">`);
}

/** Rewrites the block in every page; returns true when any page changed (or would, with check). */
export function syncPreloads({ check = false, root = ROOT, pages = PRELOAD_PAGES } = {}) {
  let changed = false;
  for (const page of pages) {
    const path = join(root, page);
    const html = readFileSync(path, 'utf8');
    const a = html.indexOf(START);
    const b = html.indexOf(END);
    if (a < 0 || b < a) throw new Error(`${page} needs ${START} ... ${END}`);
    const block = `${START}\n${expectedPreloads(root, page).join('\n')}\n${END}`;
    const next = html.slice(0, a) + block + html.slice(b + END.length);
    if (next !== html) {
      changed = true;
      if (!check) writeFileSync(path, next);
    }
  }
  return changed;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const check = process.argv.includes('--check');
  const changed = syncPreloads({ check });
  if (check && changed) {
    console.error('a modulepreload list is out of date: run npm run bump (or node scripts/sync-preloads.mjs)');
    process.exitCode = 1;
  } else {
    console.log(changed ? 'updated the modulepreload lists' : 'modulepreload lists up to date');
  }
}
