// Stage order follows CAMPAIGN_BEATS_3D in campaign3d.js (also used in 2D).
// Each row is a short tune, with a shared sound and rhythm for its chapter.
// Pitches are scale steps from the tonic, so the same contour can be played
// over a different chord or heard in major after the player restores the key.
const MAJOR     = [0, 2, 4, 5, 7, 9, 11];
const MINOR     = [0, 2, 3, 5, 7, 8, 10];
const DORIAN    = [0, 2, 3, 5, 7, 9, 10];
const PHRYGIAN  = [0, 1, 3, 5, 7, 8, 10];
const HARMONIC  = [0, 2, 3, 5, 7, 8, 11];
const LYDIAN    = [0, 2, 4, 6, 7, 9, 11];

const HOME = [0, 2, 4, 1, 0];
const OPEN = [0, -2, 2, -1];
const CHASE = [0, -1, -2, -1];
const DRIFT = [0, 3, -2, 0];
const DESCENT = [0, -1, -2, -3];
const RISE = [0, 2, 3, 4];

// Onsets are sixteenth notes in a bar. Gate is the sounding fraction of
// the distance to the next onset. Long glassy notes contrast with short blips.
// Each chapter has its own lead instrument, chord instrument and strumming, and a
// room for the whole fight to ring in (seconds). `mix` evens out their loudness.
function band(lead, level, gate, melody, kicks, bass, low, voice, comp, strum, room, mix) {
  return { lead, level, gate, melody, kicks, bass, low, voice, comp, strum, room, mix };
}
const pencil = band('triangle', .17, .78, [0,3,6,10,12], [0,6,10],   [0,6,8,14], 'triangle',
  'whistle', 'keys',  [0,6,10],      0.35, 0.8);
const wire   = band('square',   .07, .42, [0,2,7,8,14],  [0,3,8,11], [0,3,6,10,12], 'sawtooth',
  'chip',    'stab',  [3,6,11,14],  0.55, 1.4);
const replay = band('triangle', .16, .58, [0,3,4,8,14],  [0,7,8,14], [0,4,7,10,14], 'triangle',
  'marimba', 'keys',  [2,7,10,15],  0.7, 0.9);
const vault  = band('sawtooth', .09, .67, [0,4,6,9,12],  [0,6,8,12], [0,4,6,8,12,14], 'triangle',
  'brass',   'stab',  [0,3,8,11],   1.1, 1.3);
const mist   = band('sine',     .18, 1.3, [0,4,7,11,14], [0,10],     [0,6,10], 'sine',
  'glass',   'pad',   [0],          1.6, 0.8);
const chime  = band('sine',     .17, .94, [0,3,6,9,13],  [0,3,9],    [0,3,6,9,13], 'triangle',
  'bell',    'keys',  [2,6,10,14],  0.5, 0.75);
const club   = band('square',   .075, .56, [0,2,6,11,14], [0,4,8,12], [0,2,6,10,14], 'sawtooth',
  'pluck',   'stab',  [2,6,10,14],  0.65, 1.7);

function tune(voice, bpm, key, scale, chords, hook) {
  const root = 65.406 * 2 ** (key / 12); // C2 plus the key shift in semitones
  // Cache the small range of pitches used by the sequencer, from -3 to +11.
  const tones = [];
  for (let i = -3; i <= 11; i++) {
    tones.push(root * 2 ** (Math.floor(i / 7) + scale[(i + 7) % 7] / 12));
  }
  // The five-note scale for effects follows the tune's third.
  return { voice, bpm, root, chords, hook, tones, major: scale[2] === 4 };
}

