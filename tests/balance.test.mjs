// The balance bench as a test: scripted players play all 34 stages, and a stage
// that leaves its range fails the build. The ranges and what they mean are in
// tests/support/balance-probe.mjs; `npm run bench` prints the whole table.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_STAGES, CAMPAIGN_LIMITS, DIFFICULTY_IDS, HAZARD_STAGES, REFERENCE, STAGE_COUNT, arenaShare, checkBench, dialOverlaps, runBench, stageRange
} from './support/balance-probe.mjs';

test('Balance: every stage stays in its range on Normal', async () => {
  const results = await runBench({ seeds: 4 });
  assert.equal(results.size, STAGE_COUNT * 2, 'both players finished every stage');
  for (const [k, v] of await runBench({ seeds: 4, stages: [...HAZARD_STAGES], bots: ['lurer'] })) results.set(k, v);
  assert.deepEqual(checkBench(results), []);
  assert.ok(arenaShare(results) >= CAMPAIGN_LIMITS.arenaShare, 'the arena does its share for a player who uses it');
});

test('Balance: Story, Normal and Hard never overlap, chapter by chapter', async () => {
  const byDifficulty = {};
  for (const difficulty of DIFFICULTY_IDS) byDifficulty[difficulty] = await runBench({ seeds: 4, bots: ['masher'], difficulty });
  assert.deepEqual(dialOverlaps(byDifficulty), []);
  const bars = DIFFICULTY_IDS.map((id) => [...byDifficulty[id].values()].reduce((n, r) => n + r.meanBars, 0));
  assert.ok(bars[1] > bars[0] * 1.5 && bars[2] > bars[1] * 1.15, `the settings are clearly apart (${bars.map((b) => b.toFixed(1)).join(' / ')} health bars)`);
  for (const id of DIFFICULTY_IDS) {
    for (const r of byDifficulty[id].values()) {
      assert.equal(r.cleared, r.runs, `${id}: stage ${r.stage} can be cleared`);
      assert.equal(r.unreadable, 0, `${id}: every hit on stage ${r.stage} was announced`);
    }
  }
});

test('Balance: the checker names a stage that drifts', () => {
  const row = (over) => ({ stage: 8, bot: 'masher', runs: 4, cleared: 4, errors: [], unreadable: 0, time: REFERENCE[7][0], bars: REFERENCE[7][1], ink: 192, damage: 0, ...over });
  const check = (over) => checkBench(new Map([['masher:8', row(over)]]));
  assert.deepEqual(check({}), []);
  assert.match(check({ time: stageRange(8).seconds[1] + 1 })[0], /stage 8: .* s for the masher/);
  assert.match(check({ bars: 0 })[0], /stage 8: 0\.00 health bars/);
  assert.match(check({ ink: 80 })[0], /carry 80 ink/);
  assert.match(check({ cleared: 3 })[0], /cleared 3 of 4/);
  assert.match(check({ unreadable: 1 })[0], /too little warning/);
  assert.equal(REFERENCE.length, STAGE_COUNT);
  assert.ok(BOSS_STAGES.every((s) => s >= 1 && s <= STAGE_COUNT));
});
