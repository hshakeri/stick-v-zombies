// Every stage in 2D: the rooms (3d/js/rooms_a.js, rooms_b.js, rooms_c.js), The Drawing Vault (18), The Back Cover (19), The Updraft (20),
// Hushabye City (21), Thyme Garden (22), the Half-Drawn Village (25) and The Spillover (26). Each has a room that runs
// as far as the camera sees, platforms, a blurred distance and the inside of its craters.
import { FILE_ICONS, drawIcon } from '../3d/js/icons.js?v=1.0';
import { INK, at, cells, chance, disc, forgetSheets, glow, line, poly, rect, shape, stamp, word } from '../3d/js/pen.js?v=1.1';
import { drawStar } from '../3d/js/place_tiles.js?v=1.4';
import { STAR_GAP, placeLife } from '../3d/js/place_life.js?v=2.1';
import {
  drawBigPencil, drawBoxes, drawCagedEraser, drawClockArch, drawClockTree, drawCounter, drawCrayonSun, drawCrayonTree, drawDandelionHead, drawDial, drawDigits, drawEmptyBed, drawFolders,
  PATCHES, STRING, drawGlassHedge, drawHoop, drawHouse, drawHushSign, drawLamp, drawLibraryCard, drawMarble, drawMoon, drawNeedle, drawPaperCloud, drawPaperPlane,
  drawPaperRolls, drawPaperSun, drawPile, drawSails, drawSeed, drawSpool, drawStreetLamp, drawVaultDoor, drawWaiting, drawWorkshop, edgeAt, village
} from '../3d/js/place_props.js?v=1.3';
import { haze } from '../3d/js/room_props_a.js?v=1.1';
import { drawFace } from '../3d/js/room_props_b.js?v=1.4';
import { ISLAND, ROOMS_A } from '../3d/js/rooms_a.js?v=1.3';
import { ROOM_GALLERY } from '../3d/js/room_gallery.js?v=1.5';
import { ROOMS_B } from '../3d/js/rooms_b.js?v=1.6';
import { ROOMS_C } from '../3d/js/rooms_c.js?v=1.3';

const TAU = Math.PI * 2;
const TOP = -700;

// --- 18 -------------------------------------------------------------------------
const DOODLES = Object.freeze(['#b5764a', '#5d86a8', '#6f9a6a']);
function drawerWall(c, seed) {
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * 132;
      const y = row * 52;
      const n = row * 4 + col;
      rect(c, x + 1, y + 1, 128, 48, '#213443', 2, '#162430');
      rect(c, x + 39, y + 9, 50, 14, '#33495a');
      rect(c, x + 49, y + 29, 30, 5, '#6b5a35', 0, INK, 2);
      if (chance(n, seed) > 0.1 || row === 0) continue;
      rect(c, x - 1, y + 7, 131, 44, '#2c4456', 2, '#162430');
      poly(c, [x + 14, y + 7, x + 22, y - 15, x + 74, y - 19, x + 84, y + 7], '#7f8d8f');
      line(c, [x + 34, y - 7, x + 44, y - 13, x + 58, y - 5], DOODLES[n % 3], 3);
      rect(c, x + 39, y + 20, 50, 12, '#3f5a6d');
    }
  }
}
const COLUMNS = Object.freeze([-1130, -910, -690, -470, -250, 250, 470, 690, 910, 1130]);
function vault(c, r) {
  cells(r.x0, r.x1, 528, (x, i) => {
    for (let k = 0; k < 4; k++) {
      const seed = 2 + Math.floor(chance(i * 5 + k, 3) * 3);
      stamp(c, `drawers ${seed}`, x, -20 - (k + 1) * 208, 528, 208, 1.5, (s) => drawerWall(s, seed));
    }
  });
  for (const x of COLUMNS) {
    if (!r.sees(x, 110)) continue;
    rect(c, x - 20, TOP, 40, -TOP, '#192936', 2, '#101b25');
    rect(c, x - 26, -14, 52, 14, '#6d5a34');
    rect(c, x - 26, -600, 52, 10, '#6d5a34');
    glow(c, x, -190, 105, '#8dffb5', 0.35);
    at(c, x, -195, drawLamp);
  }
  glow(c, 0, -132, 240 + placeLife.locks * 5, '#ffd98a', 0.24 + placeLife.locks * 0.03);
  at(c, 0, -132, () => drawVaultDoor(c, placeLife.locks, placeLife.turn));
  if (r.sees(-800, 60)) at(c, -800, 0, drawPaperRolls);
  if (r.sees(-360, 90)) at(c, -370, 0, drawFolders);
  if (r.sees(360, 70)) at(c, 360, 0, () => drawCagedEraser(c, r.t));
  if (r.sees(800, 90)) at(c, 800, 0, drawBoxes);

  rect(c, r.x0, 0, r.x1 - r.x0, 900, '#1b2934');
  cells(r.x0, r.x1, 88, (x) => rect(c, x, 0, 84, 20, '#2f4353', 2, '#1b2934'));
  rect(c, r.x0, 20, r.x1 - r.x0, 4, '#162430');
  rect(c, r.x0, -3, r.x1 - r.x0, 5, '#c79a3d');
  for (const pool of r.pools) waxPool(c, pool, r.t);
}
function waxPool(c, pool, t) {
  const w = pool.width || 165;
  at(c, pool.x, 0, () => {
    const k = w / 165;
    glow(c, 0, -4, 150, '#ff5b4a', 0.5);
    c.scale(k, 1);
    shape(c, 'M-84 2 Q-88 -9 -66 -9 Q-44 -15 -20 -9 Q6 -14 30 -9 Q58 -15 72 -9 Q88 -8 84 2 L80 18 Q0 26 -80 18 Z', '#d92f3c', 3.5);
    shape(c, 'M-64 -3 Q-30 -9 -8 -3', null, 4, '#ff8d86');
    for (let i = 0; i < 3; i++) {
      const b = (t * 0.7 + i / 3) % 1;
      disc(c, -44 + i * 42 + Math.sin(i * 9) * 8, 4 - b * 7, 2 + b * 5, b > 0.92 ? '#ffc9c4' : '#ff7a72', b > 0.6 ? 1.5 : 0);
    }
  });
}

