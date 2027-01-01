// ============================================================================
// Shared "game feel" layer for both editions (2D and 3D).
//
// Everything here wraps existing objects instead of editing the core engine,
// which has to stay inside its 500 KB source budget. Each installer is
// idempotent, so calling it twice (or from both editions in a test run) is safe.
// ============================================================================
import { IMPACT_PROFILES, particles } from '../../js/engine/particles.js?v=12.1';
import { audio } from '../../js/engine/audio.js?v=12.1';
import { installWorldPlay } from './world_play.js?v=2.4';
import { projectiles } from '../../js/entities/projectiles.js?v=12.1';
import { Zombie } from '../../js/entities/zombies.js?v=12.1';
import { DarkLord } from '../../js/entities/dark_lord.js?v=12.1';
import { KingOrange } from '../../js/entities/king_orange.js?v=12.1';
import { H4C3R } from '../../js/entities/h4c3r.js?v=12.1';
import { installCrowdMotion, installFacingDeadzone, getStepCrowd, getUpdatingEnemy } from './crowd_motion.js?v=3.3';
import { installHitBudget } from './hit_budget.js?v=1.0';
import { installBossMotion } from './boss_motion.js?v=3.7';
import { telegraphPalette } from './telegraph_palette.js?v=1.1';
import { onWeaponLanded } from './arsenal.js?v=2.2';
import { difficulty, DIFFICULTIES, MIN_TELL, tellTime } from './difficulty.js?v=1.0';
import { isLesson } from './encounters.js?v=1.4';
import {
  countAttackers, hasLearned, installFightQuestions, isCommitted, isHeavyHit, isHeavyMove, LESSON_HOLD, returnAcid, withStrike
} from './fight_questions.js?v=2.4';

// Fairness tuning
export const VIRABOTS_PER_BOSS = 2;           // Virabots a boss has out at once
export const VIRABOT_BATTERY = 8;             // s a Virabot summoned by a boss keeps going
export const VIRABOT_TURN = 1.3;              // s between the darts of two Virabots (less on Hard, more on Story)
export const VIRABOT_AIM_TIME = 0.4;          // a Virabot holds still and shows "!" this long before each dart (s)
export const MIN_ENEMY_WINDUP = 0.3;          // no ordinary enemy's bite or kick winds up faster than this (s)
export const ENEMY_LUNGE_TELL = 0.38;         // crawlers, runners, stalkers and spitters crouch this long before a dash, leap or spit (s)
export const ENEMY_HIT_CAP = 0.45;            // most of a full health bar an ordinary enemy takes in one blow
export const HEAVY_TELL = 0.72;               // a brute's or doorman's slam, a boom bug's fuse (s)
export const CRAWLER_DASH_FROM = 235;         // px: beyond punch reach...
export const CRAWLER_DASH_TIME = 0.36;        // ...and long enough to get there (s)
export const RUNNER_LEAP_FROM = 245;
export const ACID_POOL_ARM_TIME = 0.3;        // a fresh acid pool waits this long before it burns (s)
export const MAX_CONCURRENT_WINDUPS = DIFFICULTIES.normal.attackers; // ordinary enemies attacking at once (difficulty.js)
export const WINDUP_OVERFLOW_DELAY = 0.25;    // extra wait for an attacker over that cap (s)
export const WAVE_BREATHER_ALIVE = 2;         // next pack waits until at most this many remain...
export const WAVE_BREATHER_MAX_WAIT = 5;      // ...or this many seconds since the last pack started
export const BOSS_PHASE_PAUSE = 0.9;          // bosses hold still this long after a phase change (s)
export const PLAYER_HIT_DEPTH = 130;          // 3D: player melee reaches enemies this close in depth
export const BOSS_HIT_DEPTH = 220;            // 3D: bosses are wide, so they get a deeper lane
export const ENEMY_HIT_DEPTH = 110;           // 3D: ordinary enemies only hurt the player this close in depth

// Feedback tuning
export const HITSTOP_TIME_SCALE = 0.1;         // world speed during hitstop: a near-freeze that sells impact
export const HIT_FLASH_MS = 70;
export const LOW_HP_RATIO = 0.3;
const MELEE_SHAKE_SCALE = 0.6;
const PLAYER_HURT_SHAKE = 0.22;
const PLAYER_HURT_HITSTOP = 0.03;
const WAVE_CLEAR_HITSTOP = 0.06;
const WAVE_CLEAR_ZOOM = 0.04;
export const MAX_HITSTOP = 0.06;
export const MIN_VISIBLE_HITSTOP = 1 / 60;   // shorter stops freeze no frame at 60 Hz, so they must not burn the cooldown
const DARK_LORD_SLIDE_DAMP = 10;             // 1/s: knockback fades during the Dark Lord's energy waves
export const ENEMY_SHAKE_FULL_DIST = 320;     // enemy blows this close to the player shake in full...
export const ENEMY_SHAKE_ZERO_DIST = 900;     // ...fading to ENEMY_SHAKE_MIN by this distance
export const ENEMY_SHAKE_MIN = 0.3;
const EMPTY_LIST = Object.freeze([]);

const nowMs = () => (globalThis.performance?.now?.() ?? Date.now());

