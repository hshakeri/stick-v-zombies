// ============================================================================
// 3D enemy model feel: how enemy and boss models turn, flash, die and cast
// shadows. Plain functions over duck-typed rigs (anything with a `root` Object3D),
// so they run without a WebGL context and can be tested headless.
// ============================================================================

export const ENEMY_TURN_RATE = 16;        // 1/s: a 180° turn reads as a quick pivot (~0.2 s), not a snap
export const DEPTH_WALK_SPEED = 25;       // depth speed (units/s) that shows a walk instead of a planted glide
export const HIT_FLASH_INTENSITY = 0.6;
export const HIT_FLASH_TINT = 0xff6a48;    // lights textured models without washing out their pixels
export const DYING_SECONDS = 0.24;        // a killed enemy's model collapses for this long before it goes
export const BOSS_DYING_SECONDS = 0.42;
export const DEATH_VOXELS = 16;
export const SHADOW_TIER_MOBS = 2;        // from this quality tier ordinary enemies cast no shadow
export const SHADOW_TIER_ALL = 3;         // ...and from this one no character does

const HALF_PI = Math.PI / 2;

/** Yaw the model should face for an entity's 2D facing (+1 right, -1 left). */
export function facingYaw(facing) {
  return facing >= 0 ? HALF_PI : -HALF_PI;
}

/**
 * Eases a model's yaw toward the target. Linear in angle, so a left/right turn
 * swings through the camera-facing pose instead of spinning away from it.
 */
export function easeYaw(current, target, dt, rate = ENEMY_TURN_RATE) {
  if (!Number.isFinite(current)) return target;
  if (!(dt > 0)) return current;
  const next = current + (target - current) * (1 - Math.exp(-rate * dt));
  return Math.abs(target - next) < 1e-3 ? target : next;
}

const PLANTED_POSES = new Set(['idle', 'zombie_idle']);

/**
 * Enemies keep drifting toward the player's depth lane while their 2D AI stands
 * them still. Show a walk while that drift is visible.
 */
export function poseForDepthDrift(enemy) {
  const pose = enemy?.pose || 'idle';
  if (!PLANTED_POSES.has(pose)) return pose;
  if (!(Math.abs(enemy._walkVz || 0) > DEPTH_WALK_SPEED)) return pose;
  if (Math.abs(enemy.vx || 0) > DEPTH_WALK_SPEED) return pose;
  return 'zombie_walk';
}

/**
 * The light a hit throws on a material. Plain colours brighten toward white but
 * keep their hue; textured ones glow warm, so the face and body stay readable.
 */
export function hitFlashColor(mat) {
  const own = mat?.color && typeof mat.color.getHex === 'function' ? mat.color.getHex() : null;
  if (own === null || mat.map) return HIT_FLASH_TINT;
  const lift = (channel) => Math.round(channel + (255 - channel) * 0.45);
  return (lift((own >> 16) & 255) << 16) | (lift((own >> 8) & 255) << 8) | lift(own & 255);
}

/**
 * Materials a rig can flash through (anything with an emissive colour), with
 * their resting emissive so the flash can be undone. Collected once per rig.
 */
export function collectFlashMaterials(root) {
  const list = [];
  const seen = new Set();
  root?.traverse?.((o) => {
    const m = o.material;
    if (!m) return;
    const mats = Array.isArray(m) ? m : [m];
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      if (!mat || seen.has(mat) || !mat.emissive || typeof mat.emissive.getHex !== 'function') continue;
      if (mat.isShared) continue;
      seen.add(mat);
      list.push({ mat, hex: mat.emissive.getHex(), intensity: mat.emissiveIntensity ?? 1, flash: hitFlashColor(mat) });
    }
  });
  return list;
}

/**
 * Hit flash for rigs that do not flash by themselves (the block-built bosses).
 * Returns true when the state changed.
 */
export function setRigFlash(rig, flashing) {
  if (!rig) return false;
  const on = Boolean(flashing);
  if (rig._flashOn === on) return false;
  if (!rig._flashMats) rig._flashMats = collectFlashMaterials(rig.root);
  rig._flashOn = on;
  for (let i = 0; i < rig._flashMats.length; i++) {
    const entry = rig._flashMats[i];
    if (on) {
      entry.mat.emissive.setHex(entry.flash);
      entry.mat.emissiveIntensity = HIT_FLASH_INTENSITY;
    } else {
      entry.mat.emissive.setHex(entry.hex);
      entry.mat.emissiveIntensity = entry.intensity;
    }
  }
  return true;
}

/** Meshes in a rig that cast a shadow when built (collected once). */
export function collectShadowCasters(root) {
  const list = [];
  root?.traverse?.((o) => {
    if (o.isMesh && o.castShadow) list.push(o);
  });
  return list;
}

