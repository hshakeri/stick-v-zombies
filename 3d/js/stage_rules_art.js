// ============================================================================
// What the stage rules look like (rule_book.js says what they do).
//
//   drawProp    a thing that stands on the stage, drawn around its foot. The 2D
//               edition draws it in place, stage_rules3d.js paints it on a card.
//   drawFloor   marks on the ground: zones, the #, shadows, the eraser.
//   drawSigns   what floats: cursors, keys, wires, echoes, the wind.
//
// `at(x, y, z)` turns a place in the arena into a point to draw at; the 2D arena
// is already in place, so it needs none.
// ============================================================================
import { StickFigureRenderer } from '../../js/entities/stickman.js?v=12.4';
import { INK, PAPER, path, spark } from './door_motif.js?v=1.1';
import { FINDS } from './room_gallery.js?v=1.5';
import { TIDE_LEVEL } from './shape_art.js?v=1.0';
import { stageRules, ZONE_DEPTH } from './stage_rules.js?v=2.4';

const stay = (x, y) => ({ x, y, scale: 1 });
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const TYPE = "'Bungee', Impact, 'Trebuchet MS', sans-serif";
const MONO = "'JetBrains Mono', ui-monospace, Menlo, Consolas, monospace";

function box(c, x, y, w, h, r, fill, stroke = INK, line = 5) {
  c.beginPath();
  if (c.roundRect && r) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = line; c.stroke(); }
}
function disc(c, x, y, r, fill, stroke = INK, line = 5) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = line; c.stroke(); }
}
/** Text that shrinks to fit. */
function words(c, text, x, y, size, max, fill, font = TYPE, weight = '900') {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `${weight} ${size}px ${font}`;
  const w = c.measureText(text).width;
  if (w > max) c.font = `${weight} ${Math.max(9, Math.floor(size * max / w))}px ${font}`;
  c.fillStyle = fill;
  c.fillText(text, x, y);
}

// ---------------------------------------------------------------------------
// Props: the origin is the middle of the foot, up is negative
// ---------------------------------------------------------------------------

