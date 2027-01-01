import * as THREE from '../lib/three.module.min.js';
import { isPlaceTile, paintPlaceTile } from './place_tiles.js?v=1.4';
import { PLACE_LOOKS } from './place_looks.js?v=1.4';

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
  const smooth = isPlaceTile(kind); // the rooms and blocks are drawn; iron and the white void are pixels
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
    case 'white_void_floor': {
      fillNoisyPixels(ctx, '#f2efe8', 0.03, 185);
      drawBevelBorder(ctx, '#ffffff', '#cbd5e1');
      break;
    }
    case 'anvil_iron': {
      fillNoisyPixels(ctx, '#334155', 0.16, 210);
      drawBevelBorder(ctx, '#64748b', '#0f172a');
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
  return isWhiteVoid ? 'white_void_floor' : (PLACE_LOOKS[theme] || PLACE_LOOKS.desktop).floor;
}
