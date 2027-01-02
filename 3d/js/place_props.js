// The things that stand in our own places, drawn once for everybody: the 2D rooms
// (2d/places2d.js), the 3D wall screens and the painted parts of the 3D scenery
// (places3d.js). Unless it says otherwise, a thing stands with its foot at (0, 0).
import { INK, PAPER, at, chance, disc, glow, line, poly, rect, shape, stamp, word } from './pen.js?v=1.1';

const TAU = Math.PI * 2;

// --- 18 The Drawing Vault ---------------------------------------------------------
/** The round door, centre at (0, 0). `locks` of its twelve are open; `turn` spins the bolts. */
export function drawVaultDoor(c, locks = 0, turn = 0) {
  disc(c, 0, 0, 132, '#3a4c5a', 4);
  disc(c, 0, 0, 112, '#566b7a', 3);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU - TAU / 4;
    const x = Math.cos(a) * 121;
    const y = Math.sin(a) * 121;
    disc(c, x, y, 9.5, i < locks ? '#ffc83d' : '#2b3a46', 2.5);
    if (i < locks) disc(c, x - 2.5, y - 3, 2.6, '#fff3c4');
  }
  disc(c, 0, 0, 82, '#6d8494', 3);
  for (let i = 0; i < 5; i++) at(c, 0, 0, () => rect(c, -7, -104, 14, 30, '#c79a3d', 2.5, INK, 4), 1, (i / 5) * TAU + 0.3 + turn);
  disc(c, 0, 0, 56, '#d5a748', 3.5);
  disc(c, 0, 0, 46, '#b88631', 2);
  drawKeyhole(c, locks >= 12 ? '#ffffff' : '#fff4c2');
}
/** The keyhole is shaped like somebody. */
export function drawKeyhole(c, light = '#fff4c2') {
  disc(c, 0, -18, 11, light);
  shape(c, 'M-4 -9 L4 -9 L6 10 L20 20 L16 26 L5 19 L7 32 L14 44 L6 46 L0 34 L-6 46 L-14 44 L-7 32 L-5 19 L-16 26 L-20 20 L-6 10 Z', light);
}
/** A green reading lamp, its bulb at (0, 0). */
export function drawLamp(c) {
  line(c, [0, 27, 0, 0], '#b9943f', 4);
  shape(c, 'M-26 -1 Q-22 -27 0 -27 Q22 -27 26 -1 Z', '#2f9c6b', 2.5);
  disc(c, 0, 0, 7, '#eafff0');
}
export function drawCagedEraser(c, t = 0) {
  rect(c, -56, -118, 112, 8, '#5d7080', 2.5);
  rect(c, -56, -8, 112, 8, '#5d7080', 2.5);
  at(c, Math.sin(t * 0.8) * 9, -34, () => {
    rect(c, -30, -16, 60, 34, '#ff9fb4', 3, INK, 6);
    rect(c, -30, -16, 20, 34, '#5b8dff', 3, INK, 6);
    disc(c, 4, -2, 3, INK);
    disc(c, 18, -2, 3, INK);
    shape(c, 'M5 8 Q11 4 17 8', null, 2.5);
  }, 1, Math.sin(t * 0.8) * -0.1);
  for (let x = -50; x <= 50; x += 20) line(c, [x, -112, x, -6], '#8aa0b0', 4.5);
  word(c, 'NEVER AGAIN', 0, -130, "400 11px 'Bungee', Impact, sans-serif", '#ffb8c6');
}
const FOLDERS = Object.freeze([['#8a3b3b', -46, 84], ['#3b6a8a', -28, 98], ['#8a7a3b', -8, 76], ['#4a8a5b', 12, 92], ['#7a4a8a', 34, 80]]);
export function drawFolders(c) {
  for (const [color, x, h] of FOLDERS) {
    rect(c, x, -h, 18, h, color, 2.5);
    rect(c, x + 4, -h + 10, 10, 14, '#efe3c0');
  }
  poly(c, [52, 0, 66, -88, 82, -86, 70, 0], '#8a5a3b', 2.5);
}
export function drawPaperRolls(c) {
  for (const [x, h, lean] of [[-22, 128, -0.12], [-6, 146, 0.02], [12, 122, 0.12], [26, 134, 0.2]]) {
    at(c, x, -20, () => {
      rect(c, -8, -h + 20, 16, h - 20, '#e8dcb8', 2.5);
      disc(c, 0, -h + 20, 8, '#cbbb8f', 2.5, INK, 4);
      disc(c, 0, -h + 20, 3, '#7c6c46', 0, INK, 1.6);
    }, 1, lean);
  }
  poly(c, [-40, -62, 40, -62, 34, 0, -34, 0], '#7a5a3c', 3);
  rect(c, -40, -66, 80, 10, '#96704b', 2.5);
}
export function drawBoxes(c) {
  for (const [x, y, w, label] of [[-62, -46, 76, 'UNFINISHED'], [16, -46, 68, 'SKETCHES'], [-32, -92, 72, 'LOST']]) {
    rect(c, x, y, w, 46, '#b98a5c', 3);
    rect(c, x - 3, y - 2, w + 6, 12, '#cfa277', 2.5);
    word(c, label, x + w / 2, y + 28, "bold 11px 'Trebuchet MS', sans-serif", INK);
  }
}

