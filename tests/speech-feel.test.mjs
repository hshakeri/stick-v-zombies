// In-fight speech bubble feel: vapour fade-out, combat transparency,
// allocation-free layout/clamping, cooldownMs/repeatKey suppression, and busy-fight cap.
import assert from 'node:assert/strict';
import test from 'node:test';

import * as THREE from '../3d/lib/three.module.min.js';
const { audio } = await import('../js/engine/audio.js?v=10.6');
const { speech: speech2d } = await import('../js/engine/speech.js?v=10.6');
const speechMod = await import('../3d/js/speech3d.js?v=11.6');
const { BOSS_REGISTRY } = await import('../3d/js/boss_registry.js?v=1.2');

const {
  speech3d,
  SpeechBubbleManager3D,
  MAX_ACTIVE_BUBBLES_3D,
  BUBBLE_RISE_SPEED,
  COMIC_BUBBLE_FILL,
  COMIC_BUBBLE_COMBAT_FILL,
  FADE_IN_SECONDS,
  VAPOR_SECONDS,
  VAPOR_EXTRA_RISE_PX,
  VAPOR_SCALE_GROW,
  OVERLAP_PLAYER_ALPHA,
  OVERLAP_BOSS_ALPHA,
  COMBAT_FRAME_FILL_ALPHA,
  COMBAT_TEXT_MIN_ALPHA,
  VIEWPORT_MARGIN_PX,
  BUBBLE_OVERLAP_GAP_PX,
  BUSY_FIGHT_INTENSITY,
  BUSY_FIGHT_MAX_BUBBLES,
  BUSY_FIGHT_REJECT_PRIORITY,
  PLAYER_BODY_HEIGHT
} = speechMod;

test('compact lessons and campaign results have priority over redundant player quips', t => {
  const oldDocument = globalThis.document;
  const oldMatchMedia = globalThis.matchMedia;
  t.after(() => {
    if (oldDocument) globalThis.document = oldDocument; else delete globalThis.document;
    if (oldMatchMedia) globalThis.matchMedia = oldMatchMedia; else delete globalThis.matchMedia;
  });
  let active = true;
  globalThis.document = { getElementById: id => id === 'mission-strip' && { classList: { contains: () => active } } };
  globalThis.matchMedia = () => ({ matches: true });
  const mgr = new SpeechBubbleManager3D(() => 1000);
  assert.equal(mgr.onCombatEvent('stage_start', { stage: 1 }), null);
  globalThis.matchMedia = () => ({ matches: false });
  assert.equal(mgr.onCombatEvent('stage_start', { stage: 5 }), null);
  assert.ok(mgr.onCombatEvent('stage_start', { stage: 1 }));
  mgr.reset();
  active = false;
  assert.ok(mgr.onCombatEvent('stage_start', { stage: 2 }));
  mgr.reset();
  mgr.triggerNamedBanter('boss_titan_defeat');
  mgr.update(0.1);
  active = true;
  for (let t = 0; t < 1.4; t += 0.05) mgr.update(0.05);
  assert.deepEqual(mgr.activeBubbles.map(b => b.speakerId), ['titan'], 'the summary replaces the answer to a beaten boss');
  assert.equal(mgr.onCombatEvent('stage_clear', {}), null);
  active = false;
  mgr.reset();
  assert.ok(mgr.onCombatEvent('stage_clear', {}));

  // The last boss is the end of the story: that conversation is always finished.
  mgr.reset();
  active = true;
  mgr.triggerNamedBanter('boss_h4c3r_defeat');
  const said = new Set();
  for (let t = 0; t < 12; t += 0.05) {
    mgr.update(0.05);
    for (const b of mgr.activeBubbles) said.add(b.text);
  }
  assert.equal(said.size, speechMod.BANTER_CHAINS.boss_h4c3r_defeat.length);
});

const identityCam = {
  worldToScreen: (x, y) => ({ x, y, zDepth: 35, scale: 1, visible: true })
};

function createRecordingCtx(width = 800, height = 600, initialAlpha = 1, realStack = false) {
  const stack = [];
  const state = {
    globalAlpha: initialAlpha,
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    canvas: { width, height }
  };
  const log = {
    globalAlphas: [],
    translates: [],
    scales: [],
    fills: [],
    fillRects: [],
    strokes: [],
    texts: [],
    moves: [],
    lines: [],
    saves: 0,
    restores: 0,
    touchedFilter: false,
    touchedShadowBlur: false
  };

  const ctx = new Proxy(state, {
    get(target, prop) {
      if (prop === 'filter') { log.touchedFilter = true; return target.filter; }
      if (prop === 'shadowBlur') { log.touchedShadowBlur = true; return target.shadowBlur; }
      if (prop in target) return target[prop];
      if (prop === 'save') {
        return () => {
          log.saves++;
          if (realStack) stack.push({ globalAlpha: target.globalAlpha, fillStyle: target.fillStyle, strokeStyle: target.strokeStyle });
        };
      }
      if (prop === 'restore') {
        return () => {
          log.restores++;
          if (realStack && stack.length > 0) {
            const top = stack.pop();
            target.globalAlpha = top.globalAlpha;
            target.fillStyle = top.fillStyle;
            target.strokeStyle = top.strokeStyle;
          }
        };
      }
      if (prop === 'translate') return (x, y) => log.translates.push({ x, y, globalAlpha: target.globalAlpha });
      if (prop === 'scale') return (x, y) => log.scales.push({ x, y, globalAlpha: target.globalAlpha });
      if (prop === 'fill') return () => log.fills.push({ fillStyle: String(target.fillStyle), globalAlpha: target.globalAlpha });
      if (prop === 'fillRect') return (x, y, w, h) => log.fillRects.push({ x, y, w, h, globalAlpha: target.globalAlpha });
      if (prop === 'stroke') return () => log.strokes.push({ strokeStyle: String(target.strokeStyle), globalAlpha: target.globalAlpha });
      if (prop === 'fillText') return (text, x, y) => log.texts.push({ text, x, y, fillStyle: String(target.fillStyle), globalAlpha: target.globalAlpha });
      if (prop === 'moveTo') return (x, y) => log.moves.push({ x, y });
      if (prop === 'lineTo') return (x, y) => log.lines.push({ x, y });
      if (prop === 'measureText') return (s) => ({ width: String(s).length * 8 });
      return () => {};
    },
    set(target, prop, value) {
      if (prop === 'filter') log.touchedFilter = true;
      if (prop === 'shadowBlur') log.touchedShadowBlur = true;
      if (prop === 'globalAlpha') log.globalAlphas.push(value);
      target[prop] = value;
      return true;
    }
  });

  return { ctx, state, log };
}

function parseRgbaAlpha(color) {
  const m = /rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*([0-9.]+)\s*\)/.exec(String(color));
  return m ? Number(m[1]) : 1;
}

function bubbleRect(b) {
  const scale = b.depthScale > 0 ? b.depthScale : 1;
  const isShout = b.style === 'shout';
  const halfW = ((b.width || 100) * 0.5 + (isShout ? 6 : 0)) * scale;
  const topPad = b.mood ? 13 : (b.badge ? 9 : (isShout ? 6 : 0));
  const botPad = isShout ? 6 : 0;
  const topExt = ((b.height || 42) * 0.5 + topPad) * scale;
  const botExt = ((b.height || 42) * 0.5 + botPad) * scale;
  return {
    left: b.layoutX - halfW,
    right: b.layoutX + halfW,
    top: b.layoutY - topExt,
    bottom: b.layoutY + botExt
  };
}

function withStubbedChirp(fn) {
  const orig = audio.playSpeechChirp;
  let calls = 0;
  audio.playSpeechChirp = () => { calls++; };
  try {
    return fn(() => calls, () => { calls = 0; });
  } finally {
    audio.playSpeechChirp = orig;
  }
}

test('Exported tuning constants match expected ranges', () => {
  assert.equal(VAPOR_SECONDS, 0.7);
  assert.equal(FADE_IN_SECONDS, 0.15);
  assert.ok(VAPOR_EXTRA_RISE_PX >= 18 && VAPOR_EXTRA_RISE_PX <= 28, `extra rise ${VAPOR_EXTRA_RISE_PX} in 18..28`);
  assert.ok(Math.abs(VAPOR_SCALE_GROW - 0.06) < 0.001);
  assert.ok(OVERLAP_PLAYER_ALPHA > 0.2 && OVERLAP_PLAYER_ALPHA <= 0.4);
  assert.ok(OVERLAP_BOSS_ALPHA > OVERLAP_PLAYER_ALPHA && OVERLAP_BOSS_ALPHA <= 0.6);
  assert.ok(Math.abs(COMBAT_FRAME_FILL_ALPHA - 0.62) < 0.01);
  assert.ok(COMBAT_TEXT_MIN_ALPHA >= 0.9);
  assert.equal(VIEWPORT_MARGIN_PX, 8);
  assert.equal(BUBBLE_OVERLAP_GAP_PX, 6);
  assert.equal(BUSY_FIGHT_INTENSITY, 0.75);
  assert.equal(BUSY_FIGHT_MAX_BUBBLES, 2);
  assert.equal(BUSY_FIGHT_REJECT_PRIORITY, 1);
  assert.equal(MAX_ACTIVE_BUBBLES_3D, 3);
  assert.equal(PLAYER_BODY_HEIGHT, 100);
});

