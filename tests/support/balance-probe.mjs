// ============================================================================
// Balance probe: plays campaign stages with the scripted players of
// fight-sim.mjs and measures what a stage asks of them. scripts/balance-bench.mjs
// prints the table; tests/balance.test.mjs fails when a stage leaves its range.
//
//   masher   the 'brawler': walks in and mashes, wearing the upgrades a player
//            who spends SPEND_SHARE of the ink on offer would own by that stage.
//   careful  the 'dodger': no upgrades, reads every warning and avoids it.
//   lurer    the 'lurer': on stages with hazards, keeps one between itself and
//            the crowd and lets the arena do the work.
// ============================================================================
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

import { waves } from '../../js/systems/waves.js?v=11.7';
import { combat } from '../../js/systems/combat.js?v=11.7';
import { shop } from '../../js/systems/shop.js?v=11.7';
import { CHAPTERS, ROUTE, earnedMask } from '../../3d/js/route.js?v=1.8';
import { ARSENAL } from '../../3d/js/arsenal.js?v=1.8';
import { stageLog } from '../../3d/js/choices.js?v=1.8';
import { DIFFICULTIES, setDifficulty } from '../../3d/js/difficulty.js?v=1.0';
import { attackStage, createFightSim, median, runStageToClear, unreadableHits } from './fight-sim.mjs';

export const STAGE_COUNT = 34;
export const BOSS_STAGES = Object.freeze([5, 10, 11, 15, 16, 17, 19, 21, 22, 26, 33, 34]);
export const BOTS = Object.freeze(['masher', 'careful']);
/** Stages whose arena can hurt someone: beams, pools or fireworks. */
export const HAZARD_STAGES = Object.freeze([2, 4, 7, 8, 14, 18, 24, 25, 27, 28, 32]);
/** Always this many workers: a run's figures depend a little on the runs before it, so the split must not depend on the machine. */
const LANES = 4;
export const DIFFICULTY_IDS = Object.freeze(Object.keys(DIFFICULTIES));
const BOT_KIND = { masher: 'brawler', careful: 'dodger', lurer: 'lurer' };

/** Ink the enemies of each stage carry; the bench reports when a stage no longer matches. */
export const INK_OFFERED = Object.freeze([
  60, 70, 102, 166, 148, 172, 188, 192, 226, 408, 420, 148, 262, 316, 150, 180, 470, 246, 520,
  270, 560, 600, 244, 272, 242, 650, 300, 250, 246, 254, 314, 346, 640, 500
]);
export const SPEND_SHARE = 0.6;
/** What a sensible player buys first; the bot stops at the first upgrade it cannot afford. */
const SHOPPING_LIST = [
  'damage', 'max_hp', 'damage', 'lifesteal', 'max_hp', 'damage', 'speed', 'lifesteal', 'damage', 'max_hp',
  'lifesteal', 'damage', 'max_hp', 'speed', 'max_hp', 'super_charge', 'speed', 'speed', 'super_charge', 'ally_synergy'
];

export function inkBefore(stage) {
  let sum = 0;
  for (let i = 0; i < stage - 1; i++) sum += INK_OFFERED[i];
  return sum;
}

function goShopping(player, stage) {
  let ink = SPEND_SHARE * inkBefore(stage);
  for (const id of SHOPPING_LIST) {
    const up = shop.upgrades.find((u) => u.id === id);
    if (!up || up.level >= up.maxLevel) continue;
    const cost = shop.getCost(up);
    if (ink < cost) break;
    ink -= cost;
    up.level++;
    up.apply?.(player, up.level);
  }
  player.hp = player.maxHp;
}

