// The things that stand in the rooms of stages 1 to 9, and the fronts of their platforms.
// Drawn once for everybody: 2d/rooms2d_a.js puts them into the 2D rooms, rooms3d_a.js cuts
// them out for the 3D arena. Like place_props.js, but for the first half of the campaign.
// (0, 0) is where a thing stands or hangs unless it says otherwise; up is negative.
import { INK, at, chance, disc, line, poly, rect, shape, stamp, word } from './pen.js?v=1.0';
import { drawDial } from './place_props.js?v=1.1';

export const TAU = Math.PI * 2;
export const TOP = -700; // what hangs, hangs from here
export const comic = (size) => `400 ${size}px 'Bungee', Impact, sans-serif`;
export const plain = (size) => `800 ${size}px Inter, system-ui, sans-serif`;
const ROPE = 'rgba(26, 28, 46, 0.55)';

/** A slab with an outline, a bright top edge and a soft shadow under it. */
export function plank(c, x, y, w, h, fill, top, round = 5) {
  rect(c, x + 5, y + 7, w, h, 'rgba(16, 18, 34, 0.22)', 0, INK, round);
  rect(c, x, y, w, h, fill, 3.2, INK, round);
  if (top) rect(c, x + 3, y + 2, w - 6, 5, top, 0, INK, 2);
}
export function ropes(c, x, y, w, color = ROPE) {
  for (const k of [0.1, 0.9]) line(c, [x + w * k, y, x + w * k, TOP - 40], color, 2.4);
}
const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return `${n >> 16}, ${(n >> 8) & 255}, ${n & 255}`;
};
/** A soft light that stays clean on a bright wall. */
export function shine(c, x, y, r, hex, alpha = 1) {
  const was = c.globalAlpha;
  c.globalAlpha = was * alpha;
  stamp(c, `shine ${hex}`, x - r, y - r, r * 2, r * 2, 64 / (r * 2), (g, w) => {
    const light = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    light.addColorStop(0, `rgba(${rgb(hex)}, 1)`);
    light.addColorStop(1, `rgba(${rgb(hex)}, 0)`);
    g.fillStyle = light;
    g.fillRect(0, 0, w, w);
  });
  c.globalAlpha = was;
}
const HAZE_H = 270;
/** Calm light behind the fight, so that whoever stands there is easy to see. */
export function haze(c, x0, x1, hex, alpha) {
  stamp(c, `haze ${hex} ${alpha}`, x0 - 4, -HAZE_H, x1 - x0 + 8, HAZE_H, 0.25, (g, w, h) => {
    const light = g.createLinearGradient(0, 0, 0, h);
    light.addColorStop(0, `rgba(${rgb(hex)}, 0)`);
    light.addColorStop(0.55, `rgba(${rgb(hex)}, ${alpha * 0.8})`);
    light.addColorStop(1, `rgba(${rgb(hex)}, ${alpha})`);
    g.fillStyle = light;
    g.fillRect(0, 0, w, h);
  });
}

