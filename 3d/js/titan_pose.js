// The Titan (stage 5): the blue screen that got up and walked. What he does right now, as
// the few numbers both editions draw him from (2d/cast2d.js, cast_rigs3d.js), and his face.
import { LAST_BREATH } from './boss_acts.js?v=2.5';
import { INK, disc, line, poly, rect } from './pen.js?v=1.1';

const out = { t: 0, walk: 0, raise: 0, slam: 0, crouch: 0, rise: 0, fall: 0, load: 0, act: 0, shout: 0, off: 0, dark: 0, dizzy: false, facing: 1, hurt: false, cold: false };
const unit = (v) => Math.max(0, Math.min(1, v || 0));

/** Reads a Titan. The same object comes back every time. */
export function titanPose(z) {
  const act = Math.min(3, Math.max(1, z._acts?.act || z.bossPhase || 1)) - 1;
  const k = z.getActionRenderPhase?.() || 0;
  const phase = z.actionPhase || 'idle';
  const smash = z.actionKind === 'titan_smash';
  const leap = z.actionKind === 'titan_leap';
  const left = z._acts?.last || 0; // the breath before he falls
  const dizzy = !left && (z._acts?.open > 0 || z.stunTimer > 0);
  const winding = phase === 'windup';
  const air = phase === 'leap' || z.isGrounded === false;
  out.t = z.animTimer || 0;
  out.walk = phase === 'idle' && !air && Math.abs(z.vx || 0) > 12 ? out.t * 7 : 0;
  out.raise = smash && winding ? k : 0;
  out.slam = smash && !winding ? k : 0;
  out.crouch = leap && winding ? k : leap && phase === 'recovery' ? k * 0.9 : 0;
  out.rise = air && (z.vy || 0) < 0 ? 1 : 0;
  out.fall = air && (z.vy || 0) >= 0 ? 1 : 0;
  out.load = winding ? k : phase === 'idle' ? 0 : 1;
  out.act = act;
  out.shout = dizzy || left ? 0 : Math.max(out.slam, out.fall, out.rise * 0.7, out.raise * 0.5);
  out.off = left ? unit((LAST_BREATH - left) * 1.6) : 0;
  out.dark = out.off && Math.sin(out.t * 11) + Math.sin(out.t * 17) > -0.5 ? 1 - unit(Math.sin(out.t * 5)) * 0.4 : 0; // the picture comes and goes
  out.dizzy = dizzy;
  out.facing = z.facing < 0 ? -1 : 1;
  out.hurt = Boolean(z.isHurt);
  out.cold = z.freezeTimer > 0;
  return out;
}

export const SCREEN_W = 62;
export const SCREEN_H = 46;
/** Changes only when the picture does, so 3D paints it no more often than needed. */
export const screenKey = (p) => [p.act, p.dizzy ? 1 : 0, Math.round(p.shout * 3), Math.round(p.load * 8), Math.round((p.dark || 0) * 5), p.cold ? 1 : 0].join(' ');

/** His face, in the middle of (0, 0). It also shows how far the next blow has loaded. */
export function paintScreen(c, p) {
  const w = SCREEN_W / 2;
  const h = SCREEN_H / 2;
  const white = '#f4f9ff';
  c.save();
  c.lineJoin = c.lineCap = 'round';
  if (p.dark > 0.55) { // going out: a line, then a dot
    rect(c, -w, -h, w * 2, h * 2, '#10121f');
    const wide = Math.max(0.05, (1 - p.dark) * 2.2);
    rect(c, -w * wide, -1.5, w * 2 * wide, 3, white);
    c.restore();
    return;
  }
  rect(c, -w, -h, w * 2, h * 2, p.cold ? '#9fdcf5' : ['#2b7de9', '#6a3fd0', '#e0324c'][p.act] || '#2b7de9');
  for (let y = -h + 5; y < h; y += 6) rect(c, -w, y, w * 2, 1.6, '#ffffff14');
  poly(c, [-w, -h, -w + 20, -h, -w, -h + 26], '#ffffff24');
  // Eyes: two cursors that wait, two that do not, or a crash
  const cross = p.act > 0 || p.shout > 0.2;
  for (const s of [-1, 1]) {
    const x = s * 12.5 + 2;
    if (p.dizzy) {
      line(c, [x - 5, -11, x + 5, -1], white, 3.6);
      line(c, [x + 5, -11, x - 5, -1], white, 3.6);
    } else if (cross) poly(c, [x - 5.5, -6 - s * 5.5, x + 5.5, -6 + s * 5.5, x + 5.5, 1, x - 5.5, 1], white);
    else rect(c, x - 3.4, -13, 6.8, 13.5, white);
  }
  // Mouth
  if (p.shout > 0.2) {
    const open = 4 + p.shout * 6;
    poly(c, [-10, 6, 14, 6, 11, 6 + open, -7, 6 + open], white);
    poly(c, [-6, 6, -2, 10, 2, 6], INK);
    poly(c, [4, 6, 8, 10, 12, 6], INK);
  } else {
    c.beginPath();
    c.arc(2, 15, 10, Math.PI * 1.14, Math.PI * 1.86);
    c.lineWidth = 3.8;
    c.strokeStyle = white;
    c.stroke();
  }
  // The bar at the bottom
  rect(c, -w + 7, h - 7.5, w * 2 - 14, 4, '#0000004d');
  if (p.load > 0) rect(c, -w + 7, h - 7.5, (w * 2 - 14) * p.load, 4, p.load >= 1 ? '#ffe14d' : white);
  // Cracks, one more with every act
  if (p.act > 0) line(c, [w, -h + 7, w - 10, -h + 12, w - 8, -h + 20, w - 19, -h + 25], INK, 1.7);
  if (p.act > 1) {
    line(c, [-w, h - 15, -w + 11, h - 19, -w + 9, h - 27, -w + 19, h - 33], INK, 1.7);
    line(c, [w - 8, -h + 20, w - 1, -h + 26], INK, 1.7);
  }
  if (p.dizzy) disc(c, w - 9, -h + 9, 2.6, '#ffe14d');
  c.restore();
}
