// ============================================================================
// Voices for the speech bubbles. Every line is spoken by a recorded voice, one
// for each character (scripts/make-voices.py records them, voice_lines.js finds
// them). What is made here is everything around the words:
//
//   planSpeech()    puts a line on a clock. The typewriter and the speaker's
//                   mouth follow the loudness of the recording, so letters and
//                   lips keep time with the voice, with the sound on or off.
//   renderVoice()   plays a plan: the recording through a light effect that
//                   suits the speaker, and the creature noises (*ROAR*, *PURR*,
//                   *SNIFF*), which are made in Web Audio.
//   Voices          loads the recordings a chapter at a time, lets one person
//                   talk at a time, puts them where they stand, and moves the
//                   music and the fight back while they do.
// ============================================================================
import { speakerKey } from './story_cast.js?v=1.4';
import { chapterOf } from './story.js?v=1.4';
import { CLIPS, ENV_HZ, PACKS } from './voice_lines.js?v=1.1';

/** Characters typed per second in a line without a recording. */
export const DEFAULT_CPS = 35;
// Set by measurement: every word above a full fight, and nothing over the limiter.
export const BASE_VOICE_GAIN = 1.5;
/** How far the music and the effects step back while somebody talks. */
export const DUCK = Object.freeze({ music: 0.38, fight: 0.55 });
/** A recording that is still loading may start this much late (s). After that the line stays silent. */
export const LATE = 0.7;
const SENTENCE_PAUSE = 0.16;
const COMMA_PAUSE = 0.07;
const KEEP_DECODED = 40;

/**
 * hz      the pitch of the speaker's growls and roars
 * cps     typing pace of a line without a recording
 * level   friends sound equally loud, bosses a little louder
 * fx      { drive, echo, ring, radio }: kept light, so that no word is lost in them
 */
const voice = (hz, cps = DEFAULT_CPS, more = {}) => Object.freeze({ hz, cps, level: 1, fx: null, ...more });
export const VOICES = Object.freeze({
  // Friends
  orange: voice(215), red: voice(255, 42), blue: voice(178, 32), yellow: voice(292, 40), green: voice(233, 34),
  purple: voice(330, 42), chosen: voice(108, 26), king: voice(126, 30), cursor: voice(520, 46, { fx: { ring: 0.16 } }),
  player2: voice(270, 38), cured_mario: voice(300, 34),
  // Bosses
  titan: voice(58, 22, { level: 1.15, fx: { drive: 1.6, echo: 0.12 } }),
  dark_lord: voice(84, 27, { level: 1.15, fx: { echo: 0.2 } }),
  king_orange: voice(126, 30, { level: 1.1, fx: { echo: 0.18 } }),
  creeper_lord: voice(150, 33, { level: 1.1, fx: { drive: 1.4 } }),
  giant_cat: voice(205, 30, { level: 1.1 }),
  lucky_orb: voice(390, 34, { level: 1.1, fx: { echo: 0.16 } }),
  ender_dragon: voice(66, 22, { level: 1.15, fx: { drive: 1.5, echo: 0.22 } }),
  warden: voice(52, 20, { level: 1.15, fx: { drive: 1.5, echo: 0.2 } }),
  creaking: voice(96, 21, { level: 1.1, fx: { echo: 0.16 } }),
  mutated_enderman: voice(140, 30, { level: 1.15, fx: { ring: 0.3, echo: 0.12 } }),
  h4c3r: voice(172, 44, { level: 1.1, fx: { ring: 0.26 } }),
  h4c3r_small: voice(285, 24),
  virabot: voice(210, 48, { level: 1.1, fx: { ring: 0.35 } }),
  bowsy_mario: voice(92, 30, { level: 1.1, fx: { drive: 1.3 } }),
  herobrine: voice(74, 20, { level: 1.1, fx: { echo: 0.28 } }),
  // Rocket Corp and the crowd
  victim: voice(128, 25, { level: 1.1, fx: { echo: 0.14 } }),
  agent: voice(118, 38, { fx: { radio: true } }),
  ballista: voice(240, 38),
  primal: voice(88, 28, { fx: { drive: 1.4 } }),
  hazard: voice(196, 36, { fx: { radio: true } }),
  zombie: voice(92, 22, { level: 0.85 }),
  default: voice(160)
});

