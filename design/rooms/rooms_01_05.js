// Draft rooms 1 to 5, in the coordinates of the stage: ground at 0, up is negative.
import { INK, PAPER, at, cells, chance, disc, line, poly, rect, shape, stamp, word } from '/3d/js/pen.js?v=1.0';
import { drawDial, drawPaperCloud } from '/3d/js/place_props.js?v=1.1';
export const TAU = Math.PI * 2; export const TOP = -700;
export const B = "400 16px 'Bungee', Impact, sans-serif"; export const F = (n) => `400 ${n}px 'Bungee', Impact, sans-serif`; export const S = (n) => `800 ${n}px Inter, system-ui, sans-serif`;
export const ROPE = 'rgba(26, 28, 46, 0.55)';
/** A slab with an outline, a bright top edge and a soft shadow under it. */
export function slab(c, x, y, w, h, fill, top, round = 5) {
  rect(c, x + 5, y + 7, w, h, 'rgba(16, 18, 34, 0.22)', 0, INK, round);
  rect(c, x, y, w, h, fill, 3.2, INK, round);
  if (top) rect(c, x + 3, y + 2, w - 6, 5, top, 0, INK, 2);
}
export const hang = (c, x, y, w, color = ROPE) => { for (const k of [0.1, 0.9]) line(c, [x + w * k, y, x + w * k, TOP - 40], color, 2.4); };
/** A soft light that stays clean on a bright wall. */
export function halo(c, x, y, r, hex, alpha = 1) {
  const n = parseInt(hex.slice(1), 16); const rgb = `${n >> 16}, ${(n >> 8) & 255}, ${n & 255}`; const was = c.globalAlpha; c.globalAlpha = was * alpha;
  stamp(c, `halo ${hex}`, x - r, y - r, r * 2, r * 2, 64 / (r * 2), (g, w) => { const l = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); l.addColorStop(0, `rgba(${rgb}, 1)`); l.addColorStop(1, `rgba(${rgb}, 0)`); g.fillStyle = l; g.fillRect(0, 0, w, w); }); c.globalAlpha = was;
}
/** Calm light or shade behind the fight, so that whoever stands there is easy to see. */
export function mist(c, r, hex, alpha) {
  const n = parseInt(hex.slice(1), 16); const rgb = `${n >> 16}, ${(n >> 8) & 255}, ${n & 255}`;
  stamp(c, `mist ${hex} ${alpha}`, r.x0 - 4, -270, r.x1 - r.x0 + 8, 270, 0.25, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, `rgba(${rgb}, 0)`); l.addColorStop(0.55, `rgba(${rgb}, ${alpha * 0.8})`); l.addColorStop(1, `rgba(${rgb}, ${alpha})`); g.fillStyle = l; g.fillRect(0, 0, w, h); });
}
/** A runner on a sheet: `k` is the frame. */
export function runner(c, k, color, w = 7) {
  const a = k * 0.8; const s = Math.sin(a), q = Math.cos(a);
  disc(c, 6, -62, 11, null, w, color);
  line(c, [4, -50, -2, -26], color, w);
  line(c, [-2, -26, 14 * s + 4, -13, 22 * s - 4 + 6 * q, 0], color, w);
  line(c, [-2, -26, -14 * s + 2, -13, -22 * s - 8 - 6 * q, -2], color, w);
  line(c, [3, -44, 16 * q, -36, 22 * q + 5, -46], color, w);
  line(c, [3, -44, -14 * q, -34, -22 * q, -40], color, w);
}

