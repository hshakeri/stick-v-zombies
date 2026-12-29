// The four app stages of chapter 7 in 2D (28 to 31): the rooms and their platforms.
// Names, colours and marks are in 3d/js/our_apps.js, which both editions share.
import {
  APPS, APP_INK as INK, APP_PAPER as PAPER, drawAjar, drawEye, drawHourglass, drawPlug, drawTowerChart, drawWordmark, lidAt
} from '../3d/js/our_apps.js?v=1.0';
import { drawLogo } from '../3d/js/stage_logos.js?v=1.3';

export const HUM_BACKDROP = Object.freeze([0, '#3a1f6e', 0.45, '#1c1133', 1, '#120a22']);
const STAGE_OF = Object.freeze({ video_studio: 28, browser_cache: 29, music_player: 30, slides: 31 });
const PLUGS = Object.freeze([-520, -140, 410, 740]);
const TOWER = Object.freeze([135, 185, 155, 225]);
const LABELS = Object.freeze(['INK', 'COMBO', 'SPEED', 'TOWER']);
const NOTES = Object.freeze([[36, '• 1. Build Voxel Cover [V / B]'], [106, '• 2. Equip Giant Pink Eraser'], [158, '• 3. Launch Air Juggle Combos'], [210, '• 4. Breach Rocket Corp Next →']]);
const LIGHTS = Object.freeze(['#ff5f56', '#ffbd2e', '#27c93f']);

function panel(ctx, x, y, w, h, fill, line, width = 2) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  if (!line) return;
  ctx.strokeStyle = line;
  ctx.lineWidth = width;
  ctx.strokeRect(x, y, w, h);
}
function say(ctx, text, x, y, color, font = '13px monospace') {
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.fillText(text, x, y);
}

function lonelyvision(ctx, a, { minX, maxX, minY, groundY, t }) {
  panel(ctx, minX, minY, maxX - minX, 62, a.panel);
  panel(ctx, minX, minY + 61, maxX - minX, 2, a.line);
  drawWordmark(ctx, 28, minX + 50, minY + 31, 40);
  panel(ctx, -310, minY + 14, 560, 34, a.back, a.line);
  panel(ctx, 250, minY + 14, 62, 34, a.line, a.line);
  say(ctx, a.search, -292, minY + 36, a.soft);
  say(ctx, '🔍', 272, minY + 36, PAPER);
  ctx.globalAlpha = 0.7 + Math.sin(t * 5.2) * 0.3;
  panel(ctx, maxX - 188, minY + 16, 126, 30, a.main);
  ctx.globalAlpha = 1;
  say(ctx, '● LIVE (HELLO?)', maxX - 180, minY + 35, '#ffffff', 'bold 12px monospace');

  // Framed on the wall: every milestone so far
  for (let i = 0; i < a.awards.length; i++) {
    const y = groundY - 395 + i * 110;
    panel(ctx, -900, y, 165, 86, a.panel, a.awards[i][0], 4);
    drawEye(ctx, -818, y + 33, 58);
    ctx.textAlign = 'center';
    say(ctx, a.awards[i][1], -818, y + 74, PAPER, 'bold 11px monospace');
    ctx.textAlign = 'left';
  }

  // The player. The one viewer looks around, and blinks.
  const x = -430;
  const y = groundY - 425;
  panel(ctx, x, y, 860, 330, '#0e0a1c', a.line, 3);
  drawEye(ctx, 0, y + 66, 164, Math.sin(t * 0.7) * Math.min(1, Math.abs(Math.sin(t * 0.31)) * 1.5), lidAt(t));
  const played = Math.round(824 * (0.52 + Math.sin(t * 0.85) * 0.32));
  panel(ctx, x + 18, y + 298, 824, 6, a.line);
  panel(ctx, x + 18, y + 298, played, 6, a.soft);
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.arc(x + 18 + played, y + 301, 8, 0, Math.PI * 2);
  ctx.fill();
  say(ctx, '▶  ❚❚   🔊   04:20 / 10:01', x + 22, y + 320, a.soft, '11px monospace');
  say(ctx, 'tiny  ▭  huge', x + 744, y + 320, a.soft, '11px monospace');
  say(ctx, a.video, x + 4, groundY - 68, PAPER, 'bold 14px monospace');
  panel(ctx, 72, groundY - 56, 152, 30, a.soft);
  say(ctx, 'STAY A MINUTE?', 92, groundY - 37, INK, 'bold 12px monospace');
  panel(ctx, 238, groundY - 56, 190, 30, a.panel);
  say(ctx, '1 like   |   0 friends', 252, groundY - 37, PAPER, 'bold 12px monospace');

  for (let i = 0; i < a.next.length; i++) {
    const [accent, title, length] = a.next[i];
    const top = groundY - 415 + i * 115;
    panel(ctx, 475, top, 150, 84, a.panel, a.line);
    panel(ctx, 483, top + 8, 42, 42, accent);
    panel(ctx, 560, top + 62, 60, 16, '#0e0a1c');
    say(ctx, length, 564, top + 74, '#ffffff', '10px monospace');
    say(ctx, title, 636, top + 32, PAPER, 'bold 11px monospace');
    say(ctx, a.views, 636, top + 54, a.soft, 'bold 11px monospace');
  }

  panel(ctx, minX, groundY, maxX - minX, 320, a.panel);
  panel(ctx, minX, groundY - 3, maxX - minX, 6, a.soft);
  panel(ctx, minX - 24, minY, 24, groundY - minY + 40, a.line);
  panel(ctx, maxX, minY, 24, groundY - minY + 40, a.line);
}

