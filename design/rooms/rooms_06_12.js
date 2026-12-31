// Draft rooms 6 to 9, 11 and 12.
import { INK, PAPER, at, cells, chance, disc, line, poly, rect, shape, stamp, word } from '/3d/js/pen.js?v=1.0';
import { F, S, TAU, TOP, halo, hang, mist, runner, slab } from '/draft/a.js';

// --- 6 Recycle Bin: inside, looking up ------------------------------------------------------------
export const ball = (c, r, k = '#fbfaf4', q = 0) => { const p = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; const l = r * (0.86 + chance(i, 3 + q) * 0.28); p.push(Math.cos(a) * l, Math.sin(a) * l); } poly(c, p, k, 2.6); line(c, [-r * 0.5, -r * 0.1, -r * 0.05, -r * 0.45, r * 0.3, 0, r * 0.62, -r * 0.2], '#b9c0cc', 2.4); line(c, [-r * 0.3, r * 0.4, 0, r * 0.1, r * 0.35, r * 0.5], '#b9c0cc', 2.4); };
const HEAP = [[-1120, 64], [-1010, 46], [-900, 70], [-770, 50], [-660, 60], [-330, 44], [-250, 58], [240, 56], [340, 42], [640, 58], [760, 66], [880, 48], [990, 68], [1110, 56]];
export function bin(c, r) {
  cells(r.x0, r.x1, 86, (x, i) => { rect(c, x, TOP, 86, -TOP, i % 2 ? '#a5dcc4' : '#94cfb6'); rect(c, x, TOP, 9, -TOP, '#7dbda3'); });
  for (let y = -560; y < -40; y += 150) { rect(c, r.x0, y, r.x1 - r.x0, 14, '#7dbda3'); rect(c, r.x0, y, r.x1 - r.x0, 4, '#c5ecdc'); }
  // The way out, far above
  shape(c, 'M-560 -700 Q-470 -520 0 -508 Q470 -520 560 -700Z', '#eafbff', 5); shape(c, 'M-560 -700 Q-470 -500 0 -488 Q470 -500 560 -700', null, 16, '#5fa68a'); shape(c, 'M-560 -700 Q-470 -500 0 -488 Q470 -500 560 -700', null, 4);
  c.save(); c.globalAlpha *= 0.3; poly(c, [-300, -520, 300, -520, 560, 0, -560, 0], '#ffffff'); c.restore();
  for (let i = 0; i < 5; i++) { const y = -500 + ((r.t * 34 + i * 120) % 500); at(c, [-230, 120, 300, -90, 20][i] + (r.calm ? 0 : Math.sin(r.t + i * 2) * 24), y, () => ball(c, 13, '#fbfaf4', i), 1, r.t * 0.8 + i); }
  // What people throw away
  for (const [x, q] of HEAP) if (r.sees(x, 90)) at(c, x, -q * 0.62, () => ball(c, q, ['#fbfaf4', '#e9eef5', '#fff2c9'][q % 3], q % 7));
  if (r.sees(-530, 90)) at(c, -540, 0, () => { at(c, 0, -56, () => { rect(c, -46, -70, 92, 118, '#fffaf0', 3); at(c, -2, 30, () => runner(c, 1, '#8b93a8', 5), 1); poly(c, [46, -70, 20, -70, 46, -42], '#cfd6e4', 2.6); }, 1, -0.2); });
  if (r.sees(500, 110)) at(c, 500, 0, () => { at(c, -20, -26, () => { rect(c, -84, -12, 130, 24, '#ffb02e', 3.4); poly(c, [46, -12, 70, -4, 58, 0, 70, 6, 46, 12], '#ffe6b8', 3); rect(c, -108, -12, 24, 24, '#ff8fa3', 3.4, INK, 5); }, 1, -0.3); at(c, 74, -24, () => { shape(c, 'M-20 -22 Q-30 0 -20 22 Q0 12 20 22 Q30 0 20 -22 Q0 -12 -20 -22Z', '#fdf6e2', 3); shape(c, 'M-20 -22 Q-34 -40 0 -34 Q34 -40 20 -22 Q0 -12 -20 -22Z', '#e2574c', 3); shape(c, 'M-20 22 Q-34 36 0 32 Q34 36 20 22 Q0 12 -20 22Z', '#e2574c', 3); line(c, [2, -36, 8, -50], INK, 4); }); });
  if (r.sees(-60, 200)) at(c, 0, 0, () => { at(c, -110, -40, () => { disc(c, 0, 0, 44, '#c9d6f2', 3.4); disc(c, 0, 0, 32, null, 3, '#e6a6d8'); disc(c, 0, 0, 13, '#94cfb6', 3); }, 1, 0); at(c, 110, -34, () => { rect(c, -36, -34, 72, 72, '#4d6bb0', 3.4, INK, 4); rect(c, -20, -34, 40, 24, '#c9d3e0', 2.6); rect(c, -24, 4, 48, 34, '#fffaf0', 2.6); }, 1, 0.16); });
  mist(c, r, '#ffffff', 0.42);
  rect(c, r.x0, 0, r.x1 - r.x0, 420, '#6fae95'); for (let k = 3; k >= 0; k--) cells(r.x0, r.x1, 62, (x, i) => at(c, x + (k % 2) * 31 + 20, 26 + k * 34, () => ball(c, 34, ['#fbfaf4', '#e4ebf2', '#fff2c9'][((i + k) % 3 + 3) % 3], ((i % 5) + 5) % 5)), 40);
  rect(c, r.x0, -2, r.x1 - r.x0, 8, '#ffffff'); line(c, [r.x0, 1, r.x1, 1], INK, 3.4);
}
export function binFace(c, x, y, w, h, p) {
  if (p.axis) hang(c, x, y, w, 'rgba(40, 80, 66, 0.55)');
  slab(c, x, y, w, h + 2, '#f0a94a', '#ffd48a', 4); poly(c, [x + 12, y + 1, x + 22, y - 9, x + 66, y - 9, x + 76, y + 1], '#f0a94a', 3);
  for (let q = x + 10; q < x + w - 8; q += 16) line(c, [q, y + h - 4, q + 6, y + h - 9], '#b97a2c', 2.4);
}

