// ============================================================================
// One rule per stage, the same in both editions.
//
// Every ordinary stage has a rule taken from its mark: the Recycle Bin gives
// back whoever is left lying about, the Music Player makes everyone strike on
// the beat. The rules are in rule_book.js. This file is what they stand on:
//
//   Steps   a rule is met, stretched, turned over and then shown at full size.
//           `quarter` (0 to 3) counts how much of the crowd is down.
//   Goals   six stages end when something is done instead of when the room is
//           empty. Until then the exit stays shut (`open`), and with nobody
//           left to fight the rest goes quickly.
//   Props   what the rule puts on the stage. Some can be hit, and enemies go
//           for the ones that are to be guarded.
//   Zones   marked floor: a warning, then it burns, floods or rises. It hurts
//           enemies as well, and that counts for the player.
//
// frame_pipeline.js steps this with the world. stage_rules_art.js draws it, and
// stage_rules3d.js stands the props up in the 3D arena.
// ============================================================================
import { audio, SOUNDS } from '../../js/engine/audio.js?v=12.4';
import { particles } from '../../js/engine/particles.js?v=12.4';
import { combat } from '../../js/systems/combat.js?v=12.4';
import { waves } from '../../js/systems/waves.js?v=12.4';
import { allies } from '../../js/entities/allies.js?v=12.4';
import { Zombie } from '../../js/entities/zombies.js?v=12.4';
import { speech3d } from './speech3d.js?v=13.5';
import { hasLearned } from './fight_questions.js?v=2.7';
import { hurtByArena } from './world_play.js?v=2.7';
import { kindOf } from './choices.js?v=2.5';
import { RULES, clamp } from './rule_book.js?v=2.4';

export const ZONE_HEIGHT = 26;     // px: a player this high above the floor is out of it
export const ZONE_DEPTH = 210;     // 3D: half depth of a zone, as for the beams
export const RUSH = 3;             // a goal goes this much faster with nobody left to fight
export const LATE_INK = 6;         // for each enemy a goal sent home before it arrived
const PROP_REACH = 46;             // px added to a blow's reach against props
const SAID_AFTER = 5.5;            // s into the stage before a friend says the rule
const NEW_KINDS = ['smudge', 'copycat']; // introduced by a friend, the first time

Object.assign(SOUNDS, {
  RuleWin: [2, 0.5, 0.08, (s) => { [0, 4, 7].forEach((n, i) => s.bell(n, 0.22, 0.45, i * 0.05)); s.noise('highpass', 5200, 0.05, 0.16); }],
  RuleTurn: [2, 0.55, 0.4, (s) => { [7, 5].forEach((n, i) => s.bell(n, 0.4, 0.42, i * 0.11)); s.struck(120, [1, 1.7, 2.6], 0.3, 0.5); }],
  RuleBad: [1, 0.5, 0.25, (s) => { s.tone('triangle', [330, 150], 0.32, 0.5, { a: 0.01 }); s.noise('lowpass', [900, 200], 0.2, 0.4); }],
  GoalDone: [2, 0.62, 0.5, (s) => { [0, 2, 4, 7].forEach((n, i) => s.bell(n, 0.7, 0.5, i * 0.09)); s.noise('bandpass', [600, 4200], 0.5, 0.5, { a: 0.05 }); }],
  ZoneUp: [1, 0.55, 0.12, (s) => { s.struck(80, [1, 1.8, 2.9], 0.24, 0.8); s.noise('lowpass', [2400, 260], 0.3, 0.7, { a: 0.01 }); }],
  PropHit: [1, 0.5, 0.04, (s) => { s.struck(240, [1, 2.2, 3.1], 0.09, 0.7); s.noise('bandpass', [1800, 700], 0.06, 0.6); }]
});

export class StageRules {
  constructor() {
    this.reset();
  }

  reset() {
    this.rule = null;
    this.stage = 0;
    this.clock = 0;
    this.s = {};          // whatever the rule on show keeps
    this.props = [];      // { kind, x, y, z, w, h, hit?, ... }
    this.extras ||= [];   // the same, but not part of the rule: what can be found here (trophies.js)
    this.zones = [];      // { x, half, warn, hold, age, kind, ... }
    this.targets = [];    // the props enemies go for
    this.links = [];      // [a, b]: enemies on one wire
    this.live = [];       // the ordinary enemies standing, refreshed every step
    this.moves = [];      // the last kinds of blow that landed, newest first
    this.total = 0;
    this.down = 0;
    this.used = 0;        // how often the rule worked for the player
    this.goal = 0;        // 0 to 1
    this.order = [];      // the pack of every enemy, in the order they come in
    this.done = true;
    this.quarter = 0;
    this.told = 0;        // s the words of a new step stay up
    this.text = '';
    this.hitting = null;  // the zone or prop that is hurting the player right now
    this.busy = false;    // the rule itself is dealing damage
    this.said = false;
    this.met = null;
    this.foeLine = null;
    this.lastWord = '';
    this.wordAt = 0;
    this.since = 0;       // when it began: the first lesson can hold it back
  }

