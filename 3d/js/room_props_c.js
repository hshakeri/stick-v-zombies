// The things that stand in the rooms of stages 10, 23, 24, 27 and 28, and the fronts of
// their platforms. Drawn once for everybody: rooms_c.js puts them into the 2D rooms,
// rooms3d_c.js cuts them out for the 3D arena. See room_props_a.js.
import { INK, at, chance, disc, line, poly, rect, shape, word } from './pen.js?v=1.1';
import { drawWordmark } from './our_apps.js?v=1.7';
import { TAU, comic, drawRunner, plain, plank, ropes, shine } from './room_props_a.js?v=1.1';

// --- 10 Showdown Lake: somebody knocked over the ink ----------------------------------------------
/** A cliff made of a stack of paper, its top edge at -h. */
export function drawPaperCliff(c, w, h, tone = '#f4ecd8', dark = '#d9ccb0') {
  const n = Math.round(h / 34);
  for (let i = 0; i < n; i++) {
    const y = -h + i * (h / n);
    const out = (chance(i, w) - 0.5) * 26;
    poly(c, [-w / 2 + out, y, w / 2 + out, y, w / 2 + out + 7, y + h / n + 2, -w / 2 + out - 7, y + h / n + 2], i % 3 ? tone : '#fffaf0', 3.2, '#8d7f6a');
    line(c, [-w / 2 + out + 14, y + h / n * 0.62, w / 2 + out - 14, y + h / n * 0.62], dark, 3);
  }
}
/** The ink bottle on its side, its mouth at the right, about 250 wide. */
export function drawInkBottle(c) {
  rect(c, -130, -124, 176, 124, '#cfe3f7', 4.4, INK, 26);
  shape(c, 'M-122 -62 Q-80 -74 -40 -62 T38 -62 V-26 Q38 -8 18 -8 H-104 Q-122 -8 -122 -28Z', '#2f5fc4', 0);
  rect(c, 42, -96, 24, 68, '#cfe3f7', 4, INK, 5);
  rect(c, 64, -104, 20, 84, '#3a3f5c', 4, INK, 6);
  rect(c, -96, -112, 98, 44, '#fff6dc', 3.4, INK, 5);
  word(c, 'BLUE', -47, -89, comic(23), '#2f5fc4');
  line(c, [-112, -104, -112, -76], '#ffffff', 6);
  disc(c, -184, -14, 30, '#3a3f5c', 4, INK, 13); // the lid, a little way off
  disc(c, -184, -18, 21, '#565d80', 0, INK, 8);
}
/** Ink falling h down, w wide; it runs with t. */
export function drawInkFall(c, w, h, t = 0) {
  poly(c, [-w / 2 + 8, 0, w / 2 - 8, 0, w / 2, h, -w / 2, h], '#3f74d8', 3.6, '#1f3f8f');
  for (let i = 0; i < 4; i++) {
    const x = -w / 2 + w * (i + 0.8) / 4.6;
    const y = ((t * 190 + i * 97) % (h + 90)) - 70;
    line(c, [x, Math.max(4, y), x, Math.min(h - 4, Math.max(4, y) + 66)], i % 2 ? '#8fb4f7' : '#6b98ee', 6);
  }
}
export function drawFoam(c, t = 0) {
  for (let i = 0; i < 6; i++) disc(c, -62 + i * 25, -4 - (i % 2) * 8 + Math.sin(t * 3 + i) * 3, 17 + (i % 3) * 4, '#dfeaff', 3, '#6b8fd6');
}
/** A house on pencils, for whoever fishes here. */
export function drawShack(c) {
  for (const [x, color] of [[-66, '#ffc62e'], [-20, '#ef6f6c'], [26, '#7ed957'], [70, '#ffc62e']]) {
    rect(c, x - 7, -78, 14, 70, color, 3);
    poly(c, [x - 7, -8, x, 8, x + 7, -8], '#ffe6b8', 3);
  }
  rect(c, -92, -96, 184, 18, '#b07c46', 4, INK, 4);
  rect(c, -76, -196, 152, 102, '#d99a5b', 4, INK, 3);
  for (const y of [-170, -145, -120]) line(c, [-72, y, 72, y], '#b87a40', 3);
  poly(c, [-98, -194, 0, -256, 98, -194], '#c8524a', 4);
  for (const k of [-44, 0, 44]) line(c, [k * 0.5, -246 + Math.abs(k) * 0.3, k * 1.4, -198], '#a33d38', 3);
  rect(c, -54, -176, 46, 44, '#ffe9a8', 3.6, INK, 3);
  line(c, [-31, -176, -31, -132], INK, 3);
  line(c, [-54, -154, -8, -154], INK, 3);
  rect(c, 16, -172, 40, 78, '#8a5a34', 3.6, INK, 3);
  disc(c, 48, -132, 3.4, '#ffd23e', 2);
}
export function drawPaperBoat(c) {
  poly(c, [-58, -30, 58, -30, 36, 4, -36, 4], '#ffffff', 3.6);
  poly(c, [-26, -30, 0, -74, 26, -30], '#eef2fb', 3.6);
  line(c, [0, -72, 0, -30], '#a9b4cc', 2.6);
  line(c, [-44, -20, 44, -20], '#a9b4cc', 2.6);
}
/** Brushes that grow like reeds. */
export function drawBrushReeds(c, seed = 0, lean = 0) {
  for (let i = 0; i < 5; i++) {
    const h = 86 + chance(i, seed + 3) * 72;
    at(c, -46 + i * 23, 4, () => {
      line(c, [0, 0, 0, -h], INK, 11);
      line(c, [0, 0, 0, -h], ['#c98f55', '#e0a86a', '#b87a40'][i % 3], 6);
      rect(c, -6, -h - 10, 12, 16, '#b9c4d8', 2.8);
      shape(c, `M-7 ${-h - 10} Q-11 ${-h - 30} 0 ${-h - 48} Q11 ${-h - 30} 7 ${-h - 10}Z`, ['#ef6f6c', '#4db4f0', '#ffc62e', '#7ed957'][(i + seed) % 4], 3);
    }, 1, (i - 2) * 0.06 + lean);
  }
}
export function drawSign(c, ...lines) {
  const w = Math.max(...lines.map((l) => l.length)) * 10.5 + 26;
  const h = 18 + lines.length * 21;
  rect(c, -5, -52, 10, 52, '#8a5a34', 3);
  rect(c, -w / 2, -52 - h, w, h, '#e0a86a', 4, INK, 5);
  lines.forEach((l, i) => word(c, l, 0, -h - 32 + i * 21, comic(15), '#4a2a14'));
}