const PROPS = {
  download(c, p, t) {
    const fill = clamp(p.fill || 0);
    box(c, -46, -10, 92, 12, 4, '#3a4570');
    path(c, [-34, -94, 16, -94, 34, -76, 34, -10, -34, -10, -34, -94], INK, 6, PAPER);
    c.save();
    c.beginPath();
    c.rect(-31, -12 - 79 * fill, 62, 80 * fill);
    c.clip();
    path(c, [-31, -91, 15, -91, 31, -75, 31, -13, -31, -13, -31, -91], null, 0, p.stalled ? '#ff8a94' : '#58d9ff');
    c.restore();
    path(c, [16, -94, 16, -76, 34, -76], INK, 4, '#d5dcf0');
    const dip = p.stalled ? 0 : 4 * Math.sin(t * 5);
    path(c, [-8, -68 + dip, 8, -68 + dip, 8, -46 + dip, 19, -46 + dip, 0, -25 + dip, -19, -46 + dip, -8, -46 + dip, -8, -68 + dip], INK, 5, p.stalled ? '#e0324f' : '#53efa6');
    box(c, -48, -116, 96, 15, 7, '#141a30', INK, 4);
    box(c, -45, -113, Math.max(4, 90 * fill), 9, 4, p.stalled ? '#ff5a72' : '#58d9ff', null);
  },
  bin(c, p, t) {
    path(c, [-36, -78, 36, -78, 28, 0, -28, 0, -36, -78], INK, 6, '#30a99c');
    path(c, [-17, -66, -13, -12], INK, 5); path(c, [0, -66, 0, -12], INK, 5); path(c, [17, -66, 13, -12], INK, 5);
    c.save();
    c.translate(-40, -84);
    c.rotate(-0.22 - 0.5 * clamp(p.shake || 0, 0, 0.4));
    box(c, -4, -12, 90, 14, 5, '#b0ffe2');
    box(c, 32, -21, 20, 10, 4, '#b0ffe2');
    c.restore();
    c.save();
    c.translate(0, -39);
    for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); path(c, [-7, -14, 6, -17, 1, -24, 13, -14, 5, -3, 4, -10, -7, -8, -7, -14], INK, 2.5, PAPER); }
    c.restore();
    if (Math.sin(t * 1.7) > 0.7) spark(c, 30, -104, 7, '#5ff2ff');
  },
  // H4C3R's first drawing: nobody ever finished it.
  sketch(c, p, t) {
    const walk = p.moving ? Math.sin(p.walk * 0.11) : 0;
    const wave = p.moving || p.scared > 0 ? 0 : Math.sin(t * 7);
    const shiver = p.scared > 0 ? Math.sin(t * 60) * 1.6 : 0;
    c.translate(shiver, 0);
    c.lineCap = c.lineJoin = 'round';
    const line = (xy, dash) => {
      c.setLineDash?.([]);
      path(c, xy, INK, 9);
      c.setLineDash?.(dash || []);
      path(c, xy, '#eef6ff', 4.5);
      c.setLineDash?.([]);
    };
    const crouch = p.scared > 0 ? 9 : 0;
    const hip = -27 + crouch * 0.5;
    const neck = -52 + crouch;
    line([0, hip, -5 - 9 * walk, -13, -8 - 13 * walk, 0]);
    line([0, hip, 6 + 9 * walk, -13, 9 + 13 * walk, 0], [5, 6]); // this leg was never inked
    line([0, hip, 0, neck]);
    line(p.scared > 0 ? [0, neck + 6, -10, neck - 4, -5, neck - 16] : [0, neck + 6, -13, neck + 14, -16, neck + 26 + 3 * walk]);
    line(p.scared > 0 ? [0, neck + 6, 10, neck - 4, 5, neck - 16] : [0, neck + 6, 13, neck - 3, 18 + 5 * wave, neck - 20]);
    c.beginPath(); c.arc(0, neck - 12, 11.5, 0.5, TAU - 0.35); c.strokeStyle = INK; c.lineWidth = 9; c.stroke();
    c.strokeStyle = '#eef6ff'; c.lineWidth = 4.5; c.stroke(); // the circle of the head does not close
    disc(c, 3, neck - 14, 1.9, '#eef6ff', null); disc(c, -4, neck - 14, 1.9, '#eef6ff', null);
  },
  paper(c, p, t) {
    const late = p.left < 2 ? Math.sin(t * 34) * (2 - p.left) * 2.4 : 0;
    c.translate(late, -16);
    c.rotate(p.roll || 0);
    path(c, [-17, 4, -14, -11, -3, -17, 11, -14, 18, -2, 14, 12, 1, 17, -13, 13, -17, 4], INK, 5, '#f3f6ff');
    path(c, [-12, -4, -2, -8, 4, 2], '#9fb0cc', 2.5); path(c, [4, 2, 12, -3], '#9fb0cc', 2.5); path(c, [4, 2, -2, 11], '#9fb0cc', 2.5);
    disc(c, -5, -1, 2, p.left < 2 ? '#e0324f' : '#53705f', null); disc(c, 6, 5, 2, p.left < 2 ? '#e0324f' : '#53705f', null);
  },
  prompt(c, p, t) {
    box(c, -125, -74, 250, 74, 10, p.ran ? '#0f4a34' : '#0b2a24', '#53efa6', 4);
    box(c, -125, -74, 250, 17, 6, '#53efa6', null);
    for (let i = 0; i < 3; i++) disc(c, -114 + i * 13, -65.5, 4, '#0b2a24', null);
    const text = p.ran ? 'done' : (p.words || []).join(' && ');
    words(c, `> ${text}${Math.sin(t * 6) > 0 ? '_' : ' '}`, 0, -27, 21, 226, p.ran ? '#b9ffd9' : '#fff8e2', MONO, '800');
    if (Number.isFinite(p.left) && !p.ran) box(c, -118, -7, 236 * clamp(p.left / 11), 4, 0, p.left < 3 ? '#ff5d8f' : '#53efa6', null);
  },
  tab(c, p, t) {
    const worn = 1 - clamp(p.hp / 8);
    c.rotate(Math.sin(t * 40) * 0.02 * worn);
    path(c, [-58, -86, -52, -104, -4, -104, 4, -86, 58, -86, 58, 0, -58, 0, -58, -86], INK, 6, '#5fe0ff');
    box(c, -50, -78, 100, 70, 3, '#0d1530', INK, 3);
    for (let i = 0; i < 5; i++) path(c, [-42, -68 + i * 13, -42 + ((i * 37) % 60) + 22, -68 + i * 13], 'rgba(95, 224, 255, .28)', 3);
    path(c, [-20, -8, -14, -34, 12, -36, 22, -8], 'rgba(95, 224, 255, .5)', 4, '#1b2b58'); // the way out
    disc(c, 38, -95 + 9, 15, '#ff3b5e', INK, 5);
    path(c, [32, -92, 44, -80], '#ffffff', 5); path(c, [44, -92, 32, -80], '#ffffff', 5);
    if (worn > 0.2) path(c, [-50, -60, -26, -50, -34, -34, -10, -22], '#ffffff', 3);
    if (worn > 0.55) path(c, [50, -70, 24, -56, 32, -40, 12, -28], '#ffffff', 3);
  },
  mound(c, p, t) {
    const up = p.moving ? 1 : 1.25 + 0.12 * Math.sin(t * 40);
    c.scale(1, up);
    c.beginPath(); c.moveTo(-42, 0); c.quadraticCurveTo(-24, -6, -16, -22); c.quadraticCurveTo(0, -44, 17, -21); c.quadraticCurveTo(25, -6, 42, 0); c.closePath();
    c.fillStyle = '#eebd6a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 5; c.stroke();
    path(c, [-14, -10, -4, -22, 8, -12], '#c2852f', 3.5);
    if (p.moving) for (let i = 1; i < 4; i++) disc(c, -p.dir * (34 + i * 17), -4 - ((t * 9 + i) % 2) * 6, 6 - i, '#ffd89a', INK, 2.5);
    else { path(c, [-6, -29, -9, -44], INK, 6); path(c, [-6, -29, -9, -44], '#6b8f4f', 3); path(c, [6, -29, 10, -43], INK, 6); path(c, [6, -29, 10, -43], '#6b8f4f', 3); }
  },
  house(c, p, t) {
    const wall = ['#d9995a', '#c9b06a', '#b9885f'][p.look || 0];
    const roof = ['#e0503f', '#4a86c9', '#7a9c3f'][p.look || 0];
    const outline = [-52, 0, -52, -62, -64, -62, 0, -120, 64, -62, 52, -62, 52, 0, -52, 0];
    c.setLineDash?.([9, 8]);
    path(c, outline, INK, 7); path(c, outline, PAPER, 3);
    c.setLineDash?.([]);
    const h = 124 * clamp(p.fill);
    if (h > 1) {
      c.save();
      c.beginPath(); c.rect(-72, -h, 144, h + 4); c.clip();
      path(c, [-52, 0, -52, -62, 52, -62, 52, 0, -52, 0], INK, 6, wall);
      path(c, [-66, -60, 0, -120, 66, -60, -66, -60], INK, 6, roof);
      box(c, -34, -40, 26, 40, 2, '#5c3820', INK, 4);
      box(c, 10, -44, 26, 24, 2, '#7fe0ff', INK, 4); path(c, [23, -44, 23, -20], INK, 3);
      disc(c, -14, -20, 2.5, '#ffd23e', null);
      c.restore();
      if (p.fill < 0.98) { // the pencil is still at it
        path(c, [-66, -h, 66, -h], p.drawn > 0 ? '#ffd23e' : 'rgba(255, 248, 216, .8)', 3);
      }
    }
    if (p.fill > 0.98 && Math.sin(t * 2 + (p.look || 0)) > 0.6) spark(c, 40, -108, 7, '#ffd23e');
  },
  dot(c, p, t) {
    const r = 21 + (p.on ? 2.5 * Math.sin(t * 8) : 0);
    path(c, [-46, -3, 46, -3], INK, 9); path(c, [-46, -3, 46, -3], 'rgba(255,255,255,.75)', 4);
    disc(c, 0, -26, r + 8, p.on ? 'rgba(255, 59, 94, .3)' : 'rgba(255,255,255,.14)', null);
    disc(c, 0, -26, r, p.on ? '#ff2f55' : '#9aa1b5', INK, 5);
    disc(c, -7, -34, 5, 'rgba(255, 255, 255, .85)', null);
  },
  switch(c, p) {
    box(c, -6, -44, 12, 44, 3, '#5b6178');
    for (const i of [0, 1]) {
      const on = p.front === i;
      const x = i ? 2 : -54;
      path(c, [x, -46, x + 7, on ? -92 : -82, x + 45, on ? -92 : -82, x + 52, -46, x, -46], INK, 5, on ? (i ? '#ff9d3c' : '#5fe0ff') : '#40486a');
      words(c, String(i + 1), x + 26, on ? -67 : -63, on ? 30 : 22, 40, on ? INK : '#9aa3c6');
    }
    path(c, [-58, -46, 58, -46], INK, 7); path(c, [-56, -46, 56, -46], '#dcebff', 3);
  },
  record(c, p, t) {
    box(c, -60, -22, 120, 22, 6, '#2b3152');
    c.save();
    c.translate(-8, -34);
    c.scale(1, 0.42);
    disc(c, 0, 0, 46, '#1a1c2b', INK, 6);
    disc(c, 0, 0, 34, null, '#4b5070', 2); disc(c, 0, 0, 25, null, '#4b5070', 2);
    disc(c, 0, 0, 15, p.playing ? '#3ddc7a' : '#ff5a72', INK, 4);
    c.rotate(p.spin || 0);
    path(c, [16, 0, 42, 0], 'rgba(255,255,255,.35)', 4); path(c, [-16, 0, -42, 0], 'rgba(255,255,255,.35)', 4);
    c.restore();
    const arm = p.playing ? 0 : -16;
    path(c, [50, -26, 50, -62, 22 - arm, -44 + arm], INK, 10); path(c, [50, -26, 50, -62, 22 - arm, -44 + arm], '#e8ecf6', 5);
    disc(c, 50, -62, 7, '#ff5d8f', INK, 4);
    if (p.playing) {
      const beat = 1 - clamp((p.phase || 0) * 3);
      for (const [x, n] of [[-40, 0], [-4, 1], [30, 2]]) {
        const y = -78 - ((t * 24 + n * 17) % 40);
        c.globalAlpha = clamp(1 - (-y - 78) / 40) * (0.55 + 0.45 * beat);
        words(c, n % 2 ? '♫' : '♪', x, y, 21, 40, '#fff8d8', "'Trebuchet MS', sans-serif");
      }
      c.globalAlpha = 1;
    }
  },
  slide(c, p, t) {
    path(c, [-90, 0, -104, 40], INK, 7); path(c, [90, 0, 104, 40], INK, 7);
    box(c, -150, -96, 300, 96, 6, PAPER, INK, 6);
    box(c, -146, -92, 292, 16, 2, '#ffc24a', null);
    words(c, p.words || '', 0, -38 + (p.shake > 0 ? Math.sin(t * 50) * 2 : 0), 34, 270, INK);
  },
  flag(c, p, t) {
    path(c, [0, 0, 0, -126], INK, 11); path(c, [0, 0, 0, -126], '#e8ecf6', 5);
    disc(c, 0, -128, 6, '#ffd23e', INK, 4);
    const y = -44 - 78 * clamp(p.up || 0);
    const w = 5 * Math.sin(t * 6);
    path(c, [3, y, 26, y + 5 + w, 52, y + 1 - w, 46, y + 17, 52, y + 34 - w, 26, y + 37 + w, 3, y + 32, 3, y], INK, 5, '#ff8f2e');
    path(c, [18, y + 12, 27, y + 27, 36, y + 9], '#ffffff', 4.5);
    box(c, -26, -7, 52, 9, 3, '#8d93a6');
  }
};
export const PROP_KINDS = Object.freeze([...Object.keys(PROPS), ...Object.keys(FINDS)]);
/** The card a prop fits on, in px: [half width, height above the foot, room below it]. */
export const PROP_CARD = Object.freeze({
  download: [58, 128, 10], bin: [62, 122, 10], sketch: [34, 90, 10], paper: [28, 44, 10], prompt: [132, 82, 8], tab: [70, 116, 10], mound: [84, 70, 10],
  house: [78, 132, 10], dot: [54, 66, 10], switch: [66, 104, 10], record: [70, 126, 10], slide: [158, 104, 46], flag: [60, 140, 10],
  bell: [42, 98, 10], nodoor: [70, 136, 14], lockbox: [58, 94, 10]
});