// --- 19 The Back Cover --------------------------------------------------------------
export function drawSpool(c, color) {
  rect(c, -24, -8, 48, 8, '#e9d8b2', 2.5, INK, 2);
  rect(c, -18, -40, 36, 32, color, 2.5);
  for (let i = 0; i < 4; i++) line(c, [-18, -34 + i * 7, 18, -37 + i * 7], 'rgba(20, 20, 40, 0.35)', 2);
  rect(c, -24, -48, 48, 8, '#e9d8b2', 2.5, INK, 2);
}
/** The needle that bound the book; its eye is at (0, 0). */
export function drawNeedle(c) {
  poly(c, [-7, -16, 7, -16, 3, 124, 0, 140, -3, 124], '#e8ecf5', 2.5);
  disc(c, 0, 0, 2.8, '#2a1540', 2, INK, 8);
}
export function drawLibraryCard(c) {
  rect(c, -62, -96, 124, 96, '#c9a56a', 3, INK, 4);
  rect(c, -46, -128, 92, 70, PAPER, 3);
  word(c, 'DUE BACK', 0, -114, "bold 12px 'Trebuchet MS', sans-serif", '#7a4a5a');
  word(c, 'NEVER', 0, -96, "400 17px 'Bungee', Impact, sans-serif", '#d6334a');
  word(c, 'H4C3R', 0, -78, "bold 12px 'Trebuchet MS', sans-serif", '#2b5e7a');
  shape(c, 'M-62 -66 L0 -42 L62 -66 L62 -4 Q62 0 58 0 L-58 0 Q-62 0 -62 -4 Z', '#dcb97c', 3);
}
const MARBLE = Object.freeze(['#5a2b6e', '#3f2360', '#74406f', '#2c4a6b', '#4b2a66']);
let marble = null;
/** Marbled endpaper. It repeats every 480 units in width. */
export function drawMarble(c, w, h) {
  if (!marble) {
    marble = [];
    for (let k = 0; k * 24 < 760; k++) {
      let d = '';
      for (let x = 0; x <= 480; x += 12) {
        const u = (x / 480) * TAU;
        d += `${d ? 'L' : 'M'}${x} ${(k * 24 + Math.sin(u * 2 + k * 0.52) * 15 + Math.sin(u * 5 - k * 0.9) * 6).toFixed(1)}`;
      }
      marble.push([d, MARBLE[k % 5], k % 5 === 0 ? 7 : (k % 3 === 0 ? 4 : 2)]);
    }
  }
  c.save();
  c.globalAlpha *= 0.6;
  c.lineCap = 'butt';
  for (let k = 0; k < marble.length && k * 24 < h + 30; k++) shape(c, marble[k][0], null, marble[k][2], marble[k][1]);
  c.restore();
}

// --- 20 The Updraft -----------------------------------------------------------------
export const STRING = 'rgba(90, 110, 140, 0.5)';
const CLOUD = 'M-92 26 Q-116 24 -112 2 Q-108 -18 -84 -14 Q-78 -44 -44 -40 Q-22 -66 12 -48 Q40 -62 58 -34 Q92 -36 94 -8 Q116 0 104 20 Q98 28 84 26 Z';
/** Two sheets of card, one on the other; centre at (0, 0). */
export function drawPaperCloud(c, back = '#e3f1fa', front = '#ffffff') {
  c.save();
  c.translate(6, 8);
  shape(c, CLOUD, 'rgba(60, 90, 130, 0.16)');
  c.restore();
  shape(c, CLOUD, back);
  c.save();
  c.translate(0, 9);
  c.scale(0.84, 0.72);
  shape(c, CLOUD, front);
  c.restore();
}
export function drawPaperSun(c, t = 0) {
  for (let i = 0; i < 12; i++) at(c, 0, 0, () => poly(c, [-13, -60, 13, -60, 0, -92], i % 2 ? '#ffb545' : '#ffd066'), 1, (i / 12) * TAU + t * 0.06);
  disc(c, 0, 0, 58, '#ffd76a');
  disc(c, 0, 0, 44, '#ffe79a');
}
export function drawPaperPlane(c) {
  poly(c, [-34, 10, 40, -6, -20, -22], '#ffffff', 2, '#6d8db0');
  poly(c, [-34, 10, 40, -6, -10, 18], '#dbe8f4', 2, '#6d8db0');
}
/** The four sails of a pinwheel, hub at (0, 0). */
export function drawSails(c, colors, turn = 0) {
  for (let i = 0; i < 4; i++) {
    at(c, 0, 0, () => {
      poly(c, [0, 0, 62, -8, 48, -52], colors[i % 2], 3);
      poly(c, [0, 0, 48, -52, 10, -34], colors[(i % 2) + 2], 3);
    }, 1, (i / 4) * TAU + turn);
  }
  disc(c, 0, 0, 9, PAPER, 3);
}
/** A hoop to fly through, with a windsock on it. `wind` runs from -1 to 1. */
export function drawHoop(c, wind = 0, t = 0) {
  rect(c, -108, -188, 14, 188, '#ffffff', 3);
  rect(c, 94, -188, 14, 188, '#ffffff', 3);
  c.save();
  c.lineCap = 'butt';
  c.beginPath();
  c.arc(0, -188, 101, Math.PI, 0);
  c.lineWidth = 20;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = 14;
  c.strokeStyle = '#ffffff';
  c.stroke();
  c.setLineDash?.([26.4, 26.4]);
  c.strokeStyle = '#ff7a59';
  c.stroke();
  c.restore();
  const force = Math.min(1, Math.abs(wind));
  const side = wind < 0 ? -1 : 1;
  c.save();
  c.translate(side * 104, -176);
  c.scale(side, 1);
  c.rotate(1.25 - force * 1.4 + Math.sin(t * (2 + force * 9)) * 0.05);
  for (let i = 0; i < 4; i++) poly(c, [i * 24, -17 + i * 2, 24 + i * 24, -15 + i * 2, 24 + i * 24, 11 - i * 1.4, i * 24, 14 - i * 1.4], i % 2 ? '#ffffff' : '#ff7a59', 3);
  c.restore();
}

