import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MegaFeaturesController } from '../3d/js/gameplay_features.js?v=14.3';
import { ENEMY_HIT_DEPTH, PLAYER_HIT_DEPTH, filterTargetsByDepth, wrapMeleeFeedback } from '../3d/js/game_feel.js?v=3.8';
import { ComboCam, wrapComboFinisher } from '../3d/js/combo_cam.js?v=2.9';
import { SaveSystem } from '../js/systems/save.js?v=11.6';
import { Player } from '../js/entities/player.js?v=11.6';
import { CampaignRoute } from '../3d/js/route_ui.js?v=2.6';
import { ENCORES } from '../3d/js/encore.js?v=1.1';
import { ROUTE, entry, totalStars } from '../3d/js/route.js?v=1.7';

test('a close-up releases near a hot pool or live laser without changing combat time', () => {
  function shot(stage, x = 0) {
    const cam = new ComboCam();
    cam.trigger('finisher', { player: { x, y: 0 }, target: { x: x + 10, y: 0 } });
    for (let i = 0; i < 24; i++) cam.update(1 / 60, stage);
    return cam;
  }
  const beam = { x: -10, width: 300, activeDuration: 1.5, cycleDuration: 3.2, timer: .8 };
  const safe = shot({ laserHazards: [beam] }, -650);
  assert.equal(safe.blend, 1);
  for (const stage of [{ lavaHazards: [{ cue: .4 }] }, { laserHazards: [beam] },
      { laserHazards: [{ ...beam, timer: 3.1 }] }]) {
    const cam = shot(stage);
    assert.equal(cam.blend, 0);
    assert.equal(cam.barsOn, false);
    assert.equal(cam.timeScale, safe.timeScale);
    assert.equal(cam.isActive, true);
  }
  assert.equal(shot({ laserHazards: [{ ...beam, timer: 2 }] }).blend, 1);
});

test('only ordinary attacks that can reach this depth award a 3D dodge', () => {
  const mega = new MegaFeaturesController({ is3D: true });
  const threat = { x: 60, y: 0, windupTimer: .2 };
  function roll(z, isBoss = false, projectiles, laserHazards) {
    const player = { x: 0, z: 25, y: 0, isRolling: true };
    mega.prevRollState = false;
    const before = mega.perfectDodgeCount;
    const result = mega.checkPerfectDodge(player, [{ ...threat, z: z + player.z, isBoss }], { projectiles }, { laserHazards });
    assert.equal(!!player.perfectCounterReady, result);
    assert.equal(mega.perfectDodgeCount, before + Number(result));
    return result;
  }
  for (const side of [-1, 1]) {
    assert.equal(roll(side * (ENEMY_HIT_DEPTH + 1)), false);
    assert.equal(roll(side * ENEMY_HIT_DEPTH), true);
    assert.equal(roll(side * 240, true), true);
  }
  assert.equal(roll(240, false, [{ isHostile: true, x: 5, y: -30 }]), true);
  assert.equal(roll(240, false, [], [{ x: -30, width: 60, timer: 0, activeDuration: 1 }]), true);
  mega.is3D = false;
  assert.equal(roll(240), true);
});

test('the Lava Core jump arc waits for a quiet ledge and leaves on movement', () => {
  for (const is3D of [false, true]) {
    const { mega, player } = start(7, { is3D });
    Object.assign(player, { x: 512, y: -164, vx: 0, isGrounded: true });
    const lower = foe(197);
    const wait = (dt, enemies = [lower]) => {
      mega.updateGameModes(dt, { currentStage: 7 }, { zombies: enemies }, player, 0);
      return mega.ledgeTarget;
    };
    assert.equal(wait(1), null);
    assert.equal(wait(1), lower);
    const point = {}, at = [];
    const camera = { worldToScreen(x, y) { return Object.assign(point, { x, y }); } };
    const ctx = new Proxy({ translate(x, y) { at.push(x, y); } }, { get: (obj, key) => obj[key] || (() => {}) });
    mega.drawLedgeHint(ctx, camera, player);
    assert.deepEqual(at, [512, -173], 'camera adapters reuse the same projected point');
    assert.equal(wait(.1, [lower, { ...foe(510), y: -164 }]), null);
    assert.equal(wait(1.5), lower);
    player.vx = -50;
    assert.equal(wait(.01), null);
    player.vx = 0;
    player.isGrounded = false;
    assert.equal(wait(2), null);
  }
});

test('a missed counter keeps its charge and does not damage a different lane', () => {
  const mega = new MegaFeaturesController({ is3D: true });
  const player = { x: 0, z: 0, perfectCounterReady: true, facing: 1 };
  let hits = 0;
  const z = { x: 60, y: 0, z: PLAYER_HIT_DEPTH + 1, takeDamage() { hits++; } };
  mega.onPlayerMeleeOrWeaponHit(player, [z], null);
  assert.equal(hits, 0);
  assert.equal(player.perfectCounterReady, true);
  z.z--;
  mega.onPlayerMeleeOrWeaponHit(player, [z], null);
  assert.equal(hits, 1);
  assert.equal(player.perfectCounterReady, false);
});

test('a 3D depth cue appears only for a near miss and clears on contact', () => {
  const player = new Player();
  player.z = 0;
  wrapMeleeFeedback(player, { filterTargets: filterTargetsByDepth });
  const z = { ...foe(), z: PLAYER_HIT_DEPTH + 1 };
  const jab = () => player.checkMeleeHits([z], 95, 22, 380, false, '#fff', null);
  assert.equal(jab(), false);
  assert.equal(player.laneMiss?.target, z);
  z.z = 0;
  assert.equal(jab(), true);
  assert.equal(player.laneMiss, null);
  z.z = 180;
  z.x = 600;
  assert.equal(jab(), false);
  assert.equal(player.laneMiss, null);
});

