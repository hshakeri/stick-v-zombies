// ============================================================================
// Combat-paced music for both editions (2D and 3D).
//
// The core score (js/engine/audio.js) is a 32-step procedural loop whose
// energy was set once per wave from the wave number, so a lull and a ten-enemy
// brawl in the same wave sounded the same. This director listens to the fight
// instead: enemies engaged near the player, hits landed and taken, kills, a
// boss with its HP and phase, the player's HP and slow motion. It folds them
// into one smoothed heat (quick to rise, slow to cool) that the score follows:
//
//   - the arrangement steps between four tiers (calm half-time, groove, drive,
//     climax) only on a bar line, with hysteresis, so it never flips mid-phrase;
//   - the tempo glides toward the stage's own pulse plus combat heat;
//   - big moments land on the next beat: a crash when a boss arrives or
//     changes phase, a short drum-free breath when a boss falls or a wave clears;
//   - kills and damage taken briefly pump the music down so impacts cut through;
//   - slow motion (the combo cam) muffles the music with a low-pass sweep;
//   - below 30% HP a soft heartbeat kick joins the groove.
//
// Core stays standalone: the editions install this onto the shared audio
// singleton, and it adds its own gain + filter stage after bgmGain.
// ============================================================================
import { PHRASE_STEPS, playScoreStep, scoreForStage } from './score.js?v=1.1';

export const HEAT_RISE_TIME = 0.8;        // s: time constant toward a hotter fight
export const HEAT_FALL_TIME = 3.5;        // s: cooling off once the fight thins out
export const PRESSURE_DECAY_TIME = 1.6;   // s: how long hits and kills keep the energy up
export const PRESSURE_CAP = 0.35;
export const PRESSURE_PER_HIT = 0.045;
export const PRESSURE_PER_KILL = 0.03;
export const PRESSURE_PER_HURT = 0.1;
export const ENGAGE_RANGE = 700;          // enemies this close in x count as engaged...
export const ENGAGE_DEPTH = 400;          // ...and, in 3D, this close in depth
export const ENGAGE_SATURATION = 8;       // more engaged enemies than this add nothing
export const LOW_HP_RATIO = 0.3;
export const BASELINE_FLOOR = 0.5;        // a wave's own intensity hint still floors the heat at half
export const RESET_INTENSITY = 0.12;      // core sets this or less on new game, pause and game over
export const TIER_UP = Object.freeze([0.28, 0.55, 0.8]);
export const TIER_HYSTERESIS = 0.07;
export const TEMPO_HEAT_RANGE = 16;       // BPM added at full heat
export const TEMPO_GLIDE_PER_STEP = 0.5;  // BPM per 16th step
export const CALM_TIER = 0;
export const CLIMAX_TIER = 3;
export const BREATH_STEPS = Object.freeze({ bossDown: 16, clear: 8 });
export const SLOW_MO_CUTOFF = 650;        // Hz while the combo cam slows the world
export const OPEN_CUTOFF = 18000;
export const PUMP_MIN_GAP = 0.09;         // s between two pumps

const STEPS_PER_BAR = 16;
const BASS_SCALE = Object.freeze([65.41, 73.42, 77.78, 87.31, 98.0, 110.0]);
const ARP_NOTES = Object.freeze([261.63, 311.13, 392.0, 523.25, 622.25, 784.0]);
const clamp01 = (v) => (v < 0 ? 0 : (v > 1 ? 1 : v));

/** Target heat for one frame of signals (0..1). Pure: the tests drive it directly. */
export function combatHeat({ engaged = 0, boss = false, bossHp = 1, playerHp = 1, pressure = 0, floor = 0 } = {}) {
  let heat = 0.1 + (Math.min(engaged, ENGAGE_SATURATION) / ENGAGE_SATURATION) * 0.42 + Math.min(pressure, PRESSURE_CAP);
  if (boss) heat += 0.32 + (bossHp < 0.35 ? 0.12 : 0);
  if (playerHp < LOW_HP_RATIO) heat += 0.08;
  return clamp01(Math.max(heat, floor));
}