// --- 1 Main Desktop ---------------------------------------------------------------------------
/** A house of the town of windows. */
export function drawWindowHouse(c, w, h, wall, bar) {
  rect(c, -w / 2, -h, w, h + 20, wall, 3, '#5b86a6', 8);
  rect(c, -w / 2, -h, w, 24, bar, 3, '#5b86a6', 8);
  for (let i = 0; i < 3; i++) disc(c, w / 2 - 14 - i * 14, -h + 12, 4, '#fdfdfd');
  for (let y = -h + 46, k = 0; y < -40; y += 46, k++) {
    for (let x = -w / 2 + 20; x < w / 2 - 30; x += 44) rect(c, x, y, 28, 26, chance(k * 9 + x, h) > 0.62 ? '#fff3c4' : 'rgba(255, 255, 255, 0.45)', 0, INK, 4);
  }
}
/** Orange running, as on a sheet of paper; `k` is the frame. */
export function drawRunner(c, k, color, w = 7) {
  const s = Math.sin(k * 0.8);
  const q = Math.cos(k * 0.8);
  disc(c, 6, -62, 11, null, w, color);
  line(c, [4, -50, -2, -26], color, w);
  line(c, [-2, -26, 14 * s + 4, -13, 22 * s - 4 + 6 * q, 0], color, w);
  line(c, [-2, -26, -14 * s + 2, -13, -22 * s - 8 - 6 * q, -2], color, w);
  line(c, [3, -44, 16 * q, -36, 22 * q + 5, -46], color, w);
  line(c, [3, -44, -14 * q, -34, -22 * q, -40], color, w);
}
/** The empty frame everybody is looking for, 250 wide and 330 high. */
export function drawEasel(c, legs = true) {
  if (legs) for (const d of [-1, 1]) line(c, [d * 84, 0, d * 58, -150], '#8a5a34', 9);
  rect(c, -122, -330, 244, 190, '#c98f55', 4, INK, 6);
  rect(c, -106, -314, 212, 158, '#fffaf0', 3);
  c.setLineDash?.([10, 8]);
  at(c, 0, -176, () => drawRunner(c, 1.4, '#c9ced9', 6), 1.45);
  rect(c, -92, -302, 184, 134, null, 3, '#b9c0d0');
  c.setLineDash?.([]);
  word(c, 'LAST FRAME', 0, -148, comic(11), '#6b3f1c');
}
export function drawSunClock(c, t = 0) {
  disc(c, 0, 0, 52, '#ffd23e');
  for (let i = 0; i < 12; i++) at(c, 0, 0, () => line(c, [0, -64, 0, -80], '#ffb02e', 7), 1, (i / 12) * TAU + t * 0.04);
  drawDial(c, 0, 0, 40, 9, 9 + t * 0.1, '#fff6d8', '#ffb02e', 3);
}
export function drawPencilMug(c) {
  rect(c, -30, -62, 60, 62, '#ef6f6c', 3.5, INK, 6);
  shape(c, 'M30 -48 q26 0 26 20 t-26 18', null, 6, '#ef6f6c');
  for (const [x, color, turn] of [[-16, '#ffc62e', -0.16], [0, '#7ed957', 0.03], [14, '#4db4f0', 0.2]]) {
    at(c, x, -58, () => {
      rect(c, -5, -66, 10, 66, color, 2.6);
      poly(c, [-5, -66, 0, -82, 5, -66], '#ffe6b8', 2.4);
    }, 1, turn);
  }
}
export function drawPottedPlant(c) {
  for (const [turn, l] of [[-0.7, 70], [-0.25, 96], [0.2, 90], [0.65, 72]]) {
    at(c, 0, -54, () => shape(c, `M0 0 Q-16 ${-l * 0.6} 0 ${-l} Q16 ${-l * 0.6} 0 0Z`, '#5fae3f', 2.8), 1, turn);
  }
  poly(c, [-30, 0, -38, -54, 38, -54, 30, 0], '#d9824a', 3.5);
}
/** A sticky note, 72 square, pinned at its top. */
export function drawNote(c, color, ...lines) {
  rect(c, -36, 0, 72, 72, color, 2.5);
  lines.forEach((l, i) => word(c, l, 0, 38 + (i - (lines.length - 1) / 2) * 18, comic(l.length > 5 ? 11 : 14), '#4a4632'));
  disc(c, 0, 2, 5, '#e2574c', 2);
}

// --- 2 Animation Timeline ---------------------------------------------------------------------
/** One frame of the film on the wall, 156 x 150. The first one is missing. */
export function drawFilmFrame(c, k, gone = false) {
  rect(c, 0, 0, 157, 150, '#2c2b40');
  for (let i = 0; i < 6; i++) for (const y of [7, 133]) rect(c, 7 + i * 26, y, 13, 10, '#f3e4c2', 0, INK, 2);
  rect(c, 8, 23, 140, 104, gone ? '#46455e' : '#fffaf0', 2.4, INK, 4);
  if (!gone) {
    at(c, 74, 116, () => drawRunner(c, k, '#ff8a1f', 7), 1.1);
    return;
  }
  c.setLineDash?.([9, 7]);
  rect(c, 18, 32, 120, 86, null, 3, '#ff9d5c', 4);
  c.setLineDash?.([]);
  word(c, '?', 78, 77, comic(44), '#ff9d5c');
}
/** The light table with three sheets on top of each other. */
export function drawLightTable(c, legs = true) {
  if (legs) for (const d of [-1, 1]) line(c, [d * 130, 0, d * 104, -92], '#8a5a34', 11);
  poly(c, [-176, -88, -140, -226, 140, -226, 176, -88], '#c98f55', 4);
  poly(c, [-154, -98, -124, -214, 124, -214, 154, -98], '#eaf8ff', 3);
  ['#9cc4f2', '#f2a7a7', '#ff8a1f'].forEach((color, k) => at(c, -44 + k * 40, -108, () => drawRunner(c, 2 + k, color, 6), 1.18));
  for (const x of [-40, 0, 40]) disc(c, x, -219, 5, '#8fa0b8', 2);
}
export function drawPaintShelf(c) {
  for (const y of [-210, -120]) rect(c, -110, y, 220, 12, '#b07c46', 3);
  for (const d of [-1, 1]) line(c, [d * 104, 0, d * 104, -230], '#8a5a34', 8);
  ['#e2574c', '#ffc62e', '#5fc48a', '#4d9be8', '#a66fd6'].forEach((color, i) => {
    const x = -80 + i * 40;
    rect(c, x - 14, -158, 28, 38, '#eef4f8', 2.6, INK, 4);
    rect(c, x - 14, -144, 28, 24, color, 0, INK, 4);
    if (i % 2) rect(c, x - 18, -240, 36, 30, '#fffaf0', 2.6);
    else disc(c, x, -224, 14, color, 2.6);
  });
}
export function drawDeskLamp(c) {
  rect(c, -66, -14, 132, 14, '#5c6b86', 3, INK, 4);
  line(c, [0, -14, -46, -130, 44, -232], '#5c6b86', 9);
  disc(c, -46, -130, 8, '#ffc62e', 3);
  at(c, 44, -232, () => poly(c, [-14, -10, -72, 32, -28, 72, 14, 14], '#e2574c', 3.5));
}
/** A sheet on a pin, 88 x 112. */
export function drawPinnedSheet(c, k) {
  rect(c, -44, 0, 88, 112, '#fffaf0', 2.6);
  at(c, 0, 92, () => drawRunner(c, k, '#6d8fc4', 5), 1.05);
  disc(c, 0, 6, 5, '#e2574c', 2);
}

