// Drawing as a move (3d/js/pencil.js): lines, pages, springs, the bar, the
// lessons and the last door. A line never shuts the player in, and the last
// door can never be missed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFightSim, resetGlobalSystems } from './support/fight-sim.mjs';
import { input } from '../js/engine/input.js?v=12.4';
import { Player } from '../js/entities/player.js?v=12.4';
import { Zombie } from '../js/entities/zombies.js?v=12.4';
import { projectiles } from '../js/entities/projectiles.js?v=12.4';
import { combat } from '../js/systems/combat.js?v=12.4';
import { arenaCounts, stepWorldPlay } from '../3d/js/world_play.js?v=2.7';
import { getHazardBurnTopY } from '../3d/js/physics3d.js?v=11.3';
import { ribbon } from '../3d/js/pencil3d.js?v=2.6';
import { drawPencilBack, drawPencilFront, paintDoor, pointAlong } from '../3d/js/pencil_art.js?v=2.6';
import { EXIT_X, HOLD, LEAD, LINE_MAX, PAGES, PATIENCE, SLOW, TRAP_TIME, inside, installPencil, installPencilTouch, pencil } from '../3d/js/pencil.js?v=2.6';

createFightSim({ dom: true }); // installs the feel layer once
installPencil(Player);
const DT = 1 / 60;
const CAM = { addShake() {}, addHitstop() {} };

/** A stage with a real player, driven the way frame_pipeline.js drives one. */
function rig(stage = 3, { enemies = [], pools = [], z } = {}) {
  resetGlobalSystems();
  combat.combo = 0;
  pencil.load(null);
  pencil.begin(0);
  pencil.slide.x = pencil.slide.y = 0;
  const player = new Player(0, 0);
  Object.assign(player, { isGrounded: true, z });
  const zombies = enemies.map(([type, x, over]) => Object.assign(new Zombie(x, 0, type, 1),
    { isGrounded: true, attackCooldown: 99, lungeRest: 99, vx: 0, z }, over));
  const stageManager = { currentStage: stage, stageTime: 0, lavaHazards: pools, laserHazards: [], exitFocusTimer: -1, isObjectiveComplete: false, isTrophyRoom: false };
  const game = { route: { active: true, mega: { mode: 'campaign' } }, creativeMode: false };
  if (z !== undefined) game.zInput = 0;
  const frame = { game, player, stageManager, groundY: 0 };
  let down = [];
  const w = { player, zombies, stageManager, game, z: zombies[0], sent: [], walls: 0 };
  /** Holds these actions (and nothing else) for some seconds of real time. */
  w.hold = (keys, seconds = DT, each) => {
    for (let t = 0; t < seconds - 1e-9; t += DT) {
      const a = input.actions;
      for (const k in a) a[k] = false;
      for (const k of keys) {
        a[k] = true;
        if (!down.includes(k) && (k === 'block' || k === 'jump' || k === 'attack' || k === 'roll')) a[`${k}Pressed`] = true;
      }
      down = keys;
      pencil.sense(DT, frame);
      if (a.blockPressed) w.walls++;
      w.sent = Object.keys(a).filter((k) => a[k]);
      const dt = DT * pencil.timeScale;
      stageManager.stageTime += dt;
      player.isCrouching = a.down && (player.isGrounded || player.isCrouching);
      const dir = (a.right ? 1 : 0) - (a.left ? 1 : 0);
      player.vx = dir * 260;
      if (!a.jump && player.vy < -150) player.vy += 900 * dt; // the real variable jump
      player.applyPhysics(dt, 0, []);
      for (const e of zombies) if (!e.isDead) e.update(dt, 0, player, [], CAM, [], zombies, []);
      pencil.step(dt, { player, zombies, stageManager });
      stepWorldPlay(dt, { player, zombies, stageManager });
      each?.(w);
    }
    return w;
  };
  w.wait = (seconds) => w.hold([], seconds);
  w.wait(DT);
  return w;
}