/** One-call setup used by both editions. */
export function installGameFeel({ waves = null, camera = null } = {}) {
  installEnemyFeel(Zombie, DarkLord);
  installFightQuestions(Zombie);
  installWorldPlay(Zombie);
  installCrowdMotion(Zombie, waves);
  for (const BossClass of [DarkLord, KingOrange, H4C3R]) installFacingDeadzone(BossClass?.prototype);
  installWaveBreather(waves);
  allowHeavierHitstop(camera);
  guardBossDeathFocus(camera, waves);
  installHitBudget({ audio, particles, camera });
  scaleEnemyShakeByDistance(camera);
  installBossMotion({ ZombieClass: Zombie, DarkLordClass: DarkLord, KingOrangeClass: KingOrange, H4C3RClass: H4C3R });
  installVirabotAim(projectiles);
  installEnemyTells(Zombie);
  armAcidPools(projectiles);
}

/**
 * Ordinary enemies that hit with no warning (the fight sim measured it in the
 * normal stages): crawlers dashed in from 175 px the instant they were ready,
 * runners and stalkers leapt from close range (stalkers landing 0.13 s after
 * leaving the ground), spitters spat point-blank, and crawler bites wound up
 * for 0.18 s. Now:
 * - a dash, leap or spit starts with ENEMY_LUNGE_TELL of crouching under the
 *   usual "!" alert (a windupTimer with no bite target), then goes as before;
 * - no bite or kick winds up faster than MIN_ENEMY_WINDUP.
 * A hit during the crouch cancels it like any wind-up, and the next attempt
 * crouches again.
 */
export function installEnemyTells(ZombieClass = Zombie) {
  const proto = ZombieClass?.prototype;
  if (!proto || Object.hasOwn(proto, '_enemyTellsInstalled') || typeof proto.update !== 'function') return false;
  proto._enemyTellsInstalled = true;
  const origUpdate = proto.update;
  proto.update = function updateWithTells(dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets) {
    if (this.isDead || this.isBoss) return origUpdate.call(this, dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets);
    const step = Number(dt) > 0 ? Number(dt) : 0;
    if (this._lungeCleared > 0) this._lungeCleared = Math.max(0, this._lungeCleared - step);
    // A crouch cut short by a hit (takeDamage clears windupTimer) earns nothing.
    if (this._lungeTell && !(this.windupTimer > 0)) this._lungeTell = false;
    if (this._lungeTell) this.glitchHopCooldown = Math.max(this.glitchHopCooldown || 0, 0.5);
    const wasWinding = this.windupTimer > 0;
    if (!this._lungeTell && !(this._lungeCleared > 0) && lungeDue(this, player, friendlyTargets, step)) {
      this.windupTimer = this._windupTotal = tellTime(ENEMY_LUNGE_TELL);
      this.windupTarget = null; // no bite when the crouch ends: the dash, leap or spit follows
      this._lungeTell = true;
    }
    const res = origUpdate.call(this, dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets);
    if (this._lungeTell) {
      if (this.windupTimer > 0) {
        this.pose = 'crouch';
      } else {
        this._lungeTell = false;
        // A spitter spits on its next update. The others go now, wherever the target has moved to:
        // the crouch promised a dash or a leap along the way they face.
        if (this.behavior === 'spitter' || !wasWinding || !launchLunge(this)) this._lungeCleared = 0.15;
      }
    } else if (!wasWinding && this.windupTimer > 0) {
      this.windupTimer = Math.max(this.windupTimer, MIN_TELL, MIN_ENEMY_WINDUP * difficulty().tell);
    }
    if (this.crawlerDashTimer > 0 || this.leapActive) this._lungeCleared = 0;
    return res;
  };
  return true;
}

/** Starts the crawler's dash or the runner's and stalker's leap (the core's own moves, from farther out). */
function launchLunge(z) {
  if (z.isDead || z.isGrounded === false || z.hurtTimer > 0 || z.stunTimer > 0) return false;
  const slow = z.freezeTimer > 0 ? 0.45 : 1;
  if (z.behavior === 'crawler') {
    z.crawlerDashTimer = CRAWLER_DASH_TIME;
    z.attackCooldown = 1.35 * difficulty().rest;
    z.pose = 'attack_slide';
    particles.createDust(z.x, z.y, 3, -z.facing);
  } else {
    z.vy = -320;
    z.vx = z.facing * z.speed * (z.gaitScale || 1) * 1.7 * slow;
    z.isGrounded = false;
    z.leapActive = true;
    z.pose = 'jump_rise';
    z.attackCooldown = 1.8 * difficulty().rest;
    audio.playWhoosh();
  }
  audio.playRunnerScreech();
  return true;
}

/** True when an enemy with a dash, leap or spit is ready and in reach (from farther out than the core's own check). */
function lungeDue(z, player, friendlyTargets, dt) {
  const kind = z.behavior;
  if (kind !== 'crawler' && kind !== 'runner' && kind !== 'spitter') return false;
  if (z.windupTimer > 0 || z.crawlerDashTimer > 0 || z.leapActive) return false;
  if (z.hookPullTimer > 0 || z.hurtTimer > 0 || z.stunTimer > 0) return false;
  if (z.actionPhase && z.actionPhase !== 'idle') return false;
  if ((z.attackCooldown || 0) - dt > 0) return false;
  const target = typeof z.selectCombatTarget === 'function' ? z.selectCombatTarget(player, friendlyTargets) : player;
  if (!target || !Number.isFinite(target.x)) return false;
  const dist = Math.hypot(target.x - z.x, (target.y || 0) - z.y);
  if (kind === 'crawler') return z.isGrounded !== false && dist > 48 && dist <= CRAWLER_DASH_FROM;
  if (kind === 'runner') return z.isGrounded !== false && dist > 50 && dist <= RUNNER_LEAP_FROM;
  const pref = z.preferredDist || 280;
  const facing = target.x - z.x >= 0 ? 1 : -1;
  const retreatBlocked = (z.x <= -ZOMBIE_BOUND + 8 && facing > 0) || (z.x >= ZOMBIE_BOUND - 8 && facing < 0);
  if (dist < pref - 60 && !retreatBlocked) return false;
  return dist <= pref + 80;
}
const ZOMBIE_BOUND = 1060; // ZOMBIE_ARENA_BOUND in js/entities/zombies.js

