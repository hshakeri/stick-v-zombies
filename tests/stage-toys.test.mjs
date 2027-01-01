// ============================================================================
// Interactive stage toys (both editions): wagon, slime pads, app consoles
// (Video Pause, Track Skip, Slides Present, Sift Tide Chime) and their
// shared feel module 3d/js/stage_toy_fx.js. Headless: no Three.js, no DOM.
// ============================================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { save } from '../js/systems/save.js?v=12.1';
import { readFileSync } from 'node:fs';

import { audio } from '../js/engine/audio.js?v=12.1';
import { particles } from '../js/engine/particles.js?v=12.1';
import { Player } from '../js/entities/player.js?v=12.1';
import { Zombie } from '../js/entities/zombies.js?v=12.1';
import { NobodyBoss } from '../3d/js/secret_bosses.js?v=14.1';
import {
  MegaFeaturesController,
  TROPHY_MONUMENT_BOSSES,
  TROPHY_REMATCH_PROMPTS,
  getTrophyRematchPrompt,
  TOY_PULSE_SPEED,
  TOY_PULSE_MAX_R,
  CART_CLACK_SPACING
} from '../3d/js/gameplay_features.js?v=14.8';
import {
  toySfx,
  playToyTriggerSfx,
  markToyPressed,
  tickToyFeel,
  getToyCooldownFraction,
  getCooldownLabel,
  getSiftTide,
  getTideChimeRoot,
  kickToySpring,
  stepToySpring,
  SIFT_TIDES,
  TOY_SFX_NODE_BUDGET,
  TOY_READY_PULSE_TIME
} from '../3d/js/stage_toy_fx.js?v=3.2';

const DT = 1 / 60;
const GF_SRC = readFileSync(new URL('../3d/js/gameplay_features.js', import.meta.url), 'utf8');
const FX_SRC = readFileSync(new URL('../3d/js/stage_toy_fx.js', import.meta.url), 'utf8');

// ----------------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------------
function makeMega(theme, is3D = false, stageTime = 0) {
  const mega = new MegaFeaturesController({ is3D });
  const stageManager = { theme, stageTime, isTrophyRoom: false };
  mega.spawnStageToys(stageManager, 0);
  return { mega, stageManager };
}

function toyOf(mega, kind) {
  return mega.stageToys.find((t) => t.kind === kind);
}

function makeCamera() {
  return { shake: 0, addShake(v) { this.shake += v; } };
}

/** A stub enemy that records every hit instead of reacting to it. */
function makeTarget(x, opts = {}) {
  return {
    x,
    y: 0,
    z: opts.z || 0,
    vy: 0,
    isDead: false,
    isBoss: Boolean(opts.isBoss),
    hits: [],
    stun: 0,
    freeze: 0,
    takeDamage(amount, dir, knockback, isCrit) {
      this.hits.push({ amount, dir, knockback, isCrit, frame: makeTarget.frame });
      return amount;
    },
    applyStun(d) { this.stun = Math.max(this.stun, d); },
    applyFreeze(d) { this.freeze = Math.max(this.freeze, d); }
  };
}
makeTarget.frame = 0;

function idlePlayer(x = -400) {
  return { x, y: 0, z: 0, vx: 0, vy: 0, facing: 1, isDead: false, isRolling: false, activeMove: null, attackTimer: 0, weaponTimer: 0 };
}

function run(mega, stageManager, player, targets, seconds, camera = makeCamera(), each = null) {
  const frames = Math.round(seconds / DT);
  for (let i = 0; i < frames; i++) {
    makeTarget.frame += 1;
    stageManager.stageTime += DT;
    mega.updateStageToys(DT, player, targets, camera, stageManager, 0);
    if (each) each(i);
  }
}

/** Swap a toySfx recipe for a counter; returns { calls, restore }. */
function spySfx(name) {
  const original = toySfx[name];
  const spy = { calls: [], restore() { toySfx[name] = original; } };
  toySfx[name] = (...args) => { spy.calls.push(args); return true; };
  return spy;
}

/** Extract a class method's source (from its signature to the matching brace). */
function methodSource(src, name) {
  const start = src.indexOf('\n  ' + name + '(');
  assert.ok(start >= 0, `method ${name} must exist`);
  const open = src.indexOf('{', src.indexOf(')', start));
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error(`unbalanced method ${name}`);
}

