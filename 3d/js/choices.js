// ============================================================================
// Choices that cost something, the same in both editions.
//
//   Forks   three upgrade lines go one of two ways. The levels stay bought, and
//           between stages the player can change their mind for free.
//   Perks   the eight added here come in pairs with the eight older ones: both
//           halves together do a little more (gameplay_features.js offers them).
//   Moves   how many different moves have landed on this stage, for the stars.
//
// frame_pipeline.js steps this with the world.
// ============================================================================
import { particles } from '../../js/engine/particles.js?v=12.4';
import { combat } from '../../js/systems/combat.js?v=12.4';
import { resetArsenal } from './arsenal.js?v=2.5';
import { bossActs } from './boss_acts.js?v=2.5';
import { ANSWERS, answerCounts } from './fight_questions.js?v=2.7';
import { hasPair, hasPerk } from './perk_state.js?v=1.0';
import { arenaCounts } from './world_play.js?v=2.7';

const FORK_SETTING = 'upgradeForks';

/** upgrade id -> its two ways. add(player, 1) gives a level, add(player, -1) takes it back. */
export const FORKS = Object.freeze({
  max_hp: [
    { name: 'Thick Skin', desc: '+25 maximum HP and a full heal.', add: (p, n) => { p.maxHp += 25 * n; p.hp = n > 0 ? p.maxHp : Math.min(p.hp, p.maxHp); } },
    { name: 'Second Wind', desc: 'Heal 5 HP for every right answer and perfect dodge.', add: (p, n) => { p.counterHeal = (p.counterHeal || 0) + 5 * n; } }
  ],
  speed: [
    { name: 'Quick Feet', desc: '+40 sprint speed and +35 jump force.', add: (p, n) => { p.speed += 40 * n; p.jumpForce += 35 * n; } },
    { name: 'Long Arms', desc: '+9% reach for every blow.', add: (p, n) => { p.reachBonus = (p.reachBonus || 0) + 0.09 * n; } }
  ],
  super_charge: [
    { name: 'Quick Spark', desc: 'Awaken sooner: 25% more charge per hit.', add: (p, n) => { p.superGainRate += 0.25 * n; } },
    { name: 'Long Burn', desc: 'Stay awakened 2 seconds longer.', add: (p, n) => { p.awakenedDuration += 2 * n; } }
  ]
});

/** Between stages: the exit is open, or the next stage has only just begun. */
export const forkTime = (stages) => !stages || stages.isTrophyRoom === true || stages.isObjectiveComplete === true || stages.stageTime < 6;

/** Gives three lines of the workshop their second way. `between` tells whether a change of mind is allowed now. */
export function installForks(shop, { save = null, between = () => true, doc = () => globalThis.document } = {}) {
  if (!Array.isArray(shop?.upgrades) || shop._forks) return false;
  shop._forks = true;
  const past = save?.getSetting?.(FORK_SETTING, null) || {};
  for (const up of shop.upgrades) {
    const ways = FORKS[up.id];
    if (!ways) continue;
    up.way = past[up.id] === 1 ? 1 : 0;
    Object.defineProperty(up, 'name', { get: () => ways[up.way].name, configurable: true });
    Object.defineProperty(up, 'desc', { get: () => ways[up.way].desc, configurable: true });
    up.apply = (player) => ways[up.way].add(player, 1);
  }
  shop.canFork = between;
  shop.takeFork = (id, way, player) => {
    const up = shop.upgrades.find((u) => u.id === id);
    const ways = FORKS[id];
    if (!up || !ways?.[way] || up.way === way || !between()) return false;
    const hp = player.hp;
    for (let i = 0; i < up.level; i++) ways[up.way].add(player, -1);
    up.way = way;
    for (let i = 0; i < up.level; i++) ways[way].add(player, 1);
    player.hp = Math.min(hp, player.maxHp); // a change of mind is no healing
    save?.setSetting?.(FORK_SETTING, Object.fromEntries(shop.upgrades.filter((u) => FORKS[u.id]).map((u) => [u.id, u.way])));
    shop.onPurchase?.();
    shop.renderShopUI(player);
    return true;
  };
  const render = shop.renderShopUI;
  shop.renderShopUI = function renderWithForks(player) {
    render.call(this, player);
    const d = doc();
    for (const up of this.upgrades) {
      const ways = FORKS[up.id];
      const text = ways && d?.getElementById?.(`name-${up.id}`)?.parentElement?.parentElement; // the name and what it does
      if (!text?.appendChild) continue;
      const row = d.createElement('div');
      row.className = 'fork';
      row.setAttribute?.('role', 'group');
      row.setAttribute?.('aria-label', 'Choose one of two');
      ways.forEach((way, i) => {
        const b = d.createElement('button');
        b.type = 'button';
        b.className = `fork-way${up.way === i ? ' on' : ''}`;
        b.textContent = way.name;
        b.setAttribute?.('aria-pressed', String(up.way === i));
        b.title = up.way === i || between() ? way.desc : 'You can change this between stages.';
        b.disabled = up.way !== i && !between();
        b.addEventListener('click', () => this.takeFork(up.id, i, player));
        row.appendChild(b);
      });
      text.appendChild(row);
    }
  };
  return true;
}

