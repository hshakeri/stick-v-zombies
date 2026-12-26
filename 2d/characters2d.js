// ============================================================================
// What each character wears in 2D, matching their portrait in the speech
// bubbles: Red's headband, Blue's hat and flask, Yellow's goggles, Green's
// headphones, Purple's scarf, the King's crown and cape, Orange's spare pencil.
//
// dress() hangs the gear on a stick figure renderer. The renderer calls
// gear(ctx, bones, state, front) twice, behind the body and in front of it,
// in the figure's own space, so everything follows the pose.
// ============================================================================
import { StickFigureRenderer } from '../js/entities/stickman.js?v=10.7';
import { habitAt, isDrawingFinished, isSpeaking, mouthOf } from '../3d/js/character_acts.js?v=1.1';

const INK = '#10131c';
const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;

function shape(ctx, fill, stroke, width = 1.6) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}
function poly(ctx, points, fill, stroke, width) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  shape(ctx, fill, stroke, width);
}
function dot(ctx, x, y, rx, fill, stroke, width, ry = rx) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  shape(ctx, fill, stroke, width);
}
// A band of cloth: the same line twice, ink under colour.
function band(ctx, points, color, width) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  ctx.quadraticCurveTo(points[2], points[3], points[4], points[5]);
  shape(ctx, null, INK, width + 2.6);
  shape(ctx, null, color, width);
}
// Cloth that hangs at rest and streams behind a runner.
function tail(ctx, x, y, length, wind, wave, color, width) {
  const drop = length * (1 - wind) * 0.85;
  band(ctx, [x, y, x - length * 0.5, y + drop * 0.3 - wave, x - length * (0.45 + 0.55 * wind), y + drop + wave], color, width);
}

function crown(ctx, y, glitch = 0) {
  poly(ctx, [-13 + glitch, y, -15, y - 13, -7, y - 6, 0, y - 16, 7, y - 6, 15, y - 13, 13 + glitch, y], '#ffd23e', INK, 1.8);
  ctx.beginPath();
  ctx.moveTo(-12, y - 3);
  ctx.lineTo(12, y - 3);
  shape(ctx, null, '#fff2a8', 1.6);
  dot(ctx, 0, y - 6, 2.4, '#e53950', INK, 0.8);
  dot(ctx, -8.5, y - 4.5, 1.5, '#4fc3ff');
  dot(ctx, 8.5, y - 4.5, 1.5, '#4fc3ff');
}

function pencil(ctx, gold, t) {
  ctx.save();
  ctx.translate(-8.5, -11.5);
  ctx.rotate(-0.42);
  poly(ctx, [-11, -2.6, 8, -2.6, 13, 0, 8, 2.6, -11, 2.6], gold ? '#ffd700' : '#ffc24a', INK, 1.5);
  ctx.fillStyle = '#ff9fb0';
  ctx.fillRect(-11, -2, 4, 4);
  ctx.fillStyle = INK;
  ctx.fillRect(10.4, -0.9, 2.2, 1.8);
  if (gold) {
    const glint = Math.sin(t * 2.2) ** 8;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-4 + glint * 6, -1.8, 4, 1.4);
    if (glint > 0.2) poly(ctx, [4, -8 * glint, 5.4, -3, 9, -2, 5.4, -1, 4, 4 * glint, 2.6, -1, -1, -2, 2.6, -3], '#fffbe0');
  }
  ctx.restore();
}

function flask(ctx, x, y, t) {
  poly(ctx, [x - 1.8, y - 8, x + 1.8, y - 8, x + 1.8, y - 4, x + 5, y + 1, x + 3.4, y + 4.6, x - 3.4, y + 4.6, x - 5, y + 1, x - 1.8, y - 4], '#d9f6ff', INK, 1.3);
  poly(ctx, [x - 4.2, y + 0.4, x + 4.2, y + 0.4, x + 2.8, y + 3.6, x - 2.8, y + 3.6], '#ff5fc4');
  dot(ctx, x + Math.sin(t * 3) * 1.6, y - 1 - ((t * 5) % 4), 0.9, '#ffd2f0');
}

