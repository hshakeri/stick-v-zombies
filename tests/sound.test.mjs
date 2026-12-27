// ============================================================================
// The sound engine (js/engine/audio.js), the band's score and the voices.
// Headless: a fake Web Audio context records what is started and how.
// ============================================================================
import test from 'node:test';
import assert from 'node:assert/strict';

import { CROWDED, SOUNDS, audio } from '../js/engine/audio.js?v=10.8';
import { installJuiceSounds } from '../3d/js/combat_juice.js?v=2.0';
import { PlayerSettings } from '../3d/js/player_settings.js?v=1.5';
import { PHRASE_STEPS, playScoreStep, scoreForStage } from '../3d/js/score.js?v=1.1';
import { VOICES, Voices, planSpeech } from '../3d/js/voice_fx.js?v=1.2';
import { fakeContext } from './support/fake-audio.mjs';

installJuiceSounds(new audio.constructor(), () => 0); // adds the combat recipes

function engine() {
  const fake = fakeContext();
  globalThis.window = { AudioContext: function AudioContext() { return fake.ctx; } };
  const a = new audio.constructor();
  a.startBGM = () => {};
  a.init();
  delete globalThis.window;
  assert.equal(a.ctx, fake.ctx, 'the desk is wired up');
  return { a, ...fake };
}

const ARGS = {
  Punch: ['light', 'heavy'],
  Footstep: [{ floor: { note: 140, grit: 900 }, speed: 1 }],
  Surface: ['pencil', 'glass', 'slides'],
  KillPop: [1, 9],
  MultiKill: [3, 5],
  Answer: ['crawler', 'runner', 'spitter', 'shieldbearer', 'brute', 'boom_bug', 'stalker', 'warden'],
  Land: [120, 580, 1400]
};

/** Peak of a sound's envelope and how fast it gets there. */
function envelopes(nodes) {
  return nodes.filter((n) => n.kind === 'gain').map((n) => n.gain.events).filter((e) => e.some((x) => x[0] === 'curve'));
}

test('Every effect plays, starts without a click, fades to silence and stops', () => {
  for (const [name, recipe] of Object.entries(SOUNDS)) {
    for (const arg of ARGS[name] || [undefined]) {
      const { a, ctx, nodes } = engine();
      nodes.length = 0;
      ctx.currentTime = 5;
      assert.equal(a.sound(name, arg), true, `${name} plays`);
      const sources = nodes.filter((n) => n.kind === 'osc' || n.kind === 'noise');
      assert.ok(sources.length > 0 && sources.length <= 48, `${name} uses ${sources.length} sources`);
      assert.ok(sources.every((s) => s.from >= 5 && s.until > s.from && s.until < 5 + 3.5), `${name} stops by itself`);
      for (const e of envelopes(nodes)) {
        assert.ok(e[0][1] <= 0.001, `${name} begins at silence`);
        assert.ok(e[1][2] - e[0][2] >= 0.0014, `${name} has an attack`);
        assert.equal(e.at(-1)[1], 0, `${name} ends at silence`);
      }
      assert.ok(recipe[1] > 0 && recipe[1] <= 3, `${name} level`);
    }
  }
});

test('The engine offers a method for every effect the game calls', () => {
  for (const name of ['Punch', 'Whoosh', 'BossRoar', 'InkPickup', 'WaveStart', 'Jump', 'SpeechChirp']) {
    assert.equal(typeof audio[`play${name}`], 'function', `play${name}`);
  }
});

test('A crowded moment keeps the big sounds and drops the small ones', () => {
  const { a } = engine();
  a.live = Array(CROWDED[0]).fill(99);
  assert.equal(a.sound('Whoosh'), false);
  assert.equal(a.sound('ZombieDeath'), true);
  a.live = Array(CROWDED[1]).fill(99);
  assert.equal(a.sound('ZombieDeath'), false);
  assert.equal(a.sound('FinisherImpact'), true, 'a finisher always lands');
});

test('A sound that keeps repeating steps back, and recovers after a rest', () => {
  const { a, ctx, nodes } = engine();
  const loud = (wait) => {
    ctx.currentTime += wait;
    nodes.length = 0;
    a.sound('Dodge');
    return nodes[0].gain.events[0][1];
  };
  const first = loud(5);
  let last;
  for (let i = 0; i < 8; i++) last = loud(0.1);
  assert.ok(last < first * 0.8, `eighth in a row ${last.toFixed(2)} against ${first.toFixed(2)}`);
  assert.ok(loud(4) > last * 1.15);
});

