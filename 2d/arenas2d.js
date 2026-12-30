// ============================================================================
// Stick vs Zombies — 2D Expanded Arenas, Floating Islands, Lava Hazards,
// 30-Block Voxel Builder Renderer & Boss Telegraph Overlays
// ============================================================================

import {
  ISLAND_FLOOR_BOUNDS,
  getHazardBurnTopY,
  isOpenEdgeTheme
} from '../3d/js/physics3d.js?v=11.3';
import { getSiftTide, mixTideValue, SIFT_TIDES } from '../3d/js/stage_toy_fx.js?v=2.7';
import { laserWarmup } from '../3d/js/hazard_ai.js?v=3.1';
import { PLACE_CRATERS, drawPlacePlatform2D, drawPlaceRoom2D, isPlace } from './places2d.js?v=1.2';
import { PLACE_PALETTES, bursts, drawLooseFile, isLooseFile, isPlaceTile, paintPlaceTile } from '../3d/js/place_tiles.js?v=1.1';
import { HUM_BACKDROP, drawAppPlatform2D, drawAppStage2D } from './apps2d.js?v=1.4';
import { strokeTelegraph, telegraphPalette } from '../3d/js/telegraph_palette.js?v=1.1';

export const CREATIVE_BLOCK_TYPES_2D = Object.freeze([
  'button_box',
  'ink_stone',
  'gold_bars',
  'firework_box',
  'present',
  'doodle_lawn',
  'pebble_wall',
  'vault_drawers',
  'ice_cube',
  'singing_ice',
  'sand_brick',
  'sun_brick',
  'clay_tile',
  'window_pile',
  'blank_canvas',
  'sift_grass',
  'sift_wood',
  'siftite_ore',
  'crate',
  'drawing_desk',
  'book_spine',
  'cardboard',
  'rocket_corp_wall',
  'star_quilt',
  'slate_tiles',
  'garden_turf',
  'garden_beam',
  'clock_heart',
  'sketch_block',
  'lava'
]);

const BLOCK_PALETTES = PLACE_PALETTES;

export function getBlockPalette2D(texKey) {
  return BLOCK_PALETTES[texKey] || BLOCK_PALETTES.ink_stone;
}

const BLOCK_SPRITES_2D = new Map();
const BLOCK_SPRITE_SIZE = 128;

/** Paints one block into a square: every block is a drawing now (block_tiles.js). */
export function paintBlock2D(ctx, texKey, x = 0, y = 0, size = 64) {
  paintPlaceTile(ctx, isPlaceTile(texKey) ? texKey : 'ink_stone', x, y, size);
}

export function getCreativeBlockSprite2D(texKey, createCanvas = null) {
  const validKey = BLOCK_PALETTES[texKey] ? texKey : 'ink_stone';
  if (!createCanvas && BLOCK_SPRITES_2D.has(validKey)) return BLOCK_SPRITES_2D.get(validKey);
  let canvas = null;
  if (createCanvas) canvas = createCanvas(BLOCK_SPRITE_SIZE, BLOCK_SPRITE_SIZE);
  else if (globalThis.document?.createElement) {
    canvas = document.createElement('canvas');
    canvas.width = canvas.height = BLOCK_SPRITE_SIZE;
  }
  const sctx = canvas?.getContext?.('2d');
  if (!sctx) return null;
  paintBlock2D(sctx, validKey, 0, 0, BLOCK_SPRITE_SIZE);
  if (!createCanvas) BLOCK_SPRITES_2D.set(validKey, canvas);
  return canvas;
}

export function drawCreativeBlockSingle2D(ctx, block, stageTime = 0) {
  const w = block.width || 68;
  const h = block.height || 68;
  const x = Math.round(block.x - w * 0.5);
  const y = Math.round(block.y - h);
  const rawKey = block.texKey || (block.type === 'ink_stone' ? 'ink_stone' : 'sketch_block');
  const key = BLOCK_PALETTES[rawKey] ? rawKey : 'ink_stone';
  const pal = getBlockPalette2D(key);

  ctx.save();

  // The fuse burns: a white blink
  const fuseFlash = bursts(key) && block.fuseTimer !== undefined && Math.floor(block.fuseTimer * 10) % 2 === 0;
  if (fuseFlash) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.restore();
    return;
  }

  if (isLooseFile(key)) {
    ctx.translate(x, y);
    ctx.scale(w / 64, h / 64);
    drawLooseFile(ctx, key);
    ctx.restore();
    return;
  }

  // An outline of 2 px round the drawing
  ctx.fillStyle = pal.border;
  ctx.fillRect(x, y, w, h);

  const innerX = x + 2;
  const innerY = y + 2;
  const innerW = Math.max(16, w - 4);
  const innerH = Math.max(16, h - 4);

  const sprite = getCreativeBlockSprite2D(key);
  if (sprite) {
    const prevSmooth = ctx.imageSmoothingEnabled;
    if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sprite, innerX, innerY, innerW, innerH);
    if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = prevSmooth;
  } else {
    paintBlock2D(ctx, key, innerX, innerY, Math.min(innerW, innerH));
  }

  // Lightweight live pixel-grid pulse accents on emissive blocks (scaled for both 68px & 60px blocks)
  const sx = innerW / 64;
  const sy = innerH / 64;
  if (key === 'clock_heart') {
    const pulse = 0.22 + (Math.sin(stageTime * 5.5) * 0.5 + 0.5) * 0.35;
    ctx.fillStyle = `rgba(254, 240, 138, ${pulse})`;
    ctx.fillRect(innerX + 22 * sx, innerY + 26 * sy, 20 * sx, 14 * sy);
  } else if (key === 'star_quilt') {
    const pulse = 0.16 + (Math.sin(stageTime * 4.2 + block.x * 0.03) * 0.5 + 0.5) * 0.32;
    ctx.fillStyle = `rgba(165, 243, 252, ${pulse})`;
    ctx.fillRect(innerX + 9 * sx, innerY + 9 * sy, 14 * sx, 14 * sy);
  } else if (key === 'lava') {
    const pulse = 0.18 + (Math.sin(stageTime * 4.8 + block.x * 0.04) * 0.5 + 0.5) * 0.28;
    ctx.fillStyle = `rgba(254, 240, 138, ${pulse})`;
    ctx.fillRect(innerX + 16 * sx, innerY + 8 * sy, 12 * sx, 8 * sy);
    ctx.fillRect(innerX + 36 * sx, innerY + 44 * sy, 16 * sx, 8 * sy);
  } else if (key === 'button_box') {
    const blink = Math.floor(stageTime * 3.5) % 4;
    const ledOffsets = [[20, 20], [36, 20], [20, 36], [36, 36]];
    const [lx, ly] = ledOffsets[blink];
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(innerX + lx * sx, innerY + ly * sy, 8 * sx, 8 * sy);
  }

  ctx.restore();
}

export function drawCreativeBlocks2D(ctx, blocks, stageTime = 0) {
  if (!Array.isArray(blocks) || blocks.length === 0) return;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b && !b.broken) drawCreativeBlockSingle2D(ctx, b, stageTime);
  }
}

export function drawSketchBlocksVoxel2D(ctx, sketchBlocks, stageTime = 0) {
  if (!Array.isArray(sketchBlocks) || sketchBlocks.length === 0) return;
  for (let i = 0; i < sketchBlocks.length; i++) {
    const b = sketchBlocks[i];
    if (!b) continue;
    const w = b.width || 60;
    const h = b.height || 60;
    const left = Math.round(b.x - w * 0.5);
    const top = Math.round(b.y - h);
    const perimeter = (w + h) * 2;
    const age = b.maxLife !== undefined ? b.maxLife - b.life : 25;
    const drawIn = Math.min(1, age / 0.25);
    const eraseOut = Math.min(1, Math.max(0, b.life ?? 25) / 0.3);
    const reveal = Math.min(drawIn, eraseOut);

    if (reveal >= 1) {
      drawCreativeBlockSingle2D(ctx, b, stageTime);
    } else {
      ctx.save();
      ctx.globalAlpha = Math.max(0.25, reveal);
      drawCreativeBlockSingle2D(ctx, b, stageTime);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.setLineDash?.([perimeter]);
      ctx.lineDashOffset = perimeter * (1 - reveal);
      ctx.strokeRect(left, top, w, h);
      ctx.setLineDash?.([]);
      ctx.lineDashOffset = 0;
      ctx.restore();
    }

    if (b.hp !== undefined && b.maxHp && b.hp < b.maxHp) {
      ctx.save();
      ctx.fillStyle = '#ff3344';
      ctx.fillRect(b.x - 20, top - 10, 40, 4);
      ctx.fillStyle = '#44ee44';
      ctx.fillRect(b.x - 20, top - 10, 40 * (b.hp / b.maxHp), 4);
      ctx.restore();
    }
  }
}

// ----------------------------------------------------------------------------
// Floating Island Underside & Cliff Helper
// ----------------------------------------------------------------------------
export function drawFloatingIslandBody2D(ctx, groundY, topFill, bodyFill, trimStroke, stageTime = 0) {
  const halfX = ISLAND_FLOOR_BOUNDS.halfX; // 980
  ctx.save();

  // Tapered craggy floating island cliff mass below groundY
  ctx.fillStyle = bodyFill;
  ctx.beginPath();
  ctx.moveTo(-halfX, groundY);
  ctx.lineTo(halfX, groundY);
  ctx.lineTo(halfX - 48, groundY + 75);
  ctx.lineTo(halfX - 190, groundY + 150);
  ctx.lineTo(420, groundY + 215);
  ctx.lineTo(140, groundY + 250);
  ctx.lineTo(0, groundY + 285);
  ctx.lineTo(-160, groundY + 245);
  ctx.lineTo(-450, groundY + 210);
  ctx.lineTo(-halfX + 180, groundY + 145);
  ctx.lineTo(-halfX + 45, groundY + 72);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = trimStroke;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Top turf / stone cap strip spanning [-980, +980]
  ctx.fillStyle = topFill;
  ctx.fillRect(-halfX, groundY - 4, halfX * 2, 22);
  ctx.strokeStyle = trimStroke;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-halfX, groundY);
  ctx.lineTo(halfX, groundY);
  ctx.stroke();

  // Subtle void-drop edge beacons at x = -980 and x = +980 (constant colour + globalAlpha,
  // so the pulse builds no colour string per frame)
  const pulse = 0.45 + Math.sin(stageTime * 5) * 0.25;
  ctx.globalAlpha *= pulse;
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-halfX - 4, groundY - 22, 8, 22);
  ctx.fillRect(halfX - 4, groundY - 22, 8, 22);

  ctx.restore();
}

// ----------------------------------------------------------------------------
// Floor hazard pool cues (Stage 7 / Stage 18 lava, Stage 27 Ichor)
// ----------------------------------------------------------------------------
// None of these use shadowBlur, so they survive every quality tier and crowded
// scenes: a translucent vapour column over the real burn band (from
// getHazardBurnTopY down to the liquid), a faint heat line at that ceiling, a
// bright 2 px meniscus on the liquid top, and near-black edge posts with bright
// caps that rise to the burn ceiling. hazard.cue (0..1, written by the edition
// every frame: 1 = a fighter is at the pool edge) pulses the column and caps.
// Every colour is a precomputed string, so drawing allocates nothing.
export const HAZARD_CUE_LEVELS_2D = 8;
const HAZARD_POST_MIN_RISE = 14;
const EMPTY_HAZARDS_2D = Object.freeze([]);

function buildHazardColumnRamp(r, g, b, alphaLow, alphaHigh) {
  const out = [];
  for (let i = 0; i < HAZARD_CUE_LEVELS_2D; i++) {
    const a = alphaLow + (alphaHigh - alphaLow) * (i / (HAZARD_CUE_LEVELS_2D - 1));
    out.push(`rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`);
  }
  return Object.freeze(out);
}

export const HAZARD_POOL_STYLES_2D = Object.freeze({
  ichor: Object.freeze({
    defaultWidth: 136,
    column: buildHazardColumnRamp(217, 70, 239, 0.14, 0.42),
    ceiling: 'rgba(254, 243, 199, 0.55)',
    meniscus: '#fef3c7',
    meniscusBright: '#ffffff',
    post: '#0b0710',
    caps: Object.freeze(['#2dd4bf', '#5eead4', '#99f6e4', '#f0fdfa'])
  }),
  lava: Object.freeze({
    defaultWidth: 160,
    column: buildHazardColumnRamp(249, 115, 22, 0.12, 0.4),
    ceiling: 'rgba(253, 224, 71, 0.55)',
    meniscus: '#fde047',
    meniscusBright: '#fef9c3',
    post: '#0c0a09',
    caps: Object.freeze(['#f59e0b', '#fbbf24', '#fde047', '#fef9c3'])
  })
});

