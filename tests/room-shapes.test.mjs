// Rooms with a shape of their own (room_shapes.js): enemies that change floors, stone,
// gaps, shelves, draughts, the tide, the stairs, and the same rooms without their rule.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFightSim, resetGlobalSystems, runStageToClear, withSeededRandom } from './support/fight-sim.mjs';
import { Zombie } from '../js/entities/zombies.js?v=12.2';
import { allies } from '../js/entities/allies.js?v=12.2';
import { waves } from '../js/systems/waves.js?v=12.2';
import { LATE_RECIPES } from '../3d/js/campaign3d.js?v=14.6';
import { DRAUGHT_SPEED, GAP_FALL, HEAVY, SHAPED_STAGES, STEP_UP, besideGap, canRubOut, stoneUnder, topOf } from '../3d/js/room_shapes.js?v=1.4';
import { TIDE_LEVEL, inTide, tideHeight } from '../3d/js/shape_art.js?v=1.0';
import { stageRules as R } from '../3d/js/stage_rules.js?v=2.2';
import { STORY_BEATS } from '../3d/js/story.js?v=2.2';
import { ROUTE } from '../3d/js/route.js?v=1.8';
import { drawStoneStep, drawShapeBack, drawShapeWalls, drawTide } from '../2d/shapes2d.js?v=1.4';
import { createCanvasMock } from './support/stub-dom.mjs';

const sim = createFightSim({ dom: true });
const { game, controller } = sim;
const sm = game.stageManager;
const DT = 1 / 60;

function on(stage, fn, { creative = false } = {}) {
  withSeededRandom(stage * 11, () => {
    const { log, warn } = console;
    console.log = console.warn = () => {};
    try {
      resetGlobalSystems();
      controller.mega.mode = 'campaign';
      controller.jumpToStage(stage, { freshStart: true, creative });
      waves.zombies.length = 0;
      waves.spawnQueue.length = 0;
      waves.spawnQueue.push({ type: 'walker', delay: 9, packIndex: 0 }); // never arrives: the stage goes on
      waves.spawnTimer = 9999;
      if (!creative) {
        R.begin(stage);
        R.total = 8;
        R.order = [0];
      }
      run(1);
      fn(R.s);
    } finally {
      Object.assign(console, { log, warn });
    }
  });
}
function run(frames, each) {
  for (let i = 0; i < frames; i++) {
    game.player.hp = game.player.maxHp;
    allies.activeAllies.length = 0;
    each?.(i);
    game.update(DT);
  }
}
const seconds = (s, each) => run(Math.round(s / DT), each);
const stand = (x, y = 0) => () => Object.assign(game.player, { x, y, vx: 0, vy: 0, isGrounded: true, iFrames: 1 });
function add(type, x, y = 0, more = {}) {
  const z = new Zombie(x, y, type, 5);
  Object.assign(z, { hp: 900, maxHp: 900, hasShield: false, lungeRest: 99, attackCooldown: 99, isGrounded: true }, more);
  waves.zombies.push(z);
  R.live.push(z);
  return z;
}

test('Shapes: one room or two per chapter, and no two of them alike', () => {
  assert.deepEqual(SHAPED_STAGES, [4, 7, 13, 18, 20, 24, 32]);
  const shapes = SHAPED_STAGES.map((n) => { sm.loadStage(n); return JSON.stringify([sm.platforms.map((p) => [p.x, p.y, p.width]), sm.gaps.length, Boolean(sm.walls), sm.draughts.length]); });
  assert.equal(new Set(shapes).size, SHAPED_STAGES.length);
  sm.loadStage(6);
  assert.deepEqual([sm.gaps, sm.walls, sm.draughts, sm.climbs, sm.exitDoor.y], [[], null, [], false, 0], 'the next stage is an ordinary room again');
  sm.enterTrophyRoom();
  assert.equal(sm.climbs, false);
});

