// Campaign progression and feel: squad arrivals, the Backup Copy, combo
// variety and risk, quick openings, the exit door, on-screen banners, stage
// identity and H4C3R's third phase.
import assert from 'node:assert/strict';
import test from 'node:test';

import { createCanvasMock, installStubDom } from './support/stub-dom.mjs';

installStubDom?.();

const { ALLY_ARRIVALS, BACKUP_COPY_ID, SquadArrivals, installBackupCopy, spendBackupCopy, squadReach } =
  await import('../3d/js/progression.js?v=2.3');
const { CombatSystem, combat } = await import('../js/systems/combat.js?v=11.7');
const { shop } = await import('../js/systems/shop.js?v=11.7');
const { WaveDirector } = await import('../js/systems/waves.js?v=11.7');
const { StageManager } = await import('../js/systems/stages.js?v=11.7');
const { ParticleSystem } = await import('../js/engine/particles.js?v=11.7');
const { Camera } = await import('../js/engine/camera.js?v=11.7');
const { H4C3R } = await import('../js/entities/h4c3r.js?v=11.7');
const { Player } = await import('../js/entities/player.js?v=11.7');
const { drawStageFloor2D } = await import('../2d/floors2d.js?v=1.3');
const { STORY_MONITORS, getStoryMonitor } = await import('../3d/js/story_monitors.js?v=1.5');
const { isPlace } = await import('../2d/places2d.js?v=1.3');

const STEP = 1 / 60;

function squad() {
  const calls = [];
  const allies = {
    unlocked: { red: true, blue: true, green: true, yellow: true, chosen: true, cursor: true, king: false, purple: true },
    summonAlly(type) { calls.push(type); return true; }
  };
  return { allies, calls, arrivals: new SquadArrivals(null), player: { x: 0, y: 0 } };
}

test('Squad: friends join one at a time, and replaying an early stage keeps everyone', () => {
  const { allies, calls, arrivals, player } = squad();
  const joined = () => Object.keys(ALLY_ARRIVALS).filter((k) => allies.unlocked[k]);

  arrivals.update(STEP, allies, player, { stage: 1, cleared: 0 });
  assert.deepEqual(joined(), [], 'stage 1 is Orange alone');
  assert.equal(allies.summonAlly('red', 0, 0, 1, []), false, 'a friend who has not joined cannot be called');
  assert.deepEqual(calls, []);

  let last = 0;
  for (let stage = 1; stage <= 13; stage++) {
    arrivals.update(STEP, allies, player, { stage, cleared: stage - 1 });
    const count = joined().length;
    assert.ok(count - last <= 1, `stage ${stage} adds at most one friend`);
    last = count;
  }
  assert.equal(last, 7, 'everyone is here by stage 13');
  assert.equal(allies.summonAlly('red', 0, 0, 1, []), true);

  arrivals.update(STEP, allies, player, { stage: 1, cleared: 13 });
  assert.equal(joined().length, 7, 'a replay keeps the squad');
  assert.equal(allies.unlocked.king, false, 'King Orange still joins through his own fight');
});

test('Squad: side modes and the sandbox start with everyone', () => {
  assert.equal(squadReach({ stage: 1, mode: 'bossRush' }), Infinity);
  assert.equal(squadReach({ stage: 1, creative: true }), Infinity);
  assert.equal(squadReach({ stage: 1, cleared: 0 }), 1);
  assert.equal(squadReach({ stage: 2, cleared: 9 }), 10);
});

test('Backup Copy: one held at a time, it costs more each time and prevents one death', () => {
  shop.reset();
  installBackupCopy(shop);
  installBackupCopy(shop);
  const items = shop.upgrades.filter((u) => u.id === BACKUP_COPY_ID);
  assert.equal(items.length, 1, 'installed once');
  const [item] = items;
  const player = { x: 0, y: 0, hp: 0, maxHp: 120, isDead: false };
  assert.equal(spendBackupCopy(player), false, 'nothing to spend yet');

  combat.resetRun(5000);
  assert.equal(shop.buyUpgrade(BACKUP_COPY_ID, player), true);
  const firstPrice = 5000 - combat.ink;
  assert.equal(shop.buyUpgrade(BACKUP_COPY_ID, player), false, 'sold out while one is held');

  const near = { x: 60, y: 0, isDead: false };
  const boss = { x: -60, y: 0, isDead: false, isBoss: true };
  assert.equal(spendBackupCopy(player, [near, boss]), true);
  assert.equal(player.hp, 60);
  assert.ok(player.iFrames >= 1.5, 'time to get clear');
  assert.ok(near.vx > 0 && boss.vx < 0, 'enemies are pushed away');
  assert.equal(boss.stunTimer, undefined, 'a boss is never stunned by it');
  assert.equal(spendBackupCopy(player), false, 'it works once');

  const before = combat.ink;
  assert.equal(shop.buyUpgrade(BACKUP_COPY_ID, player), true, 'back on sale');
  assert.ok(before - combat.ink > firstPrice * 1.15, 'the next one costs more');
  combat.resetRun();
  shop.reset();
  assert.equal(item.held, false, 'a new run starts without one');
});