/** Arrangement tier for a heat, stepping one way or the other only past a margin. */
export function tierForHeat(heat, prevTier = CALM_TIER) {
  let tier = prevTier;
  while (tier < CLIMAX_TIER && heat >= TIER_UP[tier]) tier += 1;
  while (tier > CALM_TIER && heat < TIER_UP[tier - 1] - TIER_HYSTERESIS) tier -= 1;
  return tier;
}

const isAlive = (e) => Boolean(e) && !e.isDead && !(e.hp <= 0);
const bossPhaseOf = (b) => Math.max(Number(b.phase) || 0, Number(b.bossPhase) || 0, 1);

export class MusicDirector {
  constructor(audio) {
    this.audio = audio;
    this.score = null;
    this.scoreStep = -1;
    // Filled in place by the editions every frame (no per-frame allocation).
    this.signals = {
      player: null, zombies: null, boss: null, slowMo: false, cleared: false, combo: 0, kills: 0
    };
    // Frame-to-frame tracking survives a reset (pause, game over, new run).
    this.trackedPlayer = null;
    this.lastHp = 0;
    this.lastCombo = 0;
    this.lastKills = 0;
    this.trackedBoss = null;
    this.bossPhase = 0;
    this.wasClearing = false;
    this.engaged = 0;
    this.lowHp = false;
    this.reset(0);
    this.bus = null;
    this.lastPumpAt = -Infinity;
    this.slowMo = false;
  }

  /** Enter on the next beat. Calling this again for the current stage leaves the phrase intact. */
  setStage(stage) {
    const score = scoreForStage(stage);
    if (score === this.score) return;
    this.score = score;
    if (score) this.audio.setKey?.(score.root, score.major, score.voice.mix);
    this.scoreStep = -1;
    // A jump away from a defeated boss must not replay its cadence in the new key.
    this.trackedBoss = null;
    this.bossPhase = 0;
    this.wasClearing = false;
    this.pendingCue = null;
    this.pendingAnswer = false;
    this.breathSteps = 0;
  }

  /** Musical state back to a level (heat, tier, pending cues); tracking is kept. */
  reset(level = 0) {
    this.baseline = clamp01(level);
    this.heat = this.baseline;
    this.target = this.baseline;
    this.pressure = 0;
    this.tier = tierForHeat(this.heat, CALM_TIER);
    this.pendingCue = null;
    this.pendingAnswer = false;
    this.breathSteps = 0;
  }

  // The player can strike at any time. Only the reply waits for the beat.
  answer() {
    this.pendingAnswer = !!(this.score && this.audio.enabled && this.audio.ctx?.state === 'running');
  }

  /** core audio.setIntensity(): a wave-level hint; low values mean a new run, pause or game over. */
  setBaseline(level) {
    const value = clamp01(Number(level) || 0);
    if (value <= RESET_INTENSITY) {
      this.reset(value);
      if (this.audio) this.audio.intensity = value;
      return;
    }
    this.baseline = value;
  }

  /** Queue a musical moment for the next beat ('boss', 'phase', 'bossDown', 'clear'). */
  /** Calls fn(kind) as each cue is detected (the combat juice listens for boss moments). */
  addCueListener(fn) {
    if (typeof fn !== 'function') return;
    if (!this.cueListeners) this.cueListeners = [];
    this.cueListeners.push(fn);
  }

  cue(kind) {
    const listeners = this.cueListeners;
    if (listeners) for (let i = 0; i < listeners.length; i++) listeners[i](kind);
    const rank = { clear: 1, phase: 2, boss: 3, bossDown: 4 };
    if (!this.pendingCue || rank[kind] >= rank[this.pendingCue]) this.pendingCue = kind;
  }

