// The things that stand in the rooms of the last chapter, stages 29 to 34, and the fronts
// of their platforms. See room_props_c.js.
import { INK, at, chance, disc, line, poly, rect, shape, word } from './pen.js?v=1.1';
import { drawAjar, drawWordmark } from './our_apps.js?v=1.8';
import { TAU, TOP, comic, drawRunner, plain, plank, ropes, shine } from './room_props_a.js?v=1.1';

// --- 29 Browser Cache: a hotel where no door quite closes ----------------------------------------------
/** One of its doors, 128 x 250. `gap` 0 to 1 is how far it stands open; `eyes` look out of it. */
export function drawHotelDoor(c, color, dark, plate, gap = 0.3, eyes = false) {
  rect(c, -76, -262, 152, 262, '#e0c48a', 4.4, INK, 4);
  rect(c, -62, -248, 124, 248, eyes ? '#1a2238' : '#fff0b8', 3.4);
  if (eyes) for (const x of [-46, -28]) disc(c, x, -150, 6.5, '#ffe27a', 2.4);
  const w = 124 * (1 - gap * 0.55);
  poly(c, [62, -248, 62 - w, -248 + gap * 18, 62 - w, -gap * 12, 62, 0], color, 4);
  for (const [a, b] of [[0.14, 0.46], [0.56, 0.92]]) poly(c, [62 - w * 0.16, -248 * (1 - a), 62 - w * 0.84, -248 * (1 - a) + gap * 7, 62 - w * 0.84, -248 * (1 - b) - gap * 3, 62 - w * 0.16, -248 * (1 - b)], null, 3.4, dark);
  disc(c, 62 - w * 0.88, -118, 6.5, '#ffd23e', 3);
  rect(c, -34, -304, 68, 30, '#fff6dc', 3.6, INK, 6);
  word(c, plate, 0, -288, comic(plate.length > 4 ? 12 : 17), INK);
}
/** The sign of the house: a folder whose door never shuts, and the name. */
export function drawHotelSign(c, swing = 0.6, t = 0) {
  drawAjar(c, 0, 0, 200, swing, t);
  rect(c, -92, 88, 184, 44, '#fff6dc', 4, INK, 8);
  drawWordmark(c, 29, -66, 109, 36, INK);
}
/** The light that falls out of an open door onto the carpet. */
export const drawDoorLight = (c, gap) => poly(c, [-60, 0, -60 + gap * 70, 0, -20 + gap * 20, 34, -150, 34], 'rgba(255, 240, 184, 0.5)');
export function drawSconce(c) {
  poly(c, [-22, -6, 22, -6, 14, -40, -14, -40], '#ffe9a8', 3.6);
  rect(c, -4, -6, 8, 18, '#d9a43a', 3);
  disc(c, 0, 14, 7, '#d9a43a', 3);
}
/** A trolley with everything the guests left: cookies, mostly. */
export function drawTrolley(c) {
  for (const x of [-64, 64]) disc(c, x, -9, 11, '#3a3f5c', 4);
  rect(c, -84, -34, 168, 15, '#d9a43a', 4, INK, 5);
  for (const d of [-1, 1]) line(c, [d * 78, -34, d * 78, -168], INK, 11);
  for (const d of [-1, 1]) line(c, [d * 78, -34, d * 78, -168], '#ffd76a', 5);
  shape(c, 'M-78 -168 Q0 -214 78 -168', null, 11);
  shape(c, 'M-78 -168 Q0 -214 78 -168', null, 5, '#ffd76a');
  rect(c, -62, -92, 78, 58, '#c8524a', 4, INK, 6);
  for (const x of [-46, 0]) rect(c, x - 4, -92, 8, 58, '#8f2f38', 2.4);
  rect(c, -46, -132, 60, 40, '#4f9fb0', 4, INK, 6);
  // the jar
  rect(c, 24, -86, 44, 52, 'rgba(226, 242, 255, 0.95)', 3.6, INK, 9);
  rect(c, 22, -96, 48, 13, '#c8524a', 3.6, INK, 4);
  for (const [x, y] of [[36, -46], [54, -48], [45, -62], [34, -70], [57, -70]]) {
    disc(c, x, y, 9.5, '#d99a5b', 2.4);
    for (const [q, v] of [[-3, -2], [3, 1]]) disc(c, x + q, y + v, 1.8, '#5c3a1e');
  }
}
export function drawKeyRack(c) {
  rect(c, -96, -62, 192, 124, '#9c6a42', 4.4, INK, 6);
  for (let i = 0; i < 8; i++) {
    const x = -72 + (i % 4) * 48;
    const y = -36 + Math.floor(i / 4) * 58;
    disc(c, x, y, 5, '#ffe9a8', 2.6);
    if (i === 5) continue; // somebody is in
    line(c, [x, y + 6, x, y + 26], '#ffd23e', 5);
    line(c, [x, y + 25, x + 8, y + 25], '#ffd23e', 5);
    disc(c, x, y + 9, 7, null, 4, '#ffd23e');
  }
}

