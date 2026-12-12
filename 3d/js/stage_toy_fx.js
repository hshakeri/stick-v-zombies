// ============================================================================
// Stage toy feel (shared by the 2D and 3D editions).
//
// Every interactive stage toy gets its own short procedural WebAudio sound so
// triggering one is unmistakable, plus a tiny state machine for tactile
// visuals: a press-in squash when struck, a trigger flash, a cooldown fill,
// and a "ready" pulse and chirp when the cooldown runs out. Slime pads get a
// damped spring. The Sift also gets its Tides cycle (Flow -> Thrive ->
// Endure), a slow, allocation-free atmosphere shift.
//
// Sounds build on the core SoundEngine (audio.ctx / audio.sfxGain /
// audio.noiseBuffer) without touching core code. Each recipe creates at most
// TOY_SFX_NODE_BUDGET (12) short-lived nodes and lasts under 1.6 s.
// This module must never import Three.js (the 2D edition imports it).
// ============================================================================

import { audio } from '../../js/engine/audio.js?v=10.4';

export const TOY_PRESS_TIME = 0.22;       // seconds of press-in squash after a toy is struck
export const TOY_READY_PULSE_TIME = 0.7;  // seconds of "ready" pulse when a cooldown finishes
export const TOY_FLASH_TIME = 0.12;       // seconds of accent flash on the frame a toy fires
export const TOY_SFX_NODE_BUDGET = 12;    // max WebAudio nodes any one toy sound creates
const SFX_MIN_GAP = 0.06;                 // same sound retriggered faster than this is skipped

// Slime pad spring: x'' = -K x - D x'. A bounce sets the velocity to +KICK;
// the squash peaks near 0.2 at ~75 ms, overshoots slightly and settles by ~0.4 s.
export const PAD_SPRING_K = 260;
export const PAD_SPRING_DAMP = 16;
export const PAD_BOUNCE_KICK = 6;

// ---------------------------------------------------------------------------
// Low-level helpers (no allocation beyond the WebAudio nodes themselves)
// ---------------------------------------------------------------------------
const lastPlayedAt = Object.create(null);

function beginSfx(key, gap = SFX_MIN_GAP) {
  if (!audio.enabled || !audio.ctx || !audio.sfxGain) return null;
  const now = audio.ctx.currentTime;
  if (key && lastPlayedAt[key] !== undefined && now - lastPlayedAt[key] < gap) return null;
  if (key) lastPlayedAt[key] = now;
  try { audio.resume?.(); } catch (e) { /* ignore */ }
  return audio.ctx;
}

/** One enveloped oscillator (2 nodes). Returns the oscillator so callers can automate pitch. */
function tone(ctx, type, freq, start, attack, hold, release, peak, dest = audio.sfxGain) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + attack);
  gain.gain.setValueAtTime(peak, start + attack + hold);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + hold + release);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(start);
  osc.stop(start + attack + hold + release + 0.02);
  return osc;
}

/** Filtered noise with an attack/release envelope (3 nodes). Returns the filter for sweeps. */
function noise(ctx, filterType, freq, q, start, attack, release, peak, dest = audio.sfxGain) {
  if (!audio.noiseBuffer) return null;
  const src = ctx.createBufferSource();
  src.buffer = audio.noiseBuffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freq, start);
  filter.Q.setValueAtTime(q, start);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + release);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(start, (start * 7.31) % 1.5);
  src.stop(start + attack + release + 0.02);
  return filter;
}

