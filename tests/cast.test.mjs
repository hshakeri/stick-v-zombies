// Seven bosses of our own (2d/cast2d.js): every state they can be in draws, leaves the
// canvas as it was, shows a hit, and never writes backwards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvasMock } from './support/stub-dom.mjs';
import { drawCat, drawFoldwing, drawKaboom, drawLongError, drawNobody, drawScreenChunk, drawSleeper, drawTock } from '../2d/cast2d.js?v=1.2';
import { FoldwingBoss } from '../3d/js/campaign3d.js?v=14.5';
import { catPose } from '../3d/js/cat_pose.js?v=1.1';
import { LAST_BREATH } from '../3d/js/boss_acts.js?v=2.2';
import { GiantCatRig3D } from '../3d/js/cast_rigs3d.js?v=1.1';
import { Zombie } from '../js/entities/zombies.js?v=12.1';
import { LastPage, lastPage } from '../3d/js/last_page.js?v=1.0';
import { portraitFor } from '../3d/js/bubble_art.js?v=1.6';

globalThis.Path2D ??= class { constructor(d) { this.d = d; } };

const POSES = {
  kaboom: [drawKaboom, [{}, { walk: 2 }, { fuse: 0.5, shout: 0.8, swell: 1 }, { fuse: 1 }, { take: 2, facing: -1 }, { cold: true }]],
  cat: [drawCat, [{}, { walk: 2 }, { awake: 1, cross: 1, chonk: 1 }, { coil: 1 }, { stretch: 1, yell: 1 }, { raise: 1 }, { raise: 0.4, strike: 1, yell: 1 }, { dizzy: true }, { mask: 1, awake: 0.1 }, { cold: true }]],
  foldwing: [drawFoldwing, [{}, { flap: -1 }, { flap: 1 }, { breath: 1 }, { rage: true }]],
  sleeper: [drawSleeper, [{}, { walk: 2 }, { swing: 1 }, { swing: -1 }, { sonic: 1 }, { ears: 1 }, { awake: true }]],
  tock: [drawTock, [{}, { walk: 2 }, { still: true }, { slash: 1 }, { plunge: 1 }, { heat: 1, late: true }]],
  error: [drawLongError, [{}, { walk: 2 }, { jaw: 1, glitch: 1 }, { reach: -1, lift: true, chunks: 3 }, { chunks: 0, facing: -1 }]],
  nobody: [drawNobody, [{}, { cast: 1 }, { sweep: 1 }, { loud: true }]]
};

