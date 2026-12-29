// The four apps of chapter 7. They are made up for this game: a name, a mark, colours
// and jokes of their own. Both editions draw them from here, on plain 2D canvases.
//
//   28 Lonelyvision   a video site with one viewer, who watches you back
//   29 Ajar           a browser that never quite closes a tab
//   30 Humdinger      a music player that hums along
//   31 Wobbly Easel   slides on an easel with one short leg
import { drawLogo } from './stage_logos.js?v=1.3';

const INK = '#14162a';
const PAPER = '#fff6dc';
const CORAL = '#ff3b5e';
const BLUE = '#4a86ff';
const AMBER = '#ffc24a';
const PINK = '#ff5d8f';
const VIOLET = '#9b7bff';
const WOOD = '#c98a4a';

const app = (name, colors, text) => Object.freeze({ name, ...colors, ...text });
export const APPS = Object.freeze({
  28: app('Lonelyvision', { back: '#17122a', panel: '#241c40', line: '#4a3d78', soft: '#b9a5ff', main: CORAL }, {
    search: 'how to get a second viewer',
    video: 'The Missing Frame (uploaded by: someone)',
    awards: Object.freeze([['#c58a56', 'FIRST VIEWER'], ['#cbd5e1', 'SAME VIEWER'], [AMBER, 'STILL WATCHING']]),
    next: Object.freeze([['#45c2ff', 'Paint Drying, Part 9', '14:22'], ['#53c96f', 'A Zombie Learns to Type', '09:45'], [AMBER, 'Ten Hours of Rain', '10:00:00']]),
    views: '1 view, 1 viewer'
  }),
  29: app('Ajar', { back: '#152038', panel: '#213157', line: '#3d5490', soft: '#dcebff', main: BLUE }, {
    address: 'ajar://left-open/stick-vs-zombies',
    accents: Object.freeze([BLUE, PINK, AMBER, VIOLET]),
    tabs: Object.freeze(['Front door', 'Waiting room', 'Do not open', 'Engine room [F12]']),
    downloads: Object.freeze(['⬇ more_doors.zip', '⬇ legs_for_hourglass.exe'])
  }),
  30: app('Humdinger', { back: '#150d26', panel: '#1f1438', line: '#43307a', soft: '#d9ccff', main: '#8f63ff', peak: '#ffd166' }, {
    lists: Object.freeze(['🏠  Home', '🎤  Hum to search', '📚  Things You Hummed', '💜  Stuck in Your Head', '🔥  Bassline Brawl', '⚡  Boss Rush Synthwave', '🎧  Animator Lo-Fi Beats'])
  }),
  31: app('Wobbly Easel', { back: '#ece4d2', panel: '#fffaf0', line: '#d3c6a8', soft: '#5d5a73', main: AMBER, wood: WOOD }, {
    file: 'Strategy_Deck.easel',
    menu: 'File   Edit   Insert   Slide   Arrange   Wobble   Help',
    accents: Object.freeze([BLUE, PINK, AMBER, VIOLET])
  })
});
export const APP_INK = INK;
export const APP_PAPER = PAPER;

/** Blinks for a moment every few seconds: 0 open, 1 shut. */
export function lidAt(t) {
  const s = t % 4.6;
  return s < 0.22 ? Math.sin((s / 0.22) * Math.PI) : 0;
}

