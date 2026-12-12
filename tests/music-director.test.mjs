// ============================================================================
// Combat-paced music (3d/js/music_director.js), shared by both editions.
// Headless: a fake Web Audio context records what the sequencer plays.
// ============================================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  BREATH_STEPS,
  CLIMAX_TIER,
  HEAT_FALL_TIME,
  HEAT_RISE_TIME,
  MusicDirector,
  OPEN_CUTOFF,
  SLOW_MO_CUTOFF,
  TEMPO_GLIDE_PER_STEP,
  TIER_HYSTERESIS,
  TIER_UP,
  combatHeat,
  installMusicDirector,
  senseCombatMusic,
  tierForHeat
} from '../3d/js/music_director.js?v=1.3';
import { PHRASE_STEPS, playScoreStep, scoreForStage } from '../3d/js/score.js?v=1.0';
import { audio } from '../js/engine/audio.js?v=10.3';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');

function fakeParam(value) {
  return {
    value,
    calls: [],
    cancelScheduledValues(t) { this.calls.push(['cancel', t]); },
    setValueAtTime(v, t) { this.calls.push(['set', v, t]); },
    linearRampToValueAtTime(v, t) { this.calls.push(['ramp', v, t]); },
    setTargetAtTime(v, t, k) { this.calls.push(['target', v, t, k]); }
  };
}

function fakeAudio() {
  const node = () => ({ connections: [], connect(n) { this.connections.push(n); }, disconnect() { this.connections.length = 0; } });
  const ctx = {
    currentTime: 0,
    state: 'running',
    createGain: () => Object.assign(node(), { gain: fakeParam(1) }),
    createBiquadFilter: () => Object.assign(node(), { type: '', Q: { value: 1 }, frequency: fakeParam(OPEN_CUTOFF) })
  };
  const played = [];
  return {
    ctx,
    played,
    enabled: true,
    whiteVoidMode: false,
    intensity: 0,
    actBaseTempo: 128,
    bgmTempo: 128,
    actTranspose: 1,
    bgmGain: node(),
    masterGain: node(),
    synthesizeDrum: (type, t, gain) => played.push({ kind: type, t, gain }),
    synthesizeSynthNote: (freq, t, dur, wave, vol) => played.push({ kind: 'note', freq, t, dur, wave, vol }),
    createNoiseBurst: (dur, vol, freq, dest, t) => played.push({ kind: 'noise', dur, vol, freq, t })
  };
}

const player = (extra = {}) => ({ x: 0, hp: 100, maxHp: 100, ...extra });
const enemy = (x, extra = {}) => ({ x, hp: 30, isBoss: false, ...extra });

function makeDirector() {
  const a = fakeAudio();
  const d = new MusicDirector(a);
  const coreSteps = [];
  const step = (n) => d.playStep(n, a.ctx.currentTime, (s) => coreSteps.push(s));
  return { a, d, step, coreSteps };
}

function feed(d, dt, frames, signals) {
  Object.assign(d.signals, signals);
  for (let i = 0; i < frames; i++) d.update(dt);
}

test('Every stage has its own tune, even at rest, and all four arrangements fit the synth', () => {
  const melodies = new Set();
  for (let stage = 1; stage <= 35; stage++) {
    const score = scoreForStage(stage);
    assert.ok(score, `score for stage ${stage}`);
    for (let tier = 0; tier <= CLIMAX_TIER; tier++) {
      const a = fakeAudio();
      a.bgmTempo = score.bpm;
      for (let i = 0; i < PHRASE_STEPS; i++) {
        playScoreStep(a, score, i, i, tier, false);
      }
      const notes = a.played.filter(p => p.kind === 'note');
      assert.ok(notes.length > 0);
      assert.ok(notes.every(n => n.freq >= 40 && n.freq < 2000 && n.dur > 0 && n.dur < 1 && n.vol <= .18));
      if (tier === 0) melodies.add(JSON.stringify(notes.map(n => [n.t, n.freq])));
    }
  }
  assert.equal(melodies.size, 35, 'different pitches and rhythms, independent of BPM or timbre');
  assert.equal(scoreForStage(0), null);
  assert.equal(scoreForStage(36), null);
});

