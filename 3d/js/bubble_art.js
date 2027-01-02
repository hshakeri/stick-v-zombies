// ============================================================================
// How a speech bubble looks: its lettering, outline, colours, name tag, mood
// icon and the speaker's portrait. speech3d.js decides who speaks, when and
// where; everything here only draws, for both editions.
//
//   comic   the hero's friends: a white balloon with a halo in the speaker's colour
//   shout   a burst that always leaves room for its words; pale for friends,
//           dark and tinted with the boss's own colour for enemies
//   cyber   a terminal window (H4C3R, the Cursor, ViraBots)
//   pixel   a stepped frame (Rocket Corp's four guards)
//
// Words between *asterisks* on a line of their own are a noise. They are
// drawn slanted in the speaker's colour, without the asterisks.
// ============================================================================
import { LETTER_WIDTHS } from './speech_fonts.js?v=1.0';

const INK = '#14152b';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Font, line height and padding of each kind of line. */
export const LETTERING = Object.freeze({
  comic: { font: "700 15px 'SVZ Comic', 'Comic Sans MS', 'Trebuchet MS', sans-serif", size: 15, line: 18, padX: 16, padY: 12 },
  sound: { font: "italic 700 18px 'SVZ Sound', 'Comic Sans MS', 'Trebuchet MS', sans-serif", size: 18, line: 20, padX: 16, padY: 12 },
  shout: { font: "400 20px 'SVZ Shout', Impact, 'Arial Black', sans-serif", size: 20, line: 21, padX: 19, padY: 12 },
  cyber: { font: "700 13px 'SVZ Cyber', Consolas, Menlo, monospace", size: 13, line: 17, padX: 18, padY: 15 },
  pixel: { font: "400 13px 'SVZ Pixel', 'Courier New', monospace", size: 13, line: 17, padX: 17, padY: 13 }
});
const TAG_FONT = "700 11px 'SVZ Comic', 'Comic Sans MS', 'Trebuchet MS', sans-serif";
const UPPERCASE_ONLY = new Set(['shout', 'pixel', 'sound']); // these faces have capitals only

function letterWidth(kind, size, text) {
  const table = LETTER_WIDTHS[kind];
  let sum = 0;
  for (let i = 0; i < text.length; i++) sum += table[text.charCodeAt(i) - 32] ?? (table.length === 1 ? table[0] : 62);
  return (sum * size) / 100;
}
/** Width of a line in pixels, without a canvas. */
export const lineWidth = (kind, text) => letterWidth(kind, LETTERING[kind].size, text);

const NOISE_LINE = /^\W*\*(.+)\*\W*$/;
/**
 * Splits authored text into display lines: { text, sound }. `wrap` breaks one
 * paragraph into lines and is told how many lines are left.
 */
export function layoutLines(text, style, wrap, maxLines = 2) {
  const out = [];
  for (const para of String(text).split(/\r?\n/)) {
    if (out.length >= maxLines) break;
    const noise = NOISE_LINE.exec(para.trim());
    const words = (noise ? noise[1] : para).replace(/\*/g, '');
    for (const line of wrap(words, maxLines - out.length)) {
      const upper = noise || UPPERCASE_ONLY.has(style);
      out.push({ text: upper ? line.toUpperCase() : line, sound: Boolean(noise) });
    }
  }
  return out;
}

export const TAG_HEIGHT = 18;
export const TAG_OVERHANG = 11;
export const MOOD_RADIUS = 10;
export const CALL_IN_RADIUS = 20;
export const CALL_IN_PAD = CALL_IN_RADIUS * 2 + 8;

/** The name on the tag: no brackets, no emoji (the portrait stands in for it). */
export const tagLabel = (badge) => String(badge || '').replace(/[[\]]/g, '').replace(/^[^\p{L}\p{N}]+/u, '').trim().toUpperCase();
export const tagWidth = (label, hasPortrait) => (label ? Math.ceil(letterWidth('comic', 11, label)) + (hasPortrait ? 33 : 14) : 0);

/** Size of a bubble around its lines, name tag and mood icon. */
export function bubbleSize(style, lines, tagW, hasMood) {
  const l = LETTERING[style] || LETTERING.comic;
  let widest = 0;
  let height = l.padY * 2;
  for (const line of lines) {
    const kind = line.sound ? 'sound' : style;
    widest = Math.max(widest, lineWidth(kind, line.text));
    height += LETTERING[kind].line;
  }
  const header = tagW ? tagW + (hasMood ? 34 : 14) : (hasMood ? 40 : 0);
  return { width: Math.ceil(Math.max(64, widest + l.padX * 2, header)), height: Math.max(42, height) };
}

// --- Colours ------------------------------------------------------------------
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const css = (rgb) => `rgb(${rgb.join(', ')})`;
const channel = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

export const FILL_STEPS = 10;
/** Fill colours from calm (step 0) to boss fight (last step), so drawing builds no strings. */
export function fillLut([r, g, b], calm, fight) {
  return Object.freeze(Array.from({ length: FILL_STEPS + 1 }, (_, i) =>
    `rgba(${r}, ${g}, ${b}, ${(calm + (fight - calm) * (i / FILL_STEPS)).toFixed(2)})`));
}

