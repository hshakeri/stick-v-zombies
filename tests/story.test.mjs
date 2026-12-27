// One story, told by a cast you can tell apart: the script, the voices, the
// wardrobe, and bubbles that stay clear of the HUD.
import assert from 'node:assert/strict';
import test from 'node:test';

import { FRIEND_JOINS, QUIPS, SCENES, STORY_BEATS } from '../3d/js/story.js?v=1.2';
import { createCast, isFriend, speakerKey } from '../3d/js/story_cast.js?v=1.2';
import { VOICES, mouthAt, planSpeech, typedAt, voiceIdFor } from '../3d/js/voice_fx.js?v=1.2';
import { portraitFor } from '../3d/js/bubble_art.js?v=1.1';
import { nextLine } from '../3d/js/fight_talk.js?v=1.4';
import { HABITS, habitAt } from '../3d/js/character_acts.js?v=1.2';
import { createHudSpace, MEASURE_MS } from '../3d/js/hud_space.js?v=1.0';
import { WARDROBE, dress } from '../2d/characters2d.js?v=1.2';
import { OUTFIT_IDS, dressRig } from '../3d/js/characters3d.js?v=1.2';
const { StickFigureRenderer } = await import('../js/entities/stickman.js?v=10.8');
const { BANTER_CHAINS, SPEAKER_BADGES, SpeechBubbleManager3D, wrapSpeechText3D, MAX_SPEECH_CHARS_3D, VIEWPORT_MARGIN_PX, SCENE_MIN_SCALE, READABLE_MIN_SCALE } = await import('../3d/js/speech3d.js?v=11.9');
const { StickRig3D } = await import('../3d/js/models3d.js?v=12.3');

const BEATS = Object.entries(STORY_BEATS).map(([stage, beat]) => ({ stage: Number(stage), ...beat }));
const linesOf = (line) => (Array.isArray(line) ? line : [line]);
const spoken = Object.entries(SCENES).flatMap(([scene, beats]) =>
  beats.flatMap(([who, mood, line]) => linesOf(line).map((text) => ({ scene, who: speakerKey(who), mood, text }))));

test('all 34 stages have a beat, in chapters that only move forward', () => {
  assert.equal(BEATS.length, 34);
  let chapter = 0;
  for (const beat of BEATS) {
    for (const part of ['mission', 'clearText', 'clue', 'reply']) assert.ok(beat[part], `stage ${beat.stage} needs a ${part}`);
    const n = Number(beat.act.match(/^CHAPTER (\d): /)?.[1]);
    assert.ok(n === chapter || n === chapter + 1, `stage ${beat.stage} jumps from chapter ${chapter} to ${n}`);
    chapter = n;
    assert.ok(Object.isFrozen(beat.allyReaction));
  }
  assert.equal(chapter, 7);
});

test('nobody speaks before they have joined, except to say they are on their way', () => {
  for (const { stage, allyReaction: { ally } } of BEATS) {
    if (!isFriend(speakerKey(ally))) continue;
    assert.ok(stage >= FRIEND_JOINS[speakerKey(ally)] - 1, `${ally} speaks on stage ${stage}, and joins on ${FRIEND_JOINS[speakerKey(ally)]}`);
  }
  for (const friend of Object.keys(FRIEND_JOINS)) assert.ok(SCENES[`join_${friend}`], `${friend} arrives without a word`);
});

test('every line fits its bubble whole', () => {
  const beats = BEATS.flatMap(({ stage, allyReaction, reply }) => [allyReaction.line, reply].map((text) => ({ scene: `stage ${stage}`, text })));
  const quips = Object.entries(QUIPS).flatMap(([scene, lines]) => lines.map((text) => ({ scene, text })));
  const squash = (s) => s.replace(/[\s*]/g, '');
  for (const { scene, text } of [...spoken, ...beats, ...quips]) {
    const lines = wrapSpeechText3D(text);
    assert.equal(squash(lines.join(' ')), squash(text), `${scene}: "${text}" is cut short`);
    for (const line of lines) assert.ok(line.replace(/\*/g, '').length <= MAX_SPEECH_CHARS_3D, `${scene}: "${line}" is too wide`);
  }
});

test('everyone who speaks has a name tag, a face and a voice of their own', () => {
  const cast = new Set(spoken.map((s) => s.who));
  cast.delete('king_orange'); // the king himself, before he is freed
  for (const who of cast) {
    assert.ok(Object.keys(SPEAKER_BADGES).some((k) => speakerKey(k) === who), `${who} has no name tag`);
    assert.ok(portraitFor(who), `${who} has no portrait`);
    assert.notEqual(voiceIdFor(who), 'default', `${who} has no voice`);
  }
  const heard = [...cast].map((who) => { const v = VOICES[voiceIdFor(who)]; return `${v.hz}|${v.wave}|${v.size}`; });
  assert.equal(new Set(heard).size, heard.length, 'two characters share a voice');
});

test('every scene is on the clock: each line starts after the one before it has begun, and all of them end', () => {
  for (const [key, chain] of Object.entries(BANTER_CHAINS)) {
    let last = -1;
    for (const beat of chain) {
      assert.ok(beat.delay > last, `${key}: lines start together`);
      last = beat.delay;
    }
  }
});

