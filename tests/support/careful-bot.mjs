// ============================================================================
// The careful player (test-only): reads every warning a player can see and
// picks moves that keep it out of the hit.
//
// Each frame it lists the threats on screen (readThreats), then tries short
// plans: keep fighting, walk away, walk in, stand still, and each of those
// followed by a jump or a roll a little later. It simulates its own movement
// for every plan against the threats and plays the first frame of the first
// plan that comes out unhit, in a careful player's order of preference:
// fight, walk, jump, and roll last (the roll has a cooldown). A jump or roll
// goes out a moment before the last frame that still works, not at the last
// frame, so a small misjudgement does not cost a hit.
//
// What it reads is what the screen shows: the floor rings and lanes (dropXs,
// pillarXs, rollTargetX, H4C3R's bracket gap and beam height, Bowsy's landing
// ring), shots in flight, stage lasers and their firing rhythm, acid pools,
// floor lava and holes in the floor. It only reacts to a threat once it has
// been visible for a human reaction time (0.25 s). How long each wind-up
// lasts and how far each hit reaches are what a practised player learns;
// those numbers come from the bosses' code and are listed in READERS below.
//
// The module has no game imports: fight-sim.mjs hands it the lists to read.
// ============================================================================

/** The player's movement, as js/entities/player.js runs it. */
export const PLAYER_MODEL = Object.freeze({
  runSpeed: 340,
  groundAccel: 2200,
  airAccel: 1400,
  groundFriction: 1800,
  airFriction: 600,
  jumpSpeed: 580,
  gravity: 1300,
  rollSpeed: 480,
  rollTime: 0.35,
  rollIFrames: 0.4,
  rollCooldown: 0.95
});

export const PLAN_STEP = 1 / 30;
export const PLAN_HORIZON = 1.4;
export const CAREFUL_REACTION = 0.25; // s a threat must be visible before the bot acts on it (the fight sim's REACTION_TIME)
const EVADE_SLACK = 0.1;              // jump or roll this long before the last moment that works
const MAX_DELAY_FRAMES = 21;          // plans may wait up to 0.7 s before evading
// Caution added to every reach, clearance height and hit time. The bot first
// looks for a plan that clears everything with room to spare; when none does,
// it looks again against the exact hit boxes before taking a hit.
const CAREFUL_MARGINS = Object.freeze({ x: 14, h: 10, t: 0.05 });
const EXACT_MARGINS = Object.freeze({ x: 0, h: 0, t: PLAN_STEP * 0.5 });
let margin = CAREFUL_MARGINS;
const BODY_CENTER = 30;               // the player's body centre above the feet
const WALL_X = 1000;
const SWING_LUNGE = 250;              // px/s a swing pushes the player forward
const AIM_SLOP = 60;                  // px: closer than this to an aimed shot's origin, it may go either way
const EDGE_KEY = Object.freeze({ edge: true }); // one key for the island edge, frame after frame

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (p) => p * p * (3 - 2 * p);
const cosEase = (p) => 0.5 - 0.5 * Math.cos(p * Math.PI);
const linear = (p) => p;
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

// ---------------------------------------------------------------------------
// Threats. A threat hits a player standing at x with feet h px above the
// ground at time t (s from now), for t0 <= t <= t1, unless invulnerable.
// Holes and the island edge (ground: true) take a player who rolls into them
// all the same. hit(t, x, h, xAt) also gets xAt(t'), where the plan has the
// player at an earlier time, for shots aimed at the player when they fire.
// ---------------------------------------------------------------------------

/** A zone that strikes once at time t: rings on the floor, a lasso, a stomp. */
function strikeAt(out, key, label, t, damage, hit) {
  out.push({ key, label, t0: t, t1: t, damage, hit });
}

function ringsHit(xs, reach, hMax) {
  const centers = Array.from(xs || [], Number).filter(Number.isFinite);
  return (t, x, h) => h < hMax + margin.h && centers.some((bx) => Math.abs(x - bx) < reach + margin.x);
}

/**
 * A ground attack telegraphed during `windup` that lands while `active` runs,
 * when the active timer drops to `resolveAt` (activeDur long in all).
 */
function landingTime(z, windup, active, activeDur, resolveAt, resolvedFlag) {
  if (z.state === windup) return z.stateTimer + activeDur - resolveAt;
  if (z.state === active && !z[resolvedFlag]) return Math.max(0, z.stateTimer - resolveAt);
  return null;
}

function drop(out, z, label, { windup, active, activeDur, resolveAt, xs, reach, hMax, damage, flag = 'dropResolved' }) {
  const t = landingTime(z, windup, active, activeDur, resolveAt, flag);
  if (t === null) return false;
  strikeAt(out, z, label, t, damage, ringsHit(xs, reach, hMax));
  return true;
}

/** A zone around a point that hits at one instant (or a short window). */
function zoneAt(out, z, label, t, cx, reach, hMax, damage, t1 = null) {
  const hit = (tt, x, h) => h < hMax + margin.h && Math.abs(x - cx) < reach + margin.x;
  if (t1 === null) strikeAt(out, z, label, t, damage, hit);
  else out.push({ key: z, label, t0: t, t1, damage, hit });
}

/**
 * A body sweeping along a telegraphed lane (charge, swoop, dash). During the
 * wind-up it starts from where it stands; once moving it runs from
 * z[startKey] to z[endKey] over the active state's duration.
 */
function lane(out, z, label, { windup, active, dur, ease, reach, hMax, damage, startKey = 'rollStartX', endKey = 'rollTargetX', hitFlag = 'attackHit' }) {
  let offset;
  let start;
  let d;
  if (z.state === windup) {
    offset = z.stateTimer;
    start = z.x;
    d = dur;
  } else if (z.state === active && !z[hitFlag]) {
    d = z.stateDuration || dur;
    offset = -(d - z.stateTimer);
    start = Number.isFinite(z[startKey]) ? z[startKey] : z.x;
  } else {
    return false;
  }
  const end = Number.isFinite(z[endKey]) ? z[endKey] : z.x;
  const posAt = (t) => start + (end - start) * ease(clamp01((t - offset) / d));
  out.push({
    key: z,
    label,
    t0: Math.max(0, offset),
    t1: offset + d + PLAN_STEP, // the frame its timer runs out still hits
    damage,
    hit: (t, x, h) => {
      if (h >= hMax + margin.h) return false;
      // Swept over the frame: a fast dash covers hundreds of px between frames.
      const a = posAt(t - PLAN_STEP);
      const b = posAt(t);
      const nearest = Math.max(Math.min(a, b), Math.min(Math.max(a, b), x));
      return Math.abs(x - nearest) < reach + margin.x;
    }
  });
  return true;
}