test('Vapour fade: fades in over ~0.15s, holds alpha 1 mid-life, monotonically eases to 0 in vapour window, multiplies & restores globalAlpha without filter/shadowBlur', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  const bubble = mgr.spawnSpeechBubble({ x: 400, y: 380 }, 'VAPOUR CHECK!', {
    style: 'comic',
    duration: 2.0,
    sound: false
  });
  assert.ok(bubble);

  // Immediately at spawn (elapsed = 0): fade-in starts at 0
  {
    const { ctx, state, log } = createRecordingCtx(800, 600, 1, false);
    mgr.draw(ctx, identityCam, 800, 600);
    assert.equal(log.fills[0].globalAlpha, 0, 'initial fade-in alpha starts at 0');
    assert.equal(state.globalAlpha, 1, 'globalAlpha restored even with no-op save/restore');
    assert.equal(log.touchedFilter, false, 'must not touch ctx.filter');
    assert.equal(log.touchedShadowBlur, false, 'must not touch ctx.shadowBlur');
  }

  // Partial fade-in (elapsed = 0.075s)
  mgr.update(0.075);
  {
    const { ctx, log } = createRecordingCtx(800, 600, 1, false);
    mgr.draw(ctx, identityCam, 800, 600);
    const a = log.fills[0].globalAlpha;
    assert.ok(a > 0 && a < 1, `fade-in mid-alpha must be in (0,1), got ${a}`);
  }

  // Mid-life plateau (elapsed = 0.25s .. 1.25s): alpha must be exact 1.0 (and multiply pre-existing globalAlpha)
  mgr.update(0.425); // elapsed = 0.5
  {
    const { ctx, state, log } = createRecordingCtx(800, 600, 1, false);
    mgr.draw(ctx, identityCam, 800, 600);
    assert.equal(log.fills[0].globalAlpha, 1, 'frame alpha must be 1 mid-life');
    assert.equal(log.texts[log.texts.length - 1].globalAlpha, 1, 'text alpha must be 1 mid-life');
    assert.equal(log.fills[0].fillStyle, COMIC_BUBBLE_FILL, 'normal comic fill stays COMIC_BUBBLE_FILL');
    assert.equal(state.globalAlpha, 1);
  }
  {
    // Pre-existing ctx.globalAlpha = 0.5 is multiplied and restored
    const { ctx, state, log } = createRecordingCtx(800, 600, 0.5, false);
    mgr.draw(ctx, identityCam, 800, 600);
    assert.ok(Math.abs(log.fills[0].globalAlpha - 0.5) < 1e-6, 'must multiply caller globalAlpha');
    assert.equal(state.globalAlpha, 0.5, 'must restore caller globalAlpha');
  }

  // Advance to start of vapour window (duration 2.0 - 0.7 = 1.3s)
  mgr.update(0.8); // elapsed = 1.3
  const vaporAlphas = [];
  const dt = 0.05;
  for (let step = 0; step < 14; step++) {
    const { ctx, state, log } = createRecordingCtx(800, 600, 1, false);
    mgr.draw(ctx, identityCam, 800, 600);
    assert.equal(state.globalAlpha, 1, 'globalAlpha must restore every frame');
    assert.equal(log.saves, log.restores, 'save/restore must stay balanced');
    assert.equal(log.touchedFilter, false);
    assert.equal(log.touchedShadowBlur, false);
    const frameA = log.fills[0].globalAlpha;
    const textA = log.texts[log.texts.length - 1].globalAlpha;
    assert.ok(Math.abs(frameA - textA) < 1e-6, 'normal vapour fades frame and text together');
    vaporAlphas.push(frameA);
    if (step < 13) mgr.update(dt);
  }

  // Sample right before expiry (elapsed = 1.99s)
  mgr.update(0.04); // elapsed = 1.99
  {
    const { ctx, log } = createRecordingCtx(800, 600, 1, false);
    mgr.draw(ctx, identityCam, 800, 600);
    vaporAlphas.push(log.fills[0].globalAlpha);
  }

  assert.equal(vaporAlphas[0], 1, 'alpha at exact start of vapour window is 1');
  for (let i = 1; i < vaporAlphas.length; i++) {
    assert.ok(
      vaporAlphas[i] < vaporAlphas[i - 1],
      `vapour alpha must be strictly monotonically decreasing at step ${i}: ${vaporAlphas[i - 1]} -> ${vaporAlphas[i]}`
    );
  }
  assert.ok(vaporAlphas[vaporAlphas.length - 1] < 0.01, `alpha near expiry should approach 0, got ${vaporAlphas[vaporAlphas.length - 1]}`);

  // Expires cleanly at duration
  mgr.update(0.02);
  assert.equal(mgr.activeBubbles.length, 0);
});

test('Vapour rise accelerates during the vapour window (extra 18-28 px) and scales up 1.0 -> 1.06', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  const bubble = mgr.spawnSpeechBubble({ x: 400, y: 450 }, 'LIFTING OFF', {
    style: 'comic',
    duration: 2.0,
    sound: false
  });

  // Run at 60 fps through entire lifetime
  const dt = 1 / 60;
  let yAtVaporStart = null;
  let yAtVaporMid = null;
  let yNearEnd = null;
  let scaleAtMidLife = null;
  let scaleNearEnd = null;
  const vaporScales = [];

  for (let f = 1; f <= 119; f++) {
    mgr.update(dt);
    const { ctx, log } = createRecordingCtx(800, 600);
    mgr.draw(ctx, identityCam, 800, 600);
    const ty = log.translates[0].y;
    const sc = log.scales[0].x;
    assert.equal(sc, log.scales[0].y, 'scale must stay uniform');

    if (Math.abs(bubble.elapsed - 0.8) < dt * 0.6) scaleAtMidLife = sc;
    if (yAtVaporStart === null && bubble.elapsed >= 2.0 - VAPOR_SECONDS - dt * 0.5) yAtVaporStart = ty;
    if (yAtVaporMid === null && bubble.elapsed >= 2.0 - VAPOR_SECONDS * 0.5 - dt * 0.5) yAtVaporMid = ty;
    if (bubble.elapsed >= 2.0 - VAPOR_SECONDS) {
      vaporScales.push(sc);
    }
    yNearEnd = ty;
    scaleNearEnd = sc;
  }

  const firstHalfRise = yAtVaporStart - yAtVaporMid;
  const secondHalfRise = yAtVaporMid - yNearEnd;
  assert.ok(
    secondHalfRise > firstHalfRise * 1.4,
    `rise must accelerate in vapour window (first half ${firstHalfRise.toFixed(2)}px vs second half ${secondHalfRise.toFixed(2)}px)`
  );

  const totalVaporRise = yAtVaporStart - yNearEnd;
  const baseLinearRise = VAPOR_SECONDS * BUBBLE_RISE_SPEED;
  const extraRise = totalVaporRise - baseLinearRise;
  assert.ok(
    extraRise >= 18 && extraRise <= 28,
    `total extra vapour rise must be in 18..28px (got ${extraRise.toFixed(2)}px)`
  );

  assert.ok(Math.abs(scaleAtMidLife - 1.0) < 0.001, `mid-life scale should be 1.0, got ${scaleAtMidLife}`);
  assert.ok(scaleNearEnd > 1.05 && scaleNearEnd <= 1.061, `end vapour scale should reach ~1.06, got ${scaleNearEnd}`);
  for (let i = 1; i < vaporScales.length; i++) {
    assert.ok(vaporScales[i] >= vaporScales[i - 1], 'vapour scale must grow monotonically');
  }
});

test('Short-duration bubbles (< FADE_IN + VAPOR_SECONDS) fade safely without NaN', () => {
  const mgr = new SpeechBubbleManager3D(() => 0);
  const b = mgr.spawnSpeechBubble({ x: 400, y: 300 }, 'QUICK!', { duration: 0.4, sound: false });
  assert.ok(b);
  for (let i = 0; i < 7; i++) {
    mgr.update(0.05);
    const { ctx, log } = createRecordingCtx(800, 600);
    mgr.draw(ctx, identityCam, 800, 600);
    assert.ok(Number.isFinite(log.fills[0].globalAlpha) && log.fills[0].globalAlpha >= 0 && log.fills[0].globalAlpha <= 1);
    assert.ok(Number.isFinite(log.scales[0].x) && log.scales[0].x > 0);
  }
});