// Drawn around the head, in a space that leans with it. The head is a circle of radius 14.
const ON_HEAD = {
  orange: (ctx, s) => pencil(ctx, s.gold, s.t),
  red: (ctx) => band(ctx, [-13.4, -3, 0, -8.5, 13.4, -4], '#ffffff', 4.4),
  blue(ctx, s) {
    const tip = s.wind * 5 + Math.sin(s.t * 2) * 1.2;
    poly(ctx, [-11, -9, -7, -25, -14 - tip, -36, 1, -29, 11, -9], '#2a3f9e', INK, 1.8);
    band(ctx, [-9.6, -13, 0, -10.6, 9.8, -13], '#7df0d0', 2.6);
    dot(ctx, 0, -9, 20, '#2a3f9e', INK, 1.8, 4);
  },
  yellow(ctx, s) {
    // The habit: goggles down, a look around, goggles up.
    const y = -6 + (s.act === 'goggles' ? s.k * 6 : 0);
    band(ctx, [-13.6, y + 3, 0, y - 1.5, 13, y], '#5a3a1a', 2.4);
    dot(ctx, -0.5, y, 4.6, '#7fe6ff', INK, 2);
    dot(ctx, 9.5, y, 4.6, '#7fe6ff', INK, 2);
    ctx.beginPath();
    ctx.moveTo(-2.5, y - 1);
    ctx.lineTo(-0.5, y - 2.6);
    ctx.moveTo(7.5, y - 1);
    ctx.lineTo(9.5, y - 2.6);
    shape(ctx, null, '#ffffff', 1.3);
  },
  green(ctx, s) {
    ctx.beginPath();
    ctx.arc(0, 0, 16, Math.PI * 1.04, Math.PI * 1.86);
    shape(ctx, null, INK, 4.6);
    shape(ctx, null, '#3c4364', 2);
    dot(ctx, -3, 1.5, 5, '#2b2f45', INK, 1.6, 7);
    const beat = 0.5 + 0.5 * Math.cos(s.t * TAU);
    ctx.beginPath();
    ctx.moveTo(-3, 1.5 - 2 - beat * 2.4);
    ctx.lineTo(-3, 1.5 + 2 + beat * 2.4);
    shape(ctx, null, '#9dffbf', 2);
  },
  king: (ctx) => crown(ctx, -10),
  h4c3r(ctx, s) {
    // The last line of the circle is Orange's.
    ctx.beginPath();
    ctx.arc(0, 0, 14, -1.25, -0.35);
    shape(ctx, null, '#ff7700', 5);
    ctx.beginPath();
    ctx.moveTo(-5, -4);
    ctx.lineTo(-1, -1);
    ctx.lineTo(-5, 2);
    ctx.moveTo(3, -2);
    ctx.quadraticCurveTo(5.5, -6, 8, -2);
    shape(ctx, null, '#8cff00', 2.2);
  },
  h4c3r_boss(ctx, s) {
    // A sketch someone walked away from: the guides are still there.
    const wobble = Math.sin(s.t * 9) * 0.6;
    ctx.setLineDash?.([4, 4]);
    ctx.beginPath();
    ctx.ellipse(wobble, 0, 19, 18, 0, 0, TAU);
    ctx.moveTo(-25, wobble);
    ctx.lineTo(25, -wobble);
    ctx.moveTo(0, -26);
    ctx.lineTo(0, 24);
    shape(ctx, null, 'rgba(137, 224, 235, 0.55)', 1.1);
    ctx.setLineDash?.([]);
  }
};
ON_HEAD.king_orange = ON_HEAD.king;

