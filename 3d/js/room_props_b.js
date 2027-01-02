// The things that stand in the rooms of stages 11 to 17, and the fronts of their platforms.
// See room_props_a.js, which has the first nine and the helpers.
import { INK, at, chance, disc, line, poly, rect, shape, word } from './pen.js?v=1.1';
import { drawPaperCloud, drawPlatformFace } from './place_props.js?v=1.3';
import { FACES_A, TAU, TOP, comic, plain, plank, ropes } from './room_props_a.js?v=1.1';
import { FACES_C } from './room_props_c.js?v=1.2';
import { FACES_D } from './room_props_d.js?v=1.2';

// --- 11 Command Realm -------------------------------------------------------------------------
/** A window of the hall, 184 wide; its sill is at -124. */
export function drawHallWindow(c, light) {
  rect(c, -92, -420, 184, 296, '#3a2466', 4, INK, 4);
  shape(c, 'M-92 -418 Q0 -520 92 -418Z', '#3a2466', 4);
  shape(c, 'M-72 -128 V-402 Q0 -478 72 -402 V-128Z', light, 3);
  line(c, [0, -446, 0, -128], '#3a2466', 9);
  line(c, [-72, -290, 72, -290], '#3a2466', 9);
}
export function drawPillar(c) {
  rect(c, -30, -560, 60, 560, '#f0d9b0', 4);
  for (const q of [-14, 0, 14]) line(c, [q, -540, q, -30], '#d2b47f', 4);
  rect(c, -44, -582, 88, 28, '#e0a52e', 4, INK, 5);
  rect(c, -44, -26, 88, 26, '#e0a52e', 4, INK, 5);
}
/** The curtain on the right of the throne; mirror it for the other. */
export function drawCurtain(c) {
  shape(c, 'M-70 -640 H92 Q104 -360 40 -210 Q66 -120 60 0 H-4 Q24 -160 -12 -230 Q-58 -420 -70 -640Z', '#c2364a', 4);
  for (const q of [0, 34, 66]) shape(c, `M${q} -636 Q${q + 10} -380 ${q * 0.4} -230`, null, 3.4, '#8f2036');
  rect(c, -26, -238, 72, 17, '#ffc62e', 3.4, INK, 7);
}
/** The cross the strings hang from, and the hand that will not let go. */
export function drawPuppetCross(c, strings = 330) {
  if (strings) for (const q of [-110, -40, 40, 110]) line(c, [q, 10, q * 0.55, strings], '#fff3d6', 2.6);
  rect(c, -128, -10, 256, 20, '#a8733f', 4, INK, 7);
  rect(c, -10, -72, 20, 130, '#a8733f', 4, INK, 7);
  shape(c, 'M-46 -88 Q-60 -30 -42 -12 Q-30 -30 -22 -12 Q-10 -34 0 -12 Q12 -34 22 -12 Q34 -30 44 -14 Q60 -40 46 -88Z', '#2b2140', 4);
}
export function drawThrone(c, steps = true) {
  if (steps) {
    poly(c, [-170, 0, -146, -26, 146, -26, 170, 0], '#e0a52e', 4);
    poly(c, [-138, -26, -120, -50, 120, -50, 138, -26], '#ffd76a', 4);
  }
  rect(c, -74, -250, 148, 200, '#e0a52e', 4.4, INK, 12);
  rect(c, -56, -232, 112, 122, '#c2364a', 3.4, INK, 9);
  for (const [x, y] of [[-28, -200], [28, -200], [0, -170], [-28, -140], [28, -140]]) disc(c, x, y, 4.6, '#ffd76a', 2);
  rect(c, -86, -110, 172, 62, '#c2364a', 4, INK, 10);
  for (const d of [-1, 1]) {
    rect(c, d * 86 - 14, -136, 28, 90, '#ffd76a', 4, INK, 8);
    disc(c, d * 74, -262, 15, '#ffd76a', 4);
  }
  poly(c, [-52, -250, -60, -310, -26, -280, 0, -326, 26, -280, 60, -310, 52, -250], '#ffd23e', 4.4);
  for (const [x, color] of [[-28, '#5fc4ff'], [0, '#ff6b8a'], [28, '#7ed957']]) disc(c, x, -264, 6.4, color, 2.6);
}
/** A banner, 68 x 120, hanging from its top. The king is stuck on repeat. */
export function drawLoopBanner(c, sign) {
  poly(c, [-34, 0, 34, 0, 34, 116, 0, 92, -34, 116], '#ffc62e', 3.6);
  word(c, sign, 0, 50, comic(38), '#432c78');
}

