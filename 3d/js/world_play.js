// ============================================================================
// A world that plays back: whatever can hurt the player can be turned on the
// enemies, in both editions.
//
//  - Lasers and acid pools hurt an enemy that was knocked, pulled or thrown into
//    them, or that attacks across them. One that is only walking knows its own
//    stage: it waits at the beam, ducks under it and steps over acid. So the
//    arena's kills are the player's kills. A beam that `roams` catches walkers too.
//  - A boom bug's burst hurts everyone near it and sets off other bugs.
//  - A drawn wall stops acid and darts, and a lunge that runs into it ends in a
//    BONK! and a long stagger.
//  - A thrown enemy breaks the shields it hits and sets off bugs.
//  - Lines the player draws (pencil.js) stop shots, lunges and walkers too.
//
// Damage is a share of the target's health, so it stays worth doing in stage 32.
// frame_pipeline.js calls stepWorldPlay before the projectiles move; both
// editions call noteBurn for their pools and withArena around their explosions.
// ============================================================================
import { audio } from '../../js/engine/audio.js?v=12.3';
import { particles } from '../../js/engine/particles.js?v=12.3';
import { combat } from '../../js/systems/combat.js?v=12.3';
import { projectiles } from '../../js/entities/projectiles.js?v=12.3';
import { dropDoor } from './doorman.js?v=1.1';
import { laserWarmup } from './hazard_ai.js?v=3.8';
import { pencil } from './pencil.js?v=2.5';
import { isAttacking, isStriking, payAnswer, stopLunge } from './fight_questions.js?v=2.6';

/** Share of an enemy's full health each thing takes. */
export const ARENA_SHARE = Object.freeze({ laser: 0.75, acid: 0.2, burst: 0.6, bomb: 1, bonk: 0.25, lava: 0.45 });
export const LASER_DEPTH = 210;       // 3D: the beams' half depth, as for the player
export const LASER_EDGE = 20;         // the player's own margin at a beam's ends
export const BURST_REACH = 135;       // px; the player's is 125
export const CHAIN_DELAY = 0.14;      // s before the next bug goes
export const ACID_TICK = 0.45;
export const SHOVE_TIME = 0.8;        // s after a blow in which a slide into a hazard counts
export const BONK_STUN = 1.5;
export const WALL_WEAR = 25;          // block health a stopped shot costs (a drawn wall has 200)
const WALL_STOPS = new Set(['acid', 'vira_dart']);

/** What the arena has done this session; tests and the bench read and reset it. */
export const arenaCounts = { hits: 0, kills: 0, blocked: 0, bonks: 0, chains: 0 };
export function resetArenaCounts() {
  for (const k of Object.keys(arenaCounts)) arenaCounts[k] = 0;
}

let arena = null;       // the kind of arena damage being dealt right now
let enemies = null;     // the live enemies and the stage, from the last step
let stage = null;

/** Runs fn with every hit in it credited to the arena (`kind`: 'firework', 'laser', ...). */
export function withArena(kind, fn) {
  const outer = arena;
  arena = kind;
  try {
    return fn();
  } finally {
    arena = outer;
  }
}

/**
 * For the pools that lower hp themselves (lava, ichor): brings the burn up to the
 * arena's share and credits it. Returns the whole burn, for the number on screen.
 */
export function noteBurn(z, dealt) {
  if (!z || z.isBoss) return dealt;
  const total = Math.max(dealt, Math.round((z.maxHp || 60) * ARENA_SHARE.lava));
  z.hp = Math.max(0, z.hp - (total - dealt));
  z._arenaHit = 'lava';
  arenaCounts.hits++;
  const lured = stopLunge(z);
  if (z.hp <= 0) name(z, 'COOKED!', '#fb923c');
  else if (lured) name(z, 'LURED!', '#fb923c');
  return total;
}

/** Knocked, thrown, pulled or stunned here, or in the middle of an attack: not a careful walk. */
export function isExposed(z) {
  return z._shoved > 0 || z.stunTimer > 0 || z.hookPullTimer > 0 || z.bombTimer > 0 || isAttacking(z);
}