/**
 * Blur-free warning cues for one floor hazard pool.
 * @param {number} baseY  drawn pool surface line (hazard.y, or groundY when hazard.y is 0)
 * @param {number} liquidTopY  y of the drawn liquid's top edge
 * @param {number} boost  0..1 extra intensity (the Sift's Endure tide raises it)
 */
export function drawHazardPoolCues2D(ctx, hazard, baseY, liquidTopY, style, t = 0, boost = 0) {
  const w = hazard.width || style.defaultWidth;
  const ix = hazard.x - w * 0.5;
  const burnTop = baseY + (getHazardBurnTopY(hazard) - (hazard.y || 0));
  const cue = hazard.cue > 0 ? Math.min(1, hazard.cue) : 0;
  const pulse = cue > 0 ? cue * (0.62 + 0.38 * Math.sin(t * 8)) : 0;
  const intensity = Math.max(0, Math.min(1, boost + pulse));

  // Vapour column = the real burn band, plus a heat line at its ceiling
  if (liquidTopY > burnTop) {
    ctx.fillStyle = style.column[Math.round(intensity * (HAZARD_CUE_LEVELS_2D - 1))];
    ctx.fillRect(ix, burnTop, w, liquidTopY - burnTop);
    ctx.fillStyle = style.ceiling;
    ctx.fillRect(ix, burnTop, w, 1);
  }

  // Bright meniscus on the liquid top
  ctx.fillStyle = boost >= 0.3 ? style.meniscusBright : style.meniscus;
  ctx.fillRect(ix, liquidTopY, w, 2);

  // Near-black edge posts at both pool edges, rising above the ground line to the burn ceiling
  const postTop = Math.min(burnTop, baseY - HAZARD_POST_MIN_RISE);
  const postH = baseY + 2 - postTop;
  ctx.fillStyle = style.post;
  ctx.fillRect(ix - 4, postTop, 4, postH);
  ctx.fillRect(ix + w, postTop, 4, postH);
  const caps = style.caps;
  ctx.fillStyle = caps[Math.round(intensity * (caps.length - 1))];
  ctx.fillRect(ix - 4, postTop, 4, 3);
  ctx.fillRect(ix + w, postTop, 4, 3);
}