const BEHIND_HEAD = {
  red(ctx, s) {
    const wave = Math.sin(s.t * (6 + s.wind * 10)) * (1.2 + s.wind * 2.4);
    tail(ctx, -12, -3, 20, s.wind, wave, '#ffffff', 3);
    tail(ctx, -12, -2, 15, s.wind * 0.85, -wave, '#e9ecf5', 3);
  },
  chosen(ctx, s) {
    // Embers that never quite go out; they flare while running and speaking.
    const heat = 1 + s.wind * 0.35 + s.open * 0.5;
    for (let i = 0; i < 5; i++) {
      const x = -11 + i * 5.5;
      const h = (9 + 6 * Math.sin(s.t * (7 + i) + i * 2.1) + (i === 2 ? 6 : 0)) * heat;
      const lean = s.wind * 9 + Math.sin(s.t * 5 + i) * 1.5;
      const y = -Math.sqrt(196 - x * x);
      poly(ctx, [x - 4, y + 2, x - lean, y - h, x + 4, y + 2], i % 2 ? '#ffd23e' : '#ff7a1f');
    }
  }
};

const BEHIND_BODY = {
  king(ctx, b, s) {
    const wave = Math.sin(s.t * (2 + s.wind * 9)) * (1.4 + s.wind * 3);
    const out = 17 + s.wind * 22;
    const hem = lerp(-5, -17, s.wind);
    const { x, y } = b.neck;
    poly(ctx, [x + 4, y + 1, x - 7, y + 2, x - out - 5, hem + wave, x - out * 0.45 - 2, hem + 3 - wave, b.hip.x + 1, b.hip.y + 8], '#9b1d3f', INK, 1.8);
    ctx.beginPath();
    ctx.moveTo(x - out - 4, hem - 1.5 + wave);
    ctx.lineTo(x - out * 0.45 - 2, hem + 1 - wave);
    ctx.lineTo(b.hip.x, b.hip.y + 6);
    shape(ctx, null, '#ffd23e', 2.2);
  },
  purple(ctx, b, s) {
    tail(ctx, b.neck.x - 3, b.neck.y + 1, 22, s.wind, Math.sin(s.t * (4 + s.wind * 12)) * (1.4 + s.wind * 2), '#ffe3f4', 3.6);
  }
};

const ON_BODY = {
  red(ctx, b) {
    for (const hand of [b.handL, b.handR]) dot(ctx, hand.x, hand.y, 4.2, '#ffffff', INK, 1.4);
  },
  blue(ctx, b, s) {
    ctx.beginPath();
    ctx.moveTo(b.neck.x + 2, b.neck.y + 3);
    ctx.lineTo(b.hip.x - 6, b.hip.y);
    shape(ctx, null, '#5a3216', 2.4);
    if (s.act === 'sip' && s.k > 0.35) flask(ctx, b.handR.x + 1, b.handR.y - 3, s.t);
    else flask(ctx, b.hip.x - 7, b.hip.y + 4, s.t);
  },
  yellow(ctx, b, s) {
    band(ctx, [b.hip.x - 5, b.hip.y - 1, b.hip.x, b.hip.y + 1, b.hip.x + 5, b.hip.y - 1], '#5a3a1a', 3.4);
    // A wrench on the belt and a redstone lamp that blinks like a turret's.
    poly(ctx, [b.hip.x - 6, b.hip.y, b.hip.x - 9, b.hip.y + 10, b.hip.x - 12, b.hip.y + 9, b.hip.x - 9, b.hip.y - 1], '#b9c2d3', INK, 1.1);
    dot(ctx, b.hip.x + 2, b.hip.y, 2.6, Math.sin(s.t * 5) > 0 ? '#ff4438' : '#7d1a1a', INK, 1);
  },
  purple: (ctx, b) => band(ctx, [b.neck.x - 5, b.neck.y, b.neck.x, b.neck.y + 3.4, b.neck.x + 5, b.neck.y - 0.6], '#ffe3f4', 4),
  king: (ctx, b) => dot(ctx, b.neck.x + 1, b.neck.y + 3, 3, '#ffd23e', INK, 1.2),
  h4c3r_boss(ctx, b, s) {
    ctx.setLineDash?.([3, 4]);
    ctx.beginPath();
    for (const joint of [b.elbowL, b.elbowR, b.kneeL, b.kneeR, b.hip]) {
      ctx.moveTo(joint.x + 5, joint.y);
      ctx.arc(joint.x, joint.y, 5 + Math.sin(s.t * 8 + joint.y) * 0.5, 0, TAU);
    }
    ctx.moveTo(b.neck.x, b.neck.y);
    ctx.lineTo(b.hip.x, 6);
    shape(ctx, null, 'rgba(137, 224, 235, 0.6)', 1.1);
    ctx.setLineDash?.([]);
  }
};
BEHIND_BODY.king_orange = BEHIND_BODY.king;
ON_BODY.king_orange = ON_BODY.king;

