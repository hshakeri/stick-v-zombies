// =============================================================================
// Stick vs Zombies - Floor Hazard AI & Burn Feedback (hazard_ai.js)
// Shared by both editions (2D: 2d/expansion2d.js, 3D: 3d/js/game3d.js).
// No Three.js, no DOM. Every function here is allocation-free: per-enemy state
// lives in scalar _hz* fields on the enemy, and burn styles are frozen module
// constants. The burn footprint itself lives in physics3d.js
// (isInHazardFootprint / getHazardBurnTopY) so the two cannot drift apart.
// =============================================================================
import { particles } from '../../js/engine/particles.js?v=11.6';
import {
  getHazardBurnBottomY,
  getHazardBurnTopY,
  getHazardCenterZ,
  getHazardHalfDepth,
  getHazardHalfWidth,
  isInHazardFootprint
} from './physics3d.js?v=11.3';

// -----------------------------------------------------------------------------
// Tuning
// -----------------------------------------------------------------------------

/** How far ahead (px, in the walking direction) a grounded walker looks for a pool edge. */
export const HAZARD_AVOID_LOOKAHEAD = 48;
/**
 * Extra depth (3D units) around a pool's Z span that still counts for an airborne arc (an
 * enemy may drift in depth mid-air). The walking look-ahead uses the exact span: burns do,
 * and applyHazardDepthAvoidance stops any sideways step into a pool, so a fighter standing
 * just beside a pool in depth is still reachable.
 */
export const HAZARD_AVOID_Z_PAD = 12;
/** A held walker stops this far (px) before the pool's near edge. */
export const HAZARD_HOLD_GAP = 16;
/** Minimum time (s) a hold latches before the walker reconsiders (no flip-flopping). */
export const HAZARD_HOLD_MIN = 0.35;
/** Hop launch velocity; the same as the Director's leap. */
export const HAZARD_HOP_VY = -560;
/** Enemy gravity from js/entities/zombies.js applyPhysics. */
export const HAZARD_ENEMY_GRAVITY = 950;
/** Flight time of a hop from the floor back to the floor (about 1.18 s). */
export const HAZARD_HOP_AIRTIME = (2 * -HAZARD_HOP_VY) / HAZARD_ENEMY_GRAVITY;
/** A hop is aimed to land this far (px) past the pool's far edge. */
export const HAZARD_HOP_LAND_PAST = 40;
/** Horizontal hop speed clamp (px/s); a pool needing more than the max is "too wide" and is held at. */
export const HAZARD_HOP_MIN_VX = 150;
export const HAZARD_HOP_MAX_VX = 260;
/** Seconds after landing before the same enemy may hop again. */
export const HAZARD_HOP_COOLDOWN = 1.2;
/** A hop takes off at least this far (px) before the near edge so its first airborne frame clears the burn band. */
export const HAZARD_HOP_MIN_GAP = 6;
/** Edge-cue falloff (px): getHazardEdgeProximity is 1 at the pool edge and 0 at this distance. */
export const HAZARD_CUE_MARGIN = 90;
/** Landing spots this close (px) to another pool count as inside it. */
export const HAZARD_LAND_CLEAR = 10;
/** Hops are never aimed past this |x| (the enemy arena clamp is 960). */
export const HAZARD_LAND_BOUND = 950;
/** Horizontal clamp while a hop carries an enemy (core ZOMBIE_ARENA_BOUND). */
export const HAZARD_ARENA_BOUND = 1060;
/** A jump launched faster than this (upward) is a self-launch (glitch hop -500/-540, runner leap -320). */
export const HAZARD_LAUNCH_MIN_VY = -150;
/** Airborne feet within this many px above a pool's burn band may not drift into its span. */
export const HAZARD_ENTRY_ABOVE = 200;
/** A launch already this far (px) past a pool's near edge is not pulled back to hop it. */
const HAZARD_LAUNCH_PULLBACK_MAX = 24;
/** Core freeze slow (js/entities/zombies.js: freezeTimer > 0 walks at 45%). */
const HAZARD_FREEZE_SLOW = 0.45;

const MOVE_EPS = 1;

// applyHazardAvoidance result codes.
// Stage lasers (Security Lasers, the Skip-Ad laser of stage 28) switched on in a single
// frame, and in 3D an idle laser was invisible, so a player standing in the lane
// was hit with no warning. For the last LASER_WARMUP seconds before a beam fires,
// both editions now show it charging (laserWarmup drives both renderers).
export const LASER_WARMUP = 0.5;

/** 0..1 through a laser's charge-up before it fires, or null when it is not about to fire. */
export function laserWarmup(laser) {
  if (!laser) return null;
  const cycle = Number(laser.cycleDuration) || 0;
  const active = Number(laser.activeDuration) || 0;
  const t = Number(laser.timer) || 0;
  if (cycle <= 0 || t < active) return null;
  const start = Math.max(active, cycle - LASER_WARMUP);
  if (t < start) return null;
  return Math.max(0, Math.min(1, (t - start) / Math.max(1e-6, cycle - start)));
}

