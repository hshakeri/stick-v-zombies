// ============================================================================
// Combat juice for both editions (2D and 3D): vibration, a directional camera
// kick, livelier impact sounds and brief impact flashes. Like the other shared
// layers it wraps the core singletons, so the core engine stays untouched.
//
// - Vibration: gamepad rumble (Gamepad.vibrationActuator) and phone vibration
//   (navigator.vibrate on touch screens). Every screen shake drives it, so a
//   slam across the arena buzzes less than one at your feet, and hits, kills,
//   getting hurt and boss moments add their own pulses. At most one pulse a
//   frame, and phones at most one every HAPTIC_PHONE_GAP_MS. A pause-menu
//   button turns it off.
// - Camera kick: a short springy push along the blow (your hits push the view
//   the way you strike, a hit on you pushes it the way you are thrown, slams
//   bump it down), on top of the random shake, scaled for reduced motion.
// - Sounds: punches vary in pitch and climb with the combo; crits add a bright
//   crack; kills a pop that climbs through a multi-kill; three or more kills in
//   a burst play a stinger under a comic "KO" popup.
// - Flashes: a quick full-screen tint on crit kills, getting hurt, boss
//   arrivals, phase changes and boss defeats. Never closer than FLASH_MIN_GAP
//   (about two a second at most), and off with reduced effects or
//   prefers-reduced-motion.
// ============================================================================
import { combat } from '../../js/systems/combat.js?v=10.7';
import { particles } from '../../js/engine/particles.js?v=10.7';

export const JUICE_VIBRATION_SETTING = 'vibration';
export const HAPTIC_PHONE_GAP_MS = 70;
export const HAPTIC_TRAUMA_RISE = 0.04;   // shake added in one frame that starts a rumble
export const FLASH_MIN_GAP = 0.45;        // s between impact flashes
export const FLASH_DECAY = 6;             // flash alpha lost per second
export const KICK_OMEGA = 34;             // camera kick spring (rad/s)
export const KICK_ZETA = 0.45;            // a little overshoot reads as a thud
export const KICK_MAX = 22;               // px
export const HEAVY_STRIKE = 45;           // damage that counts as a heavy hit
export const CRIT_KILL_WINDOW = 0.12;     // s: a kill this soon after a crit is a crit kill
export const MULTI_KILL_WINDOW = 0.5;     // s
export const MULTI_KILL_MIN = 3;
export const COMBO_PITCH_STEP = 4;        // combo hits per semitone of punch pitch
export const COMBO_PITCH_MAX = 7;         // semitones (a fifth)
export const PUNCH_PITCH_JITTER = 0.06;

/** Camera kick sizes (px). */
export const KICK = Object.freeze({ hit: 3, heavy: 7, crit: 10, hurt: 13, slam: 8, bossDown: 15 });

/** Haptic pulse per event: strength 0..1 and duration in ms. */
export const PULSES = Object.freeze({
  hit: Object.freeze({ strength: 0.18, ms: 24 }),
  heavy: Object.freeze({ strength: 0.45, ms: 45 }),
  crit: Object.freeze({ strength: 0.6, ms: 60 }),
  kill: Object.freeze({ strength: 0.35, ms: 40 }),
  multiKill: Object.freeze({ strength: 0.75, ms: 110 }),
  hurt: Object.freeze({ strength: 0.85, ms: 120 }),
  boss: Object.freeze({ strength: 0.7, ms: 260 }),
  phase: Object.freeze({ strength: 0.9, ms: 320 }),
  bossDown: Object.freeze({ strength: 1, ms: 520 }),
  clear: Object.freeze({ strength: 0.3, ms: 90 })
});

