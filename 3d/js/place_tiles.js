// The blocks and floors: smooth drawings on a 64 x 64 field, shared by the 2D sprites and
// the 3D textures. The general ones are in block_tiles.js, the ground of stages 1 to 17 in
// room_tiles.js; here are those of the six places, and the loose things of The Spillover.
import { BLOCK_PALETTES, BLOCK_TILES } from './block_tiles.js?v=1.1';
import { ROOM_TILES } from './room_tiles.js?v=1.1';
import { INK, chance, disc, line, poly, rect, shape, word } from './pen.js?v=1.1';

const FILES = Object.freeze({
  folder(c) {
    rect(c, 5, 12, 28, 14, '#ffc95a', 3.5, INK, 4);
    rect(c, 5, 18, 54, 38, '#ffc95a', 3.5, INK, 5);
    rect(c, 5, 27, 54, 29, '#ffd984', 3.5, INK, 5);
  },
  unknown_file(c) {
    poly(c, [9, 4, 41, 4, 55, 18, 55, 60, 9, 60], '#f4f0ff', 3.5);
    line(c, [41, 4, 41, 18, 55, 18], INK, 3);
    word(c, '?', 32, 40, 'bold 34px sans-serif', '#7a5cc9');
  },
  zip_bomb(c) {
    shape(c, 'M6 61 Q-1 34 8 15 Q32 4 56 15 Q65 34 58 61 Z', '#ff6b5a', 3.5);
    for (let i = 0; i < 6; i++) rect(c, i % 2 ? 32 : 25, 11 + i * 7, 7, 6, '#ffe9a8', 1.4);
    rect(c, 23, 50, 18, 11, '#ffe9a8', 2.4, INK, 3);
    line(c, [46, 11, 52, 4, 58, 5], '#caa36a', 3.5);
    disc(c, 58, 6, 5, '#ffd23e');
    disc(c, 58, 6, 2.4, '#ffffff');
  },
  broken_image(c) {
    rect(c, 4, 5, 56, 54, '#e6dcff', 3.5, INK, 5);
    poly(c, [6, 42, 20, 24, 33, 39, 42, 31, 58, 48, 58, 57, 6, 57], '#7ed957', 2.4);
    disc(c, 46, 17, 5, '#ffd23e', 2);
    poly(c, [27, 5, 37, 5, 30, 22, 40, 36, 31, 59, 21, 59, 28, 39, 19, 24], '#4a3f78');
  },
  error_dialog(c) {
    rect(c, 3, 7, 58, 50, '#6fe0ff', 3.5, INK, 4);
    rect(c, 3, 7, 58, 13, '#2f7fb0', 3, INK, 4);
    line(c, [51, 11, 56, 16], '#ffffff', 2);
    line(c, [56, 11, 51, 16], '#ffffff', 2);
    word(c, 'OK?', 32, 39, 'bold 19px sans-serif', '#17324a');
  }
});
export const isLooseFile = (kind) => Object.hasOwn(FILES, kind);
/** One loose thing, drawn on its own on 64 x 64. */
export function drawLooseFile(c, kind) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  FILES[kind](c);
  c.restore();
}

/** What a block does when it goes: burst, or open. */
export const bursts = (kind) => kind === 'firework_box' || kind === 'zip_bomb';
export const opens = (kind) => kind === 'present' || kind === 'error_dialog';

function grain(c, base, dark, light) {
  rect(c, 0, 0, 64, 64, base);
  for (let i = 0; i < 5; i++) {
    const y = 6 + i * 13;
    shape(c, `M0 ${y} Q16 ${y - 4 + (i % 3) * 3} 32 ${y} T64 ${y}`, null, 2, i % 2 ? dark : light);
  }
  rect(c, 0, 0, 64, 2, light);
  rect(c, 0, 61, 64, 3, dark);
}