// --- 3 Downloads ------------------------------------------------------------------------------
export const CARGO = Object.freeze(['#ef8a5c', '#5fa8d6', '#f2cc5c', '#b58fd6', '#7fc99a']);
export function drawParcel(c, w, h, color, arrow = true) {
  rect(c, -w / 2, -h, w, h, color, 3, INK, 3);
  rect(c, -7, -h, 14, h, 'rgba(255, 246, 220, 0.85)');
  if (arrow) poly(c, [-5, -h * 0.72, 5, -h * 0.72, 5, -h * 0.45, 13, -h * 0.45, 0, -h * 0.2, -13, -h * 0.45, -5, -h * 0.45], INK);
}
export function drawParachute(c, i) {
  shape(c, 'M-34 -40 Q-34 -78 0 -78 Q34 -78 34 -40 Q23 -48 12 -40 Q0 -48 -12 -40 Q-23 -48 -34 -40Z', i % 2 ? '#ffffff' : '#ff9d7a', 3);
  line(c, [-32, -40, 0, -4, 32, -40], INK, 1.8);
  line(c, [0, -44, 0, -4], INK, 1.8);
  drawParcel(c, 34, 28, CARGO[i % 5], false);
}
/** A ship full of containers, its deck at 0. */
export function drawCargoShip(c, hull, i = 0) {
  for (let n = 0; n < 4; n++) {
    rect(c, -96 + n * 46, -44, 44, 28, CARGO[(n + i) % 5], 2.6);
    if (n < 3) rect(c, -74 + n * 46, -72, 44, 28, CARGO[(n + 2 + i) % 5], 2.6);
  }
  poly(c, [-130, -16, 140, -16, 112, 26, -104, 26], hull, 3.5);
  rect(c, 88, -72, 34, 56, '#fdfdff', 3);
}
/** A crane on the quay, reaching right; the hook is at (250, -330). */
export function drawCrane(c) {
  for (const q of [-50, 50]) line(c, [q, 0, q * 0.6, -430], '#e0a52e', 14);
  for (let k = 0; k < 6; k++) line(c, [-48 + k * 3, -k * 70, 48 - k * 3, -k * 70 - 70], '#e0a52e', 6);
  rect(c, -90, -462, 420, 26, '#f2bd3e', 3.5);
  rect(c, -34, -436, 60, 46, '#fdfdff', 3.5);
  line(c, [250, -436, 250, -330], INK, 3);
}