export const HAZARD_AVOID_NONE = 0;
/** Started a hop over a pool this frame. */
export const HAZARD_AVOID_HOP = 1;
/** Held the walker at the pool edge this frame. */
export const HAZARD_AVOID_HOLD = 2;
/** Carried an in-progress hop (or re-aimed jump) this frame. */
export const HAZARD_AVOID_AIRBORNE = 3;
/** Re-aimed a self-launched jump or ledge walk-off that would have landed in a pool. */
export const HAZARD_AVOID_LAUNCH = 4;
/** 3D: walking around a pool that blocks its way in depth. */
export const HAZARD_AVOID_DETOUR = 5;
/** 3D: how long a depth detour stays committed after the last blocked depth step (s). */
export const HAZARD_DETOUR_HOLD = 0.6;
/** Walking out of a pool it stands in (thrown in, landed short, spawned there). */
export const HAZARD_AVOID_ESCAPE = 6;
/** Stopped a crowd push, lunge or mid-air drift that would carry it into a pool. */
export const HAZARD_AVOID_BLOCK = 7;

// -----------------------------------------------------------------------------
// Burn feedback styles (one frozen object per hazard kind, shared by both editions)
// -----------------------------------------------------------------------------

export const ICHOR_BURN_STYLE = Object.freeze({
  kind: 'ichor',
  isIchor: true,
  textColor: '#f472b6',
  sparkColor: '#2dd4bf',
  burstColor: '#f472b6',
  popupLabel: 'ICHOR!',
  popupColor: '#d946ef',
  popupOutline: '#5eead4',
  cause: 'The Second Coming dissolved in glowing Ichor in The Sift'
});

export const LAVA_BURN_STYLE = Object.freeze({
  kind: 'lava',
  isIchor: false,
  textColor: '#fb923c',
  sparkColor: '#ff6600',
  burstColor: '#ff6600',
  popupLabel: 'HOT!',
  popupColor: '#ea580c',
  popupOutline: '#fde047',
  cause: 'The Second Coming tried to swim in lava'
});

/** The sealing wax of the Drawing Vault. */
export const WAX_BURN_STYLE = Object.freeze({
  kind: 'wax',
  isIchor: false,
  textColor: '#ff9a8f',
  sparkColor: '#ef3b4a',
  burstColor: '#ef3b4a',
  popupLabel: 'HOT!',
  popupColor: '#d92f3c',
  popupOutline: '#ffd1cc',
  cause: 'The Second Coming was sealed in hot wax'
});

export const LAVA_BLOCK_BURN_STYLE = Object.freeze({
  kind: 'lava_block',
  isIchor: false,
  textColor: '#fb923c',
  sparkColor: '#ff6600',
  burstColor: '#ff6600',
  popupLabel: 'LAVA!',
  popupColor: '#ea580c',
  popupOutline: '#fde047',
  cause: 'The Second Coming stepped onto a molten Lava Block'
});

/**
 * The burn feedback style for a hazard: creative lava blocks (texKey 'lava') are always lava;
 * a pool is ichor when hazardKind === 'ichor', or on the_sift when it names no kind.
 * Returns a frozen shared constant; never mutate it.
 * @returns {{kind:string,isIchor:boolean,textColor:string,sparkColor:string,burstColor:string,
 *   popupLabel:string,popupColor:string,popupOutline:string,cause:string}}
 */
export function getHazardBurnStyle(hazard, theme) {
  if (!hazard) return LAVA_BURN_STYLE;
  if (hazard.texKey === 'lava' || hazard.isLava === true) return LAVA_BLOCK_BURN_STYLE;
  const kind = hazard.hazardKind;
  if (kind === 'ichor') return ICHOR_BURN_STYLE;
  if (kind === 'wax') return WAX_BURN_STYLE;
  if (!kind && theme === 'the_sift') return ICHOR_BURN_STYLE;
  return LAVA_BURN_STYLE;
}

/** Damage one burn tick deals (hazard.damage, default 20), the number both editions should show. */
export function getHazardDamage(hazard) {
  return hazard && hazard.damage !== undefined ? hazard.damage : 20;
}

// -----------------------------------------------------------------------------
// Proximity (edge cue)
// -----------------------------------------------------------------------------

function entityDepth(entity) {
  return entity.z !== undefined ? entity.z : (entity.z3d || 0);
}

/**
 * How close an entity's feet are to a hazard's burn volume: 1 at or inside the edge,
 * falling linearly to 0 at `margin` px or farther. Distance is measured to the box
 * (X span, burn band in Y, and in 3D the Z span), so a fighter standing on a platform
 * high above a pool gets no warning.
 * @param {Object} entity
 * @param {Object} hazard
 * @param {number} [margin=HAZARD_CUE_MARGIN]
 * @param {number} [entityZ] - defaults to entity.z, then entity.z3d, then 0 (2D).
 * @returns {number} 0..1
 */
export function getHazardEdgeProximity(entity, hazard, margin = HAZARD_CUE_MARGIN, entityZ) {
  if (!entity || !hazard || !Number.isFinite(entity.x) || !Number.isFinite(hazard.x)) return 0;
  let dx = Math.abs(entity.x - hazard.x) - getHazardHalfWidth(hazard);
  if (!(dx > 0)) dx = 0;
  let ez = entityZ !== undefined ? entityZ : entityDepth(entity);
  if (!Number.isFinite(ez)) ez = 0;
  let dz = Math.abs(ez - getHazardCenterZ(hazard)) - getHazardHalfDepth(hazard);
  if (!(dz > 0)) dz = 0;
  const ey = Number.isFinite(entity.y) ? entity.y : 0;
  const topY = getHazardBurnTopY(hazard);
  const bottomY = getHazardBurnBottomY(hazard);
  const dy = ey < topY ? topY - ey : (ey > bottomY ? ey - bottomY : 0);
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (!(margin > 0)) return dist <= 0 ? 1 : 0;
  if (dist >= margin) return 0;
  return 1 - dist / margin;
}

