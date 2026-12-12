// ============================================================================
// Stick vs Zombies — BOWSY MARIO Boss (Mutated Mario → Bowser Hybrid)
// Zero Three.js — Shared by both 2D Canvas and 3D Voxel editions!
//
// Moveset:
//   1. Jump & Stomp (`stomp_windup` -> `stomp_leap` -> `stomp_slam`):
//      High parabolic Mario/Bowser ground-pound with telegraphed landing ring;
//      Phase 2 bursts twin low bouncing fireballs outward on impact.
//   2. Spinning Axe Throw (`axe_windup` -> `axe_attack`):
//      Classic Bowser-bridge arcing spinning battle-axes (2 in P1, 3 in P2).
//   3. Bouncing Fireballs (`fire_windup` -> `fire_attack`):
//      Fire-Flower × Koopa fireballs that bounce up to 4× across the floor
//      with fiery ember bursts (3 in P1, 4 in P2).
//
// Defeat Transformation:
//   When defeated, Bowsy Mario purifies back into normal cheerful Mario,
//   waves & joy-hops in the arena, shows "I am a Mario again! Wahoo! 🍄",
//   plays a retro victory fanfare, and speaks the line with an Italian accent
//   via Web Speech Synthesis (preferring an it-IT voice when available).
// ============================================================================

import { particles } from '../../js/engine/particles.js?v=10.0';
import { audio } from '../../js/engine/audio.js?v=10.0';
import { speech3d as speech } from './speech3d.js?v=11.0';
import { combat } from '../../js/systems/combat.js?v=10.0';
import { FACING_DEADZONE } from './crowd_motion.js?v=1.1';
import {
  dampVx,
  stridePulse,
  pickBossAttack,
  triggerBossFlinch,
  stepBossFlinch
} from './boss_motion.js?v=1.5';

const LEFT = -960;
const RIGHT = 960;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const _BOWSY_KEYS = Object.freeze(['jump_stomp', 'axe_throw', 'bouncing_fireballs']);
const _BOWSY_WEIGHTS = [0, 0, 0];

export const MARIO_CURED_LINE = 'I am a Mario again! Wahoo!';
export const MARIO_CURED_BUBBLE = 'I am a Mario again! Wahoo! 🍄';
export const MARIO_CURED_DURATION = 8.0;
export const MARIO_TRANSFORM_SECONDS = 0.58;
export const BOWSY_MAX_PROJECTILES = 24;

// Shared world container for Bowsy Mario's custom physics projectiles (spinning
// battle-axes & bouncing fireballs) and purified normal Mario actors.
export const bowsMarioState = {
  projectiles: [],
  curedMarios: []
};
// Friendly alias matching exact boss spelling
export const bowsyMarioState = bowsMarioState;

function canHitPlayer(player) {
  return Boolean(
    player &&
    !player.isDead &&
    !player.isRolling &&
    !player.isAwakened &&
    (player.iFrames || 0) <= 0
  );
}

// ----------------------------------------------------------------------------
// Procedural WebAudio SFX (reuses core SoundEngine ctx/sfxGain without editing js/)
// ----------------------------------------------------------------------------
const _sfxCooldowns = Object.create(null);

function beginBowsySfx(key, minGap = 0.05) {
  if (!audio.enabled || !audio.ctx || !audio.sfxGain) return null;
  const now = audio.ctx.currentTime;
  if (_sfxCooldowns[key] !== undefined && now - _sfxCooldowns[key] < minGap) return null;
  _sfxCooldowns[key] = now;
  try { audio.resume?.(); } catch { /* ignore */ }
  return audio.ctx;
}

function playTone(ctx, type, startFreq, endFreq, start, dur, peak) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, start);
  if (endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + dur);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + Math.min(0.018, dur * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain);
  gain.connect(audio.sfxGain);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

export function playBowsyJumpSfx() {
  const ctx = beginBowsySfx('jump', 0.08);
  if (!ctx) return;
  const t = ctx.currentTime;
  // Classic rising Mario jump sweep pitched lower for Bowser's heft
  playTone(ctx, 'square', 145, 420, t, 0.24, 0.14);
  playTone(ctx, 'triangle', 95, 210, t, 0.22, 0.16);
}

export function playBowsyStompSfx() {
  const ctx = beginBowsySfx('stomp', 0.08);
  if (!ctx) return;
  const t = ctx.currentTime;
  playTone(ctx, 'sawtooth', 140, 38, t, 0.3, 0.24);
  playTone(ctx, 'sine', 96, 28, t, 0.34, 0.28);
}

export function playBowsyAxeSfx() {
  const ctx = beginBowsySfx('axe', 0.06);
  if (!ctx) return;
  const t = ctx.currentTime;
  playTone(ctx, 'triangle', 520, 220, t, 0.12, 0.14);
  playTone(ctx, 'square', 780, 390, t + 0.04, 0.09, 0.08);
}