test('cooldownMs and repeatKey suppress repeats with zero chirp, zero pool pop, and no timer extension', () => {
  withStubbedChirp((getChirps, resetChirps) => {
    let now = 0; // explicitly test clock starting at 0!
    const mgr = new SpeechBubbleManager3D(() => now);

    // Seed bubblePool so we can prove rejected spawns never pop from pool
    const seeded = mgr.spawnSpeechBubble('seed', 'SEED', { sound: false });
    mgr.dismissBubble(seeded.id);
    mgr.speakerCooldowns.clear();
    const poolBefore = mgr.bubblePool.length;
    assert.equal(poolBefore, 1);
    resetChirps();

    const boss = { id: 'mutated_enderman', name: 'MUTATED ENDERMAN', isBoss: true, x: 300, y: 300 };

    // 1. Explicit speakerKey + cooldownMs via spawnSpeechBubble
    const first = mgr.spawnSpeechBubble(boss, 'VOID BLINK!', {
      speakerKey: 'mutatedEnderman:blink',
      cooldownMs: 2500,
      sound: true
    });
    assert.ok(first, 'first bubble at clock=0 must spawn');
    assert.equal(getChirps(), 1, 'admitted bubble must chirp once');
    assert.equal(mgr.soundTriggered.length, 1);
    assert.equal(mgr.bubblePool.length, 0, 'admitted bubble popped recycled object');

    // Re-seed pool for rejection checks
    mgr._recycleBubble({ id: 999 });
    assert.equal(mgr.bubblePool.length, 1);

    // Repeat inside window at t=1000 and t=2499 -> must return null and change nothing
    now = 1000;
    const dup1 = mgr.spawnSpeechBubble(boss, 'VOID BLINK!', {
      speakerKey: 'mutatedEnderman:blink',
      cooldownMs: 2500,
      sound: true
    });
    assert.equal(dup1, null, 'repeat at 1000ms (< 2500ms) must return null');
    assert.equal(getChirps(), 1, 'rejected repeat must NOT chirp');
    assert.equal(mgr.soundTriggered.length, 1, 'rejected repeat must NOT append soundTriggered');
    assert.equal(mgr.bubblePool.length, 1, 'rejected repeat must NOT pop bubblePool');

    now = 2499;
    const dup2 = mgr.spawnSpeechBubble(boss, 'OTHER TEXT SAME KEY', {
      speakerKey: 'mutatedEnderman:blink',
      cooldownMs: 2500,
      sound: true
    });
    assert.equal(dup2, null, 'repeat at 2499ms (< 2500ms) must return null');
    assert.equal(getChirps(), 1);
    assert.equal(mgr.bubblePool.length, 1);

    // Different speakerKey on the same boss is allowed inside the other key's cooldown
    const otherKey = mgr.spawnSpeechBubble(boss, 'CHUNK SLAM!', {
      speakerKey: 'mutatedEnderman:chunks',
      cooldownMs: 2500
    });
    assert.ok(otherKey, 'distinct speakerKey must be allowed');
    assert.equal(getChirps(), 2);

    // At exact t=2500 (proves dup2 at 2499 did NOT extend the timer)
    now = 2500;
    const allowed = mgr.spawnSpeechBubble(boss, 'VOID BLINK!', {
      speakerKey: 'mutatedEnderman:blink',
      cooldownMs: 2500
    });
    assert.ok(allowed, 'spawn at exact 2500ms boundary must succeed');
    assert.equal(getChirps(), 3);

    // 2. spawnBubble fallback to speakerType string (exact campaign3d.js pattern)
    mgr.reset();
    resetChirps();
    now = 5000;
    const ok1 = mgr.spawnBubble(boss.x, boss.y - 154, '*ZZZT... BEHIND YOU...*', 'mutatedEnderman:blink', 1.2, {
      anchor: boss,
      cooldownMs: 2500
    });
    assert.equal(ok1, true);
    assert.equal(getChirps(), 1);

    now = 6200;
    const ok2 = mgr.spawnBubble(boss.x, boss.y - 154, '*ZZZT... BEHIND YOU...*', 'mutatedEnderman:blink', 1.2, {
      anchor: boss,
      cooldownMs: 2500
    });
    assert.equal(ok2, false, 'boss attack bark via spawnBubble must suppress inside cooldownMs');
    assert.equal(getChirps(), 1, 'suppressed spawnBubble must NOT chirp');

    // Same boss same line with different speakerType (no explicit repeatKey) is also suppressed inside cooldownMs
    const okSameLine = mgr.spawnBubble(boss.x, boss.y - 154, '*ZZZT... BEHIND YOU...*', 'mutatedEnderman:alt', 1.2, {
      anchor: boss,
      cooldownMs: 2500
    });
    assert.equal(okSameLine, false, 'boss must not re-show exact same line inside cooldownMs');
    assert.equal(getChirps(), 1);

    // cooldownMs: 0 bypasses cooldown (e.g. phase change / defeat shouts)
    const okZero = mgr.spawnBubble(boss.x, boss.y - 154, 'PHASE TWO!', 'mutatedEnderman:blink', 1.5, {
      anchor: boss,
      cooldownMs: 0
    });
    assert.equal(okZero, true, 'cooldownMs: 0 must bypass cooldown');
    assert.equal(getChirps(), 2);

    // 3. shoutBoss honours cooldownMs/repeatKey for BANTER_CHAINS entries
    mgr.reset();
    now = 10000;
    assert.equal(mgr.shoutBoss(0, 0, 'luckyOrb', 'roll', 1.35, { repeatKey: 'luckyOrb:roll', cooldownMs: 2800 }), true);
    now = 11000;
    assert.equal(mgr.shoutBoss(0, 0, 'luckyOrb', 'roll', 1.35, { repeatKey: 'luckyOrb:roll', cooldownMs: 2800 }), false);
    now = 12800;
    assert.equal(mgr.shoutBoss(0, 0, 'luckyOrb', 'roll', 1.35, { repeatKey: 'luckyOrb:roll', cooldownMs: 2800 }), true);

    // Backward clock jump must not permanently lock out a speaker
    now = 100;
    const afterJump = mgr.spawnSpeechBubble('orange', 'CLOCK RESET OK', { cooldownMs: 2500 });
    assert.ok(afterJump);
  });
});

test('Combat transparency: player body box overlap eases alpha toward ~0.35 (not snapped) and keeps text more legible than frame', () => {
  const mgrStep = new SpeechBubbleManager3D(() => 1000);
  // Start with player far away and advance past fade-in so lifeAlpha is exact 1.0
  mgrStep.playerRef = { x: 100, y: 500, z: 0 };
  const bs = mgrStep.spawnSpeechBubble({ x: 400, y: 100, z: 0 }, 'OVER PLAYER', {
    style: 'comic',
    duration: 4.0,
    sound: false
  });
  mgrStep.update(0.25);
  {
    const { ctx, log } = createRecordingCtx(800, 600);
    mgrStep.draw(ctx, identityCam, 800, 600);
    assert.equal(log.fills[0].globalAlpha, 1, 'no overlap when player is far away');
  }
  // Move player onto the bubble near top edge (feet y=120, head y=20) so viewport clamping keeps overlap
  mgrStep.playerRef = { x: 400, y: 120, z: 0 };
  mgrStep.update(1 / 60);
  let afterOneFrame;
  {
    const { ctx, log } = createRecordingCtx(800, 600);
    mgrStep.draw(ctx, identityCam, 800, 600);
    afterOneFrame = log.fills[0].globalAlpha;
    assert.ok(
      afterOneFrame < 0.99 && afterOneFrame > OVERLAP_PLAYER_ALPHA + 0.1,
      `alpha must ease rather than snap in one frame (got ${afterOneFrame})`
    );
  }

  // Pump frames until eased near OVERLAP_PLAYER_ALPHA (0.35)
  let lastFrameAlpha = afterOneFrame;
  let lastTextAlpha = 1;
  for (let i = 0; i < 45; i++) {
    mgrStep.update(1 / 60);
    const { ctx, log } = createRecordingCtx(800, 600);
    mgrStep.draw(ctx, identityCam, 800, 600);
    lastFrameAlpha = log.fills[0].globalAlpha;
    lastTextAlpha = log.texts[log.texts.length - 1].globalAlpha;
  }
  assert.ok(
    Math.abs(lastFrameAlpha - OVERLAP_PLAYER_ALPHA) < 0.03,
    `frame alpha should settle near ${OVERLAP_PLAYER_ALPHA} (got ${lastFrameAlpha.toFixed(3)})`
  );
  assert.ok(lastTextAlpha > lastFrameAlpha, `text (${lastTextAlpha.toFixed(3)}) must stay more opaque than frame (${lastFrameAlpha.toFixed(3)})`);
  assert.ok(lastTextAlpha < 0.55, `text must still fade when covering player (got ${lastTextAlpha.toFixed(3)})`);
  assert.equal(bs.alphaTarget, OVERLAP_PLAYER_ALPHA);

  // Move player away again -> alpha eases back toward 1.0
  mgrStep.playerRef = { x: 100, y: 500, z: 0 };
  for (let i = 0; i < 45; i++) {
    mgrStep.update(1 / 60);
    const { ctx, log } = createRecordingCtx(800, 600);
    mgrStep.draw(ctx, identityCam, 800, 600);
    lastFrameAlpha = log.fills[0].globalAlpha;
  }
  assert.ok(lastFrameAlpha > 0.97, `alpha must recover toward 1.0 when player leaves (got ${lastFrameAlpha.toFixed(3)})`);

  // Mid-screen transient overlap: player runs under an existing bubble, dipping alpha while layoutY eases up
  const mgrMid = new SpeechBubbleManager3D(() => 1000);
  mgrMid.playerRef = { x: 100, y: 400, z: 0 };
  const bm = mgrMid.spawnSpeechBubble({ x: 400, y: 390, z: 0 }, 'SLIDING UP', {
    anchorOffsetY: -44,
    duration: 4.0,
    sound: false
  });
  mgrMid.update(0.25);
  mgrMid.draw(createRecordingCtx(800, 600).ctx, identityCam, 800, 600);
  mgrMid.playerRef = { x: 400, y: 400, z: 0 }; // body y: 300..400 covers bm (~343)
  mgrMid.update(1 / 60);
  mgrMid.draw(createRecordingCtx(800, 600).ctx, identityCam, 800, 600);
  assert.ok(bm.alpha < 1, 'alpha dips immediately while bubble eases up out of player body');
  for (let i = 0; i < 50; i++) {
    mgrMid.update(1 / 60);
    mgrMid.draw(createRecordingCtx(800, 600).ctx, identityCam, 800, 600);
  }
  assert.ok(bubbleRect(bm).bottom <= 300 - BUBBLE_OVERLAP_GAP_PX + 1, 'bubble finishes above player head');
  assert.ok(bm.alpha > 0.95, 'alpha recovers once bubble clears player body');
});

