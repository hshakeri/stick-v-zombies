// The Lucky Orb (stage 17): a golden capsule toy that gambles. What it does right now, as
// the few numbers both editions draw it from (2d/cast2d.js, orb_rig3d.js), and its eyes:
// two reels that spin and then stop on its next move.
import { LAST_BREATH } from './boss_acts.js?v=2.6';
import { INK, disc, line, poly, rect } from './pen.js?v=1.1';

const TAU = Math.PI * 2;
const STOPS = 0.42; // of a wind-up: here the reels stand still
const unit = (v) => Math.max(0, Math.min(1, v || 0));
const out = { t: 0, reel: 'look', spin: 0, air: 0, squash: 0, open: 0, hands: 0, push: 0, shake: 0, act: 0, off: 0, dizzy: false, facing: 1, hurt: false, cold: false };

/** Reads the Lucky Orb. The same object comes back every time. */
export function orbPose(z) {
  const k = z.stateDuration > 0 ? unit(1 - z.stateTimer / z.stateDuration) : 0;
  const s = z.state;
  const left = z._acts?.last || 0;
  const dizzy = !left && (z._acts?.open > 0 || z.stunTimer > 0);
  const t = z.animTimer || 0;
  out.t = t;
  out.act = Math.min(3, Math.max(1, z._acts?.act || z.phase || 1)) - 1;
  out.facing = z.facing < 0 ? -1 : 1;
  out.spin = out.air = out.squash = out.hands = out.push = out.shake = 0;
  out.open = 0.05;
  out.reel = 'look';
  if (s === 'roll_windup') {
    out.reel = k < STOPS ? 'spin' : 'dash';
    out.squash = Math.sin(k * Math.PI * 0.5) * 0.7;
    out.push = k;
  } else if (s === 'roll_active') {
    out.reel = 'dash';
    out.spin = k * TAU * 2 * ((z.rollDirection || 1) * out.facing);
    out.air = Math.abs(Math.sin(k * Math.PI * 3));
    out.open = 0;
  } else if (s === 'drop_windup') {
    out.reel = k < STOPS ? 'spin' : 'gift';
    out.open = k;
    out.hands = k;
  } else if (s === 'drop_active') {
    out.reel = 'gift';
    out.open = 1 - k * 0.5;
    out.hands = 1 - k * 1.6;
  } else if (s === 'phase_shift') {
    out.reel = 'spin';
    out.open = 0.7 + Math.sin(t * 20) * 0.25;
    out.hands = 0.8;
    out.shake = 1;
  } else if (s === 'recovery') out.open = 0.12 + Math.sin(t * 9) * 0.05;
  if (dizzy) { out.reel = 'cross'; out.open = 0.3; }
  out.off = left ? unit((LAST_BREATH - left) * 1.6) : 0;
  if (left) { out.reel = 'zero'; out.open = 0.2; out.hands = out.push = 0; }
  out.dizzy = dizzy;
  out.hurt = Boolean(z.isHurt);
  out.cold = z.freezeTimer > 0;
  return out;
}

export const REEL_W = 24;
export const REEL_H = 30;
export const reelKey = (p) => `${p.reel} ${p.act} ${p.reel === 'spin' ? Math.floor(p.t * 24) % 8 : 0}`;
const SYMBOLS = {
  look: (c) => { disc(c, 3, 2, 6, INK, 0, INK, 8.5); disc(c, 5, -2, 2, '#ffffff'); },
  spin: (c, t, i) => {
    const y = ((t * 260 + i * 19) % 45) - 15;
    ['#ff5d78', '#4f8df0', '#ffc62e', '#59c98a', '#ff5d78', '#4f8df0'].forEach((color, n) => rect(c, -9, y - 30 + n * 15, 18, 9, color, 0, INK, 3));
  },
  dash: (c) => poly(c, [-9, -4.5, 0, -4.5, 0, -11, 10, 0, 0, 11, 0, 4.5, -9, 4.5], '#ff7a1a', 2.4), // at you
  gift: (c) => { // from above
    rect(c, -8, -4, 16, 14, '#e657b8', 2.4);
    rect(c, -2, -4, 4, 14, '#ffe14d');
    disc(c, -4, -7, 3.4, null, 2.4);
    disc(c, 4, -7, 3.4, null, 2.4);
  },
  cross: (c) => { line(c, [-6, -8, 6, 8], INK, 4.4); line(c, [6, -8, -6, 8], INK, 4.4); },
  zero: (c) => disc(c, 0, 0, 5.5, null, 4.4, INK, 9)
};
/** One eye, in the middle of (0, 0). `i` is 0 for the left one. */
export function paintReel(c, p, i) {
  const w = REEL_W / 2;
  const h = REEL_H / 2;
  c.save();
  c.lineJoin = c.lineCap = 'round';
  c.beginPath();
  if (c.roundRect) c.roundRect(-w, -h, REEL_W, REEL_H, 7);
  else c.rect(-w, -h, REEL_W, REEL_H);
  c.fillStyle = '#ffffff';
  c.fill();
  c.save();
  c.clip();
  (SYMBOLS[p.reel] || SYMBOLS.look)(c, p.t, i);
  rect(c, -w, -h, REEL_W, 4, '#1a1c2e2e');
  rect(c, -w, h - 4, REEL_W, 4, '#1a1c2e1f');
  // A lid: it grows meaner with every act
  if (p.act > 0 && p.reel !== 'cross' && p.reel !== 'zero') {
    const low = 7 + p.act * 3.5;
    poly(c, [-w - 2, -h - 2, w + 2, -h - 2, w + 2, -h + (i ? 2 : low), -w - 2, -h + (i ? low : 2)], '#e0950f', 2.6);
  }
  c.restore();
  c.lineWidth = 3;
  c.strokeStyle = INK;
  c.beginPath();
  if (c.roundRect) c.roundRect(-w, -h, REEL_W, REEL_H, 7);
  else c.rect(-w, -h, REEL_W, REEL_H);
  c.stroke();
  c.restore();
}

const PIPS = [[0, 0], [-4, -4], [4, 4], [4, -4], [-4, 4]];
/** A die: the loaded kind shows a five on every side. */
export function paintDie(c, size = 20) {
  c.save();
  c.scale(size / 20, size / 20);
  rect(c, -10, -10, 20, 20, '#ffffff', 2.6, INK, 5);
  for (const [x, y] of PIPS) disc(c, x, y, 2, '#e53950');
  c.restore();
}
/** What falls out of it: three capsules, each with something in it. */
export function paintPrize(c, index, size = 17) {
  const color = ['#4fc4ef', '#8f63ff', '#ff5d78'][index] || '#ffc62e';
  c.save();
  c.scale(size / 17, size / 17);
  c.lineJoin = c.lineCap = 'round';
  disc(c, 0, 0, 19, '#f3fbffd9', 3);
  if (index === 1) paintDie(c, 15);
  else if (index === 2) { rect(c, -8, -8, 16, 13, '#59c98a', 2); rect(c, -1.8, -8, 3.6, 13, '#ffe14d'); }
  else poly(c, [0, -11, 3, -4, 11, -3, 5, 2, 7, 9, 0, 5, -7, 9, -5, 2, -11, -3, -3, -4], '#ffc62e', 2);
  c.beginPath();
  c.arc(0, 0, 19, 0.12, Math.PI - 0.12);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = INK;
  c.stroke();
  disc(c, -8, -10, 2.6, '#ffffff');
  c.restore();
}
