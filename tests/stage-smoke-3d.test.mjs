// ============================================================================
// 3D stage smoke test: the real Game3D (constructor, game loop, update and
// render, minus the WebGL draw call) plays every stage and every secret boss
// for a few simulated seconds with a keyboard bot, and fails on any logged
// error or NaN position. Headless: a stand-in DOM and renderer.
// ============================================================================
import test from 'node:test';
import assert from 'node:assert/strict';

import { installStubDom } from './support/stub-dom.mjs';

installStubDom();
const { Game3D } = await import('../3d/js/game3d.js?v=14.4');
const { input } = await import('../js/engine/input.js?v=10.3');
const { waves } = await import('../js/systems/waves.js?v=10.3');
const { SECRET_BOSSES } = await import('../3d/js/boss_registry.js?v=1.0');
const { projectiles } = await import('../js/entities/projectiles.js?v=10.3');
const { VIRABOT_AIM_TIME } = await import('../3d/js/game_feel.js?v=2.4');

// Everything the game asks of THREE.WebGLRenderer, doing nothing.
const stubRenderer = new Proxy({
  shadowMap: { enabled: true, type: 0, needsUpdate: false },
  info: { render: {}, memory: {}, programs: [] },
  capabilities: { maxAnisotropy: 1 },
  domElement: null,
  getPixelRatio: () => 1
}, {
  get(target, key) {
    if (key in target) return target[key];
    return () => {};
  },
  set(target, key, value) {
    target[key] = value;
    return true;
  }
});
Game3D.createRenderer = () => stubRenderer;

const FRAME_MS = 1000 / 30;
let clock = 1000;

function makeGame() {
  const game = new Game3D();
  input.init(game.overlayCanvas, game.camera2D);
  return game;
}

/** Walks toward the nearest enemy, swings when close and hops now and then, through the real key map. */
function botKeys(game, frame) {
  const p = game.player;
  input.keys = {};
  input.keysPressed = {};
  let target = null;
  let best = Infinity;
  for (const z of waves.zombies) {
    if (!z || z.isDead) continue;
    const d = Math.abs(z.x - p.x);
    if (d < best) {
      best = d;
      target = z;
    }
  }
  if (target) {
    if (best > 70) input.keys[target.x > p.x ? 'ArrowRight' : 'ArrowLeft'] = true;
    const dz = (target.z || 0) - (p.z || 0);
    if (Math.abs(dz) > 30) input.keys[dz > 0 ? 'ArrowDown' : 'ArrowUp'] = true;
    if (frame % 4 === 0) input.keys.KeyJ = input.keysPressed.KeyJ = true;
  }
  if (frame % 50 === 25) input.keys.Space = input.keysPressed.Space = true;
}

/** Deterministic Math.random for one run, so a failure reproduces. */
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function play(game, seconds, { bot = true, seed = 1 } = {}) {
  const errors = [];
  const origError = console.error;
  const origWarn = console.warn;
  const origRandom = Math.random;
  Math.random = seededRandom(seed);
  console.error = (...args) => errors.push(args.map((a) => (a instanceof Error ? `${a.message} ${(a.stack || '').split('\n')[1] || ''}` : String(a))).join(' '));
  console.warn = () => {};
  let nanFrames = 0;
  try {
    const frames = Math.round(seconds * 30);
    for (let f = 0; f < frames; f++) {
      if (bot) botKeys(game, f);
      else {
        input.keys = {};
        input.keysPressed = {};
      }
      clock += FRAME_MS;
      game.gameLoop(clock);
      const p = game.player;
      // The bot cannot die, so every run covers its full length.
      if (p.hp < p.maxHp) p.hp = p.maxHp;
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z ?? 0)) nanFrames++;
      else if (waves.zombies.some((z) => !Number.isFinite(z.x) || !Number.isFinite(z.y))) nanFrames++;
    }
  } finally {
    Math.random = origRandom;
    console.error = origError;
    console.warn = origWarn;
    input.keys = {};
    input.keysPressed = {};
  }
  return { errors: [...new Set(errors)], nanFrames };
}

const game = makeGame();

test('Stage smoke 3D: every stage plays 8 s through the real game loop with no errors or NaN', () => {
  for (let stage = 1; stage <= 34; stage++) {
    game.jumpToStage(stage);
    const r = play(game, 8, { seed: stage });
    const theme = game.stageManager.theme;
    assert.deepEqual(r.errors, [], `3D stage ${stage} (${theme}) logged errors`);
    assert.equal(r.nanFrames, 0, `3D stage ${stage} (${theme}) produced NaN positions`);
    assert.equal(game.state, 'PLAYING', `3D stage ${stage} (${theme}) is still playing`);
    assert.equal(game.stageManager.currentStage, stage);
  }
  game.visitTrophyRoom({ freshStart: false });
  const trophy = play(game, 4, { bot: false });
  assert.deepEqual(trophy.errors, [], 'the 3D Trophy Room logged errors');
  assert.equal(game.state, 'PLAYING');
});

test('Stage smoke 3D: every secret boss launches and fights for 8 s with no errors', () => {
  for (const row of SECRET_BOSSES) {
    game.launchSecretBoss(row.type);
    const boss = waves.zombies.find((z) => z.type === row.type);
    assert.ok(boss, `${row.type} spawned`);
    assert.equal(game.stageManager.currentStage, row.stage);
    const r = play(game, 8);
    assert.deepEqual(r.errors, [], `${row.type} fight logged errors`);
    assert.equal(r.nanFrames, 0, `${row.type} fight produced NaN positions`);
  }
});

