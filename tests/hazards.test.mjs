// Floor hazards (lava / ichor): shared burn footprint, enemy avoidance and burn styles.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { Zombie } from '../js/entities/zombies.js?v=12.5';
import {
  checkLavaHazard,
  getHazardBurnBottomY,
  getHazardBurnTopY,
  isInHazardFootprint
} from '../3d/js/physics3d.js?v=11.3';
import {
  HAZARD_AVOID_AIRBORNE,
  HAZARD_AVOID_BLOCK,
  HAZARD_AVOID_ESCAPE,
  HAZARD_AVOID_HOLD,
  HAZARD_AVOID_HOP,
  HAZARD_AVOID_LAUNCH,
  HAZARD_AVOID_LOOKAHEAD,
  HAZARD_AVOID_NONE,
  HAZARD_CUE_MARGIN,
  HAZARD_HOLD_GAP,
  HAZARD_HOLD_MIN,
  HAZARD_HOP_COOLDOWN,
  HAZARD_HOP_MAX_VX,
  HAZARD_HOP_MIN_VX,
  HAZARD_HOP_VY,
  ICHOR_BURN_STYLE,
  LAVA_BLOCK_BURN_STYLE,
  LAVA_BURN_STYLE,
  applyHazardAvoidance,
  applyHazardDepthAvoidance,
  findHazardAhead,
  getHazardBurnStyle,
  getHazardDamage,
  getHazardEdgeProximity
} from '../3d/js/hazard_ai.js?v=4.0';

const DT = 1 / 60;
const ROOT = fileURLToPath(new URL('../', import.meta.url));

// Stage data as authored in 3d/js/campaign3d.js (checked against the source below).
const siftPools = () => [
  { x: -500, y: 0, z: 0, width: 136, height: 10, depth3d: 185, damage: 18, hazardKind: 'ichor' },
  { x: 500, y: 0, z: 0, width: 136, height: 10, depth3d: 185, damage: 18, hazardKind: 'ichor' }
];
const SIFT_PLATFORMS = [
  { x: -620, y: -165, width: 245, height: 22 },
  { x: 0, y: -280, width: 320, height: 24 },
  { x: 620, y: -165, width: 245, height: 22 },
  { x: -320, y: -155, width: 200, height: 20 } // the Ichor Ferry at its west stop
];
const stage7Pools = () => [
  { x: -360, y: 0, z: 0, width: 160, height: 10, depth3d: 220, damage: 20 },
  { x: 360, y: 0, z: 0, width: 160, height: 10, depth3d: 220, damage: 20 }
];
const STAGE7_PLATFORMS = [
  { x: -600, y: -140, width: 220, height: 24 },
  { x: 600, y: -140, width: 220, height: 24 },
  { x: -200, y: -260, width: 180, height: 24 },
  { x: 200, y: -260, width: 180, height: 24 }
];
const stage18Pools = () => [{ x: 0, y: 0, z: 0, width: 165, height: 10, depth3d: 185, damage: 20, hazardKind: 'wax' }];
const STAGE18_PLATFORMS = [
  { x: -620, y: -165, width: 245, height: 22 },
  { x: 0, y: -275, width: 310, height: 24 },
  { x: 620, y: -165, width: 245, height: 22 }
];

function makeTarget(x, y = 0) {
  return { x, y, z: 0, hp: 100, isDead: false, takeDamage() { return 0; } };
}

function edges(h) {
  return { minX: h.x - h.width / 2, maxX: h.x + h.width / 2 };
}

// One frame as both editions run it: the enemy's own update, then avoidance, then the burn check
// (cooldowns tick once per frame however many pools there are).
function stepEnemy(z, target, hazards, platforms = [], zombies = [z]) {
  const prevX = z.x;
  z.update(DT, 0, target, [], null, platforms, zombies, []);
  const code = applyHazardAvoidance(z, hazards, prevX, DT);
  let burned = false;
  let hazardDt = DT;
  for (let i = 0; i < hazards.length; i++) {
    if (checkLavaHazard(z, hazards[i], hazardDt)) burned = true;
    hazardDt = 0;
  }
  return { code, burned };
}

function makeWalker(x, type = 'walker') {
  const z = new Zombie(x, 0, type, 1);
  z.gaitScale = 1;
  return z;
}

// Runs a walker toward a target on the far side of `pool` and reports the crossing.
function runCrossing({ startX, targetX, hazards, pool, platforms = [], seconds = 12, z3d }) {
  const z = makeWalker(startX);
  if (z3d !== undefined) z.z = z3d;
  const target = makeTarget(targetX);
  const { minX, maxX } = edges(pool);
  const dir = targetX > startX ? 1 : -1;
  const farEdge = dir > 0 ? maxX : minX;
  let hops = 0;
  let burns = 0;
  let wasAirborne = false;
  let landedX = null;
  let hopVx = null;
  let vxHeldWhileAirborne = true;
  let maxFeetOverPool = -Infinity;
  for (let f = 0; f < seconds * 60; f++) {
    const { code, burned } = stepEnemy(z, target, hazards, platforms);
    if (burned) burns++;
    if (code === HAZARD_AVOID_HOP) {
      hops++;
      hopVx = z._hzHopVx;
    }
    if (code === HAZARD_AVOID_AIRBORNE && z.vx !== hopVx) vxHeldWhileAirborne = false;
    if (z.x >= minX && z.x <= maxX) maxFeetOverPool = Math.max(maxFeetOverPool, z.y);
    if (wasAirborne && z.isGrounded && hops > 0 && landedX === null) landedX = z.x;
    wasAirborne = !z.isGrounded;
  }
  return { z, target, hops, burns, landedX, hopVx, farEdge, dir, vxHeldWhileAirborne, maxFeetOverPool };
}

function assertCleanCrossing(r, label) {
  assert.equal(r.burns, 0, `${label}: the walker must cross without a burn tick`);
  assert.equal(r.z.hp, r.z.maxHp, `${label}: no hazard damage`);
  assert.equal(r.hops, 1, `${label}: exactly one hop over the pool`);
  assert.ok(r.landedX !== null, `${label}: the hop must land`);
  assert.ok((r.landedX - r.farEdge) * r.dir >= 20,
    `${label}: lands past the far edge (landed ${r.landedX.toFixed(1)}, far edge ${r.farEdge})`);
  assert.ok(Math.abs(r.hopVx) >= HAZARD_HOP_MIN_VX && Math.abs(r.hopVx) <= HAZARD_HOP_MAX_VX,
    `${label}: hop speed ${r.hopVx} stays inside the clamp`);
  assert.equal(Math.sign(r.hopVx), r.dir, `${label}: hops toward the target`);
  assert.ok(r.vxHeldWhileAirborne, `${label}: hop speed is held while airborne`);
  assert.ok(r.maxFeetOverPool < getHazardBurnTopY(siftPools()[0]),
    `${label}: feet stay above the burn band over the pool (lowest ${r.maxFeetOverPool.toFixed(1)})`);
  assert.ok(Math.abs(r.z.x - r.target.x) < 60, `${label}: still reaches its target (x ${r.z.x.toFixed(1)})`);
}