// -----------------------------------------------------------------------------
// Look-ahead queries
// -----------------------------------------------------------------------------

/**
 * Index of the nearest hazard whose near edge lies 0..reach px ahead of fromX in
 * direction dir, whose burn band contains feet y, and whose Z span (+ zPad) contains z.
 * A position already inside or beyond a pool does not count as "ahead". -1 when none.
 */
export function findHazardAhead(fromX, z, y, dir, hazards, reach = HAZARD_AVOID_LOOKAHEAD, zPad = HAZARD_AVOID_Z_PAD) {
  if (!hazards || !(dir > 0 || dir < 0) || !Number.isFinite(fromX)) return -1;
  let best = -1;
  let bestGap = Infinity;
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    if (!h || h.broken || !Number.isFinite(h.x)) continue;
    if (!(y >= getHazardBurnTopY(h) && y <= getHazardBurnBottomY(h))) continue;
    const halfD = getHazardHalfDepth(h) + zPad;
    const dz = z - getHazardCenterZ(h);
    if (!(dz >= -halfD && dz <= halfD)) continue;
    const halfW = getHazardHalfWidth(h);
    const gap = dir > 0 ? (h.x - halfW) - fromX : fromX - (h.x + halfW);
    if (gap < 0 || gap > reach) continue;
    if (gap < bestGap) {
      bestGap = gap;
      best = i;
    }
  }
  return best;
}

/**
 * Index of a hazard whose X span (+/- pad) and Z span contain (x, z), or -1.
 * When y is finite it must also sit in the hazard's burn band.
 */
export function findHazardAt(x, z, y, hazards, pad = 0) {
  if (!hazards || !Number.isFinite(x)) return -1;
  const checkY = Number.isFinite(y);
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    if (!h || h.broken || !Number.isFinite(h.x)) continue;
    if (checkY && !(y >= getHazardBurnTopY(h) && y <= getHazardBurnBottomY(h))) continue;
    const halfD = getHazardHalfDepth(h);
    const dz = z - getHazardCenterZ(h);
    if (!(dz >= -halfD && dz <= halfD)) continue;
    const halfW = getHazardHalfWidth(h) + pad;
    if (x >= h.x - halfW && x <= h.x + halfW) return i;
  }
  return -1;
}

// -----------------------------------------------------------------------------
// Enemy avoidance
// -----------------------------------------------------------------------------

// Spitters are steered too: they back away from the player, and walking backwards into a
// pool is still walking (the hold ignores facing; hops need it).
function isExemptFromHazardAI(enemy) {
  return Boolean(enemy.isBoss || enemy.isFlying || enemy.type === 'foldwing');
}

// The enemy's own walking speed this frame (core: speed x gait x 45% while slowed).
function hazardWalkSpeed(enemy) {
  const base = Number.isFinite(enemy.speed) && enemy.speed > 0 ? enemy.speed : HAZARD_HOP_MIN_VX;
  const gait = Number.isFinite(enemy.gaitScale) && enemy.gaitScale > 0 ? enemy.gaitScale : 1;
  return base * gait * ((enemy.freezeTimer || 0) > 0 ? HAZARD_FREEZE_SLOW : 1);
}

// Index of a pool whose x span (at depth z) the step prevX -> x enters from outside, with the
// feet in its burn band or up to HAZARD_ENTRY_ABOVE px over it; -1 when none.
function findHazardEntry(prevX, x, z, y, hazards) {
  if (!Number.isFinite(prevX) || !Number.isFinite(x) || prevX === x) return -1;
  const idx = findHazardSpan(x, z, y, hazards, HAZARD_ENTRY_ABOVE);
  if (idx < 0) return -1;
  const h = hazards[idx];
  const halfW = getHazardHalfWidth(h);
  return prevX >= h.x - halfW && prevX <= h.x + halfW ? -1 : idx;
}

// Index of a pool whose x and depth spans hold (x, z), with the feet in its burn band or up to
// `above` px over it; -1 when none.
function findHazardSpan(x, z, y, hazards, above) {
  if (!Number.isFinite(x)) return -1;
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    if (!h || h.broken || !Number.isFinite(h.x)) continue;
    if (!(y <= getHazardBurnBottomY(h) && y >= getHazardBurnTopY(h) - above)) continue;
    const halfD = getHazardHalfDepth(h);
    const dz = z - getHazardCenterZ(h);
    if (!(dz >= -halfD && dz <= halfD)) continue;
    const halfW = getHazardHalfWidth(h);
    if (x >= h.x - halfW && x <= h.x + halfW) return i;
  }
  return -1;
}

// Over or in a pool (thrown in, popped up by a burn, landed short, spawned there): replace this
// frame's x step with a walk toward the nearer edge, instead of following the target across
// the whole pool. Returns true when it steered.
function escapeHazard(enemy, hazards, prevX, step, above) {
  const ix = enemy.x;
  const inside = findHazardSpan(ix, entityDepth(enemy), enemy.y, hazards, above);
  if (inside < 0) return false;
  const h = hazards[inside];
  const side = ix >= h.x ? 1 : -1;
  const exitX = h.x + side * (getHazardHalfWidth(h) + HAZARD_HOP_MIN_GAP);
  const fromX = Number.isFinite(prevX) ? prevX : ix;
  const maxStep = hazardWalkSpeed(enemy) * step;
  const want = exitX - fromX;
  const dx = want > maxStep ? maxStep : (want < -maxStep ? -maxStep : want);
  enemy.x = fromX + dx;
  enemy.vx = step > 0 ? dx / step : 0;
  if (dx > 0.01) enemy.facing = 1;
  else if (dx < -0.01) enemy.facing = -1;
  return true;
}

