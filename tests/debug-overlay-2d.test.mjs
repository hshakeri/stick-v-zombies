// ============================================================================
// The real 2D game starting with the debug overlay already on (?debug in the
// address). It used to read the 2D stage manager before the 2D layer had
// defined it, which threw and stopped the 2D layer from installing.
// ============================================================================
import test from 'node:test';
import assert from 'node:assert/strict';

import { installStubDom } from './support/stub-dom.mjs';

installStubDom();
globalThis.location = { search: '?debug', hash: '', href: 'http://localhost/index.html?debug' };
const { createFightSim, runStageSmoke } = await import('./support/fight-sim.mjs');

test('Debug 2D: the 2D game installs and plays with the overlay on from the start', () => {
  const errors = [];
  const origError = console.error;
  console.error = (...a) => errors.push(a.map(String).join(' '));
  let sim;
  try {
    sim = createFightSim({ dom: true });
  } finally {
    console.error = origError;
  }
  assert.deepEqual(errors.filter((e) => /debug|before initialization/i.test(e)), []);
  assert.ok(sim.game.debugOverlay?.enabled, 'the overlay is on');
  const firstText = sim.game.debugOverlay.text?.textContent || '';
  assert.match(firstText, /^2D · /, 'it drew its first lines during start-up');
  assert.doesNotMatch(firstText, /game info unavailable/, 'and could already read the game then');
  assert.ok(sim.game.playerSettings, 'the rest of the 2D layer installed after it');
  const r = runStageSmoke(sim, 1, { seconds: 1 });
  assert.deepEqual(r.errors, []);
  sim.game.debugOverlay.frame(16.7);
  const text = sim.game.debugOverlay.lines().join('\n');
  assert.match(text, /^2D · \w+ · stage 1 /, 'it reads the real game state');
  assert.doesNotMatch(text, /game info unavailable/);
});