/**
 * A spitter's acid blob that landed at the player's feet burned on the same
 * frame the pool appeared. Pools now wait ACID_POOL_ARM_TIME before their first
 * tick, so a player who sees the splash can step out.
 */
export function armAcidPools(pm) {
  if (!pm || pm._acidPoolsArmed || typeof pm.addAcidPool !== 'function') return false;
  pm._acidPoolsArmed = true;
  const origAdd = pm.addAcidPool;
  pm.addAcidPool = function addArmedAcidPool(pool) {
    if (pool && Number.isFinite(pool.tickTimer)) pool.tickTimer = Math.max(pool.tickTimer, ACID_POOL_ARM_TIME);
    return origAdd.call(this, pool);
  };
  return true;
}

/**
 * Virabots fired their darts with no tell, so up close a dart landed about
 * 0.13 s after it left (the fight sim flagged it). Now a Virabot that decides
 * to shoot holds still for VIRABOT_AIM_TIME under the usual "!" wind-up alert,
 * then fires along the line it aimed. A hit, stun or hook pull during the aim
 * spoils the shot. The aim is a windupTimer, so the alerts, Perfect Dodge and
 * the threat checks treat it like any other wind-up.
 */
export function installVirabotAim(pm) {
  if (!pm || pm._virabotAimInstalled) return false;
  if (typeof pm.updateViraBot !== 'function' || typeof pm.spawnViraDart !== 'function') return false;
  pm._virabotAimInstalled = true;
  const origUpdate = pm.updateViraBot;
  const origSpawnDart = pm.spawnViraDart;
  let deciding = null; // the Virabot whose own update is running

  const origSpawnBot = pm.spawnViraBot;
  pm.spawnViraBot = function spawnViraBotInMeasure(x, y, facing, owner = null) {
    if (owner?.isBoss && this.projectiles.filter((p) => p.type === 'virabot' && !p.isDead && p.owner === owner).length >= VIRABOTS_PER_BOSS) return false;
    return origSpawnBot.call(this, x, y, facing, owner);
  };

  pm.spawnViraDart = function spawnViraDartAfterAim(x, y, vx, vy, damage, owner) {
    const bot = deciding;
    if (!bot) return origSpawnDart.call(this, x, y, vx, vy, damage, owner);
    if (bot.owner?.isBoss && !bot.owner.isDead && !/^(idle|walk|summon_virabots)$/.test(bot.owner.state || 'idle')) {
      bot.shootTimer = 0.3 + Math.random() * 0.4; // not on top of the boss's own attack
      return false;
    }
    // The Virabot chose to shoot: aim first. No shot sound until it fires.
    bot.windupTimer = VIRABOT_AIM_TIME;
    bot._windupTotal = VIRABOT_AIM_TIME;
    bot._aimShot = { dx: x - bot.x, dy: y - bot.y, vx, vy, damage, owner };
    // They take turns. A swarm that fired at will left no gap to stand in, however well it was read.
    const gap = (VIRABOT_TURN * 2) / difficulty().attackers;
    for (const other of this.projectiles) {
      if (other !== bot && other.type === 'virabot' && !(other.windupTimer > 0)) other.shootTimer = Math.max(other.shootTimer, gap + Math.random() * 0.4);
    }
    return false;
  };

  pm.updateViraBot = function updateViraBotWithAim(bot, dt, groundY, player, friendlyTargets) {
    const aiming = Boolean(bot && !bot.isDead && bot.windupTimer > 0);
    const wasGrounded = Boolean(bot && bot.y >= groundY);
    deciding = bot || null;
    try {
      origUpdate.call(this, bot, dt, groundY, player, friendlyTargets);
    } finally {
      deciding = null;
    }
    // The Dark Lord's own run on a battery: left alone, a swarm used to pile up for the rest of the fight.
    if (bot && !bot.isDead && bot.owner?.isBoss && (bot._age = (bot._age || 0) + (Number(dt) || 0)) > VIRABOT_BATTERY && !(bot.windupTimer > 0)) {
      bot.pendingRemoval = bot.isDead = true;
      particles.createHitSparks(bot.x, bot.y - 12, 8, '#ff1744');
      return;
    }
    if (!bot || bot.isDead || !(bot.windupTimer > 0)) return;
    if (aiming && (bot.stunTimer > 0 || bot.hurtTimer > 0 || bot.hookPullTimer > 0)) {
      bot.windupTimer = 0;
      bot._aimShot = null;
      return;
    }
    // Plant and aim, from the frame the aim starts: no walking, no hop.
    bot.vx = 0;
    if (wasGrounded && bot.vy < 0) {
      bot.vy = 0;
      bot.isGrounded = true;
    }
    if (!aiming) return;
    bot.windupTimer -= (Number(dt) || 0) * (bot.freezeTimer > 0 ? 0.45 : 1);
    if (bot.windupTimer > 0) return;
    bot.windupTimer = 0;
    const shot = bot._aimShot;
    bot._aimShot = null;
    if (shot && origSpawnDart.call(this, bot.x + shot.dx, bot.y + shot.dy, shot.vx, shot.vy, shot.damage, shot.owner)) {
      audio.createNoiseBurst?.(0.08, 0.25, 2500);
    }
  };
  return true;
}