/**
 * Something flying: sampled every PLAN_STEP from `delay` on, with gravity and
 * optional floor bounces, hitting the player's body centre within `radius`.
 * With aimFrom, x and vx describe the shot fired to the right from aimFrom; it
 * turns to face wherever the player is at `delay`.
 */
function flight(out, key, label, ctx, { x, y, vx = 0, vy = 0, gravity = 0, radius, delay = 0, life = PLAN_HORIZON, bounce = null, land = false, centerY = BODY_CENTER, damage, aimFrom = null }) {
  if (![x, y, vx, vy].every(Number.isFinite) || !(radius > 0)) return;
  const n = Math.ceil(PLAN_HORIZON / PLAN_STEP) + 2;
  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  let px = x;
  let py = y;
  let pvx = vx;
  let pvy = vy;
  let bounces = bounce ? bounce.count : 0;
  const first = Math.max(0, Math.round(delay / PLAN_STEP));
  for (let i = 0; i < n; i++) {
    xs[i] = px;
    ys[i] = py;
    if (i < first) continue;
    pvy += gravity * PLAN_STEP;
    px += pvx * PLAN_STEP;
    py += pvy * PLAN_STEP;
    if (bounce && py >= bounce.floorY && pvy > 0) {
      if (bounces > 0) {
        py = bounce.floorY;
        pvy = bounce.vy;
        bounces--;
      }
    } else if (land && py >= ctx.groundY && pvy > 0) {
      py = ctx.groundY;
      pvy = 0;
    }
  }
  const reach = radius + 20 + margin.x * 0.6;
  out.push({
    key,
    label,
    t0: first * PLAN_STEP,
    t1: Math.min(PLAN_HORIZON, delay + life),
    damage,
    hit: (t, px2, h, xAt) => {
      const i = Math.min(n - 1, Math.round(t / PLAN_STEP));
      if (i < first) return false;
      // Aimed shots are described facing right; they turn toward the player when fired.
      const dy = (ctx.groundY - h - centerY) - ys[i];
      const hitsFrom = (sx) => (px2 - sx) * (px2 - sx) + dy * dy < reach * reach;
      if (aimFrom === null) return hitsFrom(xs[i]);
      const aim = xAt(delay) - aimFrom;
      const right = hitsFrom(xs[i]);
      const left = hitsFrom(2 * aimFrom - xs[i]);
      if (Math.abs(aim) < AIM_SLOP) return right || left;
      return aim >= 0 ? right : left;
    }
  });
}

/** A horizontal beam from originX in the facing direction, at height beamY (world y). */
function beam(out, key, label, ctx, { originX, facing, beamY, halfWidth, t0, t1, behind = 0, range = 4000, damage }) {
  out.push({
    key,
    label,
    t0,
    t1,
    damage,
    hit: (t, x, h) => {
      const rel = (x - originX) * facing;
      if (rel < -behind - margin.x || rel > range + margin.x) return false;
      return Math.abs((ctx.groundY - h - BODY_CENTER) - beamY) < halfWidth + margin.h;
    }
  });
}