// --- 30 Music Player: inside the jukebox ------------------------------------------------------------------
export function drawSleeve(c, k) {
  const [back, front] = [['#ff8fb4', '#fff0f4'], ['#5fc4d6', '#e6fbff'], ['#ffc766', '#fff6dc'], ['#a78bfa', '#f0eaff'], ['#8fd673', '#f2ffe9']][k % 5];
  rect(c, -48, -48, 96, 96, back, 3.4, INK, 4);
  if (k % 4 === 0) disc(c, 0, 0, 27, front, 3);
  if (k % 4 === 1) poly(c, [-28, 24, 0, -28, 28, 24], front, 3);
  if (k % 4 === 2) for (let i = 0; i < 4; i++) rect(c, -30 + i * 16, 22 - 12 * (1 + ((i * 2 + k) % 4)), 11, 12 * (1 + ((i * 2 + k) % 4)), front, 2.4);
  if (k % 4 === 3) at(c, 0, 30, () => drawRunner(c, k, front, 7), 0.86);
}
/** The record, 2 r across, turned by `turn`. */
export function drawRecord(c, r, turn = 0) {
  disc(c, 0, 0, r, '#2c2b40', 5);
  for (let q = r * 0.5; q < r * 0.96; q += r * 0.11) disc(c, 0, 0, q, null, 2.4, '#4b4968');
  at(c, 0, 0, () => {
    poly(c, [0, 0, r * 0.94, -r * 0.16, r * 0.94, r * 0.1], 'rgba(255, 255, 255, 0.16)');
    poly(c, [0, 0, -r * 0.94, r * 0.16, -r * 0.94, -r * 0.1], 'rgba(255, 255, 255, 0.16)');
    disc(c, 0, 0, r * 0.38, '#ffc62e', 4);
    shape(c, `M0 ${-r * 0.27} A${r * 0.27} ${r * 0.27} 0 0 1 ${r * 0.27} 0`, null, 6, '#8f63ff');
    word(c, 'HUM', 0, r * 0.2, comic(r * 0.13), '#5a2f8f');
  }, 1, turn);
  disc(c, 0, 0, r * 0.06, INK);
}
/** A speaker that hums along. `beat` 0 to 1 pushes its cone. */
export function drawHumSpeaker(c, beat = 0, flip = false) {
  rect(c, -72, -262, 144, 262, '#7a4fc0', 4.8, INK, 14);
  rect(c, -60, -250, 120, 238, '#8f63d6', 0, INK, 9);
  disc(c, 0, -76, 50, '#3a2a5c', 4.4);
  disc(c, 0, -76, 36 + beat * 7, '#5a4590', 3);
  disc(c, 0, -76, 14 + beat * 4, '#ffc62e', 3.4);
  // a face where the tweeter was
  for (const d of [-1, 1]) {
    shape(c, `M${d * 26 - 13} -186 q13 -13 26 0`, null, 5);
    disc(c, d * 42, -166, 9, 'rgba(255, 143, 180, 0.8)');
  }
  disc(c, flip ? -5 : 5, -160, 8 + beat * 4, '#3a2a5c', 3.4);
  for (const d of [-1, 1]) poly(c, [d * 64, -258, d * 40, -258, d * 58, -292], '#7a4fc0', 4.4);
}
export function drawJukeSign(c) {
  rect(c, -150, -27, 300, 54, '#5a2f8f', 5, INK, 27);
  rect(c, -143, -20, 286, 40, null, 3, '#ffd166', 20);
  drawWordmark(c, 30, -124, 0, 38, '#fff0c8');
}
/** A wax crayon for a bar of the equalizer, h high, its point up. */
export function drawCrayonBar(c, h, color, light) {
  poly(c, [-17, 6, -17, -h + 20, -6, -h, 6, -h, 17, -h + 20, 17, 6], color, 3.6);
  rect(c, -17, -h + 20, 34, 8, light);
  rect(c, -11, -h + 36, 6, Math.max(0, h - 46), 'rgba(255, 255, 255, 0.35)');
}
export function drawCassette(c, color = '#ff8fb4') {
  rect(c, -74, -94, 148, 94, color, 4.4, INK, 8);
  rect(c, -58, -82, 116, 48, '#fff6dc', 3.4, INK, 5);
  word(c, 'SIDE B', 0, -70, plain(13), INK);
  rect(c, -34, -62, 68, 24, '#2c2b40', 3, INK, 10);
  for (const x of [-20, 20]) disc(c, x, -50, 8, '#fff6dc', 2.6);
  poly(c, [-46, 0, -38, -24, 38, -24, 46, 0], 'rgba(26, 28, 46, 0.25)', 3.4);
}