test('Backup Copy: Continue brings back a held copy and never a used one', () => {
  installBackupCopy(shop);
  const player = { x: 0, y: 0, hp: 0, maxHp: 100, isDead: false };
  const item = shop.upgrades.find((u) => u.id === BACKUP_COPY_ID);
  // What startGame does with a saved checkpoint, in both editions.
  const load = (saved) => {
    shop.reset();
    const target = Math.max(0, Math.min(item.maxLevel, saved));
    while (item.level < target) { item.level++; item.apply(player); }
  };
  combat.resetRun(5000);
  shop.buyUpgrade(BACKUP_COPY_ID, player);
  load(item.level);
  assert.equal(spendBackupCopy(player), true, 'saved while held');
  load(item.level);
  assert.equal(spendBackupCopy(player), false, 'saved after use');
  combat.resetRun();
  shop.reset();
});

test('Combo: mixing moves climbs the rank faster and scores more than repeating one', () => {
  const run = (moves) => {
    const c = new CombatSystem();
    for (let i = 0; i < 24; i++) c.registerHit(10, false, moves[i % moves.length]);
    return c;
  };
  const mash = run(['light_1']);
  const mixed = run(['light_1', 'light_2', 'heavy', 'air']);
  assert.equal(mash.combo, mixed.combo, 'both land 24 hits');
  assert.ok(mixed.rankPoints > mash.rankPoints * 2);
  assert.ok(mixed.score > mash.score * 1.5);
  assert.equal(mash.getRankTitle().title, 'MIX IT UP!');
  assert.equal(mixed.getRankTitle().rank, 'SSS');
});

test('Combo: taking a hit halves the chain and drops the variety bonus', () => {
  const c = new CombatSystem();
  for (let i = 0; i < 21; i++) c.registerHit(5, false, ['a', 'b', 'c'][i % 3]);
  const timer = c.comboTimer;
  assert.equal(c.breakCombo(), 11);
  assert.equal(c.combo, 10);
  assert.equal(c.variety, 0);
  assert.equal(c.comboTimer, timer, 'the rest of the chain keeps its time');
  assert.equal(new CombatSystem().breakCombo(), 0);

  combat.resetRun();
  for (let i = 0; i < 12; i++) combat.registerHit(5, false, 'light');
  const player = new Player(0, 0);
  player.takeDamage(5, 1);
  assert.equal(combat.combo, 6, 'a hit on the player breaks the live combo');
  combat.resetRun();
});

test('Openings: the first pack starts within half a second, just out of view', () => {
  const camera = new Camera({ clientWidth: 1280, clientHeight: 720 });
  for (const x of [-700, 0, 700]) {
    const player = { x, y: 0, vx: 0, vy: 0, facing: 1 };
    const director = new WaveDirector();
    director.startWave(2);
    camera.snapTo(player);
    let time = 0;
    while (!director.zombies.length && time < 3) {
      director.spawnTimer -= STEP;
      time += STEP;
      if (director.spawnTimer <= 0) director.update(0, player, 0, [], camera, () => {});
    }
    assert.ok(time <= 0.55, `first enemy after ${time.toFixed(2)} s`);
    const enemy = director.zombies[0];
    const gap = Math.abs(enemy.x - player.x);
    assert.ok(gap >= 380, `never on top of the player (${gap.toFixed(0)})`);
    const screenX = camera.worldToScreen(enemy.x, 0).x;
    assert.ok(screenX < 0 || screenX > 1280, 'arrives from outside the view');
    assert.ok(gap < 1050, `close enough to reach the player soon (${gap.toFixed(0)})`);
  }
  const boss = new WaveDirector();
  boss.startWave(5);
  assert.ok(boss.spawnTimer > 1, 'a boss keeps its entrance');
});