// True while waves.update runs the enemies (see installWaveBreather).
let enemyPhase = false;
let playerHurtInEnemyPhase = false;
let deferredEnemyHitstop = 0;
let enemyPhasePlayer = null;

/** Shake share for an enemy's own blow at this distance from the player (3D depth counts half). */
export function enemyShakeFactor(enemy, player) {
  if (!enemy || !player) return 1;
  const d = Math.abs((enemy.x || 0) - (player.x || 0)) + Math.abs((enemy.z || 0) - (player.z || 0)) * 0.5;
  if (d <= ENEMY_SHAKE_FULL_DIST) return 1;
  if (d >= ENEMY_SHAKE_ZERO_DIST) return ENEMY_SHAKE_MIN;
  return 1 - (1 - ENEMY_SHAKE_MIN) * (d - ENEMY_SHAKE_FULL_DIST) / (ENEMY_SHAKE_ZERO_DIST - ENEMY_SHAKE_FULL_DIST);
}

/**
 * Shake an enemy causes during its own update fades with its distance from the
 * player, so bosses slamming across the arena no longer keep the camera at full shake.
 */
export function scaleEnemyShakeByDistance(camera) {
  if (!camera || camera._enemyShakeScaled || typeof camera.addShake !== 'function') return camera;
  camera._enemyShakeScaled = true;
  const origAddShake = camera.addShake;
  camera.addShake = function addShakeByDistance(amount = 0.3, ...rest) {
    const enemy = enemyPhase ? getUpdatingEnemy() : null;
    const scaled = enemy && Number.isFinite(amount) ? amount * enemyShakeFactor(enemy, enemyPhasePlayer) : amount;
    return origAddShake.call(this, scaled, ...rest);
  };
  return camera;
}

export function isEnemyPhase() {
  return enemyPhase;
}

export function isWindingUp(z) {
  return Boolean(z && !z.isDead && !z.isBoss && (z.windupTimer > 0 || z.actionPhase === 'windup'));
}

/** Wind-up progress 0..1 for the "!" alert and the 3D ring (null when not winding up). */
export function getWindupProgress(z) {
  if (!z || z.isDead) return null;
  if (z.actionPhase === 'windup' && z.actionDuration > 0) {
    return Math.max(0, Math.min(1, 1 - z.actionTimer / z.actionDuration));
  }
  if (z.windupTimer > 0) {
    const total = Math.max(z.windupTimer, z._windupTotal || z.windupTimer);
    return Math.max(0, Math.min(1, 1 - z.windupTimer / total));
  }
  return null;
}

/**
 * Call right after one enemy's update. When it has just started winding up while
 * as many others as the difficulty allows are already attacking, it waits a beat
 * instead, so the player is never asked to answer more at once.
 */
export function enforceWindupCap(enemy, zombies, wasWindingUp) {
  if (!isWindingUp(enemy)) return false;
  if (wasWindingUp) return false;
  enemy._windupTotal = enemy.windupTimer > 0 ? enemy.windupTimer : 0;
  if (countAttackers(enemy, zombies) < difficulty().attackers) return false;
  enemy.windupTimer = 0;
  enemy.windupTarget = null;
  const delay = windupRetryDelay(enemy);
  if (enemy.actionPhase === 'windup') enemy.cancelHeavyAction?.(delay);
  enemy.attackCooldown = Math.max(enemy.attackCooldown || 0, delay);
  settleRefusedAttacker(enemy);
  return true;
}

/** Spread retries so a refused crowd doesn't try again on the same frame. */
export function windupRetryDelay(enemy) {
  const id = Number.isFinite(enemy?._crowdId) ? enemy._crowdId : Math.round(Math.abs(enemy?.x || 0));
  return WINDUP_OVERFLOW_DELAY + (id % 5) * 0.04;
}

/** The core already posed and squashed a refused attacker this frame: undo it. */
function settleRefusedAttacker(enemy) {
  if (typeof enemy.pose === 'string' && enemy.pose.startsWith('attack')) enemy.pose = 'zombie_idle';
  enemy.squashX = 1;
  enemy.squashY = 1;
}

export function isHitFlashing(entity, now = nowMs()) {
  return Boolean(entity && entity._hitFlashAt !== undefined && now - entity._hitFlashAt < HIT_FLASH_MS);
}

export function markHitFlash(entity) {
  if (entity) entity._hitFlashAt = nowMs();
}

/** Same radii as the 2D floor telegraph in Zombie.drawHeavyTelegraph (world units). */
export function getHeavyActionRadius(z) {
  const kind = z?.actionKind;
  if (kind === 'titan_smash') return 220;
  if (kind === 'kaboom_blast') return 225;
  if (kind === 'titan_leap' || kind === 'kaboom_leap') return kind === 'kaboom_leap' ? 175 : 180;
  if (kind === 'boom_burst') return 125;
  if (kind === 'cat_swipe') return 185;
  return 150;
}

// What a light hit must not take from a committed enemy.
const COMMITTED_STATE = Object.freeze([
  'actionPhase', 'actionKind', 'actionTimer', 'actionDuration', 'actionHitApplied', 'actionHitTargets',
  'windupTimer', 'windupTarget', 'crawlerDashTimer', 'leapActive', 'attackCooldown', 'pose', 'vx', 'vy'
]);

/**
 * Zombie prototype hooks:
 *  - every damaging hit records a hit-flash time;
 *  - a committed enemy (a lunge, or a brute-class wind-up) keeps going through light hits;
 *  - bosses pause briefly after a phase change instead of attacking at once.
 */