// --- 31 Slide Deck: the meeting that could have been a letter ------------------------------------------------
/** A window with blinds, and a town of bar charts behind it, 210 x 220. */
export function drawOfficeWindow(c, k = 0) {
  rect(c, -112, -118, 224, 236, '#fffdf6', 4.4, '#b59a6a', 5);
  rect(c, -98, -104, 196, 208, '#bfe3f2', 3, '#b59a6a');
  for (let i = 0; i < 6; i++) {
    const h = 44 + chance(i, k + 2) * 104;
    rect(c, -92 + i * 31, 102 - h, 26, h, ['#8fb6d6', '#f2b49a', '#a9cf9a'][(i + k) % 3], 2.6, '#7a94ac');
  }
  for (let y = -98; y < -98 + 60 + k * 22; y += 15) rect(c, -98, y, 196, 9, '#fff6dc', 2.2, '#cdb688');
  line(c, [0, -104, 0, 104], '#b59a6a', 5);
}
const POINTS = Object.freeze(['1. HIT THEM', '2. MIX YOUR MOVES', '3. ROLL', '4. NO REPLY-ALL']);
/** The board on its easel, one leg short, 600 wide. */
export function drawBoard(c, tilt = 0, legs = true) {
  if (legs) {
    line(c, [-210, -120, -254, 0], INK, 21);
    line(c, [-210, -120, -254, 0], '#c98f55', 13);
    line(c, [210, -120, 246, -24], INK, 21);
    line(c, [210, -120, 246, -24], '#c98f55', 13);
    for (const [y, color] of [[-12, '#4db4f0'], [-24, '#ef6f6c']]) rect(c, 206, y, 78, 12, color, 3, INK, 2); // two books under the short leg
  }
  at(c, 0, -260, () => {
    rect(c, -304, -158, 608, 300, '#ffffff', 5, INK, 6);
    rect(c, -304, -158, 608, 18, '#ffb02e', 3.4, INK, 6);
    word(c, 'HOW TO DEFEAT ZOMBIES', -278, -112, comic(25), '#3a3f5c', 'left');
    line(c, [-278, -92, 96, -90], '#ff7a6b', 5);
    drawWordmark(c, 31, 92, -112, 26, '#8a6a3c');
    POINTS.forEach((p, i) => word(c, p, -270, -58 + i * 42, comic(19), '#5d5a73', 'left'));
    // a graph, by somebody who believes in it
    line(c, [76, -66, 76, 104, 276, 104], '#3a3f5c', 5);
    shape(c, 'M82 96 Q130 88 150 54 T206 20 T268 -62', null, 7, '#ef6f6c');
    poly(c, [252, -62, 276, -72, 274, -44], '#ef6f6c');
    at(c, 178, 96, () => drawRunner(c, 3, '#5fae3f', 7), 0.7);
    rect(c, -318, 140, 636, 15, '#c98f55', 4, INK, 4);
    for (const [x, color] of [[-180, '#ef6f6c'], [-140, '#4db4f0'], [-100, '#5fae3f']]) rect(c, x, 131, 32, 9, color, 2.6, INK, 3);
  }, 1, tilt);
}
/** A chart one can eat. */
export function drawPie(c) {
  rect(c, -11, -64, 22, 64, '#b59a6a', 4);
  disc(c, 0, -4, 40, '#b59a6a', 4, INK, 9);
  c.beginPath();
  c.moveTo(6, -134);
  c.arc(0, -130, 72, -0.95, TAU - 1.75);
  c.closePath();
  c.fillStyle = '#e0a050';
  c.fill();
  c.lineWidth = 4.6;
  c.strokeStyle = INK;
  c.stroke();
  c.beginPath();
  c.moveTo(4, -132);
  c.arc(0, -130, 56, -0.95, 1.5);
  c.closePath();
  c.fillStyle = '#e2574c';
  c.fill();
  c.beginPath();
  c.moveTo(0, -128);
  c.arc(0, -130, 56, 1.5, TAU - 1.75);
  c.closePath();
  c.fillStyle = '#ffd98a';
  c.fill();
  for (const a of [0.1, 0.8, 2.2, 3, 3.8]) disc(c, Math.cos(a) * 36, -130 + Math.sin(a) * 36, 5, 'rgba(120, 50, 20, 0.35)');
  word(c, '60%', 20, -106, comic(16), '#fff6dc');
  word(c, '30%', -30, -128, comic(15), '#8a4a14');
  rect(c, -62, -58, 124, 13, '#fffdf6', 4, INK, 6);
}
export function drawWaterCooler(c, t = 0) {
  rect(c, -34, -112, 68, 112, '#f4f6fb', 4.4, INK, 6);
  rect(c, -34, -112, 68, 20, '#c3cfe0', 3.4, INK, 5);
  for (const [x, color] of [[-13, '#4db4f0'], [13, '#ef6f6c']]) rect(c, x - 6, -84, 12, 17, color, 3, INK, 3);
  rect(c, -24, -60, 48, 7, '#8f9ab0', 2.6);
  rect(c, -38, -206, 76, 90, '#a9dcf7', 4.4, INK, 20);
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.35 + i / 3) % 1;
    disc(c, -14 + i * 14, -130 - k * 58, 4 + i, '#ffffff', 2, '#6fb0dc');
  }
  line(c, [-26, -188, -26, -150], '#ffffff', 6);
}
/** Coffee, and the coffee before it. */
export function drawMugTower(c) {
  [['#ef6f6c', 0], ['#4db4f0', 5], ['#ffc62e', -4], ['#7ed957', 3]].forEach(([color, dx], i) => {
    const y = -i * 44;
    shape(c, `M${dx + 28} ${y - 36} q22 0 22 15 t-22 13`, null, 11);
    shape(c, `M${dx + 28} ${y - 36} q22 0 22 15 t-22 13`, null, 5, color);
    rect(c, dx - 30, y - 44, 60, 44, color, 4, INK, 6);
    if (i === 3) disc(c, dx, y - 43, 27, '#6f4a2e', 3, INK, 6);
  });
  word(c, 'MONDAY', 5, -66, comic(12), INK);
}
export function drawOfficeChair(c, color = '#5f8fb5') {
  for (const x of [-28, 28]) disc(c, x, -7, 8, '#3a3f5c', 3.4);
  line(c, [-28, -14, 0, -24, 28, -14], '#3a3f5c', 8);
  rect(c, -5, -52, 10, 30, '#8f9ab0', 3.4);
  rect(c, -38, -66, 76, 16, color, 4, INK, 8);
  rect(c, -34, -142, 68, 66, color, 4, INK, 14);
}