test('a plan types, sounds and moves the mouth on the same clock', () => {
  const lines = [{ text: '*SNIFF...*', sound: true }, { text: 'WHO BROUGHT MUSIC?' }];
  for (const [name, profile] of Object.entries(VOICES)) {
    const plan = planSpeech(lines, profile);
    const chars = lines.reduce((n, l) => n + l.text.length, 0);
    assert.equal(plan.at.length, chars, name);
    assert.ok(plan.at.every((t, i) => Number.isFinite(t) && (i === 0 || t >= plan.at[i - 1])), `${name} types backwards`);
    assert.equal(typedAt(plan, plan.end + 1), chars);
    assert.ok(plan.syllables.length > 0 && plan.noises.length > 0, `${name} is silent`);
    const middle = plan.syllables[1];
    assert.ok(mouthAt(plan, middle.t + middle.d / 2) > 0, `${name} speaks with a shut mouth`);
    assert.equal(mouthAt(plan, plan.end + 0.01), 0);
  }
  const up = planSpeech([{ text: 'READY TO GO NOW?' }], VOICES.orange).syllables;
  const down = planSpeech([{ text: 'READY TO GO NOW.' }], VOICES.orange).syllables;
  assert.ok(up.at(-1).semi > down.at(-1).semi, 'a question must end higher than a statement');
});

test('H4C3R sounds big when hiding and small when honest', () => {
  assert.equal(voiceIdFor('h4c3r', '⚡'), 'h4c3r');
  assert.equal(voiceIdFor('h4c3r', '💧'), 'h4c3r_small');
  assert.equal(voiceIdFor('h4c3r', '★'), 'h4c3r_small');
});

test('quips and scenes with variants go round before anything repeats', () => {
  const list = ['A', 'B', 'C'];
  assert.deepEqual([1, 2, 3, 4].map(() => nextLine('story-test', list)), ['A', 'B', 'C', 'A']);

  const talk = new SpeechBubbleManager3D(() => 0);
  const keys = ['one', 'two', 'three', 'four'];
  const heard = keys.map(() => talk._freshest(keys));
  assert.deepEqual([...heard].sort(), [...keys].sort());
  assert.equal(talk._freshest(keys), heard[0], 'then the one heard longest ago comes back');
});

test('the cast finds a speaker on the field, and nobody who has left it', () => {
  const red = { type: 'red' };
  const cast = createCast({
    allies: { unlocked: { red: true, blue: false, king: false }, activeAllies: [red, { type: 'blue', retreating: true }], activeCursors: [] },
    enemies: () => [{ type: 'warden_boss', isDead: false }]
  });
  assert.equal(cast.find('red'), red);
  assert.equal(cast.find('blue'), null);
  assert.equal(cast.find('warden').type, 'warden_boss');
  assert.equal(cast.joined('red'), true);
  assert.equal(cast.joined('blue'), false);
  assert.equal(cast.joined('king'), false);
});

// --- Characters ---------------------------------------------------------------
const FIGURES = ['orange', 'red', 'blue', 'yellow', 'green', 'chosen', 'king', 'purple', 'h4c3r'];

/** A context that counts save/restore and drawing. */
function countingCtx() {
  const seen = { depth: 0, lowest: 0, fills: 0, strokes: 0 };
  const own = {
    save() { seen.depth++; },
    restore() { seen.depth--; seen.lowest = Math.min(seen.lowest, seen.depth); },
    fill() { seen.fills++; },
    stroke() { seen.strokes++; },
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: (s) => ({ width: String(s).length * 7 })
  };
  const ctx = new Proxy(own, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  return { ctx, seen };
}

test('every figure is dressed in both editions', () => {
  for (const id of FIGURES) {
    assert.ok(WARDROBE.includes(id), `${id} has no 2D outfit`);
    assert.ok(OUTFIT_IDS.includes(id), `${id} has no 3D outfit`);
  }
});

test('2D outfits draw in every pose and hand the canvas back as they found it', () => {
  for (const id of FIGURES) {
    for (const pose of ['idle', 'run', 'jump', 'roll', 'wave', 'attack1', 'hurt']) {
      const plain = new StickFigureRenderer('#ff7700', 5, 1, id === 'orange');
      const dressed = dress(new StickFigureRenderer('#ff7700', 5, 1, id === 'orange'), () => id);
      const state = { x: 0, y: 0, facing: 1, pose, animTimer: 1.2, isGrounded: true };
      const a = countingCtx();
      const b = countingCtx();
      plain.draw(a.ctx, state);
      dressed.draw(b.ctx, state);
      assert.equal(b.seen.depth, 0, `${id}/${pose} leaves the canvas saved`);
      assert.ok(b.seen.lowest >= 0, `${id}/${pose} restores too often`);
      assert.ok(b.seen.fills + b.seen.strokes > a.seen.fills + a.seen.strokes, `${id}/${pose} wears nothing`);
      const c = countingCtx();
      const d = countingCtx();
      plain.draw(c.ctx, { ...state, alpha: 0.3 });
      dressed.draw(d.ctx, { ...state, alpha: 0.3 });
      assert.equal(d.seen.fills + d.seen.strokes, c.seen.fills + c.seen.strokes, `${id}'s ghosts are dressed`);
    }
  }
});

test('3D outfits add to the figure and keep every joint finite', () => {
  for (const id of FIGURES) {
    const rig = new StickRig3D({ color: '#22aaff', isHollowHead: ['orange', 'chosen', 'h4c3r'].includes(id), hasCrown: id === 'king', hasElytra: id === 'purple' });
    let before = 0;
    let after = 0;
    rig.root.traverse(() => before++);
    dressRig(rig, id);
    rig.root.traverse(() => after++);
    assert.ok(after > before, `${id} wears nothing`);
    for (const pose of ['idle', 'run', 'jump', 'wave']) {
      for (let i = 0; i < 40; i++) rig.update({ pose, animTimer: i * 0.21, dt: 0.016 });
      rig.root.updateMatrixWorld(true);
      rig.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite), `${id}/${pose}: ${o.name || o.type}`));
    }
  }
});