test('Stage smoke 3D: an error inside the game loop is caught and reported, not swallowed', () => {
  game.jumpToStage(1);
  waves.zombies.push({
    type: 'walker',
    x: 0,
    y: 0,
    z: 0,
    hp: 10,
    maxHp: 10,
    isDead: false,
    update() { throw new Error('smoke canary'); },
    draw() {},
    takeDamage() { return 0; }
  });
  try {
    const r = play(game, 0.5);
    assert.ok(r.errors.some((e) => e.includes('smoke canary')), 'the smoke run sees errors the loop logs');
  } finally {
    waves.zombies.length = 0;
  }
});

test('Stage smoke 3D: the overlay draws "!" over an aiming Virabot', () => {
  game.jumpToStage(9);
  waves.zombies.length = 0;
  projectiles.reset();
  projectiles.spawnViraBot(game.player.x + 120, 0, -1, null);
  const bot = projectiles.projectiles.find((p) => p.type === 'virabot');
  bot.y = 0;
  bot.z = game.player.z || 0;
  bot.windupTimer = VIRABOT_AIM_TIME / 2;
  bot._windupTotal = VIRABOT_AIM_TIME;
  const texts = [];
  game.ctx.fillText = (t) => texts.push(String(t));
  try {
    game.render(1 / 60);
  } finally {
    delete game.ctx.fillText;
    projectiles.reset();
  }
  assert.ok(texts.includes('!'), 'an aiming Virabot gets the wind-up "!" in 3D');
});

test('Stage lasers 3D: an idle lane shows faintly, a charging beam blinks in, a firing beam is solid', async () => {
  const { LASER_WARMUP } = await import('../3d/js/hazard_ai.js?v=1.7');
  game.jumpToStage(4);
  const l = game.arena3D.laserMeshes[0];
  assert.ok(l, 'stage 4 has a laser');
  const set = (timer) => {
    l.data.timer = timer;
    game.arena3D.update(1 / 60);
    // arena3D.update advances nothing on the laser itself; the stage manager owns its timer.
    l.data.timer = timer;
    game.arena3D.update(0);
  };
  set(l.data.activeDuration + 0.05); // idle
  assert.equal(l.beam.visible, false);
  assert.ok(l.crossBeam.visible && l.crossBeam.material.opacity > 0 && l.crossBeam.material.opacity < 0.1, 'idle lane is faint');
  set(l.data.cycleDuration - LASER_WARMUP * 0.1); // nearly charged
  assert.equal(l.beam.visible, true, 'the charging beam shows');
  assert.ok(l.beamMat.opacity < 0.92, 'but not at full strength');
  set(0.1); // firing
  assert.equal(l.beam.visible, true);
  assert.equal(l.beamMat.opacity, 0.92);
});

test('Dark Lord 3D: a meteor plunge onto a platform crashes through to the floor and ends', async () => {
  // It used to land on the platform and wait for the floor forever.
  const { DarkLord } = await import('../js/entities/dark_lord.js?v=10.3');
  game.jumpToStage(10);
  const platform = game.getAllActivePlatforms().find((p) => p.y - (p.height || 60) < -60);
  assert.ok(platform, 'stage 10 has a raised platform');
  waves.zombies.length = 0;
  const lord = new DarkLord(platform.x, 0);
  lord.z = platform.z3d ?? platform.z ?? 0;
  lord.actionCooldown = 99;
  lord.state = 'meteor_slam';
  lord.meteorTargetX = platform.x;
  lord.y = platform.y - (platform.height || 60) - 120;
  lord.vy = 1200;
  waves.zombies.push(lord);
  try {
    const trail = [];
    for (let f = 0; f < 30 && lord.state === 'meteor_slam'; f++) {
      play(game, 1 / 30, { bot: false });
      trail.push(`${lord.state}@${Math.round(lord.y)}`);
    }
    assert.notEqual(lord.state, 'meteor_slam', `the plunge ends within a second: ${trail.join(' ')}`);
    assert.equal(lord.y, 0, 'on the floor, under the platform');
  } finally {
    waves.zombies.length = 0;
  }
});

test('Palette 3D: the colour-blind set turns floor rings, beacons and stage lasers yellow and blue', async () => {
  const { setTelegraphPalette } = await import('../3d/js/telegraph_palette.js?v=1.0');
  const { SHARED_TELEGRAPH_MAT, SHARED_ARRIVAL_BEACON_MAT } = await import('../3d/js/game3d.js?v=14.4');
  assert.ok(game.playerSettings, 'the 3D game carries its settings');
  game.jumpToStage(4);
  const laser = game.arena3D.laserMeshes[0];
  try {
    game.arena3D.update(0);
    assert.equal(SHARED_TELEGRAPH_MAT.color.getHex(), 0xff2244);
    assert.equal(laser.beamMat.color.getHex(), 0xff1744);
    setTelegraphPalette('colorblind');
    game.arena3D.update(0);
    assert.equal(SHARED_TELEGRAPH_MAT.color.getHex(), 0xffd400, 'floor rings');
    assert.equal(SHARED_ARRIVAL_BEACON_MAT.color.getHex(), 0x56b4e9, 'arrival beacons');
    assert.equal(laser.beamMat.color.getHex(), 0xffd400, 'laser beam');
    assert.equal(laser.crossBeam.material.color.getHex(), 0xffd400, 'laser lane strip');
  } finally {
    setTelegraphPalette('default');
    game.arena3D.update(0);
  }
  assert.equal(SHARED_TELEGRAPH_MAT.color.getHex(), 0xff2244);
  assert.equal(laser.beamMat.color.getHex(), 0xff1744);
});