/** The only viewer. `look` goes from -1 to 1. */
export function drawEye(ctx, x, y, size, look = 0, lid = 0) {
  const h = 30 * (1 - lid * 0.94);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-44, 0);
  ctx.quadraticCurveTo(-24, -h, 0, -h);
  ctx.quadraticCurveTo(24, -h, 44, 0);
  ctx.quadraticCurveTo(24, h, 0, h);
  ctx.quadraticCurveTo(-24, h, -44, 0);
  ctx.closePath();
  ctx.fillStyle = PAPER;
  ctx.fill();
  if (lid < 0.75) {
    const r = Math.min(20, h * 0.74);
    ctx.fillStyle = CORAL;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(look * 14, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(look * 17, 0, r * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(look * 17 + 5, -r * 0.4, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-44, 0);
  ctx.quadraticCurveTo(-24, -h, 0, -h);
  ctx.quadraticCurveTo(24, -h, 44, 0);
  ctx.quadraticCurveTo(24, h, 0, h);
  ctx.quadraticCurveTo(-24, h, -44, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

/** A tab with a door in it that somebody left open. `swing` goes from 0 (nearly shut) to 1. */
export function drawAjar(ctx, x, y, size, swing = 0.5, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.fillStyle = BLUE;
  ctx.beginPath();
  ctx.moveTo(-42, -30);
  ctx.lineTo(-12, -30);
  ctx.lineTo(-5, -19);
  ctx.lineTo(40, -19);
  ctx.lineTo(40, 34);
  ctx.lineTo(-42, 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#dcebff';
  ctx.fillRect(-36, -11, 70, 42);
  ctx.fillStyle = INK;
  ctx.fillRect(-24, -6, 30, 37);
  // The light behind it, wider as it opens
  ctx.fillStyle = 'rgba(255, 226, 140, 0.9)';
  ctx.beginPath();
  ctx.moveTo(5, -4);
  ctx.lineTo(5, 31);
  ctx.lineTo(5 - 24 * swing, 31);
  ctx.lineTo(5 - 24 * swing, -4);
  ctx.closePath();
  ctx.fill();
  const edge = -24 + 30 * (1 - swing * 0.78);
  ctx.fillStyle = AMBER;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-24, -6);
  ctx.lineTo(edge, -6 - 7 * swing);
  ctx.lineTo(edge, 31 + 5 * swing);
  ctx.lineTo(-24, 31);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.fillRect(edge - 6, 11, 3, 5);
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.22 + i / 3) % 1;
    drawNote(ctx, 14 + k * 46, 8 - k * 52, 0.55 + k * 0.4, Math.min(1, Math.sin(k * Math.PI) * 1.6));
  }
  ctx.restore();
}

/** One note of the music that leaks out. */
export function drawNote(ctx, x, y, s, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = PINK;
  ctx.fillRect(x + 4 * s, y - 20 * s, 3.4 * s, 20 * s);
  ctx.fillRect(x + 4 * s, y - 20 * s, 11 * s, 4 * s);
  ctx.beginPath();
  ctx.arc(x + 1.4 * s, y, 6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** What Ajar shows without a network: the hourglass got tired of waiting and grew legs. Feet at y. */
export function drawHourglass(ctx, x, y, s, t = 0, hop = 0) {
  const step = hop > 2 ? 0.5 : Math.sin(t * 13);
  ctx.save();
  ctx.translate(x, y - hop);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#dcebff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-7, -16);
  ctx.lineTo(-7 + step * 11, -2 - Math.max(0, step) * 5);
  ctx.moveTo(7, -16);
  ctx.lineTo(7 - step * 11, -2 - Math.max(0, -step) * 5);
  ctx.stroke();
  ctx.rotate(0.1);
  ctx.fillStyle = '#eaf3ff';
  ctx.beginPath();
  ctx.moveTo(-17, -66);
  ctx.lineTo(17, -66);
  ctx.lineTo(3, -42);
  ctx.lineTo(17, -20);
  ctx.lineTo(-17, -20);
  ctx.lineTo(-3, -42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(-9, -54);
  ctx.lineTo(9, -54);
  ctx.lineTo(2, -42);
  ctx.lineTo(-2, -42);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-1, -42, 2, 14);
  ctx.fillRect(-13, -28, 26, 8);
  ctx.fillStyle = WOOD;
  ctx.fillRect(-22, -74, 44, 9);
  ctx.fillRect(-22, -21, 44, 9);
  ctx.fillStyle = INK;
  ctx.fillRect(1, -63, 4, 6);
  ctx.fillRect(9, -63, 4, 6);
  ctx.restore();
}

/** An unplugged plug, standing in the way. Foot at y. */
export function drawPlug(ctx, x, y, s, flip = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * flip, s);
  ctx.strokeStyle = '#6f8ac4';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(0, -3, 20, -3);
  ctx.lineTo(46, -3);
  ctx.stroke();
  ctx.fillStyle = '#8fa9e0';
  ctx.fillRect(-15, -44, 30, 27);
  ctx.fillStyle = '#dcebff';
  ctx.fillRect(-10, -58, 6, 15);
  ctx.fillRect(4, -58, 6, 15);
  ctx.restore();
}

/** Bars that grow towards the tower on the last slide. Feet at y. */
export function drawTowerChart(ctx, x, y, width, gap, heights, scale = 1, t = 0, sway = 0) {
  const { accents } = APPS[31];
  for (let i = 0; i < 4; i++) {
    const h = heights[i] * scale + Math.sin(t * 2.8 + i * 1.1) * sway;
    const left = x + i * (width + gap);
    ctx.fillStyle = accents[i];
    ctx.fillRect(left, y - h, width, h);
    if (i < 3) continue;
    ctx.beginPath();
    ctx.moveTo(left - width * 0.1, y - h);
    ctx.lineTo(left + width / 2, y - h - width * 0.5);
    ctx.lineTo(left + width * 1.1, y - h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = AMBER;
    ctx.fillRect(left + width * 0.36, y - h + width * 0.16, width * 0.28, width * 0.28);
  }
}

/** A mark and a name, the way the app would sign itself. */
export function drawWordmark(ctx, stage, x, y, size, color = PAPER) {
  if (stage === 28) drawEye(ctx, x + size * 0.5, y, size * 1.05);
  else if (stage === 29) drawAjar(ctx, x + size * 0.5, y, size * 0.95, 0.6, 0.1);
  else drawLogo(ctx, stage, x + size * 0.5, y, size, { framed: false });
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.font = `bold ${Math.round(size * 0.56)}px "Bungee", "Trebuchet MS", sans-serif`;
  ctx.fillText(APPS[stage].name, x + size * 1.2, y + size * 0.2);
}
