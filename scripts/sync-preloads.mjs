#!/usr/bin/env node
// ============================================================================
// Rewrites 3d/index.html's modulepreload block so the browser fetches every
// module of the 3D startup graph at once. Without it, a module is only
// requested after the module importing it has arrived, which cost the live
// page two extra network round trips (three download waves).
//
// The block sits between <!-- modulepreload:start --> and <!-- modulepreload:end -->.
// The entry comes first, then the largest files, so the long downloads start
// soonest. Run by `npm run bump`; tests/startup-3d.test.mjs checks it.
//
//   node scripts/sync-preloads.mjs [--check]
// ============================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hrefFrom, staticImportGraph } from './module-graph.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = join(ROOT, '3d', 'index.html');
const START = '<!-- modulepreload:start -->';
const END = '<!-- modulepreload:end -->';

/** The preload lines the 3D page should carry, entry first then by size. */
export function expectedPreloads(root = ROOT) {
  const pageDir = join(root, '3d');
  const html = readFileSync(join(pageDir, 'index.html'), 'utf8');
  const entrySrc = html.match(/<script type="module" src="([^"?]+)(\?[^"]*)?"><\/script>/);
  if (!entrySrc) throw new Error('3d/index.html has no module script');
  const entry = join(pageDir, entrySrc[1]);
  const graph = staticImportGraph(entry);
  graph[0].query = entrySrc[2] || '';
  const [first, ...rest] = graph;
  rest.sort((a, b) => b.bytes - a.bytes);
  return [first, ...rest].map((m) => `<link rel="modulepreload" href="${hrefFrom(pageDir, m.file, m.query)}">`);
}

export function syncPreloads({ check = false, root = ROOT } = {}) {
  const page = join(root, '3d', 'index.html');
  const html = readFileSync(page, 'utf8');
  const a = html.indexOf(START);
  const b = html.indexOf(END);
  if (a < 0 || b < a) throw new Error(`3d/index.html needs ${START} ... ${END}`);
  const block = `${START}\n${expectedPreloads(root).join('\n')}\n${END}`;
  const next = html.slice(0, a) + block + html.slice(b + END.length);
  const changed = next !== html;
  if (changed && !check) writeFileSync(page, next);
  return changed;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const check = process.argv.includes('--check');
  const changed = syncPreloads({ check });
  if (check && changed) {
    console.error('3d/index.html modulepreload list is out of date: run npm run bump (or node scripts/sync-preloads.mjs)');
    process.exitCode = 1;
  } else {
    console.log(changed ? 'updated 3d/index.html modulepreload list' : 'modulepreload list up to date');
  }
}