// ---------------------------------------------------------------------------
// Toy sounds (node counts in brackets; every recipe stays <= 12)
// ---------------------------------------------------------------------------
export const toySfx = {
  /**
   * Sonorous Tide Chime [12]: an inharmonic bell on the current tide's root
   * (f0), a fifth struck just after, a detuned shimmer twin and a soft portal hum.
   */
  tideChime(f0 = SIFT_TIDES[0].f0) {
    const ctx = beginSfx('tideChime');
    if (!ctx) return false;
    const root = f0 > 0 ? f0 : SIFT_TIDES[0].f0;
    try {
      const t = ctx.currentTime;
      tone(ctx, 'sine', root, t, 0.003, 0, 1.4, 0.3);              // [2] fundamental
      tone(ctx, 'sine', root * 2.76, t, 0.003, 0, 0.6, 0.12);      // [2] bell partial
      tone(ctx, 'sine', root * 5.4, t, 0.003, 0, 0.2, 0.06);       // [2] strike glint
      tone(ctx, 'sine', root * 1.004, t, 0.004, 0, 1.2, 0.1);      // [2] shimmer twin
      tone(ctx, 'sine', root * 1.5, t + 0.13, 0.004, 0, 1.1, 0.2); // [2] second strike (fifth)
      const hum = tone(ctx, 'triangle', root * 0.25, t, 0.25, 0.15, 1.0, 0.1); // [2]
      hum.frequency.linearRampToValueAtTime(root * 0.375, t + 1.3);
    } catch (e) { /* audio is decoration */ }
    return true;
  },

  /** YouTube Pause [8]: a tape-stop pitch dive through a closing filter, then the click of the button. */
  videoPause() {
    const ctx = beginSfx('videoPause');
    if (!ctx) return false;
    try {
      const t = ctx.currentTime;
      const filter = ctx.createBiquadFilter();                       // [1]
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2600, t);
      filter.frequency.exponentialRampToValueAtTime(180, t + 0.5);
      filter.connect(audio.sfxGain);
      const osc = tone(ctx, 'sawtooth', 330, t, 0.01, 0.12, 0.42, 0.2, filter); // [2]
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.55);
      noise(ctx, 'highpass', 2800, 0.7, t + 0.56, 0.002, 0.03, 0.3); // [3]
      tone(ctx, 'square', 1400, t + 0.56, 0.002, 0, 0.03, 0.08);     // [2]
    } catch (e) { /* audio is decoration */ }
    return true;
  },

  /** YouTube Pause ending [5]: the play-button click, then a tape-start pitch rise (~0.28 s). */
  videoResume() {
    const ctx = beginSfx('videoResume');
    if (!ctx) return false;
    try {
      const t = ctx.currentTime;
      tone(ctx, 'square', 1500, t, 0.002, 0, 0.025, 0.07);           // [2] click
      const filter = ctx.createBiquadFilter();                       // [1]
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, t);
      filter.frequency.exponentialRampToValueAtTime(3200, t + 0.22);
      filter.connect(audio.sfxGain);
      const osc = tone(ctx, 'sawtooth', 38, t + 0.01, 0.03, 0.1, 0.13, 0.2, filter); // [2]
      osc.frequency.exponentialRampToValueAtTime(300, t + 0.23);
    } catch (e) { /* audio is decoration */ }
    return true;
  },

  /** Spotify Skip [7]: a quick record scratch, a skip click, then a sub-bass drop. */
  trackSkip() {
    const ctx = beginSfx('trackSkip');
    if (!ctx) return false;
    try {
      const t = ctx.currentTime;
      const scratch = noise(ctx, 'bandpass', 700, 4, t, 0.01, 0.2, 0.42); // [3]
      if (scratch) {
        scratch.frequency.exponentialRampToValueAtTime(2600, t + 0.07);
        scratch.frequency.exponentialRampToValueAtTime(500, t + 0.14);
        scratch.frequency.exponentialRampToValueAtTime(1800, t + 0.21);
      }
      tone(ctx, 'square', 1046.5, t + 0.2, 0.002, 0, 0.04, 0.09);    // [2]
      const sub = tone(ctx, 'sine', 120, t + 0.22, 0.01, 0.08, 0.55, 0.55); // [2]
      sub.frequency.exponentialRampToValueAtTime(36, t + 0.8);
    } catch (e) { /* audio is decoration */ }
    return true;
  },

  /** Slides Present [8]: a rising paper swoosh that sweeps across, ending in a page clack. */
  slideWipe() {
    const ctx = beginSfx('slideWipe');
    if (!ctx) return false;
    try {
      const t = ctx.currentTime;
      const swoosh = noise(ctx, 'bandpass', 380, 1.4, t, 0.16, 0.26, 0.36); // [3]
      if (swoosh) swoosh.frequency.exponentialRampToValueAtTime(4200, t + 0.38);
      tone(ctx, 'triangle', 1250, t + 0.4, 0.002, 0, 0.05, 0.16);    // [2]
      noise(ctx, 'lowpass', 900, 0.8, t + 0.4, 0.002, 0.05, 0.22);   // [3]
    } catch (e) { /* audio is decoration */ }
    return true;
  },

  /**
   * Slime pad boing [7, quiet 4]: a wobbly boing whose pitch springs up then settles.
   * pitch scales the whole voice (left pad 0.94, right pad 1.06). quiet = a zombie
   * bounced: 35% volume, no squelch, and its own throttle so it never masks the player's.
   */
  slimeBoing(pitch = 1, quiet = false) {
    const ctx = quiet ? beginSfx('slimeBoingQuiet', 0.12) : beginSfx('slimeBoing');
    if (!ctx) return false;
    const p = pitch > 0 ? pitch : 1;
    const level = quiet ? 0.35 : 1;
    try {
      const t = ctx.currentTime;
      const osc = tone(ctx, 'sine', 170 * p, t, 0.008, 0.05, 0.3, 0.34 * level); // [2]
      osc.frequency.exponentialRampToValueAtTime(540 * p, t + 0.08);
      osc.frequency.exponentialRampToValueAtTime(250 * p, t + 0.3);
      const lfo = ctx.createOscillator();                            // [1]
      const depth = ctx.createGain();                                // [1]
      lfo.frequency.setValueAtTime(26, t);
      depth.gain.setValueAtTime(38 * p, t);
      depth.gain.linearRampToValueAtTime(0, t + 0.34);
      lfo.connect(depth);
      depth.connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + 0.36);
      if (!quiet) noise(ctx, 'lowpass', 500, 1, t, 0.004, 0.06, 0.12); // [3] squelch
    } catch (e) { /* audio is decoration */ }
    return true;
  },

  /** Minecart launch [9]: a heavy kick clunk, one rail clack and a bright two-tone bell. */
  minecartLaunch() {
    const ctx = beginSfx('minecartLaunch');
    if (!ctx) return false;
    try {
      const t = ctx.currentTime;
      const lp = ctx.createBiquadFilter();                           // [1]
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t);
      lp.connect(audio.sfxGain);
      const clunk = tone(ctx, 'square', 120, t, 0.003, 0.01, 0.08, 0.3, lp); // [2]
      clunk.frequency.exponentialRampToValueAtTime(55, t + 0.08);
      noise(ctx, 'lowpass', 1100, 1.2, t + 0.12, 0.002, 0.045, 0.3); // [3]
      // Bell "ding-ding": two partials share one gain struck twice.
      const bell = ctx.createGain();                                 // [1]
      bell.gain.setValueAtTime(0.0001, t);
      bell.gain.linearRampToValueAtTime(0.16, t + 0.02);
      bell.gain.exponentialRampToValueAtTime(0.02, t + 0.16);
      bell.gain.setValueAtTime(0.14, t + 0.17);
      bell.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
      bell.connect(audio.sfxGain);
      const a = ctx.createOscillator();                              // [1]
      const b = ctx.createOscillator();                              // [1]
      a.type = 'triangle';
      b.type = 'sine';
      a.frequency.setValueAtTime(1318.5, t);
      b.frequency.setValueAtTime(1977.8, t);
      a.connect(bell);
      b.connect(bell);
      a.start(t);
      b.start(t);
      a.stop(t + 0.5);
      b.stop(t + 0.5);
    } catch (e) { /* audio is decoration */ }
    return true;
  },

  /** Minecart ramming an enemy [7]: a heavy metal thunk. */
  minecartHit() {
    const ctx = beginSfx('minecartHit');
    if (!ctx) return false;
    try {
      const t = ctx.currentTime;
      const body = tone(ctx, 'sine', 95, t, 0.003, 0.02, 0.18, 0.5); // [2]
      body.frequency.exponentialRampToValueAtTime(42, t + 0.2);
      tone(ctx, 'square', 410, t, 0.002, 0, 0.07, 0.07);             // [2]
      noise(ctx, 'bandpass', 1600, 2.5, t, 0.002, 0.09, 0.26);       // [3]
    } catch (e) { /* audio is decoration */ }
    return true;
  },

  /**
   * One rail "clack-clack" pair [6] as the minecart passes a rail joint.
   * speedNorm (0..1, speed / 640 px/s) sets the volume.
   */
  railClack(speedNorm = 1) {
    const ctx = beginSfx('railClack', 0.035);
    if (!ctx) return false;
    const s = speedNorm > 1 ? 1 : (speedNorm > 0 ? speedNorm : 0);
    const vol = 0.1 + 0.14 * s;
    try {
      const t = ctx.currentTime;
      noise(ctx, 'bandpass', 2400, 1.4, t, 0.002, 0.028, vol);              // [3]
      noise(ctx, 'bandpass', 1800, 1.4, t + 0.04, 0.002, 0.028, vol * 0.7); // [3]
    } catch (e) { /* audio is decoration */ }
    return true;
  },

  /** Minecart hitting the end stop [5]: a low square clunk over a dull thud. */
  wallClunk() {
    const ctx = beginSfx('wallClunk', 0.1);
    if (!ctx) return false;
    try {
      const t = ctx.currentTime;
      const osc = tone(ctx, 'square', 90, t, 0.002, 0.01, 0.08, 0.22); // [2]
      osc.frequency.exponentialRampToValueAtTime(60, t + 0.09);
      noise(ctx, 'lowpass', 400, 0.9, t, 0.002, 0.1, 0.3);              // [3]
    } catch (e) { /* audio is decoration */ }
    return true;
  },

  /**
   * A soft two-note chirp in the toy's own register when its cooldown finishes [4].
   * For the Tide Chime pass the tide root (f0): the chirp is f0 x1.5 then f0 x2.
   */
  toyReady(kind, root = 0) {
    const ctx = beginSfx('toyReady', 0.5);
    if (!ctx) return false;
    const pair = READY_NOTES[kind] || READY_NOTES.default;
    const useRoot = kind === 'app_sift_chime' && root > 0;
    const n1 = useRoot ? root * 1.5 : pair[0];
    const n2 = useRoot ? root * 2 : pair[1];
    try {
      const t = ctx.currentTime;
      tone(ctx, 'triangle', n1, t, 0.006, 0.02, 0.1, 0.1);           // [2]
      tone(ctx, 'triangle', n2, t + 0.07, 0.006, 0.03, 0.16, 0.1);   // [2]
    } catch (e) { /* audio is decoration */ }
    return true;
  }
};

