// The ground of the rooms of stages 1 to 17 seen from above, and what lies under it, on a
// 64 x 64 field (two units of the 3D arena). place_tiles.js adds them to its own. Red
// warning rings are drawn over the floors, so these stay quiet and never red.
import { INK, chance, disc, line, poly, rect, shape, word } from './pen.js?v=1.1';

const FLOORS = Object.freeze({
  taskbar_floor(c) {
    rect(c, 0, 0, 64, 64, '#5c9bcb');
    rect(c, 5, 5, 54, 54, '#69a7d5', 2, '#4d8bbb', 9);
    rect(c, 9, 8, 46, 3, '#8dc1e6', 0, INK, 1.5);
    rect(c, 11, 51, 12, 3, '#5c9bcb', 0, INK, 1.5);
  },
  cel_floor(c) {
    rect(c, 0, 0, 64, 64, '#efd49a');
    rect(c, 0, 0, 64, 32, '#f5dfac');
    for (const y of [0, 32]) line(c, [0, y, 64, y], '#d3b476', 1.8);
    for (let i = 0; i < 4; i++) line(c, [i * 16, 0, i * 16, i ? 5 : 32], '#d3b476', 1.8);
    disc(c, 8, 18, 3.2, '#b8975a');
  },
  belt_floor(c) {
    rect(c, 0, 0, 64, 64, '#6d7b92');
    rect(c, 0, 0, 64, 31, '#76859c');
    for (const y of [0, 32]) poly(c, [16, y + 6, 26, y + 6, 40, y + 16, 26, y + 26, 16, y + 26, 30, y + 16], y ? '#8794a8' : '#8fb8a6');
    line(c, [0, 31.5, 64, 31.5], '#59667c', 2);
    line(c, [0, 0, 64, 0], '#59667c', 2);
  },
  plate_floor(c) {
    rect(c, 0, 0, 64, 64, '#b0958c');
    rect(c, 2, 2, 60, 60, '#bca097', 2, '#937a74', 5);
    for (const x of [8, 56]) for (const y of [8, 56]) disc(c, x, y, 2.4, '#937a74');
    for (let i = 0; i < 4; i++) rect(c, 19 + i * 8, 22, 4, 20, '#a08780', 0, INK, 2);
  },
  screen_floor(c) {
    rect(c, 0, 0, 64, 64, '#7ba3ee');
    poly(c, [0, 0, 32, 0, 22, 24, 0, 30], '#87adf2');
    poly(c, [64, 30, 64, 64, 32, 64, 42, 38], '#87adf2');
    line(c, [32, 0, 22, 24, 42, 38, 32, 64], '#c3d8fb', 2.4);
    line(c, [22, 24, 0, 30], '#c3d8fb', 2.4);
    line(c, [42, 38, 64, 30], '#c3d8fb', 2.4);
  },
  paper_floor(c) {
    rect(c, 0, 0, 64, 64, '#d3e8d9');
    poly(c, [0, 0, 31, 0, 20, 24, 0, 16], '#e3f2e2');
    poly(c, [20, 24, 64, 16, 64, 42, 38, 50], '#e6f0d8');
    poly(c, [0, 42, 38, 50, 31, 64, 0, 64], '#f3ecc8');
    line(c, [31, 0, 20, 24, 38, 50, 31, 64], '#a6c9b2', 1.8);
    line(c, [0, 16, 20, 24, 64, 16], '#a6c9b2', 1.8);
    line(c, [0, 42, 38, 50, 64, 42], '#a6c9b2', 1.8);
  },
  slag_floor(c) {
    rect(c, 0, 0, 64, 64, '#4b2f3f');
    for (const p of [[3, 3, 34, 2, 29, 27, 4, 31], [38, 3, 61, 3, 61, 34, 33, 28], [3, 35, 28, 31, 33, 60, 4, 61], [36, 33, 61, 38, 61, 61, 37, 61]]) poly(c, p, '#8a7a90', 1.8, '#6d5f74');
    line(c, [8, 7, 26, 6], '#a395a8', 2.2);
    line(c, [42, 7, 56, 7], '#a395a8', 2.2);
    line(c, [34, 6, 31, 28], '#d9773a', 1.6);
  },
  keyboard_floor(c) {
    rect(c, 0, 0, 64, 64, '#8a9870');
    rect(c, 2, 2, 60, 60, '#c4bd84', 0, INK, 10);
    rect(c, 7, 4, 50, 47, '#ddd49c', 0, INK, 9);
    rect(c, 12, 7, 40, 3, '#eee6b8', 0, INK, 1.5);
    rect(c, 9, 55, 46, 3, '#a59d6a', 0, INK, 1.5);
  },
  lab_floor(c) {
    rect(c, 0, 0, 64, 64, '#ecb4dc');
    rect(c, 0, 0, 32, 32, '#f6cbe8');
    rect(c, 32, 32, 32, 32, '#f6cbe8');
    for (const v of [0, 32]) {
      line(c, [v, 0, v, 64], '#d195c2', 1.8);
      line(c, [0, v, 64, v], '#d195c2', 1.8);
    }
  },
  hall_floor(c) {
    rect(c, 0, 0, 64, 64, '#9f82d4');
    poly(c, [32, 0, 64, 32, 32, 64, 0, 32], '#d6bfee', 1.8, '#7f61b8');
    poly(c, [32, 22, 42, 32, 32, 42, 22, 32], '#bb9ce0');
    for (const [x, y] of [[0, 0], [64, 0], [0, 64], [64, 64]]) disc(c, x, y, 5, '#8f72c6');
  },
  street_floor(c) {
    rect(c, 0, 0, 64, 64, '#7a63bd');
    rect(c, 1, 1, 30, 62, '#836cc6', 0, INK, 3);
    rect(c, 33, 1, 30, 30, '#836cc6', 0, INK, 3);
    rect(c, 33, 33, 30, 30, '#7e67c1', 0, INK, 3);
    rect(c, 36, 58, 24, 2, '#c58fd0');
    rect(c, 4, 58, 24, 2, '#74b4d6');
  },
  puff_floor(c) {
    rect(c, 0, 0, 64, 64, '#cfdcff');
    for (const [x, y, r] of [[14, 16, 13], [46, 12, 10], [32, 40, 15], [58, 48, 9], [6, 52, 8]]) disc(c, x, y, r, '#edf3ff');
    for (const [x, y] of [[8, 30], [40, 27], [20, 58]]) shape(c, `M${x} ${y} q7 6 15 0`, null, 2, '#a9bdf3');
  },
  moss_floor(c) {
    rect(c, 0, 0, 64, 64, '#86ad66');
    for (let i = 0; i < 9; i++) disc(c, chance(i, 4) * 64, chance(i, 6) * 64, 5 + chance(i, 8) * 6, i % 2 ? '#8fb76e' : '#7ca25d', 0, INK, 4);
    for (let i = 0; i < 16; i++) {
      const x = chance(i, 3) * 60 + 2;
      const y = chance(i, 7) * 54 + 8;
      line(c, [x, y, x + 2, y - 5], '#6b9150', 1.6);
    }
  },
  studio_floor(c) {
    rect(c, 0, 0, 64, 64, '#cf9a58');
    rect(c, 0, 0, 64, 31, '#d9a663');
    for (const y of [0, 32]) line(c, [0, y, 64, y], '#a4733c', 2);
    line(c, [18, 0, 18, 32], '#a4733c', 2);
    line(c, [48, 32, 48, 64], '#a4733c', 2);
    for (const [x, y] of [[26, 14], [4, 46]]) shape(c, `M${x} ${y} q14 -5 28 0`, null, 1.6, '#bd8748');
  },
  carpet_floor(c) {
    rect(c, 0, 0, 64, 64, '#5fa09b');
    poly(c, [32, 8, 56, 32, 32, 56, 8, 32], '#6bada7', 2, '#4c8a85');
    poly(c, [32, 24, 40, 32, 32, 40, 24, 32], '#cdbd7a');
    for (const [x, y] of [[0, 0], [64, 0], [0, 64], [64, 64]]) disc(c, x, y, 5, '#cdbd7a');
  },
  gift_floor(c) {
    rect(c, 0, 0, 64, 64, '#ffcf6a');
    for (const x of [-32, 32]) poly(c, [x, 0, x + 32, 0, x + 64, 64, x + 32, 64], '#ffa98c');
    for (const [x, y] of [[22, 16], [54, 48]]) disc(c, x, y, 3, '#fff0b8');
  }
});

