// The giant screen behind the stages. Each room paints its far wall on it (place_walls.js).
// The camera mostly sees the lower half, so each scene keeps its subject there; the mission
// lies on the floor by the doors (floor_note3d.js). arena3d.js repaints the screen only when
// the stage changes.
import { paintPlaceWall } from './place_walls.js?v=2.0';
import { PLACE_LOOKS } from './place_looks.js?v=1.4';

const PLACE_WALLS = Object.fromEntries(Object.entries(PLACE_LOOKS).map(([theme, { back, frame, air, title }]) => [theme, { back, frame, air, title, paint: paintPlaceWall(theme) }]));

/** theme -> { back: screen colour, frame: bezel hex, air: sky and fog hex, title: heading colour, paint }. */
export const STORY_MONITORS = Object.freeze(PLACE_WALLS);

/** The story monitor for a stage, or null when the theme has a landscape of its own. */
export function getStoryMonitor(theme) {
  return STORY_MONITORS[theme] || null;
}

export function drawStoryMonitor(ctx, w, h, sm) {
  const look = getStoryMonitor(sm.theme) || STORY_MONITORS.desktop;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = look.back;
  ctx.fillRect(0, 0, w, h);
  look.paint(ctx, w, h);
}