const themes = new Map();
const FIGHT_FILL = 0.62;
/** Everything a speaker's colour decides. `friend`: the hero's side speaks from pale bubbles. */
export function bubbleTheme(trim, friend) {
  const key = `${trim}|${friend}`;
  let t = themes.get(key);
  if (t) return t;
  const rgb = rgbOf(trim);
  let bright = rgb;
  while (luminance(bright) < 0.42) bright = mix(bright, [255, 255, 255], 0.12);
  t = Object.freeze({
    friend,
    trim,
    bright: css(bright),
    onTrim: luminance(rgb) > 0.2 ? INK : '#ffffff',
    comic: fillLut([255, 255, 255], 0.82, FIGHT_FILL),
    shout: friend ? fillLut([255, 246, 207], 1, FIGHT_FILL) : fillLut(mix(rgb, [10, 6, 18], 0.86), 1, FIGHT_FILL),
    cyber: fillLut(mix(rgb, [2, 10, 20], 0.92), 0.95, FIGHT_FILL),
    pixel: fillLut(mix(rgb, [22, 14, 34], 0.82), 1, FIGHT_FILL)
  });
  themes.set(key, t);
  return t;
}

// --- Outlines -----------------------------------------------------------------
const rand = (n) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

// A rounded balloon and its tail in one outline, so no line crosses the root of the tail.
function balloon(ctx, w, h, r, side, at, tip) {
  const x = w / 2;
  const y = h / 2;
  const half = 9;
  ctx.beginPath?.();
  ctx.moveTo?.(-x + r, -y);
  if (side === 'top') {
    ctx.lineTo?.(at - half, -y);
    ctx.quadraticCurveTo?.(at - half * 0.4, -y - 8, tip, -y - 14);
    ctx.quadraticCurveTo?.(at + half * 0.7, -y - 8, at + half, -y);
    ctx.lineTo?.(x - r, -y);
  } else ctx.quadraticCurveTo?.(0, -y - 2.5, x - r, -y);
  ctx.quadraticCurveTo?.(x, -y, x, -y + r);
  if (side === 'right') tailAcross(ctx, x, 1);
  ctx.lineTo?.(x, y - r);
  ctx.quadraticCurveTo?.(x, y, x - r, y);
  if (side === 'bottom') {
    ctx.lineTo?.(at + half, y);
    ctx.quadraticCurveTo?.(at + half * 0.7, y + 9, tip, y + 16);
    ctx.quadraticCurveTo?.(at - half * 0.4, y + 8, at - half, y);
    ctx.lineTo?.(-x + r, y);
  } else ctx.quadraticCurveTo?.(0, y + 2.5, -x + r, y);
  ctx.quadraticCurveTo?.(-x, y, -x, y - r);
  if (side === 'left') tailAcross(ctx, -x, -1);
  ctx.lineTo?.(-x, -y + r);
  ctx.quadraticCurveTo?.(-x, -y, -x + r, -y);
  ctx.closePath?.();
}
function tailAcross(ctx, x, dir) {
  ctx.lineTo?.(x, -7 * dir);
  ctx.lineTo?.(x + dir * 9, 0);
  ctx.lineTo?.(x, 7 * dir);
}

// A burst: spikes around the box, so the words inside never reach the edge.
// The spike facing the speaker grows into the tail.
function burst(ctx, w, h, seed, side, at, tip) {
  const x = w / 2 - 2;
  const y = h / 2 - 2;
  const across = Math.max(4, Math.round(w / 27));
  let k = seed % 997;
  const spike = () => 4 + rand(k++) * 4;
  ctx.beginPath?.();
  ctx.moveTo?.(-x, -y);
  for (let i = 0; i < across; i++) {
    const a = -x + (2 * x * i) / across;
    const b = -x + (2 * x * (i + 1)) / across;
    const tail = side === 'top' && at >= a && (at < b || i === across - 1);
    ctx.lineTo?.(tail ? tip : (a + b) / 2 + (rand(k++) - 0.5) * 6, tail ? -y - 26 : -y - spike());
    ctx.lineTo?.(b, i === across - 1 ? -y - 1 : -y);
  }
  ctx.lineTo?.(x + spike() + 2, -y * 0.45);
  ctx.lineTo?.(x, 0);
  if (side === 'right') ctx.lineTo?.(x + 11, 3);
  ctx.lineTo?.(x + spike() + 1, y * 0.5);
  ctx.lineTo?.(x, y);
  for (let i = across - 1; i >= 0; i--) {
    const a = -x + (2 * x * i) / across;
    const b = -x + (2 * x * (i + 1)) / across;
    const tail = side === 'bottom' && at >= a && (at < b || i === across - 1);
    ctx.lineTo?.(tail ? tip : (a + b) / 2 + (rand(k++) - 0.5) * 6, tail ? y + 26 : y + spike());
    ctx.lineTo?.(a, y);
  }
  ctx.lineTo?.(-x - spike() - 1, y * 0.5);
  ctx.lineTo?.(-x, 0);
  if (side === 'left') ctx.lineTo?.(-x - 11, 3);
  ctx.lineTo?.(-x - spike() - 2, -y * 0.45);
  ctx.closePath?.();
}

function terminal(ctx, w, h) {
  const c = 8;
  const x = -w / 2;
  const y = -h / 2;
  ctx.beginPath?.();
  ctx.moveTo?.(x + c, y);
  ctx.lineTo?.(x + w - c, y);
  ctx.lineTo?.(x + w, y + c);
  ctx.lineTo?.(x + w, y + h - c);
  ctx.lineTo?.(x + w - c, y + h);
  ctx.lineTo?.(x + c, y + h);
  ctx.lineTo?.(x, y + h - c);
  ctx.lineTo?.(x, y + c);
  ctx.closePath?.();
}