/** Full-screen flash per event. */
export const FLASHES = Object.freeze({
  critKill: Object.freeze({ color: '#ffffff', alpha: 0.14 }),
  hurt: Object.freeze({ color: '#ff1e3c', alpha: 0.12 }),
  boss: Object.freeze({ color: '#7f1d1d', alpha: 0.2 }),
  phase: Object.freeze({ color: '#ff2d55', alpha: 0.22 }),
  bossDown: Object.freeze({ color: '#ffffff', alpha: 0.3 })
});

// Peak displacement of the kick spring per unit of starting speed (times omega).
const KICK_WD = Math.sqrt(1 - KICK_ZETA * KICK_ZETA);
const KICK_PEAK_TIME = Math.atan(KICK_WD / KICK_ZETA) / KICK_WD;
const KICK_PEAK = Math.exp(-KICK_ZETA * KICK_PEAK_TIME) * Math.sin(KICK_WD * KICK_PEAK_TIME) / KICK_WD;
const KICK_SPEED_PER_PX = KICK_OMEGA / KICK_PEAK;

const clamp = (v, lo, hi) => (v < lo ? lo : (v > hi ? hi : v));

function motionPreference(media) {
  try {
    return media?.('(prefers-reduced-motion: reduce)');
  } catch {
    return null;
  }
}

export class CombatJuice {
  constructor({ audio = null, camera = null, nav = globalThis.navigator, media = globalThis.matchMedia } = {}) {
    this.audio = audio;
    this.camera = camera;
    this.nav = nav || null;
    // A live MediaQueryList follows preference changes without a query per frame.
    this.motionQuery = motionPreference(media);
    this.hapticsEnabled = true;
    let coarse = false;
    try {
      coarse = media?.('(pointer: coarse)')?.matches === true;
    } catch {
      coarse = false;
    }
    this.isTouch = coarse;
    this.clock = 0;
    this.pending = null;
    this.lastPhoneMs = -Infinity;
    this.lastTrauma = 0;
    this.kick = { x: 0, y: 0, vx: 0, vy: 0, appliedX: 0, appliedY: 0 };
    this.flash = { alpha: 0, color: '#ffffff' };
    this.lastFlashAt = -Infinity;
    this.lastCritAt = -Infinity;
    this.recentKills = [];
    this.lastMultiAt = -Infinity;
    this.player = null;
    this.lastHp = null;
    this.stats = { pulses: 0, phone: 0, rumble: 0, flashes: 0, kicks: 0, multiKills: 0 };
  }

  setHapticsEnabled(on) {
    this.hapticsEnabled = Boolean(on);
    if (!this.hapticsEnabled) {
      this.pending = null;
      if (this.isTouch && typeof this.nav?.vibrate === 'function') {
        try { this.nav.vibrate(0); } catch { /* ignore */ }
      }
    }
  }

  /** Visual effects (flashes) stay off with reduced effects or reduced motion. */
  get visualsReduced() {
    return particles.reducedEffects === true || this.motionQuery?.matches === true;
  }

  /** Queues a haptic pulse; pulses in one frame merge into the strongest. */
  pulse(p) {
    if (!p || !this.hapticsEnabled) return;
    const strength = clamp(Number(p.strength) || 0, 0, 1);
    const ms = clamp(Number(p.ms) || 0, 0, 800);
    if (strength <= 0 || ms <= 0) return;
    if (!this.pending) this.pending = { strength, ms };
    else {
      this.pending.strength = Math.max(this.pending.strength, strength);
      this.pending.ms = Math.max(this.pending.ms, ms);
    }
  }

  /** Adds a springy camera push of about `px` pixels along (dx, dy). */
  kickAlong(dx, dy, px) {
    const len = Math.hypot(dx, dy);
    if (!(len > 0) || !(px > 0)) return;
    const k = this.kick;
    const vmax = KICK_MAX * KICK_SPEED_PER_PX;
    k.vx = clamp(k.vx + (dx / len) * px * KICK_SPEED_PER_PX, -vmax, vmax);
    k.vy = clamp(k.vy + (dy / len) * px * KICK_SPEED_PER_PX, -vmax, vmax);
    this.stats.kicks++;
  }

