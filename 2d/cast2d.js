// Bosses of our own, in 2D: the Titan (5), Director Kaboom (15), the Giant Cat (16), the Lucky Orb (17), Foldwing (19),
// The Light Sleeper (21), Old Tock (22), The Long Error (26) and Nobody (25, secret). Each function draws
// one figure facing right, feet at (0, 0), from a small pose. What a boss does in the
// world around it (rings, beams, roots, afterimages) stays with its fight.
import { paintDie, paintReel } from '../3d/js/orb_pose.js?v=1.2';
import { paintScreen } from '../3d/js/titan_pose.js?v=1.2';

const INK = '#1a1c2e';
const PAPER = '#fff6dc';
const TAU = Math.PI * 2;

// --- The pen --------------------------------------------------------------------
let flash = false; // a hit turns every colour white for a moment; the ink stays
const K = (color) => (flash ? '#ffffff' : color);
const paths = new Map(); // one Path2D for each outline, made once
function path(d) {
  let p = paths.get(d);
  if (!p) paths.set(d, p = new Path2D(d));
  return p;
}
function fillLine(c, fill, line, ink = INK) {
  if (fill) {
    c.fillStyle = K(fill);
    c.fill();
  }
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = ink;
    c.stroke();
  }
}
/** A closed shape through x, y, x, y, ... */
function poly(c, pts, fill, line = 2.5) {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  fillLine(c, fill, line);
}
function disc(c, x, y, r, fill, line = 0, ry = r, turn = 0) {
  c.beginPath();
  c.ellipse(x, y, r, ry, turn, 0, TAU);
  fillLine(c, fill, line);
}
function rect(c, x, y, w, h, fill, line = 2.5) {
  c.fillStyle = K(fill);
  c.fillRect(x, y, w, h);
  if (!line) return;
  c.lineWidth = line;
  c.strokeStyle = INK;
  c.strokeRect(x, y, w, h);
}
function draw(c, d, fill, line = 3, ink = INK) {
  const p = path(d);
  if (fill) {
    c.fillStyle = K(fill);
    c.fill(p);
  }
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = ink;
    c.stroke(p);
  }
}
/** An outlined limb through its joints. */
function limb(c, pts, w, fill) {
  for (let pass = 0; pass < 2; pass++) {
    c.lineWidth = pass ? w : w + 5;
    c.strokeStyle = pass ? K(fill) : INK;
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.stroke();
  }
}
function line(c, color, w, ...pts) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.stroke();
}
/** Words stay readable when the figure faces left. */
function words(c, text, x, y, font, color, facing) {
  c.save();
  c.translate(x, y);
  c.scale(facing < 0 ? -1 : 1, 1);
  c.font = font;
  c.textAlign = 'center';
  c.fillStyle = color;
  c.fillText(text, 0, 0);
  c.restore();
}
function halo(c, x, y, r, color, a = 0.22) { // a glow without the cost of a blur
  c.save();
  c.fillStyle = color;
  c.globalAlpha *= a;
  c.beginPath();
  c.arc(x, y, r * 1.7, 0, TAU);
  c.fill();
  c.beginPath();
  c.arc(x, y, r * 1.25, 0, TAU);
  c.fill();
  c.restore();
}
function star(c, x, y, r, color, points = 8) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * TAU;
    const q = i % 2 ? r * 0.5 : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function begin(c, hurt) {
  if (!globalThis.Path2D) return false;
  flash = Boolean(hurt);
  c.save();
  c.lineCap = c.lineJoin = 'round';
  return true;
}
function end(c) {
  c.restore();
  flash = false;
}
const clamp01 = (v) => Math.max(0, Math.min(1, v || 0));

// --- 5. The Titan: a blue screen that got up and walked --------------------------------
const SKIN = '#5a9a4c';
const SKIN_DARK = '#40763a';
/** An arm of two bones from a to b, with the elbow out to one side. */
function arm(c, ax, ay, bx, by, bend, w, fill) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const out = bend * Math.max(0.15, 1 - len / 125);
  limb(c, [ax, ay, (ax + bx) / 2 - (dy / len) * out, (ay + by) / 2 + (dx / len) * out, bx, by], w, fill);
}
function fist(c, x, y, r, fill, turn = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.beginPath();
  if (c.roundRect) c.roundRect(-r, -r * 0.86, r * 2, r * 1.72, r * 0.55);
  else c.rect(-r, -r * 0.86, r * 2, r * 1.72);
  fillLine(c, fill, 3.4);
  for (const q of [-0.42, 0.02, 0.46]) line(c, INK, 2.2, r * q, r * 0.2, r * q, r * 0.78);
  line(c, 'rgba(255, 255, 255, 0.35)', 3, -r * 0.55, -r * 0.5, r * 0.3, -r * 0.52);
  c.restore();
}
const mixed = (a, b, k) => a + (b - a) * k;
/** raise, slam, crouch, rise, fall: 0 to 1 each; the rest is in 3d/js/titan_pose.js. */
export function drawTitan(c, p) {
  if (!begin(c, p.hurt)) return;
  const { t, walk, raise, slam, crouch, rise, fall } = p;
  const skin = p.cold ? '#8cc3d6' : SKIN;
  const dark = p.cold ? '#6aa3ba' : SKIN_DARK;
  const step = Math.sin(walk);
  const breath = Math.sin(t * 2.2) * 1.6;
  const shake = raise > 0.55 ? Math.sin(t * 50) * (raise - 0.55) * 5 : 0;
  const low = crouch * 22 + slam * 15 + (p.dizzy ? 9 : 0) + p.off * 16;
  const lean = slam * 0.3 - raise * 0.16 + crouch * 0.16 + (rise - fall) * 0.1 + (walk ? 0.07 : 0) + (p.dizzy ? Math.sin(t * 3) * 0.07 : 0);
  const bob = (walk ? Math.abs(step) * -5 : breath * 0.6) + low;
  // Where the hands want to be: on the knuckles, overhead, in the floor, or ahead of him in the air
  const to = (rest, up, down, air, drop) => {
    let [x, y] = rest;
    const wide = Math.sin(raise * Math.PI) * (x < 0 ? -34 : 26); // round his face, which shows how far he is
    x = mixed(x, up[0], raise); y = mixed(y, up[1], raise);
    x = mixed(x, down[0], slam); y = mixed(y, down[1], slam);
    x = mixed(x, air[0], rise); y = mixed(y, air[1], rise);
    return [mixed(x, drop[0], fall) + shake + wide, mixed(y, drop[1], fall)];
  };
  const far = to([54 - step * 15, -21 - Math.max(0, -step) * 11], [62, -208], [88, -19], [66, -150], [62, -14]);
  const near = to([-34 + step * 15, -19 - Math.max(0, step) * 11], [-36, -214], [62, -15], [-40, -138], [30, -8]);

  arm(c, 28, -104 + bob, far[0], far[1], 26, 17, dark);
  fist(c, far[0], far[1], 19, dark);
  // Legs, short and heavy
  const foot = (x, k) => [x + k * 15 + (rise || fall ? (x < 0 ? -9 : 9) : 0), -4 - Math.max(0, k) * (walk ? 7 : 0) - rise * 12];
  const [fx, fy] = foot(18, -step);
  const [nx, ny] = foot(-15, step);
  limb(c, [13, -48 + bob * 0.8, 20, -27 + bob * 0.4, fx, fy], 19, dark);
  disc(c, fx + 7, fy + 1, 14, dark, 3.2, 7.5);
  limb(c, [-10, -48 + bob * 0.8, -14, -27 + bob * 0.4, nx, ny], 20, skin);
  disc(c, nx + 7, ny + 1, 15, skin, 3.2, 8);

  c.save();
  c.translate(0, bob);
  c.translate(0, -50);
  c.rotate(lean);
  c.translate(0, 50);
  // The cable he tore out of the wall
  c.beginPath();
  c.moveTo(-2, -126);
  c.bezierCurveTo(-56, -140, -50 + step * 4, -92, -62 + Math.sin(t * 2) * 4, -56);
  c.lineWidth = 9;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = 4;
  c.strokeStyle = K('#e8ecf7');
  c.stroke();
  c.save();
  c.translate(-62 + Math.sin(t * 2) * 4, -56);
  c.rotate(0.35 + Math.sin(t * 2) * 0.1);
  rect(c, -3.6, 12, 2.6, 9, '#ffd23e', 1.8);
  rect(c, 2.4, 12, 2.6, 9, '#ffd23e', 1.8);
  rect(c, -8, -2, 17, 15, '#ffb37a', 2.8);
  c.restore();
  // Trunk: wide at the top, a pair of torn shorts at the bottom
  draw(c, 'M-27 -40C-36 -66 -52 -84 -46 -106C-40 -123 -18 -124 6 -123C30 -123 50 -118 50 -99C50 -80 36 -62 31 -40Z', skin);
  draw(c, 'M-20 -112C-8 -118 16 -118 32 -112', null, 3, 'rgba(255, 255, 255, 0.28)');
  draw(c, 'M-24 -74L-14 -66L-22 -60M-19 -70L-11 -74', null, 2.6, dark);
  disc(c, -25, -100, 7, dark, 0, 5, 0.4);
  draw(c, 'M-30 -52H34L33 -32L24 -38L16 -30L7 -38L-2 -30L-11 -38L-20 -30L-31 -35Z', '#39406b');
  rect(c, -31, -57, 66, 8, '#ffb02e', 2.6);
  // The head: his monitor, with the horns of the emblem
  c.save();
  const nod = p.dizzy ? Math.sin(t * 3.4) * 0.16 : Math.sin(t * 2.2) * 0.02 + raise * -0.1 + slam * 0.1;
  c.translate(25, -96 + breath * 0.4 - raise * 14); // hunched: his face has to stay under the HUD of a phone
  c.rotate(nod + p.off * 0.3);
  c.translate(0, -29);
  draw(c, 'M-31 -25C-46 -31 -50 -47 -43 -60C-38 -47 -28 -41 -17 -31Z', '#fff1cf');
  draw(c, 'M31 -25C46 -31 50 -47 43 -60C38 -47 28 -41 17 -31Z', '#fff1cf');
  c.beginPath();
  if (c.roundRect) c.roundRect(-39, -31, 78, 61, 9);
  else c.rect(-39, -31, 78, 61);
  fillLine(c, '#d9dded', 3.6);
  rect(c, -39 + 5, 24, 68, 3, '#aab1ca', 0);
  c.save();
  c.scale(p.facing < 0 ? -1 : 1, 1); // the crack and the bar stay where they are
  if (flash) rect(c, -31, -25, 62, 46, '#ffffff', 0);
  else paintScreen(c, p);
  c.restore();
  c.strokeStyle = INK;
  c.lineWidth = 3;
  c.strokeRect(-31, -25 + 2, 62, 46);
  disc(c, 32, 26, 2.2, p.act > 1 ? '#ff4d5e' : '#63dd8d', 0);
  c.restore();
  c.restore();

  // The hand with the first piece of the key
  arm(c, -22 - raise * 12, -104 + bob, near[0], near[1], raise || rise ? -22 : 24, 19, skin);
  c.save();
  c.translate(near[0], near[1]);
  c.rotate(raise * 0.3 - 0.2);
  halo(c, 14, -10, 11, '#ffe89a', 0.3);
  disc(c, 20, -15, 9.5, null, 7.5);
  c.lineWidth = 3.8;
  c.strokeStyle = K('#ffc83d');
  c.beginPath();
  c.arc(20, -15, 9.5, 0, TAU);
  c.stroke();
  c.restore();
  fist(c, near[0], near[1], 21, skin);
  end(c);
}

