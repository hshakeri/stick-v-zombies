// ============================================================================
// Shared characteristic boss motion core for both editions (2D and 3D).
//
// Provides zero-allocation, frame-rate-independent velocity easing, gait pulses,
// anti-repeat situational attack selection, heavy-hit flinch recoil, gaze/
// glitch-step geometry helpers, and idempotent core boss prototype hooks.
// ============================================================================
import { easeToward, FACING_DEADZONE, isUnderPlayer, holdFacingInDeadzone } from './crowd_motion.js?v=1.2';
import { Zombie } from '../../js/entities/zombies.js?v=10.1';
import { DarkLord } from '../../js/entities/dark_lord.js?v=10.1';
import { KingOrange } from '../../js/entities/king_orange.js?v=10.1';
import { H4C3R } from '../../js/entities/h4c3r.js?v=10.1';
import { BOSS_TURN_RATES } from './boss_registry.js?v=1.0';

export const ENDERMAN_GLITCH_CLEARANCE = 130;
export const ENDERMAN_STARE_DWELL = 0.35;
export const ENDERMAN_STARE_RANGE = 340;
export const ENDERMAN_STARE_COOLDOWN = 4.0;
// The Dark Lord's own blade wind-up (0.22 s) landed the first slash before a
// player could react; the fight sim flagged it. Hold the wind-up this long.
export const DARK_LORD_BLADE_WINDUP = 0.4;

// Per-boss rates live in boss_registry.js; bosses without one use the default.
export const BOSS_WEIGHT_TURN_RATES = Object.freeze({ ...BOSS_TURN_RATES, default: 12 });

// Pre-allocated attack key & weight tables (zero per-frame allocations).
const TITAN_KEYS = Object.freeze(['titan_smash', 'titan_leap']);
const TITAN_WEIGHTS = [0, 0];

const CREEPER_KEYS = Object.freeze(['creeper_blast', 'creeper_leap']);
const CREEPER_WEIGHTS = [0, 0];

const CAT_KEYS = Object.freeze(['cat_swipe', 'cat_pounce']);
const CAT_WEIGHTS = [0, 0];

const DL_P1_KEYS = Object.freeze(['teleport', 'energy_waves', 'summon_virabots', 'walk']);
const DL_P1_WEIGHTS = [0, 0, 0, 0];
const DL_P2_KEYS = Object.freeze(['doom_laser', 'meteor_plunge', 'teleport', 'energy_waves', 'summon_virabots', 'walk']);
const DL_P2_WEIGHTS = [0, 0, 0, 0, 0, 0];

const KO_P1_KEYS = Object.freeze(['gold', 'volley', 'slam']);
const KO_P1_WEIGHTS = [0, 0, 0];
const KO_P2_KEYS = Object.freeze(['command', 'gold', 'volley', 'slam']);
const KO_P2_WEIGHTS = [0, 0, 0, 0];
const KO_P3_KEYS = Object.freeze(['singularity', 'command', 'gold', 'volley', 'slam']);
const KO_P3_WEIGHTS = [0, 0, 0, 0, 0];

const H4_P1_KEYS = Object.freeze(['packet', 'bracket']);
const H4_P1_WEIGHTS = [0, 0];
const H4_P2_KEYS = Object.freeze(['terminal', 'packet', 'bracket']);
const H4_P2_WEIGHTS = [0, 0, 0];

let _forcedRoll = -1;
let _savedRandom = Math.random;
function oneShotRoll() {
  const r = _forcedRoll;
  _forcedRoll = -1;
  Math.random = _savedRandom;
  return r;
}

/** Exponentially eases horizontal velocity `current` toward `target` at `rate` (1/s). */
export function dampVx(current, target, rate, dt) {
  return easeToward(current, target, rate, dt);
}

export const dampVelocity = dampVx;

/** Periodic stride modulation in `[minScale, maxScale]` with optional `sharpness` exponent. */
export function stridePulse(phase, minScale = 0.5, maxScale = 1.0, sharpness = 1) {
  let s = 0.5 + 0.5 * Math.sin(phase);
  if (s < 0) s = 0;
  else if (s > 1) s = 1;
  return minScale + (maxScale - minScale) * (sharpness === 1 ? s : Math.pow(s, sharpness));
}

/**
 * Picks a weighted attack key from pre-allocated `keys`/`weights` without allocating.
 * Blocks 3 consecutive identical picks via `boss._lastAttackKey` and `boss._attackRepeatCount`,
 * falling back cleanly if all other candidates have weight <= 0.
 */
