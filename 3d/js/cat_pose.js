// How the Giant Cat (stage 16) holds itself, read from what it is doing. The 2D drawing
// (2d/cast2d.js) and the 3D model (cast_rigs3d.js) share it, so both tell the same story:
// half asleep at first, puffed up in the second act, wide awake and cross in the last,
// and once it is beaten it pulls the sleep mask down and goes back to bed.
import { LAST_BREATH } from './boss_acts.js?v=2.6';

const AWAKE = [0.38, 0.8, 1];
const CROSS = [0, 0.55, 1];
const out = {
  t: 0, walk: 0, awake: 0, cross: 0, chonk: 0, coil: 0, raise: 0, strike: 0, stretch: 0, yell: 0, mask: 0, facing: 1,
  dizzy: false, hurt: false, cold: false
};

/** The pose of this cat. The same object every time: use it before you ask again. */
export function catPose(z) {
  const act = Math.min(3, Math.max(1, z._acts?.act || z.bossPhase || 1)) - 1;
  const k = z.getActionRenderPhase?.() || 0;
  const busy = z.actionPhase && z.actionPhase !== 'idle';
  const windup = z.actionPhase === 'windup';
  const dash = z.actionPhase === 'dash';
  const swipe = busy && z.actionKind === 'cat_swipe';
  const pounce = busy && z.actionKind === 'cat_pounce';
  const left = z._acts?.last || 0; // the breath before it gives up
  const dizzy = !left && (z._acts?.open > 0 || z.stunTimer > 0);
  out.t = z.animTimer || 0;
  out.walk = !busy && Math.abs(z.vx) > 12 && z.isGrounded !== false ? out.t * 9 : 0;
  out.awake = left ? 0.1 : dizzy ? 0.5 : Math.min(1, AWAKE[act] + (busy ? 0.3 : 0));
  out.cross = dizzy || left ? 0 : CROSS[act];
  out.chonk = act && !left ? 1 : 0;
  out.mask = left ? Math.min(1, Math.max(0, (LAST_BREATH - left) * 2.2)) : 0;
  out.coil = pounce ? (windup ? k : 0) : swipe ? 0 : z.coilCharge || 0;
  out.raise = swipe ? (windup ? k : k * 0.4) : 0;
  out.strike = swipe && !windup ? k : 0;
  out.stretch = dash ? 1 : pounce && !windup ? k * 0.4 : 0;
  out.yell = dash ? 1 : swipe ? (windup ? k * 0.4 : k) : pounce ? k * 0.3 : 0;
  out.dizzy = dizzy;
  out.facing = z.facing < 0 ? -1 : 1;
  out.hurt = Boolean(z.isHurt);
  out.cold = z.freezeTimer > 0;
  return out;
}