// --- 32 Rocket Corp Gates: the launch tower at dusk ------------------------------------------------------------
/** The mark of the company: a rocket in a ring. */
export function drawRocketBadge(c, r) {
  disc(c, 0, 0, r, '#fff6dc', r * 0.11);
  disc(c, 0, 0, r * 0.8, '#ff7a3a');
  at(c, 0, 0, () => drawRocket(c, false), r / 210);
}
/** A rocket, 300 high from fin to tip, its middle at 0. */
export function drawRocket(c, flame = true, t = 0) {
  if (flame) {
    const f = Math.sin(t * 17) * 10;
    shape(c, `M-34 128 Q-40 190 0 ${232 + f} Q40 190 34 128Z`, '#ffb02e', 4.6);
    shape(c, `M-17 128 Q-18 164 0 ${190 + f} Q18 164 17 128Z`, '#fff3c4');
  }
  for (const d of [-1, 1]) shape(c, `M${d * 40} 40 Q${d * 92} 82 ${d * 86} 142 L${d * 36} 116Z`, '#ef5f4a', 5.6);
  shape(c, 'M0 -152 Q62 -84 52 44 Q48 92 32 128 H-32 Q-48 92 -52 44 Q-62 -84 0 -152Z', '#fdfdff', 5.6);
  shape(c, 'M0 -152 Q36 -112 47 -66 H-47 Q-36 -112 0 -152Z', '#ef5f4a', 5);
  disc(c, 0, -18, 25, '#8fd8f7', 6);
  disc(c, -8, -26, 7, '#ffffff');
  rect(c, -45, 62, 90, 13, '#ffc62e', 4);
}
/** One building of the town, w wide and h high, with lit windows. */
export function drawOfficeTower(c, w, h, wall, lit, seed = 0) {
  rect(c, -w / 2, -h, w, h + 10, wall, 3.4, '#5b3f78', 5);
  for (let y = -h + 22, j = 0; y < -40; y += 34, j++) for (let x = -w / 2 + 14, i = 0; x < w / 2 - 24; x += 30, i++) rect(c, x, y, 18, 20, chance(i * 7 + j, seed + w) > 0.46 ? lit : 'rgba(60, 36, 90, 0.28)', 0, INK, 3);
}
/** The scaffold of the launch pad, w wide and h high. */
export function drawGantry(c, w, h) {
  for (const d of [-1, 1]) line(c, [d * w / 2, 0, d * w / 2, -h], INK, 15);
  for (const d of [-1, 1]) line(c, [d * w / 2, 0, d * w / 2, -h], '#ff8a4a', 8);
  for (let y = 0; y < h - 10; y += 84) {
    line(c, [-w / 2, -y, w / 2, -Math.min(h, y + 84)], '#c9583a', 6);
    line(c, [w / 2, -y, -w / 2, -Math.min(h, y + 84)], '#c9583a', 6);
    rect(c, -w / 2 - 8, -y - 7, w + 16, 11, '#ffb07a', 3.4, INK, 3);
  }
}
export function drawGuardBooth(c, asleep = 0) {
  rect(c, -66, -170, 132, 170, '#f4ead8', 4.6, INK, 6);
  for (let i = 0; i < 5; i++) poly(c, [-62 + i * 28, -4, -48 + i * 28, -4, -62 + i * 28 + 24, -30, -76 + i * 28 + 24, -30], i % 2 ? '#ffc62e' : '#3a3f5c');
  rect(c, -48, -142, 96, 70, '#8fd8f7', 4);
  // the guard, and what he thinks of the night shift
  disc(c, 4, -94 + asleep * 3, 15, '#6fbf5a', 3.6);
  rect(c, -14, -116 + asleep * 3, 36, 10, '#3a3f5c', 3, INK, 4);
  line(c, [-3, -93 + asleep * 3, 2, -93 + asleep * 3], INK, 3);
  line(c, [8, -93 + asleep * 3, 13, -93 + asleep * 3], INK, 3);
  word(c, 'z', 30, -118 - asleep * 8, comic(15), INK);
  word(c, 'Z', 42, -134 - asleep * 8, comic(20), INK);
  rect(c, -80, -188, 160, 22, '#ff8a4a', 4.6, INK, 6);
  word(c, 'GATE 1', 0, -176, comic(14), '#fff6dc');
}
/** A board at the fence, for the public. */
export function drawBillboard(c, ...lines) {
  for (const d of [-1, 1]) line(c, [d * 84, 0, d * 84, -96], INK, 13);
  for (const d of [-1, 1]) line(c, [d * 84, 0, d * 84, -96], '#8a6f9c', 7);
  rect(c, -130, -206, 260, 114, '#fff6dc', 4.8, INK, 7);
  rect(c, -130, -206, 260, 24, '#ff8a4a', 4, INK, 7);
  word(c, 'ROCKET CORP', 0, -193, comic(14), '#fff6dc');
  lines.forEach((l, i) => word(c, l, 0, -156 + i * 28, comic(20), '#3a3f5c'));
}
export function drawFloodlight(c, turn = 0) {
  line(c, [0, 0, 0, -128], INK, 13);
  line(c, [0, 0, 0, -128], '#8a6f9c', 7);
  at(c, 0, -138, () => {
    poly(c, [16, -26, 250, -120, 250, 120, 16, 26], 'rgba(255, 246, 200, 0.22)');
    rect(c, -26, -22, 40, 44, '#3a3f5c', 4, INK, 7);
    rect(c, 12, -28, 12, 56, '#fff3c4', 3.6, INK, 4);
  }, 1, turn);
}

