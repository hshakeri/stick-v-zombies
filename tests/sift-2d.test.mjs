// ============================================================================
// Stage 27 "The Sift" — 2D rendering, readability & performance regressions.
// Headless: drawing goes to a recording canvas context that logs every draw call
// with the fill colour, shadowBlur, globalAlpha and world-space rect it used.
// ============================================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Game } from '../js/main.js?v=11.1';
import { Camera } from '../js/engine/camera.js?v=11.1';
import { input } from '../js/engine/input.js?v=11.1';
import { particles } from '../js/engine/particles.js?v=11.1';
import { Player } from '../js/entities/player.js?v=11.1';
import { projectiles } from '../js/entities/projectiles.js?v=11.1';
import { Zombie } from '../js/entities/zombies.js?v=11.1';
import { StageManager } from '../js/systems/stages.js?v=11.1';
import { waves } from '../js/systems/waves.js?v=11.1';

import {
  THE_SIFT_SANCTUM_BLOCKS,
  extendCampaignFor3D
} from '../3d/js/campaign3d.js?v=13.5';
import {
  getHazardBurnTopY,
  isInHazardFootprint
} from '../3d/js/physics3d.js?v=10.9';
import { clampShadowBlur } from '../3d/js/quality.js?v=1.1';
import { SIFT_TIDES } from '../3d/js/stage_toy_fx.js?v=2.2';
import {
  SIFT_FERRY_BODY_2D,
  SIFT_FERRY_FRAME_2D,
  SIFT_LEDGE_HIGHLIGHT_2D,
  SIFT_NOTE_BLOCK_XS_2D,
  drawCustomStagePlatforms2D,
  drawExpandedStageBackground2D,
  drawMinecraftLavaFeatures2D
} from '../2d/arenas2d.js?v=13.2';
import { Depth2DRenderer } from '../2d/depth2d.js?v=11.6';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const TURF = '#ec4899';
const TRUNK = '#e8edf5';

// ----------------------------------------------------------------------------
// Colour helpers (WCAG relative luminance / contrast)
// ----------------------------------------------------------------------------
function isHex(c) {
  return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
}
function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
function rgbaAlpha(c) {
  const m = /^rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*([\d.]+)\s*\)$/.exec(String(c));
  return m ? Number(m[1]) : NaN;
}

// ----------------------------------------------------------------------------
// Recording canvas context
// ----------------------------------------------------------------------------
function createRecordingCtx() {
  const rec = { ops: [], gradients: 0, layer: null, stack: [] };
  let m = { a: 1, d: 1, e: 0, f: 0 };
  // World coordinates are reported relative to this base (set it after the camera transform)
  let base = { a: 1, d: 1, e: 0, f: 0 };
  rec.markWorldBase = () => { base = { ...m }; };
  // shadowBlur lives on the prototype (like CanvasRenderingContext2D), so
  // clampShadowBlur can shadow it with an own accessor exactly as in the browser.
  const proto = {
    get shadowBlur() { return this._shadowBlur; },
    set shadowBlur(v) { this._shadowBlur = Number(v) || 0; }
  };
  const target = Object.create(proto);
  Object.assign(target, {
    _shadowBlur: 0,
    fillStyle: '#000000',
    strokeStyle: '#000000',
    globalAlpha: 1,
    shadowColor: 'rgba(0, 0, 0, 0)',
    font: '10px sans-serif',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    lineWidth: 1
  });
  let proxy = null;
  const record = (op, x = 0, y = 0, w = 0, h = 0, extra = null) => {
    const entry = {
      op,
      x, y, w, h,
      wx: (x * m.a + m.e - base.e) / base.a,
      wy: (y * m.d + m.f - base.f) / base.d,
      ww: (w * m.a) / base.a,
      wh: (h * m.d) / base.d,
      fillStyle: target.fillStyle,
      strokeStyle: target.strokeStyle,
      shadowBlur: proxy.shadowBlur,
      globalAlpha: target.globalAlpha,
      font: target.font,
      layer: rec.layer,
      index: rec.ops.length
    };
    if (extra) Object.assign(entry, extra);
    rec.ops.push(entry);
  };
  const gradientStub = () => ({ addColorStop() {} });
  Object.assign(target, {
    save() {
      rec.stack.push({
        m: { ...m },
        fillStyle: target.fillStyle,
        strokeStyle: target.strokeStyle,
        globalAlpha: target.globalAlpha,
        shadowBlur: proxy.shadowBlur,
        shadowColor: target.shadowColor,
        font: target.font,
        textAlign: target.textAlign,
        lineWidth: target.lineWidth
      });
    },
    restore() {
      const s = rec.stack.pop();
      if (!s) return;
      m = s.m;
      target.fillStyle = s.fillStyle;
      target.strokeStyle = s.strokeStyle;
      target.globalAlpha = s.globalAlpha;
      proxy.shadowBlur = s.shadowBlur;
      target.shadowColor = s.shadowColor;
      target.font = s.font;
      target.textAlign = s.textAlign;
      target.lineWidth = s.lineWidth;
    },
    translate(x, y) { m.e += m.a * x; m.f += m.d * y; },
    scale(sx, sy) { m.a *= sx; m.d *= sy; },
    setTransform(a = 1, b = 0, c = 0, d = 1, e = 0, f = 0) {
      if (typeof a === 'object' && a) { m = { a: a.a ?? 1, d: a.d ?? 1, e: a.e ?? 0, f: a.f ?? 0 }; return; }
      m = { a, d, e, f };
    },
    resetTransform() { m = { a: 1, d: 1, e: 0, f: 0 }; },
    fillRect(x, y, w, h) { record('fillRect', x, y, w, h); },
    strokeRect(x, y, w, h) { record('strokeRect', x, y, w, h); },
    fill() { record('fill'); },
    stroke() { record('stroke'); },
    fillText(text, x, y) { record('fillText', x, y, 0, 0, { text: String(text) }); },
    strokeText(text, x, y) { record('strokeText', x, y, 0, 0, { text: String(text) }); },
    drawImage() { record('drawImage'); },
    createLinearGradient() { rec.gradients += 1; return gradientStub(); },
    createRadialGradient() { rec.gradients += 1; return gradientStub(); },
    createPattern() { return null; },
    measureText(text) { return { width: String(text || '').length * 7 }; },
    getImageData() { return { data: new Uint8ClampedArray(4) }; }
  });
  proxy = new Proxy(target, {
    get(t, prop, receiver) {
      if (prop in t) return Reflect.get(t, prop, receiver);
      return () => {};
    }
  });
  rec.ctx = proxy;
  return rec;
}

