import assert from 'node:assert/strict';
import test from 'node:test';
import { MOVE_DEFINITIONS as moves } from '../js/entities/player.js?v=10.4';
import { StickFigureRenderer } from '../js/entities/stickman.js?v=10.4';
import { LINE_RADIUS, StickRig3D } from '../3d/js/models3d.js?v=11.8';

const [jab, cross, kick, axe, spin] = moves.combo;
const all = [...moves.combo, moves.uppercut, moves.slide, moves.airFlurry, moves.airChase, moves.grab];
const canvas = new Proxy({}, { get: (object, key) => object[key] ?? (() => {}) });

function state(move, phase = 'hit') {
  const contactPhase = move.contactTime / move.duration;
  const at = { chamber: contactPhase * .45, hit: contactPhase, follow: contactPhase + (1 - contactPhase) * .36, end: 1 };
  return {
    x: 0, y: 0, facing: 1, animTimer: 0, dt: 1 / 120,
    isGrounded: ![moves.uppercut, moves.airFlurry, moves.airChase].includes(move),
    pose: move.pose, actionPhase: at[phase] ?? phase, contactPhase
  };
}

function pose2d(move, phase, overrides, renderer = new StickFigureRenderer()) {
  renderer.draw(canvas, { ...state(move, phase), ...overrides });
  return structuredClone(renderer.boneScratch);
}

function pose3d(move, phase, overrides, rig = new StickRig3D()) {
  rig.update({ ...state(move, phase), ...overrides });
  return rig;
}

test('2D idle breathes smoothly with planted feet and a relaxed pencil hand', () => {
  const renderer = new StickFigureRenderer();
  let angle;
  renderer.drawWeapon = (_ctx, _hand, _type, a) => { angle = a; };
  for (const fps of [30, 60]) {
    const frames = Array.from({ length: 4 * fps + 1 }, (_, i) => {
      renderer.draw(canvas, {
        x: 200, y: 400, facing: 1, pose: 'idle', isGrounded: true,
        animTimer: i / fps, weaponType: 'pencil'
      });
      return { ...structuredClone(renderer.boneScratch), angle };
    });
    const first = frames[0];
    for (const [i, frame] of frames.entries()) {
      for (const key of ['footL', 'footR', 'hip', 'headRadius']) assert.deepEqual(frame[key], first[key], key);
      if (!i) continue;
      const prev = frames[i - 1];
      for (const key of ['head', 'neck', 'elbowL', 'elbowR', 'handL', 'handR']) {
        assert.ok(Math.hypot(frame[key].x - prev[key].x, frame[key].y - prev[key].y) < 4 / fps, key);
      }
      assert.ok(Math.abs(frame.angle - prev.angle) < .025 / fps);
    }
    const range = values => Math.max(...values) - Math.min(...values);
    const lift = range(frames.map(f => f.neck.y));
    assert.ok(lift > 2 && lift < 3.5);
    assert.ok(range(frames.map(f => f.head.y)) > 1.5);
    assert.ok(range(frames.map(f => f.handR.y)) < lift);
    assert.ok(Math.abs(frames.at(-1).neck.y - first.neck.y) < 1e-6);
  }
});

test('Punches extend on the contact tick even on the first render after a dropped frame', () => {
  for (const [move, hand] of [[jab, 'handL'], [cross, 'handR']]) {
    const chamber = pose2d(move, 'chamber');
    const hit = pose2d(move);
    assert.ok(hit[hand].x - chamber[hand].x > 25);
    assert.ok(hit.hip.x > chamber.hip.x && hit.head.x > hit.hip.x);
    assert.ok(pose2d(move, 'end')[hand].x < hit[hand].x - 20);

    const rig = pose3d(move);
    assert.ok(rig[hand].position.z > 1.2);
    const heels = rig._segEndpoints;
    const front = heels[17], rear = heels[29];
    for (const phase of ['chamber', 'follow', 'end']) {
      pose3d(move, phase, {}, rig);
      assert.ok(Math.abs(heels[16] - LINE_RADIUS) < 1e-6 && Math.abs(heels[28] - LINE_RADIUS) < 1e-6);
      assert.ok(Math.abs(heels[17] - front) < 1e-6 && Math.abs(heels[29] - rear) < 1e-6);
    }
    assert.ok(rig[hand].position.z < 1);
  }
});