// --- 33 Rocket Corp HQ: think inside the box ----------------------------------------------------------------------
/** The box itself, `s` across. */
export function drawOrangeBox(c, s = 100) {
  const q = s / 100;
  poly(c, [0, -58 * q, 52 * q, -30 * q, 0, -2 * q, -52 * q, -30 * q], '#ffc47a', 4.6);
  poly(c, [-52 * q, -30 * q, 0, -2 * q, 0, 58 * q, -52 * q, 30 * q], '#ff9a3a', 4.6);
  poly(c, [52 * q, -30 * q, 0, -2 * q, 0, 58 * q, 52 * q, 30 * q], '#d9701f', 4.6);
  for (const k of [0, 11, 22]) line(c, [(-40 + k) * q, (-4 + k * 0.5) * q, (-32 + k) * q, (24 + k * 0.5) * q], '#fff6dc', 4.4 * q);
  disc(c, 26 * q, 12 * q, 7.5 * q, '#a6ff3a', 3);
}
/** The chamber they keep it in: 330 wide, 330 high. `hover` lifts the box. */
export function drawChamber(c, hover = 0, box = true) {
  rect(c, -176, -42, 352, 42, '#8f9ab0', 4.8, INK, 8);
  for (let x = -164; x < 160; x += 44) poly(c, [x, -6, x + 20, -6, x + 36, -36, x + 16, -36], '#ffc62e', 2.6);
  rect(c, -148, -300, 296, 258, 'rgba(206, 236, 250, 0.72)', 4.4, '#5f86a6', 14);
  if (box) at(c, 0, -176 + hover, () => drawOrangeBox(c, 112));
  for (const d of [-1, 1]) {
    line(c, [d * 148, -252, d * 96, -224 + hover * 0.5], INK, 15);
    line(c, [d * 148, -252, d * 96, -224 + hover * 0.5], '#c3cfe0', 8);
    shape(c, `M${d * 96} ${-238 + hover * 0.5} q${-d * 30} 2 ${-d * 30} 26 M${d * 96} ${-212 + hover * 0.5} q${-d * 12} 14 ${-d * 2} 30`, null, 7);
  }
  line(c, [-124, -276, -124, -190], '#ffffff', 9);
  line(c, [-104, -276, -104, -236], '#ffffff', 7);
  rect(c, -176, -330, 352, 34, '#8f9ab0', 4.8, INK, 8);
  rect(c, -112, -84, 224, 32, '#fff6dc', 4, INK, 5);
  word(c, 'DO NOT OPEN. WE DID.', 0, -67, comic(15), INK);
}
/** Employee of the month. It is the box again. */
export function drawEmployee(c, month) {
  rect(c, -44, -58, 88, 116, '#c98f55', 4, INK, 4);
  rect(c, -35, -49, 70, 70, '#e6f0fa', 3);
  at(c, 0, -14, () => drawOrangeBox(c, 46));
  rect(c, -35, 28, 70, 20, '#ffe9a8', 2.6, INK, 3);
  word(c, month, 0, 39, comic(13), INK);
}
export function drawConveyor(c, w, t = 0) {
  for (const x of [-w / 2 + 26, w / 2 - 26]) rect(c, x - 9, -34, 18, 34, '#8f9ab0', 3.6);
  const step = 92;
  for (let x = -w / 2 + 30 + ((t * 34) % step); x < w / 2 - 26; x += step) {
    rect(c, x - 25, -94, 50, 44, '#d9a86a', 3.8, INK, 3);
    rect(c, x - 6, -94, 12, 44, '#f0cc96', 2.4);
  }
  rect(c, -w / 2, -52, w, 24, '#3a3f5c', 4.4, INK, 12);
  for (let x = -w / 2 + 16; x < w / 2 - 8; x += 30) disc(c, x, -40, 6, '#8f9ab0', 2.4);
}
export function drawLabPoster(c, ...lines) {
  rect(c, -66, -84, 132, 168, '#ff8a4a', 4.4, INK, 4);
  lines.forEach((l, i) => word(c, l, 0, -54 + i * 24, comic(18), '#fff6dc'));
  at(c, 0, 42, () => drawOrangeBox(c, 46));
}