// ---------------------------------------------------------------------------
// One reader per boss. Each returns true when it described the boss's current
// move; otherwise the generic melee reader below covers any tell it shows.
// ---------------------------------------------------------------------------
const READERS = {
  ender_dragon(z, out) {
    const p2 = z.phase === 2;
    return drop(out, z, 'breath', { windup: 'breath_windup', active: 'breath_active', activeDur: 0.42, resolveAt: 0.18, xs: z.dropXs, reach: 92, hMax: 75, damage: p2 ? 26 : 20 })
      || lane(out, z, 'swoop', { windup: 'swoop_windup', active: 'swoop_active', dur: p2 ? 0.48 : 0.58, ease: cosEase, reach: (z.radius || 40) + 38, hMax: 95, damage: p2 ? 28 : 22, startKey: '_swoopStartX', endKey: z.state === 'swoop_active' ? '_swoopEndX' : 'rollTargetX' });
  },

  warden_boss(z, out, ctx) {
    const p2 = z.phase === 2;
    if (drop(out, z, 'slam', { windup: 'slam_windup', active: 'slam_active', activeDur: 0.4, resolveAt: 0.22, xs: z.dropXs, reach: 96, hMax: 82, damage: p2 ? 30 : 24 })) return true;
    if (lane(out, z, 'charge', { windup: 'charge_windup', active: 'charge_active', dur: p2 ? 0.44 : 0.54, ease: smooth, reach: (z.radius || 40) + 38, hMax: 95, damage: p2 ? 32 : 26 })) return true;
    const t = landingTime(z, 'sonic_windup', 'sonic_active', 0.46, 0.28, 'sonicResolved');
    if (t === null) return false;
    const facing = z.facing || 1;
    strikeAt(out, z, 'sonic', t, p2 ? 34 : 28, (tt, x, h) => {
      const rel = (x - z.x) * facing;
      return rel >= -25 - margin.x && rel <= 760 + margin.x && h < 175 + margin.h;
    });
    return true;
  },

  creaking_boss(z, out) {
    const p2 = z.phase === 2;
    if (drop(out, z, 'roots', { windup: 'roots_windup', active: 'roots_active', activeDur: 0.4, resolveAt: 0.22, xs: z.dropXs, reach: 96, hMax: 82, damage: p2 ? 30 : 24 })) return true;
    if (lane(out, z, 'blink', { windup: 'blink_windup', active: 'blink_active', dur: p2 ? 0.34 : 0.42, ease: smooth, reach: (z.radius || 40) + 42, hMax: 95, damage: p2 ? 32 : 26 })) return true;
    const t = landingTime(z, 'surge_windup', 'surge_active', 0.44, 0.26, 'surgeResolved');
    if (t === null) return false;
    zoneAt(out, z, 'surge', t, z.x, 145, 95, p2 ? 31 : 25);
    return true;
  },

  mutated_enderman(z, out) {
    const p2 = z.phase === 2;
    if (drop(out, z, 'chunks', { windup: 'chunk_windup', active: 'chunk_slam', activeDur: 0.42, resolveAt: 0.24, xs: z.dropXs, reach: 96, hMax: 88, damage: p2 ? 30 : 24 })) return true;
    const reach = (z.radius || 40) + 76;
    if (z.state === 'blink_windup') {
      zoneAt(out, z, 'blink', z.stateTimer, z.rollTargetX, reach, 110, p2 ? 31 : 25, z.stateTimer + (p2 ? 0.32 : 0.38));
      return true;
    }
    if (z.state === 'blink_swipe' && !z.attackHit) {
      zoneAt(out, z, 'blink', 0, z.x, reach, 110, p2 ? 31 : 25, z.stateTimer);
      return true;
    }
    const t = landingTime(z, 'scream_windup', 'scream_attack', 0.46, 0.28, 'screamResolved');
    if (t === null) return false;
    zoneAt(out, z, 'scream', t, z.x, 220, 120, p2 ? 33 : 26);
    return true;
  },

  herobrine_boss(z, out, ctx) {
    const p2 = z.phase === 2;
    if (drop(out, z, 'pillars', { windup: 'pillars_windup', active: 'pillars_active', activeDur: 0.4, resolveAt: 0.22, xs: z.pillarXs, reach: 68, hMax: Infinity, damage: p2 ? 25 : 19, flag: 'pillarsResolved' })) return true;
    let arrive;
    let fromX;
    let facing;
    if (z.state === 'blink_windup' && Number.isFinite(z.blinkTargetX)) {
      arrive = z.stateTimer;
      fromX = z.blinkTargetX;
      facing = ctx.playerX >= fromX ? 1 : -1;
    } else if (z.state === 'blink_strike' && !z.attackHit) {
      arrive = -(0.34 - z.stateTimer);
      fromX = z.x - (z.facing || 1) * 260 * (0.34 - z.stateTimer);
      facing = z.facing || 1;
    }
    if (arrive !== undefined) {
      out.push({
        key: z,
        label: 'blink',
        t0: arrive + 0.12,
        t1: arrive + 0.34,
        damage: p2 ? 26 : 20,
        hit: (t, x, h) => h < 90 + margin.h && Math.abs(x - (fromX + facing * 260 * Math.max(0, t - arrive))) < 115 + margin.x
      });
      return true;
    }
    if (z.state === 'bolts_cast' && !z.attackHit) {
      // The darts leave his hand when the cast timer reaches 0.22 s.
      const facing2 = z.facing || 1;
      const count = p2 ? 4 : 3;
      for (let i = 0; i < count; i++) {
        flight(out, z, `bolt${i}`, ctx, {
          x: z.x + facing2 * 26, y: z.y - 54, vx: facing2 * (410 + i * 35), vy: (i - (count - 1) * 0.5) * 85 - 35,
          radius: 8, delay: Math.max(0, z.stateTimer - 0.22), damage: p2 ? 18 : 14
        });
      }
      return true;
    }
    return false;
  },

  victim_boss(z, out, ctx) {
    const p2 = z.phase === 2;
    if (z.state === 'clone_cast' && !z.attackHit) {
      const count = p2 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const spawnX = Math.max(-910, Math.min(910, z.x + side * (75 + i * 55)));
        // Each clone runs at wherever the player is when it appears.
        cloneRun(out, z, `clone${i}`, spawnX, p2 ? 420 : 340, Math.max(0, z.stateTimer - 0.25), 2.2, true);
      }
      return true;
    }
    if (z.state === 'lasso_windup') {
      zoneAt(out, z, 'lasso', z.stateTimer, z.lassoTargetX, 82, 95, p2 ? 22 : 16);
      return true;
    }
    if (z.state === 'box_crush_windup') {
      zoneAt(out, z, 'box', z.stateTimer + 0.42 * 0.65, z.x, 165, 95, p2 ? 28 : 22, z.stateTimer + 0.42);
      return true;
    }
    if (z.state === 'box_crush_active' && !z.attackHit) {
      zoneAt(out, z, 'box', Math.max(0, z.stateTimer - 0.42 * 0.35), z.x, 165, 95, p2 ? 28 : 22, z.stateTimer);
      return true;
    }
    return false;
  },

  h4c3r(z, out, ctx) {
    const p2 = z.phase === 2;
    // The dash hits within 78 px of body-centre height: jumping 82 px clears it.
    if (z.state === 'packet_telegraph' || (z.state === 'packet_dash' && !z.attackHit)) {
      return lane(out, z, 'packet', { windup: 'packet_telegraph', active: 'packet_dash', dur: p2 ? 0.23 : 0.28, ease: smooth, reach: 72, hMax: 82, damage: p2 ? 25 : 21, startKey: 'dashStartX', endKey: 'dashTargetX' });
    }
    if (z.state === 'bracket_telegraph' || (z.state === 'bracket_wall' && !z.attackHit)) {
      const t = z.state === 'bracket_telegraph' ? z.stateTimer : 0;
      strikeAt(out, z, 'bracket', t, p2 ? 29 : 24, (tt, x) => Math.abs(x - z.safeGapX) > z.safeGapHalf - margin.x);
      return true;
    }
    if (z.state === 'terminal_telegraph' || (z.state === 'terminal_beam' && !z.attackHit)) {
      const t0 = z.state === 'terminal_telegraph' ? z.stateTimer : 0;
      const t1 = z.state === 'terminal_telegraph' ? z.stateTimer + 0.32 : z.stateTimer;
      beam(out, z, 'terminal', ctx, { originX: z.x, facing: z.facing || 1, beamY: z.beamY, halfWidth: 38, t0, t1, behind: 24, damage: 32 });
      return true;
    }
    return false;
  },

  bowsy_mario(z, out, ctx) {
    const p2 = z.phase === 2;
    if (z.state === 'fire_windup' || z.state === 'fire_attack') {
      // "SPICY FIREBALLS!!": 3 (4 in phase 2) bouncing fireballs 0.14 s (0.12 s) apart, each aimed when fired.
      const total = p2 ? 4 : 3;
      const fired = z.state === 'fire_attack' ? (z.fireballsShot || 0) : 0;
      const next = z.state === 'fire_windup' ? z.stateTimer : Math.max(0, z.fireTimer || 0);
      const gap = p2 ? 0.12 : 0.14;
      for (let i = fired; i < total; i++) {
        const speed = (p2 ? 430 : 370) * ((i % 2 === 0 ? 1 : 0.84) + i * 0.08);
        flight(out, z, `fireball${i}`, ctx, {
          x: z.x + 38, y: z.y - 96, vx: speed, vy: -90 - (i % 2) * 90, gravity: 1280, radius: 19, aimFrom: z.x,
          delay: next + (i - fired) * gap, centerY: 34, damage: p2 ? 21 : 17,
          bounce: { floorY: ctx.groundY - 19 * 0.65, vy: -(410 + (i % 2) * 65), count: 4 }
        });
      }
      return true;
    }
    let t = null;
    if (z.state === 'stomp_windup') t = z.stateTimer + (p2 ? 0.54 : 0.62);
    else if (z.state === 'stomp_leap' && !z.stompResolved) t = z.stateTimer;
    if (t === null) return false;
    zoneAt(out, z, 'stomp', t, z.leapTargetX, 132, 88, p2 ? 34 : 28);
    return true;
  },

  lucky_orb(z, out) {
    const p2 = z.phase === 2;
    if (drop(out, z, 'drops', { windup: 'drop_windup', active: 'drop_active', activeDur: 0.38, resolveAt: 0.09, xs: z.dropXs, reach: 78, hMax: 72, damage: p2 ? 25 : 21 })) return true;
    let offset;
    let start;
    let d;
    if (z.state === 'roll_windup') {
      offset = z.stateTimer;
      start = z.x;
      d = p2 ? 0.42 : 0.52;
    } else if (z.state === 'roll_active' && !z.attackHit) {
      d = z.stateDuration;
      offset = -(d - z.stateTimer);
      start = z.rollStartX;
    } else {
      return false;
    }
    const span = z.rollTargetX - start;
    const reach = (z.radius || 40) + 32;
    for (let k = 1; k <= 3; k++) {
      const t = offset + d * k / 3;
      if (t < -CAREFUL_MARGINS.t) continue;
      zoneAt(out, z, `hop${k}`, t, start + span * k / 3, reach, 74, p2 ? 27 : 23);
    }
    return true;
  },

  dark_lord(z, out, ctx) {
    if (z.state === 'meteor_windup' || z.state === 'meteor_rise' || z.state === 'meteor_slam') {
      let t;
      if (z.state === 'meteor_windup') t = z.stateTimer + 0.5 + 550 / 1200;
      else if (z.state === 'meteor_rise') t = z.stateTimer + 550 / 1200;
      else t = Math.max(0, (ctx.groundY - z.y) / Math.max(1, z.vy || 1200));
      const tx = z.state === 'meteor_slam' ? z.x : z.meteorTargetX;
      out.push({
        key: z, label: 'meteor', t0: t - 0.1, t1: t + 0.1, damage: 32,
        hit: (tt, x, h) => Math.hypot(x - tx, h) < 200 + margin.x
      });
      return true;
    }
    if (z.state === 'doom_laser' && !z.doomLaserFired) {
      const fire = Math.max(0, z.stateTimer - 1.3);
      beam(out, z, 'doom_laser', ctx, { originX: z.x + (z.facing || 1) * 20, facing: z.facing || 1, beamY: z.y - 20, halfWidth: 47, t0: fire, t1: fire + 1.2, damage: 35 });
      return true;
    }
    if (z.state === 'energy_windup' || z.state === 'energy_waves') {
      const facing = z.facing || 1;
      const next = z.state === 'energy_windup' ? z.stateTimer + 0.1 : z.stateTimer;
      const left = z.state === 'energy_windup' ? 3 : Math.max(0, 3 - (z.comboStep || 0));
      for (let i = 0; i < left; i++) {
        flight(out, z, `wave${i}`, ctx, { x: z.x + facing * 30, y: z.y - 35, vx: facing * 700, radius: 24, delay: next + i * 0.22, damage: 24 });
      }
      return true;
    }
    return false;
  },

  king_orange(z, out, ctx) {
    const facing = z.facing || 1;
    if (z.state === 'gold_windup' || (z.state === 'gold_dash' && !z.attackHit)) {
      // A 0.24 s dash at 610 px/s; it reaches 64 px either side of chest height.
      const offset = z.state === 'gold_windup' ? z.stateTimer : -(0.24 - z.stateTimer);
      const startX = z.state === 'gold_windup' ? z.x : z.x - facing * 610 * (0.24 - z.stateTimer);
      out.push({
        key: z, label: 'gold_dash', t0: Math.max(0, offset), t1: offset + 0.24, damage: 15,
        hit: (t, x, h) => h < 72 + margin.h && Math.abs(x - (startX + facing * 610 * clamp01((t - offset) / 0.24) * 0.24)) < 82 + margin.x
      });
      return true;
    }
    if (z.state === 'slam_windup') {
      zoneAt(out, z, 'slam', z.stateTimer, z.x + facing * 58, 155, 62, 20);
      return true;
    }
    if (z.state === 'command_windup' || (z.state === 'command_active' && !z.attackHit)) {
      const t0 = z.state === 'command_windup' ? z.stateTimer : 0;
      const t1 = z.state === 'command_windup' ? z.stateTimer + 0.34 : z.stateTimer;
      const xs = (z.commandXs || []).slice();
      out.push({ key: z, label: 'command', t0, t1, damage: 17, hit: (t, x) => xs.some((cx) => Math.abs(x - cx) < 42 + margin.x) });
      return true;
    }
    if (z.state === 'singularity_windup' || z.state === 'singularity') {
      const t0 = z.state === 'singularity_windup' ? z.stateTimer : 0;
      const t1 = z.state === 'singularity_windup' ? z.stateTimer + 1.8 : z.stateTimer;
      out.push({ key: z, label: 'singularity', t0, t1, damage: 8, hit: (t, x) => Math.abs(x - z.x) < 82 + margin.x * 2 });
      return true;
    }
    if (z.state !== 'volley_windup' && z.state !== 'volley') return false;
    // "HIGH. LOW.": the blocks alternate low (jump) and high (stay down), 0.22 s apart.
    const total = z.phase === 1 ? 2 : 3;
    const fired = z.state === 'volley' ? total - (z.volleyShots || 0) : 0;
    const next = z.state === 'volley_windup' ? z.stateTimer : Math.max(0, z.volleyTimer || 0);
    for (let n = fired; n < total; n++) {
      const high = n % 2 === 1;
      flight(out, z, `block${n}`, ctx, {
        x: z.x + 42, y: ctx.groundY - (high ? 98 : 34), vx: high ? 520 : 470, aimFrom: z.x,
        radius: high ? 18 : 21, delay: next + (n - fired) * 0.22, damage: high ? 12 : 14
      });
    }
    return true;
  }
};

