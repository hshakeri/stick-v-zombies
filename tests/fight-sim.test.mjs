// ============================================================================
// Headless fight simulator (tests/support/fight-sim.mjs). Scripted players
// fight every Boss Rush boss and play every stage through the real 2D game
// loop; the bosses are the same classes in 3D (tests/stage-smoke-3d.test.mjs
// runs the 3D loop). These tests guard fairness and catch runtime errors; the
// full balance table is `npm run sim`.
// ============================================================================
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BOSS_RUSH_ROSTER,
  REACTION_TIME,
  attackStage,
  createFightSim,
  median,
  runBossFight,
  runStageSmoke,
  runStageToClear,
  unreadableHits
} from './support/fight-sim.mjs';
import { LASER_WARMUP, laserWarmup } from '../3d/js/hazard_ai.js?v=2.7';
import { drawLaserWarmups2D } from '../2d/arenas2d.js?v=13.3';
import { BOSS_REGISTRY, getBossRow } from '../3d/js/boss_registry.js?v=1.3';
import { waves } from '../js/systems/waves.js?v=11.2';
import { projectiles } from '../js/entities/projectiles.js?v=11.2';
import {
  ACID_POOL_ARM_TIME,
  ENEMY_LUNGE_TELL,
  MIN_ENEMY_WINDUP,
  VIRABOT_AIM_TIME,
  getWindupProgress,
  isWindingUp
} from '../3d/js/game_feel.js?v=3.4';
import { Zombie } from '../js/entities/zombies.js?v=11.2';
import { isAttackThreat } from '../3d/js/gameplay_features.js?v=13.9';
import { DARK_LORD_BLADE_WINDUP } from '../3d/js/boss_motion.js?v=2.8';
import { HEROBRINE_BOLT_CAST, HEROBRINE_BOLT_RELEASE } from '../3d/js/secret_bosses.js?v=13.2';

const sim = createFightSim({ dom: true });
// Six seeds each: they steady the kill-time medians, and tell an attack that lies about
// itself (it lands in fight after fight) from a single dodge the scripted player times badly.
const SEEDS = { brawler: [1, 2, 3, 4, 5, 6], dodger: [1, 2, 3, 4, 5, 6] };
const MAX_BOSS_HIT = 40; // no boss hit takes 40% of a fresh player's 100 HP

const cache = new Map();
function fightsFor(round) {
  if (!cache.has(round)) {
    const out = { brawler: [], dodger: [] };
    for (const bot of ['brawler', 'dodger']) {
      for (const seed of SEEDS[bot]) out[bot].push(runBossFight(sim, { round, bot, seed }));
    }
    cache.set(round, out);
  }
  return cache.get(round);
}

const brawlerTtk = (round) => median(fightsFor(round).brawler.map((r) => r.ttk));

test('Fight sim: a tell runs from the wind-up through the strike; neutral states show none', () => {
  assert.equal(attackStage({ state: 'idle' }), null);
  assert.equal(attackStage({ state: 'walk' }), null);
  assert.equal(attackStage({ state: 'recovery' }), null);
  assert.equal(attackStage({ state: 'blade_windup' }), 'blade_windup');
  assert.equal(attackStage({ state: 'blade_combo' }), 'blade_combo', 'the strike after a wind-up is part of the same tell');
  assert.equal(attackStage({ actionPhase: 'windup', actionKind: 'titan_smash' }), 'titan_smash_windup');
  assert.equal(attackStage({ actionPhase: 'recovery', actionKind: 'titan_smash' }), null);
  assert.equal(attackStage({ windupTimer: 0.3 }), 'windup', 'ordinary zombies tell with windupTimer');
  assert.equal(attackStage({ state: 'blade_windup', isDead: true }), null);
});

