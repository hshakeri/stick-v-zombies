// Everybody who was ever in the way, as statues for the hall at the end: each is drawn once,
// by its own art, and kept. Whoever is still to come is the outline of theirs, in pencil.
import { Zombie } from '../js/entities/zombies.js?v=12.0';
import { DarkLord } from '../js/entities/dark_lord.js?v=12.0';
import { KingOrange } from '../js/entities/king_orange.js?v=12.0';
import { LuckyOrb } from '../js/entities/lucky_orb.js?v=12.0';
import { H4C3R } from '../js/entities/h4c3r.js?v=12.0';
import { FoldwingBoss, LightSleeperBoss, LongErrorBoss, MercenaryBoss, OldTockBoss } from '../3d/js/campaign3d.js?v=14.4';
import { NobodyBoss, VictimBoss } from '../3d/js/secret_bosses.js?v=14.0';
import { ChefScorchBoss } from '../3d/js/chef_scorch.js?v=3.5';
import { TROPHY_MONUMENT_ROWS, getBossRow } from '../3d/js/boss_registry.js?v=1.6';
import { standing } from '../3d/js/trophies.js?v=1.1';
import { PLINTH_H, drawPlate, drawPlinth, drawSheet, plateLines } from '../3d/js/room_gallery.js?v=1.1';
import { at, stamp } from '../3d/js/pen.js?v=1.1';
import { dressCast2D } from './characters2d.js?v=2.4';

const MAKE = {
  titan_boss: () => [new Zombie(0, 0, 'titan_boss', 5)],
  dark_lord: () => [new DarkLord(0, 0)],
  king_orange: () => [new KingOrange(0, 0)],
  director_kaboom: () => [new Zombie(0, 0, 'director_kaboom', 15)],
  giant_cat: () => [new Zombie(0, 0, 'giant_cat', 16)],
  lucky_orb: () => [new LuckyOrb(0, 0)],
  foldwing: () => [new FoldwingBoss(0, 0)],
  light_sleeper: () => [new LightSleeperBoss(0, 0)],
  old_tock: () => [new OldTockBoss(0, 0)],
  long_error: () => [new LongErrorBoss(0, 0)],
  mercenary_squad: () => [new MercenaryBoss(-34, 0, 'mercenary_primal', 2), new MercenaryBoss(30, 0, 'mercenary_agent', 0)],
  h4c3r: () => [new H4C3R(0, 0)],
  chef_scorch: () => [new ChefScorchBoss(0, 0)],
  nobody_boss: () => [new NobodyBoss(0, 0)],
  victim_boss: () => [new VictimBoss(0, 0)]
};
const W = 620;     // the sheet one is drawn on, and where its feet are
const H = 460;
const FOOT = [310, 360];
const SCALE = 1.5; // pixels for each of its units
const BOX = [136, 116]; // what fits on a plinth

const sheet = (w, h) => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')];
};
/** The part of a sheet that has something solid on it: [x, y, w, h]. */
function bounds(ctx) {
  const data = ctx.getImageData?.(0, 0, W, H)?.data;
  if (!data) return null;
  let [x0, y0, x1, y1] = [W, H, 0, 0];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (data[(y * W + x) * 4 + 3] > 120) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return x1 > x0 ? [x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8] : null;
}

/** Pencil on the paper of the wall, chalk in front of the wood. */
const PENCIL = Object.fromEntries(TROPHY_MONUMENT_ROWS.map((m) => [m.bossType, m.y ? '#7d6a52' : '#fbf0d8']));

const made = new Map();
function figure(type) {
  if (made.has(type)) return made.get(type);
  let out = null;
  try {
    const [canvas, c] = sheet(W, H);
    const cast = MAKE[type]();
    dressCast2D({ player: null, mega: null, enemies: cast });
    c.translate(...FOOT);
    c.lineJoin = c.lineCap = 'round';
    for (const z of cast) {
      z.facing = 1;
      z.draw(c);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    const box = bounds(c);
    if (box) {
      const [x, y, w, h] = box;
      const fit = Math.min(BOX[0] / w, BOX[1] / h, 1.5);
      // Once more at the size it is shown, and its outline
      const [sharp, s] = sheet(Math.ceil(w * fit * SCALE) + 12, Math.ceil(h * fit * SCALE) + 12);
      s.imageSmoothingQuality = 'high';
      s.drawImage(canvas, x, y, w, h, 6, 6, w * fit * SCALE, h * fit * SCALE);
      const [line, l] = sheet(sharp.width, sharp.height);
      for (let a = 0; a < 12; a++) l.drawImage(sharp, Math.cos(a * Math.PI / 6) * 3, Math.sin(a * Math.PI / 6) * 3);
      l.globalCompositeOperation = 'source-in';
      l.fillStyle = PENCIL[type];
      l.fillRect(0, 0, line.width, line.height);
      l.globalCompositeOperation = 'destination-out';
      l.drawImage(sharp, 0, 0);
      out = { sharp, line, w: sharp.width / SCALE, h: sharp.height / SCALE, lift: Math.max(0, FOOT[1] - (y + h)) * fit };
    }
  } catch (err) {
    console.warn('statue:', type, err?.message);
  }
  made.set(type, out);
  return out;
}

const shown = Object.freeze(TROPHY_MONUMENT_ROWS.map((m) => Object.freeze({
  ...m,
  color: getBossRow(m.bossType).trophy?.color || getBossRow(m.bossType).color,
  name: Object.freeze(plateLines(m.label)),
  stageLine: Object.freeze([`STAGE ${m.stage}`])
})));

/** All of them, on their plinths. At most one new figure is made per frame. */
export function drawStatues(c, t, groundY, { x0 = -Infinity, x1 = Infinity, near = null } = {}) {
  let fresh = false;
  c.save();
  c.lineJoin = c.lineCap = 'round';
  for (let i = 0; i < shown.length; i++) {
    const m = shown[i];
    if (m.x + 90 < x0 || m.x - 90 > x1) continue;
    const look = standing(m.bossType);
    at(c, m.x, groundY + m.y, () => {
      stamp(c, `plinth ${m.bossType} ${look}`, -56, -PLINTH_H - 5, 112, PLINTH_H + 9, 1.8, (s) => at(s, 56, PLINTH_H + 5, () => {
        drawPlinth(s, look === 'won' ? m.color : '#cfc3a8');
        drawPlate(s, look === 'won' ? m.name : m.stageLine);
      }));
      if (look === 'veiled') {
        c.translate(0, -PLINTH_H);
        drawSheet(c, t, i);
        return;
      }
      if (!made.has(m.bossType)) {
        if (fresh) return;
        fresh = true;
      }
      const f = figure(m.bossType);
      if (!f) return;
      const float = f.lift > 4 ? Math.sin(t * 2 + i) * 3 : 0;
      if (near === m && look === 'won') c.translate(0, -2 - 2 * Math.abs(Math.sin(t * 5)));
      c.drawImage(look === 'won' ? f.sharp : f.line, -f.w / 2, -PLINTH_H - f.h - f.lift + float + 4, f.w, f.h);
    });
  }
  c.restore();
}