  /** The rule of a stage, on or off show. */
  static ruleOf(stage) { return RULES[stage] || null; }

  begin(stage) {
    this.reset();
    this.stage = stage;
    const rule = RULES[stage];
    if (!rule) return;
    this.rule = rule;
    this.done = !rule.goal;
    this.total = waves.spawnQueue.length + waves.zombies.length;
    this.order = waves.spawnQueue.map((q) => q.packIndex);
    if (rule.slow) waves.spawnQueue.forEach((q, i, all) => { if (all[i + 1]?.packIndex === q.packIndex) q.delay = Math.max(q.delay || 0, rule.slow); });
    rule.begin?.(this, this.s);
  }

  /** This visit is somebody else's fight (a secret boss): no rule until the stage starts again. */
  sitOut(stageManager) {
    this.rule?.leave?.(this);
    this.reset();
    this.stage = stageManager.currentStage;
    this.clock = stageManager.stageTime || 0;
  }

  /** May the exit open once the room is empty? */
  get open() { return !this.rule || (this.done && !this.rule.waiting?.(this, this.s)); }
  /** Nobody standing and nobody on the way. */
  get alone() { return !this.live.length && !waves.spawnQueue.length; }
  get idle() { return !this.live.length; }
  /** How fast a goal goes right now. */
  get pace() { return this.alone ? RUSH : (this.idle ? 1.5 : 1); }
  get groundY() { return this.ground || 0; }

  /** Before the frame's enemies move, so the first of them already meet the rule. */
  watch({ stageManager, mega, creative = false }) {
    const clock = stageManager?.stageTime || 0;
    const stage = stageManager?.currentStage || 0;
    const on = !creative && !stageManager?.isTrophyRoom && (mega?.mode === 'campaign' || mega?.mode === 'daily');
    if (!on) {
      if (this.rule) {
        this.rule.leave?.(this); // the room as it is without it
        this.reset();
      }
      this.stage = 0;
      return false;
    }
    this.sm = stageManager;
    if (stage !== this.stage || clock < this.clock - 1e-6) {
      this.begin(stage);
      this.since = clock > 2 ? clock : 0;
    }
    this.clock = clock;
    return Boolean(this.rule);
  }

  step(dt, ctx) {
    this.player = ctx.player;
    this.friend = ctx.friend || null; // player 2
    this.camera = ctx.camera;
    this.sm = ctx.stageManager;
    this.mega = ctx.mega;
    this.ground = ctx.groundY || 0;
    this.time = ctx.stageManager?.stageTime || 0;
    if (!this.watch(ctx) || !this.player) return;
    const { rule } = this;
    this.live = (ctx.zombies || []).filter((z) => z && !z.isDead && !z.isBoss && !z.isFriendly);
    for (const p of this.props) p.age = (p.age || 0) + dt;
    this.told = Math.max(0, this.told - dt);
    if (ctx.stageManager.isObjectiveComplete || this.player.isDead) {
      this.zones.length = 0;
      this.links.length = 0;
      return;
    }
    const q = this.total ? Math.min(3, Math.floor(4 * Math.max(this.down / this.total, rule.goal ? this.goal * 0.999 : 0))) : 3;
    if (q > this.quarter) {
      this.quarter = q;
      if (rule.turns?.[q]) {
        this.told = 3;
        audio.sound('RuleTurn');
      }
      rule.turn?.(this, this.s, q);
    }
    rule.step?.(this, this.s, dt);
    this.stepZones(dt);
    // The last one standing does not hide behind a pool and spit.
    const [last, ...others] = this.live;
    if (last?.preferredDist > 90 && !others.length && !waves.spawnQueue.length) last.preferredDist -= 45 * dt;
    if (this.foeLine && this.say(this.foeLine)) this.foeLine = null;
    const told = this.time - this.since;
    if (!this.said && told > SAID_AFTER && told < SAID_AFTER + 12) this.said = this.say(`rule_${this.stage}`);
  }

