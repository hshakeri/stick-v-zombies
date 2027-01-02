// ============================================================================
// Combat juice (3d/js/combat_juice.js), shared by both editions: vibration,
// the directional camera kick, impact sounds and impact flashes.
// Headless: fake navigator, fake Web Audio context, the real core Camera.
// ============================================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  COMBO_PITCH_MAX,
  CombatJuice,
  FLASHES,
  FLASH_MIN_GAP,
  HAPTIC_PHONE_GAP_MS,
  JUICE_VIBRATION_SETTING,
  KICK,
  KICK_MAX,
  MULTI_KILL_MIN,
  PULSES,
  drawImpactFlash,
  installCameraKick,
  installJuiceSounds,
  listenToMusic,
  mountVibrationToggle,
  stepKick
} from '../3d/js/combat_juice.js?v=3.4';
import { MusicDirector } from '../3d/js/music_director.js?v=1.6';
import { audio } from '../js/engine/audio.js?v=12.2';
import { Camera } from '../js/engine/camera.js?v=12.2';
import { particles } from '../js/engine/particles.js?v=12.2';
import { drawFootwork, floorSound, sweepPlayerLanding, updateFootwork } from '../3d/js/footwork.js?v=1.6';
import { fakeContext } from './support/fake-audio.mjs';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');

function fakeNav({ pads = 1 } = {}) {
  const nav = {
    vibrations: [],
    rumbles: [],
    userActivation: { hasBeenActive: true },
    vibrate(ms) { this.vibrations.push(ms); return true; },
    getGamepads: () => Array.from({ length: pads }, () => ({
      vibrationActuator: { playEffect: (type, opts) => { nav.rumbles.push({ type, ...opts }); return Promise.resolve('complete'); } }
    }))
  };
  return nav;
}
const coarse = (q) => ({ matches: q.includes('pointer: coarse') });
const fine = () => ({ matches: false });

function makeJuice(opts = {}) {
  const nav = fakeNav(opts);
  const camera = { trauma: 0 };
  const juice = new CombatJuice({ camera, nav, media: opts.media || coarse });
  return { juice, nav, camera };
}

test('Juice vibration: pulses in one frame merge into one, with gamepad rumble and a phone tick', () => {
  const { juice, nav } = makeJuice();
  juice.strike(10, 1, false);
  juice.strike(80, 2, true); // crit in the same frame
  juice.update(1 / 60);
  assert.equal(nav.rumbles.length, 1, 'one rumble for the frame');
  assert.equal(nav.rumbles[0].type, 'dual-rumble');
  assert.equal(nav.rumbles[0].strongMagnitude, PULSES.crit.strength, 'the strongest pulse wins');
  assert.equal(nav.rumbles[0].duration, PULSES.crit.ms);
  assert.equal(nav.vibrations.length, 1, 'one phone vibration for the frame');
  juice.update(1 / 60);
  assert.equal(nav.rumbles.length, 1, 'nothing more without new events');
});

test('Juice vibration: phones get at most one pulse per gap; gamepads every frame', () => {
  const { juice, nav } = makeJuice();
  for (let f = 0; f < 60; f++) {
    juice.strike(10, 1, false);
    juice.update(1 / 60);
  }
  assert.equal(nav.rumbles.length, 60);
  const maxPhone = Math.ceil(1000 / HAPTIC_PHONE_GAP_MS) + 1;
  assert.ok(nav.vibrations.length <= maxPhone, `phone pulses ${nav.vibrations.length} <= ${maxPhone} a second`);
  assert.ok(nav.vibrations.every((ms) => ms >= 12), 'phone ticks are long enough to feel');
});

