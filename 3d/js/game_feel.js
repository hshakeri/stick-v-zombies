// ============================================================================
// Shared "game feel" layer for both editions (2D and 3D).
//
// Everything here wraps existing objects instead of editing the core engine,
// which has to stay inside its 500 KB source budget. Each installer is
// idempotent, so calling it twice (or from both editions in a test run) is safe.
// ============================================================================
import { IMPACT_PROFILES } from '../../js/engine/particles.js?v=9.9';
import { Zombie } from '../../js/entities/zombies.js?v=9.9';
import { DarkLord } from '../../js/entities/dark_lord.js?v=9.9';

// Fairness tuning
export const MAX_CONCURRENT_WINDUPS = 2;      // ordinary enemies winding up an attack at once
export const WINDUP_OVERFLOW_DELAY = 0.25;    // extra wait for an attacker over that cap (s)
export const WAVE_BREATHER_ALIVE = 2;         // next pack waits until at most this many remain...
export const WAVE_BREATHER_MAX_WAIT = 5;      // ...or this many seconds since the last pack started
export const BOSS_PHASE_PAUSE = 0.9;          // bosses hold still this long after a phase change (s)
export const HEAVY_ARMOUR_BREAK_DAMAGE = 60;  // hits this big still interrupt an armoured wind-up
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
const EMPTY_LIST = Object.freeze([]);

const nowMs = () => (globalThis.performance?.now?.() ?? Date.now());

/** One-call setup used by both editions. */
export function installGameFeel({ waves = null, camera = null } = {}) {
  installEnemyFeel(Zombie, DarkLord);
  installWaveBreather(waves);
  allowHeavierHitstop(camera);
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
 * MAX_CONCURRENT_WINDUPS others already are, it waits a beat instead, so the
 * player is never asked to answer three attacks at once.
 */
export function enforceWindupCap(enemy, zombies, wasWindingUp) {
  if (!isWindingUp(enemy)) return false;
  if (wasWindingUp) return false;
  enemy._windupTotal = enemy.windupTimer > 0 ? enemy.windupTimer : 0;
  if (!Array.isArray(zombies)) return false;
  let others = 0;
  for (let i = 0; i < zombies.length; i++) {
    const z = zombies[i];
    if (z !== enemy && isWindingUp(z)) others++;
  }
  if (others < MAX_CONCURRENT_WINDUPS) return false;
  enemy.windupTimer = 0;
  enemy.windupTarget = null;
  if (enemy.actionPhase === 'windup') enemy.cancelHeavyAction?.(WINDUP_OVERFLOW_DELAY);
  enemy.attackCooldown = Math.max(enemy.attackCooldown || 0, WINDUP_OVERFLOW_DELAY);
  return true;
}

/** Real-time white flash for a short moment after a hit (survives hitstop). */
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
  if (kind === 'creeper_blast') return 225;
  if (kind === 'titan_leap' || kind === 'creeper_leap') return kind === 'creeper_leap' ? 175 : 180;
  if (kind === 'boom_burst') return 125;
  if (kind === 'cat_swipe') return 185;
  return 150;
}

/**
 * Zombie prototype hooks:
 *  - every damaging hit records a hit-flash time;
 *  - brute-class ("anchor") enemies keep their wind-up through light hits;
 *  - bosses pause briefly after a phase change instead of attacking at once.
 */
