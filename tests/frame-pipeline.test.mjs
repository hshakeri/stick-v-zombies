// ============================================================================
// The frame steps both editions share (3d/js/frame_pipeline.js).
// ============================================================================
import test from 'node:test';
import assert from 'node:assert/strict';

import { beginFrame, guardStep, updateWorld } from '../3d/js/frame_pipeline.js?v=1.2';
import { HITSTOP_TIME_SCALE } from '../3d/js/game_feel.js?v=2.2';
import { particles } from '../js/engine/particles.js?v=10.1';
import { combat } from '../js/systems/combat.js?v=10.1';
import { allies } from '../js/entities/allies.js?v=10.1';
import { projectiles } from '../js/entities/projectiles.js?v=10.1';

function stubCamera({ hitstop = false, motionScale = 1 } = {}) {
  return { motionScale, updates: 0, update() { this.updates++; }, isHitstopped: () => hitstop };
}
function stubComboCam(timeScale = 1) {
  return { timeScale, isActive: timeScale < 1, updates: 0, update() { this.updates++; } };
}
function stubGame() {
  return { hudSyncTimer: 0, strip: [], updateMissionStrip(d) { this.strip.push(d); } };
}

test('Frame start: real dt drives the camera and HUD; the world slows for hitstop and the combo cam', () => {
  const game = stubGame();
  const camera = stubCamera();
  const comboCam = stubComboCam(0.5);
  const frame = { game, camera, comboCam, player: { x: 0, y: 0, hp: 100, maxHp: 100 }, mega: null, musicDirector: null, juice: null };
  assert.equal(beginFrame(frame, 0.02), 0.01, 'the combo cam halves world time');
  assert.equal(camera.updates, 1);
  assert.equal(comboCam.updates, 1);
  assert.equal(game.hudSyncTimer, 0.02, 'the HUD counts real time');
  assert.deepEqual(game.strip, [0.01]);
  frame.camera = stubCamera({ hitstop: true });
  frame.comboCam = null;
  assert.ok(Math.abs(beginFrame(frame, 0.02) - 0.02 * HITSTOP_TIME_SCALE) < 1e-12, 'hitstop nearly freezes the world');
});

test('Frame start: the combo cam respects the system "reduce motion" setting in both editions', () => {
  const prev = particles.reducedEffects;
  particles.reducedEffects = false;
  try {
    const frame = { game: stubGame(), camera: stubCamera({ motionScale: 0.28 }), comboCam: stubComboCam(), player: {}, mega: null };
    beginFrame(frame, 0.016);
    assert.equal(frame.comboCam.reducedMotion, true, 'reduce motion (camera.motionScale 0.28) calms the combo cam');
    frame.camera.motionScale = 1;
    beginFrame(frame, 0.016);
    assert.equal(frame.comboCam.reducedMotion, false);
    frame.mega = { mode: 'versus' };
    beginFrame(frame, 0.016);
    assert.equal(frame.comboCam.blocked, true, 'no combo cam during a duel');
  } finally {
    particles.reducedEffects = prev;
  }
});

test('Frame world: stage, projectiles, allies, mega, combat and particles run in order; one failure does not stop the rest', () => {
  const calls = [];
  const restore = [];
  const stub = (obj, key, fn) => {
    const orig = obj[key];
    restore.push(() => { obj[key] = orig; });
    obj[key] = fn;
  };
  stub(projectiles, 'update', () => calls.push('projectiles'));
  stub(allies, 'update', () => { calls.push('allies'); throw new Error('ally boom'); });
  stub(combat, 'update', () => calls.push('combat'));
  stub(particles, 'update', () => calls.push('particles'));
  const errors = [];
  const origError = console.error;
  console.error = (...a) => errors.push(String(a[0]));
  const phases = [];
  const mega = {
    updateAllySynergies: () => calls.push('synergies'),
    updateStageToys: () => calls.push('toys'),
    updateLootDrops: () => calls.push('loot'),
    updateP2: () => calls.push('p2'),
    updateGameModes: () => { calls.push('modes'); throw new Error('mode boom'); },
    endP2Frame: () => calls.push('endP2')
  };
  const frame = {
    camera: stubCamera(), player: {}, groundY: 0, mega,
    stageManager: { update: (dt, p, w, onExit) => { calls.push(`stage:${phases.at(-1)}`); onExit(7); } }
  };
  const exits = [];
  const seen = new Set();
  try {
    for (let i = 0; i < 2; i++) {
      updateWorld(frame, 0.016, {
        hostileTargets: [], platforms: [], seen,
        setPhase: (p) => phases.push(p),
        onStageExit: (n) => exits.push(n),
        beforeProjectiles: () => calls.push('strikes')
      });
    }
  } finally {
    console.error = origError;
    for (const r of restore) r();
  }
  assert.deepEqual(calls.slice(0, 12), ['stage:stage_hazards', 'strikes', 'projectiles', 'allies', 'synergies', 'toys', 'loot', 'p2', 'modes', 'endP2', 'combat', 'particles']);
  assert.deepEqual(phases.slice(0, 4), ['stage_hazards', null, 'projectiles', null], 'damage phases bracket the stage and projectiles');
  assert.deepEqual(exits, [7, 7]);
  assert.deepEqual(errors, ['Allies update error:', 'Mega features update error:'], 'each failure is logged once, not every frame');
});

test('Frame world: guardStep returns the value, or logs and returns undefined', () => {
  assert.equal(guardStep('x', () => 4), 4);
  const origError = console.error;
  let logged = 0;
  console.error = () => logged++;
  try {
    assert.equal(guardStep('x', () => { throw new Error('no'); }), undefined);
  } finally {
    console.error = origError;
  }
  assert.equal(logged, 1);
});