export const PATCHES = Object.freeze(['#1d4f66', '#27446f', '#1a5f6e', '#343f75', '#215a5a']); // the quilt

// --- 21 Hushabye City ----------------------------------------------------------------
/** A house asleep: shut eyes for windows, a nightcap for a roof. Its middle is at x = 0. */
export function drawHouse(c, w, h, wall, cap, t = 0, talks = false) {
  const x = -w / 2;
  const breath = 1 + Math.sin(t * 1.3 + h) * 0.012;
  c.save();
  c.scale(1, breath);
  rect(c, x, -h, w, h, wall);
  c.beginPath();
  c.moveTo(x - 8, -h + 2);
  c.quadraticCurveTo(-w * 0.1, -h - 74, w * 0.38, -h - 52);
  c.quadraticCurveTo(w * 0.72, -h - 40, w / 2 + 16, -h - 8);
  c.quadraticCurveTo(w / 2 + 2, -h - 22, w / 2 + 6, -h + 2);
  c.closePath();
  c.fillStyle = cap;
  c.fill();
  disc(c, w / 2 + 16, -h - 4, 9, '#dfeaf5');
  rect(c, x - 10, -h - 4, w + 20, 13, '#cfe0ee', 0, INK, 6);
  c.lineCap = 'round';
  for (const k of [-0.22, 0.22]) {
    c.beginPath();
    c.arc(w * k, -h + 40, w * 0.12, 0.15 * Math.PI, 0.85 * Math.PI);
    c.lineWidth = 4;
    c.strokeStyle = '#8fc5d8';
    c.stroke();
  }
  disc(c, 0, -h + 66, 5 + Math.sin(t * 1.3 + h) * 1.6, '#0c1c2c');
  c.restore();
  if (!talks) return;
  const was = c.globalAlpha;
  for (let i = 0; i < 2; i++) {
    const k = (t * 0.35 + i * 0.5) % 1;
    c.globalAlpha = was * Math.sin(k * Math.PI);
    word(c, 'z', w / 2 + 26 + k * 26, -h - 34 - k * 44, `bold ${20 + Math.round(k * 12)}px sans-serif`, '#7fd6ea');
  }
  c.globalAlpha = was;
}
/** The guard's bed. Its pillow is with the guard. */
export function drawEmptyBed(c) {
  shape(c, 'M-176 0 V-196 Q-176 -226 -146 -226 Q0 -262 146 -226 Q176 -226 176 -196 V0 Z', '#5b3f34', 3.5);
  shape(c, 'M-150 0 V-184 Q-150 -202 -132 -202 Q0 -232 132 -202 Q150 -202 150 -184 V0 Z', '#7a5745', 3);
  for (const k of [-1, 1]) {
    rect(c, k * 176 - 9, -240, 18, 240, '#4c342b', 3);
    disc(c, k * 176, -246, 14, '#e2b24a', 3);
  }
  shape(c, 'M-14 -196 A24 24 0 1 0 14 -164 A19 19 0 1 1 -14 -196Z', '#ffd98a', 2.5);
  shape(c, 'M-150 -62 Q-80 -84 0 -72 Q80 -60 150 -78 L150 0 L-150 0 Z', '#dfeaf5', 3);
  shape(c, 'M-150 -40 Q-70 -58 10 -44 Q30 -64 74 -50 Q112 -36 150 -52 L150 0 L-150 0 Z', '#2c8ea3', 3);
  shape(c, 'M-118 -28 Q-60 -40 0 -26 M40 -30 Q90 -20 130 -34', null, 3, '#1f6f83');
  word(c, 'back soon', -78, -112, 'italic bold 17px Georgia, serif', '#ffe8c0');
}
/** The moon wears a sleeping mask; centre at (0, 0). */
export function drawMoon(c) {
  disc(c, 0, 0, 58, '#d9ecf7');
  disc(c, 22, -12, 50, '#b7d3e6');
  rect(c, -62, -18, 124, 26, '#5a62b8', 2.5, INK, 12);
  line(c, [-40, -2, -18, 0], '#cfd6ff', 3);
  line(c, [15, 0, 37, -2], '#cfd6ff', 3);
}
/** A street lamp with earmuffs. */
export function drawStreetLamp(c) {
  rect(c, -4, -150, 8, 150, '#2b4256', 2.5);
  disc(c, 0, -164, 17, '#ffe2a0', 3);
  shape(c, 'M-20 -168 Q0 -200 20 -168', null, 5, '#c65b7c');
  for (const k of [-1, 1]) disc(c, k * 20, -162, 8, '#e67a9b', 2.5, INK, 10);
}
export function drawHushSign(c, text = 'SHH!') {
  rect(c, -4, -44, 8, 44, '#8a6a4a', 2.5);
  rect(c, -34, -92, 68, 48, '#dff3f7', 3, INK, 8);
  word(c, text, 0, -67, 'bold 19px sans-serif', '#22627a');
}