const TILES = Object.freeze({
  ...BLOCK_TILES,
  ...ROOM_TILES,
  vault_drawers(c) {
    rect(c, 0, 0, 64, 64, '#22333f');
    for (const y of [2, 34]) {
      rect(c, 2, y, 60, 28, '#4a6678', 2.5);
      rect(c, 3.5, y + 1.5, 57, 4, '#7fa0b3');
      rect(c, 20, y + 9, 24, 8, '#f3e6c0', 1.5);
      rect(c, 24, y + 20, 16, 4, '#e2b24a', 1.5, INK, 2);
    }
  },
  vault_floor(c) {
    rect(c, 0, 0, 64, 64, '#2f4353');
    rect(c, 3, 3, 58, 58, '#354c5e');
    rect(c, 3, 3, 58, 2, '#44606f');
    for (const [x, y] of [[0, 0], [64, 0], [0, 64], [64, 64]]) poly(c, [x - 7, y, x, y - 7, x + 7, y, x, y + 7], '#b9943f');
  },
  cover_cloth(c) {
    rect(c, 0, 0, 64, 64, '#5c2338');
    for (let i = 0; i < 16; i++) {
      line(c, [i * 4, 0, i * 4, 64], i % 2 ? '#532033' : '#64283f', 1);
      line(c, [0, i * 4, 64, i * 4], i % 2 ? '#60263b' : '#552135', 0.8);
    }
    poly(c, [32, 25, 34.5, 30, 40, 30.5, 36, 34, 37, 40, 32, 37, 27, 40, 28, 34, 24, 30.5, 29.5, 30], '#a07c3a');
  },
  page_edges(c) {
    rect(c, 0, 0, 64, 64, '#f1e3bd');
    for (let i = 0; i < 13; i++) rect(c, 0, i * 5 + 3, 64, 1.6, i % 3 ? '#cdb98c' : '#a99366');
  },
  book_spine(c) {
    rect(c, 0, 0, 64, 64, '#6a3f8c');
    rect(c, 0, 0, 64, 5, '#8557aa');
    rect(c, 0, 59, 64, 5, '#4c2a68');
    for (const x of [7, 50]) rect(c, x, 0, 7, 64, '#f0c65a');
    rect(c, 21, 25, 22, 4, '#ffeec2');
    rect(c, 25, 34, 14, 3, '#d9c39a');
  },
  barcode(c) {
    rect(c, 0, 0, 64, 64, '#cbbbdc');
    for (const [x, w] of [[3, 5], [12, 2], [17, 8], [29, 3], [36, 2], [41, 7], [52, 3], [58, 4]]) rect(c, x, 0, w, 64, '#3a2350');
  },
  paper_cloud(c) {
    rect(c, 0, 0, 64, 64, '#fbfeff');
    for (const [y, o] of [[16, 0], [32, 16], [48, 0], [64, 16]]) {
      for (let x = -32 + o; x < 72; x += 32) shape(c, `M${x} ${y - 16} A16 13 0 0 0 ${x + 32} ${y - 16}`, null, 1.8, '#bcdcee');
    }
  },
  cardboard(c) {
    rect(c, 0, 0, 64, 64, '#ffffff');
    rect(c, 0, 0, 64, 8, '#cfe8f5');
    for (let x = 0; x < 64; x += 16) shape(c, `M${x} 40 A8 12 0 0 0 ${x + 16} 40`, '#eaf5fb', 2.2, '#9cc6de');
    rect(c, 0, 61, 64, 3, '#c5dcea');
  },
  star_quilt(c) {
    const patch = ['#1d4a60', '#2e3866', '#264064', '#1c5563'];
    for (let i = 0; i < 4; i++) {
      const x = (i % 2) * 32;
      const y = i > 1 ? 32 : 0;
      rect(c, x, y, 32, 32, patch[i], 1.6, '#10283a');
      c.setLineDash?.([3.5, 3]);
      rect(c, x + 4, y + 4, 24, 24, null, 1.1, 'rgba(190, 220, 235, 0.3)');
      c.setLineDash?.([]);
    }
    drawStar(c, 16, 16, 9, '#4a8698', 1.2);
  },
  bed_wood(c) { grain(c, '#5b3f34', '#452e26', '#7a5745'); },
  garden_turf(c) {
    rect(c, 0, 0, 64, 64, '#7d9a55');
    for (let i = 0; i < 34; i++) {
      const x = chance(i, 3) * 60 + 2;
      const y = chance(i, 7) * 56 + 6;
      line(c, [x, y, x + 1.5, y - 5], i % 2 ? '#93b25f' : '#68853f', 1.6);
    }
    for (let i = 0; i < 6; i++) disc(c, chance(i, 11) * 56 + 4, chance(i, 13) * 56 + 4, 2, i % 2 ? '#c79be0' : '#e6d3f2');
  },
  garden_beam(c) { grain(c, '#8a6242', '#6d4a30', '#a87a4e'); },
  hedge_leaves(c) {
    rect(c, 0, 0, 64, 64, '#3d5646');
    for (let i = 0; i < 30; i++) disc(c, chance(i, 5) * 64, chance(i, 9) * 64, 6, ['#4a6654', '#35503f', '#577a5c'][i % 3], 0, INK, 4, chance(i, 2) * 3);
  },
  clock_heart(c) {
    grain(c, '#6b4a33', '#523624', '#8a6242');
    disc(c, 32, 32, 27, '#c79a3d', 3);
    disc(c, 32, 32, 22, '#ffe9bd', 2);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      line(c, [32 + Math.cos(a) * 17, 32 + Math.sin(a) * 17, 32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20], INK, 1.6);
    }
    shape(c, 'M32 47 C12 32 20 18 32 28 C44 18 52 32 32 47Z', '#ff7a2e', 2.6);
  },
  window_pile(c) {
    for (let i = 0; i < 4; i++) {
      rect(c, 0, i * 16, 64, 16, '#4a3f7c', 1.4, '#2f2558');
      rect(c, 0, i * 16, 64, 5, i % 2 ? '#3f7390' : '#74458f', 1, '#2f2558');
      for (let j = 0; j < 3; j++) rect(c, 56 - j * 6, i * 16 + 2, 3.4, 2.6, '#2b2054');
    }
  },
  window_floor(c) {
    rect(c, 0, 0, 64, 64, '#40376c', 2, '#2f2756');
    rect(c, 1, 1, 62, 8, '#5a3f7c', 1, '#2f2756');
    for (let j = 0; j < 3; j++) rect(c, 54 - j * 8, 3.4, 5, 3.4, '#2f2756');
    rect(c, 7, 17, 34, 3, '#4a4079');
    rect(c, 7, 25, 24, 3, '#4a4079');
  },
  blank_canvas(c) {
    for (let i = 0; i < 16; i++) rect(c, (i % 4) * 16, Math.floor(i / 4) * 16, 16, 16, (i + Math.floor(i / 4)) % 2 ? '#8d83b8' : '#5f558c');
  },
  hot_wax(c) {
    rect(c, 0, 0, 64, 64, '#d92f3c');
    for (let i = 0; i < 9; i++) disc(c, chance(i, 4) * 64, chance(i, 6) * 64, 5 + chance(i, 8) * 7, i % 2 ? '#ef5049' : '#c02234');
    for (let i = 0; i < 4; i++) shape(c, `M${6 + i * 14} ${12 + i * 13} q7 -5 14 0`, null, 2.6, '#ffa39c');
  }
});
export const isPlaceTile = (kind) => Object.hasOwn(TILES, kind) || isLooseFile(kind);
/** Paints a tile into a square. False for a kind that is not ours. */
export function paintPlaceTile(c, kind, x = 0, y = 0, size = 64) {
  if (!isPlaceTile(kind)) return false;
  c.save();
  c.translate(x, y);
  c.scale(size / 64, size / 64);
  c.lineJoin = c.lineCap = 'round';
  if (isLooseFile(kind)) {
    rect(c, 0, 0, 64, 64, '#3a3064');
    FILES[kind](c);
  } else TILES[kind](c);
  c.restore();
  return true;
}

