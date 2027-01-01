// The hall at the end, behind the last door: a gallery on two levels for everybody who was
// beaten, the stages in small frames above, and the last frame in the middle. Made like the
// rooms of the stages (rooms_a.js): a wall, the things in front of it, and the ground.
import { INK, at, cells, disc, line, poly, rect, shape, stamp, word } from './pen.js?v=1.1';
import { TOP, comic, drawPottedPlant, plain, shine } from './room_props_a.js?v=1.0';
import { below, floorLine, stand } from './rooms_a.js?v=1.0';
import { drawLogo } from './stage_logos.js?v=1.8';
import { drawFramed } from './last_frame.js?v=1.0';
import { trophyRecord } from './trophies.js?v=1.0';
import { save } from '../../js/systems/save.js?v=11.9';

const wide = (r) => r.x1 - r.x0;
const cleared = () => save.data?.highestStageCleared || 0;
/** What hangs in the middle. */
export const PICTURE = Object.freeze({ x: -170, y: -356, w: 340 });
export const pictureState = () => ({ cleared: cleared(), done: trophyRecord().finale > 0 });

/** A piece of wall paper, 160 wide. */
function paper(s) {
  rect(s, 0, 0, 160, 520, '#eadcc0');
  for (const x of [0, 80]) rect(s, x, 0, 40, 520, '#e4d4b4');
  for (let y = 26; y < 520; y += 74) for (const [x, d] of [[60, 0], [140, 37]]) at(s, x, y + d, () => shape(s, 'M0 -9 Q7 -2 0 9 Q-7 -2 0 -9Z', '#d6c29b'));
}
/** A wooden panel of the lower wall, 120 wide. */
function panel(s) {
  rect(s, 0, 0, 120, 104, '#8f5f3f');
  rect(s, 9, 15, 102, 78, '#a06c49', 2.6, '#6d452c', 4);
  rect(s, 19, 25, 82, 58, '#96633f', 2, '#7c5034', 3);
  rect(s, 0, 0, 120, 9, '#c08a58');
}
/** The mark of a stage in a small frame; an empty one for a stage still to come. */
function small(c, stage) {
  rect(c, -31, -31, 66, 66, 'rgba(40, 24, 16, 0.2)', 0, INK, 5);
  rect(c, -34, -34, 66, 66, '#c08a58', 3, INK, 5);
  rect(c, -28, -28, 54, 54, '#fffaf0', 2);
  if (stage <= cleared()) drawLogo(c, stage, -1, -1, 46);
  else word(c, String(stage), -1, 1, comic(19), '#c9bda4');
}

