#!/usr/bin/env node
// ============================================================================
// Boss balance report: every Boss Rush boss fought headlessly by two scripted
// players, several times each (npm run sim).
//
//   brawler  walks in and mashes attack: time-to-kill and the damage a player
//            takes by face-tanking.
//   dodger   the careful player (tests/support/careful-bot.mjs): fights the
//            same way but reads every ring, lane, shot and laser it can see,
//            reacts after 0.25 s, and walks, jumps or rolls out of the way.
//            Its damage is what a careful player still takes; the report
//            lists those hits by attack at the end.
//
// "Warning" is how long an attack was visible (wind-up, cast or shot in
// flight) before it hit. Anything under 0.25 s cannot be reacted to. The
// tightest-warning and max-hit columns count the boss's own attacks; minions'
// shots and stage hazards are listed separately.
//
//   node scripts/fight-report.mjs [--seeds 5] [--round 2] [--json]
// ============================================================================
import {
  BOSS_RUSH_ROSTER,
  REACTION_TIME,
  createFightSim,
  median,
  runBossFight
} from '../tests/support/fight-sim.mjs';

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const seeds = Math.max(1, Number(flag('seeds', 5)) | 0);
const onlyRound = flag('round', null);
const asJson = args.includes('--json');

const sim = createFightSim({ dom: true });
const rows = [];
const problems = [];
for (const entry of BOSS_RUSH_ROSTER) {
  if (onlyRound && Number(onlyRound) !== entry.round) continue;
  const row = { round: entry.round, stage: entry.stage, boss: entry.label };
  const worstByAttack = new Map();
  const otherFast = new Map();
  const carefulHits = new Map();
  for (const bot of ['brawler', 'dodger']) {
    const runs = [];
    for (let seed = 1; seed <= seeds; seed++) runs.push(runBossFight(sim, { round: entry.round, bot, seed }));
    row[bot] = {
      kills: runs.filter((r) => r.killed).length,
      ttk: median(runs.map((r) => r.ttk)),
      damage: median(runs.map((r) => r.damageTaken)),
      maxHit: Math.max(0, ...runs.flatMap((r) => r.hits.filter((h) => h.fromBoss).map((h) => h.damage)))
    };
    for (const r of runs) {
      if (bot === 'dodger') {
        for (const h of r.hits) {
          const c = carefulHits.get(h.source) || { count: 0, damage: 0 };
          c.count++;
          c.damage += h.damage;
          carefulHits.set(h.source, c);
        }
      }
      for (const err of r.errors) problems.push(`${entry.label} (${bot}, seed ${r.seed}): ${err.split('\n')[0]}`);
      if (r.nanFrames) problems.push(`${entry.label} (${bot}, seed ${r.seed}): ${r.nanFrames} frames with NaN positions`);
      for (const h of r.hits) {
        const table = h.fromBoss ? worstByAttack : otherFast;
        const prev = table.get(h.source);
        if (!prev || h.warning < prev.warning) table.set(h.source, { warning: h.warning, damage: h.damage });
      }
    }
  }
  const attacks = [...worstByAttack.entries()].sort((a, b) => a[1].warning - b[1].warning);
  row.tightest = attacks[0] ? { attack: attacks[0][0], warning: attacks[0][1].warning } : null;
  row.unreadable = attacks.filter(([, v]) => v.warning < REACTION_TIME).map(([k, v]) => `${k} ${v.warning.toFixed(2)}s`);
  row.carefulHits = [...carefulHits.entries()]
    .sort((a, b) => b[1].damage - a[1].damage)
    .map(([source, c]) => ({ source, count: c.count, damage: c.damage }));
  row.minionUnreadable = [...otherFast.entries()]
    .filter(([, v]) => v.warning < REACTION_TIME)
    .map(([k, v]) => `${k} ${v.warning.toFixed(2)}s`);
  rows.push(row);
}

if (asJson) {
  console.log(JSON.stringify({ seeds, rows, problems }, null, 2));
} else {
  const pad = (v, n) => String(v).padEnd(n);
  const num = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '—');
  console.log(`Boss balance report (${seeds} seed${seeds === 1 ? '' : 's'} per bot; medians)\n`);
  console.log(
    pad('#', 3) + pad('stg', 4) + pad('boss', 26) +
    pad('brawl ttk', 10) + pad('dmg', 6) +
    pad('dodge ttk', 10) + pad('dmg', 6) + pad('kills', 7) + pad('max hit', 8) + 'tightest warning'
  );
  for (const r of rows) {
    const kills = `${r.brawler.kills + r.dodger.kills}/${seeds * 2}`;
    const tight = r.tightest ? `${num(r.tightest.warning, 2)}s ${r.tightest.attack}` : '—';
    console.log(
      pad(r.round, 3) + pad(r.stage, 4) + pad(r.boss, 26) +
      pad(`${num(r.brawler.ttk)}s`, 10) + pad(num(r.brawler.damage, 0), 6) +
      pad(`${num(r.dodger.ttk)}s`, 10) + pad(num(r.dodger.damage, 0), 6) +
      pad(kills, 7) + pad(Math.max(r.brawler.maxHit, r.dodger.maxHit), 8) + tight
    );
  }
  const unreadable = rows.filter((r) => r.unreadable.length);
  console.log(`\nBoss hits with under ${REACTION_TIME}s of warning: ${unreadable.length ? '' : 'none'}`);
  for (const r of unreadable) console.log(`  ${r.boss}: ${r.unreadable.join(', ')}`);
  const minions = rows.filter((r) => r.minionUnreadable.length);
  console.log(`Minion and stage hits with under ${REACTION_TIME}s of warning: ${minions.length ? '' : 'none'}`);
  for (const r of minions) console.log(`  ${r.boss}: ${r.minionUnreadable.join(', ')}`);
  const careful = rows.filter((r) => r.carefulHits.length);
  console.log(`What still hits a careful player (all ${seeds} dodger runs): ${careful.length ? '' : 'nothing'}`);
  for (const r of careful) {
    console.log(`  ${r.boss}: ${r.carefulHits.map((h) => `${h.source} ×${h.count} (${h.damage} HP)`).join(', ')}`);
  }
  console.log(`Errors or NaN: ${problems.length ? '' : 'none'}`);
  for (const p of problems.slice(0, 20)) console.log(`  ${p}`);
}
process.exitCode = problems.length ? 1 : 0;