// ---------------------------------------------------------------------------
// Perks
// ---------------------------------------------------------------------------

/** Added to ROGUELIKE_PERKS. `pair` names the other half, `both` what the two do together. */
export const NEW_PERKS = Object.freeze([
  { id: 'wet_ink', icon: 'wetink', name: 'Wet Ink', desc: 'Every weapon leaves a line that keeps hurting, and lines last longer.' },
  { id: 'return_policy', icon: 'box', name: 'Return Policy', desc: 'Acid you hit back and zombies you throw do double damage.' },
  { id: 'encore_call', icon: 'megaphone', name: 'Encore Call', desc: 'Calling a friend heals 10 HP, and a right answer brings them back 2 seconds sooner.' },
  { id: 'clean_answers', icon: 'tick', name: 'Clean Answers', desc: 'Right answers and perfect dodges heal 7 HP and add 6% Awakening.' },
  { id: 'bright_idea', icon: 'bulb', name: 'Bright Idea', desc: 'Hitting a dizzy boss or a winded enemy charges the Awakening twice as fast.' },
  { id: 'collector', icon: 'purse', name: 'Collector', desc: 'Every 100 ink in your pocket adds 2% damage, up to 20%.' },
  { id: 'long_opening', icon: 'hourglass', name: 'Slow Clap', desc: 'Dizzy bosses and winded enemies take 40% longer to recover.' },
  { id: 'critic', icon: 'target', name: 'Sharp Critic', desc: 'Dizzy bosses and winded enemies take 35% more damage.' }
]);
export const PERK_PAIRS = Object.freeze([
  ['explosive_dive', 'slime_boots', 'The blast throws you back up.'],
  ['chain_lightning', 'wet_ink', 'Lines hurt half as much again.'],
  ['firework_grab', 'return_policy', 'The blast is bigger.'],
  ['double_ally', 'encore_call', 'Friends heal twice as much.'],
  ['vampiric_combo', 'clean_answers', 'Answers heal half as much again.'],
  ['mega_awakening', 'bright_idea', 'It charges three times as fast.'],
  ['golden_magnet', 'collector', 'The bonus goes up to 35%.'],
  ['long_opening', 'critic', 'They take 50% more damage.']
]);
export const partnerOf = (id) => {
  const pair = PERK_PAIRS.find(([a, b]) => a === id || b === id);
  return pair ? { id: pair[0] === id ? pair[1] : pair[0], both: pair[2] } : null;
};

/** Three to choose from; the other half of something already held is always among them. */
export function offerPerks(all, owned, count = 3, random = Math.random) {
  const pool = all.filter((p) => !owned.has(p.id));
  const source = pool.length >= count ? pool : [...all];
  const picked = [];
  const take = (list) => { const p = list[Math.floor(random() * list.length)]; picked.push(p); source.splice(source.indexOf(p), 1); };
  const partners = source.filter((p) => !owned.has(p.id) && owned.has(partnerOf(p.id)?.id));
  if (partners.length) take(partners);
  while (picked.length < count && source.length) take(source);
  return picked;
}

// ---------------------------------------------------------------------------
// The stage so far
// ---------------------------------------------------------------------------

const KIND = [[/^combo/, 'punch'], [/^weapon/, 'weapon'], [/^answer_|^return/, 'answer'], [/^air_/, 'air']];
export const kindOf = (move) => KIND.find(([re]) => re.test(move))?.[1] || move;
const sum = (counts) => Object.values(counts).reduce((a, b) => a + b, 0);

