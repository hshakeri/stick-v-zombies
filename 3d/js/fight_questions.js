// ============================================================================
// Enemies that ask a question, shared by both editions.
//
// Ordinary enemies used to stroll into punch range and get hit before they
// attacked: mashing one button won almost every fight. Now
//  - walkers, shieldbearers, brutes and doormen lunge from outside punch range,
//    after a warning (LUNGES); the dashes, leaps and spits of the other kinds
//    keep their moves and get the same treatment;
//  - a lunge is committed: punches hurt but no longer stop it. A weapon, uppercut,
//    slide, dive kick or grab does, and so does any other heavy blow;
//  - big enemies do not stay stunlocked: a run of hits ends in their answer;
//  - each kind has one best answer (ANSWERS) with its own word, sound and
//    reaction, worth more than hitting it, and a short lesson the first time.
//
// Like the rest of the feel layer this wraps the core instead of editing it,
// and it allocates nothing per frame: an enemy's state is scalars on the enemy.
// ============================================================================
import { drawDoorman, dropDoor } from './doorman.js?v=1.1';
import { hasPair, hasPerk } from './perk_state.js?v=1.0';
import { audio } from '../../js/engine/audio.js?v=12.5';
import { particles } from '../../js/engine/particles.js?v=12.5';
import { projectiles } from '../../js/entities/projectiles.js?v=12.5';
import { combat } from '../../js/systems/combat.js?v=12.5';
import { getStepCrowd } from './crowd_motion.js?v=3.7';
import { difficulty, tellTime } from './difficulty.js?v=1.1';

/** The new lunges: how far out they start (px), the warning, the dash, and how much harder than a bite they hit. */
export const LUNGES = Object.freeze({
  walker: Object.freeze({ reach: 255, tell: 0.45, speed: 700, hit: 2.3, rest: 1.1, pose: 'attack_cross' }),
  shieldbearer: Object.freeze({ reach: 260, tell: 0.5, speed: 680, hit: 2, rest: 1.1, pose: 'attack_jab' }),
  brute: Object.freeze({ reach: 270, tell: 0.65, speed: 720, hit: 1.6, rest: 1.3, pose: 'attack_axe_kick' }),
  doorman: Object.freeze({ reach: 275, tell: 0.65, speed: 720, hit: 1.6, rest: 1.3, pose: 'attack_drill_thrust' }),
  smudge: Object.freeze({ reach: 225, tell: 0.6, speed: 620, hit: 1.8, rest: 1.6, pose: 'attack_slide' }),
  copycat: Object.freeze({ reach: 215, tell: 0.5, speed: 640, hit: 1.7, rest: 1.2, pose: 'attack_cross' }) // until it has a move to copy
});
export const LUNGE_TIME = 0.32;          // how long the dash lasts (s)
export const LUNGE_REACH = 52;           // px: contact, on the ground
export const LUNGE_HEIGHT = 60;          // a player this high above the feet is over it
export const LUNGE_KNOCKBACK = 320;
/** Enemy damage by stage: gentle while the moves are new, then growing with the health a player buys. */
export function stageThreat(wave) {
  return Math.min(2.85, 0.8 + (Math.max(1, wave) - 1) * 0.089);
}
export const LEAP_DAMAGE = 2.2;          // the same for a crawler's dash and a runner's or stalker's leap
export const LEAP_CLEARS = 76;           // px: a leap this far overhead misses someone on the ground
export const LUNGE_OPENING = 0.5;        // it stands winded this long afterwards (s)
export const HEAVY_POWER = 700;          // knockback that counts as a heavy hit
export const HEAVY_DAMAGE = 60;          // ...or damage, for blows that are not the player's own
export const BLINK_WINDOW = 0.8;         // s after a stalker's blink that a hit catches it
export const STUCK_TIME = 1.8;           // a brute dodged at the last moment
export const STAGGER_TIME = 1.7;         // a doorman with its shield broken: long enough to grab
export const BREAKOUT = Object.freeze({ shieldbearer: 3, brute: 2, doorman: 2 }); // hits in a row before it swings back
export const TOUGHER_FROM = 4;           // from this stage on, ordinary enemies
export const TOUGHNESS = 1.25;           // ...have this much more health: time to ask
export const BUG_LIGHTS_AT = 200;        // px: a boom bug lights its fuse and runs at you
export const BUG_RUN = 1.5;              // share of its walking speed while it is lit
export const BOMB_TIME = 0.9;            // a launched bug bursts by then
export const LESSON_HOLD = 5;            // the pack waits this long at most for a lesson (s)
export const ACID_REACH = 84;            // px in front: acid this close to a blow is hit back
export const ANSWER_SUPER = 14;

