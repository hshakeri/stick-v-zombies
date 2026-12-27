// ============================================================================
// Voices for the speech bubbles, made in Web Audio: nobody speaks a real
// language, but every line has the rhythm, tune and vowels of its words.
//
//   planSpeech()    turns a line into syllables on a clock. The typewriter,
//                   the voice and the speaker's mouth all follow this clock.
//   renderVoice()   plays a plan through one character's voice: a tone shaped
//                   by two vowel filters, breath for the consonants, and an
//                   effect (ring modulation, bit reduction, echo, telephone).
//   Voices          keeps at most two voices, puts them where the speaker
//                   stands and dips the music under important lines.
//
// Creature noises (*ROAR*, *PURR*, *SNIFF*) have their own recipes.
// ============================================================================
import { speakerKey } from './story_cast.js?v=1.1';
import { getMusicDirector } from './music_director.js?v=1.4';

/** Characters typed per second by a speaker without a pace of their own. */
export const DEFAULT_CPS = 35;
// Measured in play: clearly above the music, under the impact of a hit.
export const BASE_VOICE_GAIN = 1.5;
export const MAX_VOICES = 2;
const SENTENCE_PAUSE = 0.16;
const COMMA_PAUSE = 0.07;

// Two lowest resonances of the mouth for each written vowel (Hz).
const VOWELS = {
  a: [800, 1250], e: [530, 1850], i: [350, 2300], o: [520, 900], u: [370, 800], y: [330, 2200], m: [280, 950]
};
const NOISY = { s: [6500, 0.9], z: [5200, 0.7], x: [5800, 0.9], f: [4200, 0.6], h: [1900, 0.5], c: [4200, 0.7], t: [4600, 0.7], k: [2300, 0.7], q: [2100, 0.6], p: [1100, 0.6], g: [1500, 0.4], j: [3400, 0.6], b: [600, 0.4], d: [2800, 0.4] };

/**
 * hz      speaking pitch          size   mouth size: above 1 is a smaller, brighter speaker
 * wave    tone                    range  how far the tune moves (semitones)
 * cps     typing pace             breath consonant noise
 * sub     octave below            vib    [rate, cents]
 * glide   seconds between notes   fx     { ring, crush, echo, chop, drive }
 * level   set by measurement, so that friends sound equally loud and bosses a little louder
 */