  flashFor(kind) {
    const f = FLASHES[kind];
    if (!f || this.visualsReduced) return false;
    if (this.clock - this.lastFlashAt < FLASH_MIN_GAP) return false;
    this.flash.color = f.color;
    this.flash.alpha = Math.max(this.flash.alpha, f.alpha);
    this.lastFlashAt = this.clock;
    this.stats.flashes++;
    return true;
  }

  // -------------------------------------------------------------------------
  // Events
  // -------------------------------------------------------------------------

  /** The player (or a player shot) landed `applied` damage on `hitCount` targets. */
  strike(applied, hitCount = 1, isCrit = false) {
    const tier = isCrit ? 'crit' : ((Number(applied) || 0) >= HEAVY_STRIKE ? 'heavy' : 'hit');
    this.pulse(PULSES[tier]);
    const facing = this.player?.facing || 1;
    this.kickAlong(facing, 0, KICK[tier]);
    if (isCrit) {
      this.lastCritAt = this.clock;
      this.audio?.playCritCrack?.();
    }
  }

  kill(enemy) {
    const t = this.clock;
    const kills = this.recentKills;
    while (kills.length && t - kills[0] > MULTI_KILL_WINDOW) kills.shift();
    kills.push(t);
    this.audio?.playKillPop?.(kills.length);
    this.pulse(PULSES.kill);
    if (t - this.lastCritAt <= CRIT_KILL_WINDOW) this.flashFor('critKill');
    if (kills.length >= MULTI_KILL_MIN && t - this.lastMultiAt > MULTI_KILL_WINDOW) {
      this.lastMultiAt = t;
      this.stats.multiKills++;
      this.audio?.playMultiKill?.(kills.length);
      this.pulse(PULSES.multiKill);
      if (enemy && Number.isFinite(enemy.x) && Number.isFinite(enemy.y)) {
        particles.addComicPopup?.(enemy.x, enemy.y - 70, kills.length >= 5 ? 'MEGA KO!' : 'MULTI KO!', '#7c3aed', '#fde047');
      }
    }
  }

  hurt(amount, dir = 0) {
    this.pulse(PULSES.hurt);
    this.kickAlong(dir || -(this.player?.facing || 1), -0.25, KICK.hurt * clamp((Number(amount) || 0) / 25, 0.6, 1.4));
    this.flashFor('hurt');
  }

  /** Boss arrival, phase change, defeat or a cleared wave (from the music director). */
  cue(kind) {
    if (kind === 'clear') {
      this.pulse(PULSES.clear);
      return;
    }
    if (!PULSES[kind]) return;
    this.pulse(PULSES[kind]);
    this.kickAlong(0, 1, kind === 'bossDown' ? KICK.bossDown : KICK.slam);
    this.flashFor(kind);
  }

  // -------------------------------------------------------------------------
  // Per frame (real dt)
  // -------------------------------------------------------------------------
  update(dt, player = null) {
    const step = clamp(Number(dt) || 0, 0, 0.25);
    this.clock += step;

    // Getting hurt, from the player's HP (knockback sets vx the way you are thrown).
    if (player !== this.player) {
      this.player = player;
      this.lastHp = player ? player.hp : null;
    } else if (player && Number.isFinite(player.hp)) {
      if (this.lastHp !== null && player.hp < this.lastHp && !player.isDead) {
        this.hurt(this.lastHp - player.hp, Math.sign(player.vx || 0));
      }
      this.lastHp = player.hp;
    }

    // Every shake rumbles, in proportion to how much shake this frame added.
    const trauma = Number(this.camera?.trauma) || 0;
    const rise = trauma - this.lastTrauma;
    if (rise > HAPTIC_TRAUMA_RISE) this.pulse({ strength: Math.min(1, 0.2 + rise * 1.4), ms: 30 + rise * 220 });
    this.lastTrauma = trauma;

    if (this.flash.alpha > 0) {
      this.flash.alpha = Math.max(0, this.flash.alpha - FLASH_DECAY * step);
    }

    if (this.pending) {
      const p = this.pending;
      this.pending = null;
      this.playHaptic(p.strength, p.ms);
    }
  }