test('Campaign phrases start on a beat, span scheduler wraps and survive repeated selection', () => {
  const { a, d, step } = makeDirector();
  d.setStage(21);
  step(3);
  assert.equal(a.played.length, 0);
  for (let i = 0; i < PHRASE_STEPS; i++) {
    d.setStage(21);
    step((4 + i) % 32);
    assert.equal(d.scoreStep, i);
  }
  assert.equal(a.bgmTempo, scoreForStage(21).bpm);
  d.heat = 1;
  step(4);
  assert.equal(d.scoreStep, 0);
  assert.equal(d.tier, CLIMAX_TIER);
  assert.equal(a.bgmTempo, scoreForStage(21).bpm + TEMPO_GLIDE_PER_STEP);
  d.cue('bossDown');
  d.setStage(22);
  assert.equal(d.pendingCue, null, 'a stage jump leaves the previous cadence behind');
  d.setStage(0);
  assert.equal(d.score, null, 'an unscored mode can use the original groove');
});

test('The final fight reprises the desktop motif and the trophy room resolves it into major', () => {
  function intro(stage) {
    const { a, d, step } = makeDirector();
    d.setStage(stage);
    for (let i = 0; i < 16; i++) step(i);
    if (stage === 35) assert.ok(a.played.every(p => p.kind === 'note'), 'no epilogue drums');
    return a.played.filter(p => p.kind === 'note' && p.freq > 200).map(p => p.freq);
  }
  const opening = intro(1);
  assert.equal(opening.length, 5);
  assert.deepEqual(intro(34), opening);
  const ending = intro(35);
  assert.ok(ending[1] > opening[1], 'the minor third lifts to a major third');
  assert.deepEqual(ending.slice(2), opening.slice(2));
});

test('The music arena drops its bass and drums for one bar, then brings both back', () => {
  const { a, d, step } = makeDirector();
  d.setStage(30);
  d.heat = 1;
  for (let i = 0; i < 7 * 16; i++) {
    a.ctx.currentTime = i;
    step(i % 32);
  }
  const gap = a.played.filter(p => p.t >= 80 && p.t < 96);
  assert.ok(gap.length && gap.every(p => p.kind === 'note' && p.freq > 100));
  assert.ok(a.played.some(p => p.t === 96 && p.kind === 'kick'));
  assert.ok(a.played.some(p => p.t === 96 && p.kind === 'note' && p.freq < 100));
});

test('Campaign scoring respects mute, the White Void and boss defeat rests', () => {
  const { a, d, step, coreSteps } = makeDirector();
  d.setStage(34);
  a.enabled = false;
  step(0);
  assert.equal(a.played.length, 0);
  a.enabled = true;
  a.whiteVoidMode = true;
  step(4);
  assert.deepEqual(coreSteps, [4]);
  assert.equal(a.played.length, 0);
  a.whiteVoidMode = false;
  d.cue('bossDown');
  for (let i = 0; i < BREATH_STEPS.bossDown; i++) {
    if (i === 2) d.cue('clear');
    step(8 + i);
  }
  assert.equal(a.played.filter(p => p.kind === 'note').length, 1, 'no second cadence over the fanfare');
  assert.ok(!a.played.some(p => p.kind === 'kick' || p.kind === 'snare'));
  step(24);
  assert.ok(a.played.some(p => p.kind === 'kick'));
});