const READY_NOTES = Object.freeze({
  app_sift_chime: Object.freeze([1046.5, 1568]),
  app_pause_btn: Object.freeze([659.25, 880]),
  app_skip_btn: Object.freeze([587.33, 880]),
  app_present_btn: Object.freeze([783.99, 1046.5]),
  default: Object.freeze([880, 1318.5])
});

/**
 * The trigger sound for a toy kind; returns false when nothing played.
 * arg is passed to the recipe: the tide root f0 for 'app_sift_chime',
 * the pitch multiplier for 'slime_pad'.
 */
export function playToyTriggerSfx(kind, arg) {
  switch (kind) {
    case 'app_sift_chime': return toySfx.tideChime(arg);
    case 'app_pause_btn': return toySfx.videoPause();
    case 'app_skip_btn': return toySfx.trackSkip();
    case 'app_present_btn': return toySfx.slideWipe();
    case 'minecart': return toySfx.minecartLaunch();
    case 'slime_pad': return toySfx.slimeBoing(arg > 0 ? arg : 1);
    default: return false;
  }
}

// ---------------------------------------------------------------------------
// Tactile toy state
// ---------------------------------------------------------------------------

/**
 * Call when a toy fires, AFTER setting its new cooldown: starts the press
 * squash and the trigger flash and remembers the full cooldown for the fill bar.
 */
