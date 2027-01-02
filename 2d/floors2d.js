// The tag in the floor beside the way out: pieces of the key, and the time of the run.
// The ground itself comes with each room (places2d.js).
import { drawKeyTag } from './doors2d.js?v=1.1';

/** [viewX0, viewX1] is the visible world span; leave it out to paint it in any case. */
export function drawStageFloor2D(manager, ctx, groundY, viewX0 = -Infinity, viewX1 = Infinity) {
  const { maxX } = manager.bounds;
  if (viewX1 < maxX - 190 || viewX0 > maxX) return;
  const seconds = Math.floor(manager.stageTime || 0);
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const cleared = manager.currentStage - (manager.isObjectiveComplete ? 0 : 1);
  const pieces = cleared < 5 ? 0 : (cleared < 10 ? 1 : (cleared < 11 ? 2 : 3));
  drawKeyTag(ctx, maxX - 10, groundY + 8, pieces, clock);
}