// ----------------------------------------------------------------------------
// Stage fixtures (real campaign data, no 2D expansion needed)
// ----------------------------------------------------------------------------
function makeStage(stageNum) {
  const sm = new StageManager();
  const waveStub = {
    spawnQueue: [],
    generateWaveQueue() {},
    spawnZombie() {},
    update() {},
    queueWaveRecipe() {}
  };
  extendCampaignFor3D(sm, waveStub);
  sm.loadStage(stageNum);
  sm.stageTime = 1.5;
  sm.crowdedRender = false;
  sm.qualityTier2D = 0;
  return sm;
}

function drawSiftBackground(sm, rec, groundY = 0) {
  rec.ctx.save();
  const handled = drawExpandedStageBackground2D(sm, rec.ctx, groundY, null);
  rec.ctx.restore();
  return handled;
}

function opsBetween(rec, from, to = rec.ops.length) {
  return rec.ops.slice(from, to);
}

function covers(op, x, y) {
  const x0 = Math.min(op.wx, op.wx + op.ww);
  const x1 = Math.max(op.wx, op.wx + op.ww);
  const y0 = Math.min(op.wy, op.wy + op.wh);
  const y1 = Math.max(op.wy, op.wy + op.wh);
  return x >= x0 && x <= x1 && y >= y0 && y <= y1;
}

/** Last opaque hex fillRect drawn before `beforeIndex` that covers (x, y). */
function backdropAt(ops, beforeIndex, x, y) {
  for (let i = beforeIndex - 1; i >= 0; i--) {
    const op = ops[i];
    if (op.op !== 'fillRect' || !isHex(op.fillStyle) || op.globalAlpha !== 1) continue;
    if (covers(op, x, y)) return op.fillStyle;
  }
  return null;
}

function poolGeometry(h, groundY = 0) {
  const width = h.width || 136;
  const ix = h.x - width * 0.5;
  const baseY = h.y || groundY;
  return { width, ix, baseY };
}

/**
 * Thin posts (<= 6 px wide) at a pool edge, drawn after the pool's liquid body, that rise
 * above the old rim top (baseY - 8) and reach down to the ground line.
 */
function findEdgePosts(ops, edgeX, baseY, afterIndex = -1) {
  return ops.filter((op) => op.op === 'fillRect' &&
    op.index > afterIndex &&
    Math.abs(op.ww) <= 6 &&
    op.wx <= edgeX + 2 && op.wx + op.ww >= edgeX - 2 &&
    op.wy < baseY - 8 &&
    op.wy + op.wh >= baseY);
}

function findPoolBody(ops, ix, width, bodyFill) {
  return ops.find((op) => op.op === 'fillRect' && op.fillStyle === bodyFill &&
    Math.abs(op.wx - ix) < 0.5 && Math.abs(op.ww - width) < 0.5);
}