export class StageLog {
  constructor() { this.begin(); }

  begin() {
    this.moves = new Set();
    this.answers = 0;
    this.base = { ...arenaCounts };
    this.baseAnswers = { ...answerCounts };
    this.seenAnswers = sum(answerCounts);
    this.seenDodges = null;
    this.friends = 0;
    this.combo = 0;
    this.clock = 0;
    resetArsenal();
  }

  get variety() { return this.moves.size; }
  /** Right answers on this stage, by the kind of enemy. */
  get kinds() { return Object.fromEntries(Object.entries(answerCounts).map(([k, n]) => [k, n - (this.baseAnswers[k] || 0)]).filter(([, n]) => n > 0)); }
  since(key) { return Math.max(0, (arenaCounts[key] || 0) - (this.base[key] || 0)); }
  /** What the stars of a stage look at (route.js). */
  get stats() {
    return { variety: this.variety, answers: this.answers, arena: this.since('kills'), lured: this.since('lured'), endings: this.since('endings') };
  }

  step(dt, { player, zombies, stageManager, mega, allies }) {
    const clock = stageManager?.stageTime || 0;
    const stage = stageManager?.currentStage;
    if (stage !== this.stage || clock < this.clock) { this.begin(); this.stage = stage; }
    this.clock = clock;
    if (!player || player.isDead) return;

    player.throwBonus = hasPerk('return_policy') ? 2 : 1;
    const answers = sum(answerCounts);
    const dodges = mega?.perfectDodgeCount || 0;
    const right = Math.max(0, answers - this.seenAnswers);
    const dodged = this.seenDodges === null ? 0 : Math.max(0, dodges - this.seenDodges);
    this.seenAnswers = answers;
    this.seenDodges = dodges;
    this.answers += right;
    if (right + dodged) this.reward(player, allies, right + dodged, right);

    const friends = (allies?.activeAllies || []).filter((a) => a.type !== 'king' && !a.retreating).length;
    if (friends > this.friends && hasPerk('encore_call')) this.heal(player, hasPair('double_ally', 'encore_call') ? 20 : 10);
    this.friends = friends;

    const hits = combat.combo - this.combo;
    this.combo = combat.combo;
    if (hits > 0 && hasPerk('bright_idea')) {
      const open = bossActs.prompt() || (zombies || []).some((z) => z.lungeOpen > 0 && Math.abs(z.x - player.x) < 170);
      if (open) player.addSuper?.(5 * hits * (hasPair('mega_awakening', 'bright_idea') ? 2 : 1));
    }

    const bonus = hasPerk('collector') ? Math.min(hasPair('golden_magnet', 'collector') ? 0.35 : 0.2, Math.floor(combat.ink / 100) * 0.02) : 0;
    if (bonus !== (player._collector || 0)) {
      player.damageMultiplier += bonus - (player._collector || 0);
      player._collector = bonus;
    }
  }

  reward(player, allies, times, answers) {
    let heal = (player.counterHeal || 0) * times;
    if (hasPerk('clean_answers')) {
      heal += (hasPair('vampiric_combo', 'clean_answers') ? 10.5 : 7) * times;
      player.addSuper?.(6 * times);
    }
    if (heal) this.heal(player, heal);
    if (answers && hasPerk('encore_call')) for (const k of Object.keys(allies?.cooldowns || {})) allies.cooldowns[k] = Math.max(0, allies.cooldowns[k] - 2 * answers);
  }

  heal(player, amount) {
    if (player.hp >= player.maxHp) return;
    player.heal?.(amount);
    particles.addDamageText(player.x, player.y - 58, `+${Math.round(amount)} HP`, false, '#4ade80');
  }
}

/** The kind of answer given most often, with its word: { word, n }, or null. */
export function bestCounter(counts) {
  const [type, n] = Object.entries(counts || {}).sort((a, b) => b[1] - a[1])[0] || [];
  return n > 0 && ANSWERS[type] ? { word: ANSWERS[type].word.replace(/!$/, ''), n } : null;
}

export const stageLog = new StageLog();
const note = combat.noteMove;
combat.noteMove = function noteMoveForTheStage(move) {
  if (move) stageLog.moves.add(kindOf(move));
  return note.call(this, move);
};