export function pickBossAttack(boss, weights, keys) {
  if (!weights || !keys) return undefined;
  const len = weights.length < keys.length ? weights.length : keys.length;
  if (len <= 0) return undefined;

  const lastKey = boss ? boss._lastAttackKey : undefined;
  const repeatCount = boss ? (boss._attackRepeatCount || 0) : 0;
  const blockLast = repeatCount >= 2 && lastKey !== undefined;

  let totalWeight = 0;
  for (let i = 0; i < len; i++) {
    if (blockLast && keys[i] === lastKey) continue;
    const w = weights[i];
    if (w > 0) totalWeight += w;
  }

  let useBlock = blockLast;
  if (totalWeight <= 0) {
    useBlock = false;
    totalWeight = 0;
    for (let i = 0; i < len; i++) {
      const w = weights[i];
      if (w > 0) totalWeight += w;
    }
  }

  let chosen = keys[0];
  if (totalWeight > 0) {
    let r = Math.random() * totalWeight;
    for (let i = 0; i < len; i++) {
      if (useBlock && keys[i] === lastKey) continue;
      const w = weights[i];
      if (!(w > 0)) continue;
      chosen = keys[i];
      r -= w;
      if (r <= 0) break;
    }
  } else if (blockLast) {
    for (let i = 0; i < len; i++) {
      if (keys[i] !== lastKey) {
        chosen = keys[i];
        break;
      }
    }
  }

  if (boss) {
    if (chosen === lastKey) {
      boss._attackRepeatCount = repeatCount + 1;
    } else {
      boss._lastAttackKey = chosen;
      boss._attackRepeatCount = 1;
    }
  }
  return chosen;
}

function isFlinchInterruptible(boss, opts) {
  if (!boss || boss.isDead || boss.stunTimer > 0) return false;
  if (boss.actionKind === 'creaking_statue') return false;
  if (opts && typeof opts.interruptible === 'boolean') {
    return opts.interruptible;
  }
  if (boss.actionPhase !== undefined && boss.actionPhase !== 'idle' && boss.actionPhase !== 'recovery') {
    return false;
  }
  if (
    boss.state !== undefined
    && boss.state !== 'idle'
    && boss.state !== 'walk'
    && boss.state !== 'recovery'
    && boss.state !== 'recover'
  ) {
    return false;
  }
  return true;
}

/**
 * Triggers a bounded, cooldown-gated flinch recoil on heavy hits when the boss is in
 * an interruptible state (never during active attacks, phase shifts, or Creaking statue).
 */
export function triggerBossFlinch(boss, dir, power, amount, isCrit, opts) {
  if (!boss) return false;
  const heavy = Boolean(isCrit) || (Number(amount) || 0) >= 60 || (Number(power) || 0) >= 450;
  if (!heavy) return false;
  if ((boss._flinchCooldown || 0) > 0) return false;
  if (!isFlinchInterruptible(boss, opts)) return false;

  const maxVx = opts && Number.isFinite(opts.maxVx) ? opts.maxVx : 150;
  const duration = opts && Number.isFinite(opts.duration) ? opts.duration : 0.18;
  const cooldown = opts && Number.isFinite(opts.cooldown) ? opts.cooldown : 1.1;
  const sign = dir > 0 ? 1 : (dir < 0 ? -1 : 0);

  const pwr = Number(power);
  const amt = Number(amount);
  let mag = Number.isFinite(pwr) && pwr > 0
    ? pwr * 0.35
    : (isCrit ? maxVx : (Number.isFinite(amt) ? amt * 1.8 : maxVx));
  const floor = maxVx < 60 ? maxVx : 60;
  if (mag < floor) mag = floor;
  if (mag > maxVx) mag = maxVx;

  boss.flinchTimer = duration;
  boss._flinchCooldown = cooldown;
  boss.flinchVx = sign * mag;
  return true;
}

/**
 * Advances flinch timers and damps `boss.flinchVx` toward 0; returns active recoil velocity
 * while `flinchTimer > 0` or `|flinchVx| > 0.5`, else `0`.
 */
export function stepBossFlinch(boss, dt, dampRate = 9) {
  if (!boss) return 0;
  if (dt > 0) {
    if (boss._flinchCooldown > 0) {
      boss._flinchCooldown = boss._flinchCooldown > dt ? boss._flinchCooldown - dt : 0;
    }
    if (boss.flinchTimer > 0) {
      boss.flinchTimer = boss.flinchTimer > dt ? boss.flinchTimer - dt : 0;
    }
    const cur = boss.flinchVx || 0;
    if (cur !== 0) {
      boss.flinchVx = easeToward(cur, 0, dampRate, dt);
    }
  }
  const vx = boss.flinchVx || 0;
  if (boss.flinchTimer > 0 || Math.abs(vx) > 0.5) {
    return vx;
  }
  boss.flinchVx = 0;
  return 0;
}