// --- 7 Lava Core: the forge inside the chip --------------------------------------------------------
export function forge(c, r) {
  cells(r.x0, r.x1, 120, (x, i) => { rect(c, x, TOP, 120, -TOP, '#54202e'); rect(c, x + 18, TOP, 56, -TOP, '#6b2b38'); rect(c, x + 18, TOP, 8, -TOP, '#8a3c46'); });
  for (const y of [-520, -300, -90]) { rect(c, r.x0, y, r.x1 - r.x0, 26, '#3b1523'); cells(r.x0, r.x1, 60, (x) => disc(c, x + 30, y + 13, 5, '#8a3c46')); }
  // Lava runs down behind the pools
  for (const x of [-360, 360, -980, 980]) if (r.sees(x, 90)) at(c, x, 0, () => { halo(c, 0, -250, 260, '#ff7a2e', 0.42); rect(c, -52, -640, 104, 40, '#8a94a8', 3.6, INK, 6); rect(c, -38, -604, 76, 604, '#ff7a22'); for (let i = 0; i < 6; i++) { const y = -604 + ((r.t * 90 + i * 104) % 600); rect(c, -30 + (i % 3) * 22, y, 12, 54, '#ffc23e', 0, INK, 6); } line(c, [-38, -600, -38, 0], INK, 3.4); line(c, [38, -600, 38, 0], INK, 3.4); });
  // The core hangs in its chains
  const beat = r.calm ? 0.5 : 0.5 + 0.5 * Math.sin(r.t * 2.2);
  at(c, 0, -330, () => {
    for (const d of [-1, 1]) line(c, [d * 84, -96, d * 150, -400], '#3b1523', 12), line(c, [d * 84, -96, d * 150, -400], '#a9b0c0', 5);
    halo(c, 0, 0, 260, '#ff9a3e', 0.35 + beat * 0.25);
    for (let i = -3; i <= 3; i++) for (const d of [-1, 1]) { rect(c, i * 28 - 6, d > 0 ? 100 : -124, 12, 26, '#f2cc5c', 2.6); rect(c, d > 0 ? 100 : -124, i * 28 - 6, 26, 12, '#f2cc5c', 2.6); }
    rect(c, -104, -104, 208, 208, '#3d4a63', 4.4, INK, 14); rect(c, -82, -82, 164, 164, '#55678a', 3, INK, 9); disc(c, 0, 0, 58, '#7a2418', 4); disc(c, 0, 0, 46 + beat * 5, '#ff8a22'); disc(c, 0, 0, 28 + beat * 5, '#ffd24a');
    for (const [a, b] of [[-66, -66], [66, -66], [-66, 66], [66, 66]]) disc(c, a, b, 7, '#c9d3e0', 2.6);
  });
  for (const [x, n] of [[-760, 0], [740, 1]]) if (r.sees(x, 110)) at(c, x, 0, () => { if (n) { poly(c, [-66, -58, 72, -58, 96, -84, -40, -84, -66, -74], '#7b86a0', 4); poly(c, [-30, -58, 34, -58, 24, -22, -20, -22], '#5c6680', 4); poly(c, [-52, 0, 56, 0, 44, -24, -40, -24], '#7b86a0', 4); at(c, 34, -100, () => { rect(c, -7, -66, 14, 72, '#a8733f', 3); rect(c, -32, -88, 64, 34, '#c9d3e0', 3.6, INK, 4); }, 1, 0.5); } else { rect(c, -70, -92, 140, 92, '#7b86a0', 4, INK, 8); for (let i = 0; i < 3; i++) { disc(c, -40 + i * 40, -58, 16, '#fffaf0', 3); at(c, -40 + i * 40, -58, () => line(c, [0, 0, 0, -11], '#d9433e', 3), 1, Math.sin(r.t * 1.4 + i) * 0.9); } rect(c, -56, -30, 112, 16, '#431624', 3); rect(c, -54, -28, 108 * (0.4 + beat * 0.4), 12, '#ff8a22'); } });
  for (let i = 0; i < 16; i++) { const y = -((r.t * (34 + chance(i, 2) * 40) + i * 53) % 560); disc(c, -1050 + i * 140 + (r.calm ? 0 : Math.sin(r.t * 1.3 + i) * 16), y, 2.4 + chance(i, 5) * 3, '#ffc23e'); }
  mist(c, r, '#ffd3a8', 0.52);
  rect(c, r.x0, 0, r.x1 - r.x0, 420, '#2b1220'); cells(r.x0, r.x1, 118, (x, i) => { poly(c, [x + 4, 4, x + 112, 4, x + 106, 36, x + 60, 44, x + 9, 34], i % 2 ? '#8f7f96' : '#9c8ba2', 3.2); rect(c, x + 12, 7, 88, 5, '#c9b8cc', 0, INK, 2); if (i % 2) line(c, [x + 8, 56, x + 52, 64, x + 96, 54, x + 130, 66], '#ff7a22', 5); });
  line(c, [r.x0, 2, r.x1, 2], INK, 3.4);
  for (const p of r.pools) at(c, p.x, 0, () => { const w = p.width / 2 + 6; halo(c, 0, -10, w * 1.7, '#ff8a2e', 0.5); shape(c, `M${-w} -4 Q${-w * 0.5} -13 0 -5 T${w} -4 L${w - 10} 30 Q0 44 ${-w + 10} 30Z`, '#ff7a22', 4); for (let i = 0; i < 4; i++) { const b = (r.t * 0.7 + i / 4) % 1; disc(c, -w * 0.6 + i * w * 0.4, 14 - b * 16, 3 + b * 6, '#ffd24a', b > 0.7 ? 2 : 0); } });
}
export function forgeFace(c, x, y, w, h, p) {
  hang(c, x, y, w, '#a9b0c0'); halo(c, x + w / 2, y + h + 4, w * 0.5, '#ff7a22', 0.4);
  poly(c, [x, y, x + w, y, x + w - 9, y + h + 4, x + w * 0.6, y + h - 3, x + w * 0.3, y + h + 6, x + 8, y + h - 1], '#a493aa', 3.4); rect(c, x + 4, y + 2, w - 8, 6, '#eadff0', 0, INK, 3); line(c, [x + w * 0.2, y + h, x + w * 0.3, y + 11, x + w * 0.42, y + h - 5], '#ff8a22', 3);
}