/** One stage, one bot, one seed. */
export function probeStage(sim, stage, { bot = 'masher', seed = 1, maxTime = 120, difficulty = 'normal' } = {}) {
  setDifficulty(difficulty);
  const seen = new Map();
  let dodgesBefore = 0;
  let bar = 100;
  let ink = 0;
  const r = runStageToClear(sim, stage, {
    bot: BOT_KIND[bot],
    seed,
    maxTime,
    onStart: (run) => {
      if (bot === 'masher') goShopping(run.game.player, stage);
      combat.stageMaxCombo = 0;
      dodgesBefore = sim.controller.mega.perfectDodgeCount;
      bar = run.game.player.maxHp;
    },
    onFrame: () => {
      for (const z of waves.zombies) {
        let s = seen.get(z);
        if (!s) {
          seen.set(z, (s = { type: z.type, boss: Boolean(z.isBoss), stage: null, started: 0 }));
          ink += z.inkReward || 0;
        }
        const now = attackStage(z);
        if (now && !s.stage) s.started++;
        s.stage = now;
      }
    }
  });
  setDifficulty('normal');
  const { mega } = sim.controller;
  const mask = earnedMask(ROUTE[stage - 1], { ...stageLog.stats, damage: r.damage, time: r.time, combo: combat.stageMaxCombo, dodge: mega.perfectDodgeCount - dodgesBefore, toy: mega.stageToyUsed ? 1 : 0 });
  const enemies = {};
  const row = (type) => (enemies[type] ||= { count: 0, idle: 0, started: 0, landed: 0, damage: 0 });
  for (const s of seen.values()) {
    if (s.boss) continue;
    const e = row(s.type);
    e.count++;
    e.started += s.started;
    if (!s.started) e.idle++;
  }
  let hazards = 0;
  for (const h of r.hits) {
    const type = /\((\w+)/.exec(h.source)?.[1] || h.source.split(':')[0];
    if (enemies[type]) {
      enemies[type].landed++;
      enemies[type].damage += h.damage;
    } else if (type === 'hazard') hazards += h.damage;
  }
  return {
    stage, bot, seed, difficulty, cleared: r.cleared, time: r.time, damage: r.damage, bar,
    bars: r.damage / bar,
    ink, hazards, enemies, kills: r.kills, arenaKills: r.arena.kills,
    unreadable: unreadableHits(r, { bossOnly: false }).length,
    combo: combat.stageMaxCombo,
    stars: [2, 4].map((bit) => (mask & bit ? 1 : 0)), // the two bonus stars
    log: { ...stageLog.stats },
    errors: r.errors
  };
}

/** Ordinary stages of every length, for comparing weapons. */
export const WEAPON_STAGES = Object.freeze([4, 8, 13, 20, 27, 29, 31]);

/** Seconds it takes to clear WEAPON_STAGES with one weapon and nothing else, no upgrades. */
export function probeWeapon(sim, weapon, { seeds = 2, stages = WEAPON_STAGES } = {}) {
  let total = 0;
  for (const stage of stages) {
    total += median(Array.from({ length: seeds }, (_, i) => runStageToClear(sim, stage, {
      bot: 'armed', seed: i + 1, maxTime: 150,
      onStart: (run) => { run.game.player.weaponType = weapon; },
      onFrame: (run) => { run.game.player.weaponType = weapon; }
    }).time));
  }
  return total;
}

/** Medians over seeds for one stage and bot, with the enemy counts added up. */
export function summarize(rows) {
  const med = (key) => median(rows.map((r) => r[key]));
  const enemies = {};
  for (const r of rows) {
    for (const [type, e] of Object.entries(r.enemies)) {
      const sum = (enemies[type] ||= { count: 0, idle: 0, started: 0, landed: 0, damage: 0 });
      for (const k of Object.keys(sum)) sum[k] += e[k];
    }
  }
  return {
    stage: rows[0].stage,
    bot: rows[0].bot,
    runs: rows.length,
    cleared: rows.filter((r) => r.cleared).length,
    time: med('time'),
    damage: med('damage'),
    bars: med('bars'),
    meanBars: rows.reduce((n, r) => n + r.bars, 0) / rows.length, // steadier than a median when summed over a chapter
    ink: med('ink'),
    difficulty: rows[0].difficulty,
    hazards: med('hazards'),
    kills: rows.reduce((n, r) => n + r.kills, 0),
    arenaKills: rows.reduce((n, r) => n + r.arenaKills, 0),
    combo: med('combo'),
    stars: [0, 1].map((i) => rows.filter((r) => r.stars[i]).length / rows.length),
    unreadable: rows.reduce((n, r) => n + r.unreadable, 0),
    enemies,
    errors: rows.flatMap((r) => r.errors.map((e) => `stage ${r.stage} (${r.bot}, seed ${r.seed}): ${e.split('\n')[0]}`))
  };
}

function runJobs(jobs) {
  const sim = createFightSim({ dom: true });
  if (jobs[0]?.weapon) return jobs.map(({ weapon, seeds }) => ({ weapon, time: probeWeapon(sim, weapon, { seeds }) }));
  return jobs.map(({ stage, bot, seeds, firstSeed, difficulty }) => summarize(
    Array.from({ length: seeds }, (_, i) => probeStage(sim, stage, { bot, seed: firstSeed + i, difficulty }))
  ));
}

/**
 * Plays every stage with every bot, spread over worker threads.
 * @returns {Promise<Map<string, object>>} summaries keyed `${bot}:${stage}`
 */
export async function runBench({ seeds = 8, firstSeed = 1, stages = null, bots = BOTS, difficulty = 'normal', workers = LANES } = {}) {
  const list = stages || Array.from({ length: STAGE_COUNT }, (_, i) => i + 1);
  const jobs = [];
  for (const bot of bots) for (const stage of list) jobs.push({ stage, bot, seeds, firstSeed, difficulty });
  const out = new Map();
  for (const s of await deal(jobs, workers)) out.set(`${s.bot}:${s.stage}`, s);
  return out;
}

/** Deals the jobs out like cards, so no worker gets all the long ones. */
async function deal(jobs, workers) {
  const lanes = Math.max(1, Math.min(workers, jobs.length));
  const hands = Array.from({ length: lanes }, (_, i) => jobs.filter((_job, j) => j % lanes === i));
  const parts = await Promise.all(hands.map((hand) => new Promise((resolve, reject) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { balanceJobs: hand } });
    w.once('message', resolve);
    w.once('error', reject);
    w.once('exit', (code) => code && reject(new Error(`balance worker stopped with code ${code}`)));
  })));
  return parts.flat();
}