// Undo a horizontal step into a pool (crowd separation on a windup frame, a lunge, the core
// rewriting vx mid-air): the enemy stays where it stood. Returns true when it did.
function blockHazardEntry(enemy, hazards, prevX) {
  const idx = findHazardEntry(prevX, enemy.x, entityDepth(enemy), enemy.y, hazards);
  if (idx < 0) return false;
  enemy.x = prevX;
  enemy.vx = 0;
  if ((enemy.crawlerDashTimer || 0) > 0) enemy.crawlerDashTimer = 0;
  return true;
}

// Knockback (hurtTimer), stuns, hook pulls and hard freezes own the body: these enemies are
// never steered, so the Tide Chime, hits and grabs can still throw them into a pool.
// (freezeTimer is not one of them: in the core it is only a 45% slow, and a slowed
// walker keeps walking on its own AI, so it still needs steering.)
function isHazardAIDisrupted(enemy) {
  return (enemy.hurtTimer || 0) > 0
    || (enemy.stunTimer || 0) > 0
    || (enemy.hookPullTimer || 0) > 0
    || enemy.isFrozen === true
    || enemy.frozen === true;
}

function isHazardAIMidAction(enemy) {
  const phase = enemy.actionPhase;
  return (phase !== undefined && phase !== null && phase !== 'idle') || (enemy.windupTimer || 0) > 0;
}

// The zombie's own target is a local inside its update; this mirrors selectCombatTarget
// over the combatTargets scratch the core refills every update (the player first when
// valid, then friendly targets, which win only within 340 px and with a 55 px bias).
function inferHazardTarget(enemy) {
  const list = enemy.combatTargets;
  if (!list || !list.length) return null;
  let target = null;
  let best = Infinity;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (!c || c.isDead || !Number.isFinite(c.x) || !Number.isFinite(c.y)) continue;
    const dx = c.x - enemy.x;
    const dy = c.y - enemy.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (i === 0 && !c.isAlly) {
      target = c;
      best = d;
    } else if (d <= 340 && d - 55 < best) {
      target = c;
      best = d - 55;
    }
  }
  return target;
}

function finishHazardAvoidance(enemy, code) {
  enemy._hzGrounded = enemy.isGrounded === true;
  return code;
}

// Signed hop speed that lands HAZARD_HOP_LAND_PAST past the far edge of the pool at
// `first` (and of any pool that landing would fall into), or 0 when it cannot be done
// within HAZARD_HOP_MAX_VX or inside the arena.
function computeHazardHopVx(x, z, y, dir, hazards, first) {
  let h = hazards[first];
  let far = dir > 0 ? h.x + getHazardHalfWidth(h) : h.x - getHazardHalfWidth(h);
  for (let pass = 0; pass <= hazards.length; pass++) {
    let speed = ((far - x) * dir + HAZARD_HOP_LAND_PAST) / HAZARD_HOP_AIRTIME;
    if (speed < HAZARD_HOP_MIN_VX) speed = HAZARD_HOP_MIN_VX;
    if (speed > HAZARD_HOP_MAX_VX) return 0;
    const landX = x + dir * speed * HAZARD_HOP_AIRTIME;
    if (landX > HAZARD_LAND_BOUND || landX < -HAZARD_LAND_BOUND) return 0;
    const next = findHazardAt(landX, z, y, hazards, HAZARD_LAND_CLEAR);
    if (next < 0) return dir * speed;
    h = hazards[next];
    const nextFar = dir > 0 ? h.x + getHazardHalfWidth(h) : h.x - getHazardHalfWidth(h);
    if ((nextFar - far) * dir <= 0) return 0;
    far = nextFar;
  }
  return 0;
}

function startHazardHop(enemy, startX, hopVx, dir) {
  enemy.x = startX;
  enemy.vx = hopVx;
  enemy.vy = HAZARD_HOP_VY;
  enemy.isGrounded = false;
  enemy.standingPlatform = null;
  enemy.leapActive = false;
  if ((enemy.crawlerDashTimer || 0) > 0) enemy.crawlerDashTimer = 0;
  enemy.pose = 'jump_rise';
  if (typeof enemy.squashX === 'number') {
    enemy.squashX = 0.9;
    enemy.squashY = 1.1;
  }
  enemy._hzHop = 1;
  enemy._hzHopVx = hopVx;
  enemy._hzHopCd = HAZARD_HOP_COOLDOWN + HAZARD_HOP_AIRTIME;
  enemy._hzHoldT = 0;
  if (particles && typeof particles.createDust === 'function') {
    particles.createDust(startX, enemy.y, particles.reducedEffects ? 1 : 3, -dir);
  }
}

// A jump the enemy launched itself (glitch hop, runner leap) or a walk-off from a ledge.
// A burn pop (vy -260 with no leap flags) and knockback (hurtTimer) do not count.
function isSelfAirborneStart(enemy) {
  const vy = enemy.vy || 0;
  if (vy >= 0) return true;
  return vy < HAZARD_LAUNCH_MIN_VY
    && (enemy.leapActive === true || (enemy.glitchHopCooldown || 0) > 1.5);
}