// --- 15. Director Kaboom: a bomb who directs ---------------------------------------
const FUSE = [-2, -126, -3, -138, 4, -146, 14, -150, 22, -156, 28, -166];
function slate(c, w, h) {
  rect(c, 0, -h, w, h, '#f4f6ff');
  c.fillStyle = INK;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.moveTo(i * 13 + 2, 0);
    c.lineTo(i * 13 + 8, 0);
    c.lineTo(Math.min(w, i * 13 + 15), -h);
    c.lineTo(i * 13 + 8, -h);
    c.fill();
  }
}
/** fuse: 0 (long) to 1 (gone); shout: how far the clapperboard is open. */
export function drawKaboom(c, { t = 0, walk = 0, fuse = 0, shout = 0, swell = 0, take = 1, facing = 1, hurt = false, cold = false } = {}) {
  if (!begin(c, hurt)) return;
  const body = cold ? '#a9dcf5' : '#4b3a6e';
  const dark = cold ? '#7fb6d6' : '#2b2140';
  const step = Math.sin(walk) * 7;
  limb(c, [-18, -18, -20 + step, -5], 10, dark);
  limb(c, [16, -18, 18 - step, -5], 10, dark);
  rect(c, -34 + step, -9, 26, 9, '#ff6b4a');
  rect(c, 7 - step, -9, 28, 9, '#ff6b4a');
  c.translate(0, -20);
  c.scale(1 + swell * 0.16, 1 + swell * 0.12);
  c.translate(0, 20);

  // The script, in the back hand
  limb(c, [-40, -62, -62, -48, -66, -66], 8, body);
  c.save();
  c.translate(-72, -82);
  c.rotate(-0.25 + Math.sin(t * 3) * 0.06);
  rect(c, -15, -18, 30, 38, PAPER);
  c.fillStyle = '#9aa3c6';
  for (let i = 0; i < 5; i++) c.fillRect(-10, -12 + i * 6, i === 4 ? 12 : 20, 2.4);
  c.fillStyle = '#e8452c';
  c.fillRect(-10, 0, 20, 2.8);
  c.restore();

  disc(c, 0, -62, 47, body, 3);
  disc(c, -15, -80, 20, 'rgba(255, 255, 255, 0.12)', 0, 13, -0.6);
  draw(c, 'M-41 -44Q0 -18 41 -44L43 -33Q0 -5 -43 -33Z', '#2bb3a3', 2.5);
  poly(c, [24, -26, 38, 2, 24, -2, 16, -20], '#2bb3a3');

  // Eyes that follow the scene, brows that disagree with it
  for (const x of [-8, 24]) {
    disc(c, x, -82, 11.5, '#ffffff', 2.5);
    disc(c, x + 4, -81, 4.8 - shout * 1.6, INK);
  }
  limb(c, [-21, -96 + shout * 3, 0, -91], 4, dark);
  limb(c, [37, -96 + shout * 3, 18, -91], 4, dark);

  // The clapperboard is his mouth
  c.save();
  c.translate(-22, -43);
  rect(c, 0, 0, 62, 22, '#23263a');
  slate(c, 62, 8);
  words(c, `TAKE ${take}`, 31, 15, "400 9.5px 'Bungee', Impact, sans-serif", '#ffffff', facing);
  c.translate(0, -9);
  c.rotate(-0.12 - shout * 0.42 - Math.max(0, Math.sin(t * 2.3)) * 0.05);
  slate(c, 62, 9);
  disc(c, 2, -3, 3, '#ffd23e', 1.5);
  c.restore();

  // The beret, and the fuse for a stalk. It burns down as the scene goes on.
  draw(c, 'M-36 -98Q-46 -126 -4 -128Q40 -126 36 -100Q0 -112 -36 -98Z', '#e8452c');
  const left = 1 - clamp01(fuse);
  const at = left * (FUSE.length / 2 - 1);
  const whole = Math.floor(at);
  const cord = FUSE.slice(0, whole * 2 + 2);
  if (whole * 2 + 3 < FUSE.length) {
    const k = at - whole;
    cord.push(FUSE[whole * 2] + (FUSE[whole * 2 + 2] - FUSE[whole * 2]) * k, FUSE[whole * 2 + 1] + (FUSE[whole * 2 + 3] - FUSE[whole * 2 + 1]) * k);
  }
  if (cord.length > 3) limb(c, cord, 3.5, '#c9a06a');
  const sx = cord[cord.length - 2];
  const sy = cord[cord.length - 1] - 2;
  const r = 12 + Math.sin(t * 31) * 2 + fuse * 7;
  halo(c, sx, sy, r, '#ff9d2e');
  star(c, sx, sy, r, '#ff6b2e');
  star(c, sx, sy, r * 0.66, '#ffb02e');
  star(c, sx, sy, r * 0.36, '#fff3c4');

  // The megaphone
  c.save();
  c.translate(42, -60);
  c.rotate(-shout * 0.4 + Math.sin(t * 2.1) * 0.04);
  limb(c, [0, 0, 18, 8, 24, -10], 8, body);
  c.translate(28, -16);
  c.rotate(-0.2);
  poly(c, [-8, -7, 30, -21, 30, 21, -8, 7], '#ffc24a');
  disc(c, 30, 0, 7, '#d98a2b', 2.5, 21);
  rect(c, -14, -7, 8, 14, '#23263a');
  if (shout > 0.3) for (let i = 1; i < 4; i++) line(c, 'rgba(255, 226, 140, 0.8)', 3, 40 + i * 9, -8 - i * 4, 43 + i * 9, 0, 40 + i * 9, 8 + i * 4);
  c.restore();
  disc(c, 66 - shout * 5, -70 - shout * 8, 7, '#ffffff', 2.5);
  end(c);
}