const voice = (hz, wave, size, cps, more = {}) => Object.freeze({ hz, wave, size, cps, range: 3, breath: 0.35, sub: 0, vib: null, glide: 0.03, level: 1, fx: null, ...more });
export const VOICES = Object.freeze({
  // Friends
  orange: voice(215, 'sawtooth', 1.08, DEFAULT_CPS, { range: 4, level: 0.55 }),
  red: voice(255, 'sawtooth', 1.16, 42, { range: 5.5, level: 0.63 }),
  blue: voice(178, 'triangle', 1, 32, { range: 2.5, vib: [4.5, 14], level: 0.75 }),
  yellow: voice(292, 'square', 1.22, 40, { range: 4.5, level: 0.51 }),
  green: voice(233, 'triangle', 1.1, 34, { range: 5, vib: [5.5, 26], glide: 0.045, sings: true, level: 0.77 }),
  purple: voice(330, 'sawtooth', 1.3, 42, { range: 6, vib: [6, 18], level: 0.58 }),
  chosen: voice(108, 'sawtooth', 0.88, 26, { range: 1.2, sub: 0.3, level: 0.53 }),
  king: voice(126, 'sawtooth', 0.9, 30, { range: 3, vib: [4, 22], sub: 0.15, level: 0.55 }),
  cursor: voice(520, 'square', 1.5, 46, { range: 7, breath: 0.1, glide: 0.002, steps: 3, level: 0.25 }),
  player2: voice(270, 'sawtooth', 1.18, 38, { range: 4, level: 0.59 }),
  cured_mario: voice(300, 'sawtooth', 1.12, 34, { range: 8, vib: [6, 20], level: 0.37 }),
  // Bosses
  titan: voice(58, 'sawtooth', 0.62, 22, { range: 1.5, sub: 0.6, breath: 0.6, fx: { drive: 3, echo: 0.2 }, level: 0.61 }),
  dark_lord: voice(84, 'sawtooth', 0.78, 27, { range: 2, sub: 0.4, breath: 0.7, fx: { drive: 2.5, echo: 0.25 }, level: 0.6 }),
  king_orange: voice(126, 'sawtooth', 0.9, 30, { range: 3, vib: [4, 22], sub: 0.15, loops: true, fx: { echo: 0.15 }, level: 0.71 }),
  creeper_lord: voice(150, 'square', 0.92, 33, { range: 5, breath: 1, level: 0.66 }),
  giant_cat: voice(205, 'sawtooth', 0.86, 30, { range: 7, vib: [5, 40], glide: 0.09, level: 0.58 }),
  lucky_orb: voice(390, 'square', 1.35, 34, { range: 9, steps: 4, breath: 0.1, fx: { echo: 0.3 }, level: 0.23 }),
  ender_dragon: voice(66, 'sawtooth', 0.6, 22, { range: 2, sub: 0.6, breath: 0.8, fx: { drive: 2.5, echo: 0.4 }, level: 0.61 }),
  warden: voice(52, 'sawtooth', 0.55, 20, { range: 1, sub: 0.7, breath: 1, fx: { drive: 3, echo: 0.35 }, level: 0.63 }),
  creaking: voice(96, 'square', 0.7, 21, { range: 2, breath: 1, vib: [13, 70], fx: { echo: 0.2 }, level: 0.53 }),
  mutated_enderman: voice(140, 'sawtooth', 0.8, 30, { range: 8, glide: 0.002, breath: 0.6, fx: { ring: 87, chop: 17, echo: 0.2 }, level: 1.8 }),
  h4c3r: voice(172, 'sawtooth', 1, 44, { range: 4, glide: 0.004, breath: 0.4, fx: { ring: 46, crush: 9 }, level: 1.5 }),
  h4c3r_small: voice(285, 'triangle', 1.32, 24, { range: 2.5, vib: [5, 12], level: 0.55 }),
  virabot: voice(210, 'square', 1.1, 48, { range: 1, glide: 0.001, breath: 0.2, fx: { ring: 130, crush: 6 }, level: 0.95 }),
  bowsy_mario: voice(92, 'sawtooth', 0.78, 30, { range: 7, sub: 0.4, breath: 0.6, fx: { drive: 2 }, level: 0.75 }),
  herobrine: voice(74, 'triangle', 0.7, 20, { range: 0.6, breath: 0.9, fx: { echo: 0.5 }, level: 0.85 }),
  // Rocket Corp and the crowd
  victim: voice(128, 'triangle', 0.9, 25, { range: 1.5, breath: 0.3, fx: { echo: 0.22 }, level: 0.67 }),
  agent: voice(118, 'square', 0.95, 38, { range: 0.8, glide: 0.004, breath: 0.2, fx: { radio: true }, level: 0.57 }),
  ballista: voice(240, 'square', 1.15, 38, { range: 7, steps: 2, glide: 0.002, breath: 0.1, level: 0.58 }),
  primal: voice(88, 'sawtooth', 0.76, 28, { range: 4, sub: 0.3, breath: 0.7, fx: { drive: 2 }, level: 0.72 }),
  hazard: voice(196, 'square', 1, 36, { range: 0, glide: 0.001, breath: 0.1, fx: { radio: true }, level: 0.5 }),
  zombie: voice(92, 'sawtooth', 0.8, 22, { range: 3, vib: [3, 60], glide: 0.12, breath: 0.6, level: 0.48 }),
  default: voice(160, 'sawtooth', 1, DEFAULT_CPS, { level: 0.49 })
});

