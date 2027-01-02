// One rule per stage (3d/js/stage_rules.js, rule_book.js): every ordinary stage
// has one, says it in a line, and it does what it says. The two enemies that
// come in with the second half (new_foes.js) are at the end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFightSim, resetGlobalSystems, runStageToClear, withSeededRandom } from './support/fight-sim.mjs';
import { Zombie } from '../js/entities/zombies.js?v=12.5';
import { allies } from '../js/entities/allies.js?v=12.5';
import { waves } from '../js/systems/waves.js?v=12.5';
import { SECRET_BOSSES } from '../3d/js/boss_registry.js?v=2.5';
import { stageLog } from '../3d/js/choices.js?v=2.6';
import { ANSWERS, answerCounts, withStrike } from '../3d/js/fight_questions.js?v=2.8';
import { copied, NEW_FOES, PLATFORM_GONE, resetFoes, WIPE_TIME, WIPE_WARNING } from '../3d/js/new_foes.js?v=2.5';
import { pencil } from '../3d/js/pencil.js?v=2.7';
import { ROUTE } from '../3d/js/route.js?v=1.9';
import { GOAL_STAGES, PLAYER_MOVES, RULES, RULE_STAGES } from '../3d/js/rule_book.js?v=2.5';
import { SCENES, STORY_BEATS } from '../3d/js/story.js?v=2.2';
import { PROP_CARD, PROP_KINDS, drawFloor, drawProp, drawSigns, drawWiped, drawWish } from '../3d/js/stage_rules_art.js?v=2.5';
import { LATE_INK, stageRules as R } from '../3d/js/stage_rules.js?v=2.5';
import { createCanvasMock } from './support/stub-dom.mjs';

const sim = createFightSim({ dom: true });
const { game, controller } = sim;
const DT = 1 / 60;
const ORDINARY = ROUTE.map((r) => r.stage).filter((s) => !STORY_BEATS[s].bossLabel);