// --- 23 Ice Caves: the cave that sings ------------------------------------------------------------
/** One crystal, its foot at 0, h high. */
export function drawCrystal(c, w, h, tone = '#8fd8f7', light = '#dff6ff', dark = '#5aa9dc') {
  poly(c, [-w / 2, 0, -w / 2, -h + w * 0.55, 0, -h, w / 2, -h + w * 0.55, w / 2, 0], tone, 3.6, '#2f6f9f');
  poly(c, [-w / 2 + 2, -2, -w / 2 + 2, -h + w * 0.58, -w * 0.12, -h + w * 0.3, -w * 0.12, -2], light);
  poly(c, [w * 0.22, -2, w * 0.22, -h + w * 0.48, w / 2 - 2, -h + w * 0.6, w / 2 - 2, -2], dark);
}
export function drawMusicNote(c, color, s = 1) {
  c.save();
  c.scale(s, s);
  line(c, [-7, 0, -7, -34, 15, -40, 15, -7], INK, 11);
  disc(c, -14, 1, 10, color, 3.4, INK, 8, -0.3);
  disc(c, 8, -6, 10, color, 3.4, INK, 8, -0.3);
  line(c, [-7, 0, -7, -34, 15, -40, 15, -7], color, 5);
  c.restore();
}
/** The same note as a mark: no outline, for under the floor. */
export function drawNoteMark(c, color, s = 1) {
  c.save();
  c.scale(s, s);
  line(c, [-7, 0, -7, -34, 15, -40, 15, -7], color, 6);
  disc(c, -14, 1, 10, color, 0, INK, 8, -0.3);
  disc(c, 8, -6, 10, color, 0, INK, 8, -0.3);
  c.restore();
}
export const PIPES = Object.freeze([[-176, 34, 150], [-136, 38, 212], [-92, 42, 276], [-46, 42, 236], [46, 42, 236], [92, 42, 276], [136, 38, 212], [176, 34, 150]]);
/** The organ: eight pipes of ice and a big crystal with a note in it. `beat` 0 to 1 lights it. */
export function drawIceOrgan(c, beat = 0.5) {
  for (const [x, w, h] of PIPES) at(c, x, -56, () => drawCrystal(c, w, h));
  at(c, 0, -56, () => drawCrystal(c, 78, 356, '#a9e4fb', '#effbff', '#6fbfe8'));
  shine(c, 0, -230, 92, '#ffe27a', 0.35 + beat * 0.45);
  at(c, 0, -214, () => drawMusicNote(c, '#ffc62e', 1.3));
  // The bench it stands on, with two rows of keys
  rect(c, -212, -66, 424, 66, '#6fb0dc', 4.4, INK, 10);
  rect(c, -212, -66, 424, 15, '#f4fbff', 4, INK, 8);
  rect(c, -118, -48, 236, 20, '#ffffff', 3);
  for (let i = 1; i < 14; i++) line(c, [-118 + i * 16.8, -48, -118 + i * 16.8, -28], '#7fa9c8', 2);
  for (const d of [-1, 1]) for (const k of [150, 182]) disc(c, d * k, -36, 8, '#ffe27a', 3);
}
/** A block of ice with somebody in it who did not see it coming. */
export function drawIceBlock(c, kind = 0) {
  rect(c, -62, -142, 124, 142, 'rgba(160, 222, 250, 0.85)', 4, '#2f6f9f', 12);
  if (kind === 0) {
    disc(c, 0, -104, 16, '#6fbf5a', 4);
    line(c, [0, -88, 0, -48], '#6fbf5a', 8);
    line(c, [-14, -16, 0, -48, 14, -16], '#6fbf5a', 8);
    line(c, [0, -80, 26, -66, 30, -90], '#6fbf5a', 7); // thumbs up
    line(c, [30, -90, 30, -100], '#6fbf5a', 6);
    line(c, [0, -80, -24, -62], '#6fbf5a', 7);
    for (const x of [-6, 6]) disc(c, x, -106, 3, INK);
  } else {
    shape(c, 'M-36 -70 Q-4 -104 30 -72 L46 -90 V-52 L30 -68 Q-4 -38 -36 -70Z', '#ff9d6b', 4);
    disc(c, -18, -74, 4, INK);
    line(c, [-2, -84, 2, -58], '#d9713f', 3);
  }
  line(c, [-48, -128, -48, -84], '#ffffff', 6);
  line(c, [-34, -128, -34, -112], '#ffffff', 5);
  rect(c, -70, -150, 140, 16, '#f4fbff', 3.6, '#2f6f9f', 8);
}
/** A snowman who likes it here. */
export function drawSnowman(c, t = 0) {
  disc(c, 0, -34, 42, '#ffffff', 4, '#5f8fb5', 38);
  disc(c, 0, -92, 29, '#ffffff', 4, '#5f8fb5');
  const nod = Math.sin(t * 3.1) * 0.08;
  at(c, 0, -112, () => {
    disc(c, 0, -24, 23, '#ffffff', 4, '#5f8fb5');
    shape(c, 'M-25 -26 A26 27 0 0 1 25 -26', null, 7, '#d6405a');
    for (const d of [-1, 1]) rect(c, d * 25 - 7, -36, 14, 22, '#d6405a', 3.4, INK, 5);
    line(c, [-12, -28, -5, -28], INK, 3.4);
    line(c, [5, -28, 12, -28], INK, 3.4);
    poly(c, [-2, -22, 20, -17, -2, -14], '#ff9d3b', 2.6);
  }, 1, nod);
  for (const y of [-98, -84]) disc(c, 0, y, 3.6, INK);
  line(c, [-26, -96, -56, -118, -64, -110], '#8a5a34', 5);
  line(c, [26, -96, 56, -120, 66, -116], '#8a5a34', 5);
}
/** A hole in the roof, and the night outside. */
export function drawSkyHole(c, t = 0) {
  c.save();
  shape(c, 'M-150 10 Q-160 -80 -60 -96 Q40 -124 128 -62 Q180 10 104 72 Q10 120 -84 84 Q-146 66 -150 10Z', '#1d3f78', 7, '#5f9fce');
  c.beginPath();
  c.ellipse(0, -4, 138, 82, 0, 0, TAU);
  c.clip();
  for (let i = 0; i < 16; i++) disc(c, -130 + chance(i, 2) * 260, -84 + chance(i, 5) * 160, 2 + chance(i, 7) * 2, '#fff6dc');
  for (const [y, color] of [[-24, '#7cf0c4'], [6, '#ff9fd0'], [34, '#8fd8ff']]) {
    c.globalAlpha = 0.62;
    c.beginPath();
    c.moveTo(-150, y);
    for (let x = -150; x <= 150; x += 50) c.quadraticCurveTo(x + 25, y + Math.sin(t * 0.8 + x * 0.03) * 26, x + 50, y + Math.sin(t * 0.6 + x * 0.02) * 10);
    c.lineWidth = 15;
    c.strokeStyle = color;
    c.stroke();
  }
  c.restore();
}