// --- 4 Firewall -------------------------------------------------------------------------------
const ARCH = 'M-128 0 V-190 Q-128 -318 0 -318 Q128 -318 128 -190 V0Z';
const MOUTH = 'M-104 0 V-186 Q-104 -292 0 -292 Q104 -292 104 -186 V0Z';
const FLAMES = Object.freeze([['#8a2f2c', 190], ['#c2502e', 140], ['#e8893a', 88]]);
/** One furnace in the wall, 256 wide and 318 high. Its fire moves with t. */
export function drawFurnace(c, t = 0, seed = 0) {
  shape(c, ARCH, '#8a94a8', 4);
  shape(c, MOUTH, '#431624', 4);
  c.save();
  c.beginPath();
  c.rect(-102, -250, 204, 250);
  c.clip();
  FLAMES.forEach(([color, h], n) => {
    c.beginPath();
    c.moveTo(-104, 0);
    for (let i = 0; i <= 8; i++) {
      const lick = Math.sin(t * (3 + n) + i * 1.7 + seed) * 14;
      c.quadraticCurveTo(-117 + i * 26, -h * (i % 2 ? 1 : 0.62) - lick, -104 + i * 26, -h * (i % 2 ? 0.45 : 0.7));
    }
    c.lineTo(104, 0);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  });
  c.restore();
  for (let i = -3; i <= 3; i++) line(c, [i * 30, 0, i * 30, -186 - Math.sqrt(1 - (i * 0.254) ** 2) * 104], '#2b2433', 7);
  for (const y of [-60, -150]) line(c, [-102, y, 102, y], '#2b2433', 7);
}
/** What hangs between the furnaces: a bell or a hose. */
export function drawFireBell(c) {
  disc(c, 0, -300, 28, '#e2574c', 3.5);
  disc(c, 0, -300, 9, '#ffd23e', 2.5);
  line(c, [26, -274, 32, -262], INK, 4);
  word(c, 'RING ME', 0, -252, comic(11), '#5a1f24');
}
export function drawFireHose(c) {
  disc(c, 0, -280, 34, null, 13, '#d9433e');
  disc(c, 0, -280, 34, null, 3);
  disc(c, 0, -280, 12, '#f2cc5c', 3);
  line(c, [30, -262, 34, -200], '#d9433e', 8);
}
export function drawBricks(c, w, h, base, joint, tint) {
  rect(c, 0, 0, w, h, joint);
  for (let r = 0; r * 30 < h; r++) {
    for (let i = -1; i * 72 < w; i++) rect(c, i * 72 + (r % 2) * 36 + 2, r * 30 + 2, 68, 26, chance(r * 7 + i, 5) > 0.8 ? tint : base, 0, INK, 3);
  }
}

// --- 5 Blue Screen ----------------------------------------------------------------------------
const RIM = [];
for (let i = 0; i < 26; i++) {
  const a = (i / 26) * TAU;
  const q = (i % 2 ? 196 : 146) + chance(i, 8) * 30;
  RIM.push(Math.cos(a) * q, Math.sin(a) * q * 0.86);
}
const HOLE = RIM.map((v) => v * 0.8);
/** The hole a fist made; the middle is at (0, 0). */
export function drawBreak(c, cracks = true) {
  if (cracks) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + 0.1;
      const l = 250 + chance(i, 4) * 230;
      line(c, [Math.cos(a) * 130, Math.sin(a) * 120, Math.cos(a + 0.09) * l * 0.62, Math.sin(a + 0.09) * l * 0.55, Math.cos(a) * l, Math.sin(a) * l * 0.85], '#cfe2ff', 5 - (i % 3));
    }
  }
  poly(c, RIM, '#e8f1ff', 4);
  poly(c, HOLE, '#0b1445', 4);
  for (let i = 0; i < 26; i++) disc(c, (chance(i, 3) - 0.5) * 210, (chance(i, 6) - 0.5) * 180, 1.5 + chance(i, 2) * 2.4, i % 4 ? '#9fc0ff' : '#ffe27a');
}
export function drawShard(c, i) {
  poly(c, [-16, -10, 14, -16, 18, 10, -8, 16], i % 2 ? '#7fa8ff' : '#dbe8ff', 3);
}
/** A message that something went wrong, from its corner. */
export function drawOops(c, w = 140, h = 70) {
  rect(c, 0, 0, w, h, '#f4f6fb', 3, INK, 6);
  rect(c, 0, 0, w, 20, '#ff6b6b', 3, INK, 6);
  disc(c, w - 14, 10, 5, '#ffffff', 1.6);
  disc(c, 26, h / 2 + 10, 13, '#ff6b6b', 2.6);
  line(c, [21, h / 2 + 5, 31, h / 2 + 15], '#ffffff', 3.4);
  line(c, [31, h / 2 + 5, 21, h / 2 + 15], '#ffffff', 3.4);
  line(c, [50, h / 2 + 3, w - 14, h / 2 + 3], '#a9b4cc', 4);
  line(c, [50, h / 2 + 15, w - 34, h / 2 + 15], '#a9b4cc', 4);
}
/** A heap of them. */
export const OOPS_HEAPS = Object.freeze([
  [-860, [[-90, -70, -0.05], [30, -66, 0.09], [-40, -134, 0.03]]], [830, [[-110, -66, -0.08], [10, -72, 0.05], [-50, -138, -0.04]]],
  [-330, [[-60, -58, 0.12]]], [360, [[-60, -58, -0.13]]]
]);
export function drawWarning(c) {
  poly(c, [0, -120, 66, -4, -66, -4], '#ffd23e', 4);
  rect(c, -6, -82, 12, 42, INK, 0, INK, 4);
  disc(c, 0, -24, 7, INK);
}
export function drawPlug(c) {
  shape(c, 'M202 22 Q162 -38 102 -8 T2 2', null, 13, INK);
  shape(c, 'M202 22 Q162 -38 102 -8 T2 2', null, 7, '#e9edf7');
  rect(c, -46, -20, 42, 40, '#ff9d2e', 3.5, INK, 6);
  for (const y of [-13, 7]) rect(c, -64, y, 18, 7, '#c9d3e0', 2.4);
}