/** Up, over and down again to one side. */
function hoop(w, side = 'right', width = 0.3) {
  w.hold(['block', 'up'], HOLD + 0.2);
  w.hold(['block', side], width);
  for (let i = 0; i < 90 && pencil.drawing; i++) w.hold(['block', 'down']);
  return w.wait(DT);
}

test('A tap is still the wall it always was, with the direction and the jump it was pressed with', () => {
  const w = rig(3);
  w.hold(['block', 'down'], 0.05);
  assert.equal(w.walls, 0, 'it waits to see whether this is a tap');
  w.hold([]);
  assert.equal(w.walls, 1);
  assert.ok(w.sent.includes('down'), 'down + block is the anvil');
  w.wait(0.2);
  w.hold(['block'], 0.05);
  w.hold(['block', 'jump'], 0.03);
  w.hold([]);
  assert.equal(w.walls, 2);
  assert.ok(w.sent.includes('jumpPressed'), 'a jump during a tap is not lost');
  w.wait(0.2).hold(['block'], 1).hold([]);
  assert.equal(w.walls, 3, 'holding without a direction ends in a wall too');
  assert.equal(pencil.lines.length, 0);
  assert.equal(pencil.lead, LEAD.full, 'walls cost no lead');
});

test('Hold and a direction draws: the world slows, the feet stay put and the bar pays for it', () => {
  const w = rig(3);
  const x = w.player.x;
  w.hold(['block', 'right'], HOLD + 0.25);
  assert.ok(pencil.drawing);
  assert.ok(pencil.timeScale < SLOW + 0.05);
  assert.ok(Math.abs(w.player.x - x) < 20, 'the arrows aim the pencil now');
  assert.ok(pencil.lead < LEAD.full - 10);
  w.wait(0.4);
  assert.equal(pencil.lines.length, 1);
  assert.equal(pencil.timeScale, 1);
  assert.equal(w.walls, 0, 'a line is not a wall as well');
  assert.ok(w.player.y < -15 && w.player.isGrounded, 'a floor lifts whoever draws it onto it');

  pencil.lead = LEAD.full;
  w.hold(['block', 'left'], 6);
  const longest = pencil.lines.at(-1).pts;
  let len = 0;
  for (let i = 1; i < longest.length; i++) len += Math.hypot(longest[i].x - longest[i - 1].x, longest[i].y - longest[i - 1].y);
  assert.ok(len > LINE_MAX * 0.7 && len <= LINE_MAX + 15, `a full pencil draws about ${LINE_MAX} px, drew ${len | 0}`);
  assert.equal(pencil.lines.length, 2, 'and one press draws one line');
});

test('An empty pencil comes back with hits, and slowly by itself, so nobody is left without', () => {
  const w = rig(3);
  pencil.lead = 2;
  w.hold(['block', 'right'], 0.5);
  assert.equal(pencil.drawing, false);
  assert.ok(pencil.emptyFlash > 0, 'the bar says so');
  const before = pencil.lead;
  combat.combo = 4;
  w.wait(DT);
  assert.ok(pencil.lead >= before + 4 * LEAD.hit);
  w.wait(20);
  assert.equal(pencil.lead, LEAD.full);
});

test('A bridge carries the player over the lava, above where it burns', () => {
  const pool = { x: 360, y: 0, width: 160, depth3d: 220, height: 10 };
  for (const z of [undefined, 0]) {
    const w = rig(7, { pools: [pool], z });
    w.player.x = 250;
    assert.match(pencil.guide(w.player, []).text, /BRIDGE/);
    w.hold(['block', 'right'], HOLD + 0.5);
    w.wait(0.3);
    let crossed = 0;
    w.hold(['right'], 0.85, () => {
      if (Math.abs(w.player.x - pool.x) > 80) return;
      crossed++;
      assert.ok(w.player.y < getHazardBurnTopY(pool) && w.player.isGrounded, `at ${w.player.x | 0} the feet are at ${w.player.y}`);
    });
    assert.ok(crossed > 20 && w.player.x > pool.x + 80);
    assert.ok(pencil.learned.has('bridge'));
  }
});