function start(stage, { replay = true, is3D = true } = {}) {
  const mega = new MegaFeaturesController({ is3D });
  const save = new SaveSystem(null);
  if (replay) save.data.best.route = { [stage]: { mask: 3, combo: 5, ms: 5000 } };
  const stageManager = { currentStage: stage, isObjectiveComplete: false };
  const player = new Player();
  const cam = new ComboCam({ enabled: false });
  wrapComboFinisher(player, () => cam);
  const game = { player, stageManager };
  const music = { replies: 0, answer() { this.replies++; } };
  const route = new CampaignRoute(game, mega, save, music);
  route.begin(false);
  function clear() {
    stageManager.isObjectiveComplete = true;
    route.finish(stage, 'B', 0);
    return entry(save.data, stage);
  }
  return { mega, player, route, save, music, clear };
}

const foe = (x = 70) => ({
  x, y: 0, z: 0, hp: 300, type: 'walker',
  takeDamage(d) { this.hp -= d; return d; },
  applyStun(t) { this.stunTimer = t; }
});

test('Encores are replay-only, independent of stars, and never awarded in side modes', () => {
  for (const scene of ROUTE) {
    const { route, player, mega, clear, save } = start(scene.stage, { replay: false });
    assert.ok(ENCORES[scene.stage][0]);
    assert.equal(route.encoreLabel, '');
    mega.encore.done = true;
    assert.equal(clear().encore, undefined);
    const count = totalStars(save.data);
    route.begin(false);
    assert.match(route.encoreLabel, /Encore/);
    assert.equal(player.encore.done, false);
    player.encore.done = true;
    player.isDead = true;
    assert.equal(clear().encore, undefined);
    player.isDead = false;
    route.begin(false);
    assert.equal(player.encore.done, false);
    player.encore.done = true;
    assert.equal(clear().encore, true);
    assert.equal(totalStars(save.data), count);
    route.begin(false);
    assert.equal(clear().encore, true);
    route.enterSideMode();
    assert.equal(mega.encore, null);
    assert.equal(player.encore, null);
  }
});

test('two different swings or a shield block cannot substitute for one clean double hit', () => {
  const { player, mega, music, route, clear } = start(1);
  const hit = targets => {
    player.activeMove = null;
    player.attackTimer = 0;
    player.executeLightCombo(targets, null);
    player.updateActiveMove(.16);
  };
  const blocked = { ...foe(), takeDamage() { return 0; } };
  hit([foe(), blocked]);
  hit([foe()]);
  assert.equal(mega.encore.done, false);
  hit([foe(), foe()]);
  assert.equal(mega.encore.done, true, 'contact detection is independent of cinematic camera settings');
  route.track(0);
  route.track(0);
  assert.equal(music.replies, 1);
  assert.equal(clear().encore, true);
});

test('the cart and wipe need confirmed damage within a single pass', () => {
  for (const is3D of [false, true]) {
    for (const [stage,theme,count] of [[25,'pencil_village',2],[31,'slides',3]]) {
      const { mega } = start(stage, { is3D });
      mega.spawnStageToys({ theme });
      const toy = mega.stageToys.at(-1);
      const send = (list) => {
        toy.cooldown = 0;
        mega.triggerStageToy(toy, { facing: 1 }, list);
        if (stage === 25) mega.ramWithWagon(toy, list, null);
        else mega.updateSlideWipe(2, list);
      };
      const few = Array.from({ length: count - 1 }, () => foe(toy.x));
      send(few);
      send([...few, { ...foe(toy.x), takeDamage() { return 0; } }]);
      assert.equal(mega.encore.done, false);
      send([...few, foe(toy.x)]);
      assert.equal(mega.encore.done, true);
    }
  }
});

test('Pause requires two different victims in the same freeze', () => {
  const { mega } = start(28);
  mega.spawnStageToys({ theme: 'video_studio' });
  const toy = mega.stageToys[0], z = foe();
  mega.triggerStageToy(toy, {}, []);
  mega.encore.strike('combo_1', z, {});
  mega.encore.strike('combo_2', z, {});
  assert.equal(mega.encore.done, false);
  toy.cooldown = 0;
  mega.triggerStageToy(toy, {}, []);
  mega.encore.strike('combo_1', foe(), {});
  assert.equal(mega.encore.done, false);
  mega.encore.strike('combo_2', z, {});
  assert.equal(mega.encore.done, true);
});

test('Skip and Chime follow-ups need a survivor of this pulse, before its stun expires', () => {
  for (const [stage, theme] of [[30,'music_player'],[27,'the_sift']]) {
    for (const id of ['uppercut', 'weapon_pencil']) {
      const { mega, route, clear } = start(stage);
      mega.spawnStageToys({ theme });
      const toy = mega.stageToys[0], z = foe();
      const pulse = () => {
        toy.cooldown = 0;
        mega.triggerStageToy(toy, { facing: 1 }, [z]);
        mega.advanceToyPulse(toy, .1, [z]);
      };
      pulse();
      assert.equal(route.stats(0).toy, 1);
      const run = mega.encore;
      assert.ok(run.note(z) > 0);
      run.strike(id, { ...z, _toyPulse: -1 }, {});
      if (stage === 30) run.strike('combo_1', z, {});
      assert.equal(run.done, false);
      mega.stageElapsed += 3;
      run.strike(id, z, {});
      assert.equal(run.done, false, 'unrelated stun does not bring back the note');
      pulse();
      run.strike(id, z, {});
      assert.equal(run.done, true);
      assert.equal(clear().encore, true);
      assert.equal(mega.encore, null);
    }
  }
});
