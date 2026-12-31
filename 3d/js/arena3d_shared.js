// ============================================================================
// Constants and helpers the 3D arena modules share (arena3d.js and its split
// parts: arena3d_themes_world.js, arena3d_themes_desktop.js,
// arena3d_backdrops.js). arena3d.js re-exports the public ones, so importers
// keep importing from arena3d.js.
// ============================================================================
import * as THREE from '../lib/three.module.min.js';
import { SIFT_TIDES } from './stage_toy_fx.js?v=2.8';

// Shared fallback so redrawMonitorScreen never allocates an empty beat per frame.
export const EMPTY_MONITOR_BEAT = Object.freeze({});

// The Sift Tides, arena side. Flow is the authored baseline (the values the
// arena had before the tides existed); the other tides shift the backdrop.
// spore = spore drift speed multiplier, rift = portal rift base opacity,
// riftRate = rift shimmer speed (rad/s), teal / pink = portal glow intensities.
export const SIFT_TIDE_ARENA_FX = Object.freeze({
  flow: Object.freeze({ spore: 1.0, rift: 0.52, riftRate: 3.8, teal: 0.92, pink: 0.85 }),
  thrive: Object.freeze({ spore: 1.3, rift: 0.62, riftRate: 2.6, teal: 0.76, pink: 1.12 }),
  endure: Object.freeze({ spore: 0.6, rift: 0.4, riftRate: 5.4, teal: 0.6, pink: 0.66 })
});
// The same table indexed like SIFT_TIDES (built once at load), so the per-frame
// lookup is an array index, not a dynamic-key property read.
export const SIFT_TIDE_ARENA_FX_BY_INDEX = Object.freeze(
  SIFT_TIDES.map((tide) => SIFT_TIDE_ARENA_FX[tide.id] || SIFT_TIDE_ARENA_FX.flow)
);
// Ichor pulse rate and glow are scaled relative to the Flow tide (the authored look).
export const SIFT_FLOW_ICHOR_PULSE = SIFT_TIDES[0].ichorPulse > 0 ? SIFT_TIDES[0].ichorPulse : 1;
export const SIFT_FLOW_ICHOR_GLOW = SIFT_TIDES[0].ichorGlow > 0 ? SIFT_TIDES[0].ichorGlow : 1;
export const POOL_PHASE_WRAP = Math.PI * 2000; // keeps accumulated pulse phases small (a 2*pi multiple: no jump)

// Floor-pool looks. Ichor keeps its authored 0.72 base glow and slower pulse;
// lava keeps the original 0.85 + sin(4t) * 0.15 look. The cue gains apply the
// per-frame hazard proximity cue (hazard.cue, 0..1) set by the game loop.
export const POOL_LOOK_LAVA = Object.freeze({ base: 0.85, rate: 4.0, slabCue: 0.25, lipBase: 0, lipCue: 0.8 });
export const POOL_LOOK_ICHOR = Object.freeze({ base: 0.72, rate: 2.2, slabCue: 0.45, lipBase: 0.32, lipCue: 1.05 });

export const TIDE_DT_MAX = 0.25; // clamp for accumulated animation phases (no jumps after a hitch)

export const WORLD_TO_3D = 1 / 34;
export const ARENA_HALF_X = 980;
export const ARENA_HALF_Z = 380;
export const ISLAND_FLOOR_BOUNDS = Object.freeze({ halfX: 980, halfZ: 380 });

export function isFloatingIslandTheme(theme) {
  return theme === 'back_cover' || theme === 'updraft' || theme === 'cloud_cache' || theme === 'lucky_orb';
}

export function isOpenEdgeTheme(theme) {
  return isFloatingIslandTheme(theme) || theme === 'lava_core';
}

export function isLavaSeaTheme(theme) {
  return theme === 'lava_core';
}

export function to3DX(x) {
  return x * WORLD_TO_3D;
}
export function to3DY(y) {
  return -y * WORLD_TO_3D;
}
export function to3DZ(z) {
  return (z || 0) * WORLD_TO_3D;
}

export function disposeHierarchy(root, keepShared = true) {
  if (!root) return;
  root.traverse((child) => {
    if (child.geometry) {
      if (!keepShared || (!child.geometry.isShared && !child.geometry.userData?.isShared)) {
        child.geometry.dispose?.();
      }
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m) continue;
        if (!keepShared || (!m.isShared && !m.userData?.isShared)) {
          // Canvas textures (signs, labels) are not freed by material.dispose().
          if (m.map && (!keepShared || !m.map.isShared)) m.map.dispose?.();
          m.dispose?.();
        }
      }
    }
  });
}

export function makeTextSignTexture(title, subtitle = '', bg = '#1e293b', border = '#38bdf8', textCol = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 90);
  ctx.fillStyle = border;
  ctx.fillRect(0, 0, 256, 22);
  ctx.fillStyle = '#ff5f56';
  ctx.fillRect(210, 6, 10, 10);
  ctx.fillStyle = '#ffbd2e';
  ctx.fillRect(224, 6, 10, 10);
  ctx.fillStyle = '#27c93f';
  ctx.fillRect(238, 6, 10, 10);
  ctx.fillStyle = textCol;
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(title).slice(0, 22), 128, 54);
  if (subtitle) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(String(subtitle).slice(0, 26), 128, 78);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