test('Lines never shut the player in: they can be walked through, jumped through and dropped through', () => {
  const w = rig(3);
  hoop(w, 'right');
  assert.equal(pencil.lines.length, 1, 'with nobody inside it stays, as a shelter');
  assert.ok(pencil.walls.length >= 2);
  const { pts } = pencil.lines[0];
  const left = Math.min(...pts.map((p) => p.x));
  const right = Math.max(...pts.map((p) => p.x));
  const roof = Math.min(...pts.map((p) => p.y));
  for (const [keys, out] of [[['right'], () => w.player.x > right + 30], [['left'], () => w.player.x < left - 30]]) {
    Object.assign(w.player, { x: (left + right) / 2, y: 0, vy: 0, isGrounded: true });
    w.hold(keys, 1);
    assert.ok(out(), `${keys} leads out`);
  }
  Object.assign(w.player, { x: (left + right) / 2, y: 0, vy: -900, isGrounded: false });
  w.hold(['jump'], 0.3);
  assert.ok(w.player.y < roof, 'up through the roof');
  w.hold([], 1.2);
  assert.ok(Math.abs(w.player.y - roof) < 8 && w.player.isGrounded, 'which then holds');
  w.hold(['down'], 0.5);
  assert.ok(Math.abs(w.player.y - roof) < 8, 'also while down is held');
  w.player.dropTimer = 0.2; // down + jump (core.test.mjs)
  w.hold([], 0.8);
  assert.equal(w.player.y, 0, 'and down + jump lets go of it');
});

test('A line around enemies holds them on the page for two seconds; a boss shrugs it off', () => {
  const w = rig(3, { enemies: [['walker', 95], ['walker', 150], ['walker', 600]] });
  hoop(w, 'right', 0.36);
  const [a, b, far] = w.zombies;
  assert.equal(pencil.pages.length, 1);
  assert.equal(pencil.lines.length, 0, 'the line became the page');
  assert.ok(a._page && b._page && !far._page);
  assert.ok(pencil.learned.has('loop'));
  const { minX, maxX } = pencil.pages[0];
  w.player.x = 900;
  w.hold([], TRAP_TIME - 0.2, () => {
    for (const e of [a, b]) assert.ok(e.x > minX && e.x < maxX && e.stunTimer > 0);
  });
  w.wait(3);
  assert.equal(pencil.pages.length, 0);
  assert.ok(!a._page && a.x > 0 && (a.x > maxX || b.x > maxX), 'then they walk off it');

  const early = rig(3, { enemies: [['walker', 110]] });
  early.hold(['block', 'up'], HOLD + 0.2);
  early.hold(['block', 'right'], 0.3);
  for (let i = 0; i < 90 && !(pencil.stroke.tip.y > -80 && pencil.stroke.hy > 0); i++) early.hold(['block', 'down']);
  assert.ok(pencil.drawing && pencil.stroke.tip.y < -40);
  early.wait(DT);
  assert.ok(early.z._page, 'letting go a little early still closes it');

  const boss = rig(3, { enemies: [['walker', 110, { isBoss: true }]] });
  hoop(boss, 'right', 0.3);
  assert.equal(pencil.pages.length, 1);
  assert.ok(!boss.z._page && boss.z.stunTimer <= 1.2);
});

test('In 3D a page only holds who stands near the line, and a line has a width to walk on', () => {
  const w = rig(3, { enemies: [['walker', 95], ['walker', 150]], z: 0 });
  w.zombies[1].z = 400;
  hoop(w, 'right', 0.36);
  assert.ok(w.zombies[0]._page && !w.zombies[1]._page);
  const v = rig(3, { z: 0 });
  v.hold(['block', 'right'], HOLD + 0.3);
  v.wait(0.2);
  assert.ok(v.player.y < 0);
  v.player.z = 90;
  v.wait(0.3);
  assert.equal(v.player.y, 0, 'beside it is the floor');
});

