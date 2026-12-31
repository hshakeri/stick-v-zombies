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
import { SOUNDS } from '../../js/engine/audio.js?v=11.7';
import { combat } from '../../js/systems/combat.js?v=11.7';
import { particles } from '../../js/engine/particles.js?v=11.7';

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
// Sounds (recipes for the core sound engine)
// ---------------------------------------------------------------------------
const WOOD = [1, 2.76, 5.4];
const METAL = [1, 1.58, 2.24, 2.92, 4.16, 5.43];

// What each right answer sounds like: a squash, a rip upward, a ping, a clang...
const ANSWER_BODIES = Object.freeze({
  crawler: (s) => { s.noise('lowpass', [1000, 200], 0.12, 0.8); s.tone('sine', [190, 58], 0.12, 0.8); },
  runner: (s) => { s.noise('bandpass', [500, 2600], 0.08, 0.8, { a: 0.05 }); s.tone('sine', [160, 420], 0.1, 0.5, { a: 0.01 }); },
  spitter: (s) => { s.struck(830, [1, 2.4, 3.9], 0.22, 0.6); s.noise('bandpass', [1200, 3000], 0.08, 0.5); },
  shieldbearer: (s) => { s.struck(392, METAL, 0.35, 0.45); s.noise('lowpass', [4200, 400], 0.12, 0.7); },
  brute: (s) => { s.tone('sine', [110, 34], 0.3, 0.9); s.struck(150, WOOD, 0.12, 0.5); s.noise('lowpass', [1500, 160], 0.2, 0.6); },
  boom_bug: (s) => { s.tone('sine', [150, 640], 0.09, 0.8, { a: 0.01 }); s.noise('bandpass', 1500, 0.05, 0.5); },
  stalker: (s) => { s.noise('bandpass', [3600, 700], 0.1, 0.7, { a: 0.03 }); s.tone('sine', [900, 220], 0.12, 0.4); },
  doorman: (s) => { s.struck(247, METAL, 0.5, 0.45); s.tone('sine', [120, 38], 0.22, 0.8); s.noise('lowpass', [5000, 300], 0.16, 0.7); }
});
const ANSWER_STEPS = Object.freeze({ crawler: 0, runner: 1, spitter: 2, shieldbearer: 0, brute: -1, boom_bug: 3, stalker: 2, doorman: 1 });

// Same format as the engine's own recipes: [rank, level, shortest gap, recipe, drive].
Object.assign(SOUNDS, {
  Footstep: [0, 0.24, 0.115, (s, { floor, speed }) => {
    const v = 0.35 + 0.65 * speed;
    s.tone('sine', [floor.note, floor.note * 0.45], 0.05, v);
    s.noise('bandpass', [floor.grit, floor.grit * 0.6], 0.04, v * 0.8);
  }],
  // The room answers now and then: a pencil tick, a glass ring, a rustle of slides.
  Surface: [0, 0.42, 0.185, (s, kind) => {
    if (kind === 'pencil') s.struck(1500, WOOD, 0.035, 0.5, { at: 0.022 });
    else if (kind === 'glass') s.struck(1650, [1, 1.99, 3.2], 0.16, 0.3, { at: 0.016 });
    else for (const at of [0.024, 0.068]) s.noise('bandpass', 2600, 0.05, 0.6, { at });
  }],
  CritCrack: [1, 0.63, 0.05, (s) => {
    s.struck(640, WOOD, 0.08, 0.6);
    s.noise('highpass', 2400, 0.025, 0.6);
    s.tone('sine', [140, 42], 0.16, 0.8);
  }],
  // Knockouts climb the song's own scale, so a streak plays a little tune.
  KillPop: [1, 0.5, 0.04, (s, streak) => {
    const hz = s.note(Math.min(9, streak - 1));
    s.tone('sine', [hz * 0.5, hz], 0.03, 0.6, { a: 0.004 });
    s.struck(hz, [1, 3.9], 0.16, 0.6, { at: 0.02 });
    s.noise('bandpass', 2600, 0.014, 0.4);
  }],
  MultiKill: [2, 0.65, 0.4, (s, count) => {
    const top = count >= 5 ? 5 : 3;
    [0, 2, top].forEach((n, i) => {
      s.brass(s.note(n - 5), i === 2 ? 0.34 : 0.08, 0.34, i * 0.065);
      s.bell(n, 0.4, 0.26, i * 0.065);
    });
  }],
  Answer: [2, 0.25, 0.09, (s, type) => {
    ANSWER_BODIES[type](s);
    s.bell(ANSWER_STEPS[type] + 2, 0.22, 0.34, 0.06);
    s.bell(ANSWER_STEPS[type] + 5, 0.45, 0.42, 0.14);
  }, true]
});

const SURFACES = Object.freeze({ 1: 'pencil', 34: 'pencil', 12: 'glass', 29: 'glass', 31: 'slides' });

/**
 * Replaces the core's two fixed punch sounds with a varied one and adds the footsteps, the
 * crit crack, kill pop, answers and multi-kill stinger. Install before the hit budget
 * (installGameFeel) so the budget still thins stacked punches.
 */
export function installJuiceSounds(audio, getCombo = () => combat.combo) {
  if (!audio || audio._juiceSoundsInstalled) return false;
  audio._juiceSoundsInstalled = true;
  audio.playFootstep = function playFootstep(floor, right, speed) {
    this.sound('Footstep', { floor, speed }, { pitch: right ? 1.05 : 0.95, pan: right ? 0.08 : -0.08 });
  };
  audio.playPunch = function playPunchVaried(type = 'light', stage) {
    if (!this.ctx) return;
    const semis = Math.min(COMBO_PITCH_MAX, Math.floor((Number(getCombo()) || 0) / COMBO_PITCH_STEP));
    const played = this.sound('Punch', type, { pitch: 2 ** (semis / 12) * (1 + (Math.random() * 2 - 1) * PUNCH_PITCH_JITTER) });
    if (played && SURFACES[stage]) this.sound('Surface', SURFACES[stage]);
  };
  audio.playCritCrack = function playCritCrack() { this.sound('CritCrack'); };
  audio.playKillPop = function playKillPop(streak = 1) { this.sound('KillPop', streak); };
  audio.playMultiKill = function playMultiKill(count = 3) { this.sound('MultiKill', count); };
  /** The right answer to an enemy's attack: what happened, then two bells going up. */
  audio.playAnswer = function playAnswer(type) { if (ANSWER_BODIES[type]) this.sound('Answer', type); };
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