// The first pool (in the direction of travel) a ballistic arc from (x, y) with (vx, vy) passes
// over before landing on the floor, or -1.
function findLaunchCrossing(x, y, vx, vy, ez, hazards) {
  const g = HAZARD_ENEMY_GRAVITY;
  let best = -1;
  let bestGap = Infinity;
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    if (!h || h.broken || !Number.isFinite(h.x)) continue;
    const halfD = getHazardHalfDepth(h) + HAZARD_AVOID_Z_PAD;
    const dz = ez - getHazardCenterZ(h);
    if (!(dz >= -halfD && dz <= halfD)) continue;
    const drop = (h.y || 0) - y;
    const disc = vy * vy + 2 * g * drop;
    if (!(disc >= 0)) continue;
    const t = (-vy + Math.sqrt(disc)) / g;
    if (!(t > 0)) continue;
    const landX = x + vx * t;
    const lo = x < landX ? x : landX;
    const hi = x < landX ? landX : x;
    const halfW = getHazardHalfWidth(h);
    if (!(h.x + halfW >= lo && h.x - halfW <= hi)) continue;
    const gap = vx >= 0 ? (h.x - halfW) - x : x - (h.x + halfW);
    if (gap < bestGap) {
      bestGap = gap;
      best = i;
    }
  }
  return best;
}

// Do the feet of an arc from (x, y) with (vx, vy) stay above pool h's burn band across its
// whole x span? Height along an arc is convex in time, so checking both edges is enough.
function arcClearsPool(x, y, vx, vy, h) {
  if (!(vx > MOVE_EPS || vx < -MOVE_EPS)) return false;
  const halfW = getHazardHalfWidth(h);
  const top = getHazardBurnTopY(h);
  const g = HAZARD_ENEMY_GRAVITY;
  for (let side = -1; side <= 1; side += 2) {
    const t = (h.x + side * halfW - x) / vx;
    const fy = t > 0 ? y + vy * t + 0.5 * g * t * t : y;
    if (!(fy < top)) return false;
  }
  return true;
}

// A shallow, fast self-launch (a runner or stalker leap: vy -320 at up to 440 px/s) that must
// cross pool idx would skim its burn band at the edge. Turn it into a regular hazard hop
// instead (the steep HAZARD_HOP_VY arc from at least HAZARD_HOP_MIN_GAP before the edge).
// False when it took off too far in, from a platform, or the pool is too wide to hop.
function upgradeLaunchToHop(enemy, hazards, idx, dir, ez) {
  const h = hazards[idx];
  const floorY = h.y || 0;
  if (!(floorY - (enemy.y || 0) <= 30)) return false;
  const halfW = getHazardHalfWidth(h);
  const nearEdge = dir > 0 ? h.x - halfW : h.x + halfW;
  const gap = (nearEdge - enemy.x) * dir;
  if (gap < -HAZARD_LAUNCH_PULLBACK_MAX) return false;
  const startX = gap < HAZARD_HOP_MIN_GAP ? nearEdge - dir * HAZARD_HOP_MIN_GAP : enemy.x;
  const hopVx = computeHazardHopVx(startX, ez, floorY, dir, hazards, idx);
  if (hopVx === 0) return false;
  startHazardHop(enemy, startX, hopVx, dir);
  return true;
}

// Hold a re-aimed launch at speed vx until it lands.
function carryLaunch(enemy, vx, step) {
  let nx = enemy.x + (vx - (enemy.vx || 0)) * step;
  if (nx > HAZARD_ARENA_BOUND) nx = HAZARD_ARENA_BOUND;
  else if (nx < -HAZARD_ARENA_BOUND) nx = -HAZARD_ARENA_BOUND;
  enemy.x = nx;
  enemy.vx = vx;
  enemy._hzHop = 1;
  enemy._hzHopVx = vx;
  if ((enemy._hzHopCd || 0) < HAZARD_HOP_COOLDOWN) enemy._hzHopCd = HAZARD_HOP_COOLDOWN;
  return HAZARD_AVOID_LAUNCH;
}