test('A steep line stops acid, a lunge and walkers, until it is worn through', () => {
  const w = rig(3, { enemies: [['walker', 400]] });
  w.hold(['block', 'up'], HOLD + 0.15);
  w.wait(0.2);
  const wall = pencil.walls[0];
  assert.ok(wall && wall.height > 60 && wall.y === 0);
  const shot = { type: 'acid', x: 200, y: -32, vx: -420, vy: 0, radius: 9, damage: 10, isHostile: true };
  projectiles.projectiles.push(shot);
  for (let i = 0; i < 60 && !shot.pendingRemoval; i++) { shot.x += shot.vx * DT; w.wait(DT); }
  assert.ok(shot.pendingRemoval && shot.x > wall.x);
  assert.equal(arenaCounts.blocked, 1);
  assert.ok(pencil.learned.has('wall'));

  w.player.x = wall.x - 200;
  w.z.x = wall.x + 60;
  let held = 0;
  w.hold([], 4, () => { if (w.z.x > wall.x) held++; });
  assert.ok(held > 60, 'it holds a walker back');
  w.wait(8);
  assert.ok(pencil.walls.length === 0 && w.z.x < wall.x, 'and does not last');

  const v = rig(3, { enemies: [['walker', 190]] });
  v.hold(['block', 'up'], HOLD + 0.15);
  v.wait(0.2);
  v.player.x = -60;
  Object.assign(v.z, { attackCooldown: 0, lungeRest: 0, x: 130 });
  const hp = v.player.hp;
  v.hold([], 2, () => { if (arenaCounts.bonks) v.z.attackCooldown = 99; });
  assert.equal(arenaCounts.bonks, 1);
  assert.equal(v.player.hp, hp);
});

test('Hold and down makes a spring: the full height even with the button held, four times over', () => {
  const w = rig(18);
  let top = 0;
  let bounces = 0;
  let up = false;
  w.hold(['block', 'down'], HOLD + 1.3, () => {
    top = Math.min(top, w.player.y);
    if (w.player.vy < -900 && !up) bounces++;
    up = w.player.vy < -900;
  });
  assert.ok(top < -380 && top > -520, `up to ${top | 0}`);
  assert.equal(w.walls, 0);
  assert.ok(pencil.learned.has('spring'));
  w.hold([], 8, () => {
    if (w.player.vy < -900 && !up) bounces++;
    up = w.player.vy < -900;
  });
  assert.equal(bounces, 4);
  assert.equal(pencil.springs.length, 0);

  const air = rig(18);
  Object.assign(air.player, { y: -200, vy: 0, isGrounded: false });
  air.hold(['block', 'down'], 0.5);
  assert.ok(air.player.y < -300, 'in the air it is a jump off nothing');
  air.wait(3);
  assert.equal(air.player.y, 0, 'once');

  const foe = rig(18, { enemies: [['walker', 60]] });
  foe.hold(['block', 'down'], HOLD + 0.05);
  foe.player.x = -300;
  foe.z.x = 0;
  let high = 0;
  foe.hold([], 1, () => { high = Math.min(high, foe.z.y); });
  assert.ok(high < -120, 'enemies fly too');
});

test('A blow, a roll or an attack lifts the pencil at once, and what was drawn stays', () => {
  for (const stop of ['roll', 'attack', 'hurt', 'dead']) {
    const w = rig(3);
    w.hold(['block', 'right'], HOLD + 0.2);
    assert.ok(pencil.drawing);
    if (stop === 'hurt') w.player.isHurt = true;
    if (stop === 'dead') w.player.isDead = true;
    w.hold(['block', 'right', ...(stop === 'roll' || stop === 'attack' ? [stop] : [])]);
    assert.equal(pencil.drawing, false, stop);
    assert.equal(pencil.lines.length, stop === 'dead' ? 0 : 1);
    if (stop === 'roll' || stop === 'attack') assert.ok(w.sent.includes(`${stop}Pressed`), 'and the move goes through');
  }
});

