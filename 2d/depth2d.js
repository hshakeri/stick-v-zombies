// ============================================================================
// Stick vs Zombies — 2D Depth-of-Field, Multi-Plane Parallax, Aerial Haze,
// Contact Shadows & Foreground Bokeh Module (2d/depth2d.js)
//
// Performance Architecture (60fps Zero-Lag Guarantee):
//   - Far Horizon Plane (0.28x parallax, 3.2px blur) and Mid-Distance Plane
//     (0.56x parallax, 1.4px blur) are rasterized & blurred ONCE per stage
//     into downsampled offscreen <canvas> buffers (0.5x / 0.65x scale).
//   - Per-frame cost is just 2 ctx.drawImage() blits + cached linear haze
//     gradient + lightweight contact ellipses + pre-blurred 64x64 bokeh sprites
//     (ZERO per-frame ctx.filter calls and ZERO per-frame allocations!).
// ============================================================================

import { isOpenEdgeTheme } from '../3d/js/physics3d.js?v=11.3';
import { PLACE_DISTANCES, drawPlaceDistance, placeMotes } from './places2d.js?v=1.9';

export const DEPTH_PARALLAX = Object.freeze({
  FAR: 0.28,
  MID: 0.56,
  ICONS: 0.76,
  ACTION: 1.0,
  FOREGROUND: 1.28
});

// Rooms with a wall hide the distance; only the haze and the motes of this one show there.
const INDOORS = Object.freeze({
  farTint: '#67e8f9',
  midTint: '#22d3ee',
  hazeTop: 'rgba(7, 10, 18, 0)',
  hazeMid: 'rgba(8, 145, 178, 0.14)',
  hazeBottom: 'rgba(6, 78, 99, 0.28)',
  bokehTint: '#a5f3fc',
  motif: 'towers'
});

// World-space span covered by cached depth buffers
const WORLD_SPAN_W = 2800;
const WORLD_SPAN_H = 820;

// Deterministic foreground bokeh descriptors (12 motes, zero runtime allocs)
const FOREGROUND_MOTES = Object.freeze(
  Array.from({ length: 12 }, (_, i) => Object.freeze({
    baseX: -1180 + i * 212 + ((i * 73) % 65),
    baseY: -440 + ((i * 139) % 410),
    size: 28 + (i % 4) * 14,
    speedX: 11 + (i % 3) * 6,
    bobAmp: 8 + (i % 3) * 5,
    phase: i * 1.37,
    alpha: 0.075 + (i % 3) * 0.028
  }))
);

export function getDepthProfile2D(theme) {
  return PLACE_DISTANCES[theme] || INDOORS;
}

function defaultBufferFactory(width, height) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    return c;
  }
  if (typeof globalThis.OffscreenCanvas === 'function') {
    return new globalThis.OffscreenCanvas(width, height);
  }
  return null;
}

function paintDepthMotifSilhouettes(ctx, motif, profile, stageSeed, isMidLayer) {
  const tint = isMidLayer ? profile.midTint : profile.farTint;
  const count = isMidLayer ? 9 : 13;
  const stepX = WORLD_SPAN_W / count;
  const groundLocalY = WORLD_SPAN_H - 150;

  ctx.save();
  ctx.globalAlpha = isMidLayer ? 0.24 : 0.18;

  for (let i = 0; i < count; i++) {
    const hash = ((stageSeed * 37 + i * 97) & 0xffff);
    const cx = 90 + i * stepX + ((hash % 54) - 27);
    const w = (isMidLayer ? 130 : 175) + (hash % 85);
    const h = (isMidLayer ? 190 : 285) + ((hash >> 3) % 165);

    if (drawPlaceDistance(ctx, motif, cx, groundLocalY, w, h, i, isMidLayer)) {
      // drawn
    } else {
      // Distant towers / spires / monoliths
      ctx.fillStyle = tint;
      ctx.fillRect(cx - w * 0.34, groundLocalY - h * 0.82, w * 0.68, h * 0.82 + 40);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - w * 0.2, groundLocalY - h * 0.72, w * 0.4, 8);
    }
  }

  ctx.restore();
}