test('Juice vibration: desktop mice never vibrate, phones wait for a first tap, and the setting turns it all off', () => {
  const desk = makeJuice({ media: fine, pads: 0 });
  desk.juice.strike(80, 1, true);
  desk.juice.update(1 / 60);
  assert.equal(desk.nav.vibrations.length, 0, 'no navigator.vibrate on a fine pointer');

  const fresh = makeJuice({ pads: 0 });
  fresh.nav.userActivation.hasBeenActive = false;
  fresh.juice.strike(80, 1, true);
  fresh.juice.update(1 / 60);
  assert.equal(fresh.nav.vibrations.length, 0, 'browsers block vibrate() before the first tap');

  const off = makeJuice();
  off.juice.setHapticsEnabled(false);
  assert.deepEqual(off.nav.vibrations, [0], 'turning it off stops a running vibration');
  off.juice.strike(80, 1, true);
  off.juice.cue('bossDown');
  off.juice.update(1 / 60);
  assert.equal(off.nav.rumbles.length, 0);
  assert.deepEqual(off.nav.vibrations, [0]);
});

test('Juice vibration: every screen shake rumbles in proportion; tiny shakes do not', () => {
  const { juice, nav, camera } = makeJuice({ pads: 1 });
  camera.trauma = 0.02;
  juice.update(1 / 60);
  assert.equal(nav.rumbles.length, 0, 'a tiny shake is not worth a rumble');
  camera.trauma = 0.5;
  juice.update(1 / 60);
  assert.equal(nav.rumbles.length, 1);
  const big = nav.rumbles[0].strongMagnitude;
  camera.trauma = 0.62;
  juice.update(1 / 60);
  assert.equal(nav.rumbles.length, 2);
  assert.ok(nav.rumbles[1].strongMagnitude < big, 'a smaller rise rumbles less');
  camera.trauma = 0.3; // decaying shake
  juice.update(1 / 60);
  assert.equal(nav.rumbles.length, 2, 'a fading shake adds nothing');
});

test('Juice vibration: getting hurt pulses hard, kicks the camera the way you are thrown and flashes red', () => {
  const { juice, nav } = makeJuice();
  const player = { hp: 100, vx: 0, facing: 1, isDead: false };
  juice.update(1 / 60, player);
  player.hp = 75;
  player.vx = -420; // thrown left
  juice.update(1 / 60, player);
  assert.equal(nav.rumbles.at(-1).strongMagnitude, PULSES.hurt.strength);
  assert.ok(juice.kick.vx < 0, 'kicked the way the player was thrown');
  assert.equal(juice.flash.color, FLASHES.hurt.color);
  player.hp = 100; // healing is not a hit
  const before = nav.rumbles.length;
  juice.update(1 / 60, player);
  assert.equal(nav.rumbles.length, before);
});

test('Juice kick: a push peaks near its size, springs back within half a second, and stays bounded', () => {
  const { juice } = makeJuice();
  juice.kickAlong(1, 0, KICK.crit);
  let peak = 0;
  for (let t = 0; t < 0.5; t += 1 / 120) {
    stepKick(juice.kick, 1 / 120);
    peak = Math.max(peak, juice.kick.x);
  }
  assert.ok(peak > KICK.crit * 0.85 && peak < KICK.crit * 1.15, `peak ${peak.toFixed(2)} ~ ${KICK.crit}`);
  assert.ok(Math.abs(juice.kick.x) < 0.5, 'settled');
  for (let i = 0; i < 40; i++) juice.kickAlong(1, 0, KICK.bossDown);
  for (let t = 0; t < 0.3; t += 1 / 120) stepKick(juice.kick, 1 / 120);
  assert.ok(Math.abs(juice.kick.x) <= KICK_MAX, 'stacked kicks never throw the view far');
});

