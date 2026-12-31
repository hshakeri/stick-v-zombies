// The building blocks of the game as drawings on a 64 x 64 field: what creative mode places,
// what stands around in the stages, and the floors that go with them. place_tiles.js adds
// them to its own, and both editions paint from there. Floors are seen from above, under
// red warning rings, so they stay quiet.
import { INK, PAPER, at, chance, disc, line, poly, rect, shape, word } from './pen.js?v=1.1';

/** A fringe of grass over the top edge. */
function fringe(c, blade, light) {
  c.beginPath();
  c.moveTo(-1, 17);
  for (let i = 0; i < 9; i++) c.quadraticCurveTo(i * 8 - 1, 2 - (i % 3) * 2, i * 8 + 3.5, 14 + (i % 2) * 6);
  c.lineTo(66, -2);
  c.lineTo(-2, -2);
  c.closePath();
  c.fillStyle = blade;
  c.fill();
  c.lineWidth = 2.5;
  c.strokeStyle = INK;
  c.stroke();
  for (let i = 0; i < 7; i++) line(c, [4 + i * 9, 2, 6 + i * 9, 8 + (i % 2) * 3], light, 2);
}
const CORNERS = Object.freeze([[5, 5], [59, 5], [5, 59], [59, 59]]);

export const BLOCK_TILES = Object.freeze({
  doodle_lawn(c) {
    rect(c, 0, 0, 64, 64, '#a8703f');
    for (let i = 0; i < 9; i++) line(c, [4 + ((i * 23) % 50), 24 + i * 4.4, 14 + ((i * 23) % 50), 22 + i * 4.4], '#8a5830', 2.2);
    for (let i = 0; i < 4; i++) disc(c, 10 + i * 15, 36 + ((i * 13) % 22), 3, '#c99a6b', 1.6);
    fringe(c, '#74c04f', '#a4e07c');
    disc(c, 45, 6, 3.6, '#ffffff', 1.4);
    disc(c, 45, 6, 1.5, '#ffd23e');
  },
  pebble_wall(c) {
    rect(c, 0, 0, 64, 64, '#4c5564');
    [[14, 13, 13, 11], [40, 11, 14, 10], [60, 16, 8, 11], [6, 33, 8, 10], [27, 33, 13, 10], [51, 36, 13, 11], [14, 54, 13, 10], [41, 56, 14, 10], [62, 57, 8, 9]].forEach(([x, y, a, b], i) => {
      disc(c, x, y, a, ['#9aa6b6', '#b6bfca', '#8793a5'][i % 3], 2.2, INK, b);
      disc(c, x - a * 0.3, y - b * 0.35, a * 0.35, 'rgba(255, 255, 255, 0.4)', 0, INK, b * 0.25);
    });
  },
  crate(c) {
    rect(c, 0, 0, 64, 64, '#d9a566');
    for (let i = 1; i < 4; i++) line(c, [0, i * 16, 64, i * 16], '#a8733c', 2);
    poly(c, [6, 14, 14, 6, 58, 50, 50, 58], '#c08a4c', 2.5);
    for (const [x, y, w, h] of [[0, 0, 64, 10], [0, 54, 64, 10], [0, 0, 10, 64], [54, 0, 10, 64]]) rect(c, x, y, w, h, '#c08a4c', 2.5);
    for (const [x, y] of CORNERS) disc(c, x, y, 1.8, '#5c3a18');
  },
  drawing_desk(c) {
    rect(c, 0, 0, 64, 64, '#8a5a34');
    rect(c, 6, 30, 52, 34, '#a8733f', 2.5);
    rect(c, 14, 39, 36, 16, '#c08a4c', 2);
    disc(c, 32, 47, 2.5, '#ffd23e', 1.5);
    rect(c, -2, 14, 68, 15, '#e0b27a', 3);
    at(c, 20, 10, () => {
      rect(c, -15, -7, 28, 18, '#fffaf0', 2);
      disc(c, -4, 0, 3, null, 1.8, '#ff7a22');
      line(c, [-4, 3, -4, 8], '#ff7a22', 1.8);
    }, 1, -0.12);
    at(c, 47, 11, () => {
      rect(c, -13, -3, 20, 6, '#ffb02e', 2);
      poly(c, [7, -3, 14, 0, 7, 3], '#ffe6b8', 1.8);
      rect(c, -16, -3, 4, 6, '#ff8fa3', 1.8);
    }, 1, -0.5);
  },
  firework_box(c) {
    rect(c, 0, 0, 64, 64, '#2b3566');
    [[10, '#ff5a5f', '#ffd23e'], [25, '#3fb6ff', '#ffffff'], [40, '#ffb02e', '#ff5a5f'], [54, '#7ed957', '#ffffff']].forEach(([x, tube, stripe], i) => {
      const y = 14 + (i % 2) * 4;
      poly(c, [x - 8, y, x, y - 13, x + 8, y], stripe, 2.2);
      rect(c, x - 6.5, y, 13, 44, tube, 2.2);
      for (let q = 0; q < 2; q++) poly(c, [x - 6, y + 9 + q * 9, x + 6, y + 4 + q * 9, x + 6, y + 8 + q * 9, x - 6, y + 13 + q * 9], stripe);
    });
    rect(c, -2, 38, 68, 18, PAPER, 2.8);
    word(c, 'BOOM!', 32, 47.5, "900 15px 'Bungee', Impact, sans-serif", '#d6334a');
  },
  present(c) {
    rect(c, 0, 0, 64, 64, '#ff6f91');
    for (let i = 0; i < 9; i++) disc(c, 8 + (i % 3) * 24, 24 + Math.floor(i / 3) * 16, 3, '#ffa9bd');
    rect(c, 0, 0, 64, 16, '#ff8fa9', 2.5);
    rect(c, 25, 0, 14, 64, '#ffd23e', 2.5);
    shape(c, 'M32 9 C16 -8 6 4 30 12 Z', '#ffe27a', 2.2);
    shape(c, 'M32 9 C48 -8 58 4 34 12 Z', '#ffe27a', 2.2);
    disc(c, 32, 10, 4.5, '#ffd23e', 2.2);
    at(c, 49, 37, () => {
      poly(c, [-9, -6, 6, -6, 11, 0, 6, 6, -9, 6], PAPER, 2);
      word(c, '?!', -1, 0.8, 'bold 10px sans-serif', INK);
    }, 1, 0.3);
  },
  /** The paper the presents come in: floors and pillars of the Lucky Dimension. */
  gift_wrap(c) {
    rect(c, 0, 0, 64, 64, '#a9762a');
    rect(c, 3, 3, 58, 58, '#b9853a', 1.6, '#80551a', 6);
    for (let i = 0; i < 5; i++) disc(c, [15, 49, 15, 49, 32][i], [15, 15, 49, 49, 32][i], i === 4 ? 6 : 3.4, i === 4 ? '#c99a52' : '#a9762a');
    rect(c, 29, 3, 6, 58, 'rgba(255, 143, 169, 0.32)');
    rect(c, 3, 29, 58, 6, 'rgba(255, 143, 169, 0.32)');
  },
  button_box(c) {
    rect(c, 0, 0, 64, 64, '#d9824a');
    rect(c, 3, 3, 58, 58, '#e89a63', 2.5, INK, 6);
    rect(c, 9, 9, 46, 20, '#26304a', 2.2, INK, 3);
    line(c, [13, 21, 20, 16, 27, 23, 35, 14, 43, 21, 51, 17], '#7ef0b8', 2.2);
    [['#ff5a5f', 15], ['#ffd23e', 29], ['#7ed957', 43]].forEach(([k, x]) => {
      disc(c, x, 44, 6.4, '#7a3f1c');
      disc(c, x, 42, 6, k, 2.2);
      disc(c, x - 2, 40, 1.8, 'rgba(255, 255, 255, 0.7)');
    });
    line(c, [53, 53, 56, 38], '#5c6473', 4);
    disc(c, 56, 36, 4, '#ff5a5f', 2);
  },
  /** Its back plate: the floor of the king's realm. */
  switch_floor(c) {
    rect(c, 0, 0, 64, 64, '#7d4a2a');
    rect(c, 2.5, 2.5, 59, 59, '#8c5532', 1.6, '#5e351c', 5);
    line(c, [32, 2, 32, 18, 14, 18, 14, 46, 32, 46, 32, 62], '#a06a42', 2);
    line(c, [2, 32, 14, 32], '#a06a42', 2);
    line(c, [50, 32, 62, 32], '#a06a42', 2);
    disc(c, 50, 32, 4.5, '#c98a3a', 1.6, '#5e351c');
    for (const [x, y] of CORNERS) disc(c, x + (x < 32 ? 3 : -3), y + (y < 32 ? 3 : -3), 1.8, '#5e351c');
  },
  ink_stone(c) {
    rect(c, 0, 0, 64, 64, '#1b1430');
    rect(c, 4, 4, 56, 56, '#2a1f4a', 2.5, '#0b0716', 7);
    shape(c, 'M10 20 Q12 10 26 11 Q46 8 53 17 Q58 32 50 44 Q40 55 26 52 Q10 50 9 36 Z', '#0c0818', 2.5, '#5a3f9c');
    shape(c, 'M16 22 Q20 15 30 16', null, 3.5, '#a78bfa');
    disc(c, 41, 22, 2.6, '#7c5ce0');
    shape(c, 'M28 52 Q28 62 32 62 Q36 62 35 51', '#0c0818');
  },
  gold_bars(c) {
    rect(c, 0, 0, 64, 64, '#6b4a12');
    for (const [x, y] of [[2, 42], [34, 42], [18, 22], [2, 2], [34, 2], [-14, 22], [50, 22]]) {
      poly(c, [x + 3, y, x + 25, y, x + 28, y + 19, x, y + 19], '#ffc62e', 2.4);
      poly(c, [x + 5, y + 2.5, x + 23, y + 2.5, x + 24, y + 7, x + 4, y + 7], '#ffe58a');
    }
    at(c, 42, 33, () => poly(c, [0, -6, 1.6, -1.6, 6, 0, 1.6, 1.6, 0, 6, -1.6, 1.6, -6, 0, -1.6, -1.6], '#ffffff'));
  },
  ice_cube(c) {
    rect(c, 0, 0, 64, 64, '#a8e2fa');
    rect(c, 4, 4, 56, 56, '#c6eefc', 2.2, '#5bb6de', 8);
    shape(c, 'M12 40 L40 12', null, 5, 'rgba(255, 255, 255, 0.85)');
    shape(c, 'M24 46 L46 24', null, 3, 'rgba(255, 255, 255, 0.7)');
    for (const [x, y, r] of [[46, 46, 4], [38, 52, 2.4], [16, 20, 2.6]]) disc(c, x, y, r, null, 1.8, '#7cc8e8');
  },
  singing_ice(c) {
    rect(c, 0, 0, 64, 64, '#3d7fe0');
    rect(c, 4, 4, 56, 56, '#4f95f0', 2.2, '#1e4fa8', 8);
    disc(c, 32, 33, 18, 'rgba(200, 235, 255, 0.35)');
    disc(c, 26, 42, 5.5, '#12316e', 0, INK, 4.4, -0.3);
    line(c, [31, 41, 31, 21], '#12316e', 3);
    line(c, [31, 21, 42, 25], '#12316e', 4);
    shape(c, 'M11 24 L24 11', null, 4, 'rgba(255, 255, 255, 0.75)');
  },
  snow_drift(c) {
    rect(c, 0, 0, 64, 64, '#f4fbff');
    for (const y of [14, 34, 54]) shape(c, `M0 ${y} Q16 ${y - 8} 32 ${y} T64 ${y}`, null, 2.4, '#cfe6f4');
    for (let i = 0; i < 6; i++) disc(c, chance(i, 4) * 60 + 2, chance(i, 6) * 60 + 2, 1.5, '#b9dcf0');
  },
  sand_brick(c) {
    rect(c, 0, 0, 64, 64, '#d9b878');
    for (const [x, y, w] of [[-14, 2, 32], [20, 2, 32], [54, 2, 20], [2, 23, 38], [42, 23, 30], [-20, 44, 40], [22, 44, 38]]) rect(c, x, y, w, 18, '#efd59c', 2.2, '#b08c50', 3);
    for (let i = 0; i < 10; i++) disc(c, ((i * 19) % 60) + 3, ((i * 31) % 58) + 4, 1.1, '#c09a58');
  },
  sun_brick(c) {
    rect(c, 0, 0, 64, 64, '#d9b878');
    rect(c, 4, 4, 56, 56, '#f0d8a2', 2.4, '#a07a40', 4);
    for (let i = 0; i < 12; i++) at(c, 32, 32, () => poly(c, [-3, -14, 3, -14, 0, -23], '#d98a3a', 1.4, '#8c5a24'), 1, (i * Math.PI) / 6);
    disc(c, 32, 32, 13, '#f0a94a', 2.4, '#8c5a24');
    for (const x of [28, 36]) disc(c, x, 30, 1.6, '#5c3a18');
    shape(c, 'M27 35 Q32 40 37 35', null, 2, '#5c3a18');
  },
  clay_tile(c) {
    rect(c, 0, 0, 64, 64, '#a94e28');
    rect(c, 3, 3, 58, 58, '#c9673a', 2.2, '#7a3417', 3);
    for (let i = 0; i < 4; i++) at(c, 32, 32, () => shape(c, 'M0 0 C-12 -10 -9 -22 0 -26 C9 -22 12 -10 0 0Z', '#f0b27a', 1.8, '#7a3417'), 1, (i * Math.PI) / 2);
    disc(c, 32, 32, 5, '#4a7fb0', 2, '#7a3417');
    for (const [x, y] of [[10, 10], [54, 10], [10, 54], [54, 54]]) disc(c, x, y, 3.4, '#4a7fb0', 1.6, '#7a3417');
  },
  blue_tile(c) {
    rect(c, 0, 0, 64, 64, '#2c5c8c');
    rect(c, 3, 3, 58, 58, '#4a7fb0', 2.2, '#1e4468', 3);
    for (let i = 0; i < 4; i++) at(c, 32, 32, () => poly(c, [0, -5, 8, -15, 0, -25, -8, -15], '#8fc0e6', 1.8, '#1e4468'), 1, (i * Math.PI) / 2);
    disc(c, 32, 32, 5, '#f0a94a', 2, '#1e4468');
  },
  sift_grass(c) {
    rect(c, 0, 0, 64, 64, '#33284a');
    for (let i = 0; i < 5; i++) disc(c, 9 + i * 12, 34 + ((i * 17) % 24), 2.6, i % 2 ? '#2dd4bf' : '#6b5a8c');
    fringe(c, '#f472b6', '#ffb3d9');
    disc(c, 20, 5, 3.2, '#ffb45c', 1.4);
    disc(c, 50, 8, 2.6, '#ffb45c', 1.4);
  },
  /** The meadow from above. */
  sift_floor(c) {
    rect(c, 0, 0, 64, 64, '#3a2c50');
    for (let i = 0; i < 22; i++) {
      const x = chance(i, 3) * 60 + 2;
      const y = chance(i, 7) * 56 + 6;
      line(c, [x, y, x + 2, y - 6], i % 3 ? '#8a3f74' : '#a84d88', 2);
    }
    for (let i = 0; i < 4; i++) disc(c, chance(i, 11) * 54 + 5, chance(i, 13) * 54 + 5, 2.2, i % 2 ? '#c98a4e' : '#2f8f86');
  },
  sift_wood(c) {
    rect(c, 0, 0, 64, 64, '#eef1f8');
    for (const x of [9, 24, 41, 55]) shape(c, `M${x} 0 Q${x - 5} 20 ${x} 34 T${x} 64`, null, 2.2, '#b9c2d6');
    disc(c, 32, 30, 8, '#dfe5f0', 2.2, '#98a3bd', 10);
    disc(c, 32, 30, 3.4, '#b9c2d6', 0, INK, 5);
    disc(c, 12, 48, 3, '#5eead4', 1.2);
    disc(c, 50, 12, 3, '#f9a8d4', 1.2);
  },
  siftite_ore(c) {
    rect(c, 0, 0, 64, 64, '#2b2140');
    for (const [x, y] of [[12, 50], [50, 12], [34, 34]]) disc(c, x, y, 9, '#352a50');
    for (const [x, y, s, dark, light] of [[18, 22, 1.15, '#14b8a6', '#5eead4'], [46, 42, 1.15, '#ec4899', '#f9a8d4'], [47, 17, 0.7, '#14b8a6', '#5eead4'], [18, 50, 0.7, '#ec4899', '#f9a8d4']]) {
      at(c, x, y, () => {
        poly(c, [0, -12, 7, -3, 4, 11, -4, 11, -7, -3], dark, 2.2);
        poly(c, [0, -12, 2, -2, 0, 11, -4, 11, -7, -3], light);
      }, s);
    }
  },
  sift_ichor(c) {
    rect(c, 0, 0, 64, 64, '#c026d3');
    for (const y of [10, 42]) shape(c, `M0 ${y} Q16 ${y - 9} 32 ${y} T64 ${y} V${y + 13} Q48 ${y + 20} 32 ${y + 12} T0 ${y + 12} Z`, '#e879f9');
    for (const [x, y, r] of [[14, 31, 7], [46, 30, 5], [30, 60, 5], [40, 4, 6]]) disc(c, x, y, r, '#2dd4bf', 0, INK, r * 0.55);
    for (const [x, y] of [[8, 14], [50, 47], [28, 45]]) disc(c, x, y, 4.5, '#f5d0fe', 0, INK, 2);
  },
  rocket_corp_wall(c) {
    rect(c, 0, 0, 64, 64, '#5b6b80');
    rect(c, 4, 4, 56, 56, '#7788a0', 2.4, '#2b3546', 4);
    poly(c, [32, 14, 41, 30, 41, 42, 23, 42, 23, 30], '#ff7a1f', 2.4);
    poly(c, [23, 34, 15, 46, 23, 46], '#c9d3e0', 2);
    poly(c, [41, 34, 49, 46, 41, 46], '#c9d3e0', 2);
    disc(c, 32, 30, 4, '#dff6ff', 2);
    for (const [x, y] of [[10, 10], [54, 10], [10, 54], [54, 54]]) disc(c, x, y, 2.4, '#3a465a');
  },
  slate_tiles(c) {
    rect(c, 0, 0, 64, 64, '#262c38');
    for (let r = 0; r < 4; r++) {
      for (let i = -1; i < 4; i++) shape(c, `M${i * 21.33 + (r % 2) * 10.67} ${r * 16} h20 v9 q-10 9 -20 0 Z`, ['#48536a', '#3c465a', '#556179'][(i + r + 3) % 3], 1.8, '#171b24');
    }
  },
  sketch_block(c) {
    rect(c, 0, 0, 64, 64, '#fffaf0');
    for (let i = 1; i < 6; i++) line(c, [0, i * 11, 64, i * 11], 'rgba(90, 140, 220, 0.3)', 1.2);
    shape(c, 'M8 9 L56 7 L57 56 L7 57 Z', null, 3.5, '#ff7a22');
    shape(c, 'M12 13 L52 52 M52 11 L11 53', null, 2.6, '#ff9d5c');
  },
  lava(c) {
    rect(c, 0, 0, 64, 64, '#ff6a1f');
    for (const [x, y, r] of [[16, 18, 13], [48, 14, 9], [40, 44, 15], [10, 50, 9]]) disc(c, x, y, r, '#ff9a2e');
    for (const [x, y, r] of [[14, 16, 6], [42, 42, 8]]) disc(c, x, y, r, '#ffd23e');
    shape(c, 'M0 32 q8 -7 16 0 t16 0 t16 0 t16 0', null, 3, '#d9400f');
    disc(c, 54, 30, 4, '#ffd23e', 2, '#d9400f');
    disc(c, 26, 56, 3, '#ffd23e', 1.8, '#d9400f');
  },
  /** The ground of the Lava Core: warm rock with glowing cracks. */
  ember_rock(c) {
    rect(c, 0, 0, 64, 64, '#4a1a1c');
    for (const [x, y, a, b] of [[14, 14, 13, 11], [43, 12, 15, 10], [10, 42, 11, 13], [36, 38, 15, 13], [58, 44, 8, 13], [26, 60, 12, 6]]) disc(c, x, y, a, '#5c2224', 1.6, '#35100f', b);
    shape(c, 'M27 0 L25 22 L20 28 L22 50 M20 28 L0 27 M25 22 L64 25', null, 1.6, '#b8481f');
  },
  /** Planks: the cat's desk, seen from above. */
  desk_boards(c) {
    rect(c, 0, 0, 64, 64, '#a8733f');
    for (let i = 0; i < 4; i++) {
      rect(c, 0, i * 16, 64, 16, i % 2 ? '#a06c3a' : '#b07c46', 1.6, '#7a4e26');
      shape(c, `M${6 + i * 9} ${i * 16 + 8} q9 -4 18 0 t18 0`, null, 1.4, '#8c5a2e');
      line(c, [(i * 29) % 64, i * 16, (i * 29) % 64, i * 16 + 16], '#7a4e26', 1.6);
    }
  },
  /** Crayon grass from above. */
  lawn_top(c) {
    rect(c, 0, 0, 64, 64, '#7cc257');
    for (let i = 0; i < 16; i++) {
      const x = chance(i, 3) * 56 + 2;
      const y = chance(i, 7) * 58 + 4;
      line(c, [x, y, x + 9, y - 2], i % 2 ? '#6cb049' : '#8ccf67', 2.4);
    }
    disc(c, 48, 18, 2.4, '#ffffff');
    disc(c, 48, 18, 1, '#ffd23e');
  }
});