test('Combat transparency: overlapping another live boss lowers alpha toward ~0.5, excludes own speaker, and ignores dead bosses', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  const boss = { id: 'warden_boss', isBoss: true, isDead: false, hp: 900, x: 400, y: 380, z: 0, height: 140, radius: 48 };
  const ally = { id: 'red', x: 400, y: 340, z: 0 };

  const bossBubble = mgr.spawnSpeechBubble(boss, 'SONIC BOOM!', {
    anchorOffsetY: -60, // sits directly over boss's own body box
    priority: 5,
    duration: 4.0,
    sound: false
  });
  const allyBubble = mgr.spawnSpeechBubble(ally, 'LOOK OUT!', {
    anchorOffsetY: -60, // sits directly over boss's body box (pushed up if overlapping bossBubble)
    priority: 2,
    duration: 4.0,
    sound: false
  });
  // Place bossBubble off to the side via anchorOffsetX so allyBubble stays over boss body without colliding with bossBubble
  bossBubble.anchorOffsetX = 0;
  bossBubble.anchorOffsetY = -20; // near boss feet (y=360, inside 240..380)
  allyBubble.anchorOffsetY = -80; // near boss chest (y=260, inside 240..380)

  for (let i = 0; i < 50; i++) {
    mgr.update(1 / 60);
    const { ctx } = createRecordingCtx(800, 600);
    mgr.draw(ctx, identityCam, 800, 600);
  }

  assert.equal(bossBubble.alphaTarget, 1, 'boss bubble must NOT dim over its own speaker body');
  assert.ok(bossBubble.alpha > 0.99);
  assert.equal(allyBubble.alphaTarget, OVERLAP_BOSS_ALPHA, 'other bubble overlapping live boss targets ~0.5');
  assert.ok(
    Math.abs(allyBubble.alpha - OVERLAP_BOSS_ALPHA) < 0.03,
    `ally bubble alpha should settle near ${OVERLAP_BOSS_ALPHA}, got ${allyBubble.alpha.toFixed(3)}`
  );

  // When boss dies, ally bubble recovers to 1.0
  boss.isDead = true;
  for (let i = 0; i < 50; i++) {
    mgr.update(1 / 60);
    const { ctx } = createRecordingCtx(800, 600);
    mgr.draw(ctx, identityCam, 800, 600);
  }
  assert.equal(allyBubble.alphaTarget, 1);
  assert.ok(allyBubble.alpha > 0.97, `dead boss must not dim bubble (got ${allyBubble.alpha.toFixed(3)})`);
});

test('Combat transparency: boss fight drops frame fill alpha to ~0.62 while text stays >= 0.9 opaque', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  const boss = { id: 'titan', isBoss: true, isDead: false, hp: 500, x: 400, y: 400, z: 0 };

  // Auto-derived from active boss anchor (no explicit setCombatIntensity call)
  mgr.spawnSpeechBubble(boss, 'BOSS ACTIVE!', { style: 'comic', duration: 3.0, sound: false });
  mgr.update(0.3);
  {
    const { ctx, log } = createRecordingCtx(800, 600);
    mgr.draw(ctx, identityCam, 800, 600);
    const bodyFill = log.fills[0];
    const textDraw = log.texts[log.texts.length - 1];
    assert.equal(bodyFill.fillStyle, COMIC_BUBBLE_COMBAT_FILL);
    const effectiveFillAlpha = parseRgbaAlpha(bodyFill.fillStyle) * bodyFill.globalAlpha;
    assert.ok(Math.abs(effectiveFillAlpha - 0.62) < 0.02, `expected frame fill ~0.62, got ${effectiveFillAlpha}`);
    assert.ok(textDraw.globalAlpha >= 0.9, `expected text alpha >= 0.9, got ${textDraw.globalAlpha}`);
  }

  // Explicit setCombatIntensity(1.0) across all 4 styles (priority 3 shout so busy-fight cap admits it)
  for (const style of ['comic', 'shout', 'cyber', 'pixel']) {
    mgr.reset();
    mgr.setCombatIntensity(1.0);
    const spawned = mgr.spawnSpeechBubble({ x: 400, y: 400 }, 'STYLE CHECK', { style, priority: 3, duration: 3.0, sound: false });
    assert.ok(spawned, `${style} priority-3 shout must spawn at intensity 1.0`);
    mgr.update(0.3);
    const { ctx, log } = createRecordingCtx(800, 600);
    mgr.draw(ctx, identityCam, 800, 600);
    const bodyFill = log.fills[0];
    const textDraw = log.texts[log.texts.length - 1];
    const effectiveFillAlpha = parseRgbaAlpha(bodyFill.fillStyle) * bodyFill.globalAlpha;
    assert.ok(Math.abs(effectiveFillAlpha - 0.62) < 0.02, `${style} combat fill should be ~0.62, got ${effectiveFillAlpha}`);
    assert.ok(textDraw.globalAlpha >= 0.9, `${style} text alpha should be >= 0.9, got ${textDraw.globalAlpha}`);
    assert.equal(log.saves, log.restores, `${style} save/restore must balance`);
  }

  // Clamping & NaN resilience
  mgr.setCombatIntensity(5);
  assert.equal(mgr.getCombatIntensity(), 1);
  mgr.setCombatIntensity(-2);
  assert.equal(mgr.getCombatIntensity(), 0);
  mgr.setCombatIntensity(Number.NaN);
  assert.equal(mgr.getCombatIntensity(), 0, 'NaN must be ignored');
  mgr.setCombatIntensity(null);
  assert.equal(mgr.combatIntensity, null, 'null restores auto-derive');
});

test('Placement: two and three bubbles at the same anchor end up non-overlapping with >= 6px gap, lower-priority pushed up', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  const anchor = { x: 400, y: 420, z: 0 };
  const low = mgr.spawnSpeechBubble(anchor, 'LOW CHATTER', { priority: 1, duration: 3.0, bypassCooldown: true, sound: false });
  const high = mgr.spawnSpeechBubble(anchor, 'BOSS SHOUT!', { priority: 5, duration: 3.0, bypassCooldown: true, sound: false });

  mgr.update(0.2);
  const { ctx, log } = createRecordingCtx(800, 600);
  mgr.draw(ctx, identityCam, 800, 600);

  const rLow = bubbleRect(low);
  const rHigh = bubbleRect(high);
  assert.ok(low.layoutY < high.layoutY, 'lower-priority bubble must be pushed ABOVE higher-priority bubble');
  assert.ok(
    rHigh.top - rLow.bottom >= BUBBLE_OVERLAP_GAP_PX - 0.05,
    `vertical gap must be >= ${BUBBLE_OVERLAP_GAP_PX}px (got ${(rHigh.top - rLow.bottom).toFixed(2)}px)`
  );
  // Higher-priority paints last (on top)
  assert.equal(log.translates.length, 2);

  // Add a third bubble at the same anchor and let layout ease settle
  const mid = mgr.spawnSpeechBubble(anchor, 'MID LINE!', { priority: 3, duration: 3.0, bypassCooldown: true, sound: false });
  for (let i = 0; i < 40; i++) {
    mgr.update(1 / 60);
    const frame = createRecordingCtx(800, 600);
    mgr.draw(frame.ctx, identityCam, 800, 600);
  }
  const rects = [high, mid, low].map(bubbleRect);
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i];
      const b = rects[j];
      const sepX = Math.max(a.left - b.right, b.left - a.right);
      const sepY = Math.max(a.top - b.bottom, b.top - a.bottom);
      assert.ok(
        Math.max(sepX, sepY) >= BUBBLE_OVERLAP_GAP_PX - 0.5,
        `bubbles ${i} and ${j} must stay non-overlapping with ~6px gap (sepX=${sepX.toFixed(2)}, sepY=${sepY.toFixed(2)})`
      );
    }
  }
});

test('Placement: near top edge pushes lower-priority bubble sideways, avoiding edge overflow', () => {
  for (const anchorX of [400, 60, 740]) {
    const mgr = new SpeechBubbleManager3D(() => 1000);
    const anchor = { x: anchorX, y: 40, z: 0 };
    const high = mgr.spawnSpeechBubble(anchor, 'TOP HIGH', { priority: 5, duration: 3.0, bypassCooldown: true, sound: false });
    const low = mgr.spawnSpeechBubble(anchor, 'TOP LOW', { priority: 1, duration: 3.0, bypassCooldown: true, sound: false });

    mgr.update(0.2);
    const { ctx } = createRecordingCtx(800, 600);
    mgr.draw(ctx, identityCam, 800, 600);

    const rH = bubbleRect(high);
    const rL = bubbleRect(low);
    const sepX = Math.max(rH.left - rL.right, rL.left - rH.right);
    assert.ok(
      sepX >= BUBBLE_OVERLAP_GAP_PX - 0.05,
      `at anchorX=${anchorX}, low bubble should separate sideways (sepX=${sepX.toFixed(2)})`
    );
    assert.ok(rH.left >= VIEWPORT_MARGIN_PX - 0.01 && rH.right <= 800 - VIEWPORT_MARGIN_PX + 0.01);
    assert.ok(rL.left >= VIEWPORT_MARGIN_PX - 0.01 && rL.right <= 800 - VIEWPORT_MARGIN_PX + 0.01);
    assert.ok(rH.top >= VIEWPORT_MARGIN_PX - 0.01 && rL.top >= VIEWPORT_MARGIN_PX - 0.01);
  }
});

