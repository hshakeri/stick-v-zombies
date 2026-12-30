// The voices: every line in the game has a recording, and the recordings are
// played so that every word can be understood (3d/js/voice_fx.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import { CAST, readAloud, voiceLines } from '../scripts/voice-lines.mjs';
import { audio } from '../js/engine/audio.js?v=11.5';
import { MusicDirector } from '../3d/js/music_director.js?v=1.6';
import { CLIPS, ENV_HZ, PACKS } from '../3d/js/voice_lines.js?v=1.5';
import { DUCK, LATE, VOICES, Voices, clipFor, clipKey, mouthAt, planSpeech, typedAt } from '../3d/js/voice_fx.js?v=1.9';
import { fakeContext } from './support/fake-audio.mjs';

const FOLDER = new URL('../3d/voice/', import.meta.url);
const lines = await voiceLines();
const rows = Object.entries(CLIPS).flatMap(([voice, list]) => Object.entries(list).map(([words, row]) => ({ key: `${voice}|${words}`, row })));

test('Every line anybody says has a recording, and no recording is left over', () => {
  const have = new Set(rows.map((r) => r.key));
  assert.deepEqual(lines.filter((l) => !have.has(l.key)).map((l) => l.key), [], 'run scripts/make-voices.py');
  const said = new Set(lines.map((l) => l.key));
  assert.deepEqual(rows.filter((r) => !said.has(r.key)).map((r) => r.key), []);
  assert.ok(lines.length > 450);
});

test('The packs are whole: each recording is an MP3 inside its file, with a loudness for every moment', () => {
  const files = Object.fromEntries(Object.entries(PACKS).map(([group, name]) => [group, readFileSync(new URL(name, FOLDER))]));
  assert.deepEqual(readdirSync(FOLDER).sort(), Object.values(PACKS).sort(), 'no old packs lie around');
  for (const { key, row: [group, from, bytes, ms, env] } of rows) {
    const file = files[group];
    assert.ok(from + bytes <= file.length, key);
    assert.ok(file[from] === 0xff && (file[from + 1] & 0xe0) === 0xe0, `${key} starts on an MP3 frame`);
    assert.ok(ms > 200 && ms < 6500, `${key} lasts ${ms} ms`);
    assert.ok(Math.abs(env.length - (ms / 1000) * ENV_HZ) <= 1.01 && /^\d+$/.test(env) && env.includes('9'), key);
  }
  const size = Object.values(files).reduce((n, f) => n + f.length, 0);
  assert.ok(size < 5e6, `${(size / 1e6).toFixed(1)} MB of voices in all`);
  assert.ok(Object.values(files).every((f) => f.length < 1.6e6), 'and no stage waits for more than a part of them');
});

test('Written words are read the way people say them', () => {
  for (const [written, read] of [
    ['USER NAME: H4C3R. RUDE.', 'User name: Hacker. Rude.'], ['404: FILE NOT FOUND!', 'Four oh four, file not found!'],
    ['BRAINS.PNG...', 'Brains dot P N G...'], ["THAT'S MY KEY YOU'RE HOLDING!", "That's my key you're holding!"], ['30 HITS! UNSTOPPABLE!', 'Thirty hits! Unstoppable!']
  ]) assert.equal(readAloud(written), read);
  for (const l of lines) {
    assert.doesNotMatch(l.say, /\d|[*\n[\]]/, l.key);
    assert.ok(CAST[l.voice], `${l.voice} is cast`);
  }
  assert.equal(clipKey('titan', '*ROAR!*\nSMASH  TIME.'), 'titan|SMASH TIME.');
  assert.equal(clipKey('primal', '*ROOOAAAR!*'), '', 'a roar is no recording');
});

test('Text and lips follow the recording, after any creature noise', () => {
  const words = 'WHO CANCELLED MY NAP?';
  const clip = clipFor('giant_cat', words);
  const plan = planSpeech([{ text: '*MRROOOW!*', sound: true }, { text: words }], VOICES.giant_cat, clip);
  assert.ok(plan.clip.t > 0.4, 'the meow comes first');
  assert.equal(plan.end, plan.clip.t + clip.seconds);
  assert.equal(plan.at.length, 10 + words.length);
  assert.ok(plan.at.every((t, i) => i === 0 || t >= plan.at[i - 1]));
  assert.ok(plan.at[10] >= plan.clip.t && plan.at.at(-1) <= plan.end && plan.at.at(-1) > plan.end - 0.6);
  assert.equal(typedAt(plan, plan.end + 0.1), plan.at.length);
  let open = 0;
  for (let t = plan.clip.t; t < plan.end; t += 0.03) open = Math.max(open, mouthAt(plan, t));
  assert.ok(open > 0.9);
  assert.equal(mouthAt(plan, plan.end + 0.01), 0);
});