const TRACKS = [
  null,
  // 1..5. The pencil's five-note signature, then a heavier crash on blue.
  tune(pencil, 114,  0, DORIAN,   OPEN,    HOME),
  tune(pencil, 119,  0, MAJOR,    RISE,    [0,2,4,2,5]),
  tune(pencil, 122,  3, MINOR,    DESCENT, [7,4,2,4,0]),
  tune(pencil, 128,  2, DORIAN,   CHASE,   [0,4,3,4,1]),
  tune(pencil, 132,  0, PHRYGIAN, DESCENT, [0,0,4,1,0]),

  // 6..10. A broken, clipped answer to the desktop tune.
  tune(wire,   112, -2, MINOR,    OPEN,    [4,2,0,1,0]),
  tune(wire,   120, -3, PHRYGIAN, DRIFT,   [0,1,4,3,1]),
  tune(wire,   125,  2, DORIAN,   CHASE,   [0,4,0,4,6]),
  tune(wire,   133,  3, MINOR,    DESCENT, [7,6,4,2,1]),
  tune(wire,   138,  0, HARMONIC, RISE,    [0,2,4,7,6]),

  // 11..14. Doubled attacks suggest screen echoes and missed frames.
  tune(replay, 128,  2, HARMONIC, RISE,    [4,7,4,2,1]),
  tune(replay, 116,  5, DORIAN,   OPEN,    [0,2,2,4,3]),
  tune(replay, 121,  3, LYDIAN,   DRIFT,   [0,4,5,7,3]),
  tune(replay, 130,  2, MINOR,    CHASE,   [4,0,2,3,4]),

  // 15..18. Crown, paws and bouncing luck. Slow down at the portal.
  tune(vault,  136, -2, MINOR,    DESCENT, [0,4,4,2,0]),
  tune(vault,  122,  0, DORIAN,   OPEN,    [4,3,2,0,2]),
  tune(vault,  139,  3, LYDIAN,   RISE,    [0,3,7,3,5]),
  tune(vault,  108, -3, PHRYGIAN, DRIFT,   [0,1,2,4,0]),

  // 19..23. Leave space around the low pulse in the city and the garden.
  tune(mist,   128,  2, HARMONIC, RISE,    [7,4,6,7,4]),
  tune(mist,   105,  5, LYDIAN,   DRIFT,   [2,4,7,5,3]),
  tune(mist,    94, -3, PHRYGIAN, DESCENT, [0,1,0,4,1]),
  tune(mist,   103, -2, MINOR,    CHASE,   [4,2,3,1,2]),
  tune(mist,   116,  2, DORIAN,   OPEN,    [7,5,4,2,4]),

  // 24..27. The offbeat chimes in the sand return in the Sift.
  tune(chime,  116,  2, HARMONIC, DRIFT,   [0,1,4,6,4]),
  tune(chime,  120,  0, MAJOR,    RISE,    [0,2,4,5,7]),
  tune(chime,  134, -2, PHRYGIAN, CHASE,   [4,1,0,1,7]),
  tune(chime,  110,  5, LYDIAN,   OPEN,    [0,1,4,7,4]),

  // 28..34. Four on the floor. The last battle calls back to stage one.
  tune(club,   125,  3, MAJOR,    RISE,    [2,4,5,7,4]),
  tune(club,   132,  2, DORIAN,   CHASE,   [0,4,2,4,6]),
  tune(club,   140, -3, MINOR,    OPEN,    [0,7,4,6,4]),
  tune(club,   118,  3, MAJOR,    DRIFT,   [4,2,0,2,5]),
  tune(club,   130, -2, MINOR,    DESCENT, [0,0,2,1,4]),
  tune(club,   137,  2, PHRYGIAN, CHASE,   [4,1,2,0,1]),
  tune(club,   142,  0, MINOR,    OPEN,    HOME),
  // 35. Restored desktop. Same melody in major, no percussion.
  tune(pencil,  92,  0, MAJOR,    DRIFT,   HOME)
];

export const scoreForStage = stage => Number.isInteger(stage) ? TRACKS[stage] || null : null;

const REPLY = [4, 2, 0, 2, 4];
const TURN = [0, 2, 4, 2, 0];