test('Placement: a bubble tracks a moving speaker exactly; only the layout nudge eases', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  const anchor = { x: 250, y: 350, z: 0 };
  const b = mgr.spawnSpeechBubble(anchor, 'SMOOTH GLIDE', { duration: 3.0, sound: false });

  mgr.update(0.2);
  mgr.draw(createRecordingCtx(800, 600).ctx, identityCam, 800, 600);
  assert.ok(Math.abs(b.layoutX - 250) < 0.01);

  // The speaker moves 200px in one frame: the bubble stays on it (no trailing, even in slow motion).
  anchor.x = 450;
  mgr.update(1 / 600);
  mgr.draw(createRecordingCtx(800, 600).ctx, identityCam, 800, 600);
  assert.ok(Math.abs(b.layoutX - 450) < 0.01, `bubble must stay on its speaker, got ${b.layoutX.toFixed(2)}`);

  // A layout nudge (e.g. pushed aside by another bubble) eases back instead of snapping.
  b.layoutOffX = 60;
  mgr.update(1 / 60);
  mgr.draw(createRecordingCtx(800, 600).ctx, identityCam, 800, 600);
  assert.ok(b.layoutX > 450 + 10 && b.layoutX < 450 + 59, `nudge must ease, got ${b.layoutX.toFixed(2)}`);
  for (let i = 0; i < 30; i++) {
    mgr.update(1 / 60);
    mgr.draw(createRecordingCtx(800, 600).ctx, identityCam, 800, 600);
  }
  assert.ok(Math.abs(b.layoutX - 450) < 1.5, `nudge should settle, got ${b.layoutX.toFixed(2)}`);
});

test('Placement: bubble sitting over mid-screen player body box is pushed above player head box', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  mgr.playerRef = { x: 400, y: 360, z: 0 }; // body box y: 260..360
  const b = mgr.spawnSpeechBubble({ x: 400, y: 350, z: 0 }, 'MY OWN LINE', {
    anchorOffsetY: -44, // raw y=306 -> directly on player's chest!
    duration: 3.0,
    sound: false
  });

  mgr.update(0.2);
  mgr.draw(createRecordingCtx(800, 600).ctx, identityCam, 800, 600);

  const r = bubbleRect(b);
  const playerHeadY = 360 - PLAYER_BODY_HEIGHT; // 260
  assert.ok(
    r.bottom <= playerHeadY - BUBBLE_OVERLAP_GAP_PX + 0.05,
    `bubble bottom (${r.bottom.toFixed(2)}) must sit above player head (${playerHeadY}) with gap`
  );
  // Since it no longer covers the player, it remains legible (alpha target = 1)
  assert.equal(b.alphaTarget, 1);
});

test('Placement: viewport clamping enforces 8px margin on all four edges and aims tail toward speaker', () => {
  const cases = [
    { name: 'left', x: -120, y: 300, expectedTailSign: -1 },
    { name: 'right', x: 920, y: 300, expectedTailSign: 1 },
    { name: 'top', x: 400, y: -80, expectedTailSign: 0 },
    { name: 'bottom', x: 400, y: 720, expectedTailSign: 0 }
  ];

  for (const tc of cases) {
    const mgr = new SpeechBubbleManager3D(() => 1000);
    const b = mgr.spawnSpeechBubble({ x: tc.x, y: tc.y, z: 0 }, 'EDGE CLAMP!', {
      mood: '!',
      duration: 3.0,
      sound: false
    });
    mgr.update(0.25);
    const { ctx, log } = createRecordingCtx(800, 600);
    mgr.draw(ctx, identityCam, 800, 600);

    const pos = log.translates[0];
    const r = bubbleRect({ ...b, layoutX: pos.x, layoutY: pos.y });
    assert.ok(r.left >= VIEWPORT_MARGIN_PX - 0.01, `${tc.name}: left ${r.left} >= ${VIEWPORT_MARGIN_PX}`);
    assert.ok(r.right <= 800 - VIEWPORT_MARGIN_PX + 0.01, `${tc.name}: right ${r.right} <= ${800 - VIEWPORT_MARGIN_PX}`);
    assert.ok(r.top >= VIEWPORT_MARGIN_PX - 0.01, `${tc.name}: top ${r.top} >= ${VIEWPORT_MARGIN_PX}`);
    assert.ok(r.bottom <= 600 - VIEWPORT_MARGIN_PX + 0.01, `${tc.name}: bottom ${r.bottom} <= ${600 - VIEWPORT_MARGIN_PX}`);

    if (tc.expectedTailSign < 0) assert.ok(b.tailOffsetX < 0, 'left-clamped bubble tail must point left toward speaker');
    if (tc.expectedTailSign > 0) assert.ok(b.tailOffsetX > 0, 'right-clamped bubble tail must point right toward speaker');
  }

  // Ultra-narrow viewport (smaller than bubble width) must not produce NaN
  const tinyMgr = new SpeechBubbleManager3D(() => 1000);
  const tb = tinyMgr.spawnSpeechBubble({ x: 5, y: 5, z: 0 }, 'WIDE BUBBLE TEXT HERE', { duration: 2.0, sound: false });
  tinyMgr.update(0.2);
  const { ctx, log } = createRecordingCtx(80, 40);
  tinyMgr.draw(ctx, identityCam, 80, 40);
  assert.ok(Number.isFinite(log.translates[0].x) && Number.isFinite(log.translates[0].y));
  assert.ok(Math.abs(tb.layoutX - 40) < 0.01, 'oversized bubble centers in narrow viewport');
});

test('Placement: invisible behind-camera bubbles do not displace visible bubbles', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  const behindCam = {
    worldToScreen: (x, y, z) => ({ x, y, zDepth: z, scale: 1, visible: z >= 0 })
  };
  const hidden = mgr.spawnSpeechBubble({ x: 400, y: 350, z: -100 }, 'HIDDEN', { priority: 5, bypassCooldown: true, sound: false });
  const visible = mgr.spawnSpeechBubble({ x: 400, y: 350, z: 10 }, 'SHOWN', { priority: 1, bypassCooldown: true, sound: false });
  mgr.update(0.2);
  mgr.draw(createRecordingCtx(800, 600).ctx, behindCam, 800, 600);
  assert.equal(hidden.visible, false);
  assert.equal(visible.visible, true);
  assert.ok(Math.abs(visible.layoutY - (350 - 44 - 0.2 * BUBBLE_RISE_SPEED)) < 0.05);
});

