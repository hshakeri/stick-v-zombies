// ============================================================================
// The two doors of a stage, in the 2D edition. The way in falls shut behind you; the way
// out has a padlock until the stage is done. Then the lock drops, the door opens, and the
// light of the next room falls on the floor. How they look is in 3d/js/doors.js.
// ============================================================================
import { DOOR_H, DOOR_W, INK, PAPER, doorLight, doorLook, doorMarks, doorPath, paintBeyond, paintFrame, paintKey, paintLeaf, paintLock } from '../3d/js/doors.js?v=1.1';
import { at, poly, rect, stamp, word } from '../3d/js/pen.js?v=1.1';

const OPENS = 0.55;  // s from shut to open
const SHUTS = 0.5;
const NEAR = 210;    // from here the locked door says so
const SHEET = 1.6;   // pixels for each unit of a stamped door
const clamp01 = (v) => Math.max(0, Math.min(1, v));
/** Past the end and back: a door has weight. */
const swingOut = (t) => { const k = clamp01(t) - 1; return 1 + 2.1 * k * k * k + 1.1 * k * k; };

function label(c, text, x, y, color, size = 13) {
  c.save();
  c.font = `900 ${size}px 'Bungee', Impact, sans-serif`;
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.lineWidth = 5;
  c.strokeStyle = INK;
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
  c.restore();
}

const PAD = 50; // room around a stamped door
const frameStamp = (c, look) => stamp(c, `door frame ${look.name}`, -PAD - 42, -190, DOOR_W + PAD * 2, 200, SHEET, (g) => { g.translate(PAD + 42, 190); paintFrame(g, look); });
const leafStamp = (c, look, mark) => stamp(c, `door leaf ${look.name} ${mark}`, -46, -DOOR_H - 4, DOOR_W + 8, DOOR_H + 8, SHEET, (g) => { g.translate(46, DOOR_H + 4); paintLeaf(g, look, mark); });

/** The leaf, `open` from 0 to 1. Its hinge is on the right; a slab rises, a lift parts. */
function drawLeaf(c, look, mark, open) {
  if (look.how === 'swing') {
    const turn = open * 1.28; // radians towards us
    c.save();
    c.transform(Math.cos(turn), Math.sin(turn) * 0.13, 0, 1 - open * 0.045, 42 - 42 * Math.cos(turn), -42 * Math.sin(turn) * 0.13);
    if (open > 0.02) { // its edge, and the side that is in the shade now
      poly(c, [-42, -4, -42, -DOOR_H + 34, -42 - 9 * open, -DOOR_H + 36, -42 - 9 * open, -2], look.edge, 2.6);
    }
    leafStamp(c, look, mark);
    if (open > 0.02) poly(c, doorPath(look.top), `rgba(16, 18, 40, ${(open * 0.3).toFixed(3)})`);
    c.restore();
    return;
  }
  c.save();
  c.beginPath();
  c.rect(-42, -DOOR_H, DOOR_W, DOOR_H);
  c.clip();
  if (look.how === 'rise') at(c, 0, -open * (DOOR_H - 13), () => leafStamp(c, look, mark));
  else for (const side of [-1, 1]) {
    c.save();
    c.translate(side * open * 37, 0);
    c.beginPath();
    c.rect(side < 0 ? -44 : 0, -DOOR_H - 2, 44, DOOR_H + 4);
    c.clip();
    leafStamp(c, look, mark);
    c.restore();
  }
  c.restore();
}

