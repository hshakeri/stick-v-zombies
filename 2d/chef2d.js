// Chef Scorch in 2D: the burning cook, what he throws, and the cook he turns back into.
// The fight itself is in 3d/js/chef_scorch.js, the 3D model in 3d/js/chef_rig3d.js.
import { chefState } from '../3d/js/chef_scorch.js?v=2.8';

const INK = '#1a1c2e';
const CLOTH = '#f4efe2';
const CHAR = '#4a342b';
const SCARF = '#2bb3a3';
const SKIN = '#e3a573';
const IRON = '#2e3347';
const FLAME = Object.freeze(['#e8452c', '#ff8a2b', '#ffd84d']);
const SPOTS = Object.freeze([[-16, -14, 9, 7], [8, -17, 11, 6], [-17, 4, 8, 11], [13, 8, 8, 8], [-4, 14, 12, 5]]);

function box(ctx, x, y, w, h, fill, line = 2) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  if (!line) return;
  ctx.lineWidth = line;
  ctx.strokeStyle = INK;
  ctx.strokeRect(x, y, w, h);
}
function disc(ctx, x, y, r, fill, line = 0) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (!line) return;
  ctx.lineWidth = line;
  ctx.strokeStyle = INK;
  ctx.stroke();
}
/** A flame standing at (x, y): three tongues inside one another, each with a sway of its own. */
function flame(ctx, x, y, size, t, seed = 0) {
  for (let i = 0; i < 3; i++) {
    const k = 1 - i * 0.3;
    const h = size * k * (1 + Math.sin(t * 13 + seed * 2.1 + i) * 0.14);
    const w = size * 0.42 * k;
    const sway = Math.sin(t * 9 + seed * 1.7) * size * 0.16;
    ctx.fillStyle = FLAME[i];
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x - w * 1.1, y - h * 0.55, x + sway, y - h);
    ctx.quadraticCurveTo(x + w * 1.1, y - h * 0.5, x + w, y);
    ctx.closePath();
    ctx.fill();
  }
}

