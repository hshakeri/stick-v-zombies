// ============================================================================
// The giant monitor behind the stages. Our own places paint their far wall on it
// (place_walls.js); the Zero-Day Mainframe and the trophy room have scenes here.
//
// The camera mostly sees the lower half of the screen, so each scene keeps its
// subject there. The heading at the top is for looking up and for wide shots.
// arena3d.js repaints this only when the stage or the mission changes.
// ============================================================================

import { paintPlaceWall } from './place_walls.js?v=1.3';
import { PLACE_LOOKS } from './place_looks.js?v=1.2';

const HEADER_H = 128;

function poly(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function stickman(ctx, x, y, size, step, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.09;
  const swing = Math.sin(step) * size * 0.2;
  ctx.beginPath();
  ctx.arc(x, y - size * 0.86, size * 0.14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - size * 0.72); ctx.lineTo(x, y - size * 0.36);
  ctx.moveTo(x - swing, y); ctx.lineTo(x, y - size * 0.36); ctx.lineTo(x + swing, y);
  ctx.moveTo(x - size * 0.2, y - size * 0.5 + swing * 0.5); ctx.lineTo(x, y - size * 0.66); ctx.lineTo(x + size * 0.2, y - size * 0.5 - swing * 0.5);
  ctx.stroke();
}

// Zero-Day: the desktop itself, selected and pulled out of shape.
function zeroDay(ctx, w, h) {
  ctx.fillStyle = 'rgba(103, 232, 249, 0.09)';
  for (let y = 138; y < h; y += 14) ctx.fillRect(0, y, w, 4);
  ctx.fillStyle = '#0c2740';
  poly(ctx, [230, 180, 820, 150, 760, 392, 300, 372]);
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(210, 146, 630, 250);
  ctx.setLineDash([]);
  ctx.fillStyle = '#e9fdff';
  for (const x of [210, 525, 840]) for (const y of [146, 271, 396]) ctx.fillRect(x - 8, y - 8, 16, 16);
  ctx.strokeStyle = '#e9fdff';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.arc(525, 232, 34, 0, Math.PI * 2);
  ctx.moveTo(525, 268); ctx.lineTo(525, 356);
  ctx.moveTo(470, 300); ctx.lineTo(525, 288); ctx.lineTo(580, 300);
  ctx.stroke();
}

// The gallery wall.
function trophy(ctx, w, h) {
  for (let i = 0; i < 6; i++) {
    const x = 36 + i * 166;
    ctx.fillStyle = '#d6a92c';
    ctx.fillRect(x, 158, 128, 158);
    ctx.fillStyle = '#0c2750';
    ctx.fillRect(x + 10, 168, 108, 138);
    stickman(ctx, x + 64, 296, 104, i * 0.9, ['#ff8a22', '#ff3344', '#2299ff', '#ffcc00', '#33dd66', '#a855f7'][i]);
  }
  ctx.fillStyle = '#8c6a16';
  ctx.fillRect(0, h - 84, w, 10);
  ctx.fillStyle = '#e8edf7';
  ctx.fillRect(0, h - 74, w, 74);
}

const PLACE_WALLS = Object.fromEntries(Object.entries(PLACE_LOOKS).map(([theme, { back, frame, air, title }]) => [theme, { back, frame, air, title, paint: paintPlaceWall(theme) }]));

/** theme -> { back: screen colour, frame: bezel hex, air: sky and fog hex, title: heading colour, paint }. */
export const STORY_MONITORS = Object.freeze({
  ...PLACE_WALLS,
  zero_day: { back: '#060a14', frame: 0x0b2b38, air: 0x060a14, title: '#67e8f9', paint: zeroDay },
  trophy: { back: '#071c3c', frame: 0xd6a92c, air: 0x041838, title: '#ffd54a', paint: trophy }
});

/** The story monitor for a stage, or null when the theme has a landscape of its own. */
export function getStoryMonitor(theme) {
  return STORY_MONITORS[theme] || null;
}

export function drawStoryMonitor(ctx, w, h, sm, keyPieces) {
  const look = getStoryMonitor(sm.theme) || STORY_MONITORS.zero_day;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = look.back;
  ctx.fillRect(0, 0, w, h);
  look.paint(ctx, w, h);

  const beat = sm.campaignBeat || {};
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(4, 8, 16, 0.72)';
  ctx.fillRect(0, 0, w, HEADER_H);
  ctx.fillStyle = look.title;
  ctx.font = 'bold 21px monospace';
  ctx.fillText(`${beat.act || 'ACT I'} // STAGE ${sm.currentStage}: ${String(sm.stageName || '').toUpperCase()}`, 28, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 32px monospace';
  ctx.fillText(beat.mission || sm.stageName || '', 28, 72);
  ctx.font = 'bold 22px monospace';
  if (beat.bossLabel) {
    ctx.fillStyle = '#ffea00';
    ctx.fillText(`⚠ BOSS: ${beat.bossLabel}`, 28, 108);
  } else if (beat.clue) {
    ctx.fillStyle = look.title;
    ctx.fillText(`TRACE // ${beat.clue}`, 28, 108);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffea00';
  ctx.fillText(`RESTORE.KEY ${keyPieces}/3`, w - 28, 32);
}