// --- 6 Recycle Bin ----------------------------------------------------------------------------
/** A crumpled sheet around (0, 0). */
export function drawCrumple(c, r, color = '#fbfaf4', q = 0) {
  const p = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const l = r * (0.86 + chance(i, 3 + q) * 0.28);
    p.push(Math.cos(a) * l, Math.sin(a) * l);
  }
  poly(c, p, color, 2.6);
  line(c, [-r * 0.5, -r * 0.1, -r * 0.05, -r * 0.45, r * 0.3, 0, r * 0.62, -r * 0.2], '#b9c0cc', 2.4);
  line(c, [-r * 0.3, r * 0.4, 0, r * 0.1, r * 0.35, r * 0.5], '#b9c0cc', 2.4);
}
export function drawTornSheet(c) {
  rect(c, -46, -118, 92, 118, '#fffaf0', 3);
  at(c, -2, -18, () => drawRunner(c, 1, '#8b93a8', 5));
  poly(c, [46, -118, 20, -118, 46, -90], '#cfd6e4', 2.6);
}
export function drawPencilStub(c) {
  rect(c, -84, -12, 130, 24, '#ffb02e', 3.4);
  poly(c, [46, -12, 70, -4, 58, 0, 70, 6, 46, 12], '#ffe6b8', 3);
  rect(c, -108, -12, 24, 24, '#ff8fa3', 3.4, INK, 5);
}
export function drawAppleCore(c) {
  shape(c, 'M-20 -22 Q-30 0 -20 22 Q0 12 20 22 Q30 0 20 -22 Q0 -12 -20 -22Z', '#fdf6e2', 3);
  shape(c, 'M-20 -22 Q-34 -40 0 -34 Q34 -40 20 -22 Q0 -12 -20 -22Z', '#e2574c', 3);
  shape(c, 'M-20 22 Q-34 36 0 32 Q34 36 20 22 Q0 12 -20 22Z', '#e2574c', 3);
  line(c, [2, -36, 8, -50], INK, 4);
}
export function drawOldDisc(c) {
  disc(c, 0, 0, 44, '#c9d6f2', 3.4);
  disc(c, 0, 0, 32, null, 3, '#e6a6d8');
  disc(c, 0, 0, 13, '#94cfb6', 3);
}
export function drawFloppy(c) {
  rect(c, -36, -34, 72, 72, '#4d6bb0', 3.4, INK, 4);
  rect(c, -20, -34, 40, 24, '#c9d3e0', 2.6);
  rect(c, -24, 4, 48, 34, '#fffaf0', 2.6);
}

// --- 7 Lava Core ------------------------------------------------------------------------------
/** The chip the forge was built around, 250 square, its middle at (0, 0). */
export function drawChip(c, beat = 0.5) {
  for (let i = -3; i <= 3; i++) {
    for (const d of [-1, 1]) {
      rect(c, i * 28 - 6, d > 0 ? 100 : -124, 12, 26, '#f2cc5c', 2.6);
      rect(c, d > 0 ? 100 : -124, i * 28 - 6, 26, 12, '#f2cc5c', 2.6);
    }
  }
  rect(c, -104, -104, 208, 208, '#3d4a63', 4.4, INK, 14);
  rect(c, -82, -82, 164, 164, '#55678a', 3, INK, 9);
  disc(c, 0, 0, 58, '#7a2418', 4);
  disc(c, 0, 0, 46 + beat * 5, '#ff8a22');
  disc(c, 0, 0, 28 + beat * 5, '#ffd24a');
  for (const x of [-66, 66]) for (const y of [-66, 66]) disc(c, x, y, 7, '#c9d3e0', 2.6);
}
/** Lava running down the wall, 104 wide and 640 high. */
export function drawLavaFall(c, t = 0) {
  rect(c, -38, -604, 76, 604, '#ff7a22');
  for (let i = 0; i < 6; i++) rect(c, -30 + (i % 3) * 22, -604 + ((t * 90 + i * 104) % 560), 12, 54, '#ffc23e', 0, INK, 6);
  for (const d of [-1, 1]) line(c, [d * 38, -600, d * 38, 0], INK, 3.4);
  rect(c, -52, -640, 104, 40, '#8a94a8', 3.6, INK, 6);
}
export function drawAnvil(c) {
  poly(c, [-66, -58, 72, -58, 96, -84, -40, -84, -66, -74], '#7b86a0', 4);
  poly(c, [-30, -58, 34, -58, 24, -22, -20, -22], '#5c6680', 4);
  poly(c, [-52, 0, 56, 0, 44, -24, -40, -24], '#7b86a0', 4);
  at(c, 34, -100, () => {
    rect(c, -7, -66, 14, 72, '#a8733f', 3);
    rect(c, -32, -88, 64, 34, '#c9d3e0', 3.6, INK, 4);
  }, 1, 0.5);
}
export function drawGauges(c, t = 0, heat = 0.6) {
  rect(c, -70, -92, 140, 92, '#7b86a0', 4, INK, 8);
  for (let i = 0; i < 3; i++) {
    disc(c, -40 + i * 40, -58, 16, '#fffaf0', 3);
    at(c, -40 + i * 40, -58, () => line(c, [0, 0, 0, -11], '#d9433e', 3), 1, Math.sin(t * 1.4 + i) * 0.9);
  }
  rect(c, -56, -30, 112, 16, '#431624', 3);
  rect(c, -54, -28, 108 * heat, 12, '#ff8a22');
}