test('The pencil keeps to its pages of the story, and leaves nothing behind', () => {
  assert.deepEqual(Object.keys(PAGES).map(Number), [3, 7, 18, 34]);
  const quiet = (w, why) => {
    w.hold(['block', 'right'], 0.5);
    assert.ok(!pencil.on && !pencil.drawing && w.walls === 1, why);
    assert.equal(pencil.guide(w.player, []), null);
    assert.equal(pencil.timeScale, 1);
  };
  quiet(rig(4), 'another stage: the block button answers at once');
  for (const [why, spoil] of [
    ['creative', (w) => { w.game.creativeMode = true; }],
    ['a side mode', (w) => { w.game.route.sideMode = true; }],
    ['boss rush', (w) => { w.game.route.mega.mode = 'boss_rush'; }],
    ['no route', (w) => { w.game.route.active = false; }],
    ['the trophy room', (w) => { w.stageManager.isTrophyRoom = true; }]
  ]) {
    const w = rig(3);
    spoil(w);
    quiet(w, why);
  }
  const w = rig(3);
  w.hold(['block', 'right'], HOLD + 0.3).wait(0.1);
  assert.equal(pencil.lines.length, 1);
  w.stageManager.stageTime = 0; // a retry
  w.wait(DT);
  assert.equal(pencil.lines.length, 0);
  assert.equal(pencil.lead, LEAD.full);
});

test('Lessons: one at a time, named for the device in hand, and remembered once drawn', () => {
  const store = {};
  const save = { getSetting: (k, d) => store[k] ?? d, setSetting: (k, v) => { store[k] = v; } };
  const w = rig(3, { enemies: [['walker', 110], ['walker', 170]] });
  pencil.load(save);
  const root = globalThis.document.documentElement;
  const prior = root.dataset;
  try {
    for (const [device, words] of [['keyboard', /HOLD E \+ ↑ → ↓/], ['gamepad', /HOLD RB \+/], ['touch', /HOLD DRAW AND SLIDE/]]) {
      root.dataset = { inputDevice: device };
      assert.match(pencil.guide(w.player, w.zombies).text, words);
    }
  } finally { root.dataset = prior; }
  const { path } = pencil.guide(w.player, w.zombies);
  assert.ok(w.zombies.every((e) => inside([...path, { x: path[0].x, y: 0 }], e.x, e.y - 25)), 'the stroke to try goes around them');
  const spitter = Object.assign(new Zombie(300, 0, 'spitter', 1), { isGrounded: true });
  assert.match(pencil.guide(w.player, [spitter]).text, /TAP .* ACID/);
  hoop(w, 'right', 0.36);
  assert.deepEqual(store.pencilLearned, ['loop']);
  assert.equal(pencil.guide(w.player, []), null);
  pencil.load(save);
  assert.ok(pencil.learned.has('loop'), 'the next visit knows');
  assert.match(rig(18).wait(1.6) && pencil.guide({ x: 0, y: 0, isGrounded: true }, []).text, /SPRING/);
});

test('Torn pages hang where only a bridge or a spring leads, and refill the pencil', () => {
  const w = rig(18);
  assert.equal(pencil.scraps.length, 2);
  const [scrap] = pencil.scraps;
  assert.ok(scrap.y < -400, 'out of reach of a jump');
  pencil.lead = 5;
  w.player.hp = 50;
  Object.assign(w.player, { x: scrap.x, y: scrap.y + 40, isGrounded: false });
  w.wait(DT);
  assert.equal(pencil.scraps.length, 1);
  assert.ok(pencil.lead > 95 && w.player.hp > 50);
});