  playHaptic(strength, ms) {
    if (!this.hapticsEnabled) return false;
    const s = clamp(strength, 0, 1);
    const d = Math.round(clamp(ms, 10, 600));
    let played = false;
    let pads = [];
    try {
      pads = this.nav?.getGamepads?.() || [];
    } catch {
      pads = [];
    }
    for (let i = 0; i < pads.length; i++) {
      const actuator = pads[i]?.vibrationActuator;
      if (typeof actuator?.playEffect !== 'function') continue;
      try {
        const res = actuator.playEffect('dual-rumble', {
          startDelay: 0,
          duration: d,
          strongMagnitude: s,
          weakMagnitude: Math.min(1, 0.25 + s * 0.6)
        });
        res?.catch?.(() => {});
        played = true;
        this.stats.rumble++;
      } catch { /* unsupported effect */ }
    }
    // Phones cannot vary strength, so a weak pulse is a shorter tick. Browsers
    // ignore vibrate() before the first tap, so wait for one.
    const nowMs = this.clock * 1000;
    const activated = this.nav?.userActivation ? this.nav.userActivation.hasBeenActive === true : true;
    if (this.isTouch && activated && typeof this.nav?.vibrate === 'function' && nowMs - this.lastPhoneMs >= HAPTIC_PHONE_GAP_MS) {
      try {
        this.nav.vibrate(Math.max(12, Math.round(d * (0.35 + 0.65 * s))));
        this.lastPhoneMs = nowMs;
        played = true;
        this.stats.phone++;
      } catch { /* blocked */ }
    }
    if (played) this.stats.pulses++;
    return played;
  }
}

/** Advances the kick spring by dt with the exact damped-spring solution (no step-size drift). */
export function stepKick(k, dt) {
  const h = clamp(Number(dt) || 0, 0, 0.1);
  if (h > 0) {
    const a = KICK_ZETA * KICK_OMEGA;
    const wd = KICK_OMEGA * KICK_WD;
    const decay = Math.exp(-a * h);
    const cos = Math.cos(wd * h);
    const sin = Math.sin(wd * h);
    const w2 = KICK_OMEGA * KICK_OMEGA;
    const nx = decay * (k.x * cos + ((k.vx + a * k.x) / wd) * sin);
    const nvx = decay * (k.vx * cos - ((a * k.vx + w2 * k.x) / wd) * sin);
    const ny = decay * (k.y * cos + ((k.vy + a * k.y) / wd) * sin);
    const nvy = decay * (k.vy * cos - ((a * k.vy + w2 * k.y) / wd) * sin);
    k.x = nx;
    k.vx = nvx;
    k.y = ny;
    k.vy = nvy;
  }
  if (Math.abs(k.x) < 0.01 && Math.abs(k.vx) < 0.05) k.x = k.vx = 0;
  if (Math.abs(k.y) < 0.01 && Math.abs(k.vy) < 0.05) k.y = k.vy = 0;
  k.x = clamp(k.x, -KICK_MAX, KICK_MAX);
  k.y = clamp(k.y, -KICK_MAX, KICK_MAX);
}

/**
 * Layers the kick onto the camera's shake offset, which both editions already
 * draw (2D through camera.apply, 3D through camera2D.shakeOffsetX/Y). The last
 * frame's kick comes off before the camera eases its own shake, so the two
 * never feed into each other.
 */
