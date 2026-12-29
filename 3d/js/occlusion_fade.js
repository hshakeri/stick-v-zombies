// ============================================================================
// 3D camera occlusion fade: scenery that comes between the camera and the
// player turns see-through, then fades back once the player is clear.
//
// Measured across all 34 stages and the three camera views, the player was
// hidden by floating platforms overhead in the isometric view (every stage),
// by the large set pieces at the back of the arena (village house, Ancient
// City portal, Heart shrine, glaciers, the Stronghold's End Portal sanctum in
// the Chef Scorch fight), by the campaign's solid blocks in the fighting lane, and
// by the portal frames at the arena ends.
//
// - Candidates are the arena's top-level props, the campaign/creative blocks
//   and the stage toys. A group wider or deeper than OCCLUSION_MAX_SPAN (an
//   arena-long wall) offers its pieces instead, so only the piece in front of
//   the player fades; a single mesh that big (the floor, a backdrop) never does.
// - Each frame the lines from the camera to the player's chest and head are
//   tested against the candidates' boxes, so an edge covering a sliver of the
//   player does not count, and feet-only overlaps (low steps) are ignored.
// - A fading object gets its own copies of its materials; shared and cached
//   materials are never touched. The originals go back when it is fully
//   visible again, but only if the mesh still holds the copy (pooled blocks
//   get new materials on reuse).
// - Fade out is quick, fade back slower, and an object stays faded for
//   OCCLUSION_HOLD after it stops blocking so edges do not flicker.
// ============================================================================
import * as THREE from '../lib/three.module.min.js';

export const OCCLUSION_FADE_ALPHA = 0.28;
export const OCCLUSION_FADE_OUT_RATE = 7;   // alpha per second while blocking
export const OCCLUSION_FADE_IN_RATE = 3;    // alpha per second once clear
export const OCCLUSION_HOLD = 0.25;         // s an object stays faded after it stops blocking
export const OCCLUSION_MAX_SPAN = 24;       // 3D units: arena-long walls and floors never fade
export const OCCLUSION_BOX_SHRINK = 0;      // 3D units trimmed off each side of a box (the centre-line test already ignores edge overlaps)

const _box = new THREE.Box3();

// Slab-test scratch: [t0, t1] of the segment still inside every slab so far.
const _span = { t0: 0, t1: 1 };

function clipSlab(a, d, lo, hi) {
  if (lo > hi) return false;
  if (Math.abs(d) < 1e-9) return a >= lo && a <= hi;
  let tn = (lo - a) / d;
  let tf = (hi - a) / d;
  if (tn > tf) {
    const tmp = tn;
    tn = tf;
    tf = tmp;
  }
  if (tn > _span.t0) _span.t0 = tn;
  if (tf < _span.t1) _span.t1 = tf;
  return _span.t0 <= _span.t1;
}

/** True when the segment a→b passes through the box shrunk by `shrink` (allocation-free slab test). */
export function segmentHitsBox(ax, ay, az, bx, by, bz, box, shrink = 0) {
  _span.t0 = 0;
  _span.t1 = 1;
  return clipSlab(ax, bx - ax, box.min.x + shrink, box.max.x - shrink)
    && clipSlab(ay, by - ay, box.min.y + shrink, box.max.y - shrink)
    && clipSlab(az, bz - az, box.min.z + shrink, box.max.z - shrink);
}

function hasMesh(object) {
  let found = false;
  object.traverse((o) => {
    if (!found && o.isMesh && o.material) found = true;
  });
  return found;
}

/** Copies a material for fading without carrying over the "shared, do not dispose" flags. */
function fadeCopy(material) {
  const copy = material.clone();
  copy.isShared = false;
  if (copy.userData) delete copy.userData.isShared;
  copy.transparent = true;
  copy.depthWrite = false;
  copy.userData.occlusionBaseOpacity = Number.isFinite(material.opacity) ? material.opacity : 1;
  return copy;
}

export class OcclusionFader {
  constructor() {
    this.candidates = [];
    this.states = new Map();
    this.signature = '';
  }