test('Fight sim: every Boss Rush boss falls to the scripted brawler without errors or NaN', () => {
  for (const entry of BOSS_RUSH_ROSTER) {
    const { brawler, dodger } = fightsFor(entry.round);
    for (const r of brawler) {
      assert.equal(r.killed, true, `${entry.label} (seed ${r.seed}) must be beatable within the time limit`);
      // An un-upgraded player: ordinary bosses stay under half a minute, the three-phase finale under 45 s.
      const longest = entry.bossType === 'h4c3r' ? 45 : 32;
      assert.ok(r.ttk >= 6 && r.ttk <= longest, `${entry.label} (seed ${r.seed}) took ${r.ttk.toFixed(1)} s; expected 6–${longest} s`);
    }
    for (const r of [...brawler, ...dodger]) {
      assert.deepEqual(r.errors, [], `${entry.label} (${r.bot}, seed ${r.seed}) logged errors`);
      assert.equal(r.nanFrames, 0, `${entry.label} (${r.bot}, seed ${r.seed}) produced NaN positions`);
    }
  }
});

test('Fight sim: every attack in a boss fight, minions included, shows its tell for a reaction time first', () => {
  for (const entry of BOSS_RUSH_ROSTER) {
    const { brawler, dodger } = fightsFor(entry.round);
    for (const r of [...brawler, ...dodger]) {
      const fast = unreadableHits(r, { bossOnly: false }).map((h) => `${h.source} after ${h.warning.toFixed(2)} s`);
      assert.deepEqual(fast, [], `${entry.label} (${r.bot}, seed ${r.seed}) hit with under ${REACTION_TIME} s of warning`);
    }
  }
  // The attacks the sim flagged stay readable.
  assert.ok(DARK_LORD_BLADE_WINDUP >= REACTION_TIME + 0.1, 'Dark Lord blade wind-up');
  assert.ok(VIRABOT_AIM_TIME >= REACTION_TIME + 0.1, 'Virabot aim');
  assert.ok(HEROBRINE_BOLT_CAST - HEROBRINE_BOLT_RELEASE >= 0.3, 'Herobrine bolts leave his hand 0.3 s into the cast');
});

test(`Fight sim: no single boss hit takes more than ${MAX_BOSS_HIT} HP`, () => {
  for (const entry of BOSS_RUSH_ROSTER) {
    const { brawler, dodger } = fightsFor(entry.round);
    for (const r of [...brawler, ...dodger]) {
      for (const h of r.hits) {
        if (h.fromBoss) assert.ok(h.damage <= MAX_BOSS_HIT, `${entry.label}: ${h.source} dealt ${h.damage}`);
      }
    }
  }
});

test('Fight sim: late bosses last as long as the rest, and the secret finale is among the longest', () => {
  // Before the balance pass the Mutated Enderman, the Mercenary Squad,
  // Herobrine and Victim were the quickest kills in the game (about 10 s
  // against 12–15 s for the bosses before them).
  const all = BOSS_RUSH_ROSTER.map((e) => brawlerTtk(e.round));
  const typical = median(all);
  for (const entry of BOSS_RUSH_ROSTER) {
    if (entry.stage < 25) continue;
    const ttk = brawlerTtk(entry.round);
    assert.ok(ttk >= typical * 0.8, `${entry.label} falls in ${ttk.toFixed(1)} s; typical is ${typical.toFixed(1)} s`);
  }
  const campaign = BOSS_RUSH_ROSTER.filter((e) => !getBossRow(e.bossType)?.secret);
  const last = campaign.find((e) => e.bossType === 'h4c3r');
  for (const entry of campaign) {
    if (entry !== last) assert.ok(brawlerTtk(last.round) > brawlerTtk(entry.round) * 1.15, `H4C3R must outlast ${entry.label}`);
  }
  const early = median(campaign.filter((e) => e.stage <= 11).map((e) => brawlerTtk(e.round)));
  const late = median(campaign.filter((e) => e.stage >= 19).map((e) => brawlerTtk(e.round)));
  assert.ok(late > early * 1.25, `late bosses (${late.toFixed(1)} s) must outlast early ones (${early.toFixed(1)} s)`);
  const finale = BOSS_RUSH_ROSTER.find((e) => e.bossType === 'victim_boss');
  assert.ok(brawlerTtk(finale.round) >= typical, 'the secret finale lasts at least as long as a typical boss');
});