/**
 * One best answer per kind: the word it earns, the lesson shown until it has
 * been given once, and the reaction (pose, squash, how long it is stunned).
 */
export const ANSWERS = Object.freeze({
  crawler: Object.freeze({ word: 'STOMPED!', lesson: 'JUMP, THEN ↓ + HIT', color: '#a3e635', pose: 'crouch', squash: 0.42, stun: 1.1, bonus: 2 }),
  runner: Object.freeze({ word: 'SWATTED!', lesson: '↑ + HIT AS IT LEAPS', color: '#facc15', pose: 'roll', squash: 1, stun: 0.9, bonus: 2 }),
  spitter: Object.freeze({ word: 'RETURNED TO SENDER!', lesson: 'HIT THE ACID BACK', color: '#4ade80', pose: 'jump_fall', squash: 1, stun: 1.4, bonus: 1 }),
  shieldbearer: Object.freeze({ word: 'GUARD BROKEN!', lesson: 'WEAPON BREAKS THE SHIELD', color: '#7dd3fc', pose: 'jump_fall', squash: 1, stun: 1.2, bonus: 1.5 }),
  brute: Object.freeze({ word: 'STUCK!', lesson: 'ROLL AT THE LAST MOMENT', color: '#fb923c', pose: 'attack_axe_kick', squash: 0.82, stun: STUCK_TIME, bonus: 1 }),
  boom_bug: Object.freeze({ word: 'SPECIAL DELIVERY!', lesson: 'LAUNCH IT: ↑ + HIT', color: '#ff9f1c', pose: 'roll', squash: 1, stun: 0, bonus: 1 }),
  stalker: Object.freeze({ word: 'NO HIDING!', lesson: 'IT BLINKS: TURN AND HIT', color: '#e879f9', pose: 'jump_fall', squash: 1, stun: 1.3, bonus: 1.6 }),
  doorman: Object.freeze({ word: 'ACCESS REVOKED!', lesson: 'WEAPON, THEN GRAB', color: '#86efac', pose: 'crouch', squash: 0.9, stun: STAGGER_TIME, bonus: 1.5 }),
  smudge: Object.freeze({ word: 'WRONG WAY ROUND!', lesson: 'DRAW A LINE: IT STOPS TO WIPE IT', color: '#ff9cb8', pose: 'crouch', squash: 0.7, stun: 1.6, bonus: 2.2 }),
  copycat: Object.freeze({ word: 'NEW MOVE!', lesson: 'USE A MOVE IT IS NOT HOLDING', color: '#7ddcff', pose: 'jump_fall', squash: 1, stun: 1.3, bonus: 1.8 })
});
/** What counts as the answer for kinds that bring their own test (new_foes.js): (z, hit, dir) => boolean. */
export const asks = {};

const ANSWERS_SETTING = 'answersLearned';
const learned = new Set();
let store = null;
let strike = null;       // the player's blow being resolved: { move, heavy, facing, player }
let hero = null;         // the player the enemies are fighting
let crowd = null;        // and the enemies, from the last update

/** How often each answer has been given; tests and the bench read it. */
export const answerCounts = {};

export function hasLearned(type) {
  return learned.has(type);
}

export function resetAnswers(types = []) {
  learned.clear();
  for (const t of types) learned.add(t);
  for (const k of Object.keys(answerCounts)) delete answerCounts[k];
}

function learn(type) {
  if (learned.has(type)) return;
  learned.add(type);
  store?.setSetting?.(ANSWERS_SETTING, [...learned]);
}

// ---------------------------------------------------------------------------
// What an enemy is doing
// ---------------------------------------------------------------------------

/** Dashing or leaping at the player right now. */
export function isStriking(z) {
  return Boolean(z && !z.isDead && (z.lungeTimer > 0 || z.crawlerDashTimer > 0 || z.leapActive === true));
}

