// ============================================================================
// The giant monitor behind the stages. Each room paints its far wall on it
// (place_walls.js); the heading comes from here.
//
// The camera mostly sees the lower half of the screen, so each scene keeps its
// subject there. The heading at the top is for looking up and for wide shots.
// arena3d.js repaints this only when the stage or the mission changes.
// ============================================================================

import { drawIcon } from './icons.js?v=1.0';
import { paintPlaceWall } from './place_walls.js?v=1.9';
import { PLACE_LOOKS } from './place_looks.js?v=1.4';

const HEADER_H = 128;

const PLACE_WALLS = Object.fromEntries(Object.entries(PLACE_LOOKS).map(([theme, { back, frame, air, title }]) => [theme, { back, frame, air, title, paint: paintPlaceWall(theme) }]));

/** theme -> { back: screen colour, frame: bezel hex, air: sky and fog hex, title: heading colour, paint }. */
export const STORY_MONITORS = Object.freeze(PLACE_WALLS);

/** The story monitor for a stage, or null when the theme has a landscape of its own. */
export function getStoryMonitor(theme) {
  return STORY_MONITORS[theme] || null;
}

export function drawStoryMonitor(ctx, w, h, sm, keyPieces) {
  const look = getStoryMonitor(sm.theme) || STORY_MONITORS.desktop;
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
    ctx.fillText(`BOSS: ${beat.bossLabel}`, 60, 108);
    drawIcon(ctx, 'warning', 41, 100, 28);
  } else if (beat.clue) {
    ctx.fillStyle = look.title;
    ctx.fillText(`TRACE // ${beat.clue}`, 28, 108);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffea00';
  ctx.fillText(`RESTORE.KEY ${keyPieces}/3`, w - 28, 32);
}
