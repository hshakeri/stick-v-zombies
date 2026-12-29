// ============================================================================
// Crowd motion for both editions (2D and 3D).
//
// A big fight (several bosses plus a full pack of mobs) used to look jittery:
//  - ordinary enemies switched between full walk speed and a dead stop every
//    frame at the edge of their attack range;
//  - the core crowd shove was uncapped and switched on at full strength the
//    moment another enemy came within 60 depth units, so enemies popped sideways;
//  - mobs shoved bosses around (a Titan walked in, got popped back, walked in again);
//  - bosses never kept apart, so two of them could stand inside each other.
//
// This module replaces the core shove (js/entities/zombies.js) through prototype
// hooks, because the core has to stay inside its 500 KB source budget:
//  - the shove fades in with height and depth overlap and is capped;
//  - only ordinary enemies are shoved, and only by other ordinary enemies;
//  - an ordinary enemy's walking speed eases toward what its AI asks for;
//  - bosses ease apart from each other after every wave update.
// The optional stage residents adjust their motions just before integration.
// ============================================================================
import { Zombie } from '../../js/entities/zombies.js?v=11.1';
import { stepCreature } from './stage_creatures.js?v=1.1';

export const CROWD_GAP = 14;              // same spacing as the core shove (px beyond both radii)
export const CROWD_STIFFNESS = 9;         // px/s of shove per px of overlap (the core value)
export const CROWD_MAX_PUSH = 150;        // px/s: the shove never outruns a walking enemy by much
export const CROWD_FULL_DY = 20;          // height gap that still counts as full contact
export const CROWD_ZERO_DY = 50;          // ...and the gap where the shove has faded out
export const CROWD_FULL_DZ = 30;          // 3D: same lane
export const CROWD_ZERO_DZ = 90;          // 3D: clearly a different lane
export const WALK_EASE_RATE = 14;         // 1/s: walking speed follows the AI in about 70 ms
export const WALK_EASE_MAX_SPEED = 1.3;   // ...only for normal walking (faster moves are attacks)
export const FACING_DEADZONE = 8;         // px: a target this close in x does not flip anyone's facing
export const OVERHEAD_HOLD_DY = 30;       // a target this far above, inside the deadzone, is waited for, not chased
export const RUNNER_BAND_SPEED = 0.6;     // runners between leaps close in at this share of their speed
export const BOSS_GAP = 10;
export const BOSS_SPREAD_SPEED = 90;      // px/s each boss drifts apart while overlapping
export const BOSS_FULL_DZ = 40;
export const BOSS_ZERO_DZ = 130;
export const BOSS_FULL_DY = 40;
export const BOSS_ZERO_DY = 110;
const ARENA_BOUND = 1060;                 // ZOMBIE_ARENA_BOUND in js/entities/zombies.js
const NO_CROWD = Object.freeze([]);

let crowdForStep = null;
let playerForStep = null;
let updatingEnemy = null;
let nextCrowdId = 1;

/** The crowd of the enemy update in progress (null outside one). */
export function getStepCrowd() {
  return crowdForStep;
}

/** The enemy whose update is running right now (null outside one). */
export function getUpdatingEnemy() {
  return updatingEnemy;
}

/** 1 up to `full`, 0 from `zero` on, linear in between. */
export function overlapFalloff(gap, full, zero) {
  if (!(gap > full)) return 1;
  if (gap >= zero) return 0;
  return 1 - (gap - full) / (zero - full);
}

function crowdId(e) {
  if (!e._crowdId) e._crowdId = nextCrowdId++;
  return e._crowdId;
}

/**
 * Sideways shove (px/s) on one ordinary enemy from the ordinary enemies around it.
 * Bosses neither give nor take this shove.
 */