/** Winding up or striking: what the attackers-at-once cap counts. */
export function isAttacking(z) {
  return Boolean(z && !z.isDead && !z.isBoss
    && (z.windupTimer > 0 || z.actionPhase === 'windup' || isStriking(z)));
}

export function countAttackers(self, zombies) {
  if (!Array.isArray(zombies)) return 0;
  let n = 0;
  for (let i = 0; i < zombies.length; i++) if (zombies[i] !== self && isAttacking(zombies[i])) n++;
  return n;
}

/** In a move that light hits do not stop: a lunge (its warning too) or a heavy enemy's wind-up. */
export function isCommitted(z) {
  if (!z || z.isBoss || z.isDead) return false;
  return z.lungeTell === true || z._lungeTell === true || isStriking(z)
    || ((z.hookClass === 'anchor' || z.type === 'boom_bug') && z.actionPhase === 'windup');
}

/** Does this hit stop a committed enemy? The player's own blows are judged by the move, not its size. */
export function isHeavyHit(amount, power, crit) {
  if (strike) return strike.heavy;
  return Boolean(crit) || power >= HEAVY_POWER || amount >= HEAVY_DAMAGE;
}

/** The punch combo, its finisher included, never stops a lunge: that would make mashing an answer. */
export function isHeavyMove(move, crit) {
  return Boolean(crit) && !String(move || '').startsWith('combo_');
}

/** Enough hits in a row and a big enemy stops flinching and swings back (with its warning). */
function breakOut(z) {
  if (!BREAKOUT[z.type] || z.isDead || isAttacking(z) || z.stunTimer > 0 || z.freezeTimer > 0 || z.bombTimer > 0) return;
  z._hitRun = z._hitRunLeft > 0 ? (z._hitRun || 0) + 1 : 1;
  z._hitRunLeft = 1.1;
  if (z._hitRun < BREAKOUT[z.type] || z.isGrounded === false || countAttackers(z, crowd) >= difficulty().attackers) return;
  z._hitRun = 0;
  z.hurtTimer = 0;
  z.isHurt = false;
  z.vx = 0;
  z.attackCooldown = 0;
  z.armourFlashAt = globalThis.performance?.now?.() ?? Date.now();
  if (hero) z.facing = hero.x >= z.x ? 1 : -1;
  startLunge(z, LUNGES[z.type]);
}

function startLunge(z, cfg) {
  z.windupTimer = tellTime(cfg.tell);
  z._windupTotal = z.windupTimer;
  z.windupTarget = null;
  z.lungeTell = true;
}

/** Runs one of the player's blows so every hit in it knows which move it came from. */
/** The player's blow that is landing right now: { move, heavy, facing, player }, or null. */
export const currentStrike = () => strike;

export function withStrike(player, move, heavy, fn) {
  const outer = strike;
  strike = { move: move || '', heavy: Boolean(heavy), facing: player?.facing || 1, player };
  try {
    return fn();
  } finally {
    strike = outer;
  }
}

// ---------------------------------------------------------------------------
// The lunge
// ---------------------------------------------------------------------------

function lungeDue(z, cfg, player, friendlyTargets, zombies) {
  if (z.lungeRest > 0 || z.isGrounded === false || !(z.attackCooldown <= 0.05)) return null;
  if (z.windupTimer > 0 || z.hookPullTimer > 0 || z.hurtTimer > 0 || z.stunTimer > 0 || z.freezeTimer > 0) return null;
  if (z.actionPhase && z.actionPhase !== 'idle') return null;
  const target = z.selectCombatTarget?.(player, friendlyTargets);
  if (!target || !Number.isFinite(target.x)) return null;
  const dist = Math.abs(target.x - z.x);
  if (dist > cfg.reach || Math.abs((target.y || 0) - z.y) > LUNGE_HEIGHT) return null;
  // 3D: wait until the depth lanes meet, or it would dash past.
  if (Number.isFinite(z.z) && Number.isFinite(target.z) && Math.abs(z.z - target.z) > 70) return null;
  return countAttackers(z, zombies) < difficulty().attackers ? target : null;
}

function restAfter(z, seconds) {
  z.lungeTell = false;
  z.lungeTimer = 0;
  z.lungeRest = Math.max(z.lungeRest || 0, seconds * difficulty().rest);
}

