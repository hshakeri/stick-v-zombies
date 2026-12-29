// ============================================================================
// How the pencil's work looks (pencil.js holds what it does). The 2D edition
// draws all of it in the arena; the 3D edition builds lines, springs and pages
// as solid objects (pencil3d.js), borrows the door and the scraps from here for
// their pictures, and draws the moving pencil and the ghost stroke on its overlay.
//
// `at(x, y, z)` turns a place in the arena into a point to draw at; the 2D arena
// is already in place, so it needs none.
// ============================================================================
import { COLORS, INK, PAPER, drawPencil, path, spark } from './door_motif.js?v=1.1';
import { DOOR, pencil } from './pencil.js?v=1.2';

export const LINE = '#ff9d2e';
const LIGHT = '#ffe3a8';
const stay = (x, y) => ({ x, y, scale: 1 });
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** 1 while a line is fresh, falling to 0 over its last moments. */
export const lineAlpha = (line) => clamp((line.life - line.age) / 1.2);

function trace(ctx, pts, at, z, drop = 0) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const p = at(pts[i].x, pts[i].y + drop, z);
    if (i) ctx.lineTo(p.x, p.y);
    else ctx.moveTo(p.x, p.y);
  }
}

function strokes(ctx, pts, at, z, scale = 1) {
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [color, width, drop] of [[INK, 13, 5], [LINE, 8, 5], [LIGHT, 2, 3]]) {
    trace(ctx, pts, at, z, drop);
    ctx.strokeStyle = color;
    ctx.lineWidth = width * scale;
    ctx.stroke();
  }
}

function spring(ctx, s) {
  const tall = 27 * clamp(s.age / 0.1) * (1 - 0.65 * s.press);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.globalAlpha *= clamp(s.life / 0.4);
  const xy = [];
  for (let i = 0; i <= 6; i++) xy.push(i % 2 ? 15 : -15, -tall * i / 6);
  ctx.lineCap = ctx.lineJoin = 'round';
  path(ctx, xy, INK, 9);
  path(ctx, xy, LINE, 5);
  path(ctx, [-20, -tall, 20, -tall], INK, 9);
  path(ctx, [-20, -tall, 20, -tall], LIGHT, 4.5);
  ctx.restore();
}

/** A torn corner of the page, centred on the origin. */
export function paintScrap(ctx) {
  ctx.lineJoin = 'round';
  path(ctx, [-17, -19, 15, -17, 18, 9, 7, 19, -15, 17, -11, 4, -19, -4, -17, -19], INK, 5, PAPER);
  path(ctx, [-13, -9, 13, -8], '#c1e1ea', 2);
  path(ctx, [-12, 12, 6, 13], '#c1e1ea', 2);
  spark(ctx, 1, 1, 9, '#ffbf35');
}

// Wobbly sides, in the order they were found: up the left post, across, down, and the sill.
const SIDES = [
  [-62, 0, -59, -88, -62, -172], [-62, -172, 2, -175, 62, -170], [62, -170, 59, -82, 62, 0], [62, 0, -4, 3, -62, 0]
];

function along(side, f) {
  const [ax, ay, bx, by, cx, cy] = side;
  // A bend through the middle point, cut at f.
  const mx = 2 * bx - (ax + cx) / 2;
  const my = 2 * by - (ay + cy) / 2;
  const xy = [];
  for (let i = 0; i <= 8; i++) {
    const t = (f * i) / 8;
    const u = 1 - t;
    xy.push(u * u * ax + 2 * u * t * mx + t * t * cx, u * u * ay + 2 * u * t * my + t * t * cy);
  }
  return xy;
}

function home(ctx, open) {
  // A window, a pitched roof and a little path home.
  ctx.save();
  ctx.translate(0, -86);
  ctx.scale(3.3 * open, 3.12);
  path(ctx, [-18.5, 27.5, -18.5, -27.5, 18.5, -27.5, 18.5, 27.5], null, 0, '#9deee9');
  path(ctx, [-18.5, 27.5, -18.5, 10, 18.5, 8, 18.5, 27.5], null, 0, '#76cf97');
  path(ctx, [-12, 27.5, -2, 8, 2, 8, 14, 27.5], null, 0, PAPER);
  path(ctx, [-10, -3, -10, 10, 10, 10, 10, -3, 0, -14], INK, 1, '#ffe288');
  path(ctx, [-13, -3, 0, -15, 13, -3], INK, 1.4);
  path(ctx, [-3, 9, -3, 2, 3, 2, 3, 9], INK, 0.6, '#f97546');
  spark(ctx, 12, -20, 5, PAPER);
  ctx.restore();
}