function ajar(ctx, a, { minX, maxX, minY, groundY, t }) {
  panel(ctx, minX, minY, maxX - minX, 44, a.panel);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = LIGHTS[i];
    ctx.beginPath();
    ctx.arc(minX + 38 + i * 22, minY + 22, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < a.tabs.length; i++) {
    const x = minX + 120 + i * 240;
    panel(ctx, x, minY + 8, 226, 36, i ? a.back : a.line);
    panel(ctx, x, minY + 8, 226, 4, a.accents[i]);
    say(ctx, a.tabs[i], x + 14, minY + 30, PAPER, 'bold 12px monospace');
    say(ctx, '×', x + 204, minY + 30, a.soft);
  }
  drawWordmark(ctx, 29, maxX - 200, minY + 23, 36);
  panel(ctx, minX, minY + 44, maxX - minX, 46, a.line);
  panel(ctx, minX + 140, minY + 52, maxX - minX - 280, 30, a.back, a.accents[0], 1.5);
  say(ctx, '←   →   ↻', minX + 34, minY + 72, a.soft, 'bold 14px monospace');
  say(ctx, a.address, minX + 162, minY + 72, a.soft);
  say(ctx, '★', maxX - 168, minY + 72, a.accents[2]);

  // The tab somebody left open. The draught moves the door, and the music gets out.
  ctx.fillStyle = 'rgba(255, 226, 140, 0.07)';
  ctx.beginPath();
  ctx.arc(0, groundY - 262, 172 + Math.sin(t * 0.9) * 8, 0, Math.PI * 2);
  ctx.fill();
  drawAjar(ctx, 0, groundY - 262, 250, 0.55 + Math.sin(t * 0.9) * 0.3, t);

  // No network: the hourglass stopped waiting
  const floor = groundY - 28;
  panel(ctx, minX + 60, floor, maxX - minX - 120, 2, a.accents[0]);
  say(ctx, `NO INTERNET. STILL RUNNING: ${String(4820 + (Math.floor(t * 14) % 90000)).padStart(5, '0')}`, 470, groundY - 108, a.soft, 'bold 14px monospace');
  for (let i = 0; i < PLUGS.length; i++) drawPlug(ctx, PLUGS[i], floor, 0.95, i % 2 ? -1 : 1);
  drawHourglass(ctx, -740, floor, 1, t, Math.max(0, Math.sin(t * 2.6)) ** 0.7 * 34);

  panel(ctx, minX, groundY, maxX - minX, 320, a.panel);
  const quarter = (maxX - minX) / 4;
  for (let i = 0; i < 4; i++) panel(ctx, minX + i * quarter, groundY - 3, quarter + 1, 6, a.accents[i]);
  for (let i = 0; i < 2; i++) {
    panel(ctx, minX + 60 + i * 260, groundY + 12, 240, 26, a.line);
    say(ctx, a.downloads[i], minX + 76 + i * 260, groundY + 29, PAPER, '11px monospace');
  }
}