// --- 1 Main Desktop: a town of windows, in the morning ------------------------------------------
const TOWN = [[-1130, 210, 330, '#9ccbe8', '#f4a261'], [-880, 170, 250, '#b7dcf0', '#7fb8e0'], [-690, 230, 410, '#8fc1e2', '#f2cc5c'], [-430, 180, 290, '#aed6ee', '#ef8a80'], [-215, 150, 210, '#bfe0f2', '#8ecf9a'], [240, 170, 270, '#aed6ee', '#f2cc5c'], [430, 230, 390, '#93c5e4', '#ef8a80'], [690, 180, 300, '#b7dcf0', '#8ecf9a'], [890, 230, 430, '#93c5e4', '#7fb8e0'], [1130, 180, 280, '#aed6ee', '#f4a261']];
function windowHouse(c, w, h, wall, bar) {
  rect(c, -w / 2, -h, w, h + 20, wall, 3, '#5b86a6', 8);
  rect(c, -w / 2, -h, w, 24, bar, 3, '#5b86a6', 8);
  for (let i = 0; i < 3; i++) disc(c, w / 2 - 14 - i * 14, -h + 12, 4, '#fdfdfd');
  for (let y = -h + 46, k = 0; y < -40; y += 46, k++) for (let x = -w / 2 + 20; x < w / 2 - 30; x += 44) rect(c, x, y, 28, 26, chance(k * 9 + x, h) > 0.62 ? '#fff3c4' : 'rgba(255, 255, 255, 0.45)', 0, INK, 4);
}
export function desktop(c, r) {
  at(c, -330, -470, () => { disc(c, 0, 0, 52, '#ffd23e'); for (let i = 0; i < 12; i++) at(c, 0, 0, () => line(c, [0, -64, 0, -80], '#ffb02e', 7), 1, (i / 12) * TAU + r.t * 0.04); drawDial(c, 0, 0, 40, 9, 9 + r.t * 0.1, '#fff6d8', '#ffb02e', 3); });
  [[-820, -520, 0.7], [-60, -540, 0.6], [330, -470, 0.75], [760, -540, 0.65]].forEach(([x, y, s], i) => at(c, x + (r.calm ? 0 : Math.sin(r.t * 0.25 + i) * 16), y, () => drawPaperCloud(c, '#cbe6f6'), s));
  for (const [x, w, h, wall, bar] of TOWN) if (r.sees(x, w)) at(c, x, 0, () => windowHouse(c, w, h, wall, bar));
  // The empty frame everybody is looking for
  at(c, 0, 0, () => {
    line(c, [-84, 0, -58, -150], '#8a5a34', 9); line(c, [84, 0, 58, -150], '#8a5a34', 9);
    rect(c, -122, -330, 244, 190, '#c98f55', 4, INK, 6); rect(c, -106, -314, 212, 158, '#fffaf0', 3);
    c.setLineDash?.([10, 8]); at(c, 0, -176, () => runner(c, 1.4, '#c9ced9', 6), 1.45); rect(c, -92, -302, 184, 134, null, 3, '#b9c0d0'); c.setLineDash?.([]);
    word(c, 'LAST FRAME', 0, -148, F(11), '#6b3f1c');
  });
  // On the desk
  if (r.sees(-520, 60)) at(c, -520, 0, () => { rect(c, -30, -62, 60, 62, '#ef6f6c', 3.5, INK, 6); shape(c, 'M30 -48 q26 0 26 20 t-26 18', null, 6, '#ef6f6c'); [[-16, '#ffc62e', -0.16], [0, '#7ed957', 0.03], [14, '#4db4f0', 0.2]].forEach(([x, k, a]) => at(c, x, -58, () => { rect(c, -5, -66, 10, 66, k, 2.6); poly(c, [-5, -66, 0, -82, 5, -66], '#ffe6b8', 2.4); }, 1, a)); });
  if (r.sees(530, 60)) at(c, 530, 0, () => { poly(c, [-30, 0, -38, -54, 38, -54, 30, 0], '#d9824a', 3.5); for (const [a, l] of [[-0.7, 70], [-0.25, 96], [0.2, 90], [0.65, 72]]) at(c, 0, -54, () => shape(c, `M0 0 Q-16 ${-l * 0.6} 0 ${-l} Q16 ${-l * 0.6} 0 0Z`, '#5fae3f', 2.8), 1, a); });
  [[-1000, -170, '#fff07a', 'BUY\nINK'], [330, -170, '#ffb3c7', 'HI!'], [1000, -190, '#b9f0a4', 'NO\nZOMBIES']].forEach(([x, y, k, t], i) => r.sees(x, 50) && at(c, x, y, () => { rect(c, -36, -36, 72, 72, k, 2.5); t.split('\n').forEach((l, n, a) => word(c, l, 0, (n - (a.length - 1) / 2) * 18, F(l.length > 5 ? 11 : 14), '#4a4632')); disc(c, 0, -34, 5, '#e2574c', 2); }, 1, [0.06, -0.08, 0.05][i]));
  // The bar at the bottom of the screen is the street
  mist(c, r, '#fffaf0', 0.5);
  rect(c, r.x0, 0, r.x1 - r.x0, 420, '#24476e'); rect(c, r.x0, 0, r.x1 - r.x0, 52, '#3f7fb5'); rect(c, r.x0, 0, r.x1 - r.x0, 6, '#a9dcff');
  cells(r.x0, r.x1, 230, (x, i) => { const k = ((i % 4) + 4) % 4; rect(c, x + 10, 13, 206, 30, ['#ffb02e', '#6aa7d6', '#6aa7d6', '#6aa7d6'][k], 2.4, INK, 7); word(c, ['✏ DRAW', 'Notes', 'My pictures', 'Zombies (6)'][k], x + 113, 29, S(14), k ? '#f3faff' : '#4a2a08'); });
  line(c, [r.x0, 0, r.x1, 0], INK, 3.4);
  cells(r.x0, r.x1, 90, (x) => line(c, [x, 60, x + 50, 60], '#2d5580', 3));
}
const BARS = ['#ff8a5c', '#5fc48a', '#ffc62e', '#6aa7ff', '#e67fb0'];
export function desktopFace(c, x, y, w, h, p) {
  if (p.axis) hang(c, x, y, w);
  slab(c, x, y, w, h + 6, '#fdfdff', null, 6);
  rect(c, x + 1.6, y + 1.6, w - 3.2, 11, BARS[Math.abs(Math.round((p.x0 ?? p.baseX ?? w) / 7)) % 5], 0, INK, 5);
  line(c, [x + 2, y + 13, x + w - 2, y + 13], INK, 2);
  for (let i = 0; i < 3; i++) disc(c, x + w - 12 - i * 11, y + 7, 3, '#ffffff', 1.4);
  line(c, [x + 10, y + 20, x + w * 0.55, y + 20], '#c4cde0', 3);
}