// -----------------------------------------------------------------------------
// Footprint (A2)
// -----------------------------------------------------------------------------

test('burn band: a height-10 pool burns feet at y -16 but not -17, and a creative lava block top still burns', () => {
  const pool = siftPools()[0];
  assert.equal(getHazardBurnTopY(pool), -16);
  assert.equal(getHazardBurnBottomY(pool), 30);

  const at16 = { x: -500, y: -16, z: 0, hp: 100, iFrames: 0 };
  assert.equal(checkLavaHazard(at16, pool, DT), true, 'feet at -16 are on the visible surface and burn');
  assert.equal(at16.hp, 82);
  const at17 = { x: -500, y: -17, z: 0, hp: 100, iFrames: 0 };
  assert.equal(checkLavaHazard(at17, pool, DT), false, 'feet at -17 are above the pool and must not burn');
  assert.equal(at17.hp, 100);
  const highJump = { x: -500, y: -40, z: 0, hp: 100, iFrames: 0 };
  assert.equal(checkLavaHazard(highJump, pool, DT), false, 'the old 40-unit ceiling is gone');
  assert.equal(checkLavaHazard({ x: -500, y: 30, z: 0, hp: 100 }, pool, DT), true);
  assert.equal(checkLavaHazard({ x: -500, y: 31, z: 0, hp: 100 }, pool, DT), false);

  // 2D creative block: y = its bottom, height 68, no z on the 2D player.
  const block2D = { x: 68, y: 0, z: 0, width: 68, height: 68, depth3d: 68, texKey: 'lava', damage: 20 };
  assert.equal(getHazardBurnTopY(block2D), -74);
  const onTop2D = { x: 68, y: -68, hp: 100, iFrames: 0 };
  assert.equal(checkLavaHazard(onTop2D, block2D, DT), true, 'standing on a 2D lava block top burns');
  assert.equal(onTop2D.hp, 80);
  assert.equal(checkLavaHazard({ x: 68, y: -75, hp: 100 }, block2D, DT), false);

  // Stacked 2D block (bottom at -68) does not burn a fighter walking on the floor below it.
  const stacked = { x: 68, y: -68, z: 0, width: 68, height: 68, depth3d: 68, texKey: 'lava', damage: 20 };
  assert.equal(checkLavaHazard({ x: 68, y: 0, hp: 100 }, stacked, DT), false);
  assert.equal(checkLavaHazard({ x: 68, y: -136, hp: 100 }, stacked, DT), true);

  // 3D creative block: depth from z / z3d.
  const block3D = { x: 0, y: 0, z: 40, z3d: 40, width: 68, height: 68, depth3d: 68, texKey: 'lava', isLava: true, damage: 20 };
  const onTop3D = { x: 0, y: -68, z: 40, hp: 100, iFrames: 0 };
  assert.equal(checkLavaHazard(onTop3D, block3D, DT), true, 'standing on a 3D lava block top burns');
  assert.equal(checkLavaHazard({ x: 0, y: -68, z: 75, hp: 100 }, block3D, DT), false, 'outside the block in depth');

  // Enemies keep their recoil and cooldown contract.
  const enemy = { x: -500, y: -10, z: 0, hp: 60, isZombie: true };
  assert.equal(checkLavaHazard(enemy, pool, DT), true);
  assert.equal(enemy.hp, 42);
  assert.equal(enemy.vy, -260);
  assert.equal(enemy.lavaTickCooldown, 0.45);
  assert.equal(checkLavaHazard(enemy, pool, DT), false, 'cooldown blocks the next tick');
});

test('a full-speed jump taken 8 px before the Sift pool edge clears it (it burned under the old band)', () => {
  const pool = siftPools()[0];
  const player = { x: pool.x - pool.width / 2 - 8, y: 0, z: 0, vx: 340, vy: -580, hp: 100, iFrames: 0 };
  let burned = false;
  for (let f = 0; f < 60 && !burned; f++) {
    player.vy += 1300 * DT; // player.js integrates velocity first, then position
    player.x += player.vx * DT;
    player.y += player.vy * DT;
    if (player.y >= 0) break;
    burned = checkLavaHazard(player, pool, DT);
  }
  assert.equal(burned, false);
  assert.equal(player.hp, 100);
});

test('isInHazardFootprint matches checkLavaHazard across pools and creative blocks in both editions', () => {
  const hazards = [
    siftPools()[0],
    stage7Pools()[1],
    { x: 40, y: 0, width: 165 }, // defaults: 160 wide fallback not used, 220 deep
    { x: 0, y: 0, z: 0, width: 68, height: 68, depth3d: 68, texKey: 'lava', damage: 20 },
    { x: 136, y: -68, z: 30, z3d: 30, width: 68, height: 68, depth3d: 68, texKey: 'lava', isLava: true, damage: 20 }
  ];
  let checked = 0;
  let inside = 0;
  for (const h of hazards) {
    for (let dx = -110; dx <= 110; dx += 5.5) {
      for (let y = -150; y <= 40; y += 2) {
        for (const z of [undefined, -130, -110, -92.5, -60, 0, 34, 64, 92.5, 111, 130]) {
          const fresh = { x: h.x + dx, y, hp: 100, iFrames: 0 };
          if (z !== undefined) fresh.z = z;
          const expected = isInHazardFootprint(fresh, h);
          assert.equal(checkLavaHazard(fresh, h, DT), expected,
            `hazard x=${h.x} entity (${fresh.x}, ${y}, ${z}) footprint ${expected}`);
          checked++;
          if (expected) inside++;
        }
      }
    }
  }
  assert.ok(checked > 10000 && inside > 500, `sampled ${checked} points (${inside} inside)`);
  // An explicit depth overrides the entity's own z.
  const pool = siftPools()[0];
  assert.equal(isInHazardFootprint({ x: -500, y: 0, z: 0 }, pool, 200), false);
  assert.equal(isInHazardFootprint({ x: -500, y: 0, z: 200 }, pool, 0), true);
  assert.equal(isInHazardFootprint(null, pool), false);
});