test('Juice kick: rides on the core camera shake offset without feeding into it, and settles on snap', () => {
  const camera = new Camera({ width: 1280, height: 720, clientWidth: 1280, clientHeight: 720 });
  camera.motionScale = 1;
  const juice = new CombatJuice({ camera, nav: fakeNav({ pads: 0 }), media: fine });
  installCameraKick(camera, juice);
  const player = { x: 0, y: 0, vx: 0, vy: 0, facing: 1, isGrounded: true };
  juice.kickAlong(1, 0, KICK.crit);
  let peak = 0;
  for (let i = 0; i < 30; i++) {
    camera.update(1 / 60, player, 0);
    peak = Math.max(peak, camera.shakeOffsetX);
  }
  assert.ok(peak > KICK.crit * 0.7, `the drawn offset carries the kick (${peak.toFixed(2)})`);
  for (let i = 0; i < 60; i++) camera.update(1 / 60, player, 0);
  assert.ok(Math.abs(camera.shakeOffsetX) < 0.05, 'and returns to rest');

  camera.motionScale = 0.28; // reduced motion
  juice.kickAlong(1, 0, KICK.crit);
  let reducedPeak = 0;
  for (let i = 0; i < 30; i++) {
    camera.update(1 / 60, player, 0);
    reducedPeak = Math.max(reducedPeak, camera.shakeOffsetX);
  }
  assert.ok(reducedPeak < peak * 0.4, 'reduced motion shrinks it');
  juice.kickAlong(1, 0, KICK.crit);
  camera.update(1 / 60, player, 0);
  camera.snapTo(player);
  assert.equal(juice.kick.x, 0);
  camera.update(1 / 60, player, 0);
  assert.ok(Math.abs(camera.shakeOffsetX) < 0.01, 'a snap leaves no stale kick behind');
});

test('Juice flashes: boss moments and crit kills flash, at most about twice a second, never with reduced effects', () => {
  const { juice } = makeJuice();
  juice.cue('phase');
  assert.equal(juice.flash.color, FLASHES.phase.color);
  assert.equal(juice.flash.alpha, FLASHES.phase.alpha);
  let flashes = 1;
  for (let f = 0; f < 600; f++) { // 10 s of nonstop triggers
    const before = juice.stats.flashes;
    juice.cue('boss');
    juice.strike(80, 1, true);
    juice.kill({ x: 0, y: 0 });
    juice.update(1 / 60);
    flashes += juice.stats.flashes - before;
  }
  assert.ok(flashes <= 10 / FLASH_MIN_GAP + 1, `${flashes} flashes in 10 s`);
  assert.ok(1 / FLASH_MIN_GAP <= 2.5, 'well under the three-flashes-a-second photosensitivity limit');

  const calm = makeJuice();
  calm.juice.cue('bossDown');
  for (let f = 0; f < 60; f++) calm.juice.update(1 / 60);
  assert.equal(calm.juice.flash.alpha, 0, 'a flash fades within a second');

  particles.reducedEffects = true;
  try {
    const reduced = makeJuice();
    reduced.juice.cue('bossDown');
    assert.equal(reduced.juice.flash.alpha, 0, 'no flashes with reduced effects');
  } finally {
    particles.reducedEffects = false;
  }
  const motion = makeJuice({ media: (q) => ({ matches: q.includes('reduced-motion') }) });
  motion.juice.cue('bossDown');
  assert.equal(motion.juice.flash.alpha, 0, 'no flashes with prefers-reduced-motion');

  const drawn = [];
  const ctx = { save() {}, restore() {}, fillRect: (...a) => drawn.push(a), set globalAlpha(v) { drawn.push(['alpha', v]); }, set fillStyle(v) { drawn.push(['fill', v]); } };
  const { juice: j2 } = makeJuice();
  drawImpactFlash(ctx, j2, 1280, 720);
  assert.equal(drawn.length, 0, 'nothing drawn without a flash');
  j2.cue('bossDown');
  drawImpactFlash(ctx, j2, 1280, 720);
  assert.deepEqual(drawn.at(-1), [0, 0, 1280, 720]);
});