/** The last fight: H4C3R in phase 1, with the door behind. */
function finale() {
  const w = rig(34);
  const boss = { type: 'h4c3r', phase: 1, isDead: false, isBoss: true, x: 200, y: 0, hp: 100, update() {} };
  w.zombies.push(boss);
  w.boss = boss;
  w.win = () => { boss.isDead = true; w.stageManager.isObjectiveComplete = true; w.stageManager.exitFocusTimer = 1.8; };
  return w;
}

test('The last door: H4C3R rubs it out, each phase won gives a side back, the player draws the fourth', () => {
  const w = finale();
  const d = pencil.door;
  assert.equal(d.sides, 3);
  w.wait(3);
  assert.deepEqual([d.sides, d.state], [0, 'fight']);
  for (const phase of [2, 3]) {
    w.boss.phase = phase;
    w.wait(1.5);
    assert.equal(d.sides, phase - 1);
  }
  w.wait(5);
  assert.equal(d.sides, 2, 'the third only comes with the win');
  assert.equal(pencil.guide(w.player, w.zombies), null);
  w.win();
  w.wait(3);
  assert.deepEqual([d.sides, d.state], [3, 'ask']);
  assert.match(w.stageManager.exitNote, /ONE LINE MISSING/);
  assert.match(pencil.guide(w.player, w.zombies).text, /HOLD E: DRAW THE LAST LINE/);
  assert.ok(Math.abs(d.x - w.player.x) < 220, 'the door comes to the player');
  assert.ok(w.stageManager.exitFocusTimer >= 1, 'and the way out waits');

  w.hold(['block'], 0.6);
  const half = d.last;
  assert.ok(half > 0.3 && half < 0.9);
  w.wait(1);
  assert.equal(d.last, half, 'letting go keeps what was drawn');
  w.hold(['block', 'right'], 0.8);
  assert.equal(d.state, 'open');
  assert.equal(pencil.lines.length, 0, 'the last line is drawn on the door and nowhere else');
  assert.ok(w.stageManager.exitFocusTimer > 1.5, 'time to look at it');
  const left = w.stageManager.exitFocusTimer;
  w.wait(1);
  assert.equal(w.stageManager.exitFocusTimer, left, 'from here the stage counts down by itself');
  assert.equal(w.stageManager.exitNote, null);
});

test('The last door is the way out: one leaves through the door one has drawn, and every other page has its own again', () => {
  const w = finale();
  const out = w.stageManager.exitDoor = { x: EXIT_X, y: 0, isOpen: false };
  w.wait(0.1);
  assert.equal(out.drawn, true, 'there is no other door from the start');
  w.wait(3);
  w.win();
  w.wait(3);
  w.hold(['block'], 2);
  assert.equal(pencil.door.state, 'open');
  assert.equal(out.x, pencil.door.x);
  assert.ok(Math.abs(out.x - w.player.x) < 220, 'a few steps away');
  w.stageManager.currentStage = 7;
  w.stageManager.stageTime = 0;
  w.wait(0.1);
  assert.deepEqual([out.x, out.drawn], [EXIT_X, false]);
});

test('The last door cannot be missed: left alone, the pencil draws it', () => {
  const w = finale();
  w.boss.phase = 1; // beaten in one go, before any side came back
  w.wait(0.5);
  w.win();
  let seconds = 0;
  while (pencil.door.state !== 'open' && seconds < 40) { w.wait(0.5); seconds += 0.5; }
  assert.equal(pencil.door.state, 'open');
  assert.ok(seconds > PATIENCE && seconds < PATIENCE + 12, `${seconds}s`);
});