// --- 16. The Giant Cat ------------------------------------------------------------
const FUR = '#ef8a3a';
const FUR_FAR = '#cf6f2a';
const TABBY = '#c2602a';
const CREAM = '#fff0d7';
const BARREL = 'M-76 -42Q-88 -102 -28 -108Q34 -114 62 -84Q80 -58 66 -26Q40 -8 -18 -8Q-66 -8 -76 -42Z';
const SKULL = 'M-44 2Q-50 -34 -34 -46L-36 -74Q-34 -80 -28 -76L-10 -58Q6 -62 22 -58L40 -77Q46 -81 48 -74L48 -46Q60 -28 52 4Q46 32 6 34Q-36 32 -44 2Z';
/** A leg from its hip or shoulder to the paw. */
function catLeg(c, hx, hy, x, y, far, fur, sole) {
  limb(c, [hx, hy, (hx + x) / 2 + 2, Math.min((hy + y) / 2, y - 14), x, y - 14], far ? 17 : 20, fur);
  c.save();
  c.translate(x, y);
  draw(c, 'M-16 0Q-18 -17 2 -17Q21 -16 21 0Z', sole);
  if (!far) for (const q of [5, 12]) line(c, INK, 2, q, -8, q, -1);
  c.restore();
}
/**
 * awake 0 to 1: how far the lids are up; cross: the brows; coil: it crouches and wiggles;
 * raise and strike: the near paw; stretch: it flies at somebody; yell: the mouth; chonk: how far its fur stands up; dizzy: knocked silly;
 * mask: how far the sleep mask has come down.
 */