/** H4C3R drops the act when it hurts, and in the epilogue: the small voice underneath. */
export function voiceIdFor(speakerId, mood = null) {
  const key = speakerKey(speakerId);
  if (key === 'h4c3r' && (mood === '💧' || mood === '★')) return 'h4c3r_small';
  return VOICES[key] ? key : 'default';
}

// The tune the stolen frame hums (score.js plays it as the home theme), in scale steps.
const HOME_TUNE = [0, 2, 4, 1, 0];
const SCALE = [0, 2, 4, 7, 9, 12, 14];

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function noiseRecipe(word) {
  if (/SHR|SCREE/.test(word)) return 'shriek';
  if (/PUR/.test(word)) return 'purr';
  if (/M+R+O|MEOW/.test(word)) return 'meow';
  if (/HIS|FIZ/.test(word)) return 'hiss';
  if (/SNIF/.test(word)) return 'sniff';
  if (/THUMP/.test(word)) return 'thump';
  if (/CRE+A+K/.test(word)) return 'creak';
  if (/CRACK|SNAP/.test(word)) return 'snap';
  if (/ZZ|V-V|KRR|STATIC/.test(word)) return 'static';
  return 'roar';
}
const NOISE_LEVEL = { shriek: 0.8, purr: 0.9, meow: 0.7, hiss: 0.65, sniff: 0.65, thump: 0.42, creak: 1.3, snap: 0.5, static: 0.55, roar: 0.42 };
const NOISE_TIME = { shriek: 0.8, purr: 0.9, meow: 0.55, hiss: 0.6, sniff: 0.22, thump: 0.3, creak: 0.8, snap: 0.14, static: 0.5, roar: 0.9 };

const VOWEL = /[aeiouy]/;
/**
 * A line on a clock. `lines` are display lines { text, sound }.
 * at:        when each displayed character appears (seconds)
 * syllables: { t, d, vowel, cons, semi, open }
 * noises:    { t, d, kind }
 * end:       when the last sound stops
 */
