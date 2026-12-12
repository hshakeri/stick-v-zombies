// ============================================================================
// Stick vs Zombies — 2D Expanded Arenas, Floating Islands, Lava Hazards,
// 30-Block Voxel Builder Renderer & Boss Telegraph Overlays
// ============================================================================

import {
  ISLAND_FLOOR_BOUNDS,
  getHazardBurnTopY,
  isOpenEdgeTheme
} from '../3d/js/physics3d.js?v=10.8';
import { getSiftTide, mixTideValue, SIFT_TIDES } from '../3d/js/stage_toy_fx.js?v=1.0';
import { laserWarmup } from '../3d/js/hazard_ai.js?v=1.3';
import { strokeTelegraph, telegraphPalette } from '../3d/js/telegraph_palette.js?v=1.0';

export const CREATIVE_BLOCK_TYPES_2D = Object.freeze([
  'command_block',
  'obsidian',
  'gold_block',
  'tnt_block',
  'lucky_block',
  'grass_block',
  'cobblestone',
  'stone_bricks',
  'packed_ice',
  'blue_ice',
  'sandstone',
  'chiseled_sandstone',
  'terracotta_orange',
  'far_lands_stone',
  'glitch_bedrock',
  'sift_grass',
  'sift_wood',
  'siftite_ore',
  'oak_planks',
  'crafting_table',
  'purpur_block',
  'holystone',
  'rocket_corp_wall',
  'sculk',
  'deepslate_tiles',
  'pale_moss',
  'pale_oak_log',
  'creaking_heart',
  'sketch_block',
  'lava'
]);

const BLOCK_PALETTES = Object.freeze({
  command_block: { base: '#c87d4b', dark: '#78421e', light: '#e7a16c', border: '#3b2110', accent: '#38bdf8' },
  obsidian: { base: '#160e26', dark: '#08040f', light: '#3b1f5e', border: '#090512', accent: '#7e22ce' },
  gold_block: { base: '#eab308', dark: '#a16207', light: '#fef08a', border: '#713f12', accent: '#ffffff' },
  tnt_block: { base: '#dc2626', dark: '#991b1b', light: '#ef4444', border: '#450a0a', accent: '#f8fafc' },
  lucky_block: { base: '#f59e0b', dark: '#b45309', light: '#fef08a', border: '#78350f', accent: '#ffffff' },
  grass_block: { base: '#86592d', dark: '#5c3c1e', light: '#4ade80', border: '#3e2712', accent: '#22c55e' },
  cobblestone: { base: '#64748b', dark: '#334155', light: '#cbd5e1', border: '#1e293b', accent: '#94a3b8' },
  stone_bricks: { base: '#78828f', dark: '#47505c', light: '#aeb7c2', border: '#2a3038', accent: '#4ade80' },
  packed_ice: { base: '#7dd3fc', dark: '#0284c7', light: '#e0f2fe', border: '#0369a1', accent: '#bae6fd' },
  blue_ice: { base: '#2563eb', dark: '#1e3a8a', light: '#7dd3fc', border: '#172554', accent: '#38bdf8' },
  sandstone: { base: '#e2c78c', dark: '#9e7a42', light: '#f5e6bf', border: '#78572a', accent: '#ebd5a3' },
  chiseled_sandstone: { base: '#dfc184', dark: '#7c5a28', light: '#f5e6bf', border: '#6b4d22', accent: '#c8a466' },
  terracotta_orange: { base: '#b95826', dark: '#733010', light: '#e0854a', border: '#5c240a', accent: '#d47138' },
  far_lands_stone: { base: '#64707d', dark: '#1e293b', light: '#86efac', border: '#0f172a', accent: '#e879f9' },
  glitch_bedrock: { base: '#272a30', dark: '#090b10', light: '#94a3b8', border: '#05070c', accent: '#d946ef' },
  sift_grass: { base: '#2e2438', dark: '#1a1224', light: '#f472b6', border: '#130e1c', accent: '#fb923c' },
  sift_wood: { base: '#e8edf5', dark: '#94a3b8', light: '#ffffff', border: '#64748b', accent: '#5eead4' },
  siftite_ore: { base: '#282035', dark: '#130e1c', light: '#5eead4', border: '#0f0a17', accent: '#ec4899' },
  oak_planks: { base: '#b88b4a', dark: '#785224', light: '#d9ae6a', border: '#5c3a18', accent: '#eab308' },
  crafting_table: { base: '#b88b4a', dark: '#5c3a18', light: '#d9ae6a', border: '#3b2110', accent: '#cbd5e1' },
  purpur_block: { base: '#a87ca8', dark: '#6b426b', light: '#d8b4d8', border: '#4a254a', accent: '#f5d0fe' },
  holystone: { base: '#cbd5e1', dark: '#64748b', light: '#f1f5f9', border: '#475569', accent: '#facc15' },
  rocket_corp_wall: { base: '#475569', dark: '#1e293b', light: '#94a3b8', border: '#0f172a', accent: '#ff6b00' },
  sculk: { base: '#06141f', dark: '#02080d', light: '#0d3b4c', border: '#042f3e', accent: '#22d3ee' },
  deepslate_tiles: { base: '#272c35', dark: '#11151a', light: '#3f4756', border: '#090b0e', accent: '#52525b' },
  pale_moss: { base: '#9ea6ae', dark: '#6e767f', light: '#c5ccd3', border: '#4b525a', accent: '#cfd6dc' },
  pale_oak_log: { base: '#6e747d', dark: '#494e56', light: '#9aa1ab', border: '#2f3339', accent: '#f97316' },
  creaking_heart: { base: '#3b3f46', dark: '#23262b', light: '#686d75', border: '#181a1f', accent: '#f97316' },
  sketch_block: { base: '#f8fafc', dark: '#cbd5e1', light: '#ffffff', border: '#1e293b', accent: '#ff7700' },
  lava: { base: '#ea580c', dark: '#9a3412', light: '#facc15', border: '#7c2d12', accent: '#fef08a' }
});

export function getBlockPalette2D(texKey) {
  return BLOCK_PALETTES[texKey] || BLOCK_PALETTES.obsidian;
}

const VOXEL_SPRITE_CACHE_2D = new Map();

function hashTexel2D(tx, ty, seed = 1) {
  let h = Math.imul(tx * 374761393 + ty * 668265263 + seed * 1442695041, 0x9E3779B1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85EBCA6B);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967295;
}