export function drawCat(c, { t = 0, walk = 0, awake = 0.35, cross = 0, coil = 0, raise = 0, strike = 0, stretch = 0, yell = 0, chonk = 0, mask = 0, dizzy = false, hurt = false, cold = false } = {}) {
  if (!begin(c, hurt)) return;
  const fur = cold ? '#a8dff5' : FUR;
  const stripe = cold ? '#6fb6d8' : TABBY;
  const wiggle = Math.sin(t * 24) * 3.4 * coil;
  const step = Math.sin(walk) * 13;
  const lift = (k) => -Math.max(0, Math.cos(walk + k)) * (walk ? 7 : 0);
  const sole = cold ? '#e2f6ff' : CREAM;
  const far = cold ? '#86c8e4' : FUR_FAR;
  const farSole = cold ? '#c3e6f4' : '#e6d2b2';
  const low = coil * 13;
  const long = stretch * 26;
  const air = stretch * -15; // it leaves the floor

  // The tail says what it thinks
  const swing = Math.sin(t * (2.2 + coil * 7 + cross * 2)) * (9 + coil * 7);
  const tip = [-98 - long - stretch * 34 + swing, -150 + stretch * 78 - coil * 8];
  c.save();
  for (let pass = 0; pass < 2; pass++) {
    c.lineWidth = pass ? 17 : 23;
    c.strokeStyle = pass ? K(fur) : INK;
    c.beginPath();
    c.moveTo(-58, -52 + low);
    c.bezierCurveTo(-112 - long, -48 + low, -122 - long + swing * 0.4, -104 + stretch * 40, tip[0], tip[1]);
    c.stroke();
  }
  c.lineWidth = 17;
  c.strokeStyle = K(stripe);
  c.beginPath();
  c.moveTo(tip[0] - 5, tip[1] + 12);
  c.lineTo(tip[0], tip[1]);
  c.stroke();
  c.restore();

  // The legs on the far side
  catLeg(c, -40 + wiggle, -40 + low + air, -30 - step - long * 2.4, lift(0) + air * 0.6, true, far, farSole);
  catLeg(c, 40, -46 + low + air, 52 + step + long * 2.3, lift(Math.PI) + air * 2, true, far, farSole);

  // The body: round, soft, striped
  c.save();
  c.translate(wiggle * 0.6, low * 0.45 + air - Math.abs(Math.sin(walk)) * 3 + Math.sin(t * 2.1) * 1.4);
  c.translate(0, -8);
  c.scale(1 + stretch * 0.16 + coil * 0.05 + chonk * 0.07, 1 - stretch * 0.12 - coil * 0.14 + chonk * 0.09 + Math.sin(t * 2.1) * 0.012);
  c.translate(0, 8);
  draw(c, BARREL, fur, 3.5);
  c.save();
  c.clip(path(BARREL));
  disc(c, 20, -4, 58, sole, 0, 24);
  for (const [x, w, h] of [[-62, 13, 62], [-36, 14, 54], [-9, 13, 44]]) {
    c.fillStyle = K(stripe);
    c.beginPath();
    c.moveTo(x, -124);
    c.quadraticCurveTo(x + w * 1.9, -92, x + w * 0.3, -116 + h);
    c.quadraticCurveTo(x - w * 0.5, -96, x - w, -124);
    c.fill();
  }
  disc(c, -34, -92, 30, 'rgba(255, 255, 255, 0.16)', 0, 9, -0.16);
  c.restore();
  draw(c, BARREL, null, 3.5);
  c.restore();
  // The near hind leg, and the haunch over it
  catLeg(c, -46 + wiggle - long * 0.6, -30 + low + air, -46 + step - long * 2.3, lift(Math.PI) + air * 0.6, false, fur, sole);
  c.save();
  c.translate(wiggle * 0.6 - chonk * 4, low * 0.45 + air);
  draw(c, 'M-70 -22Q-78 -66 -42 -68Q-8 -64 -14 -24Q-26 -12 -42 -13Q-62 -12 -70 -22Z', fur, 0);
  draw(c, 'M-72 -30Q-74 -66 -42 -68Q-8 -64 -14 -24', null, 3);
  draw(c, 'M-38 -58Q-32 -50 -34 -40M-54 -54Q-50 -46 -52 -37', null, 5, K(stripe));
  c.restore();

  // The head
  c.save();
  const nod = Math.sin(t * 2.1) * 0.02 + (awake < 0.5 && !coil && !raise ? Math.sin(t * 0.9) * 0.05 : 0);
  c.translate(50 + long * 0.8 - coil * 7 + chonk * 2, -98 + low * 1.15 + stretch * 4 - chonk * 4);
  c.rotate(nod - raise * 0.1 + strike * 0.12 - yell * 0.05);
  // Collar and bell, under the chin
  c.save();
  c.rotate(-nod);
  draw(c, 'M-36 22Q-4 50 38 24L36 36Q-4 62 -38 34Z', '#d93a4a');
  disc(c, 6, 50 + Math.sin(t * 7) * (walk ? 1.6 : 0.4), 8.5, '#ffd23e', 2.5);
  line(c, INK, 2, 6, 51, 6, 57);
  c.restore();
  draw(c, SKULL, fur, 3.5);
  draw(c, 'M-30 -52L-31 -67L-18 -56ZM30 -57L42 -68L42 -50Z', '#ffb3c0', 0);
  c.save();
  c.clip(path(SKULL));
  for (const x of [-46, 58]) for (const y of [-8, 6]) poly(c, [x, y - 4, x + (x < 0 ? 17 : -13), y, x, y + 4], stripe, 0);
  disc(c, 16, 24, 31, sole, 0, 19);
  c.restore();
  draw(c, SKULL, null, 3.5);

  // Eyes: the lids tell how much of the nap is left
  const open = dizzy ? 0.6 : Math.min(Math.max(0.12, awake), 1 - cross * 0.34);
  for (const [x, r] of [[-9, 13], [35, 12]]) {
    c.save();
    c.beginPath();
    c.ellipse(x, -13, r, 13, 0, 0, TAU);
    c.fillStyle = K(cross > 0.5 ? '#ffe35c' : '#fff3a8');
    c.fill();
    c.clip();
    if (dizzy) {
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.beginPath();
      for (let a = 0; a < 11; a += 0.5) c[a ? 'lineTo' : 'moveTo'](x + Math.cos(a + t * 5) * a * 0.85, -13 + Math.sin(a + t * 5) * a * 0.85);
      c.stroke();
    } else disc(c, x + 3, -12, cross > 0.5 ? 2.8 : 4.6, INK, 0, 10.5);
    disc(c, x + 5, -18, 2.4, '#ffffff');
    // The lid comes down from above, slanted when it is cross
    c.fillStyle = K(cold ? '#8fcbe8' : FUR_FAR);
    c.beginPath();
    const edge = -27 + (1 - open) * 25;
    const slant = cross * 9 * (x < 10 ? 1 : -1);
    c.moveTo(x - 20, -40);
    c.lineTo(x + 20, -40);
    c.lineTo(x + 20, edge + slant);
    c.lineTo(x - 20, edge - slant);
    c.fill();
    c.restore();
    c.beginPath();
    c.ellipse(x, -13, r, 13, 0, 0, TAU);
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.stroke();
    if (open < 0.95) line(c, INK, 3, x - r + 1, edge - slant * 0.7, x + r - 1, edge + slant * 0.7);
  }

  // Nose, mouth, whiskers
  draw(c, 'M8 6H24Q24 13 16 15Q8 13 8 6Z', '#ff8fa8', 2.5);
  if (yell > 0.05) {
    c.save();
    c.translate(16, 17);
    c.scale(1, 0.25 + yell * 0.75);
    draw(c, 'M-15 0Q0 5 15 0Q15 22 0 23Q-15 22 -15 0Z', '#7a1f36', 2.5);
    poly(c, [-11, 2, -5, 3, -8, 12], '#ffffff', 1.4);
    poly(c, [11, 2, 5, 3, 8, 12], '#ffffff', 1.4);
    disc(c, 0, 19, 6, '#ff8fa8', 0, 4);
    c.restore();
  } else draw(c, 'M16 15V19M16 19Q9 27 3 21M16 19Q23 27 29 21', null, 2.8);
  const twitch = Math.sin(t * 3.1) * 1.6;
  for (const k of [-1, 0, 1]) {
    line(c, INK, 1.8, 36, 12 + k * 4, 70, 9 + k * 10 + twitch);
    line(c, INK, 1.8, -5, 13 + k * 4, -36, 12 + k * 9 - twitch);
  }

  // Three stripes, and the sleep mask it has pushed up
  for (const x of [1, 12, 23]) line(c, K(stripe), 6, x, -36, x + 0.6, -27);
  c.save();
  c.translate(8 + mask * 5, -50 - cross * 3 + mask * 38);
  c.rotate(-0.12 + mask * 0.12);
  c.scale(1 + mask * 0.34, 1 + mask * 0.3);
  line(c, INK, 7, -43, 7, -24, 0);
  line(c, INK, 7, 27, 0, 42, 5);
  draw(c, 'M-30 -7Q-32 -15 -18 -16Q0 -18 18 -16Q32 -15 31 -5Q30 10 15 10Q5 10 1 3Q-3 10 -14 10Q-28 9 -30 -7Z', '#5f6fd6');
  draw(c, 'M-22 -3Q-14 5 -6 -3M8 -3Q16 5 24 -3', null, 2.6, '#dfe4ff');
  c.restore();
  c.restore();

  // The near paw: on the floor, raised, or already across
  const claws = Math.max(raise, strike);
  const x = 44 - step * (1 - raise) + long * 2.7 + raise * 54 + strike * 48;
  const y = lift(0) - raise * 92 + strike * 30 + air * 1.6;
  const hx = 38 + long * 0.7;
  const hy = -50 + low + air;
  limb(c, [hx, hy, (hx + x) / 2 + raise * 12, (hy + y) / 2 + raise * 12, x, y - (claws > 0.1 ? 8 : 14)], 21, fur);
  c.save();
  c.translate(x, y - 8);
  c.rotate(raise * -0.9 + strike * 1.1);
  if (claws > 0.1) for (const q of [-8, 1, 10]) poly(c, [q + 4, -5, q + 13 + claws * 7, -3 + q * 0.25, q + 4, 2], '#ffffff', 2);
  draw(c, 'M-18 8Q-20 -12 2 -12Q22 -11 22 8Z', sole);
  for (const q of [5, 13]) line(c, INK, 2, q, -1, q, 7);
  c.restore();
  end(c);
}

