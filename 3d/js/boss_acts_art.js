// ============================================================================
// What the three acts of a boss look like (boss_acts.js holds what they do):
// the mark on the floor and the thing that drops there, the stars around a
// dizzy boss, and the words at its last breath. One set of drawings for both
// editions: `at(x, y, z)` turns a place in the arena into a point to draw at,
// and the 2D arena needs none.
// ============================================================================
import { INK, PAPER, path, spark } from './door_motif.js?v=1.1';
import { ACTS, STRIKE_RADIUS, bossActs } from './boss_acts.js?v=1.4';
import { drawLesson } from './fight_questions.js?v=1.6';

const stay = (x, y) => ({ x, y, scale: 1 });
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const FALL = 0.32;
const FROM = 620;

const box = (c, x, y, w, h, fill, line = 4) => path(c, [x, y, x + w, y, x + w, y + h, x, y + h, x, y], INK, line, fill);
/** The things that drop, about 60 px across, drawn around the origin. */
const DROPS = {
  rock: (c) => { path(c, [-26, 14, -30, -8, -12, -26, 14, -24, 29, -4, 22, 20, -4, 27, -26, 14], INK, 5, '#8d93a6'); path(c, [-14, -10, 2, -16, 12, -6], '#c9cede', 4); path(c, [-6, 10, 6, 14], '#5b6178', 4); },
  blade: (c) => { path(c, [0, 34, -10, 10, -8, -30, 8, -30, 10, 10, 0, 34], INK, 5, '#ff2f4e'); path(c, [0, 24, 0, -22], '#ffc2cb', 3); path(c, [-18, -30, 18, -30], INK, 8); },
  block: (c) => { box(c, -25, -25, 50, 50, '#e07b26', 5); box(c, -14, -14, 28, 28, '#ffb45e', 3); path(c, [-7, 0, 7, 0], INK, 4); path(c, [0, -7, 0, 7], INK, 4); },
  tnt: (c, t) => { box(c, -24, -22, 48, 46, '#e23b34', 5); c.fillStyle = PAPER; c.fillRect(-22, -7, 44, 15); c.fillStyle = INK; c.font = "900 14px 'Trebuchet MS', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TNT', 0, 1); path(c, [0, -22, 7, -33], INK, 4); spark(c, 8, -36, 7 + 2 * Math.sin(t * 40), '#ffd23f'); },
  yarn: (c) => { c.beginPath(); c.arc(0, 0, 25, 0, Math.PI * 2); c.fillStyle = '#ff7ab0'; c.fill(); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); path(c, [-20, -8, 0, -14, 20, -4], '#ffd0e2', 4); path(c, [-20, 6, 2, 0, 20, 10], '#ffd0e2', 4); path(c, [18, 18, 30, 24, 40, 16], INK, 4); },
  dice: (c) => { box(c, -23, -23, 46, 46, '#fff4c9', 5); c.fillStyle = '#d0217a'; for (const [x, y] of [[-10, -10], [10, -10], [0, 0], [-10, 10], [10, 10]]) { c.beginPath(); c.arc(x, y, 4.5, 0, Math.PI * 2); c.fill(); } },
  crystal: (c) => { path(c, [0, -32, 18, -8, 12, 24, -12, 24, -18, -8, 0, -32], INK, 5, '#d77bff'); path(c, [0, -26, 0, 20], '#f7dcff', 3); path(c, [-14, -8, 14, -8], '#f7dcff', 3); },
  branch: (c) => { path(c, [-30, 12, -8, 4, 6, -10, 30, -18], INK, 15); path(c, [-30, 12, -8, 4, 6, -10, 30, -18], '#b9a58a', 8); path(c, [-4, 2, 4, 20], INK, 10); path(c, [-4, 2, 4, 20], '#b9a58a', 5); c.fillStyle = '#ff8a2a'; c.fillRect(8, -16, 7, 7); },
  chunk: (c) => { box(c, -25, -25, 50, 50, '#7a5230', 5); c.fillStyle = '#5fbf4a'; c.fillRect(-22.5, -22.5, 45, 13); c.fillStyle = '#5c3b20'; c.fillRect(-12, 0, 9, 9); c.fillRect(8, 8, 9, 9); },
  window: (c) => { box(c, -31, -23, 62, 46, '#0a2430', 5); c.fillStyle = '#67e8f9'; c.fillRect(-28.5, -20.5, 57, 11); path(c, [-8, -2, 8, 14], '#ff5470', 5); path(c, [8, -2, -8, 14], '#ff5470', 5); },
  fire: (c, t) => { const w = 3 * Math.sin(t * 30); path(c, [0, 26, -21, 8, -13 + w, -14, -3, -4, 3 + w, -31, 14, -8, 21, 6, 0, 26], INK, 5, '#ff7a1a'); path(c, [0, 20, -9, 8, 0, -8, 9, 8, 0, 20], '#ffd23f', 1, '#ffd23f'); },
  pixel: (c) => { box(c, -20, -20, 40, 40, '#3f8cff', 5); c.fillStyle = '#bfe0ff'; c.fillRect(-12, -12, 10, 10); c.fillStyle = '#ffd23f'; c.fillRect(2, 2, 10, 10); }
};
export const DROP_KINDS = Object.freeze(Object.keys(DROPS));