export function markToyPressed(toy) {
  if (!toy) return;
  toy.pressTimer = TOY_PRESS_TIME;
  toy.flashTimer = TOY_FLASH_TIME;
  toy.cooldownMax = Math.max(toy.cooldown || 0, toy.cooldownMax || 0, 0.001);
  toy.readyTimer = 0;
}

/**
 * Advance press/flash/ready timers. Call once per frame AFTER the toy's
 * cooldown has been decremented for this frame, passing the cooldown it had
 * before that decrement. Returns true (once) on the frame the toy becomes ready.
 */
export function tickToyFeel(toy, dt, prevCooldown) {
  if (!toy) return false;
  if (toy.pressTimer > 0) toy.pressTimer = Math.max(0, toy.pressTimer - dt);
  if (toy.flashTimer > 0) toy.flashTimer = Math.max(0, toy.flashTimer - dt);
  if (toy.readyTimer > 0) toy.readyTimer = Math.max(0, toy.readyTimer - dt);
  if (prevCooldown > 0 && (toy.cooldown || 0) <= 0) {
    toy.readyTimer = TOY_READY_PULSE_TIME;
    toy.cooldownMax = 0;
    return true;
  }
  return false;
}

/** Vertical press squash: 1 at rest, dips to ~0.8 and springs back. */
export function getToyPressScale(toy) {
  const p = toy?.pressTimer || 0;
  if (p <= 0) return 1;
  const k = 1 - p / TOY_PRESS_TIME;          // 0 -> 1 over the press
  return 1 - 0.22 * Math.sin(Math.PI * k) * (1 - k * 0.4);
}