// --- 24 Desert Pyramid: the oldest animation --------------------------------------------------------
const PAINT = '#8f3b2e';
const TEAL = '#2f8f8a';
/** A strip of five pictures on the tomb wall, 560 x 170. The last one has fallen out. */
export function drawMural(c, flip = 0) {
  rect(c, -290, -96, 580, 192, '#f3dcae', 4.4, '#a87a42', 6);
  rect(c, -290, -96, 580, 16, TEAL, 3, '#a87a42', 4);
  rect(c, -290, 80, 580, 16, TEAL, 3, '#a87a42', 4);
  for (let x = -276; x < 280; x += 30) for (const y of [-88, 88]) poly(c, [x, y + 5, x + 8, y - 5, x + 16, y + 5], '#f3dcae');
  for (let i = 0; i < 5; i++) {
    const x = -228 + i * 114;
    if (i === 4) {
      poly(c, [x - 46, -62, x + 38, -68, x + 48, 20, x + 40, 62, x - 30, 66, x - 52, 10], '#b98a52', 3.4, '#8a6234');
      word(c, '?', x, 4, comic(46), '#8a6234');
      continue;
    }
    rect(c, x - 50, -70, 100, 140, '#fbe9c4', 3, '#c79a5c', 3);
    at(c, x, 56, () => {
      c.scale(flip ? -1 : 1, 1);
      drawRunner(c, 0.4 + i * 1.5, PAINT, 8);
      if (i === 1) line(c, [16, -40, 44, -84], '#d99a2e', 6); // a pencil, even then
    }, 1.28);
  }
}
/** The pattern of the back wall: a cat, a pencil, an eye, water, a door. */
export function drawGlyph(c, kind) {
  const ink = '#b98548';
  if (kind === 0) shape(c, 'M-12 14 V-4 Q-14 -16 -8 -20 L-6 -14 H2 L4 -20 Q10 -14 6 -6 Q18 2 14 14Z', null, 4, ink);
  else if (kind === 1) poly(c, [-14, 12, -10, 2, 10, -18, 16, -12, -4, 8], null, 4, ink);
  else if (kind === 2) {
    shape(c, 'M-18 0 Q0 -16 18 0 Q0 14 -18 0Z', null, 4, ink);
    disc(c, 0, -1, 4, ink);
  } else if (kind === 3) for (const y of [-9, 0, 9]) shape(c, `M-18 ${y} q6 -7 12 0 t12 0 t12 0`, null, 3.6, ink);
  else rect(c, -11, -16, 22, 32, null, 4, ink, 3);
}
/** A cat of stone that guards the steps, 260 high, looking right. */
export function drawStoneCat(c, glow = 0) {
  rect(c, -78, -34, 156, 34, '#c99a58', 4.4, INK, 5);
  shape(c, 'M-54 -34 Q-66 -110 -34 -142 Q-22 -158 -20 -176 H44 Q46 -120 54 -92 L56 -34Z', '#e0b878', 4.4);
  shape(c, 'M-30 -172 Q-40 -214 -24 -236 L-20 -258 L4 -240 H26 L48 -258 L50 -232 Q62 -204 46 -172 Q8 -158 -30 -172Z', '#e0b878', 4.4);
  for (const [x, color] of [[-32, TEAL], [-22, '#d9a43a'], [-12, TEAL]]) line(c, [x - 4, -150, x + 46, -146], color, 7);
  for (const x of [2, 32]) {
    if (glow) shine(c, x, -208, 26, '#ffe27a', glow);
    shape(c, `M${x - 11} -208 Q${x} -218 ${x + 11} -208 Q${x} -199 ${x - 11} -208Z`, glow ? '#ffe27a' : '#fbe9c4', 3);
    disc(c, x, -208, 3.4, INK);
  }
  poly(c, [13, -196, 23, -196, 18, -189], '#8f3b2e', 2);
  line(c, [20, -96, 20, -38], '#b98548', 4);
}
export function drawTorch(c, t = 0, i = 0) {
  const f = Math.sin(t * 9 + i * 2) * 4;
  shape(c, `M-17 -52 Q-26 -86 ${f - 4} -112 Q${f + 6} -90 17 -84 Q28 -64 15 -50Z`, '#ff8a3a', 3.6);
  shape(c, `M-8 -52 Q-12 -72 ${f * 0.6} -86 Q14 -70 9 -50Z`, '#ffe27a');
  poly(c, [-22, -54, 22, -54, 10, -28, -10, -28], '#a8653a', 4);
  rect(c, -6, -30, 12, 52, '#8a5a34', 3.6);
}
export function drawClayJar(c, color = '#c8703f', band = TEAL) {
  shape(c, 'M-20 0 Q-44 -32 -30 -62 Q-22 -76 -18 -84 H18 Q22 -76 30 -62 Q44 -32 20 0Z', color, 4);
  rect(c, -24, -94, 48, 13, '#e0935c', 3.6, INK, 5);
  shape(c, 'M-36 -46 H36 L35 -32 H-35Z', band);
  for (const x of [-22, 0, 22]) poly(c, [x - 7, -34, x, -44, x + 7, -34], '#fbe9c4');
}