/** Stops a lunge where it stands: a wall, a hazard's edge, a laser. */
export function stopLunge(z, stun = 0) {
  if (!z) return false;
  const was = isCommitted(z);
  if (z.lungeTell || z.lungeTimer > 0) restAfter(z, LUNGES[z.type]?.rest || 2);
  z._lungeTell = false;
  z.crawlerDashTimer = 0;
  z.leapActive = false;
  z.windupTimer = 0;
  z.windupTarget = null;
  z.vx = 0;
  if (stun > 0) z.applyStun?.(stun);
  return was;
}

function stepLunge(z, cfg, dt, groundY, sketchBlocks, player, friendlyTargets) {
  z.animTimer += dt;
  z.stateTimer += dt;
  if (z.attackCooldown > 0) z.attackCooldown -= dt;
  z.squashX += (1.12 - z.squashX) * Math.min(1, 14 * dt);
  z.squashY += (0.92 - z.squashY) * Math.min(1, 14 * dt);
  z.lungeTimer = Math.max(0, z.lungeTimer - dt);
  z.vx = z.facing * cfg.speed;
  z.pose = cfg.pose;
  z.applyPhysics(dt, groundY, sketchBlocks);
  if (!z.lungeHit) {
    const targets = z.getCombatTargets?.(player, friendlyTargets) || [player];
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!t || t.isDead || !(z.isValidCombatTarget?.(t) ?? true)) continue;
      if (Math.abs(t.x - z.x) >= LUNGE_REACH || Math.abs(t.y - z.y) >= LUNGE_HEIGHT) continue;
      z.lungeHit = true;
      audio.playZombieGroan();
      t.takeDamage(Math.round(z.damage * cfg.hit), z.facing, LUNGE_KNOCKBACK);
      z.lungeTimer = 0;
      break;
    }
  }
  if (z.lungeTimer > 0) return;
  restAfter(z, cfg.rest);
  z.vx = 0;
  // Winded: this is when to hit it.
  z.lungeOpen = LUNGE_OPENING * (hasPerk('long_opening') ? 1.4 : 1);
  z.attackCooldown = Math.max(z.attackCooldown || 0, LUNGE_OPENING + 0.3);
}

function stepOpen(z, dt, groundY, sketchBlocks) {
  z.lungeOpen = Math.max(0, z.lungeOpen - dt);
  z.animTimer += dt;
  if (z.attackCooldown > 0) z.attackCooldown -= dt;
  z.vx = 0;
  z.pose = 'crouch';
  z.applyPhysics(dt, groundY, sketchBlocks);
}

/**
 * The core measures a leap from foot to foot, so one that rose over a player standing close
 * passed through them. A body in the way is a hit; jumping clear of it still works.
 */
function stepContact(z, player, friendlyTargets) {
  const leap = z.leapActive === true;
  if (!leap && !(z.crawlerDashTimer > 0)) return;
  const targets = z.getCombatTargets?.(player, friendlyTargets) || [player];
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    const above = z.y - t.y; // how far the target's feet are above the enemy's
    if (Math.abs(t.x - z.x) >= (leap ? 46 : 42) || above > (leap ? 34 : 38) || above < -LEAP_CLEARS) continue;
    z.leapActive = false;
    z.crawlerDashTimer = 0;
    z.vx *= 0.25;
    z.attackCooldown = Math.max(z.attackCooldown, 1.2 * difficulty().rest);
    audio.playZombieGroan();
    t.takeDamage(Math.round(z.damage * LEAP_DAMAGE), t.x >= z.x ? 1 : -1, LUNGE_KNOCKBACK);
    return;
  }
}

// ---------------------------------------------------------------------------
// The answers
// ---------------------------------------------------------------------------

