import test from 'node:test';
import assert from 'node:assert/strict';
import { WaveDirector } from '../js/systems/waves.js?v=11.5';
import { Zombie } from '../js/entities/zombies.js?v=11.5';
import { installSecretBossesOnWaves, MegaFeaturesController } from '../3d/js/gameplay_features.js?v=14.2';
import { extendCampaignFor3D } from '../3d/js/campaign3d.js?v=13.9';
import { installGameFeel } from '../3d/js/game_feel.js?v=3.7';
import { assignCreature, creatureFor, creaturePose, stageCreatureInfo } from '../3d/js/stage_creatures.js?v=1.1';
import { drawCreaturePortrait, dressCreature2D } from '../2d/stage_creatures2d.js?v=1.1';
import { createCanvasMock } from './support/stub-dom.mjs';

const stages = [2, 6, 7, 12, 23, 30];
installGameFeel();

test('each resident gets a real wave slot without adding enemies or replacing the underlying type', () => {
  const waves = new WaveDirector();
  extendCampaignFor3D({ loadStage() {} }, waves);
  installSecretBossesOnWaves(waves, z => dressCreature2D(z, { reducedMotion: true }));
  const ids = new Set();
  for (const stage of stages) {
    const { type, id } = stageCreatureInfo(stage);
    waves.startWave(stage);
    assert.ok(waves.spawnQueue.some(z => z.type === type));
    const player = { x: 0, encore: { stage } };
    const spawn = () => {
      const before = waves.zombies.length;
      waves.spawnZombie(type, player, 0);
      assert.equal(waves.zombies.length, before + 1);
      return waves.zombies.at(-1);
    };
    const z = spawn();
    ids.add(creatureFor(z));
    assert.equal(creatureFor(z), id);
    assert.equal(z.type, type);
    assert.equal(z.hp, new Zombie(0, 0, type, stage).hp);
    waves._creativeSpawnX = 0;
    assert.equal(creatureFor(spawn()), null);
    delete waves._creativeSpawnX;
    player.encore = null;
    assert.equal(creatureFor(spawn()), null, 'side mode');
    assert.equal(assignCreature({ type, isBoss: true }, stage), false);
    assert.equal(assignCreature({ type: 'walker' }, stage), false);
  }
  assert.equal(ids.size, stages.length);
});

function encounter(stage, x = 125, hz = 60) {
  const z = new Zombie(0, 0, stageCreatureInfo(stage).type, stage);
  z.isGrounded = true;
  z.gaitScale = 1;
  assignCreature(z, stage);
  const player = { x, y: 0, hits: 0, takeDamage() { this.hits++; } };
  const frames = n => {
    for (let i = 0; i < n; i++) z.update(1 / hz, 0, player, [], null, [], [z]);
  };
  return { z, player, frames };
}

test('paper folds and rattling lids extend their warnings once and heavy hits interrupt either', () => {
  for (const stage of [2, 6]) {
    const { z, player, frames } = encounter(stage, 100);
    frames(stage === 2 ? 25 : 42);
    const pose = creaturePose(z);
    assert.ok(pose.charging && pose.windup > .65 && pose.windup < 1);
    assert.equal(player.hits, 0);
    z.takeDamage(1, 1, 0);
    frames(1);
    assert.equal(creaturePose(z).charging, true, 'a light hit does not stop it');
    z.takeDamage(1, 1, 700, true);
    frames(1);
    assert.equal(creaturePose(z).charging, false, 'a heavy one does');
    assert.equal(z.crawlerDashTimer, 0);
  }
});

test('Cinder Newts bound low while Tab Moths rise above a normal leap', () => {
  for (const hz of [30, 60]) {
    for (const stage of [7, 12]) {
      const { z, frames } = encounter(stage, 165, hz);
      frames(Math.round(.57 * hz));
      assert.ok(stage === 7 ? z.y < -5 && z.y > -20 : z.y < -40);
      assert.ok(z.x > 20 && z.x < 110, 'launch does not multiply every frame');
    }
  }
});

test('Frost Pup glides harmlessly after missing a dash, brakes on contact or stun', () => {
  for (const hz of [30, 60]) {
    const miss = encounter(23, 125, hz);
    miss.frames(Math.round(.45 * hz));
    miss.player.x = -140;
    miss.frames(Math.round(.36 * hz));
    assert.ok(miss.z._skid > 0 && miss.z.vx > 0);
    assert.equal(miss.z.crawlerDashTimer, 0);
    assert.equal(miss.player.hits, 0);
    miss.z.applyStun();
    miss.frames(1);
    assert.equal(miss.z.vx, 0);
    const hit = encounter(23, 125, hz);
    hit.frames(Math.round(.6 * hz));
    assert.equal(hit.player.hits, 1);
    assert.ok(!hit.z._skid);
  }
});

test('Skip leaves a Bass Bat closer than its regular counterpart with equal damage and stun', () => {
  for (const is3D of [false, true]) {
    const mega = new MegaFeaturesController({ is3D });
    mega.spawnStageToys({ theme: 'music_player' });
    const toy = mega.stageToys[0];
    const bat = new Zombie(toy.x + 90, 0, 'runner', 30);
    const other = new Zombie(bat.x, 0, 'runner', 30);
    const far = new Zombie(toy.x + 300, 0, 'runner', 30);
    assignCreature(bat, 30);
    assignCreature(far, 30);
    mega.triggerStageToy(toy, {}, []);
    mega.advanceToyPulse(toy, .2, [bat, other, far]);
    assert.ok(bat.vx > 0 && bat.vx < other.vx);
    assert.equal(far.vx, other.vx, 'distant bat gets the ordinary pulse shove');
    assert.equal(bat.hp, other.hp);
    assert.ok(bat.stunTimer > 0);
    assert.equal(bat.stunTimer, other.stunTimer);
  }
});

test('portraits and 2D sprites draw distinct silhouettes and preserve the canvas transform', () => {
  const ctx = createCanvasMock();
  ctx.canvas = { width: 144, height: 108 };
  let depth = 0;
  ctx.save = () => depth++;
  ctx.restore = () => depth--;
  const shapes = new Set();
  for (const stage of stages) {
    const paths = [];
    ctx.ellipse = (...args) => paths.push(args);
    assert.equal(drawCreaturePortrait(ctx, stage), true);
    assert.ok(paths.length);
    shapes.add(JSON.stringify(paths));
    const { z } = encounter(stage);
    dressCreature2D(z, { reducedMotion: true });
    z.animTimer = 1;
    assert.equal(creaturePose(z, true).time, 0);
    z.draw(ctx);
    assert.equal(depth, 0);
  }
  assert.equal(shapes.size, stages.length);
  assert.equal(drawCreaturePortrait(ctx, 1), false);
});