export class Depth2DRenderer {
  constructor(options = {}) {
    this.createCanvas = options.createCanvas || defaultBufferFactory;
    // Baked-plane identity, compared field by field (no per-frame key string)
    this.hasCachedStage = false;
    this.cachedStage = 0;
    this.cachedTheme = '';
    this.cachedTrophy = false;
    this.farCanvas = null;
    this.midCanvas = null;
    this.bokehCache = new Map();
    this.hazeGradCache = { ctx: null, theme: '', groundY: NaN, minY: NaN, grad: null };
  }

  invalidate() {
    this.hasCachedStage = false;
  }

  ensureStageBuffers(stageManager) {
    const stage = stageManager.currentStage;
    const theme = stageManager.theme;
    const trophy = Boolean(stageManager.isTrophyRoom);
    if (
      this.hasCachedStage &&
      Object.is(this.cachedStage, stage) &&
      this.cachedTheme === theme &&
      this.cachedTrophy === trophy &&
      this.farCanvas &&
      this.midCanvas
    ) {
      return true;
    }

    const farScale = 0.45;
    const midScale = 0.6;
    const farW = Math.round(WORLD_SPAN_W * farScale);
    const farH = Math.round(WORLD_SPAN_H * farScale);
    const midW = Math.round(WORLD_SPAN_W * midScale);
    const midH = Math.round(WORLD_SPAN_H * midScale);

    if (!this.farCanvas) this.farCanvas = this.createCanvas(farW, farH);
    if (!this.midCanvas) this.midCanvas = this.createCanvas(midW, midH);
    if (!this.farCanvas || !this.midCanvas) {
      return false;
    }

    const profile = getDepthProfile2D(stageManager.theme);
    const seed = (stageManager.currentStage || 1) * 13 + (stageManager.isTrophyRoom ? 99 : 0);

    this._bakeBlurredPlane(this.farCanvas, farScale, 3.4, profile, seed, false);
    this._bakeBlurredPlane(this.midCanvas, midScale, 1.5, profile, seed + 7, true);
    this.cachedStage = stage;
    this.cachedTheme = theme;
    this.cachedTrophy = trophy;
    this.hasCachedStage = true;
    return true;
  }

  _bakeBlurredPlane(canvas, scale, blurPx, profile, seed, isMidLayer) {
    const bctx = canvas.getContext?.('2d');
    if (!bctx) return;

    bctx.save();
    bctx.setTransform?.(1, 0, 0, 1, 0, 0);
    bctx.clearRect(0, 0, canvas.width, canvas.height);
    bctx.scale(scale, scale);

    if ('filter' in bctx) {
      // Sharp first, then one blur over the whole plane: a blur for every shape took over a
      // second on a stage with hundreds of them.
      const sharp = this.createCanvas(canvas.width, canvas.height);
      const sctx = sharp?.getContext?.('2d');
      if (sctx) {
        sctx.scale(scale, scale);
        paintDepthMotifSilhouettes(sctx, profile.motif, profile, seed, isMidLayer);
        bctx.setTransform?.(1, 0, 0, 1, 0, 0);
        bctx.filter = `blur(${blurPx}px)`;
        bctx.drawImage(sharp, 0, 0);
      } else {
        bctx.filter = `blur(${blurPx}px)`;
        paintDepthMotifSilhouettes(bctx, profile.motif, profile, seed, isMidLayer);
      }
      bctx.filter = 'none';
    } else {
      // Multi-tap soft kernel fallback for environments without Canvas2D filter
      const offsets = [
        [-blurPx, 0],
        [blurPx, 0],
        [0, -blurPx],
        [0, blurPx],
        [0, 0]
      ];
      for (let i = 0; i < offsets.length; i++) {
        bctx.save();
        bctx.globalAlpha = 0.26;
        bctx.translate(offsets[i][0], offsets[i][1]);
        paintDepthMotifSilhouettes(bctx, profile.motif, profile, seed, isMidLayer);
        bctx.restore();
      }
    }

    bctx.restore();
  }

