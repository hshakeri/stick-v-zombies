// The far wall of each of the six places on the big 3D screen (story_monitors.js adds the
// heading). The camera mostly sees the lower half, so that is where things stand.
import { at, cells, chance, disc, glow, line, rect, word } from './pen.js?v=1.0';
import {
  drawClockTree, drawCounter, drawDandelionHead, drawGlassHedge, drawHouse, drawLamp, drawMarble, drawMoon, drawPaperCloud, drawPaperPlane, drawPile, drawSpool
} from './place_props.js?v=1.0';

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
export function paintPlaceWall(theme) {
  return (c, w, h) => {
    c.save();
    c.lineJoin = c.lineCap = 'round';
    WALLS[theme](c, w, h);
    c.restore();
  };
}