function mercenary(z, out) {
  const primal = z.type === 'mercenary_primal';
  if (z.state === 'lunge_windup' || (z.state === 'lunge_active' && !z.attackHit)) {
    return lane(out, z, 'lunge', { windup: 'lunge_windup', active: 'lunge_active', dur: 0.36, ease: linear, reach: 58, hMax: primal ? Infinity : 75, damage: primal ? 26 : 22, startKey: 'leapStartX', endKey: 'leapTargetX' });
  }
  if (z.type === 'mercenary_hazard' && z.state === 'ranged_windup') {
    zoneAt(out, z, 'caution', z.stateTimer, z.rollTargetX, 76, 70, 22);
    return true;
  }
  return false;
}
for (const t of ['mercenary_agent', 'mercenary_primal', 'mercenary_ballista', 'mercenary_hazard']) READERS[t] = mercenary;

/** A Victim clone running along the floor; `aimed` ones pick their direction (speed vx) when they spawn. */
function cloneRun(out, key, label, x0, vx, delay, life, aimed = false) {
  out.push({
    key,
    label,
    t0: delay,
    t1: delay + life + PLAN_STEP, // it still hits on the frame its life runs out
    damage: 14,
    hit: (t, x, h, xAt) => {
      if (h >= 64 + margin.h) return false;
      const run = Math.max(0, t - delay);
      const hitsGoing = (dir) => Math.abs(x - Math.max(-950, Math.min(950, x0 + dir * Math.abs(vx) * run))) < 42 + margin.x;
      if (!aimed) return Math.abs(x - Math.max(-950, Math.min(950, x0 + vx * run))) < 42 + margin.x;
      const aim = xAt(delay) - x0;
      // Too close to call which way it will run: either way counts.
      if (Math.abs(aim) < AIM_SLOP) return hitsGoing(1) || hitsGoing(-1);
      return hitsGoing(aim >= 0 ? 1 : -1);
    }
  });
}