export function playBowsyFireSfx() {
  const ctx = beginBowsySfx('fire', 0.05);
  if (!ctx) return;
  const t = ctx.currentTime;
  // Classic snappy Fire-Flower spit pop
  playTone(ctx, 'square', 680, 240, t, 0.1, 0.12);
  playTone(ctx, 'sawtooth', 320, 120, t + 0.02, 0.11, 0.1);
}

export function playBowsyFireBounceSfx() {
  const ctx = beginBowsySfx('bounce', 0.07);
  if (!ctx) return;
  const t = ctx.currentTime;
  playTone(ctx, 'triangle', 260, 440, t, 0.065, 0.07);
}

export function playMarioCuredFanfare() {
  const ctx = beginBowsySfx('cured', 0.25);
  if (!ctx) return;
  const t = ctx.currentTime;
  // Joyful retro purification / power-up arpeggio (5 tones = 10 nodes)
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  for (let i = 0; i < notes.length; i++) {
    playTone(ctx, 'triangle', notes[i], notes[i], t + i * 0.065, i === 4 ? 0.36 : 0.11, 0.16);
  }
}

/**
 * Selects the best available Italian-accent voice for Mario's victory line.
 * Pure helper exported for deterministic headless testing.
 */
export function pickItalianMarioVoice(voices) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  // Prefer male-sounding Italian voices first (e.g. Luca, Giorgio, Google italiano)
  const preferredMale = voices.find((v) =>
    v && /^it\b/i.test(v.lang || '') && /luca|giorgio|cosimo|diego|matteo|male|google/i.test(v.name || '')
  );
  if (preferredMale) return preferredMale;
  const anyItalian = voices.find((v) =>
    v && (/^it\b/i.test(v.lang || '') || /ital/i.test(v.name || ''))
  );
  if (anyItalian) return anyItalian;
  return null;
}

/**
 * Speaks Mario's cured quote ("I am a Mario again! Wahoo!") in an Italian accent
 * when Web Speech Synthesis is available and audio is enabled. Safe no-op in Node.
 */
export function speakMarioItalianLine(text = MARIO_CURED_LINE) {
  if (audio.enabled === false) return false;
  const synth = globalThis.speechSynthesis;
  const Utterance = globalThis.SpeechSynthesisUtterance;
  if (!synth || typeof synth.speak !== 'function' || typeof Utterance !== 'function') {
    return false;
  }
  try {
    const utter = new Utterance(text);
    const voices = typeof synth.getVoices === 'function' ? synth.getVoices() : [];
    const italianVoice = pickItalianMarioVoice(voices);
    if (italianVoice) {
      utter.voice = italianVoice;
      utter.lang = italianVoice.lang || 'it-IT';
    } else {
      utter.lang = 'it-IT';
    }
    // Bright, cheerful Mario vocal register
    utter.pitch = 1.38;
    utter.rate = 1.04;
    utter.volume = 0.95;
    if (typeof synth.cancel === 'function') synth.cancel();
    synth.speak(utter);
    return true;
  } catch {
    return false;
  }
}

// ----------------------------------------------------------------------------
// Shared Projectiles (Spinning Battle-Axes & Bouncing Fireballs) + Cured Mario
// ----------------------------------------------------------------------------
export function spawnBowsyAxe({ x, y, z = 0, vx, vy, damage = 20, owner = null }) {
  if (bowsyMarioState.projectiles.length >= BOWSY_MAX_PROJECTILES) {
    bowsyMarioState.projectiles.shift();
  }
  const proj = {
    kind: 'bowsy_axe',
    x,
    y,
    z,
    vx,
    vy,
    gravity: 920,
    radius: 26,
    angle: 0,
    spinSpeed: (vx >= 0 ? 1 : -1) * 14.5,
    life: 2.9,
    maxLife: 2.9,
    damage,
    bouncesLeft: 0,
    squashTimer: 0,
    sparkTimer: 0,
    facing: vx >= 0 ? 1 : -1,
    owner,
    deathCause: "The Second Coming was chopped by Bowsy Mario's Spinning Axe",
    isDead: false
  };
  bowsyMarioState.projectiles.push(proj);
  return proj;
}

export function spawnBowsyFireball({ x, y, z = 0, vx, vy = -120, bounceVy = -440, bounces = 4, damage = 17, owner = null }) {
  if (bowsyMarioState.projectiles.length >= BOWSY_MAX_PROJECTILES) {
    bowsyMarioState.projectiles.shift();
  }
  const proj = {
    kind: 'bowsy_fireball',
    x,
    y,
    z,
    vx,
    vy,
    gravity: 1280,
    bounceVy,
    bouncesLeft: bounces,
    bounceCount: 0,
    radius: 19,
    angle: 0,
    spinSpeed: (vx >= 0 ? 1 : -1) * 11.0,
    life: 3.8,
    maxLife: 3.8,
    damage,
    squashTimer: 0,
    sparkTimer: 0,
    facing: vx >= 0 ? 1 : -1,
    owner,
    deathCause: "The Second Coming was scorched by Bowsy Mario's Bouncing Fireball",
    isDead: false
  };
  bowsyMarioState.projectiles.push(proj);
  return proj;
}