export function installEnemyFeel(ZombieClass, DarkLordClass = null) {
  const proto = ZombieClass?.prototype;
  if (proto && !Object.hasOwn(proto, '_gameFeelInstalled')) {
    proto._gameFeelInstalled = true;
    const origTakeDamage = proto.takeDamage;
    proto.takeDamage = function takeDamageWithFeel(amount, knockbackDir, knockbackPower, isCrit, ...rest) {
      const hpBefore = this.hp;
      const armoured = isCommitted(this) && !isHeavyHit(amount, knockbackPower, isCrit);
      if (!armoured) {
        const res = origTakeDamage.call(this, amount, knockbackDir, knockbackPower, isCrit, ...rest);
        if (this.hp < hpBefore) markHitFlash(this);
        return res;
      }
      const saved = {};
      for (const key of COMMITTED_STATE) saved[key] = this[key];
      const { x } = this;
      const res = origTakeDamage.call(this, amount, knockbackDir, knockbackPower, isCrit, ...rest);
      if (this.hp < hpBefore) markHitFlash(this);
      // A stalker that blinked away has left its attack behind.
      if (this.hp > 0 && !this.isDead && this.x === x) {
        Object.assign(this, saved);
        this.hurtTimer = 0;
        this.isHurt = false;
        this.armourFlashAt = nowMs();
      }
      return res;
    };
    // Refuse an over-the-cap heavy attack before the core plays its whoosh and poses it.
    const origBeginHeavy = proto.beginHeavyAction;
    if (typeof origBeginHeavy === 'function') {
      proto.beginHeavyAction = function beginHeavyActionWithCap(...args) {
        if (!this.isBoss && countAttackers(this, getStepCrowd()) >= difficulty().attackers) {
          this.attackCooldown = Math.max(this.attackCooldown || 0, windupRetryDelay(this));
          settleRefusedAttacker(this);
          return false;
        }
        const began = origBeginHeavy.apply(this, args);
        // A slam or a lit fuse covers 125 to 150 px: long enough to read it and walk out.
        if (began && !this.isBoss) this.actionTimer = this.actionDuration = tellTime(HEAVY_TELL);
        return began;
      };
    }
    wrapPhasePause(proto, (boss) => {
      boss.cancelHeavyAction?.(BOSS_PHASE_PAUSE);
      boss.windupTimer = 0;
      boss.windupTarget = null;
      boss.attackCooldown = Math.max(boss.attackCooldown || 0, BOSS_PHASE_PAUSE);
      boss.vx = 0;
      boss._bossVx = 0; // boss_motion.js eases from this; without it the boss glides through the pause
    }, (z) => (z.isBoss ? z.bossPhase : undefined));
  }
  const dlProto = DarkLordClass?.prototype;
  if (dlProto && !Object.hasOwn(dlProto, '_gameFeelInstalled')) {
    dlProto._gameFeelInstalled = true;
    const origTakeDamage = dlProto.takeDamage;
    if (typeof origTakeDamage === 'function') {
      dlProto.takeDamage = function takeDamageWithFlash(...args) {
        const hpBefore = this.hp;
        const res = origTakeDamage.apply(this, args);
        if (this.hp < hpBefore) markHitFlash(this);
        return res;
      };
    }
    // Knockback used to glide the Dark Lord ~170 px across the floor during energy waves.
    const origDlPhysics = dlProto.applyPhysics;
    if (typeof origDlPhysics === 'function') {
      dlProto.applyPhysics = function applyPhysicsWithGrip(dt, ...rest) {
        if (this.state === 'energy_waves' && this.isGrounded !== false && dt > 0) {
          this.vx *= Math.exp(-DARK_LORD_SLIDE_DAMP * dt);
        }
        return origDlPhysics.call(this, dt, ...rest);
      };
    }
    wrapPhasePause(dlProto, (boss) => {
      // Leave an active laser alone; anything else resets to a short idle beat.
      if (boss.state !== 'doom_laser') boss.state = 'idle';
      boss.actionCooldown = Math.max(boss.actionCooldown || 0, BOSS_PHASE_PAUSE);
      boss.vx = 0;
      boss._bossVx = 0;
    }, (b) => b.phase);
  }
}

function wrapPhasePause(proto, pause, readPhase) {
  const origUpdate = proto.update;
  if (typeof origUpdate !== 'function') return;
  proto.update = function updateWithPhasePause(...args) {
    const before = readPhase(this);
    const res = origUpdate.apply(this, args);
    const after = readPhase(this);
    if (Number.isFinite(before) && Number.isFinite(after) && after > before && !this.isDead) pause(this);
    return res;
  };
}

/**
 * Hitstop rules on top of the core's (one stop, then a 0.18 s cooldown):
 *  - a stop too short to freeze a frame is skipped instead of burning the cooldown;
 *  - a heavier stop than the last one granted lands even inside the cooldown
 *    (a finisher right after a jab still freezes);
 *  - while the enemies update, a stop only lands if the player was actually hit,
 *    so a boss slam that whiffs no longer freezes the whole fight.
 */
export function allowHeavierHitstop(camera) {
  if (!camera || camera._heavierHitstop || typeof camera.addHitstop !== 'function') return camera;
  camera._heavierHitstop = true;
  const origAddHitstop = camera.addHitstop.bind(camera);
  camera._lastHitstop = 0;
  camera.addHitstop = (duration = 0.05) => {
    const d = Math.min(MAX_HITSTOP, Number(duration) || 0);
    if (!(d > 0)) return;
    if (enemyPhase && !playerHurtInEnemyPhase) {
      deferredEnemyHitstop = Math.max(deferredEnemyHitstop, d);
      return;
    }
    if (d < MIN_VISIBLE_HITSTOP) return;
    if (camera.hitstopCooldown > 0) {
      if (d > (camera._lastHitstop || 0)) {
        camera.hitstopTimer = Math.max(camera.hitstopTimer || 0, d);
        camera._lastHitstop = d;
      }
      return;
    }
    origAddHitstop(d);
    camera._lastHitstop = d;
  };
  return camera;
}