// Re-aim an airborne start that would land in a pool: clear the pool when the target
// is past it, otherwise land short of it. Holds the chosen speed until landing.
function reaimHazardLanding(enemy, hazards, who, step) {
  const vx = enemy.vx || 0;
  const dir = vx > MOVE_EPS ? 1 : (vx < -MOVE_EPS ? -1 : 0);
  if (dir === 0) return HAZARD_AVOID_NONE;
  const x = enemy.x;
  const y = enemy.y;
  const vy = enemy.vy || 0;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return HAZARD_AVOID_NONE;
  const ez = entityDepth(enemy);
  const g = HAZARD_ENEMY_GRAVITY;
  let hit = -1;
  let hitT = Infinity;
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    if (!h || h.broken || !Number.isFinite(h.x)) continue;
    const halfD = getHazardHalfDepth(h) + HAZARD_AVOID_Z_PAD;
    const dz = ez - getHazardCenterZ(h);
    if (!(dz >= -halfD && dz <= halfD)) continue;
    const drop = ((h.y || 0) - (h.height || 0)) - y;
    const disc = vy * vy + 2 * g * drop;
    if (!(disc >= 0)) continue;
    const t = (-vy + Math.sqrt(disc)) / g;
    if (!(t > 0)) continue;
    const landX = x + vx * t;
    const halfW = getHazardHalfWidth(h) + HAZARD_LAND_CLEAR;
    if (landX < h.x - halfW || landX > h.x + halfW) continue;
    if (t < hitT) {
      hitT = t;
      hit = i;
    }
  }
  if (hit < 0) {
    // The landing is clear, but if the arc passes over a pool its speed must be held: the
    // core AI rewrites vx every frame (in the air too), so the enemy would stall mid-air
    // over the pool and drop in.
    const cross = findLaunchCrossing(x, y, vx, vy, ez, hazards);
    if (cross < 0) return HAZARD_AVOID_NONE;
    if (arcClearsPool(x, y, vx, vy, hazards[cross])) {
      enemy._hzHop = 1;
      enemy._hzHopVx = vx;
      if ((enemy._hzHopCd || 0) < HAZARD_HOP_COOLDOWN) enemy._hzHopCd = HAZARD_HOP_COOLDOWN;
      return HAZARD_AVOID_LAUNCH;
    }
    // Too flat to clear the band at the edge: hop it properly, or come down short of it.
    if (upgradeLaunchToHop(enemy, hazards, cross, dir, ez)) return HAZARD_AVOID_LAUNCH;
    const ch = hazards[cross];
    const near = dir > 0 ? ch.x - getHazardHalfWidth(ch) : ch.x + getHazardHalfWidth(ch);
    const drop = (ch.y || 0) - y;
    const disc = vy * vy + 2 * g * drop;
    const tFloor = disc >= 0 ? (-vy + Math.sqrt(disc)) / g : 0;
    if (!(tFloor > 0)) return HAZARD_AVOID_NONE;
    const shortVx = (near - dir * HAZARD_HOLD_GAP - x) / tFloor;
    if (Math.abs(shortVx) > HAZARD_HOP_MAX_VX) return HAZARD_AVOID_NONE;
    return carryLaunch(enemy, shortVx, step);
  }

  const h = hazards[hit];
  const halfW = getHazardHalfWidth(h);
  const nearEdge = dir > 0 ? h.x - halfW : h.x + halfW;
  const farEdge = dir > 0 ? h.x + halfW : h.x - halfW;
  const targetPast = !who || (who.x - farEdge) * dir > 0;
  const clearVx = (farEdge + dir * HAZARD_HOP_LAND_PAST - x) / hitT;
  const shortVx = (nearEdge - dir * HAZARD_HOLD_GAP - x) / hitT;
  const clearOk = clearVx * dir > 0 && Math.abs(clearVx) <= HAZARD_HOP_MAX_VX
    && Math.abs(x + clearVx * hitT) <= HAZARD_LAND_BOUND
    && findHazardAt(x + clearVx * hitT, ez, NaN, hazards, HAZARD_LAND_CLEAR) < 0;
  const shortOk = Math.abs(shortVx) <= HAZARD_HOP_MAX_VX
    && findHazardAt(x + shortVx * hitT, ez, NaN, hazards, HAZARD_LAND_CLEAR) < 0;
  let chosen = 0;
  if (targetPast && clearOk) chosen = clearVx;
  else if (shortOk) chosen = shortVx;
  else if (clearOk) chosen = clearVx;
  else return HAZARD_AVOID_NONE;

  // Clearing it on this launch's own (often shallow) arc must keep the feet over the band.
  if (chosen === clearVx && !arcClearsPool(x, y, clearVx, vy, h)) {
    if (upgradeLaunchToHop(enemy, hazards, hit, dir, ez)) return HAZARD_AVOID_LAUNCH;
    if (!shortOk) return HAZARD_AVOID_NONE;
    chosen = shortVx;
  }
  return carryLaunch(enemy, chosen, step);
}

/** Reset every _hz* field (for pooled or respawned enemies). */
export function clearHazardAvoidance(enemy) {
  if (!enemy) return;
  enemy._hzHop = 0;
  enemy._hzHopVx = 0;
  enemy._hzHopCd = 0;
  enemy._hzHoldT = 0;
  enemy._hzGrounded = false;
  enemy._hzDetourT = 0;
  enemy._hzDetourX = 0;
}

/**
 * Keeps grounded walkers out of floor hazards. Call once per enemy per frame, right AFTER
 * the enemy's own update (so its physics step has run), with the x it had before that update.
 * Allocation-free. State lives in scalar fields on the enemy:
 *   _hzHop (1 while a hop/re-aimed jump is carried), _hzHopVx (its held px/s),
 *   _hzHopCd (s until it may hop again), _hzHoldT (s left on the edge-hold latch),
 *   _hzGrounded (isGrounded at the end of the previous call).
 *
 * Never steered: bosses, flyers (isFlying / foldwing), ranged spitters, dead enemies,
 * and while knocked back (hurtTimer), stunned, hook-pulled or frozen; airborne or mid-action
 * (actionPhase not idle, windupTimer > 0) enemies are not started on a hop or hold.
 * Only the enemy's own walking is steered, so knockback and stage toys still throw it in.
 *
 * A walker about to step into a pool (look-ahead HAZARD_AVOID_LOOKAHEAD in its walking
 * direction, depth-aware) hops it (vy HAZARD_HOP_VY, speed aimed HAZARD_HOP_LAND_PAST past the
 * far edge, held while airborne, HAZARD_HOP_COOLDOWN between hops) when it walks forward and its
 * target is past the far edge; otherwise (target inside or short of the pool, pushed toward it,
 * pool too wide, hop cooling down) it holds HAZARD_HOLD_GAP short of the edge for at least
 * HAZARD_HOLD_MIN s. A glitch hop, runner leap or ledge walk-off that would land in a pool is
 * re-aimed to clear it or to land short.
 *
 * @param {Object} enemy
 * @param {Array} hazards - stageManager.lavaHazards (plus creative lava blocks if wanted).
 * @param {number} prevX - enemy.x before its update this frame.
 * @param {number} dt - frame seconds.
 * @param {Object|null} [target] - the enemy's target if known; inferred from combatTargets otherwise.
 * @returns {number} a HAZARD_AVOID_* code.
 */