// ----------------------------------------------------------------------------
// 1. Ichor cues survive quality tier 1 and crowded scenes
// ----------------------------------------------------------------------------
test('Sift 2D: at quality tier 1 with 8+ enemies every Ichor pool still draws blur-free edge posts and a meniscus that stand out from the turf', () => {
  const sm = makeStage(27);
  assert.equal(sm.theme, 'the_sift');
  assert.equal(sm.lavaHazards.length, 2);
  sm.crowdedRender = true;          // what stageManager.draw sets with 8+ enemies
  sm.qualityTier2D = 1;             // what the 2D governor writes at tier 1
  const rec = createRecordingCtx();
  clampShadowBlur(rec.ctx);         // what tier 1 does to the real canvas
  assert.equal(drawSiftBackground(sm, rec), true);
  const ops = rec.ops;

  for (const h of sm.lavaHazards) {
    const { width, ix, baseY } = poolGeometry(h);
    const body = findPoolBody(ops, ix, width, '#d946ef');
    assert.ok(body, `pool at x ${h.x} must draw its Ichor body`);
    for (const edgeX of [ix - 2, ix + width + 2]) {
      const posts = findEdgePosts(ops, edgeX, baseY, body.index);
      assert.ok(posts.length > 0, `pool at x ${h.x} needs an edge post at x ${edgeX} rising above the ground line`);
      const dark = posts.find((op) => isHex(op.fillStyle) && contrast(op.fillStyle, TURF) >= 3 && op.shadowBlur === 0);
      assert.ok(dark, `edge post at x ${edgeX} must contrast >= 3:1 with the ${TURF} turf without blur`);
      // Above the old rim the post must read against whatever is behind it (hill, bone or sky):
      // sample its top and its middle; the visible draw there must be >= 3:1 vs the backdrop.
      const postTop = Math.min(...posts.map((op) => op.wy));
      const firstPost = Math.min(...posts.map((op) => op.index));
      let best = 0;
      let detail = '';
      for (const sampleY of [postTop + 1, baseY - 10]) {
        const visible = ops.filter((op) => op.op === 'fillRect' && isHex(op.fillStyle) && op.globalAlpha === 1 &&
          covers(op, edgeX, sampleY)).pop();
        assert.ok(visible && Math.abs(visible.ww) <= 6, `at y ${sampleY} the edge post itself must be on top`);
        const behind = backdropAt(ops, firstPost, edgeX, sampleY);
        assert.ok(behind, 'something must be drawn behind the edge post');
        const c = contrast(visible.fillStyle, behind);
        detail += ` ${visible.fillStyle}/${behind}=${c.toFixed(2)}`;
        best = Math.max(best, c);
      }
      assert.ok(best >= 3, `edge post at x ${edgeX} must stand out >= 3:1 above the ground line (${detail.trim()})`);
    }

    const meniscus = ops.find((op) => op.op === 'fillRect' &&
      op.wh > 0 && op.wh <= 3 &&
      Math.abs(op.wx - ix) <= 1 && Math.abs(op.ww - width) <= 2 &&
      op.wy >= baseY - 8 && op.wy <= baseY &&
      isHex(op.fillStyle));
    assert.ok(meniscus, `pool at x ${h.x} must draw a thin meniscus line across its top`);
    assert.equal(meniscus.shadowBlur, 0);
    assert.ok(
      contrast(meniscus.fillStyle, TURF) >= 2.5,
      `meniscus ${meniscus.fillStyle} must contrast >= 2.5:1 with the turf (got ${contrast(meniscus.fillStyle, TURF).toFixed(2)})`
    );
  }
  assert.ok(ops.every((op) => op.shadowBlur === 0), 'nothing may blur at quality tier 1');
});

test('Sift 2D: the hazard proximity cue (hazard.cue) brightens the vapour column without allocating colours', () => {
  const sm = makeStage(27);
  const columnAlpha = (cue) => {
    sm.lavaHazards[0].cue = cue;
    const rec = createRecordingCtx();
    drawSiftBackground(sm, rec);
    const h = sm.lavaHazards[0];
    const { width, ix, baseY } = poolGeometry(h);
    const top = baseY + (getHazardBurnTopY(h) - (h.y || 0));
    const col = rec.ops.find((op) => op.op === 'fillRect' && Math.abs(op.wx - ix) < 0.5 && Math.abs(op.ww - width) < 0.5 &&
      Math.abs(op.wy - top) < 0.5 && op.wh > 2 && !Number.isNaN(rgbaAlpha(op.fillStyle)));
    assert.ok(col, 'column must be drawn');
    return { alpha: rgbaAlpha(col.fillStyle), style: col.fillStyle };
  };
  sm.stageTime = 1.5;
  const idle = columnAlpha(0);
  const near = columnAlpha(1);
  assert.ok(near.alpha > idle.alpha + 0.08, `cue 1 must raise the column alpha (${idle.alpha} -> ${near.alpha})`);
  sm.lavaHazards[0].cue = 0;
});

