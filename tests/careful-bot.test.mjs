// ============================================================================
// The careful-player bot (tests/support/careful-bot.mjs) that the fight sim's
// 'dodger' uses to measure what a careful player still gets hit by.
// ============================================================================
import test from 'node:test';
import assert from 'node:assert/strict';

import { createFightSim, tracePlayerPlan } from './support/fight-sim.mjs';
import {
  choosePlan,
  readThreats,
  simulatePlan
} from './support/careful-bot.mjs';

const sim = createFightSim({ dom: true });

const STILL = Object.freeze({ x: 0, vx: 0, h: 0, vy: 0, grounded: true, rollT: 0, inv: 0, rollCd: 0, facing: 1 });

/** A threat context with nothing in it but what the test adds. */
function scene(extra = {}) {
  return {
    groundY: 0,
    playerX: 0,
    zombies: [],
    shots: [],
    chefShots: [],
    pools: [],
    lasers: [],
    holes: [],
    lava: [],
    inLava: () => false,
    openEdgeHalfX: null,
    hasTell: () => false,
    windupLeft: () => null,
    ...extra
  };
}

const fightToward = (targetX, reach) => (t, x) => (Math.abs(targetX - x) > reach ? Math.sign(targetX - x) : 0);

test('Careful bot: its movement model follows the real player frame for frame', () => {
  const plans = {
    walk: { move: () => 1, evade: null },
    'stop and turn': { move: (t) => (t < 0.3 ? 1 : -1), evade: null },
    jump: { move: () => 0, evade: { kind: 'jump', at: 0.1, dir: 1 } },
    roll: { move: () => 1, evade: { kind: 'roll', at: 0.2, dir: -1 } }
  };
  for (const [name, plan] of Object.entries(plans)) {
    const real = tracePlayerPlan(sim, plan, { seconds: 1 });
    const model = [];
    simulatePlan(STILL, plan, [], { trace: model });
    assert.ok(real.length >= 29, `${name}: traced ${real.length} frames`);
    for (let i = 0; i < real.length; i++) {
      assert.ok(Math.abs(real[i].x - model[i].x) < 0.5, `${name} t=${real[i].t.toFixed(2)}: x ${real[i].x.toFixed(1)} vs model ${model[i].x.toFixed(1)}`);
      assert.ok(Math.abs(real[i].h - model[i].h) < 0.5, `${name} t=${real[i].t.toFixed(2)}: height ${real[i].h.toFixed(1)} vs model ${model[i].h.toFixed(1)}`);
      assert.equal(real[i].inv, model[i].inv, `${name} t=${real[i].t.toFixed(2)}: invulnerable in the game ${real[i].inv}, in the model ${model[i].inv}`);
    }
  }
});

test('Careful bot: it jumps the floor rings it cannot walk out of in time', () => {
  // The Light Sleeper's slam: three rings centred on the player, landing 0.18 s after the wind-up.
  const doorman = { type: 'light_sleeper', x: 400, y: 0, phase: 1, radius: 40, state: 'slam_windup', stateTimer: 0.5, dropXs: [0, -165, 165] };
  const threats = readThreats(scene({ zombies: [doorman] }));
  assert.equal(threats.length, 1);
  assert.ok(simulatePlan(STILL, { move: () => 0, evade: null }, threats) > 0, 'standing in the ring is a hit');
  assert.ok(simulatePlan(STILL, { move: fightToward(400, 90), evade: null }, threats) > 0, 'walking on toward the Doorman is a hit');
  assert.ok(simulatePlan(STILL, { move: () => -1, evade: null }, threats) > 0, 'the rings span too far to walk out of');
  const choice = choosePlan(STILL, threats, { targetX: 400, reach: 90 });
  assert.equal(choice.safe, true);
  assert.equal(choice.waitingFor || choice.kind, 'jump', 'it waits for the moment to jump');
  // Jumping too early or too late is a hit; the bot jumps a little before the last moment that works.
  const jumpAt = (at) => simulatePlan(STILL, { move: () => 0, evade: { kind: 'jump', at, dir: 0 } }, threats);
  assert.ok(jumpAt(0) > 0, 'a jump right away lands before the slam');
  assert.equal(jumpAt(0.35), 0);
});

test('Careful bot: a roll does not carry it safely across a hole or off the island edge', () => {
  // The roll crosses this hole inside its i-frames; the floor is still missing.
  const hole = { minX: 60, maxX: 120 };
  const threats = readThreats(scene({ holes: [hole], openEdgeHalfX: 980 }));
  const intoHole = { move: () => 1, evade: { kind: 'roll', at: 0, dir: 1 } };
  assert.ok(simulatePlan(STILL, intoHole, threats) > 0, 'rolling across the hole still drops the player in');
  assert.equal(simulatePlan(STILL, { move: () => 1, evade: { kind: 'jump', at: 0, dir: 1 } }, threats), 0, 'jumping it is fine');
  const nearEdge = { ...STILL, x: 860 };
  assert.ok(simulatePlan(nearEdge, intoHole, threats) > 0, 'rolling off the edge still drops the player into the void');
  assert.equal(simulatePlan(STILL, { move: () => -1, evade: { kind: 'roll', at: 0, dir: -1 } }, threats), 0, 'rolling away is fine');
});

test('Careful bot: a clone that spawns beside the player may run either way', () => {
  // Victim's clones run at wherever the player stands when they appear.
  const victim = { type: 'victim_boss', x: -100, y: 0, phase: 1, state: 'clone_cast', stateTimer: 0.3, attackHit: false, clones: [] };
  const threats = readThreats(scene({ zombies: [victim], playerX: 0 }));
  assert.equal(threats.filter((th) => th.label.startsWith('clone')).length, 2);
  const nearSpawn = threats.find((th) => th.label === 'clone0'); // spawns at x = -25
  const spawnT = 0.05;
  const pathAt = (x) => () => x;
  // Standing 30 px to the right of the spawn point, the clone could set off either way.
  assert.equal(nearSpawn.hit(spawnT + 0.1, 30, 0, pathAt(5)), true);
  assert.equal(nearSpawn.hit(spawnT + 0.1, -80, 0, pathAt(5)), true);
  // Well to the right, it can only come right.
  assert.equal(nearSpawn.hit(spawnT + 0.3, -150, 0, pathAt(200)), false);
  assert.equal(nearSpawn.hit(spawnT + 0.3, 100, 0, pathAt(200)), true);
  // A jump clears it.
  assert.equal(nearSpawn.hit(spawnT + 0.1, 30, 90, pathAt(5)), false);
});

test('Careful bot: it holds its swing when the lunge would carry it into a strike', () => {
  // A Hazard mercenary's caution ring lands 0.2 s from now, just ahead of the player.
  const merc = { type: 'mercenary_hazard', x: 200, y: 0, state: 'ranged_windup', stateTimer: 0.2, rollTargetX: 120 };
  const threats = readThreats(scene({ zombies: [merc] }));
  const start = { ...STILL, x: 20 };
  const choice = choosePlan(start, threats, { targetX: 200, reach: 200 });
  assert.equal(choice.kind, 'fight', 'standing its ground is safe');
  assert.equal(choice.evadeSoon, true, 'but a swing would lunge it into the ring');
  const clear = choosePlan(start, [], { targetX: 200, reach: 200 });
  assert.equal(clear.evadeSoon, false, 'with nothing coming it swings freely');
});
