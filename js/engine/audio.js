// The sound engine: the mixing desk, the band's instruments and a recipe for every effect.
//
//   effects -> sfxGain -+-> master -> glue compressor -> soft limiter -> speakers
//                       +-> room (short reverb) -^
//   music   -> bgmGain --------^    (leads also feed an echo that keeps time with the song)
//
// An effect layers three kinds of sound, each with a fast attack and a natural decay:
// tones, filtered noise and struck objects. Every play differs a little, sounds placed in
// the arena come from their side of the screen, and notes are taken from the song's key.

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const list = (v) => (Array.isArray(v) ? v : [v]);

const WOOD = [1, 2.76, 5.4];
const METAL = [1, 1.58, 2.24, 2.92, 4.16, 5.43];
const BELL = [1, 2, 3.01, 4.2];
const MAJOR = [0, 2, 4, 7, 9];
const MINOR = [0, 3, 5, 7, 10];
/** Overlapping sounds allowed before the small ones (rank 0) and the normal ones (rank 1) stay out. */
export const CROWDED = [8, 14];

/** One sound being built. Times are seconds from its start; `d` is how long it rings after the attack `a`. */
class Layers {
  constructor(engine, out, t, pitch) {
    Object.assign(this, { engine, ctx: engine.ctx, out, t, pitch, end: 0 });
  }
  glide(param, freqs, t, d) {
    const f = list(freqs).map((hz) => clamp(hz * this.pitch, 20, 16000));
    param.setValueAtTime(f[0], t);
    for (let i = 1; i < f.length; i++) param.exponentialRampToValueAtTime(f[i], t + (d * i) / (f.length - 1));
  }
  env(v, t, a, d) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(v * 0.012, t + a + d);
    g.gain.linearRampToValueAtTime(0, t + a + d * 1.2);
    return g;
  }
  filter(type, freqs, q, t, d) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.Q.setValueAtTime(q, t);
    this.glide(f.frequency, freqs, t, d);
    return f;
  }
  wobble(param, hz, depth, t, end) {
    const lfo = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    lfo.frequency.setValueAtTime(hz, t);
    g.gain.setValueAtTime(depth, t);
    lfo.connect(g);
    g.connect(param);
    lfo.start(t);
    lfo.stop(end);
  }
  play(src, v, a, d, at, { mouth, lp, rough }) {
    const t = this.t + at;
    const end = t + a + d * 1.2 + 0.02;
    const g = this.env(mouth ? v * 2.4 : v, t, a, d);
    if (mouth) {
      // Two resonances of a throat turn a buzz into a voice.
      for (const [i, m] of mouth.entries()) {
        const f = this.filter('bandpass', m, 3 + i * 2, t, a + d);
        src.connect(f);
        f.connect(g);
      }
    } else if (lp) {
      const f = this.filter('lowpass', lp, 0.8, t, a + d);
      src.connect(f);
      f.connect(g);
    } else src.connect(g);
    if (rough) {
      const am = this.ctx.createGain();
      am.gain.setValueAtTime(0.6, t);
      this.wobble(am.gain, rough, 0.4, t, end);
      g.connect(am);
      am.connect(this.out);
    } else g.connect(this.out);
    this.end = Math.max(this.end, at + a + d);
    return [t, end];
  }
  tone(type, freqs, d, v, { a = 0.003, at = 0, vib, ...shape } = {}) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    const [t, end] = this.play(osc, v, a, d, at, shape);
    this.glide(osc.frequency, freqs, t, a + d);
    if (vib) this.wobble(osc.detune, vib[0], vib[1], t, end);
    osc.start(t);
    osc.stop(end);
  }
  noise(type, freqs, d, v, { a = 0.002, at = 0, q = 0.8, rough } = {}) {
    if (!this.engine.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.engine.noiseBuffer;
    src.loop = true;
    const f = this.filter(type, freqs, q, this.t + at, a + d);
    src.connect(f);
    const [t, end] = this.play(f, v, a, d, at, { rough });
    src.start(t, Math.random() * 1.5);
    src.stop(end);
  }
  struck(hz, partials, d, v, { at = 0 } = {}) {
    partials.forEach((r, i) => this.tone('sine', hz * r, d / (1 + i * 0.7), v / (1 + i * 0.8), { at, a: 0.0015 }));
  }
  /** Note n of the song's five-note scale, so rewards and combos are always in tune. */
  note(n) {
    const { root, major } = this.engine.key;
    const s = major ? MAJOR : MINOR;
    return (root * 8 * 2 ** (Math.floor(n / 5) + s[((n % 5) + 5) % 5] / 12)) / this.pitch;
  }
  bell(n, d, v, at = 0) {
    this.struck(this.note(n), BELL, d, v, { at });
  }
  brass(hz, d, v, at = 0) {
    for (const cents of [0.996, 1.004]) this.tone('sawtooth', hz * cents, d, v, { at, a: 0.018, lp: [hz * 2, hz * 7, hz * 2.5] });
  }
}

