// The mission of a stage on a sheet of paper: the chapter, what to do, whom to beat and the
// next trace. One drawing for both editions: pinned to the far wall in 2D (2d/places2d.js),
// taped to the floor by the doors in 3D (floor_note3d.js).
import { drawIcon } from './icons.js?v=1.1';
import { INK, disc, poly, rect, word } from './pen.js?v=1.1';
import { CHAPTERS, ROUTE } from './route.js?v=1.9';

const SMALL = "'Trebuchet MS', sans-serif";

/** { w, h, draw(c, tape) }, or null when the stage has no mission. draw starts at the sheet's top left corner. */
export function missionNote(stages) {
  const beat = stages?.campaignBeat;
  if (!beat?.mission) return null;
  const { mission, bossLabel, clue } = beat;
  const scene = stages.isTrophyRoom ? null : ROUTE[stages.currentStage - 1];
  const chapter = scene ? CHAPTERS[scene.chapter - 1].name : beat.act || '';
  const lines = [bossLabel && ['target', bossLabel, '#c0303f'], clue && ['eye', clue, '#4b4563']].filter(Boolean);
  const w = Math.ceil(Math.max(170, mission.length * 11.4 + 30, ...lines.map(([, text]) => text.length * 7.5 + 62)));
  const h = 58 + lines.length * 23;
  return {
    w,
    h,
    draw(c, tape = false) {
      rect(c, 0, 0, w, h, '#fffaf0', 2.6, INK, tape ? 3 : 8);
      word(c, chapter, 15, 19, `bold 11px ${SMALL}`, '#8d7f9e', 'left');
      word(c, mission, 15, 39, "400 15px 'Bungee', Impact, sans-serif", INK, 'left');
      lines.forEach(([icon, text, color], i) => {
        drawIcon(c, icon, 25, 63 + i * 23, 19);
        word(c, text, 41, 63.5 + i * 23, `bold 12px ${SMALL}`, color, 'left');
      });
      if (!tape) disc(c, w / 2, 0, 6, '#ff5d5d', 2.4);
      else for (const [x, y, s] of [[0, 0, 1], [w, 0, -1], [0, h, -1], [w, h, 1]]) poly(c, [x - 15, y + 7 * s, x - 7, y + 15 * s, x + 15, y - 7 * s, x + 7, y - 15 * s], 'rgba(255, 198, 90, 0.92)');
    }
  };
}