/** True when `player` is alive and facing toward `boss` (or within `deadzone`). */
export function isPlayerLookingAt(boss, player, deadzone = FACING_DEADZONE) {
  if (!boss || !player || player.isDead) return false;
  const dx = boss.x - player.x;
  if (!Number.isFinite(dx)) return false;
  if (Math.abs(dx) < deadzone || dx === 0) return true;
  return (dx > 0 ? 1 : -1) === (player.facing >= 0 ? 1 : -1);
}

/**
 * Clamps a glitch-step destination into `[leftBound, rightBound]` while guaranteeing at
 * least `minClearance` horizontal separation from `playerX`.
 */
export function clampGlitchStepTarget(
  bossX,
  playerX,
  desiredX,
  minClearance = ENDERMAN_GLITCH_CLEARANCE,
  leftBound = -896,
  rightBound = 896
) {
  let x = Number.isFinite(desiredX) ? desiredX : (Number.isFinite(bossX) ? bossX : 0);
  if (x < leftBound) x = leftBound;
  else if (x > rightBound) x = rightBound;

  if (!Number.isFinite(playerX) || !(minClearance > 0)) return x;
  if (Math.abs(x - playerX) >= minClearance) return x;

  let side;
  if (x !== playerX) side = x > playerX ? 1 : -1;
  else if (Number.isFinite(bossX) && bossX !== playerX) side = bossX > playerX ? 1 : -1;
  else side = playerX >= 0 ? -1 : 1;

  const primary = playerX + side * minClearance;
  if (primary >= leftBound && primary <= rightBound) return primary;

  const alternate = playerX - side * minClearance;
  if (alternate >= leftBound && alternate <= rightBound) return alternate;

  return Math.abs(leftBound - playerX) >= Math.abs(rightBound - playerX) ? leftBound : rightBound;
}

function isCoreZombieBoss(z) {
  const t = z && z.type;
  return t === 'titan_boss' || t === 'creeper_lord' || t === 'giant_cat';
}