/** A cook's hat on a head whose top is at y. `burnt` leaves the edges brown and the top alight. */
function hat(ctx, y, burnt, white, t = 0, heat = 1) {
  if (burnt) {
    flame(ctx, -10, y - 34, 22 * heat, t, 1);
    flame(ctx, 14, y - 32, 18 * heat, t, 4);
    flame(ctx, 3, y - 40, 27 * heat, t, 2);
  }
  disc(ctx, -13, y - 24, 13, white, 2);
  disc(ctx, 17, y - 23, 12, white, 2);
  disc(ctx, 2, y - 29, 16, white, 2);
  ctx.fillStyle = white;
  ctx.fillRect(-19, y - 26, 40, 16);
  if (burnt) {
    // A hole burnt through the side, embers around it
    ctx.beginPath();
    ctx.ellipse(8, y - 24, 9, 7, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = '#ff8a2b';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(8, y - 24, 6.5, 4.8, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = CHAR;
    ctx.fill();
    flame(ctx, 8, y - 22, 17 * heat, t, 5);
  }
  box(ctx, -22, y - 13, 45, 14, white);
  if (burnt) {
    ctx.fillStyle = CHAR;
    ctx.fillRect(-21, y - 12, 8, 5);
    ctx.fillRect(12, y - 5, 10, 5);
  }
}

function mitt(ctx, color, burnt) {
  box(ctx, -11, 40, 22, 6, CLOTH);
  ctx.beginPath();
  ctx.moveTo(-10, 46);
  ctx.lineTo(10, 46);
  ctx.lineTo(11, 58);
  ctx.quadraticCurveTo(9, 68, 0, 68);
  ctx.quadraticCurveTo(-10, 68, -11, 58);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  box(ctx, 9, 48, 7, 10, color);
  if (burnt) {
    ctx.fillStyle = CHAR;
    ctx.fillRect(-8, 60, 15, 6);
  }
}

export function drawCleaver2D(ctx) {
  box(ctx, -4, 2, 8, 26, '#8a5a33');
  ctx.fillStyle = '#e8c27a';
  ctx.fillRect(-2, 8, 4, 4);
  ctx.fillRect(-2, 18, 4, 4);
  box(ctx, -10, -28, 32, 31, '#dfe6f0');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(16, -27, 5, 29);
  ctx.fillStyle = '#9aa6ba';
  ctx.fillRect(-9, -27, 6, 29);
  disc(ctx, 2, -20, 4, IRON);
}

function meatball(ctx, crowded) {
  if (!crowded) {
    ctx.shadowColor = '#ff8a2b';
    ctx.shadowBlur = 12;
  }
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    disc(ctx, Math.cos(a) * 12, Math.sin(a) * 12, 9, FLAME[i % 2]);
  }
  ctx.shadowBlur = 0;
  disc(ctx, 0, 0, 14, '#7a4128', 2);
  ctx.fillStyle = '#9c5a38';
  ctx.fillRect(-8, -7, 7, 5);
  ctx.fillRect(2, 2, 7, 5);
  ctx.fillStyle = '#e8452c'; // sauce
  ctx.fillRect(-3, -12, 9, 5);
  ctx.fillStyle = FLAME[2];
  ctx.fillRect(4, -7, 4, 4);
}

/** The boss. */
export function drawChefScorch2D(ctx, chef, crowded = false) {
  if (chef.isDead) return;
  const t = chef.animTimer || 0;
  const coil = Math.max(0, Math.min(1, chef.coilCharge || 0));
  const jaw = Math.max(0.1, Math.min(1, chef.jawOpen || 0.14));
  const grounded = chef.isGrounded !== false;
  const moving = grounded && Math.abs(chef.vx) > 16;
  const sp = Number.isFinite(chef.stridePhase) ? chef.stridePhase : t * 7.5;
  const stride = moving ? Math.sin(sp) * 14 : 0;
  const bob = moving ? Math.abs(Math.cos(sp)) * 4 : Math.sin(t * 3.5) * 1.5;
  const heat = chef.phase === 2 ? 1.45 : 1;
  const flash = chef.isHurt;
  const cloth = flash ? '#ffffff' : CLOTH;
  const skin = flash ? '#ffffff' : SKIN;
  const iron = flash ? '#ffffff' : IRON;

  ctx.save();
  ctx.translate(chef.x, chef.y);
  ctx.scale((chef.facing >= 0 ? 1 : -1) * (1 + coil * 0.2), 1 - coil * 0.18);
  ctx.lineJoin = 'round';
  // Sausages, trailing out of the pot
  const wag = Math.sin(t * (chef.phase === 2 ? 7.5 : 4.2)) * 5;
  for (let i = 3; i >= 0; i--) {
    ctx.save();
    ctx.translate(-50 - i * 9, -58 + i * 13 + wag * i * 0.35 - bob);
    ctx.rotate(0.9 + i * 0.16 + wag * 0.02);
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = flash ? '#ffffff' : (i % 2 ? '#b8482f' : '#d1603f');
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }

  // The big pot on his back, still on fire
  if (chef.phase === 2 && !crowded) { // the glow is the fire's alone: on the cook it would blur his shape
    ctx.shadowColor = '#ff8a2b';
    ctx.shadowBlur = 18;
  }
  for (let i = 0; i < 3; i++) flame(ctx, -47 + i * 13, -101 - bob, (20 + (i % 2) * 9) * heat, t, i * 3);
  disc(ctx, -34, -74 - bob, 30, iron, 2.5);
  ctx.shadowBlur = 0;
  ctx.fillStyle = flash ? '#ffffff' : '#4a5270';
  ctx.fillRect(-52, -84 - bob, 6, 20);
  box(ctx, -65, -105 - bob, 58, 9, flash ? '#ffffff' : '#4a5270');
  box(ctx, -70, -94 - bob, 8, 14, iron);

  // Back arm
  ctx.save();
  ctx.translate(-14, -88 - bob);
  ctx.rotate(grounded ? 0.25 - stride * 0.04 : -2.1);
  box(ctx, -10, 0, 20, 24, cloth);
  box(ctx, -8, 22, 16, 19, skin);
  mitt(ctx, flash ? '#ffffff' : '#1f8a7e', true);
  ctx.restore();

  // Checked trousers and clogs
  for (let i = 0; i < 2; i++) {
    const x = i ? 2 - stride : -18 + stride;
    const lift = grounded ? 0 : (i ? -4 : -10);
    box(ctx, x, -42 + lift, 18, 30, flash ? '#ffffff' : '#e4e1d6');
    ctx.fillStyle = flash ? '#dbeafe' : '#4b5170';
    for (let k = 0; k < 6; k++) ctx.fillRect(x + (k % 2 ? 9 : 1), -41 + lift + k * 5, 8, 5);
    box(ctx, x - 1, -13 + lift, 25, 13, flash ? '#e2e8f0' : '#23263a');
  }

  // Jacket: two rows of buttons, a burnt hem, a neckerchief
  box(ctx, -23, -94 - bob, 46, 55, cloth);
  ctx.fillStyle = flash ? '#ffffff' : CHAR;
  ctx.beginPath();
  ctx.moveTo(-22, -40 - bob);
  for (let i = 0; i < 6; i++) {
    ctx.lineTo(-22 + i * 8 + 4, -50 - (i % 2) * 5 - bob);
    ctx.lineTo(-22 + i * 8 + 8 - (i === 5 ? 4 : 0), -42 - bob);
  }
  ctx.lineTo(22, -40 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(10, -76 - bob, 9, 11);
  for (let i = 0; i < 6; i++) disc(ctx, i % 2 ? 9 : -5, -80 + (i >> 1) * 11 - bob, 3, '#ff6b4a');
  ctx.fillStyle = flash ? '#ffffff' : SCARF;
  ctx.beginPath();
  ctx.moveTo(-20, -97 - bob);
  ctx.lineTo(24, -97 - bob);
  ctx.lineTo(8, -80 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Head: soot, glowing eyes, eyebrows on fire, gritted teeth
  ctx.save();
  ctx.translate(2, -118 - bob);
  box(ctx, -21, -20, 42, 41, skin);
  if (!flash) {
    ctx.fillStyle = 'rgba(74, 52, 43, 0.72)';
    for (let i = 0; i < SPOTS.length; i++) ctx.fillRect(SPOTS[i][0], SPOTS[i][1], SPOTS[i][2], SPOTS[i][3]);
  }
  for (let i = 0; i < 2; i++) {
    const x = i ? 14 : 0;
    disc(ctx, x, -5, 6, '#2b1410');
    disc(ctx, x + 1, -5, 4.4, '#ffb02e');
    disc(ctx, x + 2, -5, 2, '#fff3c4');
    flame(ctx, x, -9, 12 * heat, t, 7 + i);
  }
  disc(ctx, 20, 3, 5.5, skin, 2);
  const open = 7 + jaw * 9;
  box(ctx, -2, 8, 20, open, '#2b1410', 1.5);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) ctx.fillRect(i * 4.6 - 0.6, 9, 3.6, 3.4);
  if (chef.mouthFireCharge > 0.08) {
    const r = 6 + chef.mouthFireCharge * 11;
    disc(ctx, 17, 12 + open * 0.3, r, FLAME[1]);
    disc(ctx, 17, 12 + open * 0.3, r * 0.55, FLAME[2]);
  }
  hat(ctx, -19, true, cloth, t, heat);
  ctx.restore();

  // Front arm, with a cleaver in the mitt before he throws
  ctx.save();
  ctx.translate(10, -88 - bob);
  ctx.rotate(!grounded ? -2.2 : chef.holdingCleaver ? -2.35
    : chef.state === 'cleaver_attack' ? -2 + chef.getActionRenderPhase() * 2.8
      : chef.state === 'fire_attack' || chef.state === 'phase_shift' ? -1.1 : stride * 0.04 - 0.18);
  if (chef.holdingCleaver) {
    ctx.save();
    ctx.translate(4, 74);
    ctx.rotate(Math.PI);
    drawCleaver2D(ctx);
    ctx.restore();
  }
  box(ctx, -11, 0, 22, 24, cloth);
  box(ctx, -9, 22, 18, 19, skin);
  if (!flash) {
    ctx.fillStyle = 'rgba(74, 52, 43, 0.72)';
    ctx.fillRect(-7, 26, 8, 8);
  }
  mitt(ctx, flash ? '#ffffff' : SCARF, true);
  ctx.restore();

  ctx.restore();
}

/** Cleavers in the air, meatballs on the floor. */
export function drawChefShots2D(ctx, crowded = false) {
  const list = chefState.projectiles;
  if (!list || list.length === 0) return;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (!p || p.isDead) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.kind === 'chef_cleaver') {
      ctx.rotate(p.angle || 0);
      drawCleaver2D(ctx);
    } else {
      const squash = p.squashTimer > 0 ? (p.squashTimer / 0.14) * 0.28 : 0;
      ctx.scale(1 + squash, 1 - squash);
      ctx.rotate(p.angle || 0);
      meatball(ctx, crowded);
    }
    ctx.restore();
  }
}