// -----------------------------------------------------------------------------
// Edge cue proximity
// -----------------------------------------------------------------------------

test('getHazardEdgeProximity is 1 at or inside the edge, falls monotonically and is 0 at the margin and beyond', () => {
  const pool = siftPools()[1]; // 432..568
  assert.equal(HAZARD_CUE_MARGIN, 90);
  assert.equal(getHazardEdgeProximity({ x: 500, y: 0 }, pool), 1, 'inside the pool');
  assert.equal(getHazardEdgeProximity({ x: 432, y: 0 }, pool), 1, 'at the edge');
  let prev = 1;
  for (let d = 0; d <= 200; d += 0.5) {
    const west = getHazardEdgeProximity({ x: 432 - d, y: 0 }, pool);
    const east = getHazardEdgeProximity({ x: 568 + d, y: 0 }, pool);
    assert.ok(west <= prev + 1e-12, `non-increasing at ${d}px (${west} after ${prev})`);
    assert.ok(Math.abs(west - east) < 1e-12, 'symmetric about the pool');
    assert.ok(west >= 0 && west <= 1);
    if (d >= HAZARD_CUE_MARGIN) assert.equal(west, 0, `0 at ${d}px`);
    else assert.ok(west > 0, `still warning at ${d}px`);
    prev = west;
  }
  assert.ok(Math.abs(getHazardEdgeProximity({ x: 432 - 45, y: 0 }, pool) - 0.5) < 1e-9, 'linear falloff');
  assert.equal(getHazardEdgeProximity({ x: 432 - 56, y: 0 }, pool, 56), 0, 'custom margin');

  // 3D: the depth edge counts too; 2D (no z) treats the fighter as in the pool's lane.
  assert.equal(getHazardEdgeProximity({ x: 500, y: 0, z: 92.5 }, pool), 1);
  assert.equal(getHazardEdgeProximity({ x: 500, y: 0, z: 92.5 + 90 }, pool), 0);
  assert.ok(getHazardEdgeProximity({ x: 500, y: 0, z: 92.5 + 30 }, pool)
    > getHazardEdgeProximity({ x: 500, y: 0, z: 92.5 + 60 }, pool));
  assert.equal(getHazardEdgeProximity({ x: 500, y: 0, z: 300 }, pool, 90, 0), 1, 'explicit depth wins');
  // High above the pool on the side platform (top -187): no warning.
  assert.equal(getHazardEdgeProximity({ x: 520, y: -187 }, pool), 0);
  assert.equal(getHazardEdgeProximity({ x: Number.NaN, y: 0 }, pool), 0);
  assert.equal(getHazardEdgeProximity(null, pool), 0);
});

// -----------------------------------------------------------------------------
// Enemy avoidance (A1)
// -----------------------------------------------------------------------------

test('Stage 27: walkers chasing a player across either ichor pool hop it and land past the far edge unburned', () => {
  const left = runCrossing({ startX: -820, targetX: -250, hazards: siftPools(), pool: siftPools()[0], platforms: SIFT_PLATFORMS });
  assertCleanCrossing(left, 'Sift west pool');
  const right = runCrossing({ startX: 820, targetX: 250, hazards: siftPools(), pool: siftPools()[1], platforms: SIFT_PLATFORMS });
  assertCleanCrossing(right, 'Sift east pool');
  // 3D lane (z = 0 sits inside the 185-deep pool).
  const lane3D = runCrossing({ startX: -820, targetX: -250, hazards: siftPools(), pool: siftPools()[0], z3d: 0 });
  assertCleanCrossing(lane3D, 'Sift west pool, 3D lane');
});

test('Stage 7 and Stage 18 lava pools are hopped the same way', () => {
  assertCleanCrossing(runCrossing({
    startX: -820, targetX: -150, hazards: stage7Pools(), pool: stage7Pools()[0], platforms: STAGE7_PLATFORMS
  }), 'Stage 7 west pool');
  assertCleanCrossing(runCrossing({
    startX: 820, targetX: 150, hazards: stage7Pools(), pool: stage7Pools()[1], platforms: STAGE7_PLATFORMS
  }), 'Stage 7 east pool');
  assertCleanCrossing(runCrossing({
    startX: -700, targetX: 300, hazards: stage18Pools(), pool: stage18Pools()[0], platforms: STAGE18_PLATFORMS
  }), 'Stage 18 portal pool');
});

test('a mixed pack crossing the Sift pool together takes no ichor damage', () => {
  const hazards = siftPools();
  const target = makeTarget(-250);
  const pack = [makeWalker(-900), makeWalker(-860, 'runner'), makeWalker(-820, 'brute'), makeWalker(-780, 'shieldbearer'), makeWalker(-740, 'crawler')];
  for (const z of pack) z.hp = z.maxHp;
  let burns = 0;
  for (let f = 0; f < 60 * 14; f++) {
    for (const z of pack) {
      if (stepEnemy(z, target, hazards, SIFT_PLATFORMS, pack).burned) burns++;
    }
  }
  assert.equal(burns, 0, 'no pack member may burn');
  for (const z of pack) {
    assert.equal(z.hp, z.maxHp, `${z.type} keeps full hp`);
    assert.ok(z.x > -432, `${z.type} got past the pool (x ${z.x.toFixed(1)})`);
  }
});

test('a walker whose target stands in the pool holds at the edge without oscillating', () => {
  const hazards = siftPools();
  const z = makeWalker(-300);
  const target = makeTarget(-480); // inside the west pool (-568..-432)
  let f = 0;
  for (; f < 60 * 4 && z.x > -416.5; f++) stepEnemy(z, target, hazards);
  assert.ok(z.x <= -416 + 0.5, `reached the brink (x ${z.x.toFixed(2)})`);
  const xs = [];
  const facings = new Set();
  const codes = new Set();
  let burns = 0;
  for (let i = 0; i < 60; i++) {
    const r = stepEnemy(z, target, hazards);
    if (r.burned) burns++;
    codes.add(r.code);
    xs.push(z.x);
    facings.add(z.facing);
  }
  assert.equal(burns, 0);
  assert.equal(z.hp, z.maxHp);
  assert.ok(Math.max(...xs) - Math.min(...xs) < 0.5, `x stable over 1 s (${Math.min(...xs)}..${Math.max(...xs)})`);
  assert.ok(Math.max(...xs) <= -432 + HAZARD_HOLD_GAP + 1e-9, 'never steps inside the hold gap');
  assert.deepEqual([...facings], [-1], 'facing never flips');
  assert.ok(codes.has(HAZARD_AVOID_HOLD) && !codes.has(HAZARD_AVOID_HOP), 'holds, never hops');
  assert.equal(z.vx, 0);
  assert.equal(z.pose, 'zombie_idle');
});

