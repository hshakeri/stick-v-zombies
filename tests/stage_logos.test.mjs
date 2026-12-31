import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOSS_STAGES, DoorSign, EPILOGUE_LOGO, drawLogo, drawMural, drawWallBand, logoSVG, logoShapes } from '../3d/js/stage_logos.js?v=1.8';
import { CHAPTERS, ROUTE } from '../3d/js/route.js?v=1.8';
import { BOSS_REGISTRY } from '../3d/js/boss_registry.js?v=1.5';

const stages = [...ROUTE.map((r) => r.stage), EPILOGUE_LOGO];
globalThis.Path2D ??= class { constructor(d) { this.d = d; } };

function recorder() {
  const log = { depth: 0, deepest: 0, fills: 0, strokes: 0, texts: [], dash: [] };
  const ctx = {
    globalAlpha: 1,
    save() { log.deepest = Math.max(log.deepest, ++log.depth); },
    restore() { log.depth--; },
    fill() { log.fills++; }, stroke() { log.strokes++; },
    setLineDash(d) { log.dash = d; },
    fillText(text, x) { log.texts.push([text, x]); }, measureText: (text) => ({ width: text.length * 16 }),
    translate() {}, scale() {}, rotate() {}, fillRect() {}, drawImage() {}
  };
  return { ctx, log };
}

test('every stage and the epilogue have a mark, and no two are alike', () => {
  assert.equal(stages.length, 35);
  const marks = stages.map((s) => JSON.stringify(logoShapes(s, false)));
  for (const [i, mark] of marks.entries()) assert.ok(mark.length > 60, `stage ${stages[i]} has a drawing`);
  assert.equal(new Set(marks).size, 35);
  const outlines = stages.map((s) => logoShapes(s, false).map((p) => p.d).join('|'));
  assert.equal(new Set(outlines).size, 35, 'a recolour does not count as a new mark');
});

test('marks stay inside their box, so a frame never cuts one off', () => {
  for (const s of stages) for (const { d } of logoShapes(s, false)) {
    assert.match(d, /^M[\d\sMLHVQTCZAaz.,-]+$/, `stage ${s}`);
    for (const [, x, y] of d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) {
      assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100, `stage ${s}: ${x},${y}`);
    }
  }
});

test('frames wear the chapter colour, and boss stages the horns', () => {
  const plain = logoShapes(1)[0].d;
  for (const { stage, chapter } of ROUTE) {
    const [frame, rim] = logoShapes(stage);
    assert.equal(rim.line, CHAPTERS[chapter - 1].color);
    assert.equal(frame.d !== plain, BOSS_STAGES.includes(stage), `stage ${stage}`);
  }
  const bosses = Object.values(BOSS_REGISTRY).filter((b) => b.stage && !b.secret).map((b) => b.stage);
  assert.deepEqual([...new Set(bosses)].sort((a, b) => a - b), [...BOSS_STAGES], 'the list follows the boss registry');
});

test('the page version is safe to repeat: no ids, balanced tags, silent unless named', () => {
  for (const s of stages) {
    const svg = logoSVG(s);
    assert.doesNotMatch(svg, /\sid=|undefined|NaN|<script/);
    assert.equal(svg.match(/<g /g).length, svg.match(/<\/g>/g).length);
    assert.match(svg, /aria-hidden="true"/);
  }
  assert.match(logoSVG(4, { label: 'Firewall' }), /role="img" aria-label="Firewall"/);
  assert.equal(logoSVG(0), '');
  assert.equal(logoSVG(36), '');
});

test('drawing a mark leaves the canvas as it was', () => {
  for (const s of stages) {
    const { ctx, log } = recorder();
    assert.ok(drawLogo(ctx, s, 10, 10, 40));
    assert.equal(log.depth, 0);
    assert.deepEqual([...log.dash], [], 'no dash is left on');
    assert.ok(log.fills >= 2 && log.strokes >= 3);
  }
  assert.equal(drawLogo(recorder().ctx, 99, 0, 0, 40), false);
});

test('the open door shows the stage behind it, and only in the campaign', () => {
  const game = { state: 'PLAYING', route: { active: true }, stageManager: { currentStage: 4, stageTime: 9, exitDoor: { x: 900, y: 0, height: 90, isOpen: false } } };
  const camera = { worldToScreen: (x, y) => ({ x, y: y + 400, visible: true }) };
  const sign = new DoorSign(game);
  assert.equal(sign.draw(recorder().ctx, camera), false, 'a locked door keeps its secret');
  game.stageManager.exitDoor.isOpen = true;
  const { ctx, log } = recorder();
  assert.equal(sign.draw(ctx, camera), true);
  assert.equal(log.depth, 0);
  for (const change of [{ creativeMode: true }, { route: { active: false } }, { state: 'PAUSED' }]) {
    assert.equal(new DoorSign({ ...game, ...change }).draw(recorder().ctx, camera), false);
  }
  game.stageManager.currentStage = 34;
  assert.equal(sign.draw(recorder().ctx, camera), true, 'the last door shows the epilogue');
});

test('under the HUD the door sign moves beside the door', () => {
  const stageManager = { currentStage: 4, stageTime: 9, exitDoor: { x: 900, y: 0, height: 90, isOpen: true } };
  const sign = new DoorSign({ state: 'PLAYING', route: { active: true }, stageManager });
  const at = (ground, height) => {
    const { ctx } = recorder();
    const seen = [];
    ctx.translate = (x, y) => seen.push([x, y]);
    sign.draw(ctx, { worldToScreen: (x, y) => ({ x, y: y + ground, visible: true }) }, 0, height);
    return seen[0];
  };
  const [x, y] = at(500, 720);
  assert.equal(x, 900);
  assert.ok(y < 410, 'above the door');
  const [sideX, sideY] = at(235, 390);
  assert.ok(sideX < 860 && sideY > 132, 'left of the door and below the squad');
});

test('a 2D arena with its own landmark keeps the wall clear', () => {
  const at = (currentStage, theme, extra) => drawMural(recorder().ctx, { currentStage, theme, ...extra }, { x: 0 }, 0);
  const canvas = { getContext: () => recorder().ctx };
  const before = globalThis.document;
  globalThis.document = { createElement: () => canvas };
  try {
    assert.equal(at(4, 'firewall'), true);
    assert.equal(at(29, 'browser_cache'), false);
    assert.equal(at(4, 'firewall', { isTrophyRoom: true }), false);
  } finally { globalThis.document = before; }
});

test('the 3D wall repeats the campaign name of the stage and stays on the wall', () => {
  for (const { stage, name } of ROUTE) {
    const { ctx, log } = recorder();
    assert.ok(drawWallBand(ctx, 1024, 512, stage));
    assert.ok(log.texts.length >= 2, `stage ${stage} repeats, so a pillar cannot hide it`);
    for (const [text, x] of log.texts) {
      assert.equal(text, name.toUpperCase());
      assert.ok(x > 0 && x + text.length * 16 <= 1024, `stage ${stage} at ${x}`);
    }
  }
  assert.equal(drawWallBand(recorder().ctx, 1024, 512, 35), false);
});

test('the map, the HUD and the briefing all use the same marks', () => {
  const ui = readFileSync(new URL('../3d/js/route_ui.js', import.meta.url), 'utf8');
  assert.match(ui, /\$\{logoSVG\(s\)\}/);
  assert.match(ui, /el\('map-logo'\)\.innerHTML = logoSVG\(stage\)/);
  assert.match(ui, /'hud-stage-logo'/);
  assert.match(ui, /summary, line, 4\.5, stage \+ 1\)/, 'the clear card shows the next stage');
});
