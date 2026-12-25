import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from '../3d/lib/three.module.min.js';
import { Game3D } from '../3d/js/game3d.js?v=14.6';
import { createCreatureRig, CreatureRig3D } from '../3d/js/creature_rigs.js?v=1.0';
import { assignCreature, stageCreatureInfo } from '../3d/js/stage_creatures.js?v=1.0';
import { hitFlashColor, setRigFlash, setRigShadows } from '../3d/js/rig_feel3d.js?v=1.1';
import { disposeHierarchy } from '../3d/js/models3d.js?v=11.9';
import { WORLD_TO_3D } from '../3d/js/physics3d.js?v=10.8';
import { Zombie } from '../js/entities/zombies.js?v=10.5';

const stages = [2, 6, 7, 12, 23, 30];
const model = z => Game3D.prototype.createEnemyRig3D(z);
const pose = r => r.body.children.map(o => [...o.position, ...o.quaternion, ...o.scale]);

test('each stage resident keeps its footprint, animation and attack tell in 3D', () => {
  for (const stage of stages) {
    const { type, id } = stageCreatureInfo(stage);
    const z = new Zombie(0, 0, type, stage);
    assert.equal(createCreatureRig(z), null, 'ordinary spawns fall through to the original model');
    assignCreature(z, stage);
    const r = model(z);
    assert.ok(r instanceof CreatureRig3D);
    assert.equal(r.kind, id);
    Object.assign(z, { isGrounded: true, vx: z.speed, animTimer: .1 });
    r.update(z, false);
    const box = new Box3().setFromObject(r.root, true);
    const clearance = r.flies ? 12 : 5;
    assert.ok(Math.abs(box.min.y) < clearance * WORLD_TO_3D, id + ' stays within its landing or hover height');
    assert.ok(Math.abs(box.max.y / WORLD_TO_3D - z.height) < 8, id + ' stays below the alert');
    const a = pose(r);
    z.animTimer = .31;
    r.update(z, false);
    assert.notDeepEqual(pose(r), a, id + ' animates a joint');
    r.update(z, true);
    const still = pose(r);
    z.animTimer = 1;
    r.update(z, true);
    assert.deepEqual(pose(r), still, id + ' honours reduced motion');
    z.windupTimer = .05;
    r.update(z, true);
    assert.notDeepEqual(pose(r), still, id + ' keeps the windup readable');
    disposeHierarchy(r.root);
  }
});

test('resident rigs share buffers but flash, freeze and shed shadows independently', () => {
  for (const stage of stages) {
    const z = new Zombie(0, 0, stageCreatureInfo(stage).type, stage);
    assignCreature(z, stage);
    const a = model(z), b = model(z);
    assert.ok(a.body.children.length <= 5, 'batch fixed details by joint');
    for (const [i, mesh] of a.body.children.entries()) {
      assert.equal(mesh.geometry, b.body.children[i].geometry);
      mesh.geometry.addEventListener('dispose', () => assert.fail('another mob still uses this mesh'));
    }
    setRigShadows(a, false);
    assert.ok(a.body.children.every(m => !m.castShadow));
    assert.ok(b.body.children.every(m => m.castShadow));
    setRigFlash(a, true);
    z.freezeTimer = .3;
    a.update(z, false);
    assert.equal(a.material.emissive.getHex(), hitFlashColor(a.material));
    assert.notEqual(b.material.emissive.getHex(), hitFlashColor(b.material));
    setRigFlash(a, false);
    a.update(z, false);
    assert.ok(a.material.emissiveIntensity > 0);
    z.freezeTimer = 0;
    a.update(z, false);
    assert.equal(a.material.emissiveIntensity, 0);
    disposeHierarchy(a.root);
    disposeHierarchy(b.root);
  }
});