function installZombieBossMotion(ZombieClass) {
  const proto = ZombieClass?.prototype;
  if (!proto || Object.hasOwn(proto, '_bossMotionInstalled')) return;
  proto._bossMotionInstalled = true;

  const origUpdateBossAI = proto.updateBossAI;
  if (typeof origUpdateBossAI === 'function') {
    proto.updateBossAI = function updateTitanBossAIWithMotion(dt, dist, target, camera, combatTargets) {
      this._targetDist = dist;
      const canChoose = this.type === 'titan_boss'
        && this.actionPhase === 'idle'
        && this.attackCooldown <= 0
        && this.isGrounded
        && target
        && (dist <= 120 || dist > 300);

      if (!canChoose) {
        return origUpdateBossAI.call(this, dt, dist, target, camera, combatTargets);
      }

      const phaseBefore = this.bossPhase;
      this.attackCooldown = 1;
      origUpdateBossAI.call(this, dt, dist, target, camera, combatTargets);
      this.attackCooldown = 0;

      if (this.bossPhase === phaseBefore && this.actionPhase === 'idle') {
        if (dist <= 120) {
          TITAN_WEIGHTS[0] = 1;   // up close only the smash (0.75 s wind-up), as before
          TITAN_WEIGHTS[1] = 0;
        } else {
          TITAN_WEIGHTS[0] = 0.12;
          TITAN_WEIGHTS[1] = 0.88;
        }
        const move = pickBossAttack(this, TITAN_WEIGHTS, TITAN_KEYS);
        this.beginHeavyAction(move, target.x);
      }
    };
  }

  const origUpdateClanBossAI = proto.updateClanBossAI;
  if (typeof origUpdateClanBossAI === 'function') {
    proto.updateClanBossAI = function updateClanBossAIWithMotion(dist, target, camera, combatTargets) {
      this._targetDist = dist;
      const cat = this.type === 'giant_cat';
      const creeper = this.type === 'creeper_lord';
      const canChoose = (cat || creeper)
        && this.actionPhase === 'idle'
        && this.attackCooldown <= 0
        && target;

      if (!canChoose) {
        return origUpdateClanBossAI.call(this, dist, target, camera, combatTargets);
      }

      const phaseBefore = this.bossPhase;
      this.attackCooldown = 1;
      origUpdateClanBossAI.call(this, dist, target, camera, combatTargets);
      this.attackCooldown = 0;

      if (this.bossPhase === phaseBefore && this.actionPhase === 'idle') {
        let move;
        if (cat) {
          if (dist <= 150) {
            CAT_WEIGHTS[0] = 0.78;
            CAT_WEIGHTS[1] = 0.22;
          } else {
            CAT_WEIGHTS[0] = 0;   // beyond 150 px only the pounce (0.68 s), never the 0.58 s swipe
            CAT_WEIGHTS[1] = 1;
          }
          move = pickBossAttack(this, CAT_WEIGHTS, CAT_KEYS);
        } else {
          if (dist <= 225) {
            CREEPER_WEIGHTS[0] = 0.82;
            CREEPER_WEIGHTS[1] = 0.18;
          } else {
            CREEPER_WEIGHTS[0] = 0.18;
            CREEPER_WEIGHTS[1] = 0.82;
          }
          move = pickBossAttack(this, CREEPER_WEIGHTS, CREEPER_KEYS);
        }
        this.beginHeavyAction(move, target.x);
      }
    };
  }

  const origApplyPhysics = proto.applyPhysics;
  if (typeof origApplyPhysics === 'function') {
    proto.applyPhysics = function applyPhysicsWithBossMotion(dt, groundY, sketchBlocks) {
      if (!isCoreZombieBoss(this) || this.actionPhase !== 'idle' || this.isDead) {
        if (isCoreZombieBoss(this)) {
          this._bossVx = 0;
          if (this.actionPhase !== 'idle') {
            this.flinchVx = 0;
            this.flinchTimer = 0;
          }
          if (this.type === 'creeper_lord') {
            this.swellScale = (this.actionPhase === 'windup' && this.actionKind === 'creeper_blast') ? 1 : 0;
          } else if (this.type === 'giant_cat') {
            this.coilCharge = (this.actionPhase === 'windup' && this.actionKind === 'cat_pounce') ? 1 : 0;
          }
        }
        return origApplyPhysics.call(this, dt, groundY, sketchBlocks);
      }

      if (this.stunTimer > 0) {
        this._bossVx = 0;
        this.flinchVx = 0;
        this.flinchTimer = 0;
        this.vx = 0;
        return origApplyPhysics.call(this, dt, groundY, sketchBlocks);
      }

      const stepDt = dt > 0 ? dt : 0;
      const type = this.type;
      const dist = this._targetDist;
      const rate = type === 'titan_boss' ? 4.5 : (type === 'creeper_lord' ? 5.5 : 7.5);
      const phaseRate = type === 'giant_cat' ? 7.2 : (type === 'creeper_lord' ? 4.4 : 4.8);
      this._stridePhase = (this._stridePhase || 0) + stepDt * phaseRate;

      let desiredVx = Number.isFinite(this.vx) ? this.vx : 0;
      if (type === 'titan_boss') {
        if (Math.abs(desiredVx) > 1) {
          desiredVx *= stridePulse(this._stridePhase, 0.55, 1.0, 1.4);
        }
      } else if (type === 'creeper_lord') {
        const nearBlast = Number.isFinite(dist) && dist <= 240;
        const targetSwell = nearBlast
          ? 0.5 + 0.35 * stridePulse((this.animTimer || 0) * 6, 0, 1, 1)
          : (this.attackCooldown <= 0.35 ? 0.35 : 0);
        this.swellScale = easeToward(this.swellScale ?? 0, targetSwell, 6, stepDt);
        if (Math.abs(desiredVx) > 1) {
          const creepScale = nearBlast ? 0.68 : 1.0;
          desiredVx *= creepScale * stridePulse(this._stridePhase, 0.72, 1.0, 1.2);
        }
      } else if (type === 'giant_cat') {
        this._coilCycle = ((this._coilCycle || 0) + stepDt) % 1.4;
        const inProwl = Number.isFinite(dist) && dist > 115 && dist < 380;
        const preAttackCoil = Number.isFinite(dist) && dist <= 340 && this.attackCooldown > 0 && this.attackCooldown <= 0.45;
        const coiling = (inProwl && this._coilCycle > 0.85) || preAttackCoil;
        this.coilCharge = easeToward(this.coilCharge ?? 0, coiling ? 1.0 : 0, 10, stepDt);
        if (Math.abs(desiredVx) > 1) {
          desiredVx *= coiling ? 0.22 : stridePulse(this._stridePhase, 0.72, 1.12, 1.1);
        }
      }

      const flinch = stepBossFlinch(this, stepDt, 9);
      const easeTarget = this.flinchTimer > 0 ? 0 : desiredVx;
      const easedAiVx = dampVx(this._bossVx ?? 0, easeTarget, rate, stepDt);
      this._bossVx = easedAiVx;
      this.vx = easedAiVx + flinch;

      const res = origApplyPhysics.call(this, dt, groundY, sketchBlocks);
      if (this.vx === 0 && flinch === 0) {
        this._bossVx = 0;
      }
      return res;
    };
  }

  const origTakeDamage = proto.takeDamage;
  if (typeof origTakeDamage === 'function') {
    proto.takeDamage = function takeDamageWithBossMotion(amount, knockbackDir, knockbackPower, isCrit) {
      const applied = origTakeDamage.call(this, amount, knockbackDir, knockbackPower, isCrit);
      if (applied > 0 && !this.isDead && isCoreZombieBoss(this) && this.actionPhase === 'idle') {
        triggerBossFlinch(this, knockbackDir, knockbackPower, applied, isCrit, { maxVx: 140 });
      }
      return applied;
    };
  }
}