// name: [rank, level, shortest gap in seconds, recipe, drive]. Rank 2 always plays.
export const SOUNDS = {
  Punch: [1, 0.45, 0.02, (s, type) => {
    if (type === 'heavy') {
      s.tone('sine', [190, 46], 0.17, 0.75, { a: 0.002 });
      s.noise('lowpass', [2600, 320], 0.12, 1.1);
      s.noise('highpass', 3000, 0.014, 0.3);
      s.struck(190, WOOD, 0.06, 0.28);
    } else {
      s.tone('sine', [215, 72], 0.065, 0.65, { a: 0.002 });
      s.noise('bandpass', [1500, 560], 0.055, 1.3, { q: 0.7 });
      s.noise('highpass', 3200, 0.012, 0.2);
    }
  }, true],
  FinisherImpact: [2, 0.31, 0.06, (s) => {
    s.tone('sine', [165, 36], 0.38, 0.8);
    s.noise('lowpass', [3600, 240], 0.32, 1.1);
    s.noise('highpass', 2800, 0.02, 0.3);
    s.noise('bandpass', [480, 260], 0.4, 0.8, { at: 0.05, rough: 19 });
  }, true],
  Whoosh: [0, 0.66, 0.05, (s) => s.noise('bandpass', [420, 1500, 520], 0.13, 0.9, { a: 0.05, q: 1.1 })],
  Slash: [0, 0.66, 0.04, (s) => {
    s.noise('bandpass', [900, 4000, 1400], 0.12, 0.9, { a: 0.035, q: 1.5 });
    s.noise('highpass', 5200, 0.05, 0.14, { at: 0.03 });
  }],
  FlashStep: [1, 0.96, 0.05, (s) => {
    s.noise('bandpass', [500, 3600], 0.12, 0.8, { a: 0.05, q: 1.4 });
    s.tone('sine', [1500, 620], 0.12, 0.16, { a: 0.012 });
  }],
  BassDrop: [1, 0.21, 0.08, (s) => {
    s.tone('sine', [150, 38], 0.36, 0.8, { a: 0.004 });
    s.tone('triangle', [330, 90], 0.16, 0.45);
    s.noise('lowpass', [900, 200], 0.1, 0.5);
  }, true],
  GrabThrow: [1, 0.85, 0.05, (s) => {
    s.noise('bandpass', [350, 1200, 300], 0.18, 0.8, { a: 0.03 });
    s.tone('sine', [130, 58], 0.09, 0.7, { at: 0.02 });
    s.noise('bandpass', 2000, 0.04, 0.35);
  }],
  MouseClick: [1, 0.64, 0.03, (s) => {
    for (const [at, v, hz] of [[0, 0.7, 1750], [0.055, 0.35, 2300]]) {
      s.struck(hz, [1, 2.3], 0.014, v, { at });
      s.noise('highpass', 2500, 0.006, v, { at });
    }
  }],
  WindowsError: [2, 0.52, 0.2, (s) => [523.25, 659.25, 415.3].forEach((hz, i) => s.struck(hz, BELL, 0.5, 0.34, { at: i > 1 ? 0.16 : 0 }))],
  RecycleBinDelete: [1, 1.2, 0.1, (s) => {
    for (let i = 0; i < 6; i++) s.noise('bandpass', rand(1700, 4600), rand(0.03, 0.05), 0.6, { at: i * 0.035 + rand(0, 0.015), q: 1.4 });
    s.noise('lowpass', [900, 200], 0.2, 0.4);
  }],
  DoorUnlock: [2, 0.55, 0.2, (s) => [0, 2, 3, 5, 7].forEach((n, i) => s.bell(n, 0.4, 0.3, i * 0.06))],
  DoorEnter: [2, 0.71, 0.2, (s) => {
    s.noise('bandpass', [300, 2600], 0.25, 0.6, { a: 0.22 });
    s.tone('sine', [s.note(-5), s.note(0)], 0.25, 0.35, { a: 0.18 });
    s.bell(5, 0.5, 0.3, 0.3);
  }],
  Land: [0, 0.85, 0.05, (s, speed = 580) => {
    const v = Math.min(1, 0.2 + speed * 0.0009);
    s.tone('sine', [108, 44], 0.07, v);
    s.noise('lowpass', [900, 200], 0.055, v * 0.8);
  }],
  WallKick: [1, 0.94, 0.05, (s) => {
    s.tone('sine', [250, 115], 0.06, 0.7);
    s.noise('bandpass', [1900, 700], 0.05, 0.8);
  }],
  Skid: [0, 0.55, 0.1, (s) => s.noise('bandpass', [2500, 1500], 0.12, 0.8, { a: 0.02, q: 1.3, rough: 48 })],
  PlayerHurt: [2, 0.79, 0.08, (s) => {
    s.tone('sine', [150, 55], 0.12, 0.9);
    s.noise('bandpass', [900, 400], 0.07, 0.7);
    s.tone('sawtooth', [250, 160], 0.14, 0.9, { a: 0.012, mouth: [[700, 520], [1200, 950]] });
  }],
  PlayerEffort: [0, 0.28, 0.9, (s) => s.tone('sawtooth', [215, 270, 185], 0.09, 0.8, { a: 0.014, mouth: [620, 1150] })],
  RunnerScreech: [1, 0.4, 0.15, (s) => s.tone('sawtooth', [440, 900, 480], 0.2, 0.9, { a: 0.02, mouth: [[1000, 1500], [2100, 2600]], rough: 34 })],
  AcidSizzle: [0, 0.56, 0.12, (s) => {
    s.noise('highpass', [3600, 5000], 0.3, 0.4, { a: 0.01, rough: 37 });
    s.noise('bandpass', 1500, 0.1, 0.5);
  }],
  SpitterSpit: [1, 0.9, 0.06, (s) => {
    s.noise('bandpass', [700, 2300], 0.06, 0.8);
    s.tone('sine', [230, 540], 0.07, 0.6, { a: 0.008 });
    s.noise('lowpass', 900, 0.09, 0.4, { at: 0.03 });
  }],
  BruteStomp: [2, 0.42, 0.08, (s) => {
    s.tone('sine', [118, 36], 0.34, 0.8);
    s.noise('lowpass', [1300, 160], 0.26, 1);
    s.struck(165, [1, 1.7, 2.3], 0.1, 0.45);
    s.noise('bandpass', 1300, 0.18, 0.45, { at: 0.05, rough: 23 });
  }, true],
  BossRoar: [2, 0.7, 0.5, (s) => {
    for (const x of [1, 1.013]) s.tone('sawtooth', [78 * x, 128 * x, 104 * x, 56 * x], 0.95, 0.7, { a: 0.08, mouth: [[420, 820, 380], [1000, 1500, 860]], rough: 29 });
    s.tone('sine', [70, 44], 0.9, 0.2, { a: 0.05 });
    s.noise('bandpass', [620, 340], 0.85, 0.7, { a: 0.09, rough: 31 });
  }, true],
  InkPickup: [1, 0.35, 0.04, (s) => {
    const hz = s.note(s.engine.climb('ink') + 2);
    s.tone('sine', [hz * 0.6, hz], 0.03, 0.4);
    s.struck(hz, [1, 2, 4], 0.22, 0.55, { at: 0.012 });
  }],
  LaserZap: [1, 0.63, 0.07, (s) => {
    s.tone('sawtooth', [1300, 180], 0.11, 0.6, { lp: [4600, 800] });
    s.noise('bandpass', [3400, 1400], 0.07, 0.5);
  }],
  ComboMilestone: [2, 0.67, 0.2, (s) => [0, 2, 3, 5].forEach((n, i) => {
    s.bell(n, 0.35, 0.32, i * 0.05);
    s.brass(s.note(n - 5), 0.14, 0.12, i * 0.05);
  })],
  ZombieGroan: [0, 0.3, 0.25, (s) => {
    const hz = rand(76, 104);
    s.tone('sawtooth', [hz, hz * 1.14, hz * 0.7], 0.4, 1, { a: 0.09, mouth: [[430, 640, 360], [950, 1180, 760]], vib: [5, 30] });
    s.noise('bandpass', [700, 450], 0.3, 0.16, { a: 0.1 });
  }],
  ZombieDeath: [1, 0.56, 0.04, (s) => {
    s.noise('lowpass', [1700, 180], 0.15, 0.8);
    s.tone('sine', [125, 42], 0.12, 0.7);
    s.tone('sawtooth', [150, 62], 0.2, 0.7, { a: 0.012, mouth: [[560, 330], [1000, 650]] });
  }],
  Jump: [1, 0.45, 0.05, (s) => {
    s.tone('sine', [190, 420], 0.1, 0.6, { a: 0.01 });
    s.noise('bandpass', [500, 1300], 0.08, 0.5, { a: 0.03 });
  }],
  Dodge: [1, 0.87, 0.05, (s) => s.noise('bandpass', [300, 1300, 600], 0.17, 0.9, { a: 0.045, q: 0.9 })],
  BlockPlace: [1, 0.72, 0.06, (s) => {
    for (let i = 0; i < 3; i++) s.noise('bandpass', rand(2300, 3600), 0.03, 0.45, { at: i * 0.04, a: 0.01, q: 1.2 });
    s.struck(215, WOOD, 0.09, 0.6, { at: 0.1 });
    s.tone('sine', [140, 70], 0.07, 0.6, { at: 0.1 });
  }],
  AnvilHit: [2, 0.54, 0.06, (s) => {
    s.struck(494, METAL, 0.6, 0.42);
    s.tone('sine', [150, 52], 0.14, 0.5);
    s.noise('highpass', 2600, 0.02, 0.4);
  }],
  Awakening: [2, 0.31, 0.4, (s) => {
    const r = s.note(-15);
    s.noise('bandpass', [260, 3800], 0.15, 0.5, { a: 0.6 });
    for (const x of [1, 1.5, 2.01]) s.tone('sawtooth', [r * x, r * x * 2], 0.25, 0.22, { a: 0.6, lp: [300, 3800] });
    s.tone('sine', [98, 31], 0.5, 1, { at: 0.66 });
    [0, 2, 3, 5].forEach((n, i) => s.bell(n, 0.7, 0.2, 0.68 + i * 0.035));
  }, true],
  LaserBeam: [2, 0.5, 0.1, (s) => {
    for (const x of [1, 1.01]) s.tone('sawtooth', [220 * x, 190 * x], 0.36, 0.45, { lp: [3600, 800] });
    s.noise('bandpass', [2400, 1000], 0.28, 0.45);
    s.tone('sine', [92, 60], 0.3, 0.7);
  }],
  WaveStart: [2, 0.8, 0.3, (s) => [[-5, 0], [-2, 0.12], [0, 0.24]].forEach(([n, at]) => s.brass(s.note(n), at > 0.2 ? 0.5 : 0.13, 0.4, at))],
  UpgradeBuy: [2, 0.4, 0.08, (s) => {
    s.struck(1980, [1, 1.51, 2.4], 0.1, 0.3);
    [3, 5, 7].forEach((n, i) => s.bell(n, 0.32, 0.36, 0.05 + i * 0.055));
  }],
  DarkBladeSlash: [1, 0.8, 0.05, (s) => {
    s.noise('bandpass', [900, 3800, 1100], 0.15, 0.9, { a: 0.03, q: 1.5 });
    s.tone('sawtooth', [300, 88], 0.16, 0.5, { lp: [1700, 380] });
    s.struck(940, METAL, 0.2, 0.09);
  }],
  TeleportZap: [1, 0.46, 0.06, (s) => {
    s.tone('sine', [300, 1500], 0.04, 0.4, { a: 0.03 });
    s.noise('bandpass', [1200, 4400, 900], 0.12, 0.6, { a: 0.05 });
    s.tone('sine', [820, 230], 0.09, 0.4, { at: 0.07 });
  }],
  ViraBotSpawn: [1, 0.6, 0.08, (s) => {
    for (let i = 0; i < 5; i++) s.tone('square', 220 * 2 ** Math.floor(rand(0, 3)) * [1, 1.5][i % 2], 0.028, 0.4, { at: i * 0.036, lp: 1900 });
    s.noise('bandpass', 1700, 0.12, 0.3);
  }],
  DoomLaserCharge: [2, 0.51, 0.3, (s) => {
    s.tone('sawtooth', [48, 185], 0.12, 0.7, { a: 0.62, lp: [260, 2400], rough: 22 });
    s.noise('bandpass', [300, 2900], 0.12, 0.5, { a: 0.62 });
  }],
  DoomLaserFire: [2, 0.25, 0.15, (s) => {
    for (const x of [1, 1.012]) s.tone('sawtooth', [150 * x, 70 * x], 0.5, 0.55, { lp: [4600, 460] });
    s.tone('sine', [120, 36], 0.45, 0.7);
    s.noise('lowpass', [5600, 420], 0.45, 1);
  }, true],
  BossVictoryFanfare: [2, 0.62, 1, (s) => {
    const root = s.engine.key.root * 4;
    const chord = (semis, at, d, v) => semis.forEach((n) => s.brass(root * 2 ** (n / 12), d, v, at));
    for (const at of [0, 0.13, 0.26]) chord([0, 7], at, 0.09, 0.26);
    chord([5, 9, 12], 0.42, 0.24, 0.24);
    chord([7, 11, 14], 0.7, 0.24, 0.24);
    chord([0, 7, 12, 16], 0.98, 1.1, 0.26);
    [0, 4, 7, 12].forEach((n, i) => s.struck(root * 4 * 2 ** (n / 12), BELL, 0.7, 0.13, { at: 1 + i * 0.07 }));
  }],
  SpeechChirp: [0, 0.5, 0.03, (s) => s.tone('triangle', rand(420, 620), 0.035, 0.6, { a: 0.006 })]
};