// --- 19 -------------------------------------------------------------------------
const BARS = Object.freeze([[-845, 26, 270], [-808, 58, 270], [-742, 16, 270], [-540, 60, 300], [-462, 20, 300], [-428, 34, 300], [-300, 58, 212], [-232, 16, 212], [-200, 28, 212],
  [180, 16, 250], [212, 50, 250], [280, 22, 250], [400, 30, 330], [446, 62, 330], [526, 18, 330], [724, 18, 262], [754, 60, 262], [826, 30, 262]]);
const SPOOLS = Object.freeze([[-779, 270, '#ff9fd0'], [-510, 300, '#ff7f50'], [-271, 212, '#5bc6ff'], [237, 250, '#ffd23e'], [477, 330, '#7ee08a'], [784, 262, '#c9a0ff']]);
function cover(c, r) {
  cells(r.x0, r.x1, 480, (x) => at(c, x, TOP, () => drawMarble(c, 480, 700)));
  for (const [x, w, h] of BARS) {
    if (!r.sees(x + w / 2, w)) continue;
    rect(c, x, -h, w, h, '#7d6c90');
    rect(c, x + w - 5, -h, 5, h, '#63527a');
  }
  for (const [x, h, color] of SPOOLS) {
    line(c, [x, -h - 24, 0, TOP + 85], color, 2.2);
    if (r.sees(x, 40)) at(c, x, -h, () => drawSpool(c, color));
  }
  at(c, 0, TOP + 85, drawNeedle, 1, Math.sin(r.t * 0.9) * 0.05);
  // The stubs of the pages that were torn out
  cells(Math.max(-ISLAND + 10, r.x0), Math.min(ISLAND - 40, r.x1), 84, (cell, i) => {
    const x = cell + chance(i, 4) * 40;
    const h = 24 + chance(i, 8) * 32;
    if (Math.abs(x + 14) < 84 || Math.abs(x) > ISLAND - 44) return;
    poly(c, [x, 0, x - 2, -h * 0.7, x + 9, -h, x + 16, -h * 0.62, x + 26, -h * 0.86, x + 30, 0], i % 2 ? '#d9c79c' : '#efe0b8', 2, '#6a5672');
  });
  at(c, 0, 0, drawLibraryCard);

  // The book lies on its face: cloth, the last pages, the other cover
  poly(c, [-ISLAND, 0, ISLAND, 0, ISLAND - 14, 16, ISLAND + 2, 34, ISLAND - 16, 58, ISLAND - 2, 78, -ISLAND + 2, 78, -ISLAND + 16, 58, -ISLAND - 2, 34, -ISLAND + 14, 16], '#f1e3bd', 3.5);
  for (let i = 0; i < 9; i++) line(c, [-ISLAND + 12, 22 + i * 6, ISLAND - 12, 22 + i * 6], i % 2 ? '#cdb98c' : '#b7a273', 2);
  rect(c, -ISLAND - 4, 0, ISLAND * 2 + 8, 17, '#a02c45', 3, INK, 4);
  rect(c, -ISLAND - 4, 76, ISLAND * 2 + 8, 15, '#7d2036', 3, INK, 4);
  line(c, [-ISLAND + 4, 4.5, ISLAND - 4, 4.5], '#f0c65a', 2.5);
  // A bookmark at each end, where the ground stops
  for (const side of [-1, 1]) {
    const flap = Math.sin(r.t * 3 + side) * 7;
    poly(c, [side * ISLAND - 7, 8, side * ISLAND + 7, 8, side * ISLAND + 7 + flap, 128, side * ISLAND + flap, 116, side * ISLAND - 7 + flap, 128], '#ffd23e', 2.5);
  }
}

// --- 20 -------------------------------------------------------------------------
const CLOUDS = Object.freeze([[-1060, -430, 0.8], [-770, -520, 0.65], [-480, -470, 0.9], [-330, -330, 0.5], [-150, -560, 0.7], [120, -470, 0.55], [540, -380, 0.8], [760, -540, 0.7], [1010, -450, 0.9]]);
const WHEELS = Object.freeze([[-790, 196, 1.05, ['#7ed957', '#ffc93c', '#b9efa0', '#ffe08a']], [-520, 96, 0.6, ['#c77dff', '#ff9fd0', '#dcb0ff', '#ffc9e4']], [-385, 190, 1.15, ['#ff7a59', '#ffc93c', '#ffab91', '#ffe08a']],
  [385, 205, 1.15, ['#3fa7d6', '#7ed957', '#8fd0ec', '#b9efa0']], [530, 100, 0.6, ['#ff7a59', '#ff9fd0', '#ffab91', '#ffc9e4']], [800, 188, 1.05, ['#c77dff', '#3fa7d6', '#dcb0ff', '#8fd0ec']]]);