// Where a careful player still takes damage: crowds and shots it can be
// cornered by, not single attacks it could not read.
const CAREFUL_PRESSURE = {
  dark_lord: 'Virabot darts and energy waves in phase 2',
  victim_boss: 'clone swarms beside a firing laser'
};
const CAREFUL_PRESSURE_CAP = 100; // in the worst of the fights
const CAREFUL_PRESSURE_TYPICAL = 40;

test('Careful player: reads every boss telegraph; all but the crowd fights land at most one hit in six fights', () => {
  // The dodger (tests/support/careful-bot.mjs) sees what a player sees and
  // dodges by walking, jumping or rolling. A boss attack whose rings, lanes or
  // timing lie about where and when it hits shows up here as damage.
  for (const entry of BOSS_RUSH_ROSTER) {
    const { dodger } = fightsFor(entry.round);
    const pressure = CAREFUL_PRESSURE[entry.bossType];
    for (const r of dodger) {
      assert.equal(r.killed, true, `${entry.label} (seed ${r.seed}): the careful player wins too`);
      if (pressure) assert.ok(r.damageTaken <= CAREFUL_PRESSURE_CAP, `${entry.label} (seed ${r.seed}) took ${r.damageTaken} from ${pressure}`);
    }
    if (pressure) {
      assert.ok(median(dodger.map((r) => r.damageTaken)) <= CAREFUL_PRESSURE_TYPICAL, `${entry.label} usually takes ${median(dodger.map((r) => r.damageTaken))} off a careful player`);
    } else {
      const hits = dodger.flatMap((r) => r.hits.map((h) => `seed ${r.seed}: ${h.source} ${h.damage}`));
      assert.ok(hits.length <= 1, `${entry.label} hit a careful player ${hits.length} times in ${dodger.length} fights: ${hits.join(', ')}`);
    }
  }
});

test('Dark Lord: a meteor plunge onto a platform crashes through to the floor and ends', () => {
  // It used to land on the platform and wait for the floor forever: the fight
  // could not be finished.
  const round = BOSS_RUSH_ROSTER.find((e) => e.bossType === 'dark_lord').round;
  let lord = null;
  let platform = null;
  const trail = [];
  runBossFight(sim, {
    round,
    seed: 1,
    maxTime: 2,
    onFrame: (run) => {
      if (!lord) {
        lord = waves.zombies.find((z) => z.type === 'dark_lord');
        platform = run.game.stageManager.getAllSolidPlatforms().find((p) => p.y - (p.height || 60) < -60);
        lord.state = 'meteor_slam';
        lord.x = platform.x;
        lord.meteorTargetX = platform.x;
        lord.y = platform.y - (platform.height || 60) - 120;
        lord.vy = 1200;
        lord.vx = 0;
      }
      trail.push({ state: lord.state, y: lord.y });
    }
  });
  assert.ok(platform, 'the Dark Lord arena has a raised platform');
  const landed = trail.findIndex((f) => f.state !== 'meteor_slam');
  assert.ok(landed > 0 && landed < 30, `the plunge ends within a second (frames: ${landed})`);
  assert.equal(trail[landed].y, 0, 'on the floor, under the platform');
});

test('Stage smoke 2D: every stage plays 10 s with no errors, NaN positions or broken layers', () => {
  for (let stage = 1; stage <= 35; stage++) {
    const r = runStageSmoke(sim, stage, { seconds: 10 });
    assert.deepEqual(r.errors, [], `stage ${stage} (${r.theme}) logged errors`);
    assert.deepEqual(r.reported, [], `stage ${stage} (${r.theme}) reported layer or HUD errors`);
    assert.equal(r.nanFrames, 0, `stage ${stage} (${r.theme}) produced NaN positions`);
    assert.equal(r.state, 'PLAYING', `stage ${stage} (${r.theme}) is still playing`);
    assert.ok(r.frames >= 299, `stage ${stage} ran its frames`);
  }
});