// --- 27 The Sift: a beach that plays everything back --------------------------------------------------
/** The bell in its gate of driftwood: posts from the sand to -342, `swing` turns the bell. */
export function drawBellGate(c, swing = 0, bell = true) {
  for (const d of [-1, 1]) {
    shape(c, `M${d * 158} 6 Q${d * 146} -160 ${d * 152} -344 L${d * 128} -346 Q${d * 122} -160 ${d * 128} 6Z`, '#b98a68', 4.4);
    for (const y of [-70, -160, -250]) line(c, [d * 146, y, d * 134, y - 22], '#8f6549', 3.6);
  }
  shape(c, 'M-196 -336 Q0 -374 196 -336 L190 -310 Q0 -346 -190 -310Z', '#c99a76', 4.4);
  if (bell) at(c, 0, -338, () => drawBell(c), 1, swing);
}
export function drawBell(c) {
  rect(c, -9, -4, 18, 22, '#8f6549', 3.6);
  disc(c, 0, 168, 19, '#ffc62e', 4);
  shape(c, 'M-86 152 Q-62 128 -60 84 Q-58 22 0 16 Q58 22 60 84 Q62 128 86 152 Q0 176 -86 152Z', '#5fd6c4', 4.8);
  shape(c, 'M-44 130 Q-40 96 -40 78 Q-38 44 -14 34', null, 9, '#c9fff2');
  shape(c, 'M-66 126 Q0 146 66 126', null, 6, '#2f9a90');
}
/** A shell like the horn of a gramophone. */
export function drawShellHorn(c, color = '#ff9fb4', light = '#ffe0e6', wobble = 0) {
  at(c, 0, 0, () => {
    shape(c, 'M-18 2 Q-76 -8 -74 -54 Q-70 -98 -26 -96 Q12 -92 10 -58 Q8 -34 -16 -36 Q-34 -40 -28 -56', color, 4.6);
    shape(c, 'M-26 2 Q24 -4 34 -70 L110 -158 Q150 -96 118 -34 Q84 10 -26 2Z', color, 4.6);
    shape(c, 'M110 -158 Q150 -96 118 -34 Q92 -64 110 -158Z', light, 4);
    for (const [x, y, q] of [[52, -84, 6], [74, -106, 2], [92, -130, -2]]) line(c, [x, y, x - 12 + q, -14 - q * 3], 'rgba(160, 60, 90, 0.35)', 4);
  }, 1, wobble);
}
/** A reel of tape that the sea brought in. */
export function drawTapeReel(c, turn = 0) {
  c.save();
  c.beginPath();
  c.rect(-130, -230, 260, 234);
  c.clip();
  at(c, 0, -72, () => {
    disc(c, 0, 0, 108, '#e8eef7', 4.6);
    disc(c, 0, 0, 92, '#6f4a3c', 3);
    for (let r = 46; r < 90; r += 14) disc(c, 0, 0, r, null, 2.4, '#8f6552');
    disc(c, 0, 0, 38, '#e8eef7', 4);
    for (let i = 0; i < 3; i++) at(c, 0, 0, () => rect(c, -6, -32, 12, 18, '#6f7f9c', 3, INK, 4), 1, turn + (i * TAU) / 3);
    disc(c, 0, 0, 8, INK);
  });
  c.restore();
  shape(c, 'M88 -36 Q150 -60 168 -24 T236 -6', null, 7, '#6f4a3c');
}
export function drawFeatherReed(c, h, color, sway = 0) {
  shape(c, `M0 4 Q${sway * 0.4} ${-h * 0.5} ${sway} ${-h}`, null, 9, '#8a9c5a');
  at(c, sway, -h, () => {
    shape(c, 'M0 14 Q-34 -20 -14 -74 Q6 -112 18 -68 Q34 -22 0 14Z', color, 4);
    line(c, [0, 6, 0, -66], 'rgba(255, 255, 255, 0.75)', 4);
  }, 1, sway * 0.006);
}