const MOUTH = { orange: '#ff7700', chosen: '#ff8a1f', h4c3r: '#8cff00', h4c3r_boss: '#8cff00' };

/** Everything a character can wear, for the tests and the gallery. */
export const WARDROBE = Object.freeze([...new Set([ON_HEAD, BEHIND_HEAD, BEHIND_BODY, ON_BODY].flatMap((part) => Object.keys(part)))]);

const point = (p, x, y, k) => { p.x = lerp(p.x, x, k); p.y = lerp(p.y, y, k); };

/** Poses the idle figure: a hand that talks along, or the character's habit. */
export function gesture(b, id, pose, t, open, talk, armed) {
  if (pose === 'wave') {
    const swing = Math.sin(t * 13) * 6;
    setArm(b, 'R', 21, -45, 30 + swing, -65 + Math.abs(swing) * 0.4, 1); // clear of the head
    b.head.y += Math.sin(t * 3.5);
    return;
  }
  if (pose !== 'idle') return;
  const free = armed ? 'L' : 'R';
  if (talk > 0.02) {
    b.head.y += 1.6 * open * talk;
    b.head.x += 1.2 * talk;
    setArm(b, free, 12, -32, 21 + 3 * open, -36 - 9 * open, talk * 0.9);
  }
  const { act, u, k } = habitAt(id, t);
  const h = k * (1 - talk);
  if (!act || h <= 0) return;
  if (act === 'look') b.head.x += Math.sin(u * TAU) * -3 * h;
  else if (act === 'jab') {
    const left = Math.max(0, Math.sin(u * TAU * 2));
    const right = Math.max(0, -Math.sin(u * TAU * 2));
    setArm(b, 'L', 11 + left * 6, -36, 13 + left * 21, -40, h);
    setArm(b, 'R', 13 + right * 6, -34, 16 + right * 22, -42, h);
    b.head.x += 2 * h;
  } else if (act === 'sip') {
    setArm(b, free, 17, -44, 13, -56, h);
    b.head.x -= 2 * h;
  } else if (act === 'goggles') setArm(b, free, 18, -52, 11, -64, h * Math.abs(Math.cos(u * Math.PI)));
  else if (act === 'nod') {
    b.head.y += Math.max(0, Math.cos(t * TAU)) * 2.2 * h;
    b.kneeR.x += Math.max(0, Math.cos(t * TAU)) * 1.5 * h;
  } else if (act === 'scarf') setArm(b, free, 14, -36, 4, -43, h);
  else if (act === 'fold') {
    setArm(b, 'L', -11, -33, 8, -31, h);
    setArm(b, 'R', 11, -33, -7, -29, h);
  }
}
function setArm(b, side, ex, ey, hx, hy, k) {
  point(b[`elbow${side}`], ex, ey, k);
  point(b[`hand${side}`], hx, hy, k);
}