  _getBokehSprite(tint) {
    let sprite = this.bokehCache.get(tint);
    if (sprite !== undefined) return sprite;

    const canvas = this.createCanvas(64, 64);
    if (!canvas) {
      this.bokehCache.set(tint, null);
      return null;
    }
    const sctx = canvas.getContext?.('2d');
    if (!sctx) {
      this.bokehCache.set(tint, null);
      return null;
    }

    sctx.clearRect(0, 0, 64, 64);
    const grad = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, tint);
    grad.addColorStop(0.45, tint);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    sctx.globalAlpha = 0.85;
    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.arc(32, 32, 30, 0, Math.PI * 2);
    sctx.fill();

    this.bokehCache.set(tint, canvas);
    return canvas;
  }

  drawBackgroundDepthPlanes(ctx, stageManager, camera, groundY, reducedEffects = false) {
    const theme = stageManager.theme;
    const profile = getDepthProfile2D(theme);
    const camX = Number.isFinite(camera?.x) ? camera.x : 0;
    const camY = Number.isFinite(camera?.y) ? camera.y : -140;
    const openEdge = isOpenEdgeTheme(theme);
    const minX = stageManager.bounds?.minX ?? -1000;
    const maxX = stageManager.bounds?.maxX ?? 1000;
    const minY = stageManager.bounds?.minY ?? -620;

    const hasBuffers = this.ensureStageBuffers(stageManager);

    ctx.save();
    // Clip enclosed rooms cleanly above groundY so blurred far buildings never bleed onto the floor line
    if (!openEdge && typeof ctx.beginPath === 'function' && typeof ctx.clip === 'function') {
      ctx.beginPath();
      ctx.rect(minX + 2, minY - 300, (maxX - minX) - 4, (groundY - 3) - (minY - 300));
      ctx.clip();
    }

    const farShiftX = camX * (1 - DEPTH_PARALLAX.FAR);
    const farShiftY = (camY + 180) * 0.42;
    const destY = groundY - (WORLD_SPAN_H - 150);

    if (hasBuffers) {
      // Plane 1: Deep-blurred Far Horizon (0.28x camera speed)
      ctx.drawImage(
        this.farCanvas,
        -WORLD_SPAN_W * 0.5 + farShiftX,
        destY + farShiftY,
        WORLD_SPAN_W,
        WORLD_SPAN_H
      );

      // Plane 2: Soft-blurred Mid-Distance (0.56x camera speed)
      if (!reducedEffects) {
        const midShiftX = camX * (1 - DEPTH_PARALLAX.MID);
        const midShiftY = (camY + 180) * 0.22;
        ctx.drawImage(
          this.midCanvas,
          -WORLD_SPAN_W * 0.5 + midShiftX,
          destY + midShiftY,
          WORLD_SPAN_W,
          WORLD_SPAN_H
        );
      }
    } else {
      // Headless / no-DOM lightweight fallback
      ctx.save();
      ctx.translate(-WORLD_SPAN_W * 0.5 + farShiftX, destY + farShiftY);
      paintDepthMotifSilhouettes(ctx, profile.motif, profile, stageManager.currentStage || 1, false);
      ctx.restore();
    }

    // Plane 3: Atmospheric Aerial Perspective Haze Veil near the horizon
    let hazeGrad = this.hazeGradCache.grad;
    if (
      this.hazeGradCache.ctx !== ctx ||
      this.hazeGradCache.theme !== theme ||
      this.hazeGradCache.groundY !== groundY ||
      this.hazeGradCache.minY !== minY
    ) {
      hazeGrad = ctx.createLinearGradient(0, minY, 0, groundY + (openEdge ? 220 : 0));
      hazeGrad.addColorStop(0, profile.hazeTop);
      hazeGrad.addColorStop(0.58, profile.hazeMid);
      hazeGrad.addColorStop(1, profile.hazeBottom);
      this.hazeGradCache.ctx = ctx;
      this.hazeGradCache.theme = theme;
      this.hazeGradCache.groundY = groundY;
      this.hazeGradCache.minY = minY;
      this.hazeGradCache.grad = hazeGrad;
    }
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(minX - 1200, minY - 200, (maxX - minX) + 2400, (groundY - minY) + (openEdge ? 460 : 200));

    ctx.restore();
  }

  drawPlatformDepthShadows(ctx, platforms) {
    if (!Array.isArray(platforms) || platforms.length === 0) return;
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.30)';
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (!p || p.broken) continue;
      const halfW = (p.width || 68) * 0.5;
      const topY = p.y - (p.height || 20);
      ctx.fillRect(p.x - halfW + 7, topY + 7, p.width || 68, p.height || 20);
    }
    ctx.restore();
  }

  // One contact shadow (a method, so drawing shadows creates no closure per frame).
  _castContactShadow(ctx, ent, baseRadius, platforms, groundY, openEdge) {
    if (!ent || ent.isDead) return;
    if (openEdge && Math.abs(ent.x) > 980 && ent.y > groundY + 4) return;

    // Nearest supporting surface directly beneath the entity (smallest topY >= ent.y - 4)
    let bestSurfaceY = openEdge && Math.abs(ent.x) > 980 ? Infinity : groundY;
    if (Array.isArray(platforms)) {
      for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        if (!p || p.broken) continue;
        const halfW = (p.width || 68) * 0.5;
        const topY = p.y - (p.height || 20);
        if (ent.x >= p.x - halfW && ent.x <= p.x + halfW && topY >= ent.y - 4 && topY < bestSurfaceY) {
          bestSurfaceY = topY;
        }
      }
    }
    if (!Number.isFinite(bestSurfaceY)) return;

    const elevation = Math.max(0, bestSurfaceY - ent.y);
    if (elevation > 420) return;

    const shrink = Math.max(0.32, 1 - elevation / 440);
    const rx = baseRadius * shrink;
    const ry = Math.max(2.5, rx * 0.24);
    ctx.globalAlpha = 0.36 * shrink;
    ctx.beginPath();
    ctx.ellipse(ent.x, bestSurfaceY + 1.5, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawEntityContactShadows(ctx, player, allyList, enemyList, platforms, groundY, openEdge = false) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';

    if (Array.isArray(enemyList)) {
      for (let i = 0; i < enemyList.length; i++) {
        const z = enemyList[i];
        this._castContactShadow(ctx, z, z?.isBoss ? 42 : 20, platforms, groundY, openEdge);
      }
    }
    if (Array.isArray(allyList)) {
      for (let i = 0; i < allyList.length; i++) {
        this._castContactShadow(ctx, allyList[i], 18, platforms, groundY, openEdge);
      }
    }
    if (player) {
      this._castContactShadow(ctx, player, 22, platforms, groundY, openEdge);
    }

    ctx.restore();
  }

  drawForegroundBokeh(ctx, stageManager, camera, groundY, reducedEffects = false) {
    if (reducedEffects || stageManager.crowdedRender) return;
    if ((stageManager.whiteVoidProgress || 0) > 0.55) return;

    const profile = getDepthProfile2D(stageManager.theme);
    const tint = placeMotes(stageManager.theme) || profile.bokehTint;
    const sprite = this._getBokehSprite(tint);
    const camX = Number.isFinite(camera?.x) ? camera.x : 0;
    const camY = Number.isFinite(camera?.y) ? camera.y : -140;
    const t = stageManager.stageTime || 0;

    // Foreground moves FASTER than camera (1.28x parallax -> -0.28 * camX world offset)
    const foreShiftX = camX * (1 - DEPTH_PARALLAX.FOREGROUND);
    const foreShiftY = (camY + 160) * -0.16;

    ctx.save();
    for (let i = 0; i < FOREGROUND_MOTES.length; i++) {
      const m = FOREGROUND_MOTES[i];
      const wrappedX = -1300 + ((((m.baseX + t * m.speedX) + 1300) % 2600) + 2600) % 2600;
      const wx = wrappedX + foreShiftX;
      const wy = groundY + m.baseY + Math.sin(t * 1.4 + m.phase) * m.bobAmp + foreShiftY;

      ctx.globalAlpha = m.alpha;
      if (sprite) {
        ctx.drawImage(sprite, wx - m.size, wy - m.size, m.size * 2, m.size * 2);
      } else {
        ctx.fillStyle = tint;
        ctx.beginPath();
        ctx.arc(wx, wy, m.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

export const depth2d = new Depth2DRenderer();