test('Climbing: enemies crouch, jump up to the player floor by floor, and drop down beside them', () => on(4, () => {
  const up = add('walker', -500);
  const heavy = add('brute', -500);
  const deck = topOf(sm.platforms[0]);
  let crouched = 0;
  seconds(5, () => { stand(-500, deck)(); if (up._way && !(up._way.air > 0) && up.vx === 0) crouched += DT; });
  assert.ok(Math.abs(up.y - deck) < 2, 'it is on the gantry');
  assert.ok(crouched > 0.2, `after a warning (${crouched.toFixed(2)} s)`);
  assert.equal(heavy.y, 0, 'the heavy ones stay below');
  assert.ok(HEAVY.brute < 104);
  seconds(4, stand(-520, 0));
  assert.equal(up.y, 0, 'and down again');
}));

test('Climbing: from ledge to ledge over the gap between them, without falling off again and again', () => on(7, () => {
  const high = topOf(sm.platforms[3]);
  const list = [560, 640, 760].map((x, i) => add(['walker', 'runner', 'stalker'][i], x));
  let falls = 0;
  const was = new Map();
  seconds(9, () => {
    stand(300, high)();
    for (const z of list) { if (z.isGrounded) { if (was.get(z) < -100 && z.y === 0) falls++; was.set(z, z.y); } }
  });
  for (const z of list) assert.ok(z.y <= high + 2, `${z.type} is up there (${z.y | 0})`);
  assert.ok(falls <= 1, `${falls} falls`);
}));

test('Climbing: a stunned enemy falls back, and one that spits keeps its distance', () => on(4, () => {
  const deck = topOf(sm.platforms[0]);
  const z = add('walker', -500);
  let hopped = false;
  seconds(3, () => { stand(-500, deck)(); if (!hopped && z._way?.air > 0 && z.y < -60) { hopped = true; z.stunTimer = 1; } if (hopped) z._rest = 9; });
  assert.ok(hopped && z.y === 0);
  const spitter = add('spitter', -100);
  seconds(2, stand(-500, deck));
  assert.ok(!spitter._way, 'its shot reaches');
}));

test('Stone: nobody walks through a step, everybody walks up it, and a charge ends at it', () => on(24, () => {
  assert.equal(stoneUnder(sm, 0), -192);
  assert.equal(stoneUnder(sm, 700), 0);
  assert.ok(sm.platforms.filter((p) => p.solid).every((p) => p.height <= STEP_UP && !canRubOut(p)));
  const z = add('walker', -700);
  let inside = 0;
  let top = 0;
  seconds(9, () => { stand(0, -192)(); if (z.y > stoneUnder(sm, z.x) + 8) inside++; if (z.isGrounded) top = Math.min(top, z.y); });
  assert.equal(inside, 0);
  assert.equal(top, -192, 'it came up all three');
  z.die();
  const dash = add('crawler', -640, 0, { facing: 1 });
  seconds(0.5, () => { stand(-300, -64)(); Object.assign(dash, { crawlerDashTimer: 0.2, vx: 520, facing: 1 }); });
  assert.ok(dash.y === 0 && dash.x <= -511, 'the step stops a dash');
  // The player holds the stick to the right and nothing else.
  Object.assign(game.player, { x: -560, y: 0, vy: 0 });
  seconds(1.6, () => { game.player.vx = 340; game.player.x += 340 * DT; });
  assert.ok(game.player.y <= -64, `${game.player.y}`);
}));

test('Gaps: enemies hop over them, arrive beside them, and a fall costs less than one off the island', () => on(13, () => {
  assert.equal(sm.gaps.length, 2);
  assert.ok(controller.sandbox.groundHoles.length >= 2);
  const { minX, maxX, cx } = sm.gaps[1];
  assert.ok(besideGap(sm, cx - 5) < minX && besideGap(sm, cx + 5) > maxX);
  assert.equal(besideGap(sm, 0), 0);
  const list = [0, 1, 2, 3].map((i) => add(['walker', 'runner', 'crawler', 'stalker'][i], 640 + i * 60));
  seconds(6, stand(0));
  assert.ok(list.filter((z) => !z.isDead && z.x < minX).length >= 3, 'they got across');
  assert.ok(GAP_FALL < 40);
}));