export const ROOM_GALLERY = Object.freeze({
  roof: true,
  haze: ['#fff6e2', 0.3],
  sky: [0, '#cfe4ee', 0.3, '#eadcc0', 1, '#e4d4b4'],
  sign: 'HALL://THE_LAST_FRAME — EVERYBODY WHO WAS EVER IN THE WAY',
  ink: '#7a5632',
  back(c, r) {
    cells(r.x0, r.x1, 160, (x) => stamp(c, 'gallery paper', x, -624, 161, 520, 1, paper));
    // A glass roof lets the day in
    rect(c, r.x0, TOP, wide(r), 78, '#bfe0ee');
    cells(r.x0, r.x1, 130, (x) => { line(c, [x, TOP, x, -622], '#ffffff', 6); poly(c, [x + 22, TOP, x + 52, TOP, x + 26, -622, x - 4, -622], 'rgba(255, 255, 255, 0.45)'); });
    rect(c, r.x0, -630, wide(r), 15, '#c08a58', 3);
    cells(r.x0, r.x1, 120, (x) => stamp(c, 'gallery panel', x, -104, 121, 104, 1, panel));
    rect(c, r.x0, -112, wide(r), 10, '#d9a43a', 2.6);
    // All the stages in two rows
    for (let i = 0; i < 34; i++) {
      const x = -880 + (i % 17) * 110;
      const y = i < 17 ? -556 : -476;
      if (Math.abs(x) > 940 || !r.sees(x, 40)) continue;
      stamp(c, `frame ${i < cleared() ? 'of' : 'for'} ${i + 1}`, x - 38, y - 38, 76, 76, 1.5, (s) => at(s, 38, 38, () => small(s, i + 1)));
    }
  },
  things(c, r) {
    const { x, y, w } = PICTURE;
    for (const d of [-1, 1]) if (r.sees(d * 120, 160)) { // two lamps on the picture
      line(c, [d * 118, -430, d * 118, -392], '#7a5a2a', 5);
      poly(c, [d * 118 - 20, -378, d * 118 - 11, -398, d * 118 + 11, -398, d * 118 + 20, -378], '#d9a43a', 3);
    }
    if (r.sees(0, 230)) {
      shine(c, 0, -262, 250, '#fff2c4', 0.75);
      const now = pictureState(); // painted once, and again when somebody new is in it
      stamp(c, `picture ${now.cleared} ${now.done}`, x - 40, y - 40, w + 80, 300, 1.6, (s) => { s.lineJoin = s.lineCap = 'round'; drawFramed(s, 40, 40, w, now); });
    }
    for (const d of [-1, 1]) stand(c, r, d * 232, 50, () => drawPottedPlant(c));
    for (const d of [-1, 1]) { // a rope keeps the picture safe
      if (!r.sees(d * 110, 90)) continue;
      shape(c, d < 0 ? 'M-178 -50 Q-120 -22 -62 -50' : 'M62 -50 Q120 -22 178 -50', null, 7, '#8f2036');
      shape(c, d < 0 ? 'M-178 -50 Q-120 -22 -62 -50' : 'M62 -50 Q120 -22 178 -50', null, 3.4, '#d9485c');
      for (const q of [62, 178]) { rect(c, d * q - 4, -58, 8, 58, '#d9a43a', 2.6); disc(c, d * q, -60, 7, '#f3cf73', 2.6); disc(c, d * q, -2, 13, '#b9802a', 2.6, INK, 5); }
    }
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#6b4530');
    rect(c, r.x0, 0, wide(r), 46, '#b4474f');
    rect(c, r.x0, 7, wide(r), 4, '#f3cf73');
    rect(c, r.x0, 35, wide(r), 4, '#f3cf73');
    cells(r.x0, r.x1, 92, (x) => poly(c, [x + 46, 13, x + 58, 23, x + 46, 33, x + 34, 23], '#d9727a', 0));
    rect(c, r.x0, 46, wide(r), 10, '#8a5a3a', 2.4);
    below(c, r, 'hall', 56, (s) => {
      for (let row = 0; row < 5; row++) for (let i = -1; i < 5; i++) rect(s, i * 120 + (row % 2) * 60 + 2, row * 52 + 3, 116, 48, (i + row) % 2 ? '#75492f' : '#7d5136', 1.6, '#5c3924', 3);
    });
    floorLine(c, r);
  }
});

// ---------------------------------------------------------------------------
// Plinths, plates and dust sheets
// ---------------------------------------------------------------------------

export const PLINTH_H = 46;
/** A plinth with its foot at (0, 0). */
export function drawPlinth(c, color) {
  rect(c, -50, -7, 100, 7, '#d8cbb0', 3, INK, 2);
  rect(c, -43, -PLINTH_H + 8, 86, PLINTH_H - 14, '#f2e8d2', 3);
  rect(c, -50, -PLINTH_H, 100, 9, '#fff8e8', 3, INK, 2);
  rect(c, -42, -PLINTH_H + 10, 84, 3.5, color);
}
/** What is written on it, in one or two lines. */
export function drawPlate(c, lines) {
  for (let i = 0; i < lines.length; i++) word(c, lines[i], 0, -17.5 + (i - (lines.length - 1) / 2) * 11, plain(plateSize(lines)), '#5a4026');
}
/** Letters that fit on it. */
export const plateSize = (lines) => Math.min(lines.length > 1 ? 10 : 11.5, 102 / Math.max(...lines.map((l) => l.length)));
/** A name in at most two lines. */
export function plateLines(name) {
  const words = name.toUpperCase().replace('ROCKET CORP ', '').replace('THE ', '').split(' ');
  return words.join(' ').length > 9 && words.length > 1 ? [words.slice(0, -1).join(' '), words.at(-1)] : [words.join(' ')];
}
/** Somebody under a dust sheet. */
export function drawSheet(c, t = 0, i = 0) {
  const sway = Math.sin(t * 1.3 + i * 2) * 2;
  c.save();
  shape(c, 'M-50 0 Q-46 -22 -40 -58 Q-36 -104 -6 -112 Q20 -118 32 -92 Q46 -62 44 -34 Q46 -14 54 0 Q40 7 28 -1 Q14 8 0 0 Q-14 8 -28 -1 Q-40 7 -50 0Z', '#f4f1ea', 3.6);
  for (const d of ['M-8 -108 Q-22 -60 -28 -6', 'M10 -110 Q4 -60 2 -4', 'M26 -94 Q32 -50 30 -5']) shape(c, d, null, 2.6, '#cfc8ba');
  c.translate(sway, 0);
  word(c, '?', 1, -62, comic(34), '#b9ae98');
  c.restore();
}

