// Bosses in three acts (3d/js/boss_acts.js): no act can be skipped, big attacks
// leave an opening, the arena joins in and can be turned on the boss, and the
// last blow is the player's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFightSim, median, resetGlobalSystems, runStageToClear, unreadableHits } from './support/fight-sim.mjs';
import { combat } from '../js/systems/combat.js?v=12.3';
import { waves } from '../js/systems/waves.js?v=12.3';
import { BOSS_REGISTRY } from '../3d/js/boss_registry.js?v=2.4';
import { SCENES } from '../3d/js/story.js?v=2.2';
import { speakerKey } from '../3d/js/story_cast.js?v=2.2';
import { withStrike } from '../3d/js/fight_questions.js?v=2.6';
import { arenaCounts } from '../3d/js/world_play.js?v=2.6';
import { ACTS, BREAK_TIME, HEAT, LAST_BREATH, OPEN_BONUS, STRIKE_DAMAGE, STRIKE_RADIUS, STRIKE_WARNING, bossActs } from '../3d/js/boss_acts.js?v=2.4';
import { DROP_KINDS, drawBossSign, drawDrops, syncBossBar } from '../3d/js/boss_acts_art.js?v=2.4';

const sim = createFightSim({ dom: true });
const DT = 1 / 60;

/** A boss of the simplest kind, stepped the way the game steps it. */
function rig(type = 'dark_lord', { mode = 'campaign', squad = 0, z } = {}) {
  resetGlobalSystems();
  combat.ink = 0;
  bossActs.reset();
  bossActs.stage = 0;
  const make = (t, x) => ({
    type: t, isBoss: true, x, y: 0, z, vx: 0, vy: 0, maxHp: 1000, hp: 1000, radius: 30, height: 80, state: 'idle', stateTimer: 0, actionCooldown: 1, updates: 0, deaths: 0,
    update() { this.updates++; },
    takeDamage(n) { this.hp -= n; if (this.hp <= 0) this.die(); return n; },
    die() { if (!this.isDead) { this.isDead = true; this.deaths++; } }
  });
  const list = squad ? ['mercenary_agent', 'mercenary_ballista', 'mercenary_primal', 'mercenary_hazard'].map((t, i) => make(t, 300 + i * 90)) : [make(type, 300)];
  const player = { x: -400, y: 0, z, vx: 0, hp: 100, hits: [], supers: 0, activeMove: null, weaponTimer: 0, takeDamage(n) { this.hits.push(n); }, addSuper(n) { this.supers += n; } };
  const stageManager = { currentStage: 10, stageTime: 0 };
  const w = { boss: list[0], list, player };
  w.step = (seconds = DT, each) => {
    for (let t = 0; t < seconds - 1e-9; t += DT) {
      stageManager.stageTime += DT;
      for (const b of list) if (!b.isDead) b.update(DT, 0, player);
      bossActs.step(DT, { player, zombies: list.filter((b) => !b.isDead), stageManager, groundY: 0, mega: { mode } });
      each?.(w);
    }
    return w;
  };
  return w.step();
}
const acts = (w) => w.boss._acts;

test('Every boss of the game has its acts, a thing the arena drops and a last blow', () => {
  for (const row of BOSS_REGISTRY) {
    if (row.type === 'mercenary_squad') continue;
    const cfg = ACTS[row.type];
    assert.ok(cfg, row.type);
    assert.ok(DROP_KINDS.includes(cfg.drop) && ['chase', 'row', 'sweep', 'pincer'].includes(cfg.pattern) && cfg.last.length === 2, row.type);
    if (cfg.squad) continue;
    assert.ok(cfg.floors[0] > cfg.floors[1] && cfg.floors[1] > 0.15);
    const who = speakerKey(row.type);
    assert.ok(SCENES[`boss_${who}_last`] || SCENES[`boss_${who}_root`], `${who} says something for the last act`);
  }
});

