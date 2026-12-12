// ============================================================================
// Combo cam (shared by the 2D and 3D editions).
//
// A finishing blow (the light combo's spin kick, or the meteor dive after a
// launcher) landing as the fourth or later hit of a chain, or the death of the last
// boss in a fight, starts a short cinematic beat: the world drops to quarter
// speed for about a second of real time, letterbox bars slide in and the camera
// moves in. In 3D it swings down to a low angle beside the fighters, looking up
// at them, then eases back; in 2D it zooms in with a slight tilt. The player
// keeps control (in slow motion) and enemy attacks cannot land during the beat
// (hazards such as lava still can), and a cooldown keeps it special. The pause menu's Combo Cam button turns it off;
// Effects: REDUCED (or reduced motion) keeps the slow motion and the bars but
// not the camera move.
//
// ComboCam is plain state driven by real (unscaled) frame time. Each edition
// multiplies its simulation step by `timeScale` and blends its normal camera
// toward the pose from getComboCamPose3D / getComboCamFrame2D by `blend`.
// ============================================================================
import { combat } from '../../js/systems/combat.js?v=10.3';
import { waves } from '../../js/systems/waves.js?v=10.3';
import { STRIKE_LIFETIME } from './strike_art.js?v=1.0';

export const COMBO_CAM_MIN_CHAIN = 4;       // hit counter needed when the finisher lands (launcher + meteor dive = 4)
export const COMBO_CAM_COOLDOWN = 8;        // real seconds between finisher cams (boss kills skip it)
export const COMBO_CAM_SLOW_SCALE = 0.25;   // world speed at the heart of the beat
export const COMBO_CAM_DURATION = Object.freeze({ finisher: 1.0, boss: 1.6 });
const BLEND_IN = 0.13;                      // close in while the strike is still extended
const BLEND_OUT = 0.34;                     // camera swing back
const SLOW_IN = 0.05;                       // slow motion bites almost at once...
const SLOW_OUT = 0.3;                       // ...and lets go over the swing back
const SHOT_GAP = 2;                         // real seconds after any shot before a finisher shot
const POSE_EASE_RATE = 12;                  // per second: pose changes glide instead of cutting
const MAX_STEP = 0.1;

// Damage from the floor is still live during a finisher. Reuse the lit lip
// of the lava pool and leave room for the run out of a laser's next cycle.
function needsWideView(stage, hero) {
  if (!stage || !hero || stage.isObjectiveComplete) return false;
  if (stage.lavaHazards?.some(pool => pool?.cue > 0)) return true;
  return stage.laserHazards?.some(beam => beam &&
    (beam.timer < beam.activeDuration || beam.cycleDuration - beam.timer < .25) &&
    hero.x >= beam.x - 100 && hero.x <= beam.x + beam.width + 100);
}
const FINISHER_MOVE_IDS = new Set(['combo_5', 'air_chase']); // light-combo spin kick, meteor dive

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (t) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};
const lerp = (a, b, t) => a + (b - a) * t;

let currentCam = null;
/** The combo cam of the running game (one per page), so prototype wrappers can reach it. */
export function getComboCam() {
  return currentCam;
}

export class ComboCam {
  constructor({ enabled = true, reducedMotion = false, getPlayer = null } = {}) {
    this.enabled = enabled;
    this.reducedMotion = reducedMotion;
    this.getPlayer = getPlayer;
    this.blocked = false; // set by the edition in modes where it must stay off (versus)
    this.shot = null;
    this.impact = null;
    this.stride = 0;
    this.depth = 0;
    this.speed = 0;
    this.cooldown = 0;
    this.blend = 0;
    this.timeScale = 1;
    this.lastDt = 0;
    currentCam = this;
  }

  get isActive() {
    return this.shot !== null;
  }

  /** 0..1 progress through the current shot (drives the camera sweep). */
  get progress() {
    return this.shot ? clamp(this.shot.t / this.shot.duration, 0, 1) : 0;
  }

  // A soft nudge towards an ordinary hit. No extra slow motion or shake.
  get punch() {
    const hit = this.impact;
    if (!hit || this.shot || !this.enabled || this.reducedMotion || this.blocked) return 0;
    const t = hit.age / STRIKE_LIFETIME;
    return smooth(t / 0.22) * (1 - smooth((t - 0.22) / 0.78)) * (hit.strong ? 1 : 0.56);
  }

  // Retime only the visible follow-through. A new action takes the player
  // back immediately, even if it finishes before the camera has pulled out.
  strikePose(player) {
    const shot = this.shot;
    const strike = shot?.strike;
    if (!strike || player !== shot.player) return null;
    if (player.isDead || player.isHurt || player.isRolling || player.diveKick ||
        player.isFiringLaser || player.isElytraGliding || player.facing !== shot.facing ||
        (player.activeMove && player.activeMove !== strike.move) ||
        (!player.activeMove && player.pose !== 'idle' && player.pose !== strike.pose &&
          player.pose !== 'jump_fall' && player.pose !== 'jump_rise')) {
      shot.strike = null;
      shot.focusEnd = Math.min(shot.duration, shot.t + BLEND_OUT);
      return null;
    }
    const t = this.progress;
    const through = 0.36 * t + 0.64 * smooth((t - 0.78) / 0.22);
    strike.phase = lerp(strike.contactPhase, 1, through);
    // Carry the hip through the kick, then absorb the landing. This offset
    // only moves the drawing. World position, reach and input stay untouched.
    const drive = this.reducedMotion ? 0 : smooth(shot.t / 0.09) * (1 - smooth((t - 0.28) / 0.56));
    strike.dx = strike.reach * drive;
    return strike;
  }