// --- 17. The Lucky Orb: a capsule toy that gambles --------------------------------------
const ORB = 50;
function glove(c, x, y, turn, hurt) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  for (const q of [-7, 0, 7]) { rect(c, q - 3.6, -17, 7.2, 13, '#ffffff', 2.6); }
  disc(c, 0, 0, 11.5, '#ffffff', 3);
  rect(c, -9, 7, 18, 6, hurt ? '#ffffff' : '#ff5d78', 2.6);
  c.restore();
}
function topHat(c, facing) {
  disc(c, 0, 0, 29, '#39305f', 3.2, 6.5);
  draw(c, 'M-18 -2C-16 -14 -17 -24 -20 -33C-8 -38 8 -38 20 -33C17 -24 16 -14 18 -2C8 3 -8 3 -18 -2Z', '#4a3f7a', 3.2);
  draw(c, 'M-17.6 -12C-7 -7 7 -7 17.6 -12L18 -3C8 2 -8 2 -18 -3Z', '#ff5d78', 2.4);
  c.save();
  c.translate(11, -14);
  c.rotate(0.3);
  rect(c, -7, -10, 14, 17, PAPER, 2.2);
  words(c, '?', 0, 3, '900 12px Inter, sans-serif', INK, facing);
  c.restore();
}
/** reel, spin, air, squash, open, hands, push: see 3d/js/orb_pose.js. */
export function drawOrb(c, p) {
  if (!begin(c, p.hurt)) return;
  const { t, spin, open, hands, push, squash } = p;
  const gold = p.cold ? '#a9dcec' : '#ffcb35';
  const deep = p.cold ? '#7db9d1' : ['#ef8f1c', '#e5542f', '#c8309a'][p.act] || '#ef8f1c';
  const rolling = p.reel === 'dash' && push === 0;
  const jitter = p.shake ? Math.sin(t * 46) * 3 : 0;
  const bob = rolling ? 0 : Math.sin(t * 3.2) * 2;
  const cy = -ORB - 3 + bob + squash * 9;
  const swing = (rest, up, down, back) => {
    const k = Math.max(0, hands);
    const d = Math.max(0, -hands);
    return [0, 1].map((i) => rest[i] + (up[i] - rest[i]) * k + (down[i] - rest[i]) * d + (back[i] - rest[i]) * push);
  };
  const far = swing([63, cy + 20 + Math.sin(t * 3 + 2) * 4], [58, cy - 62], [66, -10], [72, cy + 34]);
  const near = swing([-36, cy + 30 + Math.sin(t * 3) * 4], [-50, cy - 56], [-52, -10], [-74, cy + 2]);
  if (!rolling) glove(c, far[0], far[1], hands > 0.2 ? 0.25 : 2.5 - push, p.hurt);

  c.save();
  c.translate(jitter, cy);
  c.scale(1 + squash * 0.13, 1 - squash * 0.17);
  c.rotate(spin + (p.dizzy ? Math.sin(t * 3.4) * 0.2 : 0) + p.off * 0.5 - push * 0.16);
  // Inside: the dark, and what one could win
  disc(c, 0, 0, ORB - 2, '#431a58', 0);
  if (open > 0.16) {
    halo(c, 8, -8, 17, '#ffe89a', 0.4 * open);
    c.save();
    c.translate(-6, -4 - open * 15);
    c.rotate(t * 1.6);
    star(c, 0, 0, 11, K('#ffe14d'), 5);
    c.restore();
    c.save();
    c.translate(22, -2 - open * 13 + Math.sin(t * 7) * 2);
    c.rotate(0.3 + Math.sin(t * 4) * 0.2);
    paintDie(c, 17);
    c.restore();
  }
  // The lower half, with its teeth
  draw(c, 'M-50 0A50 50 0 0 0 50 0Z', deep, 3.6);
  draw(c, 'M-38 20A43 43 0 0 0 -8 42', null, 4, 'rgba(255, 255, 255, 0.35)');
  disc(c, 4, 25, 13, PAPER, 2.8);
  words(c, '?', 4, 32.5, "400 21px 'Bungee', Impact, sans-serif", INK, p.facing);
  if (open > 0.1) for (let x = -2; x < 46; x += 12) poly(c, [x, -3, x + 10, -3, x + 5, -11], '#ffffff', 2);
  rect(c, -52, -5, 104, 9, '#fff1bd', 3);
  // The upper half opens like a lid, with the hinge at the back
  c.save();
  c.translate(-46, -3);
  c.rotate(-open * 0.6);
  c.translate(46, 3);
  draw(c, 'M-50 0A50 50 0 0 1 50 0Z', gold, 3.6);
  draw(c, 'M-38 -17A42 42 0 0 1 -18 -37', null, 5, 'rgba(255, 255, 255, 0.75)');
  rect(c, -52, -6, 104, 8, '#fff1bd', 3);
  for (let i = 0; i < 2; i++) {
    c.save();
    c.translate(i ? 31 : 2, -23);
    c.rotate(i ? 0.1 : -0.02);
    c.scale(p.facing < 0 && p.reel !== 'look' && p.reel !== 'dash' ? -1 : 1, 1);
    paintReel(c, p, i);
    c.restore();
  }
  if (p.act > 0) draw(c, 'M-34 -33L-26 -24L-31 -18L-21 -9', null, 2.4);
  if (p.act > 1) { draw(c, 'M-44 -12L-35 -14L-31 -7', null, 2.4); c.save(); c.translate(-15, -38); c.rotate(-0.5); rect(c, -11, -4, 22, 8, '#ffd9b0', 2.2); c.restore(); }
  if (!rolling) { c.save(); c.translate(-9, -47); c.rotate(-0.2 + Math.sin(t * 3.2) * 0.03); topHat(c, p.facing); c.restore(); }
  c.restore();
  c.restore();

  if (rolling) { c.save(); c.translate(-10, cy - ORB - 15 - p.air * 12); c.rotate(-0.25 + Math.sin(t * 14) * 0.12); topHat(c, p.facing); c.restore(); } else { // it keeps its hat
    glove(c, near[0], near[1], hands > 0.2 ? -0.25 : -2.6 + push, p.hurt);
    if (hands <= 0.05 && push < 0.05 && !p.dizzy && !p.off) { // a loaded die, up and down
      const toss = Math.abs(Math.sin(t * 2.6));
      c.save();
      c.translate(near[0] - 3, near[1] - 21 - toss * 27);
      c.rotate(t * 5);
      paintDie(c, 17);
      c.restore();
    }
  }
  if (p.dizzy) for (let i = 0; i < 3; i++) star(c, Math.cos(t * 5 + i * 2.1) * 42, cy - ORB - 26 + Math.sin(t * 5 + i * 2.1) * 8, 7, '#ffe14d', 5);
  end(c);
}

// --- 19. Foldwing: a dragon folded from torn pages -----------------------------------
const LEAF = '#fff6dc';
const FOLD = '#efe0b8';
const SHADE = '#d8c493';
const VIOLET = '#8f63ff';
/** The body's middle is at (0, 0). flap: -1 to 1; breath: 0 to 1; rage: the edges start to burn violet. */
export function drawFoldwing(c, { t = 0, flap = 0, breath = 0, rage = false, hurt = false } = {}) {
  if (!begin(c, hurt)) return;
  c.translate(0, 56);
  const wingY = 0.62 + flap * 0.5;

  // The far wing
  c.save();
  c.translate(4, -72);
  c.scale(1, wingY * 0.94);
  poly(c, [-14, 2, -38, -78, 18, -46, 14, 0], SHADE);
  poly(c, [-14, 2, -38, -78, -6, -40], '#c6b07c');
  c.restore();

  // The tail, three folds long
  const wag = Math.sin(t * 5) * 7;
  poly(c, [-46, -48, -92, -30 + wag * 0.4, -66, -60], FOLD);
  poly(c, [-92, -30 + wag * 0.4, -124, -48 + wag, -84, -48], LEAF);
  poly(c, [-124, -48 + wag, -142, -34 + wag * 1.3, -136, -60 + wag * 1.3], VIOLET);

  // The body, creased into facets
  poly(c, [-58, -62, 0, -84, 44, -62, 30, -34, -20, -26], LEAF);
  poly(c, [-58, -62, -20, -26, 0, -52], SHADE);
  poly(c, [0, -52, 30, -34, -20, -26], FOLD);
  poly(c, [0, -84, 44, -62, 0, -52], FOLD);

  // Legs, folded under
  const kick = Math.sin(t * 4) * 3;
  poly(c, [-24, -30, -34 + kick, -4, -12 + kick, -9, -6, -30], FOLD);
  poly(c, [14, -34, 10 - kick, -6, 30 - kick, -9, 28, -38], LEAF);
  poly(c, [-34 + kick, -4, -42 + kick, 5, -22 + kick, 3, -12 + kick, -9], VIOLET);
  poly(c, [10 - kick, -6, 4 - kick, 5, 26 - kick, 3, 30 - kick, -9], VIOLET);

  // The near wing: a whole page, with somebody's unfinished drawing on it
  c.save();
  c.translate(-14, -76);
  c.scale(1, wingY);
  poly(c, [0, 0, -90, -64, -44, 0], FOLD);
  poly(c, [0, 0, -90, -64, -16, -82], LEAF, 0);
  c.save();
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(-90, -64);
  c.lineTo(-16, -82);
  c.closePath();
  c.clip();
  for (let i = 0; i < 10; i++) line(c, 'rgba(80, 120, 210, 0.5)', 1.4, -92, -86 + i * 9, 6, -46 + i * 9);
  c.restore();
  poly(c, [0, 0, -90, -64, -16, -82], null);
  poly(c, [0, 0, -16, -82, 38, -10], SHADE);
  poly(c, [-90, -64, -106, -52, -78, -44], VIOLET);
  line(c, '#ff6b7d', 1.6, -76, -60, -20, -74);
  line(c, '#ff8a22', 2.4, -35, -50, -32, -39, -38, -34);
  line(c, '#ff8a22', 2.4, -41, -43, -28, -47);
  c.beginPath();
  c.arc(-37, -54, 4, 0, TAU);
  c.stroke();
  c.restore();

  // Neck and head. The jaw is one more fold.
  const nod = Math.sin(t * 3.1) * 3 - breath * 4;
  c.save();
  c.translate(0, nod);
  poly(c, [30, -70 - nod, 44, -62 - nod, 82, -104, 62, -108], LEAF);
  poly(c, [30, -70 - nod, 62, -108, 50, -80], SHADE);
  c.save();
  c.translate(66, -100);
  c.rotate(breath * 0.42);
  poly(c, [0, 0, 62, -4, 30, 8, 4, 12], FOLD);
  c.restore();
  poly(c, [56, -108, 84, -128, 128, -106, 92, -100], LEAF);
  poly(c, [84, -128, 62, -150, 74, -118], SHADE);
  poly(c, [92, -124, 84, -150, 100, -120], VIOLET);
  halo(c, 91, -111, 7, '#ff5a5f', 0.3);
  poly(c, [84, -113, 99, -115, 92, -106], '#ff5a5f', 0);
  if (breath > 0.05) {
    const r = 6 + breath * 11 + Math.sin(t * 24) * 2;
    halo(c, 122, -92, r, VIOLET, 0.3);
    disc(c, 122, -92, r, VIOLET);
    disc(c, 124, -94, r * 0.5, '#d9c8ff');
  }
  c.restore();

  if (rage) { // the torn edges glow, and scraps come off
    for (let i = 0; i < 6; i++) {
      const k = (t * 0.7 + i / 6) % 1;
      c.save();
      c.globalAlpha *= Math.sin(k * Math.PI);
      c.translate(-70 + i * 26 - k * 40, -60 - (i % 3) * 22 + k * 70);
      c.rotate(k * 7 + i);
      rect(c, -4, -3, 8, 6, i % 2 ? VIOLET : LEAF, 1.2);
      c.restore();
    }
  }
  end(c);
}