/** Seconds for WEAPON_STAGES with each weapon: [{ weapon, time }], fastest first. */
export async function runWeapons({ seeds = 3, workers = LANES } = {}) {
  return (await deal(Object.keys(ARSENAL).map((weapon) => ({ weapon, seeds })), workers)).sort((a, b) => a.time - b.time);
}

// ---------------------------------------------------------------------------
// The ranges. A stage outside its range fails tests/balance.test.mjs and
// `npm run bench -- --check`. After a change that is meant to move the balance,
// run the bench, read the table, and copy the new masher figures here.
// ---------------------------------------------------------------------------

/** Masher on Normal, medians: [seconds, health bars lost] for stages 1 to 34. */
export const REFERENCE = Object.freeze([
  [9, 0.9], [11, 0.7], [17, 0.7], [22, 1], [31, 1.3], [23, 1.1], [14, 1.1], [18, 1.1], [19, 1], [23, 0.6], [23, 0.5], [16, 0.7],
  [16, 0.3], [17, 0.6], [22, 0.6], [25, 0.8], [25, 0.2], [25, 1.3], [25, 0.5], [23, 1.4], [24, 0.8], [24, 0.9], [18, 0.7], [17, 0.6],
  [20, 0.7], [25, 0.7], [24, 1.5], [32, 1.3], [33, 1.3], [26, 0.2], [22, 1.2], [28, 1.1], [28, 1], [45, 0.9]
]);
export const CAMPAIGN_LIMITS = Object.freeze({
  masherSeconds: 850,       // 568 s before enemies asked questions, 15% on top for that, and bosses in three acts
  masherHurtStages: 12,     // stages that cost a masher a full health bar or more
  carefulDamage: 251,       // what a careful player lost over the campaign before that
  carefulStageDamage: 80,   // and at most on any one wave stage
  arenaShare: 0.25,         // of a luring player's knockouts on hazard stages
  masherStars: 10,          // of the 68 bonus stars; choices earn the others
  weaponSpread: 1.25        // slowest weapon over the fastest
});

export function stageRange(stage) {
  const [seconds, bars] = REFERENCE[stage - 1];
  return {
    seconds: [seconds * 0.7 - 2, seconds * 1.35 + 3],
    bars: [Math.max(0, bars * 0.5 - 0.3), bars * 1.6 + 0.5]
  };
}

const total = (rows, key) => rows.reduce((n, r) => n + r[key], 0);