test('a walker below a player standing on the platform over the pool hops in place instead of into the ichor', () => {
  const hazards = siftPools();
  const z = makeWalker(-300);
  const target = makeTarget(-520, -187); // on Singers_Meadow_West, right above the pool
  let burns = 0;
  let launches = 0;
  let minX = Infinity;
  for (let f = 0; f < 60 * 6; f++) {
    const r = stepEnemy(z, target, hazards, SIFT_PLATFORMS);
    if (r.burned) burns++;
    if (r.code === HAZARD_AVOID_LAUNCH) launches++;
    if (f > 120) minX = Math.min(minX, z.x);
  }
  assert.equal(burns, 0, 'glitch hops toward the platform must not land in the pool');
  assert.equal(z.hp, z.maxHp);
  assert.ok(launches >= 1, 'at least one glitch hop was re-aimed');
  assert.ok(minX > -432, `stays out of the pool span (min x ${minX.toFixed(1)})`);
});

test('a pool too wide to hop is held at, and the hold latches before a hop is reconsidered', () => {
  const wide = [{ x: 0, y: 0, z: 0, width: 420, height: 10, depth3d: 220, damage: 20 }];
  const z = makeWalker(-500);
  const target = makeTarget(400);
  let burns = 0;
  let hops = 0;
  for (let f = 0; f < 60 * 6; f++) {
    const r = stepEnemy(z, target, wide);
    if (r.burned) burns++;
    if (r.code === HAZARD_AVOID_HOP) hops++;
  }
  assert.equal(hops, 0);
  assert.equal(burns, 0);
  assert.ok(Math.abs(z.x - (-210 - HAZARD_HOLD_GAP)) < 2.5, `holds at the brink (x ${z.x.toFixed(1)})`);

  // Latch: once holding (target in the pool), a target that steps past the far edge
  // does not trigger a hop until HAZARD_HOLD_MIN has elapsed.
  const pool = siftPools()[0];
  const walker = { x: -580, y: 0, vx: 110, vy: 0, facing: 1, isGrounded: true, type: 'walker', behavior: 'walker', actionPhase: 'idle' };
  const inPool = makeTarget(-500);
  assert.equal(applyHazardAvoidance(walker, [pool], -582, DT, inPool), HAZARD_AVOID_HOLD);
  assert.equal(walker.x, -582, 'the step into the hold gap is undone');
  const pastPool = makeTarget(-300);
  let t = 0;
  let code = HAZARD_AVOID_HOLD;
  while (code === HAZARD_AVOID_HOLD && t < 2) {
    walker.vx = 110;
    const prev = walker.x;
    walker.x += 110 * DT;
    code = applyHazardAvoidance(walker, [pool], prev, DT, pastPool);
    t += DT;
  }
  assert.equal(code, HAZARD_AVOID_HOP);
  assert.ok(t >= HAZARD_HOLD_MIN - 1e-9 && t <= HAZARD_HOLD_MIN + 2 * DT, `hop waited out the latch (${t.toFixed(3)} s)`);
  assert.equal(walker.vy, HAZARD_HOP_VY);
});

test('hop cooldown: a walker that just landed waits at the next edge instead of hopping again', () => {
  const pool = siftPools()[0];
  const walker = { x: -580, y: 0, vx: 110, vy: 0, facing: 1, isGrounded: true, type: 'walker', actionPhase: 'idle', _hzHopCd: 0.5 };
  const past = makeTarget(-300);
  assert.equal(applyHazardAvoidance(walker, [pool], -582, DT, past), HAZARD_AVOID_HOLD);
  assert.equal(walker._hzHopCd < 0.5, true, 'cooldown ticks');
  assert.ok(HAZARD_HOP_COOLDOWN >= 1.2);
});

test('without an explicit target, hop-or-hold follows the target the core would pick (player, or a near friendly)', () => {
  const pool = siftPools()[0]; // -568..-432
  const walker = (targets) => ({
    x: -580, y: 0, vx: 110, vy: 0, facing: 1, isGrounded: true, type: 'walker', actionPhase: 'idle', combatTargets: targets
  });
  const player = makeTarget(-300);
  assert.equal(applyHazardAvoidance(walker([player]), [pool], -582, DT), HAZARD_AVOID_HOP, 'player past the pool: hop');
  const allyInPool = Object.assign(makeTarget(-500), { isAlly: true });
  assert.equal(applyHazardAvoidance(walker([player, allyInPool]), [pool], -582, DT), HAZARD_AVOID_HOLD,
    'a near ally in the pool outranks the player: hold');
  const p2InPool = makeTarget(-500); // co-op P2 is a friendly target without isAlly
  assert.equal(applyHazardAvoidance(walker([player, p2InPool]), [pool], -582, DT), HAZARD_AVOID_HOLD,
    'a near P2 in the pool outranks the player: hold');
  const farAlly = Object.assign(makeTarget(-1000), { isAlly: true });
  assert.equal(applyHazardAvoidance(walker([player, farAlly]), [pool], -582, DT), HAZARD_AVOID_HOP,
    'a friendly beyond 340 px is ignored');
  assert.equal(applyHazardAvoidance(walker([player]), [pool], -582, DT, allyInPool), HAZARD_AVOID_HOLD,
    'an explicit target wins over the inference');
});