// --- 22 Thyme Garden -------------------------------------------------------------------
/** A clock face round (x, y). Hands are angles, 0 points right; null leaves them off. */
export function drawDial(c, x, y, r, hour, minute, face = '#fff2d0', rim = '#b98a3e', width = 3, hand = INK) {
  disc(c, x, y, r, rim, width);
  disc(c, x, y, r * 0.82, face, width * 0.7);
  c.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    c.moveTo(x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66);
    c.lineTo(x + Math.cos(a) * r * 0.76, y + Math.sin(a) * r * 0.76);
  }
  c.lineWidth = Math.max(1.2, r * 0.05);
  c.strokeStyle = hand;
  c.stroke();
  if (hour === null) return;
  line(c, [x, y, x + Math.cos(hour) * r * 0.4, y + Math.sin(hour) * r * 0.4], hand, Math.max(2, r * 0.1));
  line(c, [x, y, x + Math.cos(minute) * r * 0.62, y + Math.sin(minute) * r * 0.62], hand, Math.max(1.6, r * 0.07));
  disc(c, x, y, r * 0.08, hand);
}
/** The head of a dandelion clock, centre at (0, 0). The seeds are painted once and stamped. */
export function drawDandelionHead(c, r, hour, minute) {
  stamp(c, 'dandelion', -r * 1.1, -r * 1.1, r * 2.2, r * 2.2, 144 / (r * 2.2), dandelionSeeds);
  const w = Math.max(2, r * 0.046);
  line(c, [0, 0, Math.cos(hour) * r * 0.18, Math.sin(hour) * r * 0.18], INK, w);
  line(c, [0, 0, Math.cos(minute) * r * 0.28, Math.sin(minute) * r * 0.28], INK, w * 0.8);
  disc(c, 0, 0, r * 0.037, INK);
}
function dandelionSeeds(c, size) {
  const r = size / 2.2;
  c.translate(size / 2, size / 2);
  c.beginPath();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    const q = r * (i % 2 ? 0.98 : 0.82);
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  c.lineWidth = 1.8;
  c.strokeStyle = 'rgba(255, 250, 232, 0.75)';
  c.stroke();
  c.beginPath();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    const q = r * (i % 2 ? 0.98 : 0.82);
    c.moveTo(Math.cos(a) * q + r * 0.085, Math.sin(a) * q);
    c.arc(Math.cos(a) * q, Math.sin(a) * q, r * 0.085, 0, TAU);
  }
  c.fillStyle = '#fffaf0';
  c.fill();
  drawDial(c, 0, 0, r * 0.46, null, null, '#fff2d0', '#c79a3d', 2);
}
/** One seed on its parachute. */
export function drawSeed(c, x, y) {
  c.moveTo(x, y);
  c.lineTo(x + 5, y + 15);
  for (let k = -2; k <= 2; k++) {
    c.moveTo(x, y);
    c.lineTo(x + k * 4, y - 8 + Math.abs(k));
  }
}
/** The arch, with the big watch and the warm heart in it. */
export function drawClockArch(c, t = 0) {
  shape(c, 'M-138 0 V-190 Q-138 -258 0 -258 Q138 -258 138 -190 V0 H108 V-184 Q108 -228 0 -228 Q-108 -228 -108 -184 V0 Z', '#7b5a3d', 3);
  for (let i = 0; i < 16; i++) {
    const k = i / 15;
    const a = Math.PI + k * Math.PI;
    disc(c, Math.cos(a) * 126, -150 + Math.sin(a) * 96 + (k < 0.1 || k > 0.9 ? 60 : 0), 13, i % 2 ? '#6d8a4e' : '#58763f', 2);
  }
  for (const y of [-120, -70, -20]) for (const k of [-1, 1]) disc(c, k * 124, y, 12, '#6d8a4e', 2);
  const beat = 1 + Math.max(0, Math.sin(t * 4.2)) * 0.09;
  at(c, 0, -228, () => {
    line(c, [0, 0, 0, 32], '#c79a3d', 4);
    glow(c, 0, 94, 120 * beat, '#ff9a3c', 0.6);
    rect(c, -7, 24, 14, 12, '#c79a3d', 2.5);
    drawDial(c, 0, 94, 60, t * 0.05 - 2.3, t * 0.6 - 0.6, '#ffe9bd', '#c79a3d', 3.5);
    at(c, 0, 106, () => shape(c, 'M0 14 C-26 -6 -14 -24 0 -12 C14 -24 26 -6 0 14Z', '#ff7a2e', 2.5), beat);
  }, 1, Math.sin(t * 1.1) * 0.05);
}
/** A hedge cut into a clock. */
export function drawClockTree(c, t = 0) {
  rect(c, -9, -150, 18, 150, '#5a4635');
  for (let i = 0; i < 12; i++) disc(c, Math.cos((i / 12) * TAU) * 57, -196 + Math.sin((i / 12) * TAU) * 57, 20, '#3d5646');
  disc(c, 0, -196, 63, '#3d5646');
  drawDial(c, 0, -196, 40, t * 0.02 - 1.9, t * 0.24 + 0.6, '#d9d6b4', '#8a7a4c', 2, '#33443b');
}
/** A hedge cut into an hourglass. */
export function drawGlassHedge(c) {
  rect(c, -8, -60, 16, 60, '#5a4635');
  poly(c, [-52, -250, 52, -250, 10, -160, 52, -66, -52, -66, -10, -160], '#3d5646');
  for (const y of [-250, -66]) for (let i = 0; i < 6; i++) disc(c, -48 + i * 19, y, 14, '#3d5646');
  poly(c, [-28, -232, 28, -232, 0, -178], '#cdb573');
  poly(c, [-20, -78, 20, -78, 0, -104], '#cdb573');
}

