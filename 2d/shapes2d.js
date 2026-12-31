// What the shaped rooms (room_shapes.js) look like in 2D, apart from their platforms:
// rising draughts, stairs that are not there yet, shelves that slide, and what fills a
// room from below (a tide of lava, blank paper).
import { INK, at, cells, chance, disc, line, poly, rect, shape, stamp } from '../3d/js/pen.js?v=1.1';
import { shine } from '../3d/js/room_props_a.js?v=1.0';
import { stageRules } from '../3d/js/stage_rules.js?v=1.8';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Paper strips that ride up a draught. */
function draught(c, d, t, reduced) {
  const high = -d.top + 40;
  c.save();
  c.translate(d.x, 0);
  const light = c.createLinearGradient?.(0, 0, 0, -high);
  if (light?.addColorStop) {
    light.addColorStop(0, 'rgba(255, 255, 255, 0.6)');
    light.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = light;
    c.fillRect(-d.half, -high, d.half * 2, high);
  }
  for (const side of [-1, 1]) {
    c.setLineDash?.([18, 14]);
    c.lineDashOffset = reduced ? 0 : t * 130;
    line(c, [side * d.half, 0, side * d.half, -high], 'rgba(90, 150, 190, 0.7)', 3);
    c.setLineDash?.([]);
  }
  for (let i = 0; i < 9; i++) {
    const k = ((reduced ? 0 : t * 0.42) + i / 9) % 1;
    const x = Math.sin(t * 2 + i * 2.3) * d.half * 0.5 + (chance(i, 4) - 0.5) * d.half * 0.7;
    c.globalAlpha = Math.sin(k * Math.PI);
    at(c, x, -k * high, () => (i % 3
      ? shape(c, 'M-18 9 Q0 -12 18 9', null, 4.5, '#ffffff')
      : poly(c, [-9, -6, 9, -9, 7, 7, -8, 8], ['#ff7a59', '#ffc93c', '#7ed957'][i / 3], 2.4)), 1, i % 3 ? 0 : t * 2 + i);
  }
  c.globalAlpha = 1;
  // A grate it blows out of
  rect(c, -d.half - 8, -7, d.half * 2 + 16, 11, '#8fb8cc', 3, INK, 4);
  for (let x = -d.half + 6; x < d.half; x += 18) line(c, [x, -4, x + 8, 1], INK, 2.4);
  c.restore();
}

/** Behind everybody. */
export function drawShapeBack(c, sm, t, groundY, { reduced = false } = {}) {
  if (!sm || sm.isTrophyRoom) return;
  c.save();
  c.translate(0, groundY);
  c.lineJoin = c.lineCap = 'round';
  for (const d of sm.draughts || []) draught(c, d, t, reduced);
  for (const p of sm.platforms) {
    if (!p.off) continue;
    c.setLineDash?.([9, 8]);
    rect(c, p.x - p.width / 2, p.y - p.height, p.width, p.height, 'rgba(255, 255, 255, 0.12)', 3, 'rgba(255, 246, 220, 0.75)', 5);
    c.setLineDash?.([]);
  }
  c.restore();
}

const SAND = Object.freeze(['#e8c98a', '#dfbd7a', '#edd29a']);
/** A crack in the edge of a stone. */
const crack = (c, x, y) => line(c, [x, y, x + 5, y + 7, x + 1, y + 13], '#a07c40', 2.4);
/** One step of a pyramid: two courses of stone under a worn edge. */
export function drawStoneStep(c, p, topY) {
  const x0 = p.x - p.width / 2;
  const n = Math.round(p.width / 86);
  const w = p.width / n;
  const h = (p.height - 16) / 2;
  c.save();
  c.lineJoin = c.lineCap = 'round';
  rect(c, x0, topY, p.width, p.height, '#c29a58', 4);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i <= n; i++) {
      const a = Math.max(x0 + 2, x0 + (i - (row ? 0.5 : 0)) * w + 2);
      const b = Math.min(x0 + p.width - 2, x0 + (i + (row ? 0.5 : 1)) * w - 2);
      if (b > a) rect(c, a, topY + 15 + row * h, b - a, h - 3, SAND[Math.floor(chance(i * 7 + row, p.width) * 3)], 0, INK, 3);
    }
  }
  rect(c, x0 - 7, topY, p.width + 14, 14, '#f6e0ae', 3.4, INK, 4);
  rect(c, x0 - 3, topY + 2, p.width + 6, 4, '#fff3d0', 0, INK, 2);
  for (const k of [0.18, 0.5, 0.83]) crack(c, x0 + p.width * k, topY + 3);
  c.restore();
}