test('Effects come from their side of the screen', () => {
  const { a, ctx, nodes } = engine();
  a.view = { x: 1000, half: 640 };
  const pan = (place) => {
    ctx.currentTime += 1;
    nodes.length = 0;
    a.place = place;
    a.sound('ZombieDeath');
    return nodes.find((n) => n.kind === 'pan').pan.value;
  };
  assert.ok(pan(400) < -0.5);
  assert.ok(pan(1600) > 0.5);
  assert.ok(Math.abs(pan(1000)) < 0.01);
  assert.ok(Math.abs(pan(null)) <= 0.12, 'a sound without a place stays near the middle');
  assert.ok(pan(9000) <= 0.7, 'never only in one ear');
});

test('Pausing returns the music to the level the player chose', () => {
  const { a } = engine();
  const settings = new PlayerSettings({ audio: a });
  settings.setMusicVolume(0.25);
  const chosen = a.bgmGain.gain.value;
  a.setBGMDucked(true);
  const ducked = a.bgmGain.gain.events.at(-1);
  a.setBGMDucked(false);
  const back = a.bgmGain.gain.events.at(-1);
  assert.ok(ducked[1] < chosen * 0.5 && ducked[1] > 0);
  assert.equal(back[1], chosen);
  settings.setMusicVolume(0);
  a.setBGMDucked(true);
  a.setBGMDucked(false);
  assert.equal(a.bgmGain.gain.events.at(-1)[1], 0, 'music that is off stays off');
});

test('Reward notes belong to the song: minor and major keys', () => {
  const { a, ctx, voices } = engine();
  for (const [major, steps] of [[true, [0, 2, 4, 7, 9]], [false, [0, 3, 5, 7, 10]]]) {
    a.setKey(65.406, major);
    for (let n = 1; n <= 5; n++) {
      ctx.currentTime += 1;
      voices.length = 0;
      a.sound('KillPop', n);
      const semis = 12 * Math.log2(voices[1].hz / (65.406 * 8));
      assert.ok(steps.some((s) => Math.abs(s - semis) < 0.75), `streak ${n} rings ${semis.toFixed(1)} semitones above the tonic`);
    }
  }
});

test('Every stage has chords under its tune, in key, and a second half that differs', () => {
  for (let stage = 1; stage <= 35; stage++) {
    const score = scoreForStage(stage);
    const played = [];
    const band = {
      bgmTempo: score.bpm,
      synthesizeDrum() {},
      createNoiseBurst() {},
      synthesizeSynthNote: (hz, t) => played.push([t, hz]),
      chord: (notes, t) => chords.push([t, ...notes])
    };
    const chords = [];
    for (let i = 0; i < PHRASE_STEPS; i++) playScoreStep(band, score, i, i, 2, false);
    assert.ok(chords.length >= 14, `stage ${stage}: ${chords.length} chords`);
    for (const [, root, third, fifth] of chords) {
      const semis = [third / root, fifth / root].map((r) => Math.round(12 * Math.log2(r)));
      assert.ok([3, 4].includes(semis[0]) && [7, 12].includes(semis[1]), `stage ${stage}: no clashing chord (${semis})`);
    }
    const half = PHRASE_STEPS / 2;
    const notes = (from) => JSON.stringify(played.filter(([t]) => t >= from && t < from + half).map(([t, hz]) => [t - from, Math.round(hz)]));
    assert.notEqual(notes(0), notes(half), `stage ${stage} turns its tune around`);
  }
});

test('Voices speak through the desk and ring in the same room as the fight', () => {
  const { a, voices } = engine();
  const v = new Voices(a);
  assert.equal(v.say({ id: 1, voice: 'orange', priority: 3, plan: planSpeech([{ text: 'HELLO THERE!' }], VOICES.orange) }), true);
  assert.ok(voices.length > 0);
  assert.ok(v.bus().to.includes(a.masterGain));
  assert.ok(v.bus().to.some((n) => n.to?.includes(a.room)));
});