// --- 26 The Spillover ---------------------------------------------------------------------
/** A window that kept leaving copies of itself, `h` high. Only the one on top shows its bar. */
export function drawPile(c, w, h, bar, wobble = 8, body = '#483c7c', edge = '#231949') {
  // Fills only: a wall of these is painted every frame
  for (let i = Math.ceil(h / 26) - 1; i >= 0; i--) {
    const x = Math.sin(i * 0.8) * wobble;
    const y = -h + i * 26;
    const tall = Math.min(26, -y);
    rect(c, x - 1.3, y - 1.3, w + 2.6, tall + 1.3, edge);
    rect(c, x + 1.3, y + 1.3, w - 2.6, tall - 1.3, body);
    // The end of a bar peeps out where a copy sticks out further than the one above
    if (i) rect(c, x < Math.sin((i - 1) * 0.8) * wobble ? x + 1.3 : x + w - 4.3, y + 1.3, 3, 8, bar);
  }
  rect(c, 1.3, -h + 1.3, w - 2.6, 9, bar);
  for (let j = 0; j < 3; j++) rect(c, w - 13 - j * 11, -h + 3, 6, 5, edge);
}
/** The counter that ran out of room. The zeros of the next number fall out of its side. */
export function drawCounter(c, t = 0, zeros = 3) {
  rect(c, -190, -38, 316, 70, '#130a2e', 4, '#e879f9', 6);
  for (let i = 0; i < 7; i++) {
    rect(c, -178 + i * 43, -26, 37, 46, '#241552', 2, '#5b3f9c', 4);
    word(c, '9', -159 + i * 43, -2, 'bold 34px monospace', '#ffe9a8');
  }
  poly(c, [124, -20, 146, -30, 140, -8, 152, 8, 124, 16], '#130a2e', 3.5, '#e879f9');
  at(c, 172, 4, () => {
    rect(c, -19, -23, 38, 46, '#5a2a8c', 3, INK, 4);
    word(c, '+1', 0, 1, 'bold 23px monospace', '#ffffff');
  }, 1, 0.35 + Math.sin(t * 5) * 0.08);
  for (let i = 0; i < zeros; i++) {
    const k = (t * 0.28 + i / 3) % 1;
    at(c, 176 + Math.sin(k * 5 + i) * 30, 44 + k * k * 190, () => word(c, '0', 0, 0, 'bold 32px monospace', '#ffe9a8'), 1, k * 6 + i);
  }
}
/** An hourglass that never runs out; centre at (0, 0). */
export function drawWaiting(c, turn = 0) {
  at(c, 0, 0, () => {
    poly(c, [-22, -32, 22, -32, 3, 0, 22, 32, -22, 32, -3, 0], '#dff6ff', 3.5);
    poly(c, [-12, -20, 12, -20, 0, -3], '#ffc95a');
    poly(c, [-16, 27, 16, 27, 0, 12], '#ffc95a');
    rect(c, -27, -38, 54, 8, '#8d7cc4', 3);
    rect(c, -27, 30, 54, 8, '#8d7cc4', 3);
  }, 1, turn);
}
/** A strip of digits, one above the other. It repeats after ten. */
export function drawDigits(c, color, seed = 0) {
  for (let i = 0; i < 10; i++) word(c, String((i * 7 + seed * 3) % 10), 8.5, i * 21 + 10.5, 'bold 19px monospace', (i + seed) % 4 ? color : '#ffffff');
}

// --- Platforms -------------------------------------------------------------------------
const slab = (c, x, y, w, h, fill, round = 0) => rect(c, x, y, w, h, fill, 3, INK, round);
// --- 25 The Half-Drawn Village ----------------------------------------------------------------
const PENCIL = '#6b7183';
/** Where the paint ends, in the coordinates of the stage (place_life.js moves it). */
export const village = { edge: 40 };
const WAVE = (y) => Math.sin(y * 0.012) * 38 + Math.sin(y * 0.031) * 16;
/** The same wavy line everywhere: x of the edge at height y. */
export const edgeAt = (y) => village.edge + WAVE(y);