test('Shelves: they close the vault in, slide back with every key, and open for good', () => on(18, () => {
  const { walls } = sm;
  assert.equal(walls.right, 430);
  const z = add('walker', 800);
  run(2, stand(900));
  assert.ok(z.x <= 430 && game.player.x <= 430);
  R.s.keys = 1;
  seconds(0.5, stand(0));
  assert.ok(walls.right > 480 && walls.right < 610, 'slowly');
  seconds(2, stand(0));
  assert.equal(walls.right, 610);
  // Everybody falls at once: no quarter and no key has opened them, and the door is outside.
  sm.isObjectiveComplete = true;
  seconds(3, stand(0));
  assert.ok(walls.right > 950, 'the way to the door is open');
  sm.isObjectiveComplete = false;
  Object.assign(walls, { left: -430, right: 430, to: 430 });
  R.sitOut(sm); // the secret boss: the whole vault is his
  seconds(4, stand(0));
  assert.equal(walls.right, 990);
}));

test('Draughts: they carry the player up again and again, and enemies only once they are off their feet', () => on(20, () => {
  const d = sm.draughts[0];
  const walks = add('walker', d.x);
  const flies = add('walker', d.x, -90, { isGrounded: false, vy: -200 });
  Object.assign(game.player, { x: d.x, y: -90, vy: -100, isGrounded: false });
  let top = 0;
  let high = 0;
  let helpless = 0;
  seconds(1.2, () => { if (flies._lofted && flies.stunTimer > 0) helpless++; game.player.x = d.x; game.player.vx = 0; flies.x = walks.x = d.x; top = Math.min(top, game.player.y); high = Math.min(high, flies.y); });
  assert.ok(top < -400, `the player rides up (${top.toFixed(0)})`);
  assert.ok(game.player.canDoubleJump);
  assert.ok(high < -300 && helpless > 20, `${high.toFixed(0)}, ${helpless} frames`);
  assert.equal(walks.y, 0, 'who has both feet on the ground stays there');
  let low = -999;
  seconds(2.2, () => { flies.x = d.x; low = Math.max(low, flies.y); });
  assert.ok(low > -5, 'and then it falls all the way');
  assert.ok(DRAUGHT_SPEED < 580, 'slower than a jump');
}));

test('Tide: a line shows where it will stand, it bites whoever is under it, and lifts the player out', () => on(7, () => {
  R.zones.length = 0;
  const z = R.zone(0, 1000, { warn: 1, hold: 3, kind: 'lava', damage: 5, up: 560, level: 96, every: 1 });
  const low = add('walker', 40);
  const high = add('walker', -660, topOf(sm.platforms[0]), { speed: 0 });
  assert.ok(z.level >= TIDE_LEVEL);
  assert.ok(tideHeight(z) < 40);
  assert.equal(inTide(z, { y: 0 }, 0), false, 'not yet');
  Object.assign(game.player, { x: 0, y: 0, vy: 0, iFrames: 0 });
  seconds(0.9);
  assert.equal(low.hp, 900);
  game.player.iFrames = 0;
  let up = 0;
  seconds(0.6, () => { up = Math.min(up, game.player.vy); });
  assert.ok(low.hp < 900 && high.hp === 900);
  assert.ok(up < -400, 'out of it');
  assert.ok(tideHeight(z) > 90 && inTide(z, { y: 0 }, 0));
}));