function steps(ctx, w, h) {
  const p = 4;
  const x = w / 2;
  const y = h / 2;
  ctx.beginPath?.();
  ctx.moveTo?.(-x + 2 * p, -y);
  for (const [sx, sy] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
    // Each corner is two stairs; the walk is clockwise, so odd corners run the other way.
    const stairs = [[x - 2 * p, y], [x - 2 * p, y - p], [x - p, y - p], [x - p, y - 2 * p], [x, y - 2 * p]];
    if (sx !== -sy) stairs.reverse();
    for (const [px, py] of stairs) ctx.lineTo?.(sx * px, sy * py);
  }
  ctx.closePath?.();
}

/**
 * The frame of one bubble, centred on the origin. The first fill is always the
 * body. fillAlpha and strokeAlpha are canvas alphas, or null to leave it alone.
 */
export function drawFrame(ctx, b, theme, fillStep = 0, fillAlpha = null, strokeAlpha = null) {
  const step = clamp(fillStep | 0, 0, FILL_STEPS);
  const w = b.width || 100;
  const h = b.height || 42;
  const inset = b.style === 'shout' ? 20 : 18;
  const at = clamp(b.tailOffsetX || 0, -Math.max(0, w / 2 - inset), Math.max(0, w / 2 - inset));
  const shift = b.tailTipShiftX || 0;
  const tip = clamp(at + shift, -w / 2 + 6, w / 2 - 6);
  const side = b.callIn ? (b.dockSide > 0 ? 'right' : 'left') : (b.tailAbove ? 'top' : 'bottom');
  const fill = (color) => {
    if (fillAlpha !== null) ctx.globalAlpha = fillAlpha;
    ctx.fillStyle = color;
    ctx.fill?.();
  };
  const stroke = (color, width) => {
    if (strokeAlpha !== null) ctx.globalAlpha = strokeAlpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke?.();
  };
  ctx.lineJoin = 'round';

  if (b.style === 'shout') {
    // The burst quivers while it lands, then holds still to be read.
    const boil = b.elapsed < 0.45 ? Math.floor(b.elapsed * 12) : 6;
    burst(ctx, w, h, (b.seed || 0) + boil * 31, side, at, tip);
    stroke(theme.friend ? theme.trim : INK, 8);
    fill(theme.shout[step]);
    stroke(theme.friend ? INK : theme.trim, 3.5);
  } else if (b.style === 'cyber') {
    const x = -w / 2;
    const y = -h / 2;
    terminal(ctx, w, h);
    fill(theme.cyber[step]);
    stroke(theme.trim, 2.5);
    // Scanlines, with one brighter line running down the window.
    const run = ((b.elapsed || 0) * 34) % h;
    for (let sy = 5; sy < h - 4; sy += 6) {
      if (strokeAlpha !== null) ctx.globalAlpha = strokeAlpha * (Math.abs(sy - run) < 4 ? 0.34 : 0.1);
      ctx.beginPath?.();
      ctx.moveTo?.(x + 6, y + sy);
      ctx.lineTo?.(x + w - 6, y + sy);
      ctx.strokeStyle = theme.trim;
      ctx.lineWidth = 1;
      ctx.stroke?.();
    }
    ctx.beginPath?.();
    ctx.moveTo?.(x + 5, y + h - 13);
    ctx.lineTo?.(x + 5, y + h - 5);
    ctx.lineTo?.(x + 13, y + h - 5);
    ctx.moveTo?.(x + w - 13, y + h - 5);
    ctx.lineTo?.(x + w - 5, y + h - 5);
    ctx.lineTo?.(x + w - 5, y + h - 13);
    stroke(theme.trim, 1.5);
    // A circuit trace leads to the speaker.
    ctx.beginPath?.();
    if (side === 'left' || side === 'right') {
      const dir = side === 'left' ? -1 : 1;
      ctx.moveTo?.(dir * w / 2, 0);
      ctx.lineTo?.(dir * (w / 2 + 9), 0);
    } else {
      const bend = shift < -0.5 || (Math.abs(shift) <= 0.5 && at < -4) ? -14 : 14;
      const dir = side === 'top' ? -1 : 1;
      const root = dir * h / 2;
      ctx.moveTo?.(at, root);
      ctx.lineTo?.(at, root + dir * 10);
      ctx.lineTo?.(at + bend, root + dir * 10);
      ctx.lineTo?.(at + bend, root + dir * 22);
    }
    stroke(theme.trim, 2.5);
  } else if (b.style === 'pixel') {
    steps(ctx, w, h);
    stroke(INK, 7);
    fill(theme.pixel[step]);
    stroke(theme.trim, 3);
    if (side === 'top' || side === 'bottom') {
      const p = 4;
      const bend = shift < -0.5 || (Math.abs(shift) <= 0.5 && at < -4) ? -p : p;
      const dir = side === 'top' ? -1 : 1;
      let px = at - p / 2;
      let py = side === 'top' ? -h / 2 - p : h / 2;
      if (fillAlpha !== null) ctx.globalAlpha = fillAlpha;
      ctx.fillStyle = theme.trim;
      for (let i = 0; i < 3; i++) {
        ctx.fillRect?.(px, py, p, p);
        px += bend;
        py += dir * p;
      }
    }
  } else {
    balloon(ctx, w, h, 13, side, at, tip);
    stroke(theme.trim, 8);
    fill(theme.comic[step]);
    stroke(INK, 3);
  }
  if (fillAlpha !== null) ctx.globalAlpha = fillAlpha;
}