test('Busy-fight cap: intensity >= 0.75 caps active bubbles at 2, rejects priority <= 1 chatter without chirping, keeps priority >= 3 shouts', () => {
  withStubbedChirp((getChirps, resetChirps) => {
    const mgr = new SpeechBubbleManager3D(() => 1000);
    mgr._recycleBubble({ id: 777 });
    const initialPool = mgr.bubblePool.length;
    mgr.setCombatIntensity(BUSY_FIGHT_INTENSITY);

    // Reject priority 0 and 1 chatter even when 0 bubbles are active
    assert.equal(mgr.spawnSpeechBubble('zombie', 'GRR...', { priority: 0 }), null);
    assert.equal(mgr.spawnSpeechBubble('zombie', 'BRAINS...', { priority: 1 }), null);
    assert.equal(getChirps(), 0, 'rejected chatter must not chirp');
    assert.equal(mgr.bubblePool.length, initialPool, 'rejected chatter must not pop pool');
    assert.equal(mgr.activeBubbles.length, 0);

    // Admit priority 3 and priority 4 shouts up to cap of 2
    const s1 = mgr.spawnSpeechBubble('boss_a', 'PHASE TWO!', { priority: 3, bypassCooldown: true });
    const s2 = mgr.spawnSpeechBubble('boss_b', 'OVERCLOCK!', { priority: 4, bypassCooldown: true });
    assert.ok(s1 && s2);
    assert.equal(mgr.activeBubbles.length, BUSY_FIGHT_MAX_BUBBLES);
    assert.equal(getChirps(), 2);

    // Priority 2 cannot preempt [3, 4]
    const lowPreempt = mgr.spawnSpeechBubble('red', 'BONK!', { priority: 2, bypassCooldown: true });
    assert.equal(lowPreempt, null);
    assert.equal(mgr.activeBubbles.length, 2);
    assert.equal(getChirps(), 2);

    // Priority 5 shout preempts lowest (priority 3) while keeping count at 2
    const s3 = mgr.spawnSpeechBubble('boss_c', 'FINAL FORM!', { priority: 5, bypassCooldown: true });
    assert.ok(s3);
    assert.equal(mgr.activeBubbles.length, 2);
    assert.ok(mgr.activeBubbles.some((b) => b.text === 'OVERCLOCK!'));
    assert.ok(mgr.activeBubbles.some((b) => b.text === 'FINAL FORM!'));
    assert.equal(getChirps(), 3);

    // Transitioning from 3 active bubbles into busy fight trims down to 2 on next admitted shout
    mgr.reset();
    resetChirps();
    mgr.spawnSpeechBubble('a', 'ONE', { priority: 1, bypassCooldown: true });
    mgr.spawnSpeechBubble('b', 'TWO', { priority: 2, bypassCooldown: true });
    mgr.spawnSpeechBubble('c', 'THREE', { priority: 4, bypassCooldown: true });
    assert.equal(mgr.activeBubbles.length, 3);

    mgr.setCombatIntensity(0.9);
    // Priority 3 can evict [1, 2] leaving [4, 3] (length 2)
    const phaseShout = mgr.spawnSpeechBubble('boss', 'PHASE CHANGE!', { priority: 3, bypassCooldown: true });
    assert.ok(phaseShout);
    assert.equal(mgr.activeBubbles.length, 2);
    assert.ok(mgr.activeBubbles.some((b) => b.text === 'THREE'));
    assert.ok(mgr.activeBubbles.some((b) => b.text === 'PHASE CHANGE!'));

    // If 3 active bubbles are [2, 4, 5], incoming priority 3 cannot evict 2 bubbles -> reject cleanly with no partial eviction
    mgr.reset();
    mgr.spawnSpeechBubble('a', 'P2', { priority: 2, bypassCooldown: true });
    mgr.spawnSpeechBubble('b', 'P4', { priority: 4, bypassCooldown: true });
    mgr.spawnSpeechBubble('c', 'P5', { priority: 5, bypassCooldown: true });
    mgr.setCombatIntensity(0.9);
    assert.equal(mgr.spawnSpeechBubble('d', 'P3', { priority: 3, bypassCooldown: true }), null);
    assert.equal(mgr.activeBubbles.length, 3, 'failed eviction must leave activeBubbles untouched');

    // Auto-derived busy fight with 2 distinct live boss anchors
    mgr.reset();
    const b1 = { id: 'boss1', isBoss: true, isDead: false, hp: 500, x: 200, y: 300 };
    const b2 = { id: 'boss2', isBoss: true, isDead: false, hp: 500, x: 600, y: 300 };
    assert.ok(mgr.spawnSpeechBubble(b1, 'B1', { priority: 4, bypassCooldown: true }));
    assert.ok(mgr.spawnSpeechBubble(b2, 'B2', { priority: 4, bypassCooldown: true }));
    assert.ok(mgr.getCombatIntensity() >= BUSY_FIGHT_INTENSITY, '2 live boss anchors auto-derive busy intensity');
    assert.equal(mgr.spawnSpeechBubble('zombie', 'CHATTER', { priority: 1, bypassCooldown: true }), null);
    assert.ok(mgr.spawnSpeechBubble(b1, 'PHASE!', { priority: 5, bypassCooldown: true }));
    assert.equal(mgr.activeBubbles.length, 2);

    // Once a boss dies, auto-derived intensity drops below busy threshold
    b2.isDead = true;
    assert.ok(mgr.getCombatIntensity() < BUSY_FIGHT_INTENSITY);
    assert.ok(mgr.spawnSpeechBubble('zombie', 'BACK!', { priority: 1, bypassCooldown: true }));
    assert.equal(mgr.activeBubbles.length, 3);
  });
});

test('Scratch objects are reused across draw frames (no entity retention after draw)', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  const player = { x: 400, y: 350, z: 0 };
  const boss = { id: 'warden_boss', isBoss: true, x: 520, y: 350, z: 0 };
  mgr.playerRef = player;
  mgr.spawnSpeechBubble(boss, 'ROAR!', { style: 'shout', priority: 5, duration: 5, sound: false });
  mgr.spawnSpeechBubble(player, 'DODGE!', { style: 'comic', priority: 3, duration: 5, sound: false });

  const slot0Ref = mgr._layoutSlots[0];
  const slot1Ref = mgr._layoutSlots[1];
  const playerBoxRef = mgr._playerBox;
  const bossBox0Ref = mgr._bossBoxes[0];
  const scratchScreenRef = mgr._scratchScreen;

  for (let i = 0; i < 60; i++) {
    mgr.update(1 / 60);
    const { ctx, log } = createRecordingCtx(800, 600);
    mgr.draw(ctx, identityCam, 800, 600);
    assert.equal(log.saves, log.restores);
  }

  assert.equal(mgr._layoutSlots[0], slot0Ref);
  assert.equal(mgr._layoutSlots[1], slot1Ref);
  assert.equal(mgr._playerBox, playerBoxRef);
  assert.equal(mgr._bossBoxes[0], bossBox0Ref);
  assert.equal(mgr._scratchScreen, scratchScreenRef);
  assert.equal(mgr._playerBox.entity, null, 'must release player reference after draw');
  assert.equal(mgr._bossBoxes[0].entity, null, 'must release boss reference after draw');
  assert.equal(mgr._layoutSlots[0].bubble, null, 'must release bubble reference after draw');
  assert.equal(mgr._layoutSlots[0].anchor, null, 'must release resolved anchor after draw');
});

test('Vapour rise: player own bubble pushed above head still drifts and accelerates in vapour window', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  const player = { x: 400, y: 500, z: 0 };
  mgr.playerRef = player;
  const b = mgr.spawnSpeechBubble(player, 'PENCIL TIME!', { duration: 2.0, sound: false });
  assert.ok(b);

  const dt = 1 / 60;
  let yFirst = null;
  let yVaporStart = null;
  let yVaporMid = null;
  let yNearEnd = null;
  for (let f = 1; f <= 119; f++) {
    mgr.update(dt);
    mgr.draw(createRecordingCtx(800, 600).ctx, identityCam, 800, 600);
    assert.ok(
      bubbleRect(b).bottom <= 500 - PLAYER_BODY_HEIGHT - BUBBLE_OVERLAP_GAP_PX + 0.05,
      'player bubble must stay above player head on every frame'
    );
    if (f === 1) yFirst = b.layoutY;
    if (yVaporStart === null && b.elapsed >= 2.0 - VAPOR_SECONDS - dt * 0.5) yVaporStart = b.layoutY;
    if (yVaporMid === null && b.elapsed >= 2.0 - VAPOR_SECONDS * 0.5 - dt * 0.5) yVaporMid = b.layoutY;
    yNearEnd = b.layoutY;
  }

  const totalRise = yFirst - yNearEnd;
  assert.ok(totalRise > 42 && totalRise < 52, `player own bubble must drift + vapour-lift (~48px), got ${totalRise.toFixed(2)}px`);
  const firstHalf = yVaporStart - yVaporMid;
  const secondHalf = yVaporMid - yNearEnd;
  assert.ok(secondHalf > firstHalf * 1.6, `player bubble must accelerate during vapour (${firstHalf.toFixed(2)} vs ${secondHalf.toFixed(2)})`);
});

test('Vapour rise: stacked lower-priority bubble entering vapour lifts off top of fresh stack', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  const anchor = { x: 400, y: 450, z: 0 };
  const low = mgr.spawnSpeechBubble(anchor, 'FADING TOP', { priority: 1, duration: 2.0, bypassCooldown: true, sound: false });
  mgr.update(1.2);
  mgr.spawnSpeechBubble(anchor, 'FRESH BOT', { priority: 5, duration: 3.0, bypassCooldown: true, sound: false });

  let yStart = null;
  let yEnd = null;
  for (let f = 0; f < 47; f++) {
    mgr.update(1 / 60);
    mgr.draw(createRecordingCtx(800, 600).ctx, identityCam, 800, 600);
    if (f === 6) yStart = low.layoutY;
    yEnd = low.layoutY;
  }
  const rise = yStart - yEnd;
  assert.ok(rise >= 26, `stacked fading bubble should vapour-lift away from stack (~31px), got ${rise.toFixed(2)}px`);
});

test('Placement: push-up loop re-checks placed bubbles above player head and _slotOverlapArea is symmetric', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  mgr.playerRef = { x: 400, y: 400, z: 0 }; // body box y: 300..400
  const b0 = mgr.spawnSpeechBubble({ x: 400, y: 270, z: 0 }, 'HIGH ABOVE', { anchorOffsetY: 0, priority: 5, bypassCooldown: true, sound: false });
  const b1 = mgr.spawnSpeechBubble({ x: 400, y: 440, z: 0 }, 'BELOW FEET', { anchorOffsetY: 0, priority: 4, bypassCooldown: true, sound: false });
  const b2 = mgr.spawnSpeechBubble({ x: 400, y: 440, z: 0 }, 'PUSH UP', { anchorOffsetY: 0, priority: 1, bypassCooldown: true, sound: false });

  mgr.update(0.2);
  mgr.draw(createRecordingCtx(800, 600).ctx, identityCam, 800, 600);
  assert.ok(Math.abs(b2.layoutX - 400) < 0.05, `b2 should stack vertically above b0, not sideways (got x=${b2.layoutX.toFixed(1)})`);
  assert.ok(
    bubbleRect(b0).top - bubbleRect(b2).bottom >= BUBBLE_OVERLAP_GAP_PX - 0.05,
    'b2 must clear b0 above player head with >= 6px gap'
  );
  assert.ok(b1.layoutY > 400, 'b1 stays below player feet');

  // Verify _slotOverlapArea symmetry across left/right and top/bottom
  mgr._layoutOrder[0] = { solvedX: 50, solvedY: 50, halfW: 50, topExt: 20, botExt: 20 };
  const s = { halfW: 50, topExt: 20, botExt: 20 };
  const leftArea = mgr._slotOverlapArea(-51, 50, s, 1);
  const rightArea = mgr._slotOverlapArea(151, 50, s, 1);
  const topArea = mgr._slotOverlapArea(50, 9, s, 1);
  const botArea = mgr._slotOverlapArea(50, 91, s, 1);
  assert.equal(leftArea, rightArea, 'horizontal gap overlap area must be symmetric');
  assert.ok(leftArea > 0, '1px gap inside 6px padding must report positive overlap');
  assert.equal(topArea, botArea, 'vertical gap overlap area must be symmetric');
  mgr._layoutOrder[0] = null;
});

