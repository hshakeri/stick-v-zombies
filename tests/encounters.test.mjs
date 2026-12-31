import assert from 'node:assert/strict';
import test from 'node:test';

import { WaveDirector } from '../js/systems/waves.js?v=11.7';
import { BOSS_REGISTRY } from '../3d/js/boss_registry.js?v=1.5';
import { extendCampaignFor3D } from '../3d/js/campaign3d.js?v=14.1';
import { paceEncounter } from '../3d/js/encounters.js?v=1.4';
import { isAttackThreat } from '../3d/js/gameplay_features.js?v=14.4';
import { createFightSim, runStageSmoke, unreadableHits } from './support/fight-sim.mjs';

function campaignDirector() {
  const director = new WaveDirector();
  extendCampaignFor3D({ loadStage() {} }, director);
  return director;
}

test('campaign pacing changes only intra-pack delays, preserving recipes and boss gates', () => {
  const director = campaignDirector();
  const bosses = new Set(BOSS_REGISTRY.filter(row => !row.secret).map(row => row.stage));
  const queueRecipe = director.queueWaveRecipe.bind(director);
  let raw;
  director.queueWaveRecipe = recipe => {
    queueRecipe(recipe);
    raw = structuredClone(director.spawnQueue);
  };
  for (let stage = 1; stage <= 34; stage++) {
    raw = null;
    director.startWave(stage);
    const queue = director.spawnQueue;
    assert.ok(queue.length, 'stage ' + stage);
    if (bosses.has(stage)) {
      // Some bosses enqueue directly instead of using a pack recipe.
      if (raw) assert.deepEqual(queue, raw);
      const sentinel = [{ packIndex: 0, delay: 0.31 }, { packIndex: 0, delay: 1 }];
      paceEncounter(stage, sentinel);
      assert.equal(sentinel[0].delay, 0.31);
      continue;
    }
    assert.equal(queue.length, raw.length);
    assert.notDeepEqual(queue, raw, 'pace stage ' + stage);
    for (const [i, entry] of queue.entries()) {
      assert.ok(entry.delay > 0 && entry.delay <= 1.25);
      assert.deepEqual({ ...entry, delay: raw[i].delay }, raw[i]);
      if (entry.packIndex !== queue[i + 1]?.packIndex) assert.equal(entry.delay, raw[i].delay);
    }
  }
});

test('new threats get a lead before their escort and the first ranged lesson stays readable', () => {
  const director = campaignDirector();
  for (const [stage, type] of [[1, 'walker'], [2, 'crawler'], [3, 'spitter'], [4, 'brute'],
    [6, 'boom_bug'], [12, 'stalker'], [12, 'doorman']]) {
    director.startWave(stage);
    const front = director.spawnQueue.find(entry => entry.type === type);
    assert.equal(director.spawnQueue.find(entry => entry.packIndex === front.packIndex), front);
    assert.ok(front.delay >= 1, type);
  }
  director.startWave(3);
  const ranged = director.spawnQueue.filter(entry => entry.type === 'spitter');
  assert.equal(new Set(ranged.map(entry => entry.packIndex)).size, ranged.length);
});

test('the bass drop accelerates in every pack and the perimeter guards arrive one heavy per pack', () => {
  const director = campaignDirector();
  for (const stage of [30, 32]) {
    director.startWave(stage);
    const packs = new Set(director.spawnQueue.map(entry => entry.packIndex));
    for (const index of packs) {
      const pack = director.spawnQueue.filter(entry => entry.packIndex === index);
      const heavies = pack.filter(entry => ['doorman', 'brute'].includes(entry.type));
      if (stage === 30) {
        assert.deepEqual(pack.slice(0, -1).map(entry => entry.delay), [1, 0.5, 0.25]);
        assert.ok(heavies.length <= 1);
      } else {
        assert.equal(heavies.length, 1);
      }
    }
  }
});

test('Perfect Dodge and the warning tracker follow a crawler through the full dash', () => {
  assert.ok(isAttackThreat({ crawlerDashTimer: 0.1 }));
  assert.equal(isAttackThreat({ crawlerDashTimer: 0 }), false);
  const run = runStageSmoke(createFightSim({ dom: true }), 3, { seconds: 30, seed: 7, render: false });
  assert.deepEqual(run.errors, []);
  assert.deepEqual(unreadableHits(run, { bossOnly: false }), []);
});