// --- 12 Glitch Browser ------------------------------------------------------------------------
const tabPath = (w, h) => {
  const e = w / 2;
  return `M${-e - 16} 0 V${46 - h} H${-e - 16} Q${-e} ${46 - h} ${-e} ${24 - h} Q${-e} ${-h} ${26 - e} ${-h} H${e - 26} Q${e} ${-h} ${e} ${24 - h} Q${e} ${46 - h} ${e + 16} ${46 - h} V0Z`;
};
/** A house in the shape of a tab, printed a little out of register. */
export function drawTabHouse(c, w, h, wall, dark, sign, on = false) {
  const path = tabPath(w, h);
  at(c, 7, 0, () => shape(c, path, '#49e0f0'));
  at(c, -7, 0, () => shape(c, path, '#ff5aa8'));
  shape(c, path, wall, 3.6);
  const e = w / 2;
  disc(c, 28 - e, 22 - h, 8, dark, 2.4);
  line(c, [46 - e, 22 - h, e - 50, 22 - h], dark, 6);
  line(c, [e - 32, 16 - h, e - 20, 28 - h], INK, 3);
  line(c, [e - 20, 16 - h, e - 32, 28 - h], INK, 3);
  for (let y = 76 - h; y < -150; y += 60) for (let x = 18 - e; x < e - 24; x += 52) rect(c, x, y, 34, 36, chance(x + y, w) > 0.45 ? '#fff0a8' : dark, 2.6, INK, 4);
  rect(c, -28, -92, 56, 92, on ? '#fff0a8' : '#3a2a5e', 3.4, INK, 5);
  disc(c, 18, -46, 4, INK);
  rect(c, 10 - e, -136, w - 20, 26, '#2a1d4e', 3, INK, 5);
  word(c, sign, 0, -122, comic(14), on ? '#ffe27a' : '#ff9dc6');
}
export function drawGlobeLamp(c) {
  line(c, [0, 0, 0, -190], INK, 12);
  line(c, [0, 0, 0, -190], '#6f5fae', 6);
  disc(c, 0, -212, 21, '#fff6cf', 3.6);
  rect(c, -14, -8, 28, 8, '#6f5fae', 3);
}

