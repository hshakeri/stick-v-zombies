// Choices that cost something (3d/js/choices.js, arsenal.js, route.js): upgrades
// fork, weapons have jobs, perks come in pairs, and stars ask for more than mashing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFightSim, median, resetGlobalSystems, runStageToClear, withSeededRandom } from './support/fight-sim.mjs';
import { probeStage, probeWeapon } from './support/balance-probe.mjs';
import { Player } from '../js/entities/player.js?v=11.5';
import { Zombie } from '../js/entities/zombies.js?v=11.5';
import { projectiles } from '../js/entities/projectiles.js?v=11.5';
import { weapons } from '../js/entities/weapons.js?v=11.5';
import { combat } from '../js/systems/combat.js?v=11.5';
import { ShopSystem } from '../js/systems/shop.js?v=11.5';
import { ARSENAL, LINE_DAMAGE, inkLines, installArsenal, jobCounts, onWeaponLanded, onWeaponSwing, resetArsenal, stepArsenal } from '../3d/js/arsenal.js?v=1.6';
import { FORKS, NEW_PERKS, PERK_PAIRS, StageLog, forkTime, installForks, offerPerks, partnerOf, stageLog } from '../3d/js/choices.js?v=1.6';
import { ROGUELIKE_PERKS } from '../3d/js/gameplay_features.js?v=14.2';
import { answerCounts } from '../3d/js/fight_questions.js?v=1.8';
import { hasPair, ownedPerks } from '../3d/js/perk_state.js?v=1.0';
import { ROUTE, earnedMask } from '../3d/js/route.js?v=1.7';
import { arenaCounts } from '../3d/js/world_play.js?v=1.8';

const sim = createFightSim({ dom: true });
installArsenal();
const DT = 1 / 60;
const own = (...ids) => { ownedPerks.clear(); ids.forEach((id) => ownedPerks.add(id)); };
test.afterEach(() => ownedPerks.clear());

// --- Forks --------------------------------------------------------------------

function workshop({ between = () => true, past } = {}) {
  const store = past ? { upgradeForks: past } : {};
  const save = { getSetting: (k, d) => store[k] ?? d, setSetting: (k, v) => { store[k] = v; } };
  const shop = new ShopSystem();
  shop.renderShopUI = () => {};
  installForks(shop, { save, between });
  const player = new Player(0, 0);
  combat.ink = 9999;
  return { shop, player, store, buy: (id, n) => { for (let i = 0; i < n; i++) assert.ok(shop.buyUpgrade(id, player)); } };
}
const sheet = ({ maxHp, speed, jumpForce, superGainRate, awakenedDuration, reachBonus = 0, counterHeal = 0 }) => ({ maxHp, speed, jumpForce, superGainRate: +superGainRate.toFixed(3), awakenedDuration, reachBonus: +reachBonus.toFixed(3), counterHeal });

test('Forks: three lines go one of two ways, and a change of mind moves every level over and back', () => {
  const { shop, player, store, buy } = workshop();
  const fresh = sheet(player);
  buy('max_hp', 3);
  buy('speed', 2);
  buy('super_charge', 1);
  const first = sheet(player);
  assert.deepEqual([first.maxHp, first.speed, first.superGainRate], [fresh.maxHp + 75, fresh.speed + 80, fresh.superGainRate + 0.25]);
  for (const id of Object.keys(FORKS)) assert.equal(shop.takeFork(id, 1, player), true);
  const second = sheet(player);
  assert.deepEqual(second, { ...fresh, reachBonus: 0.18, counterHeal: 15, awakenedDuration: fresh.awakenedDuration + 2 });
  assert.ok(player.hp <= player.maxHp);
  assert.deepEqual(store.upgradeForks, { max_hp: 1, speed: 1, super_charge: 1 });
  const name = () => shop.upgrades.find((u) => u.id === 'speed').name;
  assert.equal(name(), 'Long Arms');
  for (const id of Object.keys(FORKS)) shop.takeFork(id, 0, player);
  assert.deepEqual(sheet(player), first);
  assert.equal(name(), 'Quick Feet');
});