test('idle habits start and end at rest', () => {
  for (const [id, habit] of Object.entries(HABITS)) {
    if (habit.every === habit.lasts) continue;
    assert.equal(habitAt(id, 0.1).act, '', `${id} fidgets at once`);
    const start = habit.every - habit.lasts;
    assert.ok(habitAt(id, start + 0.001).k < 0.05);
    assert.equal(habitAt(id, start + habit.lasts / 2).k, 1);
    assert.ok(habitAt(id, habit.every - 0.001).k < 0.05);
  }
});

// --- Bubbles and the HUD ----------------------------------------------------------
test('the HUD is measured in canvas units, a few times a second', () => {
  let t = 0;
  let measured = 0;
  const panel = { getBoundingClientRect: () => ({ left: 110, top: 60, right: 210, bottom: 110, width: 100, height: 50 }) };
  const hidden = { getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }) };
  const hud = createHudSpace({
    canvas: { getBoundingClientRect: () => ({ left: 10, top: 10, width: 640, height: 360 }) },
    doc: { querySelectorAll: () => { measured++; return [panel, hidden]; } },
    now: () => t
  });
  assert.deepEqual(hud(1280, 720), [{ left: 200, top: 100, right: 400, bottom: 200 }]);
  hud(1280, 720);
  assert.equal(measured, 1);
  t += MEASURE_MS;
  hud(1280, 720);
  assert.equal(measured, 2);
  assert.deepEqual(createHudSpace({ canvas: null, doc: null })(10, 10), []);
});

function settle(speaker, hud, { width = 844, height = 390, scale = 1, priority = 4 } = {}) {
  const talk = new SpeechBubbleManager3D(() => 0);
  talk.hud = () => hud;
  const anchor = { type: 'red', x: speaker.x, y: speaker.y, z: 0, height: 60 };
  talk.spawnSpeechBubble('red', 'FOUND YOU! WHO TOOK OUR ENDING?', { anchor, x: anchor.x, y: anchor.y, z: 0, priority, duration: 4 });
  const camera = { worldToScreen: (x, y) => ({ x, y, scale, visible: true }) };
  const { ctx } = countingCtx();
  for (let i = 0; i < 40; i++) {
    talk.update(1 / 60);
    talk.draw(ctx, camera, width, height);
  }
  const b = talk.activeBubbles[0];
  assert.ok(b, 'the line is still up');
  const s = b.depthScale;
  return { b, box: { left: b.layoutX - (b.width * s) / 2, right: b.layoutX + (b.width * s) / 2, top: b.layoutY - (b.height * s) / 2, bottom: b.layoutY + (b.height * s) / 2 } };
}
const covers = (a, r) => a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top;

test('a bubble settles where no panel covers it, inside the screen', () => {
  const bar = { left: 0, top: 0, right: 844, bottom: 120 };
  const card = { left: 230, top: 6, right: 690, bottom: 170 };
  const pad = { left: 620, top: 268, right: 834, bottom: 378 };
  for (const x of [60, 250, 420, 640, 800]) {
    for (const hud of [[bar], [card], [bar, card, pad]]) {
      const { box } = settle({ x, y: 250 }, hud);
      for (const r of hud) assert.ok(!covers(box, r), `speaker at ${x}: ${JSON.stringify(box)} is under ${JSON.stringify(r)}`);
      assert.ok(box.left >= VIEWPORT_MARGIN_PX - 1 && box.right <= 844 - VIEWPORT_MARGIN_PX + 1, `speaker at ${x} talks off screen`);
    }
  }
});

test('a distant speaker stays readable, and a scene is read at full size', () => {
  assert.equal(settle({ x: 400, y: 300 }, [], { scale: 0.4, priority: 4 }).b.depthScale, SCENE_MIN_SCALE);
  assert.equal(settle({ x: 400, y: 300 }, [], { scale: 0.4, priority: 2 }).b.depthScale, READABLE_MIN_SCALE);
  assert.equal(settle({ x: 400, y: 300 }, [], { scale: 1.2, priority: 2 }).b.depthScale, 1.2);
});