/** H4C3R drops the act when it hurts, and in the epilogue: the small voice underneath. */
export function voiceIdFor(speakerId, mood = null) {
  const key = speakerKey(speakerId);
  if (key === 'h4c3r' && (mood === '💧' || mood === '★')) return 'h4c3r_small';
  return VOICES[key] ? key : 'default';
}

/** The name of a line's recording: who says it and the words, without the *noises*. Empty when there are no words. */
export function clipKey(voice, text) {
  const words = String(text).replace(/\*[^*]*\*/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
  return /[A-Z0-9]/.test(words) ? `${voice}|${words}` : '';
}

/** The recording of a line: { key, pack, from, bytes, seconds, env }, or null when it has none. */
export function clipFor(voiceId, text) {
  const key = clipKey(voiceId, text);
  const row = key && CLIPS[voiceId]?.[key.slice(voiceId.length + 1)];
  if (!row) return null;
  const [pack, from, bytes, ms, env] = row;
  return { key, pack, from, bytes, seconds: ms / 1000, env };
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
 * A line on a clock. `lines` are display lines { text, sound }; `clip` is the
 * recording of their words (clipFor), if there is one.
 * at:        when each displayed character appears (seconds)
 * syllables: { t, d, open }, the mouth of a line without a recording
 * noises:    { t, d, kind }
 * clip:      { ...clip, t }, t being when the words begin
 * end:       when the last sound stops
 */
export function planSpeech(lines, profile = VOICES.default, clip = null) {
  const step = 1 / profile.cps;
  const at = [];
  const syllables = [];
  const noises = [];
  const letters = []; // indices into `at` of the characters the voice says
  let wordsAt = null;
  let t = 0;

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
    wordsAt ??= t;
    const lower = text.toLowerCase();
    for (let i = 0; i < text.length;) {
      const word = /^[a-z0-9']+/.exec(lower.slice(i))?.[0] || '';
      if (!word) {
        letters.push(at.length);
        at.push(t);
        t += step;
        if (/[.!?…]/.test(lower[i]) && !/[.!?…]/.test(lower[i + 1] || '')) t += SENTENCE_PAUSE;
        else if (/[,:]/.test(lower[i])) t += COMMA_PAUSE;
        i++;
        continue;
      }
      for (let k = 0; k < word.length; k++) {
        if ((VOWEL.test(word[k]) || !k) && !(k && VOWEL.test(word[k - 1]))) syllables.push({ t: t + k * step, d: Math.max(0.09, 2.4 * step), open: 'aeo'.includes(word[k]) ? 1 : 0.6 });
      }
      for (let k = 0; k < word.length; k++) {
        letters.push(at.length);
        at.push(t + k * step);
      }
      t += word.length * step;
      i += word.length;
    }
    if (l < lines.length - 1) t += step;
  }

  const lastN = noises.at(-1);
  if (clip && wordsAt !== null) {
    followVoice(at, letters, clip, wordsAt);
    return { at, syllables: [], noises, clip: { ...clip, t: wordsAt }, end: Math.max(wordsAt + clip.seconds, lastN ? lastN.t + lastN.d : 0) };
  }
  const lastS = syllables.at(-1);
  return { at, syllables, noises, clip: null, end: Math.max(t, lastS ? lastS.t + lastS.d : 0, lastN ? lastN.t + lastN.d : 0) };
}

/** Lets the letters appear while the voice sounds, and wait where it pauses. */
function followVoice(at, letters, clip, start) {
  const sounding = [...clip.env].map((c) => (c > '0' ? 1 : 0));
  const total = sounding.reduce((a, b) => a + b, 0) || 1;
  let slot = 0;
  let before = 0;
  letters.forEach((index, n) => {
    const want = (n / letters.length) * total;
    while (slot < sounding.length - 1 && before + sounding[slot] <= want) before += sounding[slot++];
    at[index] = start + Math.min(clip.seconds, (slot + (sounding[slot] ? want - before : 0)) / ENV_HZ);
  });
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
  if (plan.clip) {
    const x = (elapsed - plan.clip.t) * ENV_HZ - 0.5;
    if (x < -0.5) return 0;
    const i = Math.floor(x);
    const level = (k) => +(plan.clip.env[k] || 0) / 9;
    return Math.min(1, 1.25 * (level(i) + (level(i + 1) - level(i)) * (x - i)));
  }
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

/**
 * Schedules one planned line on `ctx` and returns { speak(buffer, when), stop(at) }.
 * The noises start at once; speak() plays the recording when it is there.
 * `dest` receives the voice; `noise` is a buffer of white noise.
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
  const until = at + plan.end + LATE + 0.4;

  const out = add('Gain', { gain: 0.5 * p.level * gain });
  // Anything that shapes the whole voice sits between `mix` and `out`.
  const mix = add('Gain', { gain: 1 });
  let tail = mix;
  const then = (node) => { tail.connect(node); tail = node; };
  if (fx.drive) { then(add('WaveShaper', { curve: driveCurve(fx.drive), oversample: '2x' })); then(add('Gain', { gain: 0.85 })); }
  if (callIn || fx.radio) {
    // Heard through a small speaker: thinner, with every consonant left in.
    then(add('BiquadFilter', { type: 'highpass', frequency: 330 }));
    then(add('BiquadFilter', { type: 'peaking', frequency: 1900, Q: 0.8, gain: 5 }));
    then(add('Gain', { gain: 1.1 }));
  }
  tail.connect(out);
  if (fx.ring) {
    // A metal shadow under the voice; the voice itself stays whole.
    const ring = add('Gain', { gain: 0 });
    const osc = add('Oscillator', { type: 'sine', frequency: 62 });
    osc.connect(ring.gain);
    start(osc, at, until);
    chain(tail, ring, add('Gain', { gain: fx.ring * 2 }), out);
  }
  if (fx.echo) {
    const delay = add('Delay', { delayTime: 0.17 });
    const back = add('Gain', { gain: fx.echo * 0.8 });
    chain(tail, delay, add('BiquadFilter', { type: 'lowpass', frequency: 1800 }), add('Gain', { gain: fx.echo }), out);
    chain(delay, back, delay);
  }
  if (pan && ctx.createStereoPanner) chain(out, add('StereoPanner', { pan }), dest);
  else out.connect(dest);

  for (const n of plan.noises) creature(ctx, { add, chain, start, mix, noise }, n.kind, at + n.t, n.d, p);

  return {
    speak(buffer, when) {
      const src = add('BufferSource', { buffer });
      src.connect(mix);
      start(src, when, when + buffer.duration + 0.05);
    },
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
  constructor(audio, { fetch = globalThis.fetch?.bind(globalThis) } = {}) {
    this.audio = audio;
    this.volume = 1;
    this.talking = null;   // { id, priority, until, handle }
    this.fetch = fetch;
    this.packs = new Map();   // group -> { bytes } or { loading }
    this.decoded = new Map(); // key -> AudioBuffer or a promise of one, oldest first
  }

  /** The voices have their own level next to music and effects. Null until the sound starts. */
  bus() {
    const a = this.audio;
    if (!a.ctx || !a.masterGain) return null;
    if (this._bus?.context !== a.ctx) {
      this.decoded.clear();
      this._bus = a.ctx.createGain();
      this._bus.connect(a.masterGain);
      if (a.room) {
        // The speaker stands in the same room as the fight, close to the listener.
        const send = a.ctx.createGain();
        send.gain.value = 0.07;
        this._bus.connect(send);
        send.connect(a.room);
      }
      this.beds = [[a.musicBed, DUCK.music], [a.sfxBed, DUCK.fight]].filter(([bed]) => bed);
      this.setVolume(this.volume);
    }
    return this._bus;
  }

  setVolume(value) {
    this.volume = value;
    if (this._bus) this._bus.gain.setValueAtTime(BASE_VOICE_GAIN * value, this.audio.ctx.currentTime);
  }

  /** Steps the music and the fight back from `from` until `until`. */
  duck(from, until) {
    for (const [{ gain }, depth] of this.beds || []) {
      gain.cancelScheduledValues(from);
      gain.setTargetAtTime(1 - (1 - depth) * Math.min(1, this.volume), from, 0.04);
      gain.setTargetAtTime(1, until, 0.16);
    }
  }

  // --- Recordings ---------------------------------------------------------------

  /** Loads what will be said on a stage and on the next one. False while the sound is off. */
  enter(stage) {
    if (!this.audio.enabled || !this.audio.ctx || this.volume <= 0) return false;
    for (const group of ['crew', chapterOf(stage), chapterOf(Math.min(34, stage + 1))]) this.load(group);
    return true;
  }

  /** The bytes of one group of recordings. Asked for once, and again after a failure. */
  load(group) {
    if (!PACKS[group] || !this.fetch) return Promise.resolve(null);
    let pack = this.packs.get(group);
    if (!pack) {
      const url = new URL(`../voice/${PACKS[group]}`, import.meta.url);
      pack = { bytes: null, loading: null };
      pack.loading = this.fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`)))).then(
        (bytes) => { pack.bytes = bytes; return bytes; },
        () => { this.packs.delete(group); return null; }
      );
      this.packs.set(group, pack);
    }
    return pack.bytes ? Promise.resolve(pack.bytes) : pack.loading;
  }

  /** The decoded recording if it is ready, else a promise of it (or of null). */
  recording(clip) {
    const have = this.decoded.get(clip.key);
    if (have) {
      this.decoded.delete(clip.key);
      this.decoded.set(clip.key, have);
      return have;
    }
    const { ctx } = this.audio;
    const wait = this.load(clip.pack)
      .then((bytes) => (bytes ? ctx.decodeAudioData(bytes.slice(clip.from, clip.from + clip.bytes)) : null))
      .catch(() => null)
      .then((buffer) => {
        if (buffer && this.audio.ctx === ctx) this.decoded.set(clip.key, buffer);
        else this.decoded.delete(clip.key);
        return buffer;
      });
    this.decoded.set(clip.key, wait);
    while (this.decoded.size > KEEP_DECODED) this.decoded.delete(this.decoded.keys().next().value);
    return wait;
  }

  /** Gets a line that is about to be said ready. */
  warm(plan) {
    if (plan?.clip && this.bus() && this.audio.enabled && this.volume > 0) this.recording(plan.clip);
  }

  // --- Talking ------------------------------------------------------------------

  /** line: { id, voice, plan, priority, pan, callIn }. False when it stays a written line. */
  say(line) {
    const a = this.audio;
    const { plan } = line || {};
    if (!a.enabled || !a.ctx || !plan || this.volume <= 0 || (!plan.clip && !plan.noises.length)) return false;
    try {
      a.resume?.();
      const bus = this.bus();
      const now = a.ctx.currentTime;
      if (this.talking && this.talking.until > now) {
        // One at a time: two people talking at once are two people nobody understands.
        if (this.talking.priority >= line.priority) return false;
        this.hush(this.talking.id);
      }
      const at = now + 0.02;
      const handle = renderVoice(a.ctx, bus, a.noiseBuffer, plan, VOICES[line.voice] || VOICES.default, { at, pan: line.pan || 0, callIn: line.callIn });
      const mine = this.talking = { id: line.id, priority: line.priority, until: at + plan.end, handle };
      const begin = (buffer) => {
        const t = a.ctx.currentTime;
        const planned = at + plan.clip.t;
        if (!buffer || this.talking !== mine || t > planned + LATE) return;
        const when = Math.max(t, planned);
        handle.speak(buffer, when);
        mine.until = when + buffer.duration;
      };
      if (plan.clip) {
        const recording = this.recording(plan.clip);
        if (recording.then) recording.then(begin);
        else begin(recording);
      }
      this.duck(now, at + plan.end);
      return true;
    } catch (e) {
      return false;
    }
  }

  /** A few words from Orange, to set the volume by. */
  sample() {
    this.hushAll();
    const text = 'HOW DO I SOUND?';
    return this.say({ id: 'sample', voice: 'orange', priority: 5, plan: planSpeech([{ text }], VOICES.orange, clipFor('orange', text)) });
  }

  hush(id) {
    if (this.talking?.id !== id) return;
    this.talking.handle.stop();
    this.talking = null;
    if (this.audio.ctx) this.duck(this.audio.ctx.currentTime, this.audio.ctx.currentTime);
  }

  hushAll() {
    if (this.talking) this.hush(this.talking.id);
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