function installDarkLordMotion(DarkLordClass) {
  const proto = DarkLordClass?.prototype;
  if (!proto || Object.hasOwn(proto, '_bossMotionInstalled')) return;
  proto._bossMotionInstalled = true;

  const origUpdate = proto.update;
  if (typeof origUpdate === 'function') {
    proto.update = function updateDarkLordWithMotion(dt, groundY, player, sketchBlocks, camera, platforms, enemies, friendlyTargets) {
      const prevStunned = this._wasStunned;
      const prevPlayer = this._motionPlayer;
      this._wasStunned = this.stunTimer > 0;
      this._motionPlayer = player || null;
      let res;
      try {
        res = origUpdate.call(this, dt, groundY, player, sketchBlocks, camera, platforms, enemies, friendlyTargets);
      } finally {
        this._wasStunned = prevStunned;
        this._motionPlayer = prevPlayer;
      }
      // The meteor plunge only ends on the floor: falling onto a platform left
      // him stuck in meteor_slam for good, so it falls through them.
      this.dropThroughPlatforms = this.state === 'meteor_slam';
      if (!this.isDead) {
        const t = this.animTimer || 0;
        let targetHover = 0;
        if (this.state === 'meteor_slam' || this.state === 'blade_combo') {
          targetHover = 0;
        } else if (
          this.state === 'idle'
          || this.state === 'walk'
          || this.state === 'blade_windup'
          || this.state === 'energy_windup'
          || this.state === 'summon_virabots'
          || this.state === 'teleport'
        ) {
          targetHover = -14 + Math.sin(t * 2.6) * 5;
        } else {
          targetHover = -10 + Math.sin(t * 2.6) * 4;
        }
        let nextHover = dampVx(this.hoverOffsetY ?? -12, targetHover, 10, dt > 0 ? dt : 0);
        if (nextHover > 0) nextHover = 0;
        this.hoverOffsetY = nextHover;
      }
      return res;
    };
  }

  const origApplyPhysics = proto.applyPhysics;
  if (typeof origApplyPhysics === 'function') {
    proto.applyPhysics = function applyPhysicsDarkLordWithMotion(dt, groundY, sketchBlocks) {
      if (this.stunTimer > 0 || this._wasStunned) {
        this._bossVx = 0;
        this.flinchVx = 0;
        this.flinchTimer = 0;
        this.vx = 0;
        return origApplyPhysics.call(this, dt, groundY, sketchBlocks);
      }
      if (!this.isDead && (this.state === 'idle' || this.state === 'walk')) {
        const stepDt = dt > 0 ? dt : 0;
        let desiredVx = Number.isFinite(this.vx) ? this.vx : 0;
        if (this.state === 'walk' && isUnderPlayer(this, this._motionPlayer)) {
          desiredVx = 0;
          this.pose = 'idle';
        }
        const flinch = stepBossFlinch(this, stepDt, 9);
        const easeTarget = this.flinchTimer > 0 ? 0 : desiredVx;
        const eased = dampVx(this._bossVx ?? 0, easeTarget, 4.5, stepDt);
        this._bossVx = eased;
        this.vx = eased + flinch;
      } else {
        this._bossVx = 0;
        if (this.state !== 'idle' && this.state !== 'walk') {
          this.flinchVx = 0;
          this.flinchTimer = 0;
        }
      }
      return origApplyPhysics.call(this, dt, groundY, sketchBlocks);
    };
  }

  const origChooseNextAttack = proto.chooseNextAttack;
  if (typeof origChooseNextAttack === 'function') {
    proto.chooseNextAttack = function chooseNextAttackDarkLordWithMotion(dist, player) {
      let choice;
      if (this.phase === 2) {
        const far = dist > 260;
        DL_P2_WEIGHTS[0] = far ? 0.28 : 0.16; // doom_laser
        DL_P2_WEIGHTS[1] = 0.24;               // meteor_plunge
        DL_P2_WEIGHTS[2] = 0;                  // teleport: phase 2 never teleported (it lands ~100 px from the player)
        DL_P2_WEIGHTS[3] = 0.20;               // energy_waves
        DL_P2_WEIGHTS[4] = 0.12;               // summon_virabots
        DL_P2_WEIGHTS[5] = 0.08;               // walk
        choice = pickBossAttack(this, DL_P2_WEIGHTS, DL_P2_KEYS);
      } else {
        const far = dist > 300;
        const close = dist < 150;
        DL_P1_WEIGHTS[0] = far ? 0.42 : (close ? 0.36 : 0.28); // teleport
        DL_P1_WEIGHTS[1] = close ? 0.24 : 0.36;                 // energy_waves
        DL_P1_WEIGHTS[2] = 0.20;                                // summon_virabots
        DL_P1_WEIGHTS[3] = far ? 0.20 : 0.14;                   // walk
        choice = pickBossAttack(this, DL_P1_WEIGHTS, DL_P1_KEYS);
      }

      if (choice === 'doom_laser') {
        this.startDoomLaser(player);
        return;
      }
      if (choice === 'meteor_plunge') {
        this.startMeteorPlunge(player);
        return;
      }
      if (choice === 'teleport') {
        this.startTeleport(player);
        return;
      }
      if (choice === 'energy_waves') {
        this.startEnergyWaves(player);
        return;
      }
      if (choice === 'walk') {
        this.state = 'walk';
        this.actionCooldown = 1.5;
        return;
      }
      // Delegate 'summon_virabots' to original chooseNextAttack via one-shot deterministic roll
      // so audio and corpus dialogue remain owned strictly by js/entities/dark_lord.js.
      _savedRandom = Math.random;
      _forcedRoll = 0.75;
      Math.random = oneShotRoll;
      try {
        return origChooseNextAttack.call(this, dist, player);
      } finally {
        _forcedRoll = -1;
        Math.random = _savedRandom;
      }
    };
  }

  const origStartBladeCombo = proto.startBladeCombo;
  if (typeof origStartBladeCombo === 'function') {
    proto.startBladeCombo = function startBladeComboReadable(player, camera) {
      const res = origStartBladeCombo.call(this, player, camera);
      if (this.state === 'blade_windup') this.stateTimer = Math.max(this.stateTimer, DARK_LORD_BLADE_WINDUP);
      return res;
    };
  }

  const origTakeDamage = proto.takeDamage;
  if (typeof origTakeDamage === 'function') {
    proto.takeDamage = function takeDamageDarkLordWithMotion(amount, knockbackDir, knockbackPower, isCrit) {
      const applied = origTakeDamage.call(this, amount, knockbackDir, knockbackPower, isCrit);
      if (applied > 0 && !this.isDead && this.stunTimer <= 0 && (this.state === 'idle' || this.state === 'walk')) {
        triggerBossFlinch(this, knockbackDir, knockbackPower, applied, isCrit, { maxVx: 135 });
      }
      return applied;
    };
  }

  const origDraw = proto.draw;
  if (typeof origDraw === 'function') {
    proto.draw = function drawDarkLordWithHover(ctx) {
      if (this.isDead) return origDraw.call(this, ctx);
      const offset = Number.isFinite(this.hoverOffsetY) && this.hoverOffsetY < 0 ? this.hoverOffsetY : 0;
      this._hoverActive = true;
      this._savedHoverY = this.y;
      this.y += offset;
      try {
        return origDraw.call(this, ctx);
      } finally {
        this.y = this._savedHoverY;
        this._hoverActive = false;
      }
    };
  }

  const origDrawTelegraph = proto.drawTelegraph;
  if (typeof origDrawTelegraph === 'function') {
    proto.drawTelegraph = function drawTelegraphDarkLordGrounded(ctx) {
      if (this._hoverActive === true) {
        const hoveredY = this.y;
        this.y = this._savedHoverY;
        try {
          return origDrawTelegraph.call(this, ctx);
        } finally {
          this.y = hoveredY;
        }
      }
      return origDrawTelegraph.call(this, ctx);
    };
  }
}