function crown(c, size) {
  const r = size / 2.4;
  c.translate(size / 2, size / 2);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    disc(c, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.45, r * 0.55, '#74c04f');
  }
  disc(c, 0, 0, r * 0.75, '#74c04f');
  c.beginPath();
  for (let i = 0; i < 26; i++) {
    const a = i * 1.9;
    const q = r * (0.35 + 0.6 * chance(i, 9));
    c.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.85);
  }
  c.lineWidth = 2.4;
  c.strokeStyle = '#4f9a35';
  c.stroke();
}
function crownOutline(c, size) {
  const r = size / 2.4;
  c.translate(size / 2, size / 2);
  c.setLineDash?.([9, 7]);
  c.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * TAU;
    const q = r * (i % 2 ? 1.05 : 0.86);
    if (i) c.quadraticCurveTo(Math.cos(a - 0.22) * r * 1.14, Math.sin(a - 0.22) * r, Math.cos(a) * q, Math.sin(a) * q * 0.88);
    else c.moveTo(q, 0);
  }
  c.lineWidth = 3;
  c.strokeStyle = PENCIL;
  c.stroke();
  c.setLineDash?.([]);
}
/** A crayon tree, or the pencil lines of one. */
export function drawCrayonTree(c, h, r, painted = true) {
  if (painted) line(c, [0, 0, 4, -h * 0.5, -2, -h], '#9a6a3c', 13);
  else {
    line(c, [-6, 0, -5, -h], PENCIL, 2.6);
    line(c, [6, 0, 4, -h], PENCIL, 2.6);
  }
  const size = r * 2.4;
  stamp(c, painted ? 'crown' : 'crown outline', -size / 2, -h - r * 0.45 - size / 2, size, size, 160 / size, painted ? crown : crownOutline);
}
/** The workshop where the pencils come from, 300 wide. */
export function drawWorkshop(c, painted = true) {
  if (!painted) {
    c.save();
    c.setLineDash?.([10, 7]);
    for (const p of [[-150, 0, -140, -196, 140, -196, 150, 0], [-182, -188, 0, -292, 182, -188, 160, -176, 0, -266, -160, -176], [20, -148, 104, -148, 104, -92, 20, -92], [-120, 0, -118, -96, -52, -96, -50, 0], [-26, -250, 26, -250, 26, -216, -26, -216]]) poly(c, p, '#fffaf0', 3, PENCIL);
    c.restore();
    return;
  }
  poly(c, [-150, 0, -140, -196, 140, -196, 150, 0], '#ffe2b8', 4);
  poly(c, [-182, -188, 0, -292, 182, -188, 160, -176, 0, -266, -160, -176], '#e2574c', 4);
  for (let i = 0; i < 4; i++) line(c, [-120 + i * 4, -178 + i * 40, 126, -178 + i * 40], 'rgba(190, 130, 70, 0.3)', 3);
  poly(c, [-120, 0, -118, -96, -52, -96, -50, 0], '#7a4a86', 3.5);
  disc(c, -64, -46, 5, '#ffd23e', 2);
  rect(c, 20, -148, 84, 56, '#8fd3f5', 3.5);
  line(c, [62, -148, 62, -92], INK, 3);
  line(c, [20, -120, 104, -120], INK, 3);
  rect(c, -28, -250, 56, 34, PAPER, 3, INK, 4);
  word(c, 'PENCILS', 0, -232, "400 10px 'Bungee', Impact, sans-serif", '#7a4a5a');
}
/** The pencil that draws it all; its tip is at (0, 0) and it points left. */
export function drawBigPencil(c) {
  rect(c, 24, -13, 150, 26, '#ffb02e', 3.5);
  rect(c, 24, -4, 150, 8, '#ffd05e');
  poly(c, [24, -13, 0, 0, 24, 13], '#ffe6b8', 3.5);
  poly(c, [0, 0, 9, -4.8, 9, 4.8], INK);
  rect(c, 174, -13, 14, 26, '#c9d3e0', 3);
  rect(c, 188, -13, 20, 26, '#ff8fa3', 3.5, INK, 5);
}
export function drawCrayonSun(c, t = 0) {
  disc(c, 0, 0, 46, '#ffd23e');
  for (let i = 0; i < 14; i++) at(c, 0, 0, () => line(c, [0, -58, (i % 2) * 4 - 2, -78 - (i % 3) * 7], '#ffb02e', 6), 1, (i / 14) * TAU + t * 0.05);
}
/** The toy wagon of the village; its wheels have turned by `angle`. Faces right. */
/**
 * A box with one big button, for the rooms that have something to press. Foot at (0, 0).
 * up 0 to 1 is how far the button has come back; glow 0 to 1 how much it asks for a push.
 */
