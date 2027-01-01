// ============================================================================
// Stick vs Zombies — 2D Expanded Arenas, Floating Islands, Lava Hazards,
// 30-Block Voxel Builder Renderer & Boss Telegraph Overlays
// ============================================================================

import {
  ISLAND_FLOOR_BOUNDS,
  getHazardBurnTopY,
  isOpenEdgeTheme
} from '../3d/js/physics3d.js?v=11.3';
import { getSiftTide, mixTideValue } from '../3d/js/stage_toy_fx.js?v=3.1';
import { laserWarmup } from '../3d/js/hazard_ai.js?v=3.5';
import { PLACE_CRATERS, drawPlacePlatform2D, drawPlaceRoom2D, isPlace } from './places2d.js?v=1.6';
import { PLACE_PALETTES, bursts, drawLooseFile, isLooseFile, isPlaceTile, paintPlaceTile } from '../3d/js/place_tiles.js?v=1.3';
import { drawStoneStep } from './shapes2d.js?v=1.2';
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

  if (drawPlaceRoom2D(ctx, stageManager, groundY, (sky) => paintFullVoid(cachedVGradient2D(ctx, sky, minY, groundY)), onSkyPainted)) {
    const pools = stageManager.lavaHazards || EMPTY_HAZARDS_2D;
    const tidal = theme === 'the_sift';
    // 0 while the tide flows .. 0.4 when it endures: a brighter column
    const boost = tidal ? Math.max(0, Math.min(1, ((mixTideValue(getSiftTide(t), 'ichorGlow') || 0.85) - 0.85) / 0.3)) * 0.4 : 0;
    for (let i = 0; i < pools.length; i++) drawHazardPoolCues2D(ctx, pools[i], groundY, groundY - 8, HAZARD_POOL_STYLES_2D[tidal ? 'ichor' : 'lava'], t, boost);
    return true;
  }
  return false;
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

/** The platforms of a stage, drawn like the things in its room. */
export function drawCustomStagePlatforms2D(stageManager, ctx, platforms) {
  const theme = stageManager.theme;
  if (!isPlace(theme)) return false;
  const t = stageManager.stageTime || 0;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (!p || p.appType === 'creative') continue;
    ctx.save();
    if (p.solid) drawStoneStep(ctx, p, p.y - p.height);
    else drawPlacePlatform2D(ctx, theme, p, p.y - p.height, t);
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
  }

  ctx.save();
  for (let i = 0; i < groundHoles.length; i++) {
    const hole = groundHoles[i];
    if (!hole || hole.gap) continue; // the room draws what never was there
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