test('Stage smoke 2D: an error inside the game loop is caught and reported, not swallowed', () => {
  const broken = {
    type: 'walker',
    x: 0,
    y: 0,
    hp: 10,
    maxHp: 10,
    isDead: false,
    update() { throw new Error('smoke canary'); },
    draw() {},
    takeDamage() { return 0; }
  };
  const origStart = waves.startWave.bind(waves);
  waves.startWave = (...args) => {
    const res = origStart(...args);
    waves.zombies.push(broken);
    return res;
  };
  try {
    const r = runStageSmoke(sim, 1, { seconds: 1 });
    assert.ok(r.errors.some((e) => e.includes('smoke canary')), 'the smoke run sees errors the loop logs');
  } finally {
    waves.startWave = origStart;
    waves.zombies.length = 0;
  }
});

// ---------------------------------------------------------------------------
// Virabot aim (installVirabotAim in 3d/js/game_feel.js, installed by both editions)
// ---------------------------------------------------------------------------
function virabotRig() {
  projectiles.reset();
  projectiles.spawnViraBot(0, 0, 1, null);
  const bot = projectiles.projectiles.find((p) => p.type === 'virabot');
  const player = {
    x: 400, y: 0, height: 60, facing: -1, isDead: false, isRolling: false, isAwakened: false,
    iFrames: 0, hits: 0, takeDamage() { this.hits++; }
  };
  const camera = { addShake() {}, addHitstop() {}, isHitstopped: () => false };
  const darts = () => projectiles.projectiles.filter((p) => p.type === 'vira_dart');
  const step = (seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) projectiles.update(dt, 0, [], player, camera, []);
  };
  step(0.6); // land
  bot.shootTimer = 0.005;
  return { bot, player, darts, step };
}

test('Virabot darts: a Virabot plants and shows its "!" for the aim time before it fires', () => {
  const { bot, darts, step } = virabotRig();
  step(1 / 60);
  assert.equal(darts().length, 0, 'deciding to shoot starts an aim, not a dart');
  assert.ok(isWindingUp(bot) && isAttackThreat(bot), 'the aim is a wind-up: alerts and Perfect Dodge see it');
  assert.ok(getWindupProgress(bot) < 0.2);
  const x0 = bot.x;
  step(VIRABOT_AIM_TIME - 0.06);
  assert.equal(darts().length, 0, 'no dart before the aim ends');
  assert.equal(bot.x, x0, 'the Virabot holds still while it aims');
  assert.ok(getWindupProgress(bot) > 0.8);
  step(0.08);
  assert.equal(darts().length, 1, 'the dart leaves when the aim ends');
  assert.ok(darts()[0].vx > 0, 'along the line it aimed, toward the player');
  assert.equal(isWindingUp(bot), false);
  projectiles.reset();
});

test('Virabot darts: hitting a Virabot while it aims spoils the shot', () => {
  const { bot, darts, step } = virabotRig();
  step(0.1);
  assert.ok(isWindingUp(bot));
  bot.takeDamage(1, -1, 0);
  step(VIRABOT_AIM_TIME + 0.2);
  assert.equal(darts().length, 0, 'a hit cancels the aimed dart');
  assert.equal(isWindingUp(bot), false);
  projectiles.reset();
});

