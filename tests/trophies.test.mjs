// The hall at the end, what stands there, the three secret bosses and the finale
// (trophies.js, finale.js, ending.js, room_gallery.js, statues2d.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFightSim, resetGlobalSystems } from './support/fight-sim.mjs';
import { createCanvasMock } from './support/stub-dom.mjs';
import { allies } from '../js/entities/allies.js?v=11.9';
import { save } from '../js/systems/save.js?v=11.9';
import { waves } from '../js/systems/waves.js?v=11.9';
import { BOSS_REGISTRY, SECRET_BOSSES, TROPHY_MONUMENT_ROWS } from '../3d/js/boss_registry.js?v=1.6';
import { leftToDo } from '../3d/js/ending.js?v=1.0';
import { finale } from '../3d/js/finale.js?v=1.0';
import { inPicture } from '../3d/js/last_frame.js?v=1.0';
import { FINDS, PICTURE, plateLines } from '../3d/js/room_gallery.js?v=1.0';
import { KNOCKS, SECRETS, foundCount, isFound, isWon, markFound, markWon, nextClue, onTrophy, secretHunt, standing, trophyRecord } from '../3d/js/trophies.js?v=1.0';
import { SCENES } from '../3d/js/story.js?v=2.2';
import { stageRules } from '../3d/js/stage_rules.js?v=1.9';
import { speech3d } from '../3d/js/speech3d.js?v=13.0';
import { drawStatues } from '../2d/statues2d.js?v=1.0';

const sim = createFightSim({ dom: true });
const { game, controller } = sim;
const DT = 1 / 60;
const fresh = (cleared = 0, trophies) => { save.data.highestStageCleared = cleared; save.data.best.bossRushTime = 0; if (trophies) save.data.trophies = trophies; else delete save.data.trophies; };
function quietly(fn) {
  const { log, warn } = console;
  console.log = console.warn = () => {};
  try { return fn(); } finally { Object.assign(console, { log, warn }); }
}
function run(frames, each) {
  for (let i = 0; i < frames; i++) { game.player.hp = game.player.maxHp; game.player.activeMove = null; each?.(i); game.update(DT); }
}
function visit(stage, options = {}) {
  resetGlobalSystems();
  controller.mega.mode = 'campaign';
  controller.jumpToStage(stage, { freshStart: true, creative: false, ...options });
  waves.zombies.length = waves.spawnQueue.length = 0;
}
/** One blow at the hidden thing. */
function strike() {
  const { player } = game;
  player.activeMove = { hitApplied: true };
  player.facing = Math.sign(secretHunt.prop.x - player.x) || 1;
  stageRules.blow(player, 'combo_1', 90, 10);
}

test('Trophies: the campaign puts bosses on their plinths, and the secret ones wait under a sheet', () => {
  fresh(0);
  assert.deepEqual([...new Set(TROPHY_MONUMENT_ROWS.map((m) => standing(m.bossType)))].sort(), ['sketch', 'veiled']);
  fresh(16);
  const won = TROPHY_MONUMENT_ROWS.filter((m) => standing(m.bossType) === 'won').map((m) => m.stage);
  assert.deepEqual(won, [5, 10, 11, 15, 16]);
  fresh(34);
  for (const m of TROPHY_MONUMENT_ROWS) assert.equal(standing(m.bossType), m.secret ? 'veiled' : 'won', m.label);
  markFound('chef_scorch');
  assert.equal(standing('chef_scorch'), 'sketch', 'found, and still to beat');
  markWon('chef_scorch');
  assert.equal(standing('chef_scorch'), 'won');
  assert.equal(isWon('nobody_boss'), false);
});

test('Trophies: a boss beaten somewhere else counts, four mercenaries are one trophy, and nothing is noted twice', () => {
  fresh(0);
  let calls = 0;
  onTrophy(() => { calls++; });
  calls = 0;
  assert.equal(markWon('mercenary_agent'), true);
  assert.equal(markWon('mercenary_primal'), false);
  assert.ok(isWon('mercenary_squad'));
  assert.equal(markFound('titan_boss'), false, 'only a secret can be found');
  markWon('victim_boss');
  assert.ok(isFound('victim_boss'), 'whoever beat it has found it');
  assert.ok(calls >= 3);
});