// --- 13 Cloud Cache ---------------------------------------------------------------------------
/** A cloud on a flat foot, w x h. */
export function drawPuff(c, w, h, fill, edge = INK, width = 3.4) {
  c.beginPath();
  c.moveTo(-w / 2, 0);
  c.bezierCurveTo(-w * 0.64, -h * 0.5, -w * 0.4, -h * 0.86, -w * 0.24, -h * 0.68);
  c.bezierCurveTo(-w * 0.16, -h * 1.18, w * 0.16, -h * 1.18, w * 0.2, -h * 0.76);
  c.bezierCurveTo(w * 0.42, -h * 0.94, w * 0.64, -h * 0.46, w / 2, 0);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (!width) return;
  c.lineWidth = width;
  c.strokeStyle = edge;
  c.stroke();
}
const SLATE = '#5a67a8';
/** A filing cabinet under its own cloud. Drawer `out` stands open. */
export function drawCloudCabinet(c, rows, out, shadow = false, w = 150) {
  const h = rows * 62;
  if (shadow) disc(c, 14, 4, w * 0.62, 'rgba(60, 60, 130, 0.35)', 0, INK, 13);
  at(c, 0, 12 - h, () => drawPuff(c, w * 1.24, 84, '#ffffff', '#7f8fc9', 3));
  rect(c, -w / 2, -h, w, h, '#c3d0f7', 3.4, SLATE, 8);
  for (let i = 0; i < rows; i++) {
    const y = i * 62 - h;
    const o = i === out ? 16 : 0;
    rect(c, 9 - w / 2 - o / 2, y + 9, w - 18 + o, 48, o ? '#ffffff' : 'rgba(255, 255, 255, 0.55)', 3, SLATE, 6);
    rect(c, -22, y + 18, 44, 14, '#fff3cf', 2.2, SLATE);
    rect(c, -14, y + 40, 28, 7, SLATE, 0, INK, 3);
    if (o) [-30, 0, 28].forEach((q, k) => rect(c, q - 14, y - 8, 30, 20, ['#ffd0dc', '#d3ecff', '#fff0b0'][k], 2.4, SLATE));
  }
}
/** A balloon with its basket, 110 x 180, around the middle of its mouth. */
export function drawBalloon(c, color, turn = 0) {
  shape(c, 'M-52 0 Q-58 -76 0 -80 Q58 -76 52 0 Q30 42 14 50 H-14 Q-30 42 -52 0Z', color, 3.6);
  shape(c, 'M-20 48 Q-32 -40 0 -78 Q32 -40 20 48Z', 'rgba(255, 255, 255, 0.55)', 2.6);
  for (const d of [-1, 1]) line(c, [d * 14, 50, d * 13, 74], INK, 2.4);
  rect(c, -19, 74, 38, 26, '#c98f55', 3.2, INK, 4);
  at(c, 0, 87, () => word(c, '⟳', 0, 0, plain(19), '#fff6dc'), 1, turn);
}
export function drawBackupLadder(c) {
  for (const d of [-1, 1]) line(c, [d * 40, 0, d * 28, -470], '#a8733f', 8);
  for (let y = -30; y > -460; y -= 36) line(c, [-39 - y * 0.024, y, 39 + y * 0.024, y], '#c98f55', 7);
  at(c, 0, -440, () => drawPuff(c, 260, 96, '#ffffff', '#7f8fc9'));
  rect(c, -62, -494, 124, 34, SLATE, 3, INK, 6);
  word(c, 'BACKUPS', 0, -476, comic(15), '#fff6dc');
}

// --- 14 Root Gateway --------------------------------------------------------------------------
/** A root along an SVG path. */
export function drawRoot(c, path, width, color = '#b98455') {
  shape(c, path, null, width + 7, INK);
  shape(c, path, null, width, color);
  shape(c, path, null, width * 0.28, '#d6a674');
}
/** The gate the roots grew around, 352 wide and 372 high. */
export function drawRootGate(c, glow = 0.85) {
  shape(c, 'M-176 0 V-210 Q-176 -372 0 -372 Q176 -372 176 -210 V0Z', '#a9a390', 5);
  shape(c, 'M-136 0 V-206 Q-136 -332 0 -332 Q136 -332 136 -206 V0Z', '#2f4a3a', 5);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    line(c, [Math.cos(a) * 137, -206 + Math.sin(a) * 128, Math.cos(a) * 176, -206 + Math.sin(a) * 166], INK, 3);
  }
  line(c, [0, -330, 0, 0], INK, 4);
  for (const y of [-250, -60]) line(c, [-134, y, 134, y], '#7a8f6a', 11);
  disc(c, 0, -170, 66, '#16281f', 5);
  const was = c.globalAlpha;
  c.globalAlpha = was * glow;
  word(c, '#', 0, -167, comic(86), '#a6ff8c');
  c.globalAlpha = was;
}
export const GATE_ROOTS = Object.freeze([['M-250 0 Q-214 -210 -150 -270 C-90 -330 -40 -390 60 -386 C160 -380 236 -330 214 0', 22], ['M288 0 Q270 -120 176 -160', 18], ['M-196 0 Q-206 -80 -150 -120', 16]]);
export function drawMushroom(c, cap) {
  shape(c, 'M-9 0 Q-5 -30 -8 -50 H8 Q5 -30 9 0Z', '#fff3dc', 3);
  shape(c, 'M-40 -46 Q-34 -92 0 -92 Q34 -92 40 -46 Q0 -36 -40 -46Z', cap, 3.6);
  for (const [x, y, r] of [[-16, -66, 6], [10, -74, 7], [22, -56, 4]]) disc(c, x, y, r, '#fff6dc');
}
/** A lantern on a string, its light at (0, 0). */
export function drawLantern(c) {
  line(c, [0, -76, 0, -32], INK, 3);
  rect(c, -15, -32, 30, 46, '#fff0a8', 3.4, INK, 7);
  rect(c, -19, -38, 38, 9, '#8a5a34', 3, INK, 3);
  rect(c, -19, 11, 38, 9, '#8a5a34', 3, INK, 3);
}
/** Things that sank this deep: a floppy, a key, a bone. */
export function drawFossil(c, kind) {
  if (kind === 0) {
    rect(c, -26, -26, 52, 52, '#8d95a8', 3, '#3d2a20', 4);
    rect(c, -14, -26, 28, 18, '#c9d3e0');
    rect(c, -17, 4, 34, 22, '#d9cfae');
  } else if (kind === 1) {
    disc(c, -16, 0, 11, null, 7, '#d6b45e');
    line(c, [-6, 0, 28, 0, 28, 11], '#d6b45e', 7);
    line(c, [18, 0, 18, 10], '#d6b45e', 6);
  } else {
    for (const x of [-24, 24]) for (const y of [-6, 6]) disc(c, x, y, 8, '#efe6cf');
    line(c, [-22, 0, 22, 0], '#efe6cf', 11);
  }
}