function shadeHex2D(hex, factor) {
  const num = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((num & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

// Paints an authentic 16x16 Minecraft / AvM / AvA pixel-art voxel face into [ox, oy, size, size]
export function paintVoxelBlockPixels2D(ctx, texKey, ox = 0, oy = 0, size = 64) {
  const p = size / 16;
  const px = (tx, ty, tw = 1, th = 1, col = null) => {
    if (col) ctx.fillStyle = col;
    ctx.fillRect(ox + tx * p, oy + ty * p, tw * p, th * p);
  };
  const fillNoise = (baseHex, variance, seed) => {
    for (let ty = 0; ty < 16; ty++) {
      for (let tx = 0; tx < 16; tx++) {
        const n = (hashTexel2D(tx, ty, seed) - 0.5) * 2 * variance;
        px(tx, ty, 1, 1, shadeHex2D(baseHex, 1 + n));
      }
    }
  };
  const bevel = (lightHex, darkHex) => {
    px(0, 0, 16, 1, lightHex);
    px(0, 0, 1, 16, lightHex);
    px(0, 15, 16, 1, darkHex);
    px(15, 0, 1, 16, darkHex);
  };
  const paintMap = (rows, palette) => {
    for (let ty = 0; ty < 16; ty++) {
      const row = rows[ty];
      for (let tx = 0; tx < 16; tx++) {
        const col = palette[row[tx]];
        if (col) px(tx, ty, 1, 1, col);
      }
    }
  };

  switch (texKey) {
    case 'command_block': {
      fillNoise('#c87d4b', 0.14, 110);
      bevel('#e7a16c', '#78421e');
      // Metallic plate seams & corner bolts
      px(7, 1, 2, 3, '#9c592d');
      px(7, 12, 2, 3, '#9c592d');
      px(1, 7, 3, 2, '#9c592d');
      px(12, 7, 3, 2, '#9c592d');
      for (const [bx, by] of [[2, 2], [13, 2], [2, 13], [13, 13]]) {
        px(bx, by, 1, 1, '#5c3116');
      }
      // Chamfered octagonal dark-slate control housing
      px(5, 3, 6, 10, '#3b2a1e');
      px(3, 5, 10, 6, '#3b2a1e');
      px(4, 4, 8, 8, '#261b13');
      // Iconic multicolor Command Block pixel buttons
      px(5, 5, 2, 2, '#ffaa33');
      px(9, 5, 2, 2, '#5ce1e6');
      px(5, 9, 2, 2, '#ff5757');
      px(9, 9, 2, 2, '#7ed957');
      px(7, 7, 2, 2, '#fef08a');
      break;
    }
    case 'obsidian': {
      // Authentic Minecraft volcanic obsidian: interlocking dark-indigo/black glass boulders + violet/amethyst glints
      paintMap([
        '2233112233112210',
        '2453101245310120',
        '3564200136421010',
        '1342112213212320',
        '0110245300124531',
        '1221356411235641',
        '2432134223113420',
        '3541001134200110',
        '1320123212101231',
        '0112356400123542',
        '1233466521234652',
        '2454245332123431',
        '1342012123001210',
        '0121124531123420',
        '1232235642234530',
        '0010011210011210'
      ], {
        '0': '#07040e',
        '1': '#120a21',
        '2': '#1f1238',
        '3': '#311b59',
        '4': '#4c1d95',
        '5': '#6d28d9',
        '6': '#a855f7'
      });
      break;
    }
    case 'gold_block': {
      // Authentic Minecraft Block of Gold: lustrous diagonal metallic bullion sheen + beveled ingot rim
      const bandCols = ['#b45309', '#ca8a04', '#eab308', '#facc15', '#fde047', '#fef08a', '#ffffff'];
      for (let ty = 0; ty < 16; ty++) {
        for (let tx = 0; tx < 16; tx++) {
          const d = tx + ty;
          let idx = 2;
          if (d >= 8 && d <= 10) idx = d === 9 ? 6 : 5;
          else if (d === 7 || d === 11) idx = 4;
          else if (d >= 19 && d <= 21) idx = d === 20 ? 5 : 4;
          else if (d >= 25) idx = 0;
          else if (d >= 15 && d <= 17) idx = 1;
          else idx = 3;
          const n = (hashTexel2D(tx, ty, 115) - 0.5) * 0.08;
          px(tx, ty, 1, 1, shadeHex2D(bandCols[idx], 1 + n));
        }
      }
      bevel('#fef9c3', '#92400e');
      px(1, 1, 14, 1, '#fde047');
      px(1, 1, 1, 14, '#fde047');
      px(1, 14, 14, 1, '#b45309');
      px(14, 1, 1, 14, '#b45309');
      break;
    }
    case 'tnt_block': {
      // 4 cylindrical bundled dynamite sticks ([0..3], [4..7], [8..11], [12..15])
      const stickShade = ['#b91c1c', '#f87171', '#dc2626', '#7f1d1d'];
      for (let tx = 0; tx < 16; tx++) {
        const baseCol = stickShade[tx % 4];
        for (let ty = 0; ty < 16; ty++) {
          const n = (hashTexel2D(tx, ty, 220) - 0.5) * 0.1;
          px(tx, ty, 1, 1, shadeHex2D(baseCol, 1 + n));
        }
      }
      // Top & bottom gunpowder crimp bands + fuse cords
      px(0, 0, 16, 1, '#450a0a');
      px(0, 15, 16, 1, '#450a0a');
      for (let tx = 1; tx < 16; tx += 4) {
        px(tx, 0, 2, 1, '#d6d3d1');
        px(tx, 15, 2, 1, '#7f1d1d');
      }
      // Crisp centered white paper wrapper + symmetric T N T pixel lettering
      px(0, 5, 16, 6, '#f8fafc');
      px(0, 5, 16, 1, '#e2e8f0');
      px(0, 10, 16, 1, '#cbd5e1');
      // Left 'T' (x = 1..3)
      px(1, 6, 3, 1, '#111827');
      px(2, 7, 1, 3, '#111827');
      // Center 'N' (x = 6..9)
      px(6, 6, 1, 4, '#111827');
      px(7, 7, 1, 1, '#111827');
      px(8, 8, 1, 1, '#111827');
      px(9, 6, 1, 4, '#111827');
      // Right 'T' (x = 12..14)
      px(12, 6, 3, 1, '#111827');
      px(13, 7, 1, 3, '#111827');
      break;
    }
    case 'lucky_block': {
      // Lustrous amber-gold Lucky Block with corner rivets and bold shadowed '?'
      for (let ty = 0; ty < 16; ty++) {
        for (let tx = 0; tx < 16; tx++) {
          const d = (tx + ty) % 9;
          const base = d < 2 ? '#fde047' : (d < 5 ? '#fbbf24' : '#f59e0b');
          const n = (hashTexel2D(tx, ty, 170) - 0.5) * 0.08;
          px(tx, ty, 1, 1, shadeHex2D(base, 1 + n));
        }
      }
      bevel('#fef9c3', '#92400e');
      for (const [rx, ry] of [[2, 2], [13, 2], [2, 13], [13, 13]]) {
        px(rx, ry, 1, 1, '#78350f');
      }
      // Drop shadow for '?'
      px(6, 3, 6, 2, '#92400e');
      px(5, 5, 2, 2, '#92400e');
      px(10, 5, 2, 3, '#92400e');
      px(8, 8, 3, 2, '#92400e');
      px(8, 10, 2, 1, '#92400e');
      px(8, 12, 2, 2, '#92400e');
      // Crisp white '?'
      px(5, 2, 6, 2, '#ffffff');
      px(4, 4, 2, 2, '#ffffff');
      px(9, 4, 2, 3, '#ffffff');
      px(7, 7, 3, 2, '#ffffff');
      px(7, 9, 2, 1, '#ffffff');
      px(7, 11, 2, 2, '#ffffff');
      break;
    }
    case 'stone_bricks': {
      // Authentic Minecraft Stronghold Stone Bricks: 2 staggered courses, dark mortar, bevels, cracks & moss
      fillNoise('#78828f', 0.1, 219);
      // Horizontal mortar seams (y = 0, y = 8) + vertical offset joints (x = 0 on top course, x = 8 on bottom course)
      px(0, 0, 16, 1, '#374151');
      px(0, 8, 16, 1, '#374151');
      px(0, 0, 1, 8, '#374151');
      px(8, 8, 1, 8, '#374151');
      // Crisp top/left highlights & bottom/right shadows on each stone brick
      px(1, 1, 14, 1, '#aeb7c2');
      px(1, 1, 1, 6, '#aeb7c2');
      px(1, 7, 15, 1, '#4b5563');
      px(15, 1, 1, 7, '#4b5563');
      px(0, 9, 7, 1, '#aeb7c2');
      px(9, 9, 6, 1, '#aeb7c2');
      px(9, 9, 1, 6, '#aeb7c2');
      px(0, 15, 8, 1, '#4b5563');
      px(9, 15, 7, 1, '#4b5563');
      px(7, 9, 1, 7, '#4b5563');
      // Subtle Stronghold crack fissure & mossy emerald creeping seam
      px(5, 3, 1, 2, '#374151');
      px(6, 5, 1, 2, '#374151');
      px(11, 8, 3, 1, '#15803d');
      px(12, 9, 2, 1, '#22c55e');
      px(2, 8, 2, 1, '#16a34a');
      break;
    }
    case 'packed_ice': {
      // Glacial cyan-blue Packed Ice with diagonal crystalline highlights & frost bevel
      fillNoise('#7dd3fc', 0.1, 455);
      px(1, 3, 4, 2, '#38bdf8');
      px(9, 8, 5, 2, '#38bdf8');
      px(3, 12, 6, 2, '#38bdf8');
      for (let i = 0; i < 6; i++) {
        px(2 + i, 1 + i, 2, 1, '#bae6fd');
        px(8 + Math.min(6, i), 5 + i, 2, 1, '#bae6fd');
      }
      px(2, 2, 3, 1, '#e0f2fe');
      px(10, 4, 3, 1, '#e0f2fe');
      px(4, 10, 2, 1, '#e0f2fe');
      bevel('#e0f2fe', '#0284c7');
      break;
    }
    case 'blue_ice': {
      // Compressed deep sapphire-cyan Blue Ice with bright electric crystal streaks
      fillNoise('#2563eb', 0.12, 465);
      px(1, 5, 5, 3, '#1d4ed8');
      px(8, 10, 6, 3, '#1d4ed8');
      for (let i = 0; i < 7; i++) {
        px(1 + i, 2 + i, 2, 1, '#38bdf8');
        px(7 + i, 1 + i, 2, 1, '#38bdf8');
      }
      px(3, 3, 3, 1, '#7dd3fc');
      px(10, 6, 3, 1, '#7dd3fc');
      px(5, 11, 4, 1, '#7dd3fc');
      px(4, 3, 1, 1, '#f0f9ff');
      px(11, 6, 1, 1, '#f0f9ff');
      px(7, 11, 1, 1, '#f0f9ff');
      bevel('#7dd3fc', '#1e3a8a');
      break;
    }
    case 'sandstone': {
      // Warm layered Minecraft Desert Sandstone with smooth cap & sedimentary strata
      fillNoise('#e2c78c', 0.09, 485);
      px(0, 0, 16, 4, '#ebd5a3');
      px(0, 4, 16, 1, '#c9a66b');
      px(0, 10, 16, 1, '#c9a66b');
      px(3, 6, 3, 1, '#b89052');
      px(10, 7, 4, 1, '#b89052');
      px(2, 12, 4, 1, '#b89052');
      px(9, 13, 3, 1, '#b89052');
      px(1, 1, 6, 1, '#f5e6bf');
      px(9, 2, 5, 1, '#f5e6bf');
      px(5, 8, 3, 1, '#f5e6bf');
      bevel('#f5e6bf', '#9e7a42');
      break;
    }
    case 'chiseled_sandstone': {
      // Iconic Minecraft Chiseled Sandstone featuring the carved Creeper-face temple relief
      fillNoise('#dfc184', 0.07, 495);
      px(0, 0, 16, 2, '#f3e2b7');
      px(0, 14, 16, 1, '#f3e2b7');
      px(0, 2, 16, 1, '#9c7840');
      px(0, 13, 16, 1, '#9c7840');
      px(2, 4, 12, 8, '#c8a466');
      px(4, 5, 2, 2, '#7c5a28');
      px(10, 5, 2, 2, '#7c5a28');
      px(6, 7, 4, 2, '#7c5a28');
      px(5, 9, 6, 2, '#7c5a28');
      px(5, 10, 2, 2, '#7c5a28');
      px(9, 10, 2, 2, '#7c5a28');
      px(3, 4, 10, 1, '#f5e6bf');
      bevel('#f5e6bf', '#8c6934');
      break;
    }
    case 'terracotta_orange': {
      // Classic Minecraft Desert Pyramid Orange Terracotta ceramic tile
      fillNoise('#b95826', 0.09, 505);
      px(1, 1, 14, 2, '#d47138');
      px(2, 6, 5, 1, '#d47138');
      px(9, 11, 4, 1, '#d47138');
      px(3, 4, 4, 1, '#8a3d17');
      px(10, 8, 3, 1, '#8a3d17');
      px(2, 13, 12, 1, '#8a3d17');
      bevel('#e0854a', '#733010');
      break;
    }
    case 'far_lands_stone': {
      // Glitched Minecraft Far Lands Swiss-Cheese Strata: fractured stone/dirt/grass + cyan/magenta overflow seams
      fillNoise('#64707d', 0.14, 525);
      px(0, 0, 10, 3, '#4d9b2a');
      px(12, 0, 4, 2, '#4d9b2a');
      px(0, 3, 9, 2, '#85532f');
      px(11, 2, 5, 3, '#85532f');
      // Iconic Far Lands dark Swiss-cheese tunnel pockets
      px(2, 6, 4, 3, '#0f172a');
      px(10, 7, 4, 2, '#0f172a');
      px(5, 11, 5, 3, '#0f172a');
      // Coordinate-overflow magenta & cyan pixel-shear seams
      px(1, 5, 5, 1, '#e879f9');
      px(9, 10, 5, 1, '#e879f9');
      px(7, 6, 3, 1, '#22d3ee');
      px(2, 13, 4, 1, '#22d3ee');
      px(12, 13, 3, 1, '#22d3ee');
      bevel('#86efac', '#1e293b');
      break;
    }
    case 'glitch_bedrock': {
      // Corrupted Far Lands Bedrock with jagged static & magenta/cyan overflow rift veins
      fillNoise('#272a30', 0.24, 535);
      px(1, 2, 5, 3, '#090b10');
      px(9, 5, 5, 4, '#090b10');
      px(3, 10, 6, 4, '#090b10');
      px(6, 1, 4, 2, '#94a3b8');
      px(1, 7, 5, 2, '#94a3b8');
      px(10, 11, 4, 2, '#94a3b8');
      px(4, 5, 4, 1, '#d946ef');
      px(11, 9, 3, 1, '#d946ef');
      px(8, 3, 3, 1, '#38bdf8');
      px(2, 13, 5, 1, '#38bdf8');
      bevel('#64748b', '#05070c');
      break;
    }
    case 'sift_grass': {
      // The Sift Singer's Meadow Turf: vibrant pink & coral-orange infrared grass over dark Siftslate soil
      fillNoise('#2e2438', 0.14, 545);
      px(0, 0, 16, 4, '#ec4899');
      px(0, 0, 16, 2, '#f472b6');
      px(1, 4, 3, 2, '#f472b6');
      px(6, 4, 4, 3, '#f472b6');
      px(12, 4, 3, 2, '#f472b6');
      px(3, 1, 4, 2, '#fb923c');
      px(10, 0, 4, 2, '#fb923c');
      px(7, 4, 2, 2, '#fb923c');
      px(2, 10, 2, 1, '#2dd4bf');
      px(11, 12, 2, 1, '#2dd4bf');
      px(5, 9, 3, 2, '#1e1628');
      px(12, 8, 3, 2, '#1e1628');
      bevel('#f9a8d4', '#1a1224');
      break;
    }
    case 'sift_wood': {
      // Pale White-Barked Sift Tree Timber with soft lilac grain & teal-blossom flecks
      fillNoise('#e8edf5', 0.08, 555);
      px(2, 0, 2, 16, '#cbd5e1');
      px(8, 0, 1, 16, '#cbd5e1');
      px(13, 0, 2, 16, '#cbd5e1');
      px(4, 0, 2, 16, '#ffffff');
      px(10, 0, 2, 16, '#ffffff');
      px(1, 4, 4, 1, '#94a3b8');
      px(9, 10, 5, 1, '#94a3b8');
      px(5, 6, 2, 2, '#f9a8d4');
      px(11, 2, 2, 2, '#5eead4');
      bevel('#ffffff', '#94a3b8');
      break;
    }
    case 'siftite_ore': {
      // Deep Siftslate studded with glowing Charoite (rose-pink) & Siftite (teal-cyan) crystal clusters
      fillNoise('#282035', 0.16, 565);
      px(0, 7, 16, 1, '#161120');
      px(8, 0, 1, 16, '#161120');
      px(2, 2, 4, 4, '#14b8a6');
      px(10, 9, 4, 4, '#14b8a6');
      px(3, 3, 2, 2, '#5eead4');
      px(11, 10, 2, 2, '#5eead4');
      px(10, 2, 3, 3, '#ec4899');
      px(2, 10, 4, 3, '#ec4899');
      px(11, 3, 1, 1, '#fbcfe8');
      px(3, 11, 2, 1, '#fbcfe8');
      bevel('#5eead4', '#130e1c');
      break;
    }
    case 'purpur_block': {
      // Authentic Minecraft Purpur Block: 4x4 grid of 4x4 End City chorus-lavender tiles
      fillNoise('#a879a8', 0.1, 235);
      for (let qy = 0; qy < 16; qy += 4) {
        for (let qx = 0; qx < 16; qx += 4) {
          px(qx, qy, 4, 1, '#d8b4d8');
          px(qx, qy, 1, 4, '#d8b4d8');
          px(qx, qy + 3, 4, 1, '#6b426b');
          px(qx + 3, qy, 1, 4, '#6b426b');
          if (((qx + qy) / 4) % 2 === 1) {
            px(qx + 1, qy + 1, 2, 2, '#b589b5');
          }
        }
      }
      break;
    }
    case 'holystone': {
      // Authentic Aether Mossy Holystone: organic interlocking pale cobblestones + golden ambrosium moss seams
      paintMap([
        '3332033332033320',
        '3442034432034320',
        '2211023321022110',
        '0000101100100001',
        '3320334432033432',
        '4420344321034432',
        '2110221105602211',
        '0015600016510000',
        '3325333201033432',
        '4320344203324431',
        '2110233103422210',
        '0001011056210001',
        '3432033263103342',
        '4431034200013442',
        '2210122103322211',
        '0100001002110010'
      ], {
        '0': '#64748b',
        '1': '#94a3b8',
        '2': '#cbd5e1',
        '3': '#e2e8f0',
        '4': '#f8fafc',
        '5': '#eab308',
        '6': '#fef08a'
      });
      break;
    }
    case 'rocket_corp_wall': {
      // AvA Rocket Corp ("The Box") Brushed-Titanium Containment Armor & Rocket Chevron
      for (let ty = 0; ty < 16; ty++) {
        for (let tx = 0; tx < 16; tx++) {
          const sheen = ((tx + ty) % 7 === 0) ? '#64748b' : '#475569';
          const n = (hashTexel2D(tx, ty, 252) - 0.5) * 0.06;
          px(tx, ty, 1, 1, shadeHex2D(sheen, 1 + n));
        }
      }
      bevel('#94a3b8', '#0f172a');
      // Top & bottom orange/slate containment hazard trim
      for (let tx = 2; tx < 14; tx += 4) {
        px(tx, 1, 2, 1, '#ff6b00');
        px(tx + 2, 1, 2, 1, '#1e293b');
        px(tx, 14, 2, 1, '#ff6b00');
        px(tx + 2, 14, 2, 1, '#1e293b');
      }
      // Recessed center octagon & Rocket Corp cursor-arrow glyph
      px(3, 3, 10, 10, '#1e293b');
      px(4, 4, 8, 8, '#0f172a');
      px(7, 4, 2, 2, '#ff6b00');
      px(6, 6, 4, 4, '#f8fafc');
      px(7, 7, 2, 2, '#38bdf8');
      px(5, 9, 2, 2, '#cbd5e1');
      px(9, 9, 2, 2, '#cbd5e1');
      px(7, 10, 2, 2, '#ff6b00');
      for (const [bx, by] of [[2, 3], [13, 3], [2, 12], [13, 12]]) {
        px(bx, by, 1, 1, '#cbd5e1');
      }
      break;
    }
    case 'sculk': {
      // Authentic Minecraft Deep Dark Sculk: organic abyssal biomass + scattered non-collinear soul-cyan stars
      paintMap([
        '2100122100121001',
        '1231011002310012',
        '0153000123421001',
        '0021010012100120',
        '1000134100010252',
        '2100246201000131',
        '1210123100121000',
        '0001000012342001',
        '0123100123531012',
        '1245201001210023',
        '0123100010001242',
        '0001001231001363',
        '1000012452100131',
        '2101001231010010',
        '1232100010021001',
        '0121001100122100'
      ], {
        '0': '#030b12',
        '1': '#061621',
        '2': '#0b2636',
        '3': '#0e4f68',
        '4': '#06b6d4',
        '5': '#22d3ee',
        '6': '#a5f3fc'
      });
      break;
    }
    case 'deepslate_tiles': {
      // Authentic Minecraft Deepslate Tiles: 4 staggered courses of chiseled slate tiles
      fillNoise('#2f3744', 0.1, 265);
      const courses = [
        { y: 0, joints: [7, 15] },
        { y: 4, joints: [3, 11] },
        { y: 8, joints: [6, 14] },
        { y: 12, joints: [2, 10] }
      ];
      for (const { y, joints } of courses) {
        // Horizontal mortar shadow at bottom of 4px tile course
        px(0, y + 3, 16, 1, '#11151c');
        // Chiseled top highlight across course
        px(0, y, 16, 1, '#586477');
        for (const jx of joints) {
          // Vertical mortar joint
          px(jx, y, 1, 4, '#11151c');
          // Left-edge chiseled highlight on next tile
          const nx = (jx + 1) % 16;
          px(nx, y, 1, 3, '#6b788d');
          // Right-edge shadow before joint
          const sx = (jx + 15) % 16;
          px(sx, y + 1, 1, 2, '#1e242e');
        }
      }
      break;
    }
    case 'pale_moss': {
      // Authentic Pale Garden Pale Moss Block: organic velvety silver-ash lichen tufts & hollows
      paintMap([
        '2332123443212332',
        '3443212343101233',
        '2332101221112343',
        '1221222112323442',
        '2343343223432331',
        '3454344312321121',
        '2343223201110012',
        '1121112112221233',
        '1232233223432344',
        '2343345434431233',
        '2332234322320122',
        '1121012111100123',
        '2232123322212343',
        '3443234543323442',
        '2332123432212231',
        '1121011211001121'
      ], {
        '0': '#646c75',
        '1': '#7c858e',
        '2': '#969fa8',
        '3': '#aeb7c0',
        '4': '#c7cfd7',
        '5': '#e2e8f0'
      });
      break;
    }
    case 'pale_oak_log': {
      // Authentic Pale Oak Bark: interlocking jagged vertical ash-grey bark ridges & gnarled fissures
      paintMap([
        '1342023431024431',
        '1342023421024321',
        '0231012320123320',
        '0232102310134310',
        '1343101210244210',
        '1443200011243201',
        '1342100021133101',
        '0232101232022102',
        '0233212342012213',
        '1344212443101223',
        '1343201343100012',
        '0232101232010012',
        '0122112331012223',
        '1233212442123433',
        '1344201343123442',
        '1233101232112332'
      ], {
        '0': '#2d3138',
        '1': '#494f59',
        '2': '#68707c',
        '3': '#88919e',
        '4': '#aeb6c2'
      });
      break;
    }
    case 'creaking_heart': {
      // Authentic Creaking Heart: split dark Pale Oak bark clasping branching glowing amber resin veins
      paintMap([
        '1210210340120121',
        '1201200453021021',
        '0102103564012010',
        '0112034675302110',
        '1221045786401221',
        '1210357898640121',
        '0000124798520000',
        '0011103687401110',
        '0122035798630220',
        '1210046898740011',
        '1201035787530101',
        '0102104676401200',
        '0112103564301210',
        '1221000453001221',
        '1210210340120121',
        '0110220030220110'
      ], {
        '0': '#1f2228',
        '1': '#323640',
        '2': '#4a505c',
        '3': '#9a3412',
        '4': '#c2410c',
        '5': '#ea580c',
        '6': '#f97316',
        '7': '#fb923c',
        '8': '#fde047',
        '9': '#fef9c3'
      });
      break;
    }
    case 'sketch_block': {
      // Animator vs. Animation Hand-Drawn Flash/Paper Sketch Block with blueprint grid & orange pencil glyph
      px(0, 0, 16, 16, '#f8fafc');
      // Crisp outer white rim so block pops on dark arenas + hand-drawn double charcoal ink frame
      bevel('#ffffff', '#cbd5e1');
      px(1, 1, 14, 1, '#0f172a');
      px(1, 14, 14, 1, '#0f172a');
      px(1, 1, 1, 14, '#0f172a');
      px(14, 1, 1, 14, '#0f172a');
      // Subtle cyan animation blueprint grid lines inside paper
      px(2, 5, 12, 1, '#dbeafe');
      px(2, 10, 12, 1, '#dbeafe');
      px(5, 2, 1, 12, '#dbeafe');
      px(10, 2, 1, 12, '#dbeafe');
      // Hand-drawn graphite corner cross-hatch ticks
      for (const [hx, hy] of [[3, 2], [2, 3], [12, 2], [13, 3], [2, 12], [3, 13], [13, 12], [12, 13]]) {
        px(hx, hy, 1, 1, '#64748b');
      }
      // Diagonal Animator Pencil & Orange emblem in center
      px(10, 4, 2, 2, '#f43f5e'); // pink eraser
      px(9, 5, 2, 2, '#94a3b8');  // ferrule
      px(7, 6, 3, 3, '#ff7700');  // orange barrel
      px(5, 8, 3, 3, '#fb923c');  // lower barrel
      px(4, 10, 2, 2, '#fde68a'); // wood cone
      px(4, 11, 1, 1, '#0f172a'); // graphite tip
      break;
    }
    case 'lava': {
      // Authentic Minecraft Molten Lava: curving bright yellow/white magma rivers around dark crust islands
      paintMap([
        '1234543210012332',
        '0124654210001243',
        '0013565321012354',
        '1001245432223465',
        '2100123454334564',
        '3210012356545432',
        '4432101246653210',
        '5654210124542100',
        '4653210012331001',
        '3442100001221012',
        '1233211012343223',
        '0124542123456543',
        '0013565334566532',
        '1001245445454321',
        '2100123333232100',
        '2210011221121001'
      ], {
        '0': '#7f1d1d',
        '1': '#9a3412',
        '2': '#c2410c',
        '3': '#ea580c',
        '4': '#f97316',
        '5': '#facc15',
        '6': '#fef08a'
      });
      break;
    }
    case 'grass_block': {
      // Authentic Minecraft Grass Block side face: rich dirt pebbles + overhanging lush Overworld grass turf
      fillNoise('#86592d', 0.14, 301);
      for (const [dx, dy, dc] of [
        [2, 7, '#5c3c1e'], [6, 9, '#a3703e'], [11, 8, '#5c3c1e'],
        [4, 12, '#5c3c1e'], [9, 13, '#a3703e'], [13, 11, '#5c3c1e'],
        [1, 14, '#a3703e'], [8, 10, '#5c3c1e'], [14, 14, '#5c3c1e']
      ]) {
        px(dx, dy, 2, 1, dc);
      }
      // Top turf cap + irregular overhanging grass blades
      for (let tx = 0; tx < 16; tx++) {
        const overhang = 3 + ((tx * 7 + 3) % 4);
        for (let ty = 0; ty < overhang; ty++) {
          const gCol = ty === 0 ? '#86efac' : (ty === overhang - 1 ? '#15803d' : ((tx + ty) % 2 === 0 ? '#4ade80' : '#22c55e'));
          px(tx, ty, 1, 1, gCol);
        }
      }
      break;
    }
    case 'cobblestone': {
      // Authentic Minecraft Cobblestone: interlocking grey stone boulders + dark mortar crevices
      paintMap([
        '2332023432023320',
        '3442034431034421',
        '2211022110122110',
        '0000100001000001',
        '3320234432023432',
        '4420344321034431',
        '2110221100122110',
        '0010000123100001',
        '2320233234202342',
        '3420344222103442',
        '2110223100012211',
        '0001001023200001',
        '3432023234312342',
        '4431034222103442',
        '2210122100012211',
        '0100001012100010'
      ], {
        '0': '#1e293b',
        '1': '#334155',
        '2': '#64748b',
        '3': '#94a3b8',
        '4': '#cbd5e1'
      });
      break;
    }
    case 'oak_planks': {
      // Authentic Minecraft Oak Planks: 4 horizontal wood boards with staggered vertical joints & grain
      fillNoise('#b88b4a', 0.1, 312);
      for (let board = 0; board < 4; board++) {
        const by = board * 4;
        px(0, by, 16, 1, '#d9ae6a');
        px(0, by + 3, 16, 1, '#785224');
        const jointX = board % 2 === 0 ? 7 : 12;
        px(jointX, by, 1, 4, '#785224');
        if (board % 2 === 1) px(3, by, 1, 4, '#785224');
        px((board * 5 + 2) % 13, by + 1, 3, 1, '#9c6f34');
      }
      bevel('#e2bc7e', '#69451c');
      break;
    }
    case 'crafting_table': {
      // Authentic Minecraft Crafting Table front/side: crimson workbench cloth rim, dark oak pillars & iron saw/hammer tools
      fillNoise('#b88b4a', 0.1, 325);
      // Dark Oak corner pillars & bottom base trim
      px(0, 0, 2, 16, '#5c3a18');
      px(14, 0, 2, 16, '#5c3a18');
      px(0, 14, 16, 2, '#5c3a18');
      // Top crafting cloth & grid rim
      px(0, 0, 16, 4, '#7f1d1d');
      px(1, 0, 14, 1, '#ef4444');
      px(2, 1, 12, 2, '#991b1b');
      for (let gx = 3; gx <= 12; gx += 3) {
        px(gx, 1, 1, 2, '#fca5a5');
      }
      // Framed Oak tool panel + iron saw & hammer silhouettes
      px(3, 5, 10, 8, '#8c6230');
      px(4, 6, 8, 6, '#a8793e');
      // Iron hand-saw (left)
      px(5, 6, 2, 2, '#78350f');
      px(5, 8, 2, 4, '#cbd5e1');
      px(6, 8, 1, 4, '#f8fafc');
      // Iron hammer/tongs (right)
      px(9, 6, 3, 2, '#cbd5e1');
      px(10, 8, 1, 4, '#5c3a18');
      break;
    }
    default: {
      fillNoise('#334155', 0.14, 999);
      bevel('#64748b', '#1e293b');
      break;
    }
  }
}

export function getCreativeBlockSprite2D(texKey, createCanvas = null) {
  const validKey = BLOCK_PALETTES[texKey] ? texKey : 'obsidian';
  if (!createCanvas && VOXEL_SPRITE_CACHE_2D.has(validKey)) {
    return VOXEL_SPRITE_CACHE_2D.get(validKey);
  }

  let canvas = null;
  if (typeof createCanvas === 'function') {
    canvas = createCanvas(64, 64);
  } else if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
  } else if (typeof globalThis.OffscreenCanvas === 'function') {
    canvas = new globalThis.OffscreenCanvas(64, 64);
  }

  if (!canvas) return null;
  const sctx = canvas.getContext?.('2d');
  if (!sctx) return null;

  sctx.save?.();
  if ('imageSmoothingEnabled' in sctx) sctx.imageSmoothingEnabled = false;
  sctx.clearRect?.(0, 0, 64, 64);
  paintVoxelBlockPixels2D(sctx, validKey, 0, 0, 64);
  sctx.restore?.();

  if (!createCanvas) {
    VOXEL_SPRITE_CACHE_2D.set(validKey, canvas);
  }
  return canvas;
}

export function drawCreativeBlockSingle2D(ctx, block, stageTime = 0) {
  const w = block.width || 68;
  const h = block.height || 68;
  const x = Math.round(block.x - w * 0.5);
  const y = Math.round(block.y - h);
  const rawKey = block.texKey || (block.type === 'obsidian' ? 'obsidian' : 'sketch_block');
  const key = BLOCK_PALETTES[rawKey] ? rawKey : 'obsidian';
  const pal = getBlockPalette2D(key);

  ctx.save();

  // TNT active fuse flash (classic Minecraft white ignition blink)
  const fuseFlash = key === 'tnt_block' && block.fuseTimer !== undefined && Math.floor(block.fuseTimer * 10) % 2 === 0;
  if (fuseFlash) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.restore();
    return;
  }

  // Crisp outer 2px voxel casing rim so 64x64 (16x16 x 4px) interior maps 1:1 with zero blur
  ctx.fillStyle = pal.border;
  ctx.fillRect(x, y, w, h);

  const innerX = x + 2;
  const innerY = y + 2;
  const innerW = Math.max(16, w - 4);
  const innerH = Math.max(16, h - 4);

  const sprite = getCreativeBlockSprite2D(key);
  if (sprite) {
    const prevSmooth = ctx.imageSmoothingEnabled;
    if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, innerX, innerY, innerW, innerH);
    if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = prevSmooth;
  } else {
    paintVoxelBlockPixels2D(ctx, key, innerX, innerY, Math.min(innerW, innerH));
  }

  // Lightweight live pixel-grid pulse accents on emissive blocks (scaled for both 68px & 60px blocks)
  const sx = innerW / 64;
  const sy = innerH / 64;
  if (key === 'creaking_heart') {
    const pulse = 0.22 + (Math.sin(stageTime * 5.5) * 0.5 + 0.5) * 0.35;
    ctx.fillStyle = `rgba(254, 240, 138, ${pulse})`;
    ctx.fillRect(innerX + 24 * sx, innerY + 20 * sy, 16 * sx, 20 * sy);
  } else if (key === 'sculk') {
    const pulse = 0.16 + (Math.sin(stageTime * 4.2 + block.x * 0.03) * 0.5 + 0.5) * 0.32;
    ctx.fillStyle = `rgba(165, 243, 252, ${pulse})`;
    ctx.fillRect(innerX + 16 * sx, innerY + 20 * sy, 8 * sx, 4 * sy);
    ctx.fillRect(innerX + 48 * sx, innerY + 44 * sy, 8 * sx, 4 * sy);
  } else if (key === 'lava') {
    const pulse = 0.18 + (Math.sin(stageTime * 4.8 + block.x * 0.04) * 0.5 + 0.5) * 0.28;
    ctx.fillStyle = `rgba(254, 240, 138, ${pulse})`;
    ctx.fillRect(innerX + 16 * sx, innerY + 8 * sy, 12 * sx, 8 * sy);
    ctx.fillRect(innerX + 36 * sx, innerY + 44 * sy, 16 * sx, 8 * sy);
  } else if (key === 'command_block') {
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
// Stage 7 (Minecraft Nether Core): Lava Sea & Glowing Lava Hazard Pools
// ----------------------------------------------------------------------------
export function drawMinecraftLavaFeatures2D(stageManager, ctx, groundY) {
  const t = stageManager.stageTime || 0;
  const halfX = ISLAND_FLOOR_BOUNDS.halfX;
  const seaMinX = stageManager.bounds.minX - 1600;
  const seaMaxX = stageManager.bounds.maxX + 1600;

  ctx.save();

  // 1. Deep Bubbling Lava Sea below the Nether Fortress Island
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

  // Nether Fortress Bridge Island (-980..+980)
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

    // Obsidian basin lip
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
const VGRAD_AETHER_SKY = Object.freeze([0, '#0284c7', 0.55, '#7dd3fc', 1, '#fef3c7']);
const VGRAD_PALE_GARDEN_SKY = Object.freeze([0, '#12161c', 0.65, '#1f252e', 1, '#2c333d']);
const VGRAD_ICE_CAVES_WALL = Object.freeze([0, '#041224', 0.45, '#0b2b4a', 1, '#164e63']);
const VGRAD_PYRAMID_WALL = Object.freeze([0, '#1c1006', 0.5, '#3e230d', 1, '#6b3e18']);
const VGRAD_FAR_LANDS_SKY = Object.freeze([0, '#0b071a', 0.38, '#1e1b4b', 0.72, '#3b0764', 1, '#164e63']);
const VGRAD_STRONGHOLD_VAULT = Object.freeze([0, '#0a0f18', 0.5, '#161e29', 1, '#1f2937']);
const VGRAD_ROCKET_CORP_DUSK = Object.freeze([0, '#090d1e', 0.38, '#1e1b4b', 0.74, '#4c1d95', 1, '#c2410c']);
const VGRAD_DARK_CORE_SKY = Object.freeze([0, '#082f49', 0.32, '#0284c7', 0.72, '#38bdf8', 1, '#bae6fd']);
const VGRAD_DARK_CORE_LAKE = Object.freeze([0, '#0284c7', 0.28, '#0ea5e9', 0.55, '#0369a1', 1, '#082f49']);
const VGRAD_SPOTIFY_BACKDROP = Object.freeze([0, '#07361a', 0.45, '#121212', 1, '#09090b']);
const VGRAD_OVERWORLD_SKY = Object.freeze([0, '#1d4ed8', 0.45, '#38bdf8', 0.82, '#bae6fd', 1, '#dcfce7']);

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

  if (theme === 'the_end') {
    ctx.save();
    paintFullVoid('#070312');

    // Starry End Void & Nebula bands
    ctx.fillStyle = 'rgba(168, 85, 247, 0.08)';
    ctx.fillRect(backdropMinX, minY + 60, backdropMaxX - backdropMinX, 140);
    ctx.fillRect(backdropMinX, minY + 290, backdropMaxX - backdropMinX, 110);

    for (let i = 0; i < 42; i++) {
      const sx = -1250 + ((i * 197) % 2500);
      const sy = minY - 120 + ((i * 131) % 920);
      const twinkle = 0.35 + Math.sin(t * 3 + i) * 0.3;
      ctx.fillStyle = i % 3 === 0 ? `rgba(232, 121, 249, ${twinkle})` : `rgba(248, 250, 252, ${twinkle})`;
      ctx.fillRect(sx, sy, i % 4 === 0 ? 4 : 2.5, i % 4 === 0 ? 4 : 2.5);
    }

    onSkyPainted?.();

    // 6 Towering Obsidian Pillars + End Crystals
    const pillarXs = [-780, -500, -240, 240, 500, 780];
    const pillarHs = [340, 420, 370, 390, 440, 350];
    for (let i = 0; i < pillarXs.length; i++) {
      const px = pillarXs[i];
      const ph = pillarHs[i];
      const pw = i % 2 === 0 ? 64 : 74;
      const topY = groundY - ph;

      // Obsidian shaft
      ctx.fillStyle = '#12091c';
      ctx.strokeStyle = '#581c87';
      ctx.lineWidth = 2;
      ctx.fillRect(px - pw * 0.5, topY, pw, ph);
      ctx.strokeRect(px - pw * 0.5, topY, pw, ph);

      // Iron cage on pillars 1 & 4
      if (i === 1 || i === 4) {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.strokeRect(px - 22, topY - 38, 44, 38);
      }

      // Floating Magenta End Crystal
      const cy = topY - 22 + Math.sin(t * 4 + i) * 5;
      ctx.save();
      ctx.translate(px, cy);
      ctx.rotate(t * 1.8 + i);
      ctx.fillStyle = '#e879f9';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-10, -10, 20, 20);
      ctx.strokeRect(-10, -10, 20, 20);
      ctx.restore();

      // Crystal Void Beam toward center sky
      ctx.strokeStyle = 'rgba(217, 70, 239, 0.2)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px, cy);
      ctx.lineTo(0, minY + 95);
      ctx.stroke();
    }

    // Central Bedrock Fountain & Dragon Egg Pedestal
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.fillRect(-85, groundY - 24, 170, 24);
    ctx.strokeRect(-85, groundY - 24, 170, 24);
    ctx.fillStyle = '#020617';
    ctx.fillRect(-68, groundY - 20, 136, 10);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-14, groundY - 82, 28, 60);
    // Dragon Egg
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = '#d946ef';
    ctx.beginPath();
    ctx.ellipse(0, groundY - 96, 14, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pale-Yellow End Stone Floating Island
    drawFloatingIslandBody2D(ctx, groundY, '#e5de9e', '#b8af72', '#fef08a', t);

    ctx.fillStyle = '#f5d0fe';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('DIMENSION://THE_END — ENDER DRAGON LAIR', minX + 60, minY + 58);
    ctx.restore();
    return true;
  }

  if (theme === 'aether') {
    ctx.save();
    const grad = cachedVGradient2D(ctx, VGRAD_AETHER_SKY, minY - 300, groundY + 600);
    paintFullVoid(grad);
    onSkyPainted?.();

    // Drifting White & Gold Aerclouds
    for (let i = 0; i < 10; i++) {
      const cx = -1100 + (((i * 260 + t * (18 + (i % 3) * 8)) % 2400) + 2400) % 2400 - 100;
      const cy = minY + 80 + (i % 4) * 145;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(253, 224, 71, 0.52)' : 'rgba(255, 255, 255, 0.65)';
      ctx.fillRect(cx - 65, cy, 130, 26);
      ctx.fillRect(cx - 42, cy - 14, 84, 16);
    }

    // Valkyrie Marble Temple Columns & Golden Oak Trees
    const treeXs = [-760, -360, 360, 760];
    for (let i = 0; i < treeXs.length; i++) {
      const tx = treeXs[i];
      // Trunk
      ctx.fillStyle = '#92400e';
      ctx.fillRect(tx - 11, groundY - 165, 22, 165);
      // Golden Oak Canopy
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(tx - 58, groundY - 235, 116, 78);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(tx - 42, groundY - 262, 84, 42);
    }

    // Center Valkyrie Marble Archway
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.fillRect(-110, groundY - 190, 26, 190);
    ctx.fillRect(84, groundY - 190, 26, 190);
    ctx.fillRect(-124, groundY - 214, 248, 26);
    ctx.strokeRect(-124, groundY - 214, 248, 26);
    // Glowing Ambrosium Torch Gem
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, groundY - 201, 9, 0, Math.PI * 2);
    ctx.fill();

    // Floating Aether Sky-Island (Teal-Gold Grass + Holystone)
    drawFloatingIslandBody2D(ctx, groundY, '#38d9a9', '#cbd5e1', '#facc15', t);

    ctx.fillStyle = '#0c4a6e';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('DIMENSION://THE_AETHER — GOLDEN SKYLANDS', minX + 60, minY + 58);
    ctx.restore();
    return true;
  }

  if (theme === 'ancient_city') {
    ctx.save();
    paintFullVoid('#030910');
    onSkyPainted?.();

    // Deep Dark Cavern grid & ruined Deepslate pillars
    ctx.strokeStyle = 'rgba(14, 116, 144, 0.14)';
    ctx.lineWidth = 1;
    for (let x = minX; x <= maxX; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, minY);
      ctx.lineTo(x, groundY);
      ctx.stroke();
    }

    const pillarXs = [-820, -520, 520, 820];
    for (let i = 0; i < pillarXs.length; i++) {
      const px = pillarXs[i];
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = '#27272a';
      ctx.lineWidth = 2;
      ctx.fillRect(px - 32, minY + 90, 64, groundY - (minY + 90));
      ctx.strokeRect(px - 32, minY + 90, 64, groundY - (minY + 90));

      // Hanging Cyan Soul Lantern
      const swing = Math.sin(t * 2.5 + i) * 5;
      ctx.strokeStyle = '#52525b';
      ctx.beginPath();
      ctx.moveTo(px, groundY - 250);
      ctx.lineTo(px + swing, groundY - 215);
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(px + swing - 7, groundY - 215, 14, 16);
    }

    // Monumental Center Reinforced Deepslate Portal (x = 0)
    const portalW = 340;
    const portalH = 225;
    const portalTop = groundY - portalH;
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#d6d3c4'; // Bone-like Reinforced Deepslate trim
    ctx.lineWidth = 5;
    ctx.fillRect(-portalW * 0.5, portalTop, portalW, portalH);
    ctx.strokeRect(-portalW * 0.5, portalTop, portalW, portalH);

    // Inner Pulsing Cyan Sculk / Soul Veil
    const veilAlpha = 0.22 + Math.sin(t * 3.8) * 0.1;
    ctx.fillStyle = `rgba(6, 182, 212, ${veilAlpha})`;
    ctx.fillRect(-portalW * 0.5 + 28, portalTop + 28, portalW - 56, portalH - 52);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-portalW * 0.5 + 28, portalTop + 28, portalW - 56, portalH - 52);

    // Flanking Soul Fire Braziers
    for (const bx of [-215, 215]) {
      ctx.fillStyle = '#27272a';
      ctx.fillRect(bx - 18, groundY - 38, 36, 38);
      const flameH = 22 + Math.sin(t * 9 + bx) * 6;
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.moveTo(bx - 14, groundY - 38);
      ctx.lineTo(bx, groundY - 38 - flameH);
      ctx.lineTo(bx + 14, groundY - 38);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a5f3fc';
      ctx.fillRect(bx - 5, groundY - 48, 10, 10);
    }

    // Sculk Floor Veins & Wiggling Sculk Sensors
    ctx.fillStyle = '#04131c';
    ctx.fillRect(minX, groundY, maxX - minX, 340);
    for (let x = minX + 40; x < maxX - 40; x += 85) {
      const glow = 0.4 + Math.sin(t * 4 + x * 0.02) * 0.3;
      ctx.fillStyle = `rgba(34, 211, 238, ${glow})`;
      ctx.fillRect(x, groundY + 4, 24, 5);
    }
    for (const sx of [-680, -370, 370, 680]) {
      ctx.fillStyle = '#083344';
      ctx.fillRect(sx - 16, groundY - 10, 32, 10);
      const wiggle = Math.sin(t * 8 + sx) * 4;
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx - 10, groundY - 10);
      ctx.lineTo(sx - 12 + wiggle, groundY - 24);
      ctx.moveTo(sx + 10, groundY - 10);
      ctx.lineTo(sx + 12 - wiggle, groundY - 24);
      ctx.stroke();
    }

    // Enclosed Deepslate Perimeter Walls
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(minX, groundY);
    ctx.lineTo(maxX, groundY);
    ctx.stroke();
    ctx.strokeStyle = '#0891b2';
    ctx.beginPath();
    ctx.moveTo(minX, minY);
    ctx.lineTo(minX, groundY);
    ctx.moveTo(maxX, minY);
    ctx.lineTo(maxX, groundY);
    ctx.stroke();

    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('DEEP_DARK://ANCIENT_CITY — SILENCE REQUIRED', minX + 60, minY + 58);
    ctx.restore();
    return true;
  }

  if (theme === 'pale_garden') {
    ctx.save();
    const grad = cachedVGradient2D(ctx, VGRAD_PALE_GARDEN_SKY, minY - 200, groundY + 200);
    paintFullVoid(grad);
    onSkyPainted?.();

    // Drifting Haunted Silver Mist Banks
    for (let i = 0; i < 7; i++) {
      const mx = -1150 + (((i * 340 + t * (14 + (i % 3) * 6)) % 2500) + 2500) % 2500 - 120;
      const my = groundY - 90 - (i % 3) * 85;
      ctx.fillStyle = 'rgba(203, 213, 225, 0.08)';
      ctx.fillRect(mx - 140, my, 280, 34);
    }

    // 6 Twisted Pale Oak Trees + Swaying Pale Hanging Moss
    const oakXs = [-840, -560, -300, 300, 560, 840];
    for (let i = 0; i < oakXs.length; i++) {
      const ox = oakXs[i];
      const lean = (i % 2 === 0 ? -1 : 1) * 14;
      // Pale grey-white trunk
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ox - 20, groundY);
      ctx.lineTo(ox - 14 + lean, groundY - 255);
      ctx.lineTo(ox + 14 + lean, groundY - 255);
      ctx.lineTo(ox + 20, groundY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Desaturated Pale Oak Canopy
      ctx.fillStyle = '#64748b';
      ctx.fillRect(ox - 78 + lean, groundY - 310, 156, 62);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox - 56 + lean, groundY - 332, 112, 30);

      // Swaying Pale Hanging Moss curtains
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      const sway = Math.sin(t * 2.2 + i) * 6;
      for (let m = -2; m <= 2; m++) {
        const mx = ox + lean + m * 26;
        const mh = 42 + ((i + Math.abs(m)) % 3) * 20;
        ctx.beginPath();
        ctx.moveTo(mx, groundY - 248);
        ctx.lineTo(mx + sway, groundY - 248 + mh);
        ctx.stroke();
      }
    }

    // Center Ancient Pale Oak & Suspended Creaking Heart Shrine (x = 0)
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.fillRect(-68, groundY - 250, 38, 250);
    ctx.fillRect(30, groundY - 250, 38, 250);
    ctx.fillRect(-84, groundY - 274, 168, 32);
    ctx.strokeRect(-84, groundY - 274, 168, 32);

    // Rotating Resin Ring + Pulsing Orange Creaking Heart at (0, groundY - 165)
    const heartY = groundY - 165;
    const pulse = 0.82 + Math.sin(t * 6.5) * 0.18;
    ctx.save();
    ctx.translate(0, heartY);
    ctx.rotate(t * 1.4);
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.72)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-26, -26, 52, 52);
    ctx.restore();

    ctx.save();
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = stageManager.crowdedRender ? 0 : 22 * pulse;
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(-16 * pulse, heartY - 18 * pulse, 32 * pulse, 36 * pulse);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(-10 * pulse, heartY - 12 * pulse, 20 * pulse, 24 * pulse);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-5, heartY - 5, 10, 10);
    ctx.restore();

    // Pale Moss Floor + Glowing Orange Open Eyeblossoms
    ctx.fillStyle = '#475569';
    ctx.fillRect(minX, groundY, maxX - minX, 340);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(minX, groundY, maxX - minX, 12);

    const blossomXs = [-910, -700, -440, -180, 180, 440, 700, 910];
    for (let i = 0; i < blossomXs.length; i++) {
      const bx = blossomXs[i];
      ctx.fillStyle = '#64748b';
      ctx.fillRect(bx - 5, groundY - 12, 10, 12);
      const blink = Math.sin(t * 3.5 + i * 1.9) > -0.82;
      if (blink) {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(bx, groundY - 14, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(bx - 1.5, groundY - 16, 3, 4);
      }
    }

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(minX, groundY);
    ctx.lineTo(maxX, groundY);
    ctx.stroke();
    ctx.strokeStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(minX, minY);
    ctx.lineTo(minX, groundY);
    ctx.moveTo(maxX, minY);
    ctx.lineTo(maxX, groundY);
    ctx.stroke();

    ctx.fillStyle = '#fdba74';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('BIOME://PALE_GARDEN — KEEP EYES ON THE CREAKING', minX + 60, minY + 58);
    ctx.restore();
    return true;
  }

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

    // 1. Warm Torchlit Sandstone Desert Pyramid Interior Backdrop
    const pyrGrad = cachedVGradient2D(ctx, VGRAD_PYRAMID_WALL, minY, groundY);
    ctx.fillStyle = pyrGrad;
    ctx.fillRect(minX, minY, maxX - minX, groundY - minY);
    onSkyPainted?.();

    // Sandstone masonry courses across interior backdrop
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

    // 2. Sloped Stepped Inner Pyramid Sandstone Walls converging inward toward central apex skylight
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

    // 4. Monumental Chiseled Sandstone Pillars with Orange Terracotta Bands & Flickering Wall Torches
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

    // 7. Centerpiece: Iconic Minecraft Desert Temple Orange & Blue Terracotta Mosaic & Creeper-Glyph Shrine
    ctx.fillStyle = '#c8a466';
    ctx.strokeStyle = '#f5e6bf';
    ctx.lineWidth = 3;
    ctx.fillRect(-130, groundY - 210, 260, 210);
    ctx.strokeRect(-130, groundY - 210, 260, 210);
    // Iconic Orange Terracotta cross & central Blue Terracotta seal!
    ctx.fillStyle = '#b95826';
    ctx.fillRect(-108, groundY - 122, 216, 44);
    ctx.fillRect(-22, groundY - 196, 44, 196);
    ctx.fillStyle = '#3b528c';
    ctx.fillRect(-34, groundY - 134, 68, 68);
    ctx.strokeStyle = '#93c5fd';
    ctx.strokeRect(-34, groundY - 134, 68, 68);
    // Carved Creeper-face sandstone relief above mosaic
    ctx.fillStyle = '#7c5a28';
    ctx.fillRect(-28, groundY - 186, 14, 14);
    ctx.fillRect(14, groundY - 186, 14, 14);
    ctx.fillRect(-14, groundY - 172, 28, 12);

    // 8. Sandstone Combat Floor with Inlaid Orange & Blue Terracotta Center Seal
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
    ctx.fillText('DUNGEON://DESERT_PYRAMID_INTERIOR — ANCIENT SANDSTONE VAULT & TNT TRAP', minX + 60, minY + 58);
    ctx.restore();
    return true;
  }

  if (theme === 'overworld') {
    ctx.save();
    paintFullVoid(cachedVGradient2D(ctx, VGRAD_OVERWORLD_SKY, minY - 300, groundY + 120, '#38bdf8'));

    // Classic Square Minecraft Sun & Golden Halo
    const sunX = 590;
    const sunY = minY + 88;
    ctx.fillStyle = 'rgba(254, 240, 138, 0.34)';
    ctx.fillRect(sunX - 20, sunY - 20, 116, 116);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(sunX, sunY, 76, 76);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sunX + 14, sunY + 14, 48, 48);

    onSkyPainted?.();

    // Drifting Pixel-Art Overworld Voxel Clouds
    for (let i = 0; i < 8; i++) {
      const cx = -1150 + (((i * 310 + t * (16 + (i % 3) * 6)) % 2500) + 2500) % 2500 - 120;
      const cy = minY + 72 + (i % 3) * 76;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillRect(cx - 72, cy, 144, 24);
      ctx.fillRect(cx - 42, cy - 16, 88, 18);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
      ctx.fillRect(cx - 72, cy + 20, 144, 5);
    }

    // Stepped Voxel Grass+Dirt Hills on West & East Flanks
    const hills = [
      { x: -960, w: 300, h: 170 },
      { x: -720, w: 230, h: 112 },
      { x: 500, w: 240, h: 118 },
      { x: 690, w: 290, h: 176 }
    ];
    for (let i = 0; i < hills.length; i++) {
      const hl = hills[i];
      const top = groundY - hl.h;
      ctx.fillStyle = '#784c2a';
      ctx.fillRect(hl.x, top, hl.w, hl.h);
      ctx.fillStyle = '#5c3a1e';
      for (let bx = hl.x + 18; bx < hl.x + hl.w - 24; bx += 54) {
        ctx.fillRect(bx, top + 34, 18, 12);
      }
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(hl.x, top, hl.w, 18);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(hl.x, top, hl.w, 8);
    }

    // Sparkling Blue Voxel River & Sugar Cane / Lily Pads across Valley Midground
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-620, groundY - 22, 1240, 22);
    ctx.fillStyle = '#38bdf8';
    for (let wx = -590; wx < 580; wx += 95) {
      const shimmer = Math.sin(t * 4 + wx * 0.04) * 10;
      ctx.fillRect(wx + shimmer, groundY - 16, 36, 5);
    }
    for (const lx of [-470, -250, 240, 460]) {
      // Lily pad
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(lx - 14, groundY - 23, 28, 5);
      // 3-block Sugar Cane stalk
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(lx + 26, groundY - 68, 10, 48);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(lx + 26, groundY - 52, 10, 3);
      ctx.fillRect(lx + 26, groundY - 36, 10, 3);
    }

    // Center-Back Cobblestone & Oak Planks Village Blacksmith Cottage (x = -148..+148)
    const houseW = 296;
    const houseH = 176;
    const houseTop = groundY - houseH;
    // Cobblestone foundation & forge chimney
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.fillRect(88, houseTop - 38, 48, houseH + 38);
    ctx.strokeRect(88, houseTop - 38, 48, houseH + 38);
    // Oak Planks main cabin wall
    ctx.fillStyle = '#b88b4a';
    ctx.fillRect(-houseW * 0.5, houseTop, houseW, houseH);
    ctx.strokeRect(-houseW * 0.5, houseTop, houseW, houseH);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-houseW * 0.5, groundY - 32, houseW, 32);
    // Oak Log corner beams
    ctx.fillStyle = '#5c3a18';
    ctx.fillRect(-houseW * 0.5, houseTop, 22, houseH);
    ctx.fillRect(houseW * 0.5 - 22, houseTop, 22, houseH);
    // Stepped Pitched Oak Planks Roof
    const roofSteps = [
      { w: 332, y: houseTop - 22 },
      { w: 264, y: houseTop - 44 },
      { w: 192, y: houseTop - 66 },
      { w: 112, y: houseTop - 88 }
    ];
    for (let r = 0; r < roofSteps.length; r++) {
      const rs = roofSteps[r];
      ctx.fillStyle = r % 2 === 0 ? '#9c6f34' : '#b88b4a';
      ctx.fillRect(-rs.w * 0.5, rs.y, rs.w, 22);
      ctx.strokeRect(-rs.w * 0.5, rs.y, rs.w, 22);
    }
    // Oak Door, Glowing Windows, Lit Furnace & Crafting Table Bench
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-20, groundY - 82, 40, 82);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-96, houseTop + 48, 44, 38);
    ctx.fillRect(42, houseTop + 48, 38, 38);
    ctx.strokeStyle = '#5c3a18';
    ctx.strokeRect(-96, houseTop + 48, 44, 38);
    ctx.strokeRect(42, houseTop + 48, 38, 38);
    // Glowing Blacksmith Furnace Hearth
    const forgePulse = 0.72 + Math.sin(t * 9) * 0.25;
    ctx.fillStyle = '#334155';
    ctx.fillRect(94, groundY - 70, 36, 38);
    ctx.fillStyle = `rgba(251, 146, 60, ${forgePulse})`;
    ctx.fillRect(101, groundY - 58, 22, 18);
    // Outdoor Crafting Table beside porch
    paintVoxelBlockPixels2D(ctx, 'crafting_table', -126, groundY - 40, 40);

    // Blocky Oak & Birch Trees across the Overworld Meadow
    const trees = [
      { x: -835, baseY: groundY - 170, trunkH: 108, birch: false },
      { x: -535, baseY: groundY, trunkH: 138, birch: false },
      { x: -320, baseY: groundY, trunkH: 122, birch: true },
      { x: 325, baseY: groundY, trunkH: 128, birch: true },
      { x: 545, baseY: groundY, trunkH: 142, birch: false },
      { x: 830, baseY: groundY - 176, trunkH: 112, birch: true }
    ];
    for (let i = 0; i < trees.length; i++) {
      const tr = trees[i];
      ctx.fillStyle = tr.birch ? '#f1f5f9' : '#6b4423';
      ctx.fillRect(tr.x - 14, tr.baseY - tr.trunkH, 28, tr.trunkH);
      if (tr.birch) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(tr.x - 14, tr.baseY - tr.trunkH + 24, 12, 6);
        ctx.fillRect(tr.x + 2, tr.baseY - tr.trunkH + 56, 12, 6);
        ctx.fillRect(tr.x - 10, tr.baseY - tr.trunkH + 88, 14, 6);
      }
      // Layered voxel leaf crown
      ctx.fillStyle = '#15803d';
      ctx.fillRect(tr.x - 68, tr.baseY - tr.trunkH - 44, 136, 52);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(tr.x - 52, tr.baseY - tr.trunkH - 78, 104, 38);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(tr.x - 32, tr.baseY - tr.trunkH - 102, 64, 26);
    }

    // Red Poppies & Yellow Dandelions dotting the Meadow
    for (let fx = minX + 70; fx < maxX - 70; fx += 145) {
      if (Math.abs(fx) < 175) continue;
      ctx.fillStyle = '#15803d';
      ctx.fillRect(fx, groundY - 14, 4, 14);
      ctx.fillStyle = ((fx / 145) | 0) % 2 === 0 ? '#ef4444' : '#facc15';
      ctx.fillRect(fx - 4, groundY - 20, 12, 8);
    }

    // Powered Redstone Minecart Track Guide along Moving Platform Span (-280..+280 at y = groundY - 210)
    const railY = groundY - 210;
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-360, railY + 2);
    ctx.lineTo(360, railY + 2);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    for (let rx = -340; rx <= 340; rx += 34) {
      ctx.fillRect(rx - 6, railY - 1, 12, 4);
    }

    // Lush Grass-Topped Overworld Voxel Combat Floor & Rich Dirt Strata
    ctx.fillStyle = '#784c2a';
    ctx.fillRect(minX, groundY, maxX - minX, 340);
    ctx.fillStyle = '#475569';
    ctx.fillRect(minX, groundY + 76, maxX - minX, 264);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(minX, groundY, maxX - minX, 18);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(minX, groundY, maxX - minX, 7);
    for (let gx = minX; gx < maxX; gx += 32) {
      ctx.fillStyle = (gx / 32) % 2 === 0 ? '#22c55e' : '#15803d';
      ctx.fillRect(gx + 8, groundY + 18, 12, 7);
    }

    // Perimeter Oak Fence / Border Frame
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(minX, groundY);
    ctx.lineTo(maxX, groundY);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('BIOME://MINECRAFT_OVERWORLD — VILLAGE PLAINS & TNT OUTPOST', minX + 60, minY + 58);
    ctx.restore();
    return true;
  }

  if (theme === 'far_lands') {
    ctx.save();
    paintFullVoid('#0b071a');

    // 1. World-Edge Glitch Twilight Sky Gradient (X: 12,550,821)
    const flSky = cachedVGradient2D(ctx, VGRAD_FAR_LANDS_SKY, minY, groundY);
    ctx.fillStyle = flSky;
    ctx.fillRect(minX, minY, maxX - minX, groundY - minY);
    onSkyPainted?.();

    // Chromatic Jittering Pixel Sun/Moon Cube & Floating-Point Scanlines
    const sunJitterX = Math.round(Math.sin(t * 7.5) * 4);
    const sunJitterY = Math.round(Math.cos(t * 5.2) * 3);
    const sunX = 560 + sunJitterX;
    const sunY = minY + 116 + sunJitterY;
    ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.fillRect(sunX - 42, sunY - 34, 72, 72);
    ctx.fillStyle = 'rgba(232, 121, 249, 0.35)';
    ctx.fillRect(sunX - 28, sunY - 40, 72, 72);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sunX - 35, sunY - 37, 70, 70);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(sunX - 25, sunY - 27, 50, 50);

    // Subtle horizontal coordinate-overflow scan-shears across the sky
    for (let sy = minY + 60; sy < groundY - 40; sy += 78) {
      const shift = Math.sin(t * 2.4 + sy * 0.03) * 18;
      ctx.fillStyle = (sy % 156 === 0) ? 'rgba(232, 121, 249, 0.07)' : 'rgba(34, 211, 238, 0.06)';
      ctx.fillRect(minX + shift, sy, maxX - minX, 3);
    }

    // 2. Iconic Towering Minecraft Far Lands Swiss-Cheese Monolith Wall across the Horizon
    const wallColumns = [
      { x: -1020, w: 230, top: groundY - 495 },
      { x: -790, w: 215, top: groundY - 460 },
      { x: -575, w: 225, top: groundY - 510 },
      { x: -350, w: 230, top: groundY - 472 },
      { x: -120, w: 240, top: groundY - 525 },
      { x: 120, w: 230, top: groundY - 480 },
      { x: 350, w: 225, top: groundY - 515 },
      { x: 575, w: 215, top: groundY - 465 },
      { x: 790, w: 230, top: groundY - 500 }
    ];
    for (let ci = 0; ci < wallColumns.length; ci++) {
      const col = wallColumns[ci];
      const wallH = groundY - col.top;
      // Sheer cliff body (layered stone/deepslate strata)
      ctx.fillStyle = ci % 2 === 0 ? '#475569' : '#3b475a';
      ctx.fillRect(col.x, col.top, col.w, wallH);
      // Exposed dirt band & grass overhang crust at cliff summit
      ctx.fillStyle = '#784c2a';
      ctx.fillRect(col.x, col.top + 16, col.w, 22);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(col.x, col.top, col.w, 16);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(col.x, col.top, col.w, 6);
      // Vertical chunk boundary fracture seam
      ctx.fillStyle = ci % 2 === 0 ? 'rgba(232, 121, 249, 0.35)' : 'rgba(34, 211, 238, 0.32)';
      ctx.fillRect(col.x, col.top, 4, wallH);

      // Signature Horizontal Swiss-Cheese Tunnel Holes punched through the monolith wall
      for (let tier = 0; tier < 5; tier++) {
        const holeY = col.top + 56 + tier * 82 + ((ci * 17 + tier * 23) % 24);
        if (holeY + 34 >= groundY - 12) continue;
        const holeW = 68 + ((ci * 31 + tier * 41) % 72);
        const holeH = 26 + ((ci + tier) % 2) * 14;
        const holeX = col.x + 18 + ((ci * 29 + tier * 19) % Math.max(18, col.w - holeW - 32));
        // Deep cave void
        ctx.fillStyle = '#090617';
        ctx.fillRect(holeX, holeY, holeW, holeH);
        // Inner stone tunnel shadow lip + overflow glitch rim
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(holeX + 4, holeY + 4, holeW - 8, 6);
        ctx.fillStyle = (tier + ci) % 2 === 0 ? 'rgba(232, 121, 249, 0.45)' : 'rgba(34, 211, 238, 0.45)';
        ctx.fillRect(holeX, holeY + holeH - 3, holeW, 3);
      }

      // Perched Glitched Oak Trees atop alternating Far Lands cliff summits
      if (ci % 2 === 1) {
        const tx = col.x + col.w * 0.5;
        ctx.fillStyle = '#6b4423';
        ctx.fillRect(tx - 10, col.top - 52, 20, 52);
        ctx.fillStyle = '#15803d';
        ctx.fillRect(tx - 44, col.top - 84, 88, 38);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(tx - 30, col.top - 106, 60, 26);
        // Chromatic glitch leaf slice
        ctx.fillStyle = 'rgba(232, 121, 249, 0.35)';
        ctx.fillRect(tx - 40 + ((ci % 3) * 6), col.top - 72, 28, 6);
      }
    }

    // 3. Cascading Waterfalls & Lavafalls pouring out of the Swiss-Cheese Wall
    const cascades = [
      { x: -720, top: groundY - 340, w: 30, lava: false },
      { x: -240, top: groundY - 385, w: 26, lava: true },
      { x: 255, top: groundY - 365, w: 32, lava: false },
      { x: 705, top: groundY - 320, w: 26, lava: true }
    ];
    for (let i = 0; i < cascades.length; i++) {
      const c = cascades[i];
      const h = groundY - c.top;
      ctx.fillStyle = c.lava ? 'rgba(234, 88, 12, 0.78)' : 'rgba(14, 165, 233, 0.68)';
      ctx.fillRect(c.x, c.top, c.w, h);
      const scroll = (t * (c.lava ? 48 : 115) + i * 37) % 36;
      ctx.fillStyle = c.lava ? '#facc15' : '#bae6fd';
      for (let fy = c.top + scroll; fy < groundY - 8; fy += 36) {
        ctx.fillRect(c.x + 5, fy, c.w - 10, 10);
      }
      // Misty splash glow at base
      ctx.fillStyle = c.lava ? 'rgba(251, 146, 60, 0.32)' : 'rgba(56, 189, 248, 0.3)';
      ctx.fillRect(c.x - 14, groundY - 14, c.w + 28, 14);
    }

    // 4. Center Coordinate-Overflow Beacon (X: 12,550,821)
    const beaconPulse = 0.65 + Math.sin(t * 5.2) * 0.3;
    ctx.fillStyle = `rgba(232, 121, 249, ${beaconPulse * 0.22})`;
    ctx.fillRect(-26, minY, 52, groundY - minY);
    ctx.fillStyle = `rgba(34, 211, 238, ${beaconPulse * 0.45})`;
    ctx.fillRect(-10, minY, 20, groundY - minY);
    // Floating Coordinate Display Plate
    ctx.fillStyle = 'rgba(11, 7, 26, 0.86)';
    ctx.fillRect(-170, minY + 76, 340, 54);
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2;
    ctx.strokeRect(-170, minY + 76, 340, 54);
    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('X: 12,550,821  //  Z: 12,550,821', 0, minY + 100);
    ctx.fillStyle = '#f0abfc';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('FLOAT32 NOISE OVERFLOW • CHUNK BOUNDARY UNSTABLE', 0, minY + 120);
    ctx.textAlign = 'left';

    // 5. Detached Jittering Floating Chunk Slices drifting in front of the Wall
    const floatChunks = [
      { x: -640, y: groundY - 305, w: 62, h: 36, seed: 1.1 },
      { x: -380, y: groundY - 355, w: 48, h: 48, seed: 2.3 },
      { x: -95, y: groundY - 335, w: 56, h: 32, seed: 3.7 },
      { x: 165, y: groundY - 360, w: 52, h: 40, seed: 4.5 },
      { x: 470, y: groundY - 315, w: 66, h: 34, seed: 5.8 },
      { x: 760, y: groundY - 345, w: 46, h: 44, seed: 6.4 }
    ];
    for (let fi = 0; fi < floatChunks.length; fi++) {
      const fc = floatChunks[fi];
      const jx = Math.round(Math.sin(t * 6.5 + fc.seed * 2) * 5);
      const jy = Math.round(Math.cos(t * 3.8 + fc.seed) * 7);
      // Chromatic ghost offset
      ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
      ctx.fillRect(fc.x + jx - 4, fc.y + jy, fc.w, fc.h);
      ctx.fillStyle = 'rgba(232, 121, 249, 0.28)';
      ctx.fillRect(fc.x + jx + 4, fc.y + jy, fc.w, fc.h);
      // Main glitched voxel chunk slice
      ctx.fillStyle = '#475569';
      ctx.fillRect(fc.x + jx, fc.y + jy, fc.w, fc.h);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(fc.x + jx, fc.y + jy, fc.w, 8);
      ctx.fillStyle = '#090617';
      ctx.fillRect(fc.x + jx + 12, fc.y + jy + 14, Math.max(12, fc.w - 26), 10);
    }

    // 6. Fractured Far Lands Combat Floor & Glitched Bedrock Strata
    ctx.fillStyle = '#3b475a';
    ctx.fillRect(minX, groundY, maxX - minX, 340);
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(minX, groundY + 72, maxX - minX, 268);
    // Warped grass-and-glitch top crust
    ctx.fillStyle = '#15803d';
    ctx.fillRect(minX, groundY, maxX - minX, 16);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(minX, groundY, maxX - minX, 6);
    for (let gx = minX; gx < maxX; gx += 48) {
      const idx = Math.abs((gx / 48) | 0);
      // Swiss-cheese subsurface cracks & magenta/cyan overflow veins
      ctx.fillStyle = '#090617';
      ctx.fillRect(gx + 8, groundY + 24 + (idx % 3) * 14, 24, 14);
      ctx.fillStyle = idx % 2 === 0 ? '#e879f9' : '#22d3ee';
      ctx.fillRect(gx + 2, groundY + 16, 18, 3);
      if (idx % 3 === 0) {
        ctx.fillStyle = '#272a30';
        ctx.fillRect(gx + 14, groundY + 4, 20, 12);
      }
    }

    // Glowing Glitch Horizon Line
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(minX, groundY);
    ctx.lineTo(maxX, groundY);
    ctx.stroke();

    ctx.fillStyle = '#f0abfc';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('BIOME://THE_FAR_LANDS — X: 12,550,821 · WORLD EDGE OVERFLOW', minX + 60, minY + 58);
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
      // Hanging glowing sculk-floral tendril vine (static from quality tier 1)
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
    // Reinforced Deepslate / Siftslate Portal Frame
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

  if (theme === 'stronghold') {
    ctx.save();
    paintFullVoid('#070a10');

    // 1. Subterranean Mossy Stone-Brick Vault Backdrop
    const vaultGrad = cachedVGradient2D(ctx, VGRAD_STRONGHOLD_VAULT, minY, groundY);
    ctx.fillStyle = vaultGrad;
    ctx.fillRect(minX, minY, maxX - minX, groundY - minY);
    onSkyPainted?.();

    // Staggered Stronghold Stone-Brick Mortar Courses & Mossy Patches
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 2;
    for (let y = minY + 48; y < groundY; y += 44) {
      ctx.beginPath();
      ctx.moveTo(minX, y);
      ctx.lineTo(maxX, y);
      ctx.stroke();
      const rowOffset = (((y - minY) / 44) & 1) === 0 ? 0 : 48;
      for (let x = minX + rowOffset; x < maxX; x += 96) {
        ctx.beginPath();
        ctx.moveTo(x, y - 44);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(34, 197, 94, 0.12)';
    for (const [mx, my, mw, mh] of [
      [-860, groundY - 210, 92, 42],
      [-370, groundY - 310, 84, 38],
      [330, groundY - 295, 96, 40],
      [790, groundY - 195, 88, 44]
    ]) {
      ctx.fillRect(mx, my, mw, mh);
    }

    // 2. Left Alcove: Stronghold Library Bookshelves & Cobwebs
    const libX = -760;
    const libTop = groundY - 220;
    ctx.fillStyle = '#451a03';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;
    ctx.fillRect(libX, libTop, 210, 220);
    ctx.strokeRect(libX, libTop, 210, 220);
    const bookColors = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7'];
    for (let row = 0; row < 4; row++) {
      const sy = libTop + 14 + row * 52;
      ctx.fillStyle = '#291509';
      ctx.fillRect(libX + 10, sy, 190, 36);
      for (let b = 0; b < 11; b++) {
        ctx.fillStyle = bookColors[(row * 3 + b) % bookColors.length];
        ctx.fillRect(libX + 16 + b * 16, sy + 6 + ((b + row) % 2) * 3, 12, 28 - ((b + row) % 2) * 3);
      }
    }

    // 3. Right Alcove: Wrought-Iron Stronghold Prison Cell & Silverfish Spawner Cage
    const cellX = 550;
    const cellTop = groundY - 215;
    ctx.fillStyle = '#090d14';
    ctx.fillRect(cellX, cellTop, 215, 215);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.strokeRect(cellX, cellTop, 215, 215);
    for (let bx = cellX + 24; bx < cellX + 205; bx += 26) {
      ctx.beginPath();
      ctx.moveTo(bx, cellTop);
      ctx.lineTo(bx, groundY);
      ctx.stroke();
    }
    ctx.fillStyle = '#475569';
    ctx.fillRect(cellX, cellTop + 98, 215, 10);

    // 4. Flickering Dungeon Wall Torches on Stone Pillars
    for (const tx of [-430, -250, 250, 430]) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(tx - 22, minY + 90, 44, groundY - (minY + 90));
      const flicker = 0.65 + Math.sin(t * 9 + tx) * 0.2;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(tx - 4, groundY - 190, 8, 26);
      ctx.fillStyle = `rgba(251, 146, 60, ${flicker * 0.28})`;
      ctx.beginPath();
      ctx.arc(tx, groundY - 198, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(tx - 5, groundY - 202, 10, 12);
    }

    // 5. Centerpiece: Raised End Portal Sanctum, 12 Lit Eyes of Ender & Bubbling Lava Pit!
    // Stone-Brick Stepped Altar flanking the central lava basin
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.fillRect(-195, groundY - 56, 95, 56);
    ctx.strokeRect(-195, groundY - 56, 95, 56);
    ctx.fillRect(100, groundY - 56, 95, 56);
    ctx.strokeRect(100, groundY - 56, 95, 56);

    // Starry End Rift hovering inside the active 12-Eye End Portal Ring
    const riftTop = groundY - 178;
    const riftW = 236;
    const riftH = 96;
    ctx.fillStyle = '#04020a';
    ctx.fillRect(-riftW * 0.5, riftTop, riftW, riftH);
    for (let s = 0; s < 18; s++) {
      const sx = -108 + ((s * 53 + Math.floor(t * 14)) % 216);
      const sy = riftTop + 10 + ((s * 29) % (riftH - 20));
      ctx.fillStyle = s % 3 === 0 ? '#2dd4bf' : (s % 2 === 0 ? '#e879f9' : '#e2e8f0');
      ctx.fillRect(sx, sy, 3, 3);
    }

    // Iconic Cream-Sandstone & Teal End Portal Frame Blocks + 12 Glowing Eyes of Ender
    const frameY = groundY - 82;
    ctx.fillStyle = '#d9f99d';
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 2.5;
    ctx.fillRect(-156, frameY, 312, 26);
    ctx.strokeRect(-156, frameY, 312, 26);
    ctx.fillStyle = '#115e59';
    ctx.fillRect(-154, frameY + 14, 308, 10);
    for (let e = 0; e < 12; e++) {
      const ex = -143 + e * 26;
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(ex - 6, frameY - 9, 12, 10);
      ctx.fillStyle = '#042f2e';
      ctx.fillRect(ex - 2, frameY - 7, 4, 6);
    }

    // Molten Lava Pool bubbling directly beneath the End Portal Frame!
    const lavaW = 165;
    ctx.fillStyle = '#9a3412';
    ctx.fillRect(-lavaW * 0.5 - 6, groundY - 8, lavaW + 12, 24);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(-lavaW * 0.5, groundY - 6, lavaW, 18);
    ctx.fillStyle = '#facc15';
    for (let lx = -lavaW * 0.5 + 10; lx < lavaW * 0.5 - 16; lx += 28) {
      const bubbleY = Math.sin(t * 5.5 + lx * 0.08) * 2.5;
      ctx.fillRect(lx, groundY - 5 + bubbleY, 16, 5);
    }

    // Subterranean Mossy Stone-Brick Combat Floor (preserving lava pool center)
    ctx.fillStyle = '#0b0f17';
    ctx.fillRect(minX - 400, groundY + 12, maxX - minX + 800, 400);
    ctx.fillStyle = '#334155';
    ctx.fillRect(minX, groundY, (-lavaW * 0.5) - minX, 24);
    ctx.fillRect(lavaW * 0.5, groundY, maxX - (lavaW * 0.5), 24);
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(minX, groundY, (-lavaW * 0.5) - minX, 4);
    ctx.fillRect(lavaW * 0.5, groundY, maxX - (lavaW * 0.5), 4);

    // Burn-band column, meniscus and edge posts over the real hazard pool (blur-free, every tier)
    const strongholdHazards = stageManager.lavaHazards || EMPTY_HAZARDS_2D;
    for (let hi = 0; hi < strongholdHazards.length; hi++) {
      const h = strongholdHazards[hi];
      if (!h) continue;
      const poolBaseY = h.y || groundY;
      drawHazardPoolCues2D(ctx, h, poolBaseY, poolBaseY - 6, HAZARD_POOL_STYLES_2D.lava, t, 0);
    }

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(minX, minY);
    ctx.lineTo(minX, groundY);
    ctx.moveTo(maxX, minY);
    ctx.lineTo(maxX, groundY);
    ctx.stroke();

    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('DUNGEON://THE_STRONGHOLD — END PORTAL SANCTUM (12/12 EYES LIT)', minX + 60, minY + 58);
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

  if (theme === 'youtube') {
    ctx.save();
    paintFullVoid('#0f0f0f');
    onSkyPainted?.();

    // 1. Top YouTube Masthead Navigation Bar
    ctx.fillStyle = '#18181b';
    ctx.fillRect(minX, minY, maxX - minX, 62);
    ctx.fillStyle = '#27272a';
    ctx.fillRect(minX, minY + 61, maxX - minX, 2);

    // YouTube Red Play Pill + Brand Wordmark
    ctx.fillStyle = '#ff0033';
    ctx.fillRect(minX + 54, minY + 15, 48, 32);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(minX + 73, minY + 23);
    ctx.lineTo(minX + 73, minY + 39);
    ctx.lineTo(minX + 88, minY + 31);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('YouTube', minX + 112, minY + 38);

    // Center Search Bar + Magnifying Button
    ctx.fillStyle = '#121212';
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 2;
    ctx.fillRect(-310, minY + 14, 560, 34);
    ctx.strokeRect(-310, minY + 14, 560, 34);
    ctx.fillStyle = '#27272a';
    ctx.fillRect(250, minY + 14, 62, 34);
    ctx.strokeRect(250, minY + 14, 62, 34);
    ctx.fillStyle = '#a1a1aa';
    ctx.font = '13px monospace';
    ctx.fillText('Stick vs Zombies - Official Fight (1080p60)', -292, minY + 36);
    ctx.fillStyle = '#e4e4e7';
    ctx.fillText('🔍', 272, minY + 36);

    // Live Stream Indicator Pill on Right
    const livePulse = 0.65 + Math.sin(t * 5.2) * 0.3;
    ctx.fillStyle = `rgba(255, 0, 51, ${livePulse})`;
    ctx.fillRect(maxX - 188, minY + 16, 126, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('● LIVE 1080p60', maxX - 174, minY + 35);

    // 2. Left Creator Studio Award Plaques (Silver, Gold, Red Diamond)
    const plaques = [
      { y: groundY - 395, frame: '#cbd5e1', gem: '#f8fafc', label: '100K SILVER' },
      { y: groundY - 285, frame: '#facc15', gem: '#fef08a', label: '1M GOLD' },
      { y: groundY - 175, frame: '#ff0033', gem: '#38bdf8', label: '10M DIAMOND' }
    ];
    for (let i = 0; i < plaques.length; i++) {
      const pl = plaques[i];
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = pl.frame;
      ctx.lineWidth = 2.5;
      ctx.fillRect(-900, pl.y, 165, 86);
      ctx.strokeRect(-900, pl.y, 165, 86);
      ctx.fillStyle = pl.frame;
      ctx.fillRect(-848, pl.y + 18, 60, 38);
      ctx.fillStyle = pl.gem;
      ctx.beginPath();
      ctx.moveTo(-824, pl.y + 27);
      ctx.lineTo(-824, pl.y + 47);
      ctx.lineTo(-806, pl.y + 37);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e4e4e7';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(pl.label, -872, pl.y + 74);
    }

    // 3. Central 16:9 Cinema Video Player Frame
    const vidX = -430;
    const vidY = groundY - 425;
    const vidW = 860;
    const vidH = 330;
    ctx.fillStyle = '#09090b';
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 3;
    ctx.fillRect(vidX, vidY, vidW, vidH);
    ctx.strokeRect(vidX, vidY, vidW, vidH);

    // Subtle Theater Ambient Glow + Center Play Emblem
    const playScale = 1 + Math.sin(t * 3.4) * 0.05;
    ctx.save();
    ctx.translate(0, vidY + vidH * 0.46);
    ctx.scale(playScale, playScale);
    ctx.fillStyle = 'rgba(255, 0, 51, 0.88)';
    ctx.fillRect(-62, -42, 124, 84);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(-62, -42, 124, 84);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-16, -22);
    ctx.lineTo(-16, 22);
    ctx.lineTo(26, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Video Player Scrubbing Timeline & Controls
    const scrubRatio = 0.52 + Math.sin(t * 0.85) * 0.32;
    const scrubW = Math.round((vidW - 36) * scrubRatio);
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(vidX + 18, vidY + vidH - 32, vidW - 36, 6);
    ctx.fillStyle = '#ff0033';
    ctx.fillRect(vidX + 18, vidY + vidH - 32, scrubW, 6);
    ctx.beginPath();
    ctx.arc(vidX + 18 + scrubW, vidY + vidH - 29, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e4e4e7';
    ctx.font = '11px monospace';
    ctx.fillText('▶  ❚❚   🔊   04:20 / 10:01', vidX + 22, vidY + vidH - 10);
    ctx.fillText('⚙ HD  ▭  ⛶', vidX + vidW - 118, vidY + vidH - 10);

    // Below-Video Title, Channel Avatar & Subscribe CTA Bar
    ctx.fillStyle = '#f4f4f5';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('Animation vs. YouTube — Stick vs Zombies Arena', vidX + 4, groundY - 68);
    ctx.fillStyle = '#ff0033';
    ctx.fillRect(72, groundY - 56, 152, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('🔔 SUBSCRIBE 10M', 84, groundY - 37);
    ctx.fillStyle = '#27272a';
    ctx.fillRect(238, groundY - 56, 190, 30);
    ctx.fillStyle = '#e4e4e7';
    ctx.fillText('👍 999K  |  ↗ SHARE', 252, groundY - 37);

    // 4. Right Sidebar "Up Next" Thumbnail Queue
    const thumbs = [
      { y: groundY - 415, accent: '#38bdf8', title: 'AvA 8: Lake Showdown', dur: '14:22' },
      { y: groundY - 300, accent: '#22c55e', title: 'Minecraft vs Zombies', dur: '09:45' },
      { y: groundY - 185, accent: '#facc15', title: 'Chrome & Spotify Mix', dur: '06:18' }
    ];
    for (let i = 0; i < thumbs.length; i++) {
      const th = thumbs[i];
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = '#3f3f46';
      ctx.lineWidth = 2;
      ctx.fillRect(475, th.y, 150, 84);
      ctx.strokeRect(475, th.y, 150, 84);
      ctx.fillStyle = th.accent;
      ctx.fillRect(483, th.y + 8, 42, 42);
      ctx.fillStyle = '#09090b';
      ctx.fillRect(574, th.y + 62, 46, 16);
      ctx.fillStyle = '#ffffff';
      ctx.font = '10px monospace';
      ctx.fillText(th.dur, 580, th.y + 74);
      ctx.fillStyle = '#e4e4e7';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(th.title, 636, th.y + 32);
      ctx.fillStyle = '#a1a1aa';
      ctx.fillText('Alan-Style Arena • 8.2M', 636, th.y + 54);
    }

    // 5. Combat Floor Deck + Glowing Red Progress Scrub Line
    ctx.fillStyle = '#18181b';
    ctx.fillRect(minX, groundY, maxX - minX, 320);
    ctx.fillStyle = '#ff0033';
    ctx.fillRect(minX, groundY - 3, maxX - minX, 6);
    ctx.fillStyle = '#27272a';
    ctx.fillRect(minX - 24, minY, 24, groundY - minY + 40);
    ctx.fillRect(maxX, minY, 24, groundY - minY + 40);
    ctx.restore();
    return true;
  }

  if (theme === 'chrome') {
    ctx.save();
    paintFullVoid('#202124');
    onSkyPainted?.();

    // 1. Top Multi-Tab Browser Strip + Traffic Lights + Omnibox URL Bar
    ctx.fillStyle = '#292a2d';
    ctx.fillRect(minX, minY, maxX - minX, 44);
    const lights = ['#ff5f56', '#ffbd2e', '#27c93f'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = lights[i];
      ctx.beginPath();
      ctx.arc(minX + 38 + i * 22, minY + 22, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const tabs = [
      { x: minX + 120, label: '🌐 Stick Arena', color: '#4285f4', active: true },
      { x: minX + 360, label: '🦖 chrome://dino', color: '#ea4335', active: false },
      { x: minX + 600, label: '🕶 Incognito Tab', color: '#fbbc05', active: false },
      { x: minX + 840, label: '⚙ DevTools [F12]', color: '#34a853', active: false }
    ];
    for (let i = 0; i < tabs.length; i++) {
      const tb = tabs[i];
      ctx.fillStyle = tb.active ? '#35363a' : '#202124';
      ctx.fillRect(tb.x, minY + 8, 226, 36);
      ctx.fillStyle = tb.color;
      ctx.fillRect(tb.x, minY + 8, 226, 4);
      ctx.fillStyle = '#e8eaed';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(tb.label, tb.x + 14, minY + 30);
      ctx.fillStyle = '#9aa0a6';
      ctx.fillText('×', tb.x + 204, minY + 30);
    }

    // Omnibox Toolbar
    ctx.fillStyle = '#35363a';
    ctx.fillRect(minX, minY + 44, maxX - minX, 46);
    ctx.fillStyle = '#202124';
    ctx.strokeStyle = '#5f6368';
    ctx.lineWidth = 1.5;
    ctx.fillRect(minX + 140, minY + 52, maxX - minX - 280, 30);
    ctx.strokeRect(minX + 140, minY + 52, maxX - minX - 280, 30);
    ctx.fillStyle = '#9aa0a6';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('←   →   ↻', minX + 34, minY + 72);
    ctx.fillStyle = '#8ab4f8';
    ctx.font = '13px monospace';
    ctx.fillText('🔒 https://chrome.google.com/stick-vs-zombies/arena', minX + 162, minY + 72);
    ctx.fillStyle = '#fbbc05';
    ctx.fillText('★', maxX - 168, minY + 72);

    // 2. Central 4-Color Google Chrome Spinning Ring Emblem
    const ringY = groundY - 268;
    const ringColors = ['#ea4335', '#fbbc05', '#34a853'];
    ctx.save();
    ctx.translate(0, ringY);
    ctx.rotate(t * 0.35);
    for (let s = 0; s < 3; s++) {
      const a0 = (s * Math.PI * 2) / 3 - Math.PI * 0.75;
      const a1 = a0 + (Math.PI * 2) / 3 + 0.03;
      ctx.fillStyle = ringColors[s];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 88, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4285f4';
    ctx.beginPath();
    ctx.arc(0, 0, 35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Iconic Chrome Offline T-Rex Dino Runner Horizon (groundY - 92..groundY)
    const desertY = groundY - 28;
    ctx.strokeStyle = '#5f6368';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(minX + 60, desertY);
    ctx.lineTo(maxX - 60, desertY);
    ctx.stroke();

    // Retro Score Readout
    const scoreTick = String(4820 + Math.floor(t * 14) % 90000).padStart(5, '0');
    ctx.fillStyle = '#9aa0a6';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`NO INTERNET // HI 99999  ${scoreTick}`, 470, groundY - 108);

    // Pixel Desert Cacti
    const cactusXs = [-520, -140, 410, 740];
    for (let i = 0; i < cactusXs.length; i++) {
      const cx = cactusXs[i];
      ctx.fillStyle = '#9aa0a6';
      ctx.fillRect(cx - 6, desertY - 46, 12, 46);
      ctx.fillRect(cx - 18, desertY - 34, 12, 8);
      ctx.fillRect(cx - 18, desertY - 44, 8, 14);
      ctx.fillRect(cx + 6, desertY - 28, 12, 8);
      ctx.fillRect(cx + 10, desertY - 40, 8, 16);
    }

    // Animated Pixel Chrome Offline T-Rex Dino (hopping & running!)
    const dinoX = -740;
    const dinoHop = Math.abs(Math.sin(t * 4.2)) * 18;
    const dy = desertY - dinoHop;
    ctx.fillStyle = '#bdc1c6';
    ctx.fillRect(dinoX, dy - 56, 30, 20);      // Snout & head
    ctx.fillRect(dinoX - 10, dy - 38, 28, 24); // Torso
    ctx.fillRect(dinoX - 22, dy - 32, 12, 12); // Tail
    ctx.fillRect(dinoX + 18, dy - 30, 8, 6);   // Tiny T-Rex arm!
    const legSwap = Math.floor(t * 10) % 2;
    ctx.fillRect(dinoX - 6, dy - 14, 7, legSwap === 0 ? 14 : 9);
    ctx.fillRect(dinoX + 8, dy - 14, 7, legSwap === 1 ? 14 : 9);
    ctx.fillStyle = '#202124';
    ctx.fillRect(dinoX + 8, dy - 51, 5, 5);    // Dino pixel eye

    // 4. Combat Floor = Chrome Downloads Bar with 4-Color Google Stripe
    ctx.fillStyle = '#292a2d';
    ctx.fillRect(minX, groundY, maxX - minX, 320);
    const spanQuarter = (maxX - minX) * 0.25;
    const gCols = ['#4285f4', '#ea4335', '#fbbc05', '#34a853'];
    for (let q = 0; q < 4; q++) {
      ctx.fillStyle = gCols[q];
      ctx.fillRect(minX + q * spanQuarter, groundY - 3, spanQuarter + 1, 6);
    }
    ctx.fillStyle = '#35363a';
    ctx.fillRect(minX + 60, groundY + 12, 240, 26);
    ctx.fillRect(minX + 320, groundY + 12, 240, 26);
    ctx.fillStyle = '#e8eaed';
    ctx.font = '11px monospace';
    ctx.fillText('⬇ stick_arena_setup.exe', minX + 76, groundY + 29);
    ctx.fillText('⬇ chrome_dino_mod.zip', minX + 336, groundY + 29);
    ctx.restore();
    return true;
  }

  if (theme === 'spotify') {
    ctx.save();
    const bgGrad = cachedVGradient2D(ctx, VGRAD_SPOTIFY_BACKDROP, minY, groundY);
    paintFullVoid(bgGrad);
    onSkyPainted?.();

    // 1. Left "Your Library" Sidebar Panel
    ctx.fillStyle = '#09090b';
    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 2;
    ctx.fillRect(minX + 24, minY + 24, 340, groundY - minY - 40);
    ctx.strokeRect(minX + 24, minY + 24, 340, groundY - minY - 40);

    // Spotify Brand Green Circle + Sound Waves
    ctx.fillStyle = '#1db954';
    ctx.beginPath();
    ctx.arc(minX + 68, minY + 64, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 3;
    for (let w = 0; w < 3; w++) {
      ctx.beginPath();
      ctx.moveTo(minX + 57 + w * 2, minY + 58 + w * 6);
      ctx.lineTo(minX + 79 - w * 2, minY + 60 + w * 6);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Spotify', minX + 98, minY + 71);

    const playlists = [
      '🏠  Home',
      '🔍  Search',
      '📚  Your Library',
      '💚  Liked Songs • 412',
      '🔥  Stick Fight BPM 175',
      '⚡  Boss Rush Synthwave',
      '🎧  Animator Lo-Fi Beats'
    ];
    ctx.font = 'bold 13px monospace';
    for (let i = 0; i < playlists.length; i++) {
      ctx.fillStyle = i === 4 ? '#1db954' : '#b3b3b3';
      ctx.fillText(playlists[i], minX + 48, minY + 124 + i * 38);
    }

    // 2. Center Spinning Vinyl LP & Playlist Header
    const vinylX = -150;
    const vinylY = groundY - 355;
    ctx.save();
    ctx.translate(vinylX, vinylY);
    ctx.rotate(t * 1.9);
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1db954';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#86efac';
    ctx.fillRect(-3, -64, 6, 18);
    ctx.restore();

    ctx.fillStyle = '#1db954';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('VERIFIED PLAYLIST • STAGE 29', -56, vinylY - 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('STICK VS ZOMBIES OST', -56, vinylY - 4);
    ctx.fillStyle = '#a1a1aa';
    ctx.font = '13px monospace';
    ctx.fillText('DJ Second Coming • 27 Tracks • 175 BPM Bass Drop', -56, vinylY + 24);

    // 3. Live Animated 24-Bar #1DB954 Audio Spectrum Equalizer across Main Stage
    const eqCount = 24;
    const eqStartX = -540;
    const eqStep = 58;
    for (let i = 0; i < eqCount; i++) {
      const waveA = Math.sin(t * 7.4 + i * 0.58) * 0.5 + 0.5;
      const waveB = Math.cos(t * 4.9 - i * 0.33) * 0.5 + 0.5;
      const barH = Math.round(34 + (waveA * 0.65 + waveB * 0.35) * 165);
      const bx = eqStartX + i * eqStep;
      ctx.fillStyle = 'rgba(29, 185, 84, 0.78)';
      ctx.fillRect(bx, groundY - 12 - barH, 38, barH);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(bx, groundY - 18 - barH, 38, 6);
    }

    // 4. Combat Floor = Spotify "Now Playing" Transport Footer Bar
    ctx.fillStyle = '#18181b';
    ctx.fillRect(minX, groundY, maxX - minX, 320);
    ctx.fillStyle = '#1db954';
    ctx.fillRect(minX, groundY - 3, maxX - minX, 6);

    // Transport Controls & Progress Readout
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, groundY + 26, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-5, groundY + 19, 4, 14);
    ctx.fillRect(2, groundY + 19, 4, 14);
    ctx.fillStyle = '#b3b3b3';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('🔀   ⏮', -95, groundY + 31);
    ctx.fillText('⏭   🔁', 34, groundY + 31);
    ctx.fillStyle = '#1db954';
    ctx.fillText('♫ NOW PLAYING: BASS DROP ARENA', minX + 54, groundY + 31);
    ctx.fillText('🔊 ████████░░ 85%', maxX - 240, groundY + 31);
    ctx.restore();
    return true;
  }

  if (theme === 'slides') {
    ctx.save();
    paintFullVoid('#e8eaed');
    onSkyPainted?.();

    // 1. Top Google Slides Gold Ribbon & Toolbar
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(minX, minY, maxX - minX, 82);
    ctx.fillStyle = '#dadce0';
    ctx.fillRect(minX, minY + 81, maxX - minX, 2);

    // Gold Google Slides Document Icon
    ctx.fillStyle = '#fbbc04';
    ctx.fillRect(minX + 44, minY + 16, 36, 46);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(minX + 51, minY + 30, 22, 18);
    ctx.fillStyle = '#202124';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Stick_vs_Zombies_Strategy_Deck.slides', minX + 94, minY + 36);
    ctx.fillStyle = '#5f6368';
    ctx.font = '12px monospace';
    ctx.fillText('File  Edit  View  Insert  Slide  Format  Arrange  Tools', minX + 94, minY + 56);

    // Formatting Strip + Yellow [ ▶ Slideshow ] CTA Button
    ctx.fillStyle = '#f1f3f4';
    ctx.fillRect(-120, minY + 46, 520, 26);
    ctx.fillStyle = '#3c4043';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('+  ↶  ↷  |  Arial  18pt  |  B   I   U   A   🔗   ⊞', -104, minY + 64);

    ctx.fillStyle = '#fbbc04';
    ctx.fillRect(maxX - 216, minY + 20, 158, 38);
    ctx.fillStyle = '#202124';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('▶ SLIDESHOW', maxX - 188, minY + 44);

    // 2. Left Vertical Slide Filmstrip (Slides 1..4)
    ctx.fillStyle = '#f8f9fa';
    ctx.strokeStyle = '#dadce0';
    ctx.lineWidth = 2;
    ctx.fillRect(minX + 22, minY + 96, 250, groundY - minY - 110);
    ctx.strokeRect(minX + 22, minY + 96, 250, groundY - minY - 110);

    for (let s = 0; s < 4; s++) {
      const sy = minY + 114 + s * 96;
      const active = s === 1;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = active ? '#fbbc04' : '#bdc1c6';
      ctx.lineWidth = active ? 3.5 : 1.5;
      ctx.fillRect(minX + 58, sy, 190, 78);
      ctx.strokeRect(minX + 58, sy, 190, 78);
      ctx.fillStyle = active ? '#d97706' : '#5f6368';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(String(s + 1), minX + 36, sy + 44);
      ctx.fillStyle = active ? '#fbbc04' : '#e8eaed';
      ctx.fillRect(minX + 68, sy + 10, 170, 12);
      ctx.fillStyle = '#9aa0a6';
      ctx.fillRect(minX + 68, sy + 30, 110, 6);
      ctx.fillRect(minX + 68, sy + 44, 140, 6);
    }

    // 3. Central 16:9 Crisp White Presentation Slide Canvas
    const slideX = -590;
    const slideY = groundY - 438;
    const slideW = 1420;
    const slideH = 408;

    // Soft Drop Shadow + Crisp White Slide Sheet
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(slideX + 10, slideY + 10, slideW, slideH);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.fillRect(slideX, slideY, slideW, slideH);
    ctx.strokeRect(slideX, slideY, slideW, slideH);

    // Slide Gold Accent Header Bar
    ctx.fillStyle = '#fbbc04';
    ctx.fillRect(slideX, slideY, slideW, 16);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('SLIDE 02: HOW TO DEFEAT ZOMBIES (Q4 REPORT)', slideX + 42, slideY + 58);

    // Left Editable Text Box with Blue Free-Transform Handles (□)
    const boxX = slideX + 44;
    const boxY = slideY + 86;
    const boxW = 610;
    const boxH = 265;
    ctx.strokeStyle = '#4285f4';
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    const handles = [
      [boxX, boxY], [boxX + boxW * 0.5, boxY], [boxX + boxW, boxY],
      [boxX, boxY + boxH * 0.5], [boxX + boxW, boxY + boxH * 0.5],
      [boxX, boxY + boxH], [boxX + boxW * 0.5, boxY + boxH], [boxX + boxW, boxY + boxH]
    ];
    for (let h = 0; h < handles.length; h++) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(handles[h][0] - 5, handles[h][1] - 5, 10, 10);
      ctx.strokeRect(handles[h][0] - 5, handles[h][1] - 5, 10, 10);
    }
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('• 1. Build Voxel Cover [V / B]', boxX + 26, boxY + 54);
    ctx.fillText('• 2. Equip Giant Pink Eraser', boxX + 26, boxY + 106);
    ctx.fillText('• 3. Launch Air Juggle Combos', boxX + 26, boxY + 158);
    ctx.fillText('• 4. Breach Rocket Corp Next →', boxX + 26, boxY + 210);

    // Right Column: Live Animated 4-Color Google Bar Chart
    const chartX = slideX + 740;
    const chartBaseY = slideY + 350;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(chartX, slideY + 95);
    ctx.lineTo(chartX, chartBaseY);
    ctx.lineTo(chartX + 590, chartBaseY);
    ctx.stroke();

    const bars = [
      { label: 'INK', color: '#4285f4', baseH: 135 },
      { label: 'COMBO', color: '#ea4335', baseH: 185 },
      { label: 'SPEED', color: '#fbbc04', baseH: 155 },
      { label: 'VICTORY', color: '#34a853', baseH: 225 }
    ];
    for (let b = 0; b < bars.length; b++) {
      const br = bars[b];
      const pulseH = br.baseH + Math.round(Math.sin(t * 2.8 + b * 1.1) * 14);
      const bx = chartX + 46 + b * 134;
      ctx.fillStyle = br.color;
      ctx.fillRect(bx, chartBaseY - pulseH, 84, pulseH);
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(br.label, bx + 12, chartBaseY + 22);
    }

    // 4. Combat Floor = Speaker Notes & Ruler Deck
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(minX, groundY, maxX - minX, 320);
    ctx.fillStyle = '#fbbc04';
    ctx.fillRect(minX, groundY - 3, maxX - minX, 6);
    ctx.fillStyle = '#5f6368';
    ctx.font = '13px monospace';
    ctx.fillText('Speaker notes: Watch out for incoming waves while presenting Slide 02!', -310, groundY + 28);
    ctx.restore();
    return true;
  }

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

    // 1. Drop / Root / Breath / Seismic Slam / Far Lands Chunk multi-circle floor telegraphs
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
        if (z.type === 'mutated_enderman') {
          ctx.beginPath();
          ctx.ellipse(bx, groundY - 4, 48, 9, 0, 0, Math.PI * 2);
          strokeTelegraph(ctx, pal.accent, 1.8, pal);
        }
      }
      ctx.restore();
    }

    // 2. Horizontal Lane Telegraphs (Swoop, Warden Sonic Boom, Warden Charge, Creaking / Mutated Enderman Blink)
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
      // Bright teleport arrival reticle for Mutated Enderman Void Blink
      if (z.type === 'mutated_enderman' && z.state === 'blink_windup') {
        ctx.beginPath();
        ctx.ellipse(endX, groundY - 4, 62, 13, 0, 0, Math.PI * 2);
        strokeTelegraph(ctx, pal.accent, 3, pal);
      }
      ctx.restore();
    }

    // 2b. Mutated Enderman Void Rift Scream pull zone ring
    if (z.type === 'mutated_enderman' && z.state === 'scream_windup') {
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

    // 2c. Bowsy Mario Jump & Stomp landing ring + dashed arc preview
    if (z.type === 'bowsy_mario' && (z.state === 'stomp_windup' || z.state === 'stomp_leap')) {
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
    theme !== 'stronghold' &&
    theme !== 'the_end' &&
    theme !== 'aether' &&
    theme !== 'ancient_city' &&
    theme !== 'pale_garden' &&
    theme !== 'ice_caves' &&
    theme !== 'desert_pyramid' &&
    theme !== 'overworld' &&
    theme !== 'far_lands' &&
    theme !== 'the_sift' &&
    theme !== 'youtube' &&
    theme !== 'chrome' &&
    theme !== 'spotify' &&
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
    if (theme === 'stronghold') {
      // Cracked & Mossy Stronghold Stone-Brick Ledges + Moving Stone-Brick Bridge
      const isBridge = Boolean(p.axis);
      ctx.fillStyle = isBridge ? '#283240' : '#374151';
      ctx.strokeStyle = isBridge ? '#2dd4bf' : '#64748b';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - halfW, topY, p.width, p.height);
      ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
      ctx.fillStyle = isBridge ? '#2dd4bf' : '#22c55e';
      ctx.fillRect(p.x - halfW + 2, topY + 2, p.width - 4, 4);
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 1.5;
      for (let bx = p.x - halfW + 28; bx < p.x + halfW - 14; bx += 32) {
        ctx.beginPath();
        ctx.moveTo(bx, topY + 6);
        ctx.lineTo(bx, p.y - 2);
        ctx.stroke();
      }
    } else if (theme === 'the_end') {
      ctx.fillStyle = '#2d123f';
      ctx.strokeStyle = '#d946ef';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - halfW, topY, p.width, p.height);
      ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(p.x - halfW + 2, topY + 2, p.width - 4, 5);
    } else if (theme === 'aether') {
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - halfW, topY, p.width, p.height);
      ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(p.x - halfW + 2, topY + 2, p.width - 4, 5);
    } else if (theme === 'ancient_city') {
      ctx.fillStyle = '#09151d';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - halfW, topY, p.width, p.height);
      ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
      const pulse = 0.55 + Math.sin(t * 4 + p.x * 0.02) * 0.35;
      ctx.fillStyle = `rgba(34, 211, 238, ${pulse})`;
      for (let sx = p.x - halfW + 14; sx < p.x + halfW - 14; sx += 28) {
        ctx.fillRect(sx, topY + 3, 12, 4);
      }
    } else if (theme === 'pale_garden') {
      ctx.fillStyle = '#474d54';
      ctx.strokeStyle = '#aeb6bf';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - halfW, topY, p.width, p.height);
      ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
      ctx.fillStyle = '#cfd6dc';
      ctx.fillRect(p.x - halfW + 2, topY + 2, p.width - 4, 6);
      // Hanging pale moss strands below bough
      ctx.strokeStyle = 'rgba(195, 204, 212, 0.72)';
      ctx.lineWidth = 2;
      for (let mx = p.x - halfW + 18; mx < p.x + halfW - 14; mx += 34) {
        const sway = Math.sin(t * 1.8 + mx * 0.05) * 4;
        ctx.beginPath();
        ctx.moveTo(mx, p.y);
        ctx.lineTo(mx + sway, p.y + 18 + ((Math.abs(mx) | 0) % 10));
        ctx.stroke();
      }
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
      // Stepped Sandstone Pyramid Galleries with Orange Terracotta Trim + Chiseled Sandstone Counterweight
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
    } else if (theme === 'overworld') {
      const isMinecart = Boolean(p.axis);
      if (isMinecart) {
        // Iron Minecart riding Powered Redstone Rails
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.fillRect(p.x - halfW, topY, p.width, p.height);
        ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(p.x - halfW + 4, topY + 2, p.width - 8, 5);
        ctx.fillStyle = '#facc15';
        for (let rx = p.x - halfW + 14; rx < p.x + halfW - 14; rx += 28) {
          ctx.fillRect(rx, topY + 3, 10, 3);
        }
        // Iron wheels underneath
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(p.x - halfW + 22, p.y + 3, 6, 0, Math.PI * 2);
        ctx.arc(p.x + halfW - 22, p.y + 3, 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Oak Planks & Cobblestone Village / Canopy Ledges with Lush Grass Turf Cap
        ctx.fillStyle = '#8b5a2b';
        ctx.strokeStyle = '#3e2712';
        ctx.lineWidth = 2;
        ctx.fillRect(p.x - halfW, topY, p.width, p.height);
        ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(p.x - halfW + 1, topY + 1, p.width - 2, 7);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(p.x - halfW + 2, topY + 1, p.width - 4, 4);
      }
    } else if (theme === 'far_lands') {
      const isJitter = Boolean(p.axis);
      if (isJitter) {
        // Moving Corrupted Glitch-Bedrock Chunk with chromatic shear shimmer
        const jOff = Math.round(Math.sin(t * 14 + p.x * 0.04) * 2);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
        ctx.fillRect(p.x - halfW - 3 + jOff, topY, p.width, p.height);
        ctx.fillStyle = '#272a30';
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2;
        ctx.fillRect(p.x - halfW, topY, p.width, p.height);
        ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(p.x - halfW + 2, topY + 2, p.width - 4, 5);
        ctx.fillStyle = '#090b10';
        for (let bx = p.x - halfW + 14; bx < p.x + halfW - 18; bx += 28) {
          ctx.fillRect(bx, topY + 10, 14, Math.max(6, p.height - 14));
        }
      } else {
        // Fractured Far Lands Swiss-Cheese Overhang Ledge with Grass Crust & Glitch Seams
        ctx.fillStyle = '#52606d';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.fillRect(p.x - halfW, topY, p.width, p.height);
        ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(p.x - halfW + 1, topY + 1, p.width - 2, 7);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(p.x - halfW + 2, topY + 1, p.width - 4, 3);
        // Dark Swiss-cheese pockets + magenta/cyan pixel-shear line
        ctx.fillStyle = '#090617';
        for (let hx = p.x - halfW + 16; hx < p.x + halfW - 22; hx += 38) {
          ctx.fillRect(hx, topY + 11, 18, Math.max(6, p.height - 14));
        }
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(p.x - halfW + 2, p.y - 3, p.width * 0.45, 2);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(p.x + 4, p.y - 3, p.width * 0.42, 2);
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
    } else if (theme === 'youtube') {
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = '#3f3f46';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - halfW, topY, p.width, p.height);
      ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
      const progW = p.axis ? p.width - 4 : Math.round((p.width - 4) * 0.72);
      ctx.fillStyle = '#ff0033';
      ctx.fillRect(p.x - halfW + 2, topY + 2, progW, 5);
      ctx.beginPath();
      ctx.arc(p.x - halfW + 2 + progW, topY + 4.5, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f4f4f5';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`▶ ${p.title || 'YouTube'}`, p.x - halfW + 10, topY + 17);
    } else if (theme === 'chrome') {
      const accent = p.accent || '#4285f4';
      ctx.fillStyle = '#35363a';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - halfW, topY, p.width, p.height);
      ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
      ctx.fillStyle = accent;
      ctx.fillRect(p.x - halfW + 2, topY + 2, p.width - 4, 4);
      ctx.beginPath();
      ctx.arc(p.x - halfW + 12, topY + 13, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8eaed';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(p.title || 'Tab', p.x - halfW + 22, topY + 17);
      ctx.fillStyle = '#9aa0a6';
      ctx.fillText('×', p.x + halfW - 14, topY + 17);
    } else if (theme === 'spotify') {
      const isLift = p.axis === 'y';
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = '#1db954';
      ctx.lineWidth = isLift ? 2.5 : 2;
      ctx.fillRect(p.x - halfW, topY, p.width, p.height);
      ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
      ctx.fillStyle = '#1db954';
      ctx.fillRect(p.x - halfW + 2, topY + 2, p.width - 4, 5);
      ctx.fillStyle = '#86efac';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`♫ ${p.title || 'Track'}`, p.x - halfW + 10, topY + 17);
    } else if (theme === 'slides') {
      const borderCol = p.axis ? '#fbbc04' : '#4285f4';
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - halfW, topY, p.width, p.height);
      ctx.strokeRect(p.x - halfW, topY, p.width, p.height);
      // 4 Free-Transform corner handles (□)
      const corners = [
        [p.x - halfW, topY],
        [p.x + halfW, topY],
        [p.x - halfW, p.y],
        [p.x + halfW, p.y]
      ];
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(corners[c][0] - 3.5, corners[c][1] - 3.5, 7, 7);
        ctx.strokeRect(corners[c][0] - 3.5, corners[c][1] - 3.5, 7, 7);
      }
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(p.title || 'Slide_Box', p.x - halfW + 10, topY + 15);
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
  // Mid cobblestone / slate layer
  ctx.fillStyle = strataMid;
  ctx.fillRect(wx, groundY + 48, wallW, 84);
  // Deep bedrock layer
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
 * Renders destructible TNT ground craters cutting through the 2D arena floor into the void/lava below.
 */
export function drawGroundCraters2D(ctx, groundHoles, groundY = 0, theme = 'desktop', stageTime = 0) {
  if (!ctx || !Array.isArray(groundHoles) || groundHoles.length === 0) return false;
  const t = Number(stageTime) || 0;
  const isFloating = theme === 'the_end' || theme === 'aether' || theme === 'cloud_cache' || theme === 'lucky_orb';
  const shaftH = isFloating ? 196 : 336;

  let voidTop = '#0b1120';
  let voidDeep = '#03050b';
  let lipCol = '#38bdf8';
  let strataUpper = '#475569';
  let strataMid = '#334155';
  let strataDeep = '#1e293b';

  if (theme === 'stronghold') {
    voidTop = '#090d14';
    voidDeep = '#03060a';
    lipCol = '#2dd4bf';
    strataUpper = '#64748b';
    strataMid = '#374151';
    strataDeep = '#1f2937';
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
  } else if (theme === 'overworld') {
    voidTop = '#111827';
    voidDeep = '#030712';
    lipCol = '#4ade80';
    strataUpper = '#92400e';
    strataMid = '#64748b';
    strataDeep = '#1e293b';
  } else if (theme === 'far_lands') {
    voidTop = '#0b071a';
    voidDeep = '#04020b';
    lipCol = '#e879f9';
    strataUpper = '#64707d';
    strataMid = '#312e81';
    strataDeep = '#090b10';
  } else if (theme === 'the_sift') {
    voidTop = '#06262d';
    voidDeep = '#041218';
    lipCol = '#f472b6';
    strataUpper = '#2e2438';
    strataMid = '#134e4a';
    strataDeep = '#130e1c';
  } else if (theme === 'minecraft') {
    voidTop = '#2a080c';
    voidDeep = '#120307';
    lipCol = '#f97316';
    strataUpper = '#991b1b';
    strataMid = '#7f1d1d';
    strataDeep = '#31102f';
  } else if (theme === 'the_end') {
    voidTop = '#090414';
    voidDeep = '#05020b';
    lipCol = '#e879f9';
    strataUpper = '#fef08a';
    strataMid = '#d4d4aa';
    strataDeep = '#312e81';
  } else if (theme === 'aether' || theme === 'cloud_cache') {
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
  } else if (theme === 'ancient_city') {
    voidTop = '#041019';
    voidDeep = '#02060c';
    lipCol = '#22d3ee';
    strataUpper = '#0e7490';
    strataMid = '#1e293b';
    strataDeep = '#0f172a';
  } else if (theme === 'pale_garden') {
    voidTop = '#0c0f14';
    voidDeep = '#040609';
    lipCol = '#cbd5e1';
    strataUpper = '#94a3b8';
    strataMid = '#475569';
    strataDeep = '#1e293b';
  } else if (theme === 'youtube') {
    lipCol = '#ff0033';
  } else if (theme === 'spotify') {
    lipCol = '#1db954';
  } else if (theme === 'chrome') {
    lipCol = '#4285f4';
  } else if (theme === 'slides') {
    lipCol = '#fbbc04';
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

    // Subtle subterranean bedrock strata lines inside the shaft
    ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
    for (let sy = groundY + 38; sy < groundY + shaftH - 28; sy += 36) {
      ctx.fillRect(x0 + 12, sy, Math.max(8, w - 24), 3);
    }

    // 2. Stage 7 Nether Lava Sea glowing at the bottom of the blasted breach
    if (theme === 'minecraft') {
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

    // 4. Scorched TNT blast lip rubble on the surface edges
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


