// Pictures the shaped rooms (room_shapes.js) share between both editions.
import { INK, rect } from './pen.js?v=1.1';

export const DRAWER = 74; // px high, 132 wide
/** The front of the shelves that close the vault in: drawers, floor to ceiling. */
export function drawers(s, w, h) {
  rect(s, 0, 0, w, h, '#2a3d4c');
  for (let y = 0, k = 0; y < h; y += DRAWER, k++) {
    for (let x = 0, i = 0; x < w; x += 132, i++) {
      rect(s, x + 3, y + 3, 126, DRAWER - 6, (i + k) % 3 ? '#4a6678' : '#56758a', 3, INK, 4);
      rect(s, x + 7, y + 6, 118, 5, '#7fa0b3', 0, INK, 2);
      rect(s, x + 40, y + 20, 52, 17, '#f3e6c0', 2.4);
      rect(s, x + 50, y + 48, 32, 8, '#e2b24a', 2.4, INK, 3);
    }
  }
}

/** What fills a room from below. */
export const FILLS = Object.freeze({
  lava: Object.freeze({ body: 'rgba(255, 106, 26, 0.82)', crest: '#ffd24a', mark: '#ffb02e' }),
  erased: Object.freeze({ body: 'rgba(250, 246, 236, 0.94)', crest: '#ff9cb8', mark: '#ff9cb8' })
});
export const TIDE_LEVEL = 40; // px: a zone that reaches higher fills the room

/** Whoever is still down there has to see themselves: then it is thinner. */
export const inTide = (z, player, groundY) => !(z.warn > 0) && player && player.y > groundY - tideHeight(z) + 8;

/** How high a tide stands right now, in px above the ground. */
export function tideHeight(z) {
  if (z.warn > 0) return 34 * (1 - z.warn / z.full); // it is already coming up through the cracks
  const up = Math.max(0, Math.min(1, (z.age - z.full) / 0.45));
  const down = z.hold < 0.5 ? Math.max(0, z.hold / 0.5) : 1;
  return z.level * (1 - (1 - up) ** 2) * down;
}
