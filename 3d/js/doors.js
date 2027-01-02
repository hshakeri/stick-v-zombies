// ============================================================================
// The doors of the stages, the same in both editions: seven looks, one for each chapter.
// Every door carries the mark of the stage behind it. Locked, a padlock hangs on it; open,
// the light of the next room falls out of it.
//
// Here is how a door looks: its outline (2D fills it, 3D builds it) and the picture on its
// leaf. 2d/doors2d.js stands them in the rooms of the 2D edition, doors3d.js in the 3D one.
// ============================================================================
import { CHAPTERS, ROUTE } from './route.js?v=1.9';
import { drawLogo } from './stage_logos.js?v=2.0';
import { INK, PAPER, disc, line, poly, rect, shape } from './pen.js?v=1.1';

export const DOOR_W = 84;
export const DOOR_H = 132;
export const POST = 11; // how thick the frame is
const GOLD = '#ffc83d';

/** how: 'swing' on its hinge, 'rise' into the lintel, 'split' to both sides. top: the outline. */
export const DOOR_LOOKS = Object.freeze([
  { name: 'window', how: 'swing', top: 'flat', frame: '#2f7fc4', edge: '#1d5c97', leaf: '#eef6ff', light: '#a8e3ff' },
  { name: 'hatch', how: 'swing', top: 'cut', frame: '#5d7a76', edge: '#41605c', leaf: '#3c8a72', light: '#a5f2cd' },
  { name: 'palace', how: 'swing', top: 'keel', frame: '#e8b53c', edge: '#b5831f', leaf: '#6a46c2', light: '#d2b6ff' },
  { name: 'golden', how: 'swing', top: 'round', frame: '#8a4b2b', edge: '#653218', leaf: '#f4b932', light: '#ffe089' },
  { name: 'night', how: 'swing', top: 'round', frame: '#4a5f86', edge: '#33456a', leaf: '#8c5a3a', light: '#b5e2ff' },
  { name: 'stone', how: 'rise', top: 'flat', frame: '#c99a5b', edge: '#9d713a', leaf: '#e6c38b', light: '#ffcaa2' },
  { name: 'lift', how: 'split', top: 'flat', frame: '#39415f', edge: '#262c46', leaf: '#dbe3f2', light: '#ffb2bf' }
].map(Object.freeze));

const chapterOf = (stage) => ROUTE[Math.max(1, Math.min(ROUTE.length, stage || 1)) - 1].chapter;
/** The door of a stage; the hall at the end has the golden one. */
export const doorLook = (stage, hall = false) => DOOR_LOOKS[hall ? 3 : chapterOf(stage) - 1];
/** The colour that falls out of the door of `stage`: the next chapter's, where one ends. */
export const doorLight = (stage) => DOOR_LOOKS[chapterOf(stage + 1) - 1].light;
/** Which marks the two doors of a stage carry: [where you come from, where you go]. 0 is none. */
export const doorMarks = (stage, hall = false) => (hall ? [ROUTE.length, 0] : [stage > 1 ? stage - 1 : 0, stage < ROUTE.length ? stage + 1 : 0]);

/**
 * The outline of an opening as points from the left foot over the top to the right foot,
 * with y up from the floor. `grow` makes it the outside of the frame.
 */
export function doorOutline(top, grow = 0) {
  const w = DOOR_W / 2 + grow;
  const h = DOOR_H + grow;
  if (top === 'cut') return [[-w, 0], [-w, h - 20], [-w + 20, h], [w - 20, h], [w, h - 20], [w, 0]];
  if (top === 'round') {
    const arc = Array.from({ length: 13 }, (_, i) => [-Math.cos((i / 12) * Math.PI) * w, h - w + Math.sin((i / 12) * Math.PI) * w]);
    return [[-w, 0], ...arc, [w, 0]];
  }
  if (top === 'keel') { // two arcs that meet in a point
    const side = Array.from({ length: 8 }, (_, i) => { const a = (i / 7) * 1.05; return [-w + ((1 - Math.cos(a)) / (1 - Math.cos(1.05))) * w, h - 52 + Math.sin(a) * 60]; });
    return [[-w, 0], ...side, ...side.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [w, 0]];
  }
  return [[-w, 0], [-w, h], [w, h], [w, 0]];
}
const outlines = new Map();
/** The same as x, y, x, y, ... with y down, for the pen. */
export function doorPath(top, grow = 0) {
  const key = `${top} ${grow}`;
  if (!outlines.has(key)) outlines.set(key, doorOutline(top, grow).flatMap(([x, y]) => [x, -y]));
  return outlines.get(key);
}