test('No burst skips an act: health stops at each one, and the boss takes nothing in between', () => {
  const w = rig();
  const { boss } = w;
  const full = boss.maxHp;
  assert.equal(full, Math.round(1000 * ACTS.dark_lord.hp));
  boss.takeDamage(99999, 1, 10);
  assert.deepEqual([acts(w).act, boss.hp], [2, Math.ceil(full * ACTS.dark_lord.floors[0]) - 1]);
  boss.takeDamage(99999, 1, 10);
  assert.equal(acts(w).act, 2, 'the break protects it');
  w.step(BREAK_TIME + 0.1);
  boss.takeDamage(99999, 1, 10);
  assert.equal(acts(w).act, 3);
  w.step(BREAK_TIME + 0.1);
  boss.takeDamage(99999, 1, 10);
  assert.ok(!boss.isDead && boss.hp === 1, 'and the end is the player\'s to give');
  boss.takeDamage(1, 1, 10);
  assert.equal(boss.deaths, 1);

  const sneaky = rig();
  sneaky.boss.hp = 10; // hurt by something that skips takeDamage
  sneaky.step();
  assert.equal(acts(sneaky).act, 2);
  assert.ok(sneaky.boss.hp > 900);
});

test('Outside the campaign a boss keeps the health its class gives it', () => {
  assert.equal(rig('titan_boss', { mode: 'boss_rush' }).boss.maxHp, 1000);
});

test('A big attack leaves the boss dizzy: it stops, and blows count for more; a quick jab does not', () => {
  const w = rig();
  const { boss } = w;
  w.step(1.5);
  boss.state = 'doom_laser';
  w.step(0.2);
  boss.state = 'idle';
  w.step();
  assert.equal(acts(w).open, 0, 'too short to tire anyone');
  boss.state = 'doom_laser';
  w.step(0.9);
  boss.state = 'idle';
  w.step();
  assert.ok(acts(w).open > 1.4);
  assert.equal(bossActs.prompt().last, false);
  const { updates, hp } = boss;
  w.step(0.5);
  assert.equal(boss.updates, updates, 'it does nothing meanwhile');
  boss.takeDamage(10, 1, 10);
  assert.equal(boss.hp, hp - 10 * OPEN_BONUS);
  w.step(2);
  assert.ok(boss.updates > updates && acts(w).open <= 0);
  boss.state = 'doom_laser';
  w.step(0.9);
  boss.state = 'idle';
  w.step();
  assert.ok(acts(w).open <= 0, 'openings are spaced');
});

test('From act two things drop where the player stands, after a warning, and hurt whoever is under them', () => {
  const w = rig('titan_boss');
  w.step(8);
  assert.equal(bossActs.strikes.length, 0, 'act one is the boss alone');
  w.boss.takeDamage(99999, 1, 10);
  let seen = null;
  w.step(8, () => { if (!seen && bossActs.strikes.length) seen = { ...bossActs.strikes[0], at: w.player.x }; });
  assert.ok(seen && Math.abs(seen.x - seen.at) < 5 && seen.t > STRIKE_WARNING - 0.05);
  assert.ok(w.player.hits.length >= 1 && w.player.hits.every((n) => n === STRIKE_DAMAGE), 'standing still');
  assert.equal(w.player._bossHeat, HEAT[1]);

  const dodger = rig('titan_boss');
  dodger.boss.takeDamage(99999, 1, 10);
  dodger.step(20, () => {
    const s = bossActs.strikes.find((x) => !x.landed && Math.abs(x.x - dodger.player.x) < STRIKE_RADIUS + 20);
    if (s) dodger.player.x += (dodger.player.x >= s.x ? 1 : -1) * 340 * DT;
  });
  assert.equal(dodger.player.hits.length, 0, 'walking away from the ring is enough');
});

test('Walked under its own arena, the boss gets hurt and dizzy', () => {
  const w = rig('titan_boss');
  w.boss.takeDamage(99999, 1, 10);
  w.boss.x = w.player.x + 20;
  const hp = w.boss.hp;
  arenaCounts.lured = 0;
  w.step(8, () => { w.player.x = w.boss.x - 20; });
  assert.ok(arenaCounts.lured >= 1 && w.boss.hp < hp);
  assert.equal(acts(w).act, 2);
});

