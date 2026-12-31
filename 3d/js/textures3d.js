import * as THREE from '../lib/three.module.min.js';
import { isPlaceTile, paintPlaceTile } from './place_tiles.js?v=1.2';
import { PLACE_LOOKS } from './place_looks.js?v=1.2';

const TEXTURE_CACHE = new Map();

function hash2D(x, y, seed = 1) {
  let h = Math.imul(x * 374761393 + y * 668265263 + seed * 1442695041, 0x9E3779B1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85EBCA6B);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967295;
}

function shadeHex(hex, factor) {
  const num = typeof hex === 'string' ? parseInt(hex.replace('#', ''), 16) : hex;
  const r = Math.max(0, Math.min(255, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((num & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

export function getVoxelTexture(kind, repeatX = 1, repeatY = 1) {
  const key = `${kind}:${repeatX}:${repeatY}`;
  if (TEXTURE_CACHE.has(key)) return TEXTURE_CACHE.get(key);

  const canvas = document.createElement('canvas');
  const smooth = isPlaceTile(kind); // the six places are drawn, the rest is pixel blocks
  canvas.width = canvas.height = smooth ? 128 : 16;
  const ctx = canvas.getContext('2d');
  if (smooth) paintPlaceTile(ctx, kind, 0, 0, 128);
  else drawPixelBlock(ctx, kind);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  // Mipmapped min filter keeps the pixel look up close but stops distant floors shimmering.
  tex.minFilter = smooth ? THREE.LinearMipmapLinearFilter : THREE.NearestMipmapLinearFilter;
  tex.anisotropy = 4;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.isShared = true; // cached: never disposed with a mesh
  TEXTURE_CACHE.set(key, tex);
  return tex;
}

function fillNoisyPixels(ctx, baseHex, variance = 0.14, seed = 1) {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = (hash2D(x, y, seed) - 0.5) * 2 * variance;
      ctx.fillStyle = shadeHex(baseHex, 1 + n);
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function drawBevelBorder(ctx, lightHex, darkHex) {
  ctx.fillStyle = lightHex;
  ctx.fillRect(0, 0, 16, 1);
  ctx.fillRect(0, 0, 1, 16);
  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 15, 16, 1);
  ctx.fillRect(15, 0, 1, 16);
}

function paintPixelMap(ctx, rows, palette) {
  for (let y = 0; y < 16; y++) {
    const row = rows[y];
    for (let x = 0; x < 16; x++) {
      const col = palette[row[x]];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

export function drawPixelBlock(ctx, kind) {
  switch (kind) {
    case 'dark_core_floor': {
      // The lakeshore of stage 10: Wet Canyon Slate, Moss Tufts & Shallow Water Seams
      fillNoisyPixels(ctx, '#334155', 0.14, 100);
      drawBevelBorder(ctx, '#475569', '#1e293b');
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 7, 16, 2);
      ctx.fillRect(7, 0, 2, 16);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(3, 7, 3, 1);
      ctx.fillRect(11, 8, 3, 1);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(2, 2, 2, 2);
      ctx.fillRect(11, 12, 3, 2);
      break;
    }
    case 'cat_wool': {
      fillNoisyPixels(ctx, '#d97724', 0.16, 160);
      ctx.fillStyle = '#9c4a13';
      ctx.fillRect(0, 3, 16, 2);
      ctx.fillRect(0, 10, 16, 2);
      drawBevelBorder(ctx, '#f59e0b', '#7c370b');
      break;
    }
    case 'zero_day_floor': {
      fillNoisyPixels(ctx, '#0b1324', 0.12, 180);
      drawBevelBorder(ctx, '#00f5ff', '#04070e');
      ctx.fillStyle = '#8cff00';
      ctx.fillRect(2, 2, 3, 1);
      ctx.fillRect(2, 2, 1, 3);
      ctx.fillRect(11, 13, 3, 1);
      ctx.fillRect(13, 11, 1, 3);
      break;
    }
    case 'white_void_floor': {
      fillNoisyPixels(ctx, '#f2efe8', 0.03, 185);
      drawBevelBorder(ctx, '#ffffff', '#cbd5e1');
      break;
    }
    case 'trophy_floor': {
      fillNoisyPixels(ctx, '#122b54', 0.1, 190);
      drawBevelBorder(ctx, '#ffd54a', '#09162e');
      ctx.fillStyle = 'rgba(255, 213, 74, 0.35)';
      ctx.fillRect(6, 6, 4, 4);
      break;
    }
    case 'anvil_iron': {
      fillNoisyPixels(ctx, '#334155', 0.16, 210);
      drawBevelBorder(ctx, '#64748b', '#0f172a');
      break;
    }
    case 'rocket_corp_floor': {
      fillNoisyPixels(ctx, '#cbd5e1', 0.06, 250);
      drawBevelBorder(ctx, '#f1f5f9', '#64748b');
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, 7, 16, 1);
      ctx.fillRect(7, 0, 1, 16);
      ctx.fillStyle = '#475569';
      ctx.fillRect(2, 2, 1, 1);
      ctx.fillRect(13, 2, 1, 1);
      ctx.fillRect(2, 13, 1, 1);
      ctx.fillRect(13, 13, 1, 1);
      break;
    }
    case 'rocket_corp_hazard': {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#111827';
      for (let x = -16; x < 32; x += 6) {
        for (let y = 0; y < 16; y++) {
          const sx = x + y;
          if (sx >= 0 && sx < 16) {
            ctx.fillRect(sx, y, 3, 1);
          }
        }
      }
      break;
    }
    // Stages 28 to 31, in the colours of our_apps.js
    case 'video_studio_floor': {
      fillNoisyPixels(ctx, '#241c40', 0.07, 305);
      drawBevelBorder(ctx, '#3b3066', '#17122a');
      ctx.fillStyle = '#8f7ad6';
      ctx.fillRect(1, 14, 10, 1);
      ctx.fillStyle = '#fff6dc';
      ctx.fillRect(11, 14, 2, 1);
      ctx.fillStyle = '#4a3d78';
      ctx.fillRect(13, 14, 2, 1);
      break;
    }
    case 'browser_cache_floor': {
      fillNoisyPixels(ctx, '#213157', 0.06, 315);
      drawBevelBorder(ctx, '#33487c', '#152038');
      // A row of doors, one of them open
      ctx.fillStyle = '#2c4070';
      ctx.fillRect(3, 5, 4, 7);
      ctx.fillRect(9, 5, 4, 7);
      ctx.fillStyle = '#d9a640';
      ctx.fillRect(12, 6, 1, 6);
      ctx.fillStyle = '#152038';
      ctx.fillRect(6, 8, 1, 1);
      break;
    }
    case 'music_player_floor': {
      fillNoisyPixels(ctx, '#1c1133', 0.07, 325);
      drawBevelBorder(ctx, '#33225e', '#120a22');
      const eqHeights = [4, 9, 6, 11];
      for (let i = 0; i < 4; i++) {
        const bx = 2 + i * 3;
        const bh = eqHeights[i];
        ctx.fillStyle = '#3f2a7d';
        ctx.fillRect(bx, 14 - bh, 2, bh);
        ctx.fillStyle = '#a98448';
        ctx.fillRect(bx, 13 - bh, 2, 1);
      }
      break;
    }
    case 'slides_floor': {
      fillNoisyPixels(ctx, '#fbf6ea', 0.03, 335);
      drawBevelBorder(ctx, '#ffffff', '#ded3ba');
      ctx.fillStyle = '#ebe2cd';
      ctx.fillRect(0, 7, 16, 1);
      ctx.fillRect(7, 0, 1, 16);
      ctx.fillStyle = '#ffc24a';
      ctx.fillRect(2, 2, 3, 2);
      ctx.fillStyle = '#9b7bff';
      ctx.fillRect(12, 12, 2, 2);
      break;
    }
    case 'rocket_plaza_asphalt': {
      fillNoisyPixels(ctx, '#1e2430', 0.14, 445);
      // Concrete road expansion joints
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 16, 1);
      ctx.fillRect(0, 0, 1, 16);
      // Subtle yellow security lane dash & cyan guide reflection
      ctx.fillStyle = '#facc15';
      ctx.fillRect(3, 7, 7, 2);
      ctx.fillStyle = '#334155';
      ctx.fillRect(2, 2, 12, 1);
      ctx.fillRect(2, 13, 12, 1);
      break;
    }
    default: {
      fillNoisyPixels(ctx, '#334155', 0.14, 999);
      drawBevelBorder(ctx, '#64748b', '#1e293b');
      break;
    }
  }
}

export function getThemeFloorTextureKey(theme, isWhiteVoid = false) {
  if (isWhiteVoid) return 'white_void_floor';
  if (PLACE_LOOKS[theme]) return PLACE_LOOKS[theme].floor;
  switch (theme) {
    case 'dark_core': return 'dark_core_floor';
    case 'ice_caves': return 'ice_cube';
    case 'desert_pyramid': return 'sand_brick';
    case 'the_sift': return 'sift_floor';
    case 'video_studio': return 'video_studio_floor';
    case 'browser_cache': return 'browser_cache_floor';
    case 'music_player': return 'music_player_floor';
    case 'slides': return 'slides_floor';
    case 'rocket_corp_exterior': return 'rocket_plaza_asphalt';
    case 'rocket_corp': return 'rocket_corp_floor';
    case 'zero_day': return 'zero_day_floor';
    case 'trophy': return 'trophy_floor';
    default: return 'zero_day_floor';
  }
}