// --- The leaves, DOOR_W x DOOR_H, feet at (0, 0), the handle on the left -------------------
const knob = (c, x, y, color = GOLD) => { disc(c, x, y, 5.5, color, 2.4); disc(c, x - 1.6, y - 1.8, 1.5, '#ffffffcc'); };
const planks = (c, color, n) => { for (let i = 1; i < n; i++) line(c, [-42 + (84 * i) / n, -2, -42 + (84 * i) / n, -130], color, 2); };
/** The mark in a round or square plate; an empty plate for the very first door. */
function plate(c, mark, x, y, size, back, round = true) {
  if (round) disc(c, x, y, size * 0.66, back, 3);
  else rect(c, x - size * 0.62, y - size * 0.62, size * 1.24, size * 1.24, back, 3, INK, 6);
  if (!mark || !drawLogo(c, mark, x, y, size * (round ? 0.94 : 1.08), { framed: !round })) star(c, x, y, size * 0.34);
}
function star(c, x, y, r) {
  poly(c, Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 - Math.PI / 2; const q = i % 2 ? r * 0.45 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }).flat(), GOLD, 2.4);
}
const LEAVES = {
  window(c, mark) { // a window of the desktop, as tall as a door
    rect(c, -42, -132, 84, 21, '#58c8ff');
    line(c, [-42, -111, 42, -111], INK, 3);
    ['#ff7b72', '#ffd04f', '#63dd8d'].forEach((color, i) => disc(c, -31 + i * 12, -121.5, 3.8, color, 1.8));
    rect(c, 10, -125, 24, 7, '#ffffffaa', 0, INK, 3);
    plate(c, mark, 0, -75, 48, '#d7e9fb', false);
    line(c, [-28, -33, 28, -33], '#c3d6ea', 4);
    line(c, [-28, -23, 14, -23], '#c3d6ea', 4);
    line(c, [-28, -13, 22, -13], '#c3d6ea', 4);
    knob(c, -31, -50);
  },
  hatch(c, mark) { // steel, rivets and a wheel
    rect(c, -33, -122, 66, 113, '#4da287', 2.6, INK, 12);
    for (const [x, y] of [[-37, -106], [-37, -66], [-37, -12], [37, -106], [37, -66], [37, -12], [0, -127], [0, -4.5]]) disc(c, x, y, 2.3, '#d8efe6', 1.3);
    plate(c, mark, 0, -84, 44, '#123f3a');
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; line(c, [Math.cos(a) * 15, -33 + Math.sin(a) * 15, -Math.cos(a) * 15, -33 - Math.sin(a) * 15], INK, 7); }
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; line(c, [Math.cos(a) * 15, -33 + Math.sin(a) * 15, -Math.cos(a) * 15, -33 - Math.sin(a) * 15], '#ffb347', 3.4); }
    disc(c, 0, -33, 16, null, 7.4);
    disc(c, 0, -33, 16, null, 3.4, '#ffb347');
    disc(c, 0, -33, 4.5, '#ffb347', 2);
  },
  palace(c, mark) { // violet wood with golden nails, under a crown
    planks(c, '#4f2f9c', 5);
    for (const y of [-106, -18]) { rect(c, -42, y - 5, 84, 10, GOLD, 2.4); for (let x = -33; x < 40; x += 16.5) disc(c, x, y, 2.1, '#8a5f10'); }
    plate(c, mark, 0, -64, 46, '#2c1a63');
    disc(c, -31, -38, 6.5, null, 6.4);
    disc(c, -31, -38, 6.5, null, 3, GOLD);
  },
  golden(c, mark) { // gold, with the holes of a film down both sides
    rect(c, -42, -132, 14, 132, '#c98a14');
    rect(c, 28, -132, 14, 132, '#c98a14');
    for (let y = -104; y < 0; y += 15) { rect(c, -38.5, y, 7, 8, '#5b3508', 0, INK, 2); rect(c, 31.5, y, 7, 8, '#5b3508', 0, INK, 2); }
    line(c, [-28, 0, -28, -120], INK, 2);
    line(c, [28, 0, 28, -120], INK, 2);
    line(c, [-17, -8, -17, -118, -9, -118], '#ffe79a', 3.5);
    plate(c, mark, 0, -72, 44, '#5b3508');
    knob(c, -19, -30, '#fff1bd');
  },
  night(c, mark) { // planks, iron, and a moon to look through
    planks(c, '#6b4128', 4);
    for (const y of [-92, -20]) { poly(c, [42, y - 5, -14, y - 3, -24, y, -14, y + 3, 42, y + 5], '#38425c', 2.2); for (const x of [30, 12, -6]) disc(c, x, y, 1.7, '#aab6d2'); }
    plate(c, mark, 0, -56, 42, '#1b2947');
    disc(c, 0, -109, 11, '#ffe9a8', 2.6);
    disc(c, 4.5, -111, 8.5, '#8c5a3a');
    knob(c, -33, -44, '#aab6d2');
  },
  stone(c, mark) { // a slab out of the wall
    line(c, [-42, -98, 42, -98], '#b98d52', 2.4);
    line(c, [-42, -32, 42, -32], '#b98d52', 2.4);
    for (let x = -42; x < 42; x += 14) { poly(c, [x, -130, x + 14, -130, x + 7, -116], '#3f9a92', 1.8); poly(c, [x, -2, x + 14, -2, x + 7, -16], '#d9624a', 1.8); }
    plate(c, mark, 0, -65, 46, '#8d6430', false);
    line(c, [-36, -92, -28, -84, -33, -78], '#b98d52', 2);
    line(c, [34, -36, 27, -42, 30, -50], '#b98d52', 2);
  },
  lift(c, mark) { // two halves of a lift; the mark is on both
    rect(c, -36, -124, 72, 92, '#a9c3e6', 2.4, INK, 4);
    poly(c, [-30, -40, 4, -118, 20, -118, -14, -40], '#ffffff66');
    rect(c, -42, -25, 84, 9, '#ff5d78');
    line(c, [-42, -25, 42, -25], INK, 2);
    line(c, [-42, -16, 42, -16], INK, 2);
    plate(c, mark, 0, -78, 48, '#262c46');
    line(c, [0, 0, 0, -132], INK, 3);
  }
};
/** Paints the leaf of a look with a mark on it: feet in the middle of the bottom edge. */
export function paintLeaf(c, look, mark = 0) {
  const pts = doorPath(look.top);
  c.save();
  c.lineJoin = c.lineCap = 'round';
  poly(c, pts, look.leaf);
  c.clip();
  LEAVES[look.name](c, mark);
  c.restore();
  poly(c, pts, null, 3.2);
}