export function applyHazardAvoidance(enemy, hazards, prevX, dt, target) {
  if (!enemy || typeof enemy !== 'object') return HAZARD_AVOID_NONE;
  if (enemy.isDead || enemy.pendingRemoval || (typeof enemy.hp === 'number' && enemy.hp <= 0)) {
    if (enemy._hzHop || enemy._hzHoldT) clearHazardAvoidance(enemy);
    return HAZARD_AVOID_NONE;
  }
  if (isExemptFromHazardAI(enemy)) return HAZARD_AVOID_NONE;

  const step = dt > 0 ? dt : 0;
  if (enemy._hzHopCd > 0) enemy._hzHopCd = enemy._hzHopCd > step ? enemy._hzHopCd - step : 0;
  if (enemy._hzHoldT > 0) enemy._hzHoldT = enemy._hzHoldT > step ? enemy._hzHoldT - step : 0;
  if (enemy._hzDetourT > 0) enemy._hzDetourT = enemy._hzDetourT > step ? enemy._hzDetourT - step : 0;

  if (isHazardAIDisrupted(enemy)) {
    enemy._hzHop = 0;
    enemy._hzHopVx = 0;
    enemy._hzHoldT = 0;
    return finishHazardAvoidance(enemy, HAZARD_AVOID_NONE);
  }

  // 1. Carry an in-progress hop until it lands.
  if (enemy._hzHop === 1) {
    if (!enemy.isGrounded) {
      const hopVx = enemy._hzHopVx || 0;
      let nx = enemy.x + (hopVx - (enemy.vx || 0)) * step;
      if (nx > HAZARD_ARENA_BOUND) nx = HAZARD_ARENA_BOUND;
      else if (nx < -HAZARD_ARENA_BOUND) nx = -HAZARD_ARENA_BOUND;
      enemy.x = nx;
      enemy.vx = hopVx;
      enemy.pose = (enemy.vy || 0) < 0 ? 'jump_rise' : 'jump_fall';
      return finishHazardAvoidance(enemy, HAZARD_AVOID_AIRBORNE);
    }
    enemy._hzHop = 0;
    enemy._hzHopVx = 0;
    enemy._hzHopCd = HAZARD_HOP_COOLDOWN;
  }

  const count = hazards ? hazards.length : 0;
  if (count === 0) return finishHazardAvoidance(enemy, HAZARD_AVOID_NONE);

  // 2. Airborne by its own doing this frame: re-aim a landing that would fall in a pool.
  //    Later in the air (not carried), the core still rewrites vx every frame (walking plus
  //    crowd separation): never let that drift it over a pool it would fall into.
  if (!enemy.isGrounded) {
    let code = HAZARD_AVOID_NONE;
    if (enemy._hzGrounded === true && isSelfAirborneStart(enemy)) {
      code = reaimHazardLanding(enemy, hazards, target === undefined ? inferHazardTarget(enemy) : target, step);
    }
    if (code === HAZARD_AVOID_NONE && blockHazardEntry(enemy, hazards, prevX)) code = HAZARD_AVOID_BLOCK;
    // Popped up out of a pool by a burn: drift toward the nearer edge, not across.
    if (code === HAZARD_AVOID_NONE && escapeHazard(enemy, hazards, prevX, step, HAZARD_ENTRY_ABOVE)) code = HAZARD_AVOID_ESCAPE;
    return finishHazardAvoidance(enemy, code);
  }

  // A lunge does not look where it is going: lure one across a pool and in it goes.
  if (enemy.lungeTimer > 0) return finishHazardAvoidance(enemy, HAZARD_AVOID_NONE);

  // Winding up or attacking: not steered, but a crowd push or lunge never carries it in.
  if (isHazardAIMidAction(enemy)) {
    return finishHazardAvoidance(enemy, blockHazardEntry(enemy, hazards, prevX) ? HAZARD_AVOID_BLOCK : HAZARD_AVOID_NONE);
  }

  // Standing in a pool: walk out at the nearer edge.
  if (escapeHazard(enemy, hazards, prevX, step, 0)) {
    if (enemy.pose === 'zombie_idle') enemy.pose = 'zombie_walk';
    return finishHazardAvoidance(enemy, HAZARD_AVOID_ESCAPE);
  }

  // 3D depth detour: walk to the side of a pool that blocks the way in depth. The core AI
  // would walk straight back toward a target level with the pool, so its x step is replaced
  // until the depth move gets past (applyHazardDepthAvoidance refreshes the timer).
  if ((enemy._hzDetourT || 0) > 0 && Number.isFinite(enemy._hzDetourX)) {
    const fromX = Number.isFinite(prevX) ? prevX : enemy.x;
    const maxStep = hazardWalkSpeed(enemy) * step;
    const want = enemy._hzDetourX - fromX;
    const dx = want > maxStep ? maxStep : (want < -maxStep ? -maxStep : want);
    enemy.x = fromX + dx;
    enemy.vx = step > 0 ? dx / step : 0;
    if (dx > 0.01) enemy.facing = 1;
    else if (dx < -0.01) enemy.facing = -1;
    return finishHazardAvoidance(enemy, HAZARD_AVOID_DETOUR);
  }

  // 3. Grounded walking: look ahead in the direction it actually moved this frame.
  const x = enemy.x;
  if (!Number.isFinite(x)) return finishHazardAvoidance(enemy, HAZARD_AVOID_NONE);
  const fromX = Number.isFinite(prevX) ? prevX : x;
  const moved = x - fromX;
  const vx = enemy.vx || 0;
  const dir = moved > 0.01 ? 1 : (moved < -0.01 ? -1 : (vx > MOVE_EPS ? 1 : (vx < -MOVE_EPS ? -1 : 0)));
  if (dir === 0) return finishHazardAvoidance(enemy, HAZARD_AVOID_NONE);

  const ez = entityDepth(enemy);
  const ey = enemy.y;
  const reach = HAZARD_AVOID_LOOKAHEAD + (moved > 0 ? moved : -moved);
  // Exact depth span (no pad): a target just beside a pool in depth is reachable.
  const idx = findHazardAhead(fromX, ez, ey, dir, hazards, reach, 0);
  if (idx < 0) return finishHazardAvoidance(enemy, HAZARD_AVOID_NONE);

  const h = hazards[idx];
  const halfW = getHazardHalfWidth(h);
  const nearEdge = dir > 0 ? h.x - halfW : h.x + halfW;
  const farEdge = dir > 0 ? h.x + halfW : h.x - halfW;
  const gap = (nearEdge - x) * dir;
  const facingDir = enemy.facing < 0 ? -1 : 1;

  if (dir === facingDir && (enemy._hzHoldT || 0) <= 0 && (enemy._hzHopCd || 0) <= 0) {
    const who = target === undefined ? inferHazardTarget(enemy) : target;
    if (!who || (who.x - farEdge) * dir > 0) {
      const startX = gap < HAZARD_HOP_MIN_GAP ? nearEdge - dir * HAZARD_HOP_MIN_GAP : x;
      const hopVx = computeHazardHopVx(startX, ez, ey, dir, hazards, idx);
      if (hopVx !== 0) {
        startHazardHop(enemy, startX, hopVx, dir);
        return finishHazardAvoidance(enemy, HAZARD_AVOID_HOP);
      }
    }
  }

  if (gap < HAZARD_HOLD_GAP) {
    const boundary = nearEdge - dir * HAZARD_HOLD_GAP;
    // Stop the step that goes in; never shove it back past where it already stood...
    let held = dir > 0
      ? Math.min(x, Math.max(fromX, boundary))
      : Math.max(x, Math.min(fromX, boundary));
    // ...unless it already stands right at the lip (a landing a few px short): then step it
    // back to the minimum gap, or its next hop of its own would start inside the burn band.
    const lipX = nearEdge - dir * HAZARD_HOP_MIN_GAP;
    if ((held - lipX) * dir > 0) held = lipX;
    enemy.x = held;
    enemy.vx = 0;
    if ((enemy.crawlerDashTimer || 0) > 0) enemy.crawlerDashTimer = 0;
    const pose = enemy.pose;
    if (pose === 'zombie_walk' || pose === 'run' || pose === 'attack_slide') enemy.pose = 'zombie_idle';
    if ((enemy._hzHoldT || 0) <= 0) enemy._hzHoldT = HAZARD_HOLD_MIN;
    return finishHazardAvoidance(enemy, HAZARD_AVOID_HOLD);
  }
  return finishHazardAvoidance(enemy, HAZARD_AVOID_NONE);
}