/** Draws a prop around the origin of `c`. */
export function drawProp(c, p, t, { reduced = false } = {}) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  if (p.shake > 0 && !reduced) c.translate(Math.sin(t * 90) * 5 * clamp(p.shake / 0.3), 0);
  const born = p.kind === 'house' ? 1 : clamp((p.age || 1) / 0.18);
  if (born < 1) c.scale(born, born);
  (PROPS[p.kind] || FINDS[p.kind])?.(c, p, reduced ? 0 : t);
  c.restore();
}

/** All props in place, for the 2D arena. */
export function drawProps(ctx, t, opts) {
  for (const p of stageRules.extras.length ? [...stageRules.extras, ...stageRules.props] : stageRules.props) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (!p.still) {
      ctx.fillStyle = 'rgba(8, 10, 24, .32)';
      ctx.beginPath(); ctx.ellipse(0, 3, p.w * 0.55, 8, 0, 0, TAU); ctx.fill();
    }
    drawProp(ctx, p, t, opts);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// The floor
// ---------------------------------------------------------------------------

/** A stretch of floor as a shape on the screen. */
function band(ctx, at, x1, x2, y, depth = ZONE_DEPTH) {
  const a = at(x1, y, -depth);
  const b = at(x2, y, -depth);
  const c = at(x2, y, depth);
  const d = at(x1, y, depth);
  ctx.beginPath();
  if (Math.abs(c.y - b.y) < 5) ctx.rect(a.x, a.y - 5, b.x - a.x, 30);
  else { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); }
}