test('Music heat: more engaged enemies, a boss, a hurt player and recent hits all raise it', () => {
  const calm = combatHeat();
  assert.ok(calm > 0 && calm < TIER_UP[0], 'an empty arena sits in the calm tier');
  assert.ok(combatHeat({ engaged: 3 }) > calm);
  assert.ok(combatHeat({ engaged: 8 }) > combatHeat({ engaged: 3 }));
  assert.equal(combatHeat({ engaged: 30 }), combatHeat({ engaged: 8 }), 'a crowd saturates');
  assert.ok(combatHeat({ boss: true }) >= TIER_UP[0], 'a boss alone is never calm');
  assert.ok(combatHeat({ boss: true, bossHp: 0.2 }) > combatHeat({ boss: true, bossHp: 0.9 }), 'a nearly beaten boss heats up');
  assert.ok(combatHeat({ playerHp: 0.2 }) > calm);
  assert.ok(combatHeat({ pressure: 0.3 }) > calm);
  assert.equal(combatHeat({ floor: 0.5 }), 0.5, 'a wave hint floors the heat');
  assert.equal(combatHeat({ engaged: 8, boss: true, bossHp: 0.1, playerHp: 0.1, pressure: 1 }), 1);
});

test('Music tiers step up past a threshold and back down only past a margin', () => {
  assert.equal(tierForHeat(0.1, 0), 0);
  assert.equal(tierForHeat(TIER_UP[0], 0), 1);
  assert.equal(tierForHeat(TIER_UP[0] - TIER_HYSTERESIS / 2, 1), 1, 'hovering just under the line keeps the tier');
  assert.equal(tierForHeat(TIER_UP[0] - TIER_HYSTERESIS - 0.01, 1), 0);
  assert.equal(tierForHeat(0.95, 0), CLIMAX_TIER, 'a sudden spike can jump several tiers at once');
  assert.equal(tierForHeat(0.05, CLIMAX_TIER), 0);
});

test('Music heat rises quickly into a fight and cools slowly after it', () => {
  const { d } = makeDirector();
  const crowd = [enemy(100), enemy(-150), enemy(220), enemy(300), enemy(-90), enemy(60)];
  feed(d, 1 / 60, Math.round(HEAT_RISE_TIME * 60), { player: player(), zombies: crowd });
  const risen = d.heat;
  const target = d.target;
  assert.ok(risen > 0.55 * target, `heat reaches most of the way up in one rise time (${risen.toFixed(2)} of ${target.toFixed(2)})`);
  feed(d, 1 / 60, Math.round(HEAT_RISE_TIME * 60), { zombies: [] });
  assert.ok(d.heat > risen * 0.7, 'one rise time after the crowd is gone, the music has barely cooled');
  feed(d, 1 / 60, Math.round(HEAT_FALL_TIME * 3 * 60), { zombies: [] });
  assert.ok(d.heat < TIER_UP[0], 'it settles back to calm');
});

test('Music counts only living, nearby, non-boss enemies as engaged (and depth in 3D)', () => {
  const { d } = makeDirector();
  feed(d, 1 / 60, 1, {
    player: player({ z: 0 }),
    zombies: [
      enemy(100, { z: 0 }),
      enemy(150, { z: 900 }),          // far behind in depth
      enemy(5000, { z: 0 }),           // off across the arena
      enemy(80, { z: 0, isDead: true }),
      enemy(60, { z: 0, hp: 0 }),
      enemy(40, { z: 0, isBoss: true }) // counted as the boss, not the crowd
    ]
  });
  assert.equal(d.engaged, 1);
});

test('Music arrangement changes only on a bar line', () => {
  const { d, step } = makeDirector();
  assert.equal(d.tier, 0);
  d.heat = 0.9;
  step(5);
  assert.equal(d.tier, 0, 'mid-bar: the calm groove plays on');
  step(16);
  assert.equal(d.tier, CLIMAX_TIER, 'the next bar line brings the climax');
});