function humdinger(ctx, a, { minX, maxX, minY, groundY, t }) {
  panel(ctx, minX + 24, minY + 24, 340, groundY - minY - 40, '#120a22', a.line);
  drawWordmark(ctx, 30, minX + 46, minY + 64, 42);
  for (let i = 0; i < a.lists.length; i++) say(ctx, a.lists[i], minX + 48, minY + 124 + i * 38, i === 4 ? a.peak : a.soft, 'bold 13px monospace');

  const y = groundY - 392;
  ctx.save();
  ctx.translate(-150, y);
  ctx.rotate(t * 1.9);
  ctx.fillStyle = '#1a1c2b';
  ctx.strokeStyle = a.line;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = a.main;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  panel(ctx, -3, -64, 6, 18, a.peak);
  ctx.restore();
  say(ctx, 'HUMMED BY ZOMBIES • STAGE 30', -56, y - 36, a.peak, 'bold 12px monospace');
  say(ctx, 'STICK VS ZOMBIES OST', -56, y - 4, PAPER, 'bold 26px sans-serif');
  say(ctx, 'DJ Second Coming • Bassline Brawl', -56, y + 24, a.soft);

  for (let i = 0; i < 24; i++) {
    const h = Math.round(34 + ((Math.sin(t * 7.4 + i * 0.58) * 0.5 + 0.5) * 0.65 + (Math.cos(t * 4.9 - i * 0.33) * 0.5 + 0.5) * 0.35) * 165);
    const x = -540 + i * 58;
    panel(ctx, x, groundY - 12 - h, 38, h, 'rgba(143, 99, 255, 0.62)');
    panel(ctx, x, groundY - 18 - h, 38, 6, a.peak);
  }

  panel(ctx, minX, groundY, maxX - minX, 320, a.panel);
  panel(ctx, minX, groundY - 3, maxX - minX, 6, a.main);
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.arc(0, groundY + 26, 15, 0, Math.PI * 2);
  ctx.fill();
  panel(ctx, -5, groundY + 19, 4, 14, INK);
  panel(ctx, 2, groundY + 19, 4, 14, INK);
  say(ctx, '🔀   ⏮', -95, groundY + 31, a.soft, 'bold 13px monospace');
  ctx.fillText('⏭   🔁', 34, groundY + 31);
  say(ctx, '♫ NOW HUMMING: BASS DROP ARENA', minX + 54, groundY + 31, a.peak, 'bold 13px monospace');
  ctx.fillText('🔊 ████████░░ 85%', maxX - 240, groundY + 31);
}

function wobblyEasel(ctx, a, { minX, maxX, minY, groundY, t }) {
  panel(ctx, minX, minY, maxX - minX, 82, a.panel);
  panel(ctx, minX, minY + 81, maxX - minX, 2, a.line);
  ctx.save();
  ctx.translate(minX + 60, minY + 62);
  ctx.rotate(Math.sin(t * 2.2) * 0.09);
  drawLogo(ctx, 31, 0, -24, 48, { framed: false });
  ctx.restore();
  say(ctx, `${a.name}: ${a.file}`, minX + 94, minY + 36, INK, 'bold 18px sans-serif');
  say(ctx, a.menu, minX + 94, minY + 56, a.soft, '12px monospace');
  panel(ctx, -120, minY + 46, 520, 26, a.back);
  say(ctx, '+  ↶  ↷  |  Marker  18pt  |  bold  wavy  loud  |  short leg: left', -104, minY + 64, a.soft, 'bold 12px monospace');
  panel(ctx, maxX - 216, minY + 20, 158, 38, a.main, INK);
  say(ctx, '▶ PRESENT', maxX - 180, minY + 44, INK, 'bold 14px monospace');

  // The slides so far, clipped to a board
  panel(ctx, minX + 22, minY + 96, 250, groundY - minY - 110, a.panel, a.line);
  for (let i = 0; i < 4; i++) {
    const y = minY + 114 + i * 96;
    panel(ctx, minX + 58, y, 190, 78, '#ffffff', i === 1 ? a.main : a.line, i === 1 ? 4 : 1.5);
    say(ctx, String(i + 1), minX + 36, y + 44, i === 1 ? '#a86a1c' : a.soft, 'bold 12px monospace');
    panel(ctx, minX + 68, y + 10, 170, 12, i === 1 ? a.main : a.back);
    panel(ctx, minX + 68, y + 30, 110, 6, '#a9a4bb');
    panel(ctx, minX + 68, y + 44, 140, 6, '#a9a4bb');
  }

  // The slide, on its easel
  const x = -590;
  const y = groundY - 438;
  ctx.strokeStyle = a.wood;
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 250, y + 390);
  ctx.lineTo(x + 190, groundY - 4);
  ctx.moveTo(x + 1170, y + 390);
  ctx.lineTo(x + 1230, groundY - 10);
  ctx.stroke();
  ctx.lineCap = 'butt';
  panel(ctx, x + 10, y + 10, 1420, 392, 'rgba(60, 44, 20, 0.16)');
  panel(ctx, x, y, 1420, 392, '#ffffff', INK, 3);
  panel(ctx, x, y, 1420, 16, a.main);
  panel(ctx, x - 14, y + 392, 1448, 12, a.wood);
  say(ctx, 'SLIDE 02: HOW TO DEFEAT ZOMBIES (Q4 REPORT)', x + 42, y + 58, INK, 'bold 24px sans-serif');
  // A frame drawn by hand, with drawing pins for corners
  const bx = x + 44;
  const by = y + 86;
  ctx.setLineDash?.([14, 8]);
  ctx.strokeStyle = a.accents[3];
  ctx.lineWidth = 2.5;
  ctx.strokeRect(bx, by, 610, 265);
  ctx.setLineDash?.([]);
  ctx.fillStyle = a.accents[1];
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const px = bx + (i % 2) * 610;
    const py = by + (i > 1 ? 265 : 0);
    ctx.moveTo(px + 7, py);
    ctx.arc(px, py, 7, 0, Math.PI * 2);
  }
  ctx.fill();
  for (let i = 0; i < NOTES.length; i++) say(ctx, NOTES[i][1], bx + 26, by + NOTES[i][0], '#3a3f5c', 'bold 16px monospace');

  const cx = x + 740;
  const base = y + 350;
  panel(ctx, cx, y + 95, 2, base - y - 95, '#8f8aa3');
  panel(ctx, cx, base, 590, 2, '#8f8aa3');
  drawTowerChart(ctx, cx + 46, base, 84, 50, TOWER, 1, t, 12);
  for (let i = 0; i < 4; i++) say(ctx, LABELS[i], cx + 58 + i * 134, base + 22, '#3a3f5c', 'bold 12px monospace');

  panel(ctx, minX, groundY, maxX - minX, 320, a.panel);
  panel(ctx, minX, groundY - 3, maxX - minX, 6, a.main);
  say(ctx, 'Speaker notes: Watch out for incoming waves while presenting Slide 02!', -310, groundY + 28, a.soft);
}