const ZONES = { lava: ['#ff6a1a', '#ffd23f'], bar: ['#4a86ff', '#ffc24a'], cut: ['#e0324f', '#ffffff'], floor: ['#e0324f', '#ffd400'] };

function zone(ctx, z, y, t, at, reduced) {
  const [fill, edge] = ZONES[z.kind] || ZONES.floor;
  const warned = z.warn > 0 ? 1 - z.warn / z.full : 1;
  const blink = reduced || z.warn <= 0 ? 1 : 0.65 + 0.35 * Math.sin(t * (10 + 16 * warned));
  ctx.save();
  band(ctx, at, z.x - z.half, z.x + z.half, y);
  ctx.globalAlpha *= z.warn > 0 ? (0.18 + 0.32 * warned) * blink : 0.85;
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.setLineDash?.(z.warn > 0 ? [14, 9] : []);
  ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = edge; ctx.stroke();
  ctx.setLineDash?.([]);
  if (z.warn > 0) { // it fills up from the middle: when it is full, it goes
    band(ctx, at, z.x - z.half * warned, z.x + z.half * warned, y, ZONE_DEPTH * warned);
    ctx.globalAlpha *= 0.3;
    ctx.fillStyle = fill;
    ctx.fill();
  } else if (z.kind === 'bar' || z.kind === 'lava') {
    const rise = clamp((z.age - z.full) / 0.12) * clamp(z.hold / 0.12);
    const n = z.kind === 'bar' ? 1 : Math.round(z.half / 24);
    for (let i = 0; i < n; i++) {
      const w = z.half * 2 / n;
      const x = z.x - z.half + w * i;
      const tall = z.kind === 'bar' ? 150 * rise : (26 + 14 * Math.sin(t * 9 + i * 1.9)) * rise;
      const p = at(x, y, 0);
      const q = at(x + w, y - tall, 0);
      if (z.kind === 'bar') {
        ctx.globalAlpha = 0.62; // somebody may be standing in it
        box(ctx, p.x, q.y, q.x - p.x, p.y - q.y, 4, fill, INK, 5);
      }
      else { path(ctx, [p.x, p.y, (p.x + q.x) / 2, q.y, q.x, p.y, p.x, p.y], null, 0, i % 2 ? '#ff8a23' : '#ffb02e'); }
    }
  }
  ctx.restore();
}