/**
 * The heavy actions of js/entities/zombies.js (Titan, Creeper Lord, Giant Cat,
 * brutes, boom bugs): a wind-up, then one strike, a leap or a dash.
 */
const HEAVY_RADIUS = { titan_smash: 220, creeper_blast: 225, brute_slam: 150, boom_burst: 125 };
const LEAP_GRAVITY = 950;
function heavyAction(z, out, ctx) {
  const phase = z.actionPhase;
  if (phase !== 'windup' && phase !== 'leap' && phase !== 'dash') return false;
  const kind = z.actionKind;
  const damage = z.damage || 20;
  const circle = (t, cx, r, slack = 0) => out.push({
    key: z, label: kind, t0: t - slack, t1: t + slack, damage,
    // Heights are from the enemy's own feet: it may be standing on a platform.
    hit: (tt, x, h) => Math.hypot(x - cx, h - (z.isBoss ? 0 : ctx.groundY - z.y)) < r + margin.x
  });
  const dash = (offset) => {
    // The pounce only hits a player standing on the ground.
    const speed = z.bossPhase === 2 ? 1120 : 960;
    const from = z.x;
    const to = Number.isFinite(z.leapTargetX) ? z.leapTargetX : z.x;
    const dur = Math.max(0.08, Math.abs(to - from) / speed);
    const reach = (z.radius || 40) + 18;
    out.push({
      key: z, label: kind, t0: Math.max(0, offset), t1: offset + dur, damage,
      hit: (t, x, h) => h < 1 && Math.abs(x - (from + (to - from) * clamp01((t - offset) / dur))) < reach + margin.x
    });
  };
  if (phase === 'windup') {
    const t = z.actionTimer;
    // A lit boom bug runs in while its fuse burns (fight_questions.js).
    if (kind === 'boom_burst') circle(t, z.x + (z.facing || 1) * (z.speed || 0) * 1.5 * t, HEAVY_RADIUS[kind]);
    else if (HEAVY_RADIUS[kind]) circle(t, z.x, HEAVY_RADIUS[kind]);
    else if (kind === 'cat_swipe') {
      const f = z.facing || 1;
      strikeAt(out, z, kind, t, damage, (tt, x, h) => {
        const dx = (x - z.x) * f;
        return dx > -25 - margin.x && dx < 185 + margin.x && h < 120 + margin.h;
      });
    } else if (kind === 'titan_leap' || kind === 'creeper_leap') {
      const vy0 = kind === 'creeper_leap' ? 560 : 620;
      circle(t + (2 * vy0) / LEAP_GRAVITY, z.leapTargetX, kind === 'creeper_leap' ? 175 : 180, 0.15);
    } else if (kind === 'cat_pounce') dash(t);
    else return false;
    return true;
  }
  if (phase === 'leap') {
    const vy = z.vy || 0;
    const drop = Math.max(0, ctx.groundY - z.y);
    const t = (vy + Math.sqrt(vy * vy + 2 * LEAP_GRAVITY * drop)) / LEAP_GRAVITY;
    circle(t, z.leapTargetX, kind === 'creeper_leap' ? 175 : 180, 0.15);
    return true;
  }
  dash(0);
  return true;
}

