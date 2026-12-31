// A world that plays back (3d/js/world_play.js): what the arena does to enemies,
// and what a drawn wall does to what they throw.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFightSim, resetGlobalSystems } from './support/fight-sim.mjs';
import { Zombie } from '../js/entities/zombies.js?v=11.7';
import { projectiles } from '../js/entities/projectiles.js?v=11.7';
import { applyHazardAvoidance } from '../3d/js/hazard_ai.js?v=3.2';
import { answerCounts, isStriking } from '../3d/js/fight_questions.js?v=2.0';
import { ARENA_SHARE, BONK_STUN, CHAIN_DELAY, arenaCounts, isExposed, noteBurn, stepWorldPlay, withArena } from '../3d/js/world_play.js?v=2.0';

createFightSim({ dom: true }); // installs the whole feel layer once
const CAM = { addShake() {}, addHitstop() {} };
const DT = 1 / 60;

function rig(...spots) {
  resetGlobalSystems();
  const list = spots.map(([type, x]) => Object.assign(new Zombie(x, 0, type, 1), { isGrounded: true, attackCooldown: 99, lungeRest: 99, vx: 0 }));
  const player = { x: -900, y: 0, facing: 1, isDead: false, isRolling: false, iFrames: 0, hits: [], takeDamage(n) { this.hits.push(n); }, addSuper() {} };
  const stageManager = { laserHazards: [] };
  const world = () => stepWorldPlay(DT, { player, zombies: list, stageManager });
  const step = (seconds = DT, blocks = projectiles.sketchBlocks) => {
    for (let t = 0; t < seconds - 1e-9; t += DT) {
      world();
      for (const e of list) if (!e.isDead) e.update(DT, 0, player, blocks, CAM, [], list, []);
    }
  };
  return { list, z: list[0], player, stageManager, world, step };
}
const wall = (x) => {
  const b = { x, y: 0, width: 60, height: 60, hp: 200, maxHp: 200 };
  projectiles.sketchBlocks.push(b);
  return b;
};
const beam = (over = {}) => ({ x: -60, y: -30, width: 120, timer: 0, activeDuration: 1.4, interval: 3, ...over });

test('Walls: a drawn wall stops six acid shots out of six, and the shots behind it fly on', () => {
  const { player, world } = rig(['spitter', 400]);
  player.x = 0;
  const b = wall(75);
  for (let i = 0; i < 6; i++) {
    const shot = { type: 'acid', x: 200, y: -32, vx: -420, vy: 0, radius: 9, damage: 10, isHostile: true };
    projectiles.projectiles.push(shot);
    for (let k = 0; k < 60 && !shot.pendingRemoval; k++) {
      world();
      shot.x += shot.vx * DT;
    }
    assert.ok(shot.pendingRemoval && shot.x > b.x, `shot ${i + 1} ends at the wall`);
  }
  assert.equal(arenaCounts.blocked, 6);
  assert.ok(b.hp > 0 && b.hp < 200, 'the wall wears down and holds for these');
  const clear = [{ y: -200, isHostile: true, type: 'acid' }, { y: -32, isHostile: false, type: 'acid' }, { y: -32, isHostile: true, type: 'doom_laser' }]
    .map((over) => ({ x: 75, vx: -420, vy: 0, radius: 9, ...over }));
  projectiles.projectiles.push(...clear);
  world();
  assert.ok(clear.every((p) => !p.pendingRemoval), 'over it, the player\'s own, and a boss\'s beam');
});

test('Walls: a lunge into one is a BONK, with a long stun', () => {
  const { z, player, step } = rig(['walker', 0]);
  player.x = 220;
  wall(120);
  Object.assign(z, { attackCooldown: 0, lungeRest: 0 });
  const hp = z.hp;
  for (let t = 0; t < 2 && !arenaCounts.bonks; t += DT) step();
  assert.equal(arenaCounts.bonks, 1);
  assert.ok(z.x < 90 && !isStriking(z) && z.hp < hp);
  assert.ok(z.isDead || z.stunTimer > BONK_STUN - 0.1);
  assert.equal(player.hits.length, 0, 'the player behind it is safe');
});