/**
 * A boss that dies while other bosses fight on gets no camera swing to its body
 * (the core focuses on every boss death, which pulled the view off live threats).
 */
export function guardBossDeathFocus(camera, waves) {
  if (!camera || !waves || camera._bossDeathFocusGuard || typeof camera.focusOn !== 'function') return camera;
  camera._bossDeathFocusGuard = true;
  const origFocusOn = camera.focusOn.bind(camera);
  camera.focusOn = (x, y, ...rest) => {
    if (enemyPhase && isBossDeathCue(waves.zombies, x) && hasLiveBoss(waves.zombies)) return false;
    return origFocusOn(x, y, ...rest);
  };
  return camera;
}

function isBossDeathCue(zombies, x) {
  if (!Array.isArray(zombies)) return false;
  for (let i = 0; i < zombies.length; i++) {
    const z = zombies[i];
    if (z && z.isBoss && z.isDead && Math.abs(z.x - x) < 1) return true;
  }
  return false;
}

function hasLiveBoss(zombies) {
  for (let i = 0; i < zombies.length; i++) {
    const z = zombies[i];
    if (z && z.isBoss && !z.isDead && !z.pendingRemoval) return true;
  }
  return false;
}

/**
 * Player melee contact feedback: a punch sound and a little screen shake on every
 * connecting hit (the first combo hits used to be silent). `filterTargets` lets
 * 3D restrict hits to the player's depth lane.
 */
export function wrapMeleeFeedback(player, { audio = null, filterTargets = null, onBlow = null } = {}) {
  if (!player || player._meleeFeedbackWrapped || typeof player.checkMeleeHits !== 'function') return player;
  player._meleeFeedbackWrapped = true;
  const origCheck = player.checkMeleeHits;
  player.checkMeleeHits = function checkMeleeHitsWithFeedback(zombies, range, damage, knockback, isCrit, sparkColor, camera, isUppercut, options) {
    let targets = filterTargets && Array.isArray(zombies) ? filterTargets(zombies, this) : zombies;
    if (Array.isArray(targets) && targets.some((z) => z?._away)) targets = targets.filter((z) => !z?._away); // behind the tab in front
    const move = this.activeMove?.definition?.id;
    range *= 1 + (this.reachBonus || 0);
    returnAcid(this, targets);
    onBlow?.(this, move, range, damage);
    const hit = withStrike(this, move, isHeavyMove(move, isCrit), () =>
      origCheck.call(this, targets, range, damage, knockback, isCrit, sparkColor, camera, isUppercut, options));
    if (hit && this.activeMove?.action === 'weapon') {
      const reach = range + 60;
      onWeaponLanded(this, targets.filter((z) => z && Math.abs(z.x - this.x) < reach && (z.x - this.x) * this.facing > -45), targets);
    }
    if (filterTargets === filterTargetsByDepth && Array.isArray(zombies)) {
      this.laneMiss = null;
      if (!hit && targets.length < zombies.length) {
        // The attack reached this X/Y position but missed in depth. Only
        // suggest a correction if the player was facing a nearby victim.
        let gap = 320;
        for (const z of zombies) {
          if (!z || z.isDead || (z.x - this.x) * this.facing < 0) continue;
          const dz = Math.abs((z.z || 0) - (this.z || 0));
          if (dz <= meleeDepth(z) || dz >= gap || Math.hypot(z.x - this.x, z.y - this.y) >= range + (z.radius || 20)) continue;
          this.laneMiss = { target: z, until: this.simTime + .65 };
          gap = dz;
        }
      }
    }
    if (hit) {
      const tier = options?.impactTier || (isCrit ? 'heavy' : 'light');
      audio?.playPunch?.(tier === 'heavy' ? 'heavy' : 'light', this.encore?.stage);
      const profile = IMPACT_PROFILES[tier] || IMPACT_PROFILES.light;
      camera?.addShake?.(profile.shake * MELEE_SHAKE_SCALE);
    }
    return hit;
  };
  const origSlam = player.applyGroundSlamDamage;
  if (typeof origSlam === 'function') {
    player.applyGroundSlamDamage = function slamWithMove(...args) {
      return withStrike(this, 'dive', true, () => origSlam.apply(this, args));
    };
  }
  return player;
}

const meleeDepth = z => z.isBoss ? BOSS_HIT_DEPTH : PLAYER_HIT_DEPTH;

/** Keeps targets in the player's 3D depth lane (bosses get a wider lane). */
export function filterTargetsByDepth(zombies, player) {
  const pz = player?.z || 0;
  return zombies.filter((z) => z && Math.abs((z.z || 0) - pz) <= meleeDepth(z));
}

// A short chalk arrow at the hero's feet. Project a point along Z so the
// cue follows the current camera, including the overhead view.
export function drawLaneMiss(ctx, player, camera, reduced) {
  const miss = player?.laneMiss;
  if (!miss) return;
  const foe = miss.target;
  const left = miss.until - player.simTime;
  const dz = foe.z - player.z;
  if (left <= 0 || foe.isDead || Math.abs(dz) <= meleeDepth(foe)) {
    player.laneMiss = null;
    return;
  }
  const { x, y, visible } = camera.worldToScreen(player.x, player.y, player.z);
  const dest = camera.worldToScreen(player.x, player.y, foe.z);
  if (!visible || !dest.visible) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(dest.y - y, dest.x - x));
  ctx.globalAlpha = reduced ? 1 : Math.min(1, left * 6);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(9, 0); ctx.lineTo(30, 0);
  ctx.moveTo(23, -6); ctx.lineTo(30, 0); ctx.lineTo(23, 6);
  ctx.strokeStyle = '#121a30'; ctx.lineWidth = 6; ctx.stroke();
  ctx.strokeStyle = '#98f8ff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}