// --- Words --------------------------------------------------------------------
/** The words typed so far, centred on the origin. The last text drawn is always the bubble's own. */
export function drawWords(ctx, b, theme) {
  const lines = b.lines || [];
  let height = 0;
  for (let i = 0; i < lines.length; i++) height += LETTERING[lines[i].sound ? 'sound' : b.style].line;
  let y = -height / 2;
  let left = b.typewriterChars;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const kind = line.sound ? 'sound' : b.style;
    const l = LETTERING[kind] || LETTERING.comic;
    const mid = y + l.line / 2 + (kind === 'cyber' || kind === 'pixel' ? 0 : 1);
    y += l.line;
    let shown = line.text;
    const typing = left < line.text.length;
    if (typing) shown = line.text.slice(0, Math.max(0, left));
    const waiting = typing && left >= 0;
    left -= line.text.length;
    if (kind === 'cyber' && waiting && Math.floor((b.elapsed || 0) * 6) % 2 === 0) shown += '█';
    if (!shown) continue;
    ctx.font = l.font;
    if (kind === 'sound') {
      ctx.lineWidth = 4;
      ctx.strokeStyle = b.style === 'comic' || (b.style === 'shout' && theme.friend) ? '#ffffff' : '#07040d';
      ctx.strokeText?.(shown, 0, mid);
      ctx.fillStyle = b.style === 'comic' ? theme.trim : theme.bright;
    } else if (kind === 'shout') {
      if (!theme.friend) {
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#07040d';
        ctx.strokeText?.(shown, 0, mid);
      }
      ctx.fillStyle = theme.friend ? INK : '#ffffff';
    } else if (kind === 'cyber') {
      ctx.fillStyle = theme.bright;
      // The signal slips for a moment as the line arrives.
      if (b.elapsed < 0.22) {
        ctx.fillStyle = '#ff2bd0';
        ctx.fillText?.(shown, 2, mid);
        ctx.fillStyle = theme.bright;
      }
    } else if (kind === 'pixel') {
      ctx.fillStyle = '#0c0814';
      ctx.fillText?.(shown, 1.5, mid + 1.5);
      ctx.fillStyle = '#fff3c4';
    } else {
      ctx.fillStyle = INK;
    }
    ctx.fillText?.(shown, 0, mid);
  }
}

// --- Name tag and mood --------------------------------------------------------
export function tagBounds(b) {
  const w = b.badgeWidth || 0;
  const x = -(b.width || 100) / 2 + 5;
  const y = -(b.height || 42) / 2 - TAG_OVERHANG;
  return { x, y, width: w, height: TAG_HEIGHT, right: x + w };
}

export function drawTag(ctx, b, theme, frameAlpha = null, textAlpha = null, open = 0) {
  if (!b.badgeLabel) return;
  const { x, y, width, height } = tagBounds(b);
  ctx.save?.();
  if (frameAlpha !== null) ctx.globalAlpha = frameAlpha;
  ctx.beginPath?.();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, width, height, b.style === 'pixel' || b.style === 'cyber' ? 3 : height / 2);
  else ctx.rect?.(x, y, width, height);
  ctx.fillStyle = theme.trim;
  ctx.fill?.();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke?.();
  if (textAlpha !== null) ctx.globalAlpha = textAlpha;
  const portrait = b.portrait && !b.callIn;
  if (portrait) {
    disc(ctx, x + 9, y + height / 2, 12);
    paint(ctx, '#fbf7ea', INK, 2);
    drawPortrait(ctx, b.portrait, x + 9, y + height / 2, 9.2, theme.trim, open);
  }
  ctx.font = TAG_FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.onTrim;
  ctx.fillText?.(b.badgeLabel, x + (portrait ? 25 : 7), y + height / 2 + 1);
  ctx.restore?.();
}

export function moodBounds(b) {
  const x = (b.width || 100) / 2 - 13;
  const y = -(b.height || 42) / 2 - 3;
  return { x, y, radius: MOOD_RADIUS, left: x - MOOD_RADIUS, right: x + MOOD_RADIUS };
}

const poly = (ctx, pts) => {
  ctx.beginPath?.();
  ctx.moveTo?.(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo?.(pts[i], pts[i + 1]);
  ctx.closePath?.();
};
const disc = (ctx, x, y, r) => {
  ctx.beginPath?.();
  ctx.arc?.(x, y, r, 0, Math.PI * 2);
};
const paint = (ctx, fill, stroke = null, width = 1.2) => {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill?.();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke?.();
  }
};