export function planSpeech(lines, profile = VOICES.default) {
  const step = 1 / profile.cps;
  const at = [];
  const syllables = [];
  const noises = [];
  let t = 0;
  let sentence = [];
  let words = 0;
  const seed = hash(lines.map((l) => l.text).join(' '));
  const closeSentence = (mark) => {
    const n = sentence.length;
    for (let i = 0; i < n; i++) {
      const p = n > 1 ? i / (n - 1) : 0.5;
      const s = sentence[i];
      // The tune falls through a statement, lifts at the end of a question and sits high in a shout.
      let semi = profile.range * (0.5 - p) + (s.first ? profile.range * 0.35 : 0) + (((seed >> (i % 13)) & 3) - 1.5) * profile.range * 0.12;
      if (mark === '?') semi += p > 0.55 ? (p - 0.55) * 14 : 0;
      else if (mark === '!') { semi += 1.6 + (s.first ? 1 : 0); s.loud = 1.25; }
      else if (mark === '…') { semi -= 1 + p * 2; s.loud = 0.75; }
      if (profile.sings) semi = SCALE[HOME_TUNE[(syllables.indexOf(s)) % HOME_TUNE.length]] + (mark === '!' ? 2 : 0) - 3;
      if (profile.steps) semi = Math.round(semi / profile.steps) * profile.steps;
      s.semi = semi;
    }
    sentence = [];
  };

  for (let l = 0; l < lines.length; l++) {
    const { text, sound } = lines[l];
    if (sound) {
      const start = t;
      const found = text.toUpperCase().match(/[A-Z][A-Z-]*/g) || [];
      for (const word of found) {
        const kind = noiseRecipe(word);
        noises.push({ t, d: NOISE_TIME[kind], kind });
        t += NOISE_TIME[kind] + 0.06;
      }
      for (let i = 0; i < text.length; i++) at.push(start + (Math.min(t - start, 0.45) * i) / text.length);
      t += 0.08;
      continue;
    }
    const lower = text.toLowerCase();
    const last = l === lines.length - 1;
    let i = 0;
    while (i < text.length) {
      const word = /^[a-z0-9']+/.exec(lower.slice(i))?.[0] || '';
      if (!word) {
        at.push(t);
        t += step;
        const mark = lower[i];
        const run = /^[.!?…]+/.exec(lower.slice(i))?.[0];
        if (run && !/[.!?…]/.test(lower[i - 1] || '')) {
          for (let k = 1; k < run.length; k++) { at.push(t); t += step; }
          i += run.length;
          closeSentence(run.includes('?') ? '?' : (run.includes('!') ? '!' : (run.length > 1 || run === '…' ? '…' : '.')));
          if (i < text.length || !last) t += SENTENCE_PAUSE * (run.length > 1 && run[0] === '.' ? 1.5 : 1);
          continue;
        }
        if (mark === ',' || mark === ':') t += COMMA_PAUSE;
        i++;
        continue;
      }
      // One syllable per vowel group; a silent final E gives none, a word without vowels hums.
      const start = t;
      const groups = [];
      for (let k = 0; k < word.length; k++) {
        if ((VOWEL.test(word[k]) || /\d/.test(word[k])) && !(k && VOWEL.test(word[k - 1]))) {
          if (word[k] === 'e' && k === word.length - 1 && groups.length) continue;
          let c = k;
          while (c > 0 && !VOWEL.test(word[c - 1]) && k - c < 2) c--;
          groups.push([k, word[k], c < k ? word[c] : '']);
        }
      }
      if (!groups.length) groups.push([Math.floor(word.length / 2), 'm', word[0]]);
      const len = word.length * step;
      groups.forEach(([k, v, cons], g) => {
        const from = start + k * step;
        const until = g + 1 < groups.length ? start + groups[g + 1][0] * step : start + len;
        const s = {
          t: from, d: Math.min(0.34, Math.max(0.055, until - from) * 0.92), vowel: VOWELS[v] ? v : 'e', cons,
          semi: 0, loud: 1, first: g === 0 && word.length > 3, open: 'aeo'.includes(v) ? 1 : (v === 'm' ? 0.25 : 0.6)
        };
        syllables.push(s);
        sentence.push(s);
      });
      for (let k = 0; k < word.length; k++) at.push(start + k * step);
      t = start + len;
      i += word.length;
      words++;
    }
    if (last) closeSentence('.');
    else t += step;
  }
  closeSentence('.');
  if (profile.loops) {
    // The loop has the king: now and then a syllable repeats before he gets past it.
    for (let i = syllables.length - 1; i >= 0; i--) {
      if ((seed >> (i % 17)) % 4 === 0) syllables[i].repeat = 3;
    }
  }
  const lastS = syllables.at(-1);
  const lastN = noises.at(-1);
  const end = Math.max(t, lastS ? lastS.t + lastS.d : 0, lastN ? lastN.t + lastN.d : 0);
  return { at, syllables, noises, end, words };
}

/** Characters of the plan shown after `elapsed` seconds. */
export function typedAt(plan, elapsed) {
  const { at } = plan;
  if (!at.length || elapsed >= at[at.length - 1] + 0.02) return at.length;
  let lo = 0;
  let hi = at.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (at[mid] < elapsed) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** How far the speaker's mouth is open (0..1). Follows the plan, so it works with the sound off. */
export function mouthAt(plan, elapsed) {
  if (!plan || elapsed > plan.end) return 0;
  for (const n of plan.noises) if (elapsed >= n.t && elapsed < n.t + n.d) return n.kind === 'sniff' || n.kind === 'purr' ? 0.15 : 1;
  let lo = 0;
  let hi = plan.syllables.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const s = plan.syllables[mid];
    if (elapsed < s.t) hi = mid - 1;
    else if (elapsed > s.t + s.d) lo = mid + 1;
    else return s.open * Math.sin(Math.PI * Math.min(1, ((elapsed - s.t) / s.d) * 0.85 + 0.1));
  }
  return 0;
}

// --- Sound --------------------------------------------------------------------
const curves = new Map();
function driveCurve(amount) {
  let c = curves.get(amount);
  if (!c) {
    c = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * amount) / Math.tanh(amount));
    curves.set(amount, c);
  }
  return c;
}
function crushCurve(levels) {
  const key = `crush${levels}`;
  let c = curves.get(key);
  if (!c) {
    c = Float32Array.from({ length: 1025 }, (_, i) => Math.round((i / 512 - 1) * levels) / levels);
    curves.set(key, c);
  }
  return c;
}

