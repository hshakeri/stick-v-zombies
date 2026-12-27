#!/usr/bin/env node
// The balance bench: scripted players play the whole campaign headlessly and
// this prints what each stage asked of them. Takes well under a minute.
//
//   npm run bench                          every stage on Normal, all three players
//   npm run bench -- --stages 4,8,28-32    only these stages
//   npm run bench -- --difficulty hard     another setting, or "all" to compare the three
//   npm run bench -- --seeds 8             more runs per stage (4 by default)
//   npm run bench -- --weapons             how long seven stages take with each weapon
//   npm run bench -- --json                the raw figures
//   npm run bench -- --check               exit 1 when a stage leaves its range
//
// The players, the ranges and what they mean: tests/support/balance-probe.mjs.
import { BOSS_STAGES, DIFFICULTY_IDS, HAZARD_STAGES, STAGE_COUNT, CAMPAIGN_LIMITS, arenaShare, bonusStars, checkBench, dialOverlaps, runBench, runWeapons } from '../tests/support/balance-probe.mjs';

function parseStages(text) {
  const out = new Set();
  for (const part of text.split(',')) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part.trim());
    if (!m) throw new Error(`cannot read the stages "${text}"`);
    for (let s = Number(m[1]); s <= Number(m[2] || m[1]); s++) if (s >= 1 && s <= STAGE_COUNT) out.add(s);
  }
  return [...out].sort((a, b) => a - b);
}

function parseArgs(argv) {
  const opts = { seeds: 4, stages: null, difficulty: 'normal', json: false, check: false, weapons: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--seeds') opts.seeds = Math.max(1, Number(argv[++i]) || 4);
    else if (a === '--stages') opts.stages = parseStages(argv[++i] || '');
    else if (a === '--difficulty') opts.difficulty = argv[++i];
    else if (a === '--json') opts.json = true;
    else if (a === '--weapons') opts.weapons = true;
    else if (a === '--check') opts.check = true;
    else throw new Error(`unknown option ${a}`);
  }
  if (opts.difficulty !== 'all' && !DIFFICULTY_IDS.includes(opts.difficulty)) throw new Error(`no setting called "${opts.difficulty}"`);
  return opts;
}

/** The three players on one setting; the lurer only where the arena can hurt someone. */
async function bench(opts, difficulty) {
  const { seeds, stages } = opts;
  const results = await runBench({ seeds, stages, difficulty });
  const hazards = HAZARD_STAGES.filter((s) => !stages || stages.includes(s));
  if (hazards.length) for (const [k, v] of await runBench({ seeds, stages: hazards, bots: ['lurer'], difficulty })) results.set(k, v);
  return results;
}

const sum = (rows, key) => rows.reduce((n, r) => n + r[key], 0);

function printTable(results, difficulty) {
  const stages = [...new Set([...results.values()].map((r) => r.stage))].sort((a, b) => a - b);
  console.log(`\n${difficulty.toUpperCase()}\n`);
  console.log('stage    masher: time  bars lost    careful: time  damage    arena knockouts when lured');
  for (const s of stages) {
    const m = results.get(`masher:${s}`);
    const c = results.get(`careful:${s}`);
    const l = results.get(`lurer:${s}`);
    const missed = (r) => (r.cleared < r.runs ? ` (${r.cleared}/${r.runs} cleared)` : '');
    console.log(`${String(s).padStart(4)}${BOSS_STAGES.includes(s) ? 'B' : ' '}${`${m.time.toFixed(0)} s`.padStart(14)}${m.bars.toFixed(2).padStart(11)}${missed(m)}`
      + `${`${c.time.toFixed(0)} s`.padStart(17)}${c.damage.toFixed(0).padStart(8)}${missed(c)}${l ? `${l.arenaKills} of ${l.kills}`.padStart(14) : ''}`);
  }
  const rows = (bot) => [...results.values()].filter((r) => r.bot === bot);
  console.log(`\n masher   ${sum(rows('masher'), 'time').toFixed(0)} s, ${sum(rows('masher'), 'bars').toFixed(1)} health bars lost, a full bar or more on ${rows('masher').filter((r) => r.bars >= 1).length} stages`);
  if (rows('masher').length === STAGE_COUNT) console.log(`          ${bonusStars(results, 'masher').toFixed(1)} of 68 bonus stars (careful ${bonusStars(results, 'careful').toFixed(1)})`);
  console.log(` careful  ${sum(rows('careful'), 'time').toFixed(0)} s, ${sum(rows('careful'), 'damage').toFixed(0)} damage taken`);
  if (rows('lurer').length) console.log(` lurer    ${(arenaShare(results) * 100).toFixed(0)}% of knockouts by the arena`);
  console.log(` hits with too little warning: ${sum([...results.values()], 'unreadable')}`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.weapons) {
    const list = await runWeapons();
    const spread = list.at(-1).time / list[0].time;
    for (const { weapon, time } of list) console.log(`${weapon.padEnd(16)}${time.toFixed(0).padStart(5)} s`);
    console.log(`\nThe slowest takes ${((spread - 1) * 100).toFixed(0)}% longer than the fastest; ${((CAMPAIGN_LIMITS.weaponSpread - 1) * 100).toFixed(0)}% is the limit.`);
    if (opts.check && spread > CAMPAIGN_LIMITS.weaponSpread) process.exitCode = 1;
    return;
  }
  const settings = opts.difficulty === 'all' ? DIFFICULTY_IDS : [opts.difficulty];
  const all = {};
  for (const id of settings) all[id] = await bench(opts, id);
  if (opts.json) console.log(JSON.stringify(Object.fromEntries(settings.map((id) => [id, [...all[id].values()]])), null, 1));
  else for (const id of settings) printTable(all[id], id);

  const problems = all.normal ? checkBench(all.normal) : [];
  if (settings.length > 1 && !opts.stages) {
    const overlaps = dialOverlaps(all);
    problems.push(...overlaps.map((o) => `difficulty: ${o}`));
    if (!opts.json) console.log(overlaps.length ? '' : '\nStory, Normal and Hard keep their order in every chapter.');
  }
  if (!opts.json) console.log(problems.length ? `\nOut of range:\n  ${problems.join('\n  ')}` : '\nEverything is in range.');
  if (opts.check && problems.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`balance-bench: ${err.message}`);
  process.exitCode = 1;
});