export function drawConsole(c, w, h, { accent, label, up = 1, ready = true, flash = 0, glow = 0 }) {
  const box = h * 0.64;
  const dome = (h - box) * (0.3 + up * 0.7);
  if (glow) {
    const was = c.globalAlpha;
    c.globalAlpha = was * glow * 0.4;
    disc(c, 0, -box, w * 0.62, accent, 0, INK, h * 0.66);
    c.globalAlpha = was;
  }
  c.beginPath();
  c.moveTo(-w * 0.34, -box);
  c.lineTo(-w * 0.34, -box - dome * 0.45);
  c.quadraticCurveTo(-w * 0.3, -box - dome, 0, -box - dome);
  c.quadraticCurveTo(w * 0.3, -box - dome, w * 0.34, -box - dome * 0.45);
  c.lineTo(w * 0.34, -box);
  c.closePath();
  c.fillStyle = flash ? '#fff7d6' : ready ? accent : '#9aa3b8';
  c.fill();
  c.lineWidth = 3.4;
  c.strokeStyle = INK;
  c.stroke();
  rect(c, -w / 2, -box, w, box, '#fff6dc', 3.6, INK, 7);
  rect(c, -w / 2 + 6, -9, w - 12, 4, ready ? '#e3d3a8' : '#c9bd9c');
  if (!ready) rect(c, -w / 2 + 6, -9, (w - 12) * up, 4, accent);
  word(c, label, 0, -box / 2 - 2, '800 11px Inter, system-ui, sans-serif', ready ? INK : '#7a7488');
}
/** Something green that throws you up again. */
export function drawJelly(c, w, h) {
  c.beginPath();
  c.moveTo(-w / 2, 0);
  c.quadraticCurveTo(-w * 0.56, -h * 1.02, -w * 0.3, -h);
  c.lineTo(w * 0.3, -h);
  c.quadraticCurveTo(w * 0.56, -h * 1.02, w / 2, 0);
  c.closePath();
  c.fillStyle = '#8fe07a';
  c.fill();
  c.lineWidth = 3.6;
  c.strokeStyle = INK;
  c.stroke();
  rect(c, -w * 0.3, -h + 5, w * 0.42, 5, '#dcffcf', 0, INK, 2.5);
  disc(c, w * 0.24, -h + 7.5, 3, '#dcffcf');
  for (const x of [-w * 0.22, w * 0.02, w * 0.3]) disc(c, x, -h * 0.34, 2.6, '#6cc457');
}
export function drawWagon(c, angle = 0, lit = false) {
  line(c, [38, -30, 66, -46], INK, 4);
  disc(c, 70, -48, 5, lit ? '#ffffff' : '#ffd23e', 2.6);
  poly(c, [-34, -40, 34, -40, 29, -12, -29, -12], '#e2574c', 3.5);
  rect(c, -38, -45, 76, 8, '#ff8a7a', 3, INK, 4);
  for (const x of [-18, 18]) {
    disc(c, x, -9, 9, PAPER, 3.5);
    line(c, [x - Math.cos(angle) * 6.5, -9 - Math.sin(angle) * 6.5, x + Math.cos(angle) * 6.5, -9 + Math.sin(angle) * 6.5], INK, 2);
    line(c, [x + Math.sin(angle) * 6.5, -9 - Math.cos(angle) * 6.5, x - Math.sin(angle) * 6.5, -9 + Math.cos(angle) * 6.5], INK, 2);
  }
}

