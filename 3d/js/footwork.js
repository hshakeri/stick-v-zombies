import { resolveSweptVerticalCollision } from './physics3d.js?v=11.3';

// Player footfalls in world units. The same contact drives both rigs, a soft
// sound and a single short-lived set of ink strokes, even on a busy screen.
const STEP = 74;
const HALF = Math.PI;
const PAPER = { note: 360, grit: 1650, color: '#ffd079' };
const ICE   = { note: 930, grit: 4100, color: '#abf5ff' };
const SAND  = { note: 145, grit: 790,  color: '#ffcd82' };
const STONE = { note: 225, grit: 1050, color: '#c7c8fc' };

export function floorSound(theme) {
  switch (theme) {
    case 'ice_caves': return ICE;
    case 'desert_pyramid': case 'pencil_village': case 'thyme_garden': return SAND;
    case 'hushabye_city': case 'drawing_vault': case 'lava_core': case 'back_cover': return STONE;
    default: return PAPER;
  }
}

// Most falls land in Player.applyPhysics. Only sound a second-pass contact if
// the player was still falling, e.g. after passing through a thin platform.
export function sweepPlayerLanding(p, surfaces, prevY, dt, wasGrounded, audio) {
  const speed = p.vy;
  const falling = !wasGrounded && !p.isGrounded && speed > 100 && !p.isDead;
  const slam = p.diveKick;
  if (resolveSweptVerticalCollision(p, surfaces, prevY, dt) && falling) {
    if (slam) audio.playPunch('heavy');
    else audio.playLand(speed);
  }
}

export function updateFootwork(p, dt, { dx, dz = 0, zInput = 0, wasGrounded, prevVy,
  flying, theme, audio, reduced }) {
  if (!(dt > 0)) return;
  const f = p.footwork ??= { phase: 0, life: 0, skidWait: 0 };
  f.life = reduced ? 0 : Math.max(0, f.life - dt);
  f.skidWait = Math.max(0, f.skidWait - dt);
  if (p.isDead || flying || p.isPaperGliding) {
    f.life = f.phase = 0;
    return;
  }

  // Ignore elevators, camera motion and pushing against a solid wall.
  const travel = Math.min(Math.hypot(dx, dz), Math.hypot(p.vx, p.vz || 0) * dt);
  const running = p.isGrounded && wasGrounded && p.pose === 'run' && !p.isHurt && travel > 24 * dt;
  const floor = floorSound(theme);
  let mark;
  if (!running) {
    f.phase = 0;
    if (!wasGrounded && p.isGrounded && prevVy > 340 && !p.isRolling) mark = 'land';
  } else if (p.vx * p.facing < -125 || (p.vz || 0) * zInput < -105) {
    // Braking with the old momentum. Hold the leading foot out until the turn.
    f.phase = HALF;
    if (!f.skidWait) {
      f.skidWait = 0.24;
      mark = 'turn';
      audio?.playSkid?.();
    }
  } else {
    const old = f.phase;
    const next = old + Math.min(travel / STEP, 0.5) * HALF;
    f.phase = next % (2 * HALF);
    if (Math.floor(next / HALF) !== Math.floor(old / HALF)) {
      mark = 'step';
      audio?.playFootstep?.(floor, f.phase < HALF, Math.min(1, travel / (dt * 300)));
    }
  }
  if (!mark || reduced) return;
  f.mark = mark;
  f.life = f.duration = mark === 'step' ? 0.13 : 0.21;
  f.x = p.x;
  f.y = p.y;
  f.z = p.z || 0;
  f.color = p.trailInk || floor.color;
  f.dir = Math.abs(dx) > Math.abs(dz) ? Math.sign(dx) * (mark === 'turn' ? 1 : -1) : (f.phase < HALF ? 1 : -1);
}

// Tapered scuffs, anchored where the foot touched. 3D uses the same projection
// as floating damage numbers, so there's no extra geometry or texture to free.
export function drawFootwork(ctx, p, scene = null) {
  const f = p?.footwork;
  if (!(f?.life > 0) || p.isDead) return;
  const pt = scene ? scene.projectWorldToOverlay(f.x, f.y, f.z) : f;
  if (pt.visible === false) return;
  const t = 1 - f.life / f.duration;
  const size = (scene ? pt.scale : 1) * (f.mark === 'step' ? 0.58 : 1);
  ctx.save();
  ctx.translate(pt.x, pt.y - 2);
  ctx.scale(size * f.dir, size);
  ctx.globalAlpha *= (1 - t * t) * 0.9;
  const sides = f.mark === 'land' ? 2 : 1;
  for (let side = 0; side < sides; side++) {
    const x = 6 + t * 17;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + 9, -1, x + 25, -10 - 4 * t);
    ctx.quadraticCurveTo(x + 11, 0, x, 0);
    ctx.fill();
    ctx.fillStyle = '#fff6da';
    ctx.beginPath();
    ctx.moveTo(x - 2, -3);
    ctx.lineTo(x + 10, -14 - 4 * t);
    ctx.lineTo(x + 7, -6);
    ctx.fill();
    if (f.mark !== 'step') ctx.fillRect(x + 17, -15 - 6 * t, 3, 3);
    ctx.scale(-1, 1);
  }
  ctx.restore();
}