// --- 34 Zero-Day: where the last frame went ------------------------------------------------------------------------
/** A copy of the last frame, 132 x 104. Every one is a little wrong. */
export function drawCopy(c, k) {
  rect(c, -66, -52, 132, 104, k % 5 === 3 ? '#d6f4ee' : '#effbf8', 3.2, '#2a6a72', 3);
  rect(c, -54, -42, 108, 84, null, 2.4, '#8fcac4');
  const wrong = k % 4;
  at(c, 0, 34, () => {
    if (wrong === 1) c.scale(-1, 1);
    drawRunner(c, 1.4 + (wrong === 2 ? 1.7 : 0), ['#3f9aa4', '#3f9aa4', '#5aa9dc', '#a78bfa'][wrong], wrong === 3 ? 11 : 6);
  }, 0.98);
  if (k % 3 === 0) {
    line(c, [-44, -32, 44, 34], '#ef5f6a', 5);
    line(c, [44, -32, -44, 34], '#ef5f6a', 5);
  }
}
/** The frame he took, in the light of his desk: 330 x 250, with handles at its corners. */
export function drawStolenFrame(c, k = 0.5) {
  shine(c, 0, 0, 260, '#bffcf0', 0.34 + k * 0.2);
  rect(c, -168, -128, 336, 256, '#123f4a', 5, INK, 8);
  rect(c, -150, -110, 300, 220, '#fffaf0', 4);
  at(c, -6, 86, () => drawRunner(c, 1.4, '#ff8a1f', 9), 2);
  c.setLineDash?.([15, 10]);
  rect(c, -134, -96, 268, 192, null, 4, '#22b8c8');
  c.setLineDash?.([]);
  for (const x of [-134, 0, 134]) for (const y of [-96, 0, 96]) if (x || y) rect(c, x - 8, y - 8, 16, 16, '#ffffff', 3.4, '#158494');
}
/** His desk: three screens, a cup, and every pencil he ever took. */
export function drawThiefsDesk(c, t = 0) {
  for (const d of [-1, 1]) rect(c, d * 176 - 12, -84, 24, 84, '#2c5a68', 4);
  rect(c, -212, -98, 424, 20, '#4f8f98', 4.6, INK, 5);
  [[-134, 0], [134, 2]].forEach(([x, k]) => {
    rect(c, x - 8, -124, 16, 28, '#2c3f58', 3.4);
    rect(c, x - 68, -206, 136, 86, '#2c3f58', 4.4, INK, 8);
    rect(c, x - 59, -197, 118, 68, '#0f2a38', 2.4);
    for (let i = 0; i < 5; i++) {
      const w = 26 + chance(i + Math.floor(t * 1.4 + k), 3 + k) * 72;
      rect(c, x - 51, -190 + i * 12, w, 5, ['#7cf0c4', '#8fd8ff', '#ffc62e'][(i + k) % 3], 0, INK, 2);
    }
  });
  rect(c, -34, -146, 52, 48, '#e6f2f6', 3.8, INK, 6);
  [['#ffc62e', -0.24], ['#ef6f6c', -0.06], ['#7ed957', 0.1], ['#ffc62e', 0.28]].forEach(([color, turn], i) => at(c, -24 + i * 11, -142, () => {
    rect(c, -4.5, -50, 9, 50, color, 2.6);
    poly(c, [-4.5, -50, 0, -62, 4.5, -50], '#ffe6b8', 2.4);
  }, 1, turn));
  rect(c, 34, -130, 34, 32, '#ffffff', 3.6, INK, 5);
  word(c, '#1', 51, -113, comic(13), '#ef5f6a');
}
export function drawCableRun(c, pts, color) {
  line(c, pts, INK, 15);
  line(c, pts, color, 8);
}
export function drawEraserPile(c) {
  for (const [x, y, turn, color] of [[-44, -14, 0.06, '#ff9cb8'], [22, -14, -0.05, '#8fd8ff'], [-12, -42, 0.1, '#ffc9d8'], [-8, -68, -0.14, '#ff9cb8']]) at(c, x, y, () => {
    rect(c, -34, -14, 68, 28, color, 3.8, INK, 7);
    rect(c, -14, -14, 34, 28, '#fff6dc', 3);
  }, 1, turn);
}