  /** Somebody says it, unless others are in the middle of a scene. */
  say(scene) {
    if (speech3d.inScene()) return false;
    speech3d.triggerNamedBanter(scene);
    return true;
  }

  // -------------------------------------------------------------------------
  // What a rule can do
  // -------------------------------------------------------------------------

  prop(kind, x, more = {}) {
    const p = { kind, x, y: this.groundY, z: 0, w: 80, h: 80, age: 0, shake: 0, facing: 1, ...more };
    this.props.push(p);
    return p;
  }

  drop(p) {
    for (const list of [this.props, this.targets]) {
      const i = list.indexOf(p);
      if (i >= 0) list.splice(i, 1);
    }
  }

  /** Enemies near this prop go for it. */
  guard(p, onHurt) {
    Object.assign(p, {
      isAlly: true, isTargetable: true, isDead: false, vx: 0, vy: 0, radius: 30, height: p.h,
      takeDamage: (amount, dir = 1) => {
        p.shake = 0.35;
        audio.sound('RuleBad');
        particles.createHitSparks(p.x, this.groundY - p.h * 0.5, 7, '#ffffff');
        onHurt(amount, dir);
        return amount;
      }
    });
    this.targets.push(p);
    return p;
  }

  /**
   * A stretch of floor that is marked for `warn` seconds and bites for `hold`: up to
   * `level` px above the ground, and again every `every` seconds. `lift` throws enemies up,
   * `up` the player: out of it.
   */
  zone(x, half, { warn = 1.2, hold = 0.5, kind = 'floor', damage = 12, share = 0.4, power = 260, lift = 0, up = 0, level = ZONE_HEIGHT, every = Infinity } = {}) {
    const z = { x, half, warn, hold, kind, damage, share, power, lift, up, level, every, again: every, age: 0, full: warn, struck: new Set(), hitPlayer: false };
    this.zones.push(z);
    return z;
  }

  stepZones(dt) {
    for (const z of this.zones) {
      z.age += dt;
      if (z.warn > 0) {
        z.warn -= dt;
        if (z.warn > 0) continue;
        audio.place = z.x;
        audio.sound('ZoneUp');
        audio.place = null;
        this.camera?.addShake?.(0.12);
      } else z.hold -= dt;
      if (z.hold <= 0) continue;
      if ((z.again -= dt) <= 0) {
        z.again = z.every;
        z.hitPlayer = false;
        z.struck.clear();
      }
      const top = this.groundY - z.level;
      const depth = z.level > ZONE_HEIGHT ? Infinity : ZONE_DEPTH; // what rises fills the room
      for (const player of [this.player, this.friend]) {
        if (!player || (player === this.friend ? z.struck.has(player) : z.hitPlayer) || Math.abs(player.x - z.x) >= z.half || player.y <= top || Math.abs(player.z || 0) > depth) continue;
        if (player === this.friend) z.struck.add(player);
        else z.hitPlayer = true;
        if (this.hurtPlayer(z, z.damage, player.x >= z.x ? 1 : -1, z.power, player) && z.up) {
          player.vy = -z.up; // out of it, and one jump to spare
          player.isGrounded = false;
          player.canDoubleJump = true;
        }
      }
      for (const e of this.live) {
        if (e.isDead || z.struck.has(e) || Math.abs(e.x - z.x) > z.half + 4 || e.y <= top || Math.abs(e.z || 0) > depth) continue;
        z.struck.add(e);
        this.hurt(e, z.share, { dir: e.x >= z.x ? 1 : -1, power: z.power, kind: z.kind });
        if (z.lift && !e.isDead) e.vy = -z.lift;
      }
    }
    this.zones = this.zones.filter((z) => z.hold > 0);
  }

  /** Damage to the player from the rule. `from` is what did it ({ kind, age }). */
  hurtPlayer(from, damage, dir, power = 260, player = this.player) {
    if (player.iFrames > 0 || player.isRolling || player.isDead) return false;
    this.hitting = from;
    player._pendingDamageCause = this.rule.death || 'The second line of the rules went unread';
    player.takeDamage(damage, dir, power);
    player._pendingDamageCause = null;
    this.hitting = null;
    return true;
  }

  /** Hurts an enemy for the player, by a share of its health. */
  hurt(z, share, { dir = 1, power = 300, kind = 'rule' } = {}) {
    if (!z || z.isDead) return 0;
    const outer = this.busy;
    this.busy = true;
    try {
      return hurtByArena(z, kind, share, dir, power, this.player);
    } finally {
      this.busy = outer;
    }
  }