  /** Reads this frame's signals (real dt, not slowed by hitstop or slow motion). */
  update(dt) {
    const s = this.signals;
    const step = Math.max(0, Math.min(Number(dt) || 0, 0.25));
    const player = s.player;

    // Hits landed and kills, from the combo and kill counters.
    const combo = Number(s.combo) || 0;
    const hits = combo > this.lastCombo ? combo - this.lastCombo : (combo < this.lastCombo ? combo : 0);
    this.lastCombo = combo;
    const kills = Number(s.kills) || 0;
    const newKills = kills > this.lastKills ? kills - this.lastKills : 0;
    this.lastKills = kills;

    // Damage taken (a new player object starts fresh).
    let hurt = 0;
    let hpRatio = 1;
    if (player) {
      const maxHp = player.maxHp > 0 ? player.maxHp : 100;
      if (player !== this.trackedPlayer) {
        this.trackedPlayer = player;
        this.lastHp = player.hp;
      }
      if (player.hp < this.lastHp - 0.5) hurt = (this.lastHp - player.hp) / maxHp;
      this.lastHp = player.hp;
      hpRatio = player.isDead ? 0 : clamp01(player.hp / maxHp);
    }
    this.lowHp = Boolean(player) && hpRatio > 0 && hpRatio < LOW_HP_RATIO;

    this.pressure = Math.min(PRESSURE_CAP, this.pressure * Math.exp(-step / PRESSURE_DECAY_TIME)
      + hits * PRESSURE_PER_HIT + newKills * PRESSURE_PER_KILL + (hurt > 0 ? PRESSURE_PER_HURT + hurt * 0.4 : 0));
    if (newKills > 0) this.pump(0.72, 0.16);
    if (hurt > 0) this.pump(0.55, 0.25);

    // Engaged enemies near the player (bosses count separately).
    let engaged = 0;
    const zombies = s.zombies;
    if (player && zombies) {
      const hasDepth = Number.isFinite(player.z);
      for (let i = 0; i < zombies.length; i++) {
        const z = zombies[i];
        if (!isAlive(z) || z.isBoss) continue;
        if (Math.abs(z.x - player.x) > ENGAGE_RANGE) continue;
        if (hasDepth && Number.isFinite(z.z) && Math.abs(z.z - player.z) > ENGAGE_DEPTH) continue;
        engaged += 1;
      }
    }
    this.engaged = engaged;

    // Boss arrival, phase change and defeat.
    const boss = isAlive(s.boss) ? s.boss : null;
    if (boss && boss !== this.trackedBoss) {
      this.trackedBoss = boss;
      this.bossPhase = bossPhaseOf(boss);
      this.cue('boss');
    } else if (boss) {
      const phase = bossPhaseOf(boss);
      if (phase > this.bossPhase) this.cue('phase');
      this.bossPhase = phase;
    } else if (this.trackedBoss) {
      // Only a defeat gets the cadence; a boss removed by a stage jump or new run just stops.
      if (this.trackedBoss.isDead || this.trackedBoss.hp <= 0) this.cue('bossDown');
      this.trackedBoss = null;
      this.bossPhase = 0;
    }
    if (s.cleared && !this.wasClearing && !boss) this.cue('clear');
    this.wasClearing = Boolean(s.cleared);

    this.target = combatHeat({
      engaged,
      boss: Boolean(boss),
      bossHp: boss && boss.maxHp > 0 ? boss.hp / boss.maxHp : 1,
      playerHp: hpRatio,
      pressure: this.pressure,
      floor: this.baseline * BASELINE_FLOOR
    });
    const tau = this.target > this.heat ? HEAT_RISE_TIME : HEAT_FALL_TIME;
    this.heat += (this.target - this.heat) * (1 - Math.exp(-step / tau));
    if (this.audio) this.audio.intensity = this.heat; // core synth filters and arp follow it too

    this.setSlowMo(Boolean(s.slowMo));
  }

  // --------------------------------------------------------------------------
  // Audio graph: bgmGain -> pump gain -> low-pass -> music bed -> master
  // --------------------------------------------------------------------------
  ensureBus() {
    const a = this.audio;
    if (this.bus || !a?.ctx || !a.bgmGain || !a.masterGain) return this.bus;
    try {
      const pump = a.ctx.createGain();
      const filter = a.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.7;
      filter.frequency.value = OPEN_CUTOFF;
      a.bgmGain.disconnect();
      a.bgmGain.connect(pump);
      pump.connect(filter);
      filter.connect(a.musicBed || a.masterGain);
      this.bus = { pump, filter };
    } catch (e) {
      this.bus = null;
    }
    return this.bus;
  }