test('Juice kills: a burst of kills climbs in pitch and earns one multi-KO stinger and popup', () => {
  const { juice } = makeJuice();
  const sounds = [];
  juice.audio = {
    playKillPop: (n) => sounds.push(['pop', n]),
    playMultiKill: (n) => sounds.push(['multi', n]),
    playCritCrack: () => sounds.push(['crack'])
  };
  particles.comicPopups.length = 0; // the list is capped, and earlier tests fill it
  const popups = 0;
  for (let i = 0; i < MULTI_KILL_MIN + 1; i++) {
    juice.kill({ x: 100, y: 0 });
    juice.update(0.05);
  }
  assert.deepEqual(sounds.filter((s) => s[0] === 'pop').map((s) => s[1]), [1, 2, 3, 4], 'each kill in the burst pops higher');
  assert.deepEqual(sounds.filter((s) => s[0] === 'multi'), [['multi', MULTI_KILL_MIN]], 'one stinger per burst');
  assert.equal(particles.comicPopups.length, popups + 1, 'one "MULTI KO!" popup');
  for (let i = 0; i < 30; i++) juice.update(0.05);
  juice.kill({ x: 0, y: 0 });
  assert.deepEqual(sounds.at(-1), ['pop', 1], 'the streak resets after a pause');
  juice.strike(90, 1, true);
  assert.deepEqual(sounds.at(-1), ['crack'], 'crits crack');
  particles.comicPopups.length = popups;
});

test('Juice sounds: punches vary in pitch and climb with the combo; new sounds are rate-limited', (t) => {
  // Seeded: with Math.random the mean of 20 random pitches missed the tolerance about 1 run in 20.
  let seed = 12345;
  const origRandom = Math.random;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  t.after(() => { Math.random = origRandom; });
  const { ctx, voices } = fakeContext();
  let combo = 0;
  const engine = new audio.constructor();
  Object.assign(engine, { ctx, sfxGain: ctx.createGain() });
  installJuiceSounds(engine, () => combo);
  /** The sounds a call starts: each is the list of its oscillators' starting pitches. */
  const heard = (play, wait = 0.3) => {
    ctx.currentTime += wait;
    voices.length = 0;
    play();
    return voices.map((v) => v.hz);
  };
  const lightPitch = () => heard(() => engine.playPunch('light'))[0];
  const mean = (list) => list.reduce((x, y) => x + y) / list.length;
  const base = Array.from({ length: 40 }, lightPitch);
  assert.ok(new Set(base.map((f) => Math.round(f))).size > 5, 'punches do not all sound the same');
  assert.ok(base.every((f) => Math.abs(f / mean(base) - 1) < 0.13), 'variation stays small');
  combo = 100;
  const ratio = mean(Array.from({ length: 40 }, lightPitch)) / mean(base);
  assert.ok(Math.abs(ratio - 2 ** (COMBO_PITCH_MAX / 12)) < 0.04, `a long combo lifts punches by a fifth (x${ratio.toFixed(3)})`);
  assert.ok(heard(() => engine.playPunch('heavy')).length > heard(() => engine.playPunch('light')).length, 'heavy punches have more body');

  // Knockouts and rewards are notes of the song that is playing.
  engine.setKey(65.406, false);
  const once = heard(() => { engine.playKillPop(1); engine.playKillPop(2); });
  assert.equal(once.length, heard(() => engine.playKillPop(1)).length, 'a second pop in the same instant is dropped');
  const climb = [1, 2, 3, 4].map((n) => Math.max(...heard(() => engine.playKillPop(n))));
  assert.ok(climb.every((hz, i) => !i || hz > climb[i - 1]), 'each knockout of a streak rings higher');
  assert.ok(heard(() => { engine.playMultiKill(3); }, 1).length > 0);
  assert.equal(heard(() => engine.playMultiKill(3), 0.1).length, 0, 'the stinger waits its turn');

  const steps = ['desktop', 'ice_caves', 'desert_pyramid', 'drawing_vault'].map((theme) => heard(() => {
    engine.playFootstep(floorSound(theme), true, 1);
    engine.playFootstep(floorSound(theme), false, 1);
  }));
  assert.ok(steps.every((s) => s.length === 1), 'adjacent contacts are rate limited');
  assert.equal(new Set(steps.map((s) => Math.round(s[0]))).size, 4, 'floors sound different');

  // Pencil stages tick, glass stages ring, the slides rustle.
  const plain = heard(() => engine.playPunch('light')).length;
  assert.ok(heard(() => engine.playPunch('light', 1)).length > plain, 'the returning pencil ticks');
  assert.equal(heard(() => engine.playPunch('light', 34), 0.05).length, plain, 'only now and then');
  assert.ok(heard(() => engine.playPunch('light', 29)).length > plain, 'glass overtones over the punch');

  engine.enabled = false;
  assert.equal(heard(() => {
    engine.playPunch('light', 1);
    engine.playFootstep(floorSound('desktop'), false, 1);
    engine.playAnswer('crawler');
  }).length, 0, 'mute silences all of it');

  const muted = Object.assign(new audio.constructor(), { ctx: null });
  installJuiceSounds(muted);
  assert.doesNotThrow(() => { muted.playPunch('heavy'); muted.playKillPop(3); muted.playMultiKill(5); muted.playCritCrack(); });
});

