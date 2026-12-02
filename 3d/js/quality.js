// ============================================================================
// Adaptive quality governor (shared by the 2D and 3D editions).
//
// Watches a smoothed frame time. After a couple of seconds of slow frames it
// steps rendering cost down one tier; after a longer run of fast frames it
// steps back up. Every step down is verified: if frames are no faster a few
// seconds later (a 30 fps-capped display, battery saver, a background pane),
// the step is undone and that frame time is remembered as the floor, so a
// capped device keeps full quality. Effects: REDUCED pins the lowest tier.
// Each edition decides what a tier means (applyQualityTier in game3d.js and
// expansion2d.js).
// ============================================================================

export const QUALITY_SLOW_MS = 22;        // ~45 fps
export const QUALITY_FAST_MS = 17.5;      // ~57 fps
export const QUALITY_DOWN_AFTER = 2;      // seconds of slow frames before stepping down
export const QUALITY_UP_AFTER = 6;        // seconds of fast frames before stepping up
const MAX_UP_AFTER = 60;
const FLAP_WINDOW = 10;                   // stepping down this soon after stepping up backs off
const MAX_SAMPLE_MS = 50;                 // one long stall (tab switch, GC) must not drop quality
export const QUALITY_VERIFY_AFTER = 3;    // seconds after a step down to check that it helped
const MIN_GAIN = 0.9;                     // a step must cut frame time by at least 10% to stay
const FLOOR_MARGIN = 1.2;                 // after a no-gain step, only frames 20% slower than the floor count as slow

export class QualityGovernor {
  constructor({ maxTier = 3, onChange = null } = {}) {
    this.maxTier = maxTier;
    this.onChange = onChange;
    this.tier = 0;
    this.avgMs = 1000 / 60;
    this.slowTime = 0;
    this.fastTime = 0;
    this.upAfter = QUALITY_UP_AFTER;
    this.clock = 0;
    this.lastUpAt = -Infinity;
    this.pinned = false;
    this.pendingCheck = null;
    this.floorMs = 0;
  }

  /** Effects: REDUCED pins the cheapest tier; switching back resumes automatic control from full quality. */
  setPinnedLow(pinned) {
    const next = Boolean(pinned);
    if (next === this.pinned) return this.tier;
    this.pinned = next;
    this.slowTime = 0;
    this.fastTime = 0;
    this.pendingCheck = null;
    this.setTier(next ? this.maxTier : 0);
    return this.tier;
  }

  /** Feed one frame's duration in milliseconds; returns the current tier. */
  sample(frameMs) {
    if (!Number.isFinite(frameMs) || frameMs <= 0) return this.tier;
    const ms = Math.min(frameMs, MAX_SAMPLE_MS);
    const sec = ms / 1000;
    this.clock += sec;
    this.avgMs += (ms - this.avgMs) * 0.1;
    if (this.pinned) return this.tier;
    if (this.pendingCheck) {
      if (this.clock < this.pendingCheck.until) return this.tier;
      const { fromTier, baselineMs } = this.pendingCheck;
      this.pendingCheck = null;
      if (this.avgMs > baselineMs * MIN_GAIN) {
        // Cheaper rendering did not speed frames up: the limit is elsewhere. Undo it.
        this.floorMs = Math.max(this.floorMs, baselineMs);
        this.setTier(fromTier);
        return this.tier;
      }
    }
    if (this.avgMs > Math.max(QUALITY_SLOW_MS, this.floorMs * FLOOR_MARGIN)) {
      this.slowTime += sec;
      this.fastTime = 0;
    } else if (this.avgMs < QUALITY_FAST_MS) {
      this.fastTime += sec;
      this.slowTime = 0;
    } else {
      this.slowTime = 0;
      this.fastTime = 0;
    }
    if (this.slowTime >= QUALITY_DOWN_AFTER && this.tier < this.maxTier) {
      if (this.clock - this.lastUpAt < FLAP_WINDOW) this.upAfter = Math.min(MAX_UP_AFTER, this.upAfter * 2);
      this.pendingCheck = { fromTier: this.tier, baselineMs: this.avgMs, until: this.clock + QUALITY_VERIFY_AFTER };
      this.setTier(this.tier + 1);
    } else if (this.fastTime >= this.upAfter && this.tier > 0) {
      this.lastUpAt = this.clock;
      this.setTier(this.tier - 1);
    }
    return this.tier;
  }

  setTier(tier) {
    const next = Math.max(0, Math.min(this.maxTier, Math.round(tier) || 0));
    this.slowTime = 0;
    this.fastTime = 0;
    if (next === this.tier) return;
    this.tier = next;
    this.onChange?.(next);
  }
}

/**
 * Canvas 2D: a shadowBlur that always reads 0 and ignores writes, so the many
 * glow effects cost nothing on struggling devices. Undo with releaseShadowBlur.
 */
export function clampShadowBlur(ctx) {
  if (!ctx || Object.hasOwn(ctx, 'shadowBlur')) return;
  ctx.shadowBlur = 0;
  Object.defineProperty(ctx, 'shadowBlur', { configurable: true, get: () => 0, set: () => {} });
}

export function releaseShadowBlur(ctx) {
  if (ctx && Object.hasOwn(ctx, 'shadowBlur')) delete ctx.shadowBlur;
}