// Vocal cords close gently: their overtones fade faster than a synthesizer's sawtooth, which is
// what makes a voice sound like a throat instead of a buzzer.
const throats = new WeakMap();
function throat(ctx, wave) {
  if (wave === 'triangle' || !ctx.createPeriodicWave) return null;
  if (!throats.has(ctx)) throats.set(ctx, {});
  return throats.get(ctx)[wave] ||= ctx.createPeriodicWave(new Float32Array(33), Float32Array.from({ length: 33 }, (_, n) => (
    n ? (wave === 'square' && n % 2 === 0 ? 0.3 : 1) / n ** 1.25 : 0)));
}

/**
 * Schedules one planned line on `ctx` and returns { stop(at) }. `dest` receives
 * the voice; `noise` is a buffer of white noise.
 */
export function renderVoice(ctx, dest, noise, plan, profile, { at = ctx.currentTime, pan = 0, callIn = false, gain = 1 } = {}) {
  const p = profile;
  const fx = p.fx || {};
  const sources = [];
  const add = (kind, params = {}) => {
    const node = ctx[`create${kind}`]();
    for (const [k, v] of Object.entries(params)) {
      if (node[k]?.setValueAtTime) node[k].setValueAtTime(v, at);
      else node[k] = v;
    }
    return node;
  };
  const chain = (...nodes) => { for (let i = 1; i < nodes.length; i++) nodes[i - 1].connect(nodes[i]); return nodes[nodes.length - 1]; };
  const start = (node, from, until) => { node.start(from); node.stop(until); sources.push(node); };

  const out = add('Gain', { gain: 0.5 * p.level * gain });
  // Anything that shapes the whole voice sits between `mix` and `out`.
  const mix = add('Gain', { gain: 1 });
  let tail = mix;
  const then = (node) => { tail.connect(node); tail = node; };
  if (fx.drive) { then(add('WaveShaper', { curve: driveCurve(fx.drive), oversample: '2x' })); then(add('Gain', { gain: 0.6 })); }
  if (fx.ring) {
    const ring = add('Gain', { gain: 0.35 });
    const osc = add('Oscillator', { type: 'sine', frequency: fx.ring });
    const depth = add('Gain', { gain: 0.65 });
    chain(osc, depth, ring.gain);
    start(osc, at, at + plan.end + 0.3);
    then(ring);
  }
  if (fx.crush) then(add('WaveShaper', { curve: crushCurve(fx.crush) }));
  if (fx.chop) {
    const chop = add('Gain', { gain: 0.6 });
    const osc = add('Oscillator', { type: 'square', frequency: fx.chop });
    const depth = add('Gain', { gain: 0.4 });
    chain(osc, depth, chop.gain);
    start(osc, at, at + plan.end + 0.3);
    then(chop);
  }
  if (callIn || fx.radio) {
    // A friend who calls in is heard through a small speaker.
    then(add('BiquadFilter', { type: 'highpass', frequency: callIn ? 480 : 300 }));
    then(add('BiquadFilter', { type: 'lowpass', frequency: callIn ? 2700 : 3600 }));
    then(add('Gain', { gain: callIn ? 1.7 : 1.3 }));
  }
  tail.connect(out);
  if (fx.echo) {
    const delay = add('Delay', { delayTime: 0.13 });
    const back = add('Gain', { gain: fx.echo * 0.9 });
    const wet = add('Gain', { gain: fx.echo });
    chain(tail, delay, wet, out);
    chain(delay, back, delay);
  }
  if (pan && ctx.createStereoPanner) chain(out, add('StereoPanner', { pan }), dest);
  else out.connect(dest);

  const { syllables, noises } = plan;
  if (syllables.length) {
    const from = at + Math.max(0, syllables[0].t - 0.02);
    const until = at + plan.end + 0.08;
    const pitch = [add('Oscillator', { type: p.wave })];
    const cords = throat(ctx, p.wave);
    if (cords) pitch[0].setPeriodicWave(cords);
    const tone = add('Gain', { gain: 0 });
    pitch[0].connect(tone);
    if (p.sub) {
      const sub = add('Oscillator', { type: 'triangle' });
      chain(sub, add('Gain', { gain: p.sub }), tone);
      pitch.push(sub);
    }
    // Nobody holds a pitch perfectly still.
    const waver = add('Oscillator', { type: 'sine', frequency: 7.3 });
    const drift = add('Gain', { gain: p.steps ? 0 : 9 });
    waver.connect(drift);
    drift.connect(pitch[0].detune);
    start(waver, from, until);
    if (p.vib) {
      const lfo = add('Oscillator', { type: 'sine', frequency: p.vib[0] });
      const depth = add('Gain', { gain: p.vib[1] });
      lfo.connect(depth);
      for (const o of pitch) depth.connect(o.detune);
      start(lfo, from, until);
    }
    const f1 = add('BiquadFilter', { type: 'bandpass', frequency: 500, Q: 4 });
    const f2 = add('BiquadFilter', { type: 'bandpass', frequency: 1500, Q: 6 });
    const f3 = add('BiquadFilter', { type: 'bandpass', frequency: Math.min(3600, 2650 * p.size), Q: 7 });
    const body = add('BiquadFilter', { type: 'lowpass', frequency: 420 * p.size, Q: 0.6 });
    chain(tone, f3, add('Gain', { gain: 1.1 }), mix);
    chain(tone, f1, add('Gain', { gain: 1.5 }), mix);
    chain(tone, f2, add('Gain', { gain: 1.15 }), mix);
    chain(tone, body, add('Gain', { gain: 0.55 }), mix);
    for (const s of syllables) {
      const t = at + s.t;
      const hz = p.hz * 2 ** (s.semi / 12);
      pitch.forEach((o, i) => {
        o.frequency.setTargetAtTime(hz / (i + 1) * 1.03, t, p.glide + 0.001);
        o.frequency.setTargetAtTime(hz / (i + 1) * 0.94, t + s.d * 0.5, s.d * 0.4);
      });
      const [a, b] = VOWELS[s.vowel];
      f1.frequency.setTargetAtTime(a * p.size, t, 0.02);
      f2.frequency.setTargetAtTime(Math.min(5000, b * p.size), t, 0.028);
      const level = 0.62 * (s.loud || 1);
      const beats = s.repeat || 1;
      for (let r = 0; r < beats; r++) {
        const rt = t + (s.d * r) / beats;
        tone.gain.setTargetAtTime(level, rt, 0.012);
        tone.gain.setTargetAtTime(0, rt + (s.d / beats) * 0.62, Math.max(0.012, (s.d / beats) * 0.2));
      }
    }
    for (const o of pitch) {
      o.frequency.setValueAtTime(p.hz, at);
      start(o, from, until);
    }
    if (p.breath && noise) {
      const src = add('BufferSource', { buffer: noise, loop: true });
      const band = add('BiquadFilter', { type: 'bandpass', frequency: 4000, Q: 1.8 });
      const air = add('Gain', { gain: 0 });
      chain(src, band, air, mix);
      for (const s of syllables) {
        const c = NOISY[s.cons];
        if (!c) continue;
        const t = at + Math.max(0, s.t - 0.03);
        band.frequency.setValueAtTime(Math.min(7200, c[0] * 0.85 * Math.sqrt(p.size)), t);
        air.gain.setTargetAtTime(c[1] * p.breath * 0.42, t, 0.006);
        air.gain.setTargetAtTime(0, t + 0.028, 0.012);
      }
      start(src, from, until);
    }
  }
  for (const n of noises) creature(ctx, { add, chain, start, mix, noise }, n.kind, at + n.t, n.d, p);

  return {
    stop(when = ctx.currentTime) {
      try {
        out.gain.cancelScheduledValues(when);
        out.gain.setTargetAtTime(0, when, 0.025);
        for (const s of sources) s.stop(when + 0.15);
      } catch (e) { /* already finished */ }
    }
  };
}