// --- 8 Terminal: the room behind the prompt ----------------------------------------------------------
const reel = (c, x, y, a) => at(c, x, y, () => { disc(c, 0, 0, 46, '#e9efe2', 4); disc(c, 0, 0, 34, '#7a5a3e', 3); disc(c, 0, 0, 16, '#e9efe2', 3); for (let i = 0; i < 3; i++) at(c, 0, 0, () => rect(c, -4, -44, 8, 24, '#e9efe2', 2.6), 1, a + (i / 3) * TAU); });
export function terminal(c, r) {
  const a = r.calm ? 0 : r.t * 0.9;
  cells(r.x0, r.x1, 330, (x, i) => { const k = ((i % 3) + 3) % 3; rect(c, x, TOP, 330, -TOP, '#2f7a66'); rect(c, x + 8, -560, 314, 560, k === 1 ? '#3f9079' : '#388670', 3.4, '#1d5546', 6); if (Math.abs(x + 165) < 240) return;
    if (k === 0) { rect(c, x + 34, -500, 262, 190, '#245f50', 3, '#1d5546', 8); reel(c, x + 102, -404, a + i); reel(c, x + 228, -404, a * 1.3 + i); line(c, [x + 102, -358, x + 165, -330, x + 228, -358], '#7a5a3e', 4); }
    if (k !== 0) { rect(c, x + 34, -500, 262, 110, '#123b31', 3, '#1d5546', 8); for (let n = 0; n < 3; n++) line(c, [x + 54, -476 + n * 30, x + 80 + chance(n + i * 3, 4) * 190, -476 + n * 30], '#7ef0b8', 6); }
    for (let n = 0; n < 12; n++) { const on = (Math.floor(r.t * 1.6) + n * 5 + i * 3) % 7 < 3; disc(c, x + 56 + (n % 6) * 44, -262 + Math.floor(n / 6) * 40, 10, on ? ['#ffd23e', '#ff7a5c', '#8dffb5'][n % 3] : '#1d5546', 2.6, '#1d5546'); }
    if (k === 2) { rect(c, x + 54, -170, 222, 34, '#fff3cf', 3, '#1d5546'); for (let n = 0; n < 11; n++) if (chance(n, i + 9) > 0.35) rect(c, x + 66 + n * 19, -162, 8, 17, '#2f7a66'); } else for (let n = 0; n < 5; n++) rect(c, x + 60 + n * 44, -176, 24, 44, '#245f50', 2.6, '#1d5546', 4), rect(c, x + 66 + n * 44, -176 + ((n + i) % 2) * 22 + 3, 12, 16, '#e9efe2', 0, INK, 3); });
  // The big screen the prompt lives in
  at(c, 0, -248, () => { poly(c, [-60, 130, 60, 130, 86, 248, -86, 248], '#d9cfae', 4); rect(c, -226, -150, 452, 290, '#efe6c6', 4.6, INK, 34); rect(c, -196, -124, 392, 226, '#0f3a2f', 4, INK, 26); halo(c, 0, -10, 210, '#38c98a', 0.35); for (let y = -108; y < 96; y += 12) line(c, [-184, y, 184, y], 'rgba(126, 240, 184, 0.09)', 2); disc(c, 192, 121, 7, '#ff7a5c', 2.6); word(c, 'WHO ARE YOU?', -96, 122, F(12), '#8a7c50'); });
  // Paper tape over everything
  shape(c, 'M-1160 -596 Q-900 -520 -640 -598 T-120 -600 T400 -596 T920 -600 T1300 -590', null, 26, '#fff3cf'); shape(c, 'M-1160 -596 Q-900 -520 -640 -598 T-120 -600 T400 -596 T920 -600 T1300 -590', null, 2, '#c7b88a');
  mist(c, r, '#d9f7e8', 0.58);
  rect(c, r.x0, 0, r.x1 - r.x0, 420, '#123b31');
  'QWERTYUIOPASDFGHJKLZXCVBNM'.split('').length && cells(r.x0, r.x1, 66, (x, i) => { const L = 'QWERTYUIOPASDFGHJKLZXCVBNM'; const n = ((i % 26) + 26) % 26; rect(c, x + 3, 3, 60, 48, '#c9bd93', 3, INK, 8); rect(c, x + 7, 3, 52, 38, '#f7efd2', 0, INK, 7); word(c, L[n], x + 33, 23, S(19), '#3d4a3f'); rect(c, x + 36, 58, 60, 48, '#b8ac82', 3, INK, 8); rect(c, x + 40, 58, 52, 38, '#e6dcba', 0, INK, 7); word(c, L[(n + 11) % 26], x + 66, 78, S(18), '#6d7363'); });
  line(c, [r.x0, 2, r.x1, 2], INK, 3.4);
}
export function terminalFace(c, x, y, w, h, p) {
  hang(c, x, y, w, '#1d3f36'); slab(c, x, y, w, h + 10, '#c9bd93', null, 8); rect(c, x + 6, y + 1.8, w - 12, h, '#fbf5dd', 0, INK, 7); word(c, ['SHIFT', 'ENTER', 'SPACE'][Math.round(w) > 300 ? 2 : p.x < 0 ? 0 : 1], x + w / 2, y + h * 0.55 + 1, S(12), '#6d7363');
}