// --- 15 Film Set ------------------------------------------------------------------------------
/** A paper world, 660 x 390, on a wooden stand. */
export function drawBackdrop(c, legs = true) {
  if (legs) {
    for (const d of [-1, 1]) {
      line(c, [d * 290, 0, d * 236, -150], '#a8733f', 11);
      line(c, [d * 220, 0, d * 220, -150], '#a8733f', 11);
    }
  }
  rect(c, -330, -480, 660, 388, '#fff3d6', 5, INK, 4);
  rect(c, -314, -464, 628, 356, '#8fd3f5');
  c.save();
  c.beginPath();
  c.rect(-314, -464, 628, 356);
  c.clip();
  disc(c, 170, -380, 46, '#ffd23e', 3);
  poly(c, [-230, -108, -96, -350, -40, -326, 16, -354, 150, -108], '#9a6a8c', 4);
  poly(c, [-96, -350, -40, -326, 16, -354, 34, -322, 4, -300, -24, -318, -60, -288, -112, -320], '#ff8a4c', 3);
  disc(c, -230, -80, 150, '#7fc95f', 3, INK, 76);
  disc(c, 210, -76, 170, '#94d873', 3, INK, 70);
  for (const [x, y, s] of [[-210, -410, 0.6], [40, -420, 0.45]]) at(c, x, y, () => drawPaperCloud(c, '#d6eefa', '#ffffff'), s);
  c.restore();
  rect(c, -314, -464, 628, 356, null, 4);
  shape(c, 'M-330 -480 L-262 -480 L-330 -412Z', '#e2c99a', 3);
  word(c, 'SCENE 15', 238, -120, comic(17), '#3d5a34');
}
/** A lamp on the rail and its beam, pointing down from (0, 0). */
export function drawSpotlight(c, light, beam = true) {
  if (beam) {
    const was = c.globalAlpha;
    c.globalAlpha = was * 0.2;
    poly(c, [-26, 40, 26, 40, 150, 620, -150, 620], light);
    c.globalAlpha = was;
  }
  line(c, [0, -8, 0, 10], INK, 8);
  for (const d of [-1, 1]) poly(c, [d * 36, 50, d * 58, 76, d * 50, 82, d * 32, 61], '#55627a', 3);
  rect(c, -30, 6, 60, 46, '#2f3b4e', 4, INK, 8);
  rect(c, -36, 48, 72, 13, light, 3.6, INK, 3);
}
/** The camera on its tripod; its reels turn. */
export function drawCamera(c, turn = 0, light = true) {
  for (const q of [-52, 0, 52]) {
    line(c, [0, -130, q, 0], INK, 11);
    line(c, [0, -130, q, 0], '#8a94a8', 5);
  }
  rect(c, -62, -196, 118, 66, '#2f3b4e', 4, INK, 9);
  rect(c, 56, -182, 34, 38, '#55627a', 3.6, INK, 4);
  rect(c, 88, -190, 13, 54, '#2f3b4e', 3.4, INK, 3);
  [-34, 26].forEach((q, n) => at(c, q, -222, () => {
    disc(c, 0, 0, 29, '#55627a', 3.8);
    for (let i = 0; i < 3; i++) disc(c, Math.sin(turn + n + (i / 3) * TAU) * 14, -Math.cos(turn + n + (i / 3) * TAU) * 14, 6, '#2f3b4e');
  }));
  disc(c, -44, -164, 6, light ? '#ff5a5f' : '#7a2a30', 2.4);
}
export function drawDirectorsChair(c) {
  for (const d of [-1, 1]) line(c, [d * 48, 0, -d * 44, -78], '#a8733f', 9);
  rect(c, -54, -88, 108, 14, '#d9433e', 3.6, INK, 4);
  for (const x of [-50, 50]) line(c, [x, -80, x, -176], '#a8733f', 9);
  rect(c, -58, -178, 116, 44, '#d9433e', 3.6, INK, 5);
  word(c, 'KABOOM', 0, -155, comic(18), '#fff6dc');
}
/** A clapperboard, 100 wide; `open` lifts its arm. */
export function drawClapper(c, open = 0) {
  rect(c, -48, -76, 96, 66, '#2b2f42', 4, INK, 5);
  at(c, -48, -80, () => {
    rect(c, 0, -20, 98, 19, '#fdfdff', 3.6, INK, 3);
    for (let i = 0; i < 4; i++) poly(c, [6 + i * 24, -20, 18 + i * 24, -20, 10 + i * 24, -1, -2 + i * 24, -1], INK);
  }, 1, -0.24 - open);
  word(c, 'TAKE 99', 0, -54, comic(15), '#fff6dc');
  line(c, [-34, -30, 34, -30], '#8f98c4', 4);
}