export function installCameraKick(camera, juice) {
  if (!camera || !juice || camera._juiceKickInstalled || typeof camera.update !== 'function') return false;
  camera._juiceKickInstalled = true;
  const k = juice.kick;
  const origUpdate = camera.update;
  camera.update = function updateWithKick(dt, ...rest) {
    this.shakeOffsetX = (this.shakeOffsetX || 0) - k.appliedX;
    this.shakeOffsetY = (this.shakeOffsetY || 0) - k.appliedY;
    const res = origUpdate.call(this, dt, ...rest);
    stepKick(k, dt);
    const scale = Number.isFinite(this.motionScale) ? this.motionScale : 1;
    k.appliedX = k.x * scale;
    k.appliedY = k.y * scale;
    this.shakeOffsetX += k.appliedX;
    this.shakeOffsetY += k.appliedY;
    return res;
  };
  const settle = () => {
    k.x = k.y = k.vx = k.vy = 0;
    k.appliedX = k.appliedY = 0;
  };
  for (const name of ['snapTo', 'clearTransient']) {
    const orig = camera[name];
    if (typeof orig !== 'function') continue;
    camera[name] = function settleKick(...args) {
      settle();
      return orig.apply(this, args);
    };
  }
  return true;
}

// ---------------------------------------------------------------------------
// Sounds (procedural, on the core AudioContext and SFX bus)
// ---------------------------------------------------------------------------
function tone(audio, { type = 'sine', from, to, start = 0, dur, vol }) {
  const ctx = audio.ctx;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audio.sfxGain);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const ANSWER_VOICES = Object.freeze({
  crawler: { wave: 'sine', body: 210, bodyTo: 48, grit: 520, note: 523.25, step: 1.5 },
  runner: { wave: 'triangle', body: 300, bodyTo: 900, grit: 2600, note: 659.25, step: 4 / 3 },
  spitter: { wave: 'sine', body: 420, bodyTo: 1250, grit: 3400, note: 587.33, step: 1.5 },
  shieldbearer: { wave: 'square', body: 760, bodyTo: 190, grit: 5200, note: 493.88, step: 4 / 3 },
  brute: { wave: 'triangle', body: 120, bodyTo: 36, grit: 340, note: 392, step: 1.5 },
  boom_bug: { wave: 'sawtooth', body: 160, bodyTo: 620, grit: 1500, note: 698.46, step: 1.5 },
  stalker: { wave: 'triangle', body: 980, bodyTo: 330, grit: 4200, note: 622.25, step: 1.5 },
  warden: { wave: 'square', body: 520, bodyTo: 90, grit: 4600, note: 440, step: 2 }
});

/**
 * Replaces the core's two fixed punch sounds with a varied one and adds the
 * crit crack, kill pop and multi-kill stinger. Install before the hit budget
 * (installGameFeel) so the budget still thins stacked punches.
 */