// --- 21. The Light Sleeper --------------------------------------------------------------
const FELT = '#2f6f7d';
const FELT_DARK = '#24545f';
const BRASS = '#e6ad3f';
const PYJAMAS = 'M-46 -24Q-58 -98 -24 -112H26Q60 -98 48 -24Q0 -10 -46 -24Z';
const NIGHTCAP = 'M-28 -134Q-20 -172 22 -168Q58 -166 66 -128Q48 -148 32 -134Q4 -146 -28 -134Z';
function horn(c, x, y, dir, buzz) {
  c.save();
  c.translate(x, y);
  c.rotate(buzz * dir);
  c.scale(dir, 1);
  draw(c, 'M0 8Q22 10 30 -8L62 -34Q74 -6 56 22L34 12Q18 22 0 20Z', BRASS);
  disc(c, 60, -6, 9, '#8c5a1c', 3, 29, 0.24);
  disc(c, 60, -6, 4, '#5d3a10', 0, 18, 0.24);
  c.restore();
}
/** swing: how high the pillow is, -1 (down) to 1 (overhead); sonic: 0 to 1; ears: how hard it listens. */
export function drawSleeper(c, { t = 0, walk = 0, swing = 0, sonic = 0, ears = 0, awake = false, hurt = false } = {}) {
  if (!begin(c, hurt)) return;
  const step = Math.sin(walk) * 12;
  for (const side of [-1, 1]) {
    const x = side * 23 + step * side * -1;
    limb(c, [side * 21, -32, x, -12], 20, FELT_DARK);
    c.save();
    c.translate(x, 0);
    draw(c, 'M-19 0Q-21 -18 -1 -18Q19 -16 19 0Z', '#d1603f');
    disc(c, 11, -13, 5, PAPER, 2);
    c.restore();
  }
  c.translate(0, Math.abs(Math.sin(walk)) * -3 + Math.sin(t * 1.9) * 1.2);

  // The arm with the pillow. Yes, it hits you with the pillow.
  c.save();
  c.translate(-38, -86);
  c.rotate(swing > 0 ? swing * 2.5 : swing * 0.3);
  limb(c, [0, 0, -24, 20, -28, 44], 20, FELT_DARK);
  c.translate(-34, 54);
  c.rotate(-0.3 - Math.max(0, swing) * 0.5);
  draw(c, 'M-26 -18Q-34 -26 -24 -26Q0 -20 24 -26Q34 -26 28 -16Q22 0 28 16Q34 26 24 24Q0 18 -24 24Q-34 24 -28 16Q-22 0 -26 -18Z', '#f3f7ff');
  for (const x of [-10, 2, 14]) line(c, '#a9bfe6', 3, x, -20, x, 18);
  c.restore();

  const buzz = Math.sin(t * (ears ? 46 : 5)) * (0.03 + ears * 0.12) + sonic * 0.18;
  horn(c, -26, -112, -1, buzz);
  draw(c, PYJAMAS, FELT, 3.5);
  c.save();
  c.clip(path(PYJAMAS));
  c.fillStyle = 'rgba(160, 226, 232, 0.22)';
  for (let x = -52; x < 56; x += 17) c.fillRect(x, -116, 7, 110);
  c.restore();

  // A loudspeaker for a heart
  const beat = 0.5 + 0.5 * Math.sin(t * (sonic ? 26 : awake ? 12 : 5));
  const r = 17 + beat * 2.5 + sonic * 5;
  halo(c, 4, -60, r, '#4be3f2', 0.16 + sonic * 0.2);
  disc(c, 4, -60, 26, '#14252b', 3);
  disc(c, 4, -60, r, '#22bcd0');
  disc(c, 4, -60, r * 0.68, '#14404a');
  disc(c, 4, -60, r * 0.38, '#9af6ff');

  // The head: eyes shut, until somebody goes too far
  c.save();
  c.translate(2, -106);
  c.rotate(ears ? Math.sin(t * 14) * 0.06 - 0.12 : Math.sin(t * 1.4) * 0.04);
  c.translate(-2, 106);
  draw(c, 'M-26 -106Q-32 -146 2 -148Q36 -146 32 -106Q2 -94 -26 -106Z', FELT, 3.5);
  if (awake) {
    for (const x of [-8, 18]) {
      disc(c, x, -121, 7.5, '#ffffff', 2.5);
      disc(c, x + 2, -120, 2.6, INK);
    }
  } else {
    draw(c, 'M-16 -122Q-8 -114 0 -121M10 -121Q18 -114 26 -122', null, 3.5);
  }
  draw(c, 'M-20 -134L-2 -129M30 -134L12 -129', null, 4);
  if (sonic || awake) disc(c, 6, -107, 7 + sonic * 3, '#16323a', 2.5, 4 + sonic * 5);
  else draw(c, 'M-4 -108Q6 -114 16 -108', null, 3.5);
  horn(c, 26, -112, 1, buzz);
  draw(c, NIGHTCAP, '#6c7fe0');
  c.save();
  c.clip(path(NIGHTCAP));
  for (const x of [-14, 8, 30, 52]) line(c, '#a9b6ff', 6, x, -178, x - 14, -120);
  c.restore();
  disc(c, 68, -122 + Math.sin(t * 4) * 3, 9, PAPER, 3);
  draw(c, 'M-32 -136Q2 -150 36 -136L34 -127Q2 -140 -30 -127Z', PAPER);
  c.restore();

  // The other fist
  c.save();
  c.translate(44, -86);
  c.rotate(-Math.max(0, swing) * 2.2 + Math.sin(walk) * 0.16);
  limb(c, [0, 0, 26, 16, 22, 46], 22, FELT);
  disc(c, 22, 52, 17, FELT, 3.5);
  draw(c, 'M14 46V60M22 44V62M30 46V60', null, 2.4);
  c.restore();
  if (!awake && !sonic && !swing) {
    c.fillStyle = '#cfe3ff';
    c.textAlign = 'left';
    for (let i = 0; i < 2; i++) {
      const k = (t * 0.4 + i * 0.5) % 1;
      c.save();
      c.globalAlpha *= Math.sin(k * Math.PI);
      c.font = `900 ${Math.round(14 + k * 14)}px 'Bungee', Impact, sans-serif`;
      c.fillText('z', -60 - k * 34, -142 - k * 32);
      c.restore();
    }
  }
  end(c);
}