  /** One more enemy, outside the recipe: it brings no ink. */
  summon(type, x, { hp = 1, z = 0, ink = false } = {}) {
    const e = new Zombie(clamp(x, -940, 940), this.groundY, type, waves.currentWave);
    e.hp = Math.max(1, Math.round(e.maxHp * hp));
    if (!ink) {
      e.inkReward = 0;
      e.scoreReward = 0;
      e._extra = true;
    }
    if (Number.isFinite(this.player?.z)) e.z = z;
    waves.zombies.push(e);
    particles.createDust(e.x, e.y, 8);
    return e;
  }

  /** The rule paid off: a word where it happened and a little Awakening. */
  win(at, word, color = '#facc15', quiet = false) {
    this.used++;
    // Two at once are one piece of news.
    const news = this.lastWord !== word || this.time - this.wordAt >= 0.7;
    if (news) this.wordAt = this.time;
    this.lastWord = word;
    if (news) particles.addComicPopup(at.x, (at.y ?? this.groundY) - (at.height || at.h || 56) - 30, word, color, '#ffffff');
    if (!quiet) {
      audio.place = at.x;
      audio.sound('RuleWin');
      audio.place = null;
    }
    this.player?.addSuper?.(5 * (this.player.superGainRate || 1));
  }

  /** The rest of the queue stays home; its ink does not. */
  sendHome(filter = () => true) {
    const kept = waves.spawnQueue.filter((q) => !filter(q));
    const n = waves.spawnQueue.length - kept.length;
    if (!n) return 0;
    this.order = [...this.order.slice(0, this.order.length - waves.spawnQueue.length), ...kept.map((q) => q.packIndex)];
    waves.spawnQueue.length = 0;
    waves.spawnQueue.push(...kept);
    this.down += n;
    combat.ink += n * LATE_INK;
    return n;
  }

  /** A goal is reached: that ends the stage, and everyone still in it. */
  finish(at, word) {
    if (this.done) return;
    this.done = true;
    this.goal = 1;
    this.used++;
    this.zones.length = 0;
    this.sendHome();
    audio.sound('GoalDone');
    this.camera?.addShake?.(0.3);
    const y = at.y ?? this.groundY;
    particles.addShockwave(at.x, y - 40, 420, '#fff2a8', 14);
    particles.addTextBanner(at.x, y - 190, word, '#ffe45c');
    for (const z of this.live) if (!z.isDead) this.hurt(z, 9, { dir: z.x >= at.x ? 1 : -1, power: 700, kind: 'goal' });
  }

  // -------------------------------------------------------------------------
  // What happens on the stage
  // -------------------------------------------------------------------------

  /** How many of a pack are still on their way. */
  queued(pack) { return waves.spawnQueue.filter((q) => q.packIndex === pack).length; }

  /** Which pack the enemy that just came in belongs to. */
  packNow() { return this.order?.[this.order.length - waves.spawnQueue.length - 1] ?? 0; }

  /** Before an enemy comes in. Returns true when the rule brings it in its own way. */
  arriving(type, player, groundY) {
    if (!this.rule?.spawn || this.busy) return false;
    this.player = player;
    this.ground = groundY || 0;
    return this.rule.spawn(this, this.s, type, this.packNow()) === true;
  }

  arrived(z) {
    if (NEW_KINDS.includes(z?.type) && !hasLearned(z.type) && this.met !== z.type) { this.met = z.type; this.foeLine = `foe_${z.type}`; }
    if (this.rule?.arrive && z && !z.isBoss) this.rule.arrive(this, this.s, z, this.packNow());
  }

  /** The player swings: props in reach are hit, once per blow. */
  blow(player, move, range, damage) {
    const over = !this.rule || this.sm?.isObjectiveComplete;
    if (over && !this.extras.length) return false;
    this.player = player;
    let any = false;
    for (const p of over ? [...this.extras] : [...this.props, ...this.extras]) {
      if (!p.hit || p.lastBlow === player.activeMove && player.activeMove) continue;
      const dx = (p.x - player.x) * player.facing;
      if (dx < -p.w / 2 - 12 || dx > range + PROP_REACH || Math.abs((p.y || 0) - player.y) > p.h + 60 || Math.abs((player.z || 0) - (p.z || 0)) > 150) continue;
      p.lastBlow = player.activeMove || null;
      p.shake = 0.3;
      audio.sound('PropHit');
      particles.createHitSparks(p.x - player.facing * 10, (p.y || 0) - p.h * 0.5, 7, '#fff2a8');
      p.hit(player, move);
      any = true;
    }
    if (!over) this.rule.blow?.(this, this.s, { player, move, range, damage });
    return any;
  }