export function spawnCuredMario({ x, y, z = 0, facing = 1 }) {
  const actor = {
    type: 'cured_mario',
    name: 'MARIO',
    x,
    y,
    groundY: y,
    z,
    facing: facing >= 0 ? 1 : -1,
    height: 108,
    speechOffsetY: -124,
    age: 0,
    duration: MARIO_CURED_DURATION,
    transformProgress: 0,
    hopY: 0,
    wavePhase: 0,
    alpha: 1,
    line: MARIO_CURED_LINE,
    isCured: true,
    isDead: false
  };
  bowsyMarioState.curedMarios.push(actor);
  return actor;
}

export function clearBowsyMarioProjectiles() {
  for (let i = 0; i < bowsyMarioState.projectiles.length; i++) {
    bowsyMarioState.projectiles[i].isDead = true;
  }
  bowsyMarioState.projectiles.length = 0;
}

export function resetBowsyMarioWorld() {
  clearBowsyMarioProjectiles();
  for (let i = 0; i < bowsyMarioState.curedMarios.length; i++) {
    bowsyMarioState.curedMarios[i].isDead = true;
  }
  bowsyMarioState.curedMarios.length = 0;
}

/**
 * Steps all active Bowsy Mario spinning axes, bouncing fireballs, and cured
 * normal Mario celebration actors. Called once per gameplay frame in 2D and 3D.
 */
export function updateBowsyMarioWorld(dt, groundY, player, camera = null, extraTargets = null) {
  const safeDt = clamp(Number(dt) || 0, 0, 0.05);
  if (safeDt <= 0) return;

  // 1. Update spinning battle-axes & bouncing fireballs
  const list = bowsyMarioState.projectiles;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    if (!p || p.isDead) {
      list.splice(i, 1);
      continue;
    }
    p.life -= safeDt;
    if (p.life <= 0) {
      p.isDead = true;
      list.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * safeDt;
    p.x += p.vx * safeDt;
    p.y += p.vy * safeDt;
    p.angle += p.spinSpeed * safeDt;
    if (p.squashTimer > 0) p.squashTimer = Math.max(0, p.squashTimer - safeDt);

    // Arena wall cutoff
    if (p.x < LEFT - 60 || p.x > RIGHT + 60) {
      p.isDead = true;
      list.splice(i, 1);
      continue;
    }

    // Floor contact: axes shatter on clang; fireballs bounce merrily across floor!
    const floorHitY = groundY - p.radius * 0.65;
    if (p.y >= floorHitY && p.vy > 0) {
      if (p.kind === 'bowsy_fireball' && p.bouncesLeft > 0) {
        p.y = floorHitY;
        p.vy = p.bounceVy;
        p.bouncesLeft--;
        p.bounceCount++;
        p.squashTimer = 0.14;
        particles.createHitSparks?.(p.x, groundY - 8, 4, '#f97316');
        playBowsyFireBounceSfx();
      } else {
        particles.createHitSparks?.(
          p.x,
          groundY - 10,
          p.kind === 'bowsy_axe' ? 8 : 6,
          p.kind === 'bowsy_axe' ? '#e2e8f0' : '#f97316'
        );
        if (p.kind === 'bowsy_axe') {
          particles.addShockwave?.(p.x, groundY - 8, 52, '#facc15', 4);
        }
        p.isDead = true;
        list.splice(i, 1);
        continue;
      }
    }

    // Periodic trail ember / glint
    p.sparkTimer += safeDt;
    if (p.sparkTimer >= 0.12) {
      p.sparkTimer = 0;
      particles.createHitSparks?.(
        p.x,
        p.y,
        1,
        p.kind === 'bowsy_fireball' ? '#fde047' : '#cbd5e1'
      );
    }

    // Collision check vs player (and optional P2 in co-op)
    let hit = false;
    const hitOne = (target) => {
      if (!canHitPlayer(target)) return false;
      const inZ = Math.abs((target.z || 0) - (p.z || 0)) <= 155;
      if (!inZ) return false;
      const targetCenterY = target.y - (target.height ? target.height * 0.45 : 34);
      const dx = target.x - p.x;
      const dy = targetCenterY - p.y;
      const hitR = p.radius + (target.radius || 20);
      if (dx * dx + dy * dy <= hitR * hitR) {
        target._pendingDamageCause = p.deathCause;
        target.takeDamage(
          p.damage,
          p.vx >= 0 ? 1 : -1,
          p.kind === 'bowsy_axe' ? 440 : 380
        );
        particles.createHitSparks?.(
          p.x,
          p.y,
          10,
          p.kind === 'bowsy_axe' ? '#facc15' : '#f97316'
        );
        camera?.addShake?.(p.kind === 'bowsy_axe' ? 0.22 : 0.16);
        return true;
      }
      return false;
    };
    if (player && hitOne(player)) hit = true;
    if (!hit && Array.isArray(extraTargets)) {
      for (let t = 0; t < extraTargets.length; t++) {
        if (hitOne(extraTargets[t])) { hit = true; break; }
      }
    }
    if (hit) {
      p.isDead = true;
      list.splice(i, 1);
    }
  }

  // 2. Update cured normal Mario celebration actors
  const cured = bowsyMarioState.curedMarios;
  for (let i = cured.length - 1; i >= 0; i--) {
    const m = cured[i];
    if (!m || m.isDead) {
      cured.splice(i, 1);
      continue;
    }
    m.age += safeDt;
    m.groundY = groundY;
    m.transformProgress = clamp(m.age / MARIO_TRANSFORM_SECONDS, 0, 1);
    m.wavePhase = m.age * 8.5;

    // Face happily toward the player once transformed
    if (player && !player.isDead && Math.abs(player.x - m.x) > 36) {
      m.facing = player.x >= m.x ? 1 : -1;
    }

    // Two joyful "Wahoo!" Mario hops after transforming, then gentle cheerful bounce
    const post = Math.max(0, m.age - MARIO_TRANSFORM_SECONDS);
    if (post > 0 && post < 1.35) {
      m.hopY = -Math.abs(Math.sin(post * Math.PI * 2.2)) * 46;
    } else if (post >= 1.35) {
      m.hopY = -Math.abs(Math.sin(post * 3.8)) * 7;
    } else {
      m.hopY = 0;
    }
    m.y = groundY + m.hopY;

    // Gentle fade-out in the final 0.9 s of celebration
    const remain = m.duration - m.age;
    m.alpha = remain < 0.9 ? clamp(remain / 0.9, 0, 1) : 1;

    if (m.age >= m.duration) {
      m.isDead = true;
      cured.splice(i, 1);
    }
  }
}