/** The last door, standing on the origin: what is drawn of it, and what is missing. */
export function paintDoor(ctx, d, time, reduced = false) {
  const open = d.state === 'open' ? clamp(d.t / 0.5) : 0;
  const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(time * 5);
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  if (d.state === 'ask' || open) {
    const glow = ctx.createRadialGradient(0, -86, 20, 0, -86, 170);
    glow.addColorStop(0, `rgba(255, 224, 138, ${open ? 0.75 : 0.28 + 0.2 * pulse})`);
    glow.addColorStop(1, 'rgba(255, 224, 138, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-170, -256, 340, 340);
  }
  path(ctx, [-62, 0, -62, -172, 62, -170, 62, 0], null, 0, 'rgba(255, 248, 216, 0.5)');
  if (open) home(ctx, open);
  for (let i = 0; i < 4; i++) {
    const last = i === 3;
    const f = last ? d.last : i < d.sides - 1 ? 1 : i === d.sides - 1 ? d.grow : 0;
    if (f < 1) {
      ctx.setLineDash([7, 10]);
      path(ctx, along(SIDES[i], 1), INK, 7);
      path(ctx, along(SIDES[i], 1), last && d.state === 'ask' ? `rgba(255, 191, 53, ${0.55 + 0.45 * pulse})` : '#c9cbe0', 3.5);
      ctx.setLineDash([]);
    }
    if (f <= 0.01) continue;
    path(ctx, along(SIDES[i], f), INK, 14);
    path(ctx, along(SIDES[i], f), COLORS[i], 8.5);
  }
  if (d.state === 'ask' && d.last > 0) {
    const tip = along(SIDES[3], d.last);
    ctx.translate(tip[16], tip[17]);
    ctx.scale(1.5, 1.5);
    drawPencil(ctx, 0, 0);
  }
  ctx.restore();
}

/** 2D: behind everyone. */
export function drawPencilBack(ctx, time, reduced) {
  if (!pencil.on) return;
  const d = pencil.door;
  if (d) {
    ctx.save();
    ctx.translate(d.x, pencil.groundY - DOOR.lift);
    paintDoor(ctx, d, time, reduced);
    ctx.restore();
  }
  for (const p of pencil.pages) {
    ctx.save();
    ctx.globalAlpha *= 0.82 * clamp(p.left / 0.25);
    trace(ctx, p.shape, stay);
    ctx.closePath();
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.clip();
    for (let y = p.minY + 16; y < p.maxY; y += 16) path(ctx, [p.minX, y, p.maxX, y], '#c1e1ea', 2);
    path(ctx, [p.minX + 18, p.minY, p.minX + 18, p.maxY], '#e58a85', 2);
    ctx.restore();
  }
  for (const line of pencil.lines) {
    ctx.save();
    ctx.globalAlpha *= lineAlpha(line);
    strokes(ctx, line.pts, stay);
    ctx.restore();
  }
  for (const s of pencil.springs) spring(ctx, s);
  for (const s of pencil.scraps) {
    ctx.save();
    ctx.translate(s.x, s.y + (reduced ? 0 : 5 * Math.sin(time * 2.4 + s.x)));
    ctx.rotate(reduced ? 0 : 0.1 * Math.sin(time * 1.7 + s.x));
    paintScrap(ctx);
    ctx.restore();
  }
}

/** Both editions, over everyone: the edge of a page, the pencil at work and the stroke to try. */
export function drawPencilFront(ctx, time, guide, player, { at = stay, solid = false, reduced = false } = {}) {
  if (!pencil.on) return;
  if (!solid) {
    for (const p of pencil.pages) {
      const pop = 1 + 0.5 * clamp(1 - p.age / 0.15);
      ctx.save();
      ctx.globalAlpha *= clamp(p.left / 0.25);
      strokes(ctx, [...p.shape, p.shape[0]], stay, 0, pop);
      ctx.restore();
    }
  }
  const s = pencil.stroke;
  if (s) {
    const tip = at(s.tip.x, s.tip.y, s.z);
    const px = tip.x;
    const py = tip.y;
    const scale = tip.scale || 1;
    if (!solid) strokes(ctx, [...s.pts, s.tip], at, s.z, scale);
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(scale * 1.15, scale * 1.15);
    if (!reduced) ctx.rotate(0.12 * Math.sin(time * 26));
    drawPencil(ctx, 0, 0);
    ctx.restore();
  } else if (guide?.path) {
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.setLineDash([3, 12]);
    for (const [color, width] of [[INK, 8], [LIGHT, 4.5]]) {
      trace(ctx, guide.path, at, player.z);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const there = pointAlong(guide.path, reduced ? 1 : clamp(((time * 0.55) % 1) * 1.25));
    const p = at(there.x, there.y, player.z);
    ctx.globalAlpha *= 0.85;
    ctx.translate(p.x, p.y);
    drawPencil(ctx, 0, 0);
    ctx.restore();
  }
}

export function pointAlong(pts, f) {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  let left = total * f;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= d) return { x: a.x + ((b.x - a.x) * left) / (d || 1), y: a.y + ((b.y - a.y) * left) / (d || 1) };
    left -= d;
  }
  return pts[pts.length - 1];
}