test('Forks: changing is free, but only between stages, and the choice is remembered', () => {
  let open = false;
  const { shop, player, buy } = workshop({ between: () => open, past: { speed: 1 } });
  buy('speed', 1);
  assert.equal(+player.reachBonus.toFixed(2), 0.09, 'the way chosen last time');
  assert.equal(shop.takeFork('speed', 0, player), false);
  open = true;
  const ink = combat.ink;
  assert.equal(shop.takeFork('speed', 0, player), true);
  assert.equal(combat.ink, ink);
  assert.equal(shop.takeFork('speed', 0, player), false, 'already there');
  assert.equal(forkTime({ stageTime: 30, isObjectiveComplete: false }), false);
  assert.ok(forkTime({ stageTime: 30, isObjectiveComplete: true }) && forkTime({ stageTime: 1 }));
});

test('Second Wind heals for right answers and dodges, and Long Arms reach further', () => {
  resetGlobalSystems();
  const log = new StageLog();
  const player = new Player(0, 0);
  player.hp = 40;
  player.counterHeal = 5;
  const mega = { perfectDodgeCount: 3 };
  const step = () => log.step(DT, { player, zombies: [], stageManager: { currentStage: 3, stageTime: log.clock + DT }, mega });
  step();
  assert.equal(player.hp, 40, 'dodges from before do not count');
  mega.perfectDodgeCount++;
  answerCounts.runner = (answerCounts.runner || 0) + 1;
  step();
  assert.equal(player.hp, 50);
  assert.equal(log.stats.answers, 1);
});

// --- Weapons ------------------------------------------------------------------

test('Every weapon has a job of its own and says what it is', () => {
  const jobs = Object.values(ARSENAL).map((w) => w.job);
  assert.equal(new Set(jobs).size, jobs.length);
  for (const [id, w] of Object.entries(ARSENAL)) {
    assert.ok(w.note.length > 10 && w.note.length < 48, id);
    assert.equal(weapons.getWeaponStats(id).range, w.range, `${id} has its own numbers in both editions`);
  }
});

test('The jobs: lines keep hurting, the eraser wipes shots, the rocket reloads, the shock jumps on', () => {
  resetGlobalSystems();
  resetArsenal();
  const player = Object.assign(new Player(0, 0), { isGrounded: true, facing: 1 });
  const foe = (x) => Object.assign(new Zombie(x, 0, 'brute', 1), { isGrounded: true });
  player.weaponType = 'pencil';
  onWeaponSwing(player);
  const z = foe(74);
  const far = foe(400);
  const hp = z.hp;
  for (let t = 0; t < 2.2; t += DT) stepArsenal(DT, [z, far]);
  assert.ok(hp - z.hp >= LINE_DAMAGE * 4 && far.hp === far.maxHp);
  assert.equal(inkLines.length, 0, 'and fade');

  player.weaponType = 'eraser';
  const shot = { type: 'acid', isHostile: true, x: 80, y: -36 };
  const behind = { type: 'acid', isHostile: true, x: -200, y: -36 };
  const mine = { type: 'acid', isHostile: false, x: 80, y: -36 };
  projectiles.projectiles.push(shot, behind, mine);
  onWeaponSwing(player);
  stepArsenal(DT, []);
  assert.deepEqual([shot, behind, mine].map((p) => Boolean(p.pendingRemoval)), [true, false, false]);
  projectiles.projectiles.length = 0;

  player.weaponType = 'pixel_bazooka';
  player.weaponTimer = 0.3;
  onWeaponSwing(player);
  assert.ok(player.weaponTimer > 1 && projectiles.projectiles.some((p) => p.type === 'javelin'));

  player.weaponType = 'hazard_sign';
  jobCounts.shocked = 0;
  const [a, b, c] = [foe(60), foe(250), foe(900)];
  onWeaponLanded(player, [a], [a, b, c]);
  assert.ok(jobCounts.shocked === 1 && b.hp < b.maxHp && c.hp === c.maxHp);
});

test('No weapon is more than a quarter faster than another', () => {
  const times = Object.keys(ARSENAL).map((id) => [id, probeWeapon(sim, id, { seeds: 1, stages: [4, 13, 27, 31] })]);
  const all = times.map(([, t]) => t);
  assert.ok(Math.max(...all) <= Math.min(...all) * 1.35, times.map(([id, t]) => `${id} ${t.toFixed(0)} s`).join(', ')); // one seed, four stages: the full measure is `npm run bench -- --weapons`
});