// --- 2 Animation Timeline: the drawing room, one frame short -----------------------------------
export function animate(c, r) {
  rect(c, r.x0, TOP, r.x1 - r.x0, -TOP, '#f3e4c2'); rect(c, r.x0, -120, r.x1 - r.x0, 120, '#e2c99a'); rect(c, r.x0, -126, r.x1 - r.x0, 8, '#b98a52');
  cells(r.x0, r.x1, 64, (x) => line(c, [x, TOP, x, -126], 'rgba(190, 150, 90, 0.16)', 2));
  // The strip on the wall: a run, and one frame missing
  rect(c, r.x0, -540, r.x1 - r.x0, 150, '#2c2b40'); line(c, [r.x0, -540, r.x1, -540, r.x1, -390, r.x0, -390], INK, 3);
  cells(r.x0, r.x1, 26, (x) => { rect(c, x + 7, -533, 13, 10, '#f3e4c2', 0, INK, 2); rect(c, x + 7, -407, 13, 10, '#f3e4c2', 0, INK, 2); });
  cells(r.x0, r.x1, 156, (x, i) => {
    const gone = i === 0;
    rect(c, x + 8, -517, 140, 104, gone ? '#46455e' : '#fffaf0', 2.4, INK, 4);
    if (gone) { c.setLineDash?.([9, 7]); rect(c, x + 18, -508, 120, 86, null, 3, '#ff9d5c', 4); c.setLineDash?.([]); word(c, '?', x + 78, -463, F(44), '#ff9d5c'); } else at(c, x + 74, -424, () => runner(c, i, '#ff8a1f', 7), 1.1);
  });
  // The light table
  at(c, 0, 0, () => {
    line(c, [-130, 0, -104, -92], '#8a5a34', 11); line(c, [130, 0, 104, -92], '#8a5a34', 11);
    halo(c, 0, -150, 220, '#ffffff', 0.55);
    poly(c, [-176, -88, -140, -226, 140, -226, 176, -88], '#c98f55', 4); poly(c, [-154, -98, -124, -214, 124, -214, 154, -98], '#eaf8ff', 3);
    for (let k = 0; k < 3; k++) at(c, -44 + k * 40, -108, () => runner(c, 2 + k, ['#9cc4f2', '#f2a7a7', '#ff8a1f'][k], 6), 1.18);
    for (const x of [-40, 0, 40]) disc(c, x, -219, 5, '#8fa0b8', 2);
  });
  if (r.sees(-800, 120)) at(c, -800, 0, () => { rect(c, -110, -210, 220, 12, '#b07c46', 3); rect(c, -110, -120, 220, 12, '#b07c46', 3); line(c, [-104, 0, -104, -230], '#8a5a34', 8); line(c, [104, 0, 104, -230], '#8a5a34', 8); [['#e2574c', -80], ['#ffc62e', -40], ['#5fc48a', 0], ['#4d9be8', 40], ['#a66fd6', 80]].forEach(([k, x], i) => { rect(c, x - 14, -120 - 38, 28, 38, '#eef4f8', 2.6, INK, 4); rect(c, x - 14, -120 - 24, 28, 24, k, 0, INK, 4); if (i % 2) rect(c, x - 18, -210 - 30, 36, 30, '#fffaf0', 2.6); else disc(c, x, -224, 14, k, 2.6); }); });
  if (r.sees(780, 110)) at(c, 780, 0, () => { rect(c, -66, -14, 132, 14, '#5c6b86', 3, INK, 4); line(c, [0, -14, -46, -130, 44, -232], '#5c6b86', 9); disc(c, -46, -130, 8, '#ffc62e', 3); at(c, 44, -232, () => { poly(c, [-14, -10, -72, 32, -28, 72, 14, 14], '#e2574c', 3.5); }); halo(c, -10, -170, 90, '#fff2b0', 0.7); });
  [[-480, -250, -0.07, 1], [470, -262, 0.06, 5], [1010, -250, -0.05, 3], [-1040, -262, 0.05, 6]].forEach(([x, y, a, k]) => r.sees(x, 60) && at(c, x, y, () => { rect(c, -44, -58, 88, 112, '#fffaf0', 2.6); at(c, 0, 34, () => runner(c, k, '#6d8fc4', 5), 1.05); disc(c, 0, -52, 5, '#e2574c', 2); }, 1, a));
  // The floor is the timeline
  mist(c, r, '#fffaf0', 0.45);
  rect(c, r.x0, 0, r.x1 - r.x0, 420, '#5a4a6e'); rect(c, r.x0, 0, r.x1 - r.x0, 30, '#fff8e6');
  cells(r.x0, r.x1, 22, (x, i) => { line(c, [x, 0, x, i % 5 ? 9 : 17], '#7a6a8c', i % 5 ? 2 : 3); if (i % 5 === 0) word(c, String(Math.abs(i) + 1), x + 11, 21, S(11), '#7a6a8c'); });
  ['#7fb2e8', '#f2a0a0', '#8fd19a', '#f2cc5c'].forEach((k, n) => { rect(c, r.x0, 34 + n * 34, r.x1 - r.x0, 28, k); cells(r.x0, r.x1, 88, (x, i) => disc(c, x + 11 + (n * 22) % 88, 48 + n * 34, 6, i % 3 ? INK : '#fffaf0', 2)); });
  line(c, [r.x0, 1, r.x1, 1], INK, 3.4);
}
export function animateFace(c, x, y, w, h, p) {
  if (p.axis) hang(c, x, y, w);
  slab(c, x, y, w, h + 8, '#34324c', null, 4);
  for (let q = x + 8; q < x + w - 12; q += 18) { rect(c, q, y + 3.5, 9, 5, '#fff6dc', 0, INK, 1.5); rect(c, q, y + h, 9, 5, '#fff6dc', 0, INK, 1.5); }
  for (let q = x + 6; q < x + w - 30; q += 40) rect(c, q, y + 11, 34, h - 13, '#ffb45c', 0, INK, 2);
}