test('crossing a thin platform plays the landing once at the incoming speed', () => {
  const surfaces = [{ x: 0, y: -80, width: 200, height: 20 }];
  const p = { x: 0, y: -72, vy: 1200, isGrounded: false };
  const impacts = [];
  const audio = { playLand: speed => impacts.push(speed) };
  sweepPlayerLanding(p, surfaces, -112, 1 / 30, false, audio);
  assert.equal(p.y, -100);
  assert.equal(p.isGrounded, true);
  sweepPlayerLanding(p, surfaces, -100, 1 / 30, true, audio);
  assert.deepEqual(impacts, [1200]);
});

test('footsteps follow ground distance on either axis at different refresh rates', () => {
  for (const hz of [30, 60, 120]) {
    for (const [vx, vz] of [[320, 0], [0, -320], [192, 256]]) {
      const p = { pose: 'run', facing: 1, isGrounded: true, vx, vz };
      const feet = [];
      const audio = { playFootstep: (_, right) => feet.push(right) };
      for (let i = 0; i < hz; i++) {
        updateFootwork(p, 1 / hz, { dx: vx / hz, dz: vz / hz, wasGrounded: true, audio });
      }
      assert.deepEqual(feet, [false, true, false, true]);
      for (const override of [{ dx: 0 }, { flying: true }, { wasGrounded: false }]) {
        for (let i = 0; i < hz; i++) {
          updateFootwork(p, 1 / hz, { dx: 320 / hz, wasGrounded: true, audio, ...override });
        }
      }
      assert.equal(feet.length, 4, 'walls, flight and new landings make no running taps');
    }
  }
});

test('a turn scrapes once and a hard landing leaves a short, projected mark', () => {
  const p = { x: 1, y: 2, z: 3, pose: 'run', facing: -1, vx: 230, isGrounded: true };
  let skids = 0;
  const options = { dx: 4, wasGrounded: true, audio: { playSkid() { skids++; } } };
  for (let i = 0; i < 5; i++) updateFootwork(p, 1 / 60, options);
  assert.equal(skids, 1);
  assert.equal(p.footwork.mark, 'turn');
  assert.equal(Math.abs(Math.cos(p.footwork.phase)), 1, 'the braking stance has feet apart');
  p.vx = -37;
  for (let i = 0; i < 20; i++) updateFootwork(p, 1 / 60, options);
  assert.equal(skids, 1, 'moving against a platform carrying you right is not braking');
  const landing = { dx: 0, wasGrounded: false, prevVy: 540 };
  updateFootwork(p, 1 / 60, landing);
  assert.equal(p.footwork.mark, 'land');
  p.x += 10;
  let depth = 0, fills = 0;
  const ctx = { save() { depth++; }, restore() { depth--; }, globalAlpha: 1, scale() {},
    translate() {}, beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {},
    fill() { fills++; }, fillRect() {} };
  drawFootwork(ctx, p, { projectWorldToOverlay(x, y, z) {
    assert.deepEqual([x, y, z], [1, 2, 3], 'scuff stays at the contact point');
    return { x, y, scale: 1 };
  } });
  assert.equal(depth, 0);
  assert.equal(fills, 4);
  for (let i = 0; i < 15; i++) updateFootwork(p, 1 / 60, { dx: 0, wasGrounded: true });
  assert.equal(p.footwork.life, 0);
  updateFootwork(p, 1 / 60, { ...landing, reduced: true });
  assert.equal(p.footwork.life, 0, 'reduced effects skip extra marks');
});