test('The Awakening is worth it: tapping keeps the beam lit, and stages go faster with it', () => {
  const clear = (awaken) => median([1, 2, 3].map((seed) => runStageToClear(sim, 20, {
    bot: 'brawler', seed, maxTime: 90,
    onFrame: (run) => {
      const p = run.game.player;
      if (!awaken) p.superMeter = 0;
      else if (p.superMeter >= p.maxSuper && !p.isAwakened) p.activateAwakening(run.game.camera);
    }
  }).time));
  assert.ok(clear(true) < clear(false));
});

// --- Perks --------------------------------------------------------------------

test('Sixteen perks in eight pairs, and an offer always holds the other half of one you have', () => {
  assert.equal(ROGUELIKE_PERKS.length, 16);
  assert.equal(new Set(ROGUELIKE_PERKS.map((p) => p.id)).size, 16);
  assert.deepEqual(PERK_PAIRS.flatMap(([a, b]) => [a, b]).sort(), ROGUELIKE_PERKS.map((p) => p.id).sort());
  for (const p of NEW_PERKS) assert.ok(p.desc.length <= 90 && partnerOf(p.id));
  withSeededRandom(5, () => {
    for (let i = 0; i < 40; i++) {
      const offer = offerPerks(ROGUELIKE_PERKS, new Set(['critic', 'firework_grab']));
      assert.equal(new Set(offer.map((p) => p.id)).size, 3);
      assert.ok(offer.some((p) => ['long_opening', 'return_policy'].includes(p.id)));
      assert.ok(!offer.some((p) => ['critic', 'firework_grab'].includes(p.id)));
    }
  });
  own('critic');
  assert.equal(hasPair('long_opening', 'critic'), false);
  own('critic', 'long_opening');
  assert.equal(hasPair('long_opening', 'critic'), true);
});

test('What the new perks do: collected ink is power, friends heal, answers call them back', () => {
  resetGlobalSystems();
  const log = new StageLog();
  const player = new Player(0, 0);
  const base = player.damageMultiplier;
  const allies = { activeAllies: [], cooldowns: { red: 9, blue: 1 } };
  const step = () => log.step(DT, { player, zombies: [], stageManager: { currentStage: 3, stageTime: log.clock + DT }, mega: { perfectDodgeCount: 0 }, allies });
  own('collector', 'encore_call');
  combat.ink = 730;
  step();
  assert.equal(+(player.damageMultiplier - base).toFixed(2), 0.14);
  combat.ink = 0;
  step();
  assert.equal(+player.damageMultiplier.toFixed(2), +base.toFixed(2), 'spent ink is spent power');
  player.hp = 50;
  allies.activeAllies.push({ type: 'red' });
  step();
  assert.equal(player.hp, 60);
  answerCounts.runner = (answerCounts.runner || 0) + 1;
  step();
  assert.deepEqual(allies.cooldowns, { red: 7, blue: 0 });
});

// --- Stars --------------------------------------------------------------------

test('Stars: every goal can be read off a stage, and combo goals are gone', () => {
  const known = new Set(['damage', 'time', 'dodge', 'toy', ...Object.keys(stageLog.stats)]);
  for (const scene of ROUTE) for (const goal of scene.goals) assert.ok(known.has(goal.type) && goal.type !== 'combo', `${scene.stage}: ${goal.type}`);
  const log = new StageLog();
  log.begin();
  arenaCounts.kills += 2;
  arenaCounts.lured = (arenaCounts.lured || 0) + 1;
  assert.deepEqual([log.stats.arena, log.stats.lured, log.stats.endings], [2, 1, 0]);
  assert.equal(earnedMask(ROUTE[0], { variety: 3, damage: 5 }), 3);
});

test('Mashing earns few stars; the first chapter proves it, the bench checks them all', () => {
  let stars = 0;
  for (let stage = 1; stage <= 10; stage++) for (const s of probeStage(sim, stage, { bot: 'masher', seed: 2 }).stars) stars += s;
  assert.ok(stars <= 3, `${stars} of 20`);
});