// --- The fronts of the platforms ------------------------------------------------------------------------------------
export const FACES_D = Object.freeze({
  browser_cache(c, x, y, w, h, p) {
    ropes(c, x, y, w, '#d9a43a');
    plank(c, x, y, w, h + 2, p.axis ? '#c8524a' : '#8f5f3f', null, 6);
    for (let q = x + 20; q < x + w - 40; q += 62) rect(c, q, y + 12, 42, h - 15, null, 2.8, p.axis ? '#8f2f38' : '#6a4028', 3);
    rect(c, x - 4, y - 1, w + 8, 10, '#ffe2a0', 3.2, INK, 4);
  },
  music_player(c, x, y, w, h, p) {
    ropes(c, x, y, w, '#ffb0d8');
    plank(c, x, y, w, h + 4, '#3a2a5c', null, 11);
    const colors = ['#ff8fb4', '#ffc766', '#5fc4d6', '#a78bfa'];
    for (let q = x + 15, i = 0; q < x + w - 10; q += 19, i++) disc(c, q, y + 17, 5, colors[i % 4], 2);
    rect(c, x - 2, y - 1, w + 4, 10, p.axis ? '#ffe27a' : '#ffffff', 3.2, INK, 5);
  },
  slides(c, x, y, w, h, p) {
    if (p.axis) ropes(c, x, y, w, '#b59a6a');
    else for (const k of [0.08, 0.92]) line(c, [x + w * k, y, x + w * k, TOP - 500], '#b59a6a', 5);
    plank(c, x, y, w, h + 3, p.axis ? '#ffb02e' : '#6fa9cf', null, 5);
    for (let q = x + 15; q < x + w - 6; q += 15) line(c, [q, y + h + 1, q, y + h - ((q - x) % 45 < 15 ? 9 : 5)], INK, 2.4);
    rect(c, x - 3, y - 1, w + 6, 10, '#ffffff', 3.2, INK, 4);
  },
  rocket_corp_exterior(c, x, y, w, h) {
    for (let q = x + 8; q < x + w - 30; q += 46) line(c, [q, y + h + 3, q + 23, y + h + 25, q + 46, y + h + 3], '#c9583a', 6);
    rect(c, x, y + h + 22, w, 8, '#ff8a4a', 3.2);
    plank(c, x, y, w, h + 3, '#6a5a8c', null, 4);
    for (let q = x + 10; q < x + w - 24; q += 40) poly(c, [q, y + h + 1, q + 15, y + h + 1, q + 25, y + 11, q + 10, y + 11], '#ffc62e');
    rect(c, x - 3, y - 1, w + 6, 10, '#ffe2b8', 3.2, INK, 3);
  },
  rocket_corp(c, x, y, w, h) {
    ropes(c, x, y, w, '#8f9ab0');
    plank(c, x, y, w, h + 2, '#ff8a4a', null, 6);
    for (let q = x + 24; q < x + w - 12; q += 38) disc(c, q, y + 16, 4, '#fff0dc', 2);
    rect(c, x - 3, y - 1, w + 6, 10, '#ffffff', 3.2, INK, 4);
  },
  zero_day(c, x, y, w, h) {
    ropes(c, x, y, w, 'rgba(143, 232, 224, 0.75)');
    plank(c, x, y, w, h + 1, '#1f5f6c', null, 3);
    c.setLineDash?.([11, 8]);
    rect(c, x + 9, y + 12, w - 18, h - 14, null, 2.6, '#8ff0e4');
    c.setLineDash?.([]);
    rect(c, x - 2, y - 1, w + 4, 9, '#d6fff6', 3.2, INK, 2);
    for (const q of [x, x + w / 2, x + w]) rect(c, q - 7, y - 4, 14, 14, '#ffffff', 3.2, INK, 2);
  }
});