test('Juice cues: boss arrival, phase change and defeat reach the juice from the music director', () => {
  const { juice, nav } = makeJuice();
  const director = new MusicDirector({ ctx: null });
  assert.equal(listenToMusic(juice, director), true);
  director.cue('boss');
  juice.update(1 / 60);
  assert.equal(nav.rumbles.at(-1).strongMagnitude, PULSES.boss.strength);
  assert.ok(juice.kick.vy > 0, 'a boss entrance bumps the view down');
  director.cue('bossDown');
  juice.update(1 / 60);
  assert.equal(nav.rumbles.at(-1).duration, PULSES.bossDown.ms);
});

test('Juice wiring: both editions install it before the hit budget, feed it every frame, draw the flash and mount the toggle', () => {
  for (const [file, cameraRef] of [['2d/expansion2d.js', 'game.camera'], ['3d/js/game3d.js', 'this.camera2D']]) {
    const src = read(file);
    const install = src.indexOf(`installCombatJuice({ audio, camera: ${cameraRef}, save })`);
    const feel = src.indexOf(`installGameFeel({ waves, camera: ${cameraRef} })`);
    assert.ok(install > 0 && install < feel, `${file} installs the juice before installGameFeel`);
    assert.match(src, /listenToMusic\((?:this\.)?juice, (?:this\.)?musicDirector\)/);
    // Fed every frame through the shared frame pipeline (3d/js/frame_pipeline.js).
    assert.match(src, /beginFrame\(frame, dt\)/, `${file} runs the shared frame start`);
    assert.match(src, /(?:frame\.juice = this\.juice|const frame = \{[^}]*\bjuice\b)/, `${file} hands the pipeline its juice`);
    assert.match(src, /drawImpactFlash\((?:layerCtx|ctx), (?:this\.)?juice, width, height\)/);
    assert.match(src, /mountVibrationToggle\((?:this\.)?juice, save/);
  }
  assert.match(read('3d/js/frame_pipeline.js'), /senseCombatJuice\(frame\.juice, dt, player\)/, 'the pipeline feeds it real dt');
});

test('Juice toggle: the pause-menu button flips vibration and remembers it', () => {
  const made = [];
  const el = (id) => ({
    id, className: 'secondary-btn', attrs: {}, listeners: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(t, fn) { this.listeners[t] = fn; },
    after(node) { made.push(node); }
  });
  const anchor = el('btn-combo-cam-toggle');
  const doc = {
    getElementById: (id) => (id === 'btn-combo-cam-toggle' ? anchor : made.find((n) => n.id === id) || null),
    createElement: () => el('')
  };
  const settings = {};
  const save = { getSetting: (k, d) => (k in settings ? settings[k] : d), setSetting: (k, v) => { settings[k] = v; } };
  const { juice } = makeJuice();
  const btn = mountVibrationToggle(juice, save, doc);
  assert.equal(btn.id, 'btn-vibration-toggle');
  assert.match(btn.textContent, /Vibration: ON/);
  btn.listeners.click();
  assert.equal(juice.hapticsEnabled, false);
  assert.equal(settings[JUICE_VIBRATION_SETTING], false);
  assert.match(btn.textContent, /Vibration: OFF/);
  assert.equal(mountVibrationToggle(juice, save, doc), btn, 'mounting twice reuses the button');
});