// --- 3 Downloads: the harbour where parcels land -------------------------------------------------
const CARGO = ['#ef8a5c', '#5fa8d6', '#f2cc5c', '#b58fd6', '#7fc99a'];
export function parcel(c, w, h, k, arrow = true) { rect(c, -w / 2, -h, w, h, k, 3, INK, 3); rect(c, -7, -h, 14, h, 'rgba(255, 246, 220, 0.85)'); if (arrow) poly(c, [-5, -h * 0.72, 5, -h * 0.72, 5, -h * 0.45, 13, -h * 0.45, 0, -h * 0.2, -13, -h * 0.45, -5, -h * 0.45], INK); }
export function downloads(c, r) {
  disc(c, 300, -230, 74, '#ffe9a8'); halo(c, 300, -230, 230, '#ffe9a8', 0.5);
  [[-700, -500, 1.1], [60, -560, 1.5], [720, -520, 1.15]].forEach(([x, y, s], i) => at(c, x, y, () => { drawPaperCloud(c, '#8ccbc4', '#e9fbf2'); }, s));
  rect(c, r.x0, -170, r.x1 - r.x0, 170, '#3fa8a0'); cells(r.x0, r.x1, 120, (x, i) => { for (let k = 0; k < 4; k++) shape(c, `M${x + (k % 2) * 60} ${-150 + k * 36} q15 -9 30 0 t30 0`, null, 3, '#8fdcd0'); });
  // Ships far out, cranes on the quay
  [[-420, 1, '#c9584c'], [560, -1, '#3f5f9c']].forEach(([x, d, k], i) => r.sees(x, 200) && at(c, x + (r.calm ? 0 : Math.sin(r.t * 0.2 + i) * 10), -132, () => { c.scale(d * 0.9, 0.9); [0, 1, 2, 3].forEach((n) => { rect(c, -96 + n * 46, -44, 44, 28, CARGO[(n + i) % 5], 2.6); if (n < 3) rect(c, -74 + n * 46, -72, 44, 28, CARGO[(n + 2 + i) % 5], 2.6); }); poly(c, [-130, -16, 140, -16, 112, 26, -104, 26], k, 3.5); rect(c, 88, -72, 34, 56, '#fdfdff', 3); }));
  for (const [x, d] of [[-880, 1], [880, -1]]) if (r.sees(x, 330)) at(c, x, 0, () => { c.scale(d, 1); for (const q of [-50, 50]) line(c, [q, 0, q * 0.6, -430], '#e0a52e', 14); for (let k = 0; k < 6; k++) line(c, [-48 + k * 3, -k * 70, 48 - k * 3, -k * 70 - 70], '#e0a52e', 6); rect(c, -90, -462, 420, 26, '#f2bd3e', 3.5); rect(c, -34, -436, 60, 46, '#fdfdff', 3.5); line(c, [250, -436, 250, -330], INK, 3); at(c, 250, -276 + (r.calm ? 0 : Math.sin(r.t * 0.8) * 10), () => parcel(c, 66, 52, CARGO[d > 0 ? 0 : 3])); });
  // Falling with parachutes
  for (let i = 0; i < 6; i++) { const x = [-560, -230, 170, 420, 640, -30][i]; const y = -640 + ((r.t * 26 + i * 97) % 470); if (r.sees(x, 50)) at(c, x, y, () => { shape(c, 'M-34 -40 Q-34 -78 0 -78 Q34 -78 34 -40 Q23 -48 12 -40 Q0 -48 -12 -40 Q-23 -48 -34 -40Z', i % 2 ? '#ffffff' : '#ff9d7a', 3); line(c, [-32, -40, 0, -4, 32, -40], INK, 1.8); line(c, [0, -44, 0, -4], INK, 1.8); parcel(c, 34, 28, CARGO[i % 5], false); }, 1, r.calm ? 0 : Math.sin(r.t + i) * 0.08); }
  [[-1010, 0], [-300, 1], [330, 2], [1020, 3]].forEach(([x, n]) => r.sees(x, 80) && at(c, x, 0, () => { at(c, -30, 0, () => parcel(c, 58, 48, CARGO[n])); at(c, 34, 0, () => parcel(c, 62, 40, CARGO[(n + 2) % 5])); at(c, 2, -44, () => parcel(c, 50, 38, CARGO[(n + 4) % 5])); }));
  // The quay is a belt
  mist(c, r, '#eafff4', 0.62);
  rect(c, r.x0, 0, r.x1 - r.x0, 420, '#1f4a54'); rect(c, r.x0, 0, r.x1 - r.x0, 26, '#4d5a72'); const run = r.calm ? 0 : (r.t * 40) % 60;
  cells(r.x0, r.x1, 60, (x) => { poly(c, [x + run, 3, x + 16 + run, 3, x + 30 + run, 13, x + 16 + run, 23, x + run, 23, x + 14 + run, 13], '#7fdca0'); });
  cells(r.x0, r.x1, 74, (x) => { disc(c, x + 37, 44, 16, '#8fa0b8', 3); disc(c, x + 37, 44, 5, '#4d5a72'); }); rect(c, r.x0, 62, r.x1 - r.x0, 8, '#f2bd3e');
  line(c, [r.x0, 1, r.x1, 1], INK, 3.4); line(c, [r.x0, 26, r.x1, 26], INK, 3);
}
export function downloadsFace(c, x, y, w, h, p) {
  hang(c, x, y, w); slab(c, x, y, w, 12, '#e8b878', '#ffe2b0', 3);
  for (const k of [0.08, 0.46, 0.84]) rect(c, x + w * k, y + 12, w * 0.09, h - 8, '#c08a4c', 2.6); rect(c, x + 4, y + h - 1, w - 8, 8, '#d9a566', 2.6, INK, 2);
}