const TOP = -700; // what hangs from strings hangs from up here
const PLATFORMS = Object.freeze({
  drawing_vault(c, x, y, w, h, p) {
    if (p.axis) {
      for (const k of [0.06, 0.94]) line(c, [x + w * k, y - 180, x + w * k, y], '#8a7440', 3);
      slab(c, x, y, w, h, '#b98a4a');
      rect(c, x + 2, y + 2, w - 4, 5, '#e3b873');
      for (const k of [0.12, 0.88]) disc(c, x + w * k, y + h + 2, 7, '#39434d', 2.5);
      return;
    }
    slab(c, x, y, w, h, '#4a6678');
    rect(c, x + 2, y + 2, w - 4, 5, '#7fa0b3');
    rect(c, p.x - 40, y + 8, 80, 12, '#f3e6c0', 1.8);
    word(c, p.x < -200 ? 'A - F' : (p.x > 200 ? 'S - Z' : 'LAST FRAMES'), p.x, y + 14.5, "bold 10px 'Trebuchet MS', sans-serif", INK);
    for (const k of [-1, 1]) rect(c, p.x + k * (w / 2 - 34) - 14, y + 10, 28, 6, '#e2b24a', 2, INK, 3);
  },
  back_cover(c, x, y, w, h, p) {
    slab(c, x, y, w, h, p.x < -200 ? '#2f6a77' : (p.x > 200 ? '#a8562f' : '#6a3f8c'), 4);
    for (const at0 of [x + 16, x + w - 24]) rect(c, at0, y + 1.5, 8, h - 3, '#f0c65a');
    word(c, p.x < -200 ? 'VOL. I' : (p.x > 200 ? 'VOL. II' : 'THE LAST CHAPTER'), p.x, y + h / 2 + 1, 'bold 11px Georgia, serif', '#ffeec2');
    poly(c, [x + w - 54, y + h, x + w - 54, y + h + 28, x + w - 47, y + h + 20, x + w - 40, y + h + 28, x + w - 40, y + h], '#f0c65a', 2.5);
  },
  updraft(c, x, y, w, h, p, t) {
    for (const k of [24, w - 24]) line(c, [x + k, TOP - 40, x + k, y + 5], STRING, 1.6);
    const n = Math.max(3, Math.round(w / 38));
    const s = w / n;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w, y);
    c.lineTo(x + w, y + 12);
    for (let i = 0; i < n; i++) c.quadraticCurveTo(x + w - s * (i + 0.5), y + 12 + s * 0.72, x + w - s * (i + 1), y + 12);
    c.closePath();
    c.fillStyle = p.axis ? '#ffe9a8' : '#ffffff';
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.stroke();
    rect(c, x + 2, y + 2, w - 4, 5, p.axis ? '#ffc93c' : '#cfe8f5');
    for (const k of [24, w - 24]) disc(c, x + k, y + 5, 4, '#ff7a59', 2);
  },
  hushabye_city(c, x, y, w, h, p) {
    if (p.axis) {
      at(c, p.x, y, () => {
        c.scale(w / 200, 1);
        shape(c, 'M-100 2 Q-108 -4 -92 -2 Q0 1 92 -2 Q108 -4 100 2 Q106 12 100 20 Q108 28 92 26 Q0 22 -92 26 Q-108 28 -100 20 Q-106 12 -100 2 Z', '#f4f8ff', 3);
        for (let i = -3; i <= 3; i++) line(c, [i * 26, 2, i * 26, 22], '#9fb8ea', 4);
      });
      return;
    }
    slab(c, x, y, w, h, '#6b4c3d', 3);
    const n = Math.max(3, Math.round(w / 40));
    for (let i = 0; i < n; i++) poly(c, [x + (i * w) / n, y + 2, x + ((i + 1) * w) / n, y + 2, x + ((i + 0.5) * w) / n, y + 27], PATCHES[(i + 2) % 5], 2.5);
    rect(c, x, y, w, 6, '#8fe3ee', 2);
  },
  thyme_garden(c, x, y, w, h, p, t) {
    if (p.axis) for (const k of [-1, 1]) line(c, [p.x + k * w * 0.43, y, p.x + k * w * 0.3, TOP - 40], '#c79a3d', 2.5);
    slab(c, x, y, w, h, p.axis ? '#a87a4e' : '#8a6242');
    rect(c, x, y, w, 6, '#93b25f', 2);
    if (p.axis) {
      for (let i = 0; i < 5; i++) disc(c, x + w * (0.1 + i * 0.2), y + h - 3, 6, i % 2 ? '#c79be0' : '#93b25f', 2);
      return;
    }
    const n = Math.round(w / 56);
    for (let i = 0; i < n; i++) {
      const long = 20 + ((i * 37) % 26);
      at(c, x + (w * (i + 0.5)) / n, y + h, () => {
        line(c, [0, 0, 0, long], '#d9b25a', 2.2);
        drawDial(c, 0, long + 9, 11, t * 0.05 + i * 2, t * 0.6 + i * 3, '#fff2d0', '#e8bb55', 1.3);
      }, 1, Math.sin(t * 1.6 + i * 1.1) * 0.12);
    }
  },
  pencil_village(c, x, y, w, h, p) {
    const painted = p.x < edgeAt(y);
    if (p.axis) {
      for (const k of [0.12, 0.88]) line(c, [x + w * k, y, x + w * (0.5 + (k - 0.5) * 0.8), TOP - 40], STRING, 1.8);
      slab(c, x, y, w, h, painted ? '#ff9d5c' : '#fffaf0', 9);
      rect(c, x + 4, y + 2, w - 8, 5, painted ? '#ffd0a8' : '#e6ebf5');
      return;
    }
    slab(c, x, y, w, h, painted ? '#c98f55' : '#fffaf0', 4);
    line(c, [x + 14, y + 14, x + w - 20, y + 14], painted ? '#a06a38' : PENCIL, 2);
    rect(c, x, y, w, 7, painted ? '#8fd66a' : '#e6ebf5', 2.6, INK, 3);
  },
  spillover(c, x, y, w, h, p, t) {
    const jump = p.axis ? Math.round(Math.sin(t * 14 + p.x * 0.04) * 2) : 0;
    if (p.axis) rect(c, x - 5 + jump, y + 3, w, h, 'rgba(111, 224, 255, 0.35)', 0, INK, 3);
    slab(c, x, y, w, h, p.axis ? '#6fe0ff' : '#7a68b8', 3);
    rect(c, x + 2, y + 2, w - 4, 7, p.axis ? '#dff9ff' : '#ff9df2');
    for (let i = 0; i < 3; i++) rect(c, x + w - 24 - i * 15, y + 10, 9, 8, '#241a4c');
    if (!p.axis) word(c, 'Not responding', x + 12, y + 15.5, 'bold 10px sans-serif', '#f4f0ff', 'left');
  }
});
/** The front of a platform, its top left corner at (x, y). */
export function drawPlatformFace(c, theme, x, y, w, h, p, t = 0) {
  PLATFORMS[theme](c, x, y, w, h, p, t);
}

/** A window that popped up on a wall: red bar, title, one line. */
export function drawNoticeWindow(c, x, y, w, h, title, msg) {
  rect(c, x, y, w, h, '#fffaf0', 3, INK, 7);
  rect(c, x, y, w, 20, '#ff6b6b', 3, INK, 7);
  word(c, title, x + 9, y + 11, "400 10.5px 'Bungee', Impact, sans-serif", '#ffffff', 'left');
  word(c, msg, x + w / 2, y + 10 + h / 2, "bold 12px 'Trebuchet MS', sans-serif", INK);
}
