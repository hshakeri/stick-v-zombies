// The far wall of each of our own places on the big 3D screen (story_monitors.js adds the
// heading). The camera mostly sees the lower half, so that is where things stand.
import { INK, at, cells, chance, disc, forgetSheets, glow, line, rect, word } from './pen.js?v=1.1';
import { ROOMS_A } from './rooms_a.js?v=1.4';
import { ROOM_GALLERY } from './room_gallery.js?v=1.6';
import { ROOMS_B } from './rooms_b.js?v=1.7';
import { ROOMS_C } from './rooms_c.js?v=1.4';
import {
  drawCrayonSun, drawCrayonTree, drawClockTree, drawCounter, drawDandelionHead, drawGlassHedge, drawHouse, drawLamp, drawMarble, drawMoon, drawPaperCloud, drawPaperPlane, drawPile, drawSpool, village
} from './place_props.js?v=1.4';

function sky(c, w, h, ...stops) {
  const g = c.createLinearGradient?.(0, 0, 0, h);
  if (!g?.addColorStop) return;
  for (let i = 0; i < stops.length; i++) g.addColorStop(i / (stops.length - 1), stops[i]);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}
const WALLS = Object.freeze({
  drawing_vault(c, w, h) {
    cells(0, w, 92, (x, i) => cells(120, h, 40, (y, j) => {
      const open = chance(i * 7 + j, 3) < 0.1;
      rect(c, x + 1, y + 1, 89, 37, open ? '#33505f' : '#213443', 2, '#162430');
      rect(c, x + 28, y + 7, 34, 10, open ? '#f3e6c0' : '#33495a');
      rect(c, x + 34, y + 24, 22, 4, '#8a7440');
    }));
    for (let x = 60; x < w; x += 180) {
      glow(c, x, 250, 90, '#8dffb5', 0.4);
      at(c, x, 246, () => drawLamp(c), 0.9);
    }
  },
  back_cover(c, w, h) {
    sky(c, w, h, '#1b0e2e', '#3a1d4c');
    for (let x = 0; x < w; x += 480) at(c, x, 90, () => drawMarble(c, 480, h - 90));
    [['#ff7f50', 130, 168], ['#5bc6ff', 330, 120], ['#ffd23e', 700, 132], ['#7ee08a', 900, 178]].forEach(([k, x, tall]) => {
      for (const [dx, wide] of [[-24, 22], [2, 6], [13, 12]]) rect(c, x + dx, h - 60 - tall, wide, tall, '#8b7a9c');
      line(c, [x - 13, h - 66 - tall, w / 2, 40], k, 2);
      at(c, x - 13, h - 60 - tall, () => drawSpool(c, k), 0.8);
    });
  },
  updraft(c, w, h) {
    sky(c, w, h, '#5fb4e8', '#a9dcf2', '#fbe3c0');
    [[90, 220, 0.9], [270, 300, 0.7], [430, 196, 0.6], [600, 288, 0.95], [790, 214, 0.75], [950, 300, 0.8]].forEach(([x, y, s]) => {
      line(c, [x, 0, x, y - 40 * s], 'rgba(90, 110, 140, 0.45)', 1.6);
      at(c, x, y, () => drawPaperCloud(c), s);
    });
    at(c, 350, 230, () => drawPaperPlane(c), 0.9, -0.2);
    at(c, 700, 250, () => drawPaperPlane(c), 0.7, -0.3);
  },
  hushabye_city(c, w, h) {
    sky(c, w, h, '#070d20', '#122a44', '#17384f');
    for (let i = 0; i < 70; i++) disc(c, chance(i, 5) * w, 130 + chance(i, 9) * 150, 1 + chance(i, 2) * 1.6, '#8fb9d8');
    at(c, 220, 188, () => drawMoon(c), 0.8);
    [[40, 90, 180, 0], [150, 80, 130, 1], [300, 96, 190, 2], [420, 76, 120, 0], [540, 92, 170, 1], [660, 84, 134, 2], [770, 98, 200, 0], [880, 78, 128, 1], [985, 92, 176, 2]].forEach(([x, wide, tall, k], i) => {
      at(c, x, h - 50, () => drawHouse(c, wide, tall, ['#16324a', '#1a3b54', '#152f46'][k], ['#3a4a8c', '#7a4a86', '#2f6a83'][k], 1.4 + i));
    });
  },
  thyme_garden(c, w, h) {
    sky(c, w, h, '#2f3f3c', '#5c7362', '#a9a878');
    glow(c, w * 0.42, 230, 280, '#ffe2a0', 0.45);
    c.fillStyle = '#4a6354';
    c.beginPath();
    c.moveTo(0, h);
    c.lineTo(0, 250);
    for (let x = 0; x < w; x += 60) c.quadraticCurveTo(x + 30, 204 - (x % 180) / 9, x + 60, 250);
    c.lineTo(w, h);
    c.fill();
    at(c, 130, h - 40, () => drawClockTree(c, 40), 0.8);
    at(c, 880, h - 40, () => drawGlassHedge(c), 0.8);
    [[300, 200, 46], [420, 250, 34], [610, 210, 40], [740, 188, 48]].forEach(([x, y, r], i) => {
      line(c, [x, h, x, y], '#6f8a55', 5);
      at(c, x, y, () => drawDandelionHead(c, r, i * 1.7, i * 2.3));
    });
  },
  pencil_village(c, w, h) {
    // Painted up to where the paint has come, paper from there on
    const edge = w * (0.5 + village.edge / 2100);
    const TREES = [[90, 90, 34], [250, 70, 28], [420, 96, 36], [640, 90, 34], [780, 70, 30], [930, 100, 38]];
    sky(c, w, h, '#8fd3f5', '#d6eefa', '#fff6e0');
    at(c, 150, 200, () => drawCrayonSun(c), 0.8);
    for (const [x, y, s] of [[330, 200, 0.6], [60, 290, 0.45], [600, 180, 0.55], [860, 230, 0.6]]) at(c, x, y, () => drawPaperCloud(c, '#cfe8f6'), s);
    for (const [x, wide, tall, k] of [[80, 230, 130, '#a7d98a'], [360, 260, 100, '#b9e39a'], [660, 240, 125, '#a7d98a'], [940, 250, 105, '#b9e39a']]) disc(c, x, h - 40, wide, k, 0, INK, tall);
    for (const [x, tall, r] of TREES) at(c, x, h - 60, () => drawCrayonTree(c, tall, r));
    if (edge > w + 60) return;
    c.save();
    c.beginPath();
    c.moveTo(w, 0);
    c.lineTo(edge, 0);
    c.bezierCurveTo(edge - 60, 150, edge + 70, 230, edge, 330);
    c.lineTo(edge + 20, h);
    c.lineTo(w, h);
    c.closePath();
    c.clip();
    rect(c, 0, 0, w, h, '#fffaf0');
    for (let y = 130; y < h; y += 30) line(c, [0, y, w, y], 'rgba(90, 140, 220, 0.22)', 1.6);
    for (const [x, tall, r] of TREES) at(c, x, h - 60, () => drawCrayonTree(c, tall, r, false));
    c.restore();
  },
  spillover(c, w, h) {
    sky(c, w, h, '#150b38', '#2b1560', '#3b1a6e');
    cells(Math.floor(w * 0.66), w, 24, (x, i) => cells(120, h, 24, (y, j) => {
      if (x - y * 0.5 > w * 0.6 && (i + j) % 2) rect(c, x, y, 24, 24, 'rgba(74, 63, 120, 0.8)');
    }));
    [[-10, 150, 210, 1], [130, 120, 150, 0], [330, 150, 190, 1], [500, 110, 140, 0], [690, 160, 214, 1], [880, 160, 170, 0]].forEach(([x, wide, tall, k]) => at(c, x, h - 40, () => drawPile(c, wide, tall, k ? '#8a4aac' : '#3f7f9f', 7)));
    at(c, w / 2, 186, () => drawCounter(c, 0.9), 0.9);
    word(c, 'My pict', 266, 330, 'bold 14px sans-serif', '#d8ccf4');
  }
});
const ROOMS = { ...ROOMS_A, ...ROOMS_B, ...ROOMS_C, trophy: ROOM_GALLERY };
// The screen is 63.6 by 21.4 units with the floor half a unit up; 34 units of a drawing make one.
const WIDE = 63.6 * 34;
const HIGH = 21.4 * 34;
const deepRoom = Object.freeze({ t: 2, x0: -WIDE / 2, x1: WIDE / 2, tier: 0, calm: true, deep: true, pools: Object.freeze([]), gaps: Object.freeze([]), sees: () => true });
/** The back wall of a room, without what stands in front of it. */
function roomWall(c, w, h, room) {
  sky(c, w, h, ...room.sky.filter((v) => typeof v === 'string'));
  c.translate(w / 2, h - h / 21.4 / 2);
  c.scale(w / WIDE, h / HIGH);
  room.back(c, deepRoom);
}
export function paintPlaceWall(theme) {
  return (c, w, h) => {
    c.save();
    c.lineJoin = c.lineCap = 'round';
    if (ROOMS[theme]) roomWall(c, w, h, ROOMS[theme]);
    else WALLS[theme](c, w, h);
    c.restore();
    forgetSheets(); // painted once, on a screen that keeps it
  };
}