  /**
   * Starts a shot. kind is 'finisher' or 'boss'. A running shot always plays
   * out (switching framing mid-swing would cut the camera). The finisher that
   * kills a boss still gets the boss shot: the kill registers before the
   * finisher check. Boss shots ignore the finisher cooldown and do not use it up.
   */
  trigger(kind, { player = null, target = null } = {}) {
    if (!this.enabled || this.blocked || !player || player.isDead || this.shot) return false;
    const boss = kind === 'boss';
    const duration = boss ? COMBO_CAM_DURATION.boss : COMBO_CAM_DURATION.finisher;
    if (!boss && this.cooldown > 0) return false;
    this.shot = {
      kind: boss ? 'boss' : 'finisher',
      t: 0,
      duration,
      player,
      target,
      facing: (player.facing || 1) >= 0 ? 1 : -1,
      eased: null
    };
    if (!boss) this.cooldown = COMBO_CAM_COOLDOWN;
    return true;
  }

  /** Advance by one frame of real time (not the slowed simulation time). */
  update(realDt, stage = null) {
    const dt = clamp(Number(realDt) || 0, 0, MAX_STEP);
    this.lastDt = dt;
    const shot = this.shot;
    const hero = this.getPlayer?.();
    if (this.blocked || this.reducedMotion || hero?.isDead) {
      this.impact = null;
      this.stride = this.depth = this.speed = 0;
    } else {
      if (this.impact && (this.impact.age += dt) >= STRIKE_LIFETIME) this.impact = null;
      // Normal play: look into a run and give dashes some breathing room.
      const k = 1 - Math.exp(-8 * dt);
      const vx = clamp((hero?.vx || 0) / 400, -1, 1);
      const vz = clamp((hero?.vz || 0) / 380, -1, 1);
      this.stride = lerp(this.stride, vx, k);
      this.depth = lerp(this.depth, vz, k);
      this.speed = lerp(this.speed, Math.min(1, Math.hypot(vx, vz)), k);
    }
    if (!shot) {
      this.cooldown = Math.max(0, this.cooldown - dt);
      this.blend = 0;
      this.timeScale = 1;
      return;
    }
    if (needsWideView(stage, shot.player)) {
      shot.focusEnd = Math.min(shot.focusEnd ?? shot.duration, shot.t + BLEND_OUT);
    }
    shot.t += dt;
    if (shot.t >= shot.duration || shot.player?.isDead || this.blocked) {
      this.cancel();
      this.cooldown = Math.max(this.cooldown, SHOT_GAP);
      return;
    }
    const remaining = shot.duration - shot.t;
    // Interrupted strikes and distant kills release the close-up early.
    // The gameplay clock and the player's protection keep their usual length.
    const focusLeft = (shot.focusEnd ?? shot.duration) - shot.t;
    this.blend = this.reducedMotion ? 0 : smooth(shot.t / BLEND_IN) * smooth(focusLeft / BLEND_OUT);
    const slow = smooth(shot.t / SLOW_IN) * smooth(remaining / SLOW_OUT);
    this.timeScale = 1 - (1 - COMBO_CAM_SLOW_SCALE) * slow;
  }

  /** Ends the shot at once (pause, death, stage change). The cooldown is kept. */
  cancel() {
    this.shot = null;
    this.impact = null;
    this.stride = this.depth = this.speed = 0;
    this.blend = 0;
    this.timeScale = 1;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) this.cancel();
  }

  /** Letterbox bars show for the shot and start retracting as the camera swings back. */
  get barsOn() {
    const shot = this.shot;
    return Boolean(shot) && (shot.focusEnd ?? shot.duration) - shot.t > BLEND_OUT;
  }
}

/** Adds the letterbox element right after the screen vignette (under the HUD). */
export function createComboLetterbox(doc = globalThis.document) {
  if (!doc?.createElement) return null;
  const existing = doc.querySelector?.('.combo-letterbox');
  if (existing) return existing;
  const container = doc.getElementById?.('game-container');
  if (!container) return null;
  const el = doc.createElement('div');
  el.className = 'combo-letterbox';
  el.setAttribute?.('aria-hidden', 'true');
  const vignette = container.querySelector?.('.screen-vignette');
  if (vignette?.after) vignette.after(el);
  else container.appendChild(el);
  return el;
}

/** Class on the letterbox's parent (the game container) while the bars are in: the
 * edition stylesheets fade the secondary HUD (wave badge, allies, mission strip,
 * combo counter) so the fighters behind it stay visible; HP and score stay put. */