// Two eight-bar halves: the second starts from the middle of the chords and turns the
// tune around. The engine clocks 32 steps at a time and the director carries our
// phrase across wraps, including the rests after a victory cue.
export const PHRASE_STEPS = 16 * 16;
export function playScoreStep(audio, score, step, t, tier, lowHp) {
  const { voice, chords, hook, tones } = score;
  const at = step % 16;
  const second = step >= PHRASE_STEPS / 2;
  const bar = Math.floor(step / 16) % 8;
  const part = bar % 4;
  const root = chords[(part + (second ? 2 : 0)) % 4] + 3; // index into tones, including the three lower degrees
  const tick = 15 / audio.bgmTempo;
  const epilogue = score === TRACKS[35];
  const breakdown = bar === 5 && tier < 3 && !second;
  const soft = tier === 0 || breakdown;
  const drop = score === TRACKS[30] && bar === 5 && !second;

  if (!epilogue && !drop) {
    if (soft ? at === 0 || at === 10 : voice.kicks.includes(at)) {
      audio.synthesizeDrum('kick', t, soft ? .23 : .35);
    } else if ((lowHp && at === 2) || (tier >= 2 && at === 14)) {
      audio.synthesizeDrum('kick', t, .22);
    }
    if (soft ? at === 8 : at === 4 || at === 12) audio.synthesizeDrum('snare', t, soft ? .14 : .28);
    else if (tier >= 2 && at === 7 + 2 * (bar % 2)) audio.synthesizeDrum('snare', t, .06); // a ghost between the beats
    if (!soft && at === 14 && part % 2) audio.synthesizeDrum('openhat', t, .13);
    else if (at % 4 === 2 || (!soft && at % 4 === 0)) audio.synthesizeDrum('hihat', t, soft ? .07 : at % 4 ? .16 : .1);
    if (tier && bar === 7 && at >= 10 && at % 2 === 0) audio.synthesizeDrum('tom', t, .24); // round the corner
    if (!soft && tier >= 2 && at % 2) audio.createNoiseBurst(.02, .035, 8000, audio.bgmGain, t);
    if (tier === 3 && part === 3 && at > 12) audio.synthesizeDrum('snare', t, .1 + (at - 12) * .05);
  }

  if (!drop && (soft || epilogue ? at === 0 || at === 8 : voice.bass.includes(at))) {
    const up = at >= 8 && at < 13;
    audio.synthesizeSynthNote(tones[root + (up ? 4 : 0)], t, tick * (soft ? 4 : 1.65),
      soft || epilogue ? 'triangle' : voice.low, soft ? .14 : .18);
  }

  // Chords hold the tune up: long and quiet at rest, strummed in the chapter's rhythm in a fight.
  // A third step whose fifth is flat or sharp doubles its root instead of clashing.
  const fifth = Math.abs(tones[root + 4] / tones[root] - 1.4983) < .01;
  const triad = [tones[root] * 2, tones[root + 2] * 2, fifth ? tones[root + 4] * 2 : tones[root] * 4];
  if (soft || epilogue || voice.comp === 'pad') {
    if (at === 0) audio.chord?.(triad, t, tick * 15, 'pad', soft ? .05 : .06);
  } else if (!drop && voice.strum.includes(at)) {
    audio.chord?.(triad, t, tick * 1.4, voice.comp, voice.comp === 'keys' ? .085 : .05);
  }
  if (tier === 3 && !soft && !drop && at === 0) audio.chord?.(triad.map((hz) => hz * 2), t, tick * 15, 'pad', .03);

  // Call, reply, transposed call, turnaround. On the second pass the reply
  // leaves a gap, then a soft high voice joins the return. One clock, no echo timers.
  const slot = voice.melody.indexOf(at);
  if (slot >= 0 && !(part === 1 && (slot === 1 || slot === 4)) && !(breakdown && slot < 2)) {
    const notes = [hook, REPLY, hook, TURN][second ? 3 - part : part];
    const pitch = tones[root + notes[slot]] * 4;
    const length = (voice.melody[slot + 1] ?? 16) - at;
    const duration = tick * length * voice.gate;
    audio.synthesizeSynthNote(pitch, t, duration, voice.lead, voice.level * (soft ? .8 : 1), voice.voice);
    if (bar === 6 || (tier === 3 && part === 0)) {
      audio.synthesizeSynthNote(pitch * 2, t, duration * .65, 'sine', .045);
    }
  } else if (!drop && !epilogue && !soft && tier >= 2 && at % 4 === 3) {
    // A quiet, interlocking reply in the spaces between the lead notes.
    const degree = at === 3 ? 0 : at === 11 ? 4 : 2;
    audio.synthesizeSynthNote(tones[root + degree] * 2, t, tick * .8, 'triangle', .09, 'pluck', at === 11 ? .4 : -.4);
  }
}
