// Enemies that ask a question (3d/js/fight_questions.js) and the dial that says
// how many ask at once (3d/js/difficulty.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFightSim, resetGlobalSystems } from './support/fight-sim.mjs';
import { createCanvasMock } from './support/stub-dom.mjs';
import { DOOR_LIES, dropDoor } from '../3d/js/doorman.js?v=1.0';
import { Zombie } from '../js/entities/zombies.js?v=11.7';
import { projectiles } from '../js/entities/projectiles.js?v=11.7';
import { enforceWindupCap, isWindingUp } from '../3d/js/game_feel.js?v=3.9';
import { DIFFICULTIES, DIFFICULTY_SETTING, MIN_TELL, STORY_OFFER_LOSSES, StoryOffer, difficulty, setDifficulty, tellTime } from '../3d/js/difficulty.js?v=1.0';
import { stepWorldPlay } from '../3d/js/world_play.js?v=2.0';
import {
  ANSWERS, BREAKOUT, LUNGES, STUCK_TIME, TOUGHER_FROM, answerCounts, countAttackers, drawLesson, findAnswer, hasLearned, isCommitted,
  isHeavyMove, isStriking, lessonTarget, lessonText, loadAnswers, onPerfectDodge, resetAnswers, returnAcid, stageThreat, stopLunge, withStrike
} from '../3d/js/fight_questions.js?v=2.0';

createFightSim({ dom: true }); // installs the whole feel layer once
const CAM = { addShake() {}, addHitstop() {} };
const DT = 1 / 60;

function rig(type, distance = 200, wave = 1) {
  resetGlobalSystems();
  setDifficulty('normal');
  const z = new Zombie(0, 0, type, wave);
  Object.assign(z, { isGrounded: true, attackCooldown: 0, lungeRest: 0 });
  const player = {
    x: distance, y: 0, facing: -1, isDead: false, isRolling: false, iFrames: 0, superGainRate: 1, super: 0, hits: [],
    takeDamage(n) { this.hits.push(n); }, addSuper(n) { this.super += n; }
  };
  const list = [z];
  const step = (seconds = DT) => {
    for (let t = 0; t < seconds - 1e-9; t += DT) {
      stepWorldPlay(DT, { player, zombies: list, stageManager: {} });
      for (const e of list) {
        if (e.isDead) continue;
        const was = isWindingUp(e); // both editions hold the cap right after each update
        e.update(DT, 0, player, [], CAM, [], list, []);
        enforceWindupCap(e, list, was);
      }
    }
  };
  const until = (fn, limit = 3) => {
    for (let t = 0; t < limit; t += DT) {
      if (fn()) return t;
      step();
    }
    return assert.fail(`${type}: never happened`);
  };
  return { z, player, list, step, until };
}
const punch = (player, z, n = 8) => withStrike(player, 'combo_1', false, () => z.takeDamage(n, 1, 200));
const heavy = (player, z, move = 'weapon', n = 20) => withStrike(player, move, true, () => z.takeDamage(n, 1, 720, true));

test('Lunges: every kind warns for its whole tell, dashes from outside punch range, and stands open afterwards', () => {
  for (const [type, cfg] of Object.entries(LUNGES)) {
    const { z, player, until } = rig(type);
    until(() => isWindingUp(z));
    assert.ok(player.x - z.x > 150, `${type} starts out of punch range`);
    const warned = until(() => z.lungeTimer > 0);
    assert.ok(Math.abs(warned - cfg.tell) < 0.05 && cfg.tell >= 0.35 && cfg.tell <= 0.7, `${type}: ${warned.toFixed(2)} s of warning`);
    until(() => player.hits.length > 0, 0.5);
    assert.equal(player.hits.length, 1, `${type} hits once`);
    until(() => z.lungeOpen > 0, 0.5);
    assert.equal(isStriking(z), false);
    assert.ok(z.lungeRest > 0, `${type} rests before the next one`);
  }
});

test('Lunges: jumping over one is an answer', () => {
  const { z, player, until, step } = rig('walker');
  until(() => z.lungeTimer > 0);
  player.y = -90;
  step(0.5);
  assert.equal(player.hits.length, 0);
});