function installKingOrangeMotion(KingOrangeClass) {
  const proto = KingOrangeClass?.prototype;
  if (!proto || Object.hasOwn(proto, '_bossMotionInstalled')) return;
  proto._bossMotionInstalled = true;

  const origUpdateAI = proto.updateAI;
  if (typeof origUpdateAI === 'function') {
    proto.updateAI = function updateKingOrangeAIWithMotion(dt, groundY, player, camera) {
      const stateBefore = this.state;
      const res = origUpdateAI.call(this, dt, groundY, player, camera);
      const stepDt = dt > 0 ? dt : 0;
      this._stridePhase = (this._stridePhase || 0) + stepDt * 3.8;

      if (this.state === 'idle' && stateBefore === 'idle' && player && !player.isDead) {
        const dx = player.x - this.x;
        const dist = Math.abs(dx);
        let desiredVx = 0;
        if (isUnderPlayer(this, player)) {
          desiredVx = 0;
          this.pose = 'idle';
        } else if (dist > 260) {
          desiredVx = this.facing * this.speed * stridePulse(this._stridePhase, 0.82, 1.0, 1.0);
          this.pose = 'run';
        } else if (dist < 195) {
          desiredVx = -this.facing * this.speed * 0.52;
          this.pose = 'idle';
        } else {
          desiredVx = 0;
          this.pose = 'idle';
        }
        const flinch = stepBossFlinch(this, stepDt, 9);
        const easeTarget = this.flinchTimer > 0 ? 0 : desiredVx;
        const eased = dampVx(this._bossVx ?? 0, easeTarget, 4.0, stepDt);
        this._bossVx = eased;
        this.vx = eased + flinch;
      } else if (this.state === 'recovery') {
        // Recovery (and the phase-change beat) stands still, as the core sets it; only a flinch moves it.
        this._bossVx = 0;
        this.vx = stepBossFlinch(this, stepDt, 9);
      } else {
        this._bossVx = 0;
        this.flinchVx = 0;
        this.flinchTimer = 0;
      }
      return res;
    };
  }

  const origChooseAttack = proto.chooseAttack;
  if (typeof origChooseAttack === 'function') {
    proto.chooseAttack = function chooseAttackKingOrangeWithMotion(player) {
      const dist = player ? Math.abs(player.x - this.x) : 230;
      const close = dist <= 165;
      const far = dist >= 255;

      let chosen;
      let chosenIdx = 0;
      if (this.phase === 1) {
        KO_P1_WEIGHTS[0] = close ? 0.35 : (far ? 0.25 : 0.48); // gold
        KO_P1_WEIGHTS[1] = far ? 0.58 : (close ? 0.14 : 0.32);  // volley
        KO_P1_WEIGHTS[2] = close ? 0.51 : (far ? 0.17 : 0.20); // slam
        chosen = pickBossAttack(this, KO_P1_WEIGHTS, KO_P1_KEYS);
        chosenIdx = chosen === 'gold' ? 0 : (chosen === 'volley' ? 1 : 2);
        const base = this.attackIndex - (this.attackIndex % 3);
        this.attackIndex = base + chosenIdx;
      } else if (this.phase === 2) {
        KO_P2_WEIGHTS[0] = 0.30;                               // command
        KO_P2_WEIGHTS[1] = close ? 0.26 : (far ? 0.18 : 0.32); // gold
        KO_P2_WEIGHTS[2] = far ? 0.38 : (close ? 0.12 : 0.24); // volley
        KO_P2_WEIGHTS[3] = close ? 0.32 : (far ? 0.14 : 0.14); // slam
        chosen = pickBossAttack(this, KO_P2_WEIGHTS, KO_P2_KEYS);
        chosenIdx = chosen === 'command' ? 0 : (chosen === 'gold' ? 1 : (chosen === 'volley' ? 2 : 3));
        const base = this.attackIndex - (this.attackIndex % 4);
        this.attackIndex = base + chosenIdx;
      } else {
        KO_P3_WEIGHTS[0] = 0.26;                               // singularity
        KO_P3_WEIGHTS[1] = 0.26;                               // command
        KO_P3_WEIGHTS[2] = close ? 0.20 : (far ? 0.14 : 0.24); // gold
        KO_P3_WEIGHTS[3] = far ? 0.26 : (close ? 0.10 : 0.16); // volley
        KO_P3_WEIGHTS[4] = close ? 0.26 : (far ? 0.08 : 0.08); // slam
        chosen = pickBossAttack(this, KO_P3_WEIGHTS, KO_P3_KEYS);
        chosenIdx = chosen === 'singularity' ? 0
          : (chosen === 'command' ? 1
          : (chosen === 'gold' ? 2 : (chosen === 'volley' ? 3 : 4)));
        const base = this.attackIndex - (this.attackIndex % 5);
        this.attackIndex = base + chosenIdx;
      }
      return origChooseAttack.call(this, player);
    };
  }

  const origTakeDamage = proto.takeDamage;
  if (typeof origTakeDamage === 'function') {
    proto.takeDamage = function takeDamageKingOrangeWithMotion(amount, knockbackDir, knockbackPower, isCrit) {
      const applied = origTakeDamage.call(this, amount, knockbackDir, knockbackPower, isCrit);
      if (applied > 0 && !this.isDead && (this.state === 'idle' || this.state === 'recovery')) {
        triggerBossFlinch(this, knockbackDir, knockbackPower, applied, isCrit, { maxVx: 120 });
      }
      return applied;
    };
  }
}