export const COMBO_CAM_HUD_CLASS = 'combo-cam-on';

/** Toggles the bars (and the HUD dim) only when their state flips (no per-frame style writes). */
export function syncComboLetterbox(el, cam) {
  if (!el?.classList) return;
  const on = Boolean(cam?.barsOn);
  if (el._comboBarsOn === on) return;
  el._comboBarsOn = on;
  el.classList.toggle('on', on);
  el.parentElement?.classList?.toggle?.(COMBO_CAM_HUD_CLASS, on);
}

const hpOf = (z) => (z && Number.isFinite(z.hp) ? z.hp : 0);

/**
 * Wraps player.applyMoveContact so a finishing blow that lands on a chain starts
 * the combo cam: the spin kick that ends the light combo, or the meteor dive
 * that follows a launcher, connecting while the hit counter (the HUD's "N HITS")
 * is at COMBO_CAM_MIN_CHAIN or more. The shot frames the enemy hit hardest.
 */
export function wrapComboFinisher(player, getCam = getComboCam) {
  if (!player || player._comboFinisherWrapped || typeof player.applyMoveContact !== 'function') return player;
  player._comboFinisherWrapped = true;
  function track(move, def, targets, apply) {
    const cam = getCam?.();
    if (!cam || cam.blocked || !def) return apply();
    const id = def.id;
    const before = targets.map(hpOf);
    const comboBefore = combat.combo || 0;
    const prior = cam.shot;
    const res = apply();
    const combo = combat.combo || 0;
    // Only the victim that actually lost health can anchor a strike. This
    // excludes whiffs, shield blocks and foes outside the player's 3D lane.
    let target = null;
    let best = 0;
    for (let i = 0; i < targets.length; i++) {
      const dealt = before[i] - hpOf(targets[i]);
      if (dealt <= 0) continue;
      player.encore?.strike(id, targets[i], move);
      if (cam.shot !== prior && cam.shot?.target === targets[i]) {
        target = targets[i]; // the kill hook already opened the boss shot
        best = Infinity;
      }
      if (dealt > best) {
        best = dealt;
        target = targets[i];
      }
    }
    if (!target) return res;
    cam.onMeleeContact?.(player, move, target);
    if (FINISHER_MOVE_IDS.has(id) && combo > comboBefore && combo >= COMBO_CAM_MIN_CHAIN) {
      cam.trigger('finisher', { player, target });
    }
    const shot = cam.shot;
    const opensShot = shot && shot !== prior && shot.target === target && shot.player === player;
    if (opensShot) {
      shot.indirect = false;
      shot.focusEnd = shot.duration;
      shot.dive = !!def.meteor;
      const gap = (target.x - player.x) * shot.facing;
      const reach = FINISHER_MOVE_IDS.has(id) ? shot.facing * clamp(gap - 45, 0, 34) : 0;
      shot.strike = { move, pose: def.pose, contactPhase: move ? def.contactTime / def.duration : 0.36, reach, phase: 0, dx: 0 };
    }
    if (!cam.reducedMotion) {
      cam.impact = {
        x: target.x, y: target.y - (target.height || 60) * 0.52, z: target.z || 0,
        age: 0, target, facing: player.facing, id, air: !!def.meteor,
        strong: Boolean(opensShot || def.impactTier === 'heavy')
      };
    }
    return res;
  }

  const origContact = player.applyMoveContact;
  player.applyMoveContact = function applyMoveContactWithComboCam(move, ...rest) {
    if (move?.action === 'javelin') return origContact.call(this, move, ...rest);
    const targets = move?.target ? [move.target] : (Array.isArray(move?.targets) ? move.targets : []);
    return track(move, move?.definition, targets, () => origContact.call(this, move, ...rest));
  };
  // A dive kick clears its attack flags before the landing deals damage.
  // Use the planted low kick as its landing, with no new gameplay move.
  const slam = player.applyGroundSlamDamage;
  if (typeof slam === 'function') {
    const landing = { id: 'ground_slam', pose: 'attack_slide', impactTier: 'heavy', meteor: true };
    player.applyGroundSlamDamage = function (targets, ...rest) {
      return track(null, landing, Array.isArray(targets) ? targets : [], () => slam.call(this, targets, ...rest));
    };
  }
  return player;
}

/**
 * Shared hooks on the combat system (idempotent):
 * - Boss kill shot. Every boss (zombie bosses, the Dark Lord, campaign and secret
 *   bosses) reports its death through combat.registerKill, so one wrapper there
 *   covers them all, whatever landed the final blow. Only the last boss standing
 *   gets the shot, so a squad of boss mercenaries does not chain shots.
 * - Every stage load clears the arena, which ends a running shot.
 */