export function computeCrowdPush(e, crowd) {
  if (!e || e.isBoss || !Array.isArray(crowd)) return 0;
  const r = Number.isFinite(e.radius) ? e.radius : 20;
  const ez = e.z || 0;
  let push = 0;
  for (let i = 0; i < crowd.length; i++) {
    const o = crowd[i];
    if (!o || o === e || o.isDead || o.isBoss) continue;
    const dx = e.x - o.x;
    const minDist = r + (Number.isFinite(o.radius) ? o.radius : 20) + CROWD_GAP;
    const adx = dx < 0 ? -dx : dx;
    if (adx >= minDist) continue;
    const wy = overlapFalloff(Math.abs(e.y - o.y), CROWD_FULL_DY, CROWD_ZERO_DY);
    if (wy <= 0) continue;
    const wz = overlapFalloff(Math.abs(ez - (o.z || 0)), CROWD_FULL_DZ, CROWD_ZERO_DZ);
    if (wz <= 0) continue;
    // Exactly stacked: a fixed order per pair, so the two never swap sides frame to frame.
    const dir = dx > 0 ? 1 : (dx < 0 ? -1 : (crowdId(e) > crowdId(o) ? 1 : -1));
    push += dir * (minDist - adx) * CROWD_STIFFNESS * wy * wz;
  }
  if (push > CROWD_MAX_PUSH) return CROWD_MAX_PUSH;
  if (push < -CROWD_MAX_PUSH) return -CROWD_MAX_PUSH;
  return push;
}

/** True on the core's normal walk/attack path (the only path the core shoved on). */
function isOnWalkPath(e) {
  return !e.isBoss
    && !e.isDead
    && !(e.hookPullTimer > 0)
    && !(e.hurtTimer > 0)
    && !(e.stunTimer > 0)
    && !(e.windupTimer > 0)
    && !(e.crawlerDashTimer > 0)
    && !(e.lungeTimer > 0)
    && !(e.bombTimer > 0)
    && !e.leapActive
    && (e.actionPhase === undefined || e.actionPhase === 'idle')
    && e.isGrounded !== false;
}