test('Trophies: a save from before the secrets keeps everything, and a finished boss rush has met all three', () => {
  const old = { version: 1, highestStageCleared: 12, best: {} };
  assert.deepEqual(trophyRecord(old), { won: [], found: [], finale: 0 });
  assert.equal(old.highestStageCleared, 12);
  assert.equal(foundCount({ best: { bossRushTime: 312 } }), 3);
  assert.equal(foundCount({ best: {}, trophies: 'broken' }), 0);
});

test('Secrets: one for each of the three, on a stage of its own, with a riddle, a line and a picture', () => {
  assert.deepEqual(Object.keys(SECRETS).sort(), SECRET_BOSSES.map((row) => row.type).sort());
  for (const [type, s] of Object.entries(SECRETS)) {
    assert.equal(s.stage, BOSS_REGISTRY.find((row) => row.type === type).stage, `${type} hides where it fights`);
    assert.equal(s.riddle.length, 2);
    assert.ok(SCENES[s.line] && FINDS[s.kind]);
    assert.ok(Math.abs(s.x) > 840 && s.x < 0, 'far from the way out');
  }
});

test('Secrets: nothing happens while somebody stands; then three knocks, and it is found for good', () => quietly(() => {
  for (const [type, { stage, x }] of Object.entries(SECRETS)) {
    fresh(stage - 1);
    visit(stage);
    waves.spawnQueue.push({ type: 'walker', delay: 99, packIndex: 0 });
    waves.spawnTimer = 9999;
    run(3);
    const { prop } = secretHunt;
    assert.ok(prop && stageRules.extras.includes(prop));
    game.player.x = prop.x + 60;
    strike();
    assert.equal(prop.knocks, 0, `${type}: not now`);
    waves.spawnQueue.length = 0;
    run(2, () => { game.player.x = prop.x + 60; });
    assert.ok(prop.quiet);
    for (let i = 1; i <= KNOCKS; i++) { game.player.x = x + 60; strike(); assert.equal(prop.knocks, i); }
    assert.ok(prop.open && isFound(type));
    assert.equal(nextClue()?.stage, { 18: 25, 25: 18, 33: 18 }[stage], 'and the menu asks for the next one');
    visit(stage);
    run(2);
    assert.ok(secretHunt.prop.open, 'open the next time');
  }
}));

test('Secrets: one knock per blow, and only from close by', () => quietly(() => {
  fresh(24);
  visit(25);
  run(3);
  const { prop } = secretHunt;
  game.player.x = prop.x + 400;
  strike();
  assert.equal(prop.knocks, 0);
  game.player.x = prop.x + 60;
  strike();
  stageRules.blow(game.player, 'combo_1', 90, 10);
  assert.equal(prop.knocks, 1);
}));

test('Secrets: nothing to find in creative, for a boss that borrows the stage, or on other stages', () => quietly(() => {
  fresh(30);
  visit(18, { creative: true });
  run(2);
  assert.equal(secretHunt.prop, null);
  visit(18, { secretBoss: true });
  run(2);
  assert.equal(secretHunt.prop, null);
  visit(9);
  run(2);
  assert.equal(stageRules.extras.length, 0);
}));

test('The last frame: whoever has joined is in it, and H4C3R only after the photo', () => {
  const at = (cleared, done = false) => ['orange', 'red', 'blue', 'chosen', 'purple', 'h4c3r'].filter(inPicture(cleared, done));
  assert.deepEqual(at(0), ['orange']);
  assert.deepEqual(at(3), ['orange', 'red', 'blue']);
  assert.deepEqual(at(34), ['orange', 'red', 'blue', 'chosen', 'purple']);
  assert.deepEqual(at(34, true), ['orange', 'red', 'blue', 'chosen', 'purple', 'h4c3r']);
});

