// One contact, painted in the plane of the screen. The 2D camera already
// transforms the context. The 3D overlay needs the projected point and scale.
export const STRIKE_LIFETIME = 0.34;
const INK = '#171329';
const PAPER = '#fffbe4';
const above = {};
const ANGLE = Object.freeze({
  combo_1: -0.15, combo_2: 0.22, combo_3: -0.43, combo_4: 0.79,
  combo_5: -0.1, uppercut: -1.08, air_flurry: 0.3, slide: 0.08
});

function paint(ctx, color) {
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.stroke();
  ctx.fill();
}

// The broad end catches up with the tip, shortening each fleck as it flies.
function fleck(ctx, angle, length, width, color, travel) {
  const x = 7 + travel * length;
  const tip = 7 + length * (0.76 + travel * 0.54);
  width *= 1 - travel * 0.6;
  ctx.save();
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x + (tip - x) * 0.31, -width);
  ctx.lineTo(tip, 0);
  ctx.lineTo(x + (tip - x) * 0.48, width * 0.58);
  paint(ctx, color);
  ctx.restore();
}

export function drawStrikeArt(ctx, impact, scene = null) {
  if (!impact) return;
  const { age, strong, air, id, facing } = impact;
  const t = age / (strong ? STRIKE_LIFETIME : STRIKE_LIFETIME / 2);
  if (!(t >= 0 && t < 1)) return;
  const pt = scene ? scene.projectWorldToOverlay(impact.x, impact.y, impact.z) : impact;
  if (pt.visible === false) return;

  // The usual label scale is capped to keep type readable. Paint follows
  // the body instead, measured with a short vertical in the same depth lane.
  let scale = scene ? pt.scale : 1;
  if (scene?.camera3D) {
    scene.projectWorldToOverlay(impact.x, impact.y - 32, impact.z, above);
    scale = Math.max(0.6, Math.min(3.5, (pt.y - above.y) / 32));
  }
  const size = scale * (strong ? 1 : 0.72);
  const color = air ? '#52ecff' : '#ffb524';
  const travel = t * (2 - t);
  ctx.save();
  ctx.translate(pt.x, pt.y);
  ctx.scale(facing < 0 ? -size : size, size);
  ctx.rotate(air ? 0.93 : ANGLE[id] ?? 0);
  ctx.globalAlpha *= 1 - t * t;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = INK;

  if (air) ctx.scale(1, -1);
  fleck(ctx, -0.68, 22, 2.9, color, travel);
  fleck(ctx, 0.14, 31, 2.8, PAPER, travel);
  if (strong) {
    fleck(ctx, -1.23, 28, 1.8, PAPER, travel);
    fleck(ctx, -0.99, 44, 2.2, color, travel);
    // A spinning kick leaves two tapering contours. The tip cuts forward
    // as the tail peels away, keeping the middle of the hit clear.
    ctx.rotate(-0.7 * travel);
    ctx.translate(20 * travel, 13 * travel);
    ctx.scale(1 - 0.55 * travel, 1 - 0.32 * travel);
    ctx.beginPath();
    ctx.moveTo(-47, -8);
    ctx.bezierCurveTo(-38, 24, 7, 27, 22, -8);
    ctx.bezierCurveTo(3, 13, -33, 15, -47, -8);
    paint(ctx, color);
    ctx.beginPath();
    ctx.moveTo(-35, 13);
    ctx.quadraticCurveTo(-7, 37, 16, 7);
    ctx.quadraticCurveTo(-7, 28, -35, 13);
    paint(ctx, PAPER);
  } else {
    fleck(ctx, 0.82, 15, 1.8, color, travel);
    fleck(ctx, Math.PI + 0.15, 24, 1.6, PAPER, travel);
  }
  ctx.restore();
}