// --- 16 Cat Archive ---------------------------------------------------------------------------
/** The window at night, 444 x 330 around (0, 0), and who watches from it. */
export function drawCatWindow(c, t = 0, blink = false) {
  rect(c, -204, -156, 408, 300, '#8a5a34', 5, INK, 6);
  rect(c, -184, -136, 368, 260, '#2f4a86', 4);
  c.save();
  c.beginPath();
  c.rect(-184, -136, 368, 260);
  c.clip();
  disc(c, 104, -66, 40, '#fff3c4');
  for (let i = 0; i < 16; i++) disc(c, -180 + chance(i, 2) * 360, -130 + chance(i, 7) * 140, 2.2, '#fff6dc');
  disc(c, -40, 190, 260, '#1f3566', 0, INK, 110);
  poly(c, [-150, 130, -156, -26, -132, -84, -96, -36, -40, -36, -4, -84, 20, -26, 14, 130], '#ef8a3a', 5);
  for (const x of [-108, -30]) {
    disc(c, x, 14, 23, '#fff3a8', 4, INK, blink ? 3 : 19);
    if (!blink) disc(c, x + Math.sin(t * 0.5) * 6, 14, 5, INK, 0, INK, 15);
  }
  poly(c, [-78, 44, -58, 44, -68, 56], '#ff9db4', 3);
  shape(c, 'M-68 56 q0 12 -14 12 M-68 56 q0 12 14 12', null, 4);
  for (const d of [-1, 1]) for (const q of [-6, 6]) line(c, [-68 + d * 30, 54 + q * 0.4, -68 + d * 88, 50 + q * 2], INK, 2.6);
  for (const q of [-88, -68, -48]) line(c, [q, -34, q, -16], '#c2602a', 7);
  c.restore();
  line(c, [0, -136, 0, 124], '#8a5a34', 11);
  line(c, [-184, -20, 184, -20], '#8a5a34', 11);
  rect(c, -222, 140, 444, 20, '#a8733f', 4, INK, 4);
}
/** A post to scratch, h high, and a fish that swings from it. */
export function drawScratchPost(c, h, swing = 0) {
  rect(c, -84, -18, 168, 18, '#c98f55', 4, INK, 6);
  rect(c, -22, -h, 44, h - 16, '#e6d0a4', 4);
  for (let y = 12 - h; y < -24; y += 11) line(c, [-20, y, 20, y + 5], '#c2a470', 3.4);
  rect(c, -92, -h - 18, 184, 22, '#d9766a', 4, INK, 9);
  at(c, 66, 4 - h, () => {
    line(c, [0, 0, 0, 54], INK, 2.6);
    disc(c, 0, 70, 16, '#8fd3f5', 3.4);
    poly(c, [13, 70, 28, 60, 28, 80], '#8fd3f5', 3);
    disc(c, -6, 67, 2.4, INK);
  }, 1, swing);
}
const SPINES = Object.freeze(['#d9766a', '#6fb7a8', '#f2cc5c', '#8a94d6', '#efe6cf']);
export function drawBookcase(c) {
  rect(c, -104, -400, 208, 400, '#a8733f', 4.4, INK, 5);
  for (let k = 0; k < 4; k++) {
    rect(c, -92, -388 + k * 98, 184, 86, '#7a4e2c', 3);
    for (let i = 0, q = -88; q < 70; i++) {
      const w = 15 + chance(i, k) * 13;
      const h = 50 + chance(i, k + 5) * 26;
      rect(c, q, -302 + k * 98 - h, w, h, SPINES[(i + k) % 5], 2.6);
      q += w + 1;
    }
  }
}
export function drawFishbowl(c, t = 0) {
  rect(c, -84, -110, 168, 13, '#a8733f', 4, INK, 4);
  for (const x of [-70, 70]) line(c, [x, -98, x, 0], '#a8733f', 11);
  shape(c, 'M-44 -114 Q-86 -170 -38 -206 H38 Q86 -170 44 -114Z', 'rgba(200, 236, 250, 0.85)', 4);
  shape(c, 'M-62 -158 Q0 -148 62 -158 Q66 -136 42 -116 H-42 Q-66 -136 -62 -158Z', '#6fc0e8');
  at(c, Math.sin(t * 0.8) * 22, -138, () => {
    disc(c, 0, 0, 12, '#ff8a3a', 2.6, INK, 9);
    poly(c, [-10, 0, -21, -8, -21, 8], '#ff8a3a', 2.6);
  });
}
/** A ball of yarn on the floor. */
export function drawYarn(c, r, color, dark) {
  disc(c, 0, -r, r, color, 4);
  for (const [a, b] of [[-0.7, 0.5], [-0.35, 0.8], [0, 0.95]]) shape(c, `M${-r * b} ${a * r - r} Q0 ${a * r - r * 1.5} ${r * b} ${a * r - r + 5}`, null, 3.4, dark);
}