// ----------------------------------------------------------------------------
// Stage 7 (Lava Core): Lava Sea & Glowing Lava Hazard Pools
// ----------------------------------------------------------------------------
export function drawLavaCoreFeatures2D(stageManager, ctx, groundY) {
  const t = stageManager.stageTime || 0;
  const halfX = ISLAND_FLOOR_BOUNDS.halfX;
  const seaMinX = stageManager.bounds.minX - 1600;
  const seaMaxX = stageManager.bounds.maxX + 1600;

  ctx.save();

  // 1. Deep Bubbling Lava Sea below the basalt bridge Island
  const lavaTop = groundY + 135;
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(seaMinX, lavaTop, seaMaxX - seaMinX, 900);
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(seaMinX, lavaTop, seaMaxX - seaMinX, 42);

  ctx.fillStyle = '#facc15';
  for (let i = -18; i <= 18; i++) {
    const wx = i * 145 + Math.sin(t * 2.2 + i) * 24;
    const wy = lavaTop + 6 + Math.cos(t * 3.4 + i * 1.7) * 4;
    ctx.fillRect(wx - 42, wy, 84, 7);
  }

  // Open lava sea channels immediately outside the island cliffs (|x| > 980)
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(seaMinX, groundY + 18, (-halfX) - seaMinX, lavaTop - groundY);
  ctx.fillRect(halfX, groundY + 18, seaMaxX - halfX, lavaTop - groundY);

  // basalt bridge Bridge Island (-980..+980)
  drawFloatingIslandBody2D(ctx, groundY, '#581c28', '#2b1019', '#fb923c', t);

  // 2. Floor Lava Hazard Pools (x = -360, x = +360)
  const hazards = stageManager.lavaHazards || EMPTY_HAZARDS_2D;
  // Glow follows the governor tier only (not the enemy count), so it never flickers
  const glowOn = !((stageManager.qualityTier2D || 0) >= 1);
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    if (!h) continue;
    const width = h.width || 160;
    const hw = width * 0.5;
    const lx = h.x - hw;
    const baseY = h.y || groundY;
    const ly = baseY - 6;

    // Ink-stone basin lip
    ctx.fillStyle = '#18181b';
    ctx.fillRect(lx - 6, ly - 2, width + 12, 22);

    // Molten magma fill (the only blurred draw per pool, tier 0 only)
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = glowOn ? 16 : 0;
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(lx, ly + 2, width, 14);
    ctx.shadowBlur = 0;

    // Bright convection veins
    const shift = Math.sin(t * 5 + i * 2) * 14;
    ctx.fillStyle = '#fde047';
    ctx.fillRect(lx + 16 + shift, ly + 4, 38, 6);
    ctx.fillRect(lx + width - 58 - shift * 0.7, ly + 6, 34, 5);

    // Burn-band column, meniscus and edge posts (blur-free, every tier)
    drawHazardPoolCues2D(ctx, h, baseY, ly + 2, HAZARD_POOL_STYLES_2D.lava, t, 0);

    // Rising magma bubble
    const pop = (t * 2.4 + i * 0.5) % 1;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(h.x + Math.sin(t * 3 + i) * 28, ly + 4 - pop * 18, 4 * (1 - pop * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ----------------------------------------------------------------------------
// The Sift (Stage 27) background tables & caches. Module-level and frozen so the
// draw path allocates nothing per frame; y values are groundY-relative.
// ----------------------------------------------------------------------------
// Hill crests (top 22 px of each hill) are kept clear of every real platform top
// (side ledges at groundY-187, ferry at groundY-175, centre at groundY-304) by more
// than 10 px, so the crests never read as the ledges you can land on.
export const SIFT_MEADOW_HILLS_2D = Object.freeze([
  Object.freeze({ x: -1060, w: 460, h: 165, coral: false }),
  Object.freeze({ x: -640, w: 380, h: 150, coral: true }),
  Object.freeze({ x: 260, w: 390, h: 150, coral: false }),
  Object.freeze({ x: 610, w: 470, h: 170, coral: true })
]);
// baseOff: how far above groundY the trunk stands (0 = on the floor, else on a hill top)
export const SIFT_TREES_2D = Object.freeze([
  Object.freeze({ x: -860, baseOff: 165, h: 160, coral: false }),
  Object.freeze({ x: -470, baseOff: 150, h: 185, coral: true }),
  Object.freeze({ x: -290, baseOff: 0, h: 225, coral: false }),
  Object.freeze({ x: 295, baseOff: 0, h: 220, coral: true }),
  Object.freeze({ x: 470, baseOff: 150, h: 175, coral: false }),
  Object.freeze({ x: 845, baseOff: 170, h: 165, coral: true })
]);
const SIFT_SPIRES_2D = Object.freeze([
  Object.freeze({ x: -720, h: 118, col: '#2dd4bf' }),
  Object.freeze({ x: 740, h: 126, col: '#f472b6' })
]);
// Portal note blocks (32x34 on the floor). The fourth sits right of the pre-placed Sanctum
// block stack (x 136..340) instead of behind it.
export const SIFT_NOTE_BLOCK_XS_2D = Object.freeze([-166, -118, 118, 372]);

// Tides (Flow -> Thrive -> Endure, from stage_toy_fx): a tint over the sky only.
// Flow is the base look (no tint); Thrive warms the sky; Endure darkens it so the
// Ichor pools stand out (their meniscus and column also brighten).
const SIFT_TIDE_SKY_TINTS_2D = Object.freeze({
  flow: null,
  thrive: Object.freeze({ color: '#fb7185', alpha: 0.2 }),
  endure: Object.freeze({ color: '#0b1030', alpha: 0.42 })
});
const SIFT_HEADER_PREFIX_2D = 'DIMENSION://THE_SIFT — SINGER\'S MEADOW · ';
const SIFT_HEADER_SUFFIX_2D = ' · WATCH GLOWING ICHOR POOLS';
const SIFT_HEADERS_2D = Object.freeze(SIFT_TIDES.map((tide) => SIFT_HEADER_PREFIX_2D + tide.label + SIFT_HEADER_SUFFIX_2D));
const SIFT_FLOW_ICHOR_PULSE = (SIFT_TIDES.find((tide) => tide.id === 'flow') || SIFT_TIDES[0]).ichorPulse || 4;

// Ichor band/bubble phase advances at the tide's ichorPulse rate. It accumulates from the
// stageTime delta, so a tide change alters the speed without a visible jump.
const SIFT_ICHOR_ANIM_2D = { lastTime: NaN, phase: 0 };
function advanceSiftIchorPhase2D(stageTime, pulseRate) {
  const anim = SIFT_ICHOR_ANIM_2D;
  let dt = stageTime - anim.lastTime;
  if (!(dt > 0 && dt <= 0.25)) dt = 0;   // first frame, pause, restart or a long hitch: hold
  const rate = Number.isFinite(pulseRate) && pulseRate > 0 ? pulseRate / SIFT_FLOW_ICHOR_PULSE : 1;
  anim.phase += dt * rate;   // never wrapped: any wrap would itself be a visible phase jump
  anim.lastTime = stageTime;
  return anim.phase;
}

// Constant vertical backdrop gradients, cached per canvas context and span: the
// arena themes used to rebuild one (or two) every frame. Each stop table is a frozen
// [offset, colour, ...] list and doubles as the cache key, so a hit allocates nothing.
const VGRAD_CACHE_2D = new Map();
function cachedVGradient2D(ctx, stops, y0, y1, fallback = stops[1]) {
  let entry = VGRAD_CACHE_2D.get(stops);
  if (entry && entry.ctx === ctx && entry.y0 === y0 && entry.y1 === y1) return entry.grad;
  if (typeof ctx.createLinearGradient !== 'function') return fallback;
  const grad = ctx.createLinearGradient(0, y0, 0, y1);
  if (!grad || typeof grad.addColorStop !== 'function') return fallback;
  for (let i = 0; i < stops.length; i += 2) grad.addColorStop(stops[i], stops[i + 1]);
  if (!entry) {
    entry = { ctx, y0, y1, grad };
    VGRAD_CACHE_2D.set(stops, entry);
  } else {
    entry.ctx = ctx;
    entry.y0 = y0;
    entry.y1 = y1;
    entry.grad = grad;
  }
  return grad;
}
const VGRAD_ICE_CAVES_WALL = Object.freeze([0, '#041224', 0.45, '#0b2b4a', 1, '#164e63']);
const VGRAD_PYRAMID_WALL = Object.freeze([0, '#1c1006', 0.5, '#3e230d', 1, '#6b3e18']);
const VGRAD_ROCKET_CORP_DUSK = Object.freeze([0, '#090d1e', 0.38, '#1e1b4b', 0.74, '#4c1d95', 1, '#c2410c']);
const VGRAD_DARK_CORE_SKY = Object.freeze([0, '#082f49', 0.32, '#0284c7', 0.72, '#38bdf8', 1, '#bae6fd']);
const VGRAD_DARK_CORE_LAKE = Object.freeze([0, '#0284c7', 0.28, '#0ea5e9', 0.55, '#0369a1', 1, '#082f49']);

// Sky and portal-rift gradients, built once per canvas context in unit space (0..1)
// and drawn through a translate/scale, so a changing minY or groundY never rebuilds them.
const SIFT_GRADIENTS_2D = { ctx: null, sky: null, rift: null };
function getSiftGradients2D(ctx) {
  const cache = SIFT_GRADIENTS_2D;
  if (cache.ctx === ctx && cache.sky && cache.rift) return cache;
  const sky = ctx.createLinearGradient(0, 0, 0, 1);
  sky.addColorStop(0, '#041f27');
  sky.addColorStop(0.42, '#0d4f5c');
  sky.addColorStop(0.76, '#14777d');
  sky.addColorStop(1, '#2e2139');
  const rift = ctx.createLinearGradient(0, 0, 0, 1);
  rift.addColorStop(0, 'rgba(45, 212, 191, 0.72)');
  rift.addColorStop(0.5, 'rgba(244, 114, 182, 0.56)');
  rift.addColorStop(1, 'rgba(20, 184, 166, 0.78)');
  cache.ctx = ctx;
  cache.sky = sky;
  cache.rift = rift;
  return cache;
}

function paintSiftTideTint2D(ctx, tideDef, weight, x, y, w, h) {
  if (!tideDef || !(weight > 0.001)) return;
  const tint = SIFT_TIDE_SKY_TINTS_2D[tideDef.id];
  if (tint === null) return;
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = (Number.isFinite(prevAlpha) ? prevAlpha : 1) * weight * (tint ? tint.alpha : 0.14);
  ctx.fillStyle = tint ? tint.color : tideDef.tint;
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = prevAlpha;
}

// Full-backdrop void fill shared by every bespoke theme (module function + per-call rect,
// so no closure is created per frame).
const FULL_VOID_RECT_2D = { ctx: null, x: 0, y: 0, w: 0, h: 0 };
function paintFullVoid(color) {
  const r = FULL_VOID_RECT_2D;
  r.ctx.fillStyle = color;
  r.ctx.fillRect(r.x, r.y, r.w, r.h);
}

// ----------------------------------------------------------------------------
// Bespoke 2D Stage Themes (Stages 18, 19, 20, 21, 22 + 11-Boss Trophy Room)
// ----------------------------------------------------------------------------
export function drawExpandedStageBackground2D(stageManager, ctx, groundY, onSkyPainted = null) {
  const theme = stageManager.theme;
  const minX = stageManager.bounds.minX;
  const maxX = stageManager.bounds.maxX;
  const minY = stageManager.bounds.minY;
  const t = stageManager.stageTime || 0;
  const backdropMinX = minX - 1600;
  const backdropMaxX = maxX + 1600;
  const backdropMinY = minY - 1000;
  const backdropMaxY = groundY + 1100;

  FULL_VOID_RECT_2D.ctx = ctx;
  FULL_VOID_RECT_2D.x = backdropMinX;
  FULL_VOID_RECT_2D.y = backdropMinY;
  FULL_VOID_RECT_2D.w = backdropMaxX - backdropMinX;
  FULL_VOID_RECT_2D.h = backdropMaxY - backdropMinY;

  if (theme === 'ice_caves') {
    ctx.save();
    paintFullVoid('#04101f');

    // 1. Subterranean Glacial Cavern Gradient Backdrop
    const caveGrad = cachedVGradient2D(ctx, VGRAD_ICE_CAVES_WALL, minY, groundY);
    ctx.fillStyle = caveGrad;
    ctx.fillRect(minX, minY, maxX - minX, groundY - minY);
    onSkyPainted?.();

    // 2. Jagged Cavern Ceiling Rock & Hanging Crystalline Ice Stalactites
    ctx.fillStyle = '#0c233c';
    ctx.fillRect(minX, minY, maxX - minX, 72);
    const stalactites = [
      [-920, 74, 155], [-740, 56, 128], [-540, 82, 178], [-320, 62, 134],
      [-120, 76, 152], [120, 78, 158], [330, 64, 138], [550, 86, 182],
      [750, 58, 132], [930, 72, 160]
    ];
    for (let i = 0; i < stalactites.length; i++) {
      const [sx, sw, sh] = stalactites[i];
      ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(sx - sw * 0.5, minY + 62);
      ctx.lineTo(sx + sw * 0.5, minY + 62);
      ctx.lineTo(sx, minY + 62 + sh);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.beginPath();
      ctx.moveTo(sx - sw * 0.18, minY + 62);
      ctx.lineTo(sx + sw * 0.06, minY + 62);
      ctx.lineTo(sx, minY + 62 + sh * 0.85);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Vaulted Packed-Ice Columns Flanking the Glacial Cavern
    for (const px of [-820, -450, 450, 820]) {
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(px - 28, minY + 64, 56, groundY - (minY + 64));
      ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
      ctx.fillRect(px - 22, minY + 64, 16, groundY - (minY + 64));
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(px - 34, groundY - 24, 68, 24);
    }

    // 4. Centerpiece: Frozen Icefall & Pulsing Giant Blue Ice Crystal Spire
    const glow = 0.25 + Math.sin(t * 3.4) * 0.1;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.fillRect(-135, minY + 68, 270, groundY - (minY + 68));
    for (const fx of [-102, -48, 48, 102]) {
      ctx.fillStyle = fx % 96 === 0 ? '#7dd3fc' : '#38bdf8';
      ctx.fillRect(fx - 18, minY + 72, 36, groundY - (minY + 72));
      ctx.fillStyle = 'rgba(240, 249, 255, 0.45)';
      ctx.fillRect(fx - 10, minY + 72, 8, groundY - (minY + 72));
    }
    ctx.fillStyle = `rgba(56, 189, 248, ${glow})`;
    ctx.beginPath();
    ctx.arc(0, groundY - 150, 128, 0, Math.PI * 2);
    ctx.fill();
    // Main crystalline Blue Ice spire
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.moveTo(-48, groundY);
    ctx.lineTo(0, groundY - 236);
    ctx.lineTo(48, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(-22, groundY);
    ctx.lineTo(0, groundY - 224);
    ctx.lineTo(12, groundY);
    ctx.closePath();
    ctx.fill();
    // Side crystal shards
    for (const [cx, cw, ch] of [[-82, 30, 118], [82, 30, 118], [-640, 44, 146], [640, 44, 146]]) {
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(cx - cw * 0.5, groundY);
      ctx.lineTo(cx, groundY - ch);
      ctx.lineTo(cx + cw * 0.5, groundY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.moveTo(cx - cw * 0.18, groundY);
      ctx.lineTo(cx, groundY - ch * 0.9);
      ctx.lineTo(cx + cw * 0.08, groundY);
      ctx.closePath();
      ctx.fill();
    }

    // 5. Snowdrift Banks & Drifting Cavern Snowflakes
    ctx.fillStyle = '#e0f2fe';
    for (const [dx, dw, dh] of [[-700, 180, 24], [-210, 140, 18], [210, 140, 18], [700, 180, 24]]) {
      ctx.fillRect(dx - dw * 0.5, groundY - dh, dw, dh);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(dx - dw * 0.42, groundY - dh - 8, dw * 0.84, 10);
      ctx.fillStyle = '#e0f2fe';
    }
    ctx.fillStyle = 'rgba(240, 249, 255, 0.78)';
    for (let f = 0; f < 22; f++) {
      const fx = minX + 40 + ((f * 131 + Math.sin(t * 1.3 + f) * 28) % (maxX - minX - 80));
      const fy = minY + 80 + (((f * 97) + t * (42 + (f % 4) * 12)) % (groundY - minY - 96));
      ctx.fillRect(fx, fy, 4, 4);
    }

    // 6. Glossy Packed-Ice & Blue-Ice Sub-floor
    ctx.fillStyle = '#071b33';
    ctx.fillRect(minX - 400, groundY + 14, maxX - minX + 800, 400);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(minX, groundY, maxX - minX, 24);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(minX, groundY, maxX - minX, 6);
    ctx.fillStyle = 'rgba(240, 249, 255, 0.45)';
    for (let gx = minX + 32; gx < maxX - 32; gx += 120) {
      ctx.fillRect(gx, groundY + 7, 56, 4);
    }

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(minX, minY);
    ctx.lineTo(minX, groundY);
    ctx.moveTo(maxX, minY);
    ctx.lineTo(maxX, groundY);
    ctx.stroke();

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('BIOME://ICE_CAVES — SUBTERRANEAN PACKED & BLUE ICE CAVERN', minX + 60, minY + 58);
    ctx.restore();
    return true;
  }

  if (theme === 'desert_pyramid') {
    ctx.save();
    paintFullVoid('#180d04');

    // 1. Warm Torchlit sand-brick Desert Pyramid Interior Backdrop
    const pyrGrad = cachedVGradient2D(ctx, VGRAD_PYRAMID_WALL, minY, groundY);
    ctx.fillStyle = pyrGrad;
    ctx.fillRect(minX, minY, maxX - minX, groundY - minY);
    onSkyPainted?.();

    // sand-brick masonry courses across interior backdrop
    ctx.strokeStyle = 'rgba(28, 16, 6, 0.42)';
    ctx.lineWidth = 2;
    for (let y = minY + 48; y < groundY; y += 44) {
      ctx.beginPath();
      ctx.moveTo(minX, y);
      ctx.lineTo(maxX, y);
      ctx.stroke();
      const offset = (((y - minY) / 44) & 1) === 0 ? 0 : 48;
      for (let x = minX + offset; x < maxX; x += 96) {
        ctx.beginPath();
        ctx.moveTo(x, y - 44);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }

    // 2. Sloped Stepped Inner Pyramid sand-brick Walls converging inward toward central apex skylight
    for (let step = 0; step < 5; step++) {
      const sh = 112;
      const sy = groundY - (step + 1) * sh;
      const sw = 190 + step * 92;
      ctx.fillStyle = step % 2 === 0 ? '#a87d44' : '#946c36';
      ctx.fillRect(minX, sy, sw, sh);
      ctx.fillRect(maxX - sw, sy, sw, sh);
      ctx.fillStyle = '#c25925';
      ctx.fillRect(minX, sy, sw, 10);
      ctx.fillRect(maxX - sw, sy, sw, 10);
    }

    // 3. Golden Volumetric Desert Sunbeams Pouring Down Through Pyramid Apex Skylight
    const beamAlpha = 0.14 + Math.sin(t * 2.1) * 0.035;
    ctx.fillStyle = `rgba(253, 224, 71, ${beamAlpha})`;
    ctx.beginPath();
    ctx.moveTo(-110, minY);
    ctx.lineTo(110, minY);
    ctx.lineTo(310, groundY);
    ctx.lineTo(-310, groundY);
    ctx.closePath();
    ctx.fill();

    // 4. Monumental sun-brick Pillars with clay tile Bands & Flickering Wall Torches
    for (const px of [-470, -245, 245, 470]) {
      ctx.fillStyle = '#c8a466';
      ctx.fillRect(px - 26, minY + 95, 52, groundY - (minY + 95));
      ctx.fillStyle = '#b95826';
      ctx.fillRect(px - 28, groundY - 124, 56, 26);
      ctx.fillStyle = '#ebd5a3';
      ctx.fillRect(px - 32, minY + 95, 64, 24);
      const flicker = 0.65 + Math.sin(t * 9.5 + px) * 0.2;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(px - 4, groundY - 188, 8, 26);
      ctx.fillStyle = `rgba(251, 146, 60, ${flicker * 0.3})`;
      ctx.beginPath();
      ctx.arc(px, groundY - 196, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(px - 5, groundY - 200, 10, 12);
    }

    // 5. Left Alcove: Desert Pyramid Treasure Vault (Gold Blocks & Ornate Chest)
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.fillRect(-750, groundY - 64, 92, 64);
    ctx.strokeRect(-750, groundY - 64, 92, 64);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-712, groundY - 40, 16, 16);
    for (const [gx, gy] of [[-635, groundY - 48], [-585, groundY - 48], [-610, groundY - 96]]) {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(gx, gy, 46, 46);
      ctx.strokeStyle = '#fef08a';
      ctx.strokeRect(gx, gy, 46, 46);
    }

    // 6. Right Alcove: Gilded Pharaoh Sarcophagus & Braziers
    ctx.fillStyle = '#b89052';
    ctx.fillRect(560, groundY - 54, 178, 54);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(574, groundY - 64, 150, 14);
    ctx.fillStyle = '#b95826';
    ctx.fillRect(520, groundY - 46, 32, 46);
    ctx.fillRect(746, groundY - 46, 32, 46);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(528, groundY - 64, 16, 18);
    ctx.fillRect(754, groundY - 64, 16, 18);

    // 7. Centerpiece: Carved Desert Temple clay and blue tile Mosaic & Shrine
    ctx.fillStyle = '#c8a466';
    ctx.strokeStyle = '#f5e6bf';
    ctx.lineWidth = 3;
    ctx.fillRect(-130, groundY - 210, 260, 210);
    ctx.strokeRect(-130, groundY - 210, 260, 210);
    // Iconic clay tile cross & central blue tile seal!
    ctx.fillStyle = '#b95826';
    ctx.fillRect(-108, groundY - 122, 216, 44);
    ctx.fillRect(-22, groundY - 196, 44, 196);
    ctx.fillStyle = '#3b528c';
    ctx.fillRect(-34, groundY - 134, 68, 68);
    ctx.strokeStyle = '#93c5fd';
    ctx.strokeRect(-34, groundY - 134, 68, 68);
    // Carved sand_brick face above mosaic
    ctx.fillStyle = '#7c5a28';
    ctx.fillRect(-28, groundY - 186, 14, 14);
    ctx.fillRect(14, groundY - 186, 14, 14);
    ctx.fillRect(-14, groundY - 172, 28, 12);

    // 8. sand-brick Combat Floor with Inlaid clay and blue tile Center Seal
    ctx.fillStyle = '#241407';
    ctx.fillRect(minX - 400, groundY + 14, maxX - minX + 800, 400);
    ctx.fillStyle = '#d6b676';
    ctx.fillRect(minX, groundY, maxX - minX, 24);
    ctx.fillStyle = '#f5e6bf';
    ctx.fillRect(minX, groundY, maxX - minX, 5);
    ctx.fillStyle = '#b95826';
    ctx.fillRect(-136, groundY, 272, 16);
    ctx.fillStyle = '#3b528c';
    ctx.fillRect(-38, groundY, 76, 16);

    ctx.strokeStyle = '#b95826';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(minX, minY);
    ctx.lineTo(minX, groundY);
    ctx.moveTo(maxX, minY);
    ctx.lineTo(maxX, groundY);
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('DUNGEON://DESERT_PYRAMID_INTERIOR — SAND-BRICK VAULT, FIREWORKS INSIDE', minX + 60, minY + 58);
    ctx.restore();
    return true;
  }

  if (theme === 'the_sift') {
    ctx.save();
    paintFullVoid('#06262d');
    // Quality tier (0..2, written by the edition each frame) thins decoration from tier 1:
    // aurora 3 -> 1, spores 14 -> 0, note glyphs 4 -> 0, rift bands 5 -> 2, static vines.
    const thinDecor = (stageManager.qualityTier2D || 0) >= 1;
    const tideState = getSiftTide(t);
    const tideBlend = tideState.blend;
    const tideNow = tideState.tide;
    const tideNext = tideState.nextTide;
    const headerIndex = tideBlend < 0.5 ? tideState.index : tideState.next;
    const ichorPhase = advanceSiftIchorPhase2D(t, mixTideValue(tideState, 'ichorPulse'));
    const ichorGlow = mixTideValue(tideState, 'ichorGlow');
    // 0 at Flow (today's look) .. 0.4 at Endure: brighter meniscus & vapour column
    const ichorBoost = Number.isFinite(ichorGlow) ? Math.max(0, Math.min(1, (ichorGlow - 0.85) / 0.3)) * 0.4 : 0;
    const grads = getSiftGradients2D(ctx);

    // 1. Surreal Teal-Turquoise Tides Sky Gradient (Infrared Afterlife Atmosphere)
    ctx.save();
    ctx.translate(0, minY);
    ctx.scale(1, groundY - minY);
    ctx.fillStyle = grads.sky;
    ctx.fillRect(minX, 0, maxX - minX, 1);
    ctx.restore();
    onSkyPainted?.();
    // Tide tint over the sky only: current tide at (1 - blend), next tide at blend
    paintSiftTideTint2D(ctx, tideNow, 1 - tideBlend, minX, minY, maxX - minX, groundY - minY);
    paintSiftTideTint2D(ctx, tideNext, tideBlend, minX, minY, maxX - minX, groundY - minY);

    // Shimmering Pastel Tides Aurora Ribbons across the Teal Sky
    const auroraCount = thinDecor ? 1 : 3;
    for (let a = 0; a < auroraCount; a++) {
      const ay = minY + 95 + a * 68;
      ctx.fillStyle = a === 0
        ? 'rgba(45, 212, 191, 0.16)'
        : (a === 1 ? 'rgba(244, 114, 182, 0.14)' : 'rgba(251, 146, 60, 0.12)');
      ctx.beginPath();
      ctx.moveTo(minX, ay);
      for (let ax = minX; ax <= maxX; ax += 160) {
        const wave = Math.sin(t * 1.1 + ax * 0.004 + a * 1.7) * 26;
        ctx.lineTo(ax, ay + wave);
      }
      ctx.lineTo(maxX, ay + 42);
      ctx.lineTo(minX, ay + 42);
      ctx.closePath();
      ctx.fill();
    }

    // Surreal Twin Tides Celestial Orb (Pastel Coral & Seafoam Halo)
    const orbX = 560;
    const orbY = minY + 118;
    ctx.fillStyle = 'rgba(45, 212, 191, 0.22)';
    ctx.beginPath();
    ctx.arc(orbX, orbY, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(244, 114, 182, 0.34)';
    ctx.beginPath();
    ctx.arc(orbX, orbY, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(orbX - 28, orbY - 28, 56, 56);
    ctx.fillStyle = '#f9a8d4';
    ctx.fillRect(orbX - 18, orbY - 18, 36, 36);

    // 2. Rolling Singer's Meadow Voxel Hills (Pink & Coral-Orange Grass over Dark Siftslate)
    for (let hi = 0; hi < SIFT_MEADOW_HILLS_2D.length; hi++) {
      const hill = SIFT_MEADOW_HILLS_2D[hi];
      const top = groundY - hill.h;
      ctx.fillStyle = hi % 2 === 0 ? '#2e2438' : '#251c30';
      ctx.fillRect(hill.x, top, hill.w, hill.h);
      ctx.fillStyle = hill.coral ? '#fb923c' : '#ec4899';
      ctx.fillRect(hill.x, top, hill.w, 22);
      ctx.fillStyle = hill.coral ? '#fdba74' : '#f472b6';
      ctx.fillRect(hill.x, top, hill.w, 8);
      // Glowing Charoite mineral veins inside Siftslate slope
      ctx.fillStyle = 'rgba(45, 212, 191, 0.38)';
      ctx.fillRect(hill.x + 36, top + 58, 52, 6);
      ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
      ctx.fillRect(hill.x + hill.w - 110, top + 96, 62, 6);
    }

    // 3. Towering Iconic White-Barked Sift Trees with Pink & Coral Blossom Canopies + Hanging Lantern Vines
    for (let ti = 0; ti < SIFT_TREES_2D.length; ti++) {
      const tr = SIFT_TREES_2D[ti];
      const baseY = groundY - tr.baseOff;
      // Pale white Sift tree trunk
      ctx.fillStyle = '#e8edf5';
      ctx.fillRect(tr.x - 16, baseY - tr.h, 32, tr.h);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(tr.x + 4, baseY - tr.h, 12, tr.h);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(tr.x - 12, baseY - tr.h * 0.6, 14, 4);
      // Layered pastel-pink & coral-orange infrared canopy
      ctx.fillStyle = tr.coral ? '#fb923c' : '#ec4899';
      ctx.fillRect(tr.x - 76, baseY - tr.h - 46, 152, 54);
      ctx.fillStyle = tr.coral ? '#f472b6' : '#f9a8d4';
      ctx.fillRect(tr.x - 52, baseY - tr.h - 78, 104, 38);
      // Hanging glowing star_quilt-floral tendril vine (static from quality tier 1)
      const sway = thinDecor ? 0 : Math.sin(t * 2.4 + ti) * 4;
      ctx.fillStyle = ti % 2 === 0 ? '#2dd4bf' : '#f472b6';
      ctx.fillRect(tr.x + (ti % 2 === 0 ? 42 : -48) + sway, baseY - tr.h + 8, 6, 46);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(tr.x + (ti % 2 === 0 ? 40 : -50) + sway, baseY - tr.h + 52, 10, 10);
    }

    // 4. Carapace Ancient Fossil Ribcage on Right Meadow + Siftite Crystal Spires
    for (let r = 0; r < 4; r++) {
      const rx = 560 + r * 54;
      const rh = 112 + (r === 1 || r === 2 ? 32 : 0);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(rx, groundY - rh, 16, rh);
      ctx.fillRect(rx - 22, groundY - rh, 38, 14);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(rx + 10, groundY - rh + 14, 6, rh - 14);
    }
    for (let si = 0; si < SIFT_SPIRES_2D.length; si++) {
      const spire = SIFT_SPIRES_2D[si];
      ctx.fillStyle = spire.col;
      ctx.fillRect(spire.x - 14, groundY - spire.h, 28, spire.h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(spire.x - 6, groundY - spire.h + 8, 8, spire.h - 24);
    }

    // 5. Centerpiece: Ancient Sonorous Portal Arch + Pulsing Tuned Note Blocks!
    const portalW = 246;
    const portalH = 264;
    const portalTop = groundY - portalH;
    // Swirling teal & rose-magenta portal energy interior (cached unit-space gradient)
    ctx.save();
    ctx.translate(0, portalTop + 26);
    ctx.scale(1, portalH - 26);
    ctx.fillStyle = grads.rift;
    ctx.fillRect(-portalW * 0.5 + 24, 0, portalW - 48, 1);
    ctx.restore();
    // Shimmering vertical rift bands (2 of the 5 from quality tier 1)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    const bandStep = thinDecor ? 2 : 1;
    for (let b = thinDecor ? 1 : 0; b < 5; b += bandStep) {
      const bx = -72 + b * 36 + Math.sin(t * 3 + b) * 6;
      ctx.fillRect(bx, portalTop + 34, 8, portalH - 42);
    }
    // Siftslate Portal Frame
    ctx.fillStyle = '#1e2432';
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 3;
    ctx.fillRect(-portalW * 0.5, portalTop, 28, portalH);
    ctx.strokeRect(-portalW * 0.5, portalTop, 28, portalH);
    ctx.fillRect(portalW * 0.5 - 28, portalTop, 28, portalH);
    ctx.strokeRect(portalW * 0.5 - 28, portalTop, 28, portalH);
    ctx.fillRect(-portalW * 0.5 - 12, portalTop, portalW + 24, 30);
    ctx.strokeRect(-portalW * 0.5 - 12, portalTop, portalW + 24, 30);

    // 4 Tuned Note Blocks emitting floating music glyphs (glyphs skipped from quality tier 1)
    ctx.fillStyle = '#5b21b6';
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 2;
    for (let ni = 0; ni < SIFT_NOTE_BLOCK_XS_2D.length; ni++) {
      const nx = SIFT_NOTE_BLOCK_XS_2D[ni];
      ctx.fillRect(nx - 16, groundY - 34, 32, 34);
      ctx.strokeRect(nx - 16, groundY - 34, 32, 34);
    }
    if (!thinDecor) {
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      for (let ni = 0; ni < SIFT_NOTE_BLOCK_XS_2D.length; ni++) {
        const floatY = groundY - 52 - ((t * 28 + ni * 16) % 44);
        ctx.fillStyle = ni % 2 === 0 ? '#5eead4' : '#f9a8d4';
        ctx.fillText(ni % 2 === 0 ? '♪' : '♫', SIFT_NOTE_BLOCK_XS_2D[ni], floatY);
      }
    }

    // 6. Stacked Bouncing Blub Critter Tower on Left Meadow
    const blubBaseX = -650;
    for (let bt = 0; bt < 3; bt++) {
      const bSz = 36 - bt * 5;
      const bounce = Math.abs(Math.sin(t * 3.4 + bt * 0.7)) * 7;
      const by = groundY - bSz - bt * 30 - bounce;
      ctx.fillStyle = '#f9a8d4';
      ctx.strokeStyle = '#be185d';
      ctx.lineWidth = 2;
      ctx.fillRect(blubBaseX - bSz * 0.5, by, bSz, bSz * 0.85);
      ctx.strokeRect(blubBaseX - bSz * 0.5, by, bSz, bSz * 0.85);
      ctx.fillStyle = '#042f2e';
      ctx.fillRect(blubBaseX - 7, by + 9, 4, 4);
      ctx.fillRect(blubBaseX + 3, by + 9, 4, 4);
    }

    // 7. Drifting Luminous Tides Spores (none from quality tier 1)
    const sporeCount = thinDecor ? 0 : 14;
    for (let sp = 0; sp < sporeCount; sp++) {
      const sx = minX + 90 + ((sp * 167 + Math.floor(t * 26)) % (maxX - minX - 180));
      const sy = minY + 140 + ((sp * 97) % 390) + Math.sin(t * 2.2 + sp) * 14;
      ctx.fillStyle = sp % 3 === 0 ? '#5eead4' : (sp % 3 === 1 ? '#f9a8d4' : '#fdba74');
      ctx.fillRect(sx, sy, 5, 5);
    }

    // 8. Combat Ground Floor (Pink/Coral Singer's Meadow Turf over Siftslate) + Luminous Glowing Ichor Pools!
    ctx.fillStyle = '#1b1326';
    ctx.fillRect(minX - 400, groundY + 14, maxX - minX + 800, 400);
    ctx.fillStyle = '#2e2438';
    ctx.fillRect(minX, groundY, maxX - minX, 26);
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(minX, groundY, maxX - minX, 7);
    ctx.fillStyle = '#fb923c';
    for (let gx = minX + 24; gx < maxX - 40; gx += 92) {
      ctx.fillRect(gx, groundY, 34, 5);
    }

    // Glowing Ichor Pools (rendered directly from stageManager.lavaHazards!)
    const ichorHazards = stageManager.lavaHazards || EMPTY_HAZARDS_2D;
    // Glow follows the governor tier only (not the enemy count), so it never flickers
    const ichorGlowOn = !thinDecor;
    for (let hi = 0; hi < ichorHazards.length; hi++) {
      const h = ichorHazards[hi];
      if (!h) continue;
      const width = h.width || 136;
      const ix = h.x - width * 0.5;
      const baseY = h.y || groundY;
      const iy = baseY - 6;

      // Siftslate basin rim
      ctx.fillStyle = '#1a1224';
      ctx.fillRect(ix - 6, iy - 2, width + 12, 22);
      // Glowing iridescent Ichor liquid body (the only blurred draw per pool, tier 0 only)
      ctx.shadowColor = '#f472b6';
      ctx.shadowBlur = ichorGlowOn ? 16 : 0;
      ctx.fillStyle = '#d946ef';
      ctx.fillRect(ix, iy + 1, width, 15);
      ctx.shadowBlur = 0;
      // Swirling golden-coral & seafoam-teal luminescence bands (speed follows the tide)
      const shift = Math.sin(ichorPhase * 4.5 + hi * 2.1) * 14;
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(ix + 12 + shift, iy + 3, 44, 6);
      ctx.fillStyle = '#5eead4';
      ctx.fillRect(ix + width - 56 - shift * 0.7, iy + 6, 36, 5);
      // Burn-band vapour column, meniscus and edge posts (blur-free, every tier)
      drawHazardPoolCues2D(ctx, h, baseY, iy + 1, HAZARD_POOL_STYLES_2D.ichor, t, ichorBoost);
      // Rising luminous Ichor bubble
      const pop = (ichorPhase * 2.2 + hi * 0.45) % 1;
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(h.x + Math.sin(ichorPhase * 3 + hi) * 26, iy + 3 - pop * 22, 4.5 * (1 - pop * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(SIFT_HEADERS_2D[headerIndex] || SIFT_HEADERS_2D[0], minX + 60, minY + 58);
    ctx.restore();
    return true;
  }

  if (theme === 'rocket_corp_exterior') {
    ctx.save();
    paintFullVoid('#090d1c');

    // 1. AvA Season 3 Outernet Twilight / Dusk Sky Gradient
    const duskGrad = cachedVGradient2D(ctx, VGRAD_ROCKET_CORP_DUSK, minY, groundY);
    ctx.fillStyle = duskGrad;
    ctx.fillRect(minX, minY, maxX - minX, groundY - minY);
    onSkyPainted?.();

    // 2. Sweeping Perimeter Security Searchlight Cones slicing across the twilight sky
    for (const [sx, phase, col] of [[-720, 0.0, 'rgba(56, 189, 248, 0.14)'], [720, 2.1, 'rgba(255, 107, 0, 0.14)']]) {
      const sway = Math.sin(t * 1.35 + phase) * 240;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(sx - 14, groundY - 24);
      ctx.lineTo(sx + 14, groundY - 24);
      ctx.lineTo(sx * 0.25 + sway + 110, minY);
      ctx.lineTo(sx * 0.25 + sway - 110, minY);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Distant Outernet Industrial Warehouses & Highway Skyline Silhouette
    ctx.fillStyle = '#0f172a';
    for (const [bx, bw, bh] of [
      [-940, 170, 190],
      [-740, 145, 240],
      [-430, 155, 275],
      [285, 155, 265],
      [590, 150, 225],
      [770, 175, 185]
    ]) {
      ctx.fillRect(bx, groundY - bh, bw, bh);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      for (let wy = groundY - bh + 22; wy < groundY - 36; wy += 32) {
        ctx.fillRect(bx + 18, wy, 22, 10);
        ctx.fillRect(bx + bw - 42, wy, 22, 10);
      }
      ctx.fillStyle = '#0f172a';
    }

    // 4. Centerpiece Background: Towering Monolithic ROCKET CORP HQ Skyscraper!
    const towerW = 420;
    const towerTop = minY + 26;
    const towerH = groundY - towerTop;
    ctx.fillStyle = '#111827';
    ctx.strokeStyle = '#ff6b00';
    ctx.lineWidth = 3.5;
    ctx.fillRect(-towerW * 0.5, towerTop, towerW, towerH);
    ctx.strokeRect(-towerW * 0.5, towerTop, towerW, towerH);

    // Rooftop Helipad Spire & Blinking Beacon
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-130, towerTop - 18, 260, 18);
    ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ff6b00' : '#facc15';
    ctx.beginPath();
    ctx.arc(0, towerTop - 24, 6, 0, Math.PI * 2);
    ctx.fill();

    // Illuminated Glass Curtain-Wall Window Grid on Rocket Corp Tower
    for (let wy = towerTop + 145; wy < groundY - 95; wy += 28) {
      for (let wx = -176; wx <= 144; wx += 40) {
        ctx.fillStyle = ((wx + wy) % 3 === 0) ? 'rgba(56, 189, 248, 0.34)' : 'rgba(148, 163, 184, 0.18)';
        ctx.fillRect(wx, wy, 28, 14);
      }
    }

    // Giant Glowing Rocket Corp Circle-Delta Emblem & Corporate Sign high on the Tower Facade
    const logoY = towerTop + 74;
    ctx.fillStyle = 'rgba(255, 107, 0, 0.18)';
    ctx.strokeStyle = '#ff6b00';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, logoY, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, logoY - 24);
    ctx.lineTo(18, logoY + 16);
    ctx.lineTo(0, logoY + 8);
    ctx.lineTo(-18, logoY + 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ROCKET CORP', 0, logoY + 56);
    ctx.textAlign = 'left';

    // Grand Glass Lobby Entrance Doors at Base of Rocket Corp Tower
    ctx.fillStyle = '#020617';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.fillRect(-95, groundY - 78, 190, 78);
    ctx.strokeRect(-95, groundY - 78, 190, 78);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.fillRect(-88, groundY - 72, 84, 70);
    ctx.fillRect(4, groundY - 72, 84, 70);

    // 5. Left Perimeter Security Gatehouse & Striped Boom Barrier
    const gateX = -790;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.fillRect(gateX, groundY - 118, 148, 118);
    ctx.strokeRect(gateX, groundY - 118, 148, 118);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.fillRect(gateX + 16, groundY - 88, 116, 42);
    ctx.fillStyle = '#ff6b00';
    ctx.fillRect(gateX - 8, groundY - 128, 164, 12);
    // Striped Security Boom Arm
    for (let s = 0; s < 6; s++) {
      ctx.fillStyle = s % 2 === 0 ? '#facc15' : '#111827';
      ctx.fillRect(gateX + 148 + s * 22, groundY - 46, 22, 9);
    }

    // 6. Right Transport Bay: Parked Rocket Corp Armored Hover-Van (AvA 9 "Wanted")
    const vanX = 585;
    const vanHover = Math.sin(t * 3.8) * 2.5;
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.fillRect(vanX, groundY - 82 + vanHover, 188, 62);
    ctx.strokeRect(vanX, groundY - 82 + vanHover, 188, 62);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(vanX + 14, groundY - 70 + vanHover, 48, 24);
    ctx.fillStyle = '#ff6b00';
    ctx.fillRect(vanX + 76, groundY - 56 + vanHover, 94, 8);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(vanX + 22, groundY - 18 + vanHover, 44, 6);
    ctx.fillRect(vanX + 122, groundY - 18 + vanHover, 44, 6);

    // 7. Asphalt Security Plaza Roadway, Traffic Dashes & Hazard Curb
    ctx.fillStyle = '#090d16';
    ctx.fillRect(minX - 400, groundY, maxX - minX + 800, 400);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(minX, groundY, maxX - minX, 28);
    for (let x = minX; x < maxX; x += 64) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x, groundY + 12, 34, 5);
    }
    ctx.fillStyle = '#ff6b00';
    ctx.fillRect(minX, groundY, maxX - minX, 3);

    ctx.strokeStyle = '#ff6b00';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(minX, minY);
    ctx.lineTo(minX, groundY);
    ctx.moveTo(maxX, minY);
    ctx.lineTo(maxX, groundY);
    ctx.stroke();

    ctx.fillStyle = '#fb923c';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('OUTERNET://OUTSIDE_ROCKET_CORP — PERIMETER SECURITY PLAZA', minX + 60, minY + 58);
    ctx.restore();
    return true;
  }

  if (theme === 'rocket_corp') {
    ctx.save();
    paintFullVoid('#0f172a');

    // Brushed Steel Facility Panels & Structural I-Beams
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(minX, minY, maxX - minX, groundY - minY);
    onSkyPainted?.();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 2;
    for (let x = minX; x <= maxX; x += 140) {
      ctx.beginPath();
      ctx.moveTo(x, minY);
      ctx.lineTo(x, groundY);
      ctx.stroke();
    }

    // Upper VIP Observation Window + Victim's Dark-Grey Silhouette
    ctx.fillStyle = '#020617';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ctx.fillRect(-260, minY + 70, 520, 96);
    ctx.strokeRect(-260, minY + 70, 520, 96);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.fillRect(-254, minY + 76, 508, 84);
    // Victim Silhouette watching from above
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, minY + 114, 9, 0, Math.PI * 2);
    ctx.moveTo(0, minY + 123);
    ctx.lineTo(0, minY + 154);
    ctx.moveTo(-11, minY + 134);
    ctx.lineTo(11, minY + 134);
    ctx.stroke();

    // Giant Rocket Corp Orange Triangle-Delta Emblem
    ctx.strokeStyle = '#ff6b00';
    ctx.fillStyle = 'rgba(255, 107, 0, 0.14)';
    ctx.lineWidth = 5;
    for (const ex of [-440, 440]) {
      ctx.beginPath();
      ctx.moveTo(ex, minY + 92);
      ctx.lineTo(ex + 46, minY + 168);
      ctx.lineTo(ex - 46, minY + 168);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Centerpiece: "THE BOX" Darkened Glass Containment Chamber
    const boxW = 280;
    const boxH = 195;
    const boxTop = groundY - boxH;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.fillRect(-boxW * 0.5, boxTop, boxW, boxH);
    ctx.strokeRect(-boxW * 0.5, boxTop, boxW, boxH);

    // Cyan Containment Emitters on all 4 corners + Horizontal Scanline
    const scanY = boxTop + ((t * 65) % boxH);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.fillRect(-boxW * 0.5 + 4, scanY, boxW - 8, 3);
    ctx.fillStyle = '#38bdf8';
    for (const [cx, cy] of [
      [-boxW * 0.5, boxTop],
      [boxW * 0.5 - 12, boxTop],
      [-boxW * 0.5, groundY - 12],
      [boxW * 0.5 - 12, groundY - 12]
    ]) {
      ctx.fillRect(cx, cy, 12, 12);
    }

    // Cyan Stasis Tubes & Parked Hover-Bikes
    for (const tx of [-780, 780]) {
      ctx.fillStyle = 'rgba(6, 182, 212, 0.22)';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.5;
      ctx.fillRect(tx - 32, groundY - 165, 64, 165);
      ctx.strokeRect(tx - 32, groundY - 165, 64, 165);
      ctx.fillStyle = '#334155';
      ctx.fillRect(tx - 38, groundY - 175, 76, 14);
      ctx.fillRect(tx - 38, groundY - 14, 76, 14);
    }
    for (const bx of [-470, 470]) {
      const hover = Math.sin(t * 5 + bx) * 3;
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#ff6b00';
      ctx.lineWidth = 2;
      ctx.fillRect(bx - 36, groundY - 28 + hover, 72, 14);
      ctx.strokeRect(bx - 36, groundY - 28 + hover, 72, 14);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(bx - 28, groundY - 12 + hover, 56, 4);
    }

    // Industrial Floor + Yellow/Black Hazard Chevron Stripes
    ctx.fillStyle = '#090d16';
    ctx.fillRect(minX - 400, groundY, maxX - minX + 800, 400);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(minX, groundY, maxX - minX, 26);
    for (let x = minX; x < maxX; x += 48) {
      ctx.fillStyle = ((x / 48) & 1) === 0 ? '#facc15' : '#111827';
      ctx.fillRect(x, groundY + 2, 24, 10);
    }

    ctx.strokeStyle = '#ff6b00';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(minX, minY);
    ctx.lineTo(minX, groundY);
    ctx.moveTo(maxX, minY);
    ctx.lineTo(maxX, groundY);
    ctx.stroke();

    ctx.fillStyle = '#ff6b00';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('FACILITY://ROCKET_CORP_HQ — CONTAINMENT SECTOR "THE BOX"', minX + 60, minY + 58);
    ctx.restore();
    return true;
  }

  if (theme === 'dark_core') {
    ctx.save();

    // 1. AvA 8 Outernet Sky Gradient (Cerulean Daylight -> Sunlit Horizon Mist)
    const skyGrad = cachedVGradient2D(ctx, VGRAD_DARK_CORE_SKY, backdropMinY, groundY - 105);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(backdropMinX, backdropMinY, backdropMaxX - backdropMinX, (groundY - 100) - backdropMinY);

    // Drifting Outernet Cumulus Clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    for (let i = 0; i < 7; i++) {
      const cx = -980 + (((i * 330 + t * (10 + (i % 3) * 4)) % 2100) + 2100) % 2100;
      const cy = minY + 85 + (i % 3) * 62;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 88 + (i % 2) * 26, 22 + (i % 3) * 5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 42, cy + 6, 52, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 46, cy + 5, 58, 17, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crimson ViraBot Launch Spire / Sky-Rift rising behind TDL's Cliffside Base
    const beamPulse = 0.2 + Math.sin(t * 5.2) * 0.06;
    ctx.fillStyle = `rgba(255, 23, 68, ${beamPulse})`;
    ctx.fillRect(418, backdropMinY, 64, groundY - backdropMinY);
    ctx.fillStyle = 'rgba(255, 59, 92, 0.42)';
    ctx.fillRect(442, backdropMinY, 16, groundY - backdropMinY);

    // Blit cached blurred Far & Mid Outernet bay mountains + lake mist haze
    onSkyPainted?.();

    // 2. Left Towering Waterfall Bluff & Battle-Scarred Canyon Rock (x: -1020 .. -180)
    const leftCliffTop = groundY - 435;
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(minX - 60, groundY - 96);
    ctx.lineTo(minX - 60, leftCliffTop + 34);
    ctx.lineTo(-760, leftCliffTop);
    ctx.lineTo(-235, leftCliffTop + 14);
    ctx.lineTo(-175, groundY - 96);
    ctx.closePath();
    ctx.fill();

    // Sunlit slate facets & stratified canyon ledges on Left Cliff
    ctx.fillStyle = '#475569';
    ctx.fillRect(-940, leftCliffTop + 38, 290, 92);
    ctx.fillRect(-610, leftCliffTop + 56, 195, 130);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-820, leftCliffTop + 150, 360, 18);
    ctx.fillRect(-590, leftCliffTop + 245, 210, 16);

    // Lush Emerald Outernet Grass Cap + Pine Trees atop Left Bluff
    ctx.fillStyle = '#15803d';
    ctx.fillRect(minX - 40, leftCliffTop + 4, 795, 22);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(minX - 40, leftCliffTop, 785, 10);
    for (const px of [-835, -705, -535]) {
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.moveTo(px, leftCliffTop - 68);
      ctx.lineTo(px + 28, leftCliffTop + 2);
      ctx.lineTo(px - 28, leftCliffTop + 2);
      ctx.closePath();
      ctx.fill();
    }

    // Scorched TCO vs. TDL Impact Crater punched into Left Cliff Wall
    const craterX = -665;
    const craterY = groundY - 225;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(craterX, craterY, 56, 44, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff1744';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(craterX - 48, craterY - 12);
    ctx.lineTo(craterX, craterY);
    ctx.lineTo(craterX + 52, craterY + 18);
    ctx.moveTo(craterX - 18, craterY - 38);
    ctx.lineTo(craterX + 8, craterY + 36);
    ctx.stroke();

    // 3. Right Cliff Bluff, Wrecked Dark Lord Shack & Subterranean ViraBot Bunker (x: +185 .. +1020)
    const rightCliffTop = groundY - 392;
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(185, groundY - 96);
    ctx.lineTo(245, rightCliffTop + 18);
    ctx.lineTo(790, rightCliffTop);
    ctx.lineTo(maxX + 60, rightCliffTop + 28);
    ctx.lineTo(maxX + 60, groundY - 96);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#475569';
    ctx.fillRect(265, rightCliffTop + 42, 220, 96);
    ctx.fillRect(610, rightCliffTop + 52, 285, 118);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(240, rightCliffTop + 4, 780, 20);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(245, rightCliffTop, 775, 10);

    // The Dark Lord's Wrecked Wooden Cliffside Shack (from AvA 8 Opening Clash!)
    const shackX = 450;
    const shackBaseY = rightCliffTop + 2;
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2.5;
    ctx.fillRect(shackX - 66, shackBaseY - 64, 132, 64);
    ctx.strokeRect(shackX - 66, shackBaseY - 64, 132, 64);
    // Horizontal timber planks
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.5;
    for (let py = shackBaseY - 48; py < shackBaseY - 8; py += 16) {
      ctx.beginPath();
      ctx.moveTo(shackX - 64, py);
      ctx.lineTo(shackX + 64, py);
      ctx.stroke();
    }
    // Broken pitched roof with TCO crash breach in center rafters
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.moveTo(shackX - 78, shackBaseY - 62);
    ctx.lineTo(shackX - 18, shackBaseY - 98);
    ctx.lineTo(shackX - 6, shackBaseY - 74);
    ctx.lineTo(shackX + 16, shackBaseY - 94);
    ctx.lineTo(shackX + 78, shackBaseY - 62);
    ctx.closePath();
    ctx.fill();
    // Glowing red ViraBot lab monitor visible inside broken shack window & doorway
    ctx.fillStyle = '#18181b';
    ctx.fillRect(shackX - 16, shackBaseY - 44, 26, 44);
    ctx.fillStyle = '#ff1744';
    ctx.fillRect(shackX + 22, shackBaseY - 46, 26, 22);

    // Exposed Subterranean ViraBot Bunker Bay & Glowing Red Canister Pods inside Right Cliff
    const bayX = 450;
    const bayTop = groundY - 222;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.fillRect(bayX - 96, bayTop, 192, 92);
    ctx.strokeRect(bayX - 96, bayTop, 192, 92);
    for (let c = -1; c <= 1; c++) {
      const podX = bayX + c * 54;
      const podGlow = 0.62 + Math.sin(t * 6 + c * 1.4) * 0.25;
      ctx.fillStyle = `rgba(255, 23, 68, ${podGlow})`;
      ctx.fillRect(podX - 15, bayTop + 16, 30, 60);
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(podX - 15, bayTop + 16, 30, 60);
      // Dormant ViraBot spider core silhouette inside canister
      ctx.fillStyle = '#18181b';
      ctx.fillRect(podX - 6, bayTop + 40, 12, 12);
    }

    // 4. Shimmering Outernet Lake Cove (groundY - 102 down to foreground)
    const lakeTop = groundY - 102;
    const lakeGrad = cachedVGradient2D(ctx, VGRAD_DARK_CORE_LAKE, lakeTop, groundY + 260);
    ctx.fillStyle = lakeGrad;
    ctx.fillRect(backdropMinX, lakeTop, backdropMaxX - backdropMinX, backdropMaxY - lakeTop);

    // Crimson ViraBot reflection shimmer on right side of lake water
    ctx.fillStyle = 'rgba(255, 23, 68, 0.16)';
    ctx.fillRect(320, lakeTop + 8, 260, 88);

    // 5. Roaring Plunging Waterfall & Billowing Plunge-Pool Mist (x = -360)
    const fallX = -360;
    const fallTop = leftCliffTop + 16;
    const fallH = (lakeTop + 14) - fallTop;
    ctx.fillStyle = 'rgba(125, 211, 252, 0.84)';
    ctx.fillRect(fallX - 48, fallTop, 96, fallH);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
    ctx.fillRect(fallX - 28, fallTop, 56, fallH);

    // Animated rushing vertical waterfall streaks
    ctx.fillStyle = '#ffffff';
    for (let s = 0; s < 9; s++) {
      const sx = fallX - 38 + s * 9.5;
      const sy = fallTop + ((t * 270 + s * 53) % Math.max(1, fallH - 42));
      ctx.fillRect(sx, sy, 3.5, 36);
    }

    // Churning whitewater plunge foam & mist clouds where waterfall hits the lake
    for (let m = -2; m <= 2; m++) {
      const mx = fallX + m * 28 + Math.sin(t * 3.8 + m) * 6;
      const mr = 22 + (2 - Math.abs(m)) * 8 + Math.cos(t * 4.5 + m) * 3;
      ctx.fillStyle = 'rgba(240, 249, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(mx, lakeTop + 8, mr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated horizontal sunlit water ripples across the lake cove
    ctx.fillStyle = 'rgba(224, 242, 254, 0.52)';
    for (let r = 0; r < 18; r++) {
      const rx = -880 + (r * 108) + Math.sin(t * 2.4 + r * 0.9) * 18;
      const ry = lakeTop + 16 + (r % 5) * 17;
      ctx.fillRect(rx, ry, 54 + (r % 3) * 18, 3);
    }

    // 6. Rocky Lakeshore Causeway & Stepping Boulders along groundY (Combat Floor!)
    // White shoreline surf foam lapping against the stones
    const surfShift = Math.sin(t * 3.2) * 4;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.82)';
    ctx.fillRect(minX, groundY - 5 + surfShift * 0.3, maxX - minX, 8);

    // Wet slate shoreline bank + mossy stepping stones spanning [minX, maxX]
    ctx.fillStyle = '#334155';
    ctx.fillRect(minX, groundY, maxX - minX, 24);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(minX, groundY + 16, maxX - minX, 12);
    for (let bx = minX + 20; bx < maxX - 30; bx += 92) {
      ctx.fillStyle = ((bx / 92) & 1) === 0 ? '#475569' : '#64748b';
      ctx.beginPath();
      ctx.ellipse(bx + 36, groundY + 8, 42, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(bx + 14, groundY - 2, 44, 5);
    }

    //Foreground shimmering lake water ripples below the rocky bank
    ctx.fillStyle = 'rgba(186, 230, 253, 0.36)';
    for (let f = -8; f <= 8; f++) {
      const fx = f * 120 + Math.cos(t * 2.1 + f) * 22;
      ctx.fillRect(fx - 38, groundY + 42 + (Math.abs(f) % 3) * 18, 76, 3.5);
    }

    // Natural framing canyon cliff borders at minX and maxX
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(minX - 24, minY, 28, groundY - minY + 28);
    ctx.fillRect(maxX - 4, minY, 28, groundY - minY + 28);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(minX, groundY);
    ctx.lineTo(maxX, groundY);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('OUTERNET://THE_SHOWDOWN_LAKE — DEFEAT THE DARK LORD', minX + 60, minY + 58);
    ctx.restore();
    return true;
  }

  // Stages 18 to 22, 25 and 26: the places
  if (drawPlaceRoom2D(ctx, stageManager, groundY, (sky) => paintFullVoid(cachedVGradient2D(ctx, sky, minY, groundY)), onSkyPainted)) {
    const pools = stageManager.lavaHazards || EMPTY_HAZARDS_2D;
    for (let i = 0; i < pools.length; i++) drawHazardPoolCues2D(ctx, pools[i], groundY, groundY - 8, HAZARD_POOL_STYLES_2D.lava, t, 0);
    return true;
  }
  // Stages 28 to 31: the four apps
  if (drawAppStage2D(ctx, theme, { minX, maxX, minY, groundY, t },
    (color) => paintFullVoid(theme === 'music_player' ? cachedVGradient2D(ctx, HUM_BACKDROP, minY, groundY) : color), onSkyPainted)) return true;

  return false;
}

// ----------------------------------------------------------------------------
// 11-Boss Trophy Room Pedestal Renderer (Clean Spacing Across -900..+900)
// ----------------------------------------------------------------------------
export function drawExpandedTrophyIcons2D(stageManager, ctx, groundY) {
  const icons = stageManager.desktopIcons || [];
  if (!stageManager.isTrophyRoom || icons.length === 0) return false;
  const t = stageManager.stageTime || 0;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < icons.length; i++) {
    const icon = icons[i];
    const w = 132;
    const h = 68;
    const top = icon.y - 54;
    const color = icon.color || '#ffd54a';

    // Golden spotlight cone
    ctx.fillStyle = 'rgba(255, 213, 74, 0.06)';
    ctx.beginPath();
    ctx.moveTo(icon.x - 24, top - 90);
    ctx.lineTo(icon.x + 24, top - 90);
    ctx.lineTo(icon.x + w * 0.55, groundY);
    ctx.lineTo(icon.x - w * 0.55, groundY);
    ctx.closePath();
    ctx.fill();

    // Marble/Gold Pedestal Base reaching groundY
    ctx.fillStyle = '#071c3d';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.fillRect(icon.x - 36, top + h, 72, Math.max(8, groundY - (top + h)));
    ctx.strokeRect(icon.x - 36, top + h, 72, Math.max(8, groundY - (top + h)));

    // Plaque Frame
    ctx.fillStyle = 'rgba(3, 15, 38, 0.94)';
    ctx.fillRect(icon.x - w * 0.5, top, w, h);
    ctx.strokeRect(icon.x - w * 0.5, top, w, h);

    // Floating Boss Crest
    const bob = Math.sin(t * 3 + i * 0.7) * 2.5;
    ctx.fillStyle = color;
    ctx.font = "900 18px 'Bungee', Impact, sans-serif";
    ctx.fillText(icon.icon, icon.x, icon.y - 25 + bob);

    ctx.fillStyle = '#fff1a8';
    ctx.font = "bold 9.5px 'Trebuchet MS', sans-serif";
    ctx.fillText(icon.label, icon.x, icon.y + 4);
  }

  ctx.restore();
  return true;
}

// ----------------------------------------------------------------------------
// 2D Floor Telegraph Rings & Danger Lanes for Expanded Campaign Bosses
// ----------------------------------------------------------------------------
/**
 * A stage laser charging up (hazard_ai laserWarmup): the dashed lane brightens and
 * blinks and both emitters glow for the half second before the beam fires.
 */
export function drawLaserWarmups2D(ctx, lasers) {
  if (!ctx || !lasers || lasers.length === 0) return;
  const pal = telegraphPalette();
  for (let i = 0; i < lasers.length; i++) {
    const laser = lasers[i];
    const w = laserWarmup(laser);
    if (w === null) continue;
    const blink = Math.sin(w * Math.PI * 7) > 0 ? 1 : 0.35;
    ctx.save();
    ctx.globalAlpha = (0.3 + 0.6 * w) * blink;
    ctx.beginPath();
    ctx.moveTo(laser.x, laser.y);
    ctx.lineTo(laser.x + laser.width, laser.y);
    strokeTelegraph(ctx, pal.laser, 2 + 4 * w, pal);
    ctx.globalAlpha = 0.35 + 0.55 * w;
    ctx.fillStyle = pal.laserGlow;
    const r = 5 + 6 * w;
    ctx.beginPath();
    ctx.arc(laser.x - 4, laser.y, r, 0, Math.PI * 2);
    ctx.arc(laser.x + laser.width + 4, laser.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * A stage laser in the colour-blind palette, firing or idle: yellow with a dark
 * outline (the core draws it red, which barely shows on the red Firewall floor).
 */
export function drawLaserColorblind2D(ctx, laser, pal = telegraphPalette()) {
  if (!ctx || !laser) return;
  ctx.save();
  if (laser.timer < laser.activeDuration) {
    ctx.fillStyle = pal.outline || '#101014';
    ctx.fillRect(laser.x, laser.y - laser.height / 2 - 3, laser.width, laser.height + 6);
    ctx.fillStyle = pal.laser;
    ctx.fillRect(laser.x, laser.y - laser.height / 2, laser.width, laser.height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(laser.x, laser.y - 1.5, laser.width, 3);
  } else {
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(laser.x, laser.y);
    ctx.lineTo(laser.x + laser.width, laser.y);
    strokeTelegraph(ctx, pal.laser, 2, pal);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#444';
  ctx.fillRect(laser.x - 8, laser.y - 8, 8, 16);
  ctx.fillRect(laser.x + laser.width, laser.y - 8, 8, 16);
  ctx.restore();
}

export function drawBossFloorTelegraphs2D(ctx, zombies, groundY, stageTime = 0) {
  if (!Array.isArray(zombies) || zombies.length === 0) return;
  const pulse = 0.45 + Math.sin(stageTime * 16) * 0.25;
  const pal = telegraphPalette();

  for (let i = 0; i < zombies.length; i++) {
    const z = zombies[i];
    if (!z || z.isDead) continue;

    // 1. Drop / Root / Breath / Seismic Slam / Screen Chunk multi-circle floor telegraphs
    if (
      (z.state === 'breath_windup' || z.state === 'slam_windup' || z.state === 'roots_windup' || z.state === 'chunk_windup') &&
      z.dropXs
    ) {
      const color = pal.ring(z.type);
      ctx.save();
      ctx.fillStyle = color;
      for (let k = 0; k < z.dropXs.length; k++) {
        const bx = z.dropXs[k];
        ctx.globalAlpha = pulse * 0.25;
        ctx.beginPath();
        ctx.ellipse(bx, groundY - 4, 72, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.85;
        strokeTelegraph(ctx, color, 3, pal);
        if (z.type === 'long_error') {
          ctx.beginPath();
          ctx.ellipse(bx, groundY - 4, 48, 9, 0, 0, Math.PI * 2);
          strokeTelegraph(ctx, pal.accent, 1.8, pal);
        }
      }
      ctx.restore();
    }

    // 2. Horizontal Lane Telegraphs (Foldwing's swoop, the Light Sleeper's boom and charge, the blinks of Old Tock and The Long Error)
    if (
      z.state === 'swoop_windup' ||
      z.state === 'charge_windup' ||
      z.state === 'blink_windup' ||
      z.state === 'sonic_windup'
    ) {
      const color = pal.ring(z.type);
      const startX = z.x;
      const endX = z.state === 'sonic_windup'
        ? z.x + (z.facing || 1) * 760
        : (z.rollTargetX ?? (z.x + (z.facing || 1) * 280));
      const left = Math.min(startX, endX);
      const width = Math.max(40, Math.abs(endX - startX));
      const laneY = z.state === 'sonic_windup' ? groundY - 72 : groundY - 18;
      const laneH = z.state === 'sonic_windup' ? 32 : 16;

      ctx.save();
      ctx.globalAlpha = pulse * 0.32;
      ctx.fillStyle = color;
      ctx.fillRect(left, laneY, width, laneH);
      ctx.globalAlpha = 0.88;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.rect(left, laneY, width, laneH);
      strokeTelegraph(ctx, color, 2.5, pal);
      ctx.setLineDash([]);
      // Bright teleport arrival reticle for The Long Error Void Blink
      if (z.type === 'long_error' && z.state === 'blink_windup') {
        ctx.beginPath();
        ctx.ellipse(endX, groundY - 4, 62, 13, 0, 0, Math.PI * 2);
        strokeTelegraph(ctx, pal.accent, 3, pal);
      }
      ctx.restore();
    }

    // 2b. The Long Error Void Rift Scream pull zone ring
    if (z.type === 'long_error' && z.state === 'scream_windup') {
      ctx.save();
      ctx.globalAlpha = pulse * 0.22;
      ctx.fillStyle = pal.ring(z.type);
      ctx.beginPath();
      ctx.ellipse(z.x, groundY - 4, 215, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.86;
      ctx.setLineDash([10, 7]);
      strokeTelegraph(ctx, pal.accent, 2.5, pal);
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 2c. Chef Scorch's landing ring + dashed arc preview
    if (z.type === 'chef_scorch' && (z.state === 'stomp_windup' || z.state === 'stomp_leap')) {
      const tx = Number.isFinite(z.leapTargetX) ? z.leapTargetX : z.x;
      ctx.save();
      ctx.globalAlpha = pulse * 0.28;
      ctx.fillStyle = pal.stompFill;
      ctx.beginPath();
      ctx.ellipse(tx, groundY - 4, 112, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      strokeTelegraph(ctx, pal.stompRing, 3, pal);
      ctx.beginPath();
      ctx.ellipse(tx, groundY - 4, 66, 11, 0, 0, Math.PI * 2);
      strokeTelegraph(ctx, pal.stompInner, 2, pal);
      if (z.state === 'stomp_windup') {
        const midX = (z.x + tx) * 0.5;
        const peakY = groundY - (z.leapArcHeight || 240);
        ctx.globalAlpha = 0.48;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(z.x, groundY - 40);
        ctx.quadraticCurveTo(midX, peakY, tx, groundY - 8);
        ctx.strokeStyle = pal.stompInner;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // 3. Mercenary Hazard High-Voltage Target Ring
    if (z.type === 'mercenary_hazard' && z.state === 'ranged_windup') {
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.ellipse(z.rollTargetX, groundY - 4, 74, 14, 0, 0, Math.PI * 2);
      strokeTelegraph(ctx, pal.caution, 3, pal);
      ctx.font = "900 14px 'Bungee', Impact, sans-serif";
      ctx.fillStyle = pal.caution;
      ctx.textAlign = 'center';
      ctx.fillText('⚠', z.rollTargetX, groundY - 22);
      ctx.restore();
    }
  }
}

export const SIFT_LEDGE_HIGHLIGHT_2D = '#fdf2f8';
export const SIFT_FERRY_BODY_2D = '#c7f0ea';
export const SIFT_FERRY_FRAME_2D = '#0f3d3e';
const SIFT_FERRY_UNDERSIDE_2D = '#134e4a';

export function drawCustomStagePlatforms2D(stageManager, ctx, platforms) {
  const theme = stageManager.theme;
  if (
    !isPlace(theme) &&
    theme !== 'ice_caves' &&
    theme !== 'desert_pyramid' &&
    theme !== 'the_sift' &&
    theme !== 'video_studio' &&
    theme !== 'browser_cache' &&
    theme !== 'music_player' &&
    theme !== 'slides' &&
    theme !== 'rocket_corp_exterior' &&
    theme !== 'rocket_corp' &&
    theme !== 'dark_core'
  ) {
    return false;
  }

  const t = stageManager.stageTime || 0;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (!p || p.appType === 'creative') continue;
    const halfW = p.width * 0.5;
    const topY = p.y - p.height;

    ctx.save();
    if (drawPlacePlatform2D(ctx, theme, p, topY, t)) {
      // drawn
    } else if (theme === 'ice_caves') {
      // Glacial Packed-Ice Ledges with Snow Cap + Hanging Icicles, and Glowing Blue-Ice Drifting Floe
      const isFloe = Boolean(p.axis);
      ctx.fillStyle = isFloe ? '#2563eb' : '#38bdf8';
      ctx.strokeStyle = isFloe ? '#bae6fd' : '#0284c7';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - halfW, topY, p.width, p.height);
      ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
      ctx.fillStyle = isFloe ? '#7dd3fc' : '#f0f9ff';
      ctx.fillRect(p.x - halfW + 1, topY + 1, p.width - 2, 6);
      // Crystalline hanging pixel icicles underneath ice ledges
      ctx.fillStyle = '#bae6fd';
      for (let ix = p.x - halfW + 18; ix < p.x + halfW - 14; ix += 34) {
        const icLen = 10 + ((Math.abs(ix) | 0) % 9);
        ctx.beginPath();
        ctx.moveTo(ix - 5, p.y);
        ctx.lineTo(ix + 5, p.y);
        ctx.lineTo(ix, p.y + icLen);
        ctx.closePath();
        ctx.fill();
      }
    } else if (theme === 'desert_pyramid') {
      // Stepped sand-brick Pyramid Galleries with clay tile Trim + sun-brick Counterweight
      const isCounterweight = Boolean(p.axis);
      ctx.fillStyle = isCounterweight ? '#c8a466' : '#dfc184';
      ctx.strokeStyle = isCounterweight ? '#f59e0b' : '#7c5a28';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - halfW, topY, p.width, p.height);
      ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
      ctx.fillStyle = isCounterweight ? '#f59e0b' : '#b95826';
      ctx.fillRect(p.x - halfW + 2, topY + 2, p.width - 4, 6);
      ctx.fillStyle = '#7c5a28';
      for (let gx = p.x - halfW + 20; gx < p.x + halfW - 16; gx += 32) {
        ctx.fillRect(gx, topY + 11, 10, 6);
      }
    } else if (theme === 'the_sift') {
      const isFerry = Boolean(p.axis);
      if (isFerry) {
        // Moving Sift Timber Ferry with glowing teal Tides under-glow. The mint body, dark
        // deep-teal frame and underside band keep it apart from the white Sift trunks
        // (#e8edf5) it passes in front of.
        ctx.fillStyle = SIFT_FERRY_BODY_2D;
        ctx.strokeStyle = SIFT_FERRY_FRAME_2D;
        ctx.lineWidth = 2;
        ctx.fillRect(p.x - halfW, topY, p.width, p.height);
        ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
        ctx.fillStyle = '#5eead4';
        ctx.fillRect(p.x - halfW + 4, topY + 2, p.width - 8, 4);
        ctx.fillStyle = SIFT_FERRY_UNDERSIDE_2D;
        ctx.fillRect(p.x - halfW + 2, p.y - 9, p.width - 4, 5);
        ctx.fillStyle = '#f472b6';
        ctx.fillRect(p.x - halfW + 14, p.y - 4, p.width - 28, 3);
      } else {
        // Static Siftslate Ledge capped with Pink/Coral Singer's Meadow Turf & Charoite flecks
        ctx.fillStyle = '#282035';
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 2;
        ctx.fillRect(p.x - halfW, topY, p.width, p.height);
        ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(p.x - halfW + 1, topY + 1, p.width - 2, 7);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(p.x - halfW + 12, topY + 1, p.width * 0.32, 4);
        ctx.fillRect(p.x + 14, topY + 1, p.width * 0.28, 4);
        ctx.fillStyle = '#5eead4';
        for (let cx = p.x - halfW + 20; cx < p.x + halfW - 18; cx += 42) {
          ctx.fillRect(cx, topY + 12, 10, 4);
        }
        // 2 px light landing edge so the jump target reads against hills and sky alike
        ctx.fillStyle = SIFT_LEDGE_HIGHLIGHT_2D;
        ctx.fillRect(p.x - halfW + 1, topY + 1, p.width - 2, 2);
      }
    } else if (drawAppPlatform2D(ctx, theme, p, topY)) {
      // drawn
    } else if (theme === 'rocket_corp_exterior') {
      // Rocket Corp Perimeter Security Overpass & Hover-Drone Patrol Platform
      const isDrone = Boolean(p.axis);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = isDrone ? '#38bdf8' : '#ff6b00';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - halfW, topY, p.width, p.height);
      ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
      ctx.fillStyle = isDrone ? '#38bdf8' : '#facc15';
      for (let cx = p.x - halfW + 8; cx < p.x + halfW - 14; cx += 24) {
        ctx.fillRect(cx, topY + 3, 12, 4);
      }
      if (isDrone) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.fillRect(p.x - halfW + 18, p.y + 1, 26, 4);
        ctx.fillRect(p.x + halfW - 44, p.y + 1, 26, 4);
      }
    } else if (theme === 'rocket_corp') {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#ff6b00';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - halfW, topY, p.width, p.height);
      ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
      ctx.fillStyle = '#ff6b00';
      for (let cx = p.x - halfW + 8; cx < p.x + halfW - 14; cx += 24) {
        ctx.fillRect(cx, topY + 3, 12, 4);
      }
    } else if (theme === 'dark_core') {
      // AvA 8 Showdown Lake: Craggy Outernet Canyon Ledges & Vira-Ruptured Floating Boulders
      const isRupturedSlab = Boolean(p.axis);
      ctx.fillStyle = isRupturedSlab ? '#1e293b' : '#334155';
      ctx.strokeStyle = isRupturedSlab ? '#ff1744' : '#0f172a';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - halfW, topY, p.width, p.height);
      ctx.strokeRect(p.x - halfW, topY, p.width, p.height);

      // Tapered rocky underside crag
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(p.x - halfW + 12, p.y);
      ctx.lineTo(p.x - halfW * 0.45, p.y + 12);
      ctx.lineTo(p.x + halfW * 0.48, p.y + 10);
      ctx.lineTo(p.x + halfW - 12, p.y);
      ctx.closePath();
      ctx.fill();

      if (isRupturedSlab) {
        // Pulsing crimson ViraBot energy veins under levitating canyon rock
        const glow = 0.55 + Math.sin(t * 6 + p.x * 0.02) * 0.3;
        ctx.fillStyle = `rgba(255, 23, 68, ${glow})`;
        ctx.fillRect(p.x - halfW + 10, topY + 3, p.width - 20, 4);
      } else {
        // Lush emerald Outernet grass turf cap + battle scorch scar on center crag
        ctx.fillStyle = '#15803d';
        ctx.fillRect(p.x - halfW + 1, topY + 1, p.width - 2, 7);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(p.x - halfW + 2, topY + 1, p.width - 4, 4);
        if (Math.abs(p.x) < 40) {
          ctx.fillStyle = '#ff1744';
          ctx.fillRect(p.x - 26, topY + 3, 52, 3);
        }
      }
    }
    ctx.restore();
  }
  return true;
}

const CRATER_WALL_W_2D = 10;

// One crater rim wall (module function, so drawing craters creates no closure per frame).
function drawCraterRimWall2D(ctx, wx, inwardSign, holeIndex, groundY, shaftH, lipCol, strataUpper, strataMid, strataDeep) {
  const wallW = CRATER_WALL_W_2D;
  // Top surface turf / accent lip
  ctx.fillStyle = lipCol;
  ctx.fillRect(wx, groundY - 2, wallW, 8);
  // Upper dirt / hull layer
  ctx.fillStyle = strataUpper;
  ctx.fillRect(wx, groundY + 6, wallW, 42);
  // Mid pebble_wall / slate layer
  ctx.fillStyle = strataMid;
  ctx.fillRect(wx, groundY + 48, wallW, 84);
  // Deep deep layer
  ctx.fillStyle = strataDeep;
  ctx.fillRect(wx, groundY + 132, wallW, shaftH - 134);

  // Jagged 8px voxel teeth jutting into the crater opening
  for (let row = 0; row < 7; row++) {
    const toothY = groundY + 10 + row * 24;
    const jut = ((row + holeIndex) % 2 === 0) ? 5 : 3;
    ctx.fillStyle = row < 2 ? strataUpper : (row < 5 ? strataMid : strataDeep);
    const tx = inwardSign > 0 ? wx + wallW : wx - jut;
    ctx.fillRect(tx, toothY, jut, 12);
  }
}

/**
 * Renders destructible ground craters cutting through the 2D arena floor into the void/lava below.
 */
export function drawGroundCraters2D(ctx, groundHoles, groundY = 0, theme = 'desktop', stageTime = 0) {
  if (!ctx || !Array.isArray(groundHoles) || groundHoles.length === 0) return false;
  const t = Number(stageTime) || 0;
  const isFloating = theme === 'back_cover' || theme === 'updraft' || theme === 'cloud_cache' || theme === 'lucky_orb';
  const shaftH = isFloating ? 196 : 336;

  let voidTop = '#0b1120';
  let voidDeep = '#03050b';
  let lipCol = '#38bdf8';
  let strataUpper = '#475569';
  let strataMid = '#334155';
  let strataDeep = '#1e293b';

  const place = PLACE_CRATERS[theme];
  if (place) {
    ({ voidTop, voidDeep, lipCol, strataUpper, strataMid, strataDeep } = place);
  } else if (theme === 'ice_caves') {
    voidTop = '#041224';
    voidDeep = '#020814';
    lipCol = '#7dd3fc';
    strataUpper = '#38bdf8';
    strataMid = '#2563eb';
    strataDeep = '#1e3a8a';
  } else if (theme === 'desert_pyramid') {
    voidTop = '#180d04';
    voidDeep = '#0a0502';
    lipCol = '#f59e0b';
    strataUpper = '#e2c78c';
    strataMid = '#b95826';
    strataDeep = '#523012';
  } else if (theme === 'the_sift') {
    voidTop = '#06262d';
    voidDeep = '#041218';
    lipCol = '#f472b6';
    strataUpper = '#2e2438';
    strataMid = '#134e4a';
    strataDeep = '#130e1c';
  } else if (theme === 'lava_core') {
    voidTop = '#2a080c';
    voidDeep = '#120307';
    lipCol = '#f97316';
    strataUpper = '#991b1b';
    strataMid = '#7f1d1d';
    strataDeep = '#31102f';
  } else if (theme === 'cloud_cache') {
    voidTop = '#0f2942';
    voidDeep = '#081a2c';
    lipCol = '#facc15';
    strataUpper = '#e2e8f0';
    strataMid = '#94a3b8';
    strataDeep = '#475569';
  } else if (theme === 'lucky_orb') {
    voidTop = '#1f1605';
    voidDeep = '#0c0802';
    lipCol = '#facc15';
    strataUpper = '#eab308';
    strataMid = '#a16207';
    strataDeep = '#422006';
  } else if (theme === 'video_studio') {
    lipCol = '#b9a5ff';
  } else if (theme === 'music_player') {
    lipCol = '#8f63ff';
  } else if (theme === 'browser_cache') {
    lipCol = '#4a86ff';
  } else if (theme === 'slides') {
    lipCol = '#ffc24a';
  } else if (theme === 'rocket_corp_exterior' || theme === 'rocket_corp') {
    lipCol = '#ff6b00';
  }

  ctx.save();
  for (let i = 0; i < groundHoles.length; i++) {
    const hole = groundHoles[i];
    if (!hole) continue;
    const x0 = hole.minX;
    const x1 = hole.maxX;
    const w = x1 - x0;
    if (!(w > 16)) continue;

    // 1. Cut deep void / subterranean chasm through the floor
    ctx.fillStyle = voidTop;
    ctx.fillRect(x0, groundY - 2, w, shaftH);
    if (w > 24) {
      ctx.fillStyle = voidDeep;
      ctx.fillRect(x0 + 10, groundY + 18, w - 20, shaftH - 18);
    }

    // Subtle subterranean deep strata lines inside the shaft
    ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
    for (let sy = groundY + 38; sy < groundY + shaftH - 28; sy += 36) {
      ctx.fillRect(x0 + 12, sy, Math.max(8, w - 24), 3);
    }

    // 2. Stage 7 Lava Core Lava Sea glowing at the bottom of the blasted breach
    if (theme === 'lava_core') {
      const lavaY = groundY + 148 + Math.sin(t * 4.2 + i) * 3;
      const lavaH = Math.max(24, groundY + shaftH - lavaY);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(x0 + 6, lavaY, Math.max(8, w - 12), lavaH);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(x0 + 8, lavaY, Math.max(6, w - 16), 10);
      ctx.fillStyle = '#fde047';
      const crestStep = 28;
      for (let lx = x0 + 12; lx < x1 - 18; lx += crestStep) {
        const bob = Math.sin(t * 6 + lx * 0.05) * 2;
        ctx.fillRect(lx, lavaY + 2 + bob, 14, 4);
      }
    }

    // 3. Exposed Voxel Crater Walls on Left & Right Rims
    drawCraterRimWall2D(ctx, x0, 1, i, groundY, shaftH, lipCol, strataUpper, strataMid, strataDeep);
    drawCraterRimWall2D(ctx, x1 - CRATER_WALL_W_2D, -1, i, groundY, shaftH, lipCol, strataUpper, strataMid, strataDeep);

    // 4. Scorched blast lip rubble on the surface edges
    ctx.fillStyle = '#18181b';
    ctx.fillRect(x0 - 8, groundY - 4, 12, 5);
    ctx.fillRect(x1 - 4, groundY - 4, 12, 5);
    ctx.fillStyle = lipCol;
    ctx.fillRect(x0 - 6, groundY - 6, 6, 3);
    ctx.fillRect(x1, groundY - 6, 6, 3);
  }
  ctx.restore();
  return true;
}