function sheet() {
  const ctx = createCanvasMock();
  const seen = { depth: 0, low: 0, fills: [], texts: [], mirrored: 1, stack: [] };
  ctx.save = () => { seen.depth++; seen.stack.push(seen.mirrored); };
  ctx.restore = () => { seen.depth--; seen.low = Math.min(seen.low, seen.depth); seen.mirrored = seen.stack.pop() ?? 1; };
  ctx.scale = (x) => { seen.mirrored *= Math.sign(x) || 1; };
  ctx.fill = () => seen.fills.push(ctx.fillStyle);
  ctx.fillRect = () => seen.fills.push(ctx.fillStyle);
  ctx.fillText = (t) => seen.texts.push([String(t), seen.mirrored]);
  for (const k of ['moveTo', 'lineTo', 'arc', 'ellipse', 'translate', 'rotate', 'strokeRect']) {
    ctx[k] = (...n) => { for (const v of n) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${k}(${n})`); };
  }
  return { ctx, seen };
}

test('The cast: every pose of every boss draws and leaves the canvas as it was', () => {
  for (const [name, [draw, poses]] of Object.entries(POSES)) {
    for (const pose of poses) {
      for (const t of [0, 0.4, 3.7, 61]) {
        const { ctx, seen } = sheet();
        draw(ctx, { t, ...pose });
        assert.equal(seen.depth, 0, `${name} ${JSON.stringify(pose)}`);
        assert.equal(seen.low, 0);
        assert.ok(seen.fills.length > 12, `${name} is there`);
      }
    }
  }
  const { ctx, seen } = sheet();
  drawScreenChunk(ctx, 10, 20, 48, 0.1);
  assert.equal(seen.depth, 0);
});

test('The cast: a hit turns a figure white, and only for that figure', () => {
  for (const [name, [draw]] of Object.entries(POSES)) {
    const hit = sheet();
    draw(hit.ctx, { t: 1, hurt: true });
    const calm = sheet();
    draw(calm.ctx, { t: 1 });
    const white = (s) => s.seen.fills.filter((c) => c === '#ffffff').length / s.seen.fills.length;
    assert.ok(white(hit) > white(calm) + 0.25, `${name}: ${white(hit).toFixed(2)} against ${white(calm).toFixed(2)}`);
  }
});

test('The cast: words are readable whichever way a boss faces', () => {
  for (const draw of [drawKaboom, drawLongError]) {
    for (const facing of [1, -1]) {
      const { ctx, seen } = sheet();
      ctx.scale(facing, 1); // what the fight does before it draws
      draw(ctx, { t: 1, facing });
      assert.ok(seen.texts.length > 0);
      assert.ok(seen.texts.every(([, m]) => m === 1), JSON.stringify(seen.texts));
    }
  }
});

test('The cast: Old Tock does not move at all while somebody looks', () => {
  const record = (t) => {
    const { ctx } = sheet();
    const log = [];
    for (const k of ['moveTo', 'lineTo', 'translate', 'rotate', 'ellipse']) ctx[k] = (...n) => log.push(k, ...n);
    drawTock(ctx, { t, walk: t * 9, still: true });
    return log;
  };
  assert.deepEqual(record(0.2), record(7.9));
});

test('The Giant Cat: it wakes up act by act, and goes back to bed when it is beaten', () => {
  const cat = new Zombie(0, 0, 'giant_cat', 16);
  const at = (act, more = {}) => {
    cat._acts = { act, open: 0, last: 0, ...more };
    return { ...catPose(cat) };
  };
  const [first, second, third] = [at(1), at(2), at(3)];
  assert.ok(first.awake < second.awake && second.awake < third.awake);
  assert.ok(first.cross === 0 && second.cross < third.cross);
  assert.deepEqual([first.chonk, second.chonk], [0, 1], 'CHONK MODE can be seen');
  assert.equal(at(3, { open: 1 }).dizzy, true);
  assert.equal(at(3, { last: LAST_BREATH }).mask, 0, 'the mask starts on its brow');
  const bed = at(3, { last: LAST_BREATH - 1 });
  assert.deepEqual([bed.mask, bed.cross, bed.dizzy], [1, 0, false]);
  assert.ok(bed.awake < first.awake);
});

test('The Giant Cat: its paw and its body show what it is about to do, in both editions', () => {
  const cat = new Zombie(0, 0, 'giant_cat', 16);
  const rig = new GiantCatRig3D();
  const look = () => {
    const pose = { ...catPose(cat) };
    rig.update({ animTimer: 1, cat: pose });
    return { ...pose, pawY: rig.pawFR.position.y, pawZ: rig.pawFR.position.z, bodyY: rig.body.position.y };
  };
  const still = look();
  cat.beginHeavyAction('cat_swipe');
  cat.actionTimer = cat.actionDuration * 0.1;
  const raised = look();
  assert.ok(raised.raise > 0.8 && raised.strike === 0 && raised.pawY > still.pawY + 1.5, 'a raised paw is the warning');
  cat.actionPhase = 'active';
  const across = look();
  assert.ok(across.strike === 1 && across.pawZ > raised.pawZ && across.pawY < raised.pawY);
  cat.actionPhase = 'idle';
  cat.beginHeavyAction('cat_pounce', 400);
  cat.actionTimer = 0.05;
  const low = look();
  assert.ok(low.coil > 0.8 && low.stretch === 0 && low.bodyY < still.bodyY - 0.2, 'it crouches first');
  cat.actionPhase = 'dash';
  const flying = look();
  assert.ok(flying.stretch === 1 && flying.coil === 0 && flying.bodyY > still.bodyY && flying.yell === 1);
  cat.actionPhase = 'idle';
  assert.equal(look().stretch, 0);
  for (const part of ['coil', 'raise', 'strike', 'stretch', 'yell']) assert.equal(look()[part], 0, part);
});

test('Foldwing: beaten, he is a page again, and the scrap falls out of it', () => {
  const page = new LastPage();
  const camera = { worldToScreen: (x, y) => ({ x, y }) };
  const stages = { currentStage: 19, stageTime: 40 };
  assert.equal(page.draw(sheet().ctx, camera, stages), false, 'nothing before he falls');
  page.fall(100, -120, 0);
  assert.equal(page.draw(sheet().ctx, camera, { ...stages, stageTime: 12 }, false, true), false, 'he waits while a perk is chosen');
  const fills = [];
  for (const age of [0, 0.4, 1, 2, 6]) {
    stages.stageTime = 40 + age;
    const { ctx, seen } = sheet();
    assert.equal(page.draw(ctx, camera, stages), true);
    assert.equal(seen.depth, 0);
    fills.push(seen.fills.length);
  }
  assert.ok(fills[4] > fills[0], 'the scrap comes out once the page is open');
  assert.equal(page.draw(sheet().ctx, camera, { currentStage: 20, stageTime: 1 }), false, 'and stays behind on his stage');
  const boss = new FoldwingBoss(60, 0);
  boss.takeDamage(1e9);
  assert.equal(lastPage.draw(sheet().ctx, camera, { currentStage: 19, stageTime: 3 }), true, 'the fight drops it');
});

test('The cast: each has a portrait for its lines', () => {
  for (const id of ['director_kaboom', 'giant_cat', 'foldwing', 'light_sleeper', 'old_tock', 'long_error', 'nobody']) {
    assert.ok(portraitFor(id), id);
  }
});