test('Perspective 3D projection: behind-camera feet do not invert playerBox, and null camera clears stale box', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  const cam = new THREE.PerspectiveCamera(48, 1280 / 720, 0.5, 220);
  cam.position.set(0, 1.6, 0.9);
  cam.lookAt(0, 4.8, -1.0);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();

  mgr.playerRef = { x: 0, y: 0, z: 0 };
  const skyBubble = mgr.spawnSpeechBubble({ x: 0, y: -320, z: -80 }, 'IN SKY', { anchorOffsetY: 0, duration: 3, sound: false });
  mgr.update(0.2);
  mgr.draw(createRecordingCtx(1280, 720).ctx, null, 1280, 720, cam);

  assert.equal(mgr._playerBox.valid, true);
  assert.ok(mgr._playerBox.top > 350 && mgr._playerBox.bottom > mgr._playerBox.top, 'playerBox must extend downward from visible head, not invert above screen');
  assert.equal(skyBubble.alphaTarget, 1, 'sky bubble above player head must not dim due to behind-camera feet');
  assert.ok(Math.abs(skyBubble.layoutY - (skyBubble.screenY - 0.2 * BUBBLE_RISE_SPEED)) < 0.5, 'sky bubble must not be slammed to top edge');

  // Drawing with neither cameraAdapter nor camera3D must not keep stale _playerBox
  mgr.draw(createRecordingCtx(1280, 720).ctx, null, 1280, 720, null);
  assert.equal(mgr._playerBox.valid, false, 'null camera must invalidate playerBox instead of reusing stale scratch coords');

  // Hidden off-screen bubble clears stale _pendingDrawDt and layoutInitialized
  const anchor = { x: 200, y: 300, z: 10 };
  const visCam = { worldToScreen: (x, y, z) => ({ x, y, zDepth: z, scale: 1, visible: z >= 0 }) };
  const mgrH = new SpeechBubbleManager3D(() => 1000);
  const bh = mgrH.spawnSpeechBubble(anchor, 'PEEKABOO', { duration: 5, sound: false });
  mgrH.update(0.2);
  mgrH.draw(createRecordingCtx(800, 600).ctx, visCam, 800, 600);
  anchor.z = -10;
  for (let i = 0; i < 30; i++) {
    mgrH.update(1 / 60);
    mgrH.draw(createRecordingCtx(800, 600).ctx, visCam, 800, 600);
  }
  assert.equal(bh._pendingDrawDt, 0, 'culled bubble must not accumulate stale dt');
  assert.equal(bh.layoutInitialized, false, 'culled bubble resets layoutInitialized for clean re-entry');
});

test('Clamping & tails: vapour scale, bottom/top tails, narrow 360x640 shout stack, and cyber/pixel tail direction', () => {
  // Wide shout bubble during vapour scale (1.06) at depthScale=1.35 stays >= 8px margin
  const mgrW = new SpeechBubbleManager3D(() => 1000);
  const bw = mgrW.spawnSpeechBubble({ x: 0, y: 300, z: 0 }, 'WWWWWWWWWWWWWWWWWWWWWWWW', { style: 'shout', duration: 2.0, sound: false });
  const zoomCam = { worldToScreen: (x, y) => ({ x, y, zDepth: 25, scale: 1.35, visible: true }) };
  mgrW.update(1.98);
  {
    const { ctx, log } = createRecordingCtx(800, 600);
    mgrW.draw(ctx, zoomCam, 800, 600);
    const drawnLeft = log.translates[0].x - (bw.width * 0.5 + 6) * log.scales[0].x;
    assert.ok(drawnLeft >= VIEWPORT_MARGIN_PX - 0.01, `scaled wide bubble left (${drawnLeft.toFixed(2)}) must stay >= ${VIEWPORT_MARGIN_PX}`);
  }

  // Bottom and top pointer tails stay inside 8px viewport margin across all 4 styles
  const tailDown = { comic: 16, pixel: 12, cyber: 22, shout: 30 };
  const tailUp = { comic: 14, pixel: 12, cyber: 22, shout: 30 };
  for (const style of ['comic', 'pixel', 'cyber', 'shout']) {
    const mBot = new SpeechBubbleManager3D(() => 1000);
    const bBot = mBot.spawnSpeechBubble({ x: 400, y: 700 }, 'EDGE', { style, duration: 3, sound: false });
    mBot.update(0.2);
    const rBot = createRecordingCtx(800, 600);
    mBot.draw(rBot.ctx, identityCam, 800, 600);
    const tipBotY = rBot.log.translates[0].y + bBot.height * 0.5 + tailDown[style];
    assert.ok(tipBotY <= 600 - VIEWPORT_MARGIN_PX + 0.05, `${style} bottom tail tip (${tipBotY.toFixed(1)}) must fit inside margin`);

    const mTop = new SpeechBubbleManager3D(() => 1000);
    const bTop = mTop.spawnSpeechBubble({ x: 400, y: -120 }, 'EDGE', { style, duration: 3, sound: false });
    mTop.update(0.2);
    const rTop = createRecordingCtx(800, 600);
    mTop.draw(rTop.ctx, identityCam, 800, 600);
    assert.equal(bTop.tailAbove, true);
    const tipTopY = rTop.log.translates[0].y - bTop.height * 0.5 - tailUp[style];
    assert.ok(tipTopY >= VIEWPORT_MARGIN_PX - 0.05, `${style} top tail tip (${tipTopY.toFixed(1)}) must fit inside margin`);
  }

  // Narrow mobile 360x640 top-clamped shout bubble stacked with a second bubble keeps >= 6px gap
  const mMob = new SpeechBubbleManager3D(() => 1000);
  const sTop = mMob.spawnSpeechBubble({ x: 180, y: -120 }, 'VERY WIDE BOSS SHOUT!', { style: 'shout', priority: 5, bypassCooldown: true, sound: false });
  const sSub = mMob.spawnSpeechBubble({ x: 180, y: -120 }, 'VERY WIDE REPLY LINE!', { style: 'comic', priority: 2, bypassCooldown: true, sound: false });
  mMob.update(0.2);
  const rMob = createRecordingCtx(360, 640);
  mMob.draw(rMob.ctx, identityCam, 360, 640);
  assert.ok(bubbleRect(sSub).top - bubbleRect(sTop).bottom >= BUBBLE_OVERLAP_GAP_PX - 0.05, 'top-clamped shout tail clearance must preserve stack gap');

  // cyber and pixel tails step LEFT when bubble is shifted right of speaker (tx < -4, tipShift === 0)
  const mCy = new SpeechBubbleManager3D(() => 1000);
  const bCy = mCy.spawnSpeechBubble({ x: 350, y: 300 }, 'CYBER TEST LINE!', { style: 'cyber', duration: 3, sound: false });
  mCy.update(0.2);
  bCy.layoutOffX = 30; bCy.layoutOffY = 0; bCy.layoutInitialized = true; bCy._pendingDrawDt = 0; // shifted 30px right of the speaker
  const rCy = createRecordingCtx(800, 600);
  mCy.draw(rCy.ctx, identityCam, 800, 600);
  assert.ok(rCy.log.lines[rCy.log.lines.length - 1].x < rCy.log.moves[rCy.log.moves.length - 1].x, 'cyber tail should step left toward speaker');

  const mPx = new SpeechBubbleManager3D(() => 1000);
  const bPx = mPx.spawnSpeechBubble({ x: 350, y: 300 }, 'PIXEL TEST LINE!', { style: 'pixel', duration: 3, sound: false });
  mPx.update(0.2);
  bPx.layoutOffX = 30; bPx.layoutOffY = 0; bPx.layoutInitialized = true; bPx._pendingDrawDt = 0; // shifted 30px right of the speaker
  const rPx = createRecordingCtx(800, 600);
  mPx.draw(rPx.ctx, identityCam, 800, 600);
  assert.ok(rPx.log.fillRects.length === 3 && rPx.log.fillRects[2].x < rPx.log.fillRects[0].x, 'pixel tail should step left toward speaker');
});