/** Runs fn on a freshly loaded stage with nobody on it and, unless `crowd`, nobody coming. */
function on(stage, fn, { crowd = false } = {}) {
  withSeededRandom(stage * 7, () => {
    const { log, warn } = console;
    console.log = console.warn = () => {};
    try {
      resetGlobalSystems();
      resetFoes();
      controller.mega.mode = 'campaign';
      controller.jumpToStage(stage, { freshStart: true, creative: false });
      game.player.x = 0;
      if (!crowd) { // one that never arrives keeps the stage from being clear at once
        waves.spawnQueue.length = 0;
        waves.spawnQueue.push({ type: 'walker', delay: 9, packIndex: 0 });
        waves.spawnTimer = 9999;
      }
      R.begin(stage);
      if (!crowd) { R.total = 8; R.order = [0]; }
      R.s.wait = Math.min(R.s.wait ?? 0, 0.1);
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
    allies.activeAllies.length = 0; // friends would help
    each?.(i);
    game.update(DT);
  }
}
const seconds = (s, each) => run(Math.round(s / DT), each);
/** An enemy of the recipe, standing still unless told otherwise. */
function add(type, x, { hp = 300, still = true } = {}) {
  const z = new Zombie(x, 0, type, 5);
  z.hp = z.maxHp = hp;
  z.hasShield = false;
  if (still) { z.speed = 0; z.lungeRest = z.attackCooldown = 99; }
  waves.zombies.push(z);
  R.live.push(z);
  R.arrived(z);
  return z;
}
const quarter = (q) => { R.quarter = q; R.down = Math.ceil(q * R.total / 4); R.rule.turn?.(R, R.s, q); };
/** One blow of the player's, straight at z. */
const hit = (z, n = 40, { move = 'combo_1', dir = 1, power = 380, heavy = false } = {}) => withStrike(game.player, move, heavy, () => z.takeDamage(n, dir, power, heavy));
const blowAt = (p, move = 'combo_1') => {
  game.player.x = p.x - 50;
  game.player.facing = 1;
  game.player.activeMove = { id: Math.random() };
  R.blow(game.player, move, 100, 30);
  game.player.activeMove = null;
};

// --- The book ------------------------------------------------------------------

test('Rules: every ordinary stage has one, said in one line, with four steps', () => {
  assert.deepEqual(RULE_STAGES, ORDINARY);
  assert.equal(ORDINARY.length, 22);
  assert.deepEqual(GOAL_STAGES, [3, 6, 25, 28, 30, 32], 'six stages change what clears them');
  const names = new Set();
  for (const n of ORDINARY) {
    const r = RULES[n];
    names.add(r.name);
    assert.ok(r.brief.length <= 64, `stage ${n}: "${r.brief}" is ${r.brief.length} characters`);
    assert.equal(r.turns?.length ?? 4, 4, `stage ${n} has four steps`);
    const [[speaker, , line]] = SCENES[`rule_${n}`];
    assert.ok(speaker && line, `somebody says the rule of stage ${n}`);
  }
  assert.equal(names.size, 22);
});

test('Rules: no two neighbouring stages share a goal and a pack shape', () => {
  const seen = ORDINARY.map((stage) => {
    waves.spawnQueue.length = 0;
    waves.currentWave = stage;
    waves.generateWaveQueue(stage);
    const packs = {};
    for (const q of waves.spawnQueue) packs[q.packIndex] = (packs[q.packIndex] || 0) + 1;
    return { stage, goal: RULES[stage].goal ? RULES[stage].name : 'clear', shape: Object.values(packs).join('-') };
  });
  waves.spawnQueue.length = 0;
  for (let i = 1; i < seen.length; i++) {
    const [a, b] = [seen[i - 1], seen[i]];
    assert.ok(a.goal !== b.goal || a.shape !== b.shape, `stages ${a.stage} and ${b.stage}: ${a.goal}, packs ${a.shape}`);
  }
});

test('Rules: on in the campaign, off on boss stages, in the sandbox and in the other modes', () => {
  on(3, () => {
    assert.equal(R.rule, RULES[3]);
    R.step(DT, { player: game.player, zombies: [], stageManager: game.stageManager, mega: controller.mega, creative: true });
    assert.equal(R.rule, null);
    assert.equal(R.open, true, 'the sandbox has no goals');
    assert.equal(allies.getCombatTargets().some((t) => t.kind), false);
  });
  on(5, () => { assert.equal(R.rule, null); assert.equal(R.chip(), null); });
  on(3, () => {
    controller.mega.mode = 'endless';
    run(2);
    assert.equal(R.rule, null);
    controller.mega.mode = 'campaign';
  });
});

// --- What each rule does ---------------------------------------------------------

test('1 The cursor: the one it points at takes double damage', () => on(1, (s) => {
  const [a, b] = [add('walker', 90), add('walker', 300)];
  run(2);
  assert.equal(s.picks[0].on, a, 'the nearest');
  assert.deepEqual([hit(a, 20), hit(b, 20)], [40, 20]);
  quarter(3);
  run(2);
  assert.equal(s.picks.length, 2);
}));

test('2 The playhead: whoever it passes stands still and takes more', () => on(2, () => {
  game.stageManager.laserHazards.length = 0; // standing still in a beam is not good for it
  const z = add('runner', 200, { still: false });
  seconds(3.5, () => { game.player.x = -700; });
  assert.ok(z.stunTimer > 0 && z._still > 0);
  assert.equal(hit(z, 20), 32);
}));

test('3 The download: it stops while they are at it, falls back no further than a quarter, and ends the stage', () => on(3, (s) => {
  game.player.x = -500;
  seconds(4);
  const alone = R.goal;
  assert.ok(alone > 0.1);
  const z = add('walker', s.file.x + 40);
  seconds(1);
  assert.ok(R.goal - alone < 0.01, 'stopped');
  assert.equal(z.selectCombatTarget(game.player, allies.getCombatTargets()), s.file, 'they go for the file');
  R.goal = 0.52;
  for (let i = 0; i < 9; i++) s.file.takeDamage(20, 1);
  assert.equal(R.goal, 0.5);
  assert.equal(R.open, false, 'the exit waits');
  R.goal = 0.999;
  z.x = 700;
  run(3);
  assert.ok(R.done && z.isDead, 'complete: that clears the room');
  assert.equal(waves.spawnQueue.length, 0);
  run(3);
  assert.equal(game.stageManager.exitDoor.isOpen, true);
}));

test('4 The alarm: the beam follows the player, and stands still a second before it fires', () => on(4, () => {
  const [beam, other] = game.stageManager.laserHazards;
  game.player.x = 300;
  let moved = 0;
  let late = 0;
  let from = beam.x;
  seconds(6, () => {
    const left = beam.cycleDuration - beam.timer;
    if (Math.abs(beam.x - from) > 0.01) { moved++; if (left < 0.98 || beam.timer < beam.activeDuration - 0.02) late++; }
    from = beam.x;
    game.player.x = 300;
    game.player.iFrames = 1;
  });
  assert.ok(moved > 10);
  assert.equal(late, 0, 'never while it warns or fires');
  assert.ok(Math.abs(beam.x + beam.width / 2 - 300) < 40);
  assert.ok(other.timer > other.activeDuration, 'the second one sleeps until step three');
  const z = add('walker', 300);
  seconds(3.2, () => { game.player.x = 300; game.player.iFrames = 1; z.x = 300; z.y = 0; });
  assert.ok(z.hp < 300, 'whoever just walks into it is caught as well');
}));

test('6 Out of the trash: the sketch walks when it is safe; paper gets up again unless it is binned', () => on(6, (s) => {
  const z = add('walker', s.sketch.x + 70);
  game.player.x = -700;
  const start = s.sketch.x;
  seconds(1);
  assert.equal(s.sketch.x, start, 'too scared');
  z.x = 500;
  seconds(2);
  assert.ok(s.sketch.x > -300);
  z.die();
  assert.equal(s.paper.length, 1);
  s.paper[0].left = 0.05;
  run(6);
  assert.ok(waves.zombies.some((o) => o._again && !o.isDead && o.inkReward === 0), 'it got up again, without new ink');
  waves.zombies.find((o) => o._again).die();
  assert.equal(s.paper.length, 0, 'but only once');
  add('walker', s.bin.x - 180).die();
  blowAt(s.paper[0]);
  const used = R.used;
  seconds(1);
  assert.equal(s.paper.length, 0);
  assert.ok(R.used > used, 'binned');
  const w = add('walker', 200);
  w.stunTimer = 2;
  w.die(true);
  assert.equal(s.paper.length, 0, 'a grabbed one goes straight in');
}));

test('7 The lava breathes: marked first, then it burns whoever stands in it, enemies too', () => on(7, () => {
  const z = add('walker', 420);
  seconds(0.3);
  const [flood] = R.zones;
  assert.ok(flood.warn > 1.1, 'time to get off it');
  z.x = game.player.x = flood.x;
  const before = z.hp;
  seconds(1.6, () => { z.x = game.player.x = flood.x; });
  assert.ok(z.hp <= before * 0.55);
  assert.equal(flood.hitPlayer, true);
}));

test('8 The prompt: the move it names strikes everyone near; a late one is run by the other user', () => on(8, (s) => {
  const z = add('walker', 200);
  const [wanted] = s.want;
  assert.ok(PLAYER_MOVES[wanted]);
  R.moved(wanted === 'punch' ? 'weapon_pencil' : 'combo_1');
  assert.equal(z.hp, 300, 'the wrong move does nothing');
  R.moved(wanted === 'punch' ? 'combo_1' : 'weapon_pencil');
  assert.ok(z.hp <= 150);
  quarter(2);
  R.rule.next(R, s);
  s.left = 0.05;
  run(5);
  assert.ok(z._hurry > 0);
}));

test('9 One wire: a neighbour on the wire feels the blow, and one blow never runs in circles', () => on(9, () => {
  const [a, b, c] = [add('walker', 100), add('walker', 300), add('walker', 900)];
  run(40);
  assert.ok(R.links.some((l) => l.includes(a) && l.includes(b)));
  const [x, y] = [b.hp, c.hp];
  hit(a, 40);
  assert.ok(b.hp < x);
  assert.equal(c.hp, y, 'too far to be wired');
  assert.ok(b.hp > x * 0.8);
}));

test('12 Close the tabs: they climb out of a tab, and shutting it sends the rest of the pack home', () => on(12, (s) => {
  const coming = waves.spawnQueue.length;
  seconds(4, () => { game.player.x = 0; game.player.iFrames = 1; });
  const [tab] = s.tabs;
  assert.ok(tab && tab.came.length > 0);
  const left = R.queued(tab.pack);
  for (let i = 0; i < 9 && s.tabs.includes(tab); i++) blowAt(tab);
  assert.equal(s.tabs.includes(tab), false);
  assert.equal(R.queued(tab.pack), 0);
  assert.ok(left > 0 && waves.spawnQueue.length < coming);
}, { crowd: true }));

test('13 The one with a shadow: copies come back until the real one is down, then all go', () => on(13, () => {
  const pack = [add('walker', 200), add('walker', 260), add('walker', 320)];
  assert.deepEqual(pack.map((z) => Boolean(z._copy)), [true, false, true]);
  pack[0].die();
  seconds(9);
  const back = waves.zombies.find((z) => z._extra);
  assert.ok(back?._copy, 'the copy is back');
  pack[1].die();
  assert.ok(pack[2].isDead && back.isDead);
}));

test('14 Root access: on the # the player hits twice as hard, and so do they', () => on(14, (s) => {
  const z = add('walker', 60);
  const plain = z.damage;
  game.player.x = 0;
  run(2);
  assert.equal(z.damage, plain * 2);
  assert.equal(hit(z, 20), 40);
  z.x = game.player.x = 500;
  run(2);
  assert.deepEqual([hit(z, 20), z.damage], [20, plain]);
  assert.equal(s.pads.length, 1);
}));

test('18 Stop, thief: the one with the key runs, and catching it stuns the rest', () => on(18, () => {
  const thief = add('walker', 200, { still: false });
  const other = add('walker', 260);
  assert.ok(thief._key && !other._key);
  let far = 0;
  seconds(1.5, () => { game.player.x = 0; far = Math.max(far, thief.x); });
  assert.ok(far > 370 && far < 430, 'it runs away from the player, as far as the shelves');
  game.stageManager.walls = null;
  seconds(12, () => { game.player.x = thief.x - 300; });
  assert.ok(thief._ran > 9 || Math.abs(thief.x) > 850, 'but not forever, nor through the wall');
  thief.die();
  assert.ok(other.stunTimer > 1.5);
}));

test('20 Tailwind: a hit in the wind throws them off the island', () => on(20, (s) => {
  const z = add('walker', 640);
  Object.assign(s, { state: 'blow', dir: 1, left: 3 });
  hit(z, 20, { power: 500 });
  seconds(2.5);
  assert.ok(z.isDead, 'over the edge');
  assert.ok(R.used >= 1);
  const calm = add('walker', 0);
  s.state = 'calm';
  s.left = 5;
  hit(calm, 20, { power: 500 });
  seconds(1);
  assert.ok(calm.x < 300);
}));

test('23 Thin ice: whoever is knocked back slides into the next one', () => on(23, () => {
  const [a, b] = [add('walker', 100), add('walker', 330)];
  hit(a, 20, { power: 500 });
  seconds(1);
  assert.ok(a.x > 280);
  assert.ok(b.hp < 300, 'bowled over');
}));

test('24 Under the sand: they arrive as mounds, and a mound that is hit comes up dizzy', () => on(24, (s) => {
  assert.equal(R.arriving('walker', game.player, 0), true);
  const [m] = s.mounds;
  assert.equal(waves.zombies.length, 0);
  waves.spawnQueue.length = 0;
  assert.equal(R.open, false, 'one under the sand still counts');
  blowAt(m);
  assert.ok(m.ducked && s.mounds.length === 1, 'too early');
  seconds(1.9, () => { game.player.x = m.x + 60; if (!m.moving) m.wait = 0.75; });
  assert.equal(m.moving, false);
  blowAt(m);
  const [z] = waves.zombies;
  assert.ok(z?.stunTimer > 0.9 && z.hp < z.maxHp && z.inkReward > 0);
  z.hp = z.maxHp;
  R.arriving('walker', game.player, 0);
  seconds(2.6, () => { game.player.iFrames = 1; });
  assert.equal(s.mounds.length, 0);
  assert.equal(waves.zombies.at(-1).stunTimer, 0, 'left alone it comes up fighting');
}));

test('25 Shelter the village: blows wear a house down, knock-outs draw it back, and it ends when all is drawn', () => on(25, (s) => {
  const z = add('walker', s.houses[0].x + 40);
  game.player.x = 700;
  const [h] = s.houses;
  const before = h.fill;
  h.takeDamage(20, 1);
  assert.ok(h.fill < before);
  for (let i = 0; i < 40; i++) h.takeDamage(24, 1);
  assert.equal(h.fill, 0);
  run(1);
  assert.equal(h.isTargetable, false, 'nothing left to pull apart');
  z.die();
  assert.ok(h.fill > 0.1);
  assert.equal(R.done, false);
  waves.spawnQueue.length = 0;
  seconds(3);
  assert.equal(R.done, true, 'with nobody left the drawing finishes itself');
}));

test('27 Someone plays it back: the echo of a blow lands where the blow did', () => on(27, () => {
  const z = add('walker', 60);
  game.player.x = 0;
  game.player.facing = 1;
  game.player.activeMove = { id: 1 };
  R.blow(game.player, 'combo_1', 100, 40);
  game.player.activeMove = null;
  game.player.x = -500;
  assert.equal(z.hp, 300);
  seconds(1);
  assert.ok(z.hp < 300 && z.hp > 250);
}));

test('28 Ride the scrubber: it moves while the player is on it, and new moves bring viewers', () => on(28, (s) => {
  game.player.x = 700;
  seconds(1);
  assert.equal(R.goal, 0, 'buffering');
  seconds(1, () => { game.player.x = s.dot.x; });
  const slow = R.goal;
  assert.ok(slow > 0);
  for (const m of ['combo_1', 'combo_1', 'combo_2']) R.moved(m);
  const same = s.viewers;
  for (const m of ['weapon_pencil', 'uppercut', 'slide']) R.moved(m);
  assert.ok(s.viewers > same * 4);
  seconds(1, () => { game.player.x = s.dot.x; });
  assert.ok(R.goal - slow > slow * 1.2, 'a popular video plays faster');
}));

test('29 Two tabs: only the one in front moves and can be hit; the switch swaps them', () => on(29, (s) => {
  R.order = [0, 0, 0];
  const [a, b] = [add('walker', 200, { still: false }), add('walker', 260, { still: false })];
  run(3);
  assert.deepEqual([a._tab, b._tab], [0, 1]);
  assert.equal(hit(b, 20), 0);
  const x = b.x;
  seconds(0.5, () => { game.player.x = -500; });
  assert.equal(b.x, x);
  blowAt(s.sign);
  assert.equal(s.front, 1);
  run(2);
  assert.ok(hit(b, 20) > 0);
  a.die();
  b.die();
  const c = add('walker', 200);
  seconds(4);
  assert.equal(s.front, c._tab, 'an empty tab makes way');
}));

test('30 On the beat: nobody starts anything between beats, and a scratched record waits to be hit', () => on(30, (s) => {
  const z = add('walker', 150, { still: false });
  let early = 0;
  let starts = 0;
  let last = 0;
  seconds(6, () => {
    game.player.x = z.x - 120;
    game.player.iFrames = 1;
    if (z.windupTimer > 0 && !(last > 0)) { starts++; if (!s.open && s.phase > 0.25) early++; }
    last = z.windupTimer;
  });
  assert.ok(starts > 0);
  assert.equal(early, 0);
  z.x = 900;
  s.deck.takeDamage(10, 1);
  assert.equal(s.playing, false);
  const at = R.goal;
  run(20);
  assert.equal(R.goal, at, 'no music, no progress');
  blowAt(s.deck);
  assert.equal(s.playing, true);
}));

test('31 Next slide: four rooms in turn, and what hurts is marked a second ahead', () => on(31, (s) => {
  add('walker', 700);
  const seen = new Set();
  let short = 0;
  seconds(44, () => {
    if (s.i >= 0) seen.add(R.rule.slides[s.i]);
    for (const z of R.zones) if (z.full < 1.1) short++;
    game.player.iFrames = 1;
  });
  assert.equal(seen.size, 4);
  assert.equal(short, 0);
}));

test('32 Race the eraser: a flag that is guarded cannot be raised; three flags end the stage', () => on(32, (s) => {
  const guard = add('walker', s.flag.x - 60);
  game.player.x = s.flag.x;
  seconds(1);
  assert.equal(s.laps, 0, 'guarded');
  guard.die();
  const caught = add('walker', -900);
  s.front = -905;
  seconds(0.9, () => { game.player.x = s.flag.x; });
  assert.equal(s.laps, 1);
  assert.ok(caught.hp < 300, 'the eraser got one');
  assert.ok(s.flag.x < 0 && s.flag.y === -250, 'the next flag is upstairs, at the other end');
  caught.die();
  const at = (y) => () => Object.assign(game.player, { x: s.flag.x, y, vy: 0 });
  seconds(1, at(0));
  assert.equal(s.laps, 1, 'from below it cannot be raised');
  for (let i = 0; i < 2; i++) seconds(1, at(s.flag.y));
  assert.equal(R.done, true);
}));

test('Rules: with nobody left to fight, a goal goes three times as fast', () => on(30, () => {
  seconds(1);
  const a = R.goal;
  waves.spawnQueue.length = 0;
  seconds(1);
  assert.ok(R.goal - a > a * 1.7);
}));

test('Rules: what the stage does is no move of the player, and extra enemies bring no ink', () => on(9, () => {
  const [a, b] = [add('walker', 100), add('walker', 300)];
  run(40);
  stageLog.moves.clear();
  hit(a, 40);
  assert.equal([...stageLog.moves].includes('wire'), false);
  assert.ok(b.hp < 300);
  assert.equal(R.summon('walker', 0).inkReward, 0);
  assert.ok(LATE_INK > 0);
}));

test('Rules: a careful player clears a stage of every kind, and nothing on it hits without a warning', () => {
  for (const stage of [6, 18, 24, 29, 32]) {
    const r = runStageToClear(sim, stage, { bot: 'dodger', seed: 5, maxTime: 110 });
    assert.ok(r.cleared, `stage ${stage}`);
    assert.deepEqual(r.errors, []);
    const early = r.hits.filter((h) => h.source.startsWith('rule:') && h.warning < 1);
    assert.deepEqual(early, [], `stage ${stage}`);
  }
});

test('Rules: every prop and sign can be drawn in either edition, still or moving', () => {
  const ctx = createCanvasMock();
  assert.deepEqual(Object.keys(PROP_CARD).sort(), [...PROP_KINDS].sort(), 'each prop has a card for the 3D arena');
  for (const stage of RULE_STAGES) on(stage, (s) => {
    add('walker', 150);
    add('stalker', -180);
    seconds(2.5, () => { game.player.iFrames = 1; });
    s.echo?.push({ x: 0, y: 0, z: 0, facing: 1, pose: 'attack_jab', t: 0.2, range: 90, damage: 9 });
    for (const reduced of [false, true]) {
      for (const at of [undefined, (x, y, z) => ({ x: x * 0.5 + 300, y: y * 0.5 + 200 - z * 0.2, scale: 0.6, visible: true })]) {
        drawFloor(ctx, R.time, { at, reduced });
        drawSigns(ctx, R.time, { at, reduced });
        drawWiped(ctx, game.stageManager, R.time, { at });
      }
      for (const p of R.props) { assert.ok(PROP_KINDS.includes(p.kind), p.kind); drawProp(ctx, p, R.time, { reduced }); }
    }
    drawWish(ctx, -50, 800, 400, 1);
    assert.ok(R.chip().text, `stage ${stage} says what to do`);
  });
});

// --- The Smudge and the Copycat -----------------------------------------------------

test('Smudge: a line in its way keeps it busy with its back open; left alone it wipes the line', () => on(20, () => {
  const z = add('smudge', 200, { still: false });
  assert.equal(z.radius, NEW_FOES.smudge[3]);
  z.lungeRest = 99;
  game.player.x = -300;
  const line = { pts: [{ x: 260, y: 0 }, { x: 330, y: -60 }], z: 0, age: 0, life: 30 };
  pencil.lines.push(line);
  seconds(0.6);
  assert.ok(z._wiping > 0);
  const before = answerCounts.smudge || 0;
  hit(z, 20);
  assert.equal(answerCounts.smudge, before + 1);
  assert.ok(z.stunTimer > 1);
  z.stunTimer = z.hurtTimer = 0;
  z._answerLeft = 0;
  seconds(WIPE_TIME + 1.2, () => { z.lungeRest = 99; });
  assert.equal(pencil.lines.includes(line), false);
}));

test('Smudge: a platform over it trembles, goes, and is drawn again', () => on(20, () => {
  const p = game.stageManager.platforms[0];
  const z = add('smudge', p.x + 20);
  const top = p.y - p.height;
  const stand = () => { game.player.x = p.x; game.player.y = top; game.player.vy = 0; game.player.isGrounded = true; z.lungeRest = 99; z.x = p.x + 20; };
  seconds(WIPE_WARNING * 0.6, stand);
  assert.ok(p._shaky > 0 && !(p._gone > 0), 'a warning first');
  seconds(WIPE_WARNING * 0.6, stand);
  assert.ok(p._gone > PLATFORM_GONE - 1);
  assert.equal(game.stageManager.getAllSolidPlatforms().includes(p), false);
  z.die();
  seconds(PLATFORM_GONE + 0.2);
  assert.equal(game.stageManager.getAllSolidPlatforms().includes(p), true);
}));

test('Copycat: it holds your last move and shrugs it off; any other move is the answer', () => on(27, () => {
  const z = add('copycat', 200);
  R.moved('combo_1');
  seconds(0.7);
  assert.equal(copied(z), 'punch');
  assert.ok(hit(z, 40) <= 5, 'the same move');
  const before = answerCounts.copycat || 0;
  assert.ok(hit(z, 40, { move: 'weapon_pencil', heavy: true }) >= 40 * ANSWERS.copycat.bonus - 1);
  assert.equal(answerCounts.copycat, before + 1);
  assert.equal(copied(z), null, 'it has to look again');
}));

test('Both new enemies come in alone the first time, with their answer over their head', () => {
  for (const [stage, type] of [[20, 'smudge'], [27, 'copycat']]) on(stage, () => {
    seconds(3, () => { game.player.iFrames = 1; game.player.x = 0; });
    assert.deepEqual(waves.zombies.map((z) => z.type), [type]);
    assert.ok(ANSWERS[type].lesson);
    assert.ok(SCENES[`foe_${type}`]);
  }, { crowd: true });
});

test('A secret boss fights without the rule of the stage it borrows, and the rule is back the next time', () => {
  const { log, warn } = console;
  console.log = console.warn = () => {};
  try {
    for (const { type, stage } of SECRET_BOSSES) {
      resetGlobalSystems();
      controller.mega.mode = 'campaign';
      controller.launchSecretBoss(type);
      const boss = waves.zombies.find((z) => z.type === type);
      seconds(3);
      assert.equal(game.stageManager.currentStage, stage);
      assert.equal(R.rule, null, `${type} fights without "${RULES[stage]?.name}"`);
      assert.equal(R.props.length, 0);
      assert.equal(R.open, true, 'and its exit waits for nobody but the boss');
      assert.equal(boss.isDead, false);
      if (!RULES[stage]) continue;
      controller.jumpToStage(stage, { freshStart: true, creative: false });
      seconds(0.2);
      assert.equal(R.rule, RULES[stage]);
    }
  } finally {
    Object.assign(console, { log, warn });
  }
});