test('Exit door: running or jumping through it is enough', () => {
  for (const [vx, y] of [[420, 0], [0, 0], [300, -60]]) {
    const manager = new StageManager();
    manager.loadStage(1);
    manager.exitDoor.isOpen = true;
    manager.isObjectiveComplete = true;
    manager.exitFocusTimer = 0;
    const idle = { isWaveActive: false, zombies: [], spawnQueue: [] };
    let next = 0;
    const player = { x: manager.exitDoor.x - 300, y, vx, isDead: false, stageDamageTaken: 0 };
    for (let i = 0; i < 40; i++) manager.update(STEP, player, idle, (s) => { next = s; });
    assert.equal(next, 0, 'nothing happens away from the door');
    player.x = manager.exitDoor.x - 30;
    manager.update(STEP, player, idle, (s) => { next = s; });
    assert.equal(next, 2, `one touch at vx ${vx}, y ${y}`);
  }
});

test('Banners: text over a speaker at the arena edge is moved into the picture', () => {
  const system = new ParticleSystem();
  const width = 1280;
  const drawnAt = (screenX) => {
    system.reset();
    system.addTextBanner(0, 0, 'A FAIRLY LONG STAGE BANNER', '#ffffff');
    let shift = 0;
    const ctx = createCanvasMock();
    ctx.canvas = { width, height: 720 };
    ctx.getTransform = () => ({ a: 1, b: 0, c: 0, d: 1, e: screenX, f: 300 });
    let texts = 0;
    ctx.fillText = () => { texts++; };
    ctx.translate = (x) => { if (!texts) shift = x; };
    system.draw(ctx);
    assert.ok(texts > 0, 'the banner is drawn');
    return screenX + shift;
  };
  const half = 'A FAIRLY LONG STAGE BANNER'.length * 7 / 2;
  assert.ok(drawnAt(-200) >= half, 'left edge');
  assert.ok(drawnAt(1500) <= width - half, 'right edge');
  assert.equal(drawnAt(640), 640, 'centred banners stay put');
});

test('Stage identity: neighbouring early stages never share a room or a monitor', () => {
  const manager = new StageManager();
  const places = [];
  const monitors = [];
  for (let stage = 1; stage <= 17; stage++) {
    manager.loadStage(stage);
    places.push([stage, manager.theme]);
    if (stage !== 10) assert.ok(isPlace(manager.theme), `stage ${stage} has a room of its own`);
    const monitor = getStoryMonitor(manager.theme, stage);
    if (monitor) monitors.push([stage, monitor]);
    assert.doesNotThrow(() => drawStageFloor2D(manager, createCanvasMock(), 0, -640, 640), `stage ${stage}`);
  }
  for (const [name, list] of [['place', places], ['monitor', monitors]]) {
    assert.ok(new Set(list.map(([, look]) => look)).size >= 12, `at least twelve ${name}s in the first 17 stages`);
    for (let i = 1; i < list.length; i++) {
      assert.notEqual(list[i][1], list[i - 1][1], `stages ${list[i - 1][0]} and ${list[i][0]} share a ${name}`);
    }
  }
  assert.ok(Object.values(STORY_MONITORS).every((m) => typeof m.paint === 'function' && Number.isFinite(m.air)));
});

test('H4C3R: three phases, and in the last one every attack starts a second', () => {
  const boss = new H4C3R(300, 0);
  const player = { x: -200, y: 0, vx: 0, hp: 9999, maxHp: 9999, isDead: false, takeDamage() {} };
  const run = (seconds, onStep) => {
    for (let t = 0; t < seconds; t += STEP) { boss.update(STEP, 0, player, [], null, [], [boss], []); onStep?.(); }
  };
  run(0.2);
  assert.equal(boss.phase, 1);
  boss.hp = boss.maxHp * 0.5;
  run(1.2);
  assert.equal(boss.phase, 2);
  boss.hp = boss.maxHp * 0.25;
  run(STEP);
  assert.equal(boss.phase, 3);
  assert.equal(boss.state, 'phase_shift');

  let attacks = 0;
  let rests = 0;
  let previous = boss.state;
  run(14, () => {
    if (boss.state !== previous) {
      if (boss.state.endsWith('_telegraph')) attacks++;
      if (boss.state === 'recover' && attacks) rests++;
      previous = boss.state;
    }
  });
  assert.ok(rests >= 2, `he does rest (${rests})`);
  // He may be part-way through a pair when the clock stops.
  assert.ok(attacks >= rests * 2 && attacks <= rests * 2 + 2, `${attacks} attacks across ${rests} rests`);
});