export const BLOCK_PALETTES = Object.freeze({
  doodle_lawn: { base: '#a8703f', dark: '#8a5830', light: '#74c04f', border: INK, accent: '#74c04f' },
  pebble_wall: { base: '#9aa6b6', dark: '#4c5564', light: '#b6bfca', border: INK, accent: '#b6bfca' },
  crate: { base: '#d9a566', dark: '#a8733c', light: '#e8c08a', border: INK, accent: '#d9a566' },
  drawing_desk: { base: '#a8733f', dark: '#8a5a34', light: '#e0b27a', border: INK, accent: '#ffb02e' },
  firework_box: { base: '#2b3566', dark: '#1a2145', light: '#fff6dc', border: INK, accent: '#ff5a5f' },
  present: { base: '#ff6f91', dark: '#c04464', light: '#ffa9bd', border: INK, accent: '#ffd23e' },
  button_box: { base: '#e89a63', dark: '#a85a2c', light: '#ffc59a', border: INK, accent: '#e89a63' },
  ink_stone: { base: '#2a1f4a', dark: '#0c0818', light: '#5a3f9c', border: '#0b0716', accent: '#7c5ce0' },
  gold_bars: { base: '#ffc62e', dark: '#6b4a12', light: '#ffe58a', border: INK, accent: '#ffc62e' },
  ice_cube: { base: '#c6eefc', dark: '#5bb6de', light: '#ffffff', border: '#3f8fb8', accent: '#a8e2fa' },
  singing_ice: { base: '#4f95f0', dark: '#1e4fa8', light: '#a9d4ff', border: '#173a7a', accent: '#4f95f0' },
  sand_brick: { base: '#efd59c', dark: '#a07a40', light: '#fbe9c0', border: '#7a5a2c', accent: '#efd59c' },
  sun_brick: { base: '#f0d8a2', dark: '#a07a40', light: '#fbe9c0', border: '#7a5a2c', accent: '#f0a94a' },
  clay_tile: { base: '#c9673a', dark: '#7a3417', light: '#f0b27a', border: '#5a2410', accent: '#c9673a' },
  sift_grass: { base: '#33284a', dark: '#1a1224', light: '#f472b6', border: '#130e1c', accent: '#f472b6' },
  sift_wood: { base: '#eef1f8', dark: '#98a3bd', light: '#ffffff', border: '#64748b', accent: '#dfe5f0' },
  siftite_ore: { base: '#2b2140', dark: '#130e1c', light: '#5eead4', border: '#0f0a17', accent: '#2dd4bf' },
  rocket_corp_wall: { base: '#7788a0', dark: '#2b3546', light: '#c9d3e0', border: INK, accent: '#ff7a1f' },
  slate_tiles: { base: '#48536a', dark: '#262c38', light: '#556179', border: '#11151a', accent: '#556179' },
  sketch_block: { base: '#fffaf0', dark: '#cbd5e1', light: '#ffffff', border: INK, accent: '#ff7a22' },
  lava: { base: '#ff6a1f', dark: '#9a3412', light: '#ffd23e', border: '#7c2d12', accent: '#ff9a2e' }
});