test('The finale: they wait at the picture, talk, smile, and the photo is taken once', () => quietly(() => {
  fresh(34);
  resetGlobalSystems();
  controller.mega.mode = 'campaign';
  controller.jumpToStage(35, { freshStart: true });
  run(90);
  assert.equal(finale.phase, 'wait');
  const guests = allies.activeAllies.filter((a) => a.partying);
  assert.equal(guests.length, 7);
  assert.ok(guests.every((g) => Math.abs(g.x) > 50 && Math.abs(g.x) < 300), 'with a gap for Orange in the middle');
  run(20, () => { game.player.x = 0; });
  assert.equal(finale.phase, 'talk');
  let said = 0;
  for (let i = 0; i < 60 * 30 && finale.phase !== 'done'; i++) { run(1, () => { game.player.x = 0; }); said += speech3d.inScene() ? 1 : 0; if (finale.phase === 'smile') assert.equal(trophyRecord().finale, 0); }
  assert.ok(said > 60, 'they said something first');
  assert.ok(trophyRecord().finale > 0 && finale.flash > 0.9);
  const ctx = createCanvasMock();
  finale.drawFlash(ctx, 800, 400);
  run(70);
  assert.equal(finale.flash, 0);
  const taken = trophyRecord().finale;
  controller.jumpToStage(35, { freshStart: true });
  run(200, () => { game.player.x = 0; });
  assert.equal(trophyRecord().finale, taken, 'only once');
  assert.equal(finale.phase, 'done');
}));

test('The finale: before the end there is a visit, and no photo', () => quietly(() => {
  fresh(12);
  controller.jumpToStage(35, { freshStart: true });
  run(300, () => { game.player.x = 0; });
  assert.equal(finale.phase, '');
  assert.equal(trophyRecord().finale, 0);
}));

test('The hall: the prompt names whoever was beaten, sends to the stage of the others, and gives riddles for the rest', () => quietly(() => {
  fresh(12);
  controller.jumpToStage(35, { freshStart: true });
  const say = (i) => {
    const m = TROPHY_MONUMENT_ROWS[i];
    Object.assign(game.player, { x: m.x, y: m.y, vy: 0, isGrounded: true });
    controller.mega.updateStageToys(DT, game.player, [], game.camera, game.stageManager, 0);
    return controller.mega.nearbyTrophyPrompt;
  };
  assert.equal(say(0), '[E] REMATCH: TITAN UNDEAD');
  assert.equal(say(4), '[E] GO TO STAGE 16');
  assert.equal(say(12), 'STAGE 18: BEHIND THE LAST SHELF THERE IS A BELL');
  let launched = null;
  game.player._trophyRematchTriggered = true;
  controller.mega.updateStageToys(DT, game.player, [], game.camera, game.stageManager, 0, (m) => { launched = m; });
  assert.equal(launched, null, 'a sheet stays on');
  markFound('chef_scorch');
  assert.equal(say(12), '[E] FIGHT: CHEF SCORCH');
}));

test('The hall: statues, plates and finds paint, and leave the canvas as it was', () => {
  for (const [cleared, found] of [[0, []], [34, SECRET_BOSSES.map((r) => r.type)]]) {
    fresh(cleared, { won: [...found], found: [...found], finale: cleared ? 1 : 0 });
    const ctx = createCanvasMock();
    let depth = 0;
    for (const [k, d] of [['save', 1], ['restore', -1]]) { const f = ctx[k]; ctx[k] = (...a) => { depth += d; return f?.apply(ctx, a); }; }
    for (let i = 0; i < 18; i++) quietly(() => drawStatues(ctx, i / 10, 0));
    for (const kind of Object.keys(FINDS)) for (const open of [false, true]) FINDS[kind](ctx, { open, knocks: 1, guards: 2 });
    assert.equal(depth, 0);
  }
  assert.ok(PICTURE.x + PICTURE.w / 2 === 0);
  for (const m of TROPHY_MONUMENT_ROWS) assert.ok(plateLines(m.label).length <= 2 && plateLines(m.label).every((l) => l.length <= 12), m.label);
});

test('The results: what is left, most interesting first, never more than three', () => {
  fresh(34);
  const list = leftToDo({ secrets: 0, stars: 40 });
  assert.equal(list.length, 3);
  assert.match(list[0], /^3 secret bosses are still hidden\. Stage 18: Behind the last shelf there is a bell\.$/);
  assert.match(list[1], /62 more stars/);
  fresh(34, { won: [], found: Object.keys(SECRETS), finale: 1 });
  assert.doesNotMatch(leftToDo({ secrets: 3, stars: 102 }).join(' '), /hidden|stars/);
});