/** A desk with sound on, a server that counts what is asked for, and a clock. */
function booth({ offline = false } = {}) {
  const fake = fakeContext();
  globalThis.window = { AudioContext: function AudioContext() { return fake.ctx; } };
  const a = new audio.constructor();
  a.startBGM = () => {};
  a.init();
  delete globalThis.window;
  const asked = [];
  fake.ctx.decodeAudioData = async (bytes) => ({ duration: 1.5, bytes: bytes.byteLength });
  const voices = new Voices(a, {
    fetch: async (url) => {
      asked.push(url.pathname.split('/').pop().split('-')[0]);
      if (offline) throw new Error('offline');
      return { ok: true, arrayBuffer: async () => readFileSync(url).buffer };
    }
  });
  const line = (voice, text, over = {}) => ({ id: over.id ?? text, voice, priority: 3, plan: planSpeech([{ text }], VOICES[voice], clipFor(voice, text)), ...over });
  const heard = () => fake.nodes.filter((n) => n.buffer?.bytes && n.from !== undefined);
  const settle = () => new Promise((r) => setTimeout(r, 5));
  return { ...fake, a, voices, asked, line, heard, settle };
}

test('A line plays its own recording through the voice desk, and the bed steps back for it', async () => {
  const b = booth();
  assert.equal(b.voices.say(b.line('orange', 'NEXT PAGE!')), true);
  await b.settle();
  assert.deepEqual(b.asked, ['crew']);
  const [src] = b.heard();
  assert.equal(src.buffer.bytes, CLIPS.orange['NEXT PAGE!'][2], 'the bytes of this line');
  assert.ok(b.voices.bus().to.includes(b.a.masterGain));
  assert.ok(b.voices.bus().to.some((n) => n.to?.includes(b.a.room)), 'in the same room as the fight');
  for (const [bed, depth] of [[b.a.musicBed, DUCK.music], [b.a.sfxBed, DUCK.fight]]) {
    const [down, up] = bed.gain.events.filter((e) => e[0] === 'target').slice(-2);
    assert.ok(Math.abs(down[1] - depth) < 1e-9 && up[1] === 1 && up[2] > down[2] + 0.4);
  }
  b.ctx.currentTime = 4;
  b.voices.say(b.line('orange', 'NEXT PAGE!', { id: 2 }));
  assert.equal(b.heard().length, 2, 'the second time it is there at once');
  assert.deepEqual(b.asked, ['crew']);
});

test('The music director leaves the bed in place', () => {
  const b = booth();
  const d = new MusicDirector(b.a);
  d.ensureBus();
  assert.ok(d.bus.filter.to.includes(b.a.musicBed));
  assert.ok(b.a.musicBed.to.includes(b.a.masterGain) && b.a.sfxBed.to.includes(b.a.masterGain));
});

test('One person talks at a time: what matters more cuts in, the rest stays written', async () => {
  const b = booth();
  assert.equal(b.voices.say(b.line('red', 'DIBS ON THE HORDE!', { priority: 2 })), true);
  assert.equal(b.voices.say(b.line('blue', 'POTION BREWED! DRINK!', { priority: 2 })), false);
  assert.equal(b.voices.say(b.line('titan', 'FALL DOWN. GET UP. SMASH AGAIN.', { priority: 5 })), true);
  assert.equal(b.voices.talking.priority, 5);
  await b.settle();
  assert.equal(b.heard().length, 1, 'the one who was cut off does not come back');
  b.ctx.currentTime = 10;
  assert.equal(b.voices.say(b.line('blue', 'POTION BREWED! DRINK!', { priority: 1 })), true);
});

test('A stage loads its chapter and the crew, once; a line that would come too late stays written', async () => {
  const b = booth();
  assert.equal(b.voices.enter(5), true);
  b.voices.enter(5);
  assert.deepEqual(b.asked.sort(), ['ch1', 'ch2', 'crew']);
  b.voices.enter(34);
  assert.deepEqual(b.asked.sort(), ['ch1', 'ch2', 'ch7', 'crew']);

  const slow = booth();
  slow.voices.say(slow.line('orange', 'NEXT PAGE!'));
  slow.ctx.currentTime = LATE + 0.2;
  await slow.settle();
  assert.equal(slow.heard().length, 0);

  const offline = booth({ offline: true });
  assert.equal(offline.voices.say(offline.line('orange', 'NEXT PAGE!')), true);
  await offline.settle();
  assert.equal(offline.heard().length, 0);
  offline.ctx.currentTime = 5;
  offline.voices.say(offline.line('orange', 'NEXT PAGE!'));
  assert.equal(offline.asked.length, 2, 'asked again when it is needed again');
});

test('Muted voices load nothing, a line without a recording makes no sound, and hush is quick', async () => {
  const b = booth();
  b.voices.setVolume(0);
  assert.equal(b.voices.enter(3), false);
  assert.equal(b.voices.say(b.line('orange', 'NEXT PAGE!')), false);
  assert.deepEqual(b.asked, []);
  b.voices.setVolume(1);
  assert.equal(b.voices.say(b.line('orange', 'EQUIPPED: SPOON!')), false);
  assert.equal(b.voices.sample(), true);
  await b.settle();
  assert.equal(b.heard().length, 1);
  b.voices.hushAll();
  assert.equal(b.voices.talking, null);
  assert.ok(b.heard()[0].until <= b.ctx.currentTime + 0.2);
});
