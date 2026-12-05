// ============================================================================
// Hit-feedback budget for both editions (2D and 3D).
//
// One swing into a packed crowd used to fire every effect once per enemy in the
// same frame: nine copies of the death sound stacked into one loud blast, twenty
// damage numbers piled on top of each other, and a dozen spark bursts and
// shockwave rings hid the fight. Kills from several sources in one frame also
// summed their screen shake, so a crowd fight pinned the camera at full shake.
//
// This layer keeps the first hits of a frame at full strength and thins the
// rest: a combat sound plays at most once per short window, effects have a
// per-frame budget, and the shake added in one frame grows less than linearly.
// It wraps the shared singletons, so the core engine stays untouched.
// ============================================================================

/** Combat sounds that stack badly when many enemies are hit at once. */
export const THROTTLED_SOUNDS = Object.freeze([
  'playPunch', 'playHit', 'playFinisherImpact', 'playSlash', 'playDarkBladeSlash', 'playBassDrop',
  'playZombieGroan', 'playZombieDeath', 'playRunnerScreech', 'playAcidSizzle', 'playSpitterSpit',
  'playBruteStomp', 'playAnvilHit', 'playInkPickup', 'playLaserZap', 'playTeleportZap', 'playLand'
]);
export const SAME_SOUND_WINDOW_MS = 45;

/** Calls per frame that play in full; later calls in the same frame are dropped. */
export const EFFECT_FRAME_BUDGET = Object.freeze({
  addDamageText: 6,
  createHitSparks: 6,
  createZombieSplatter: 5,
  createStickLimbExplosion: 3,
  addShockwave: 4,
  addSlashArc: 4,
  addComicPopup: 2
});
export const CRIT_TEXT_EXTRA = 2;          // a crit number still shows after the plain ones run out
export const BIG_SHOCKWAVE_RADIUS = 200;   // boss-sized rings are never dropped

export const FRAME_SHAKE_FULL = 0.35;      // shake added in one frame counts in full up to here...
export const FRAME_SHAKE_TAIL = 0.25;      // ...and only this share of anything beyond it

const nowMs = () => (globalThis.performance?.now?.() ?? Date.now());

/** Same-name combat sounds closer together than SAME_SOUND_WINDOW_MS play once. */
export function installSoundBudget(audio, clock = nowMs) {
  if (!audio || audio._soundBudgetInstalled) return audio;
  audio._soundBudgetInstalled = true;
  const lastPlayed = new Map();
  for (const name of THROTTLED_SOUNDS) {
    const orig = audio[name];
    if (typeof orig !== 'function') continue;
    audio[name] = function playWithBudget(...args) {
      const t = clock();
      const last = lastPlayed.get(name);
      if (last !== undefined && t - last >= 0 && t - last < SAME_SOUND_WINDOW_MS) return undefined;
      lastPlayed.set(name, t);
      return orig.apply(this, args);
    };
  }
  return audio;
}

/**
 * Per-frame effect budget on the shared particle system. The frame boundary is
 * particles.update, which both editions call once per simulated frame.
 */
export function installEffectBudget(particles) {
  if (!particles || particles._effectBudgetInstalled || typeof particles.update !== 'function') return particles;
  particles._effectBudgetInstalled = true;
  const used = Object.create(null);
  let critTexts = 0;
  const resetFrame = () => {
    for (const key in used) used[key] = 0;
    critTexts = 0;
  };
  const origUpdate = particles.update;
  particles.update = function updateWithEffectBudget(dt) {
    resetFrame();
    return origUpdate.call(this, dt);
  };
  for (const name of Object.keys(EFFECT_FRAME_BUDGET)) {
    const orig = particles[name];
    if (typeof orig !== 'function') continue;
    const budget = EFFECT_FRAME_BUDGET[name];
    used[name] = 0;
    particles[name] = function effectWithBudget(...args) {
      if (name === 'addShockwave' && (args[2] || 0) >= BIG_SHOCKWAVE_RADIUS) return orig.apply(this, args);
      if (used[name] >= budget) {
        // A crit number is the one the player is looking for: let a couple through.
        if (name !== 'addDamageText' || !args[3] || critTexts >= CRIT_TEXT_EXTRA) return undefined;
        critTexts++;
      }
      used[name]++;
      if (name === 'addDamageText') keepBannersOnScreen(this);
      return orig.apply(this, args);
    };
  }
  particles._resetEffectBudget = resetFrame;
  return particles;
}

/**
 * Banners ("TITAN ENRAGED!") share the capped damage-number list, which drops
 * its oldest entry when full, so a crowd of hit numbers pushed them off within
 * a quarter second. Make room by dropping the oldest plain number instead.
 */
export function keepBannersOnScreen(particles) {
  const list = particles?.damageTexts;
  const cap = particles?.maxDamageTexts;
  if (!Array.isArray(list) || !(cap > 0) || list.length < cap || !list[0]?.isBanner) return false;
  for (let i = 1; i < list.length; i++) {
    if (!list[i]?.isBanner) {
      list.splice(i, 1);
      return true;
    }
  }
  return false;
}

/**
 * Shake from many sources in one frame: full strength up to FRAME_SHAKE_FULL,
 * then only FRAME_SHAKE_TAIL of the rest. A single big shake (a boss roar)
 * still lands in full. The frame boundary is camera.update.
 */
export function installShakeBudget(camera) {
  if (!camera || camera._shakeBudgetInstalled || typeof camera.addShake !== 'function') return camera;
  camera._shakeBudgetInstalled = true;
  let frameShake = 0;
  const origAddShake = camera.addShake;
  camera.addShake = function addShakeWithBudget(amount = 0.3, ...rest) {
    if (!Number.isFinite(amount) || amount <= 0) return origAddShake.call(this, amount, ...rest);
    const before = frameShake;
    frameShake += amount;
    const allowedBefore = before <= FRAME_SHAKE_FULL ? before : FRAME_SHAKE_FULL + (before - FRAME_SHAKE_FULL) * FRAME_SHAKE_TAIL;
    const allowedAfter = frameShake <= FRAME_SHAKE_FULL ? frameShake : FRAME_SHAKE_FULL + (frameShake - FRAME_SHAKE_FULL) * FRAME_SHAKE_TAIL;
    const granted = Math.max(allowedAfter - allowedBefore, before === 0 ? amount : 0);
    if (granted <= 0) return undefined;
    return origAddShake.call(this, granted, ...rest);
  };
  if (typeof camera.update === 'function') {
    const origUpdate = camera.update;
    camera.update = function updateWithShakeBudget(...args) {
      frameShake = 0;
      return origUpdate.apply(this, args);
    };
  }
  return camera;
}

/** One-call setup used by both editions. */
export function installHitBudget({ audio = null, particles = null, camera = null } = {}) {
  installSoundBudget(audio);
  installEffectBudget(particles);
  installShakeBudget(camera);
}