/** What stands on the frame, over the door. */
const CROWNS = {
  window: (c) => { rect(c, -20, -157, 40, 12, '#58c8ff', 2.6, INK, 5); disc(c, 0, -151, 2.6, '#ffffff'); },
  hatch: (c) => { rect(c, -14, -153, 28, 9, '#41605c', 2.6, INK, 3); disc(c, 0, -158, 7, '#ffb347', 2.6); disc(c, -2, -160, 2, '#ffffffcc'); },
  palace: (c) => poly(c, [-19, -148, -22, -168, -10, -158, 0, -173, 10, -158, 22, -168, 19, -148], GOLD, 2.8),
  golden: (c) => star(c, 0, -148, 15),
  night: (c) => { line(c, [0, -146, 0, -154], INK, 3); poly(c, [-8, -154, 8, -154, 10, -171, -10, -171], '#ffe9a8', 2.6); poly(c, [-12, -171, 12, -171, 0, -179], '#33456a', 2.6); },
  stone: (c) => { poly(c, [-58, -143, 58, -143, 47, -157, -47, -157], '#d9ae70', 2.8); disc(c, 0, -150, 4.5, '#3f9a92', 2); },
  lift: (c) => { rect(c, -24, -161, 48, 17, '#232a47', 2.6, INK, 4); poly(c, [-15, -152.5, -4, -157, -4, -148], '#ff7d90'); poly(c, [15, -152.5, 4, -157, 4, -148], '#ff7d90'); }
};
export function paintFrame(c, look) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  CROWNS[look.name](c);
  poly(c, doorPath(look.top, POST), look.frame, 3.4);
  // The side that lies in the shade
  const inner = doorPath(look.top);
  const outer = doorPath(look.top, POST);
  const half = outer.length / 2;
  const from = half - (half % 2);
  poly(c, [...outer.slice(from), ...pairsBack(inner.slice(from))], look.edge);
  poly(c, outer, null, 3.4);
  c.restore();
}
const pairsBack = (xy) => { const out = []; for (let i = xy.length - 2; i >= 0; i -= 2) out.push(xy[i], xy[i + 1]); return out; };