test('Virabot darts: the 2D alert layer draws "!" over an aiming Virabot', () => {
  runStageSmoke(sim, 9, { seconds: 0.1, render: false });
  const { bot } = virabotRig();
  bot.windupTimer = VIRABOT_AIM_TIME / 2;
  bot._windupTotal = VIRABOT_AIM_TIME;
  const texts = [];
  sim.game.ctx.fillText = (t) => texts.push(String(t));
  try {
    sim.game.render();
  } finally {
    delete sim.game.ctx.fillText;
    projectiles.reset();
  }
  assert.ok(texts.includes('!'), 'an aiming Virabot gets the wind-up "!"');
});

// ---------------------------------------------------------------------------
// Ordinary enemies (installEnemyTells / armAcidPools in 3d/js/game_feel.js)
// ---------------------------------------------------------------------------
test('Stage fairness: no enemy or laser in any stage hits before a player could react', () => {
  // Before: crawler dashes and stalker leaps landed with 0-0.13 s of warning,
  // and acid pools burned on the frame they appeared.
  for (let stage = 1; stage <= 34; stage++) {
    for (const seed of [1, 2]) {
      const r = runStageSmoke(sim, stage, { seconds: 30, seed, render: false });
      const fast = unreadableHits(r, { bossOnly: false }).map((h) => `${h.source} after ${h.warning.toFixed(2)} s`);
      assert.deepEqual(fast, [], `stage ${stage} (seed ${seed}) hit with under ${REACTION_TIME} s of warning`);
    }
  }
});

function enemyRig(type, targetX) {
  const z = new Zombie(0, 0, type, 1);
  z.isGrounded = true;
  z.attackCooldown = 0;
  const player = { x: targetX, y: 0, facing: -1, isDead: false, isRolling: false, iFrames: 0, hits: 0, takeDamage() { this.hits++; } };
  const step = (seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      z.update(dt, 0, player, [], { addShake() {}, addHitstop() {} }, [], [z], []);
      z.y = 0;
      z.vy = 0;
      z.isGrounded = true;
    }
  };
  return { z, player, step };
}

test('Enemy tells: a crawler crouches under "!" before it dashes, and a hit makes it crouch again', () => {
  const { z, player, step } = enemyRig('crawler', 140);
  step(1 / 60);
  assert.ok(isWindingUp(z), 'in dash range it winds up first');
  assert.equal(z.pose, 'crouch');
  assert.equal(z.crawlerDashTimer, 0, 'no dash yet');
  step(ENEMY_LUNGE_TELL - 0.05);
  assert.equal(z.crawlerDashTimer, 0, 'still crouching');
  assert.equal(player.hits, 0);
  step(0.1);
  assert.ok(z.crawlerDashTimer > 0 || player.hits > 0, 'then it dashes');

  const again = enemyRig('crawler', 140);
  again.step(0.1);
  again.z.takeDamage(1, 1, 0);
  again.z.hurtTimer = 0;
  again.z.attackCooldown = 0;
  again.step(1 / 60);
  assert.ok(isWindingUp(again.z) && again.z.crawlerDashTimer === 0, 'a hit cancels the crouch and the next try crouches again');
});

test('Enemy tells: runners and stalkers crouch before leaping; spitters before spitting', () => {
  for (const type of ['runner', 'stalker']) {
    const { z, step } = enemyRig(type, 120);
    step(1 / 60);
    assert.ok(isWindingUp(z) && !z.leapActive, `${type} crouches first`);
    step(ENEMY_LUNGE_TELL + 0.05);
    assert.ok(z.leapActive || z.vy < 0 || z.attackCooldown > 0, `${type} then leaps`);
  }
  const spits = [];
  const spitter = enemyRig('spitter', 280);
  spitter.z.spitAcid = function (target) {
    spits.push(target);
    this.attackCooldown = 2;
  };
  spitter.step(1 / 60);
  assert.ok(isWindingUp(spitter.z) && spits.length === 0, 'a spitter rears back first');
  spitter.step(ENEMY_LUNGE_TELL + 0.05);
  assert.equal(spits.length, 1, 'then spits once');
});

