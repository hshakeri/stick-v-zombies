// ============================================================================
// Attack-warning colours for both editions, with a colour-blind-safe set.
//
// The default warnings code danger by hue: red floor rings and lasers, a "!"
// that turns from yellow to red as a hit nears, and boss rings in magenta,
// cyan and orange. Red on a dark or red floor is the hardest colour to see
// with protanopia, and a yellow-to-red change is close to invisible with
// red-green colour blindness.
//
// The colour-blind set (from the Okabe-Ito palette) draws every danger zone
// in bright yellow with a near-black outline, marks secondary spots (where a
// boss will land or arrive) in sky blue, and turns the "!" from yellow to sky
// blue. Yellow and sky blue stay apart under every common colour-vision
// deficiency, and the outline keeps a zone readable on any floor colour.
//
// Drawing code reads telegraphPalette() each frame; 3D materials listen with
// onTelegraphPaletteChange().
// ============================================================================

export const TELEGRAPH_PALETTE_SETTING = 'telegraphPalette';

const DEFAULT_BOSS_RINGS = Object.freeze({
  ender_dragon: '#e879f9',
  mutated_enderman: '#e879f9',
  warden_boss: '#22d3ee'
});

export const TELEGRAPH_PALETTES = Object.freeze({
  default: Object.freeze({
    id: 'default',
    label: 'Default',
    ring: (type) => DEFAULT_BOSS_RINGS[type] || '#f97316',
    accent: '#22d3ee',
    outline: null,
    laser: '#ff2244',
    laserGlow: '#ff5577',
    alertEarly: '#ffd400',
    alertLate: '#ff2d55',
    stompFill: '#f97316',
    stompRing: '#ef4444',
    stompInner: '#facc15',
    caution: '#facc15',
    ring3D: 0xff2244,
    teleport3D: 0xff0033,
    beacon3D: 0x22d3ee,
    ghost3D: 0xe879f9,
    laser3D: 0xff1744
  }),
  colorblind: Object.freeze({
    id: 'colorblind',
    label: 'Colour-blind safe',
    ring: () => '#ffd400',
    accent: '#56b4e9',
    outline: '#101014',
    laser: '#ffd400',
    laserGlow: '#fff1a6',
    alertEarly: '#ffd400',
    alertLate: '#56b4e9',
    stompFill: '#ffd400',
    stompRing: '#ffd400',
    stompInner: '#56b4e9',
    caution: '#ffd400',
    ring3D: 0xffd400,
    teleport3D: 0x56b4e9,
    beacon3D: 0x56b4e9,
    ghost3D: 0x56b4e9,
    laser3D: 0xffd400
  })
});

let current = TELEGRAPH_PALETTES.default;
const listeners = new Set();

/** The palette warnings are drawn in right now. */
export function telegraphPalette() {
  return current;
}

/** Switches palette ('default' or 'colorblind'; anything else means default). */
export function setTelegraphPalette(id) {
  const next = TELEGRAPH_PALETTES[id] || TELEGRAPH_PALETTES.default;
  if (next === current) return current;
  current = next;
  for (const fn of listeners) {
    try {
      fn(current);
    } catch (err) {
      console.error('telegraph palette listener failed', err);
    }
  }
  return current;
}

/** Calls fn(palette) whenever the palette changes; returns an unsubscribe. */
export function onTelegraphPaletteChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Strokes the current path in `color`, under a darker, wider outline when the
 * palette has one (the colour-blind set), so the shape reads on any floor.
 */
export function strokeTelegraph(ctx, color, lineWidth, palette = current) {
  if (palette.outline) {
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = Math.min(1, alpha + 0.1);
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = lineWidth + 3;
    ctx.stroke();
    ctx.globalAlpha = alpha;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}