// ----------------------------------------------------------------------------
// 2. The vapour column shows the real burn band
// ----------------------------------------------------------------------------
test('Sift 2D: each pool draws a translucent vapour column spanning exactly the burn band (Stage 7 and Stage 18 lava too)', () => {
  const cases = [
    { stage: 27, draw: (sm, rec) => drawSiftBackground(sm, rec), liquidOffset: -5 },
    { stage: 7, draw: (sm, rec) => drawMinecraftLavaFeatures2D(sm, rec.ctx, 0), liquidOffset: -4 },
    { stage: 18, draw: (sm, rec) => drawSiftBackground(sm, rec), liquidOffset: -6 }
  ];
  for (const c of cases) {
    const sm = makeStage(c.stage);
    assert.ok(sm.lavaHazards.length > 0, `stage ${c.stage} must have hazard pools`);
    const rec = createRecordingCtx();
    c.draw(sm, rec);
    for (const h of sm.lavaHazards) {
      const { width, ix, baseY } = poolGeometry(h);
      const burnTop = baseY + (getHazardBurnTopY(h) - (h.y || 0));
      const liquidTop = baseY + c.liquidOffset;
      const col = rec.ops.find((op) => op.op === 'fillRect' &&
        Math.abs(op.wx - ix) < 0.5 && Math.abs(op.ww - width) < 0.5 &&
        Math.abs(op.wy - burnTop) < 0.5 && Math.abs(op.wy + op.wh - liquidTop) < 0.5);
      assert.ok(col, `stage ${c.stage}: pool at x ${h.x} needs a column from the burn top ${burnTop} to the liquid ${liquidTop}`);
      const a = rgbaAlpha(col.fillStyle);
      assert.ok(a > 0.05 && a < 0.5, `stage ${c.stage}: the column must be translucent (alpha ${a})`);
      assert.equal(col.shadowBlur, 0);
      // The drawn band is the physical one: feet at the column top burn, 1 px higher do not.
      assert.equal(isInHazardFootprint({ x: h.x, y: getHazardBurnTopY(h), z: 0 }, h), true);
      assert.equal(isInHazardFootprint({ x: h.x, y: getHazardBurnTopY(h) - 1, z: 0 }, h), false);
    }
  }
});

// ----------------------------------------------------------------------------
// 3. Glow: one blurred draw per pool at tier 0, on the body only
// ----------------------------------------------------------------------------
test('Sift 2D: at quality tier 0 each pool blurs exactly one draw (its body), and Stage 7 lava does the same', () => {
  const blurred = (rec) => rec.ops.filter((op) => op.shadowBlur > 0 &&
    (op.op === 'fillRect' || op.op === 'fill' || op.op === 'stroke' || op.op === 'strokeRect' || op.op === 'fillText'));

  const sift = makeStage(27);
  // Tier 0 glow does not flicker with the enemy count: calm and crowded frames blur the same
  for (const crowded of [false, true]) {
    sift.crowdedRender = crowded;
    const rec = createRecordingCtx();
    drawSiftBackground(sift, rec);
    const siftBlur = blurred(rec);
    assert.equal(siftBlur.length, sift.lavaHazards.length, `Sift (crowded ${crowded}): ${siftBlur.length} blurred draws, want 1 per pool`);
    assert.ok(siftBlur.every((op) => op.fillStyle === '#d946ef'), 'only the Ichor body may glow');
  }
  sift.crowdedRender = false;

  const nether = makeStage(7);
  const rec7 = createRecordingCtx();
  drawMinecraftLavaFeatures2D(nether, rec7.ctx, 0);
  const lavaBlur = blurred(rec7);
  assert.equal(lavaBlur.length, nether.lavaHazards.length, `Stage 7: ${lavaBlur.length} blurred draws, want 1 per pool`);
  assert.ok(lavaBlur.every((op) => op.fillStyle === '#ea580c'), 'only the magma body may glow');

  // From quality tier 1 nothing blurs, even before clampShadowBlur is applied to the canvas
  nether.qualityTier2D = 1;
  const rec7t1 = createRecordingCtx();
  drawMinecraftLavaFeatures2D(nether, rec7t1.ctx, 0);
  assert.equal(blurred(rec7t1).length, 0, 'Stage 7 lava must not blur at tier 1');
});

// ----------------------------------------------------------------------------
// 4. No gradient allocation after the first frame
// ----------------------------------------------------------------------------
test('Sift 2D: background and platforms create no gradients after the first frame, even as minY changes', () => {
  const sm = makeStage(27);
  const rec = createRecordingCtx();
  const baseMinY = sm.bounds.minY;
  const minYs = [baseMinY, baseMinY + 60, baseMinY - 90];
  const perFrame = [];
  for (let f = 0; f < minYs.length; f++) {
    sm.bounds.minY = minYs[f];
    sm.stageTime = 2 + f / 60;
    const before = rec.gradients;
    drawSiftBackground(sm, rec);
    drawCustomStagePlatforms2D(sm, rec.ctx, sm.getAllSolidPlatforms());
    perFrame.push(rec.gradients - before);
  }
  sm.bounds.minY = baseMinY;
  assert.ok(perFrame[0] >= 1, 'the first frame builds the cached gradients');
  assert.deepEqual(perFrame.slice(1), [0, 0], `frames 2-3 must reuse cached gradients (got ${perFrame})`);

  // The sky still spans minY..groundY through the unit-space transform
  const sky = rec.ops.filter((op) => op.op === 'fillRect' && typeof op.fillStyle === 'object' && op.wh > 300);
  assert.ok(sky.some((op) => Math.abs(op.wy - (baseMinY - 90)) < 0.5 && Math.abs(op.wy + op.wh) < 0.5), 'sky gradient must cover minY..groundY');

  // A different canvas context gets its own gradients
  const rec2 = createRecordingCtx();
  drawSiftBackground(sm, rec2);
  assert.ok(rec2.gradients >= 1, 'a new context rebuilds its gradients once');
});

