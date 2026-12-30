// The Doorman: a heavy who took the door along that he never let anybody through. In 2D he
// is drawn here; models3d.js builds him from the same drawing. How he fights, and that a
// weapon takes the door off him, is in fight_questions.js.
import { INK, at, disc, rect, word } from './pen.js?v=1.0';

export const DOOR_LIES = 2.6; // s a broken door stays on the floor
const FADE = 0.5;

/** The door, 48 x 98, its foot in the middle at (0, 0). A blow it stops lights it up. */
export function drawDoor(c, flash = false, facing = 1) {
  rect(c, -24, -98, 48, 98, flash ? '#ffffff' : '#8a4b2b', 3.5, INK, 4);
  const panel = flash ? '#ffe9d0' : '#a8623c';
  rect(c, -19, -92, 38, 36, panel, 2.4, INK, 3);
  rect(c, -19, -42, 38, 34, panel, 2.4, INK, 3);
  rect(c, -15, -88, 30, 14, '#ffe9b8', 2, INK, 2);
  c.save();
  c.scale(facing, 1); // it reads the right way round whichever way he looks
  word(c, 'NOPE', 0, -80.5, "900 9.5px 'Bungee', Impact, sans-serif", '#c02234');
  c.restore();
  disc(c, 0, -66, 3.4, '#2b3a46', 2);
  rect(c, -10, -52, 20, 5, '#f0bd52', 1.8);
  disc(c, -18, -48, 4, '#f0bd52', 2.2);
  for (const y of [-86, -16]) rect(c, 20, y, 9, 10, '#c9a04a', 2);
}
/** A bellhop's cap; (0, 0) is where it sits on the head. */
export function drawCap(c) {
  rect(c, -14, -16, 28, 14, '#b3283c', 3, INK, 4);
  rect(c, -17, -5, 34, 6, '#f0bd52', 2.4, INK, 3);
  disc(c, 0, -9, 2.6, '#f0bd52', 1.6);
}

function wearCap(c, bones, state, front) {
  if (!front) return;
  c.shadowBlur = 0;
  at(c, bones.head.x, bones.head.y - (bones.headRadius || 13) + 3, () => drawCap(c), 0.86, 0.08);
}

/** Called where the other kinds draw their silhouettes, in the coordinates of the stage. */
export function drawDoorman(c, z) {
  if (z.renderer && !z.renderer.gear) z.renderer.gear = wearCap;
  c.save();
  c.lineJoin = c.lineCap = 'round';
  if (z.hasShield) {
    at(c, z.x, z.y, () => {
      c.scale(z.facing, 1);
      at(c, 27, 2, () => drawDoor(c, z.shieldFlashTimer > 0, z.facing), 0.82, 0.05);
    });
  } else if (z._door) {
    const age = z.animTimer - z._door.since;
    if (age < DOOR_LIES) {
      const fall = Math.min(1, age / 0.28);
      c.globalAlpha *= Math.min(1, (DOOR_LIES - age) / FADE);
      at(c, z._door.x, z._door.y + 3, () => {
        c.scale(z._door.facing, 1 - fall * 0.62);
        c.rotate(fall * 1.5);
        drawDoor(c, false, z._door.facing);
      }, 0.82);
    }
  }
  c.restore();
}

/** The door comes off: it falls where he stood. */
export function dropDoor(z) {
  if (z.type === 'doorman') z._door = { x: z.x + z.facing * 18, y: z.y, facing: z.facing, since: z.animTimer || 0 };
}