// --- 4 Firewall: a wall of furnaces ----------------------------------------------------------------
function bricks(c, w, h, base, joint, tint) { rect(c, 0, 0, w, h, joint); for (let r = 0; r * 30 < h; r++) for (let i = -1; i * 72 < w; i++) { const n = r * 7 + i; rect(c, i * 72 + (r % 2) * 36 + 2, r * 30 + 2, 68, 26, chance(n, 5) > 0.8 ? tint : base, 0, INK, 3); } }
export function firewall(c, r) {
  cells(r.x0, r.x1, 576, (x) => stamp(c, 'draft bricks', x, TOP, 576, 720, 1, (s) => bricks(s, 576, 720, '#d99a74', '#b9775a', '#e6b08a')));
  rect(c, r.x0, TOP, r.x1 - r.x0, 330, 'rgba(110, 40, 48, 0.4)');
  for (const x of [-900, -450, 0, 450, 900]) if (r.sees(x, 170)) at(c, x, 0, () => {
    shape(c, 'M-128 0 V-190 Q-128 -318 0 -318 Q128 -318 128 -190 V0Z', '#8a94a8', 4); shape(c, 'M-104 0 V-186 Q-104 -292 0 -292 Q104 -292 104 -186 V0Z', '#431624', 4);
    c.save(); c.beginPath(); c.rect(-102, -250, 204, 250); c.clip();
    [['#8a2f2c', 1, 190], ['#c2502e', 0.74, 140], ['#e8893a', 0.46, 88]].forEach(([k, s, h], n) => { c.beginPath(); c.moveTo(-104, 0); for (let i = 0; i <= 8; i++) { const lick = r.calm ? 0 : Math.sin(r.t * (3 + n) + i * 1.7 + x) * 14; c.quadraticCurveTo(-104 + i * 26 - 13, -h * (i % 2 ? 1 : 0.62) - lick, -104 + i * 26, -h * (i % 2 ? 0.45 : 0.7)); } c.lineTo(104, 0); c.closePath(); c.fillStyle = k; c.fill(); });
    c.restore();
    for (let i = -3; i <= 3; i++) line(c, [i * 30, 0, i * 30, -Math.sqrt(Math.max(0, 1 - (i * 30 / 118) ** 2)) * 104 - 186], '#2b2433', 7); for (const y of [-60, -150]) line(c, [-102, y, 102, y], '#2b2433', 7);
    halo(c, 0, -90, 170, '#ff9d3e', 0.22);
  });
  [-675, -225, 225, 675].forEach((x, i) => r.sees(x, 60) && at(c, x, 0, () => { rect(c, -44, -400, 88, 400, '#c98866', 3.5); rect(c, -54, -416, 108, 20, '#8a94a8', 3.5); rect(c, -54, -18, 108, 18, '#8a94a8', 3.5); if (i % 2) { disc(c, 0, -300, 28, '#e2574c', 3.5); disc(c, 0, -300, 9, '#ffd23e', 2.5); line(c, [26, -274, 32, -262], INK, 4); word(c, 'RING ME', 0, -252, F(11), '#5a1f24'); } else { disc(c, 0, -280, 34, null, 13, '#d9433e'); disc(c, 0, -280, 34, null, 3); disc(c, 0, -280, 12, '#f2cc5c', 3); line(c, [30, -262, 34, -200], '#d9433e', 8); } }));
  mist(c, r, '#ffe6cc', 0.55);
  rect(c, r.x0, 0, r.x1 - r.x0, 420, '#5a3440'); cells(r.x0, r.x1, 128, (x, i) => { rect(c, x + 2, 3, 124, 34, i % 2 ? '#a9b0c0' : '#959db0', 3, INK, 4); if (i % 3 === 0) for (let k = 0; k < 6; k++) rect(c, x + 18 + k * 16, 10, 8, 20, '#3a2430', 0, INK, 3); }); cells(r.x0, r.x1, 96, (x, i) => rect(c, x + 2, 44 + (i % 2) * 6, 90, 30, '#6e4450', 0, INK, 4));
  line(c, [r.x0, 1, r.x1, 1], INK, 3.4);
}
export function firewallFace(c, x, y, w, h, p) {
  hang(c, x, y, w, '#4a3a48'); slab(c, x, y, w, h + 4, '#3a4256', null, 3);
  c.save(); c.beginPath(); c.rect(x + 2, y + 2, w - 4, 9); c.clip(); for (let q = x - 10; q < x + w; q += 26) poly(c, [q, y + 11, q + 10, y + 1, q + 23, y + 1, q + 13, y + 11], '#ffd23e'); c.restore();
  for (let q = x + 14; q < x + w - 6; q += 30) disc(c, q, y + h - 3, 3, '#9aa6bd', 1.4);
}