// The band. osc: [wave, frequency ratio, level]; cut: how the tone opens and closes, as multiples
// of the note; hold: share of the note at full level; echo: how much goes to the delay.
const patch = (osc, cut, a, hold, tail, echo, more) => ({ osc, cut, a, hold, tail, echo, ...more });
const PATCHES = {
  whistle: patch([['triangle', 1, 1.5], ['sine', 2, 0.4], ['sine', 3, 0.16]], [6, 8, 6], 0.02, 0.8, 0.12, 0.3, { vib: [5.2, 10] }),
  chip: patch([['square', 0.997, 1], ['square', 1.003, 1]], [9, 6, 3.5], 0.005, 0.5, 0.08, 0.35),
  marimba: patch([['sine', 1, 1.8], ['sine', 3.93, 0.6], ['sine', 9.2, 0.12]], [14, 10, 6], 0.002, 0, 0.34, 0.3),
  brass: patch([['sawtooth', 0.996, 1], ['sawtooth', 1.004, 1]], [2, 7, 3.5], 0.025, 0.7, 0.09, 0.25, { vib: [5, 7] }),
  glass: patch([['sine', 1, 1.2], ['sine', 2.005, 0.5], ['sine', 3.01, 0.22]], [9, 7, 4], 0.05, 0.6, 0.5, 0.5, { vib: [4, 6] }),
  bell: patch([['sine', 1, 1.5], ['sine', 2.76, 0.55], ['sine', 5.4, 0.22]], [12, 8, 4], 0.002, 0, 0.6, 0.35),
  pluck: patch([['sawtooth', 0.997, 1.3], ['square', 1.003, 0.7]], [14, 5, 2], 0.003, 0, 0.22, 0.4),
  sawtooth: patch([['sawtooth', 1, 0.6], ['sine', 1, 0.2]], [12, 5, 2.6], 0.005, 0.55, 0.05, 0),
  square: patch([['square', 1, 0.6]], [7, 3, 2], 0.005, 0.5, 0.06, 0.2),
  triangle: patch([['triangle', 1, 0.65], ['sawtooth', 2, 0.1]], [14, 9, 6], 0.006, 0.6, 0.07, 0),
  sine: patch([['sine', 1, 0.55], ['triangle', 2, 0.22]], [12, 8, 6], 0.012, 0.6, 0.12, 0),
  keys: patch([['sine', 1, 1.1], ['triangle', 2, 0.45], ['sine', 7, 0.1]], [14, 9, 6], 0.004, 0.1, 0.35, 0.12),
  stab: patch([['sawtooth', 0.995, 0.9], ['sawtooth', 1.006, 0.9]], [12, 6, 3], 0.004, 0.2, 0.1, 0.25),
  pad: patch([['sawtooth', 0.996, 0.5], ['sawtooth', 1.004, 0.5]], [3, 5, 3.5], 0.16, 0.85, 0.35, 0.1)
};

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.bgmPlaying = false;
    this.bgmTempo = 120;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmNextStepTime = 0;
    this.bgmDucked = false;
    this.musicAct = 1;
    this.actTranspose = 1;
    this.actBaseTempo = 120;
    this.intensity = 0;
    this.masterGain = this.compressor = this.sfxGain = this.bgmGain = this.noiseBuffer = null;
    this.setKey(65.406, false);
    this.musicLevel = 0.7; // what the Music slider last asked for, so ducking returns to it
    this.view = null; // the visible part of the arena: { x, half }
    this.place = null; // where the next sounds happen
    this.heard = {};
    this.live = [];
    this.climbs = {};
  }

  init() {
    if (this.ctx) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const ctx = this.ctx = new AudioContext();
      const gain = (v, to) => {
        const g = ctx.createGain();
        g.gain.setValueAtTime(v, ctx.currentTime);
        if (to) g.connect(to);
        return g;
      };
      // The last stage bends peaks over instead of letting the speakers clip them.
      const limit = ctx.createWaveShaper();
      limit.curve = Float32Array.from({ length: 2049 }, (_, i) => {
        const x = (i / 1024 - 1) * 2;
        const over = Math.abs(x) - 0.6;
        return over <= 0 ? x : Math.sign(x) * (0.6 + 0.36 * Math.tanh(over / 0.36));
      });
      limit.connect(ctx.destination);
      const comp = this.compressor = ctx.createDynamicsCompressor();
      for (const [k, v] of Object.entries({ threshold: -16, knee: 14, ratio: 3, attack: 0.006, release: 0.16 })) comp[k].setValueAtTime(v, ctx.currentTime);
      comp.connect(gain(0.5, limit)); // the curve above spans twice full scale
      this.masterGain = gain(this.enabled ? 0.7 : 0, comp);
      // Both step back while somebody talks (3d/js/voice_fx.js).
      this.sfxGain = gain(0.85, this.sfxBed = gain(1, this.masterGain));
      this.bgmGain = gain(this.musicLevel, this.musicBed = gain(1, this.masterGain));

      const samples = ctx.sampleRate * 2;
      this.noiseBuffer = ctx.createBuffer(1, samples, ctx.sampleRate);
      const white = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples; i++) white[i] = Math.random() * 2 - 1;

      this.room = ctx.createConvolver();
      this.room.connect(gain(0.5, this.masterGain));
      this.sfxGain.connect(gain(0.3, this.room));
      this.setRoom(0.4);

      // An echo on the dotted eighth, one side then the other.
      this.echo = gain(1);
      const sides = [-0.6, 0.6].map((pan) => {
        const delay = ctx.createDelay(1);
        const soft = ctx.createBiquadFilter();
        soft.type = 'lowpass';
        soft.frequency.setValueAtTime(2300, ctx.currentTime);
        delay.connect(soft);
        const side = ctx.createStereoPanner();
        side.pan.setValueAtTime(pan, ctx.currentTime);
        soft.connect(side);
        side.connect(this.bgmGain);
        return { delay, soft };
      });
      this.echo.connect(sides[0].delay);
      sides[0].soft.connect(gain(0.6, sides[1].delay));
      sides[1].soft.connect(gain(0.4, sides[0].delay));
      this.echoTimes = sides.map((s) => s.delay.delayTime);
      this.keepTime();
      this.startBGM();
    } catch (e) {
      console.warn('Web Audio API not supported or blocked:', e);
    }
  }

  toggleAudio() {
    return this.setEnabled(!this.enabled);
  }
  setEnabled(value) {
    this.enabled = value !== false;
    if (this.masterGain && this.ctx) {
      try { this.masterGain.gain.setTargetAtTime(this.enabled ? 0.7 : 0, this.ctx.currentTime, 0.015); } catch (e) {}
    }
    return this.enabled;
  }
  /** After a call or a lock Safari says 'interrupted' where others say 'suspended'. */
  resume() {
    if (!this.ctx || this.asleep || this.ctx.state === 'running' || this.ctx.state === 'closed') return;
    try { this.ctx.resume()?.catch?.(() => {}); } catch (e) {}
  }
  /** In the background: no sound, and no work for it. */
  sleep() {
    this.asleep = true;
    try { this.ctx?.suspend?.()?.catch?.(() => {}); } catch (e) {}
  }
  wake() {
    this.asleep = false;
    this.resume();
  }

  /** How long the arena rings, in seconds: a desk is dry, a cave is long. */
  setRoom(seconds) {
    if (!this.room || this.roomSize === seconds) return;
    this.roomSize = seconds;
    const { sampleRate } = this.ctx;
    const n = Math.ceil(sampleRate * seconds);
    const buf = this.ctx.createBuffer(2, n, sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let low = 0;
      for (let i = 0; i < n; i++) {
        const p = i / n;
        low += (Math.random() * 2 - 1 - low) * (0.55 - 0.45 * p); // darker as it fades
        d[i] = low * Math.exp(-5.5 * p) * Math.min(1, i / 200);
      }
    }
    this.room.buffer = buf;
  }
  /** The song's key, for effects that play notes, and how loud its instruments sit over the drums. */
  setKey(root, major, bandLevel = 1) {
    this.key = { root, major };
    this.bandLevel = bandLevel;
  }
  keepTime() {
    if (this.echoTimes) for (const t of this.echoTimes) t.setTargetAtTime(45 / this.bgmTempo, this.ctx.currentTime, 0.2);
  }
  /** Counts up while something repeats within a second, for notes that climb. */
  climb(name) {
    const now = this.ctx.currentTime;
    const c = this.climbs[name];
    const n = c && now - c.t < 0.9 ? Math.min(9, c.n + 1) : 0;
    this.climbs[name] = { t: now, n };
    return n;
  }

  /** Plays a recipe. Options: pitch, gain, pan (-1..1), at (seconds from now). */
  sound(name, arg, { pitch = 1, gain = 1, pan = null, at = 0 } = {}) {
    const recipe = SOUNDS[name];
    if (!recipe || !this.enabled || !this.ctx || !this.sfxGain) return false;
    const [rank, level, gap, make, drive] = recipe;
    try {
      this.resume();
      const now = this.ctx.currentTime;
      const h = this.heard[name] ||= { t: -9, n: 0 };
      if (now - h.t < gap && now >= h.t) return false;
      this.live = this.live.filter((end) => end > now);
      if (this.live.length >= (CROWDED[rank] ?? Infinity)) return false;
      // A sound that keeps repeating steps back a little, so a flurry stays comfortable.
      h.n = h.n * Math.exp((h.t - now) / 0.5) + 1;
      h.t = now;
      const out = this.ctx.createGain();
      out.gain.setValueAtTime(level * gain * h.n ** -0.3 * rand(0.9, 1.06), now);
      let tail = out;
      if (drive && this.ctx.createWaveShaper) {
        const shaper = this.ctx.createWaveShaper();
        shaper.curve = this.grit ||= Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 2.6));
        tail = out.connect(shaper) || shaper;
      }
      let side = pan;
      if (side === null && this.place !== null && this.view) side = clamp((this.place - this.view.x) / this.view.half, -1, 1) * 0.7;
      if (this.ctx.createStereoPanner) {
        const p = this.ctx.createStereoPanner();
        p.pan.setValueAtTime(side ?? rand(-0.12, 0.12), now);
        tail.connect(p);
        tail = p;
      }
      tail.connect(this.sfxGain);
      const layers = new Layers(this, out, now + at + 0.001, pitch * rand(0.96, 1.04));
      make(layers, arg);
      this.live.push(now + at + layers.end);
      return true;
    } catch (e) {
      return false;
    }
  }
  playJump(pitch = 1) {
    this.sound('Jump', null, { pitch });
  }

  /** A short breath of filtered noise, for cymbals and small custom effects. */
  createNoiseBurst(duration = 0.1, volume = 0.3, filterFreq = 1000, destination = null, when = null) {
    if (!this.ctx || !this.enabled || !this.noiseBuffer) return;
    try {
      const t = Number.isFinite(when) ? when : this.ctx.currentTime;
      new Layers(this, destination || this.sfxGain, t, 1).noise('bandpass', filterFreq, duration, volume, { q: 1 });
    } catch (e) {}
  }

  startBGM() {
    if (this.bgmPlaying || !this.ctx) return;
    this.bgmPlaying = true;
    this.bgmStep = 0;
    this.bgmNextStepTime = this.ctx.currentTime + 0.06;
    const LOOKAHEAD = 0.12;
    const scheduler = () => {
      if (!this.bgmPlaying || !this.ctx) return;
      if (typeof document !== 'undefined' && document.hidden) {
        this.bgmNextStepTime = this.ctx.currentTime + 0.06;
        return;
      }
      while (this.bgmNextStepTime < this.ctx.currentTime + LOOKAHEAD) {
        this.playBGMStep(this.bgmStep, this.bgmNextStepTime);
        this.bgmStep = (this.bgmStep + 1) % 32;
        this.bgmNextStepTime += 15 / Math.max(80, this.bgmTempo);
      }
    };
    this.bgmTimer = setInterval(scheduler, 25);
    scheduler();
  }
  stopBGM() {
    this.bgmPlaying = false;
    clearInterval(this.bgmTimer);
    this.bgmTimer = null;
  }
  setBGMDucked(ducked) {
    this.bgmDucked = ducked === true;
    if (!this.bgmGain || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const g = this.bgmGain.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(this.musicLevel * (this.bgmDucked ? 0.3 : 1), t, 0.1);
    } catch (e) {}
  }
  setWhiteVoid(on) {
    this.whiteVoidMode = on === true;
  }
  setMusicAct(act) {
    const settings = { 1: [0, 120], 2: [3, 128], 3: [5, 136], 4: [-2, 132] }[act] || [0, 120];
    this.musicAct = act;
    this.actTranspose = 2 ** (settings[0] / 12);
    this.actBaseTempo = settings[1];
    this.setIntensity(this.intensity);
  }
  setIntensity(level) {
    this.intensity = clamp(level, 0, 1);
    this.bgmTempo = this.actBaseTempo + Math.floor(this.intensity * 18);
  }
  playBGMStep(step, when = null) {
    if (!this.enabled || !this.ctx || this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') return;
    const t = Number.isFinite(when) ? when : this.ctx.currentTime;
    if (this.whiteVoidMode) {
      if (step % 8 === 0) this.synthesizeDrum('kick', t, 0.3);
      if (step % 16 === 0) this.synthesizeSynthNote(55 * this.actTranspose, t, 1.6, 'sine', 0.1);
      return;
    }
    if (step % 4 === 0) this.synthesizeDrum('kick', t);
    if (step % 8 === 4) this.synthesizeDrum('snare', t);
    if (step % 2 === 0) this.synthesizeDrum('hihat', t, step % 4 === 2 ? 0.2 : 0.1);
    if (step % 4 === 0) this.synthesizeSynthNote([65.41, 77.78, 87.31, 98][(step >> 2) % 4] * this.actTranspose, t, 0.3, 'sawtooth', 0.18);
  }

  synthesizeDrum(type, t, v = 0.35) {
    if (!this.ctx || !this.bgmGain) return;
    try {
      const s = new Layers(this, this.bgmGain, t, 1);
      if (type === 'kick') {
        s.tone('sine', [190, 58, 48], 0.15, v, { a: 0.002 });
        s.noise('bandpass', 1900, 0.012, v * 0.6);
      } else if (type === 'snare') {
        s.noise('bandpass', 2300, 0.13, v * 1.1, { q: 0.5 });
        s.tone('triangle', [250, 180], 0.08, v * 0.6, { a: 0.002 });
      } else if (type === 'hihat') s.noise('highpass', 7200, rand(0.025, 0.045), v * rand(0.45, 0.7));
      else if (type === 'openhat') s.noise('highpass', 6400, 0.16, v * 0.5);
      else if (type === 'tom') s.tone('sine', [210, 105], 0.2, v);
    } catch (e) {}
  }

  /** One note of the band. `voice` picks an instrument, else the wave names a plain one. */
  synthesizeSynthNote(freq, t, duration, type = 'sawtooth', volume = 0.18, voice = null, pan = 0) {
    if (!this.ctx || !this.bgmGain) return;
    try {
      const { ctx } = this;
      const p = PATCHES[voice] || PATCHES[type] || PATCHES.triangle;
      const end = t + duration + p.tail;
      volume *= this.bandLevel;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.setValueAtTime(1.2, t);
      const open = 1 + this.intensity * 0.5; // the band brightens as the fight heats up
      const cut = (m) => clamp(freq * m * open, 160, 9000);
      f.frequency.setValueAtTime(cut(p.cut[0]), t);
      f.frequency.exponentialRampToValueAtTime(cut(p.cut[1]), t + Math.max(p.a, 0.05));
      f.frequency.exponentialRampToValueAtTime(cut(p.cut[2]), t + Math.max(0.06, duration));
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(volume, t + p.a);
      const hold = Math.max(p.a, duration * p.hold);
      g.gain.setTargetAtTime(volume * (p.hold ? 0.75 : 0.0001), t + p.a, p.hold ? 0.08 : p.tail / 3);
      if (p.hold) g.gain.setTargetAtTime(0, t + hold, p.tail / 2.5);
      for (const [wave, ratio, level] of p.osc) {
        const osc = ctx.createOscillator();
        const mix = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq * ratio, t);
        mix.gain.setValueAtTime(level, t);
        if (p.vib && duration > 0.2) new Layers(this, null, t, 1).wobble(osc.detune, p.vib[0], p.vib[1], t + 0.12, end);
        osc.connect(mix);
        mix.connect(f);
        osc.start(t);
        osc.stop(end + 0.25);
      }
      f.connect(g);
      let tail = g;
      if (pan && ctx.createStereoPanner) {
        tail = ctx.createStereoPanner();
        tail.pan.setValueAtTime(pan, t);
        g.connect(tail);
      }
      tail.connect(this.bgmGain);
      if (p.echo && this.echo) {
        const send = ctx.createGain();
        send.gain.setValueAtTime(p.echo, t);
        g.connect(send);
        send.connect(this.echo);
      }
    } catch (e) {}
  }
  /** A chord, spread from left to right and strummed very slightly. */
  chord(freqs, t, duration, voice, volume) {
    freqs.forEach((hz, i) => this.synthesizeSynthNote(hz, t + i * 0.006, duration, 'triangle', volume, voice, (i / Math.max(1, freqs.length - 1) - 0.5) * 1.1));
  }
}

for (const name of Object.keys(SOUNDS)) {
  SoundEngine.prototype[`play${name}`] ||= function play(arg) {
    return this.sound(name, arg);
  };
}

export const audio = new SoundEngine();