function createRecordingCtx() {
  const calls = { save: 0, restore: 0, fillText: [], strokeStyles: [], fillStyles: [], alphas: [], shadowBlurSet: 0 };
  const state = {};
  const ctx = new Proxy(state, {
    get(target, prop) {
      if (prop === 'save') return () => { calls.save++; };
      if (prop === 'restore') return () => { calls.restore++; };
      if (prop === 'fillText') return (text) => { calls.fillText.push(text); };
      if (prop === 'measureText') return (text) => ({ width: String(text || '').length * 7 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (prop in target) return target[prop];
      return () => {};
    },
    set(target, prop, value) {
      if (prop === 'fillStyle') calls.fillStyles.push(value);
      if (prop === 'strokeStyle') calls.strokeStyles.push(value);
      if (prop === 'globalAlpha') calls.alphas.push(value);
      if (prop === 'shadowBlur') calls.shadowBlurSet++;
      target[prop] = value;
      return true;
    }
  });
  return { ctx, calls };
}

// ----------------------------------------------------------------------------
// T1 toy wagon
// ----------------------------------------------------------------------------
test('Stage toys [T1]: a kicked wagon rams each enemy once per pass and cannot one-shot a high-HP boss', () => {
  const { mega, stageManager } = makeMega('pencil_village');
  const cart = toyOf(mega, 'wagon');
  const brute = makeTarget(cart.x + 140);
  const nobody = new NobodyBoss(cart.x + 220, 0);
  const hp0 = nobody.hp;
  assert.ok(hp0 >= 1400, 'Nobody is the high-HP probe');
  const hitSfx = spySfx('wagonHit');
  const camera = makeCamera();
  try {
    assert.equal(mega.triggerStageToy(cart, { facing: 1 }, [brute, nobody], camera, 0), true);
    run(mega, stageManager, idlePlayer(), [brute, nobody], 4, camera);
  } finally {
    hitSfx.restore();
  }
  assert.equal(brute.hits.length, 1, 'one kick = one hit per enemy, not one per frame');
  assert.equal(nobody.isDead, false, 'the cart must not one-shot Nobody');
  assert.ok(nobody.hp >= hp0 - 120, `one pass deals at most one 120 hit (lost ${hp0 - nobody.hp})`);
  assert.ok(hitSfx.calls.length >= 1, 'each ram plays the wagon hit thunk');
  assert.ok(camera.shake >= 0.25, 'each ram shakes the camera');
});

test('Stage toys [T1]: a wall bounce re-arms the cart for one more hit and clunks', () => {
  const { mega, stageManager } = makeMega('pencil_village');
  const cart = toyOf(mega, 'wagon');
  cart.x = 640;
  const target = makeTarget(720);
  const clunk = spySfx('wallClunk');
  try {
    mega.triggerStageToy(cart, { facing: 1 }, [target], makeCamera(), 0);
    const firstKick = cart.kickId;
    run(mega, stageManager, idlePlayer(-600), [target], 1.2);
    assert.notEqual(cart.kickId, firstKick, 'the wall bounce issues a new kick id');
  } finally {
    clunk.restore();
  }
  assert.equal(target.hits.length, 2, 'once going out, once coming back');
  assert.equal(clunk.calls.length, 1, 'the end stop clunks once');
});

test('Stage toys [T1]: the cart coasts to a stop, clacks by distance and spins its wheels', () => {
  const { mega, stageManager } = makeMega('pencil_village');
  const cart = toyOf(mega, 'wagon');
  const clack = spySfx('wheelClack');
  const x0 = cart.x;
  let coastedAfterTimer = false;
  try {
    mega.triggerStageToy(cart, { facing: 1 }, [], makeCamera(), 0);
    run(mega, stageManager, idlePlayer(-700), [], 6, makeCamera(), () => {
      if (cart.activeTimer <= 0 && Math.abs(cart.vx) > 20) coastedAfterTimer = true;
    });
  } finally {
    clack.restore();
  }
  assert.ok(coastedAfterTimer, 'still rolling after the kick timer runs out (no abrupt freeze)');
  assert.equal(cart.vx, 0, 'it does come to rest');
  const travelled = cart.x - x0;
  const expected = Math.floor(travelled / CART_CLACK_SPACING);
  assert.ok(Math.abs(clack.calls.length - expected) <= 1, `one clack pair per ${CART_CLACK_SPACING} px (${clack.calls.length} vs ${expected})`);
  assert.ok(clack.calls[0][0] > clack.calls[clack.calls.length - 1][0], 'clacks get quieter as it slows');
  assert.ok(clack.calls.every((c) => c[0] >= 0 && c[0] <= 1), 'speedNorm stays in 0..1');
  assert.notEqual(cart.wheelAngle, 0, 'wheels turn with distance');
  assert.equal(cart.dir, 1, 'the tub faces its direction of travel');
});

test('Stage toys [T1]: walking, an awakened sprint and hurt knockback do not kick the cart; a roll and a landed swing do', () => {
  const { mega, stageManager } = makeMega('pencil_village');
  const cart = toyOf(mega, 'wagon');
  const player = new Player(cart.x - 40, 0);
  player.z = 0;
  player.facing = 1;
  const step = () => mega.updateStageToys(DT, player, [], makeCamera(), stageManager, 0);

  player.vx = 340; step();
  assert.equal(cart.vx, 0, 'walking into the cart does not launch it');
  player.vx = 340 * 1.4; step();
  assert.equal(cart.vx, 0, 'an awakened sprint does not launch it');
  player.vx = -300; player.isHurt = true; player.attackTimer = 0.22; step();
  assert.equal(cart.vx, 0, 'hurt knockback / a stale attack timer does not launch it');
  player.isHurt = false; player.attackTimer = 0; player.vx = 0;

  player.isRolling = true; step();
  assert.equal(cart.vx, 640, 'a roll into the cart kicks it');

  cart.vx = 0; cart.activeTimer = 0; cart.x = player.x + 40;
  player.isRolling = false;
  player.activeMove = { hitApplied: false };
  step();
  assert.equal(cart.vx, 0, 'the anticipation frame of a swing does not kick it');
  player.activeMove.hitApplied = true;
  step();
  assert.equal(cart.vx, 640, 'the swing reaching contact kicks it');

  cart.vx = 0; cart.activeTimer = 0; cart.x = player.x - 40;
  player.activeMove = { hitApplied: true };
  step();
  assert.equal(cart.vx, 0, 'a swing facing away from the cart does not kick it');
});

// ----------------------------------------------------------------------------
// T3 App consoles: contact edge, facing, grapple
// ----------------------------------------------------------------------------
test('Stage toys [T3]: consoles ignore anticipation, facing away, the grapple and stale swings, and fire on contact', () => {
  const { mega, stageManager } = makeMega('video_studio');
  const pause = toyOf(mega, 'app_pause_btn');
  const sfx = spySfx('videoPause');
  const player = idlePlayer(-60);
  const step = () => mega.updateStageToys(DT, player, [], makeCamera(), stageManager, 0);
  try {
    player.activeMove = { hitApplied: false };
    step();
    assert.equal(pause.cooldown, 0, 'anticipation does not fire it');

    player.activeMove = null;
    player.attackTimer = 0.22; // grapple sets attackTimer without a move
    step();
    assert.equal(pause.cooldown, 0, 'the grapple does not fire it');
    player.attackTimer = 0;

    player.facing = -1;
    player.activeMove = { hitApplied: true };
    step();
    assert.equal(pause.cooldown, 0, 'a whiff facing away does not fire it');

    player.facing = 1;
    player.x = -300;
    player.activeMove = { hitApplied: true };
    step();
    player.x = -60;
    step();
    assert.equal(pause.cooldown, 0, 'a swing that made contact out of range does not fire later');

    player.activeMove = { hitApplied: true };
    step();
    assert.ok(pause.cooldown > 8.9, 'a new swing reaching contact in range, facing the console, fires it');
    assert.equal(sfx.calls.length, 1, 'the Pause console plays its own tape-stop sound');
    assert.ok(pause.pressTimer > 0 && pause.flashTimer > 0, 'firing starts the press-in and flash');
    assert.equal(pause.cooldownMax, 9, 'the fill bar knows the full cooldown');
  } finally {
    sfx.restore();
  }
});

// ----------------------------------------------------------------------------
// T2 3D depth gates (and 2D untouched)
// ----------------------------------------------------------------------------
test('Stage toys [T2]: in 3D pads, consoles and the cart respect the depth lane; 2D ignores z', () => {
  // Pads
  const pads3 = makeMega('pencil_village', true);
  const pad3 = toyOf(pads3.mega, 'slime_pad');
  assert.equal(pad3.depth, 140, '3D pads are 140 world units deep');
  const far = idlePlayer(pad3.x); far.z = 100;
  pads3.mega.updateStageToys(DT, far, [], makeCamera(), pads3.stageManager, 0);
  assert.equal(far.vy, 0, 'a fighter 100 units behind the pad does not bounce');
  const near = idlePlayer(pad3.x); near.z = 60;
  pads3.mega.updateStageToys(DT, near, [], makeCamera(), pads3.stageManager, 0);
  assert.equal(near.vy, -780, 'a fighter on the pad lane bounces');

  const pads2 = makeMega('pencil_village', false);
  const pad2 = toyOf(pads2.mega, 'slime_pad');
  const deep2D = idlePlayer(pad2.x); deep2D.z = 300;
  pads2.mega.updateStageToys(DT, deep2D, [], makeCamera(), pads2.stageManager, 0);
  assert.equal(deep2D.vy, -780, '2D never gates on z');

  // Consoles
  const yt3 = makeMega('video_studio', true);
  const pause3 = toyOf(yt3.mega, 'app_pause_btn');
  const striker = idlePlayer(-60);
  striker.z = 200;
  striker.activeMove = { hitApplied: true };
  yt3.mega.updateStageToys(DT, striker, [], makeCamera(), yt3.stageManager, 0);
  assert.equal(pause3.cooldown, 0, 'a swing two lanes away does not reach the console');
  striker.z = 120;
  striker.activeMove = { hitApplied: true };
  yt3.mega.updateStageToys(DT, striker, [], makeCamera(), yt3.stageManager, 0);
  assert.ok(pause3.cooldown > 0, 'a swing within 130 units reaches it');

  // Cart
  const ow3 = makeMega('pencil_village', true);
  const cart3 = toyOf(ow3.mega, 'wagon');
  const offLane = makeTarget(cart3.x + 120, { z: 0 });
  const onLane = makeTarget(cart3.x + 160, { z: 120 });
  const bossNear = makeTarget(cart3.x + 200, { z: 60, isBoss: true });
  const gruntNear = makeTarget(cart3.x + 240, { z: 60 });
  ow3.mega.triggerStageToy(cart3, { facing: 1, z: 150, x: cart3.x - 30 }, [], makeCamera(), 0);
  assert.equal(cart3.z, 150, 'the cart takes the kicker lane');
  run(ow3.mega, ow3.stageManager, idlePlayer(-700), [offLane, onLane, bossNear, gruntNear], 2);
  assert.equal(offLane.hits.length, 0, 'an enemy 150 units off the cart lane is not rammed');
  assert.equal(onLane.hits.length, 1, 'an enemy within 60 units is rammed');
  assert.equal(bossNear.hits.length, 1, 'bosses get the wider 110 lane');
  assert.equal(gruntNear.hits.length, 0, 'a grunt 90 units off the lane is missed');

  const ow2 = makeMega('pencil_village', false);
  const cart2 = toyOf(ow2.mega, 'wagon');
  const deepTarget = makeTarget(cart2.x + 120, { z: 300 });
  ow2.mega.triggerStageToy(cart2, { facing: 1, z: 150 }, [], makeCamera(), 0);
  assert.equal(cart2.z, 0, '2D carts stay on the single lane');
  run(ow2.mega, ow2.stageManager, idlePlayer(-700), [deepTarget], 1);
  assert.equal(deepTarget.hits.length, 1, '2D rams ignore z');
});

// ----------------------------------------------------------------------------
// T4 Tide Chime / Track Skip expanding pulse
// ----------------------------------------------------------------------------
test('Stage toys [T4]: the Tide Chime pulse expands, hits near enemies first, once each, with distance falloff', () => {
  const { mega, stageManager } = makeMega('the_sift');
  const chime = toyOf(mega, 'app_sift_chime');
  assert.equal(chime.width, 100, 'A12: the chime is wide enough for its label');
  const near = makeTarget(100);
  const mid = makeTarget(-500);
  const far = makeTarget(900);
  const targets = [near, mid, far];
  const sfx = spySfx('tideChime');
  try {
    mega.triggerStageToy(chime, idlePlayer(-60), targets, makeCamera(), 0);
  } finally {
    sfx.restore();
  }
  assert.equal(sfx.calls[0][0], SIFT_TIDES[0].f0, 'the chime rings on the current tide root');
  assert.equal(near.hits.length + mid.hits.length + far.hits.length, 0, 'nothing is hit on the trigger frame');
  run(mega, stageManager, idlePlayer(-700), targets, 1.0);
  for (const t of targets) assert.equal(t.hits.length, 1, 'each enemy is hit once per pulse');
  assert.ok(near.hits[0].frame < mid.hits[0].frame && mid.hits[0].frame < far.hits[0].frame, 'near before far');
  const farFrames = far.hits[0].frame - (makeTarget.frame - Math.round(1 / DT));
  assert.ok(Math.abs(farFrames * DT - 900 / TOY_PULSE_SPEED) < 0.05, 'the pulse travels at the ring speed');
  assert.equal(near.hits[0].amount, 60);
  assert.equal(near.hits[0].isCrit, true, 'crit only right next to the chime');
  assert.equal(mid.hits[0].amount, 60, 'full damage inside 520');
  assert.equal(mid.hits[0].isCrit, false);
  assert.equal(far.hits[0].amount, Math.round(60 * (1 - 0.5 * (900 - 520) / (TOY_PULSE_MAX_R - 520))), 'linear falloff past 520');
  assert.ok(far.stun > 0 && near.stun > 0, 'the stun applies everywhere the pulse reaches');
  assert.equal(chime.pulseLive, false, 'the pulse ends at its max radius');
});

test('Stage toys [T4]: the Track Skip pulse uses true distance in 3D and the same falloff', () => {
  const { mega, stageManager } = makeMega('music_player', true);
  const skip = toyOf(mega, 'app_skip_btn');
  const diag = makeTarget(300, { z: 300 });
  const line = makeTarget(-330);
  mega.triggerStageToy(skip, idlePlayer(-60), [diag, line], makeCamera(), 0);
  run(mega, stageManager, idlePlayer(-700), [diag, line], 0.6);
  assert.equal(diag.hits.length, 1);
  assert.equal(line.hits.length, 1);
  assert.ok(line.hits[0].frame < diag.hits[0].frame, 'a 330 px enemy is reached before a 424 px (diagonal) one');
  assert.equal(diag.hits[0].amount, 55);
  assert.ok(diag.stun >= 2.5);
});

// ----------------------------------------------------------------------------
// T5 Slides wipe
// ----------------------------------------------------------------------------
test('Stage toys [T5]: the Slides wipe hits each enemy as the curtain passes it, once', () => {
  const { mega, stageManager } = makeMega('slides');
  const present = toyOf(mega, 'app_present_btn');
  const left = makeTarget(-700);
  const centre = makeTarget(0);
  const right = makeTarget(800);
  const targets = [left, centre, right];
  const punches = [];
  const origPunch = audio.playPunch;
  audio.playPunch = (kind) => { punches.push(kind); };
  try {
    mega.triggerStageToy(present, idlePlayer(-60), targets, makeCamera(), 0);
    assert.equal(mega.slideWipeX, -960);
    assert.equal(left.hits.length + centre.hits.length + right.hits.length, 0, 'no damage while the curtain is still off-screen');
    run(mega, stageManager, idlePlayer(-900), targets, 1.2, makeCamera(), () => {
      // Knocked-back enemies drift right with the curtain; they must not be hit twice.
      for (const t of targets) if (t.hits.length) t.x += 12;
      if (mega.slideWipeX !== null && mega.slideWipeX < 0) {
        assert.equal(centre.hits.length, 0, 'the centre enemy waits for the curtain');
      }
    });
  } finally {
    audio.playPunch = origPunch;
  }
  for (const t of targets) assert.equal(t.hits.length, 1, 'once each');
  assert.ok(left.hits[0].frame < centre.hits[0].frame && centre.hits[0].frame < right.hits[0].frame, 'in sweep order');
  assert.equal(centre.hits[0].amount, 75);
  assert.equal(mega.slideWipeX, null, 'the wipe finishes');
  assert.ok(punches.length >= 1 && punches.every((k) => k === 'light'), 'each pass gets a light punch');
});

// ----------------------------------------------------------------------------
// T8 Video Pause end cue
// ----------------------------------------------------------------------------
test('Stage toys [T8]: Video Pause warns in its last 0.6 s and plays its resume cue exactly once', () => {
  const { mega, stageManager } = makeMega('video_studio');
  const pause = toyOf(mega, 'app_pause_btn');
  const foe = makeTarget(300);
  const resume = spySfx('videoResume');
  particles.comicPopups.length = 0;
  try {
    mega.triggerStageToy(pause, idlePlayer(-60), [foe], makeCamera(), 0);
    assert.equal(mega.videoPauseTimer, 3.5);
    assert.equal(foe.freeze, 1.0, 'the hidden post-pause slow is now a brief 1 s thaw');

    // Blink in the last 0.6 s (2D draw).
    mega.videoPauseTimer = 1.5;
    const calm = createRecordingCtx();
    mega.drawStageToys2D(calm.ctx, 0, 0);
    assert.ok(!calm.calls.fillStyles.includes('#ffffff'), 'no blink while the pause has time left');
    mega.videoPauseTimer = 0.55; // floor(0.55 * 16) = 8 -> blink on
    const blink = createRecordingCtx();
    mega.drawStageToys2D(blink.ctx, 0, 0);
    assert.ok(blink.calls.fillStyles.includes('#ffffff'), 'the console blinks before play resumes');
    assert.equal(blink.calls.save, blink.calls.restore);

    run(mega, stageManager, idlePlayer(-700), [foe], 3);
  } finally {
    resume.restore();
  }
  assert.equal(mega.videoPauseTimer, 0);
  assert.equal(resume.calls.length, 1, 'the tape-start cue plays once');
  assert.equal(particles.comicPopups.filter((p) => p.text === 'PLAY ▶').length, 1, 'one PLAY popup');
});

// ----------------------------------------------------------------------------
// T10 Co-op P2
// ----------------------------------------------------------------------------
test('Stage toys [T10]: co-op P2 bounces on pads and strikes consoles and the cart (versus P2 does not)', () => {
  const ow = makeMega('pencil_village');
  const pad = toyOf(ow.mega, 'slime_pad');
  const p2 = ow.mega.p2;
  p2.active = true;
  p2.mode = 'coop';
  p2.isDead = false;
  p2.x = pad.x; p2.y = 0; p2.vy = 0;
  ow.mega.updateStageToys(DT, idlePlayer(-800), [], makeCamera(), ow.stageManager, 0);
  assert.equal(p2.vy, -780, 'P2 bounces on the slime pad');

  const cart = toyOf(ow.mega, 'wagon');
  p2.x = cart.x - 40; p2.y = 0; p2.vy = 0; p2.facing = 1; p2.rollTimer = 0.2;
  ow.mega.updateStageToys(DT, idlePlayer(-800), [], makeCamera(), ow.stageManager, 0);
  assert.equal(cart.vx, 640, 'a P2 roll kicks the cart');

  const yt = makeMega('video_studio');
  const pause = toyOf(yt.mega, 'app_pause_btn');
  const q = yt.mega.p2;
  q.active = true; q.mode = 'coop'; q.isDead = false;
  q.x = -60; q.y = 0; q.facing = -1; q.attackTimer = 0;
  const step = () => yt.mega.updateStageToys(DT, idlePlayer(-800), [], makeCamera(), yt.stageManager, 0);
  step();
  q.attackTimer = 0.22; step();
  assert.equal(pause.cooldown, 0, 'P2 facing away does not fire it');
  q.attackTimer = 0; step();
  q.facing = 1; q.attackTimer = 0.22; step();
  assert.ok(pause.cooldown > 0, 'a fresh P2 strike facing the console fires it');

  const vs = makeMega('video_studio');
  const vsPause = toyOf(vs.mega, 'app_pause_btn');
  const r = vs.mega.p2;
  r.active = true; r.mode = 'versus'; r.isDead = false;
  r.x = -60; r.y = 0; r.facing = 1; r.attackTimer = 0;
  vs.mega.updateStageToys(DT, idlePlayer(-800), [], makeCamera(), vs.stageManager, 0);
  r.attackTimer = 0.22;
  vs.mega.updateStageToys(DT, idlePlayer(-800), [], makeCamera(), vs.stageManager, 0);
  assert.equal(vsPause.cooldown, 0, 'a versus P2 is a rival, not a co-op toy user');
});

// ----------------------------------------------------------------------------
// T7 Ready edge, trigger SFX wiring, pad boing pitch
// ----------------------------------------------------------------------------
test('Stage toys [T7]: the ready chirp fires once per cooldown, on the cooldown -> ready edge', () => {
  const { mega, stageManager } = makeMega('the_sift');
  const chime = toyOf(mega, 'app_sift_chime');
  const ready = spySfx('toyReady');
  const ring = spySfx('tideChime');
  try {
    mega.triggerStageToy(chime, idlePlayer(-60), [], makeCamera(), 0);
    let readyFrameTimer = 0;
    run(mega, stageManager, idlePlayer(-700), [], 10, makeCamera(), () => {
      if (ready.calls.length === 1 && !readyFrameTimer) readyFrameTimer = chime.readyTimer;
    });
    assert.equal(ready.calls.length, 1, 'one chirp per cooldown');
    assert.equal(ready.calls[0][0], 'app_sift_chime');
    assert.ok(readyFrameTimer > TOY_READY_PULSE_TIME - 0.05, 'the ready pulse starts on the same frame');
    assert.equal(chime.cooldownMax, 0, 'the fill bar resets once ready');
  } finally {
    ready.restore();
    ring.restore();
  }

  // tickToyFeel itself: true once, only after the decrement.
  const toy = { cooldown: 0.01 };
  markToyPressed(toy);
  const prev = toy.cooldown;
  assert.equal(tickToyFeel(toy, DT, prev), false, 'called before the decrement it cannot see the edge');
  toy.cooldown = 0;
  assert.equal(tickToyFeel(toy, DT, prev), true, 'called after the decrement it reports the edge');
  assert.equal(tickToyFeel(toy, DT, 0), false, 'and only once');
});

test('Stage toys [T7]: every trigger plays its own toy sound; pads boing at their own pitch, zombies quieter', () => {
  const names = ['videoPause', 'trackSkip', 'slideWipe', 'tideChime', 'wagonLaunch', 'slimeBoing'];
  const spies = Object.fromEntries(names.map((n) => [n, spySfx(n)]));
  try {
    for (const [theme, kind] of [['video_studio', 'app_pause_btn'], ['music_player', 'app_skip_btn'], ['slides', 'app_present_btn'], ['the_sift', 'app_sift_chime']]) {
      const { mega } = makeMega(theme);
      mega.triggerStageToy(toyOf(mega, kind), idlePlayer(-60), [], makeCamera(), 0);
    }
    const ow = makeMega('pencil_village');
    ow.mega.triggerStageToy(toyOf(ow.mega, 'wagon'), { facing: 1 }, [], makeCamera(), 0);
    for (const n of ['videoPause', 'trackSkip', 'slideWipe', 'tideChime', 'wagonLaunch']) {
      assert.equal(spies[n].calls.length, 1, `${n} plays on its toy's trigger`);
    }

    const pads = ow.mega.stageToys.filter((t) => t.kind === 'slime_pad');
    for (const pad of pads) {
      const p = idlePlayer(pad.x);
      ow.mega.updateStageToys(DT, p, [], makeCamera(), ow.stageManager, 0);
    }
    const loud = spies.slimeBoing.calls.filter((c) => !c[1]);
    assert.deepEqual(loud.map((c) => c[0]), [0.94, 1.06], 'left pad is pitched down, right pad up');

    const before = spies.slimeBoing.calls.length;
    const zombie = makeTarget(pads[0].x);
    ow.mega.updateStageToys(DT, idlePlayer(-800), [zombie], makeCamera(), ow.stageManager, 0);
    zombie.vy = 0;
    ow.mega.updateStageToys(DT, idlePlayer(-800), [zombie], makeCamera(), ow.stageManager, 0);
    const zCalls = spies.slimeBoing.calls.slice(before);
    assert.equal(zombie.vy, -620, 'zombies still bounce');
    assert.equal(zCalls.length, 1, 'the zombie boing is throttled per pad');
    assert.equal(zCalls[0][1], true, 'and quiet');
    assert.ok(pads[0].padSquashV !== 0 || pads[0].padSquash !== 0, 'the pad spring reacts');
  } finally {
    for (const n of names) spies[n].restore();
  }
});

test('Stage toys [T7]: the Tide Chime root follows the tide (FLOW / THRIVE / ENDURE)', () => {
  assert.deepEqual(SIFT_TIDES.map((t) => t.f0), [523.25, 587.33, 392]);
  assert.equal(getTideChimeRoot(0), 523.25);
  assert.equal(getTideChimeRoot(23), 587.33);
  assert.equal(getTideChimeRoot(45), 392);
  const s = getSiftTide(5);
  assert.equal(getSiftTide(50), s, 'getSiftTide keeps returning the shared state object');
  const { mega } = makeMega('the_sift', false, 45);
  mega._toyStageTime = 45;
  const ring = spySfx('tideChime');
  try {
    mega.triggerStageToy(toyOf(mega, 'app_sift_chime'), idlePlayer(-60), [], makeCamera(), 0);
  } finally {
    ring.restore();
  }
  assert.equal(ring.calls[0][0], 392, 'rung during ENDURE it rings on G4');
});

test('Stage toys [T7]: every toySfx recipe creates at most 12 WebAudio nodes', () => {
  let created = 0;
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const makeNode = () => new Proxy({}, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'connect' || prop === 'disconnect' || prop === 'start' || prop === 'stop') return () => {};
      if (typeof prop === 'symbol') return undefined;
      target[prop] = param();
      return target[prop];
    },
    set(target, prop, value) { target[prop] = value; return true; }
  });
  const ctx = new Proxy({ currentTime: 0, state: 'running', sampleRate: 44100 }, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (typeof prop === 'string' && prop.startsWith('create')) {
        return () => { created++; return makeNode(); };
      }
      return undefined;
    },
    set(target, prop, value) { target[prop] = value; return true; }
  });
  const saved = { ctx: audio.ctx, sfxGain: audio.sfxGain, noiseBuffer: audio.noiseBuffer, enabled: audio.enabled };
  audio.ctx = ctx;
  audio.sfxGain = makeNode();
  audio.noiseBuffer = {};
  audio.enabled = true;
  const cases = [
    ['tideChime', [523.25]], ['tideChime', []], ['videoPause', []], ['videoResume', []],
    ['trackSkip', []], ['slideWipe', []], ['slimeBoing', [0.94]], ['slimeBoing', [1.06, true]],
    ['wagonLaunch', []], ['wagonHit', []], ['wheelClack', [0.5]], ['wallClunk', []],
    ['toyReady', ['app_pause_btn']], ['toyReady', ['app_sift_chime', 392]]
  ];
  try {
    const seen = new Set();
    for (const [name, args] of cases) {
      ctx.currentTime += 5; // past every throttle
      created = 0;
      assert.equal(toySfx[name](...args), true, `${name} plays when audio is up`);
      assert.ok(created > 0, `${name} builds nodes`);
      assert.ok(created <= TOY_SFX_NODE_BUDGET, `${name}(${args.join(', ')}) creates ${created} nodes (budget ${TOY_SFX_NODE_BUDGET})`);
      seen.add(name);
    }
    for (const name of Object.keys(toySfx)) assert.ok(seen.has(name), `${name} is covered by the node budget test`);
    for (const kind of ['app_sift_chime', 'app_pause_btn', 'app_skip_btn', 'app_present_btn', 'wagon', 'slime_pad']) {
      ctx.currentTime += 5;
      created = 0;
      assert.equal(playToyTriggerSfx(kind), true, `${kind} has a trigger sound`);
      assert.ok(created <= TOY_SFX_NODE_BUDGET);
    }
    ctx.currentTime += 0.01;
    assert.equal(toySfx.wagonHit(), true);
    assert.equal(toySfx.wagonHit(), false, 'the same sound retriggered within the gap is skipped');
  } finally {
    Object.assign(audio, saved);
  }
  assert.equal(toySfx.tideChime(), false, 'no audio context: nothing plays and nothing throws');
});