// --- 28 Video Studio: a cinema with one viewer ---------------------------------------------------------
/** What is on the big screen, 800 x 340, apart from the eye and the time played. */
export function drawCinemaScreen(c) {
  rect(c, 0, 0, 800, 340, '#efe6ff', 4, INK, 6);
  drawWordmark(c, 28, 22, 32, 34, '#5a4590');
  word(c, '1 VIEW', 776, 30, comic(17), '#8a74c8', 'right');
  rect(c, 20, 288, 760, 10, '#c9b9ea', 0, INK, 5);
  poly(c, [24, 310, 40, 320, 24, 330], '#5a4590');
  word(c, '04:20 / 10:01', 56, 321, plain(16), '#5a4590', 'left');
  word(c, 'THE MISSING FRAME', 776, 321, comic(16), '#5a4590', 'right');
}
export function drawSeat(c, color = '#c8475f', number = '') {
  rect(c, -33, -78, 66, 72, color, 4, INK, 14);
  rect(c, -24, -70, 48, 34, 'rgba(255, 255, 255, 0.16)', 0, INK, 9);
  for (const d of [-1, 1]) rect(c, d * 36 - 7, -46, 14, 46, '#8f2f48', 3.4, INK, 5);
  if (number) word(c, number, 0, -20, plain(12), '#ffd9df');
}
export function drawPopcorn(c, s = 1) {
  c.save();
  c.scale(s, s);
  for (const [x, y] of [[-26, -98], [-8, -110], [12, -104], [28, -94], [0, -92], [-16, -90], [18, -88]]) disc(c, x, y, 12, '#fff3c4', 3);
  poly(c, [-36, -84, 36, -84, 26, 0, -26, 0], '#ffffff', 4);
  for (const x of [-22, 0, 22]) poly(c, [x - 6, -82, x + 6, -82, x * 0.72 + 5, -2, x * 0.72 - 5, -2], '#ef5f6a');
  c.restore();
}
/** A lamp in a ring, on three legs. */
export function drawRingLamp(c) {
  for (const x of [-34, 0, 34]) line(c, [0, -96, x, 0], '#3a2f5c', 7);
  line(c, [0, -96, 0, -176], '#3a2f5c', 8);
  disc(c, 0, -232, 50, null, 21, INK);
  disc(c, 0, -232, 50, null, 14, '#fff8e0');
  rect(c, -13, -254, 26, 44, '#4a3d78', 3.4, INK, 5);
}
/** A poster of what comes next, 150 x 200. */
export function drawPoster(c, color, k, ...lines) {
  rect(c, -80, -104, 160, 212, '#3a2f5c', 4, INK, 5);
  rect(c, -70, -94, 140, 192, color, 2.6);
  if (k === 0) for (let i = 0; i < 4; i++) rect(c, -44 + i * 24, -62 + i * 8, 16, 66 - i * 6, ['#ff7a9c', '#ffc62e', '#7ed957', '#8f63ff'][i], 3);
  if (k === 1) at(c, 0, 12, () => drawRunner(c, 1.2, '#2f6b2a', 9), 1.05);
  if (k === 2) for (let i = 0; i < 9; i++) line(c, [-48 + (i % 5) * 24, -72 + i * 9, -54 + (i % 5) * 24, -52 + i * 9], '#ffffff', 5);
  lines.forEach((l, i) => word(c, l, 0, 46 + i * 20, comic(13), INK));
}