export function installJuiceSounds(audio, getCombo = () => combat.combo) {
  if (!audio || audio._juiceSoundsInstalled) return false;
  audio._juiceSoundsInstalled = true;
  const lastAt = new Map();
  const gap = (name, ms) => {
    const now = audio.ctx?.currentTime ?? 0;
    const last = lastAt.get(name);
    if (last !== undefined && (now - last) * 1000 < ms) return false;
    lastAt.set(name, now);
    return true;
  };
  const ready = () => audio.enabled !== false && audio.ctx && audio.sfxGain;

  audio.playFootstep = function playFootstep(floor, right, speed) {
    if (!ready() || !gap('step', 115)) return;
    try {
      const pitch = right ? 1.06 : 0.94;
      const volume = 0.035 + 0.055 * speed;
      tone(this, { type: 'triangle', from: floor.note * pitch, to: floor.note * 0.4, dur: 0.055, vol: volume });
      this.createNoiseBurst?.(0.045, volume * 0.8, floor.grit * pitch);
    } catch { /* audio unavailable */ }
  };

  // Keep the low punch intact. Only an occasional, short top layer changes
  // with the room, on the SFX bus so it can never unmute a silent game.
  let accent = 0;
  audio.playPunch = function playPunchVaried(type = 'light', stage) {
    if (!ready()) return;
    try {
      this.resume?.();
      const combo = Number(getCombo()) || 0;
      const semis = Math.min(COMBO_PITCH_MAX, Math.floor(combo / COMBO_PITCH_STEP));
      const pitch = 2 ** (semis / 12) * (1 + (Math.random() * 2 - 1) * PUNCH_PITCH_JITTER);
      if (type === 'heavy') {
        tone(this, { type: 'triangle', from: 240 * pitch, to: 38, dur: 0.17, vol: 0.8 });
        tone(this, { type: 'sine', from: 95, to: 42, dur: 0.22, vol: 0.55 }); // sub thump
        this.createNoiseBurst?.(0.09, 0.48, 900 * pitch);
      } else {
        tone(this, { type: 'sine', from: 340 * pitch, to: 72 * pitch, dur: 0.085, vol: 0.58 });
        this.createNoiseBurst?.(0.04, 0.24, 1400 * pitch);
      }
      if (!stage || !gap('surface', 185)) return;
      const bend = [1, 1.07, .94][accent++ % 3];
      if (stage === 1 || stage === 34) {
        tone(this, { type: 'triangle', from: 2350 * bend, to: 660, start: .022, dur: .038, vol: .1 });
      } else if (stage === 12 || stage === 29) {
        tone(this, { from: 1650 * bend, to: 1610 * bend, start: .016, dur: .14, vol: .068 });
        tone(this, { from: 3290 * bend, to: 3230 * bend, start: .016, dur: .07, vol: .032 });
      } else if (stage === 31) {
        this.createNoiseBurst?.(.043, .14, 3200 * bend, this.sfxGain, this.ctx.currentTime + .024);
        this.createNoiseBurst?.(.063, .11, 1870 * bend, this.sfxGain, this.ctx.currentTime + .068);
      }
    } catch { /* audio unavailable */ }
  };

  audio.playCritCrack = function playCritCrack() {
    if (!ready() || !gap('crit', 50)) return;
    try {
      this.resume?.();
      tone(this, { type: 'square', from: 1900, to: 820, dur: 0.07, vol: 0.12 });
      this.createNoiseBurst?.(0.03, 0.32, 4200);
    } catch { /* audio unavailable */ }
  };

  audio.playKillPop = function playKillPop(streak = 1) {
    if (!ready() || !gap('kill', 40)) return;
    try {
      this.resume?.();
      const lift = 2 ** (Math.min(6, Math.max(0, streak - 1)) * 2 / 12);
      tone(this, { type: 'triangle', from: 620 * lift, to: 330 * lift, dur: 0.09, vol: 0.28 });
      this.createNoiseBurst?.(0.03, 0.16, 2600);
    } catch { /* audio unavailable */ }
  };

  // The right answer to an enemy's attack: two quick notes of its own per kind, up for a
  // clean read, over a body that says what happened (a squash, a clang, a pop).
  audio.playAnswer = function playAnswer(type) {
    const v = ANSWER_VOICES[type];
    if (!v || !ready() || !gap('answer', 90)) return;
    try {
      this.resume?.();
      tone(this, { type: v.wave, from: v.body, to: v.bodyTo, dur: 0.16, vol: 0.4 });
      this.createNoiseBurst?.(0.06, 0.26, v.grit);
      tone(this, { type: 'square', from: v.note, to: v.note, start: 0.05, dur: 0.07, vol: 0.12 });
      tone(this, { type: 'square', from: v.note * v.step, to: v.note * v.step, start: 0.12, dur: 0.13, vol: 0.14 });
    } catch { /* audio unavailable */ }
  };

  audio.playMultiKill = function playMultiKill(count = 3) {
    if (!ready() || !gap('multi', 400)) return;
    try {
      this.resume?.();
      const root = count >= 5 ? 1046.5 : 523.25; // C6 or C5
      [1, 1.26, 1.5].forEach((ratio, i) => {
        tone(this, { type: 'square', from: root * ratio, to: root * ratio, start: i * 0.055, dur: 0.07, vol: 0.13 });
      });
      this.createNoiseBurst?.(0.22, 0.14, 5200);
    } catch { /* audio unavailable */ }
  };
  return true;
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------
let activeJuice = null;

/** The juice the shared combat hooks feed (the edition installed last). */
export function getCombatJuice() {
  return activeJuice;
}

function hookCombat(combatSystem) {
  if (!combatSystem || combatSystem._juiceHooksInstalled) return;
  combatSystem._juiceHooksInstalled = true;
  const origStrike = combatSystem.registerStrike;
  if (typeof origStrike === 'function') {
    combatSystem.registerStrike = function registerStrikeWithJuice(totalApplied, hitCount = 1, isCrit = false, move = '') {
      const res = origStrike.call(this, totalApplied, hitCount, isCrit, move);
      activeJuice?.strike(totalApplied, hitCount, isCrit);
      return res;
    };
  }
  const origKill = combatSystem.registerKill;
  if (typeof origKill === 'function') {
    combatSystem.registerKill = function registerKillWithJuice(enemy) {
      const res = origKill.call(this, enemy);
      activeJuice?.kill(enemy);
      return res;
    };
  }
}

/**
 * Sets up the juice for one edition. Call before installGameFeel so the hit
 * budget wraps the new punch sound; then hand the music director to
 * listenToMusic so boss moments get their pulse, kick and flash.
 */
export function installCombatJuice({ audio = null, camera = null, save = null, nav, media } = {}) {
  const juice = new CombatJuice({ audio, camera, nav, media });
  if (typeof save?.getSetting === 'function') juice.setHapticsEnabled(save.getSetting(JUICE_VIBRATION_SETTING, true) !== false);
  installJuiceSounds(audio);
  installCameraKick(camera, juice);
  hookCombat(combat);
  activeJuice = juice;
  return juice;
}

export function listenToMusic(juice, director) {
  if (!juice || typeof director?.addCueListener !== 'function') return false;
  director.addCueListener((kind) => juice.cue(kind));
  return true;
}

/** Per-frame update, next to senseCombatMusic in both editions (real dt). */
export function senseCombatJuice(juice, dt, player) {
  juice?.update(dt, player || null);
}

/** Draws the impact flash over the world (screen space, under speech and HUD). */
export function drawImpactFlash(ctx, juice, width, height) {
  const f = juice?.flash;
  if (!ctx || !f || !(f.alpha > 0.01)) return;
  ctx.save();
  ctx.globalAlpha = f.alpha;
  ctx.fillStyle = f.color;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/** Pause-menu button next to the combo cam toggle. */
export function mountVibrationToggle(juice, save, doc = globalThis.document) {
  if (!juice || !doc?.getElementById || !doc.createElement) return null;
  let btn = doc.getElementById('btn-vibration-toggle');
  const sync = () => {
    btn.textContent = `📳 Vibration: ${juice.hapticsEnabled ? 'ON' : 'OFF'}`;
    btn.setAttribute('aria-pressed', String(juice.hapticsEnabled));
  };
  if (!btn) {
    const anchor = doc.getElementById('btn-combo-cam-toggle') || doc.getElementById('btn-effects-toggle');
    if (!anchor?.after) return null;
    btn = doc.createElement('button');
    btn.id = 'btn-vibration-toggle';
    btn.type = 'button';
    btn.className = anchor.className || 'secondary-btn';
    btn.title = 'Phone vibration and gamepad rumble on hits, kills and boss moments';
    anchor.after(btn);
    btn.addEventListener('click', () => {
      juice.setHapticsEnabled(!juice.hapticsEnabled);
      save?.setSetting?.(JUICE_VIBRATION_SETTING, juice.hapticsEnabled);
      sync();
    });
  }
  sync();
  return btn;
}