// --- 17 Lucky Dimension -----------------------------------------------------------------------
export const GIFTS = Object.freeze(['#ff7a9c', '#5fc4d6', '#ffc766', '#8fd673']);
/** A present on the floor. */
export function drawGift(c, w, h, color, ribbon = '#fff6dc') {
  rect(c, -w / 2, -h, w, h, color, 3.6, INK, 4);
  rect(c, -w / 2 - 5, -h - 9, w + 10, 21, color, 3.6, INK, 4);
  rect(c, -8, -h - 9, 16, h + 9, ribbon, 2.8);
  shape(c, `M0 ${-h - 9} q-32 -34 -36 -8 q4 14 36 8 q32 -34 36 -8 q-4 14 -36 8Z`, ribbon, 3);
}
/** The wheel without its cars, 450 across, around (0, 0). */
export function drawWheelRim(c) {
  disc(c, 0, 0, 218, null, 15, INK);
  disc(c, 0, 0, 218, null, 8, '#ffd76a');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    line(c, [0, 0, Math.cos(a) * 214, Math.sin(a) * 214], '#c9a0ff', 4);
    disc(c, Math.cos(a) * 218, Math.sin(a) * 218, 7, i % 2 ? '#fff0a8' : '#ff9dc0', 2.4);
  }
}
export function drawWheelHub(c) {
  disc(c, 0, 0, 46, '#ffd23e', 5);
  word(c, '?', 0, 4, comic(54), '#7a3f1c');
}
/** A stall with a striped roof, 300 x 322. */
export function drawStall(c, stripe, sign) {
  rect(c, -115, -250, 230, 164, '#4a2a72', 3.4);
  ['#ffc766', '#8fd673', '#c9a0ff', '#ff9db4'].forEach((color, i) => at(c, -78 + i * 52, -88, () => drawGift(c, 36, 30 + (i % 2) * 16, color)));
  for (const d of [-1, 1]) rect(c, d * 122 - 7, -270, 14, 190, '#fff6dc', 3.4);
  rect(c, -130, -86, 260, 86, '#a8733f', 4, INK, 5);
  for (let i = 0; i < 5; i++) line(c, [-104 + i * 52, -82, -104 + i * 52, -4], '#8a5a34', 3);
  for (let i = 0; i < 6; i++) shape(c, `M${-150 + i * 50} -300 h50 v36 q-25 26 -50 0Z`, i % 2 ? '#fff6dc' : stripe, 3.6);
  rect(c, -150, -322, 300, 26, stripe, 4, INK, 5);
  word(c, sign, 0, -308, comic(17), '#2b2140');
}
export function drawGumballs(c, seed = 0) {
  poly(c, [-38, 0, -30, -70, 30, -70, 38, 0], '#d9433e', 4);
  rect(c, -13, -46, 26, 24, '#ffd76a', 3, INK, 4);
  disc(c, 0, -122, 58, 'rgba(230, 240, 255, 0.92)', 4);
  for (let i = 0; i < 22; i++) {
    const a = chance(i, 3 + seed) * TAU;
    const l = Math.sqrt(chance(i, 8)) * 44;
    disc(c, Math.cos(a) * l, -112 + Math.sin(a) * l * 0.82, 10, ['#ff7a9c', '#ffc62e', '#5fc4d6', '#8fd673'][i % 4], 2.2);
  }
  rect(c, -26, -192, 52, 16, '#d9433e', 3.6, INK, 5);
}

