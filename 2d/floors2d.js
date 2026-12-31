// ============================================================================
// STICKMAN VS ZOMBIES — 2D stage floors
// The ground of the Zero-Day Mainframe (34) and of the trophy room, and the readout in
// the floor of the indoor stages: pieces of the key, and the time of the run. Every
// other stage paints its ground with its room (places2d.js, arenas2d.js).
//
// A floor is a 42 px strip under the fighters' feet and a body below it. Only
// the visible span [x0, x1] is painted. Everything is placed from fixed grids,
// so a floor holds still while the camera moves.
// ============================================================================

const STRIP_H = 42;
const BODY_H = 1000;
const ART_H = 210; // how far down the body carries detail; below it is out of view

/** Fill for the rows of a grid that touch [x0, x1]. */
function eachCell(x0, x1, size, offset, paint) {
  const first = Math.floor((x0 - offset) / size);
  const last = Math.ceil((x1 - offset) / size);
  for (let i = first; i < last; i++) paint(offset + i * size, i);
}

function base(ctx, x0, x1, groundY, body, strip, trim) {
  ctx.fillStyle = body;
  ctx.fillRect(x0, groundY, x1 - x0, BODY_H);
  ctx.fillStyle = strip;
  ctx.fillRect(x0, groundY, x1 - x0, STRIP_H);
  ctx.fillStyle = trim;
  ctx.fillRect(x0, groundY + STRIP_H - 2, x1 - x0, 2);
}

// 34: the stage itself has been selected with the Free Transform tool.
function transformFloor(ctx, groundY, x0, x1, manager, t) {
  base(ctx, x0, x1, groundY, '#05080f', '#0d1c2a', '#67e8f9');
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  eachCell(x0, x1, 48, 0, (x) => { ctx.moveTo(x, groundY + STRIP_H); ctx.lineTo(x, groundY + ART_H); });
  for (let y = groundY + STRIP_H; y <= groundY + ART_H; y += 48) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
  ctx.stroke();
  const { minX, maxX } = manager.bounds;
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -(t * 24) % 18;
  ctx.strokeRect(minX + 60, groundY + 8, maxX - minX - 120, 24);
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  ctx.fillStyle = '#e9fdff';
  for (const hx of [minX + 60, 0, maxX - 60]) {
    ctx.fillRect(hx - 5, groundY + 3, 10, 10);
    ctx.fillRect(hx - 5, groundY + 27, 10, 10);
  }
}

// Epilogue: marble and gold for the gallery.
function galleryFloor(ctx, groundY, x0, x1) {
  base(ctx, x0, x1, groundY, '#0c1c36', '#d9dfeb', '#ffd54a');
  for (let row = 0; row < 3; row++) {
    const y = groundY + STRIP_H + row * 58;
    eachCell(x0, x1, 116, (row % 2) * 58, (x, i) => {
      ctx.fillStyle = (i + row) % 2 ? '#1d3156' : '#16284a';
      ctx.fillRect(x, y, 114, 56);
    });
  }
  ctx.fillStyle = '#b9c3d6';
  eachCell(x0, x1, 116, 0, (x) => ctx.fillRect(x, groundY + 4, 2, 32));
}

export const STAGE_FLOORS_2D = Object.freeze({
  zero_day: transformFloor,
  trophy: galleryFloor
});

/**
 * Paint the floor of an indoor stage if it is one of ours, then the key and run-time readout.
 * [viewX0, viewX1] is the visible world span; leave it out to paint all of it.
 */
export function drawStageFloor2D(manager, ctx, groundY, viewX0 = -Infinity, viewX1 = Infinity) {
  const { minX, maxX } = manager.bounds;
  const x0 = Math.max(minX - 500, Math.floor(viewX0));
  const x1 = Math.min(maxX + 500, Math.ceil(viewX1));
  if (!(x1 > x0)) return;
  const t = manager.stageTime || 0;
  ctx.save();
  STAGE_FLOORS_2D[manager.theme]?.(ctx, groundY, x0, x1, manager, t);

  const seconds = Math.floor(t);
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