/** Eases `current` toward `target` at `rate` per second, frame-rate independent. */
export function easeToward(current, target, rate, dt) {
  if (!Number.isFinite(current)) return target;
  if (!(dt > 0)) return current;
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

/**
 * Runs inside Zombie#applyPhysics, before the position step.
 * Adds the soft crowd shove and eases normal walking. `player` (optional) is the
 * update's player, used for the overhead hold.
 */
export function stepCrowdWalk(e, crowd, dt, player = null) {
  if (!isOnWalkPath(e)) return;
  const walkSpeed = (e.speed || 100) * (e.gaitScale || 1) * (e.freezeTimer > 0 ? 0.45 : 1);
  const facing = e.facing >= 0 ? 1 : -1;
  // Between leaps the core runner AI never sets a speed, so a landed leap kept
  // sliding at leap speed (often away from the player). Close in at a jog instead.
  if (e.behavior === 'runner' && e.attackCooldown > 0
      && (Math.abs(e.vx) > walkSpeed * 1.05 || (Math.abs(e.vx) > 1 && Math.sign(e.vx) !== facing))) {
    e.vx = facing * walkSpeed * RUNNER_BAND_SPEED;
    if (e.pose === 'jump_rise' || e.pose === 'jump_fall') e.pose = 'run';
  }
  let aiVx = Number.isFinite(e.vx) ? e.vx : 0;
  // Right under a player standing above: wait instead of stepping back and forth.
  if (isUnderPlayer(e, player)) {
    aiVx = 0;
    settleWalkPose(e);
  }
  let push = crowd ? computeCrowdPush(e, crowd) : 0;
  // A mob that has stopped in range is not shoved on into (or past) its target.
  if (aiVx === 0 && push * facing > 0) push = 0;
  const target = aiVx + push;
  // Only plain walking is eased; a lunge or dash keeps its snap.
  if (Math.abs(aiVx) > walkSpeed * WALK_EASE_MAX_SPEED) {
    e.vx = target;
    return;
  }
  e.vx = easeToward(e._walkVx, target, WALK_EASE_RATE, dt);
}

/** True when the player stands almost straight above the enemy (it can only wait there). */
export function isUnderPlayer(e, player) {
  return Boolean(player && !player.isDead && Number.isFinite(player.x)
    && Math.abs(player.x - e.x) < FACING_DEADZONE && player.y < e.y - OVERHEAD_HOLD_DY);
}

function settleWalkPose(e) {
  if (e.pose === 'zombie_walk' || e.pose === 'run' || e.pose === 'walk') e.pose = 'zombie_idle';
}

/**
 * A boss walking under a raised player overshot its x every frame and walked
 * back (the core walk has no deadzone). Bosses skip the crowd step, so they
 * get only this hold.
 */
export function holdBossUnderPlayer(e, player) {
  if (!e.isBoss || e.isDead || e.isGrounded === false || e.hurtTimer > 0) return false;
  if (e.actionPhase !== undefined && e.actionPhase !== 'idle') return false;
  if (!isUnderPlayer(e, player)) return false;
  e.vx = 0;
  settleWalkPose(e);
  return true;
}

/**
 * Restores the previous facing when a target almost straight above or on top
 * of the enemy would flip it, so sprites stop mirroring every frame. Only for
 * ordinary movement: attacks that turn on purpose are left alone.
 */
export function holdFacingInDeadzone(e, prevFacing, player) {
  if (!e || e.isDead || !player || prevFacing === undefined || e.facing === prevFacing) return false;
  if (Math.abs((player.x || 0) - e.x) >= FACING_DEADZONE) return false;
  if (e.leapActive || e.isHurt) return false;
  if (e.actionPhase !== undefined && e.actionPhase !== 'idle') return false;
  if (e.state !== undefined && e.state !== 'idle' && e.state !== 'walk' && e.state !== 'recover') return false;
  e.facing = prevFacing;
  return true;
}

/** Facing deadzone for any enemy class with the shared update(dt, groundY, player, ...) signature. */
export function installFacingDeadzone(proto) {
  if (!proto || Object.hasOwn(proto, '_facingDeadzoneInstalled') || typeof proto.update !== 'function') return;
  proto._facingDeadzoneInstalled = true;
  const origUpdate = proto.update;
  proto.update = function updateWithFacingDeadzone(dt, groundY, player, sketchBlocks, camera, platforms, enemies, friendlyTargets) {
    const prevFacing = this.facing;
    const prevEnemy = updatingEnemy;
    updatingEnemy = this;
    try {
      return origUpdate.call(this, dt, groundY, player, sketchBlocks, camera, platforms, enemies, friendlyTargets);
    } finally {
      updatingEnemy = prevEnemy;
      holdFacingInDeadzone(this, prevFacing, player);
    }
  };
}

function bossHalfWidth(b) {
  if (Number.isFinite(b.radius) && b.radius > 0) return b.radius;
  if (Number.isFinite(b.width) && b.width > 0) return b.width * 0.5;
  return 40;
}

function isSpreadableBoss(b) {
  return Boolean(b && b.isBoss && !b.isDead && !b.pendingRemoval && !b.isFlying && b.type !== 'ender_dragon');
}

/**
 * Bosses drift apart (by position, at most BOSS_SPREAD_SPEED each) while their
 * bodies overlap, so two of them never stand inside each other. Their AI and
 * velocities are left alone. Returns how many pairs were eased apart.
 */
export function spreadBosses(zombies, dt) {
  if (!Array.isArray(zombies) || !(dt > 0)) return 0;
  let pairs = 0;
  for (let i = 0; i < zombies.length; i++) {
    const a = zombies[i];
    if (!isSpreadableBoss(a)) continue;
    for (let j = i + 1; j < zombies.length; j++) {
      const b = zombies[j];
      if (!isSpreadableBoss(b)) continue;
      const dx = a.x - b.x;
      const adx = dx < 0 ? -dx : dx;
      const minDist = bossHalfWidth(a) + bossHalfWidth(b) + BOSS_GAP;
      if (adx >= minDist) continue;
      const wy = overlapFalloff(Math.abs((a.y || 0) - (b.y || 0)), BOSS_FULL_DY, BOSS_ZERO_DY);
      const wz = overlapFalloff(Math.abs((a.z || 0) - (b.z || 0)), BOSS_FULL_DZ, BOSS_ZERO_DZ);
      const w = wy * wz;
      if (w <= 0) continue;
      const dir = dx > 0 ? 1 : (dx < 0 ? -1 : (crowdId(a) > crowdId(b) ? 1 : -1));
      const step = Math.min((minDist - adx) * 0.5, BOSS_SPREAD_SPEED * dt) * w;
      moveBossX(a, dir * step);
      moveBossX(b, -dir * step);
      pairs++;
    }
  }
  return pairs;
}

function moveBossX(b, delta) {
  b.x = Math.max(-ARENA_BOUND, Math.min(ARENA_BOUND, b.x + delta));
}

/**
 * Installs the crowd hooks on the Zombie prototype and the boss spread on
 * waves.update. Idempotent.
 */
export function installCrowdMotion(ZombieClass = Zombie, waves = null) {
  const proto = ZombieClass?.prototype;
  if (proto && !Object.hasOwn(proto, '_crowdMotionInstalled')) {
    proto._crowdMotionInstalled = true;
    const origUpdate = proto.update;
    // Explicit parameters (the core takes 8) so the hook allocates nothing per frame.
    proto.update = function updateWithCrowdMotion(dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets) {
      const prevCrowd = crowdForStep;
      const prevPlayer = playerForStep;
      const prevFacing = this.facing;
      const prevEnemy = updatingEnemy;
      crowdForStep = Array.isArray(zombies) ? zombies : null;
      playerForStep = player || null;
      updatingEnemy = this;
      try {
        // The core shove is replaced by stepCrowdWalk, so the core gets an empty crowd.
        return origUpdate.call(this, dt, groundY, player, sketchBlocks, camera, platforms, NO_CROWD, friendlyTargets);
      } finally {
        crowdForStep = prevCrowd;
        playerForStep = prevPlayer;
        updatingEnemy = prevEnemy;
        holdFacingInDeadzone(this, prevFacing, player);
      }
    };
    const origApplyPhysics = proto.applyPhysics;
    proto.applyPhysics = function applyPhysicsWithCrowdMotion(dt, groundY, sketchBlocks) {
      if (this.stageCreature) stepCreature(this, dt);
      stepCrowdWalk(this, crowdForStep, dt, playerForStep);
      holdBossUnderPlayer(this, playerForStep);
      // Hit damping is for knockback: it must not stall a boss mid-leap or mid-dash.
      const keepMomentum = this.isBoss && this.hurtTimer > 0 && this.actionPhase !== undefined && this.actionPhase !== 'idle';
      const hurtTimer = this.hurtTimer;
      if (keepMomentum) this.hurtTimer = 0;
      let res;
      try {
        res = origApplyPhysics.call(this, dt, groundY, sketchBlocks);
      } finally {
        if (keepMomentum) this.hurtTimer = hurtTimer;
      }
      this._walkVx = this.vx;
      return res;
    };
  }
  if (waves && !waves._crowdMotionInstalled && typeof waves.update === 'function') {
    waves._crowdMotionInstalled = true;
    const origWavesUpdate = waves.update;
    waves.update = function updateWithBossSpread(dt, player, groundY, sketchBlocks, camera, a6, a7, a8) {
      const res = origWavesUpdate.call(this, dt, player, groundY, sketchBlocks, camera, a6, a7, a8);
      spreadBosses(this.zombies, dt);
      return res;
    };
  }
  return waves;
}