function installH4C3RMotion(H4C3RClass) {
  const proto = H4C3RClass?.prototype;
  if (!proto || Object.hasOwn(proto, '_bossMotionInstalled')) return;
  proto._bossMotionInstalled = true;

  const origUpdateAI = proto.updateAI;
  if (typeof origUpdateAI === 'function') {
    proto.updateAI = function updateH4C3RAIWithMotion(dt, player, camera) {
      const stateBefore = this.state;
      const res = origUpdateAI.call(this, dt, player, camera);
      const stepDt = dt > 0 ? dt : 0;
      this._scanPhase = (this._scanPhase || 0) + stepDt * 8.0;

      if (this.state === 'idle' && stateBefore === 'idle' && player && !player.isDead) {
        const dx = player.x - this.x;
        const dist = Math.abs(dx);
        let desiredVx = 0;
        if (isUnderPlayer(this, player)) {
          desiredVx = 0;
        } else if (dist > 310 && this.actionCooldown > 0.25) {
          desiredVx = this.facing * this.speed * 0.55 * stridePulse(this._scanPhase, 0.5, 1.0, 2.0);
        } else if (dist < 140 && this.actionCooldown > 0.2) {
          desiredVx = -this.facing * this.speed * 0.32 * stridePulse(this._scanPhase, 0.4, 1.0, 2.0);
        }
        const flinch = stepBossFlinch(this, stepDt, 9);
        const easeTarget = this.flinchTimer > 0 ? 0 : desiredVx;
        const eased = dampVx(this._bossVx ?? 0, easeTarget, 8.0, stepDt);
        this._bossVx = eased;
        this.vx = eased + flinch;
        this.pose = Math.abs(this.vx) > 20 ? 'run' : 'idle';
      } else if (this.state === 'recover') {
        const flinch = stepBossFlinch(this, stepDt, 9);
        const eased = dampVx(this._bossVx ?? 0, 0, 8.0, stepDt);
        this._bossVx = eased;
        this.vx = eased + flinch;
      } else {
        this._bossVx = 0;
        this.flinchVx = 0;
        this.flinchTimer = 0;
      }
      return res;
    };
  }

  const origChooseNextAttack = proto.chooseNextAttack;
  if (typeof origChooseNextAttack === 'function') {
    proto.chooseNextAttack = function chooseNextAttackH4C3RWithMotion(player, camera) {
      const dist = player ? Math.abs(player.x - this.x) : 260;
      const far = dist > 260;
      if (this.phase === 2) {
        H4_P2_WEIGHTS[0] = far ? 0.38 : 0.26; // terminal
        H4_P2_WEIGHTS[1] = far ? 0.36 : 0.42; // packet
        H4_P2_WEIGHTS[2] = far ? 0.26 : 0.32; // bracket
        const chosen = pickBossAttack(this, H4_P2_WEIGHTS, H4_P2_KEYS);
        const chosenIdx = chosen === 'terminal' ? 0 : (chosen === 'packet' ? 1 : 2);
        const base = this.attackIndex - (this.attackIndex % 3);
        this.attackIndex = base + chosenIdx;
      } else {
        H4_P1_WEIGHTS[0] = far ? 0.65 : 0.50; // packet
        H4_P1_WEIGHTS[1] = far ? 0.35 : 0.50; // bracket
        const chosen = pickBossAttack(this, H4_P1_WEIGHTS, H4_P1_KEYS);
        const chosenIdx = chosen === 'packet' ? 0 : 1;
        const base = this.attackIndex - (this.attackIndex % 3);
        this.attackIndex = base + chosenIdx;
      }
      return origChooseNextAttack.call(this, player, camera);
    };
  }

  const origTakeDamage = proto.takeDamage;
  if (typeof origTakeDamage === 'function') {
    proto.takeDamage = function takeDamageH4C3RWithMotion(amount, knockbackDir, knockbackPower, isCrit) {
      const applied = origTakeDamage.call(this, amount, knockbackDir, knockbackPower, isCrit);
      if (applied > 0 && !this.isDead && (this.state === 'idle' || this.state === 'recover')) {
        triggerBossFlinch(this, knockbackDir, knockbackPower, applied, isCrit, { maxVx: 110 });
      }
      return applied;
    };
  }
}

/**
 * Installs characteristic motion hooks on core boss prototypes.
 * Idempotent via `Object.hasOwn(proto, '_bossMotionInstalled')`.
 */
export function installBossMotion({
  ZombieClass = Zombie,
  DarkLordClass = DarkLord,
  KingOrangeClass = KingOrange,
  H4C3RClass = H4C3R
} = {}) {
  installZombieBossMotion(ZombieClass);
  installDarkLordMotion(DarkLordClass);
  installKingOrangeMotion(KingOrangeClass);
  installH4C3RMotion(H4C3RClass);
}

export { isUnderPlayer, holdFacingInDeadzone };