/** Whether an enemy's model casts shadows at a quality tier. */
export function enemyCastsShadow(enemy, tier) {
  if (tier >= SHADOW_TIER_ALL) return false;
  if (tier >= SHADOW_TIER_MOBS) return Boolean(enemy?.isBoss);
  return true;
}

/**
 * Turns a rig's shadow casting on or off without touching the light, so no
 * shader recompiles (toggling the light's castShadow rebuilds every lit material).
 */
export function setRigShadows(rig, on) {
  if (!rig) return false;
  const want = Boolean(on);
  if (!rig._shadowCasters) rig._shadowCasters = collectShadowCasters(rig.root);
  if (rig._shadowsOn === want) return false;
  rig._shadowsOn = want;
  for (let i = 0; i < rig._shadowCasters.length; i++) rig._shadowCasters[i].castShadow = want;
  return true;
}

/** A killed enemy's model, kept briefly to collapse instead of vanishing. */
export function makeDyingEntry(rig, enemy) {
  const s = rig?.root?.scale;
  return {
    rig,
    t: 0,
    duration: enemy?.isBoss ? BOSS_DYING_SECONDS : DYING_SECONDS,
    sx: s ? s.x : 1,
    sy: s ? s.y : 1,
    sz: s ? s.z : 1,
    tilt: (enemy?.facing >= 0 ? -1 : 1) * 0.6
  };
}

/** Advances a dying model; returns true once it should be removed. */
export function stepDyingEntry(entry, dt) {
  entry.t += Math.max(0, dt || 0);
  const k = Math.min(1, entry.t / entry.duration);
  const root = entry.rig?.root;
  if (root) {
    // Squash down and tip backward: reads as a knock-down, not a pop.
    const flat = 1 - k * k;
    root.scale.set(entry.sx * (1 + 0.25 * k), entry.sy * Math.max(0.05, flat), entry.sz * (1 + 0.25 * k));
    root.rotation.z = entry.tilt * k;
  }
  return k >= 1;
}

/** Closeness of a possible hit-text owner to (x, y); dead enemies count (the killing blow). */
function hitTextScore(e, x, y) {
  if (!e) return Infinity;
  const ey = Number.isFinite(e.y) ? e.y : y;
  return Math.abs((e.x || 0) - x) + Math.abs(ey - y) * 0.35;
}

/** Depth lane for a damage number or popup: the player or enemy it was spawned on. */
export function guessHitTextZ(player, zombies, x, y) {
  let best = hitTextScore(player, x, y);
  let bestZ = player?.z || 0;
  for (let i = 0, n = zombies ? zombies.length : 0; i < n; i++) {
    const d = hitTextScore(zombies[i], x, y);
    if (d < best) {
      best = d;
      bestZ = zombies[i].z || 0;
    }
  }
  return Number.isFinite(bestZ) ? bestZ : 0;
}

/**
 * Stamps a depth lane on every damage number and comic popup when it is created
 * (the 2D particle system only knows x/y). Idempotent.
 */
export function installHitTextDepth(particles, getPlayer, getZombies) {
  if (!particles || particles._hitTextDepthInstalled) return particles;
  particles._hitTextDepthInstalled = true;
  const stamp = (listName, name) => {
    const orig = particles[name];
    if (typeof orig !== 'function') return;
    particles[name] = function stampedHitText(x, y, ...rest) {
      const list = this[listName];
      const before = list ? list.length : 0;
      const res = orig.call(this, x, y, ...rest);
      const after = this[listName];
      if (after && after.length > 0 && after.length >= before) {
        const item = after[after.length - 1];
        if (item && !Number.isFinite(item.z)) item.z = guessHitTextZ(getPlayer?.(), getZombies?.(), x, y);
      }
      return res;
    };
  };
  stamp('damageTexts', 'addDamageText');
  stamp('comicPopups', 'addComicPopup');
  return particles;
}

/** 2D-only particle kinds: the 3D edition never draws them (it draws its own voxels). */
export const PARTICLES_2D_ONLY = Object.freeze([
  'createHitSparks', 'createZombieSplatter', 'createDust', 'createStickLimbExplosion',
  'addSlashArc', 'createAwakeningAura', 'createPencilLeadTrail'
]);

/**
 * In 3D every hit used to build these 2D particles and throw them away (the 3D
 * particle budget is 0), about 600 short-lived objects for one crowd hit.
 * Replaces them with no-ops on the shared particle system. Idempotent.
 */
export function silence2DOnlyParticles(particles) {
  if (!particles || particles._2dOnlySilenced) return particles;
  particles._2dOnlySilenced = true;
  const noop = () => undefined;
  for (const name of PARTICLES_2D_ONLY) {
    if (typeof particles[name] === 'function') particles[name] = noop;
  }
  return particles;
}