function updraft(c, r) {
  const { wind, spin } = placeLife;
  line(c, [330, TOP - 40, 330, -500], STRING, 1.6);
  at(c, 330, -500, () => drawPaperSun(c, r.calm ? 0 : r.t));
  for (let i = 0; i < CLOUDS.length; i++) {
    const [x, y, s] = CLOUDS[i];
    if (!r.sees(x, 130)) continue;
    const sway = r.calm ? 0 : Math.sin(r.t * 0.8 + i * 1.7) * 7 + wind * 26;
    line(c, [x, TOP - 40, x + sway, y - 40 * s], STRING, 1.6);
    at(c, x + sway, y, () => drawPaperCloud(c), s);
  }
  if (r.tier < 1) {
    for (let i = 0; i < 4; i++) {
      const k = (r.t * (0.045 + i * 0.011) + i * 0.27) % 1;
      const back = wind < -0.2;
      const x = (back ? 1 - k : k) * 2600 - 1300;
      if (r.sees(x, 60)) at(c, x, -430 + (i % 3) * 85 + Math.sin(r.t * 1.3 + i * 2) * 26, () => { c.scale(back ? -1 : 1, 1); drawPaperPlane(c); }, 0.75 + (i % 2) * 0.2, (back ? 1 : -1) * (0.2 + Math.sin(r.t * 1.3 + i * 2) * 0.12));
    }
  }
  for (let i = 0; i < WHEELS.length; i++) {
    const [x, h, s, colors] = WHEELS[i];
    if (!r.sees(x, 90)) continue;
    rect(c, x - 5, -h, 10, h, '#c98f55', 2.5);
    at(c, x, -h, () => drawSails(c, colors, i * 0.7 + spin * (1.2 - s * 0.3)), s);
  }
  at(c, 0, 0, () => drawHoop(c, wind, r.t));

  // The ground: three sheets of card, one behind the other
  for (const [color, y, shift] of [['#a8d2ea', 62, 0], ['#cde6f4', 34, 34], ['#ffffff', 8, 0]]) {
    c.beginPath();
    c.moveTo(-ISLAND, 0);
    c.lineTo(ISLAND, 0);
    c.lineTo(ISLAND, y);
    if (shift) c.quadraticCurveTo(ISLAND - shift / 2, y + 24, ISLAND - shift, y);
    for (let x = ISLAND - shift; x > -ISLAND + 1; x -= 70) {
      const next = Math.max(-ISLAND, x - 70);
      c.quadraticCurveTo((x + next) / 2, y + (x - next) * 0.62, next, y);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
    c.lineWidth = 2.5;
    c.strokeStyle = '#7fb2d1';
    c.stroke();
  }
  line(c, [-ISLAND, 0, ISLAND, 0], INK, 3);
  // Little flags where it stops
  for (const side of [-1, 1]) {
    rect(c, side * ISLAND - 3, -58, 6, 58, '#c98f55', 2);
    const flap = Math.sin(r.t * 7) * 4;
    const out = wind < 0 ? -1 : 1;
    poly(c, [side * ISLAND, -57, side * ISLAND + out * 32, -46 + flap, side * ISLAND, -34], '#ff7a59', 2.5);
  }
}

// --- 21 -------------------------------------------------------------------------
const HOUSES = Object.freeze([[-1150, 90, 260, '#16324a', '#2f6a83', 0], [-1045, 96, 330, '#152f46', '#4a5aa0', 1], [-930, 80, 218, '#1a3b54', '#7a4a86', 0], [-770, 98, 286, '#16324a', '#2f6a83', 1], [-660, 76, 200, '#1a3b54', '#3a4a8c', 0],
  [-562, 96, 300, '#16324a', '#3a4a8c', 0], [-457, 86, 214, '#1a3b54', '#7a4a86', 1], [-254, 92, 330, '#152f46', '#2f6a83', 0], [192, 84, 232, '#1a3b54', '#7a4a86', 0], [306, 100, 350, '#152f46', '#3a4a8c', 1], [442, 84, 240, '#19384f', '#2f6a83', 0], [555, 100, 290, '#16324a', '#4a5aa0', 0],
  [690, 80, 206, '#1a3b54', '#7a4a86', 1], [800, 96, 322, '#152f46', '#3a4a8c', 0], [925, 84, 236, '#19384f', '#2f6a83', 0], [1040, 98, 300, '#16324a', '#4a5aa0', 1], [1150, 86, 226, '#1a3b54', '#3a4a8c', 0]]);
function quiltStreet(c) {
  for (let i = 0; i < 15; i++) {
    for (let j = 0; j < 2; j++) {
      const x = i * 62;
      rect(c, x, j * 62, 62, 62, PATCHES[(i * 3 + j * 2) % 5], 2.5);
      c.setLineDash?.([6, 5]);
      rect(c, x + 6, j * 62 + 7, 50, 48, null, 1.8, 'rgba(210, 235, 245, 0.5)');
      c.setLineDash?.([]);
    }
  }
}
function city(c, r) {
  for (let i = 0; i < 64; i++) {
    const x = Math.floor(r.x0 / 1300) * 1300 + chance(i, 5) * 2600;
    if (r.sees(x, 4)) disc(c, x, TOP + 60 + chance(i, 9) * 330, 1 + chance(i, 2) * 1.5, '#8fb9d8');
  }
  glow(c, -400, -520, 120, '#bfe6ff', 0.4);
  at(c, -400, -520, drawMoon, 1, r.calm ? 0 : Math.sin(r.t * 0.5) * 0.05);
  for (const [x, w, h, wall, cap, talks] of HOUSES) {
    if (r.sees(x, w + 60)) at(c, x, 0, () => drawHouse(c, w, h, wall, cap, r.calm ? 0 : r.t, talks && r.tier < 2));
  }
  at(c, 0, 0, drawEmptyBed);
  for (const x of [-840, -340, 350, 860]) {
    if (!r.sees(x, 80)) continue;
    glow(c, x, -160, 70, '#ffd98a', 0.35);
    at(c, x, 0, drawStreetLamp);
  }
  if (r.sees(-470, 40)) at(c, -470, 0, () => drawHushSign(c));
  if (r.sees(740, 40)) at(c, 740, 0, () => drawHushSign(c, 'PSST'));

  cells(r.x0, r.x1, 930, (x) => stamp(c, 'quilt street', x, 0, 930, 124, 1.5, quiltStreet));
  rect(c, r.x0, 124, r.x1 - r.x0, 800, '#0f2c3d');
  cells(r.x0, r.x1, STAR_GAP, (x, i) => {
    const lit = placeLife.star(i);
    if (lit > 0.03) glow(c, x + 31, 31, 58, '#5ff0ff', lit * 0.9);
    drawStar(c, x + 31, 31, 15 + lit * 3, lit > 0.35 ? '#c9fcff' : '#3d7f92', 2);
  }, 60);
  rect(c, r.x0, -3, r.x1 - r.x0, 6, '#8fe3ee');
}

// --- 22 -------------------------------------------------------------------------
const DANDELIONS = Object.freeze([[-1040, 210, 58, 12], [-880, 150, 44, -12], [-720, 245, 62, 16], [-560, 150, 46, -10], [-330, 235, 66, 18], [-262, 120, 40, 14], [262, 170, 52, -16], [345, 262, 62, 14], [560, 190, 54, 10], [720, 130, 42, -12], [880, 240, 62, -14], [1050, 170, 50, 10]]);
const NUMERALS = Object.freeze(['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']);
function garden(c, r) {
  const sway = r.calm ? 0 : 1;
  glow(c, 0, -190, 210, '#ffe2a0', 0.4);
  c.fillStyle = '#4a6354';
  c.beginPath();
  c.moveTo(r.x0 - 60, 0);
  cells(r.x0, r.x1, 60, (x, i) => {
    c.lineTo(x, -214);
    c.quadraticCurveTo(x + 30, -262 - ((((i % 3) + 3) % 3) * 14), x + 60, -214);
  }, 60);
  c.lineTo(r.x1 + 120, 0);
  c.fill();
  for (const x of [-960, -470, 960]) if (r.sees(x, 80)) at(c, x, 0, () => drawClockTree(c, r.t + x));
  for (const x of [-630, 460]) if (r.sees(x, 70)) at(c, x, 0, drawGlassHedge);
  for (let i = 0; i < DANDELIONS.length; i++) {
    const [x, h, size, lean] = DANDELIONS[i];
    if (!r.sees(x + lean, size + 30)) continue;
    const top = x + lean + sway * Math.sin(r.t * 0.9 + i * 1.3) * 7;
    c.beginPath();
    c.moveTo(x, 0);
    c.quadraticCurveTo(x + lean * 0.2, -h * 0.6, top, -h);
    c.lineWidth = 5;
    c.strokeStyle = '#6f8a55';
    c.stroke();
    at(c, top, -h, () => drawDandelionHead(c, size, r.t * 0.04 + i * 1.7, r.t * 0.5 + i * 2.3));
  }
  if (r.tier < 2) {
    c.beginPath();
    const n = r.tier ? 12 : 30;
    for (let i = 0; i < n; i++) {
      const x = ((chance(i, 6) * 2400 + r.t * (9 + (i % 4) * 5) * sway) % 2400) - 1200;
      if (r.sees(x, 10)) drawSeed(c, x, -560 + chance(i, 7) * 430 + sway * Math.sin(r.t * 0.7 + i) * 14);
    }
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(255, 250, 232, 0.7)';
    c.stroke();
  }
  at(c, 0, 0, () => drawClockArch(c, r.calm ? 0 : r.t));

  rect(c, r.x0, 0, r.x1 - r.x0, 900, '#4b3a30');
  c.beginPath();
  c.moveTo(r.x0 - 80, 0);
  c.lineTo(r.x1 + 80, 0);
  const right = Math.ceil(r.x1 / 40) * 40 + 40;
  c.lineTo(right, 10);
  for (let x = right; x > r.x0 - 40; x -= 40) c.quadraticCurveTo(x - 20, (x / 40) % 2 ? 18 : 3, x - 40, 10);
  c.closePath();
  c.fillStyle = '#7d9a55';
  c.fill();
  c.lineWidth = 2.5;
  c.strokeStyle = INK;
  c.stroke();
  cells(r.x0, r.x1, 160, (x, i) => {
    disc(c, x, 40, 30, '#9a9a86', 2.5, INK, 10);
    word(c, NUMERALS[((i % 12) + 12) % 12], x, 40, 'bold 13px Georgia, serif', '#3c4038');
  }, 40);
  // Thyme, of course
  cells(r.x0, r.x1, 492, (x) => stamp(c, 'thyme', x, -36, 492, 38, 1.5, thyme), 20);
}
function thyme(c) {
  c.translate(0, 36);
  for (let i = 0; i < 12; i++) {
    const x = i * 41 + 6 + chance(i, 1) * 18;
    const h = 16 + chance(i, 3) * 16;
    line(c, [x, 0, x + 3, -h], '#5d7a42', 2.5);
    disc(c, x + 3, -h, 4, '#c79be0', 1.5);
    disc(c, x - 3, -h * 0.6, 3.2, '#b485d2');
    disc(c, x + 7, -h * 0.55, 3.2, '#d5b0ec');
  }
}

// --- 25 -------------------------------------------------------------------------
const HILLS = Object.freeze([[-1080, 320, 170, '#b9e39a'], [-760, 280, 130, '#a7d98a'], [-520, 300, 190, '#a7d98a'], [-120, 340, 150, '#b9e39a'], [160, 220, 120, '#a7d98a'], [470, 260, 170, '#b9e39a'], [800, 300, 140, '#a7d98a'], [1080, 280, 190, '#b9e39a']]);
const TREES = Object.freeze([[-1010, 170, 66], [-835, 130, 52], [-575, 150, 62], [-300, 120, 50], [-215, 175, 60], [330, 150, 56], [585, 170, 64], [760, 130, 50], [930, 180, 66], [1060, 140, 54]]);
const VILLAGE_CLOUDS = Object.freeze([[-900, -500, 0.7], [-560, -400, 0.6], [-180, -560, 0.75], [60, -480, 0.6], [420, -540, 0.7], [860, -430, 0.65]]);
function villageThings(c, r, painted) {
  const near = (x, half) => r.sees(x, half) && (painted ? x - half < village.edge + 60 : x + half > village.edge - 60);
  for (const [x, w, h, color] of HILLS) {
    if (!near(x, w)) continue;
    c.beginPath();
    c.ellipse(x, 0, w, h, 0, Math.PI, 0);
    if (painted) {
      c.fillStyle = color;
      c.fill();
    } else {
      c.lineWidth = 2.6;
      c.strokeStyle = '#9aa1b3';
      c.stroke();
    }
  }
  for (const [x, h, size] of TREES) if (near(x, size * 1.2)) at(c, x, 0, () => drawCrayonTree(c, h, size, painted), 1, r.calm ? 0 : Math.sin(r.t * 0.8 + x) * 0.012);
  if (near(0, 190)) at(c, 0, 0, () => drawWorkshop(c, painted));
}
/** Everything right of the edge of the paint. */
function paperSide(c, r) {
  c.beginPath();
  c.moveTo(edgeAt(TOP - 60), TOP - 60);
  for (let y = TOP; y <= 440; y += 12) c.lineTo(edgeAt(y), y);
  c.lineTo(r.x1 + 300, 440);
  c.lineTo(r.x1 + 300, TOP - 60);
  c.closePath();
}
function halfDrawn(c, r) {
  // The painted side
  const { edge } = village;
  if (edge + 60 > r.x0) {
    if (r.sees(-430, 100)) at(c, -430, -520, () => drawCrayonSun(c, r.calm ? 0 : r.t));
    for (let i = 0; i < VILLAGE_CLOUDS.length; i++) {
      const [x, y, s] = VILLAGE_CLOUDS[i];
      if (r.sees(x, 110)) at(c, x + (r.calm ? 0 : Math.sin(r.t * 0.3 + i) * 14), y, () => drawPaperCloud(c, '#cfe8f6'), s);
    }
    villageThings(c, r, true);
    rect(c, r.x0, 0, r.x1 - r.x0, 900, '#7fcf5a');
    c.beginPath();
    c.moveTo(r.x0 - 30, 0);
    cells(r.x0, r.x1, 22, (x, i) => {
      c.quadraticCurveTo(x + 6, -13 - (((i % 3) + 3) % 3) * 2, x + 11, -1);
      c.quadraticCurveTo(x + 17, -9, x + 22, 0);
    }, 22);
    c.lineTo(r.x1 + 44, 12);
    c.lineTo(r.x0 - 30, 12);
    c.fillStyle = '#7fcf5a';
    c.fill();
    c.beginPath();
    cells(r.x0, r.x1, 33, (x, i) => {
      const y = 24 + (((i * 13) % 60) + 60) % 60;
      c.moveTo(x, y);
      c.lineTo(x + 16, y - 2);
    });
    c.lineWidth = 3;
    c.strokeStyle = '#5fae3f';
    c.stroke();
  }
  // The side that is still a sheet of paper
  if (edge - 60 < r.x1) {
    c.save();
    paperSide(c, r);
    c.clip();
    rect(c, Math.max(r.x0 - 20, edge - 70), TOP - 60, r.x1 - r.x0 + 200, 560 - TOP, '#fffaf0');
    c.beginPath();
    for (let y = TOP + 20; y < 420; y += 34) {
      c.moveTo(Math.max(r.x0 - 20, edge - 70), y);
      c.lineTo(r.x1 + 20, y);
    }
    c.lineWidth = 1.6;
    c.strokeStyle = 'rgba(90, 140, 220, 0.24)';
    c.stroke();
    villageThings(c, r, false);
    c.restore();
    // The pencil works along the edge
    if (edge < 1160) {
      const y = -210 + (r.calm ? 0 : Math.sin(r.t * 0.9) * 150);
      at(c, edgeAt(y), y, () => drawBigPencil(c), 0.8, -0.62 + (r.calm ? 0 : Math.sin(r.t * 7) * 0.05));
    }
  }
  line(c, [r.x0, 1, r.x1, 1], INK, 3);
}

// --- 26 -------------------------------------------------------------------------
const PILES = Object.freeze([[-1230, 210, 340, 1], [-1010, 160, 420, 0], [-840, 190, 280, 1], [-640, 180, 395, 0], [-452, 150, 300, 1], [-120, 240, 372, 0], [116, 140, 270, 1], [330, 150, 330, 0], [488, 170, 420, 1], [668, 190, 300, 0], [868, 160, 400, 1], [1040, 210, 330, 0]]);
const FALLS = Object.freeze([[-720, 3, 340, '#6fe0ff', 62], [-226, 3, 385, '#ffb14a', 40], [270, 3, 365, '#6fe0ff', 62], [705, 3, 320, '#ffb14a', 40]]);
function spill(c, r) {
  // Where nobody ever drew anything: the empty canvas
  c.fillStyle = '#4a3f78';
  c.globalAlpha *= 0.62;
  cells(Math.max(120, r.x0), r.x1, 26, (x, i) => {
    for (let j = 0; j < 27; j++) {
      const y = TOP + j * 26;
      if (x + y * 0.55 > 150 && (i + j) % 2) c.fillRect(x, y, 26, 26);
    }
  });
  c.globalAlpha /= 0.62;
  for (let i = 0; i < PILES.length; i++) {
    const [x, w, h, blue] = PILES[i];
    if (!r.sees(x + w / 2, w)) continue;
    at(c, x, 0, () => drawPile(c, w, h, blue ? '#3f7f9f' : '#8a4aac', 8));
  }
  // Two things cut in half by the edge
  if (r.sees(-420, 60)) at(c, -418, -326, () => {
    rect(c, -46, -44, 24, 10, '#c79a4e', 3, INK, 3);
    rect(c, -46, -36, 46, 48, '#d8ab56', 3, INK, 4);
    word(c, 'My pict', -24, 26, 'bold 12px sans-serif', '#d8ccf4');
  });
  if (r.sees(405, 50)) at(c, 405, -360, () => {
    poly(c, [-30, -34, 0, -34, 0, 24, -30, 24], '#cfc8e4', 3);
    line(c, [-22, -14, 0, -14], '#7a6cae', 3);
    line(c, [-22, -2, 0, -2], '#7a6cae', 3);
    word(c, 'note', -14, 38, 'bold 12px sans-serif', '#d8ccf4');
  });
  for (let i = 0; i < FALLS.length; i++) {
    const [x, n, h, color, speed] = FALLS[i];
    if (!r.sees(x, 90)) continue;
    glow(c, x, -14, 70, color, 0.45);
    rect(c, x - 26, -h, 52, h, i % 2 ? 'rgba(110, 48, 22, 0.55)' : 'rgba(20, 66, 112, 0.55)');
    c.save();
    c.beginPath();
    c.rect(x - 30, -h, 60, h);
    c.clip();
    for (let k = 0; k < n; k++) {
      const run = (r.calm ? 0 : r.t * speed * (1 + k * 0.13)) + k * 57;
      for (let y = -h - 210 + (run % 210); y < 0; y += 210) stamp(c, `digits ${color} ${k}`, x - 26 + k * 17, y, 17, 210, 2, (s) => drawDigits(s, color, k));
    }
    c.restore();
    for (let k = 0; k < (r.tier ? 3 : 6); k++) {
      const u = (r.t * 1.3 + k * 0.37) % 1;
      at(c, x + (chance(k, i + 3) - 0.5) * 110 * (0.4 + u), -4 - Math.sin(u * Math.PI) * 30, () => word(c, String((k * 3 + i) % 10), 0, 0, 'bold 18px monospace', color), 1, u * 5);
    }
  }
  at(c, 0, TOP + 140, () => drawCounter(c, r.calm ? 0 : r.t));
  at(c, 545, TOP + 125, () => drawWaiting(c, r.calm ? 0.25 : Math.floor(r.t * 0.6) * Math.PI + Math.min(1, ((r.t * 0.6) % 1) * 5) * Math.PI));

  cells(r.x0, r.x1, 68, (x, i) => {
    rect(c, x, 0, 68, 60, '#4c4083', 2.5, '#241a4c');
    rect(c, x, 0, 68, 12, i % 2 ? '#4fa3c9' : '#b65adf', 2, '#241a4c');
    if (((i % 5) + 5) % 5 !== 2 && ((i % 13) + 13) % 13 !== 6) return;
    for (let a = 0; a < 15; a++) rect(c, x + 2 + (a % 5) * 13, 16 + Math.floor(a / 5) * 13, 13, 13, a % 2 ? '#8d83b8' : '#6b6196');
  });
  rect(c, r.x0, 60, r.x1 - r.x0, 840, '#241a4c');
  rect(c, r.x0, -3, r.x1 - r.x0, 5, '#ff9df2');
}

// --- The rooms ---------------------------------------------------------------------
/** A back wall, things, a haze behind the fight, the ground. */
const ROOMS = { ...ROOMS_A, ...ROOMS_B, ...ROOMS_C, trophy: ROOM_GALLERY };
const roomPlaces = Object.fromEntries(Object.entries(ROOMS).map(([theme, room]) => [theme, {
  ...room,
  solid: true,
  draw(c, r) {
    room.back(c, r);
    room.things(c, r);
    haze(c, r.x0, r.x1, ...room.haze);
    room.ground(c, r);
    if (room.roof) line(c, [r.x0, TOP, r.x1, TOP], INK, 5); // seen on tall screens
  }
}]));
const PLACES = Object.freeze({
  ...roomPlaces,
  drawing_vault: { draw: vault, solid: true, sky: [0, '#111b27', 1, '#1d2d3a'], sign: 'ARCHIVE://THE_DRAWING_VAULT — NOTHING IS EVER REALLY DELETED', ink: '#8dffb5' },
  back_cover: { draw: cover, solid: true, sky: [0, '#150b24', 0.6, '#2a1540', 1, '#3a1d4c'], sign: 'BOOK://THE_BACK_COVER — THERE ARE NO MORE PAGES', ink: '#f0c65a' },
  updraft: { draw: updraft, sky: [0, '#5fb4e8', 0.55, '#a9dcf2', 1, '#fbe3c0'], sign: 'SKY://THE_UPDRAFT — PLEASE MIND THE STRINGS', ink: '#1f5a80' },
  hushabye_city: { draw: city, sky: [0, '#070d20', 0.7, '#122a44', 1, '#17384f'], sign: 'CITY://HUSHABYE — QUIET HOURS: ALL OF THEM', ink: '#8fe3ee' },
  thyme_garden: { draw: garden, sky: [0, '#2f3f3c', 0.55, '#5c7362', 1, '#a9a878'], sign: 'GARDEN://THYME — KEEP AN EYE ON THE CLOCK', ink: '#ffe9bd' },
  pencil_village: { draw: halfDrawn, solid: true, sky: [0, '#8fd3f5', 0.6, '#d6eefa', 1, '#fff6e0'], sign: 'PAGE://HALF_DRAWN_VILLAGE — WET INK, MIND THE EDGE', ink: '#1f5a80' },
  spillover: { draw: spill, sky: [0, '#150b38', 0.6, '#2b1560', 1, '#3b1a6e'], sign: 'SCREEN://THE_SPILLOVER — X: 9,999,999 + 1', ink: '#ff9df2' }
});
export const isPlace = (theme) => Object.hasOwn(PLACES, theme);
const NO_POOLS = Object.freeze([]);
const room = { t: 0, x0: 0, x1: 0, tier: 0, calm: false, pools: NO_POOLS, gaps: NO_POOLS, sees(x, half) { return x + half > this.x0 && x - half < this.x1; } };

let lastPlace = null;
/** The mission, on a note pinned to the far wall: chapter, what to do, whom to beat, and the next trace. */
function missionNote(c, stages, maxX, minY) {
  const { mission, bossLabel, clue, act } = stages.campaignBeat;
  const lines = [bossLabel && ['target', bossLabel], clue && ['eye', clue]].filter(Boolean);
  const wide = Math.max(170, mission.length * 11.4 + 30, ...lines.map(([, text]) => text.length * 7.5 + 62));
  const high = 58 + lines.length * 23;
  const x = maxX - 34 - wide;
  if (x > room.x1 || maxX < room.x0) return;
  const y = minY + 262;
  c.save();
  c.lineJoin = c.lineCap = 'round';
  rect(c, x + 4, y + 5, wide, high, 'rgba(16, 18, 34, 0.2)', 0, INK, 8);
  rect(c, x, y, wide, high, '#fffaf0', 2.6, INK, 8);
  disc(c, x + wide / 2, y, 6, '#ff5d5d', 2.4);
  word(c, String(stages.route?.chapterName || act || ''), x + 15, y + 19, "bold 11px 'Trebuchet MS', sans-serif", '#8d7f9e', 'left');
  word(c, mission, x + 15, y + 39, "400 15px 'Bungee', Impact, sans-serif", INK, 'left');
  lines.forEach(([icon, text], i) => {
    drawIcon(c, icon, x + 25, y + 63 + i * 23, 19);
    word(c, text, x + 41, y + 63.5 + i * 23, "bold 12px 'Trebuchet MS', sans-serif", i || !bossLabel ? '#4b4563' : '#c0303f', 'left');
  });
  c.restore();
}
/** Draws the room of one of our own places. False for every other theme. */
export function drawPlaceRoom2D(c, stages, groundY, fillSky, skyPainted) {
  const place = PLACES[stages.theme];
  if (!place) return false;
  const { minX, maxX, minY } = stages.bounds;
  if (place !== lastPlace) forgetSheets();
  lastPlace = place;
  c.save();
  fillSky(place.sky);
  if (!place.solid) skyPainted?.(); // there is no distance behind a wall
  c.translate(0, groundY);
  c.lineJoin = c.lineCap = 'round';
  room.t = stages.stageTime || 0;
  room.x0 = Math.max(minX - 500, stages.viewX0 ?? -Infinity);
  room.x1 = Math.min(maxX + 500, stages.viewX1 ?? Infinity);
  room.tier = stages.qualityTier2D || 0;
  room.calm = stages.reducedMotion2D === true;
  room.pools = stages.lavaHazards || NO_POOLS;
  room.gaps = stages.gaps || NO_POOLS;
  if (room.x1 > room.x0) place.draw(c, room);
  c.restore();
  if (stages.campaignBeat) missionNote(c, stages, maxX, minY);
  c.save();
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = place.ink;
  c.font = 'bold 14px monospace';
  c.fillText(typeof place.sign === 'function' ? place.sign(room) : place.sign, minX + 60, minY + 58);
  c.restore();
  return true;
}

// --- Platforms -------------------------------------------------------------------------
/** Draws one platform of a place. False for every other theme. */
export function drawPlacePlatform2D(c, theme, p, topY, t = 0) {
  if (!isPlace(theme)) return false;
  c.save();
  c.lineJoin = c.lineCap = 'round';
  drawFace(c, theme, p.x - p.width / 2, topY, p.width, p.height, p, t);
  c.restore();
  return true;
}

// --- The icons ---------------------------------------------------------------------------
/** The files that lie on the desktop, as cards that can be read on any wall. False elsewhere. */
export function drawPlaceIcons2D(c, theme, icons) {
  if (!isPlace(theme)) return false;
  c.save();
  c.lineJoin = 'round';
  for (let i = 0; i < icons.length; i++) {
    const icon = icons[i];
    const outside = Math.abs(icon.x) > 760; // these would hang in the doors
    let x = icon.x;
    if (outside) for (let k = 0; k < i; k++) if (icons[k].x === icon.x) x -= Math.sign(x) * 92;
    const w = Math.max(60, icon.label.length * 5.8 + 14);
    const y = outside ? -250 : icon.y;
    stamp(c, `file ${icon.label}`, x - w / 2 - 3, y - 45, w + 9, 80, 2, (s) => { // painted once
      rect(s, 6, 7, w, 70, 'rgba(16, 18, 34, 0.2)', 0, INK, 8);
      rect(s, 3, 3, w, 70, '#fffaf0', 2.6, INK, 8);
      drawIcon(s, FILE_ICONS[icon.label], w / 2 + 3, 30, 38);
      word(s, icon.label, w / 2 + 3, 63, "bold 10px 'Trebuchet MS', sans-serif", INK);
    });
  }
  c.restore();
  return true;
}

/** The windows nobody asked for, in ink. False elsewhere. */
export function drawPlacePopups2D(c, theme, popups) {
  if (!isPlace(theme)) return false;
  c.save();
  c.lineJoin = 'round';
  for (const { x, y, width: w, height: h, title, msg } of popups) {
    const x0 = x - w / 2;
    const y0 = y - h / 2;
    rect(c, x0 + 4, y0 + 5, w, h, 'rgba(16, 18, 34, 0.2)', 0, INK, 7);
    rect(c, x0, y0, w, h, '#fffaf0', 3, INK, 7);
    rect(c, x0, y0, w, 19, '#ff6b6b', 3, INK, 7);
    word(c, title, x0 + 8, y0 + 10.5, 'bold 10px sans-serif', '#ffffff', 'left');
    word(c, msg, x, y + 9, 'bold 11px sans-serif', INK);
  }
  c.restore();
  return true;
}
/** What floats close to the camera takes the light of the room. Undefined elsewhere. */
export const placeMotes = (theme) => ROOMS[theme]?.haze[0];

// --- The distance -------------------------------------------------------------------------
/** One blurred shape far behind the room. `ground` is where it stands. */
const DISTANCES = Object.freeze({
  vault_shelves(c, x, ground, w, h, i, mid) {
    rect(c, x - w * 0.45, ground - h, w * 0.9, h + 40, mid ? '#2c4456' : '#1d2f3d');
    for (let k = 0; k < 5; k++) rect(c, x - w * 0.36, ground - h + 16 + k * (h / 5), w * 0.72, 8, '#6b5a35');
  },
  loose_pages(c, x, ground, w, h, i, mid) {
    at(c, x, ground - h * 0.95, () => {
      rect(c, -w * 0.3, -w * 0.38, w * 0.6, w * 0.76, mid ? '#c9b98f' : '#8d7f9c');
      for (let k = 0; k < 5; k++) rect(c, -w * 0.22, -w * 0.28 + k * w * 0.13, w * (k === 4 ? 0.2 : 0.44), 4, '#5a4a6e');
    }, 1, ((i * 37) % 10) * 0.14 - 0.6);
  },
  paper_skies(c, x, ground, w, h, i, mid) {
    at(c, x, ground - h * 1.1, () => drawPaperCloud(c, mid ? '#d8edf8' : '#eaf5fb', '#ffffff'), w / 170);
  },
  sleepy_roofs(c, x, ground, w, h, i, mid) {
    rect(c, x - w * 0.3, ground - h, w * 0.6, h + 40, mid ? '#1d4058' : '#14304a');
    poly(c, [x - w * 0.36, ground - h, x + w * 0.1, ground - h - 90, x + w * 0.44, ground - h], i % 2 ? '#4a5aa0' : '#7a4a86');
    disc(c, x + w * 0.44, ground - h, 13, '#dfeaf5');
  },
  clock_hedges(c, x, ground, w, h, i, mid) {
    disc(c, x, ground - h * 0.6, w * 0.5, mid ? '#52705c' : '#41594b');
    rect(c, x - 9, ground - h * 0.5, 18, h * 0.5 + 40, '#5a4635');
    if (i % 2 === 0) drawDial(c, x, ground - h * 0.6, w * 0.24, i, i * 2.3, '#e6dfbd', '#a08a52', 2);
  },
  window_piles(c, x, ground, w, h, i, mid) {
    for (let k = 0; k * 34 < h * 1.1; k++) {
      rect(c, x - w * 0.45 + Math.sin(k + i) * 9, ground - 34 - k * 34, w * 0.9, 36, mid ? '#4c4083' : '#352a63');
      rect(c, x - w * 0.45 + Math.sin(k + i) * 9, ground - 34 - k * 34, w * 0.9, 9, (k + i) % 2 ? '#b65adf' : '#4fa3c9');
    }
  }
});
export function drawPlaceDistance(c, motif, ...where) {
  if (!Object.hasOwn(DISTANCES, motif)) return false;
  DISTANCES[motif](c, ...where);
  return true;
}
const far = (farTint, midTint, top, middle, bottom, bokehTint, motif) => Object.freeze({ farTint, midTint, hazeTop: `rgba(${top}, 0)`, hazeMid: `rgba(${middle}, 0.2)`, hazeBottom: `rgba(${bottom}, 0.26)`, bokehTint, motif });
export const PLACE_DISTANCES = Object.freeze({
  drawing_vault: far('#7fa0b3', '#4a6678', '17, 27, 39', '42, 66, 84', '32, 46, 58', '#ffe2a0', 'vault_shelves'),
  back_cover: far('#c9a0ff', '#74406f', '21, 11, 36', '88, 40, 110', '130, 60, 120', '#f0c65a', 'loose_pages'),
  updraft: far('#ffffff', '#ffe9a8', '95, 180, 232', '255, 255, 255', '255, 240, 214', '#ffffff', 'paper_skies'),
  hushabye_city: far('#8fe3ee', '#27446f', '7, 13, 32', '22, 52, 82', '40, 96, 124', '#ffe2a0', 'sleepy_roofs'),
  thyme_garden: far('#e6dfbd', '#6f8a55', '47, 63, 60', '120, 140, 108', '190, 184, 130', '#fffaf0', 'clock_hedges'),
  pencil_village: far('#a7d98a', '#74c04f', '143, 211, 245', '214, 238, 250', '255, 246, 224', '#ffffff', 'paper_skies'),
  spillover: far('#e879f9', '#6fe0ff', '21, 11, 56', '88, 40, 150', '80, 120, 200', '#ff9df2', 'window_piles')
});

// --- Craters ------------------------------------------------------------------------------------
const hole = (voidTop, voidDeep, lipCol, strataUpper, strataMid, strataDeep) => Object.freeze({ voidTop, voidDeep, lipCol, strataUpper, strataMid, strataDeep });
export const PLACE_CRATERS = Object.freeze({
  desktop: hole('#1b3557', '#10213a', '#ffb02e', '#3f7fb5', '#2d5580', '#24476e'),
  animate: hole('#3a2f4a', '#231b30', '#ff9d5c', '#fff8e6', '#8fd19a', '#5a4a6e'),
  downloads: hole('#13343c', '#0a1f25', '#f2bd3e', '#4d5a72', '#8fa0b8', '#1f4a54'),
  firewall: hole('#33171f', '#1c0b10', '#ff9d3e', '#a9b0c0', '#6e4450', '#5a3440'),
  bsod: hole('#0b1445', '#060a28', '#cfe2ff', '#e8f1ff', '#3f74f0', '#14309a'),
  recycle: hole('#3f6f5d', '#2a4c40', '#ffffff', '#fbfaf4', '#cfd6e4', '#6fae95'),
  lava_core: hole('#2a080c', '#120307', '#ff8a22', '#8f7f96', '#54202e', '#2b1220'),
  terminal: hole('#0a231d', '#051410', '#7ef0b8', '#f7efd2', '#b8ac82', '#123b31'),
  virabot: hole('#3d1f3d', '#241124', '#ff7ab0', '#fbe9f3', '#a86c9c', '#6a3a68'),
  command_realm: hole('#1d1138', '#100820', '#ffc62e', '#f6e6c4', '#c9a5e0', '#2f1d56'),
  browser_glitch: hole('#221546', '#130b2a', '#ffb0d8', '#fdfaff', '#5b44a0', '#38246b'),
  cloud_cache: hole('#9fb4ee', '#8aa1e2', '#ffffff', '#ffffff', '#c3d0f7', '#b9c8f4'),
  root_gateway: hole('#33211a', '#1e130f', '#7fbf57', '#7fbf57', '#7a553d', '#5c3f2f'),
  film_set: hole('#3c2a1e', '#251911', '#ff5a5f', '#d9b07c', '#8f6644', '#6b4a34'),
  cat_archive: hole('#4c301b', '#2e1d10', '#f2cc5c', '#3f8f8a', '#a0683c', '#8a5a34'),
  lucky_orb: hole('#4d2560', '#331842', '#fff6dc', '#ffc62e', '#94549f', '#7a3f8c'),
  dark_core: hole('#1f3f8f', '#142a66', '#ffffff', '#e3b07a', '#3f6fd0', '#2f5fc4'),
  ice_caves: hole('#3f86b8', '#24608f', '#ffffff', '#aee0f7', '#7fc0e6', '#5fa9d6'),
  desert_pyramid: hole('#6b4520', '#452b12', '#fff0c8', '#f2d08e', '#d9a862', '#b98548'),
  the_sift: hole('#6f4a3c', '#4a2f28', '#ffe3bd', '#f2c79c', '#e0ac80', '#cc9468'),
  video_studio: hole('#35213f', '#21142a', '#ffc766', '#b04a68', '#6a4a80', '#5a3a6c'),
  browser_cache: hole('#22305a', '#151f3e', '#ffd76a', '#c8526a', '#5670ac', '#3f5488'),
  music_player: hole('#351f5c', '#21123c', '#ffd166', '#fffdf6', '#7450ac', '#5a3a8c'),
  slides: hole('#5f4d6c', '#413349', '#ffffff', '#c9b8d2', '#a997b6', '#9a86a8'),
  rocket_corp_exterior: hole('#3f2f54', '#2a1e3a', '#ffc62e', '#a890b4', '#806a9a', '#6a5484'),
  rocket_corp: hole('#55657e', '#3a475c', '#ff8a4a', '#f6f9fd', '#a9b8ce', '#8fa0b8'),
  zero_day: hole('#123a36', '#0a2422', '#ffe2a0', '#2f8577', '#2a776a', '#226a5e'),
  trophy: hole('#3a2418', '#24150d', '#f3cf73', '#b4474f', '#8a5a3a', '#6b4530'),
  drawing_vault: hole('#0d1720', '#060c12', '#e2b24a', '#4a6678', '#2f4353', '#1b2934'),
  back_cover: hole('#1a0d2a', '#0b0514', '#f0c65a', '#a02c45', '#f1e3bd', '#b7a273'),
  updraft: hole('#6fb6dc', '#4f98c4', '#ff7a59', '#ffffff', '#cde6f4', '#a8d2ea'),
  hushabye_city: hole('#08131f', '#040a12', '#8fe3ee', '#27446f', '#1d4f66', '#0f2c3d'),
  thyme_garden: hole('#251a14', '#120c09', '#93b25f', '#7d9a55', '#5f4a3c', '#3d2f27'),
  pencil_village: hole('#8a5830', '#5c3a1e', '#74c04f', '#7fcf5a', '#a8703f', '#8a5830'),
  spillover: hole('#120a2e', '#070318', '#ff9df2', '#b65adf', '#4c4083', '#241a4c')
});
