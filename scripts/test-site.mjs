#!/usr/bin/env node
// ============================================================================
// Runs the runtime tests against the minified build (scripts/build-site.mjs),
// so a minifier mistake fails the deploy instead of reaching players.
//
// The tests are copied next to the built files (_site_test/), where their
// relative imports reach the minified modules. Only tests that run the game
// are used; tests that read source text (version pins, wiring checks) only
// make sense on the sources and run in `npm test`.
//
//   node scripts/test-site.mjs [--site _site]
// ============================================================================
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Tests that only import and run game code (no readFileSync of sources). */
export const RUNTIME_TESTS = [
  'tests/fight-sim.test.mjs',        // every Boss Rush boss and every 2D stage
  'tests/careful-bot.test.mjs',
  'tests/player-settings.test.mjs',
  'tests/menu-input.test.mjs',
  'tests/playability.test.mjs',
  'tests/stage-creatures.test.mjs',
  'tests/creature-rigs.test.mjs',
  'tests/door-motif.test.mjs',
  'tests/frame-pipeline.test.mjs',
  'tests/debug-overlay.test.mjs',
  'tests/debug-overlay-2d.test.mjs',
  'tests/crowd-feel.test.mjs',
  'tests/strike-art.test.mjs',
  'tests/strike-poses.test.mjs',
  'tests/strike-camera.test.mjs',
  'tests/speech-feel.test.mjs',
  'tests/stage-smoke-3d.test.mjs',   // every 3D stage and secret boss
  'tests/occlusion-fade.test.mjs'
];

const args = process.argv.slice(2);
const siteIdx = args.indexOf('--site');
const site = resolve(ROOT, siteIdx >= 0 ? args[siteIdx + 1] : '_site');
if (!existsSync(join(site, 'index.html'))) {
  console.error(`No built site at ${site}: run node scripts/build-site.mjs first`);
  process.exit(1);
}
const work = join(ROOT, '_site_test');
rmSync(work, { recursive: true, force: true });
cpSync(site, work, { recursive: true });
cpSync(join(ROOT, 'tests'), join(work, 'tests'), { recursive: true });
writeFileSync(join(work, 'package.json'), JSON.stringify({ type: 'module', private: true }));
const run = spawnSync(process.execPath, ['--test', ...RUNTIME_TESTS], { cwd: work, stdio: 'inherit' });
rmSync(work, { recursive: true, force: true });
process.exit(run.status ?? 1);
