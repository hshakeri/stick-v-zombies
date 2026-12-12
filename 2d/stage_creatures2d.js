// The campaign map in both editions shares these drawings with the 2D fight.
// Coordinates use the enemy's feet as the origin, facing right.
import { creaturePose, stageCreatureInfo } from '../3d/js/stage_creatures.js?v=1.0';

const INK = '#171631';
const WHITE = '#fffef1';
const ICE = '#90ebff';

function paint(c, color, width = 2, stroke = INK) {
  c.fillStyle = color;
  c.fill();
  if (width) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke();
  }
}

function oval(c, color, x, y, rx, ry = rx, width = 2, tilt = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
  paint(c, color, width);
}

function trace(c, xy) {
  c.beginPath();
  c.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
}

function shape(c, color, points, width = 2) {
  trace(c, points);
  c.closePath();
  paint(c, color, width);
}

function line(c, color, width, points) {
  trace(c, points);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

function eye(c, p, x, y, size = 1) {
  if (p.hurt || p.stunned) {
    line(c, INK, 2, [x - 2, y - 2, x + 2, y + 2]);
    line(c, INK, 2, [x - 2, y + 2, x + 2, y - 2]);
  } else {
    oval(c, INK, x, y, 2.5 * size, 3.6 * size, 0);
    oval(c, p.charging ? '#ffec45' : WHITE, x + .7, y - 1.2, 1.15 * size, 1.15 * size, 0);
  }
}

function flipbook(c, p, body) {
  const fold = p.windup;
  const shimmy = Math.sin(p.cycle) * (1 + p.speed);
  c.translate(1, -14 + shimmy * .5);
  // The two previous frames lag the head, then concertina into one sheet.
  for (let i = 2; i > 0; i--) {
    c.save();
    c.translate(-i * (10 - fold * 7), -i * 1.7 + shimmy * i);
    c.rotate(i * (.21 + .08 * shimmy));
    shape(c, i === 2 ? '#5586ca' : '#29cbeb', [-8,-10, 13,-10, 15,9, -10,9]);
    line(c, '#e0fbff', 1.6, [-5,5, -5,-6, 4,-6]);
    c.restore();
  }
  c.rotate(-.1 + fold * .4);
  shape(c, body, [-12,-13, 11,-13, 19,-5, 19,10, -9,11]);
  shape(c, WHITE, [11,-13, 11,-5, 19,-5], 1.5);
  for (let i = -8; i <= 6; i += 7) line(c, INK, 2, [-13,i, -8,i]);
  oval(c, WHITE, 6, 1, 10.7, 7.8, 0);
  eye(c, p, 3, 0);
  eye(c, p, 12, 0, .85);
  line(c, INK, 1.5, [6,4, 8,5, 10,4]);
}

function tick(c, p, body) {
  const rattle = p.windup * Math.sin(p.time * 34);
  const step = p.speed * Math.sin(p.cycle) * 3;
  for (let i = 0; i < 3; i++) {
    const x = -13 + i * 12;
    const leg = [x,-13, x+5,-8, x+(i % 2 ? -step : step),-1];
    line(c, INK, 6, leg);
    line(c, body, 2.6, leg);
  }
  c.save();
  c.translate(-2, -21);
  c.rotate(-.24 + .08 * rattle);
  shape(c, '#788ba5', [-18,-16, 17,-16, 13,13, -14,13]);
  shape(c, '#c4dcdf', [-17,-12, -8,-12, -7,11, -13,11], 0);
  shape(c, '#2b4569', [-13,-10,2,-10,3,5,-11,6], 1.4);
  shape(c, body, [-9,-5, -6,-9, -3,-7, -6,-3], 0);
  shape(c, body, [-3,-6, -1,-2, -4,0, -6,-4], 0);
  shape(c, body, [-6,0, -6,3, -10,3, -10,0], 0);
  shape(c, '#d8efe8', [-20,-17, 18,-17, 18,-13, -20,-13], 1.6);
  c.save();
  c.translate(-18,-18);
  c.rotate(-.07 - .48 * p.windup + .14 * rattle);
  line(c, INK, 3, [14,-5, 14,-8, 23,-8, 23,-5]);
  shape(c, p.charging ? '#ffbf30' : '#acc6db', [-1,0, 2,-5, 34,-5, 39,0]);
  c.restore();
  c.restore();
  const lift = 4 * p.windup;
  c.translate(11 + rattle, -15 - lift);
  for (const s of [-1,1]) {
    line(c, INK, 2, [4*s,-6, 8*s,-15]);
    oval(c, p.charging ? '#ff5937' : '#ffaa45', 8*s, -15, 2.6, 2.6, 1.4);
  }
  oval(c, body, 0, 0, 14, 10);
  oval(c, '#304125', 2, 0, 10, 6, 0);
  for (const x of [-2,7]) {
    oval(c, p.charging ? '#ff7030' : WHITE, x, 0, 3.5, 4, 0);
    eye(c, p, x, 0, .7);
  }
}

function newt(c, p, body) {
  const stride = Math.sin(p.cycle) * p.speed * 3;
  const ember = p.charging ? '#ffe456' : '#ff7334';
  const tail = [-7,-10, -20,-8, -29,-13+stride, -31,-20+stride];
  line(c, INK, 9, tail);
  line(c, body, 5, tail);
  oval(c, ember, -31, -20 + stride, 3.8, 5, 1.5, -.24);
  for (let i = 0; i < 3; i++) {
    const x = -19 + 7 * i;
    const y = -23 - i * 3 - p.windup * 4;
    shape(c, ember, [x,-12, x-2,y, x+10,-13], 1.4);
    shape(c, '#ffdc5b', [x-1.3,y+1.5, x-.2,y+5.5, x+2,y+5], 0);
  }
  oval(c, body, -2, -11, 17, 8, 2, -.1);
  for (const s of [-1,1]) {
    const x = s * 10 + stride * s;
    line(c, INK, 6, [s*8,-10, x,-4, x+4,-3]);
    line(c, ember, 3, [x,-3, x+4,-2]);
  }
  oval(c, body, 11, -15, 16, 10);
  oval(c, '#ffc16c', 14, -11, 10, 3, 0);
  line(c, INK, 1.7, [7,-12, 12,-11, 23,-12]);
  for (const x of [6,19]) {
    oval(c, '#ffcd56', x, -20, 5.5, 6.5, 1.6);
    eye(c, p, x+1, -20);
  }
}

function moth(c, p, body) {
  const flap = .26 * Math.sin(p.cycle * 1.55);
  c.translate(0, -18 + Math.sin(p.time * 6) * 2);
  for (const s of [1,-1]) {
    c.save();
    c.scale(s * (s === 1 ? .85 : 1), 1);
    c.rotate(flap - .18 * p.windup);
    oval(c, '#7a55de', 15, 6, 12, 7, 2, -.44);
    oval(c, '#ffc37e', 19, 5, 2.5, 2.5, 0);
    shape(c, body, [4,-14, 9,-20, 19,-20, 22,-16, 33,-16, 30,-1, 10,5, 3,2]);
    shape(c, '#7142bf', [10,-10, 30,-10, 28,-2, 10,3], 0);
    line(c, '#ffdcfb', 1.8, [15,-7, 21,-2]);
    line(c, '#ffdcfb', 1.8, [21,-7, 15,-2]);
    c.restore();
    line(c, INK, 2.3, [2*s,-8, 6*s,-15, 10*s,-17]);
    oval(c, '#fba6ec', 10*s, -17, 2.5, 2.5, 1);
  }
  oval(c, '#622e94', -1, 6, 6.5, 10);
  line(c, '#d48cf9', 2.5, [-6,10, 3,10]);
  oval(c, '#8affe8', 2, -2, 11, 9);
  eye(c, p, 0, -2);
  eye(c, p, 8, -2, .85);
  oval(c, '#d073ee', 3.8, 2, 1.5, 1, 0);
}

function pup(c, p, body) {
  const lift = Math.sin(p.cycle) * 2 * p.speed;
  c.translate(0, -1);
  shape(c, '#52bcee', [-13,-9, -31,-17+lift, -26,-9+lift, -31,-6+lift, -20,-3, -10,-4]);
  line(c, WHITE, 1.3, [-27,-13+lift, -18,-7]);
  oval(c, body, -3, -10, 19, 9);
  oval(c, WHITE, -1, -7, 13, 5, 0);
  shape(c, '#56d7fa', [-1,-11, -16,-5, -10,-2, 2,-5], 1.7);
  oval(c, body, 10, -15, 14, 13);
  shape(c, '#71dff6', [0,-25, 4,-31, 12,-25, 6,-20], 1.5);
  shape(c, WHITE, [1,-25, 4,-29, 6,-26, 6,-22], 0);
  oval(c, WHITE, 13, -10, 10, 6, 0);
  eye(c, p, 7, -16);
  eye(c, p, 19, -16, .9);
  oval(c, '#ffaac7', 2, -12, 3, 1.5, 0);
  oval(c, INK, 14, -12, 2.7, 1.9, 0);
  line(c, INK, 1.4, [10,-8, 12,-8, 14,-10, 16,-8, 18,-8]);
  for (const x of [-1, 1]) {
    line(c, INK, 1.1, [13+x*7,-10, 13+x*14,-11]);
    line(c, INK, 1.1, [13+x*7,-8, 13+x*13,-6]);
  }
}

function bat(c, p, body) {
  const mint = '#62ffc5';
  const beat = Math.sin(p.cycle * 1.4);
  c.translate(0, -16 + beat * 1.6);
  for (const s of [-1,1]) {
    c.save();
    c.scale(s, 1);
    c.rotate(.36 * beat + .22 * p.windup);
    shape(c, '#6761cc', [5,1, 19,-8, 34,-7, 29,0, 28,8, 20,5, 16,11, 7,7]);
    line(c, body, 1.8, [9,1, 19,-3, 21,4]);
    c.restore();
    shape(c, body, [s*4,-6, s*13,-23, s*17,-5]);
    shape(c, '#e898f6', [s*9,-8, s*13,-18, s*14,-6], 0);
  }
  oval(c, body, 0, 6, 8, 9);
  for (let i = -1; i <= 1; i++) line(c, mint, 1.8, [i*3,11, i*3,8+i*beat]);
  line(c, INK, 6, [-15,-2, -13,-12, -6,-16, 7,-16, 14,-11, 16,-2]);
  line(c, mint, 3, [-15,-2, -13,-12, -6,-16, 7,-16, 14,-11, 16,-2]);
  oval(c, body, 1, -3, 16, 11);
  for (const s of [1,-1]) {
    const x = s * 15;
    oval(c, mint, x, -2, s === -1 ? 6.4 : 4, 8.6);
    oval(c, INK, x + 1, -2, s === -1 ? 4 : 2, 5.7, 0);
    oval(c, mint, x + 1, -2, s === -1 ? 2 : 1, 2.4, 0);
  }
  for (const x of [-1.5, 7]) {
    oval(c, p.charging ? '#ffe068' : WHITE, x, -4, 3.4, 4.3, 0);
    eye(c, p, x, -4, .7);
  }
  shape(c, WHITE, [0,1, 3,1, 2,4], 0);
  shape(c, WHITE, [5,1, 8,1, 6,4], 0);
}

const ART = {
  flipbook: [flipbook, '#70ecfc', 31],
  tick: [tick, '#bcfa53', 50],
  newt: [newt, '#494454', 31],
  moth: [moth, '#bb89fb', 42],
  pup: [pup, '#a3e2f6', 31],
  bat: [bat, '#453780', 40]
};

function draw(c, id, p, tint) {
  c.lineJoin = c.lineCap = 'round';
  const [drawPart, color] = ART[id];
  drawPart(c, p, tint || color);
}

// Replace only the stick body and its type accessory. Base Zombie.draw
// keeps the blast radius, stun marker, health bar and damage flash.
export function dressCreature2D(z, camera) {
  const pose = {};
  z.drawTypeSilhouette = () => {};
  z.renderer.draw = function drawResident(ctx) {
    ctx.save();
    ctx.translate(z.x, z.y);
    ctx.scale(z.facing * z.squashX, z.squashY);
    const tint = this.color === '#ffffff' ? WHITE : z.freezeTimer > 0 ? ICE : null;
    draw(ctx, z.stageCreature, creaturePose(z, camera.reducedMotion, pose), tint);
    ctx.restore();
  };
}

export function drawCreaturePortrait(ctx, stage) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const info = stageCreatureInfo(stage);
  if (!info) return false;
  const scale = Math.min(width / 76, height / 60);
  ctx.save();
  ctx.translate(width / 2, (height + ART[info.id][2] * scale) / 2);
  ctx.scale(scale, scale);
  draw(ctx, info.id, creaturePose({}, true));
  ctx.restore();
  return true;
}