test('Busy-fight auto-derive survives boss bubble eviction, honours setBossRefs, and skips orphan zombie retorts', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  const b1 = { id: 'boss1', isBoss: true, isDead: false, hp: 500, x: 200, y: 300 };
  const b2 = { id: 'boss2', isBoss: true, isDead: false, hp: 500, x: 600, y: 300 };

  // b2 spawns first so b1's priority-5 shout evicts b2's bubble while b2 is still alive
  assert.ok(mgr.spawnSpeechBubble(b2, 'B2 LINE', { priority: 4, bypassCooldown: true, sound: false }));
  assert.ok(mgr.spawnSpeechBubble(b1, 'B1 LINE', { priority: 4, bypassCooldown: true, sound: false }));
  assert.ok(mgr.spawnSpeechBubble(b1, 'B1 PHASE!', { priority: 5, bypassCooldown: true, sound: false }));
  assert.ok(mgr.getCombatIntensity() >= BUSY_FIGHT_INTENSITY, '2 live bosses must stay busy even after one boss bubble is evicted');
  assert.equal(mgr.spawnSpeechBubble('zombie', 'GRR...', { priority: 1, bypassCooldown: true, sound: false }), null);
  assert.equal(mgr.activeBubbles.length, 2);

  // zombieGroan in busy fight must not enqueue orphan priority-2 ally retort
  const groaned = mgr.shout(400, 400, 'zombieGroan', null, 1.4, { anchor: { x: 400, y: 400 } });
  assert.equal(groaned, false);
  assert.equal(mgr.banterQueue.length, 0);

  // setBossRefs drives auto-derived intensity even with zero active boss bubbles
  const mgrRefs = new SpeechBubbleManager3D(() => 1000);
  mgrRefs.setBossRefs([b1]);
  assert.ok(mgrRefs.getCombatIntensity() >= 0.5 && mgrRefs.getCombatIntensity() < BUSY_FIGHT_INTENSITY);
  mgrRefs.setBossRefs([b1, b2]);
  assert.ok(mgrRefs.getCombatIntensity() >= BUSY_FIGHT_INTENSITY);
  b2.hp = 0;
  assert.ok(mgrRefs.getCombatIntensity() < BUSY_FIGHT_INTENSITY);
});

test('Anonymous boss anchor line cooldown & speakerCooldowns.clear(), plus core-bridge cooldown contract', () => {
  withStubbedChirp((getChirps, resetChirps) => {
    let now = 1000;
    const mgr = new SpeechBubbleManager3D(() => now);
    const anonBoss = { isBoss: true, x: 300, y: 300, hp: 500 }; // no id/name/type
    assert.equal(mgr.spawnBubble(300, 300, 'VOID SLAM!', 'atkA', 1.2, { anchor: anonBoss, cooldownMs: 2500 }), true);
    assert.equal(mgr.spawnBubble(300, 300, 'VOID SLAM!', 'atkB', 1.2, { anchor: anonBoss, cooldownMs: 2500 }), false);
    assert.equal(getChirps(), 1);

    // Clearing speakerCooldowns cleanly invalidates boss line cooldown even after an unrelated spawn
    mgr.speakerCooldowns.clear();
    mgr.spawnSpeechBubble('unrelated', 'HI', { sound: false });
    assert.equal(mgr.spawnBubble(300, 300, 'VOID SLAM!', 'atkA', 1.2, { anchor: anonBoss, cooldownMs: 2500 }), true);

    // The core speech singleton is bridged to speech3d: one core line is one bubble and one chirp.
    const origClock = speech3d.clock;
    try {
      resetChirps();
      speech3d.reset();
      now = 5000;
      speech3d.clock = () => now;
      const darkLord = { id: 'dark_lord', type: 'dark_lord', isBoss: true, x: 400, y: 300, hp: 500 };
      const say = (t, text, repeatKey) => {
        now = t;
        return speech2d.spawnBubble(400, 300, text, 'darkLord', 1.35, {
          anchor: darkLord, priority: 4, speakerKey: 'darkLord', repeatKey, cooldownMs: 1200
        });
      };
      assert.equal(say(5000, 'OUCH.', 'darkLord:hurt'), true);
      assert.equal(speech3d.activeBubbles.length, 1, 'one core line must be one bubble');
      assert.equal(getChirps(), 1, 'one core line must chirp once');
      // Same speakerKey, different line (repeatKey) inside the 1200ms window: rejected, as in js/engine/speech.js.
      assert.equal(say(5150, 'LOOK UP.', 'darkLord:event'), false, 'a boss must not bark twice inside its window');
      assert.equal(getChirps(), 1, 'a rejected line must not chirp');
      assert.equal(say(6300, 'LOOK UP.', 'darkLord:event'), true, 'the next line after the window shows');

      // A cooldownMs 0 line (phase shout) records nothing, so it does not mute the next ordinary line.
      speech3d.reset();
      now = 9000;
      const orb = { id: 'lucky_orb', isBoss: true, x: 300, y: 300, hp: 500 };
      assert.equal(speech2d.spawnBubble(300, 300, 'PHASE TWO!', 'luckyOrb', 1.6, { anchor: orb, speakerKey: 'luckyOrb', cooldownMs: 0 }), true);
      now = 9500;
      assert.equal(speech2d.spawnBubble(300, 300, 'DROP!', 'luckyOrb', 1.4, { anchor: orb, speakerKey: 'luckyOrb', cooldownMs: 2800 }), true,
        'a phase shout must not mute the next line');
    } finally {
      speech3d.clock = origClock;
      speech3d.reset();
    }
  });
});

test('observeFight: boss fights thin bubbles, 2+ bosses or a boss with a crowd switch to busy rules', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  const boss = (id) => ({ id, isBoss: true, isDead: false, hp: 500, x: 300, y: 300 });
  const mobs = (n) => Array.from({ length: n }, (_, i) => ({ id: `m${i}`, isBoss: false, isDead: false, x: i * 30, y: 300 }));
  assert.equal(mgr.observeFight([]), 0);
  assert.equal(mgr.observeFight(mobs(10)), 0, 'a mob crowd alone is not a boss fight');
  assert.equal(mgr.observeFight([boss('a'), ...mobs(3)]), 0.5);
  assert.equal(mgr.observeFight([boss('a'), ...mobs(6)]), 0.75, 'boss plus 6 mobs is busy');
  assert.equal(mgr.observeFight([boss('a'), boss('b')]), 0.75, 'two bosses are busy');
  const dead = boss('c'); dead.isDead = true;
  assert.equal(mgr.observeFight([boss('a'), dead]), 0.5, 'dead bosses do not count');
  // Busy: low-priority chatter is rejected, a priority-3 shout still shows.
  mgr.observeFight([boss('a'), boss('b')]);
  assert.equal(mgr.spawnSpeechBubble('zombie', 'BRAINS', { priority: 1, sound: false }), null);
  assert.ok(mgr.spawnSpeechBubble('titan', 'PHASE TWO!', { priority: 3, sound: false }));
});

test('Fights: big moments always speak, attack warnings are spaced out and do not repeat, chatter waits', () => {
  let now = 100000;
  const mgr = new SpeechBubbleManager3D(() => now);
  const boss = { id: 'warden_boss', type: 'warden_boss', isBoss: true, isDead: false, hp: 900, x: 300, y: 300 };
  const warn = (text) => mgr.spawnSpeechBubble('warden_boss', text, { anchor: boss, repeatKey: `warden:${text}`, sound: false });
  mgr.observeFight([boss]);

  assert.ok(warn('SONIC BOOM!'), 'the first warning is said');
  now += 1000;
  assert.equal(warn('SEISMIC SLAM!'), null, 'the next one waits its turn');
  assert.ok(mgr.spawnSpeechBubble('warden_boss', 'I HEAR YOU ALL!', { anchor: boss, repeatKey: 'warden_boss:phase', sound: false }), 'a phase change is never held back');
  now += 3500;
  assert.equal(warn('SONIC BOOM!'), null, 'a warning just heard is not repeated');
  assert.ok(warn('SEISMIC SLAM!'), 'a fresh one is');
  assert.equal(mgr.spawnSpeechBubble('ally-red', 'NICE WEATHER', { priority: 1, sound: false }), null, 'no small talk during a boss');

  // Two minutes of a boss naming an attack every second and friends chatting throughout.
  mgr.reset();
  mgr.observeFight([boss]); // the game does this every frame
  let lines = 0;
  for (let second = 0; second < 120; second++) {
    now += 1000;
    mgr.update(1);
    if (warn(['SONIC BOOM!', 'SEISMIC SLAM!', 'BLIND CHARGE!'][second % 3])) lines++;
    if (mgr.spawnSpeechBubble('ally-red', `CHAT ${second}`, { priority: 1, sound: false })) lines++;
    assert.ok(mgr.activeBubbles.length <= 2, 'at most two bubbles in a fight');
  }
  assert.ok(lines >= 10 && lines <= 40, `${lines} lines in two minutes`);
});

test('Speaker colours: every campaign boss has a colour of its own to speak in', () => {
  const orange = speechMod.getSpeakerColors('orange');
  const seen = new Map();
  for (const row of BOSS_REGISTRY) {
    const colors = speechMod.getSpeakerColors(row.type);
    assert.ok(colors?.ink && colors?.trim, row.type);
    assert.notEqual(colors.trim, orange.trim, `${row.type} does not speak in Orange's colour`);
    seen.set(colors.trim, row.type);
  }
  assert.ok(seen.size >= BOSS_REGISTRY.length * 0.6, `${seen.size} colours for ${BOSS_REGISTRY.length} bosses`);
});

test('Short boss barks stay fully opaque until their text is typed', () => {
  const mgr = new SpeechBubbleManager3D(() => 1000);
  // Warden sonic boom line: 1.25 s, typed at 35 chars/s.
  const text = '*SONIC BOOM INCOMING!*';
  const b = mgr.spawnSpeechBubble({ x: 300, y: 300 }, text, { duration: 1.25, sound: false });
  let t = 0;
  while (t < text.length / 35) { mgr.update(1 / 60); t += 1 / 60; }
  assert.ok(b.fadeAlpha > 0.99, `fully typed bark must still be opaque, got ${b.fadeAlpha.toFixed(2)}`);
  while (mgr.activeBubbles.includes(b)) mgr.update(1 / 60);
  assert.equal(mgr.activeBubbles.length, 0, 'it still vapours away on time');
});
