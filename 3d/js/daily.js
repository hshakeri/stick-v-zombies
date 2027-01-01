// ============================================================================
// Today's page, the same in both editions: five stages and three perks, the
// same for everybody on a date. It needs no network and no account: the date is
// the seed, and only your own best is kept, on this device.
//
// There is no streak to keep up. A page that was missed is just gone, and the
// next one is waiting.
// ============================================================================
import { particles } from '../../js/engine/particles.js?v=11.9';
import { combat } from '../../js/systems/combat.js?v=11.9';
import { shop } from '../../js/systems/shop.js?v=11.9';
import { PERK_PAIRS, bestCounter, stageLog } from './choices.js?v=2.0';
import { computeStageRank, ROGUELIKE_PERKS } from './gameplay_features.js?v=14.6';
import { ROUTE } from './route.js?v=1.8';
import { RULES } from './rule_book.js?v=1.9';

/** One stage of each group, in this order. The last is a boss. */
const GROUPS = [[1, 2, 3, 4, 6, 7, 8, 9], [12, 13, 14, 18], [20, 23, 24, 25], [27, 28, 29, 30, 31, 32], [5, 10, 11, 15, 16, 17, 19, 21, 22, 26]];
export const PAGE_STAGES = GROUPS.length;
/** Everybody starts a page with the same upgrades. */
export const KIT = Object.freeze({ damage: 3, max_hp: 3, lifesteal: 1, speed: 1 });
const PAGES_KEPT = 30;

/** 2026-12-29, by the clock on the wall. */
export function dayKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

/** Numbers from 0 to 1 that depend only on the text. */
export function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The page of a day: { key, stages, perks }. */
export function pageFor(key) {
  const random = seeded(`page ${key}`);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const stages = [];
  for (const group of GROUPS) {
    // Two goals in a row would feel like the same stage twice.
    const last = stages.at(-1);
    const open = group.filter((s) => !(RULES[last]?.goal && RULES[s]?.goal));
    stages.push(pick(open));
  }
  const pair = pick(PERK_PAIRS); // two that work together, and a wild card
  const others = PERK_PAIRS.flatMap(([a, b]) => [a, b]).filter((id) => !pair.includes(id));
  return { key, stages, perks: [pair[0], pair[1], pick(others)] };
}

export const perkOf = (id) => ROGUELIKE_PERKS.find((p) => p.id === id);

export class DailyPage {
  /**
   * @param {object} own  { mega, save, start(stage), go(stage), player(), allies, brief({...}), done(result) }
   *   `start` begins a fresh run on a stage, `go` moves on to the next; both leave the campaign's save alone.
   */
  constructor(own) {
    Object.assign(this, own);
    this.active = false;
  }

  get best() { return this.save.data.best.daily?.[dayKey()] || null; }
  get page() { return pageFor(dayKey()); }

  begin(key = dayKey()) {
    this.run = { ...pageFor(key), at: 0, ms: 0, falls: 0, hurt: 0, results: [], counters: {} };
    this.mega.stopP2Mode?.();
    this.mega.resetRunState?.();
    this.mega.mode = 'daily';
    this.active = true;
    this.quietly(() => this.start(this.run.stages[0]));
    this.mega.mode = 'daily';
    const player = this.player();
    for (const [id, levels] of Object.entries(KIT)) {
      const up = shop.upgrades.find((u) => u.id === id);
      for (let i = 0; up && i < levels && up.level < up.maxLevel; i++) { up.level++; up.apply?.(player, up.level); }
    }
    for (const id of this.run.perks) this.mega.applyPerk(id, player, this.allies);
    particles.reset?.(); // three announcements at once are none
    player.hp = player.maxHp;
    this.keepCheckpoint?.();
    this.openStage();
  }

  openStage() {
    const { run } = this;
    this.clock = 0;
    this.cleared = this.wasDead = false;
    const stage = run.stages[run.at];
    this.brief({
      stage,
      heading: `Today’s page  ·  ${run.at + 1} of ${PAGE_STAGES}`,
      title: ROUTE[stage - 1].name,
      line: ROUTE[stage - 1].tip,
      hint: run.perks.map((id) => `${perkOf(id).icon} ${perkOf(id).name}`).join('   ')
    });
  }

  /** Every frame, with the world. */
  step(dt, { player, stageManager }) {
    if (!this.active) return;
    if (this.mega.mode !== 'daily') { this.active = false; return; } // another mode was started
    if (this.cleared || !player) return;
    this.clock += dt;
    if (player.isDead && !this.wasDead) this.run.falls++;
    this.wasDead = player.isDead === true;
    if (!stageManager.isObjectiveComplete || player.isDead) return;
    this.cleared = true;
    const { run } = this;
    const hurt = Math.round(player.stageDamageTaken || 0);
    run.results.push({ stage: run.stages[run.at], ms: Math.ceil(this.clock * 1000), hurt, rank: computeStageRank(this.clock, hurt, combat.stageMaxCombo).rank });
    run.ms += Math.ceil(this.clock * 1000);
    run.hurt += hurt;
    for (const [type, n] of Object.entries(stageLog.kinds || {})) run.counters[type] = (run.counters[type] || 0) + n;
  }

  /** Through the exit: the next stage of the page, or its end. */
  next() {
    const { run } = this;
    if (++run.at < PAGE_STAGES) {
      this.quietly(() => this.go(run.stages[run.at]));
      this.mega.mode = 'daily';
      this.openStage();
      return;
    }
    this.active = false;
    const old = this.save.data.best.daily?.[run.key];
    const better = !old || run.ms < old.ms;
    if (better) {
      const all = { ...this.save.data.best.daily, [run.key]: { ms: run.ms, falls: run.falls } };
      this.save.data.best.daily = Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, PAGES_KEPT));
      this.save.flush();
    }
    this.done({ key: run.key, results: run.results, ms: run.ms, falls: run.falls, hurt: run.hurt, perks: run.perks, counter: bestCounter(run.counters), better, old: old?.ms || null });
  }

  /** Loading a stage records it as reached; a page is no part of the campaign. */
  quietly(fn) {
    const { data } = this.save;
    const { highestStageCleared, checkpoint } = data;
    fn();
    data.highestStageCleared = highestStageCleared;
    data.checkpoint = checkpoint;
    this.save.write?.();
  }
}