  pump(depth, release) {
    const a = this.audio;
    const bus = this.bus;
    if (!bus || !a?.ctx) return;
    const t = a.ctx.currentTime;
    if (t - this.lastPumpAt < PUMP_MIN_GAP) return;
    this.lastPumpAt = t;
    try {
      const g = bus.pump.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(depth, t + 0.02);
      g.linearRampToValueAtTime(1, t + 0.02 + release);
    } catch (e) {}
  }

  setSlowMo(on) {
    if (on === this.slowMo) return;
    this.slowMo = on;
    const a = this.audio;
    if (!this.bus || !a?.ctx) return;
    try {
      const f = this.bus.filter.frequency;
      const t = a.ctx.currentTime;
      f.cancelScheduledValues(t);
      f.setValueAtTime(f.value, t);
      f.setTargetAtTime(on ? SLOW_MO_CUTOFF : OPEN_CUTOFF, t, on ? 0.06 : 0.18);
    } catch (e) {}
  }

  // --------------------------------------------------------------------------
  // Sequencer (replaces audio.playBGMStep; core's scheduler still drives it)
  // --------------------------------------------------------------------------
  playStep(step, when, coreStep) {
    const a = this.audio;
    if (!a.enabled || !a.ctx || a.ctx.state === 'suspended' || a.ctx.state === 'interrupted') return;
    if (a.whiteVoidMode) {
      coreStep(step, when);
      return;
    }
    this.ensureBus();
    const t = Number.isFinite(when) ? when : a.ctx.currentTime;
    if (this.score) {
      if (this.scoreStep < 0 && step % 4 !== 0) return;
      this.scoreStep = (this.scoreStep + 1) % PHRASE_STEPS;
      step = this.scoreStep;
    }
    const inBar = step % STEPS_PER_BAR;
    if (step % 8 === 0) a.barClock = { at: t, gap: 120 / a.bgmTempo }; // stage 30 strikes on it (rule_book.js)

    const tempoTarget = (this.score?.bpm ?? a.actBaseTempo) + Math.round(this.heat * TEMPO_HEAT_RANGE);
    const gap = tempoTarget - a.bgmTempo;
    a.bgmTempo += Math.max(-TEMPO_GLIDE_PER_STEP, Math.min(TEMPO_GLIDE_PER_STEP, gap));

    // The arrangement only changes on a bar line.
    if (inBar === 0) {
      this.tier = tierForHeat(this.heat, this.tier);
      a.keepTime?.();
      a.setRoom?.(this.score?.voice.room ?? 0.4);
    }

    try {
      if (this.pendingAnswer && step % 4 === 0) {
        this.pendingAnswer = false;
        // Give boss entrances and victory cadences the whole beat.
        if (!this.pendingCue && !this.breathSteps && this.score) {
          const root = this.score.tones[3 + this.score.chords[Math.floor(step / STEPS_PER_BAR) % 4]];
          const tick = 15 / a.bgmTempo;
          a.synthesizeSynthNote(root * 4, t, tick * 1.4, 'triangle', .21);
          a.synthesizeSynthNote(root * 6, t + tick, tick * 1.4, 'triangle', .21);
          a.synthesizeSynthNote(root * 8, t + 2 * tick, tick * 4, 'triangle', .21);
        }
      }
      if (this.pendingCue && step % 4 === 0) this.playCue(this.pendingCue, t);
      if (this.breathSteps > 0) {
        this.breathSteps -= 1;
        // Keep the campaign clear of a second bass note under the victory fanfare.
        if (!this.score && inBar === 0) a.synthesizeSynthNote(BASS_SCALE[0] * a.actTranspose, t, 1.4, 'triangle', 0.14);
        return;
      }
      if (this.score) playScoreStep(a, this.score, step, t, this.tier, this.lowHp);
      else this.playGroove(step, inBar, t);
    } catch (e) {}
  }