test('bosses, flyers, dead and disrupted (knocked back, stunned, frozen, hooked) enemies are not steered', () => {
  const pool = siftPools()[0]; // near edge -568
  const base = () => ({ x: -580, y: 0, vx: 110, vy: 0, facing: 1, isGrounded: true, type: 'walker', behavior: 'walker', actionPhase: 'idle' });
  const control = base();
  assert.equal(applyHazardAvoidance(control, [pool], -582, DT), HAZARD_AVOID_HOP, 'control walker hops');

  const cases = {
    boss: { isBoss: true },
    flyer: { isFlying: true },
    dragon: { type: 'foldwing' },
    dead: { isDead: true },
    knockedBack: { hurtTimer: 0.2 },
    stunned: { stunTimer: 1.5 },
    frozen: { isFrozen: true }, // a hard freeze; a freezeTimer slow is still steered (see below)
    hooked: { hookPullTimer: 0.2 },
    midAction: { actionPhase: 'windup' },
    windingUp: { windupTimer: 0.2 },
    airborne: { isGrounded: false, vy: -100 }
  };
  for (const [name, patch] of Object.entries(cases)) {
    const e = Object.assign(base(), patch);
    const before = JSON.stringify(e);
    const code = applyHazardAvoidance(e, [pool], -582, DT);
    assert.equal(code, HAZARD_AVOID_NONE, `${name} must not be steered`);
    assert.equal(e.x, -580, `${name}: x untouched`);
    assert.equal(e.vx, 110, `${name}: vx untouched`);
    assert.equal(e.vy, JSON.parse(before).vy, `${name}: vy untouched`);
  }

  // Real core enemies: a titan walking at the edge is left alone.
  const titan = new Zombie(-580, 0, 'titan_boss', 1);
  titan.isGrounded = true;
  titan.vx = 90;
  titan.facing = 1;
  assert.equal(applyHazardAvoidance(titan, [pool], -582, DT), HAZARD_AVOID_NONE, 'titan_boss');
  assert.equal(titan.x, -580);

  // Regression: spitters were exempt, so one backing away from the player walked into the pool.
  const behind = { ...siftPools()[0], x: -700 }; // span -768..-632, right behind the spitter
  const spitter = new Zombie(-620, 0, 'spitter', 1);
  Object.assign(spitter, { isGrounded: true, vx: -90, facing: 1 }); // faces the player, walks back
  assert.equal(applyHazardAvoidance(spitter, [behind], -617, DT), HAZARD_AVOID_HOLD,
    'a spitter backing toward a pool is held at the brink');
  assert.equal(spitter.x, -617, 'it stays where it stood, outside the pool');
});

test('the Tide Chime knockback still throws a held walker into the ichor', () => {
  const hazards = siftPools();
  const z = makeWalker(-640);
  z.hp = z.maxHp = 400;
  const target = makeTarget(-480); // in the pool, so the walker holds at the brink
  for (let f = 0; f < 60 * 3; f++) stepEnemy(z, target, hazards);
  assert.ok(Math.abs(z.x - (-568 - HAZARD_HOLD_GAP)) < 1, `held at the brink first (x ${z.x.toFixed(1)})`);
  // What triggerStageToy('app_sift_chime') does to every enemy:
  z.takeDamage(60, 1, 640, true);
  z.applyStun(2.2);
  let burns = 0;
  let steered = 0;
  let enteredPool = false;
  for (let f = 0; f < 60 * 2; f++) {
    const r = stepEnemy(z, target, hazards);
    if (r.burned) burns++;
    if (r.code !== HAZARD_AVOID_NONE) steered++;
    if (z.x > -568) enteredPool = true;
  }
  assert.equal(steered, 0, 'knocked back and stunned: never steered');
  assert.ok(enteredPool, `the knockback carried it into the pool (x ${z.x.toFixed(1)})`);
  assert.ok(burns >= 1, 'and the ichor burned it');
});

test('3D depth: a walker beside the pool in depth is not steered; one in its lane hops; depth steps into a pool are undone', () => {
  const pool = siftPools()[0]; // z span -92.5..92.5
  const walker = (z) => ({ x: -580, y: 0, z, vx: 110, vy: 0, facing: 1, isGrounded: true, type: 'walker', actionPhase: 'idle' });
  assert.equal(applyHazardAvoidance(walker(150), [pool], -582, DT), HAZARD_AVOID_NONE, 'passes beside the pool');
  assert.equal(applyHazardAvoidance(walker(-150), [pool], -582, DT), HAZARD_AVOID_NONE);
  // Regression: the walking look-ahead used a 12-unit depth pad, so a walker at z 100 (just
  // outside the 92.5 span, where nothing burns) held at the edge for good and a player standing
  // there was untouchable. Walking uses the exact span now.
  assert.equal(applyHazardAvoidance(walker(100), [pool], -582, DT), HAZARD_AVOID_NONE, 'just beside the pool in depth: walks on');
  assert.equal(applyHazardAvoidance(walker(92), [pool], -582, DT), HAZARD_AVOID_HOP, 'inside the depth span: hops');
  assert.equal(applyHazardAvoidance(walker(0), [pool], -582, DT), HAZARD_AVOID_HOP);

  assert.equal(findHazardAhead(-582, 0, 0, 1, [pool]), 0);
  assert.equal(findHazardAhead(-582, 0, 0, -1, [pool]), -1, 'behind it');
  assert.equal(findHazardAhead(-582 - HAZARD_AVOID_LOOKAHEAD, 0, 0, 1, [pool]), -1, 'beyond the look-ahead');
  assert.equal(findHazardAhead(-582, 0, -187, 1, [pool]), -1, 'on a platform above it');

  const side = { x: -500, y: 0, z: 90, vz: -40, isGrounded: true, type: 'walker' };
  assert.equal(applyHazardDepthAvoidance(side, [pool], 100), true);
  assert.equal(side.z, 100);
  assert.equal(side.vz, 0);
  const along = { x: -500, y: 0, z: 95, isGrounded: true, type: 'walker' };
  assert.equal(applyHazardDepthAvoidance(along, [pool], 110), false, 'still outside the depth span');
  const knocked = { x: -500, y: 0, z: 90, isGrounded: true, type: 'walker', hurtTimer: 0.2 };
  assert.equal(applyHazardDepthAvoidance(knocked, [pool], 100), false);
  assert.equal(knocked.z, 90);
});

// -----------------------------------------------------------------------------
// Burn feedback styles (A7)
// -----------------------------------------------------------------------------

test('getHazardBurnStyle returns frozen shared ichor / lava styles for both editions', () => {
  const sift = siftPools()[0];
  const ichor = getHazardBurnStyle(sift, 'the_sift');
  assert.equal(ichor, ICHOR_BURN_STYLE);
  assert.equal(getHazardBurnStyle(sift, 'lava_core'), ichor, 'hazardKind wins over the theme');
  assert.equal(getHazardBurnStyle({ x: 0, width: 100 }, 'the_sift'), ichor, 'an unmarked Sift pool is ichor');
  assert.ok(Object.isFrozen(ichor));
  assert.equal(ichor.isIchor, true);
  assert.equal(ichor.textColor, '#f472b6');
  assert.equal(ichor.sparkColor, '#2dd4bf');
  assert.equal(typeof ichor.burstColor, 'string');

  const lava = getHazardBurnStyle(stage7Pools()[0], 'lava_core');
  assert.equal(lava, LAVA_BURN_STYLE);
  assert.ok(Object.isFrozen(lava));
  assert.equal(lava.isIchor, false);
  assert.equal(lava.textColor, '#fb923c');
  assert.equal(lava.sparkColor, '#ff6600');
  const wax = getHazardBurnStyle(stage18Pools()[0], 'drawing_vault');
  assert.equal(wax.kind, 'wax');
  assert.match(wax.cause, /hot wax/);
  assert.equal(wax.isIchor, false);
  assert.ok(Object.isFrozen(wax));

  const block = getHazardBurnStyle({ x: 0, texKey: 'lava', damage: 20 }, 'the_sift');
  assert.equal(block, LAVA_BLOCK_BURN_STYLE, 'a lava block in the Sift is still lava');
  assert.equal(block.isIchor, false);
  assert.ok(Object.isFrozen(block));
  assert.equal(getHazardBurnStyle(null, 'the_sift'), LAVA_BURN_STYLE);

  assert.equal(getHazardDamage(sift), 18);
  assert.equal(getHazardDamage({ x: 0 }), 20);
  assert.equal(getHazardDamage(null), 20);
});