test('Music tempo glides toward act tempo plus heat instead of jumping', () => {
  const { a, d, step } = makeDirector();
  d.heat = 1;
  step(0);
  assert.equal(a.bgmTempo, 128 + TEMPO_GLIDE_PER_STEP);
  for (let i = 1; i < 64; i++) step(i % 32);
  assert.equal(a.bgmTempo, 144, 'it settles on act tempo + 16 at full heat');
});

test('Music lands a boss arrival on the next beat with a crash, and a phase change too', () => {
  const { a, d, step } = makeDirector();
  const boss = { x: 300, hp: 500, maxHp: 500, isBoss: true, phase: 1 };
  feed(d, 1 / 60, 1, { player: player(), zombies: [boss], boss });
  assert.equal(d.pendingCue, 'boss');
  step(1);
  assert.ok(!a.played.some((p) => p.kind === 'noise' && p.dur > 1), 'no crash off the beat');
  step(4);
  assert.ok(a.played.some((p) => p.kind === 'noise' && p.dur > 1), 'the crash lands on the beat');
  assert.equal(d.pendingCue, null);

  boss.phase = 2;
  feed(d, 1 / 60, 1, {});
  assert.equal(d.pendingCue, 'phase');
  feed(d, 1 / 60, 1, {});
  assert.equal(d.pendingCue, 'phase', 'the phase is cued once');
});

test('Music rests the drums after a boss falls, but not when a boss is simply removed', () => {
  const { a, d, step } = makeDirector();
  const boss = { x: 300, hp: 500, maxHp: 500, isBoss: true };
  feed(d, 1 / 60, 1, { player: player(), zombies: [boss], boss });
  step(0);
  boss.hp = 0;
  boss.isDead = true;
  feed(d, 1 / 60, 1, {});
  assert.equal(d.pendingCue, 'bossDown');
  step(4);
  a.played.length = 0;
  for (let i = 5; i < 5 + BREATH_STEPS.bossDown - 1; i++) step(i);
  assert.ok(!a.played.some((p) => p.kind === 'kick' || p.kind === 'snare' || p.kind === 'hihat'), 'no drums during the breath');

  const other = makeDirector();
  const stale = { x: 300, hp: 500, maxHp: 500, isBoss: true };
  feed(other.d, 1 / 60, 1, { player: player(), zombies: [stale], boss: stale });
  other.d.pendingCue = null;
  feed(other.d, 1 / 60, 1, { zombies: [], boss: null });
  assert.equal(other.d.pendingCue, null, 'a stage jump or new run gets no victory cadence');
});

test('Music: a cleared wave gets a short breath; kills and damage pump the music down', () => {
  const { a, d, step } = makeDirector();
  step(0); // builds the bus
  feed(d, 1 / 60, 1, { player: player(), zombies: [], cleared: true });
  assert.equal(d.pendingCue, 'clear');
  step(4);
  assert.equal(d.breathSteps, BREATH_STEPS.clear - 1, 'the cue step is the first step of the breath');

  const pump = d.bus.pump.gain;
  a.ctx.currentTime = 1;
  feed(d, 1 / 60, 1, { kills: 1 });
  assert.ok(pump.calls.some((c) => c[0] === 'ramp' && c[1] < 1), 'a kill dips the music');
  pump.calls.length = 0;
  a.ctx.currentTime = 2;
  feed(d, 1 / 60, 1, { player: d.signals.player, kills: 1 });
  d.signals.player.hp = 70;
  d.update(1 / 60);
  assert.ok(pump.calls.some((c) => c[0] === 'ramp' && c[1] <= 0.6), 'damage taken dips it deeper');
  assert.ok(d.pressure > 0.1, 'damage taken raises the pressure');
});