/** Everything out of range in a bench on Normal, as sentences; empty when the balance holds. */
export function checkBench(results) {
  const rows = [...results.values()];
  const of = (bot) => rows.filter((r) => r.bot === bot);
  const out = rows.flatMap((r) => r.errors);
  for (const r of rows) {
    if (r.bot === 'masher' && r.cleared < r.runs) out.push(`stage ${r.stage}: the masher cleared ${r.cleared} of ${r.runs} runs`);
    if (r.unreadable) out.push(`stage ${r.stage} (${r.bot}): ${r.unreadable} hits came with too little warning`);
  }
  const between = (v, [lo, hi]) => v >= lo && v <= hi;
  for (const r of of('masher')) {
    const range = stageRange(r.stage);
    const show = ([lo, hi], digits) => `${Math.max(0, lo).toFixed(digits)} to ${hi.toFixed(digits)}`;
    if (!between(r.time, range.seconds)) out.push(`stage ${r.stage}: ${r.time.toFixed(0)} s for the masher, expected ${show(range.seconds, 0)}`);
    if (!between(r.bars, range.bars)) out.push(`stage ${r.stage}: ${r.bars.toFixed(2)} health bars lost by the masher, expected ${show(range.bars, 1)}`);
    if (Math.abs(r.ink - INK_OFFERED[r.stage - 1]) > INK_OFFERED[r.stage - 1] * 0.1) out.push(`stage ${r.stage}: enemies carry ${r.ink} ink, INK_OFFERED says ${INK_OFFERED[r.stage - 1]}`);
  }
  for (const r of of('careful')) {
    if (!BOSS_STAGES.includes(r.stage) && r.damage > CAMPAIGN_LIMITS.carefulStageDamage) out.push(`stage ${r.stage}: the careful player lost ${r.damage.toFixed(0)}, at most ${CAMPAIGN_LIMITS.carefulStageDamage}`);
  }
  if (of('masher').length === STAGE_COUNT) {
    const seconds = total(of('masher'), 'time');
    const hurt = of('masher').filter((r) => r.bars >= 1).length;
    if (seconds > CAMPAIGN_LIMITS.masherSeconds) out.push(`campaign: ${seconds.toFixed(0)} s of fighting, at most ${CAMPAIGN_LIMITS.masherSeconds}`);
    const stars = bonusStars(results, 'masher');
    if (stars >= CAMPAIGN_LIMITS.masherStars) out.push(`campaign: mashing earns ${stars.toFixed(1)} of the 68 bonus stars, fewer than ${CAMPAIGN_LIMITS.masherStars} allowed`);
    if (hurt < CAMPAIGN_LIMITS.masherHurtStages) out.push(`campaign: mashing costs a full health bar on ${hurt} stages, at least ${CAMPAIGN_LIMITS.masherHurtStages}`);
  }
  if (of('careful').length === STAGE_COUNT) {
    const lost = total(of('careful'), 'damage');
    if (lost > CAMPAIGN_LIMITS.carefulDamage) out.push(`campaign: the careful player lost ${lost.toFixed(0)}, at most ${CAMPAIGN_LIMITS.carefulDamage}`);
  }
  if (of('lurer').length === HAZARD_STAGES.length) {
    const share = arenaShare(results);
    if (share < CAMPAIGN_LIMITS.arenaShare) out.push(`arena: ${(share * 100).toFixed(0)}% of a luring player's knockouts, at least ${CAMPAIGN_LIMITS.arenaShare * 100}%`);
  }
  return out;
}

/** Bonus stars one player earns over the campaign, on average. */
export function bonusStars(results, bot) {
  return [...results.values()].filter((r) => r.bot === bot).reduce((n, r) => n + r.stars[0] + r.stars[1], 0);
}

export function arenaShare(results) {
  const rows = [...results.values()].filter((r) => r.bot === 'lurer');
  return total(rows, 'arenaKills') / Math.max(1, total(rows, 'kills'));
}

/** Where two neighbouring settings meet: chapters in which the easier one cost the masher as much as the harder one, on average. */
export function dialOverlaps(byDifficulty) {
  const out = [];
  for (let i = 1; i < DIFFICULTY_IDS.length; i++) {
    const [easy, hard] = [DIFFICULTY_IDS[i - 1], DIFFICULTY_IDS[i]];
    for (const c of CHAPTERS) {
      const bars = (id) => total([...byDifficulty[id].values()].filter((r) => r.bot === 'masher' && r.stage >= c.start && r.stage <= c.end), 'meanBars');
      if (!(bars(easy) < bars(hard))) out.push(`${c.name}: ${easy} ${bars(easy).toFixed(1)} bars, ${hard} ${bars(hard).toFixed(1)}`);
    }
  }
  return out;
}

if (!isMainThread && workerData?.balanceJobs) {
  parentPort.postMessage(runJobs(workerData.balanceJobs));
  process.exit(0);
}
