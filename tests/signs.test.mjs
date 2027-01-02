// What is written in the rooms: the mission on its sheet, the sign by the door, and the
// game's own lettering everywhere but on things that are computers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createCanvasMock, installStubDom } from './support/stub-dom.mjs';

installStubDom();
globalThis.Path2D ??= class { constructor(d) { this.d = d; } };
const THREE = await import('../3d/lib/three.module.min.js');
const { StageManager } = await import('../js/systems/stages.js?v=12.5');
const { extendCampaignFor3D } = await import('../3d/js/campaign3d.js?v=14.9');
const { missionNote } = await import('../3d/js/mission_note.js?v=1.0');
const { FloorNotes3D, noteDepth } = await import('../3d/js/floor_note3d.js?v=1.0');
const { HOUSE_SIGNS, drawHouseSign, houseSign } = await import('../3d/js/house_signs.js?v=1.0');
const { drawLesson } = await import('../3d/js/fight_questions.js?v=2.8');

const campaign = () => {
  const sm = new StageManager();
  extendCampaignFor3D(sm, { spawnQueue: [], generateWaveQueue() {}, queueWaveRecipe() {}, spawnZombie() {}, update() {} });
  return sm;
};
const writer = () => {
  const ctx = createCanvasMock();
  const seen = { texts: [], depth: 0 };
  ctx.fillText = (text, x) => seen.texts.push({ text: String(text), x, font: ctx.font });
  ctx.save = () => { seen.depth++; };
  ctx.restore = () => { seen.depth--; };
  return { ctx, seen };
};

test('The mission note says the chapter, what to do, whom to beat and the next trace, and it all fits', () => {
  const sm = campaign();
  for (let stage = 1; stage <= 34; stage++) {
    sm.loadStage(stage);
    const { mission, bossLabel, clue } = sm.campaignBeat;
    const note = missionNote(sm);
    for (const tape of [false, true]) {
      const { ctx, seen } = writer();
      note.draw(ctx, tape);
      assert.equal(seen.depth, 0);
      const texts = seen.texts.map((t) => t.text);
      assert.deepEqual(texts.slice(1), [mission, bossLabel, clue].filter(Boolean), `stage ${stage}`);
      assert.ok(texts[0].length > 3, 'the chapter');
      for (const { text, x, font } of seen.texts) {
        const size = Number(font.match(/([\d.]+)px/)[1]);
        assert.ok(x + text.length * size * (font.includes('Bungee') ? 0.74 : 0.6) < note.w, `stage ${stage}: ${text}`);
      }
    }
    assert.ok(note.w < 460 && note.h <= 104);
  }
  assert.equal(missionNote({ campaignBeat: null }), null);
});

test('In 3D the sheet lies by both doors, as deep as the camera needs, and goes with the floor', () => {
  const sm = campaign();
  sm.loadStage(5);
  const room = new THREE.Group();
  const notes = new FloorNotes3D(room, sm);
  assert.equal(room.children.length, 2);
  const [start, exit] = notes.sheets;
  assert.ok(start.position.x < -20 && exit.position.x > 20);
  const look = (distance, height, upright) => {
    notes.fit(distance, height, upright);
    const near = start.position.z + start.scale.y / 2;
    const far = start.position.z - start.scale.y / 2;
    assert.ok(near < 13, 'on the floor');
    return { near, far, seen: height / (distance - near) - height / (distance - far), wide: start.scale.x / (distance - near) };
  };
  const desk = look(14.8, 3.95, false);
  const phone = look(24.3, 3.95, true);
  assert.ok(phone.near - phone.far > (desk.near - desk.far) * 1.4, 'further for a camera that stands further off');
  assert.ok(Math.abs(phone.seen / phone.wide - desk.seen / desk.wide) < 0.06, 'so it looks the same');
  assert.ok(look(16.2, 3.95, true).far < desk.far, 'an upright tablet has less room under the feet');
  assert.ok(noteDepth(0.3, 17.5, 8.35) < noteDepth(0.3, 17.5, 2.25), 'from above nothing is squashed');
  notes.setHoles([{ minX: -900, maxX: -760, minZ: 40, maxZ: 200 }]);
  assert.deepEqual(notes.sheets.map((s) => s.visible), [false, true]);
  notes.setHoles([]);
  assert.deepEqual(notes.sheets.map((s) => s.visible), [true, true]);
  sm.campaignBeat = null;
  assert.equal(new FloorNotes3D(new THREE.Group(), sm).sheets.length, 0);
});

test('Every place has a sign of its own by the door, on a board it fits', () => {
  const sm = campaign();
  const said = new Set();
  for (let stage = 1; stage <= 34; stage++) {
    sm.loadStage(stage);
    const sign = houseSign(sm.theme);
    assert.ok(sign, `stage ${stage}: ${sm.theme}`);
    said.add(sign.lines.join(' '));
    assert.ok(sign.w <= 190 && sign.lines.length <= 2, sm.theme);
    for (const line of sign.lines) assert.match(line, /^[A-Z0-9 .,:]+$/);
    const { ctx, seen } = writer();
    drawHouseSign(ctx, sm.theme, -900, 0);
    assert.equal(seen.depth, 0);
    assert.deepEqual(seen.texts.map((t) => t.text), sign.lines);
  }
  assert.equal(said.size, 34);
  assert.equal(Object.keys(HOUSE_SIGNS).length, 34);
  assert.equal(houseSign('trophy'), null);
});

test('Typewriter letters belong to computers: the terminal, counters, and the window of H4C3R', () => {
  const root = new URL('../', import.meta.url);
  const COMPUTERS = {
    '3d/js/rooms3d_a.js': /user@home|orange   here|here too|'\$'/, '3d/js/places3d.js': /'0'/, '3d/js/place_props.js': /'9'|'\+1'|'0'|String\(/, '3d/js/stage_rules_art.js': /const MONO/,
    '2d/cast2d.js': /9999990/, '2d/places2d.js': /String\(\(k \* 3/, 'js/entities/h4c3r.js': /700 12px monospace/, '3d/js/bubble_art.js': /SVZ/, '3d/js/debug_overlay.js': /./
  };
  for (const dir of ['js/', 'js/engine/', 'js/systems/', 'js/entities/', '2d/', '3d/js/']) {
    for (const file of readdirSync(new URL(dir, root)).filter((f) => f.endsWith('.js') && !/^(voice|speech_fonts)/.test(f))) {
      readFileSync(new URL(dir + file, root), 'utf8').split('\n').forEach((line, i) => {
        const at = `${dir}${file}:${i + 1}: ${line.trim().slice(0, 100)}`;
        if (/monospace/.test(line)) assert.match(line, COMPUTERS[dir + file] || /(?!)/, at);
        assert.doesNotMatch(line, /['`][^'`]*[A-Z}!] \/\/ [A-Z$][^'`]*['`]/, at);
      });
    }
  }
});

test('A hint on the screen stays on it; one that belongs to a statue stays with the statue', () => {
  const where = (x, ...rest) => { const { ctx, seen } = writer(); drawLesson(ctx, x, 100, '[E] REMATCH', 1, ...rest); return seen.texts[0].x; };
  assert.equal(where(-530), -530, 'the hall counts from its middle');
  assert.ok(where(-530, 800) > 0);
  assert.ok(where(2000, 800) < 800);
});