/**
 * The lunges of ordinary enemies: a crouch, then a dash along the way they face
 * (LUNGES in fight_questions.js; the crawler's dash and the runner's leap in game_feel.js).
 */
const LUNGE_SHAPES = {
  walker: { speed: 700, time: 0.32, reach: 52, h: 60 }, shieldbearer: { speed: 680, time: 0.32, reach: 52, h: 60 },
  brute: { speed: 720, time: 0.32, reach: 52, h: 60 }, warden: { speed: 720, time: 0.32, reach: 52, h: 60 },
  crawler: { gait: 2.65, time: 0.36, reach: 39, h: 39 }, runner: { gait: 1.7, time: 0.7, reach: 54, h: 90 },
  stalker: { gait: 1.7, time: 0.7, reach: 54, h: 90 }, smudge: { speed: 620, time: 0.32, reach: 52, h: 60 }
};
function lunge(z, out, ctx) {
  const shape = z._lunge ? { speed: z._lunge.speed, time: 0.32, reach: 52, h: 60 } : LUNGE_SHAPES[z.type];
  if (!shape) return false;
  const tell = z.lungeTell || z._lungeTell;
  const left = z.lungeTimer > 0 ? z.lungeTimer : (z.crawlerDashTimer > 0 ? z.crawlerDashTimer : (z.leapActive ? 0.5 : 0));
  if (!tell && !(left > 0)) return false;
  const start = tell ? z.windupTimer : 0;
  const time = tell ? shape.time : left;
  const v = (z.facing || 1) * (shape.speed || z.speed * (z.gaitScale || 1) * shape.gait);
  out.push({
    key: z, label: 'lunge', t0: start, t1: start + time + PLAN_STEP, damage: z.damage || 15,
    hit: (t, x, h) => {
      if (Math.abs(h - (ctx.groundY - z.y)) >= shape.h + margin.h) return false;
      const a = z.x + v * Math.max(0, Math.min(time, t - start - PLAN_STEP));
      const b = z.x + v * Math.max(0, Math.min(time, t - start));
      const nearest = Math.max(Math.min(a, b), Math.min(Math.max(a, b), x));
      return Math.abs(x - nearest) < shape.reach + margin.x;
    }
  });
  return true;
}

/** Any other enemy showing a tell: keep out of its reach until the strike is over. */
function genericTell(z, out, ctx) {
  const left = ctx.windupLeft(z);
  const start = left === null ? 0 : left;
  const halfWidth = (Number(z.width) || (Number(z.radius) || 30) * 2) * 0.5;
  const reach = Math.max(110, halfWidth + 80);
  out.push({
    key: z,
    label: 'tell',
    t0: start,
    t1: start + 0.4,
    damage: 15,
    hit: (t, x, h) => h < 100 + margin.h && Math.abs(x - z.x) < reach
  });
}

/**
 * Every threat on screen right now.
 * @param {object} ctx  { groundY, playerX, zombies, shots, bowsyShots, pools, lasers,
 *   holes, lava, inLava(hazard, x, h), openEdgeHalfX, hasTell(z), windupLeft(z) }
 */