// --- 8 Terminal -------------------------------------------------------------------------------
/** A reel of tape, 92 across, around (0, 0). */
export function drawReel(c, turn = 0) {
  disc(c, 0, 0, 46, '#e9efe2', 4);
  disc(c, 0, 0, 34, '#7a5a3e', 3);
  disc(c, 0, 0, 16, '#e9efe2', 3);
  for (let i = 0; i < 3; i++) at(c, 0, 0, () => rect(c, -4, -44, 8, 24, '#e9efe2', 2.6), 1, turn + (i / 3) * TAU);
}
const LAMPS = Object.freeze(['#ffd23e', '#ff7a5c', '#8dffb5']);
const DARK_GREEN = '#1d5546';
/** One cabinet of the old machine, 314 x 560, from its foot in the middle. Three kinds. */
export function drawCabinetPanel(c, kind) {
  const line2 = DARK_GREEN;
  rect(c, -157, -560, 314, 560, kind === 1 ? '#3f9079' : '#388670', 3.4, line2, 6);
  if (kind === 0) rect(c, -131, -500, 262, 190, '#245f50', 3, line2, 8);
  else {
    rect(c, -131, -500, 262, 110, '#123b31', 3, line2, 8);
    for (let n = 0; n < 3; n++) line(c, [-111, -476 + n * 30, -85 + chance(n + kind * 3, 4) * 190, -476 + n * 30], '#7ef0b8', 6);
  }
  if (kind === 2) {
    rect(c, -111, -170, 222, 34, '#fff3cf', 3, line2);
    for (let n = 0; n < 11; n++) if (chance(n, 9) > 0.35) rect(c, -99 + n * 19, -162, 8, 17, '#2f7a66');
    return;
  }
  for (let n = 0; n < 5; n++) {
    rect(c, -105 + n * 44, -176, 24, 44, '#245f50', 2.6, line2, 4);
    rect(c, -99 + n * 44, -173 + ((n + kind) & 1) * 22, 12, 16, '#e9efe2', 0, INK, 3);
  }
}
/** Its twelve lamps; which ones are lit changes with t. */
export function drawCabinetLamps(c, i, t) {
  for (let n = 0; n < 12; n++) {
    const on = (Math.floor(t * 1.6) + n * 5 + ((i * 3) % 7) + 7) % 7 < 3;
    disc(c, -109 + (n % 6) * 44, -262 + Math.floor(n / 6) * 40, 10, on ? LAMPS[n % 3] : DARK_GREEN, 2.6, DARK_GREEN);
  }
}
/** The big screen the prompt lives in, 452 wide; it stands on (0, 0). */
export function drawBigScreen(c) {
  poly(c, [-60, -118, 60, -118, 86, 0, -86, 0], '#d9cfae', 4);
  rect(c, -226, -398, 452, 290, '#efe6c6', 4.6, INK, 34);
  rect(c, -196, -372, 392, 226, '#0f3a2f', 4, INK, 26);
  shine(c, 0, -258, 190, '#38c98a', 0.35);
  for (let y = -356; y < -152; y += 12) line(c, [-184, y, 184, y], 'rgba(126, 240, 184, 0.09)', 2);
  disc(c, 192, -127, 7, '#ff7a5c', 2.6);
  word(c, 'WHO ARE YOU?', -96, -126, comic(12), '#8a7c50');
}

