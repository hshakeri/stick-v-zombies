// The bosses of our own (2d/cast2d.js): every state they can be in draws, leaves the
// canvas as it was, shows a hit, and never writes backwards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvasMock } from './support/stub-dom.mjs';
import { drawCat, drawFoldwing, drawKaboom, drawLongError, drawNobody, drawOrb, drawScreenChunk, drawSleeper, drawTitan, drawTock } from '../2d/cast2d.js?v=1.3';
import { FoldwingBoss } from '../3d/js/campaign3d.js?v=14.7';
import { catPose } from '../3d/js/cat_pose.js?v=1.3';
import { LAST_BREATH } from '../3d/js/boss_acts.js?v=2.4';
import { GiantCatRig3D, TitanRig3D } from '../3d/js/cast_rigs3d.js?v=1.2';
import { LuckyOrbRig3D } from '../3d/js/orb_rig3d.js?v=1.0';
import { orbPose, paintPrize, reelKey } from '../3d/js/orb_pose.js?v=1.0';
import { paintScreen, screenKey, titanPose } from '../3d/js/titan_pose.js?v=1.0';
import { LuckyOrb } from '../js/entities/lucky_orb.js?v=12.3';
import { Zombie } from '../js/entities/zombies.js?v=12.3';
import { LastPage, lastPage } from '../3d/js/last_page.js?v=1.0';
import { portraitFor } from '../3d/js/bubble_art.js?v=1.7';

globalThis.Path2D ??= class { constructor(d) { this.d = d; } };

const TITAN = { walk: 0, raise: 0, slam: 0, crouch: 0, rise: 0, fall: 0, load: 0, act: 0, shout: 0, off: 0, dark: 0, dizzy: false, facing: 1, cold: false };
const ORB = { reel: 'look', spin: 0, air: 0, squash: 0, open: 0.05, hands: 0, push: 0, shake: 0, act: 0, off: 0, dizzy: false, facing: 1, cold: false };
const from = (draw, base) => (ctx, pose) => draw(ctx, { ...base, ...pose });