/** True when an ordinary enemy is too far away in depth to hurt the player in 3D. */
export function isOutOfDepthLane(attacker, player) {
  if (!attacker || attacker.isBoss || !player) return false;
  if (!Number.isFinite(attacker.z) || !Number.isFinite(player.z)) return false;
  return Math.abs(attacker.z - player.z) > ENEMY_HIT_DEPTH;
}

/** Taking damage: the difficulty's share of it, a small shake, a light hitstop and a brief flash. */
export function wrapDamageFeedback(player, getCamera) {
  if (!player || player._damageFeedbackWrapped || typeof player.takeDamage !== 'function') return player;
  player._damageFeedbackWrapped = true;
  const origTakeDamage = player.takeDamage;
  player.takeDamage = function takeDamageWithFeedback(amount, ...rest) {
    const hpBefore = this.hp;
    const share = difficulty().damage * (this._activeAttacker?.isBoss ? this._bossHeat || 1 : 1);
    // Late enemies hit for the health a player can have bought by then. Without it, still no one-hit knockouts.
    const attacker = this._activeAttacker;
    const most = attacker && !attacker.isBoss ? Math.round(this.maxHp * ENEMY_HIT_CAP) : Infinity;
    const dealt = !(amount > 0) || (share === 1 && amount <= most) ? amount : Math.max(1, Math.round(Math.min(amount, most) * share));
    const res = origTakeDamage.call(this, dealt, ...rest);
    if (this.hp < hpBefore) {
      markHitFlash(this);
      const camera = getCamera?.();
      camera?.addShake?.(PLAYER_HURT_SHAKE);
      // A boss blow that connects keeps the freeze it asked for before the damage landed.
      const stop = Math.max(PLAYER_HURT_HITSTOP, enemyPhase ? deferredEnemyHitstop : 0);
      if (enemyPhase) {
        playerHurtInEnemyPhase = true;
        deferredEnemyHitstop = 0;
      }
      camera?.addHitstop?.(stop);
    }
    return res;
  };
  return player;
}

/**
 * Landing squash for any surface (the core only squashes on the floor, not on
 * platforms or blocks). Pass the grounded flag and vy from before the update.
 */
export function applyLandingSquash(player, wasGrounded, prevVy) {
  if (!player || wasGrounded || !player.isGrounded || !(prevVy > 100)) return false;
  player.squashX = Math.max(player.squashX || 1, Math.min(1.35, 1 + prevVy / 1600));
  player.squashY = Math.min(player.squashY || 1, Math.max(0.72, 1 - prevVy / 2000));
  return true;
}

/** 2D only: enemies flash white for a moment when hit (blue when armour shrugs a hit off). */
export function installZombieHitFlash2D(ZombieClass = Zombie) {
  const proto = ZombieClass?.prototype;
  if (!proto || Object.hasOwn(proto, '_hitFlash2DInstalled')) return;
  proto._hitFlash2DInstalled = true;
  const origDraw = proto.draw;
  proto.draw = function drawWithHitFlash(ctx, ...rest) {
    const renderer = this.renderer;
    const now = nowMs();
    const armour = this.armourFlashAt !== undefined && now - this.armourFlashAt < 120;
    if (!renderer || !(armour || isHitFlashing(this, now))) return origDraw.call(this, ctx, ...rest);
    const color = renderer.color;
    renderer.color = armour ? '#93c5fd' : '#ffffff';
    try {
      return origDraw.call(this, ctx, ...rest);
    } finally {
      renderer.color = color;
    }
  };
}

const cameraTargetScratch = { x: 0, y: 0, vx: 0, vy: 0, feelVy: 0, facing: 1, isGrounded: true, isAwakened: false };

/**
 * 2D camera feel: continuous look-ahead (no lurch when you start or stop running),
 * zoom driven by run speed only (jumps no longer pump the zoom), and a softer
 * vertical follow while airborne so every hop doesn't bob the whole screen.
 */
export function installCameraFeel2D(camera) {
  if (!camera || camera._cameraFeel2D || typeof camera.update !== 'function') return camera;
  camera._cameraFeel2D = true;
  camera.getTargetPosition = function getTargetPositionWithFeel(target) {
    const { height } = this.getViewportSize();
    const vx = Number.isFinite(target.vx) ? target.vx : 0;
    const vy = Number.isFinite(target.feelVy) ? target.feelVy : (Number.isFinite(target.vy) ? target.vy : 0);
    const leadX = Math.max(-90, Math.min(90, (target.facing || 1) * 58 + vx * 0.1));
    const airborneLeadY = target.isGrounded === false ? Math.max(-20, Math.min(28, vy * 0.04)) : 0;
    const groundOffset = height <= 500
      ? Math.max(36, height * 0.1)
      : Math.max(82, Math.min(190, height * 0.24));
    return { x: target.x + leadX, y: target.y - groundOffset + airborneLeadY + (this.lookDown || 0) * (height <= 500 ? 0.4 : 1) };
  };
  const origUpdate = camera.update.bind(camera);
  camera.update = (dt, target, zombieCount) => {
    if (!target) return origUpdate(dt, target, zombieCount);
    const s = cameraTargetScratch;
    s.x = target.x;
    s.y = target.y;
    s.vx = target.vx;
    s.vy = 0; // zoom reads hypot(vx, vy): run speed only
    s.feelVy = target.vy;
    s.facing = target.facing;
    s.isGrounded = target.isGrounded;
    s.isAwakened = target.isAwakened;
    const prevY = camera.y;
    const res = origUpdate(dt, s, zombieCount);
    if (target.isGrounded === false && Number.isFinite(prevY)) {
      camera.y = prevY + (camera.y - prevY) * 0.45;
      camera.clampToArena?.();
    }
    return res;
  };
  return camera;
}