const MOODS = {
  '!': (ctx, t) => {
    ctx.rotate?.(Math.sin(t * 26) * 0.16 * Math.max(0, 1 - t));
    poly(ctx, [-2.2, -7, 2.4, -7, 1.3, 1.6, -1.2, 1.6]);
    paint(ctx, '#ff3b30');
    disc(ctx, 0, 4.7, 1.8);
    paint(ctx, '#ff3b30');
  },
  '?': (ctx, t) => {
    ctx.rotate?.(Math.sin(t * 3) * 0.14);
    ctx.lineCap = 'round';
    ctx.beginPath?.();
    ctx.arc?.(0, -2.4, 3.2, Math.PI * 0.95, Math.PI * 2.35);
    ctx.lineTo?.(0, 2);
    paint(ctx, null, '#3b6cf6', 2.4);
    disc(ctx, 0, 5.4, 1.6);
    paint(ctx, '#3b6cf6');
  },
  '⚡': (ctx, t) => {
    poly(ctx, [1.6, -7.4, -4.6, 1.2, -0.6, 1.2, -1.8, 7.2, 4.8, -1.8, 0.8, -1.8]);
    paint(ctx, Math.floor(t * 9) % 4 ? '#ffc400' : '#fff27a', INK, 1.1);
  },
  '★': (ctx, t) => {
    ctx.rotate?.(Math.sin(t * 2.4) * 0.2);
    ctx.beginPath?.();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 3 : 7.2;
      ctx[i ? 'lineTo' : 'moveTo']?.(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath?.();
    paint(ctx, '#ffc93c', INK, 1.1);
  },
  '💧': (ctx, t) => {
    const fall = (t * 0.9) % 1;
    ctx.translate?.(0, -1.4 + fall * 2.8);
    ctx.beginPath?.();
    ctx.moveTo?.(0, -6.6);
    ctx.quadraticCurveTo?.(4.8, -0.4, 4, 2.2);
    ctx.quadraticCurveTo?.(2.6, 5.8, 0, 5.8);
    ctx.quadraticCurveTo?.(-2.6, 5.8, -4, 2.2);
    ctx.quadraticCurveTo?.(-4.8, -0.4, 0, -6.6);
    ctx.closePath?.();
    paint(ctx, '#4db8ff', INK, 1.1);
  },
  '🎵': (ctx, t) => {
    ctx.translate?.(0, Math.sin(t * 7) * 1.2);
    ctx.beginPath?.();
    ctx.moveTo?.(-2.6, 3.8);
    ctx.lineTo?.(-2.6, -5.4);
    ctx.lineTo?.(4, -6.6);
    ctx.lineTo?.(4, 2.6);
    paint(ctx, null, '#1fa653', 1.9);
    disc(ctx, -4.3, 4, 2.3);
    paint(ctx, '#1fa653');
    disc(ctx, 2.3, 2.8, 2.3);
    paint(ctx, '#1fa653');
  },
  '💀': (ctx, t, open) => {
    disc(ctx, 0, -1.4, 5.6);
    paint(ctx, '#f4f1e8', INK, 1.1);
    poly(ctx, [-2.8, 2.8, 2.8, 2.8, 2.4, 5.6 + open * 1.6, -2.4, 5.6 + open * 1.6]);
    paint(ctx, '#f4f1e8', INK, 1.1);
    disc(ctx, -2.2, -1.2, 1.5);
    paint(ctx, INK);
    disc(ctx, 2.2, -1.2, 1.5);
    paint(ctx, INK);
  }
};

export function drawMoodIcon(ctx, b, frameAlpha = null, textAlpha = null, open = 0) {
  const draw = MOODS[b.mood];
  if (!draw) return;
  const { x, y } = moodBounds(b);
  const t = b.elapsed || 0;
  ctx.save?.();
  ctx.translate?.(x, y);
  const pop = 1 + 0.45 * Math.max(0, 1 - t / 0.3);
  ctx.scale?.(pop, pop);
  if (frameAlpha !== null) ctx.globalAlpha = frameAlpha;
  disc(ctx, 0, 0, MOOD_RADIUS);
  paint(ctx, b.mood === '💀' ? '#3a4157' : '#ffffff', INK, 2);
  if (textAlpha !== null) ctx.globalAlpha = textAlpha;
  draw(ctx, t, open);
  ctx.restore?.();
}

// --- Portraits ----------------------------------------------------------------
// Drawn in a unit circle, looking right. `o` is how far the mouth is open.
const face = (c, fill, o) => { disc(c, 0, 0.08, 0.7); paint(c, fill, INK, 0.13); mouth(c, INK, o); };
const ring = (c, color, o) => {
  disc(c, 0, 0.08, 0.7);
  paint(c, '#ffffff');
  disc(c, 0, 0.08, 0.62);
  paint(c, null, color, 0.24);
  mouth(c, color, o);
};
const mouth = (c, color, o, x = 0.22, y = 0.36) => {
  if (!(o > 0.05)) return;
  c.beginPath?.();
  c.ellipse?.(x, y, 0.17, 0.05 + o * 0.15, 0, 0, Math.PI * 2);
  paint(c, color);
};
const eyes = (c, color, x = 0.26, y = 0, r = 0.12) => {
  disc(c, -x, y, r);
  paint(c, color);
  disc(c, x, y, r);
  paint(c, color);
};
const eyes2 = (c, xa, xb, y, r) => { for (const x of [xa, xb]) { disc(c, x, y, r); paint(c, INK); } };
const block = (c, fill, x = -0.68, y = -0.58, w = 1.36, h = 1.3) => { poly(c, [x, y, x + w, y, x + w, y + h, x, y + h]); paint(c, fill, INK, 0.13); };
const crown = (c, y = -0.42, s = 1) => {
  poly(c, [-0.56 * s, y, -0.64 * s, y - 0.52, -0.28 * s, y - 0.24, 0, y - 0.6, 0.28 * s, y - 0.24, 0.64 * s, y - 0.52, 0.56 * s, y]);
  paint(c, '#ffd23e', INK, 0.12);
  disc(c, 0, y - 0.14, 0.09);
  paint(c, '#e53950');
};
const line = (c, color, width, ...pts) => {
  c.beginPath?.();
  c.moveTo?.(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo?.(pts[i], pts[i + 1]);
  c.lineCap = 'round';
  paint(c, null, color, width);
};

const PORTRAITS = {
  orange: (c, col, o) => {
    ring(c, col, o);
    line(c, INK, 0.3, -0.95, -0.3, 0.12, -0.78);
    line(c, '#ffc24a', 0.17, -0.95, -0.3, 0.12, -0.78);
  },
  red: (c, col, o) => {
    face(c, col, o);
    poly(c, [-0.62, -0.2, -1.12, -0.42, -0.98, -0.12, -1.16, 0.16, -0.6, 0]);
    paint(c, '#ffffff', INK, 0.1);
    line(c, INK, 0.38, -0.64, -0.16, 0, -0.32, 0.62, -0.2);
    line(c, '#ffffff', 0.22, -0.64, -0.16, 0, -0.32, 0.62, -0.2);
  },
  blue: (c, col, o) => {
    face(c, col, o);
    poly(c, [-0.98, -0.2, -0.42, -0.34, -0.3, -1.06, 0.14, -0.86, 0.42, -0.36, 0.94, -0.22, 0, 0]);
    paint(c, '#2a3f9e', INK, 0.12);
    line(c, '#7df0d0', 0.14, -0.4, -0.38, 0.38, -0.4);
  },
  yellow: (c, col, o) => {
    face(c, col, o);
    line(c, '#5a3a1a', 0.18, -0.66, -0.14, 0, -0.3, 0.66, -0.14);
    for (const x of [-0.12, 0.42]) {
      disc(c, x, -0.24, 0.25);
      paint(c, '#7fe6ff', INK, 0.12);
    }
  },
  green: (c, col, o) => {
    face(c, col, o);
    c.beginPath?.();
    c.arc?.(0, 0.06, 0.78, Math.PI * 1.05, Math.PI * 1.95);
    paint(c, null, INK, 0.24);
    c.beginPath?.();
    c.ellipse?.(-0.36, 0.12, 0.22, 0.33, 0, 0, Math.PI * 2);
    paint(c, '#2b2f45', INK, 0.1);
    line(c, '#9dffbf', 0.1, -0.36, -0.02, -0.36, 0.26);
  },
  purple: (c, col, o) => {
    poly(c, [-0.3, 0.3, -1.1, -0.7, -1, 0.5, -0.5, 0.9]);
    paint(c, '#d9ccf2', INK, 0.1);
    face(c, col, o);
    line(c, INK, 0.36, -0.5, 0.72, 0.5, 0.72);
    line(c, '#ffe3f4', 0.2, -0.5, 0.72, 0.5, 0.72);
  },
  chosen: (c, col, o) => {
    poly(c, [-0.72, -0.1, -0.86, -0.82, -0.4, -0.52, -0.1, -1.12, 0.22, -0.58, 0.66, -0.86, 0.7, -0.1]);
    paint(c, '#ff8a1f', INK, 0.1);
    ring(c, '#16171f', o);
  },
  king: (c, col, o) => { face(c, '#cc6a10', o); crown(c, -0.36); },
  king_orange: (c, col, o) => { face(c, '#cc6a10', o); crown(c, -0.36); line(c, '#ff3b30', 0.12, 0.05, 0.02, 0.5, -0.1); },
  cursor: (c) => { poly(c, [-0.52, -0.86, -0.52, 0.74, -0.16, 0.4, 0.1, 0.92, 0.38, 0.78, 0.14, 0.28, 0.62, 0.26]); paint(c, '#ffffff', INK, 0.16); },
  zombie: (c, col, o) => { face(c, '#5f9e45', o); disc(c, 0.3, -0.08, 0.17); paint(c, '#ff2a2a', INK, 0.06); },
  virabot: (c, col, o) => {
    for (const s of [-1, 1]) line(c, INK, 0.14, s * 0.4, 0.3, s * 0.95, 0, s * 0.9, 0.7);
    face(c, '#2a0c18', o);
    disc(c, 0.08, 0, 0.26);
    paint(c, '#ff2368');
  },
  titan: (c, col, o) => { // the blue screen with horns
    for (const d of [-1, 1]) { poly(c, [d * 0.5, -0.5, d * 0.98, -0.72, d * 0.86, -1.14, d * 0.66, -0.84, d * 0.24, -0.58]); paint(c, '#fff1cf', INK, 0.1); }
    block(c, '#d9dded', -0.82, -0.6, 1.64, 1.34);
    block(c, '#2b7de9', -0.62, -0.42, 1.24, 0.98);
    for (const x of [-0.24, 0.28]) { poly(c, [x - 0.08, -0.24, x + 0.08, -0.24, x + 0.08, 0.06, x - 0.08, 0.06]); paint(c, '#ffffff'); }
    if (o > 0.05) mouth(c, '#ffffff', o, 0.02, 0.3);
    else line(c, '#ffffff', 0.1, -0.2, 0.38, -0.08, 0.26, 0.12, 0.26, 0.24, 0.38);
  },
  dark_lord: (c, col, o) => { poly(c, [-0.7, -0.2, -0.86, -1, -0.24, -0.6, 0.24, -0.6, 0.86, -1, 0.7, -0.2]); paint(c, '#1b0509', INK, 0.1); face(c, '#1b0509', o); eyes(c, '#ff2d44', 0.24, 0, 0.13); mouth(c, '#ff2d44', o, 0, 0.42); },
  director_kaboom: (c, col, o) => { line(c, '#c9a06a', 0.1, 0.1, -0.7, 0.3, -1); disc(c, 0.34, -1.04, 0.15); paint(c, '#ffb02e'); disc(c, 0, 0.12, 0.72); paint(c, '#4b3a6e', INK, 0.12); poly(c, [-0.66, -0.36, -0.5, -0.78, 0.4, -0.82, 0.68, -0.36]); paint(c, '#e8452c', INK, 0.11); disc(c, -0.18, -0.06, 0.2); paint(c, '#ffffff', INK, 0.07); disc(c, 0.36, -0.06, 0.2); paint(c, '#ffffff', INK, 0.07); eyes2(c, -0.12, 0.42, -0.04, 0.08); poly(c, [-0.4, 0.26 - o * 0.16, 0.6, 0.2 - o * 0.3, 0.62, 0.36 - o * 0.3, -0.38, 0.4 - o * 0.1]); paint(c, '#f4f6ff', INK, 0.07); poly(c, [-0.4, 0.42, 0.62, 0.42, 0.62, 0.7, -0.4, 0.7]); paint(c, '#23263a', INK, 0.07); },
  giant_cat: (c, col, o) => { poly(c, [-0.66, -0.1, -0.7, -0.92, -0.16, -0.5, 0.16, -0.5, 0.7, -0.92, 0.66, -0.1]); paint(c, '#f08a35', INK, 0.12); face(c, '#f08a35', 0); eyes(c, INK, 0.28, 0, 0.11); poly(c, [-0.1, 0.2, 0.1, 0.2, 0, 0.32]); paint(c, '#ff9fb0'); mouth(c, INK, o, 0, 0.46); },
  lucky_orb: (c, col, o) => { // the capsule toy: gold over orange, two reels, a hat
    disc(c, 0, 0.14, 0.74);
    paint(c, '#ef8f1c', INK, 0.13);
    c.beginPath?.();
    c.arc?.(0, 0.14, 0.68, Math.PI, Math.PI * 2);
    paint(c, '#ffcb35');
    if (o > 0.05) { poly(c, [-0.7, 0.14, 0.7, 0.14, 0.62, 0.2 + o * 0.3, -0.62, 0.2 + o * 0.3]); paint(c, '#431a58'); }
    line(c, INK, 0.2, -0.72, 0.18, 0.72, 0.18);
    line(c, '#fff1bd', 0.1, -0.72, 0.18, 0.72, 0.18);
    for (const x of [-0.08, 0.38]) { poly(c, [x - 0.17, -0.36, x + 0.17, -0.36, x + 0.17, 0.06, x - 0.17, 0.06]); paint(c, '#ffffff', INK, 0.08); disc(c, x + 0.04, -0.12, 0.08); paint(c, INK); }
    poly(c, [-0.5, -0.5, -0.56, -1.12, 0.06, -1.16, 0.08, -0.56]);
    paint(c, '#4a3f7a', INK, 0.1);
    line(c, INK, 0.16, -0.74, -0.44, 0.32, -0.56);
  },
  foldwing: (c, col, o) => { poly(c, [-0.5, -0.1, -0.56, -1, -0.14, -0.42]); paint(c, '#8f63ff', INK, 0.09); poly(c, [-0.8, 0.3, -0.5, -0.4, 0.1, -0.62, 1, 0.08, 0.2, 0.2]); paint(c, '#fff6dc', INK, 0.11); poly(c, [-0.8, 0.3, 0.2, 0.2, 0.86, 0.28 + o * 0.3, 0, 0.62 + o * 0.2, -0.5, 0.8]); paint(c, '#d8c493', INK, 0.11); poly(c, [0.02, -0.26, 0.4, -0.2, 0.16, 0.02]); paint(c, '#ff5a5f'); },
  light_sleeper: (c, col, o) => { for (const s of [-1, 1]) { poly(c, [s * 0.5, 0, s * 1.06, -0.4, s * 1.1, 0.4]); paint(c, '#e6ad3f', INK, 0.1); } disc(c, 0, 0.14, 0.64); paint(c, '#2f6f7d', INK, 0.12); poly(c, [-0.6, -0.16, -0.3, -0.86, 0.5, -0.9, 0.96, -0.2, 0.6, -0.4, 0.58, -0.16]); paint(c, '#6c7fe0', INK, 0.1); line(c, INK, 0.1, -0.38, 0.12, -0.24, 0.2, -0.1, 0.12); line(c, INK, 0.1, 0.1, 0.12, 0.24, 0.2, 0.38, 0.12); mouth(c, INK, o, 0, 0.44); },
  old_tock: (c, col, o) => { line(c, '#8f8065', 0.14, -0.34, -0.6, -0.56, -1.06); line(c, '#8f8065', 0.14, 0.34, -0.6, 0.6, -1.04); block(c, '#6f4630', -0.7, -0.62, 1.4, 1.42); disc(c, 0, 0.06, 0.54); paint(c, '#fff3d6', INK, 0.08); line(c, INK, 0.13, 0, 0, -0.32, -0.2); line(c, INK, 0.13, 0, 0, 0.32, -0.2); eyes(c, '#ff6b1f', 0.2, 0.04, 0.1); mouth(c, INK, Math.max(0.1, o), 0, 0.34); },
  long_error: (c, col, o) => { block(c, '#22e3f0', -0.84, -0.62, 1.5, 1.3); block(c, '#ff3bbd', -0.62, -0.62, 1.5, 1.3); block(c, '#1d1233', -0.74, -0.66, 1.48, 1.36); block(c, '#d23bd8', -0.74, -0.66, 1.48, 0.3); poly(c, [-0.46, -0.18, -0.08, -0.18, -0.08, 0.04, -0.46, 0.04]); paint(c, '#ff8df5'); poly(c, [0.12, -0.18, 0.5, -0.18, 0.5, 0.04, 0.12, 0.04]); paint(c, '#ff8df5'); line(c, '#ffffff', 0.09, -0.5, 0.4 + o * 0.1, -0.3, 0.26, -0.1, 0.42 + o * 0.14, 0.1, 0.26, 0.3, 0.42 + o * 0.14, 0.5, 0.26); },
  h4c3r: (c, col, o) => {
    // One line short of a circle: nobody finished it.
    disc(c, 0, 0.05, 0.74);
    paint(c, '#04161c');
    c.beginPath?.();
    c.arc?.(0, 0.05, 0.64, -0.4, Math.PI * 1.62);
    c.lineCap = 'round';
    paint(c, null, '#00f5ff', 0.22);
    line(c, '#8cff00', 0.13, -0.3, -0.08, -0.08, 0.06, -0.3, 0.2);
    line(c, '#8cff00', 0.13, 0.08, 0.24, 0.34, 0.24 + o * 0.1);
  },
  victim: (c, col, o) => {
    poly(c, [-0.56, 1, 0.56, 1, 0.34, 0.62, -0.34, 0.62]);
    paint(c, '#f4f6fa', INK, 0.08);
    poly(c, [-0.13, 0.62, 0.13, 0.62, 0.2, 1, -0.2, 1]);
    paint(c, '#c0394b', INK, 0.06);
    ring(c, '#94a3b8', o);
  },
  agent: (c, col, o) => { face(c, '#4a5870', o); poly(c, [-0.5, -0.2, 0.72, -0.2, 0.62, 0.12, 0.26, 0.12, 0.14, -0.06, 0.02, 0.12, -0.36, 0.12]); paint(c, INK); },
  ballista: (c, col, o) => { block(c, '#e9eef7'); block(c, '#3f8cff', -0.68, -0.62, 1.36, 0.42); eyes(c, INK, 0.26, 0.12, 0.13); mouth(c, INK, o, 0, 0.5); },
  primal: (c, col, o) => { poly(c, [-0.7, 0, -0.9, -0.7, -0.46, -0.6, -0.2, -1.04, 0.1, -0.62, 0.5, -0.94, 0.68, -0.1]); paint(c, '#5a2c12', INK, 0.1); face(c, '#c2703a', o); line(c, '#ffffff', 0.16, -0.24, -0.02, 0.4, -0.06); },
  hazard: (c) => { poly(c, [0, -0.92, 0.94, 0.72, -0.94, 0.72]); paint(c, '#ffd21f', INK, 0.16); line(c, INK, 0.2, 0, -0.3, 0, 0.2); disc(c, 0, 0.46, 0.12); paint(c, INK); },
  chef_scorch: (c, col, o) => { poly(c, [-0.4, -0.7, -0.5, -1.12, -0.16, -0.88, 0.04, -1.24, 0.24, -0.88, 0.52, -1.1, 0.42, -0.7]); paint(c, '#ff8a2b', INK, 0.08); face(c, '#d9996a', o); poly(c, [-0.62, -0.24, -0.72, -0.7, -0.3, -0.86, 0, -0.74, 0.3, -0.88, 0.72, -0.7, 0.62, -0.24]); paint(c, '#f4efe2', INK, 0.11); eyes(c, '#ff5a1f', 0.26, 0.04, 0.15); line(c, INK, 0.14, -0.24, 0.5, 0.36, 0.5); },
  cured_chef: (c, col, o) => { face(c, '#f3bd92', o); poly(c, [-0.62, -0.24, -0.76, -0.74, -0.34, -0.98, 0, -0.84, 0.34, -0.98, 0.76, -0.74, 0.62, -0.24]); paint(c, '#ffffff', INK, 0.11); eyes(c, INK, 0.26, 0.04, 0.11); mouth(c, INK, o, 0, 0.4); },
  nobody: (c, col, o) => { poly(c, [-0.8, 1, -0.6, 0.3, -0.2, 0.62, 0.2, 0.62, 0.6, 0.3, 0.8, 1]); paint(c, '#1a2450', INK, 0.1); disc(c, 0, 0.02, 0.5); paint(c, '#0a0e22'); eyes(c, '#ffffff', 0.21, 0.04, 0.13 + o * 0.03); poly(c, [-0.98, -0.26, -0.5, -0.4, -0.42, -0.96, 0.42, -0.96, 0.5, -0.4, 0.98, -0.26]); paint(c, '#2b3c7c', INK, 0.11); line(c, '#8fb4ff', 0.12, -0.46, -0.46, 0.46, -0.46); }
};
const PORTRAIT_ALIASES = { player: 'orange', chef: 'cured_chef' };

/** The portrait drawn for a normalized speaker id, or '' when there is none. */
export const portraitFor = (id) => (PORTRAITS[id] ? id : (PORTRAITS[PORTRAIT_ALIASES[id]] ? PORTRAIT_ALIASES[id] : ''));

export function drawPortrait(ctx, id, x, y, r, color, open = 0) {
  const draw = PORTRAITS[id];
  if (!draw) return;
  ctx.save?.();
  ctx.translate?.(x, y);
  ctx.scale?.(r, r);
  ctx.lineJoin = 'round';
  draw(ctx, color, open);
  ctx.restore?.();
}

/** A friend who is elsewhere: a large portrait beside the bubble, with a signal around it. */
export function drawCallIn(ctx, b, theme, frameAlpha = null, open = 0) {
  const side = b.dockSide > 0 ? 1 : -1;
  const x = side * ((b.width || 100) / 2 + 8 + CALL_IN_RADIUS);
  ctx.save?.();
  if (frameAlpha !== null) ctx.globalAlpha = frameAlpha;
  disc(ctx, x, 0, CALL_IN_RADIUS);
  paint(ctx, '#f6f3ea', theme.trim, 6);
  paint(ctx, null, INK, 2);
  drawPortrait(ctx, b.portrait, x, 1, 15, theme.trim, open);
  const pulse = ((b.elapsed || 0) * 1.6) % 1;
  if (frameAlpha !== null) ctx.globalAlpha = frameAlpha * (1 - pulse) * 0.8;
  disc(ctx, x, 0, CALL_IN_RADIUS + 3 + pulse * 7);
  paint(ctx, null, theme.trim, 2);
  ctx.restore?.();
}