function shade(ctx, at, z, y, r, fill, ring = null, dash = null) {
  const p = at(z.x, y, z.z || 0);
  const e = at(z.x + r, y, z.z || 0);
  const rx = Math.max(10, Math.abs(e.x - p.x));
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 2, rx, rx * 0.27, 0, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (!ring) return;
  ctx.setLineDash?.(dash || []);
  ctx.strokeStyle = ring;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash?.([]);
}

const FLOORS = {
  2(ctx, w, s, t, at) {
    if (s.x === null || s.x === undefined) return;
    const y = w.groundY;
    const a = at(s.x, y + 14, 0);
    const b = at(s.x, y - 430, 0);
    const k = a.scale || 1;
    path(ctx, [a.x, a.y, b.x, b.y], INK, 9 * k); path(ctx, [a.x, a.y, b.x, b.y], '#ff4c69', 4.5 * k);
    path(ctx, [b.x - 17 * k, b.y - 26 * k, b.x + 17 * k, b.y - 26 * k, b.x + 17 * k, b.y - 9 * k, b.x, b.y + 9 * k, b.x - 17 * k, b.y - 9 * k, b.x - 17 * k, b.y - 26 * k], INK, 5 * k, '#ff4c69');
    path(ctx, [b.x - 7 * k * s.dir, b.y - 21 * k, b.x + 8 * k * s.dir, b.y - 13 * k, b.x - 7 * k * s.dir, b.y - 5 * k], '#ffffff', 3 * k);
  },
  13(ctx, w, s, t, at) {
    for (const z of w.live) {
      if (z._copy) shade(ctx, at, z, w.groundY, 26, null, 'rgba(220, 211, 255, .75)', [4, 6]);
      else { shade(ctx, at, z, w.groundY, 46, 'rgba(10, 6, 30, .72)'); shade(ctx, at, z, w.groundY, 46 + 4 * Math.sin(t * 5), null, '#b09bff'); }
    }
  },
  14(ctx, w, s, t, at) {
    for (const p of s.pads || []) {
      const on = Math.abs(w.player.x - p.x) < p.half;
      ctx.save();
      band(ctx, at, p.x - p.half, p.x + p.half, w.groundY);
      ctx.globalAlpha *= (on ? 0.5 : 0.28) + 0.4 * (p.fresh || 0);
      ctx.fillStyle = '#1fae6d'; ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = on ? '#c9ffe4' : '#53efa6';
      if (p.left < 2.5 && w.quarter) ctx.setLineDash?.([10, 8]);
      ctx.stroke();
      ctx.setLineDash?.([]);
      const m = at(p.x, w.groundY, 0);
      words(ctx, '#', m.x, m.y + 10, 30 * (m.scale || 1), 60, on ? '#ffffff' : '#b9ffd9');
      ctx.restore();
    }
  },
  28(ctx, w, s, t, at) {
    const a = at(-420, w.groundY + 9, 0);
    const b = at(420, w.groundY + 9, 0);
    const d = at(s.dot.x, w.groundY + 9, 0);
    path(ctx, [a.x, a.y, b.x, b.y], INK, 11); path(ctx, [a.x, a.y, b.x, b.y], 'rgba(255,255,255,.45)', 6); path(ctx, [a.x, a.y, d.x, d.y], '#ff2f55', 6);
    ctx.save();
    band(ctx, at, s.dot.x - 150, s.dot.x + 150, w.groundY);
    ctx.globalAlpha *= 0.16;
    ctx.fillStyle = s.on ? '#ff2f55' : '#ffffff';
    ctx.fill();
    ctx.restore();
  },
  30(ctx, w, s, t, at, reduced) {
    if (!s.playing || reduced) return;
    const go = clamp((s.phase || 0) * 1.6);
    const p = at(s.deck.x, w.groundY, 0);
    const e = at(s.deck.x + 60 + 760 * go, w.groundY, 0);
    const r = Math.abs(e.x - p.x);
    ctx.save();
    ctx.globalAlpha *= 0.6 * (1 - go);
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, r, r * 0.13, 0, 0, TAU);
    ctx.lineWidth = 7; ctx.strokeStyle = '#3ddc7a'; ctx.stroke();
    ctx.restore();
  },
  32(ctx, w, s, t, at) {
    const { dir } = s;
    const y = s.flag.y; // the floor this lap runs on, as far as it reaches
    const [x0, x1] = s.laps ? (s.laps === 1 ? [-980, 600] : [-600, 980]) : [-1080, 1080];
    // The way ahead, as steps drawn on the floor.
    const from = s.front === null ? -dir * 1000 : s.front;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    for (let x = -900; x <= 900; x += 120) {
      const ahead = (x - from) * dir > 30;
      if (!ahead || (s.flag.x - x) * dir < 40 || x < x0 + 40 || x > x1 - 40) continue;
      const a = at(x - dir * 30, y + 20, 60); const b = at(x, y + 6, 0); const c = at(x + dir * 30, y + 6, 0);
      ctx.globalAlpha = 0.9;
      path(ctx, [a.x, a.y, b.x, b.y, c.x, c.y], INK, 8); path(ctx, [a.x, a.y, b.x, b.y, c.x, c.y], '#ffd23e', 4);
    }
    ctx.restore();
    if (s.front === null) return;
    // Behind the eraser there is only paper.
    ctx.save();
    const front = clamp(s.front, x0, x1);
    const back = dir > 0 ? x0 : x1;
    band(ctx, at, Math.min(back, front), Math.max(back, front), y, s.laps ? 270 : 330);
    ctx.globalAlpha *= 0.82;
    ctx.fillStyle = '#f4f1ea';
    ctx.fill();
    ctx.restore();
    const p = at(s.front, y, 0);
    const k = p.scale || 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(k, k);
    ctx.rotate(dir * 0.16 + 0.05 * Math.sin(t * 17));
    ctx.lineJoin = 'round';
    box(ctx, -44, -150, 88, 96, 8, '#4a86ff', INK, 7);
    box(ctx, -44, -72, 88, 74, 12, '#ff9cb8', INK, 7);
    box(ctx, -36, -132, 72, 14, 4, '#dcebff', null);
    ctx.restore();
    for (let i = 0; i < 5; i++) {
      const q = at(s.front - dir * (18 + i * 26), y - ((t * 60 + i * 23) % 46), 0);
      disc(ctx, q.x, q.y, 4.5, '#ff9cb8', INK, 2);
    }
  }
};