test('The last blow: anything ends it, the one that suits it pays, and waiting ends it too', () => {
  const end = (strike) => {
    const w = rig('giant_cat');
    for (let i = 0; i < 3; i++) { w.boss.takeDamage(99999, 1, 10); w.step(BREAK_TIME + 0.1); }
    assert.ok(acts(w).last > 0 && bossActs.prompt().last && /TUCK/.test(bossActs.prompt().text));
    strike(w);
    return w;
  };
  const jab = end((w) => withStrike(w.player, 'combo_1', false, () => w.boss.takeDamage(5, 1, 10)));
  assert.deepEqual([jab.boss.deaths, combat.ink], [1, 0]);
  const grab = end((w) => withStrike(w.player, 'grab', true, () => w.boss.takeDamage(5, 1, 10)));
  assert.equal(grab.boss.deaths, 1);
  assert.ok(combat.ink >= 50 && grab.player.supers > 0);
  const wait = end((w) => w.step(LAST_BREATH + 0.2));
  assert.equal(wait.boss.deaths, 1, 'nobody can get stuck here');
});

test('The guards of the Box: one falling starts the second act, the last one standing has the last breath', () => {
  const w = rig(null, { squad: 4 });
  assert.equal(bossActs.act, 1);
  w.list[0].takeDamage(99999, 1, 10);
  assert.ok(w.list[0].isDead);
  w.step();
  assert.equal(bossActs.act, 2);
  w.list[1].takeDamage(99999, 1, 10);
  w.list[2].takeDamage(99999, 1, 10);
  w.step();
  assert.equal(bossActs.act, 3);
  w.list[3].takeDamage(99999, 1, 10);
  assert.ok(!w.list[3].isDead && w.list[3]._acts.last > 0);
  w.list[3].takeDamage(1, 1, 10);
  assert.ok(w.list[3].isDead);
});

test('A retry starts clean, and the bar and the drawings follow the acts', () => {
  const w = rig('titan_boss');
  w.boss.takeDamage(99999, 1, 10);
  const set = {};
  const label = { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } };
  const doc = { getElementById: (id) => (id === 'boss-name-label' ? label : { style: { setProperty: (k, v) => { set[k] = v; } } }) };
  syncBossBar.shown = null;
  syncBossBar(doc);
  assert.equal(label.attrs['data-act'], 'ACT 2');
  assert.equal(set['--act2'], '50%');
  const bad = [];
  const ctx = new Proxy({ globalAlpha: 1, measureText: () => ({ width: 80 }) }, {
    get: (o, k) => o[k] ?? ((...a) => { if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) bad.push([k, a]); }),
    set: (o, k, v) => { o[k] = v; return true; }
  });
  w.step(5, () => { drawDrops(ctx, 1.2); drawBossSign(ctx, { x: 100, y: 100 }, { x: 100, y: 300 }, 1.2); });
  for (const drop of DROP_KINDS) {
    for (const [t, landed] of [[0.9, 0], [0.1, 0], [0, 0.2]]) {
      bossActs.strikes = [{ x: 0, z: 0, t, age: 0.3, drop, landed }];
      for (const reduced of [false, true]) drawDrops(ctx, 2, { reduced });
    }
  }
  assert.deepEqual(bad, []);
  bossActs.step(DT, { player: w.player, zombies: [], stageManager: { currentStage: 10, stageTime: 0 }, groundY: 0 });
  assert.deepEqual([bossActs.act, bossActs.strikes.length, bossActs.queue.length], [0, 0, 0]);
});

test('Campaign boss fights last as long as they should, and a careful player gets through them', () => {
  for (const [stage, lo, hi] of [[5, 38, 70], [16, 40, 70], [22, 40, 70], [34, 65, 105]]) {
    const runs = [1, 2].map((seed) => runStageToClear(sim, stage, { bot: 'dodger', seed, maxTime: 160 }));
    const time = median(runs.map((r) => r.time));
    assert.ok(runs.every((r) => r.cleared) && time >= lo && time <= hi, `stage ${stage}: ${time.toFixed(0)} s, wanted ${lo} to ${hi}`);
    assert.ok(median(runs.map((r) => r.damage)) <= 60, `stage ${stage}: ${runs.map((r) => r.damage)}`);
    assert.equal(runs.flatMap((r) => unreadableHits(r)).length, 0);
  }
  assert.ok(waves);
});