export function installEnemyFeel(ZombieClass, DarkLordClass = null) {
  const proto = ZombieClass?.prototype;
  if (proto && !Object.hasOwn(proto, '_gameFeelInstalled')) {
    proto._gameFeelInstalled = true;
    const origTakeDamage = proto.takeDamage;
    proto.takeDamage = function takeDamageWithFeel(amount, knockbackDir, knockbackPower, isCrit, ...rest) {
      const hpBefore = this.hp;
      const armoured = !this.isBoss && this.hookClass === 'anchor' && this.actionPhase === 'windup'
        && !isCrit && !(amount >= HEAVY_ARMOUR_BREAK_DAMAGE) && !(knockbackPower >= 700);
      if (!armoured) {
        const res = origTakeDamage.call(this, amount, knockbackDir, knockbackPower, isCrit, ...rest);
        if (this.hp < hpBefore) markHitFlash(this);
        return res;
      }
      const saved = {
        actionPhase: this.actionPhase,
        actionKind: this.actionKind,
        actionTimer: this.actionTimer,
        actionDuration: this.actionDuration,
        actionHitApplied: this.actionHitApplied,
        actionHitTargets: this.actionHitTargets,
        attackCooldown: this.attackCooldown,
        pose: this.pose,
        vx: this.vx
      };
      const res = origTakeDamage.call(this, amount, knockbackDir, knockbackPower, isCrit, ...rest);
      if (this.hp < hpBefore) markHitFlash(this);
      if (this.hp > 0 && !this.isDead) {
        Object.assign(this, saved);
        this.hurtTimer = 0;
        this.isHurt = false;
        this.armourFlashAt = nowMs();
      }
      return res;
    };
    wrapPhasePause(proto, (boss) => {
      boss.cancelHeavyAction?.(BOSS_PHASE_PAUSE);
      boss.windupTimer = 0;
      boss.windupTarget = null;
      boss.attackCooldown = Math.max(boss.attackCooldown || 0, BOSS_PHASE_PAUSE);
      boss.vx = 0;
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
    wrapPhasePause(dlProto, (boss) => {
      // Leave an active laser alone; anything else resets to a short idle beat.
      if (boss.state !== 'doom_laser') boss.state = 'idle';
      boss.actionCooldown = Math.max(boss.actionCooldown || 0, BOSS_PHASE_PAUSE);
      boss.vx = 0;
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

/** A heavier hitstop may replace a lighter one that is still running (finishers always land). */
export function allowHeavierHitstop(camera) {
  if (!camera || camera._heavierHitstop || typeof camera.addHitstop !== 'function') return camera;
  camera._heavierHitstop = true;
  const origAddHitstop = camera.addHitstop.bind(camera);
  camera.addHitstop = (duration = 0.05) => {
    if (camera.hitstopCooldown > 0 && camera.hitstopTimer > 0 && duration > camera.hitstopTimer) {
      camera.hitstopTimer = Math.min(0.06, duration);
      return;
    }
    origAddHitstop(duration);
  };
  return camera;
}

/**
 * Player melee contact feedback: a punch sound and a little screen shake on every
 * connecting hit (the first combo hits used to be silent). `filterTargets` lets
 * 3D restrict hits to the player's depth lane.
 */
export function wrapMeleeFeedback(player, { audio = null, filterTargets = null } = {}) {
  if (!player || player._meleeFeedbackWrapped || typeof player.checkMeleeHits !== 'function') return player;
  player._meleeFeedbackWrapped = true;
  const origCheck = player.checkMeleeHits;
  player.checkMeleeHits = function checkMeleeHitsWithFeedback(zombies, range, damage, knockback, isCrit, sparkColor, camera, isUppercut, options) {
    const targets = filterTargets && Array.isArray(zombies) ? filterTargets(zombies, this) : zombies;
    const hit = origCheck.call(this, targets, range, damage, knockback, isCrit, sparkColor, camera, isUppercut, options);
    if (hit) {
      const tier = options?.impactTier || (isCrit ? 'heavy' : 'light');
      audio?.playPunch?.(tier === 'heavy' ? 'heavy' : 'light');
      const profile = IMPACT_PROFILES[tier] || IMPACT_PROFILES.light;
      camera?.addShake?.(profile.shake * MELEE_SHAKE_SCALE);
    }
    return hit;
  };
  return player;
}

/** Keeps targets in the player's 3D depth lane (bosses get a wider lane). */
export function filterTargetsByDepth(zombies, player) {
  const pz = player?.z || 0;
  return zombies.filter((z) => z && Math.abs((z.z || 0) - pz) <= (z.isBoss ? BOSS_HIT_DEPTH : PLAYER_HIT_DEPTH));
}

/** True when an ordinary enemy is too far away in depth to hurt the player in 3D. */
export function isOutOfDepthLane(attacker, player) {
  if (!attacker || attacker.isBoss || !player) return false;
  if (!Number.isFinite(attacker.z) || !Number.isFinite(player.z)) return false;
  return Math.abs(attacker.z - player.z) > ENEMY_HIT_DEPTH;
}

/** Taking damage: a small shake, a light hitstop and a brief flash. */
export function wrapDamageFeedback(player, getCamera) {
  if (!player || player._damageFeedbackWrapped || typeof player.takeDamage !== 'function') return player;
  player._damageFeedbackWrapped = true;
  const origTakeDamage = player.takeDamage;
  player.takeDamage = function takeDamageWithFeedback(...args) {
    const hpBefore = this.hp;
    const res = origTakeDamage.apply(this, args);
    if (this.hp < hpBefore) {
      markHitFlash(this);
      const camera = getCamera?.();
      camera?.addShake?.(PLAYER_HURT_SHAKE);
      camera?.addHitstop?.(PLAYER_HURT_HITSTOP);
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
    return { x: target.x + leadX, y: target.y - groundOffset + airborneLeadY };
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
    if (head && this.isWaveActive && this.spawnTimer - step <= 0 && shouldHoldPack(this, head)) {
      this.spawnTimer = step + 0.05;
    }
    const queuedBefore = queue.length;
    const aliveBefore = this.zombies?.length || 0;
    const res = origUpdate.call(this, dt, player, groundY, sketchBlocks, camera, a6, a7, a8);
    if (head && (this.spawnQueue?.length || 0) < queuedBefore) {
      if (head.packIndex !== this._lastPackIndex) this._packClock = 0;
      this._lastPackIndex = head.packIndex;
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
      return origStart.apply(this, args);
    };
  }
  return waves;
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

/** Comic "!" over an enemy that is winding up; grows and turns red as the hit nears. */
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
  ctx.fillStyle = p > 0.6 ? '#ff2d55' : '#ffd400';
  ctx.strokeText('!', x, y);
  ctx.fillText('!', x, y);
  ctx.restore();
}