// ---------------------------------------------------------------------------
// What there is to find on the way (trophies.js)
// ---------------------------------------------------------------------------

const padlock = (c, x, y, shut) => at(c, x, y, () => {
  shape(c, shut ? 'M-5 -2 V-8 A5 5 0 0 1 5 -8 V-2' : 'M-5 -2 V-8 A5 5 0 0 1 5 -9', null, 3.4, '#8a94a8');
  rect(c, -8, -3, 16, 13, shut ? '#ffd23e' : '#9fd68a', 2.6, INK, 3);
});
export const FINDS = Object.freeze({
  /** A kitchen bell on a stool. */
  bell(c, p) {
    for (const d of [-1, 1]) line(c, [d * 17, -42, d * 23, 0], '#6d5a34', 7);
    rect(c, -28, -50, 56, 10, '#a8733f', 3.4, INK, 3);
    rect(c, -25, -57, 50, 7, '#8a94a8', 3);
    shape(c, 'M-21 -57 Q-21 -82 0 -82 Q21 -82 21 -57Z', p.open ? '#ffe9a8' : '#ffd23e', 3.6);
    shape(c, 'M-13 -62 Q-12 -74 -3 -76', null, 3, '#fff6dc');
    rect(c, -3, -89, 6, 8, '#8a94a8', 2.6);
    if (p.open) for (const d of [-1, 1]) shape(c, `M${d * 30} -84 Q${d * 38} -72 ${d * 31} -60`, null, 3, '#ffb02e');
  },
  /** A door drawn in the air: no walls, no house. */
  nodoor(c, p) {
    c.setLineDash?.(p.open ? [] : [9, 7]);
    rect(c, -37, -126, 74, 126, p.open ? '#1d2448' : 'rgba(255, 250, 240, 0.55)', 4, p.open ? INK : '#4a5a8a', 3);
    c.setLineDash?.([]);
    if (p.open) { // open, and somebody looks out
      for (const d of [-1, 1]) disc(c, d * 8, -76, 4.5, '#ffffff');
      poly(c, [37, -126, 62, -116, 62, 8, 37, 0], '#8fb4ff', 3.4);
    } else {
      rect(c, -26, -114, 52, 42, null, 2.6, '#4a5a8a', 3);
      rect(c, -26, -60, 52, 46, null, 2.6, '#4a5a8a', 3);
      disc(c, 27, -64, 4.4, '#4a5a8a');
      word(c, 'NOBODY', 0, -93, comic(9), '#4a5a8a');
    }
  },
  /** A strongbox: one padlock for every guard who still stands. */
  lockbox(c, p) {
    rect(c, -46, -44, 92, 44, '#3a4660', 4, INK, 5);
    if (p.open) {
      poly(c, [-46, -44, -40, -84, 40, -84, 46, -44], '#566587', 4);
      rect(c, -34, -52, 68, 9, '#fffaf0', 2.6);
      line(c, [-24, -48, -6, -50, 4, -46, 22, -49], '#c0394b', 2.4);
    } else {
      rect(c, -48, -68, 96, 27, '#566587', 4, INK, 7);
      for (let i = 0; i < 4; i++) padlock(c, -33 + i * 22, -33, i < p.guards);
    }
    for (const d of [-1, 1]) disc(c, d * 37, -9, 3, '#8a94a8', 1.6);
    word(c, 'V.', 0, -12, comic(11), '#dfe6f5');
    if (!p.open && p.knocks) line(c, [-20 + p.knocks * 6, -68, -12 + p.knocks * 6, -48], '#ffd23e', 3);
  }
});
