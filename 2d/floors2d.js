// The readout in the floor of the indoor stages: pieces of the key, and the time of the run.
// The ground itself comes with each room (places2d.js).

/** [viewX0, viewX1] is the visible world span; leave it out to paint it in any case. */
export function drawStageFloor2D(manager, ctx, groundY, viewX0 = -Infinity, viewX1 = Infinity) {
  const { maxX } = manager.bounds;
  if (viewX1 < maxX - 190 || viewX0 > maxX) return;
  ctx.save();
  const seconds = Math.floor(manager.stageTime || 0);
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const cleared = manager.currentStage - (manager.isObjectiveComplete ? 0 : 1);
  const pieces = cleared < 5 ? 0 : (cleared < 10 ? 1 : (cleared < 11 ? 2 : 3));
  ctx.fillStyle = 'rgba(6, 12, 22, 0.82)';
  ctx.fillRect(maxX - 190, groundY + 8, 180, 25);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`KEY ${pieces}/3 | RUN ${clock}`, maxX - 20, groundY + 25);
  ctx.restore();
}