// -----------------------------------------------------------------------------
// Data and allocation guards
// -----------------------------------------------------------------------------

test('the hazard layouts these tests model match 3d/js/campaign3d.js', () => {
  const src = readFileSync(`${ROOT}3d/js/campaign3d.js`, 'utf8');
  const literal = (h) => `{ x: ${h.x}, y: ${h.y}, z: ${h.z}, width: ${h.width}, height: ${h.height}, depth3d: ${h.depth3d}, damage: ${h.damage}${h.hazardKind ? `, hazardKind: '${h.hazardKind}'` : ''} }`;
  for (const h of [...siftPools(), ...stage7Pools(), ...stage18Pools()]) {
    assert.ok(src.includes(literal(h)), `campaign3d.js must still define ${literal(h)}`);
  }
  for (const p of SIFT_PLATFORMS.slice(0, 3)) {
    assert.ok(src.includes(`{ x: ${p.x}, y: ${p.y}, width: ${p.width}, height: ${p.height},`), `Sift platform at ${p.x}`);
  }
  const stages = readFileSync(`${ROOT}js/systems/stages.js`, 'utf8');
  for (const p of STAGE7_PLATFORMS) {
    assert.ok(stages.includes(`{ x: ${p.x}, y: ${p.y}, width: ${p.width}, height: ${p.height},`), `Stage 7 platform at ${p.x}`);
  }
});

// Strips comments and string literals so the scan only sees code.
function stripCode(src) {
  let out = '';
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const n = src[i + 1];
    if (c === '/' && n === '/') {
      while (i < src.length && src[i] !== '\n') i++;
      out += '\n';
    } else if (c === '/' && n === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i++;
      out += ' ';
    } else if (c === '\'' || c === '"' || c === '`') {
      if (c === '`') out += '`';
      i++;
      while (i < src.length && src[i] !== c) {
        if (src[i] === '\\') i++;
        i++;
      }
      out += '""';
    } else {
      out += c;
    }
  }
  return out;
}

