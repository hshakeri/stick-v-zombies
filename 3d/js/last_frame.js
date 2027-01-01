// The last frame: the picture somebody took before stage 1. It hangs in the hall at the end
// with everybody who has joined in colour, the others in outline, and one empty spot. The
// photo after the finale fills that spot, and the picture is the one on the results.
import { StickFigureRenderer } from '../../js/entities/stickman.js?v=11.9';
import { dress } from '../../2d/characters2d.js?v=2.3';
import { INK, at, disc, line, rect, shape, word } from './pen.js?v=1.1';
import { drawPaperCloud } from './place_props.js?v=1.2';
import { drawWindowHouse, plain } from './room_props_a.js?v=1.0';
import { FRIEND_JOINS } from './story.js?v=2.2';

export const FRAME_W = 440;
export const FRAME_H = 248;
/** id, colour, x, size, hollow head, pose. H4C3R stands beside Orange. */
const CAST = Object.freeze([
  ['green', '#33dd66', -176, 0.98, false, 'wave', 1], ['yellow', '#ffcc00', -130, 0.98, false, 'idle', 1], ['red', '#ff3344', -84, 0.98, false, 'wave', 1],
  ['blue', '#2299ff', -40, 0.98, false, 'idle', 1], ['orange', '#ff7700', 8, 1.08, true, 'wave', 1], ['h4c3r', '#22b8c9', 58, 1, true, 'wave', -1],
  ['purple', '#a855f7', 102, 0.98, false, 'idle', -1], ['chosen', '#111111', 146, 1.06, true, 'idle', -1], ['king', '#cc6600', 190, 1.06, false, 'idle', -1]
]);
const pens = new Map();
function pen(id, color, hollow, ghost) {
  const key = id + ghost;
  if (!pens.has(key)) {
    const p = new StickFigureRenderer(color, 5, 1, hollow);
    if (!ghost) dress(p, () => id);
    pens.set(key, p);
  }
  return pens.get(key);
}

/** Who is in the picture so far, from the furthest stage cleared. */
export const inPicture = (cleared, done) => (id) => id === 'orange' || (id === 'h4c3r' ? done : (FRIEND_JOINS[id] || 99) <= cleared + 1);

/** Draws the picture with its centre at the foot of the group: x from -220 to 220, y from -206 to 42. */
function scene(c, shows, done) {
  rect(c, -220, -206, 440, 248, '#d3ecf7');
  rect(c, -220, -60, 440, 102, '#cfe8b8');
  shape(c, 'M-220 -44 Q-120 -92 -10 -60 T220 -70 V42 H-220Z', '#b4dc96', 2.4, '#7fae62');
  for (const [x, y, s] of [[-150, -168, 0.42], [96, -178, 0.36]]) at(c, x, y, () => drawPaperCloud(c, '#ffffff'), s);
  disc(c, 176, -168, 17, '#ffd23e', 2.6);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.2; line(c, [176 + Math.cos(a) * 23, -168 + Math.sin(a) * 23, 176 + Math.cos(a) * 31, -168 + Math.sin(a) * 31], '#f2a92e', 3); }
  for (const [x, w, h, wall, bar] of [[-166, 92, 112, '#fff3da', '#ef8a80'], [-52, 76, 134, '#ffe2c4', '#7fb8e0'], [74, 84, 120, '#f3e6ff', '#8ecf9a']]) at(c, x, -50, () => drawWindowHouse(c, w, h, wall, bar));
  for (const [id, color, x, size, hollow, pose, facing] of CAST) {
    const here = shows(id);
    at(c, x, 20, () => {
      if (here) {
        disc(c, 0, 2, 17, 'rgba(40, 70, 30, 0.28)', 0, INK, 4);
        pen(id, color, hollow, '').draw(c, { x: 0, y: 0, facing, pose, animTimer: 0.35, isGrounded: true, isHurt: false, isAwakened: false, weaponType: id === 'king' ? 'staff' : null, suppressGlow: true });
        return;
      }
      // Nobody yet: where they will stand
      c.setLineDash?.([5, 5]);
      disc(c, 0, -60, 11, null, 2.4, '#8a94a8');
      line(c, [0, -48, 0, -22, -9, 0], '#8a94a8', 2.4);
      line(c, [0, -22, 9, 0], '#8a94a8', 2.4);
      line(c, [-14, -30, 0, -42, 14, -30], '#8a94a8', 2.4);
      c.setLineDash?.([]);
    }, size * 1.08);
  }
  // The cursor is in it too
  if (shows('cursor')) at(c, -207, -96, () => shape(c, 'M0 0 V26 L7 20 L12 31 L17 29 L12 18 H21Z', '#ffffff', 2.6));
  if (done) at(c, 0, 33, () => word(c, 'THE LAST FRAME', 0, 0, "400 13px 'Bungee', Impact, sans-serif", '#35553a'));
}

/** The picture, `w` wide, its top left corner at (x, y). `done`: the photo has been taken. */
export function drawLastFrame(c, x, y, w, { cleared = 0, done = false } = {}) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, w * FRAME_H / FRAME_W);
  c.clip();
  c.translate(x + w / 2, y + w * 206 / FRAME_W);
  c.scale(w / FRAME_W, w / FRAME_W);
  c.lineJoin = c.lineCap = 'round';
  scene(c, inPicture(cleared, done), done);
  c.restore();
}

/** The gold frame around it, on the wall, and its plate. */
export function drawFramed(c, x, y, w, state) {
  const h = w * FRAME_H / FRAME_W;
  rect(c, x - 20 + 6, y - 20 + 9, w + 40, h + 40, 'rgba(40, 24, 16, 0.25)', 0, INK, 6);
  rect(c, x - 20, y - 20, w + 40, h + 40, '#d9a43a', 4, INK, 6);
  rect(c, x - 12, y - 12, w + 24, h + 24, '#f3cf73', 0, INK, 4);
  rect(c, x - 5, y - 5, w + 10, h + 10, '#8a5a26', 2.6);
  drawLastFrame(c, x, y, w, state);
  for (const [dx, dy] of [[-20, -20], [w + 20, -20], [-20, h + 20], [w + 20, h + 20]]) at(c, x + dx, y + dy, () => { rect(c, -12, -12, 24, 24, '#f3cf73', 3.4, INK, 6); disc(c, 0, 0, 5, '#b9802a', 2); });
  rect(c, x + w / 2 - 92, y + h + 13, 184, 25, '#f3cf73', 3.4, INK, 5);
  word(c, state.done ? 'THE LAST FRAME' : 'ONE FRAME MISSING', x + w / 2, y + h + 26, plain(13), '#4a2e12');
}