export function installComboCamHooks(getCam = getComboCam, combatSystem = combat, getEnemies = () => waves.zombies) {
  if (!combatSystem || typeof combatSystem.registerKill !== 'function' || Object.hasOwn(combatSystem, '_comboCamHooks')) return;
  combatSystem._comboCamHooks = true;
  const origRegisterKill = combatSystem.registerKill;
  combatSystem.registerKill = function registerKillWithBossCam(enemy, ...rest) {
    const res = origRegisterKill.call(this, enemy, ...rest);
    if (enemy?.isBoss) {
      const enemies = getEnemies?.() || [];
      const lastBoss = !enemies.some((z) => z && z !== enemy && z.isBoss && !z.isDead && z.hp > 0);
      const cam = getCam?.();
      cam?.onBossDefeat?.(enemy);
      if (lastBoss && cam?.trigger('boss', { player: cam.getPlayer?.(), target: enemy })) {
        // Direct strikes claim this shot on the way out of applyMoveContact.
        // For allies, traps and projectiles, stay on the boss's defeat.
        cam.shot.indirect = true;
        cam.shot.focusEnd = 0.8;
      }
    }
    return res;
  };
  if (typeof combatSystem.clearArena === 'function') {
    const origClearArena = combatSystem.clearArena;
    combatSystem.clearArena = function clearArenaAndEndComboCam(...args) {
      getCam?.()?.cancel();
      return origClearArena.apply(this, args);
    };
  }
}

/** Ends a running shot whenever the camera snaps (every stage start, retry and round change). */
export function cancelComboCamOnSnap(camera, getCam = getComboCam) {
  if (!camera || camera._comboCamSnapCancel || typeof camera.snapTo !== 'function') return camera;
  camera._comboCamSnapCancel = true;
  const origSnapTo = camera.snapTo;
  camera.snapTo = function snapToWithComboCamCancel(...args) {
    getCam?.()?.cancel();
    return origSnapTo.apply(this, args);
  };
  return camera;
}

/**
 * Shields the player from attacks (anything that goes through takeDamage) while
 * a shot runs: the camera has left its usual framing, so threats are hard to
 * read. That is about 0.4 s of game time for a finisher shot (0.5 s for a boss
 * shot). Hazards that change hp directly (lava, falls into the void) still apply.
 */
export function wrapComboCamShield(player, getCam = getComboCam) {
  if (!player || player._comboCamShielded || typeof player.takeDamage !== 'function') return player;
  player._comboCamShielded = true;
  const origTakeDamage = player.takeDamage;
  player.takeDamage = function takeDamageUnlessComboCam(...args) {
    if (getCam?.()?.isActive && !this.isDead) {
      // The inner wrappers that would consume a pending death cause never run.
      if (this._pendingDamageCause) this._pendingDamageCause = null;
      return 0;
    }
    return origTakeDamage.apply(this, args);
  };
  return player;
}

const pose3D = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0, fov: 48, subjects: 1 };
const POSE3D_KEYS = Object.freeze(['x', 'y', 'z', 'lookX', 'lookY', 'lookZ', 'fov']);
const FRAME2D_KEYS = Object.freeze(['x', 'y', 'zoom', 'roll']);

const FIGURE_HEIGHT_3D = 2.4; // a stick figure, feet to head, in 3D units
const CHEST_3D = 1.2; // where the line of sight must reach (half a figure)
const NEAR_GAP_X = 9; // fighters closer than this (3D units) are framed together...
const NEAR_GAP_Z = 6;
const NEAR_GAP_Y = 6; // ...unless one stands far above the other (the Sift arch, a tall ledge)
// The letterbox bars take ~9% top and bottom (|NDC y| > 0.82): fit the subject
// inside 80% of the half-height so heads and feet stay between them.
const BAR_BAND = 0.8;
const SIDE_BAND = 0.9; // and inside 90% of the half-width
const SIDE_MARGIN_3D = 0.8; // half a stick figure's width, plus a little air

/**
 * Camera distance (from the look point) that keeps one figure, offset (ox, oz)
 * from the look point, inside the frame when the camera sits in direction yaw.
 * A figure offset toward the camera is that much nearer, so it looks bigger:
 * its depth is the distance minus that offset. halfV: the half-height to fit
 * around the aim point; margin: the figure's half-width. Scalar math only.
 */
function subjectFitDist(ox, oz, yaw, halfV, margin, tanV, tanH) {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const toward = ox * s + oz * c;
  const lateral = Math.abs(ox * c - oz * s);
  return toward + Math.max(halfV / (tanV * BAR_BAND), (lateral + margin) / (tanH * SIDE_BAND));
}

/** subjectFitDist for a hero at (hx, hz) from the pair's midpoint and the target opposite. */
function pairFitDist(hx, hz, yaw, halfV, targetMargin, tanV, tanH) {
  return Math.max(
    subjectFitDist(hx, hz, yaw, halfV, SIDE_MARGIN_3D, tanV, tanH),
    subjectFitDist(-hx, -hz, yaw, halfV, targetMargin, tanV, tanH)
  );
}

/** pose.subjects bits: who the 3D shot keeps in frame (and must see past occluders). */
export const COMBO_SUBJECT_HERO = 1;
export const COMBO_SUBJECT_TARGET = 2;