test('Lasers: a walking enemy waits for the beam; a knocked or lunging one is burned once per beam', () => {
  const { z, stageManager, world, step } = rig(['walker', 0]);
  stageManager.laserHazards.push(beam());
  world();
  assert.equal(arenaCounts.hits, 0, 'standing with care costs nothing');
  z._shoved = 0.5;
  assert.ok(isExposed(z));
  z.hp = z.maxHp = 400;
  world();
  world();
  assert.equal(arenaCounts.hits, 1);
  assert.equal(z.hp, 400 - 400 * ARENA_SHARE.laser);

  const w = rig(['walker', -130]);
  w.player.x = 400;
  w.stageManager.laserHazards.push(beam({ activeDuration: 99 }));
  w.step(1.5);
  assert.ok(w.z.x < -60, 'it does not stroll into a firing beam');
  assert.equal(arenaCounts.hits, 0);
  step();
});

test('Acid pools burn enemies that are knocked into them, never the spitter that made them', () => {
  const { list, world } = rig(['walker', 0], ['spitter', 5], ['walker', 10]);
  projectiles.hazards.push({ x: 0, y: 0, radius: 50, duration: 3 });
  for (const z of list) z.hp = z.maxHp = 200;
  list[0]._shoved = list[1]._shoved = 0.5;
  world();
  assert.deepEqual(list.map((z) => 200 - z.hp), [200 * ARENA_SHARE.acid, 0, 0]);
  projectiles.hazards.length = 0;
});

test('Bugs: a burst hurts the enemies around it and sets off the next bug', () => {
  const { list, player, step, world } = rig(['boom_bug', 0], ['walker', 80], ['boom_bug', 110], ['walker', 180], ['walker', 420]);
  for (const z of list) z.hp = z.maxHp = 300;
  world();
  list[0].boomBurst(null, CAM);
  assert.equal(list[1].hp, 300 - 300 * ARENA_SHARE.burst);
  assert.equal(list[3].hp, 300, 'out of reach of the first');
  assert.equal(arenaCounts.chains, 1);
  step(CHAIN_DELAY + 0.1);
  assert.ok(list[2].isDead, 'the second bug follows');
  assert.ok(list[3].hp < 300, 'and reaches further');
  assert.equal(list[4].hp, 300);
  assert.equal(player.hits.length, 0);
});

test('Bugs: a launched one bursts harder, and that is the answer to a bug', () => {
  const { list, world } = rig(['boom_bug', 0], ['walker', 80]);
  list[1].hp = list[1].maxHp = 300;
  world();
  list[0].bombBlow = true;
  list[0].boomBurst(null, CAM);
  assert.ok(list[1].isDead || list[1].hp <= 300 - 300 * ARENA_SHARE.burst);
  assert.equal(answerCounts.boom_bug, 1);
});

test('Lava: a lunge does not look where it goes; a burn takes a share of health and is credited', () => {
  const { z } = rig(['walker', 0]);
  const pool = [{ x: 60, y: 0, width: 160, height: 24 }];
  z.lungeTimer = 0.2;
  z.x = 20;
  z.facing = 1;
  applyHazardAvoidance(z, pool, -30, DT);
  assert.equal(z.x, 20, 'the pool\'s edge does not hold it');
  z.hp = z.maxHp = 200;
  z.hp -= 20; // the pool's own burn
  assert.equal(noteBurn(z, 20), 200 * ARENA_SHARE.lava);
  assert.equal(z.hp, 200 - 200 * ARENA_SHARE.lava);
  assert.equal(isStriking(z), false, 'and it ends the lunge');
  assert.equal(arenaCounts.hits, 1);
  z.hp = 0;
  z.die();
  assert.equal(arenaCounts.kills, 1);
  assert.equal(noteBurn({ isBoss: true, hp: 900, maxHp: 1000 }, 20), 20, 'bosses keep the pool\'s own burn');
});

test('Credit: only what the arena did counts for it', () => {
  const { list, world } = rig(['walker', 0], ['walker', 50]);
  world();
  list[0].takeDamage(9999, 1, 300);
  assert.equal(arenaCounts.kills, 0);
  withArena('firework', () => list[1].takeDamage(9999, 1, 300));
  assert.equal(arenaCounts.kills, 1);
  assert.throws(() => withArena('firework', () => { throw new Error('x'); }));
  const again = rig(['walker', 0]);
  again.z.takeDamage(9999, 1, 300);
  assert.equal(arenaCounts.kills, 0, 'a throw inside does not leave the credit on');
});