export function drawStar(c, x, y, r, fill, width = 2) {
  c.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    const q = k % 2 ? r * 0.42 : r;
    if (k) c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    else c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = width;
  c.strokeStyle = INK;
  c.stroke();
}

/** Frame, fill and spark colours for the 2D sprites and the bursts of both editions. */
export const PLACE_PALETTES = Object.freeze({
  ...BLOCK_PALETTES,
  vault_drawers: { base: '#4a6678', dark: '#22333f', light: '#7fa0b3', border: '#1a1c2e', accent: '#e2b24a' },
  cover_cloth: { base: '#a02c45', dark: '#6d1c30', light: '#d1546b', border: '#1a1c2e', accent: '#f0c65a' },
  book_spine: { base: '#6a3f8c', dark: '#4c2a68', light: '#8557aa', border: '#1a1c2e', accent: '#f0c65a' },
  cardboard: { base: '#eaf5fb', dark: '#9cc6de', light: '#ffffff', border: '#5e8fae', accent: '#ff7a59' },
  star_quilt: { base: '#27446f', dark: '#10283a', light: '#8fe3ee', border: '#1a1c2e', accent: '#5ff0ff' },
  garden_turf: { base: '#7d9a55', dark: '#4b3a30', light: '#93b25f', border: '#1a1c2e', accent: '#c79be0' },
  garden_beam: { base: '#8a6242', dark: '#5a4635', light: '#a87a4e', border: '#1a1c2e', accent: '#d9b25a' },
  clock_heart: { base: '#8a6242', dark: '#523624', light: '#ffe9bd', border: '#1a1c2e', accent: '#ff7a2e' },
  window_pile: { base: '#574a8f', dark: '#2b2054', light: '#b65adf', border: '#1a1c2e', accent: '#6fe0ff' },
  blank_canvas: { base: '#6b6196', dark: '#3a3064', light: '#8d83b8', border: '#1a1c2e', accent: '#e879f9' },
  folder: { base: '#ffc95a', dark: '#b8862c', light: '#ffd984', border: '#1a1c2e', accent: '#ffffff' },
  unknown_file: { base: '#f4f0ff', dark: '#b9aede', light: '#ffffff', border: '#1a1c2e', accent: '#7a5cc9' },
  zip_bomb: { base: '#ff6b5a', dark: '#a83328', light: '#ffa08f', border: '#1a1c2e', accent: '#ffe9a8' },
  broken_image: { base: '#e6dcff', dark: '#5a4a96', light: '#ffffff', border: '#1a1c2e', accent: '#7ed957' },
  error_dialog: { base: '#6fe0ff', dark: '#2f7fb0', light: '#dff9ff', border: '#1a1c2e', accent: '#ffffff' }
});