/** The answer this blow gives to what `z` is doing, or null. */
export function findAnswer(z, hit, dir) {
  if (!hit || !z || z.isBoss || z.isDead) return null;
  switch (z.type) {
    case 'crawler':
      return hit.move === 'dive' && (z._lungeTell || z.crawlerDashTimer > 0 || z._askedAt > 0) ? ANSWERS.crawler : null;
    case 'runner':
      return hit.move === 'uppercut' && (z._lungeTell || z.leapActive) ? ANSWERS.runner : null;
    case 'stalker':
      return z._blinkedAt > 0 ? ANSWERS.stalker : null;
    case 'shieldbearer':
    case 'doorman':
      return z.hasShield && (z.lungeTell || z.lungeTimer > 0 || z.lungeOpen > 0)
        && (hit.heavy || Math.sign(dir) === z.facing) ? ANSWERS[z.type] : null;
    case 'boom_bug':
      return z.actionKind === 'boom_burst' && z.actionPhase === 'windup' && hit.heavy ? ANSWERS.boom_bug : null;
    default:
      return asks[z.type]?.(z, hit, dir) ? ANSWERS[z.type] : null;
  }
}

/** Word, sound, reaction and reward for the right answer. */
export function payAnswer(z, type, { word = null, x = z?.x, y = z?.y, teaches = true } = {}) {
  const a = ANSWERS[type];
  if (!a) return;
  answerCounts[type] = (answerCounts[type] || 0) + 1;
  if (teaches) learn(type);
  audio.playAnswer?.(type);
  particles.addComicPopup(x, y - (z?.height || 50) - 26, word || a.word, a.color, '#ffffff');
  particles.addShockwave(x, y - 18, 78, a.color, 5);
  if (z && !z.isDead) {
    if (a.stun > 0) z.applyStun?.(a.stun);
    z._answerPose = a.pose;
    z._answerLeft = Math.max(0.35, a.stun);
    z._answerSquash = a.squash;
  }
  const player = strike?.player || hero;
  player?.addSuper?.(ANSWER_SUPER * (player.superGainRate || 1));
  combat.noteMove?.(`answer_${type}`);
}

function breakShield(z) {
  z.hasShield = false;
  z.shieldFlashTimer = 0.2;
  dropDoor(z);
  particles.createHitSparks(z.x + z.facing * 22, z.y - 40, 12, '#d7f7ff');
}

/** A bug lights its fuse on the way in, not once it stands in punch range. */
function lightFuse(z, player, friendlyTargets) {
  if (z.actionPhase !== 'idle' || z.attackCooldown > 0 || z.isGrounded === false) return;
  const target = z.selectCombatTarget?.(player, friendlyTargets);
  if (!target || Math.abs(target.x - z.x) > BUG_LIGHTS_AT || Math.abs(target.y - z.y) > 70) return;
  z.facing = target.x >= z.x ? 1 : -1;
  z.beginHeavyAction('boom_burst');
}

/** A bug hit hard while it rattles flies off as a bomb for its friends. */
function launchBug(z, dir) {
  z.cancelHeavyAction?.(BOMB_TIME);
  z.bombTimer = BOMB_TIME;
  z.bombDir = dir || 1;
  z.vy = -330;
  z.isGrounded = false;
  z.hurtTimer = 0;
  z.isHurt = false;
  audio.playWhoosh();
}

function stepBomb(z, dt, groundY, sketchBlocks, camera, zombies, player) {
  z.bombTimer -= dt;
  z.animTimer += dt * 3;
  z.pose = 'roll';
  z.vx = z.bombDir * 620;
  z.applyPhysics(dt, groundY, sketchBlocks);
  let hit = z.bombTimer <= 0 || (z.isGrounded && z.bombTimer < BOMB_TIME - 0.2);
  for (let i = 0; !hit && i < (zombies?.length || 0); i++) {
    const o = zombies[i];
    if (!o || o === z || o.isDead) continue;
    hit = Math.abs(o.x - z.x) < (o.radius || 20) + z.radius + 14
      && Math.abs((o.y - (o.height || 60) * 0.5) - (z.y - 22)) < (o.height || 60) * 0.5 + 26
      && Math.abs((o.z || 0) - (z.z || 0)) < 130;
  }
  if (!hit) return;
  z.bombTimer = 0;
  z.bombBlow = true; // world_play.js: the burst is the player's, and stronger
  z.boomBurst(null, camera);
  if (player) player._pendingDamageCause = null;
}

/** Called on a perfect dodge: a brute that was swinging buries its fist. */
export function onPerfectDodge(player, zombies, reach = 260) {
  let any = false;
  for (const z of zombies || []) {
    if (!z || z.isDead || z.type !== 'brute' || !isAttacking(z) || Math.abs(z.x - player.x) > reach) continue;
    z._fistStuck = true;
    any = true;
  }
  return any;
}