// ----------------------------------------------------------------------------
// BOWSY MARIO BOSS CLASS
// ----------------------------------------------------------------------------
export class BowsyMarioBoss {
  constructor(x, y) {
    Object.assign(this, {
      x,
      y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      groundY: y,
      type: 'bowsy_mario',
      name: 'BOWSY MARIO',
      hookClass: 'anchor',
      speechOffsetY: -146,
      bannerOffsetY: -178,
      isBoss: true,
      isSecretBoss: true,
      isDead: false,
      isCured: false,
      isGrounded: true,
      isHurt: false,
      isAwakened: false,
      maxHp: 1580,
      hp: 1580,
      radius: 44,
      height: 138,
      color: '#ef4444',
      accentColor: '#f59e0b',
      inkReward: 680,
      scoreReward: 13000,
      phase: 1,
      pose: 'idle',
      state: 'idle',
      stateTimer: 0,
      stateDuration: 0,
      actionCooldown: 0.95,
      actionKind: null,
      attackIndex: 0,
      attackHit: false,
      stompResolved: false,
      axesThrown: 0,
      axesTotal: 2,
      axeTimer: 0,
      holdingAxe: false,
      fireballsShot: 0,
      fireballsTotal: 3,
      fireTimer: 0,
      mouthFireCharge: 0,
      jawOpen: 0.14,
      coilCharge: 0,
      stridePhase: 0,
      flinchTimer: 0,
      flinchVx: 0,
      _lastAttackKey: undefined,
      _attackRepeatCount: 0,
      leapStartX: x,
      leapTargetX: x,
      leapArcHeight: 245,
      animTimer: 0,
      hurtTimer: 0,
      freezeTimer: 0,
      stunTimer: 0,
      facing: -1,
      camera: null,
      curedMario: null
    });
    this.friendlyTargets = [];
  }

  getActionRenderPhase() {
    if (!this.stateDuration || this.stateDuration <= 0) return 0;
    return clamp(1 - this.stateTimer / this.stateDuration, 0, 1);
  }

  _faceTarget(player) {
    if (!player) return;
    const dx = player.x - this.x;
    if (Math.abs(dx) < Math.max(FACING_DEADZONE, 28) && player.y < this.groundY - 40) return;
    if (Math.abs(dx) >= FACING_DEADZONE) this.facing = dx >= 0 ? 1 : -1;
  }