const DRAWER = 74;
/** The front of the shelves that close the room in: drawers, floor to ceiling. */
function drawers(s, w, h) {
  rect(s, 0, 0, w, h, '#2a3d4c');
  for (let y = 0, k = 0; y < h; y += DRAWER, k++) {
    for (let x = 0, i = 0; x < w; x += 132, i++) {
      rect(s, x + 3, y + 3, 126, DRAWER - 6, (i + k) % 3 ? '#4a6678' : '#56758a', 3, INK, 4);
      rect(s, x + 7, y + 6, 118, 5, '#7fa0b3', 0, INK, 2);
      rect(s, x + 40, y + 20, 52, 17, '#f3e6c0', 2.4);
      rect(s, x + 50, y + 48, 32, 8, '#e2b24a', 2.4, INK, 3);
    }
  }
}
function shelves(c, walls) {
  if (walls.right > 975) return;
  for (const side of [-1, 1]) {
    const x = side < 0 ? walls.left - 800 : walls.right;
    stamp(c, 'the shelves', x, -720, 800, 720, 0.8, drawers);
    const edge = side < 0 ? walls.left - 22 : walls.right;
    rect(c, edge, -720, 22, 722, '#c79a3d', 3.4);
    rect(c, edge + 5, -716, 5, 712, '#f0cf83');
    rect(c, side < 0 ? walls.left - 60 : walls.right + 8, -10, 52, 12, '#6d5a34', 3); // the rail it runs on
    shine(c, side < 0 ? walls.left + 30 : walls.right - 30, -120, 110, '#0b1520', 0.35);
  }
}
/** Over the platforms, under the fighters. */
export function drawShapeWalls(c, sm, groundY) {
  if (!sm?.walls || sm.isTrophyRoom) return;
  c.save();
  c.translate(0, groundY);
  c.lineJoin = 'round';
  shelves(c, sm.walls);
  c.restore();
}

const FILLS = {
  lava: { body: 'rgba(255, 106, 26, 0.82)', deep: 'rgba(168, 35, 24, 0.9)', crest: '#ffd24a', mark: '#ffb02e' },
  erased: { body: 'rgba(250, 246, 236, 0.94)', deep: 'rgba(250, 246, 236, 0.98)', crest: '#ff9cb8', mark: '#ff9cb8' }
};
/** What fills the room from below, in front of whoever is still down there. */
export function drawTide(c, sm, t, { x0 = -1200, x1 = 1200, reduced = false } = {}) {
  for (const z of stageRules.zones) {
    const look = z.level >= 40 && FILLS[z.kind];
    if (!look) continue;
    const y = stageRules.groundY;
    c.save();
    c.lineJoin = c.lineCap = 'round';
    if (z.warn > 0) {
      // A line shows how high it will come
      const k = 1 - z.warn / z.full;
      c.globalAlpha = reduced ? 0.8 : 0.55 + 0.35 * Math.sin(t * (6 + k * 14));
      c.setLineDash?.([26, 16]);
      line(c, [x0, y - z.level, x1, y - z.level], INK, 8);
      line(c, [x0, y - z.level, x1, y - z.level], look.mark, 4);
      c.setLineDash?.([]);
      cells(x0, x1, 260, (x) => poly(c, [x + 118, y - z.level + 34, x + 130, y - z.level + 14, x + 142, y - z.level + 34], look.mark, 3));
      c.globalAlpha = 1;
      const seep = 34 * k; // it is already coming up through the cracks
      rect(c, x0, y - seep, x1 - x0, seep + 60, look.body);
    } else {
      const up = clamp((z.age - z.full) / 0.45);
      const down = z.hold < 0.5 ? clamp(z.hold / 0.5) : 1;
      const high = z.level * (1 - (1 - up) ** 2) * down;
      const top = y - high;
      const wave = (x) => top + (reduced ? 0 : Math.sin(x * 0.013 + t * 3) * 6 + Math.sin(x * 0.03 - t * 4.4) * 3);
      c.beginPath();
      c.moveTo(x0, y + 420);
      for (let x = x0; x <= x1 + 30; x += 30) c.lineTo(x, wave(x));
      c.lineTo(x1 + 30, y + 420);
      c.closePath();
      c.fillStyle = look.body;
      c.fill();
      c.beginPath();
      for (let x = x0; x <= x1 + 30; x += 30) c[x === x0 ? 'moveTo' : 'lineTo'](x, wave(x));
      c.lineWidth = 9;
      c.strokeStyle = INK;
      c.stroke();
      c.lineWidth = 5;
      c.strokeStyle = look.crest;
      c.stroke();
      cells(x0, x1, 118, (x, i) => {
        const b = ((reduced ? 0 : t * 0.5) + chance(i, 3)) % 1;
        const by = y - high * b * 0.9;
        if (z.kind === 'lava') disc(c, x + 40 + Math.sin(t + i) * 12, by, 4 + b * 7, look.crest, b > 0.8 ? 2.4 : 0);
        else rect(c, x + 30 + Math.sin(t + i) * 16, by - 8, 13, 5, look.crest, 2, INK, 2);
      });
    }
    c.restore();
  }
}