// --- The fronts of the platforms ------------------------------------------------------------------
export const FACES_B = Object.freeze({
  command_realm(c, x, y, w, h) {
    ropes(c, x, y, w, '#ffd76a');
    plank(c, x, y, w, h, '#ffc62e', '#fff0b0', 4);
    rect(c, x + w * 0.2, y, w * 0.6, h + 9, '#d6405a', 3);
    for (let q = x + w * 0.2 + 5; q < x + w * 0.8 - 2; q += 12) line(c, [q, y + h + 9, q, y + h + 16], '#ffd76a', 3);
  },
  browser_glitch(c, x, y, w, h, p) {
    if (p.axis) ropes(c, x, y, w, '#ffe9ff');
    rect(c, x - 4, y + 2, w, h, '#ff5aa8', 0, INK, 6);
    rect(c, x + 4, y + 2, w, h, '#49e0f0', 0, INK, 6);
    plank(c, x, y, w, h + 2, '#fdfaff', null, 7);
    rect(c, x + 7, y + 6, 58, h - 7, '#c9a8ff', 2.4, INK, 5);
    disc(c, x + w - 15, y + 12, 5.4, null, 2.6, '#d6336c');
    line(c, [x + 78, y + 13, x + w - 34, y + 13], '#c9c0e0', 5);
  },
  cloud_cache(c, x, y, w, h, p) {
    if (p.axis) ropes(c, x, y, w, 'rgba(90, 103, 168, 0.8)');
    plank(c, x, y, w, h + 5, '#4f64b8', null, 7);
    rect(c, x + 3, y + 2, w - 6, 7, '#ffffff', 0, INK, 4);
    rect(c, x + w / 2 - 30, y + 12, 60, 10, '#fff3cf', 2.4);
    for (const q of [0.12, 0.8]) rect(c, x + w * q, y + 14, w * 0.08, 6, '#c3d0f7', 0, INK, 3);
  },
  root_gateway(c, x, y, w, h) {
    ropes(c, x, y, w, '#8a5f3e');
    plank(c, x, y, w, h + 3, '#c98f55', null, 9);
    for (const q of [0.2, 0.5, 0.8]) at(c, x + w * q, y + 17, () => shape(c, 'M-26 0 q26 -6 52 0', null, 2.4, '#8a5a34'));
    for (let q = x + 8; q < x + w - 6; q += 22) line(c, [q, y + 9, q + 4, y + 15], '#a4e07c', 5);
    rect(c, x - 2, y - 2, w + 4, 11, '#a4e07c', 3.2, INK, 5);
  },
  film_set(c, x, y, w, h) {
    ropes(c, x, y, w, '#24333f');
    for (let q = x + 6; q < x + w - 20; q += 26) line(c, [q, y + 11, q + 13, y + h + 3, q + 26, y + 11], '#e9eef7', 3.4);
    plank(c, x, y, w, 10, '#f4f6fb', null, 3);
    rect(c, x, y + h + 3, w, 7, '#c9d3e0', 3, INK, 3);
    for (const k of [0.2, 0.8]) {
      rect(c, x + w * k - 9, y + h + 10, 18, 13, '#2f3b4e', 2.8, INK, 3);
      disc(c, x + w * k, y + h + 25, 6, '#fff2b0', 2.4);
    }
  },
  cat_archive(c, x, y, w, h) {
    for (const k of [0.1, 0.9]) line(c, [x + w * k, y, x + w * k, TOP - 500], '#8a5a34', 5);
    for (let q = x + 9; q < x + w - 4; q += 11) line(c, [q, y + h + 2, q, y + h + 10], '#8fe0d4', 4);
    plank(c, x, y, w, h + 2, '#2f7f7a', '#8fe0d4', 8);
    for (let q = x + 20; q < x + w - 10; q += 30) disc(c, q, y + 15, 3.4, '#8fe0d4');
  },
  lucky_orb(c, x, y, w, h) {
    ropes(c, x, y, w, '#c9a0ff');
    plank(c, x, y + 2, w, h, '#ff7a9c', '#ffd0dc', 5);
    for (let q = x + 18; q < x + w - 10; q += 28) if (Math.abs(q - x - w / 2) > 26) disc(c, q, y + 16, 4, '#fff6dc');
    rect(c, x + w / 2 - 13, y + 2, 26, h, '#fff0a8', 3);
    at(c, x + w / 2, y + 2, () => shape(c, 'M0 0 q-30 -26 -34 -5 q4 11 34 5 q30 -26 34 -5 q-4 11 -34 5Z', '#fff0a8', 3));
  }
});

/** The balcony of the hall at the end (room_gallery.js). */
function balcony(c, x, y, w, h) {
  rect(c, x, y, w, h + 6, '#c08a58', 3.6, INK, 4);
  rect(c, x + 3, y + 2, w - 6, 5, '#f0c68f');
  rect(c, x - 5, y + h + 2, w + 10, 9, '#d9a43a', 3, INK, 3);
  for (let q = x + 22; q < x + w - 12; q += 44) disc(c, q, y + h * 0.62, 4.4, '#f3cf73', 2);
}

/** The front of a platform of any place of ours, its top left corner at (x, y). */
export function drawFace(c, theme, x, y, w, h, p, t = 0) {
  const own = theme === 'trophy' ? balcony : FACES_A[theme] || FACES_B[theme] || FACES_C[theme] || FACES_D[theme];
  if (own) own(c, x, y, w, h, p);
  else drawPlatformFace(c, theme, x, y, w, h, p, t);
}