test('Commitment: punches hurt a lunging enemy and leave it coming; a heavy blow stops it', () => {
  for (const type of Object.keys(LUNGES)) {
    const a = rig(type);
    a.until(() => isCommitted(a.z));
    a.z.hp = a.z.maxHp = 500;
    a.z.hasShield = false;
    punch(a.player, a.z);
    assert.ok(a.z.hp < 500, `${type} is hurt`);
    assert.ok(isCommitted(a.z), `${type} keeps coming`);
    a.step();
    assert.ok(a.z.vy >= 0 && a.z.y === 0, `${type} stays planted`);

    const b = rig(type);
    b.until(() => isCommitted(b.z));
    b.z.hp = b.z.maxHp = 500;
    b.z.hasShield = false;
    heavy(b.player, b.z);
    b.step(0.1);
    assert.equal(isCommitted(b.z), false, `${type} is stopped`);
  }
  assert.equal(isHeavyMove('combo_4', true), false, 'the last punch of a combo is still a punch');
  assert.equal(isHeavyMove('uppercut', true), true);
});

test('Commitment: an air chase never teleports the player into an enemy that has landed', () => {
  const { z, player, step } = rig('walker', 600);
  player.airJuggleTarget = z;
  step();
  assert.equal(player.airJuggleTarget, null);
});

test('Big enemies swing back: a run of punches ends in their lunge', () => {
  for (const [type, hits] of Object.entries(BREAKOUT)) {
    const { z, player, step } = rig(type, 60);
    z.lungeRest = 99;
    z.attackCooldown = 99;
    z.hp = z.maxHp = 900;
    z.hasShield = false;
    step();
    for (let i = 0; i < hits; i++) {
      assert.equal(z.lungeTell === true, false, `${type}: ${i} hits`);
      punch(player, z);
      z.y = 0;
      z.isGrounded = true;
    }
    assert.equal(z.lungeTell, true, `${type} answers after ${hits}`);
    assert.ok(isWindingUp(z), 'with its warning');
  }
});

test('Attackers at once: two on Normal, one on Story, three on Hard', () => {
  for (const [id, cap] of [['story', 1], ['normal', 2], ['hard', 3]]) {
    const { list, step, player } = rig('walker', 0);
    setDifficulty(id);
    list.length = 0;
    for (const x of [-230, -200, -170, 170, 200, 230]) list.push(Object.assign(new Zombie(x, 0, 'walker', 1), { isGrounded: true, attackCooldown: 0, lungeRest: 0 }));
    let most = 0;
    for (let t = 0; t < 4; t += DT) {
      step();
      most = Math.max(most, countAttackers(null, list));
    }
    assert.equal(most, cap, id);
    assert.ok(player.hits.length > 0);
  }
  setDifficulty('normal');
});

test('Answers: each kind has one, it teaches once, and it pays more than hitting', () => {
  const cases = {
    crawler: ['dive', (r) => r.until(() => r.z._lungeTell || r.z.crawlerDashTimer > 0)],
    runner: ['uppercut', (r) => r.until(() => r.z._lungeTell || r.z.leapActive)],
    shieldbearer: ['weapon', (r) => r.until(() => r.z.lungeTell)],
    stalker: ['uppercut', (r) => { r.z._blinkedAt = 0.5; }]
  };
  for (const [type, [move, ready]] of Object.entries(cases)) {
    const r = rig(type, type === 'crawler' ? 140 : 200);
    r.z.hp = r.z.maxHp = 900;
    assert.equal(lessonText(r.z), ANSWERS[type].lesson);
    ready(r);
    heavy(r.player, r.z, move);
    assert.equal(answerCounts[type], 1, `${type} was answered`);
    assert.ok(900 - r.z.hp >= 20 * ANSWERS[type].bonus, `${type}: worth ${ANSWERS[type].bonus} times the hit`);
    assert.ok(r.player.super > 0 && r.z.stunTimer > 0);
    assert.ok(hasLearned(type));
    assert.equal(lessonText(r.z), null, 'and the lesson is over');
  }
});

test('Answers: a punch gives none, and neither does the right move at the wrong time', () => {
  const { z, player } = rig('crawler', 600);
  assert.equal(findAnswer(z, { move: 'dive', heavy: true, player }, 1), null, 'it is not dashing');
  z._lungeTell = true;
  assert.equal(findAnswer(z, { move: 'combo_1', heavy: false, player }, 1), null);
  assert.equal(findAnswer(z, { move: 'dive', heavy: true, player }, 1), ANSWERS.crawler);
});