/** Marks on the ground, under everybody. */
export function drawFloor(ctx, t, { at = stay, reduced = false } = {}) {
  const w = stageRules;
  if (!w.rule || !w.player) return;
  for (const z of w.zones) if (z.level < TIDE_LEVEL) zone(ctx, z, w.groundY, t, at, reduced); // a tide: 2d/shapes2d.js, room_shapes3d.js
  FLOORS[w.stage]?.(ctx, w, w.s, t, at, reduced);
}

// ---------------------------------------------------------------------------
// What floats
// ---------------------------------------------------------------------------

function pointer(ctx, x, y, k, t) {
  ctx.save();
  ctx.translate(x, y + 5 * Math.sin(t * 6));
  ctx.scale(k * 1.15, k * 1.15);
  ctx.rotate(2.52); // the tip points down at whoever it picked
  path(ctx, [0, 0, 0, 34, 8, 27, 14, 41, 21, 38, 15, 24, 26, 23, 0, 0], INK, 6, PAPER);
  ctx.restore();
}
function key(ctx, x, y, k, t) {
  ctx.save();
  ctx.translate(x, y + 3 * Math.sin(t * 5));
  ctx.scale(k, k);
  ctx.rotate(0.35 * Math.sin(t * 3));
  path(ctx, [4, 0, 30, 0, 30, 9], INK, 11); path(ctx, [20, 0, 20, 8], INK, 11);
  path(ctx, [4, 0, 30, 0, 30, 9], '#ffd23e', 5); path(ctx, [20, 0, 20, 8], '#ffd23e', 5);
  disc(ctx, -6, 0, 11, '#ffd23e', INK, 5); disc(ctx, -6, 0, 4, INK, null);
  ctx.restore();
}
function wires(ctx, w, t, at) {
  for (const [a, b] of w.links) {
    const p = at(a.x, a.y - (a.height || 56) * 0.6, a.z || 0);
    const q = at(b.x, b.y - (b.height || 56) * 0.6, b.z || 0);
    const dip = 26 + 6 * Math.sin(t * 7);
    for (const [color, line] of [[INK, 8], ['#ff7aa8', 4]]) {
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo((p.x + q.x) / 2, (p.y + q.y) / 2 + dip, q.x, q.y);
      ctx.strokeStyle = color; ctx.lineWidth = line; ctx.stroke();
    }
    const u = (t * 1.4) % 1;
    const x = (1 - u) ** 2 * p.x + 2 * u * (1 - u) * (p.x + q.x) / 2 + u * u * q.x;
    const y = (1 - u) ** 2 * p.y + 2 * u * (1 - u) * ((p.y + q.y) / 2 + dip) + u * u * q.y;
    spark(ctx, x, y, 8, '#ffffff');
  }
}