test('A rising kick and downward axe kick have opposite follow-through with a planted support foot', () => {
  for (const [move, direction] of [[kick, 1], [axe, -1]]) {
    const hit = pose2d(move);
    const follow = pose2d(move, 'follow');
    assert.ok(hit.footL.x > 40 && hit.footL.y < -35);
    assert.ok((hit.footL.y - follow.footL.y) * direction > 3);
    const b = pose3d(move)._segEndpoints;
    assert.ok(b[17] > .9 && b[16] > 1);
    assert.ok(Math.abs(b[28] - LINE_RADIUS) < 1e-6);
    assert.ok((pose3d(move, 'follow')._segEndpoints[16] - b[16]) * direction > .05);
  }
});

test('A spin turns the limbs through depth and resolves in profile, leaving the aim and pencil intact', () => {
  const rig = new StickRig3D({ weaponType: 'pencil' });
  rig.root.rotation.y = -1.2;
  const b = rig._segEndpoints;
  for (const move of [spin, moves.grab]) {
    pose3d(move, state(move).contactPhase * .72, {}, rig);
    assert.ok(Math.abs(b[15]) > .4, 'the leg travels out of the side plane');
    pose3d(move, 'hit', { animTimer: 912 }, rig);
    assert.equal(rig.root.rotation.y, -1.2);
    assert.ok(Math.abs(b[15]) < .04 && b[17] > .9 && b[16] > 1.3);
    assert.ok(rig.handR.position.z < rig.headGroup.position.z && rig.handR.rotation.x < 0);
    const hit = pose2d(move);
    assert.ok(hit.handR.x < hit.head.x && hit.footL.x > 45 && hit.footR.x < -16);
    assert.ok(pose2d(move, 'follow').footL.y > hit.footL.y + 15);
    pose3d(move, 'follow', {}, rig);
    assert.ok(b[16] < 1 && Math.abs(b[15]) > .2);
    assert.equal(rig.handR.position.x, b[51]);
    assert.equal(rig.handR.position.z, b[53]);
  }
  rig.update({ pose: 'idle' });
  assert.equal(rig.chest.rotation.y, 0);
  assert.equal(rig.handR.rotation.y, 0);
  assert.equal(rig.weaponMeshR.position.y, 0);
});

test('The two air timings meet at full extension, the uppercut clears the head and the slide stays low', () => {
  for (const move of [moves.airChase, moves.airFlurry]) {
    const b = pose3d(move)._segEndpoints;
    assert.ok(b[17] > 1 && b[16] < b[1]);
    assert.ok(pose3d(move, 'follow')._segEndpoints[16] < b[16] - .2);
    assert.ok(pose2d(move).footL.x > 45);
  }
  const rising = pose3d(moves.uppercut);
  assert.ok(rising.handR.position.y > rising.headGroup.position.y);
  assert.ok(pose2d(moves.uppercut).handR.y < pose2d(moves.uppercut).head.y);
  assert.ok(pose3d(moves.slide).shoulderY < 1);
  assert.ok(pose2d(moves.slide).hip.y > -12);
});

test('Player clip sampling stays finite across the whole move and leaves enemy, hurt and weapon poses alone', () => {
  const rig = new StickRig3D();
  const renderer = new StickFigureRenderer();
  for (const move of all) {
    for (let i = 0; i <= 20; i++) {
      const s = state(move, i / 20);
      rig.update(s);
      renderer.draw(canvas, s);
      for (const p of Object.values(renderer.boneScratch)) {
        if (typeof p === 'object') assert.ok(Number.isFinite(p.x + p.y), move.id);
      }
      assert.ok(rig._segEndpoints.every(Number.isFinite), move.id);
    }
  }
  for (const overrides of [{ isHurt: true }, { pose: 'weapon_slash' }, { pose: 'attack_drill_thrust' }, { pose: 'run' }]) {
    const baseline = { ...overrides, contactPhase: null };
    assert.deepEqual(pose2d(jab, 'hit', overrides), pose2d(jab, 'hit', baseline));
    assert.deepEqual(pose3d(jab, 'hit', overrides)._segEndpoints, pose3d(jab, 'hit', baseline)._segEndpoints);
  }
  renderer.isZombie = true;
  assert.deepEqual(pose2d(jab, 'hit', {}, renderer), pose2d(jab, 'hit', { contactPhase: null }, renderer));
  const enemy = () => new StickRig3D({ isZombie: true });
  assert.deepEqual(pose3d(jab, 'hit', {}, enemy())._segEndpoints, pose3d(jab, 'hit', { contactPhase: null }, enemy())._segEndpoints);
});