test('Answers: rolling at the last moment buries a brute\'s fist', () => {
  const { z, player, until, step } = rig('brute');
  until(() => z.lungeTimer > 0);
  assert.equal(onPerfectDodge(player, [z]), true);
  player.y = -200;
  until(() => answerCounts.brute === 1);
  assert.ok(z.stunTimer > STUCK_TIME - 0.2);
  step(0.5);
  assert.equal(isCommitted(z), false);
});

test('Answers: a doorman loses its shield to a weapon, and a grab finishes the lesson', () => {
  const { z, player, until } = rig('doorman');
  z.hp = z.maxHp = 900;
  until(() => z.lungeTell);
  heavy(player, z);
  assert.equal(z.hasShield, false);
  assert.equal(hasLearned('doorman'), false, 'half the answer');
  assert.equal(lessonTarget([z], player), null, 'the lesson makes room for DOOR OFF! GRAB!');
  z.die(true);
  assert.ok(hasLearned('doorman'));
});

test('The Doorman: the door comes off, lies on the floor for a while and is gone', () => {
  const { z } = rig('doorman');
  const paint = () => {
    const ctx = createCanvasMock();
    const seen = { texts: [], depth: 0, scale: 1, stack: [] };
    ctx.save = () => { seen.depth++; seen.stack.push(seen.scale); };
    ctx.restore = () => { seen.depth--; seen.scale = seen.stack.pop() ?? 1; };
    ctx.scale = (x) => { seen.scale *= Math.sign(x) || 1; };
    ctx.fillText = (t) => seen.texts.push([t, seen.scale]);
    z.drawTypeSilhouette(ctx);
    assert.equal(seen.depth, 0);
    return seen.texts;
  };
  for (const facing of [1, -1]) {
    z.facing = facing;
    assert.deepEqual(paint(), [['NOPE', 1]], 'the sign never reads backwards');
  }
  z.hasShield = false;
  assert.deepEqual(paint(), [], 'no door without a blow that took it');
  z.animTimer = 5;
  dropDoor(z);
  z.x += 200;
  assert.deepEqual(paint(), [['NOPE', 1]]);
  assert.ok(Math.abs(z._door.x - z.x) > 150, 'it stays where it fell');
  z.animTimer += DOOR_LIES + 0.1;
  assert.deepEqual(paint(), []);
});

test('Answers: acid goes back to whoever spat it', () => {
  const { z, player } = rig('spitter', 60);
  z.x = 400;
  Object.assign(player, { x: 0, y: 0, facing: 1 });
  projectiles.projectiles.push({ type: 'acid', x: 40, y: -32, vx: -300, vy: 0, radius: 9, damage: 10, life: 2, isHostile: true });
  assert.equal(returnAcid(player, [z]), true);
  const p = projectiles.projectiles.at(-1);
  assert.ok(p.vx > 0 && p.isHostile === false && p.damage > 10);
  assert.equal(answerCounts.spitter, 1);
  Object.assign(p, { isHostile: true, x: -40 });
  assert.equal(returnAcid(player, [z]), false, 'acid behind the player is out of reach');
});

test('Answers: a lit bug launched by a heavy blow bursts among its friends', () => {
  const { z, player, list, until, step } = rig('boom_bug', 150);
  const friend = Object.assign(new Zombie(260, 0, 'walker', 1), { isGrounded: true, attackCooldown: 99, lungeRest: 99 });
  until(() => z.actionPhase === 'windup');
  punch(player, z, 9999);
  assert.ok(!z.isDead && z.actionPhase === 'windup', 'punching does not put it out');
  player.x = -400;
  heavy(player, z, 'uppercut');
  assert.ok(z.bombTimer > 0);
  list.push(friend);
  friend.x = z.x + 150;
  step(1);
  assert.ok(z.isDead && friend.hp < friend.maxHp, 'the friend is caught in it');
  assert.equal(player.hits.length, 0);
});