/**
 * 3D depth guard: call after an enemy's depth (z) moves, with the z it had before.
 * When that move alone carried a grounded, steerable enemy into a pool's footprint,
 * the move is undone (z = prevZ, vz = 0). Same exemptions as applyHazardAvoidance.
 * Allocation-free.
 * @returns {boolean} true when the depth move was undone.
 */
export function applyHazardDepthAvoidance(enemy, hazards, prevZ, dt = 1 / 60) {
  if (!enemy || !hazards || hazards.length === 0 || !Number.isFinite(prevZ)) return false;
  if (enemy.isDead || enemy.pendingRemoval || !enemy.isGrounded) return false;
  if (isExemptFromHazardAI(enemy) || isHazardAIDisrupted(enemy) || enemy._hzHop === 1) return false;
  const z = enemy.z;
  if (!Number.isFinite(z) || z === prevZ) return false;
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    if (!h || h.broken) continue;
    if (isInHazardFootprint(enemy, h, z) && !isInHazardFootprint(enemy, h, prevZ)) {
      enemy.z = prevZ;
      if (enemy.vz !== undefined) enemy.vz = 0;
      // Level with the pool in x, the x AI has nothing to do (a target straight across in
      // depth), so the enemy would stand behind the pool for good: commit it to a short
      // detour (carried out by applyHazardAvoidance) so it goes around, on the target's side
      // when the target stands clear of the pool in x, else at the nearer x-edge.
      const halfW = getHazardHalfWidth(h);
      const off = enemy.x - h.x;
      if (off >= -halfW && off <= halfW) {
        const who = inferHazardTarget(enemy);
        const whoOff = who ? who.x - h.x : 0;
        let side = whoOff > halfW ? 1 : (whoOff < -halfW ? -1 : (off >= 0 ? 1 : -1));
        let outside = h.x + side * (halfW + HAZARD_HOLD_GAP);
        if (outside > HAZARD_LAND_BOUND || outside < -HAZARD_LAND_BOUND) {
          side = -side;
          outside = h.x + side * (halfW + HAZARD_HOLD_GAP);
        }
        enemy._hzDetourX = outside;
        enemy._hzDetourT = HAZARD_DETOUR_HOLD;
      }
      return true;
    }
  }
  return false;
}