/** The cook, put out: he hops, waves his ladle and offers soup. */
export function drawCuredChefs2D(ctx, crowded = false) {
  const list = chefState.curedChefs;
  if (!list || list.length === 0) return;
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (!m || m.isDead) continue;
    const p = Math.max(0, Math.min(1, m.transformProgress ?? 1));
    const scale = 1 - p * 0.16;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, m.alpha ?? 1));
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(m.x, (m.groundY || m.y) - 2, 26 * scale, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (p < 1) { // the steam of a fire going out
      ctx.save();
      ctx.globalAlpha *= (1 - p) * 0.8;
      for (let k = 0; k < 5; k++) disc(ctx, m.x + (k - 2) * 22, m.y - 54 - p * 60 - (k % 2) * 18, 18 + p * 22, '#eef4ff');
      ctx.restore();
    }
    ctx.translate(m.x, m.y);
    ctx.scale((m.facing >= 0 ? 1 : -1) * scale, scale);
    ctx.lineJoin = 'round';
    if (!crowded) {
      ctx.shadowColor = '#ffd84d';
      ctx.shadowBlur = 10;
    }
    for (let s = 0; s < 5; s++) {
      const a = (m.age || 0) * 3.1 + (s * Math.PI * 2) / 5;
      ctx.fillStyle = s % 2 ? '#ffffff' : '#ffd84d';
      ctx.fillRect(Math.cos(a) * (38 + (1 - p) * 24) - 3, -65 - ((m.age * 38 + s * 18) % 66), 6, 6);
    }
    ctx.shadowBlur = 0;

    for (let k = 0; k < 2; k++) {
      const x = k ? 2 : -15;
      box(ctx, x, -34, 14, 24, '#e4e1d6');
      ctx.fillStyle = '#4b5170';
      for (let c = 0; c < 4; c++) ctx.fillRect(x + (c % 2 ? 7 : 1), -33 + c * 5, 6, 5);
      box(ctx, x - 1, -11, 19, 11, '#23263a');
    }
    // Resting arm
    box(ctx, -26, -70, 10, 22, '#ffffff');
    box(ctx, -28, -50, 13, 13, SCARF);
    // A clean jacket
    box(ctx, -18, -75, 36, 44, '#ffffff');
    for (let b = 0; b < 6; b++) disc(ctx, b % 2 ? 7 : -4, -61 + (b >> 1) * 9, 2.4, '#ff6b4a');
    ctx.fillStyle = SCARF;
    ctx.beginPath();
    ctx.moveTo(-15, -77);
    ctx.lineTo(18, -77);
    ctx.lineTo(6, -64);
    ctx.closePath();
    ctx.fill();
    // The arm that waves the ladle
    ctx.save();
    ctx.translate(15, -68);
    ctx.rotate(-2.45 + Math.sin(m.wavePhase || 0) * 0.42);
    box(ctx, -3, 30, 5, 34, '#b9c3d6', 1.5);
    disc(ctx, 0, 68, 9, '#dfe6f0', 2);
    disc(ctx, 0, 66, 5, '#ff9d4d');
    box(ctx, -5, 0, 10, 24, '#ffffff');
    box(ctx, -7, 22, 14, 14, SCARF);
    ctx.restore();
    // A kind, slightly pink face
    ctx.save();
    ctx.translate(1, -93);
    box(ctx, -16, -16, 32, 32, '#f3bd92');
    for (let e = 0; e < 2; e++) disc(ctx, e ? 11 : 1, -4, 2.8, INK);
    disc(ctx, 16, 2, 4, '#f3bd92', 1.5);
    disc(ctx, -5, 5, 4, 'rgba(255, 110, 110, 0.5)');
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(6, 5, 6, 0.15, Math.PI - 0.35);
    ctx.stroke();
    ctx.scale(0.8, 0.8);
    hat(ctx, -18, false, '#ffffff');
    ctx.restore();
    ctx.restore();
  }
}