test('Lessons: remembered across visits, one at a time, and drawn without a canvas crash', () => {
  const { z, player } = rig('crawler', 100);
  const data = {};
  const save = { getSetting: (k, d) => data[k] ?? d, setSetting: (k, v) => { data[k] = v; } };
  loadAnswers(save);
  assert.equal(lessonTarget([z], player), z);
  player.x = 900;
  assert.equal(lessonTarget([z], player), null, 'only for one that is near');
  z._lungeTell = true;
  heavy(player, z, 'dive');
  resetAnswers();
  loadAnswers(save);
  assert.ok(hasLearned('crawler'));
  loadAnswers({ getSetting: () => ['crawler', 'nonsense', 4] });
  assert.ok(hasLearned('crawler') && !hasLearned('nonsense'));
  loadAnswers(null);
  const calls = [];
  const ctx = new Proxy({ measureText: () => ({ width: 80 }) }, { get: (t, k) => t[k] ?? ((...a) => calls.push([k, ...a])), set: () => true });
  drawLesson(ctx, 10, 20, 'JUMP');
  assert.ok(calls.some(([k, text]) => k === 'fillText' && text === 'JUMP'));
  drawLesson(null, 0, 0, 'x');
  const at = (...args) => {
    calls.length = 0;
    drawLesson(ctx, ...args);
    return calls.find(([k]) => k === 'fillText').slice(2);
  };
  const [cx, cy] = at(300, 100, 'JUMP', 1, 800, [{ left: 200, right: 400, top: 60, bottom: 130 }]);
  assert.ok(cx === 300 && cy > 130, 'it moves out from under a HUD panel');
  assert.equal(at(300, 100, 'JUMP', 1, 800, [{ left: 500, right: 600, top: 60, bottom: 130 }])[1], at(300, 100, 'JUMP')[1]);
  assert.ok(at(790, 100, 'JUMP', 1, 800)[0] < 760, 'and stays on screen');
});

test('Threat: grows with the stages, gently at first', () => {
  assert.ok(stageThreat(1) < 1 && stageThreat(10) > 1);
  for (let w = 2; w <= 34; w++) assert.ok(stageThreat(w) >= stageThreat(w - 1));
  assert.ok(stageThreat(34) <= 2.85);
  assert.ok(new Zombie(0, 0, 'walker', TOUGHER_FROM).maxHp > new Zombie(0, 0, 'walker', TOUGHER_FROM - 1).maxHp * 1.15);
});

test('stopLunge: ends a lunge once and leaves an idle enemy alone', () => {
  const { z, until } = rig('walker');
  assert.equal(stopLunge(z), false);
  z.lungeRest = 0;
  until(() => z.lungeTimer > 0);
  assert.equal(stopLunge(z, 1), true);
  assert.ok(z.stunTimer > 0 && !isStriking(z));
  assert.equal(stopLunge(null), false);
});

test('The dial: warnings never drop under a quarter second, and anything unknown is Normal', () => {
  assert.equal(setDifficulty('hard').id, 'hard');
  assert.ok(MIN_TELL >= 0.25);
  assert.equal(tellTime(0.1), MIN_TELL);
  for (const cfg of Object.values(LUNGES)) assert.ok(tellTime(cfg.tell) >= 0.25 && tellTime(cfg.tell) < cfg.tell);
  assert.equal(setDifficulty('nightmare'), DIFFICULTIES.normal);
  assert.equal(setDifficulty('toString'), DIFFICULTIES.normal);
  assert.equal(difficulty().id, 'normal');
  assert.equal(DIFFICULTY_SETTING, 'difficulty');
});

test('The dial: Story is offered after three losses on one stage, once, and never to someone on it', () => {
  setDifficulty('normal');
  const data = {};
  const save = { getSetting: (k, d) => data[k] ?? d, setSetting: (k, v) => { data[k] = v; } };
  const offer = new StoryOffer(save);
  const losses = (o, stage, n) => Array.from({ length: n }, () => o.lost(stage));
  assert.deepEqual(losses(offer, 7, STORY_OFFER_LOSSES + 3), [false, false, true, false, false, false]);
  assert.deepEqual(losses(offer, 8, 2), [false, false], 'other stages count on their own');
  assert.equal(new StoryOffer(save).offered.has(7), true);
  assert.deepEqual(losses(new StoryOffer(save), 7, 5), [false, false, false, false, false], 'never again on that stage');
  setDifficulty('story');
  assert.deepEqual(losses(new StoryOffer(save), 9, 5), [false, false, false, false, false]);
  setDifficulty('normal');
});