// --- 9 ViraBot Nexus: the laboratory --------------------------------------------------------------------
const jar = (c, w, h, k, t, i) => { rect(c, -w / 2, -h, w, h, 'rgba(255, 220, 240, 0.35)', 3.4, INK, 12); rect(c, -w / 2 + 4, -h * 0.76, w - 8, h * 0.76 - 4, k, 0, INK, 9); rect(c, -w / 2 - 5, -h - 9, w + 10, 15, '#8a94a8', 3, INK, 4); at(c, 0, -h * 0.4 + Math.sin(t * 1.3 + i) * 5, () => { for (const d of [-1, 1]) for (const q of [-0.5, 0.1, 0.7]) line(c, [d * w * 0.16, 0, d * w * 0.33, q * w * 0.3], INK, 3); disc(c, 0, 0, w * 0.21, '#fff6fb', 3); disc(c, Math.sin(t * 0.7 + i) * w * 0.07, 1, w * 0.105, '#d6336c'); disc(c, Math.sin(t * 0.7 + i) * w * 0.07, 1, w * 0.045, INK); }); rect(c, -w / 2 + 8, -h + 12, 6, h * 0.5, 'rgba(255, 255, 255, 0.7)', 0, INK, 3); };
export function lab(c, r) {
  cells(r.x0, r.x1, 82, (x, i) => { for (let k = 0; k < 9; k++) rect(c, x + 2, -78 - k * 82, 78, 78, (i + k) % 2 ? '#dcb3d6' : '#d6a9cf', 0, INK, 6); }); rect(c, r.x0, TOP, r.x1 - r.x0, 220, 'rgba(110, 50, 120, 0.35)');
  // The mother of them, in the middle of her wires
  for (const [x, y] of [[-1000, -640], [-640, -700], [-260, -700], [260, -700], [640, -700], [1000, -640], [-560, -420], [560, -420]]) shape(c, `M0 -372 Q${x * 0.5} ${y * 0.55 - 60} ${x} ${y}`, null, 11, INK), shape(c, `M0 -372 Q${x * 0.5} ${y * 0.55 - 60} ${x} ${y}`, null, 6, x < 0 ? '#ff7ab0' : '#7a5fd6');
  at(c, 0, -376, () => { for (let i = 0; i < 8; i++) { const d = i < 4 ? -1 : 1; const q = i % 4; const s = r.calm ? 0 : Math.sin(r.t * 1.6 + i) * 6; line(c, [d * 70, -30 + q * 22, d * (140 + q * 6), -90 + q * 52 + s, d * (182 - q * 10), -20 + q * 48], INK, 11); line(c, [d * 70, -30 + q * 22, d * (140 + q * 6), -90 + q * 52 + s, d * (182 - q * 10), -20 + q * 48], '#e05a92', 5); } disc(c, 0, 0, 92, '#7a2a56', 5); disc(c, 0, 0, 72, '#fff6fb', 4); const e = r.calm ? 0 : Math.sin(r.t * 0.6) * 16; disc(c, e, 4, 40, '#e0407a', 4); disc(c, e, 4, 19, INK); disc(c, e - 12, -10, 9, '#ffffff'); shape(c, 'M-84 -36 Q0 -104 84 -36 Q0 -66 -84 -36Z', '#a13a70', 4); });
  // Shelves of small ones
  for (const x of [-820, 820]) if (r.sees(x, 190)) at(c, x, 0, () => { for (const y of [-120, -290]) rect(c, -170, y, 340, 13, '#fdfdff', 3.4); line(c, [-162, 0, -162, -310], INK, 9); line(c, [162, 0, 162, -310], INK, 9); line(c, [-162, 0, -162, -310], '#c9d3e0', 4); line(c, [162, 0, 162, -310], '#c9d3e0', 4); [-105, -5, 98].forEach((q, i) => { at(c, q, -120, () => jar(c, 74, 98, ['#f58ab8', '#a58cf0', '#8fe0c4'][i], r.t, i + x)); if (i !== 1) at(c, q, -290, () => jar(c, 62, 80, ['#8fe0c4', '', '#f58ab8'][i], r.t, i * 3 + x)); }); });
  if (r.sees(-420, 90)) at(c, -420, 0, () => { rect(c, -62, -16, 124, 16, '#3d4a63', 3.4, INK, 5); shape(c, 'M30 -16 Q78 -100 8 -146', null, 17, INK); shape(c, 'M30 -16 Q78 -100 8 -146', null, 10, '#8a94a8'); rect(c, -38, -62, 74, 11, '#c9d3e0', 3); at(c, -8, -132, () => { rect(c, -13, -44, 26, 80, '#5c6b86', 3.4, INK, 5); rect(c, -9, 36, 18, 18, '#f2cc5c', 3); rect(c, -17, -58, 34, 15, '#3d4a63', 3, INK, 4); }, 1, -0.3); });
  if (r.sees(420, 80)) at(c, 420, 0, () => { rect(c, -64, -10, 128, 10, '#8a94a8', 3); [['#8fe0c4', -40, 66], ['#f58ab8', 0, 92], ['#ffd76a', 40, 58]].forEach(([k, x, h], i) => { poly(c, [x - 8, -h, x + 8, -h, x + 8, -h * 0.55, x + 24, -12, x - 24, -12, x - 8, -h * 0.55], 'rgba(255, 255, 255, 0.55)', 3); poly(c, [x - 13, -h * 0.38, x + 13, -h * 0.38, x + 21, -14, x - 21, -14], k); const b = (r.t * 0.6 + i * 0.4) % 1; disc(c, x, -h - b * 40, 4 + b * 5, null, 2.4, k); }); });
  mist(c, r, '#fff4fb', 0.55);
  rect(c, r.x0, 0, r.x1 - r.x0, 420, '#6a3a68'); cells(r.x0, r.x1, 84, (x, i) => { rect(c, x + 2, 3, 80, 34, i % 2 ? '#fbe9f3' : '#e7bfdb', 3, INK, 4); rect(c, x + 44, 42, 80, 30, i % 2 ? '#a86c9c' : '#94598a', 0, INK, 4); });
  line(c, [r.x0, 2, r.x1, 2], INK, 3.4);
}
export function labFace(c, x, y, w, h, p) {
  hang(c, x, y, w, '#5a2f58'); slab(c, x, y, w, 13, '#fdfdff', '#ffffff', 4); rect(c, x + 2, y + 9, w - 4, 4, '#d6336c');
  for (let q = x + 22, i = 0; q < x + w - 14; q += 30, i++) { rect(c, q - 6, y + 13, 12, h + (i % 3) * 5, 'rgba(255, 255, 255, 0.75)', 2.4, INK, 6); rect(c, q - 4.4, y + 20, 8.8, h - 9 + (i % 3) * 5, ['#8fe0c4', '#f58ab8', '#ffd76a'][i % 3], 0, INK, 4); }
}