// --- 22. Old Tock: a clock that only moves when you look away --------------------------------
const WOOD = '#9a6844';
const WOOD_DARK = '#6f4630';
const ROOT = '#dccfb2';
const LEAFLET = '#9cbf6a';
/** still: somebody is looking, so nothing at all moves. slash, plunge: 0 to 1; heat: the heart burns. */
export function drawTock(c, { t = 0, walk = 0, still = false, slash = 0, plunge = 0, heat = 0, late = false, hurt = false } = {}) {
  if (!begin(c, hurt)) return;
  const time = still ? 0 : t;
  const step = still ? 0 : Math.sin(walk) * 9;
  for (const [a, b, d, w, lead] of [[-14, -30, -46, 9, 1], [-4, -10, -20, 7, -1], [14, 30, 44, 9, -1], [6, 12, 20, 7, 1]]) limb(c, [a, -22, b + step * lead * 0.5, -11, d + step * lead, 0], w, ROOT);
  c.save();
  c.translate(0, -20);
  c.rotate(still ? -0.03 : Math.sin(walk) * 0.05 + slash * 0.14);
  c.translate(0, 20);

  // The far arm
  c.save();
  c.translate(-26, -92);
  c.rotate(still ? 0.06 : Math.sin(time * 3) * 0.08 + plunge * -1.6 + slash * 0.6);
  limb(c, [0, 0, -26, -12, -40, 12], 9, ROOT);
  for (const [x, y] of [[-52, 22], [-40, 30], [-30, 26]]) limb(c, [-40, 12, x, y], 4, ROOT);
  c.restore();

  poly(c, [-26, -20, -30, -104, 30, -104, 26, -20], WOOD, 3.5);
  poly(c, [-34, -28, 34, -28, 38, -14, -38, -14], WOOD_DARK, 3);
  poly(c, [-17, -36, -17, -94, 17, -94, 17, -36], '#2b1a14', 3);
  for (const x of [-23, 23]) line(c, WOOD_DARK, 1.6, x, -34, x * 1.08, -96);

  // Its heart is the pendulum
  c.save();
  c.translate(0, -94);
  c.rotate(still ? 0.22 : Math.sin(time * (late ? 11 : 5)) * 0.3);
  line(c, '#ffc24a', 3, 0, 0, 0, 36);
  c.translate(0, 38);
  const beat = 1 + heat * 0.3 + (still ? 0 : Math.sin(time * 10) * 0.06);
  c.scale(beat, beat);
  if (!still) halo(c, 0, 0, 13, '#ff8a2b', 0.2 + heat * 0.2);
  draw(c, 'M0 12C-18 0 -12 -14 0 -5C12 -14 18 0 0 12Z', still ? '#a8694a' : '#ff7a2b', 0);
  disc(c, -3, -2, 3, '#ffd66b');
  c.restore();

  // Branches for antlers
  const sway = still ? 0 : Math.sin(time * 1.6) * 2;
  limb(c, [-20, -140, -34, -164, -52 + sway, -170], 6, ROOT);
  limb(c, [-34, -164, -30 + sway, -182], 4.5, ROOT);
  limb(c, [20, -140, 36, -162, 54 + sway, -164], 6, ROOT);
  limb(c, [36, -162, 34 + sway, -182], 4.5, ROOT);
  for (const [x, y, r] of [[-54, -172, 0.4], [-29, -184, -0.5], [57, -166, 0.7], [33, -186, 0.3], [-20, -156, -0.9]]) disc(c, x + sway, y, 8, still ? '#a9b09a' : LEAFLET, 2.2, 4.6, r);

  poly(c, [-36, -100, -36, -134, -18, -154, 18, -154, 36, -134, 36, -100], WOOD_DARK, 3.5);
  disc(c, 0, -126, 27, still ? '#e2dccb' : '#fff3d6', 3.5);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    line(c, INK, i % 3 ? 1.8 : 3.4, Math.cos(a) * 20, -126 + Math.sin(a) * 20, Math.cos(a) * 24, -126 + Math.sin(a) * 24);
  }
  // The hands are its brow. When time runs out they stop caring about the time.
  if (late && !still) {
    line(c, INK, 5, 1, -128, 1 + Math.cos(time * 9) * 18, -128 + Math.sin(time * 9) * 18);
    line(c, INK, 5, 1, -128, 1 + Math.cos(time * 2) * 13, -128 + Math.sin(time * 2) * 13);
  } else {
    line(c, INK, 5, 1, -128, -16, -138);
    line(c, INK, 5, 1, -128, 19, -139);
  }
  for (const x of [-9, 11]) {
    if (!still) halo(c, x, -126, 5, '#ff7a2b', 0.3);
    disc(c, x, -126, 4.6, still ? '#7a5a4a' : '#ff6b1f');
  }
  draw(c, slash || plunge ? 'M-12 -112L-6 -118L0 -111L6 -118L12 -112L6 -106L0 -109L-6 -106Z' : 'M-10 -113L-5 -117L0 -112L5 -117L10 -113', slash || plunge ? '#2b1a14' : null, 3);

  // The near arm
  c.save();
  c.translate(28, -90);
  c.rotate(still ? -0.1 : Math.sin(time * 3 + 1) * 0.07 - slash * 1.1 + plunge * 1.5);
  limb(c, [0, 0, 28, 12, 46, -6], 10, ROOT);
  for (const [x, y] of [[60, -14], [54, -24], [42, -24], [62, 0]]) limb(c, [46, -6, x, y], 4.5, ROOT);
  disc(c, 18, 0, 7, still ? '#a9b09a' : LEAFLET, 2.2, 4, -0.5);
  c.restore();
  c.restore();
  end(c);
}