export function readThreats(ctx) {
  const out = [];
  for (const z of ctx.zombies) {
    if (!z || z.isDead || z.isFriendly || z.isCured) continue;
    if (Array.isArray(z.clones)) {
      for (const c of z.clones) {
        if (c && c.life > 0 && !c.hasHit) cloneRun(out, c, 'clone', c.x, c.vx || 0, 0, c.life);
      }
    }
    const reader = READERS[z.type];
    const described = (reader ? reader(z, out, ctx) : false) || heavyAction(z, out, ctx) || lunge(z, out, ctx);
    if (!described && z.type !== 'virabot' && ctx.hasTell(z)) genericTell(z, out, ctx);
  }
  for (const p of ctx.shots) {
    if (!p || p.pendingRemoval || p.isDead) continue;
    if (p.type === 'doom_laser') {
      if (p.hitPlayer) continue;
      beam(out, p, 'doom_laser', ctx, { originX: p.x, facing: p.facing || 1, beamY: p.y, halfWidth: (p.beamWidth || 32) + 15, t0: 0, t1: Math.max(0, p.life || 0), range: 1800, damage: p.damage || 35 });
      continue;
    }
    if (p.isLanded) continue;
    flight(out, p, p.type || 'shot', ctx, {
      x: p.x, y: p.y, vx: p.vx || 0, vy: p.vy || 0, gravity: p.gravity || 0, radius: p.radius || 10,
      life: Math.max(0, p.life ?? PLAN_HORIZON), land: p.type === 'virabot', centerY: BODY_CENTER, damage: p.damage || 15
    });
  }
  for (const p of ctx.bowsyShots) {
    if (!p || p.dead || p.isDead) continue;
    flight(out, p, p.kind || 'bowsy_shot', ctx, {
      x: p.x, y: p.y, vx: p.vx || 0, vy: p.vy || 0, gravity: p.gravity || 0, radius: p.radius || 20,
      delay: p.delay || 0, life: Math.max(0, p.life ?? PLAN_HORIZON), centerY: 34, damage: p.damage || 17,
      bounce: p.bouncesLeft > 0 ? { floorY: ctx.groundY - (p.radius || 20) * 0.65, vy: p.bounceVy || -440, count: p.bouncesLeft } : null
    });
  }
  for (const pool of ctx.pools) {
    if (!pool || !(pool.duration > 0)) continue;
    out.push({
      key: pool, label: 'acid_pool', t0: 0, t1: pool.duration, damage: pool.damage || 8,
      hit: (t, x, h) => h < 20 && Math.abs(x - pool.x) < (pool.radius || 35) + margin.x * 0.5
    });
  }
  for (const laser of ctx.lasers) {
    // Stage lasers fire on a fixed cycle from emitters that are always on
    // screen, and charge up for half a second first: a practised player knows
    // when the next one fires, so every firing inside the horizon counts.
    const cycle = laser.cycleDuration;
    const active = laser.activeDuration;
    if (!(cycle > 0) || !(active > 0)) continue;
    const windows = [];
    if (laser.timer < active) windows.push([0, active - laser.timer]);
    for (let next = cycle - laser.timer; next < PLAN_HORIZON; next += cycle) windows.push([next, next + active]);
    for (const [t0, t1] of windows) {
      out.push({
        key: laser, label: 'laser', t0, t1: t1 + PLAN_STEP, damage: laser.damage || 20,
        hit: (t, x, h) => {
          if (x < laser.x - 20 - margin.x || x > laser.x + laser.width + 20 + margin.x) return false;
          const feet = ctx.groundY - h;
          return Math.abs(feet - BODY_CENTER - laser.y) < 25 + margin.h || (laser.y >= -105 && feet >= laser.y - 20 - margin.h && feet <= 5);
        }
      });
    }
  }
  for (const hazard of ctx.lava || []) {
    // Floor lava burns while touched (a roll's i-frames keep it off).
    out.push({
      key: hazard, label: 'lava', t0: 0, t1: PLAN_HORIZON, damage: hazard.damage || 20,
      hit: (t, x, h) => ctx.inLava(hazard, x - margin.x, h) || ctx.inLava(hazard, x + margin.x, h)
    });
  }
  for (const s of ctx.drops || []) {
    // What the arena drops in a boss's second act: marked on the floor, and it lands once.
    if (s.landed) continue;
    out.push({
      key: s, label: 'drop', t0: Math.max(0, s.t - PLAN_STEP), t1: s.t + PLAN_STEP, damage: 14,
      hit: (t, x) => Math.abs(x - s.x) < ctx.dropRadius + margin.x
    });
  }
  for (const z of ctx.zones || []) {
    // Floor marked by the stage's rule: a warning, then it bites whoever stands in it.
    if (z.hitPlayer) continue;
    out.push({
      key: z, label: 'zone', t0: Math.max(0, z.warn - PLAN_STEP), t1: Math.max(0, z.warn) + z.hold + PLAN_STEP, damage: z.damage,
      hit: (t, x, h) => h < 26 + margin.h && Math.abs(x - z.x) < z.half + margin.x
    });
  }
  if (ctx.eraser) {
    const { x: from, dir, key } = ctx.eraser;
    out.push({ key, label: 'eraser', t0: 0, t1: PLAN_HORIZON, damage: 10, hit: (t, x) => (Math.min(420, from * dir + 124 * t) - x * dir) > -30 });
  }
  for (const hole of ctx.holes) {
    out.push({
      key: hole, label: 'hole', t0: 0, t1: PLAN_HORIZON, damage: 30, ground: true,
      hit: (t, x, h) => h < 2 && x > hole.minX + 12 - margin.x && x < hole.maxX - 12 + margin.x
    });
  }
  if (ctx.openEdgeHalfX) {
    const edge = ctx.openEdgeHalfX;
    out.push({ key: EDGE_KEY, label: 'edge', t0: 0, t1: PLAN_HORIZON, damage: 30, ground: true, hit: (t, x, h) => h < 2 && Math.abs(x) > edge - margin.x });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Planning.
// ---------------------------------------------------------------------------

/** The bot's view of the player, from the live Player. */
export function playerState(player, groundY) {
  return {
    x: player.x,
    vx: player.vx || 0,
    h: Math.max(0, groundY - player.y),
    vy: -(player.vy || 0),
    grounded: Boolean(player.isGrounded),
    rollT: player.isRolling ? Math.max(0, player.rollTimer || 0) : 0,
    inv: Math.max(0, player.iFrames || 0),
    rollCd: Math.max(0, player.rollCooldown || 0),
    facing: player.facing || 1
  };
}

/** Solid platforms as the model needs them: x extent and top height above the ground. */
export function platformsFrom(list, groundY) {
  const out = [];
  for (const b of list || []) {
    if (!b || !Number.isFinite(b.x) || !Number.isFinite(b.y)) continue;
    const halfW = (b.width || 60) / 2;
    const top = groundY - (b.y - (b.height || 60));
    if (top > 0) out.push({ left: b.x - halfW, right: b.x + halfW, top });
  }
  return out;
}

/**
 * Runs one plan from `start` and returns the damage it would take (0 = safe).
 * plan = { move(t, x) -> -1|0|1, evade: null | { kind: 'roll'|'jump', at: s, dir: -1|0|1 } }
 * With stopAtHit the run ends at the first hit (for a quick safe/unsafe test).
 */
export function simulatePlan(start, plan, threats, { model = PLAYER_MODEL, stopAtHit = true, wallX = WALL_X, platforms = null, trace = null } = {}) {
  let { x, vx, h, vy, grounded, rollT, inv, rollCd, facing } = start;
  const steps = Math.round(PLAN_HORIZON / PLAN_STEP);
  const evade = plan.evade;
  const evadeFrame = evade ? Math.round(evade.at / PLAN_STEP) : -1;
  let damage = 0;
  let hits = null;
  // Where the player is at each step, for threats that aim at it when they fire.
  const path = new Float64Array(steps + 1);
  path[0] = x;
  const xAt = (tt) => path[Math.max(0, Math.min(steps, Math.round(tt / PLAN_STEP)))];
  for (let k = 0; k < steps; k++) {
    const t = k * PLAN_STEP;
    // The player's timers tick at the start of its update, before anything hits it.
    inv -= PLAN_STEP;
    rollCd -= PLAN_STEP;
    let move = plan.move(t, x);
    if (evade && k >= evadeFrame) move = evade.dir;
    if (rollT > 0) {
      rollT -= PLAN_STEP;
      if (rollT > 0) vx = facing * model.rollSpeed;
    }
    if (rollT <= 0) {
      const accel = grounded ? model.groundAccel : model.airAccel;
      const friction = grounded ? model.groundFriction : model.airFriction;
      if (move !== 0) {
        const dv = move * model.runSpeed - vx;
        vx += sign(dv) * Math.min(Math.abs(dv), (vx * move > model.runSpeed ? friction : accel) * PLAN_STEP);
        facing = move;
      } else if (vx > 0) {
        vx = Math.max(0, vx - friction * PLAN_STEP);
      } else if (vx < 0) {
        vx = Math.min(0, vx + friction * PLAN_STEP);
      }
      if (k === evadeFrame && evade.kind === 'roll' && rollCd <= 0) {
        vx = facing * model.rollSpeed;
        rollT = model.rollTime;
        rollCd = model.rollCooldown;
        inv = Math.max(inv, model.rollIFrames);
      } else if (k === evadeFrame && evade.kind === 'jump' && grounded) {
        vy = model.jumpSpeed;
        grounded = false;
      }
    }
    // Gravity, then the floor, then platforms (landing on or walking off them),
    // as js/entities/player.js applyPhysics does.
    if (!grounded || h > 0) {
      vy -= model.gravity * PLAN_STEP;
      h += vy * PLAN_STEP;
      grounded = false;
    }
    x = Math.max(-wallX, Math.min(wallX, x + vx * PLAN_STEP));
    if (h <= 0) {
      h = 0;
      vy = 0;
      grounded = true;
    } else if (platforms && vy <= 0) {
      for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        if (x + 14 > p.left && x - 14 < p.right && h <= p.top && h >= p.top - 24) {
          h = p.top;
          vy = 0;
          grounded = true;
          break;
        }
      }
    }
    path[k + 1] = x;
    const at = t + PLAN_STEP;
    if (trace) trace.push({ t: at, x, h, inv: inv > 0 });
    {
      for (let i = 0; i < threats.length; i++) {
        const th = threats[i];
        // A roll's i-frames do not stop a fall through the floor.
        if ((inv > 0 && !th.ground) || at < th.t0 - margin.t || at > th.t1 + margin.t || (hits && hits.has(th))) continue;
        if (th.hit(at, x, h, xAt)) {
          if (stopAtHit) return th.damage || 1;
          (hits ||= new Set()).add(th);
          damage += th.damage || 1;
        }
      }
    }
  }
  return damage;
}

/**
 * Picks what to do this frame. Returns { kind: 'fight'|'walk'|'hold'|'roll'|'jump',
 * dir, safe, evadeSoon, waitingFor?, tight? }. It searches with room to spare
 * first; if nothing clears, it searches again against the exact hit boxes
 * (tight: true); if still nothing clears, it takes the plan that costs least.
 */
export function choosePlan(start, threats, { targetX, reach, model = PLAYER_MODEL, wallX = WALL_X, platforms = null }) {
  const toTarget = sign(targetX - start.x) || start.facing || 1;
  const fightMove = (t, x) => (Math.abs(targetX - x) > reach ? sign(targetX - x) : 0);
  const bases = [
    { kind: 'fight', dir: 0, move: fightMove },
    { kind: 'walk', dir: -toTarget, move: () => -toTarget },
    { kind: 'walk', dir: toTarget, move: () => toTarget },
    { kind: 'hold', dir: 0, move: () => 0 }
  ];
  const opts = { model, wallX, platforms };
  const run = (base, evade = null, stopAtHit = true) => simulatePlan(start, { move: base.move, evade }, threats, { ...opts, stopAtHit });
  const canRoll = start.rollT <= 0;
  try {
    for (const margins of [CAREFUL_MARGINS, EXACT_MARGINS]) {
      margin = margins;
      const found = searchSafePlan(start, threats, bases, run, { toTarget, fightMove, canRoll, opts });
      if (found) return { ...found, tight: margins === EXACT_MARGINS };
    }
    // Nothing clears even the exact hit boxes: take the plan that costs least.
    let best = null;
    const consider = (kind, dir, dmg) => {
      if (!best || dmg < best.dmg) best = { kind, dir, dmg };
    };
    for (const base of bases) consider(base.kind, base.dir, run(base, null, false));
    if (start.grounded) for (const dir of [0, -toTarget, toTarget]) consider('jump', dir, run(bases[3], { kind: 'jump', at: 0, dir }, false));
    if (canRoll && start.rollCd <= 0) for (const dir of [-toTarget, toTarget]) consider('roll', dir, run(bases[3], { kind: 'roll', at: 0, dir }, false));
    return { kind: best.kind, dir: best.dir, safe: false, evadeSoon: true };
  } finally {
    margin = CAREFUL_MARGINS;
  }
}

/** The first unhit plan in a careful player's order of preference, or null. */
function searchSafePlan(start, threats, bases, run, { toTarget, fightMove, canRoll, opts }) {
  // A swing or a weapon lunges the player forward (up to 250 px/s,
  // movementImpulse in js/entities/player.js), so the bot only presses them
  // when the lunge is safe too.
  if (run(bases[0]) === 0) {
    const lunge = { ...start, vx: toTarget * Math.max(Math.abs(start.vx), SWING_LUNGE) };
    const swingSafe = simulatePlan(lunge, { move: fightMove, evade: null }, threats, opts) === 0;
    return { kind: 'fight', dir: 0, safe: true, evadeSoon: !swingSafe };
  }
  for (const base of bases.slice(1)) {
    if (run(base) === 0) return { kind: base.kind, dir: base.dir, safe: true, evadeSoon: false };
  }

  // Jumps (free), then rolls (on a cooldown): each after some delay, keeping
  // the base movement until then. Within one kind of evasion, go a little
  // before the last frame that still works.
  for (const kind of ['jump', 'roll']) {
    if (kind === 'roll' && !canRoll) continue;
    if (kind === 'jump' && !start.grounded) continue;
    for (const base of [bases[0], bases[3], bases[1]]) {
      for (const dir of kind === 'jump' ? [0, -toTarget, toTarget] : [-toTarget, toTarget]) {
        let latest = -1;
        let earliest = -1;
        for (let f = 0; f <= MAX_DELAY_FRAMES; f++) {
          if (run(base, { kind, at: f * PLAN_STEP, dir }) === 0) {
            if (earliest < 0) earliest = f;
            latest = f;
          } else if (earliest >= 0) {
            break; // the first run of safe start frames is the one that matters
          }
        }
        if (earliest < 0) continue;
        const goFrame = Math.max(earliest, latest - Math.round(EVADE_SLACK / PLAN_STEP));
        if (goFrame === 0) return { kind, dir, safe: true, evadeSoon: true };
        return { kind: base.kind, dir: base.dir, safe: true, evadeSoon: goFrame * PLAN_STEP < 0.3, waitingFor: kind };
      }
    }
  }
  return null;
}