/** Damage by something on the stage: a share of the target's health, credited to the player. */
export function hurtByArena(z, kind, share, dir, power, player) {
  const amount = Math.max(12, Math.round((z.maxHp || 60) * share * (z.isBoss ? 0.12 : 1)));
  const applied = withArena(kind, () => z.takeDamage(amount, dir, power, true)) ?? amount;
  combat.registerHit?.(applied, false, kind);
  if (player && !player.isDead) player.addSuper?.(4 * (player.superGainRate || 1));
  return applied;
}

function name(z, word, color) {
  particles.addComicPopup(z.x, z.y - (z.height || 56) - 18, word, color, '#ffffff');
}

// ---------------------------------------------------------------------------
// Lasers
// ---------------------------------------------------------------------------

function overBeam(z, laser, pad) {
  return z.x > laser.x - pad && z.x < laser.x + laser.width + pad && Math.abs(z.z || 0) <= LASER_DEPTH
    && z.y >= laser.y - 6 && z.y - (z.height || 56) <= laser.y + 6;
}

function stepLasers(lasers, zombies, player) {
  for (const laser of lasers) {
    if (!(laser.timer < laser.activeDuration)) {
      laser._zapped = null;
      continue;
    }
    for (const z of zombies) {
      if (!z || z.isDead || z.isBoss || z.isProjectileCombatant || laser._zapped?.has(z)) continue;
      if (!overBeam(z, laser, 0) || !(laser.roams || isExposed(z))) continue;
      (laser._zapped ||= new WeakSet()).add(z);
      const lured = isStriking(z);
      stopLunge(z);
      audio.playLaserZap();
      particles.createHitSparks(z.x, laser.y, 10, '#ffea00');
      hurtByArena(z, 'laser', ARENA_SHARE.laser, z.x < laser.x + laser.width / 2 ? -1 : 1, 360, player);
      name(z, lured ? 'LURED!' : 'ZAPPED!', '#ff5a72');
    }
  }
}