let tracer = null;
const SIGNS = {
  8(ctx, w, s, t, at) {
    w.bolts = (w.bolts || []).filter((b) => (b.t -= 1 / 60) > 0);
    for (const b of w.bolts) {
      const top = at(s.sign.x, w.groundY - 138, 0);
      const foot = at(b.x, w.groundY - 30, b.z);
      const mid = [(top.x + foot.x) / 2 + 22, (top.y + foot.y) / 2 - 8, (top.x + foot.x) / 2 - 16, (top.y + foot.y) / 2 + 12];
      path(ctx, [top.x, top.y, ...mid, foot.x, foot.y], INK, 10); path(ctx, [top.x, top.y, ...mid, foot.x, foot.y], '#8dffc8', 5);
    }
  },
  13(ctx, w, s, t, at) {
    for (const z of w.live) {
      if (!z._copy) continue;
      const p = at(z.x, z.y - (z.height || 56) * 0.5, z.z || 0);
      const k = p.scale || 1;
      ctx.fillStyle = 'rgba(226, 219, 255, .38)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 25 * k, (z.height || 56) * 0.62 * k, 0, 0, TAU); ctx.fill();
    }
  },
  18(ctx, w, s, t, at) {
    for (const z of w.live) if (z._key) { const p = at(z.x, z.y - (z.height || 56) - 30, z.z || 0); key(ctx, p.x, p.y, p.scale || 1, t); }
  },
  20(ctx, w, s, t, at, reduced) {
    if (s.state === 'calm') return;
    const blow = s.state === 'blow';
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalAlpha *= blow ? 0.75 : 0.35;
    for (let i = 0; i < (reduced ? 5 : 13); i++) {
      const u = ((t * (blow ? 1.15 : 0.5) + i * 0.377) % 1);
      const x = w.player.x + s.dir * (-760 + 1520 * u);
      const y = w.groundY - 30 - ((i * 97) % 330);
      const a = at(x, y, ((i * 53) % 200) - 100);
      const b = at(x + s.dir * (blow ? 120 : 60), y + 5 * Math.sin(t * 3 + i), ((i * 53) % 200) - 100);
      path(ctx, [a.x, a.y, b.x, b.y], '#ffffff', 3.5);
    }
    ctx.restore();
  },
  27(ctx, w, s, t, at) {
    tracer ||= new StickFigureRenderer('#5fe6d8', 5, 1, true);
    for (const e of s.echo || []) {
      if (e.t > 0.45) continue;
      const p = at(e.x, e.y, e.z);
      const k = p.scale || 1;
      const landing = clamp(1 - e.t / 0.45);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(k, k);
      tracer.draw(ctx, { x: 0, y: 0, facing: e.facing, pose: e.pose || 'attack_jab', animTimer: 0, isGrounded: true, isHurt: false, isAwakened: false, alpha: e.t > 0 ? 0.35 + 0.6 * landing : clamp(1 + e.t / 0.25), actionPhase: Math.min(0.6, landing * 0.6), suppressGlow: true });
      ctx.restore();
    }
  },
  29(ctx, w, s, t, at) {
    for (const z of w.live) {
      if (!z._away) continue;
      const p = at(z.x, z.y, z.z || 0);
      const k = p.scale || 1;
      const h = ((z.height || 56) + 26) * k;
      const half = Math.max(27, (z.radius || 18) + 12) * k;
      box(ctx, p.x - half, p.y - h, half * 2, h, 5, 'rgba(205, 222, 255, .55)', 'rgba(16, 19, 42, .8)', 3);
      box(ctx, p.x - half, p.y - h, half * 2, 13 * k, 4, z._tab ? '#ff9d3c' : '#5fe0ff', 'rgba(16, 19, 42, .8)', 3);
      words(ctx, `TAB ${z._tab + 1}`, p.x, p.y - h + 7 * k, 9 * k, half * 2 - 6, INK);
    }
  }
};