/** The next room, as far as one can see it: its light, and dust in it. */
function drawLight(c, look, color, open, t, calm) {
  poly(c, doorPath(look.top), '#0e1020');
  if (open <= 0) return;
  c.save();
  c.globalAlpha *= clamp01(open * 1.6);
  poly(c, doorPath(look.top), color);
  c.clip();
  paintBeyond(c, color);
  c.fillStyle = '#ffffff';
  for (let i = 0; i < 7; i++) {
    const rise = calm ? (i * 0.37) % 1 : (t * 0.16 + i * 0.37) % 1;
    c.globalAlpha = open * Math.sin(rise * Math.PI) * 0.9;
    c.beginPath();
    c.arc(-30 + ((i * 23) % 60) + (calm ? 0 : Math.sin(t * 1.4 + i) * 5), -8 - rise * 112, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/**
 * One door with its feet at (x, foot).
 * @param {object} d { look, mark, light, open: 0..1, age: s since it was unlocked or -1, lock: bool, t, calm, shake }
 */
export function drawDoor2D(c, x, foot, { look, mark = 0, light = '#ffffff', open = 0, age = -1, lock = false, t = 0, calm = false, shake = 0 }) {
  c.save();
  c.translate(x, foot);
  c.lineJoin = c.lineCap = 'round';
  if (open > 0) { // on the floor in front
    c.save();
    c.globalAlpha *= open * 0.5;
    poly(c, [-42, 1, 42, 1, 74, 15, -92, 15], light);
    c.restore();
  }
  frameStamp(c, look);
  drawLight(c, look, light, open, t, calm);
  drawLeaf(c, look, mark, open);
  poly(c, doorPath(look.top), null, 3.2);
  if (lock) at(c, 0, -23, () => stamp(c, 'door lock', -20, -24, 40, 50, 2, (g) => { g.translate(20, 24); paintLock(g); }), 0.84, shake);
  else if (age >= 0 && age < 0.7) { // it drops
    c.globalAlpha *= clamp01((0.7 - age) * 4);
    at(c, age * 34, Math.min(-18, -23 - age * 60 + age * age * 460), () => stamp(c, 'door lock', -20, -24, 40, 50, 2, (g) => { g.translate(20, 24); paintLock(g); }), 0.84, age * 3.2);
  }
  c.restore();
}

/** Takes the place of the two boxes the core would draw. */
export function installDoors2D(game, stages, particles) {
  let openedAt = null;
  stages.drawDoors = function drawDoors(c, groundY) {
    const { entranceDoor: from, exitDoor: to, stageTime: t, isTrophyRoom: hall, currentStage: stage } = this;
    const calm = particles?.reducedEffects === true;
    const look = doorLook(stage, hall);
    const [came, goes] = doorMarks(stage, hall);
    const shut = clamp01(t / SHUTS);
    drawDoor2D(c, from.x, groundY + (from.y || 0), { look, mark: came, light: doorLight(Math.max(0, stage - 2)), open: 1 - shut * shut, t, calm });
    if (t < 4) {
      c.save();
      c.globalAlpha *= clamp01((4 - t) * 2);
      label(c, hall ? 'ENTRY' : 'START', from.x, groundY + (from.y || 0) - DOOR_H - 52, '#8ee9ff', 12);
      c.restore();
    }
    if (!to.isOpen) openedAt = null;
    else if (openedAt === null || openedAt > t) openedAt = t;
    const age = to.isOpen ? t - openedAt : -1;
    const foot = groundY + (to.y || 0);
    const heroes = [game.player, this.friend].filter((h) => h && !h.isDead);
    const near = Math.min(...heroes.map((h) => Math.abs(h.x - to.x) + Math.abs((h.y || 0) - (to.y || 0)) * 0.6), Infinity);
    const rattles = !to.isOpen && near < 58 && !calm;
    if (!to.drawn) drawDoor2D(c, to.x, foot, { // the last one is drawn by the player (3d/js/pencil.js)
      look, mark: goes, light: hall || !goes ? '#fff3c4' : doorLight(stage), open: to.isOpen ? swingOut(age / OPENS) : 0, age,
      lock: !to.isOpen, t, calm, shake: rattles ? Math.sin(t * 34) * 0.16 : 0
    });
    if (to.isOpen && !this.exitNote) {
      const text = hall ? 'RESULTS' : stage === this.maxStage ? 'TROPHY ROOM' : 'THIS WAY';
      const bob = calm ? 0 : Math.abs(Math.sin(t * 4)) * 7;
      const y = foot - DOOR_H - 58 - (hall || !goes ? 0 : 76); // the mark of the next stage hangs between (DoorSign)
      label(c, text, to.x, y, '#ffe14d', 14);
      at(c, to.x, y + 9 + bob, () => poly(c, [-9, 0, 9, 0, 0, 11], '#ffe14d', 2.6));
    } else if (near < NEAR && !to.drawn) {
      c.save();
      c.globalAlpha *= clamp01((NEAR - near) / 60);
      label(c, 'LOCKED', to.x, foot - DOOR_H - 56, '#ff7d7d', 12);
      c.restore();
    }
  };
}

/** A paper tag in the floor beside the way out: the pieces of the key, and the time of the run. */
export function drawKeyTag(c, x, y, pieces, clock) {
  const w = pieces < 3 ? 132 : 62;
  c.save();
  c.translate(x - w, y);
  rect(c, 0, 0, w, 25, PAPER, 2.6, INK, 7);
  if (pieces < 3) at(c, 39, 12, () => paintKey(c, pieces), 0.92);
  word(c, clock, w - 31, 13.5, "800 13px Inter, 'Segoe UI', sans-serif", INK);
  c.restore();
}