test('Touch: a thumb sliding off the button steers, turns quickly and lets go cleanly', () => {
  const on = {};
  const btn = { addEventListener: (type, fn) => { on[type] = fn; } };
  assert.equal(installPencilTouch({ getElementById: () => btn }), true);
  assert.equal(installPencilTouch({ getElementById: () => btn }), false, 'once');
  const at = (x, y) => ({ targetTouches: [{ clientX: x, clientY: y }], preventDefault() {} });
  const none = Object.fromEntries(Object.keys(input.actions).map((k) => [k, false]));
  on.touchstart(at(100, 100));
  on.touchmove(at(106, 97));
  assert.deepEqual(pencil.steer(none), { x: 0, y: 0 }, 'a resting thumb is no direction');
  on.touchmove(at(160, 104));
  assert.deepEqual(pencil.steer(none), { x: Math.hypot(1, 0) * pencil.slide.x, y: 0 }, 'nearly level counts as level');
  for (let i = 1; i <= 8; i++) on.touchmove(at(160, 104 + i * 8));
  const turned = pencil.steer(none);
  assert.ok(turned.x === 0 && turned.y > 0.9, 'a turn takes a flick of the thumb');
  on.touchend();
  assert.deepEqual(pencil.steer({ ...none, up: true }), { x: 0, y: -1 }, 'and the arrows work again');
});

test('Everything the pencil makes can be drawn, in 2D and in 3D', () => {
  const bad = [];
  const ctx = new Proxy({ globalAlpha: 1 }, {
    get: (o, k) => o[k] ?? ((...args) => {
      if (args.some((v) => typeof v === 'number' && !Number.isFinite(v))) bad.push([k, args]);
      return { addColorStop() {} };
    }),
    set: (o, k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) bad.push([k, v]); o[k] = v; return true; }
  });
  const w = rig(3, { enemies: [['walker', 95], ['walker', 150]] });
  const show = (guide) => { drawPencilBack(ctx, 1.3, false); drawPencilFront(ctx, 1.3, guide, w.player); };
  show(pencil.guide(w.player, w.zombies));
  w.hold(['block', 'up'], HOLD + 0.1, () => show(null));
  w.wait(0.1);
  show(null);
  hoop(w, 'right', 0.36);
  show(null);
  for (const state of ['whole', 'fight', 'ask', 'open']) {
    for (const reduced of [false, true]) paintDoor(ctx, { x: 0, sides: 3, grow: 0.4, last: 0.5, state, t: 0.3 }, 2, reduced);
  }
  assert.deepEqual(bad, []);
  assert.deepEqual(pointAlong([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], 0.75), { x: 10, y: 5 });
  for (const pts of [[{ x: 0, y: 0 }, { x: 0, y: -90 }], [{ x: 0, y: -16 }, { x: 80, y: -16 }, { x: 80, y: -16 }], [{ x: 50, y: 0 }, { x: 0, y: -50 }]]) {
    const { position, color } = ribbon(pts).attributes;
    assert.ok(position.count > 20 && position.count === color.count);
    assert.ok(position.array.every(Number.isFinite));
  }
});

test('Nobody falls off a platform by using the pencil or a move with down in it (2D game loop)', async () => {
  const { createFightSim } = await import('./support/fight-sim.mjs');
  const { waves } = await import('../js/systems/waves.js?v=12.4');
  const { game, controller } = createFightSim({ dom: true });
  const { log, warn } = console;
  console.log = console.warn = () => {};
  try {
    controller.jumpToStage(4, { freshStart: true, creative: false });
    const { player, stageManager } = game;
    const slab = stageManager.platforms[0];
    const top = slab.y - slab.height;
    for (const keys of [['down'], ['down', 'block'], ['block'], ['down', 'attack'], ['down', 'weapon']]) {
      Object.assign(player, { x: slab.x, y: top - 4, vx: 0, vy: 0, isGrounded: false, hp: player.maxHp });
      for (let i = 0; i < 110; i++) {
        waves.zombies.length = 0;
        waves.spawnQueue.length = 0;
        for (const k in input.actions) input.actions[k] = false;
        if (i > 20 && i < 70) for (const k of keys) { input.actions[k] = true; if (i === 21) input.actions[`${k}Pressed`] = true; }
        game.update(1 / 60);
        if (i > 20) assert.ok(player.y <= top + 1, `${keys.join(' + ')}: frame ${i}, ${(player.y - top).toFixed(0)} px below the platform`);
      }
    }
  } finally {
    Object.assign(console, { log, warn });
  }
});