const STREAMING = /run|dash|roll|jump|glide|attack|dive|slide/;

/**
 * Dresses a renderer. `who` gives the character id on every draw (a player can
 * change character); `entity` gives the object whose bubbles move the mouth,
 * and friends without one are found by name.
 */
export function dress(renderer, who, entity = null) {
  if (!renderer) return renderer;
  const s = { t: 0, wind: 0, open: 0, gold: false, act: '', k: 0 };
  let talk = 0;
  const bones = renderer.computePoseBones || StickFigureRenderer.prototype.computePoseBones;
  renderer.computePoseBones = function poseWithGesture(pose, t, isGrounded, isHurt, ...rest) {
    const b = bones.call(this, pose, t, isGrounded, isHurt, ...rest);
    if (!isHurt) gesture(b, who(), pose, t, s.open, talk, this.armed);
    return b;
  };
  renderer.gear = (ctx, b, state, front) => {
    const id = who();
    const { pose = 'idle', alpha = 1, isHurt } = state;
    if (alpha < 1 && !isHurt) return; // a trail of ghosts wears nothing
    if ((state.drawProgress ?? 1) < 1) return; // still being drawn
    const speaker = id === 'h4c3r_boss' ? 'h4c3r' : id;
    if (!front) {
      const of = entity?.() || null;
      s.t = state.animTimer || 0;
      s.open = isHurt ? 0 : mouthOf(speaker, of);
      talk += ((isSpeaking(speaker, of) ? 1 : 0) - talk) * 0.18;
      s.wind += ((STREAMING.test(pose) ? 1 : 0.08) - s.wind) * 0.16;
      s.gold = id === 'orange' && isDrawingFinished();
      const habit = pose === 'idle' && !isHurt ? habitAt(id, s.t) : null;
      s.act = habit?.act || '';
      s.k = habit ? habit.k * (1 - talk) : 0;
    }
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    (front ? ON_BODY : BEHIND_BODY)[id]?.(ctx, b, s);
    ctx.translate(b.head.x, b.head.y);
    ctx.rotate(pose === 'roll' ? state.rollAngle || 0 : Math.atan2(b.head.x - b.neck.x, b.neck.y - b.head.y) * 0.6);
    if (front && s.open > 0.05) dot(ctx, 5, 6, 3.6, MOUTH[id] || INK, null, 0, 1 + s.open * 3.4);
    (front ? ON_HEAD : BEHIND_HEAD)[id]?.(ctx, s);
    ctx.restore();
  };
  const draw = renderer.draw;
  renderer.draw = function drawDressed(ctx, state) {
    this.armed = Boolean(state.weaponType);
    draw.call(this, ctx, state);
  };
  return renderer;
}

/** Dresses the whole squad, and gives the finished sketch a figure of its own. */
export function dressSquad2D(allies) {
  const { renderers } = allies;
  renderers.h4c3r ||= new StickFigureRenderer('#22b8c9', 5, 1.02, true);
  for (const type of Object.keys(renderers)) {
    if (!renderers[type].gear) dress(renderers[type], () => type);
  }
}

/** The hero, player 2 and the bosses with a figure like theirs. Called before drawing; does nothing the second time. */
export function dressCast2D({ player, mega, enemies }) {
  if (player?.renderer && !player.renderer.gear) dress(player.renderer, () => player.characterId || 'orange', () => player);
  if (mega?.p2?.active && !mega.p2Renderer.gear) dress(mega.p2Renderer, () => mega.p2.characterId, () => mega.p2);
  for (const e of enemies) {
    if ((e.type !== 'h4c3r' && e.type !== 'king_orange') || !e.renderer || e.renderer.gear) continue;
    dress(e.renderer, e.type === 'h4c3r' ? () => 'h4c3r_boss' : () => 'king_orange', () => e);
    e.drawCrown = () => {}; // worn, so it moves with the head
  }
}
