// ============================================================================
// Where the HUD is. The panels are page elements above the canvas, so a speech
// bubble under one cannot be read. This measures the ones on show a few times a
// second, in canvas pixels, and the bubble layout keeps clear of them.
// ============================================================================
const PANELS = '.hud-player-stats, .wave-badge, .hud-score-box, .hud-skills, .hud-allies, .hud-quick-buttons, '
  + '#rule-chip, #first-lesson, #mission-strip.active, #hud-combo.active, #boss-health-box, .d-pad, .stick, .action-pad, .touch-utility-controls';
export const MEASURE_MS = 250;

/**
 * @param {object} opts { canvas: the canvas the bubbles are drawn on, doc, now }
 * @returns {(width: number, height: number) => Array<{left, top, right, bottom}>} the panels,
 *   in the same units as the width and height given
 */
export function createHudSpace({ canvas, doc = globalThis.document, now = () => globalThis.performance?.now?.() ?? Date.now() }) {
  const rects = [];
  let measuredAt = -Infinity;
  let measuredFor = '';
  return function hudRects(width, height) {
    if (!doc?.querySelectorAll || !canvas?.getBoundingClientRect) return rects;
    const t = now();
    const size = `${width}x${height}`;
    if (t - measuredAt < MEASURE_MS && size === measuredFor) return rects;
    measuredAt = t;
    measuredFor = size;
    rects.length = 0;
    const view = canvas.getBoundingClientRect();
    if (!(view.width > 0 && view.height > 0)) return rects;
    const sx = width / view.width;
    const sy = height / view.height;
    for (const el of doc.querySelectorAll(PANELS)) {
      const r = el.getBoundingClientRect();
      if (!(r.width > 8 && r.height > 8)) continue;
      rects.push({ left: (r.left - view.left) * sx, top: (r.top - view.top) * sy, right: (r.right - view.left) * sx, bottom: (r.bottom - view.top) * sy });
    }
    return rects;
  };
}
