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
import { combat } from '../../js/systems/combat.js?v=9.9';
import { waves } from '../../js/systems/waves.js?v=9.9';

export const COMBO_CAM_MIN_CHAIN = 4;       // hit counter needed when the finisher lands (launcher + meteor dive = 4)
export const COMBO_CAM_COOLDOWN = 8;        // real seconds between finisher cams (boss kills skip it)
export const COMBO_CAM_SLOW_SCALE = 0.25;   // world speed at the heart of the beat
export const COMBO_CAM_DURATION = Object.freeze({ finisher: 1.0, boss: 1.6 });
const BLEND_IN = 0.16;                      // camera swing in (real seconds)
const BLEND_OUT = 0.34;                     // camera swing back
const SLOW_IN = 0.05;                       // slow motion bites almost at once...
const SLOW_OUT = 0.3;                       // ...and lets go over the swing back
const SHOT_GAP = 2;                         // real seconds after any shot before a finisher shot
const POSE_EASE_RATE = 12;                  // per second: pose changes glide instead of cutting
const MAX_STEP = 0.1;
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
  update(realDt) {
    const dt = clamp(Number(realDt) || 0, 0, MAX_STEP);
    this.lastDt = dt;
    const shot = this.shot;
    if (!shot) {
      this.cooldown = Math.max(0, this.cooldown - dt);
      this.blend = 0;
      this.timeScale = 1;
      return;
    }
    shot.t += dt;
    if (shot.t >= shot.duration || shot.player?.isDead || this.blocked) {
      this.cancel();
      this.cooldown = Math.max(this.cooldown, SHOT_GAP);
      return;
    }
    const remaining = shot.duration - shot.t;
    this.blend = this.reducedMotion ? 0 : smooth(shot.t / BLEND_IN) * smooth(remaining / BLEND_OUT);
    const slow = smooth(shot.t / SLOW_IN) * smooth(remaining / SLOW_OUT);
    this.timeScale = 1 - (1 - COMBO_CAM_SLOW_SCALE) * slow;
  }

  /** Ends the shot at once (pause, death, stage change). The cooldown is kept. */
  cancel() {
    this.shot = null;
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
    return Boolean(shot) && shot.duration - shot.t > BLEND_OUT;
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

/** Toggles the bars only when their state flips (no per-frame style writes). */
export function syncComboLetterbox(el, cam) {
  if (!el?.classList) return;
  const on = Boolean(cam?.barsOn);
  if (el._comboBarsOn === on) return;
  el._comboBarsOn = on;
  el.classList.toggle('on', on);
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
  const origContact = player.applyMoveContact;
  player.applyMoveContact = function applyMoveContactWithComboCam(move, ...rest) {
    const id = move?.definition?.id;
    const cam = getCam?.();
    if (!FINISHER_MOVE_IDS.has(id) || !cam?.enabled || cam.blocked) return origContact.call(this, move, ...rest);
    const targets = id === 'air_chase' ? [move.target] : (Array.isArray(move.targets) ? move.targets : []);
    const before = targets.map(hpOf);
    const comboBefore = combat.combo || 0;
    const res = origContact.call(this, move, ...rest);
    const combo = combat.combo || 0;
    if (combo > comboBefore && combo >= COMBO_CAM_MIN_CHAIN) {
      let target = null;
      let best = 0;
      for (let i = 0; i < targets.length; i++) {
        const dealt = before[i] - hpOf(targets[i]);
        if (dealt > best) {
          best = dealt;
          target = targets[i];
        }
      }
      cam.trigger('finisher', { player: this, target });
    }
    return res;
  };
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
      if (lastBoss) cam?.trigger('boss', { player: cam.getPlayer?.(), target: enemy });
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

const pose3D = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0, fov: 48 };
const POSE3D_KEYS = Object.freeze(['x', 'y', 'z', 'lookX', 'lookY', 'lookZ', 'fov']);
const FRAME2D_KEYS = Object.freeze(['x', 'y', 'zoom', 'roll']);

const FIGURE_HEIGHT_3D = 2.4; // a stick figure, feet to head, in 3D units

/**
 * 3D shot: a low camera beside the fighters, looking up at them, sweeping a
 * little around them during the shot. It backs off far enough to fit both
 * figures for the screen's shape (an airborne meteor dive, portrait phones),
 * swings round instead of crowding them when an arena wall is in the way, and
 * frames a boss on its own when it dies far from the player. Inputs and output
 * are in 3D world units; th is the target's height, aspect the screen's.
 * bounds: { minX, maxX, minZ, maxZ, floorY } keeps the camera inside the arena.
 */
export function getComboCamPose3D(cam, { px, py, pz, tx = null, ty = null, tz = null, th = null, aspect = 16 / 9 }, bounds = {}, out = pose3D) {
  const shot = cam?.shot;
  const facing = shot?.facing || 1;
  const boss = shot?.kind === 'boss';
  const targetKnown = Number.isFinite(tx) && Number.isFinite(ty) && Number.isFinite(tz);
  const near = targetKnown && Math.abs(tx - px) < 9 && Math.abs(tz - pz) < 6;
  const targetHeight = Number.isFinite(th) && th > 0 ? th : FIGURE_HEIGHT_3D;
  let cx = px + facing * 1.1;
  let cz = pz;
  let low = py;
  let high = py + FIGURE_HEIGHT_3D;
  let spread = 0;
  if (near) {
    cx = (px + tx) * 0.5;
    cz = (pz + tz) * 0.5;
    low = Math.min(py, ty);
    high = Math.max(high, ty + targetHeight);
    spread = Math.abs(tx - px);
  } else if (boss && targetKnown) {
    // A boss felled from range (laser, javelin, an ally): the boss is the subject.
    cx = tx;
    cz = tz;
    low = ty;
    high = ty + targetHeight;
  }
  const span = high - low;
  const ratio = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9;
  let fov = boss ? 44 : 40;
  if (ratio < 1) fov = Math.max(fov, 52); // portrait screens get a wider lens
  const tanV = Math.tan((fov * Math.PI) / 360);
  const tanH = tanV * ratio;
  const floorY = Number.isFinite(bounds.floorY) ? bounds.floorY : 0;
  // Start behind the player's shoulder and sweep toward the front.
  const sweep = smooth(cam?.progress || 0);
  const yaw = -facing * lerp(boss ? 0.95 : 0.8, boss ? 0.4 : 0.3, sweep);
  const framing = (boss ? 8.4 : 6.2) + spread * 0.45 + Math.max(0, span - FIGURE_HEIGHT_3D) * 0.9;
  const fitWidth = (spread * 0.5 + 1.4) / tanH;
  const fitHeight = (span * 0.5 + 0.6) / tanV;
  const dist = clamp(Math.max(framing, fitWidth, fitHeight), 5.5, ratio < 1 ? 24 : 14);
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
  out.y = Math.max(floorY + 0.6, low + (boss ? 0.75 : 0.6));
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
  if (!eased) {
    eased = shot[slot] = {};
    for (const key of keys) eased[key] = pose[key];
    return eased;
  }
  const k = 1 - Math.exp(-POSE_EASE_RATE * clamp(Number(dt) || 0, 0, MAX_STEP));
  for (const key of keys) eased[key] += (pose[key] - eased[key]) * k;
  return eased;
}

/** Segment (x0,y0,z0)→(x1,y1,z1) against an axis-aligned box (slab test). */
function segmentHitsBox(x0, y0, z0, x1, y1, z1, b) {
  let tMin = 0;
  let tMax = 1;
  const axes = [[x0, x1 - x0, b.minX, b.maxX], [y0, y1 - y0, b.minY, b.maxY], [z0, z1 - z0, b.minZ, b.maxZ]];
  for (const [o, d, lo, hi] of axes) {
    if (Math.abs(d) < 1e-9) {
      if (o < lo || o > hi) return false;
      continue;
    }
    let t0 = (lo - o) / d;
    let t1 = (hi - o) / d;
    if (t0 > t1) [t0, t1] = [t1, t0];
    tMin = Math.max(tMin, t0);
    tMax = Math.min(tMax, t1);
    if (tMin > tMax) return false;
  }
  return true;
}

/**
 * How far a 3D shot must rise to clear every platform between the camera and
 * the point it must keep in view (the player's chest): a low camera under a
 * slab would otherwise stare into its underside. boxes are 3D-unit AABBs.
 */
export function getComboCamLift3D(pose, point, boxes, clearance = 0.6) {
  let y = pose.y;
  for (let pass = 0; pass < 3; pass++) {
    let top = -Infinity;
    for (const b of boxes) {
      if (b && b.maxY > y - 0.01 - clearance && segmentHitsBox(pose.x, y, pose.z, point.x, point.y, point.z, b)) top = Math.max(top, b.maxY);
    }
    if (top === -Infinity || top + clearance <= y) break;
    y = top + clearance;
  }
  return y - pose.y;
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
  const near = targetKnown && Math.abs(tx - px) < 320 && Math.abs(ty - py) < 260;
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
  out.y = (top + bottom) * 0.5 - 10;
  out.zoom = boss ? 1.2 : 1.32;
  out.roll = -facing * lerp(0.045, 0.02, smooth(cam?.progress || 0));
  return out;
}

const saved2D = { active: false, x: 0, y: 0, zoom: 1, rotation: 0 };
const goal2D = { x: 0, y: 0, zoom: 1, roll: 0 };

/**
 * 2D: for the length of one render, moves the camera toward the combo cam frame
 * (gameplay keeps reading the normal follow camera). The zoom is relative to
 * the follow camera's, so wide screens zoom in too, and is capped so both
 * fighters fit between the letterbox bars. Pair with endComboCamFrame2D.
 */
export function beginComboCamFrame2D(camera, cam) {
  const blend = cam?.blend || 0;
  const shot = cam?.shot;
  if (!camera || !shot || !(blend > 0) || saved2D.active) return false;
  const hero = shot.player;
  if (!hero) return false;
  const foe = shot.target || null;
  const frame = getComboCamFrame2D(cam, { px: hero.x, py: hero.y, tx: foe?.x ?? null, ty: foe?.y ?? null, th: foe?.height ?? null });
  const view = camera.getViewportSize?.() || { width: 1280, height: 720 };
  const base = camera.getEffectiveZoom?.() ?? camera.zoom ?? 1;
  const fitY = (view.height * 0.72) / (frame.spanY + 40); // the bars take ~9% top and bottom
  const fitX = (view.width * 0.85) / (frame.spanX + 140);
  const minZoom = camera.getMinimumZoom?.() ?? 0;
  goal2D.x = frame.x;
  goal2D.y = frame.y;
  goal2D.zoom = Math.max(minZoom, Math.min(base * frame.zoom, fitY, fitX));
  goal2D.roll = frame.roll;
  const eased = easeComboCamPose(shot, goal2D, cam.lastDt, FRAME2D_KEYS, 'eased2D');
  saved2D.active = true;
  saved2D.x = camera.x;
  saved2D.y = camera.y;
  saved2D.zoom = camera.zoom;
  saved2D.rotation = camera.shakeRotation;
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