/** Toggles the red low-HP pulse on the screen vignette (class change only when it flips). */
export function syncLowHpVignette(el, player) {
  if (!el || !player) return false;
  const maxHp = player.maxHp || 0;
  const low = !player.isDead && maxHp > 0 && player.hp > 0 && player.hp / maxHp < LOW_HP_RATIO;
  if (el._lowHp !== low) {
    el._lowHp = low;
    el.classList?.toggle('low-hp', low);
  }
  return low;
}

/**
 * Waves: the next authored pack waits until the current one is nearly cleared
 * (or a few seconds pass), and the last kill of a wave gets a beat of hitstop.
 */
export function installWaveBreather(waves) {
  if (!waves || waves._breatherInstalled || typeof waves.update !== 'function') return waves;
  waves._breatherInstalled = true;
  const origUpdate = waves.update;
  // Explicit parameters (waves.update takes 8) so the per-frame wrapper allocates no rest array.
  waves.update = function updateWithBreather(dt, player, groundY, sketchBlocks, camera, a6, a7, a8) {
    const step = Number.isFinite(dt) ? dt : 0;
    this._packClock = (this._packClock || 0) + step;
    const queue = this.spawnQueue || [];
    const head = queue[0];
    if (this._lessonLeft > 0) this._lessonLeft -= step;
    if (head && this.isWaveActive && this.spawnTimer - step <= 0 && (inLesson(this) || shouldHoldPack(this, head))) {
      this.spawnTimer = step + 0.05;
    }
    const queuedBefore = queue.length;
    const aliveBefore = this.zombies?.length || 0;
    const outerPhase = enemyPhase;
    const outerPlayer = enemyPhasePlayer;
    enemyPhase = true;
    enemyPhasePlayer = player || null;
    playerHurtInEnemyPhase = false;
    deferredEnemyHitstop = 0;
    let res;
    try {
      res = origUpdate.call(this, dt, player, groundY, sketchBlocks, camera, a6, a7, a8);
    } finally {
      enemyPhase = outerPhase;
      enemyPhasePlayer = outerPlayer;
      playerHurtInEnemyPhase = false;
      deferredEnemyHitstop = 0;
    }
    if (head && (this.spawnQueue?.length || 0) < queuedBefore) {
      if (head.packIndex !== this._lastPackIndex) this._packClock = 0;
      this._lastPackIndex = head.packIndex;
      if (isLesson(head) && !hasLearned(head.type)) {
        this._lessonEnemy = this.zombies?.findLast?.((z) => z?.type === head.type) || null;
        this._lessonLeft = LESSON_HOLD;
      }
    }
    if (aliveBefore > 0 && (this.zombies?.length || 0) === 0 && (this.spawnQueue?.length || 0) === 0) {
      camera?.addHitstop?.(WAVE_CLEAR_HITSTOP);
      camera?.addZoomPunch?.(WAVE_CLEAR_ZOOM);
    }
    return res;
  };
  const origStart = waves.startWave;
  if (typeof origStart === 'function') {
    waves.startWave = function startWaveWithBreather(...args) {
      this._lastPackIndex = undefined;
      this._packClock = 0;
      this._lessonLeft = 0;
      this._lessonEnemy = null;
      return origStart.apply(this, args);
    };
  }
  return waves;
}

/** A new kind stands alone until its answer has been given, it is down, or the lesson has run long. */
function inLesson(waves) {
  const z = waves._lessonEnemy;
  if (!z || !(waves._lessonLeft > 0) || z.isDead || hasLearned(z.type)) return false;
  return true;
}

function shouldHoldPack(waves, head) {
  if (!Number.isFinite(head.packIndex) || waves._lastPackIndex === undefined) return false;
  if (head.packIndex === waves._lastPackIndex) return false;
  if (waves.bossZombie && !waves.bossZombie.isDead) return false;
  if ((waves._packClock || 0) >= WAVE_BREATHER_MAX_WAIT) return false;
  let alive = 0;
  const list = waves.zombies || EMPTY_LIST;
  for (let i = 0; i < list.length; i++) {
    const z = list[i];
    if (z && !z.isDead && !z.isBoss) alive++;
  }
  return alive > WAVE_BREATHER_ALIVE;
}

/**
 * Comic "!" over an enemy that is winding up; grows and changes colour as the
 * hit nears (yellow to red, or yellow to sky blue in the colour-blind palette).
 */
export function drawWindupAlert(ctx, x, y, progress, scale = 1) {
  if (!ctx || !Number.isFinite(x) || !Number.isFinite(y)) return;
  const p = Math.max(0, Math.min(1, progress || 0));
  const size = (15 + p * 9) * scale;
  ctx.save();
  ctx.globalAlpha = 0.65 + p * 0.35;
  ctx.font = `900 ${Math.round(size)}px 'Bungee', Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#000000';
  const pal = telegraphPalette();
  ctx.fillStyle = p > 0.6 ? pal.alertLate : pal.alertEarly;
  ctx.strokeText('!', x, y);
  ctx.fillText('!', x, y);
  ctx.restore();
}