/**
 * Reusable input for getComboCamPose3D / getComboCamSubjectLift3D, so the 3D
 * edition need not build an object literal every frame of a shot. Write every
 * field each frame (tx/ty/tz/th = null when there is no target), then pass it:
 *   const input = comboCamInput3D;
 *   input.px = to3DX(hero.x); ... input.aspect = camera.aspect;
 *   const pose = getComboCamPose3D(cam, input, bounds);
 *   pose.y += getComboCamSubjectLift3D(pose, input, occluders);
 */
export const comboCamInput3D = { px: 0, py: 0, pz: 0, tx: null, ty: null, tz: null, th: null, aspect: 16 / 9 };
const NO_BOUNDS_3D = Object.freeze({}); // the default bounds (no per-call {} when none are passed)

/**
 * 3D shot: a low camera beside the fighters, looking up at them, sweeping a
 * little around them during the shot. It backs off far enough to fit both
 * figures between the letterbox bars for the screen's shape (an airborne meteor
 * dive, portrait phones), swings round instead of crowding them when an arena
 * wall is in the way, and frames a boss on its own when it dies far from the
 * player. Fighters far apart (including one high above the other, which the
 * distance cap cannot fit) get the hero-only shot, or the boss-only shot for a
 * boss kill. Inputs and output are in 3D world units; th is the target's
 * height, aspect the screen's. bounds: { minX, maxX, minZ, maxZ, floorY } keeps
 * the camera inside the arena. out.subjects tells who is framed
 * (COMBO_SUBJECT_HERO | COMBO_SUBJECT_TARGET). Allocation-free.
 */
export function getComboCamPose3D(cam, { px, py, pz, tx = null, ty = null, tz = null, th = null, aspect = 16 / 9 }, bounds = NO_BOUNDS_3D, out = pose3D) {
  const shot = cam?.shot;
  const facing = shot?.facing || 1;
  const boss = shot?.kind === 'boss';
  const targetKnown = Number.isFinite(tx) && Number.isFinite(ty) && Number.isFinite(tz);
  const targetHeight = Number.isFinite(th) && th > 0 ? th : FIGURE_HEIGHT_3D;
  const ratio = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9;
  const t = cam?.progress || 0;
  const dive = shot?.dive;
  // A quick push on contact, then open the lens as the bodies separate.
  const release = smooth((t - 0.24) / 0.66);
  let fov = (boss ? 43 : 39) + 4 * release;
  if (ratio < 1) fov = Math.max(fov, 52); // portrait screens get a wider lens
  const tanV = Math.tan((fov * Math.PI) / 360);
  const tanH = tanV * ratio;
  const maxDist = ratio < 1 ? 24 : 14;
  // Trace the kick from behind the shoulder to a clean side silhouette.
  // A dive takes the reverse line, dropping in from above.
  const sweep = smooth((t - 0.04) / 0.8);
  const yawStart = -facing * (dive ? 0.24 : boss ? 1.02 : 0.89);
  const yawEnd = -facing * (dive ? 0.91 : 0.08);
  const yaw = lerp(yawStart, yawEnd, sweep);
  const lookShare = boss ? 0.55 : 0.5; // where the camera aims, up the subject's height
  const targetMargin = Math.max(SIDE_MARGIN_3D, targetHeight * 0.35); // half a big boss's width
  let cx = px + facing * 1.1;
  let cz = pz;
  let low = py;
  let high = py + FIGURE_HEIGHT_3D;
  let spread = 0;
  let subjects = COMBO_SUBJECT_HERO;
  let near = !shot?.indirect && targetKnown && Math.abs(tx - px) < NEAR_GAP_X && Math.abs(tz - pz) < NEAR_GAP_Z && Math.abs(ty - py) < NEAR_GAP_Y;
  if (near) {
    // Both must fit between the bars, the nearer one included, for the whole
    // sweep within the distance cap; otherwise the pair shot is dropped (no
    // mid-shot flip-flop as the camera swings round).
    const pairLow = Math.min(py, ty);
    const pairHigh = Math.max(high, ty + targetHeight);
    const halfV = (pairHigh - pairLow) * lookShare + 0.6;
    const hx = (px - tx) * 0.5; // the hero's offset from the pair's midpoint (the target's is minus this)
    const hz = (pz - tz) * 0.5;
    const pairFit = Math.max(
      (Math.abs(tx - px) * 0.5 + 1.4) / tanH,
      pairFitDist(hx, hz, yawStart, halfV, targetMargin, tanV, tanH),
      pairFitDist(hx, hz, yaw, halfV, targetMargin, tanV, tanH),
      pairFitDist(hx, hz, yawEnd, halfV, targetMargin, tanV, tanH)
    );
    if (pairFit <= maxDist) {
      cx = (px + tx) * 0.5;
      cz = (pz + tz) * 0.5;
      low = pairLow;
      high = pairHigh;
      spread = Math.abs(tx - px);
      subjects = COMBO_SUBJECT_HERO | COMBO_SUBJECT_TARGET;
    } else {
      near = false;
    }
  }
  if (!near && boss && targetKnown) {
    // A boss felled from range (laser, javelin, an ally), or out of reach of a
    // shot that fits both: the boss is the subject.
    cx = tx;
    cz = tz;
    low = ty;
    high = ty + targetHeight;
    subjects = COMBO_SUBJECT_TARGET;
  }
  const span = high - low;
  const halfV = span * lookShare + 0.6;
  const floorY = Number.isFinite(bounds.floorY) ? bounds.floorY : 0;
  const framing = (boss ? 7.9 : 5.9) + 1.45 * release + spread * 0.42 + Math.max(0, span - FIGURE_HEIGHT_3D) * 0.9;
  const fitWidth = (spread * 0.5 + 1.4) / tanH;
  let fit;
  if (subjects === COMBO_SUBJECT_TARGET) fit = subjectFitDist(0, 0, yaw, halfV, targetMargin, tanV, tanH);
  else if (subjects === COMBO_SUBJECT_HERO) fit = subjectFitDist(px - cx, pz - cz, yaw, halfV, SIDE_MARGIN_3D, tanV, tanH);
  else fit = pairFitDist(px - cx, pz - cz, yaw, halfV, targetMargin, tanV, tanH);
  const dist = clamp(Math.max(framing, fitWidth, fit), 5.5, maxDist);
  const minX = bounds.minX ?? -Infinity;
  const maxX = bounds.maxX ?? Infinity;
  const maxZ = bounds.maxZ ?? Infinity;
  let ox = Math.sin(yaw) * dist;
  let oz = Math.cos(yaw) * dist;
  if (cz + oz > maxZ) {
    // Something in front: keep the distance by swinging further round to the side.
    oz = Math.max(0, maxZ - cz);
    ox = (Math.sign(ox) || -facing) * Math.sqrt(Math.max(0, dist * dist - oz * oz));
  }
  if ((cx + ox > maxX || cx + ox < minX) && cx - ox <= maxX && cx - ox >= minX) ox = -ox; // corner: use the open side
  out.x = clamp(cx + ox, minX, maxX);
  out.z = clamp(cz + oz, bounds.minZ ?? -Infinity, maxZ);
  // At least 0.6 above the floor so the near plane (0.5) never slices through it.
  const rise = dive ? (1 - sweep) * Math.min(3.4, span * 0.72) : 0.78 * release;
  out.y = Math.max(floorY + 0.6, low + (boss ? 0.75 : 0.6) + rise);
  const reach = Math.hypot(out.x - cx, out.z - cz);
  if (reach < dist * 0.8) {
    // Still boxed in: rise and widen the lens rather than crowd the fighters.
    const short = dist * 0.8 - reach;
    out.y += short * 0.6;
    fov = Math.min(66, fov + short * 5);
  }
  out.lookX = cx;
  out.lookY = low + span * (boss ? 0.55 : 0.5);
  out.lookZ = cz;
  out.fov = fov;
  out.subjects = subjects;
  return out;
}