const ROOMS = Object.freeze({ 28: lonelyvision, 29: ajar, 30: humdinger, 31: wobblyEasel });

/** Draws the room of an app stage. False for every other theme. */
export function drawAppStage2D(ctx, theme, room, fillSky, skyPainted) {
  const stage = STAGE_OF[theme];
  if (!stage) return false;
  ctx.save();
  fillSky(APPS[stage].back);
  skyPainted?.();
  ROOMS[stage](ctx, APPS[stage], room);
  ctx.restore();
  return true;
}

/** Draws one platform of an app stage. */
export function drawAppPlatform2D(ctx, theme, p, topY) {
  const stage = STAGE_OF[theme];
  if (!stage) return false;
  const a = APPS[stage];
  const left = p.x - p.width / 2;
  if (stage === 28) {
    panel(ctx, left, topY, p.width, p.height, a.panel, a.line);
    const played = p.axis ? p.width - 4 : Math.round((p.width - 4) * 0.72);
    panel(ctx, left + 2, topY + 2, played, 5, a.soft);
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.arc(left + 2 + played, topY + 4.5, 5, 0, Math.PI * 2);
    ctx.fill();
    say(ctx, `▶ ${p.title}`, left + 10, topY + 17, PAPER, 'bold 10px monospace');
  } else if (stage === 29) {
    const accent = p.accent || a.main;
    panel(ctx, left, topY, p.width, p.height, a.panel, accent);
    panel(ctx, left + 2, topY + 2, p.width - 4, 4, accent);
    panel(ctx, left + 8, topY + 9, 7, 9, accent); // a little door
    say(ctx, p.title, left + 22, topY + 17, PAPER, 'bold 10px monospace');
    say(ctx, '×', left + p.width - 14, topY + 17, a.soft);
  } else if (stage === 30) {
    panel(ctx, left, topY, p.width, p.height, a.panel, a.main, p.axis === 'y' ? 2.5 : 2);
    panel(ctx, left + 2, topY + 2, p.width - 4, 5, p.axis === 'y' ? a.peak : a.main);
    say(ctx, `♫ ${p.title}`, left + 10, topY + 17, a.soft, 'bold 10px monospace');
  } else {
    panel(ctx, left, topY, p.width, p.height, '#ffffff', p.axis ? a.wood : INK);
    panel(ctx, left + 2, topY + 2, p.width - 4, 4, p.axis ? a.main : a.accents[3]);
    say(ctx, p.title, left + 10, topY + 17, INK, 'bold 10px monospace');
  }
  return true;
}
