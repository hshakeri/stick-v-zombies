// ============================================================================
// Race your outline: on a stage that has been cleared, the fastest run so far
// runs along as an empty outline. The same in both editions; a run recorded in
// one can be raced in the other.
//
// A run is one point every tenth of a second, five bytes each, kept on this
// device beside the save (three minutes of it at most).
// ============================================================================
import { StickFigureRenderer } from '../../js/entities/stickman.js?v=11.6';

export const STEP = 0.1;           // s between two points
export const LONGEST = 180;        // s
const KEY = 'svz.outlines.v1';
const POSES = ['idle', 'run', 'jump_rise', 'jump_fall', 'roll', 'crouch', 'attack_jab', 'attack_cross', 'attack_kick', 'attack_uppercut',
  'attack_slide', 'attack_spin', 'weapon_slash', 'dive_kick', 'hurt', 'attack_axe_kick'];
const SIZE = 5;

const poseIndex = (pose) => { const i = POSES.indexOf(pose); return i < 0 ? (String(pose).startsWith('attack') ? 6 : 0) : i; };

/** One moment of the player in five bytes: x, height, depth, pose and side. */
export function pack(points) {
  const bytes = new Uint8Array(points.length * SIZE);
  points.forEach((p, i) => {
    const x = Math.round(p.x) + 1200;
    bytes.set([x >> 8, x & 255, Math.max(0, Math.min(255, Math.round(-p.y / 3))), Math.max(0, Math.min(255, Math.round((p.z || 0) / 3) + 128)), poseIndex(p.pose) | (p.facing < 0 ? 128 : 0)], i * SIZE);
  });
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text);
}

export function unpack(text) {
  const raw = atob(text);
  const out = [];
  for (let i = 0; i + SIZE <= raw.length; i += SIZE) {
    const b = (n) => raw.charCodeAt(i + n);
    out.push({ x: (b(0) << 8 | b(1)) - 1200, y: -b(2) * 3 || 0, z: (b(3) - 128) * 3, pose: POSES[b(4) & 127] || 'idle', facing: b(4) & 128 ? -1 : 1 });
  }
  return out;
}

export class Outline {
  constructor(storage = null) {
    this.storage = storage;
    this.runs = this.load();
    this.reset();
  }

  load() {
    try {
      this.storage ??= globalThis.localStorage || null;
      return JSON.parse(this.storage?.getItem(KEY)) || {};
    } catch {
      return {};
    }
  }

  reset() {
    this.points = null;   // the run being recorded
    this.ghost = null;    // the run being raced
    this.stage = 0;
    this.clock = 0;
  }

  /** What there is to race on a stage: { ms } or null. */
  best(stage) { return this.runs[stage] || null; }

  begin(stage, race) {
    this.reset();
    this.stage = stage;
    this.points = [];
    const old = race ? this.runs[stage] : null;
    try {
      if (old) this.ghost = { points: unpack(old.d), ms: old.ms };
    } catch {
      this.ghost = null; // a damaged run is no run
    }
  }

  step(dt, player) {
    if (!this.points || !player) return;
    this.clock += dt;
    if (player.isDead) return;
    while (this.points.length * STEP <= this.clock && this.points.length * STEP < LONGEST) {
      this.points.push({ x: player.x, y: player.y, z: player.z || 0, pose: player.isRolling ? 'roll' : player.pose, facing: player.facing });
    }
  }

  /** The stage is clear: keep the run when it is the fastest. */
  finish(stage, ms) {
    const { points } = this;
    this.points = null;
    if (stage !== this.stage || !points?.length || this.runs[stage]?.ms <= ms) return false;
    this.runs[stage] = { ms, d: pack(points) };
    try {
      this.storage?.setItem(KEY, JSON.stringify(this.runs));
    } catch { /* no room: it is still there until the page is closed */ }
    return true;
  }

  /** Where the outline is now, or null when there is none (any more). */
  at() {
    const { ghost } = this;
    if (!ghost?.points.length) return null;
    const f = this.clock / STEP;
    const i = Math.floor(f);
    const a = ghost.points[i];
    if (!a) return f * STEP * 1000 < ghost.ms + 1500 ? { ...ghost.points.at(-1), done: true } : null;
    const b = ghost.points[i + 1] || a;
    const k = Math.abs(b.x - a.x) > 260 ? 0 : f - i;
    return { ...a, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
  }

  draw(ctx, time, { at = (x, y) => ({ x, y, scale: 1 }), reduced = false } = {}) {
    const g = this.at();
    if (!g) return;
    const p = at(g.x, g.y, g.z);
    if (p.visible === false) return;
    this.pen ||= new StickFigureRenderer('#ffffff', 3.2, 1, true);
    const k = p.scale || 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(k, k);
    ctx.setLineDash?.([7, 5]);
    ctx.lineDashOffset = reduced ? 0 : -time * 18;
    this.pen.draw(ctx, { x: 0, y: 0, facing: g.facing, pose: g.pose, animTimer: reduced ? 0 : time, stridePhase: time * 13, isGrounded: true, isHurt: false, isAwakened: false, alpha: g.done ? 0.35 : 0.6, suppressGlow: true });
    ctx.setLineDash?.([]);
    if (g.done || this.clock < 2.2) {
      ctx.globalAlpha = 0.85;
      ctx.font = "800 11px 'Trebuchet MS', sans-serif";
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(16,16,20,.85)';
      ctx.lineWidth = 3;
      const text = g.done ? `DONE IN ${(this.ghost.ms / 1000).toFixed(1)}s` : 'YOUR BEST RUN';
      ctx.strokeText?.(text, 0, -92);
      ctx.fillText(text, 0, -92);
    }
    ctx.restore();
  }
}

export const outline = new Outline();