test('Music: slow motion muffles the music and lifts when it ends; the bus sits after bgmGain', () => {
  const { a, d, step } = makeDirector();
  step(0);
  assert.deepEqual(a.bgmGain.connections, [d.bus.pump]);
  assert.deepEqual(d.bus.pump.connections, [d.bus.filter]);
  assert.deepEqual(d.bus.filter.connections, [a.masterGain]);
  feed(d, 1 / 60, 1, { player: player(), zombies: [], slowMo: true });
  assert.ok(d.bus.filter.frequency.calls.some((c) => c[0] === 'target' && c[1] === SLOW_MO_CUTOFF));
  feed(d, 1 / 60, 1, { slowMo: false });
  assert.ok(d.bus.filter.frequency.calls.some((c) => c[0] === 'target' && c[1] === OPEN_CUTOFF));
});

test('Music: hits landed raise pressure; low HP adds a heartbeat kick in the groove', () => {
  const { a, d, step } = makeDirector();
  feed(d, 1 / 60, 1, { player: player(), zombies: [], combo: 0 });
  feed(d, 1 / 60, 1, { combo: 4 });
  assert.ok(d.pressure >= 0.15, 'four hits in a frame count');
  d.signals.player.hp = 20;
  d.update(1 / 60);
  assert.equal(d.lowHp, true);
  d.tier = 1;
  d.heat = 0.4;
  a.played.length = 0;
  step(2);
  assert.ok(a.played.some((p) => p.kind === 'kick'), 'the heartbeat kick plays just after the downbeat');
});

test('Music: core intensity calls become a floor; a reset value restarts the heat; the white void keeps the core loop', () => {
  const { a, d, step, coreSteps } = makeDirector();
  d.heat = 0.8;
  d.setBaseline(0.12);
  assert.equal(d.heat, 0.12, 'new run, title or game over restarts the music calm');
  d.setBaseline(0.95);
  feed(d, 1 / 60, 600, { player: player(), zombies: [] });
  assert.ok(d.heat >= 0.47, 'a boss wave hint keeps at least half its intensity');
  a.whiteVoidMode = true;
  step(3);
  assert.deepEqual(coreSteps, [3]);
});

test('Music director installs once on the shared audio engine and both editions feed it every frame', () => {
  const first = installMusicDirector(audio);
  assert.equal(installMusicDirector(audio), first, 'idempotent');
  audio.setIntensity(0.95);
  assert.equal(first.baseline, 0.95, 'core setIntensity now sets the floor');
  audio.setIntensity(0);
  assert.equal(first.heat, 0);
  senseCombatMusic(first, 1 / 60, player(), { zombies: [enemy(10)], bossZombie: null, isWaveClearing: false }, { combo: 0, totalKills: 0 });
  assert.equal(first.engaged, 1);

  for (const file of ['2d/expansion2d.js', '3d/js/game3d.js']) {
    const src = read(file);
    assert.match(src, /installMusicDirector\(audio\)/, `${file} installs the director`);
    assert.match(src, /beginFrame\(frame, dt\)/, `${file} runs the shared frame start every frame`);
    assert.match(src, /(?:frame\.musicDirector = this\.musicDirector|const frame = \{[^}]*\bmusicDirector\b)/, `${file} hands the pipeline its director`);
  }
  assert.match(read('3d/js/frame_pipeline.js'), /senseCombatMusic\(frame\.musicDirector, dt, player, waves, combat/, 'the pipeline feeds it real dt');
});

test('a reply follows the next beat once, obeys mute, and clears on a stage change', () => {
  const { a, d, step } = makeDirector();
  const replies = () => a.played.filter(n => n.wave === 'triangle' && n.vol === .21);
  d.setStage(30);
  step(0);
  d.answer();
  for (let i = 1; i < 4; i++) step(i);
  assert.deepEqual(replies(), []);
  step(4);
  const [first, second, last] = replies();
  assert.equal(second.freq, first.freq * 1.5);
  assert.equal(last.freq, first.freq * 2);
  assert.ok(first.t < second.t && second.t < last.t);
  a.enabled = false;
  d.answer();
  a.enabled = true;
  for (let i = 5; i < 9; i++) step(i);
  d.answer();
  d.setStage(31);
  step(12);
  assert.equal(replies().length, 3);
});