// ----------------------------------------------------------------------------
// T9 / T11 / tactile 2D visuals
// ----------------------------------------------------------------------------
test('Stage toys [T11]: toy banners fit a phone (<= 22 characters)', () => {
  particles.damageTexts.length = 0;
  for (const [theme, kind] of [['video_studio', 'app_pause_btn'], ['music_player', 'app_skip_btn'], ['slides', 'app_present_btn'], ['the_sift', 'app_sift_chime']]) {
    const { mega } = makeMega(theme);
    mega.triggerStageToy(toyOf(mega, kind), idlePlayer(-60), [], makeCamera(), 0);
  }
  const banners = particles.damageTexts.filter((t) => t.isBanner).map((t) => t.text);
  assert.deepEqual(banners, ['⏸️ VIDEO PAUSED!', '⏭️ BASS DROP!', '📊 SLIDE WIPE!', '🎵 TIDE CHIME!']);
  for (const b of banners) assert.ok([...b].length <= 22, `${b} is short enough`);
});

test('Stage toys [T9]: trophy rematch prompts and cooldown labels are prebuilt strings', () => {
  assert.equal(TROPHY_REMATCH_PROMPTS.length, TROPHY_MONUMENT_BOSSES.length);
  assert.ok(Object.isFrozen(TROPHY_REMATCH_PROMPTS));
  assert.equal(TROPHY_REMATCH_PROMPTS[1], '[E] REMATCH: THE DARK LORD');
  assert.equal(getTrophyRematchPrompt(TROPHY_MONUMENT_BOSSES[1]), TROPHY_REMATCH_PROMPTS[1]);
  const mega = new MegaFeaturesController({ is3D: false });
  const sm = { theme: 'trophy', isTrophyRoom: true, stageTime: 0 };
  mega.spawnStageToys(sm, 0);
  save.data.highestStageCleared = 10;
  mega.updateStageToys(DT, idlePlayer(-685), [], makeCamera(), sm, 0);
  assert.equal(mega.nearbyTrophyBoss, TROPHY_MONUMENT_BOSSES[1]);
  assert.equal(mega.nearbyTrophyPrompt, TROPHY_REMATCH_PROMPTS[1], 'the prompt is the shared string, not a new one');
  const { ctx, calls } = createRecordingCtx();
  mega.drawStageToys2D(ctx, 0, 0);
  assert.equal(calls.fillText[0], TROPHY_REMATCH_PROMPTS[1]);
  assert.equal(getCooldownLabel(7.2), getCooldownLabel(7.9), 'cached label');
  assert.equal(getCooldownLabel(7.2), '8s');
});