// --- 11 Command Realm: the throne hall of a king on strings --------------------------------------------
export function hall(c, r) {
  rect(c, r.x0, TOP, r.x1 - r.x0, -TOP, '#5a3f95'); cells(r.x0, r.x1, 60, (x, i) => { for (let y = -660; y < -120; y += 66) at(c, x + ((y / 66) % 2 ? 30 : 0), y, () => poly(c, [0, -11, 8, 0, 0, 11, -8, 0], '#694ba8')); });
  rect(c, r.x0, -118, r.x1 - r.x0, 118, '#432c78'); rect(c, r.x0, -126, r.x1 - r.x0, 11, '#e0a52e', 3);
  for (const x of [-820, -420, 420, 820]) if (r.sees(x, 120)) at(c, x, 0, () => { rect(c, -92, -420, 184, 296, '#3a2466', 4, INK, 4); shape(c, 'M-92 -418 Q0 -520 92 -418Z', '#3a2466', 4); shape(c, 'M-72 -128 V-402 Q0 -478 72 -402 V-128Z', Math.abs(x) > 600 ? '#ffcf87' : '#ff9d8a', 3); line(c, [0, -446, 0, -128], '#3a2466', 9); line(c, [-72, -290, 72, -290], '#3a2466', 9); });
  for (const x of [-1080, -620, 620, 1080]) if (r.sees(x, 60)) at(c, x, 0, () => { rect(c, -30, -560, 60, 560, '#f0d9b0', 4); for (const q of [-14, 0, 14]) line(c, [q, -540, q, -30], '#d2b47f', 4); rect(c, -44, -582, 88, 28, '#e0a52e', 4, INK, 5); rect(c, -44, -26, 88, 26, '#e0a52e', 4, INK, 5); });
  for (const d of [-1, 1]) if (r.sees(d * 250, 130)) at(c, d * 250, 0, () => { c.scale(d, 1); shape(c, 'M-70 -640 H92 Q104 -360 40 -210 Q66 -120 60 0 H-4 Q24 -160 -12 -230 Q-58 -420 -70 -640Z', '#c2364a', 4); for (const q of [0, 34, 66]) shape(c, `M${q} -636 Q${q + 10} -380 ${q * 0.4} -230`, null, 3.4, '#8f2036'); rect(c, -26, -238, 72, 17, '#ffc62e', 3.4, INK, 7); });
  // The hand that will not let go
  const s = r.calm ? 0 : Math.sin(r.t * 1.1) * 0.06;
  at(c, 0, -610, () => { rect(c, -128, -10, 256, 20, '#a8733f', 4, INK, 7); at(c, 0, 0, () => rect(c, -10, -72, 20, 130, '#a8733f', 4, INK, 7)); for (const q of [-110, -40, 40, 110]) line(c, [q, 10, q * 0.55, 330], '#fff3d6', 2.6); shape(c, 'M-46 -88 Q-60 -30 -42 -12 Q-30 -30 -22 -12 Q-10 -34 0 -12 Q12 -34 22 -12 Q34 -30 44 -14 Q60 -40 46 -88Z', '#2b2140', 4); }, 1, s);
  at(c, 0, 0, () => { poly(c, [-170, 0, -146, -26, 146, -26, 170, 0], '#e0a52e', 4); poly(c, [-138, -26, -120, -50, 120, -50, 138, -26], '#ffd76a', 4); rect(c, -74, -250, 148, 200, '#e0a52e', 4.4, INK, 12); rect(c, -56, -232, 112, 122, '#c2364a', 3.4, INK, 9); for (const [x, y] of [[-28, -200], [28, -200], [0, -170], [-28, -140], [28, -140]]) disc(c, x, y, 4.6, '#ffd76a', 2); rect(c, -86, -110, 172, 62, '#c2364a', 4, INK, 10); for (const d of [-1, 1]) { rect(c, d * 86 - 14, -136, 28, 90, '#ffd76a', 4, INK, 8); disc(c, d * 74, -262, 15, '#ffd76a', 4); } poly(c, [-52, -250, -60, -310, -26, -280, 0, -326, 26, -280, 60, -310, 52, -250], '#ffd23e', 4.4); for (const [x, k] of [[-28, '#5fc4ff'], [0, '#ff6b8a'], [28, '#7ed957']]) disc(c, x, -264, 6.4, k, 2.6); });
  c.save(); c.globalAlpha *= 0.26; rect(c, -180, -330, 360, 330, '#5a3f95'); c.restore();
  [[-600, '↻'], [-1010, '▶'], [600, '↻'], [1010, '▶']].forEach(([x, t]) => r.sees(x - 0, 50) && at(c, x > 0 ? x - 85 : x + 85, -350, () => { poly(c, [-34, -60, 34, -60, 34, 56, 0, 32, -34, 56], '#ffc62e', 3.6); word(c, t, 0, -10, S(38), '#432c78'); }));
  mist(c, r, '#efe2ff', 0.5);
  rect(c, r.x0, 0, r.x1 - r.x0, 420, '#2f1d56'); cells(r.x0, r.x1, 96, (x, i) => { poly(c, [x, 3, x + 96, 3, x + 84, 40, x - 12, 40], i % 2 ? '#f6e6c4' : '#c9a5e0', 3); }); rect(c, r.x0, 40, r.x1 - r.x0, 12, '#e0a52e', 3);
  line(c, [r.x0, 2, r.x1, 2], INK, 3.4);
}
export function hallFace(c, x, y, w, h, p) {
  hang(c, x, y, w, '#ffd76a'); slab(c, x, y, w, h, '#ffc62e', '#fff0b0', 4); rect(c, x + w * 0.2, y, w * 0.6, h + 9, '#d6405a', 3); for (let q = x + w * 0.2 + 5; q < x + w * 0.8 - 2; q += 12) line(c, [q, y + h + 9, q, y + h + 16], '#ffd76a', 3);
}