  update(dt, groundY, player, sketchBlocks, camera, platforms = [], enemies = [], friendlyTargets = []) {
    if (this.isDead) return;
    const safeDt = clamp(Number(dt) || 0, 0, 0.05);
    this.animTimer += safeDt;
    this.groundY = groundY;
    this.camera = camera || this.camera;
    this.friendlyTargets = friendlyTargets;

    // Phase 2: KOOPA FIRE OVERDRIVE at <= 50% HP (holds boss still during phase shift)
    if (this.phase === 1 && this.hp <= this.maxHp * 0.5) {
      this.phase = 2;
      this.isAwakened = true;
      this.state = 'phase_shift';
      this.actionKind = 'bowsy_roar';
      this.stateDuration = this.stateTimer = 0.85;
      this.vx = 0;
      this.vy = 0;
      this.y = groundY;
      this.isGrounded = true;
      this.holdingAxe = false;
      this.mouthFireCharge = 0.65;
      this.jawOpen = 1;
      this.coilCharge = 0;
      this.flinchTimer = 0;
      this.flinchVx = 0;
      audio.playAwakening?.();
      camera?.addShake?.(0.62);
      particles.addShockwave(this.x, groundY - 68, 285, '#ef4444', 12);
      particles.addShockwave(this.x, groundY - 68, 200, '#facc15', 8);
      particles.addTextBanner(this.x, groundY - 168, '🔥 BOWSY MARIO // KOOPA FIRE OVERDRIVE! 🔥', '#fbbf24');
      speech.spawnSpeechBubble(this, 'GWAHAHA!! MAMA MIA — FEEL THE FIRE!!', {
        style: 'shout',
        badge: '🍄🔥 BOWSY MARIO',
        trauma: 1.0,
        priority: 5,
        mood: '⚡',
        anchor: this,
        bypassCooldown: true
      });
    }

    this.hurtTimer = Math.max(0, this.hurtTimer - safeDt);
    this.isHurt = this.hurtTimer > 0;
    this.freezeTimer = Math.max(0, this.freezeTimer - safeDt);
    this.stunTimer = Math.max(0, this.stunTimer - safeDt);

    const stepDt = safeDt * (this.freezeTimer > 0 ? 0.68 : 1);
    if (this.stunTimer > 0 && this.state !== 'phase_shift' && this.state !== 'stomp_leap') {
      this.vx = dampVx(this.vx, 0, 12, stepDt);
    } else {
      this.updateAI(stepDt, player, camera);
    }

    if (this.state !== 'stomp_leap') {
      this.x += this.vx * stepDt;
      this.y = groundY;
      this.isGrounded = true;
    }
    this.x = clamp(this.x, LEFT, RIGHT);

    // Smooth jaw & stride animation envelopes
    const targetJaw = this.state === 'fire_windup'
      ? 0.45 + 0.55 * this.getActionRenderPhase()
      : (this.state === 'fire_attack' || this.state === 'phase_shift'
        ? 0.95
        : (this.state === 'stomp_slam' ? 0.72 : (this.isHurt ? 0.55 : (this.phase === 2 ? 0.28 : 0.14))));
    this.jawOpen += (targetJaw - this.jawOpen) * Math.min(1, safeDt * 16);

    if (Math.abs(this.vx) > 18 && this.isGrounded) {
      this.stridePhase += stepDt * (this.phase === 2 ? 9.2 : 7.6);
      this.pose = 'zombie_walk';
    } else if (!this.isGrounded) {
      this.pose = 'jump';
    } else {
      this.pose = 'idle';
    }
  }

  updateAI(dt, player, camera) {
    const flinch = stepBossFlinch(this, dt);
    if (!player || player.isDead) {
      this.vx = dampVx(this.vx, 0, 8, dt);
      this.holdingAxe = false;
      this.mouthFireCharge = 0;
      this.coilCharge = 0;
      return;
    }

    const dx = player.x - this.x;
    const adx = Math.abs(dx);

    switch (this.state) {
      case 'idle': {
        this._faceTarget(player);
        this.actionKind = null;
        this.holdingAxe = false;
        this.mouthFireCharge = 0;
        this.coilCharge = 0;

        // Heavy swaggering Bowser-Mario stomp walk with gait pulse
        const baseSpeed = this.phase === 2 ? 235 : 185;
        const gait = stridePulse(this.stridePhase, 0.58, 1.15, 1.25);
        if (adx < Math.max(FACING_DEADZONE, 28) && player.y < this.groundY - 40) {
          this.vx = dampVx(this.vx, flinch, 10, dt);
        } else if (adx > 215) {
          this.vx = dampVx(this.vx, this.facing * baseSpeed * gait + flinch, 8.5, dt);
        } else if (adx < 105) {
          this.vx = dampVx(this.vx, -this.facing * 72 + flinch, 9, dt);
        } else {
          this.vx = dampVx(this.vx, flinch, 9, dt);
        }

        this.actionCooldown -= dt;
        if (this.actionCooldown <= 0) {
          let moveKey;
          if (this.attackIndex < 3) {
            // Showcase all 3 iconic moves on the opening rotation
            moveKey = _BOWSY_KEYS[this.attackIndex];
            this._lastAttackKey = moveKey;
            this._attackRepeatCount = 1;
          } else {
            if (adx < 220) {
              _BOWSY_WEIGHTS[0] = 0.55; // jump_stomp
              _BOWSY_WEIGHTS[1] = 0.20; // axe_throw
              _BOWSY_WEIGHTS[2] = 0.25; // bouncing_fireballs
            } else if (adx <= 460) {
              _BOWSY_WEIGHTS[0] = 0.35;
              _BOWSY_WEIGHTS[1] = 0.35;
              _BOWSY_WEIGHTS[2] = 0.30;
            } else {
              _BOWSY_WEIGHTS[0] = 0.20;
              _BOWSY_WEIGHTS[1] = 0.42;
              _BOWSY_WEIGHTS[2] = 0.38;
            }
            moveKey = pickBossAttack(this, _BOWSY_WEIGHTS, _BOWSY_KEYS);
          }
          this.attackIndex++;
          if (moveKey === 'jump_stomp') this.startJumpStomp(player, camera);
          else if (moveKey === 'axe_throw') this.startAxeThrow(player, camera);
          else this.startFireballs(player, camera);
        }
        break;
      }

      case 'phase_shift': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'bowsy_roar';
        this.mouthFireCharge = 0.4 + 0.5 * Math.sin(this.animTimer * 20);
        if (this.stateTimer <= 0) this.recover(0.45);
        break;
      }

      // --- 1. JUMP & STOMP ---
      case 'stomp_windup': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'bowsy_stomp';
        this.coilCharge = this.getActionRenderPhase();
        if (this.stateTimer <= 0) {
          this.state = 'stomp_leap';
          this.stateDuration = this.stateTimer = this.phase === 2 ? 0.54 : 0.62;
          this.leapStartX = this.x;
          this.isGrounded = false;
          this.coilCharge = 0;
          this.stompResolved = false;
          particles.createHitSparks(this.x, this.groundY - 12, 10, '#facc15');
          playBowsyJumpSfx();
        }
        break;
      }