test('Enemy tells: no bite or kick winds up faster than a reaction time; acid pools arm first', () => {
  for (const type of ['walker', 'crawler', 'runner']) {
    const { z, step } = enemyRig(type, 30); // already in bite range
    step(1 / 60);
    assert.ok(z.windupTimer >= MIN_ENEMY_WINDUP - 1 / 60, `${type} bite wind-up ${z.windupTimer.toFixed(2)} s`);
  }
  assert.ok(MIN_ENEMY_WINDUP >= REACTION_TIME && ENEMY_LUNGE_TELL >= REACTION_TIME);
  const pool = { x: 0, y: 0, radius: 35, damage: 8, duration: 3.5, maxDuration: 3.5, tickTimer: 0 };
  projectiles.addAcidPool(pool);
  assert.ok(pool.tickTimer >= ACID_POOL_ARM_TIME, 'a fresh pool waits before its first burn');
  projectiles.reset();
});

// ---------------------------------------------------------------------------
// Stage lasers and the stage difficulty curve
// ---------------------------------------------------------------------------
test('Stage lasers: a beam charges up for half a second before it fires, and 2D draws the charge', () => {
  const laser = { x: -100, y: -38, width: 200, height: 10, timer: 0, cycleDuration: 3, activeDuration: 1.5, damage: 20 };
  assert.equal(laserWarmup(laser), null, 'firing');
  laser.timer = 2;
  assert.equal(laserWarmup(laser), null, 'idle, not about to fire');
  laser.timer = 3 - LASER_WARMUP + 0.01;
  assert.ok(laserWarmup(laser) < 0.1, 'charging starts');
  laser.timer = 2.99;
  assert.ok(laserWarmup(laser) > 0.95, 'nearly charged just before it fires');
  assert.ok(LASER_WARMUP >= REACTION_TIME * 2, 'the charge lasts well over a reaction time');

  const drawn = [];
  const ctx = { save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke: () => drawn.push('beam'), arc() {}, fill: () => drawn.push('emitters') };
  drawLaserWarmups2D(ctx, [laser]);
  assert.deepEqual(drawn, ['beam', 'emitters']);
  drawn.length = 0;
  laser.timer = 2;
  drawLaserWarmups2D(ctx, [laser]);
  assert.deepEqual(drawn, [], 'nothing extra while idle');
});

test('Stage lasers 2D: a real frame draws the charge-up over the stage', () => {
  runStageSmoke(sim, 4, { seconds: 0.1, render: false });
  const laser = sim.game.stageManager.laserHazards[0];
  assert.ok(laser, 'stage 4 has a laser');
  laser.timer = laser.cycleDuration - 0.1; // about to fire
  const arcs = [];
  sim.game.ctx.arc = (x, y) => arcs.push([Math.round(x), Math.round(y)]);
  try {
    sim.game.render();
  } finally {
    delete sim.game.ctx.arc;
  }
  assert.ok(arcs.some(([x, y]) => x === Math.round(laser.x - 4) && y === Math.round(laser.y)), 'the emitters glow');
});

test('Stage curve: a careful player takes at most 80 damage from any wave stage', () => {
  // Measured before this pass: wave stages cost a careful player 0-60; the spikes a
  // face-tanking bot showed on stages 4, 8, 14 and 28 were lasers firing with no warning.
  const bossStages = new Set(BOSS_REGISTRY.filter((row) => !row.secret).map((row) => row.stage));
  for (let stage = 1; stage <= 34; stage++) {
    if (bossStages.has(stage)) continue;
    const damage = [1, 2].map((seed) => {
      const r = runStageToClear(sim, stage, { bot: 'dodger', seed, maxTime: 120 });
      return r.hits.filter((h) => !/^hazard|^other/.test(h.source)).reduce((sum, h) => sum + h.damage, 0);
    });
    assert.ok(median(damage) <= 80, `stage ${stage}: a careful player took ${damage.join(' / ')} from enemies`);
  }
});