  /** A blow of this kind landed on somebody. */
  moved(move) {
    if (!this.rule || !move) return;
    const kind = kindOf(move);
    this.rule.move?.(this, this.s, kind);
    this.moves.unshift(kind);
    this.moves.length = Math.min(this.moves.length, 6);
  }

  /** Where the rule wants the player: for the arrow at the edge of the screen, and for the test bots. */
  wish() {
    if (!this.rule || !this.player || this.sm?.isObjectiveComplete) return null;
    return this.rule.wish?.(this, this.s) || null;
  }

  /** Everything the chip under the stage name shows. */
  chip() {
    const { rule } = this;
    if (!rule || this.sm?.isObjectiveComplete) return null;
    return {
      name: rule.name,
      text: this.told > 0 && rule.turns?.[this.quarter] ? rule.turns[this.quarter] : (rule.text?.(this, this.s) ?? rule.brief),
      loud: this.told > 0,
      goal: rule.goal ? this.goal : null
    };
  }
}

export const stageRules = new StageRules();

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------

/** Install after the campaign's own spawn hook and after installGameFeel. */
export function installStageRules(ZombieClass = Zombie, director = waves) {
  const proto = ZombieClass?.prototype;
  if (!proto || Object.hasOwn(proto, '_stageRules')) return false;
  proto._stageRules = true;

  const origUpdate = proto.update;
  proto.update = function updateUnderTheRule(dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets) {
    const { rule, s } = stageRules;
    if (!rule || this.isBoss || this.isDead) return origUpdate.call(this, dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets);
    if (rule.hold?.(stageRules, s, this, dt, groundY, sketchBlocks, platforms)) return undefined;
    const res = origUpdate.call(this, dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets);
    if (!this.isDead) rule.after?.(stageRules, s, this, dt);
    return res;
  };

  const origDamage = proto.takeDamage;
  proto.takeDamage = function takeDamageUnderTheRule(amount, dir = 1, power = 380, crit = false, ...rest) {
    const { rule, s } = stageRules;
    if (!rule || this.isBoss || this.isDead) return origDamage.call(this, amount, dir, power, crit, ...rest);
    if (!stageRules.busy && rule.damage) {
      amount = rule.damage(stageRules, s, this, amount, dir);
      if (amount === null) return 0; // out of reach under this rule
    }
    const applied = origDamage.call(this, amount, dir, power, crit, ...rest);
    if (applied !== 0) rule.struck?.(stageRules, s, this, applied || amount, Math.sign(dir) || 1, power);
    return applied;
  };

  // From a platform nobody goes for something on the floor below, and a spitter keeps its acid for the player.
  const origValid = proto.isValidCombatTarget;
  proto.isValidCombatTarget = function validUnderTheRule(target) {
    if (target?.kind && stageRules.targets.includes(target) && (this.behavior === 'spitter' || Math.abs(target.y - this.y) > 90)) return false;
    return origValid.call(this, target);
  };

  const origDie = proto.die;
  proto.die = function dieUnderTheRule(isFinisher, ...rest) {
    const fresh = !this.isDead && !this.isBoss && stageRules.rule;
    const res = origDie.call(this, isFinisher, ...rest);
    if (fresh) {
      if (!this._extra) stageRules.down++;
      stageRules.rule.fell?.(stageRules, stageRules.s, this, isFinisher === true);
    }
    return res;
  };

  const origSpawn = director.spawnZombie;
  director.spawnZombie = function spawnUnderTheRule(type, player, groundY, camera) {
    if (stageRules.arriving(type, player, groundY)) return undefined;
    const before = this.zombies.length;
    const res = origSpawn.call(this, type, player, groundY, camera);
    if (this.zombies.length > before) stageRules.arrived(this.zombies[this.zombies.length - 1]);
    return res;
  };

  const origTargets = allies.getCombatTargets;
  allies.getCombatTargets = function targetsWithProps() {
    const list = origTargets.call(this);
    return stageRules.targets.length ? [...list, ...stageRules.targets] : list;
  };

  const origNote = combat.noteMove;
  combat.noteMove = function noteMoveForTheRule(move) {
    if (stageRules.busy) return 1; // the stage did that, not the player
    stageRules.moved(move);
    return origNote.call(this, move);
  };
  return true;
}