/**
 * Glides a shot's pose toward the newly computed one, so steps in the framing
 * (a target walking out of range, a platform lift) never cut the camera. The
 * first pose of a shot seeds it. Returns the eased pose (kept on the shot).
 */
export function easeComboCamPose(shot, pose, dt, keys = POSE3D_KEYS, slot = 'eased') {
  if (!shot || !pose) return pose;
  let eased = shot[slot];
  const n = keys.length;
  if (!eased) {
    eased = shot[slot] = {}; // once per shot
    for (let i = 0; i < n; i++) eased[keys[i]] = pose[keys[i]];
    return eased;
  }
  const k = 1 - Math.exp(-POSE_EASE_RATE * clamp(Number(dt) || 0, 0, MAX_STEP));
  for (let i = 0; i < n; i++) {
    const key = keys[i];
    eased[key] += (pose[key] - eased[key]) * k;
  }
  return eased;
}

// Slab test state for the axis being clipped (module scratch: no allocation).
let slabMin = 0;
let slabMax = 1;

/** Clips [slabMin, slabMax] to one axis of a box; false once the segment misses it. */
function clipSlab(o, d, lo, hi) {
  if (d > -1e-9 && d < 1e-9) return o >= lo && o <= hi;
  let t0 = (lo - o) / d;
  let t1 = (hi - o) / d;
  if (t0 > t1) {
    const swap = t0;
    t0 = t1;
    t1 = swap;
  }
  if (t0 > slabMin) slabMin = t0;
  if (t1 < slabMax) slabMax = t1;
  return slabMin <= slabMax;
}

/** Segment (x0,y0,z0)→(x1,y1,z1) against an axis-aligned box (slab test, allocation-free). */
function segmentHitsBox(x0, y0, z0, x1, y1, z1, b) {
  slabMin = 0;
  slabMax = 1;
  return clipSlab(x0, x1 - x0, b.minX, b.maxX)
    && clipSlab(y0, y1 - y0, b.minY, b.maxY)
    && clipSlab(z0, z1 - z0, b.minZ, b.maxZ);
}

/** True when p sits inside box b (a subject standing in a walk-through stage toy). */
function boxContainsPoint(b, p) {
  return p.x >= b.minX && p.x <= b.maxX
    && p.y >= b.minY && p.y <= b.maxY
    && p.z >= b.minZ && p.z <= b.maxZ;
}