/** Remaining cooldown as 0..1 (1 = just used). */
export function getToyCooldownFraction(toy) {
  const cd = toy?.cooldown || 0;
  const max = toy?.cooldownMax || 0;
  if (cd <= 0 || max <= 0) return 0;
  return Math.max(0, Math.min(1, cd / max));
}

/** 0..1 glow for the ready pulse, plus a slow idle breathe while ready. */
export function getToyReadyGlow(toy, time = 0) {
  if ((toy?.cooldown || 0) > 0) return 0;
  const pulse = (toy?.readyTimer || 0) / TOY_READY_PULSE_TIME;
  const idle = 0.35 + 0.25 * Math.sin(time * 3.2);
  return Math.max(idle, pulse);
}

/** Give a slime pad's spring a kick (velocity, squash units per second). Keeps the stronger kick. */
export function kickToySpring(toy, velocity = PAD_BOUNCE_KICK) {
  if (!toy) return;
  if (!((toy.padSquashV || 0) >= velocity)) toy.padSquashV = velocity;
  if (!Number.isFinite(toy.padSquash)) toy.padSquash = 0;
}

/**
 * Advance a slime pad's damped squash spring (toy.padSquash, toy.padSquashV).
 * padSquash is 0 at rest and positive when squashed. Substeps keep it stable at
 * dt up to 0.1 s. Allocation-free.
 */