// Creature noises. Each is a tone, a band of noise, or both, with its own envelope.
function creature(ctx, { add, chain, start, mix, noise }, kind, t, d, p) {
  const env = (points) => {
    const g = add('Gain', { gain: 0 });
    g.gain.setValueAtTime(0, t);
    for (const [at, v] of points) g.gain.linearRampToValueAtTime(v * NOISE_LEVEL[kind], t + at * d);
    return g;
  };
  const tone = (type, freqs, points, filter) => {
    const o = add('Oscillator', { type });
    o.frequency.setValueAtTime(freqs[0], t);
    freqs.slice(1).forEach((f, i) => o.frequency.exponentialRampToValueAtTime(f, t + (d * (i + 1)) / (freqs.length - 1)));
    chain(...[o, filter, env(points), mix].filter(Boolean));
    start(o, t, t + d + 0.05);
    return o;
  };
  const air = (type, freqs, q, points, rough = 0) => {
    if (!noise) return;
    const src = add('BufferSource', { buffer: noise, loop: true });
    const f = add('BiquadFilter', { type, Q: q });
    f.frequency.setValueAtTime(freqs[0], t);
    if (freqs[1]) f.frequency.exponentialRampToValueAtTime(freqs[1], t + d);
    const nodes = [src, f, env(points)];
    if (rough) {
      const am = add('Gain', { gain: 0.5 });
      const lfo = add('Oscillator', { type: 'sawtooth', frequency: rough });
      chain(lfo, add('Gain', { gain: 0.5 }), am.gain);
      start(lfo, t, t + d + 0.05);
      nodes.push(am);
    }
    chain(...nodes, mix);
    start(src, t, t + d + 0.05);
  };
  const low = Math.max(38, p.hz);
  if (kind === 'roar') {
    tone('sawtooth', [low * 1.1, low * 1.9, low * 0.8], [[0.12, 0.8], [0.7, 0.6], [1, 0]], add('BiquadFilter', { type: 'lowpass', frequency: 900, Q: 2 }));
    air('bandpass', [500, 260], 0.8, [[0.1, 1.1], [0.7, 0.7], [1, 0]], 31);
  } else if (kind === 'hiss') air('highpass', [3200, 5200], 0.7, [[0.08, 0.6], [0.6, 0.4], [1, 0]], 0);
  else if (kind === 'meow') {
    const mouth = add('BiquadFilter', { type: 'bandpass', Q: 2.2 });
    mouth.frequency.setValueAtTime(700, t);
    mouth.frequency.linearRampToValueAtTime(1700, t + d * 0.35);
    mouth.frequency.linearRampToValueAtTime(650, t + d);
    tone('sawtooth', [230, 420, 340, 190], [[0.15, 1.4], [0.6, 1.2], [1, 0]], mouth);
  } else if (kind === 'purr') air('lowpass', [420, 330], 1.5, [[0.2, 1.7], [0.8, 1.5], [1, 0]], 24);
  else if (kind === 'sniff') air('bandpass', [1500, 2900], 1.6, [[0.3, 0.9], [0.75, 0.7], [1, 0]], 0);
  else if (kind === 'thump') tone('sine', [95, 38], [[0.06, 1.6], [0.5, 0.7], [1, 0]]);
  else if (kind === 'creak') {
    tone('sawtooth', [19, 34, 26, 58], [[0.1, 1.5], [0.85, 1.3], [1, 0]], add('BiquadFilter', { type: 'bandpass', frequency: 820, Q: 5 }));
  } else if (kind === 'snap') air('bandpass', [2300, 700], 0.8, [[0.03, 1.8], [0.2, 0.5], [1, 0]], 0);
  else if (kind === 'static') air('bandpass', [1800, 900], 0.5, [[0.05, 1], [0.8, 0.9], [1, 0]], 43);
  else if (kind === 'shriek') {
    tone('sawtooth', [760, 1750, 1300, 2100], [[0.1, 0.55], [0.8, 0.5], [1, 0]], add('BiquadFilter', { type: 'bandpass', frequency: 1900, Q: 1.4 }));
    air('bandpass', [2600, 1600], 1, [[0.1, 0.5], [0.8, 0.4], [1, 0]], 27);
  }
}

