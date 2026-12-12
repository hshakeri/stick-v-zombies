import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVE_DEFINITIONS as moves, Player } from '../js/entities/player.js?v=10.3';
import { combat } from '../js/systems/combat.js?v=10.3';
import {
  ComboCam, COMBO_SUBJECT_TARGET, wrapComboFinisher, installComboCamHooks,
  getComboCamFrame2D, getComboCamPose3D, beginComboCamFrame2D, endComboCamFrame2D
} from '../3d/js/combo_cam.js?v=1.6';

function setup({ boss = false, blocked = false, x = 76, reducedMotion = false } = {}) {
  combat.combo = 3;
  const player = new Player(0, 0);
  const cam = new ComboCam({ getPlayer: () => player, reducedMotion });
  const system = { registerKill() {} };
  installComboCamHooks(() => cam, system, () => []);
  wrapComboFinisher(player, () => cam);
  const target = {
    x, y: 0, z: 10, height: 60, hp: boss ? 1 : 500, isBoss: boss,
    takeDamage(amount) {
      if (blocked) return 0;
      this.hp -= amount;
      if (this.hp <= 0) system.registerKill(this);
      return amount;
    }
  };
  function hit(def = moves.combo[4]) {
    const options = def.meteor ? { action: 'airChase', target } : {};
    assert.ok(player.beginMove(def, [target], null, options));
    player.updateActiveMove(def.contactTime);
  }
  return { player, target, cam, system, hit };
}

function advance(cam, frames) {
  for (let i = 0; i < frames; i++) cam.update(1 / 60);
}

test('Spin, meteor and boss jab carry through the close-up after gameplay recovers, at 30, 60 and 120 Hz', () => {
  for (const fps of [30, 60, 120]) for (const def of [moves.combo[4], moves.airChase, moves.combo[0]]) {
    const { player, target, cam, hit } = setup({ boss: def === moves.combo[0] });
    hit(def);
    // Keep the input neutral and isolate animation from world travel.
    player.vx = 0;
    player.isGrounded = !def.meteor;
    assert.equal(cam.shot.target, target);
    assert.equal(cam.strikePose(player).phase, def.contactTime / def.duration);
    let recovered = false;
    let priorPhase = 0;
    const hp = target.hp;
    const x = player.x;
    const duration = cam.shot.duration;
    for (let i = 0; i < Math.ceil(duration * fps) + 2; i++) {
      cam.update(1 / fps);
      player.updateActiveMove(cam.timeScale / fps);
      player.updatePose();
      if (!cam.isActive) break;
      const strike = cam.strikePose(player);
      assert.equal(strike.pose, def.pose);
      assert.ok(strike.phase > priorPhase && strike.phase <= 1);
      priorPhase = strike.phase;
      if (!player.activeMove && cam.blend > 0.5) {
        assert.equal(player.pose, def.meteor ? 'jump_rise' : 'idle');
        recovered = true;
      }
    }
    assert.ok(recovered, 'the move ends before the camera pulls out');
    assert.equal(cam.strikePose(player), null);
    assert.equal(player.x, x);
    assert.equal(target.hp, hp, 'no repeated contact');
  }
});

test('A dodge or follow-up takes over immediately and the previous kick cannot reappear', () => {
  for (const next of [{ isRolling: true }, { activeMove: { definition: moves.combo[0] } }, { isHurt: true }]) {
    const { player, cam, hit } = setup();
    hit();
    advance(cam, 14);
    assert.ok(cam.strikePose(player).dx > 0);
    Object.assign(player, next);
    assert.equal(cam.strikePose(player), null);
    Object.assign(player, { isRolling: false, activeMove: null, isHurt: false, pose: 'idle' });
    advance(cam, 22);
    assert.equal(cam.strikePose(player), null);
    assert.equal(cam.blend, 0);
  }
});

test('A dive landing carries weight through a kill, while an indirect kill frames only the fallen boss', () => {
  const landing = setup({ boss: true });
  landing.player.applyGroundSlamDamage([landing.target], 150, 48);
  advance(landing.cam, 35);
  assert.equal(landing.cam.strikePose(landing.player).pose, 'attack_slide');
  const { system, target, cam, player } = setup({ boss: true });
  system.registerKill(target);
  advance(cam, 18);
  assert.equal(cam.strikePose(player), null);
  assert.equal(getComboCamPose3D(cam, { px: 0, py: 0, pz: 0, tx: 2, ty: 0, tz: 0 }).subjects, COMBO_SUBJECT_TARGET);
  assert.equal(getComboCamFrame2D(cam, { px: 0, py: 0, tx: target.x, ty: 0 }).spanX, 0);
  advance(cam, 32);
  assert.equal(cam.blend, 0);
});

test('The ground shot rises and opens out, the aerial camera descends, and a 2D push unwinds', () => {
  const point = { px: 0, py: 0, pz: 0, tx: 2, ty: 0, tz: 0 };
  for (const def of [moves.combo[4], moves.airChase]) {
    const { cam, hit } = setup();
    hit(def);
    advance(cam, 13);
    const early = { ...getComboCamPose3D(cam, point) };
    const start = { ...getComboCamFrame2D(cam, point) };
    advance(cam, 28);
    const late = getComboCamPose3D(cam, point);
    const end = getComboCamFrame2D(cam, point);
    assert.ok((def.meteor ? early.y - late.y : late.y - early.y) > 0.45);
    assert.ok(Math.abs(early.x - late.x) > 2 && late.fov > early.fov);
    assert.ok(start.zoom - end.zoom > 0.5 && start.roll * end.roll < 0);
  }
});

test('A jab briefly tracks real damage, without slowing time or changing the follow camera', () => {
  const { hit, cam, target } = setup();
  hit(moves.combo[0]);
  advance(cam, 5);
  assert.equal(cam.impact.target, target);
  assert.ok(cam.punch > 0.4);
  assert.equal(cam.isActive, false);
  assert.equal(cam.timeScale, 1);
  const camera = { x: 0, y: -120, zoom: 1, shakeRotation: 0 };
  const before = { ...camera };
  assert.ok(beginComboCamFrame2D(camera, cam));
  assert.ok(camera.x > 0 && camera.zoom > 1);
  endComboCamFrame2D(camera);
  assert.deepEqual(camera, before);
  advance(cam, 17);
  assert.equal(cam.impact, null);
  for (const config of [{ x: 500 }, { blocked: true }]) {
    const miss = setup(config);
    miss.hit();
    assert.equal(miss.cam.impact, null);
    assert.equal(miss.cam.isActive, false);
  }
});

test('Movement lead eases into turns and clears with reduced motion or a stage reset', () => {
  const { player, cam, hit } = setup();
  player.vx = 400;
  player.vz = -380;
  advance(cam, 12);
  assert.ok(cam.stride > 0.7 && cam.depth < -0.7 && cam.speed > 0.7);
  player.vx *= -1;
  advance(cam, 1);
  assert.ok(cam.stride > 0);
  cam.reducedMotion = true;
  hit();
  advance(cam, 10);
  assert.ok(cam.isActive && cam.timeScale < 0.5);
  assert.equal(cam.impact, null);
  assert.equal(cam.strikePose(player).dx, 0);
  assert.deepEqual([cam.blend, cam.punch, cam.stride, cam.depth, cam.speed], [0, 0, 0, 0, 0]);
  cam.cancel();
  assert.equal(cam.strikePose(player), null);
});