function tag(ctx, at, z, text, color) {
  const p = at(z.x, z.y - (z.height || 56) - 42, z.z || 0);
  const k = p.scale || 1;
  ctx.font = `900 ${Math.round(12 * k)}px 'Trebuchet MS', sans-serif`;
  const w = ctx.measureText(text).width + 14 * k;
  box(ctx, p.x - w / 2, p.y - 9 * k, w, 18 * k, 5, 'rgba(16,16,20,.86)', color, 1.5);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, p.x, p.y + 0.5);
}

/** What floats over the fight. */
export function drawSigns(ctx, t, { at = stay, reduced = false } = {}) {
  const w = stageRules;
  if (!w.rule || !w.player) return;
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  if (w.links.length) wires(ctx, w, t, at);
  SIGNS[w.stage]?.(ctx, w, w.s, t, at, reduced);
  const wish = w.wish();
  if (wish?.y < w.player.y - 60 || wish?.down) { // up there, or back down
    const p = at(wish.x, wish.y - 20 - (reduced ? 0 : 9 * Math.abs(Math.sin(t * 5))), 0);
    const k = Math.min(1.6, p.scale || 1);
    path(ctx, [p.x - 8 * k, p.y - 44 * k, p.x + 8 * k, p.y - 44 * k, p.x + 8 * k, p.y - 22 * k, p.x + 20 * k, p.y - 22 * k, p.x, p.y, p.x - 20 * k, p.y - 22 * k, p.x - 8 * k, p.y - 22 * k, p.x - 8 * k, p.y - 44 * k],
      INK, 6, '#ffd23e');
  }
  for (const p of w.s.picks || []) {
    if (p.on.isDead) continue;
    const at2 = at(p.on.x, p.on.y - (p.on.height || 56) - 12, p.on.z || 0);
    pointer(ctx, at2.x, at2.y - 22 * Math.max(0, 1 - p.age * 4), at2.scale || 1, reduced ? 0 : t);
  }
  for (const m of w.s.mounds || []) if (!m.moving) tag(ctx, at, { x: m.x, y: m.y, height: 20 }, 'HIT!', '#ffd400');
  ctx.restore();
}

/** Platforms a Smudge is rubbing at, and the outline of the ones that are gone. */
export function drawWiped(ctx, sm, t, { at = stay } = {}) {
  for (const list of [sm?.platforms, sm?.movingPlatforms]) {
    for (const p of list || []) {
      if (!(p._shaky > 0) && !(p._gone > 0)) continue;
      const h = p.height || 20;
      const a = at(p.x - p.width / 2, p.y - h, 0);
      const b = at(p.x + p.width / 2, p.y, 0);
      ctx.save();
      ctx.setLineDash?.([10, 8]);
      ctx.lineDashOffset = -t * 40;
      ctx.lineWidth = 4;
      ctx.strokeStyle = p._gone > 0 ? 'rgba(255,255,255,.55)' : '#ff5a72';
      ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      ctx.restore();
    }
  }
}

/** An arrow at the edge of the screen towards something the rule needs now. `x` is where it is on the screen. */
export function drawWish(ctx, x, width, height, t, left = 26, right = 26) {
  if (!Number.isFinite(x) || (x > left && x < width - right)) return;
  const dir = x <= left ? -1 : 1;
  ctx.save();
  ctx.translate(dir < 0 ? left + 8 : width - right - 8, height * 0.56);
  ctx.scale(dir, 1);
  ctx.translate(4 * Math.sin(t * 7), 0);
  ctx.lineJoin = 'round';
  path(ctx, [-24, -9, 0, -9, 0, -21, 22, 0, 0, 21, 0, 9, -24, 9, -24, -9], INK, 7, '#ffd23e');
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The chip under the stage name
// ---------------------------------------------------------------------------

/** Keeps the chip in step with the rule. */
export function syncRuleChip(doc = globalThis.document) {
  const row = doc?.querySelector?.('.hud-center');
  if (!row?.insertAdjacentHTML) return;
  const chip = stageRules.chip();
  const state = chip ? `${chip.name}|${chip.text}|${chip.loud}|${chip.goal === null ? '' : Math.round(chip.goal * 200)}` : '';
  if (state === syncRuleChip.shown) return;
  syncRuleChip.shown = state;
  let el = doc.getElementById('rule-chip');
  if (!el) {
    row.insertAdjacentHTML('beforeend', '<div id="rule-chip" hidden><b></b><span></span><i><u></u></i></div>');
    el = doc.getElementById('rule-chip');
    if (!el?.querySelector) return;
  }
  el.hidden = !chip;
  if (!chip) return;
  el.classList.toggle('loud', chip.loud);
  el.classList.toggle('goal', chip.goal !== null);
  el.querySelector('b').textContent = chip.name;
  el.querySelector('span').textContent = chip.text;
  if (chip.goal !== null) el.querySelector('u').style.width = `${(chip.goal * 100).toFixed(1)}%`;
}