// --- Mixer --------------------------------------------------------------------
export class Voices {
  constructor(audio) {
    this.audio = audio;
    this.volume = 1;
    this.playing = [];
  }

  /** The voices have their own level next to music and effects. Null until the sound starts. */
  bus() {
    const a = this.audio;
    if (!a.ctx || !a.masterGain) return null;
    if (this._bus?.context !== a.ctx) {
      this._bus = a.ctx.createGain();
      this._bus.connect(a.masterGain);
      if (a.room) {
        // The speaker stands in the same room as the fight.
        const send = a.ctx.createGain();
        send.gain.value = 0.2;
        this._bus.connect(send);
        send.connect(a.room);
      }
      this.setVolume(this.volume);
    }
    return this._bus;
  }

  setVolume(value) {
    this.volume = value;
    if (this._bus) this._bus.gain.setValueAtTime(BASE_VOICE_GAIN * value, this.audio.ctx.currentTime);
  }

  /** line: { id, voice, plan, priority, pan, callIn } */
  say(line) {
    const a = this.audio;
    if (!a.enabled || !a.ctx || !line?.plan || this.volume <= 0) return false;
    try {
      a.resume?.();
      const now = a.ctx.currentTime;
      this.playing = this.playing.filter((v) => v.until > now);
      if (this.playing.length >= MAX_VOICES) {
        const weakest = this.playing.reduce((w, v) => (v.priority < w.priority ? v : w));
        if (weakest.priority > line.priority) return false;
        this.hush(weakest.id);
      }
      const profile = VOICES[line.voice] || VOICES.default;
      // A second voice speaks under the first.
      const handle = renderVoice(a.ctx, this.bus(), a.noiseBuffer, line.plan, profile, {
        at: now + 0.02, pan: line.pan || 0, callIn: line.callIn, gain: this.playing.length ? 0.75 : 1
      });
      this.playing.push({ id: line.id, priority: line.priority, until: now + line.plan.end + 0.2, handle });
      if (line.priority >= 4) getMusicDirector()?.pump(0.66, Math.min(1.8, line.plan.end));
      return true;
    } catch (e) {
      return false;
    }
  }

  /** A few words from Orange, to set the volume by. */
  sample() {
    this.hush('sample');
    return this.say({ id: 'sample', voice: 'orange', priority: 5, plan: planSpeech([{ text: 'HOW DO I SOUND?' }], VOICES.orange) });
  }

  hush(id) {
    const i = this.playing.findIndex((v) => v.id === id);
    if (i < 0) return;
    this.playing[i].handle.stop();
    this.playing.splice(i, 1);
  }

  hushAll() {
    for (const v of this.playing) v.handle.stop();
    this.playing.length = 0;
  }
}

/** Gives the shared audio engine its voices: every bubble's chirp becomes the speaker talking. */
export function installVoices(audio) {
  if (audio.voices) return audio.voices;
  const chirp = audio.playSpeechChirp?.bind(audio);
  audio.voices = new Voices(audio);
  audio.playSpeechChirp = (line) => (line?.plan ? audio.voices.say(line) : chirp?.());
  return audio.voices;
}