function mark(ctx, s, floorY, at, reduced) {
  const c = at(s.x, floorY, s.z || 0);
  const e = at(s.x + STRIKE_RADIUS, floorY, s.z || 0);
  const rx = Math.max(18, Math.hypot(e.x - c.x, e.y - c.y));
  const near = at(s.x, floorY, (s.z || 0) + STRIKE_RADIUS);
  const ry = Math.max(6, Math.min(rx, Math.abs(near.y - c.y) || rx * 0.2));
  const full = clamp(s.age / (s.age + Math.max(0, s.t)));
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(1, ry / rx);
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(224, 50, 90, 0.2)';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ffd400';
  ctx.stroke();
  // The shadow of what is coming fills the ring: when it is full, it lands.
  ctx.beginPath();
  ctx.arc(0, 0, rx * (reduced ? 1 : full), 0, Math.PI * 2);
  ctx.fillStyle = `rgba(16, 16, 20, ${0.2 + 0.35 * full})`;
  ctx.fill();
  ctx.restore();
  return { c, rx };
}

/** The drops, on the floor and in the air. */
export function drawDrops(ctx, time, { at = stay, reduced = false } = {}) {
  const floorY = bossActs.groundY || 0;
  for (const s of bossActs.strikes) {
    if (!s.landed) {
      const { c } = mark(ctx, s, floorY, at, reduced);
      if (s.t > FALL) continue;
      const fallen = 1 - s.t / FALL;
      const p = at(s.x, floorY - 26 - FROM * (1 - fallen * fallen), s.z || 0);
      ctx.save();
      ctx.translate(p.x, Math.min(p.y, c.y));
      ctx.scale(1.35 * (p.scale || 1), 1.35 * (p.scale || 1));
      if (!reduced) ctx.rotate((1 - fallen) * 1.6);
      (DROPS[s.drop] || DROPS.rock)(ctx, time);
      ctx.restore();
      continue;
    }
    const gone = clamp(s.landed / 0.5);
    const p = at(s.x, floorY - 26, s.z || 0);
    ctx.save();
    ctx.globalAlpha *= 1 - gone;
    ctx.translate(p.x, p.y);
    const k = 1.35 * (p.scale || 1);
    ctx.scale(k * (1 + 0.25 * (1 - gone)), k * (1 - 0.3 * Math.exp(-s.landed * 14)));
    (DROPS[s.drop] || DROPS.rock)(ctx, time);
    ctx.restore();
  }
}

/** Stars around a dizzy boss's head, and what to do about it under its feet, clear of what it says. */
export function drawBossSign(ctx, point, feet, time, { width = Infinity, hud = null, reduced = false } = {}) {
  const sign = bossActs.prompt();
  if (!sign || !point || point.visible === false) return;
  const turn = reduced ? 0 : time * 5;
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * Math.PI) / 2;
    spark(ctx, point.x + Math.cos(a) * 46, point.y + 16 + Math.sin(a) * 11, 7 + 2 * Math.sin(a), '#ffd400');
  }
  ctx.restore();
  if (!sign.last) {
    drawLesson(ctx, feet.x, feet.y + 32, 'OPEN! HIT IT', 1.2, width, hud);
    return;
  }
  const beat = reduced ? 1 : 1 + 0.06 * Math.sin(time * 9);
  drawLesson(ctx, feet.x, feet.y + 40, sign.text, 1.55 * beat, width, hud);
}

/** Notches on the boss bar where the acts change, and which act it is. */
export function syncBossBar(doc = globalThis.document) {
  const el = doc?.getElementById?.('boss-health-box');
  if (!el?.style?.setProperty) return;
  const z = bossActs.lead;
  const floors = z ? ACTS[z.type].floors : null;
  const state = z ? `${z.type}${bossActs.act}` : '';
  if (state === syncBossBar.shown) return;
  syncBossBar.shown = state;
  doc.getElementById('boss-name-label')?.setAttribute?.('data-act', z ? ['ACT 1', 'ACT 2', 'LAST ACT'][bossActs.act - 1] : '');
  el.style.setProperty('--act2', floors ? `${floors[0] * 100}%` : '-9px');
  el.style.setProperty('--act3', floors ? `${floors[1] * 100}%` : '-9px');
}