const POSES = {
  titan: [from(drawTitan, TITAN), [{}, { walk: 2 }, { raise: 1, load: 1, shout: 0.5 }, { slam: 1, shout: 1 }, { crouch: 1 }, { rise: 1 }, { fall: 1, act: 1 }, { act: 2, facing: -1 }, { dizzy: true }, { off: 1, dark: 1 }, { cold: true }]],
  orb: [from(drawOrb, ORB), [{}, { reel: 'spin', squash: 0.5, push: 0.4 }, { reel: 'dash', push: 1 }, { reel: 'dash', spin: 2, air: 1, open: 0 }, { reel: 'gift', open: 1, hands: 1 }, { reel: 'gift', hands: -0.6 }, { act: 2 }, { reel: 'cross', dizzy: true }, { reel: 'zero', off: 1, facing: -1 }, { cold: true, shake: 1 }]],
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
  for (const draw of [drawKaboom, drawLongError, from(drawOrb, ORB)]) {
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

test('The Titan: his screen shows how far the blow has loaded, and it is full when the fists come down', () => {
  const titan = new Zombie(0, 0, 'titan_boss', 5);
  const still = { ...titanPose(titan) };
  assert.deepEqual([still.load, still.raise, still.slam], [0, 0, 0]);
  titan.beginHeavyAction('titan_smash');
  let before = -1;
  const pictures = new Set();
  let landed = false;
  titan.titanSmash = () => { landed = true; };
  for (let i = 0; i < 120 && !landed; i++) {
    const p = titanPose(titan);
    assert.ok(p.load >= before && p.raise === p.load && p.slam === 0, 'the bar never runs back');
    before = p.load;
    pictures.add(screenKey(p));
    titan.updateHeavyAction(1 / 60, [], null);
  }
  assert.ok(landed && before > 0.95, `full at the blow: ${before}`);
  assert.ok(pictures.size <= 12, `${pictures.size} paintings for one wind-up in 3D`);
  const down = titanPose(titan);
  assert.ok(down.slam > 0.9 && down.raise === 0);
});

test('The Titan: a face for every act, one for being open, and a picture that goes out at the end', () => {
  const titan = new Zombie(0, 0, 'titan_boss', 5);
  const at = (act, more = {}) => { titan._acts = { act, open: 0, last: 0, ...more }; return { ...titanPose(titan) }; };
  const faces = [at(1), at(2), at(3), at(2, { open: 1 })];
  assert.equal(new Set(faces.map(screenKey)).size, 4);
  const colours = faces.slice(0, 3).map((p) => { const { ctx, seen } = sheet(); paintScreen(ctx, p); assert.equal(seen.depth, 0); return seen.fills[0]; });
  assert.equal(new Set(colours).size, 3, 'blue, violet, red');
  let out = 0;
  for (let i = 0; i < 60; i++) { titan.animTimer = i / 20; if (at(3, { last: LAST_BREATH - 2 }).dark > 0.55) out++; }
  assert.ok(out > 15 && out < 58, `it flickers: dark in ${out} of 60 looks`);
});

test('The Titan in 3D: fists overhead, then in the floor in front of him, and a head that fits the picture', () => {
  const rig = new TitanRig3D();
  const look = (pose) => { rig.update({ animTimer: 1, titan: { t: 1, ...TITAN, ...pose } }); return rig.arms.map(({ fist }) => fist.position.clone()); };
  const rest = look({});
  const up = look({ raise: 1, load: 1 });
  const down = look({ slam: 1 });
  for (const i of [0, 1]) {
    assert.ok(rest[i].y < 0.8, 'on his knuckles');
    assert.ok(up[i].y > 5 && up[i].z < -0.5, 'behind his face, which has to be seen');
    assert.ok(down[i].y < 0.8 && down[i].z > 2);
  }
  assert.ok(up[0].x < 0 && up[1].x > 0);
  rig.update({ animTimer: 1 });
  for (const { upper, lower } of rig.arms) for (const m of [upper, lower]) assert.ok(m.scale.toArray().every((v) => Number.isFinite(v) && v > 0));
});

test('The Lucky Orb: the reels spin, and stop on what it really does next', () => {
  const orb = new LuckyOrb(300, 0);
  const player = { x: -200, y: 0, vx: 0, isDead: false, isRolling: true, radius: 20 };
  const ends = { roll_active: 'dash', drop_active: 'gift' };
  const seen = { dash: 0, gift: 0 };
  let last = null;
  let spun = false;
  for (let i = 0; i < 60 * 40; i++) {
    if (i === 60 * 18) orb.hp = orb.maxHp * 0.4; // the second half of the fight, too
    orb.update(1 / 60, 0, player, [], null, [], [], []);
    const p = orbPose(orb);
    if (orb.state.endsWith('_windup')) {
      if (p.reel === 'spin') { assert.ok(last === null || last === 'spin', 'no second thoughts'); spun = true; }
      last = p.reel;
    } else if (ends[orb.state]) {
      if (last) { assert.ok(spun, 'it spins first'); assert.equal(last, ends[orb.state]); seen[last]++; }
      assert.equal(p.reel, ends[orb.state]);
      last = null;
      spun = false;
    }
  }
  assert.ok(seen.dash >= 4 && seen.gift >= 3, JSON.stringify(seen));
});

test('The Lucky Orb: the reels stand still long enough to be read', () => {
  const orb = new LuckyOrb(300, 0);
  for (const [state, duration] of [['roll_windup', 0.56], ['drop_windup', 0.7]]) { // the shortest ones
    Object.assign(orb, { state, stateDuration: duration, stateTimer: duration });
    let still = 0;
    for (; orb.stateTimer > 0; orb.stateTimer -= 1 / 60) if (orbPose(orb).reel !== 'spin') still += 1 / 60;
    assert.ok(still > 0.3, `${state}: ${still.toFixed(2)} s`);
  }
  assert.equal(reelKey({ reel: 'look', act: 0, t: 1 }), reelKey({ reel: 'look', act: 0, t: 9 }), 'a still reel is painted once');
});

test('The Lucky Orb in 3D: it keeps its hat, and the falling prizes are three different ones', () => {
  const rig = new LuckyOrbRig3D();
  for (const pose of [{}, { reel: 'dash', spin: 4, air: 1, open: 0 }, { reel: 'gift', open: 1, hands: 1 }, { dizzy: true, reel: 'cross' }]) {
    rig.update({ animTimer: 2, orb: { t: 2, ...ORB, ...pose } });
    assert.ok(rig.hat.position.y > rig.ball.position.y + 1.2, JSON.stringify(pose));
    assert.equal(rig.halo[0].visible, Boolean(pose.dizzy));
  }
  const looks = [0, 1, 2].map((i) => { const { ctx, seen } = sheet(); paintPrize(ctx, i, 21); assert.equal(seen.depth, 0); return seen.fills.join(); });
  assert.equal(new Set(looks).size, 3);
});