// --- 5 Blue Screen: where the Titan came through --------------------------------------------------
const oops = (c, w, h) => { rect(c, 0, 0, w, h, '#f4f6fb', 3, INK, 6); rect(c, 0, 0, w, 20, '#ff6b6b', 3, INK, 6); disc(c, w - 14, 10, 5, '#ffffff', 1.6); disc(c, 26, h / 2 + 10, 13, '#ff6b6b', 2.6); line(c, [21, h / 2 + 5, 31, h / 2 + 15], '#ffffff', 3.4); line(c, [31, h / 2 + 5, 21, h / 2 + 15], '#ffffff', 3.4); line(c, [50, h / 2 + 3, w - 14, h / 2 + 3], '#a9b4cc', 4); line(c, [50, h / 2 + 15, w - 34, h / 2 + 15], '#a9b4cc', 4); };
export function crash(c, r) {
  cells(r.x0, r.x1, 74, (x) => { line(c, [x, TOP, x, 0], 'rgba(160, 200, 255, 0.13)', 2); }); for (let y = -660; y < 0; y += 74) line(c, [r.x0, y, r.x1, y], 'rgba(160, 200, 255, 0.13)', 2);
  for (const [x, y, n] of [[-1000, -470, 5], [-560, -380, 6], [460, -400, 6], [900, -480, 5]]) if (r.sees(x, 200)) for (let i = 0; i < n; i++) line(c, [x, y + i * 24, x + 60 + chance(i, x) * 190, y + i * 24], 'rgba(214, 230, 255, 0.5)', 7);
  // The hole a fist made
  at(c, 0, -330, () => {
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + 0.1; const l = 250 + chance(i, 4) * 230; line(c, [Math.cos(a) * 130, Math.sin(a) * 120, Math.cos(a + 0.09) * l * 0.62, Math.sin(a + 0.09) * l * 0.55, Math.cos(a) * l, Math.sin(a) * l * 0.85], '#cfe2ff', 5 - (i % 3)); }
    const pts = []; for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; const q = (i % 2 ? 196 : 146) + chance(i, 8) * 30; pts.push(Math.cos(a) * q, Math.sin(a) * q * 0.86); } poly(c, pts, '#e8f1ff', 4); poly(c, pts.map((v) => v * 0.8), '#0b1445', 4);
    for (let i = 0; i < 26; i++) disc(c, (chance(i, 3) - 0.5) * 210, (chance(i, 6) - 0.5) * 180, 1.5 + chance(i, 2) * 2.4, i % 4 ? '#9fc0ff' : '#ffe27a');
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + r.t * 0.12; at(c, Math.cos(a) * (240 + i * 14), Math.sin(a) * (150 + i * 9), () => poly(c, [-16, -10, 14, -16, 18, 10, -8, 16], i % 2 ? '#7fa8ff' : '#dbe8ff', 3), 1, a * 1.7); }
  });
  // Rubble of messages, a plug that was pulled
  for (const [x, list] of [[-860, [[-90, -70, -0.05], [30, -66, 0.09], [-40, -134, 0.03]]], [830, [[-110, -66, -0.08], [10, -72, 0.05], [-50, -138, -0.04]]], [-330, [[-60, -58, 0.12]]], [360, [[-60, -58, -0.13]]]]) if (r.sees(x, 170)) at(c, x, 0, () => list.forEach(([a, b, q]) => at(c, a, b, () => oops(c, 140, 70), 1, q)));
  if (r.sees(-1060, 60)) at(c, -1060, 0, () => { poly(c, [0, -120, 66, -4, -66, -4], '#ffd23e', 4); rect(c, -6, -82, 12, 42, INK, 0, INK, 4); disc(c, 0, -24, 7, INK); });
  if (r.sees(560, 90)) { shape(c, 'M700 0 Q660 -60 600 -30 T500 -20', null, 13, INK); shape(c, 'M700 0 Q660 -60 600 -30 T500 -20', null, 7, '#e9edf7'); at(c, 498, -22, () => { rect(c, -46, -20, 42, 40, '#ff9d2e', 3.5, INK, 6); rect(c, -64, -13, 18, 7, '#c9d3e0', 2.4); rect(c, -64, 7, 18, 7, '#c9d3e0', 2.4); }); }
  mist(c, r, '#dce9ff', 0.55);
  rect(c, r.x0, 0, r.x1 - r.x0, 420, '#14309a'); cells(r.x0, r.x1, 150, (x, i) => { poly(c, [x + 3, 3, x + 146, 3, x + 138 + (i % 2) * 8, 34, x + 74, 40, x + 6 + (i % 3) * 5, 32], i % 2 ? '#e8f1ff' : '#cfe2ff', 3); if (i % 3 === 0) line(c, [x + 40, 4, x + 58, 18, x + 48, 34], '#8fb4f2', 3); });
  line(c, [r.x0, 1, r.x1, 1], INK, 3.4);
}
export function crashFace(c, x, y, w, h, p) {
  if (p.axis) hang(c, x, y, w, 'rgba(214, 230, 255, 0.6)');
  slab(c, x, y, w, h + 6, '#f4f6fb', null, 5); rect(c, x + 1.6, y + 1.6, w - 3.2, 10, '#ff6b6b', 0, INK, 4); line(c, [x + 2, y + 12, x + w - 2, y + 12], INK, 2);
  line(c, [x + w * 0.62, y + 12, x + w * 0.66, y + 19, x + w * 0.63, y + h + 5], INK, 2.2); line(c, [x + 12, y + 20, x + w * 0.45, y + 20], '#a9b4cc', 3.4); disc(c, x + w - 11, y + 7, 3.2, '#ffffff', 1.4);
}
export const ROOMS_A = {
  desktop: { draw: desktop, face: desktopFace, solid: true, sky: [0, '#7cc8f2', 0.6, '#c9e8f8', 1, '#fff0d0'], sign: 'DESKTOP://MORNING — SOMEBODY LEFT IT ON ALL NIGHT', ink: '#1f5a80' },
  animate: { draw: animate, face: animateFace, solid: true, sky: [0, '#f3e4c2', 1, '#e2c99a'], sign: 'FILM://TIMELINE — FRAME 1 OF 34 IS MISSING', ink: '#7a5a2a' },
  downloads: { draw: downloads, face: downloadsFace, solid: true, sky: [0, '#1f6f7a', 0.55, '#5fb8a8', 1, '#ffe0b0'], sign: 'PORT://DOWNLOADS — PLEASE SIGN HERE', ink: '#e9fbf2' },
  firewall: { draw: firewall, face: firewallFace, solid: true, sky: [0, '#8a4a44', 1, '#d99a74'], sign: 'WALL://FURNACES — DO NOT POKE', ink: '#ffe0b0' },
  bsod: { draw: crash, face: crashFace, solid: true, sky: [0, '#1b3fc4', 1, '#3f74f0'], sign: 'SCREEN://BLUE — SOMETHING BIG CAME THROUGH', ink: '#dbe8ff' }
};
