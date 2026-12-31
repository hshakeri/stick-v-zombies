// The pen our own places are drawn with (place_props.js, room_props_a.js, place_tiles.js,
// 2d/places2d.js, and the painted parts of places3d.js). Canvas in, shapes out.
export const INK = '#1a1c2e';
export const PAPER = '#fff6dc';
const TAU = Math.PI * 2;

function finish(c, fill, line, ink) {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = ink;
    c.stroke();
  }
}
export function rect(c, x, y, w, h, fill, line = 0, ink = INK, round = 0) {
  if (!round) {
    if (fill) {
      c.fillStyle = fill;
      c.fillRect(x, y, w, h);
    }
    if (line) {
      c.lineWidth = line;
      c.strokeStyle = ink;
      c.strokeRect(x, y, w, h);
    }
    return;
  }
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, round);
  else c.rect(x, y, w, h);
  finish(c, fill, line, ink);
}
export function disc(c, x, y, r, fill, line = 0, ink = INK, ry = r, turn = 0) {
  c.beginPath();
  c.ellipse(x, y, r, ry, turn, 0, TAU);
  finish(c, fill, line, ink);
}
/** A closed shape through x, y, x, y, ... */
export function poly(c, pts, fill, line = 0, ink = INK) {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  finish(c, fill, line, ink);
}
export function line(c, pts, color, width) {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
const paths = new Map();
/** An outline written as SVG path data; made once, and skipped where there is no Path2D. */
export function shape(c, d, fill, width = 0, ink = INK) {
  if (!globalThis.Path2D) return;
  let p = paths.get(d);
  if (!p) paths.set(d, p = new Path2D(d));
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (width) {
    c.lineWidth = width;
    c.strokeStyle = ink;
    c.stroke(p);
  }
}
export function word(c, text, x, y, font, color, align = 'center') {
  c.font = font;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(text, x, y);
}
export function at(c, x, y, draw, scale = 1, turn = 0) {
  c.save();
  c.translate(x, y);
  if (turn) c.rotate(turn);
  if (scale !== 1) c.scale(scale, scale);
  draw(c);
  c.restore();
}

const sheets = new Map();
/**
 * A picture painted once and then stamped: walls, floors, light. `scale` is how many
 * pixels one unit gets. Null where there is no canvas; paint() is then the caller's.
 */
export function sheet(key, w, h, scale, paint) {
  if (sheets.has(key)) return sheets.get(key);
  const canvas = globalThis.document?.createElement?.('canvas');
  const c = canvas?.getContext?.('2d');
  if (!c) return null;
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  c.save();
  c.scale(scale, scale);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  paint(c, w, h);
  c.restore();
  sheets.set(key, canvas);
  return canvas;
}
/** Lets go of the pictures of the last place; what is still needed is painted again. */
export const forgetSheets = () => sheets.clear();
/** Stamps a sheet, or paints it on the spot where there is none. */
export function stamp(c, key, x, y, w, h, scale, paint) {
  const s = sheet(key, w, h, scale, paint);
  if (s) c.drawImage(s, x, y, w, h);
  else at(c, x, y, () => paint(c, w, h));
}
/** A soft round light. */
export function glow(c, x, y, r, color, alpha = 1) {
  const s = sheet(`glow ${color}`, 64, 64, 1, (g) => {
    const light = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    light.addColorStop(0, color);
    light.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = light;
    g.fillRect(0, 0, 64, 64);
  });
  if (!s) return;
  const was = c.globalAlpha;
  c.globalAlpha = was * alpha;
  c.drawImage(s, x - r, y - r, r * 2, r * 2);
  c.globalAlpha = was;
}
/** The same number for the same i, between 0 and 1. */
export function chance(i, seed = 1) {
  let h = Math.imul(i * 374761393 + seed * 668265263, 0x9E3779B1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85EBCA6B);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
/** Calls draw(x, i) for each step of `size` that [x0, x1] touches. */
export function cells(x0, x1, size, draw, margin = 0) {
  for (let i = Math.floor((x0 - margin) / size); i * size < x1 + margin; i++) draw(i * size, i);
}