// --- The fronts of the platforms ------------------------------------------------------------------------
export const FACES_C = Object.freeze({
  dark_core(c, x, y, w, h, p) {
    if (p.axis) ropes(c, x, y, w, '#4f6fb0');
    poly(c, [x + 10, y + h, x + w - 10, y + h, x + w - 46, y + h + 20, x + 40, y + h + 17], '#c9b893', 3.2);
    plank(c, x, y, w, h + 2, p.axis ? '#e8b36a' : '#f4ecd8', null, 5);
    line(c, [x + 12, y + 16, x + w - 12, y + 16], '#c9b893', 3);
    rect(c, x - 3, y - 1, w + 6, 9, p.axis ? '#ffd9a0' : '#ffffff', 3.2, INK, 4);
  },
  ice_caves(c, x, y, w, h, p) {
    if (p.axis) ropes(c, x, y, w, '#5f9fce');
    for (let q = x + 16, i = 0; q < x + w - 12; q += 27, i++) poly(c, [q - 8, y + h - 1, q + 8, y + h - 1, q, y + h + 13 + (i * 7) % 15], '#dff6ff', 2.8, '#2f6f9f');
    plank(c, x, y, w, h + 2, p.axis ? '#4f9fe0' : '#7fc4ee', null, 8);
    for (const k of [0.2, 0.56, 0.84]) line(c, [x + w * k, y + 13, x + w * k + 16, y + h - 1], '#cdeeff', 4);
    rect(c, x - 4, y - 3, w + 8, 12, '#ffffff', 3.2, INK, 7);
  },
  desert_pyramid(c, x, y, w, h) {
    ropes(c, x, y, w, '#a87a42');
    plank(c, x, y, w, h + 4, '#d9a95c', null, 4);
    for (let q = x + 12; q < x + w - 16; q += 26) poly(c, [q, y + h + 1, q + 9, y + 12, q + 18, y + h + 1], TEAL);
    rect(c, x - 4, y - 1, w + 8, 10, '#fff0c8', 3.2, INK, 4);
  },
  the_sift(c, x, y, w, h, p) {
    if (p.axis) ropes(c, x, y, w, '#4f9a92');
    plank(c, x, y, w, h + 3, p.axis ? '#5fc8b8' : '#c98a6a', null, 10);
    for (const k of [0.16, 0.5, 0.82]) shape(c, `M${x + w * k - 24} ${y + 16} q12 -7 24 0 t24 0`, null, 3, p.axis ? '#2f8a80' : '#96583f');
    rect(c, x - 2, y - 1, w + 4, 10, p.axis ? '#d6fff4' : '#ffe9c8', 3.2, INK, 5);
  },
  video_studio(c, x, y, w, h, p) {
    ropes(c, x, y, w, '#8a74c8');
    plank(c, x, y, w, h + 2, '#f6f0ff', null, 8);
    rect(c, x + 9, y + 12, w - 18, 7, '#b9a9dd', 0, INK, 3);
    const k = p.axis ? 0.5 : 0.3 + 0.4 * chance(Math.round(p.x), 3);
    rect(c, x + 9, y + 12, (w - 18) * k, 7, '#ff4a5f', 0, INK, 3);
    disc(c, x + 9 + (w - 18) * k, y + 15.5, 7, '#ff4a5f', 3);
  }
});