// --- 9 ViraBot Nexus --------------------------------------------------------------------------
/** A small one in a jar, w x h. */
export function drawJar(c, w, h, color, t = 0, i = 0) {
  rect(c, -w / 2, -h, w, h, 'rgba(255, 220, 240, 0.35)', 3.4, INK, 12);
  rect(c, -w / 2 + 4, -h * 0.76, w - 8, h * 0.76 - 4, color, 0, INK, 9);
  rect(c, -w / 2 - 5, -h - 9, w + 10, 15, '#8a94a8', 3, INK, 4);
  const look = Math.sin(t * 0.7 + i) * w * 0.07;
  at(c, 0, -h * 0.4 + Math.sin(t * 1.3 + i) * 5, () => {
    for (const d of [-1, 1]) for (const q of [-0.5, 0.1, 0.7]) line(c, [d * w * 0.16, 0, d * w * 0.33, q * w * 0.3], INK, 3);
    disc(c, 0, 0, w * 0.21, '#fff6fb', 3);
    disc(c, look, 1, w * 0.105, '#d6336c');
    disc(c, look, 1, w * 0.045, INK);
  });
  rect(c, -w / 2 + 8, -h + 12, 6, h * 0.5, 'rgba(255, 255, 255, 0.7)', 0, INK, 3);
}
/** The mother of them, 184 across without her legs. */
export function drawMother(c, t = 0, legs = true) {
  if (legs) {
    for (let i = 0; i < 8; i++) {
      const d = i < 4 ? -1 : 1;
      const q = i % 4;
      const s = Math.sin(t * 1.6 + i) * 6;
      const leg = [d * 70, -30 + q * 22, d * (140 + q * 6), -90 + q * 52 + s, d * (182 - q * 10), -20 + q * 48];
      line(c, leg, INK, 11);
      line(c, leg, '#e05a92', 5);
    }
  }
  const look = Math.sin(t * 0.6) * 16;
  disc(c, 0, 0, 92, '#7a2a56', 5);
  disc(c, 0, 0, 72, '#fff6fb', 4);
  disc(c, look, 4, 40, '#e0407a', 4);
  disc(c, look, 4, 19, INK);
  disc(c, look - 12, -10, 9, '#ffffff');
  shape(c, 'M-84 -36 Q0 -104 84 -36 Q0 -66 -84 -36Z', '#a13a70', 4);
}
export function drawMicroscope(c) {
  rect(c, -62, -16, 124, 16, '#3d4a63', 3.4, INK, 5);
  shape(c, 'M30 -16 Q78 -100 8 -146', null, 17, INK);
  shape(c, 'M30 -16 Q78 -100 8 -146', null, 10, '#8a94a8');
  rect(c, -38, -62, 74, 11, '#c9d3e0', 3);
  at(c, -8, -132, () => {
    rect(c, -13, -44, 26, 80, '#5c6b86', 3.4, INK, 5);
    rect(c, -9, 36, 18, 18, '#f2cc5c', 3);
    rect(c, -17, -58, 34, 15, '#3d4a63', 3, INK, 4);
  }, 1, -0.3);
}
export function drawFlasks(c, t = 0) {
  rect(c, -64, -10, 128, 10, '#8a94a8', 3);
  [['#8fe0c4', -40, 66], ['#f58ab8', 0, 92], ['#ffd76a', 40, 58]].forEach(([color, x, h], i) => {
    poly(c, [x - 13, -h * 0.38, x + 13, -h * 0.38, x + 21, -14, x - 21, -14], color);
    poly(c, [x - 8, -h, x + 8, -h, x + 8, -h * 0.55, x + 24, -12, x - 24, -12, x - 8, -h * 0.55], 'rgba(255, 255, 255, 0.4)', 3);
    const b = (t * 0.6 + i * 0.4) % 1;
    disc(c, x, -h - b * 40, 4 + b * 5, null, 2.4, color);
  });
}