test('Sift 2D: the Sift draw block holds no per-frame literals, template strings or gradient builds', () => {
  const src = readFileSync(join(ROOT, '2d/arenas2d.js'), 'utf8');
  const start = src.indexOf("if (theme === 'the_sift') {");
  assert.ok(start > 0);
  const end = src.indexOf("if (theme === '", start + 10);
  const block = src.slice(start, end);
  assert.doesNotMatch(block, /const \w+ = \[\s*\{/, 'no array-of-object literals per frame');
  assert.doesNotMatch(block, /for \(const \w+ of/, 'no for...of iterators per frame');
  assert.doesNotMatch(block, /createLinearGradient|createRadialGradient/, 'gradients are cached outside the frame');
  assert.doesNotMatch(block, /`/, 'no template strings per frame');
  assert.ok((block.match(/ctx\.font =/g) || []).length <= 2, 'font is set at most twice per frame');
});

// ----------------------------------------------------------------------------
// 5. Tides cycle: label, sky tint, Ichor rate
// ----------------------------------------------------------------------------
function tintRects(rec, sm) {
  const { minX, maxX, minY } = sm.bounds;
  return rec.ops.filter((op) => op.op === 'fillRect' && isHex(op.fillStyle) && op.globalAlpha < 1 &&
    Math.abs(op.wx - minX) < 0.5 && Math.abs(op.ww - (maxX - minX)) < 0.5 &&
    Math.abs(op.wy - minY) < 0.5 && Math.abs(op.wh - (0 - minY)) < 0.5);
}

test('Sift 2D: the Tides header and sky tint follow the cycle (Flow at 0 s, Thrive at 23 s, Endure at 45 s)', () => {
  const sm = makeStage(27);
  const frame = (time) => {
    sm.stageTime = time;
    const rec = createRecordingCtx();
    drawSiftBackground(sm, rec);
    const header = rec.ops.find((op) => op.op === 'fillText' && op.text.includes('DIMENSION://THE_SIFT'));
    assert.ok(header, `header must be painted at ${time}s`);
    return { rec, header: header.text, tints: tintRects(rec, sm) };
  };
  const flow = frame(0);
  const thrive = frame(23);
  const endure = frame(45);
  assert.match(flow.header, /TIDES: FLOW/);
  assert.match(thrive.header, /TIDES: THRIVE/);
  assert.match(endure.header, /TIDES: ENDURE/);
  assert.equal(flow.header, `DIMENSION://THE_SIFT — SINGER'S MEADOW · ${SIFT_TIDES[0].label} · WATCH GLOWING ICHOR POOLS`);

  assert.equal(flow.tints.length, 0, 'Flow is the base look: no tint');
  assert.equal(thrive.tints.length, 1);
  assert.equal(endure.tints.length, 1);
  assert.notEqual(thrive.tints[0].fillStyle, endure.tints[0].fillStyle, 'each tide tints the sky differently');
  const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const [tr, , tb] = rgb(thrive.tints[0].fillStyle);
  assert.ok(tr > tb, 'Thrive warms the sky');
  assert.ok(luminance(endure.tints[0].fillStyle) < 0.05, 'Endure darkens the sky');

  // Mid-blend frames draw at most two tint rects, faded by globalAlpha
  for (const time of [20, 42, 64]) {
    const f = frame(time);
    assert.ok(f.tints.length <= 2, `at most 2 tint rects at ${time}s`);
    assert.ok(f.tints.every((op) => op.globalAlpha > 0 && op.globalAlpha < 0.5));
  }
  // Header switches half-way through the blend (Flow -> Thrive blend is 18..22 s)
  assert.match(frame(19).header, /TIDES: FLOW/);
  assert.match(frame(21.5).header, /TIDES: THRIVE/);

  // Endure makes the pools stand out more than Flow: brighter meniscus and denser column
  const poolCue = (rec) => {
    const h = sm.lavaHazards[0];
    const { width, ix, baseY } = poolGeometry(h);
    const top = baseY + (getHazardBurnTopY(h) - (h.y || 0));
    const men = rec.ops.find((op) => op.op === 'fillRect' && op.wh === 2 && Math.abs(op.wx - ix) < 0.5 && Math.abs(op.ww - width) < 0.5);
    const col = rec.ops.find((op) => op.op === 'fillRect' && Math.abs(op.wx - ix) < 0.5 && Math.abs(op.wy - top) < 0.5 && op.wh > 2);
    return { men: men.fillStyle, colAlpha: rgbaAlpha(col.fillStyle) };
  };
  const flowCue = poolCue(flow.rec);
  const endureCue = poolCue(endure.rec);
  assert.ok(luminance(endureCue.men) > luminance(flowCue.men), 'Endure brightens the meniscus');
  assert.ok(endureCue.colAlpha > flowCue.colAlpha, 'Endure deepens the vapour column');
});

test('Sift 2D: Ichor band speed follows the tide ichorPulse and never jumps when the tide changes', () => {
  const sm = makeStage(27);
  const bandX = (time) => {
    sm.stageTime = time;
    const rec = createRecordingCtx();
    drawSiftBackground(sm, rec);
    const h = sm.lavaHazards[0];
    const { ix } = poolGeometry(h);
    const band = rec.ops.find((op) => op.op === 'fillRect' && op.fillStyle === '#fb923c' && op.ww === 44 && op.wh === 6 &&
      op.wx >= ix - 20 && op.wx <= ix + 50);
    assert.ok(band, 'coral Ichor band must be drawn');
    return band.wx;
  };
  const travel = (t0, t1) => {
    let prev = bandX(t0);
    let total = 0;
    let maxStep = 0;
    const steps = Math.round((t1 - t0) * 60);
    for (let i = 1; i <= steps; i++) {
      const x = bandX(t0 + i / 60);
      total += Math.abs(x - prev);
      maxStep = Math.max(maxStep, Math.abs(x - prev));
      prev = x;
    }
    return { total, maxStep };
  };
  const flow = travel(2, 6);
  const endure = travel(46, 50);
  assert.ok(endure.total > flow.total * 1.25, `Endure (ichorPulse 6) must swirl faster than Flow (4): ${endure.total.toFixed(1)} vs ${flow.total.toFixed(1)}`);
  // Through the Flow -> Thrive -> (rate change) blend the motion stays continuous
  const blend = travel(17, 23);
  assert.ok(blend.maxStep < 3, `no phase jump across a tide change (max step ${blend.maxStep.toFixed(2)} px)`);
});

// ----------------------------------------------------------------------------
// 6. Quality thinning keyed on the governor tier, not the enemy count
// ----------------------------------------------------------------------------
test('Sift 2D: quality tier 1+ thins decoration (aurora, spores, note glyphs, rift bands) and tier 0 is unchanged by crowding', () => {
  const sm = makeStage(27);
  const count = (tier, crowded) => {
    sm.qualityTier2D = tier;
    sm.crowdedRender = crowded;
    const rec = createRecordingCtx();
    drawSiftBackground(sm, rec);
    const ops = rec.ops;
    return {
      total: ops.filter((op) => op.op === 'fillRect' || op.op === 'fill' || op.op === 'fillText' || op.op === 'strokeRect').length,
      fills: ops.filter((op) => op.op === 'fill').length,
      glyphs: ops.filter((op) => op.op === 'fillText' && (op.text === '♪' || op.text === '♫')).length,
      spores: ops.filter((op) => op.op === 'fillRect' && op.ww === 5 && op.wh === 5).length,
      bands: ops.filter((op) => op.op === 'fillRect' && op.fillStyle === 'rgba(255, 255, 255, 0.22)').length
    };
  };
  const t0 = count(0, false);
  const t0Crowded = count(0, true);
  const t1 = count(1, false);
  const t2 = count(2, true);
  assert.deepEqual(t0Crowded, t0, 'tier 0 must draw the same decoration whatever the enemy count (no flicker)');
  assert.equal(t0.glyphs, 4);
  assert.equal(t0.spores, 14);
  assert.equal(t0.bands, 5);
  assert.equal(t1.glyphs, 0, 'no note glyphs from tier 1');
  assert.equal(t1.spores, 0, 'no spores from tier 1');
  assert.equal(t1.bands, 2, 'two rift bands from tier 1');
  assert.equal(t0.fills - t1.fills, 2, 'aurora 3 -> 1 ribbons from tier 1');
  assert.ok(t1.total <= t0.total - 20, `tier 1 must draw clearly fewer calls (${t1.total} vs ${t0.total})`);
  assert.ok(t2.total <= t1.total);
});

// ----------------------------------------------------------------------------
// 7. Platforms read as platforms
// ----------------------------------------------------------------------------
test('Sift 2D: no background hill crest or canopy sits within 10 px of a real platform top, and platforms carry a light landing edge', () => {
  const sm = makeStage(27);
  const rec = createRecordingCtx();
  drawSiftBackground(sm, rec);
  const turfPalette = new Set(['#ec4899', '#fb923c', '#fdba74', '#f472b6', '#f9a8d4']);
  const crests = rec.ops.filter((op) => op.op === 'fillRect' && turfPalette.has(op.fillStyle) &&
    op.ww >= 40 && op.wy + op.wh < -1);
  assert.ok(crests.length >= 8, 'hill crests and canopies must be drawn');

  const targets = [];
  for (const p of sm.platforms) {
    targets.push({ name: p.title, top: p.y - p.height, x0: p.x - p.width / 2, x1: p.x + p.width / 2 });
  }
  for (const p of sm.movingPlatforms) {
    if (p.axis === 'x') {
      targets.push({ name: p.title, top: p.y - p.height, x0: p.minX - p.width / 2, x1: p.maxX + p.width / 2 });
    }
  }
  assert.equal(targets.length, 4);
  for (const tg of targets) {
    for (const c of crests) {
      const cx0 = Math.min(c.wx, c.wx + c.ww);
      const cx1 = Math.max(c.wx, c.wx + c.ww);
      if (cx1 <= tg.x0 || cx0 >= tg.x1) continue;
      const cy0 = c.wy;
      const cy1 = c.wy + c.wh;
      const clash = cy1 > tg.top - 10 && cy0 < tg.top + 10;
      assert.ok(!clash, `${c.fillStyle} crest y ${cy0}..${cy1} x ${cx0}..${cx1} sits within 10 px of ${tg.name} top ${tg.top}`);
    }
  }

  // Real platforms: 2 px light top highlight on the static ledges; the ferry stands apart from the white trunks
  const prec = createRecordingCtx();
  drawCustomStagePlatforms2D(sm, prec.ctx, sm.getAllSolidPlatforms());
  for (const p of sm.platforms) {
    const topY = p.y - p.height;
    const hi = prec.ops.find((op) => op.op === 'fillRect' && op.wh === 2 && Math.abs(op.wy - (topY + 1)) < 0.5 &&
      Math.abs(op.ww - (p.width - 2)) < 0.5);
    assert.ok(hi, `${p.title} must draw a 2 px top highlight`);
    assert.equal(hi.fillStyle, SIFT_LEDGE_HIGHLIGHT_2D);
    assert.ok(contrast(hi.fillStyle, TURF) >= 3, 'the highlight must stand out from the pink cap and crests');
  }
  const ferry = sm.movingPlatforms[0];
  const body = prec.ops.find((op) => op.op === 'fillRect' && Math.abs(op.wx - (ferry.x - ferry.width / 2)) < 0.5 &&
    Math.abs(op.ww - ferry.width) < 0.5 && Math.abs(op.wh - ferry.height) < 0.5);
  const frame = prec.ops.find((op) => op.op === 'strokeRect' && Math.abs(op.ww - ferry.width) < 0.5 && Math.abs(op.wh - ferry.height) < 0.5);
  assert.equal(body?.fillStyle, SIFT_FERRY_BODY_2D);
  assert.notEqual(body.fillStyle, TRUNK, 'the ferry must not share the trunk colour');
  assert.equal(frame?.strokeStyle, SIFT_FERRY_FRAME_2D);
  assert.ok(contrast(frame.strokeStyle, TRUNK) >= 3, 'the ferry frame must separate it from the white trunks');
});

// ----------------------------------------------------------------------------
// 8. The portal note blocks are all visible
// ----------------------------------------------------------------------------
test('Sift 2D: no portal note block or its glyph is hidden behind a pre-placed Sanctum block', () => {
  const blockRects = THE_SIFT_SANCTUM_BLOCKS.map((b) => ({ x0: b.x - 34, x1: b.x + 34, y0: b.y - 68, y1: b.y }));
  const overlaps = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  assert.equal(SIFT_NOTE_BLOCK_XS_2D.length, 4);
  for (const nx of SIFT_NOTE_BLOCK_XS_2D) {
    const note = { x0: nx - 16, x1: nx + 16, y0: -34, y1: 0 };
    const glyph = { x0: nx - 8, x1: nx + 8, y0: -96, y1: -52 };
    for (const r of blockRects) {
      assert.ok(!overlaps(note, r), `note block at x ${nx} is hidden by a Sanctum block`);
      assert.ok(!overlaps(glyph, r), `note glyph at x ${nx} is hidden by a Sanctum block`);
    }
  }
  // The background actually draws them where the constant says
  const sm = makeStage(27);
  const rec = createRecordingCtx();
  drawSiftBackground(sm, rec);
  const drawn = rec.ops.filter((op) => op.op === 'fillRect' && op.fillStyle === '#5b21b6' && op.ww === 32 && op.wh === 34);
  assert.deepEqual(drawn.map((op) => op.wx + 16), [...SIFT_NOTE_BLOCK_XS_2D]);
});

// ----------------------------------------------------------------------------
// 9. depth2d: stage buffers are baked once per stage without a per-frame key string
// ----------------------------------------------------------------------------
test('Sift 2D: depth planes bake once per stage (no per-frame key) and rebake when the stage changes', () => {
  let bakes = 0;
  const depth = new Depth2DRenderer({
    createCanvas: (w, h) => ({ width: w, height: h, getContext: () => { bakes += 1; return createRecordingCtx().ctx; } })
  });
  const stage = { currentStage: 27, theme: 'the_sift', isTrophyRoom: false, bounds: { minX: -1100, maxX: 1100, minY: -700 } };
  const live = createRecordingCtx();
  for (let f = 0; f < 3; f++) depth.drawBackgroundDepthPlanes(live.ctx, stage, { x: f * 10, y: -140 }, 0, false);
  assert.equal(bakes, 2, 'far + mid planes bake once');
  stage.currentStage = 28;
  stage.theme = 'video_studio';
  depth.drawBackgroundDepthPlanes(live.ctx, stage, { x: 0, y: -140 }, 0, false);
  assert.equal(bakes, 4, 'a new stage rebakes both planes');
  depth.invalidate();
  depth.drawBackgroundDepthPlanes(live.ctx, stage, { x: 0, y: -140 }, 0, false);
  assert.equal(bakes, 6, 'invalidate forces a rebake');

  // The haze veil gradient is cached per ctx/theme/groundY/minY: steady frames build none
  const hazeCtx = createRecordingCtx();
  depth.drawBackgroundDepthPlanes(hazeCtx.ctx, stage, { x: 0, y: -140 }, 0, false);
  const afterFirst = hazeCtx.gradients;
  for (let f = 0; f < 3; f++) depth.drawBackgroundDepthPlanes(hazeCtx.ctx, stage, { x: f * 25, y: -140 }, 0, false);
  assert.equal(hazeCtx.gradients, afterFirst, 'steady frames reuse the haze gradient');
  stage.bounds.minY = -380;   // a stage with the same theme but a lower sky top must not reuse it
  depth.drawBackgroundDepthPlanes(hazeCtx.ctx, stage, { x: 0, y: -140 }, 0, false);
  assert.equal(hazeCtx.gradients, afterFirst + 1, 'a different sky top rebuilds the haze gradient once');

  // Contact shadows still land on the nearest surface below each fighter
  const shadowCtx = createRecordingCtx();
  let ellipses = 0;
  shadowCtx.ctx.ellipse = () => { ellipses += 1; };
  depth.drawEntityContactShadows(shadowCtx.ctx, { x: 0, y: 0 }, [{ x: 40, y: 0 }], [{ x: -40, y: 0 }, { x: 60, y: 0, isDead: true }], [], 0, false);
  assert.equal(ellipses, 3);

  // Source guard: neither per-frame path builds a key string or a closure
  const src = readFileSync(join(ROOT, '2d/depth2d.js'), 'utf8');
  const body = (name) => {
    const start = src.indexOf(`\n  ${name}(`);
    assert.ok(start > 0, `${name} must exist`);
    return src.slice(start, src.indexOf('\n  }\n', start));
  };
  assert.doesNotMatch(body('ensureStageBuffers'), /`/, 'no per-frame stage key template string');
  assert.doesNotMatch(body('drawEntityContactShadows'), /=>/, 'no per-frame shadow closure');
});

// ----------------------------------------------------------------------------
// 10. Full 2D frame: governor tier 1 + 8 enemies through game.render()
// ----------------------------------------------------------------------------
test('Sift 2D: a full 2D frame at governor tier 1 with 8 enemies keeps the Ichor cues and draws no blur', async () => {
  const { install2DExpansion } = await import('../2d/expansion2d.js?v=14.6');
  input.resetHeldInputs();
  waves.stopWave();
  waves.zombies.length = 0;
  waves.spawnQueue.length = 0;
  projectiles.reset();
  particles.reset();

  const rec = createRecordingCtx();
  const game = Object.create(Game.prototype);
  game.canvas = { width: 1280, height: 720, clientWidth: 1280, clientHeight: 720 };
  game.ctx = rec.ctx;
  game.state = 'TITLE';
  game.groundY = 0;
  game.camera = new Camera(game.canvas);
  game.stageManager = new StageManager();
  game.player = new Player(game.stageManager.entranceDoor.x + 30, game.groundY);
  game.hudSyncTimer = 0;
  game.lastStaticRender = 1;
  game.hudCache = {};
  game.reportedErrors = new Set();
  game.reportedLayerErrors = new Set();
  game.hostileTargets = [];
  game.missionStripTimer = 0;
  game.missionStripGrace = 0;
  game.weaponPickup = null;
  game.stageCheckpoint = null;
  game.hideAllModals = () => {};
  game.showModal = () => {};
  game.syncContinueButton = () => {};
  const controller = install2DExpansion(game);
  controller.jumpToStage(27, { freshStart: true, creative: false });
  assert.equal(game.stageManager.theme, 'the_sift');

  waves.spawnQueue.length = 0;
  waves.zombies.length = 0;
  for (let i = 0; i < 8; i++) waves.zombies.push(new Zombie(-260 + i * 70, 0, 'walker', 1));
  game.quality2D.setTier(1);

  const origRenderLayer = game.renderLayer.bind(game);
  game.renderLayer = (name, draw) => {
    rec.layer = name;
    rec.markWorldBase();   // layers draw in world space after camera.apply
    try {
      return origRenderLayer(name, draw);
    } finally {
      rec.layer = null;
    }
  };
  rec.ops.length = 0;
  game.render();
  assert.equal(game.reportedLayerErrors.size, 0, 'the Sift frame must render without layer errors');
  assert.equal(game.stageManager.crowdedRender, true);
  assert.equal(game.stageManager.qualityTier2D, 1, 'the edition must publish the governor tier to the stage');

  const bg = rec.ops.filter((op) => op.layer === 'background');
  assert.ok(bg.length > 50);
  assert.ok(bg.every((op) => op.shadowBlur === 0), 'no blur at tier 1');
  for (const h of game.stageManager.lavaHazards) {
    const { width, ix, baseY } = poolGeometry(h);
    for (const edgeX of [ix - 2, ix + width + 2]) {
      assert.ok(
        findEdgePosts(bg, edgeX, baseY).some((op) => isHex(op.fillStyle) && contrast(op.fillStyle, TURF) >= 3),
        `full frame: pool at x ${h.x} must keep its edge post at x ${edgeX}`
      );
    }
  }
  assert.equal(bg.filter((op) => op.op === 'fillText' && (op.text === '♪' || op.text === '♫')).length, 0, 'tier 1 drops the note glyphs');

  waves.zombies.length = 0;
  game.quality2D.setTier(0);
});