test('Stairs: each flag draws the next flight, the floor below is rubbed out, and the door is at the top', () => on(32, (s) => {
  const [first, , east, west] = sm.platforms;
  assert.deepEqual([east.off, west.off, sm.exitDoor.y], [true, true, -500]);
  assert.equal(sm.getAllSolidPlatforms().includes(east), false);
  s.wait = 99;
  seconds(1, stand(s.flag.x, 0));
  assert.deepEqual([s.laps, east.off, west.off], [1, false, true]);
  assert.ok(R.zones.some((z) => z.kind === 'erased' && z.level < 250 && z.level > 180), 'the ground goes blank, not the floor above');
  assert.equal(R.wish().x, 790, 'the arrow: to the foot of the stairs first');
  seconds(0.2, stand(790, topOf(east)));
  assert.ok(R.wish().x < 790 && R.wish().y === topOf(first));
  const late = add('walker', 200);
  R.arrived(late);
  assert.equal(late.y, topOf(first), 'who comes in now waits upstairs');
  late.die();
  seconds(1, stand(s.flag.x, -250));
  seconds(0.2, stand(0, 0));
  assert.match(R.rule.text(R, s), /up the stairs/);
  seconds(1, stand(s.flag.x, -500));
  assert.equal(R.done, true);
}));

test('Without their rule the rooms are open: creative, and the stage a boss borrows', () => {
  for (const stage of [18, 32]) on(stage, () => {
    if (sm.walls) assert.equal(sm.walls.right, 990);
    assert.ok(sm.platforms.every((p) => !p.off));
    seconds(1, stand(800));
    assert.equal(Math.round(game.player.x), 800);
  }, { creative: true });
});

test('A boss that borrows a stage finds it as its fight was made, and the next visit has the shape again', () => {
  controller.jumpToStage(18, { freshStart: true, creative: false, secretBoss: true });
  assert.deepEqual([sm.walls, sm.lavaHazards.map((h) => h.x)], [null, [0]]);
  controller.jumpToStage(18, { freshStart: true, creative: false });
  assert.deepEqual([sm.walls?.right, sm.lavaHazards.map((h) => h.x)], [990, [-560, 560]]);
});

test('Late crowds: four or five kinds each, no two stages with the same ones', () => {
  const sets = new Set();
  for (const { stage } of ROUTE) {
    if (stage < 12 || STORY_BEATS[stage].bossLabel) continue;
    waves.startWave(stage);
    const kinds = [...new Set(waves.spawnQueue.map((q) => q.type))].sort();
    assert.ok(kinds.length >= 4 && kinds.length <= 5, `stage ${stage}: ${kinds.join(', ')}`);
    sets.add(kinds.join());
  }
  assert.equal(sets.size, 14);
  assert.equal(Object.keys(LATE_RECIPES).length, 11);
  waves.spawnQueue.length = waves.zombies.length = 0;
});

test('Every shaped room can be cleared, by one who mashes and one who is careful', () => {
  for (const stage of SHAPED_STAGES) {
    for (const bot of ['brawler', 'dodger']) {
      const r = runStageToClear(sim, stage, { bot, seed: 21, maxTime: 120 });
      assert.ok(r.cleared, `stage ${stage}, ${bot}`);
      assert.deepEqual(r.errors, []);
    }
  }
});

test('Drawn: every part of a shape paints in 2D and leaves the canvas as it was', () => {
  const ctx = createCanvasMock();
  const calls = { save: 0, restore: 0 };
  for (const k of ['save', 'restore']) { const f = ctx[k]; ctx[k] = (...a) => { calls[k]++; return f?.apply(ctx, a); }; }
  for (const stage of SHAPED_STAGES) on(stage, () => {
    calls.save = calls.restore = 0;
    R.zone(0, 900, { warn: 1, kind: 'lava', level: 96 });
    R.zone(0, 900, { warn: 0, hold: 2, kind: 'erased', level: 180 });
    for (const reduced of [false, true]) {
      drawShapeBack(ctx, sm, 1.3, 0, { reduced });
      drawShapeWalls(ctx, sm, 0);
      drawTide(ctx, sm, 1.3, { reduced });
    }
    for (const p of sm.platforms) if (p.solid) drawStoneStep(ctx, p, topOf(p));
    assert.equal(calls.save, calls.restore, `stage ${stage}`);
  });
});