// --- 26. The Long Error: a frozen window that kept leaving copies ------------------------------
const MAGENTA = '#d23bd8';
const LIMB = '#7a55c9';
function windowBox(c, x, y, w, h, alpha = 1, body = '#ece8f6', bar = MAGENTA) {
  c.save();
  c.globalAlpha *= alpha;
  rect(c, x, y, w, h, body);
  rect(c, x, y, w, 9, bar, 2);
  c.fillStyle = '#ffffff';
  c.fillRect(x + w - 9, y + 2, 6, 5);
  c.restore();
}
function cursor(c, x, y, turn, size = 0.72) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(size, size);
  poly(c, [0, 0, 0, 26, 6, 20, 11, 31, 16, 29, 11, 18, 19, 18], '#ffffff', 2.4);
  c.restore();
}
/** A piece of the screen, about to be thrown. */
export function drawScreenChunk(c, x, y, size, turn = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(size / 34, size / 34);
  rect(c, -17, -17, 34, 34, '#3d5490');
  c.fillStyle = '#ffc24a';
  c.fillRect(-13, -13, 12, 9);
  c.fillStyle = '#7ef0b8';
  c.fillRect(2, -2, 11, 13);
  c.fillStyle = '#ff5d8f';
  c.fillRect(-13, 1, 9, 9);
  c.restore();
}
/** jaw: 0 to 1; reach: the arms, -1 (up) to 1 (through); lift: chunks go overhead; chunks: how many it still holds. */
export function drawLongError(c, { t = 0, walk = 0, jaw = 0, glitch = 0.3, reach = 0, lift = false, chunks = 3, facing = 1, hurt = false } = {}) {
  if (!begin(c, hurt)) return;
  const tick = Math.floor(t * 11) / 11;
  const off = 4 + glitch * 8;
  if (!hurt) { // printed twice, never in the same place
    c.save();
    c.globalAlpha *= 0.42;
    c.fillStyle = '#22e3f0';
    c.fillRect(-15 - off, -132, 30, 104);
    c.fillRect(-28 - off, -178, 56, 44);
    c.fillStyle = '#ff3bbd';
    c.fillRect(-15 + off, -132, 30, 104);
    c.fillRect(-28 + off, -178, 56, 44);
    c.restore();
  }
  const step = Math.sin(walk) * 13;
  limb(c, [-7, -40, -18 + step * 0.4, -20, -16 + step, 0], 7, LIMB);
  limb(c, [8, -40, 20 - step * 0.4, -20, 18 - step, 0], 7, LIMB);

  // Copies it left behind
  for (let i = 5; i >= 0; i--) windowBox(c, -46 - i * 13, -78 - i * 11 + Math.sin(tick * 5 + i) * 2, 36, 26, 0.24 + (5 - i) * 0.08, '#cfc6ea', '#8b5bd6');

  c.save();
  c.translate(-18, -122);
  c.rotate(reach * -1.5 + Math.sin(tick * 4) * 0.05);
  limb(c, [0, 0, -28, 10, -40, 50, -34, 78], 6, LIMB);
  cursor(c, -44, 76, 0.5);
  cursor(c, -34, 80, 0.1);
  cursor(c, -24, 76, -0.3);
  c.restore();

  for (let i = 0; i < 7; i++) windowBox(c, -19 + Math.sin(i * 1.3 + tick * 3) * (3 + glitch * 6), -50 - i * 13, 38, 25);

  c.save();
  c.translate(18, -122);
  c.rotate(reach * 1.3 - (lift ? 0.5 : 0) + Math.cos(tick * 4) * 0.05);
  limb(c, [0, 0, 32, -10, 52, 18, 66, 4], 6, LIMB);
  cursor(c, 66, -2, -2.2);
  cursor(c, 74, 8, -1.7);
  cursor(c, 72, 20, -1.2);
  c.restore();

  // The error itself. Opened wide, there is nothing behind it.
  c.save();
  c.translate(0, -136);
  c.rotate(Math.sin(tick * 9) * 0.05 * (0.4 + glitch));
  c.translate(0, 136);
  const gape = clamp01(jaw) * 18;
  if (gape > 2) {
    rect(c, -29, -152, 58, 14 + gape, MAGENTA);
    c.fillStyle = '#ffffff';
    c.fillRect(-22, -150, 44, 8 + gape * 0.8);
  }
  windowBox(c, -31, -186 - gape * 0.5, 62, 38, 1, '#1d1233');
  words(c, 'Error', -14, -179 - gape * 0.5, "bold 7.5px 'Trebuchet MS', sans-serif", '#ffffff', facing);
  for (const x of [-20, 7]) {
    halo(c, x + 7, -164 - gape * 0.5, 8, '#ff5df0', 0.2);
    c.fillStyle = K('#ff8df5');
    c.fillRect(x, -168 - gape * 0.5, 14, 8);
  }
  rect(c, -31, -148 + gape * 0.8, 62, 14, '#1d1233');
  c.lineJoin = 'miter';
  c.strokeStyle = '#ffffff';
  c.lineWidth = 3;
  c.beginPath();
  for (let i = 0; i <= 8; i++) c.lineTo(-22 + i * 5.5, (i % 2 ? -151 : -143) + gape * 0.8);
  c.stroke();
  c.lineJoin = 'round';
  c.restore();

  for (let i = 0; i < chunks; i++) {
    const a = t * (lift ? 5.6 : 2.1) + (i * TAU) / 3;
    drawScreenChunk(c, Math.cos(a) * (lift ? 58 : 66), (lift ? -210 : -104) + Math.sin(a) * (lift ? 10 : 22), 20, a);
  }
  words(c, (9999990 + (Math.floor(t * 9) % 10)).toLocaleString('en-US'), -78, -168, 'bold 11px monospace', '#c9b8ff', facing);
  end(c);
}

// --- Secret, 25. Nobody: a coat, a hat and two lights --------------------------------------------
const COAT = '#26346b';
const COAT_DARK = '#1a2450';
const LINING = '#8fb4ff';
/** cast: 0 to 1, the hand with the lightning; loud: it stopped pretending. */
export function drawNobody(c, { t = 0, cast = 0, sweep = 0, loud = false, hurt = false } = {}) {
  if (!begin(c, hurt)) return;
  c.scale(1.12, 1.12);
  const float = Math.sin(t * 2.6) * 2.5;
  c.translate(0, float - 3);
  // Where feet would be, the coat goes to pieces
  for (let i = 0; i < 9; i++) {
    const k = (t * 0.8 + i * 0.37) % 1;
    c.fillStyle = K(COAT);
    c.save();
    c.globalAlpha *= 1 - k;
    c.fillRect(-28 + i * 6.6, -8 + k * 13, 6 - k * 3, 6 - k * 3);
    c.restore();
  }
  const flutter = Math.sin(t * 5) * 0.04;
  c.save();
  c.transform(1, 0, flutter + sweep * 0.35, 1, 0, 0);
  draw(c, 'M-16 -58Q-34 -30 -34 -12L-26 -16L-20 -6L-12 -14L-4 -5L4 -14L12 -6L20 -15L30 -8Q32 -34 16 -58Z', COAT);
  draw(c, 'M-2 -58L-10 -14L-4 -6L4 -14L8 -40Z', LINING, 2);
  draw(c, 'M10 -46V-20M-16 -44Q-22 -28 -22 -18', null, 3, COAT_DARK);
  c.restore();
  draw(c, 'M-15 -58L-20 -70L-4 -62L2 -54L8 -62L22 -70L16 -56Z', COAT_DARK);
  disc(c, 1, -62, 10, '#0c1026', 2, 5);

  // A sleeve, a gap, a glove
  draw(c, 'M-15 -56Q-36 -46 -38 -30L-28 -28Q-24 -40 -12 -46Z', COAT);
  disc(c, -36, -20 + Math.sin(t * 3.4) * 2, 6.5, '#f4f6ff', 2.6);
  c.save();
  c.translate(14, -52);
  c.rotate(-cast * 0.5 + sweep * 1.4);
  draw(c, 'M1 -4Q20 -2 32 -14L38 -5Q26 10 0 8Z', COAT);
  disc(c, 44, -17 + Math.sin(t * 3.4 + 1) * 2, 6.5, '#f4f6ff', 2.6);
  if (cast > 0.05) {
    halo(c, 56, -40, 14, '#9fd0ff', 0.2 * cast);
    draw(c, 'M48 -26L58 -40L54 -42L66 -58', null, 2 + cast * 2.4, '#eaf5ff');
  }
  c.restore();

  // Two lights under a hat that touches nothing
  const lift = Math.sin(t * 2.6 + 0.8) * 1.4;
  const r = loud ? 5.6 : 4.4;
  for (const x of [-5, 9]) {
    halo(c, x, -76 + lift, r + 2, '#dff0ff', loud ? 0.4 : 0.26);
    disc(c, x, -76 + lift, r, '#ffffff');
  }
  c.translate(0, lift * 1.6);
  draw(c, 'M-26 -86Q2 -96 32 -86Q34 -81 28 -81Q2 -90 -22 -81Q-28 -81 -26 -86Z', COAT_DARK);
  draw(c, 'M-14 -89Q-12 -108 2 -106Q18 -108 20 -89Q2 -95 -14 -89Z', COAT);
  draw(c, 'M-14 -91Q2 -98 20 -91', null, 3.4, LINING);
  end(c);
}