      case 'stomp_leap': {
        this.stateTimer -= dt;
        this.actionKind = 'bowsy_stomp';
        const p = this.getActionRenderPhase();
        this.x = this.leapStartX + (this.leapTargetX - this.leapStartX) * p;
        // High crisp Mario/Bowser arc that slams steeply down on the last third
        const arc = p < 0.72
          ? Math.sin((p / 0.72) * Math.PI * 0.65)
          : Math.max(0, Math.sin(Math.PI * 0.65) * (1 - Math.pow((p - 0.72) / 0.28, 2)));
        this.y = this.groundY - arc * this.leapArcHeight;
        this.isGrounded = false;
        if (this.stateTimer <= 0) {
          this.x = this.leapTargetX;
          this.y = this.groundY;
          this.isGrounded = true;
          this.state = 'stomp_slam';
          this.stateDuration = this.stateTimer = this.phase === 2 ? 0.3 : 0.36;
          this.resolveJumpStomp(player, camera);
        }
        break;
      }

      case 'stomp_slam': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'bowsy_stomp';
        this.coilCharge = Math.max(0, this.stateTimer / (this.stateDuration || 0.36)) * 0.65;
        if (this.stateTimer <= 0) {
          this.coilCharge = 0;
          this.recover(this.phase === 2 ? 0.44 : 0.6);
        }
        break;
      }

      // --- 2. SPINNING AXE THROW ---
      case 'axe_windup': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'bowsy_axe';
        this.holdingAxe = true;
        this._faceTarget(player);
        if (this.stateTimer <= 0) {
          this.state = 'axe_attack';
          this.axesTotal = this.phase === 2 ? 3 : 2;
          this.axesThrown = 0;
          this.axeTimer = 0;
          this.stateDuration = this.stateTimer = this.phase === 2 ? 0.56 : 0.46;
        }
        break;
      }

      case 'axe_attack': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'bowsy_axe';
        this.axeTimer -= dt;
        if (this.axesThrown < this.axesTotal && this.axeTimer <= 0) {
          this.throwSingleAxe(player, this.axesThrown);
          this.axesThrown++;
          this.axeTimer = this.phase === 2 ? 0.15 : 0.18;
          this.holdingAxe = this.axesThrown < this.axesTotal;
        }
        if (this.stateTimer <= 0) {
          this.holdingAxe = false;
          this.recover(this.phase === 2 ? 0.44 : 0.58);
        }
        break;
      }

      // --- 3. BOUNCING FIREBALLS ---
      case 'fire_windup': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'bowsy_fire';
        this.mouthFireCharge = this.getActionRenderPhase();
        this._faceTarget(player);
        if (this.stateTimer <= 0) {
          this.state = 'fire_attack';
          this.fireballsTotal = this.phase === 2 ? 4 : 3;
          this.fireballsShot = 0;
          this.fireTimer = 0;
          this.stateDuration = this.stateTimer = this.phase === 2 ? 0.62 : 0.52;
        }
        break;
      }

      case 'fire_attack': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'bowsy_fire';
        this.fireTimer -= dt;
        this.mouthFireCharge = this.fireballsShot < this.fireballsTotal ? 0.9 : 0.2;
        if (this.fireballsShot < this.fireballsTotal && this.fireTimer <= 0) {
          this.shootSingleFireball(player, this.fireballsShot);
          this.fireballsShot++;
          this.fireTimer = this.phase === 2 ? 0.12 : 0.14;
        }
        if (this.stateTimer <= 0) {
          this.mouthFireCharge = 0;
          this.recover(this.phase === 2 ? 0.46 : 0.62);
        }
        break;
      }

      case 'recovery': {
        this.stateTimer -= dt;
        this.vx = dampVx(this.vx, flinch, 10, dt);
        this._faceTarget(player);
        this.actionKind = null;
        this.holdingAxe = false;
        this.mouthFireCharge = 0;
        this.coilCharge = 0;
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.actionCooldown = this.phase === 2 ? 0.4 : 0.6;
        }
        break;
      }

      default:
        this.state = 'idle';
    }
  }

  startJumpStomp(player, camera) {
    this.state = 'stomp_windup';
    this.actionKind = 'bowsy_stomp';
    this.stateDuration = this.stateTimer = this.phase === 2 ? 0.46 : 0.56;
    this.leapStartX = this.x;
    const target = clamp(player.x, LEFT + 76, RIGHT - 76);
    this.leapTargetX = target;
    this.leapArcHeight = this.phase === 2 ? 275 : 240;
    this.facing = target >= this.x ? 1 : -1;
    this.coilCharge = 0;
    this.stompResolved = false;
    speech.spawnBubble(this.x, this.y - 142, 'WAH-GWAH! STOMP TIME!', 'bowsyMario:stomp', 1.15, {
      anchor: this,
      cooldownMs: 3200
    });
    camera?.addShake?.(0.14);
  }

  resolveJumpStomp(player, camera) {
    if (this.stompResolved) return;
    this.stompResolved = true;
    particles.addShockwave(this.x, this.groundY - 12, 165, '#f97316', 11);
    particles.addShockwave(this.x, this.groundY - 10, 110, '#facc15', 7);
    particles.createHitSparks(this.x, this.groundY - 18, 16, '#fb923c');
    playBowsyStompSfx();
    audio.playBruteStomp?.();
    camera?.addShake?.(0.5);

    // Phase 2 ground-pound erupts twin low bouncing fireballs outward!
    if (this.phase === 2) {
      for (const dir of [-1, 1]) {
        spawnBowsyFireball({
          x: this.x + dir * 32,
          y: this.groundY - 26,
          z: this.z || 0,
          vx: dir * 340,
          vy: -310,
          bounceVy: -370,
          bounces: 3,
          damage: 18,
          owner: this
        });
      }
    }

    if (canHitPlayer(player)) {
      const inX = Math.abs(player.x - this.x) < 112 + (player.radius || 20);
      const inY = Math.abs(player.y - this.groundY) < 88;
      const inZ = Math.abs((player.z || 0) - (this.z || 0)) <= 185;
      if (inX && inY && inZ) {
        const knockDir = player.x >= this.x ? 1 : -1;
        player._pendingDamageCause = 'The Second Coming was ground-stomped by Bowsy Mario';
        player.takeDamage(this.phase === 2 ? 34 : 28, knockDir, 580);
        particles.createHitSparks(player.x, player.y - 38, 14, '#facc15');
      }
    }
  }

  startAxeThrow(player, camera) {
    this.state = 'axe_windup';
    this.actionKind = 'bowsy_axe';
    this.stateDuration = this.stateTimer = this.phase === 2 ? 0.44 : 0.54;
    this.holdingAxe = true;
    this._faceTarget(player);
    speech.spawnBubble(this.x, this.y - 142, 'CATCH-A MY AXE!', 'bowsyMario:axe', 1.15, {
      anchor: this,
      cooldownMs: 3200
    });
    camera?.addShake?.(0.12);
  }

  throwSingleAxe(player, index) {
    const dir = player.x >= this.x ? 1 : -1;
    this.facing = dir;
    const dist = clamp(Math.abs(player.x - this.x), 160, 680);
    // Spread lob speed & arc across axes so dodging/jumping feels awesome
    const speedOffsets = this.phase === 2 ? [0.78, 1.04, 1.28] : [0.85, 1.18];
    const vyTable = this.phase === 2 ? [-560, -470, -640] : [-540, -440];
    const mult = speedOffsets[index % speedOffsets.length];
    const vx = dir * clamp((dist * 0.92 + 120) * mult, 270, 640);
    const vy = vyTable[index % vyTable.length];

    const axe = spawnBowsyAxe({
      x: this.x + dir * 34,
      y: this.y - 108,
      z: this.z || 0,
      vx,
      vy,
      damage: this.phase === 2 ? 24 : 20,
      owner: this
    });
    particles.createHitSparks(axe.x, axe.y, 6, '#e2e8f0');
    playBowsyAxeSfx();
    return axe;
  }

  startFireballs(player, camera) {
    this.state = 'fire_windup';
    this.actionKind = 'bowsy_fire';
    this.stateDuration = this.stateTimer = this.phase === 2 ? 0.42 : 0.52;
    this.mouthFireCharge = 0;
    this._faceTarget(player);
    audio.playDoomLaserCharge?.();
    speech.spawnBubble(this.x, this.y - 142, 'SPICY FIREBALLS!! 🔥', 'bowsyMario:fire', 1.15, {
      anchor: this,
      cooldownMs: 3200
    });
    camera?.addShake?.(0.14);
  }

  shootSingleFireball(player, index) {
    const dir = player.x >= this.x ? 1 : -1;
    this.facing = dir;
    const baseSpeed = this.phase === 2 ? 430 : 370;
    const speedStep = (index % 2 === 0 ? 1 : 0.84) + index * 0.08;
    const bounceVy = -(410 + (index % 2) * 65);
    const fb = spawnBowsyFireball({
      x: this.x + dir * 38,
      y: this.y - 96,
      z: this.z || 0,
      vx: dir * baseSpeed * speedStep,
      vy: -90 - (index % 2) * 90,
      bounceVy,
      bounces: 4,
      damage: this.phase === 2 ? 21 : 17,
      owner: this
    });
    particles.createHitSparks(fb.x, fb.y, 7, '#f97316');
    playBowsyFireSfx();
    return fb;
  }

  recover(duration) {
    this.state = 'recovery';
    this.stateDuration = this.stateTimer = duration;
    this.actionKind = null;
    this.holdingAxe = false;
    this.mouthFireCharge = 0;
    this.coilCharge = 0;
  }

  applyFreeze(duration = 4) {
    if (this.isDead) return false;
    this.freezeTimer = Math.max(this.freezeTimer, Math.min(0.75, duration * 0.18));
    return true;
  }

  applyStun(duration = 3) {
    if (this.isDead) return false;
    this.stunTimer = Math.max(this.stunTimer, Math.min(0.45, duration * 0.15));
    return true;
  }

  takeDamage(amount, knockbackDir = 1, knockbackPower = 200, isCrit = false) {
    if (this.isDead || !Number.isFinite(amount) || amount <= 0) return 0;
    const applied = Math.max(1, Math.round(amount));
    this.hp = Math.max(0, this.hp - applied);
    this.hurtTimer = 0.16;
    this.isHurt = true;
    const interruptible = this.state === 'idle' || this.state === 'recovery';
    if (interruptible && (isCrit || applied >= 24)) {
      triggerBossFlinch(this, knockbackDir, Math.min(180, knockbackPower * 0.35), 0.15);
    } else if (interruptible) {
      this.vx += knockbackDir * Math.min(72, knockbackPower * 0.12);
    }
    particles.addDamageText(this.x, this.y - 138, applied, isCrit);
    particles.createHitSparks(this.x, this.y - 78, isCrit ? 12 : 7, isCrit ? '#facc15' : '#4ade80');
    audio.playPunch?.(isCrit ? 'heavy' : 'light');
    if (this.hp <= 0) this.die();
    return applied;
  }

  die(silent = false) {
    if (this.isDead) return;
    this.isDead = true;
    this.isCured = true;
    this.hp = 0;
    this.vx = 0;
    this.vy = 0;
    this.y = this.groundY;
    this.isGrounded = true;
    this.holdingAxe = false;
    this.mouthFireCharge = 0;
    this.state = 'cured';

    // Clear active fireballs & axes so Mario's heartwarming rescue is safe
    clearBowsyMarioProjectiles();

    // Transform into normal cheerful Mario right where Bowsy Mario stood!
    const mario = spawnCuredMario({
      x: this.x,
      y: this.groundY,
      z: this.z || 0,
      facing: this.facing
    });
    this.curedMario = mario;

    combat.registerKill(this);
    audio.playFinisherImpact?.();
    if (!silent) {
      playMarioCuredFanfare();
      speakMarioItalianLine(MARIO_CURED_LINE);
    }

    particles.addShockwave(this.x, this.groundY - 64, 240, '#facc15', 11);
    particles.addShockwave(this.x, this.groundY - 64, 170, '#4ade80', 7);
    particles.addTextBanner(this.x, this.groundY - 168, '🍄 CURSE BROKEN — MARIO IS BACK! 🍄', '#fde047');
    particles.emitBossExplosion({
      x: this.x,
      y: this.groundY - 68,
      bodyY: this.groundY,
      groundY: this.groundY,
      color: '#4ade80',
      accent: '#facc15',
      radius: 215,
      stickFigure: false,
      seed: 0x0a10
    });

    speech.spawnSpeechBubble(mario, MARIO_CURED_BUBBLE, {
      style: 'comic',
      badge: '🍄 MARIO',
      mood: '★',
      priority: 5,
      duration: 4.8,
      anchor: mario,
      bypassCooldown: true
    });
    speech.triggerBanter([
      {
        speaker: 'orange',
        text: 'WELCOME BACK, MARIO!',
        delay: 1.5,
        options: { style: 'comic', badge: '🟠 ORANGE', priority: 3, mood: '★', duration: 1.8 }
      }
    ]);
    this.camera?.addShake?.(0.65);
  }

  draw() {}
}