/** An enemy minding its step: true while it must stand still for a beam. */
function mindTheBeam(z, lasers, prevX) {
  if (z.isGrounded === false || isExposed(z)) return false;
  for (const laser of lasers) {
    if (laser.roams) continue; // nobody can learn where a beam is that moves (rule_book.js, stage 4)
    const firing = laser.timer < laser.activeDuration;
    if (!firing && laserWarmup(laser) === null) continue;
    if (!overBeam(z, laser, LASER_EDGE)) continue;
    const mid = laser.x + laser.width / 2;
    const inside = Math.abs(prevX - mid) < laser.width / 2 + LASER_EDGE;
    if (inside && !firing) continue; // still time to walk on
    z.x = prevX;
    z.vx = 0;
    if (inside) {
      z.pose = 'crouch';
      z.squashY = 0.8;
      z.squashX = 1.12;
    }
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Acid, walls and thrown enemies
// ---------------------------------------------------------------------------

function stepAcid(pools, zombies, dt, player) {
  if (!pools.length) return;
  for (const z of zombies) {
    if (!z || z.isDead || z.isBoss || z.type === 'spitter' || z.isProjectileCombatant) continue;
    if (z._acidTick > 0) {
      z._acidTick -= dt;
      continue;
    }
    if (z.isGrounded === false || !isExposed(z) || isAttacking(z)) continue;
    const pool = pools.find((h) => Math.abs(z.x - h.x) < h.radius + 6 && Math.abs(z.y - h.y) < 20);
    if (!pool) continue;
    z._acidTick = ACID_TICK;
    audio.playAcidSizzle?.();
    particles.createHitSparks(z.x, z.y - 8, 6, '#44ee55');
    hurtByArena(z, 'acid', ARENA_SHARE.acid, 0, 0, player);
    if (!(z._acidNamed > 0)) name(z, 'SIZZLE!', '#4ade80');
    z._acidNamed = 1;
  }
}

function stopShot(p, x, y, top) {
  p.pendingRemoval = true;
  arenaCounts.blocked++;
  pencil.learn('wall');
  particles.createHitSparks(x, y, 8, p.type === 'acid' ? '#44ee55' : '#ff3355');
  particles.addComicPopup(x, top - 16, 'BLOCKED!', '#c4b5fd', '#ffffff');
  audio.createNoiseBurst?.(0.1, 0.2, 700);
}

/** Shots that end at a drawn wall or line this step. */
function stepWalls(blocks, dt) {
  if (!blocks?.length && !pencil.lines.length) return;
  for (const p of projectiles.projectiles) {
    if (!p || !p.isHostile || p.pendingRemoval || !WALL_STOPS.has(p.type)) continue;
    const r = p.radius || 9;
    const nx = p.x + p.vx * dt;
    const ny = p.y + p.vy * dt;
    if (pencil.stops(p.x, p.y, nx, ny)) {
      stopShot(p, p.x, p.y, p.y);
      continue;
    }
    for (const b of blocks || []) {
      if (b.hp <= 0) continue;
      const half = b.width / 2 + r;
      if (Math.max(p.x, nx) < b.x - half || Math.min(p.x, nx) > b.x + half) continue;
      if (Math.max(p.y, ny) < b.y - b.height - r || Math.min(p.y, ny) > b.y) continue;
      b.hp -= WALL_WEAR;
      stopShot(p, b.x + (p.vx > 0 ? -1 : 1) * b.width / 2, Math.min(b.y - 6, p.y), b.y - b.height);
      break;
    }
  }
}

/** A lunge or a flying body that meets a drawn wall. */
function meetWall(z, blocks, prevX, player) {
  if (!isStriking(z) || !blocks?.length) return;
  for (const b of blocks) {
    if (b.hp <= 0 || z.y < b.y - b.height + 8 || z.y - (z.height || 56) > b.y) continue;
    const half = b.width / 2 + (z.radius || 18);
    if (Math.max(prevX, z.x) < b.x - half || Math.min(prevX, z.x) > b.x + half) continue;
    const dir = Math.sign(z.x - prevX) || z.facing;
    if ((b.x - prevX) * dir < 0) continue; // moving away from it
    z.x = b.x - dir * (half + 2);
    stopLunge(z);
    b.hp -= WALL_WEAR * 2;
    arenaCounts.bonks++;
    audio.playPunch('heavy');
    particles.createHitSparks(z.x + dir * 16, z.y - 34, 12, '#ffffff');
    hurtByArena(z, 'wall', ARENA_SHARE.bonk, -dir, 200, player);
    if (!z.isDead) z.applyStun?.(BONK_STUN);
    name(z, 'BONK!', '#c4b5fd');
    return;
  }
}

function smashInto(p, z) {
  if (z.isDead || z.isBoss) return;
  if (z.type === 'boom_bug') {
    chain(z);
    return;
  }
  if (!z.hasShield) return;
  z.hasShield = false;
  z.shieldFlashTimer = 0.2;
  dropDoor(z);
  particles.createHitSparks(z.x, z.y - 40, 12, '#d7f7ff');
  name(z, z.type === 'doorman' ? 'DOOR SMASHED!' : 'SHIELD SMASHED!', '#7dd3fc');
}

// ---------------------------------------------------------------------------
// Bugs
// ---------------------------------------------------------------------------

function chain(bug, fuse = CHAIN_DELAY) {
  if (bug.isDead || bug._chainLeft > 0) return;
  bug._chainLeft = fuse;
  bug.windupTimer = 0;
}

function burstAmong(bug, player) {
  const bomb = bug.bombBlow === true;
  const reach = bomb ? BURST_REACH * 1.25 : BURST_REACH;
  let caught = 0;
  let chained = 0;
  for (const o of enemies || []) {
    if (!o || o === bug || o.isDead || Math.hypot(o.x - bug.x, o.y - bug.y) > reach || Math.abs((o.z || 0) - (bug.z || 0)) > reach) continue;
    if (o.type === 'boom_bug') {
      chain(o);
      chained++;
      continue;
    }
    stopLunge(o);
    hurtByArena(o, bomb ? 'bomb' : 'burst', bomb ? ARENA_SHARE.bomb : ARENA_SHARE.burst, o.x >= bug.x ? 1 : -1, 620, player);
    caught++;
  }
  arenaCounts.chains += chained;
  if (chained) particles.addComicPopup(bug.x, bug.y - 92, 'CHAIN REACTION!', '#ff9f1c', '#ffffff');
  if (bomb && caught + chained > 0) payAnswer(null, 'boom_bug', { x: bug.x, y: bug.y - 20 });
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------

/** After the stage has moved its lasers and before the projectiles move. */
export function stepWorldPlay(dt, { player, zombies, stageManager }) {
  enemies = zombies;
  stage = stageManager;
  if (!Array.isArray(zombies) || stageManager?.isObjectiveComplete || stageManager?.isTrophyRoom) return;
  stepLasers(stageManager?.laserHazards || [], zombies, player);
  stepAcid(projectiles.hazards, zombies, dt, player);
  stepWalls(projectiles.sketchBlocks, dt);
}

/** Install after installFightQuestions (installGameFeel does). */
export function installWorldPlay(ZombieClass) {
  const proto = ZombieClass?.prototype;
  if (!proto || Object.hasOwn(proto, '_worldPlay') || typeof proto.update !== 'function') return false;
  proto._worldPlay = true;

  const origUpdate = proto.update;
  proto.update = function updateInArena(dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets) {
    if (this.isBoss || this.isDead) return origUpdate.call(this, dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets);
    if (this._shoved > 0) this._shoved -= dt;
    if (this._acidNamed > 0) this._acidNamed -= dt;
    if (this._chainLeft > 0) {
      this._chainLeft -= dt;
      if (this._chainLeft <= 0) {
        withArena('burst', () => this.boomBurst(null, camera));
        if (player) player._pendingDamageCause = null;
        return undefined;
      }
    }
    const prevX = this.x;
    const res = origUpdate.call(this, dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets);
    if (this.isDead) return res;
    meetWall(this, sketchBlocks, prevX, player);
    meetWall(this, pencil.walls, prevX, player);
    pencil.meet(this, prevX, dt);
    const lasers = stage?.laserHazards;
    if (lasers?.length && !this.isDead) mindTheBeam(this, lasers, prevX);
    return res;
  };

  const origPhysics = proto.applyPhysics;
  proto.applyPhysics = function applyPhysicsOnLines(...args) {
    const prevY = this.y;
    const res = origPhysics.apply(this, args);
    if (!this.isBoss) pencil.carry(this, prevY);
    return res;
  };

  const origDamage = proto.takeDamage;
  proto.takeDamage = function takeDamageInArena(amount, dir, power = 380, crit = false, ...rest) {
    if (!this.isBoss && !this.isDead) {
      this._arenaHit = arena;
      if (arena) arenaCounts.hits++;
      else if (power >= 180) this._shoved = SHOVE_TIME;
    }
    return origDamage.call(this, amount, dir, power, crit, ...rest);
  };

  const origDie = proto.die;
  proto.die = function dieInArena(...args) {
    if (!this.isDead && !this.isBoss && (arena || this._arenaHit)) arenaCounts.kills++;
    return origDie.apply(this, args);
  };

  const origBurst = proto.boomBurst;
  proto.boomBurst = function boomBurstAmongFriends(targets, camera) {
    if (this.isDead) return undefined;
    if (arena || this.bombBlow) arenaCounts.kills++;
    const res = origBurst.call(this, targets, camera);
    burstAmong(this, combatPlayer(targets));
    return res;
  };

  const origProjectiles = projectiles.update;
  projectiles.update = function updateWithSmashes(...args) {
    const bodies = projectiles.projectiles.filter((p) => p?.type === 'thrown_zombie');
    const before = bodies.map((p) => p.hitZombies?.size || 0);
    const res = origProjectiles.apply(this, args);
    for (let i = 0; i < bodies.length; i++) {
      let n = 0;
      for (const z of bodies[i].hitZombies || []) if (++n > before[i]) smashInto(bodies[i], z);
    }
    return res;
  };
  return true;
}

function combatPlayer(targets) {
  return targets?.[0] && !targets[0].isAlly ? targets[0] : null;
}