// --- The fronts of the platforms ------------------------------------------------------------------
const BARS = Object.freeze(['#ff8a5c', '#5fc48a', '#ffc62e', '#6aa7ff', '#e67fb0']);
/** theme -> draw(c, x, y, w, h, p): x, y is the upper left corner, p the platform. */
export const FACES_A = Object.freeze({
  desktop(c, x, y, w, h, p) {
    if (p.axis) ropes(c, x, y, w);
    plank(c, x, y, w, h + 6, '#fdfdff', null, 6);
    rect(c, x + 1.6, y + 1.6, w - 3.2, 11, BARS[p.axis ? 1 : Math.abs(Math.round(p.x / 170)) % 5], 0, INK, 5);
    line(c, [x + 2, y + 13, x + w - 2, y + 13], INK, 2);
    for (let i = 0; i < 3; i++) disc(c, x + w - 12 - i * 11, y + 7, 3, '#ffffff', 1.4);
    line(c, [x + 10, y + 20, x + w * 0.55, y + 20], '#c4cde0', 3);
  },
  animate(c, x, y, w, h, p) {
    if (p.axis) ropes(c, x, y, w);
    plank(c, x, y, w, h + 8, '#34324c', null, 4);
    for (let q = x + 8; q < x + w - 12; q += 18) for (const dy of [3.5, h]) rect(c, q, y + dy, 9, 5, '#fff6dc', 0, INK, 1.5);
    for (let q = x + 6; q < x + w - 30; q += 40) rect(c, q, y + 11, 34, h - 13, '#ffb45c', 0, INK, 2);
  },
  downloads(c, x, y, w, h) {
    ropes(c, x, y, w);
    plank(c, x, y, w, 12, '#e8b878', '#ffe2b0', 3);
    for (const k of [0.08, 0.46, 0.84]) rect(c, x + w * k, y + 12, w * 0.09, h - 8, '#c08a4c', 2.6);
    rect(c, x + 4, y + h - 1, w - 8, 8, '#d9a566', 2.6, INK, 2);
  },
  firewall(c, x, y, w, h) {
    ropes(c, x, y, w, '#4a3a48');
    plank(c, x, y, w, h + 4, '#3a4256', null, 3);
    c.save();
    c.beginPath();
    c.rect(x + 2, y + 2, w - 4, 9);
    c.clip();
    for (let q = x - 10; q < x + w; q += 26) poly(c, [q, y + 11, q + 10, y + 1, q + 23, y + 1, q + 13, y + 11], '#ffd23e');
    c.restore();
    for (let q = x + 14; q < x + w - 6; q += 30) disc(c, q, y + h - 3, 3, '#9aa6bd', 1.4);
  },
  bsod(c, x, y, w, h, p) {
    if (p.axis) ropes(c, x, y, w, 'rgba(214, 230, 255, 0.6)');
    plank(c, x, y, w, h + 6, '#f4f6fb', null, 5);
    rect(c, x + 1.6, y + 1.6, w - 3.2, 10, '#ff6b6b', 0, INK, 4);
    line(c, [x + 2, y + 12, x + w - 2, y + 12], INK, 2);
    line(c, [x + w * 0.62, y + 12, x + w * 0.66, y + 19, x + w * 0.63, y + h + 5], INK, 2.2);
    line(c, [x + 12, y + 20, x + w * 0.45, y + 20], '#a9b4cc', 3.4);
    disc(c, x + w - 11, y + 7, 3.2, '#ffffff', 1.4);
  },
  recycle(c, x, y, w, h, p) {
    if (p.axis) ropes(c, x, y, w, 'rgba(40, 80, 66, 0.55)');
    poly(c, [x + 12, y + 1, x + 22, y - 9, x + 66, y - 9, x + 76, y + 1], '#f0a94a', 3);
    plank(c, x, y, w, h + 2, '#f0a94a', '#ffd48a', 4);
    for (let q = x + 10; q < x + w - 8; q += 16) line(c, [q, y + h - 4, q + 6, y + h - 9], '#b97a2c', 2.4);
  },
  lava_core(c, x, y, w, h) {
    ropes(c, x, y, w, '#a9b0c0');
    poly(c, [x, y, x + w, y, x + w - 9, y + h + 4, x + w * 0.6, y + h - 3, x + w * 0.3, y + h + 6, x + 8, y + h - 1], '#a493aa', 3.4);
    rect(c, x + 4, y + 2, w - 8, 6, '#eadff0', 0, INK, 3);
    line(c, [x + w * 0.2, y + h, x + w * 0.3, y + 11, x + w * 0.42, y + h - 5], '#ff8a22', 3);
  },
  terminal(c, x, y, w, h, p) {
    ropes(c, x, y, w, '#1d3f36');
    plank(c, x, y, w, h + 10, '#c9bd93', null, 8);
    rect(c, x + 6, y + 1.8, w - 12, h, '#fbf5dd', 0, INK, 7);
    word(c, p.x < -10 ? 'SHIFT' : p.x > 10 ? 'ENTER' : 'SPACE', x + w / 2, y + h * 0.55 + 1, plain(12), '#6d7363');
  },
  virabot(c, x, y, w, h) {
    ropes(c, x, y, w, '#5a2f58');
    for (let q = x + 22, i = 0; q < x + w - 14; q += 30, i++) {
      rect(c, q - 6, y + 11, 12, h + 2 + (i % 3) * 5, 'rgba(255, 255, 255, 0.75)', 2.4, INK, 6);
      rect(c, q - 4.4, y + 20, 8.8, h - 9 + (i % 3) * 5, ['#8fe0c4', '#f58ab8', '#ffd76a'][i % 3], 0, INK, 4);
    }
    plank(c, x, y, w, 13, '#fdfdff', '#ffffff', 4);
    rect(c, x + 2, y + 9, w - 4, 4, '#d6336c');
  }
});