  /**
   * Replaces the candidate list. `objects` are props that may fade; `dynamic`
   * ones move (moving platforms, bobbing props) and get their box re-measured
   * every frame. Objects too big to fade are dropped here.
   */
  setCandidates(objects, dynamic = null) {
    this.candidates.length = 0;
    for (const object of objects) this.addCandidate(object, dynamic, 0);
    // Objects that are gone (removed blocks, a rebuilt arena) get their materials back.
    for (const [obj, state] of this.states) {
      if (this.candidates.some((c) => c.object === obj)) continue;
      this.restore(obj, state);
      this.states.delete(obj);
    }
  }

  addCandidate(object, dynamic, depth) {
    if (!object || object.isLight || object.userData?.noOcclusionFade || !hasMesh(object)) return;
    object.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) return;
    const sx = box.max.x - box.min.x;
    const sz = box.max.z - box.min.z;
    if (sx > OCCLUSION_MAX_SPAN || sz > OCCLUSION_MAX_SPAN) {
      // Too big to fade whole: its pieces may still fade on their own.
      if (depth < 2) for (const child of object.children) this.addCandidate(child, dynamic, depth + 1);
      return;
    }
    this.candidates.push({ object, box, dynamic: Boolean(dynamic?.has(object)) });
  }

  /**
   * Fades whatever blocks the lines from `cam` to each of `targets`
   * ([{x, y, z}] in 3D units), and eases everything else back.
   */
  update(dt, cam, targets) {
    const step = Math.max(0, Math.min(0.1, Number(dt) || 0));
    for (let i = 0; i < this.candidates.length; i++) {
      const c = this.candidates[i];
      const obj = c.object;
      if (!obj.parent) continue;
      let blocking = false;
      if (obj.visible !== false && cam) {
        if (c.dynamic) {
          obj.updateWorldMatrix(true, true);
          c.box.copy(_box.setFromObject(obj));
        }
        for (let t = 0; t < targets.length && !blocking; t++) {
          const p = targets[t];
          blocking = segmentHitsBox(cam.x, cam.y, cam.z, p.x, p.y, p.z, c.box, OCCLUSION_BOX_SHRINK);
        }
      }
      let state = this.states.get(obj);
      if (blocking) {
        if (!state) {
          state = { alpha: 1, hold: 0, swaps: null };
          this.states.set(obj, state);
        }
        state.hold = OCCLUSION_HOLD;
      }
      if (!state) continue;
      if (!blocking) state.hold = Math.max(0, state.hold - step);
      const target = state.hold > 0 ? OCCLUSION_FADE_ALPHA : 1;
      if (state.alpha > target) state.alpha = Math.max(target, state.alpha - OCCLUSION_FADE_OUT_RATE * step);
      else if (state.alpha < target) state.alpha = Math.min(target, state.alpha + OCCLUSION_FADE_IN_RATE * step);
      this.apply(obj, state);
    }
  }

  apply(obj, state) {
    if (state.alpha >= 0.999) {
      this.restore(obj, state);
      this.states.delete(obj);
      return;
    }
    if (!state.swaps) {
      state.swaps = [];
      obj.traverse((mesh) => {
        if (!mesh.isMesh || !mesh.material) return;
        const original = mesh.material;
        const copy = Array.isArray(original) ? original.map(fadeCopy) : fadeCopy(original);
        mesh.material = copy;
        state.swaps.push({ mesh, original, copy });
      });
    }
    for (let i = 0; i < state.swaps.length; i++) {
      const { mesh, copy } = state.swaps[i];
      if (mesh.material !== copy) continue; // reassigned elsewhere (pooled block): leave it alone
      const list = Array.isArray(copy) ? copy : [copy];
      for (const m of list) m.opacity = m.userData.occlusionBaseOpacity * state.alpha;
    }
  }

  restore(obj, state) {
    if (!state?.swaps) return;
    for (const { mesh, original, copy } of state.swaps) {
      if (mesh.material === copy) mesh.material = original;
      for (const m of Array.isArray(copy) ? copy : [copy]) m.dispose?.();
    }
    state.swaps = null;
  }

  /** Puts every original material back (call before the scene it faded is torn down). */
  restoreAll() {
    for (const [obj, state] of this.states) this.restore(obj, state);
    this.states.clear();
  }

  /** How many objects are faded right now (for tests and debugging). */
  get fadedCount() {
    let n = 0;
    for (const state of this.states.values()) if (state.alpha < 0.999) n++;
    return n;
  }
}