/**
 * How far a 3D shot must rise to clear every box between the camera and the
 * point(s) it must keep in view (the player's chest, and the foe's when both are
 * framed): a low camera under a slab or behind a stage toy would otherwise stare
 * into it. boxes: an array of 3D-unit AABBs {minX, maxX, minY, maxY, minZ, maxZ}
 * (platforms, blocks and stage toys). point2 is optional. Each pass rises over
 * whatever still blocks either line, so the result is the larger of the two
 * lifts. A box that already contains a subject (a hero standing inside a
 * walk-through console) is skipped: no height can see past it, so rising would
 * only lose the low heroic angle. Allocation-free.
 */
export function getComboCamLift3D(pose, point, boxes, clearance = 0.6, point2 = null) {
  let y = pose.y;
  const n = boxes?.length || 0;
  if (!point || !n) return 0;
  const second = point2 && Number.isFinite(point2.y) ? point2 : null;
  for (let pass = 0; pass < 3; pass++) {
    let top = -Infinity;
    for (let i = 0; i < n; i++) {
      const b = boxes[i];
      if (!b || !(b.maxY > y - 0.01 - clearance) || !(b.maxY > top)) continue;
      if (boxContainsPoint(b, point) || (second && boxContainsPoint(b, second))) continue;
      if (segmentHitsBox(pose.x, y, pose.z, point.x, point.y, point.z, b)
        || (second && segmentHitsBox(pose.x, y, pose.z, second.x, second.y, second.z, b))) top = b.maxY;
    }
    if (top === -Infinity || top + clearance <= y) break;
    y = top + clearance;
  }
  return y - pose.y;
}

const heroChest3D = { x: 0, y: 0, z: 0 };
const targetChest3D = { x: 0, y: 0, z: 0 };

/**
 * getComboCamLift3D for whoever the pose frames (pose.subjects): the hero's
 * chest, the target's chest, or both (the larger lift), so a foe behind a stage
 * toy or under a slab edge stays visible too. input is the object passed to
 * getComboCamPose3D (comboCamInput3D). Allocation-free.
 */
export function getComboCamSubjectLift3D(pose, input, boxes, clearance = 0.6) {
  if (!pose || !input) return 0;
  const subjects = Number.isFinite(pose.subjects) ? pose.subjects : COMBO_SUBJECT_HERO;
  let first = null;
  let second = null;
  if ((subjects & COMBO_SUBJECT_HERO) && Number.isFinite(input.px) && Number.isFinite(input.py)) {
    heroChest3D.x = input.px;
    heroChest3D.y = input.py + CHEST_3D;
    heroChest3D.z = Number.isFinite(input.pz) ? input.pz : 0;
    first = heroChest3D;
  }
  if ((subjects & COMBO_SUBJECT_TARGET) && Number.isFinite(input.tx) && Number.isFinite(input.ty) && Number.isFinite(input.tz)) {
    const th = Number.isFinite(input.th) && input.th > 0 ? input.th : FIGURE_HEIGHT_3D;
    targetChest3D.x = input.tx;
    targetChest3D.y = input.ty + th * 0.5;
    targetChest3D.z = input.tz;
    if (first) second = targetChest3D;
    else first = targetChest3D;
  }
  return first ? getComboCamLift3D(pose, first, boxes, clearance, second) : 0;
}

const frame2D = { x: 0, y: 0, zoom: 1, roll: 0, spanX: 0, spanY: 0 };

/**
 * 2D shot: zoom in on the fighters with a slight tilt. Inputs and output are
 * in 2D world coordinates (y grows downward); th is the target's height, roll
 * is in radians and zoom is relative to the follow camera's zoom. spanX/spanY
 * give the area that must stay in view (both figures, head to feet).
 */
export function getComboCamFrame2D(cam, { px, py, tx = null, ty = null, th = null }, out = frame2D) {
  const shot = cam?.shot;
  const facing = shot?.facing || 1;
  const boss = shot?.kind === 'boss';
  const targetKnown = Number.isFinite(tx) && Number.isFinite(ty);
  const near = !shot?.indirect && targetKnown && Math.abs(tx - px) < 320 && Math.abs(ty - py) < 260;
  const targetTop = targetKnown ? ty - (Number.isFinite(th) && th > 0 ? th : 60) - 20 : 0;
  let top = py - 90;
  let bottom = py;
  out.x = px + facing * 40;
  out.spanX = 0;
  if (near) {
    out.x = (px + tx) * 0.5;
    top = Math.min(top, targetTop);
    bottom = Math.max(py, ty);
    out.spanX = Math.abs(tx - px);
  } else if (boss && targetKnown) {
    out.x = tx; // a boss felled from range is the subject on its own
    top = targetTop;
    bottom = ty;
  }
  out.spanY = bottom - top;
  const t = cam?.progress || 0;
  const dive = shot?.dive;
  const sweep = smooth((t - 0.08) / 0.72);
  const push = smooth(t / 0.22) * (1 - smooth((t - 0.22) / 0.64));
  out.x += facing * lerp(-5, 14, sweep);
  out.y = (top + bottom) * 0.5 - (dive ? lerp(19, 0, sweep) : lerp(4, 13, sweep));
  out.zoom = (boss ? 1.38 : 1.65) + (boss ? 0.49 : 0.72) * push;
  out.roll = (dive ? facing : -facing) * lerp(0.073, -0.025, sweep);
  return out;
}