// --- 12 Glitch Browser: a street of tabs -----------------------------------------------------------------
const tabHouse = (c, w, h, k, dark, sign, on) => { const p = `M${-w / 2 - 16} 0 V${-h + 46} H${-w / 2 - 16} Q${-w / 2} ${-h + 46} ${-w / 2} ${-h + 24} Q${-w / 2} ${-h} ${-w / 2 + 26} ${-h} H${w / 2 - 26} Q${w / 2} ${-h} ${w / 2} ${-h + 24} Q${w / 2} ${-h + 46} ${w / 2 + 16} ${-h + 46} V0Z`; at(c, 7, 0, () => shape(c, p, '#49e0f0')); at(c, -7, 0, () => shape(c, p, '#ff5aa8')); shape(c, p, k, 3.6); disc(c, -w / 2 + 28, -h + 22, 8, dark, 2.4); line(c, [-w / 2 + 46, -h + 22, w / 2 - 50, -h + 22], dark, 6); line(c, [w / 2 - 32, -h + 16, w / 2 - 20, -h + 28], INK, 3); line(c, [w / 2 - 20, -h + 16, w / 2 - 32, -h + 28], INK, 3); for (let y = -h + 76; y < -150; y += 60) for (let x = -w / 2 + 18; x < w / 2 - 24; x += 52) rect(c, x, y, 34, 36, chance(x + y, w) > 0.45 ? '#fff0a8' : dark, 2.6, INK, 4); rect(c, -28, -92, 56, 92, on ? '#fff0a8' : '#3a2a5e', 3.4, INK, 5); disc(c, 18, -46, 4, INK); rect(c, -w / 2 + 10, -136, w - 20, 26, '#2a1d4e', 3, INK, 5); word(c, sign, 0, -122, F(14), on ? '#ffe27a' : '#ff9dc6'); };
export function street(c, r) {
  disc(c, -240, -330, 96, '#ffe3a0'); for (let i = 0; i < 5; i++) rect(c, -350, -300 + i * 17, 220, 5 + i * 1.5, '#f58aa8');
  for (let i = 0; i < 30; i++) rect(c, -1100 + chance(i, 2) * 2200, -690 + chance(i, 5) * 240, 5, 5, '#ffe9ff');
  [[-1080, 180, 330], [-700, 150, 420], [-360, 170, 300], [-20, 160, 450], [330, 180, 340], [690, 160, 430], [1050, 190, 320]].forEach(([x, w, h]) => r.sees(x, w) && rect(c, x - w / 2, -h, w, h, '#a8569c', 0, INK, 10));
  [[-900, 236, 330, '#ff9dc0', '#b04f86', 'NOT FOUND', 0], [-600, 206, 280, '#8fd3ff', '#3f7fc0', 'THIS WAY', 1], [-150, 214, 310, '#c9a8ff', '#6f4fc0', '404', 0], [160, 200, 262, '#ffd08a', '#c07a2e', 'REAL TAB?', 1], [600, 226, 330, '#8fe0c0', '#2f8f78', 'NOT ME', 0], [900, 230, 286, '#ff9dc0', '#b04f86', 'TRY ME', 1]].forEach(([x, w, h, k, d, s, on], i) => { if (!r.sees(x, w)) return; const j = !r.calm && Math.sin(r.t * 2 + i * 9) > 0.94 ? 9 : 0; at(c, x + j, 0, () => tabHouse(c, w, h, k, d, s, on)); });
  for (const x of [-420, 385, -1090, 1090]) if (r.sees(x, 60)) at(c, x, 0, () => { line(c, [0, 0, 0, -190], INK, 12); line(c, [0, 0, 0, -190], '#6f5fae', 6); halo(c, 0, -212, 90, '#fff0a8', 0.6); disc(c, 0, -212, 21, '#fff6cf', 3.6); rect(c, -14, -8, 28, 8, '#6f5fae', 3); });
  mist(c, r, '#fff0fa', 0.5);
  rect(c, r.x0, 0, r.x1 - r.x0, 420, '#38246b'); rect(c, r.x0, 0, r.x1 - r.x0, 54, '#5b44a0'); rect(c, r.x0, 0, r.x1 - r.x0, 7, '#ffb0d8');
  cells(r.x0, r.x1, 520, (x) => { rect(c, x + 8, 13, 500, 32, '#fdfaff', 3.4, INK, 16); at(c, x + 30, 29, () => { rect(c, -7, -2, 14, 11, '#6f4fc0', 2, INK, 2); disc(c, 0, -4, 5, null, 2.4, '#6f4fc0'); }); word(c, 'way://home/home/home/home', x + 48, 30, S(15), '#6a5a92', 'left'); disc(c, x + 484, 29, 9, null, 3, '#6f4fc0'); });
  line(c, [r.x0, 2, r.x1, 2], INK, 3.4); cells(r.x0, r.x1, 100, (x) => rect(c, x + 10, 78, 56, 7, '#ffe27a', 0, INK, 3));
}
export function streetFace(c, x, y, w, h, p) {
  if (p.axis) hang(c, x, y, w, '#ffe9ff');
  rect(c, x - 4, y + 2, w, h, '#ff5aa8', 0, INK, 6); rect(c, x + 4, y + 2, w, h, '#49e0f0', 0, INK, 6); slab(c, x, y, w, h + 2, '#fdfaff', null, 7); rect(c, x + 7, y + 6, 58, h - 7, '#c9a8ff', 2.4, INK, 5); disc(c, x + w - 15, y + 12, 5.4, null, 2.6, '#d6336c'); line(c, [x + 78, y + 13, x + w - 34, y + 13], '#c9c0e0', 5);
}
export const ROOMS_B = {
  recycle: { draw: bin, face: binFace, solid: true, sky: [0, '#c5ecdc', 1, '#94cfb6'], sign: 'BIN://INSIDE — NOTHING HERE IS REALLY GONE', ink: '#2c6b54' },
  lava_core: { draw: forge, face: forgeFace, solid: true, sky: [0, '#54202e', 1, '#6b2b38'], sign: 'CORE://FORGE — IT BREATHES', ink: '#ffc98a' },
  terminal: { draw: terminal, face: terminalFace, solid: true, sky: [0, '#2f7a66', 1, '#3f9079'], sign: 'ROOM://BEHIND_THE_PROMPT — TWO CURSORS, ONE KEYBOARD', ink: '#d5ffe8' },
  virabot: { draw: lab, face: labFace, solid: true, sky: [0, '#b98ab8', 1, '#dcb3d6'], sign: 'LAB://VIRABOTS — DO NOT TAP THE GLASS', ink: '#5a1f4a' },
  command_realm: { draw: hall, face: hallFace, solid: true, sky: [0, '#4b2f78', 1, '#5a3f95'], sign: 'HALL://THE_KING — STUCK ON REPEAT', ink: '#ffe27a' },
  browser_glitch: { draw: street, face: streetFace, solid: true, sky: [0, '#4a2f8f', 0.5, '#c25a9c', 1, '#ffb38a'], sign: 'STREET://TABS — ONE OF THEM IS REAL', ink: '#ffe9ff' }
};