test('Stage toys [T9]: per-frame toy code has no template strings, iterators, closures or shadowBlur', () => {
  const perFrame = [
    'updateStageToys', 'updateSlimePad', 'updateWagon', 'ramWithWagon', 'onWagonWall',
    'advanceToyPulse', 'updateSlideWipe', 'consumeToyStrike', 'isToyInReach', 'isOnSlimePad',
    'drawStageToys2D', 'drawSlimePad2D', 'drawWagon2D', 'drawAppConsole2D'
  ];
  for (const name of perFrame) {
    const body = methodSource(GF_SRC, name);
    assert.ok(!body.includes('`'), `${name} builds no template strings`);
    assert.doesNotMatch(body, /for\s*\(\s*(const|let|var)\s+\w+\s+of\b/, `${name} uses indexed loops`);
    assert.doesNotMatch(body, /\.(map|filter|find|forEach|some|every|reduce)\(/, `${name} has no array callbacks`);
    assert.doesNotMatch(body, /=>/, `${name} creates no closures`);
    assert.doesNotMatch(body, /shadowBlur/, `${name} leaves the quality governor alone`);
    assert.doesNotMatch(body, /toUpperCase|toFixed|\+ 's'/, `${name} builds no strings`);
  }
  for (const name of ['tickToyFeel', 'stepToySpring', 'getToyPressScale', 'getToyCooldownFraction', 'getCooldownLabel', 'getSiftTide']) {
    const start = FX_SRC.indexOf('export function ' + name + '(');
    assert.ok(start >= 0, `${name} exists`);
    const body = FX_SRC.slice(start, FX_SRC.indexOf('\n}\n', start));
    assert.ok(!body.includes('`') && !/=>/.test(body), `${name} allocates nothing`);
  }
});

test('Stage toys: stage_toy_fx stays Three.js-free and gameplay_features imports it at ?v=1.0', () => {
  assert.doesNotMatch(FX_SRC, /three\.module|from\s+['"][^'"]*three/i);
  assert.match(GF_SRC, /from '\.\/stage_toy_fx\.js\?v=3\.2'/);
  assert.match(FX_SRC, /Call once per frame AFTER the toy's\s*\n\s*\* cooldown has been decremented/, 'tickToyFeel documents the call order its edge needs');
});

test('Stage toys: drawStageToys2D balances save/restore in every toy state, including reduced effects', () => {
  const states = [];
  for (const theme of ['pencil_village', 'lucky_orb', 'the_sift', 'video_studio', 'music_player', 'slides']) {
    const { mega, stageManager } = makeMega(theme);
    states.push(mega);
    for (const toy of mega.stageToys) {
      if (toy.kind === 'wagon') {
        mega.triggerStageToy(toy, { facing: -1 }, [], makeCamera(), 0);
        mega.updateStageToys(0.1, idlePlayer(-900), [], makeCamera(), stageManager, 0);
      } else if (toy.kind === 'slime_pad') {
        kickToySpring(toy);
        stepToySpring(toy, 0.05);
      } else {
        mega.triggerStageToy(toy, idlePlayer(-60), [], makeCamera(), 0);
      }
    }
    if (theme === 'video_studio') mega.videoPauseTimer = 0.5;
  }
  const origReduced = particles.reducedEffects;
  try {
    for (const reduced of [false, true]) {
      particles.reducedEffects = reduced;
      for (const mega of states) {
        for (const phase of [0, 1, 2]) {
          for (const toy of mega.stageToys) {
            if (phase === 1) { toy.cooldown = 0; toy.readyTimer = 0.3; toy.flashTimer = 0.05; }
            if (phase === 2) { toy.readyTimer = 0; toy.pressTimer = 0; toy.flashTimer = 0; }
          }
          const { ctx, calls } = createRecordingCtx();
          mega.drawStageToys2D(ctx, 1.25, 0);
          assert.equal(calls.save, calls.restore, 'balanced save/restore');
          assert.equal(calls.shadowBlurSet, 0, 'no shadowBlur');
          for (const text of calls.fillText) assert.equal(typeof text, 'string');
        }
      }
    }
  } finally {
    particles.reducedEffects = origReduced;
  }
});

test('Stage toys: 2D console visuals show cooldown fill, countdown, ready ring and press-in', () => {
  const { mega, stageManager } = makeMega('music_player');
  const skip = toyOf(mega, 'app_skip_btn');
  mega.triggerStageToy(skip, idlePlayer(-60), [], makeCamera(), 0);
  run(mega, stageManager, idlePlayer(-700), [], 2);
  assert.ok(Math.abs(getToyCooldownFraction(skip) - 6 / 8) < 0.02, 'cooldown fraction drains');
  const scaleCalls = [];
  const rects = [];
  const drawWith = (reduced) => {
    const origReduced = particles.reducedEffects;
    particles.reducedEffects = reduced;
    const { ctx, calls } = createRecordingCtx();
    const proxied = new Proxy(ctx, {
      get(target, prop) {
        if (prop === 'scale') return (x, y) => scaleCalls.push([x, y]);
        if (prop === 'fillRect') return (x, y, w, h) => rects.push([x, y, w, h]);
        if (prop === 'strokeRect') return (x, y, w, h) => rects.push(['stroke', x, y, w, h]);
        return target[prop];
      },
      set(target, prop, value) { target[prop] = value; return true; }
    });
    mega.drawStageToys2D(proxied, 2, 0);
    particles.reducedEffects = origReduced;
    return calls;
  };
  let calls = drawWith(false);
  assert.ok(calls.fillText.includes(getCooldownLabel(skip.cooldown)), 'countdown label');
  assert.ok(['6s', '7s'].includes(getCooldownLabel(skip.cooldown)));
  const bar = rects.find((r) => r[0] === -skip.width / 2 + 6 && r[1] === -9 && r[2] < skip.width - 12);
  assert.ok(bar && Math.abs(bar[2] - (skip.width - 12) * 0.25) < 2, 'the accent bar shows how far the recharge has come');

  // Ready ring right after the ready edge; skipped under reduced effects.
  run(mega, stageManager, idlePlayer(-700), [], 6.05);
  assert.ok(skip.readyTimer > 0);
  rects.length = 0;
  calls = drawWith(false);
  const ringRects = rects.filter((r) => r[0] === 'stroke');
  assert.equal(ringRects.length, 1, 'an expanding ready ring');
  assert.ok(calls.fillText.includes(skip.label), 'ready shows the label again');
  rects.length = 0;
  drawWith(true);
  assert.equal(rects.filter((r) => r[0] === 'stroke').length, 0, 'reduced effects drop the decorative ring');

  // Press-in squash anchored at the ground.
  scaleCalls.length = 0;
  skip.pressTimer = 0.11;
  drawWith(false);
  assert.equal(scaleCalls.length, 1);
  assert.ok(scaleCalls[0][1] < 1 && scaleCalls[0][0] > 1, 'squashes down and spreads out');
});

test('Stage toys: slime pad spring squashes, overshoots a little and settles (stable at dt = 0.1)', () => {
  const pad = { padSquash: 0, padSquashV: 0 };
  kickToySpring(pad);
  let peak = 0;
  let minAfterPeak = 0;
  for (let i = 0; i < 60; i++) {
    stepToySpring(pad, DT);
    peak = Math.max(peak, pad.padSquash);
    if (i > 10) minAfterPeak = Math.min(minAfterPeak, pad.padSquash);
  }
  assert.ok(peak > 0.15 && peak < 0.3, `peak squash ${peak.toFixed(3)}`);
  assert.ok(minAfterPeak < 0 && minAfterPeak > -0.1, 'a small overshoot');
  assert.equal(pad.padSquash, 0, 'settles to exactly 0 within a second');
  const coarse = { padSquash: 0, padSquashV: 0 };
  kickToySpring(coarse);
  for (let i = 0; i < 20; i++) stepToySpring(coarse, 0.1);
  assert.ok(Math.abs(coarse.padSquash) < 0.01, 'large frames stay stable');

  // The pad toy uses it instead of the old binary squash.
  const { mega, stageManager } = makeMega('pencil_village');
  const padToy = toyOf(mega, 'slime_pad');
  mega.updateStageToys(DT, idlePlayer(padToy.x), [], makeCamera(), stageManager, 0);
  assert.ok(padToy.padSquash > 0, 'bouncing a fighter squashes the pad');
});

test('Stage toys: the real Player and Zombie classes drive the console and the pulse end to end', () => {
  const { mega, stageManager } = makeMega('the_sift');
  const chime = toyOf(mega, 'app_sift_chime');
  const player = new Player(-70, 0);
  player.facing = 1;
  player.isGrounded = true;
  const foe = new Zombie(400, 0, 'walker', 1);
  const hp0 = foe.hp;
  const ring = spySfx('tideChime');
  try {
    player.executeLightCombo([foe], makeCamera());
    assert.ok(player.activeMove, 'a real swing starts');
    assert.equal(player.activeMove.hitApplied, false);
    mega.updateStageToys(DT, player, [foe], makeCamera(), stageManager, 0);
    assert.equal(chime.cooldown, 0, 'not on the anticipation frame');
    for (let i = 0; i < 12 && !player.activeMove?.hitApplied; i++) player.updateActiveMove(DT);
    assert.equal(player.activeMove?.hitApplied, true, 'the swing reached contact');
    mega.updateStageToys(DT, player, [foe], makeCamera(), stageManager, 0);
    assert.ok(chime.cooldown > 7.9, 'contact rings the chime');
    run(mega, stageManager, idlePlayer(-700), [foe], 0.5);
  } finally {
    ring.restore();
  }
  assert.ok(foe.hp < hp0 || foe.isDead, 'the pulse reached the walker');
  assert.ok(foe.stunTimer > 0, 'and stunned it');
});