  playCue(kind, t) {
    const a = this.audio;
    const root = this.score?.root ?? BASS_SCALE[0] * a.actTranspose;
    this.pendingCue = null;
    if (kind === 'clear' && this.breathSteps > 0) return; // a late clear must not shorten a boss rest
    if (kind === 'boss' || kind === 'phase') {
      a.createNoiseBurst(kind === 'boss' ? 1.3 : 0.9, 0.2, 6200, a.bgmGain, t);
      a.synthesizeDrum('kick', t, 0.48);
      a.synthesizeSynthNote(root * 0.5, t, kind === 'boss' ? 1.1 : 0.7, 'sawtooth', 0.2);
    } else {
      // A resolving cadence, then the drums rest so the victory sound has room.
      a.createNoiseBurst(0.8, 0.11, 5200, a.bgmGain, t);
      a.synthesizeSynthNote(root, t, 0.9, 'triangle', 0.18); // the boss fanfare in audio.js shares this key
      this.breathSteps = BREATH_STEPS[kind] || 0;
    }
  }

  playGroove(step, inBar, t) {
    const a = this.audio;
    const tier = this.tier;
    const tr = a.actTranspose;

    if (tier === CALM_TIER) {
      // Half-time: room to breathe between packs.
      if (inBar === 0 || inBar === 10) a.synthesizeDrum('kick', t, 0.28);
      if (inBar === 8) a.synthesizeDrum('snare', t, 0.22);
      if (step % 4 === 2) a.synthesizeDrum('hihat', t, 0.08);
      if (step % 8 === 0) a.synthesizeSynthNote(BASS_SCALE[step < STEPS_PER_BAR ? 0 : 3] * tr, t, 0.5, 'sawtooth', 0.14);
      return;
    }

    // Groove (tier 1 and up): the core loop's pattern.
    if (step % 4 === 0) a.synthesizeDrum('kick', t);
    if (step % 8 === 4) a.synthesizeDrum('snare', t);
    if (step % 2 === 0) a.synthesizeDrum('hihat', t, step % 4 === 2 ? 0.2 : 0.1);
    if (step % 2 === 0) {
      const noteIdx = (Math.floor(step / 4) + (step % 8 === 0 ? 0 : 2)) % BASS_SCALE.length;
      a.synthesizeSynthNote(BASS_SCALE[noteIdx] * tr, t, 0.15, 'sawtooth', 0.18);
    }
    if (this.lowHp && inBar === 2) a.synthesizeDrum('kick', t, 0.22); // heartbeat: ba-dum

    if (tier >= 2) {
      // Drive: 16th hats, the arp, and a kick pushing into the next bar.
      if (step % 2 === 1) a.createNoiseBurst(0.02, 0.035, 8000, a.bgmGain, t);
      if (step % 2 === 1) a.synthesizeSynthNote(ARP_NOTES[(step * 3) % ARP_NOTES.length] * tr, t, 0.08, 'triangle', 0.06 + 0.06 * this.heat);
      if (inBar === 14) a.synthesizeDrum('kick', t, 0.3);
    }
    if (tier === CLIMAX_TIER) {
      // Climax: lead an octave up on the offbeats and a snare fill closing each phrase.
      if (step % 4 === 2) a.synthesizeSynthNote(ARP_NOTES[(step >> 2) % ARP_NOTES.length] * 2 * tr, t, 0.12, 'square', 0.05);
      if (step % 8 === 6) a.synthesizeDrum('kick', t, 0.26);
      if (step >= 28) a.synthesizeDrum('snare', t, 0.12 + (step - 28) * 0.05);
    }
  }
}

let installed = null;

/** Installs the director on the shared audio singleton once and returns it. */
export function installMusicDirector(audio) {
  if (!audio) return null;
  if (audio._musicDirector) return audio._musicDirector;
  const director = new MusicDirector(audio);
  const coreStep = audio.playBGMStep.bind(audio);
  audio.playBGMStep = (step, when = null) => director.playStep(step, when, coreStep);
  audio.setIntensity = (level) => director.setBaseline(level);
  audio._musicDirector = director;
  installed = director;
  return director;
}

export function getMusicDirector() {
  return installed;
}

/** One call per frame from an edition's update: fills the signals in place and updates. */
export function senseCombatMusic(director, dt, player, waves, combat, slowMo = false) {
  if (!director) return;
  const s = director.signals;
  s.player = player || null;
  s.zombies = waves?.zombies || null;
  s.boss = waves?.bossZombie || null;
  s.cleared = waves?.isWaveClearing === true;
  s.combo = combat?.combo || 0;
  s.kills = combat?.totalKills || 0;
  s.slowMo = slowMo === true;
  director.update(dt);
}