export function stepToySpring(toy, dt) {
  if (!toy) return 0;
  let x = toy.padSquash || 0;
  let v = toy.padSquashV || 0;
  if (x === 0 && v === 0) return 0;
  let remaining = dt > 0 ? Math.min(dt, 0.1) : 0;
  while (remaining > 0) {
    const h = remaining > 1 / 120 ? 1 / 120 : remaining;
    v += (-PAD_SPRING_K * x - PAD_SPRING_DAMP * v) * h;
    x += v * h;
    remaining -= h;
  }
  if (Math.abs(x) < 0.0005 && Math.abs(v) < 0.01) { x = 0; v = 0; }
  toy.padSquash = x;
  toy.padSquashV = v;
  return x;
}

// "8s", "7s", ... cached so cooldown labels never build strings per frame.
const COOLDOWN_LABELS = [];
for (let i = 0; i <= 30; i++) COOLDOWN_LABELS.push(i + 's');
Object.freeze(COOLDOWN_LABELS);
export function getCooldownLabel(seconds) {
  const n = Math.max(0, Math.min(30, Math.ceil(seconds || 0)));
  return COOLDOWN_LABELS[n];
}

// ---------------------------------------------------------------------------
// The Sift Tides: Flow -> Thrive -> Endure, each ~22 s with a 4 s blend.
// f0 is the Tide Chime's root pitch during that tide.
// ---------------------------------------------------------------------------
export const SIFT_TIDE_LENGTH = 22;
export const SIFT_TIDE_BLEND = 4;
export const SIFT_TIDES = Object.freeze([
  Object.freeze({ id: 'flow', name: 'FLOW', label: 'TIDES: FLOW', tint: '#2dd4bf', tintHex: 0x2dd4bf, fogHex: 0x0a2e38, ichorPulse: 4.0, ichorGlow: 0.85, light: 1.0, f0: 523.25 }),
  Object.freeze({ id: 'thrive', name: 'THRIVE', label: 'TIDES: THRIVE', tint: '#f472b6', tintHex: 0xf472b6, fogHex: 0x2a1838, ichorPulse: 2.6, ichorGlow: 0.95, light: 1.08, f0: 587.33 }),
  Object.freeze({ id: 'endure', name: 'ENDURE', label: 'TIDES: ENDURE', tint: '#6366f1', tintHex: 0x6366f1, fogHex: 0x0b1030, ichorPulse: 6.0, ichorGlow: 1.15, light: 0.86, f0: 392 })
]);

const _tideState = { index: 0, next: 1, blend: 0, tide: SIFT_TIDES[0], nextTide: SIFT_TIDES[1] };

/**
 * Tide at a stage time. blend is 0..1 toward the next tide during the last
 * SIFT_TIDE_BLEND seconds of each tide. Returns a shared object (no allocation).
 */
export function getSiftTide(stageTime = 0, out = _tideState) {
  const t = Math.max(0, Number.isFinite(stageTime) ? stageTime : 0);
  const cycle = SIFT_TIDE_LENGTH * SIFT_TIDES.length;
  const local = t % cycle;
  const index = Math.floor(local / SIFT_TIDE_LENGTH) % SIFT_TIDES.length;
  const into = local - index * SIFT_TIDE_LENGTH;
  const blendStart = SIFT_TIDE_LENGTH - SIFT_TIDE_BLEND;
  const raw = into <= blendStart ? 0 : (into - blendStart) / SIFT_TIDE_BLEND;
  out.index = index;
  out.next = (index + 1) % SIFT_TIDES.length;
  out.blend = raw * raw * (3 - 2 * raw);
  out.tide = SIFT_TIDES[index];
  out.nextTide = SIFT_TIDES[out.next];
  return out;
}

/** Mix a numeric tide property between the current and the next tide. */
export function mixTideValue(state, key) {
  const a = state.tide[key];
  const b = state.nextTide[key];
  return a + (b - a) * state.blend;
}

/** The Tide Chime root pitch at a stage time: the dominant tide's f0 (never a between-key pitch). */
export function getTideChimeRoot(stageTime = 0) {
  const s = getSiftTide(stageTime);
  return s.blend < 0.5 ? s.tide.f0 : s.nextTide.f0;
}