/** The hall at the end: a red carpet with lozenges. */
function gallery_floor(c) {
  rect(c, 0, 0, 64, 64, '#b4575a');
  poly(c, [32, 6, 58, 32, 32, 58, 6, 32], '#bf6668', 1.8, '#a04a4e');
  poly(c, [32, 24, 40, 32, 32, 40, 24, 32], '#dcb76a');
  for (const [x, y] of [[0, 0], [64, 0], [0, 64], [64, 64]]) disc(c, x, y, 5, '#dcb76a');
}

/** Earth, brick, wood ...: what is under each room, in two tones. */
const under = (joint, one, two, shapeOf) => (c) => {
  rect(c, 0, 0, 64, 64, joint);
  if (shapeOf === 'brick') for (let i = 0; i < 8; i++) rect(c, (i % 2) * 32 + (i > 1 && i < 4 || i > 5 ? -16 : 0) + 1, Math.floor(i / 2) * 16 + 1, 30, 14, i % 3 ? one : two, 0, INK, 3);
  if (shapeOf === 'brick') for (const y of [17, 49]) rect(c, 49, y, 30, 14, one, 0, INK, 3);
  if (shapeOf === 'plank') for (let i = 0; i < 4; i++) {
    rect(c, 0, i * 16 + 1, 64, 14, i % 2 ? one : two);
    line(c, [8 + i * 11, i * 16 + 8, 30 + i * 11, i * 16 + 7], joint, 1.6);
  }
  if (shapeOf === 'window') for (let i = 0; i < 4; i++) {
    rect(c, (i % 2) * 32 + 3, Math.floor(i / 2) * 32 + 4, 26, 24, one, 1.6, two, 4);
    rect(c, (i % 2) * 32 + 3, Math.floor(i / 2) * 32 + 4, 26, 6, two, 0, INK, 3);
  }
  if (shapeOf === 'lump') for (let i = 0; i < 9; i++) disc(c, (i % 3) * 22 + 10, Math.floor(i / 3) * 21 + 11, 10 + (i % 2) * 2, i % 2 ? one : two, 1.6, joint, 9);
};
const UNDER = Object.freeze({
  desktop_under: under('#24476e', '#2f6394', '#3f7fb5', 'window'),
  animate_under: under('#4a3c5e', '#7fb2e8', '#f2cc5c', 'plank'),
  downloads_under: under('#1f4a54', '#2f6570', '#3d7a84', 'plank'),
  firewall_under: under('#4a2a35', '#6e4450', '#80525c', 'brick'),
  bsod_under: under('#0f2580', '#1b3fc4', '#2f5ae0', 'lump'),
  recycle_under: under('#7fae99', '#f3f1e6', '#dfe6ee', 'lump'),
  lava_core_under: under('#2b1220', '#54202e', '#6b2b38', 'lump'),
  terminal_under: under('#0e2f27', '#1d5546', '#2f7a66', 'window'),
  virabot_under: under('#5a2f58', '#94598a', '#a86c9c', 'brick'),
  command_realm_under: under('#2f1d56', '#432c78', '#5a3f95', 'brick'),
  browser_glitch_under: under('#2a1a52', '#4a3490', '#c25a9c', 'window'),
  cloud_cache_under: under('#9fb1ea', '#d9e3ff', '#ffffff', 'lump'),
  root_gateway_under: under('#4c3224', '#7a553d', '#8f6a48', 'lump'),
  film_set_under: under('#4c3322', '#7d583e', '#8f6644', 'plank'),
  cat_archive_under: under('#5f3c20', '#8a5a34', '#a0683c', 'plank'),
  lucky_orb_under(c) {
    rect(c, 0, 0, 64, 64, '#7a3f8c');
    rect(c, 0, 0, 64, 7, '#fff6dc');
    line(c, [0, 8, 64, 8], '#5c2d6e', 2);
    for (const [x, y] of [[16, 24], [48, 50]]) word(c, '★', x, y, '800 20px sans-serif', '#94549f');
  }
});
/** The sides of platforms and door frames: a plain board with a raised field. */
const panel = (base, field, light) => (c) => {
  rect(c, 0, 0, 64, 64, base);
  rect(c, 5, 5, 54, 54, field, 2, light, 6);
  rect(c, 9, 9, 46, 3, light, 0, INK, 1.5);
  rect(c, 9, 52, 46, 3, base, 0, INK, 1.5);
};
const PANELS = Object.freeze({
  desktop_panel: panel('#5c8fbb', '#6fa5d1', '#a9d3f2'),
  animate_panel: panel('#3a3752', '#4b4868', '#6d6990'),
  downloads_panel: panel('#a8783f', '#bf8c4e', '#e0b578'),
  firewall_panel: panel('#3a4256', '#4b556d', '#6c7893'),
  bsod_panel: panel('#8fa6d8', '#a9bdea', '#d8e3fb'),
  recycle_panel: panel('#c98a35', '#dc9d45', '#f7c97c'),
  lava_core_panel: panel('#6d5f74', '#83738b', '#ab9ab3'),
  terminal_panel: panel('#a99f78', '#bfb58c', '#e4dbb4'),
  virabot_panel: panel('#b07aa8', '#c792be', '#f0cbe6'),
  command_realm_panel: panel('#8f2f45', '#ad3d55', '#dd7489'),
  browser_glitch_panel: panel('#6a4fae', '#7f63c6', '#b9a2ef'),
  cloud_cache_panel: panel('#5b6cb8', '#7284cf', '#b4c1f2'),
  root_gateway_panel: panel('#7d583a', '#95693f', '#bf935c'),
  film_set_panel: panel('#4a5a70', '#5c6e87', '#93a5bf'),
  cat_archive_panel: panel('#2a6f6b', '#35837e', '#6fbdb3'),
  lucky_orb_panel: panel('#c9567a', '#e0688d', '#ffabc2')
});
export const ROOM_TILES = Object.freeze({ ...FLOORS, ...UNDER, ...PANELS, gallery_floor, trophy_under: under('#5c3924', '#75492f', '#7d5136', 'plank'), trophy_panel: panel('#8f5f3f', '#c08a58', '#f0c68f') });