function functionBodies(code) {
  const bodies = new Map();
  const re = /function\s+([A-Za-z0-9_$]+)\s*\(/g;
  let m;
  while ((m = re.exec(code))) {
    let i = m.index + m[0].length;
    let depth = 1;
    while (i < code.length && depth > 0) {
      if (code[i] === '(') depth++;
      else if (code[i] === ')') depth--;
      i++;
    }
    while (code[i] !== '{') i++;
    const start = i;
    depth = 0;
    for (; i < code.length; i++) {
      if (code[i] === '{') depth++;
      else if (code[i] === '}' && --depth === 0) break;
    }
    bodies.set(m[1], code.slice(start + 1, i));
  }
  return bodies;
}

function allocationsIn(body) {
  const problems = [];
  const banned = [
    [/`/, 'template string'], [/=>/, 'arrow function'], [/\bnew\s/, 'new'], [/\bfunction\b/, 'nested function'],
    [/\.\.\./, 'spread'], [/for\s*\([^)]*\bof\b/, 'for...of'],
    [/\.(map|filter|find|findIndex|forEach|some|every|reduce|slice|concat|bind|push|splice|flat|flatMap|join|split)\s*\(/, 'allocating array method'],
    [/\b(Object|Array|JSON|Promise|Symbol)\s*\./, 'allocating builtin'], [/\bMath\.hypot\b/, 'Math.hypot (variadic)']
  ];
  for (const [re, label] of banned) if (re.test(body)) problems.push(label);
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c !== '{' && c !== '[') continue;
    let j = i - 1;
    while (j >= 0 && /\s/.test(body[j])) j--;
    const prev = j >= 0 ? body[j] : ';';
    if (c === '[') {
      if (!/[A-Za-z0-9_$\])]/.test(prev)) problems.push(`array literal near "${body.slice(Math.max(0, i - 20), i + 10).trim()}"`);
      else {
        let k = j;
        while (k >= 0 && /[A-Za-z0-9_$]/.test(body[k])) k--;
        const word = body.slice(k + 1, j + 1);
        if (/^(return|case|typeof|in|of|else|do)$/.test(word)) problems.push(`array literal after ${word}`);
      }
    } else {
      let k = j;
      while (k >= 0 && /[A-Za-z0-9_$]/.test(body[k])) k--;
      const word = body.slice(k + 1, j + 1);
      const blockStart = prev === ')' || prev === '{' || prev === '}' || prev === ';' || j < 0
        || /^(else|do|try|finally)$/.test(word);
      if (!blockStart) problems.push(`object literal near "${body.slice(Math.max(0, i - 20), i + 10).trim()}"`);
    }
  }
  return problems;
}

test('hazard_ai.js and the physics3d footprint helpers are allocation-free (source scan)', () => {
  // The scanner itself must catch the usual per-frame allocations.
  for (const bad of [
    'function a(x) { const s = [x]; return s; }',
    'function a(x) { return { x }; }',
    'function a(x) { g({ x: 1 }); }',
    'function a(x) { const t = `${x}`; }',
    'function a(l) { for (const v of l) g(v); }',
    'function a(l) { return l.filter(Boolean); }',
    'function a(l) { l.forEach(g); }',
    'function a(x) { return x ? [] : null; }',
    'function a(x) { g(...x); }',
    'function a(x) { return Math.hypot(x, 1); }'
  ]) {
    const bodies = functionBodies(stripCode(bad));
    assert.ok(allocationsIn(bodies.get('a')).length > 0, `scanner must flag: ${bad}`);
  }
  assert.deepEqual(allocationsIn(functionBodies(stripCode(
    'function a(h, l) { if (h) { l[0] = 1; } else { for (let i = 0; i < l.length; i++) { l[i] = l[i] + 1; } } return Math.sqrt(l[0]); }'
  )).get('a')), []);

  const hazardSrc = stripCode(readFileSync(`${ROOT}3d/js/hazard_ai.js`, 'utf8'));
  const bodies = functionBodies(hazardSrc);
  for (const name of [
    'applyHazardAvoidance', 'applyHazardDepthAvoidance', 'getHazardEdgeProximity', 'getHazardBurnStyle',
    'getHazardDamage', 'findHazardAhead', 'findHazardAt', 'clearHazardAvoidance'
  ]) {
    assert.ok(bodies.has(name), `hazard_ai.js must define ${name}`);
  }
  const problems = [];
  for (const [name, body] of bodies) {
    for (const p of allocationsIn(body)) problems.push(`hazard_ai.js ${name}: ${p}`);
  }

  const physicsBodies = functionBodies(stripCode(readFileSync(`${ROOT}3d/js/physics3d.js`, 'utf8')));
  for (const name of [
    'isInHazardFootprint', 'getHazardBurnTopY', 'getHazardBurnBottomY', 'getHazardHalfWidth',
    'getHazardHalfDepth', 'getHazardCenterZ', 'checkLavaHazard'
  ]) {
    assert.ok(physicsBodies.has(name), `physics3d.js must define ${name}`);
    for (const p of allocationsIn(physicsBodies.get(name))) problems.push(`physics3d.js ${name}: ${p}`);
  }
  assert.deepEqual(problems, []);

  // hazard_ai.js stays engine-agnostic: no Three.js import, no DOM.
  const raw = readFileSync(`${ROOT}3d/js/hazard_ai.js`, 'utf8');
  assert.doesNotMatch(raw, /from\s+['"][^'"]*three/i);
  assert.doesNotMatch(hazardSrc, /\b(document|window)\./);
});

// -----------------------------------------------------------------------------
// Review fixes: mid-air stalls, lip landings, slowed walkers, depth stalls
// -----------------------------------------------------------------------------

test('a self-launched leap over a pool keeps its speed even though the core zeroes vx mid-air', () => {
  const pool = { x: 500, y: 0, z: 0, width: 136, height: 10, depth3d: 185, damage: 18, hazardKind: 'ichor' };
  const e = new Zombie(420, 0, 'runner', 1);
  e.hp = e.maxHp = 999;
  e._hzGrounded = true;
  // Take-off frame of its own leap: clear landing predicted past the far edge (x ~ 605).
  e.isGrounded = false;
  e.leapActive = true;
  e.vy = -400;
  e.vx = 220;
  e.y = -1;
  const code = applyHazardAvoidance(e, [pool], 420, DT, null);
  assert.equal(code, HAZARD_AVOID_LAUNCH, 'an arc that passes over a pool is carried');
  let inPool = 0;
  for (let f = 0; f < 120 && !e.isGrounded; f++) {
    e.vx = 0; // what the core AI does each frame once it is "near" its target
    const prevX = e.x;
    e.vy += 950 * DT;
    e.y += e.vy * DT;
    e.x += e.vx * DT;
    if (e.y >= 0) {
      e.y = 0;
      e.vy = 0;
      e.isGrounded = true;
    }
    applyHazardAvoidance(e, [pool], prevX, DT, null);
    if (isInHazardFootprint(e, pool, 0)) inPool++;
  }
  assert.equal(inPool, 0, 'the carried leap never drops into the pool');
  assert.ok(e.x > pool.x + pool.width / 2, `it lands past the far edge (x ${e.x.toFixed(0)})`);
});

test('an enemy standing at the lip of a pool is stepped back to the minimum hop gap', () => {
  const pool = { x: 500, y: 0, z: 0, width: 136, height: 10, depth3d: 185, damage: 18 };
  const e = new Zombie(430, 0, 'stalker', 1);
  e.isGrounded = true;
  e._hzGrounded = true;
  e.facing = 1;
  e.vx = 60;
  e._hzHopCd = 5; // cannot hop right now, so it must hold
  const code = applyHazardAvoidance(e, [pool], 429, DT, { x: 500, y: 0, isDead: false });
  assert.equal(code, HAZARD_AVOID_HOLD);
  assert.ok(e.x <= 432 - 6, `held at least 6 px short of the edge (x ${e.x})`);
});

test('a slowed (frosted) walker is still steered around a pool', () => {
  const pool = { x: 500, y: 0, z: 0, width: 136, height: 10, depth3d: 185, damage: 18 };
  const z = new Zombie(640, 0, 'walker', 1);
  z.hp = z.maxHp = 9999;
  z.isGrounded = true;
  z.applyFreeze?.(6);
  assert.ok((z.freezeTimer || 0) > 0, 'the walker is slowed');
  const player = { x: 380, y: 0, hp: 100, maxHp: 100, isDead: false, iFrames: 99, takeDamage() {}, facing: 1, vx: 0, vy: 0 };
  let burns = 0;
  for (let f = 0; f < 60 * 6; f++) {
    const prevX = z.x;
    z.update(DT, 0, player, [], null, [], [z], []);
    applyHazardAvoidance(z, [pool], prevX, DT);
    if (checkLavaHazard(z, pool, DT)) burns++;
  }
  assert.equal(burns, 0, 'a 45% slow does not switch the pool avoidance off');
});

test('3D: an enemy straight behind a pool in depth walks around it instead of stalling', () => {
  // Zombie gaits are random, so run it several times (a per-frame nudge passed some runs).
  for (let run = 0; run < 5; run++) runDepthDetour();
});

function runDepthDetour() {
  const pool = { x: -360, y: 0, z: 0, width: 160, height: 10, depth3d: 220, damage: 20 };
  const z = new Zombie(-360, 0, 'walker', 1);
  z.isGrounded = true;
  z.z = 200;
  z.hp = z.maxHp = 9999;
  const player = { x: -360, y: 0, z: -220, hp: 100, maxHp: 100, isDead: false, iFrames: 99, takeDamage() {}, facing: 1, vx: 0, vy: 0 };
  let burns = 0;
  for (let f = 0; f < 60 * 20; f++) {
    const prevX = z.x;
    z.update(DT, 0, player, [], null, [], [z], []);
    applyHazardAvoidance(z, [pool], prevX, DT);
    const vz = Math.max(-95, Math.min(95, (player.z - z.z) * 1.8)); // game3d depth steering
    const prevZ = z.z;
    z.z += vz * DT;
    applyHazardDepthAvoidance(z, [pool], prevZ, DT);
    if (checkLavaHazard(z, pool, DT)) burns++;
  }
  assert.equal(burns, 0);
  assert.ok(Math.abs(z.z - player.z) < 30, `it reaches the player's lane (z ${z.z.toFixed(0)})`);
}


// -----------------------------------------------------------------------------
// Review regressions (pool pathing)
// -----------------------------------------------------------------------------

test('3D: a player standing just beside a pool in depth is reachable (regression: walkers waited 84 px away forever)', () => {
  const pool = siftPools()[1]; // x 432..568, z span +/-92.5
  const z = makeWalker(800);
  z.z = 100;
  const player = { ...makeTarget(500), z: 100 };
  let burns = 0;
  let reachedAt = null;
  for (let f = 0; f < 60 * 8; f++) {
    if (stepEnemy(z, player, [pool]).burned) burns++;
    if (reachedAt === null && Math.abs(z.x - player.x) < 60) reachedAt = f / 60;
  }
  assert.equal(burns, 0, 'walking along the pool side in depth never burns');
  assert.ok(reachedAt !== null && reachedAt < 5, `the walker reaches the player (${reachedAt ?? 'never'} s)`);
});

test('a runner or stalker leaping from the waiting spot clears the pool or lands short, never burning on takeoff (regression)', () => {
  const pool = siftPools()[1]; // near edge 432
  for (const type of ['runner', 'stalker']) {
    for (const wave of [1, 6, 12]) {
      for (const startX of [416, 420, 426]) {
        for (const targetX of [580, 590, 600]) {
          const z = new Zombie(startX, 0, type, wave);
          z.gaitScale = 1;
          z._hzGrounded = true;
          z._hzHopCd = 0.5; // its own hop is cooling down, so only the core leap can carry it
          z._hzHoldT = 0.2;
          z.attackCooldown = 0;
          z.facing = 1;
          const target = makeTarget(targetX);
          let burns = 0;
          for (let f = 0; f < 120; f++) if (stepEnemy(z, target, [pool]).burned) burns++;
          assert.equal(burns, 0, `${type} wave ${wave} from ${startX} toward ${targetX}: no Ichor on takeoff`);
        }
      }
    }
  }
});

test('a crowd push on a windup frame, or mid-air, never carries an enemy into a pool (regression)', () => {
  const pool = siftPools()[1]; // near edge 432 from the left; 568 from the right
  // Windup frame: a walker 6 px from the edge with a brute overlapping it.
  const a = new Zombie(574, 0, 'walker', 1);
  const b = new Zombie(584, 0, 'brute', 1);
  for (const e of [a, b]) { e.gaitScale = 1; e.facing = 1; }
  a.attackCooldown = 0;
  b.attackCooldown = 5;
  const target = makeTarget(610);
  const crowd = [a, b];
  let burns = 0;
  let blocked = 0;
  for (let f = 0; f < 60; f++) {
    for (const e of [b, a]) {
      const r = stepEnemy(e, target, [pool], [], crowd);
      if (e === a && r.burned) burns++;
      if (e === a && r.code === HAZARD_AVOID_BLOCK) blocked++;
    }
  }
  assert.equal(burns, 0, 'the walker winding up at the brink is not shoved in');
  assert.ok(blocked >= 1, 'the shove was caught');

  // Mid-air: the core rewrites vx every frame; a drift over the pool is undone.
  const flyer = { x: 420, y: -20, z: 0, vx: 0, vy: 100, facing: 1, isGrounded: false, _hzGrounded: false, type: 'runner' };
  flyer.x = 436; // drifted 16 px over the near edge this frame
  assert.equal(applyHazardAvoidance(flyer, [pool], 420, DT), HAZARD_AVOID_BLOCK);
  assert.equal(flyer.x, 420, 'put back where it was');
  // Knockback still throws it in (stage toys and hits keep their bite).
  const thrown = { x: 436, y: -20, z: 0, vx: 600, vy: 100, isGrounded: false, type: 'walker', hurtTimer: 0.2 };
  assert.equal(applyHazardAvoidance(thrown, [pool], 420, DT), HAZARD_AVOID_NONE);
  assert.equal(thrown.x, 436);
});

test('an enemy knocked into a pool walks out at the nearer edge instead of across it (regression: 3 burns, dead)', () => {
  const pool = siftPools()[1]; // 432..568
  for (const [type, startX, side] of [['walker', 440, -1], ['brute', 440, -1], ['walker', 560, 1]]) {
    const z = makeWalker(startX, type);
    const target = makeTarget(900);
    let burns = 0;
    let firstOut = null;
    for (let f = 0; f < 60 * 3 && !z.isDead; f++) {
      if (stepEnemy(z, target, [pool]).burned) burns++;
      if (firstOut === null && (z.x < 432 || z.x > 568)) firstOut = z.x;
    }
    assert.ok(burns <= 1, `${type} from ${startX}: at most one burn (${burns})`);
    assert.equal(z.isDead, false, `${type} from ${startX} survives`);
    assert.equal(Math.sign(firstOut - 500), side, `${type} from ${startX} leaves by the nearer edge (${firstOut?.toFixed(0)})`);
  }
  const standing = { x: 450, y: 0, z: 0, vx: 90, vy: 0, facing: 1, isGrounded: true, type: 'walker', speed: 90 };
  assert.equal(applyHazardAvoidance(standing, [pool], 448, DT), HAZARD_AVOID_ESCAPE);
  assert.ok(standing.x < 448 && standing.facing === -1, 'steps back toward the near edge');
});

test('3D detour goes around on the target side and at the slowed walking pace (regression)', () => {
  const pool = { x: -360, y: 0, z: 0, width: 160, height: 10, depth3d: 220, damage: 20 }; // x -440..-280
  // Enemy behind the pool near its left end; target across in depth but clear to the right.
  const e = { x: -420, y: 0, z: 0, vz: 0, isGrounded: true, type: 'walker', speed: 100,
    combatTargets: [{ x: -200, y: 0, z: -220, isDead: false }] };
  assert.equal(applyHazardDepthAvoidance(e, [pool], 130), true);
  assert.ok(e._hzDetourX > -280, `detours to the target's (right) side (${e._hzDetourX})`);
  // Slowed (freezeTimer): the detour walks at 45%.
  e.freezeTimer = 1;
  const fromX = e.x;
  applyHazardAvoidance(e, [pool], fromX, DT);
  assert.ok(Math.abs((e.x - fromX) - 100 * 0.45 * DT) < 1e-6, `slowed detour step ${(e.x - fromX).toFixed(3)}`);
});