/** The next room as one sees it through the door: a floor, walls, and a light at the far end. */
export function paintBeyond(c, color) {
  rect(c, -42, -DOOR_H, DOOR_W, DOOR_H, color);
  poly(c, [-42, 0, 42, 0, 20, -24, -20, -24], '#ffffff66');
  poly(c, [-20, -24, 20, -24, 20, -112, -20, -112], '#ffffff8c');
  line(c, [-42, 0, -20, -24, -20, -112, -42, -DOOR_H], '#1a1c2e1f', 1.6);
  line(c, [42, 0, 20, -24, 20, -112, 42, -DOOR_H], '#1a1c2e1f', 1.6);
  line(c, [-20, -24, 20, -24], '#1a1c2e1f', 1.6);
}

/** A padlock on its chain, in the middle of (0, 0). */
export function paintLock(c) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  shape(c, 'M-9 -2V-10A9 9 0 0 1 9 -10V-2', null, 8);
  shape(c, 'M-9 -2V-10A9 9 0 0 1 9 -10V-2', null, 3.8, '#cfd8ea');
  rect(c, -15, -3, 30, 24, '#ff5d5d', 3, INK, 6);
  rect(c, -11, 0.5, 9, 3.4, '#ffffff88', 0, INK, 1.7);
  disc(c, 0, 8, 3.6, INK);
  poly(c, [-2, 8, 2, 8, 3, 15, -3, 15], INK);
  c.restore();
}

/** The key of the first two chapters in its three pieces; those still missing are dotted. */
export function paintKey(c, pieces) {
  const PARTS = ['M-26 -8A8 8 0 1 0 -26 8A8 8 0 0 0 -18.6 3H-8V-3H-18.6A8 8 0 0 0 -26 -8ZM-26 -3A3 3 0 1 1 -26 3A3 3 0 0 1 -26 -3Z', 'M-6 -3H9V3H-6Z', 'M11 -3H30V9H25V4H21V7H16V3H11Z'];
  c.save();
  c.lineJoin = c.lineCap = 'round';
  PARTS.forEach((d, i) => {
    if (i >= pieces) c.setLineDash?.([2.5, 3.5]);
    shape(c, d, i < pieces ? GOLD : null, i < pieces ? 2 : 1.6, i < pieces ? INK : '#8b84a0');
  });
  c.setLineDash?.([]);
  c.restore();
}
export { CHAPTERS, INK, PAPER };