/** Hostile acid the blow reaches flies back at whoever stands behind it. */
export function returnAcid(player, zombies) {
  let hit = false;
  for (const p of projectiles.projectiles) {
    if (!p || p.type !== 'acid' || !p.isHostile || p.pendingRemoval) continue;
    const dx = (p.x - player.x) * player.facing;
    if (dx < -20 || dx > ACID_REACH || Math.abs(p.y - (player.y - 32)) > 62) continue;
    if (Number.isFinite(p.z) && Number.isFinite(player.z) && Math.abs(p.z - player.z) > 130) continue;
    let to = null;
    let best = Infinity;
    for (const z of zombies || []) {
      if (!z || z.isDead || (z.x - player.x) * player.facing < 0) continue;
      const d = Math.abs(z.x - p.x) * (z.type === 'spitter' ? 0.4 : 1);
      if (d < best) { best = d; to = z; }
    }
    const tx = to ? to.x : p.x + player.facing * 400;
    const ty = to ? to.y - (to.height || 55) * 0.5 : p.y;
    const len = Math.max(1, Math.hypot(tx - p.x, ty - p.y));
    p.vx = (tx - p.x) / len * 820;
    p.vy = (ty - p.y) / len * 820;
    if (to && Number.isFinite(to.z)) p.z = to.z;
    p.gravity = 0;
    p.life = 1.2;
    p.isHostile = false;
    p.ownerIsPlayer = true;
    p.isCrit = true;
    p.damage = Math.round(48 * (player.damageMultiplier || 1) * (hasPerk('return_policy') ? 2 : 1));
    p.knockback = 420;
    p.returned = true;
    p.hitZombies = null;
    particles.createHitSparks(p.x, p.y, 8, ANSWERS.spitter.color);
    withStrike(player, 'return', true, () => payAnswer(null, 'spitter', { x: p.x, y: p.y + 40 }));
    hit = true;
  }
  return hit;
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------

/** Install after the armour and before the crowd and warning wrappers (installGameFeel does). */
export function installFightQuestions(ZombieClass) {
  const proto = ZombieClass?.prototype;
  if (!proto || Object.hasOwn(proto, '_fightQuestions') || typeof proto.update !== 'function') return false;
  proto._fightQuestions = true;

  const origUpdate = proto.update;
  proto.update = function updateWithQuestions(dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets) {
    if (this.isBoss || this.isDead) return origUpdate.call(this, dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets);
    const step = dt > 0 ? dt : 0;
    if (player) hero = player;
    crowd = getStepCrowd() || zombies; // the crowd layer hands the core an empty list to keep it from shoving
    if (this._hitRunLeft > 0) this._hitRunLeft -= step;
    if (this.bombTimer > 0) return stepBomb(this, step, groundY, sketchBlocks, camera, crowd, player);
    if (this._blinkedAt > 0) this._blinkedAt -= step;
    if (this._askedAt > 0) this._askedAt -= step;
    if (this.lungeRest > 0) this.lungeRest -= step;
    const down = this.hurtTimer > 0 || this.stunTimer > 0 || this.hookPullTimer > 0;
    // Planted: the punches it shrugs off do not juggle it up and send the dash through the air.
    if (this.vy < 0 && !down && isCommitted(this) && !(this.leapActive || this.crawlerDashTimer > 0)) this.vy = 0;
    // The juggle is over once it stands again: an air chase would teleport the player into its dash.
    if (hero?.airJuggleTarget === this && (isCommitted(this) || (!down && this.isGrounded !== false))) hero.airJuggleTarget = null;
    const cfg = this._lunge || LUNGES[this.type];
    if (cfg) {
      if (this.lungeRest === undefined) this.lungeRest = 0.3 + (this.gaitScale || 1) % 0.1 * 6; // first come, first served
      if (down) {
        if (this.lungeTell || this.lungeTimer > 0) restAfter(this, cfg.rest * 0.5);
        this.lungeOpen = 0;
      } else if (this.lungeTimer > 0) {
        this.platforms = platforms;
        this.sketchBlocks = sketchBlocks;
        stepLunge(this, cfg, step, groundY, sketchBlocks, player, friendlyTargets);
        return finishStuck(this);
      } else if (this.lungeOpen > 0) {
        return stepOpen(this, step, groundY, sketchBlocks);
      } else if (this.lungeTell) {
        // The core counts the warning down; it ends in the dash unless it was refused or stopped.
        const left = this.windupTimer;
        this.glitchHopCooldown = Math.max(this.glitchHopCooldown || 0, 0.5); // no hop after a player who jumps it
        origUpdate.call(this, dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets);
        this.pose = 'crouch';
        this.squashX = 1.08;
        this.squashY = 0.9;
        if (this.windupTimer > 0) return undefined;
        this.lungeTell = false;
        if (!(left > 0)) {
          this.lungeRest = 0.35;
          return undefined;
        }
        this.lungeTimer = LUNGE_TIME;
        this.lungeHit = false;
        audio.playWhoosh();
        particles.createDust(this.x, this.y, 4, -this.facing);
        return undefined;
      } else {
        const target = lungeDue(this, cfg, player, friendlyTargets, crowd);
        if (target) {
          this.facing = target.x >= this.x ? 1 : -1;
          startLunge(this, cfg);
        }
      }
    }
    if (!down) stepContact(this, player, friendlyTargets);
    const bug = this.type === 'boom_bug' && !down;
    if (bug) lightFuse(this, player, friendlyTargets);
    const dashing = this.crawlerDashTimer > 0;
    const res = origUpdate.call(this, dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets);
    if (bug && !this.isDead && this.actionPhase === 'windup' && (!hero || (hero.x - this.x) * this.facing > 24)) {
      this.x = Math.max(-1060, Math.min(1060, this.x + this.facing * this.speed * BUG_RUN * step));
    }
    if (dashing && !(this.crawlerDashTimer > 0)) this._askedAt = 0.6;
    if (this._answerLeft > 0) {
      this._answerLeft -= step;
      this.pose = this._answerPose;
      this.isHurt = false;
      if (this._answerSquash !== 1) {
        this.squashY = this._answerSquash;
        this.squashX = 1 + (1 - this._answerSquash) * 0.8;
      }
    }
    finishStuck(this);
    return res;
  };

  const origStats = proto.initStats;
  proto.initStats = function initStatsWithThreat(type, wave) {
    origStats.call(this, type, wave);
    if (this.isBoss) return;
    if (wave >= TOUGHER_FROM) this.hp = this.maxHp = Math.round(this.maxHp * TOUGHNESS);
    // The core's own damage scale stops at 1.6 by stage 15.
    this.damage = Math.round(this.damage / Math.min(1.6, 1 + (wave - 1) * 0.045) * stageThreat(wave));
  };

  const origDamage = proto.takeDamage;
  proto.takeDamage = function takeDamageWithAnswers(amount, dir = 1, power = 380, crit = false, ...rest) {
    if (this.isBoss || this.isDead) return origDamage.call(this, amount, dir, power, crit, ...rest);
    if (this.bombTimer > 0) return 0; // already on its way
    const answer = findAnswer(this, strike, dir);
    if (answer === ANSWERS.boom_bug) {
      launchBug(this, Math.sign(dir) || strike.facing);
      payAnswer(null, 'boom_bug', { word: 'FLY!', x: this.x, y: this.y, teaches: false });
      return 1;
    }
    // Punching a lit bug does not put it out: it takes the hit and still goes off.
    if (this.type === 'boom_bug' && this.actionPhase === 'windup' && !isHeavyHit(amount, power, crit)) amount = Math.min(amount, this.hp - 1);
    if (this.lungeOpen > 0 && hasPerk('critic')) amount *= hasPair('long_opening', 'critic') ? 1.5 : 1.35;
    const doorDown = this.type === 'doorman' && answer;
    if (answer && this.hasShield) breakShield(this);
    const x = this.x;
    const res = origDamage.call(this, answer ? amount * answer.bonus : amount, dir, power, crit, ...rest);
    if (this.type === 'stalker' && !this.isDead && Math.abs(this.x - x) > 60) {
      this._blinkedAt = BLINK_WINDOW;
      this.attackCooldown = 0; // it comes back swinging, with its warning
    }
    if (answer) {
      this._blinkedAt = 0;
      payAnswer(this, this.type, doorDown ? { word: 'DOOR OFF! GRAB!', teaches: false } : undefined);
      if (doorDown) this._exposed = true;
    } else breakOut(this);
    return res;
  };

  const origSpit = proto.spitAcid;
  if (typeof origSpit === 'function') {
    proto.spitAcid = function spitForStage(...args) {
      const last = projectiles.projectiles.at(-1);
      const res = origSpit.apply(this, args);
      const acid = projectiles.projectiles.at(-1);
      if (acid !== last && acid?.type === 'acid') acid.damage = Math.round(this.damage * 1.3);
      return res;
    };
  }

  const origDie = proto.die;
  proto.die = function dieWithAnswers(isFinisher, ...rest) {
    const evicted = isFinisher === true && this._exposed && !this.isDead;
    const res = origDie.call(this, isFinisher, ...rest);
    if (evicted) payAnswer(this, 'doorman');
    return res;
  };

  // A shield that is gone is not drawn; a doorman's door lies on the floor for a while.
  const origSilhouette = proto.drawTypeSilhouette;
  if (typeof origSilhouette === 'function') {
    proto.drawTypeSilhouette = function drawSilhouetteWithoutShield(...args) {
      if (this.type === 'doorman') return drawDoorman(args[0], this);
      if (!this.hasShield && this.type === 'shieldbearer') return undefined;
      return origSilhouette.apply(this, args);
    };
  }
  return true;
}

function finishStuck(z) {
  if (!z._fistStuck || isAttacking(z)) return undefined;
  z._fistStuck = false;
  if (z.isDead || z.hurtTimer > 0) return undefined;
  payAnswer(z, 'brute');
  particles.createDust(z.x + z.facing * 30, z.y, 8, z.facing);
  return undefined;
}

/** Remembers the answers given across visits. */
export function loadAnswers(save) {
  store = save || null;
  const past = save?.getSetting?.(ANSWERS_SETTING, null);
  learned.clear();
  if (Array.isArray(past)) for (const t of past) if (Object.hasOwn(ANSWERS, t)) learned.add(t);
}

// ---------------------------------------------------------------------------
// Lessons: the kind comes in alone, with its answer over its head
// ---------------------------------------------------------------------------

/** The short lesson to draw over an enemy, or null. */
export function lessonText(z) {
  if (!z || z.isDead || z.isBoss || learned.has(z.type)) return null;
  return ANSWERS[z.type]?.lesson || null;
}

/** The enemy whose lesson shows: one at a time, the nearest that is asking. */
export function lessonTarget(zombies, player) {
  let best = null;
  let bestD = 420;
  for (const z of zombies || []) {
    if (!lessonText(z) || z._answerLeft > 0) continue; // the word it just earned goes there
    const d = Math.abs(z.x - (player?.x || 0)) - (isAttacking(z) || z._blinkedAt > 0 ? 200 : 0);
    if (d < bestD) { bestD = d; best = z; }
  }
  return best;
}

/**
 * A small label with the answer, drawn over the enemy by both editions, on screen and
 * under any HUD panel in the way (`hud`: their rectangles, see hud_space.js).
 */
export function drawLesson(ctx, x, y, text, scale = 1, width = Infinity, hud = null) {
  if (!ctx || !text || !Number.isFinite(x) || !Number.isFinite(y)) return;
  ctx.save();
  ctx.font = `800 ${Math.round(12 * scale)}px 'Trebuchet MS', 'Segoe UI', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 18 * scale;
  const h = 22 * scale;
  if (Number.isFinite(width)) x = Math.max(w / 2 + 6, Math.min(width - w / 2 - 6, x)); // no width: a place in the room
  for (let i = 0; i < (hud?.length || 0); i++) {
    const r = hud[i];
    if (!(r.left < x + w / 2 && r.right > x - w / 2 && r.top < y && r.bottom > y - h)) continue;
    // Under what hangs from the top, over what stands at the bottom (the squad, the thumbs)
    y = r.top > (ctx.canvas?.clientHeight || Infinity) * 0.45 ? r.top - 4 : r.bottom + h + 4;
  }
  ctx.fillStyle = 'rgba(16, 16, 20, 0.86)';
  ctx.strokeStyle = '#ffd400';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h, w, h, 6 * scale);
  else ctx.rect(x - w / 2, y - h, w, h);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, x, y - h / 2 + 0.5);
  ctx.restore();
}