const saved2D = { active: false, x: 0, y: 0, zoom: 1, rotation: 0 };
const goal2D = { x: 0, y: 0, zoom: 1, roll: 0 };
const input2D = { px: 0, py: 0, tx: null, ty: null, th: null }; // reused every frame of a shot
const DEFAULT_VIEW_2D = Object.freeze({ width: 1280, height: 720 });

/**
 * 2D: for the length of one render, moves the camera toward the combo cam frame
 * (gameplay keeps reading the normal follow camera). The zoom is relative to
 * the follow camera's, so wide screens zoom in too, and is capped so both
 * fighters fit between the letterbox bars. Pair with endComboCamFrame2D.
 */
export function beginComboCamFrame2D(camera, cam) {
  const blend = cam?.blend || 0;
  const shot = cam?.shot;
  const punch = cam?.punch || 0;
  if (!camera || saved2D.active || (!punch && (!shot?.player || !(blend > 0)))) return false;
  saved2D.active = true;
  saved2D.x = camera.x;
  saved2D.y = camera.y;
  saved2D.zoom = camera.zoom;
  saved2D.rotation = camera.shakeRotation;
  if (punch) {
    camera.x += clamp(cam.impact.x - camera.x, -100, 100) * 0.14 * punch;
    camera.y += 10 * punch;
    camera.zoom *= 1 + 0.046 * punch;
    camera.clampToArena?.();
    return true;
  }
  const hero = shot.player;
  const foe = shot.target || null;
  input2D.px = hero.x + (cam.strikePose(hero)?.dx || 0);
  input2D.py = hero.y;
  input2D.tx = foe?.x ?? null;
  input2D.ty = foe?.y ?? null;
  input2D.th = foe?.height ?? null;
  const frame = getComboCamFrame2D(cam, input2D);
  const view = camera.getViewportSize?.() || DEFAULT_VIEW_2D;
  const base = camera.getEffectiveZoom?.() ?? camera.zoom ?? 1;
  const fitY = (view.height * 0.72) / (frame.spanY + 40); // the bars take ~9% top and bottom
  const fitX = (view.width * 0.85) / (frame.spanX + 140);
  const minZoom = camera.getMinimumZoom?.() ?? 0;
  goal2D.x = frame.x;
  goal2D.y = frame.y;
  goal2D.zoom = Math.max(minZoom, Math.min(base * frame.zoom, fitY, fitX));
  goal2D.roll = frame.roll;
  const eased = easeComboCamPose(shot, goal2D, cam.lastDt, FRAME2D_KEYS, 'eased2D');
  const zoomGoal = eased.zoom - (camera.zoomPunch || 0); // effective zoom = zoom + punch
  camera.x += (eased.x - camera.x) * blend;
  camera.y += (eased.y - camera.y) * blend;
  camera.zoom += (zoomGoal - camera.zoom) * blend;
  camera.shakeRotation = (camera.shakeRotation || 0) + eased.roll * blend;
  camera.clampToArena?.();
  return true;
}

export function endComboCamFrame2D(camera) {
  if (!camera || !saved2D.active) return;
  saved2D.active = false;
  camera.x = saved2D.x;
  camera.y = saved2D.y;
  camera.zoom = saved2D.zoom;
  camera.shakeRotation = saved2D.rotation;
}

export const COMBO_CAM_SETTING = 'comboCam';

/**
 * Pause menu: a "Combo Cam: ON/OFF" button after the Effects toggle, saved like
 * the other settings. Created from script so neither page's HTML has to change.
 */
export function mountComboCamToggle(cam, save, doc = globalThis.document) {
  if (!cam) return null;
  if (typeof save?.getSetting === 'function') cam.setEnabled(save.getSetting(COMBO_CAM_SETTING, true) !== false);
  if (!doc?.getElementById || !doc.createElement) return null;
  let btn = doc.getElementById('btn-combo-cam-toggle');
  const sync = () => {
    btn.textContent = `🎬 Combo Cam: ${cam.enabled ? 'ON' : 'OFF'}`;
    btn.setAttribute('aria-pressed', String(cam.enabled));
  };
  if (!btn) {
    const anchor = doc.getElementById('btn-effects-toggle');
    if (!anchor?.after) return null;
    btn = doc.createElement('button');
    btn.id = 'btn-combo-cam-toggle';
    btn.type = 'button';
    btn.className = anchor.className || 'secondary-btn';
    btn.title = 'Slow motion and a cinematic camera on combo finishers and boss kills';
    anchor.after(btn);
    btn.addEventListener('click', () => {
      cam.setEnabled(!cam.enabled);
      save?.setSetting?.(COMBO_CAM_SETTING, cam.enabled);
      sync();
    });
  }
  sync();
  return btn;
}
