// The rooms of stages 1 to 9. Each has a back wall, the things in front of it, a haze that
// keeps the fight easy to see, and its ground; 2d/places2d.js puts them together. The 3D
// arena paints the back walls on its big screen (place_walls.js, r.deep) and builds the
// things as models (rooms3d_a.js).
// Coordinates are those of the stage: the ground is at 0, up is negative.
import { drawIcon } from './icons.js?v=1.0';
import { INK, at, cells, chance, disc, line, poly, rect, shape, stamp, word } from './pen.js?v=1.1';
import { drawPaperCloud } from './place_props.js?v=1.3';
import {
  CARGO, OOPS_HEAPS, TOP, drawAnvil, drawAppleCore, drawBigScreen, drawBreak, drawBricks, drawCabinetLamps, drawCabinetPanel, drawCargoShip, drawChip, drawCrane, drawCrumple, drawDeskLamp,
  drawEasel, drawFilmFrame, drawFireBell, drawFireHose, drawFlasks, drawFloppy, drawFurnace, drawGauges, drawJar, drawLavaFall, drawLightTable, drawMicroscope, drawMother, drawNote, drawOldDisc,
  drawOops, drawPaintShelf, drawParachute, drawParcel, drawPencilMug, drawPencilStub, drawPinnedSheet, drawPlug, drawPottedPlant, drawReel, drawShard, drawSunClock, drawTornSheet, drawWarning,
  drawWindowHouse, plain, shine
} from './room_props_a.js?v=1.1';

export const ISLAND = 980; // half the width of the ground on 7, 13, 17, 19 and 20
const wide = (r) => r.x1 - r.x0;
/** The line everybody stands on. */
export const floorLine = (c, r, color = INK) => line(c, [r.x0, 1, r.x1, 1], color, 3.4);
/** Draws a thing where it stands if the camera sees it. */
export function stand(c, r, x, half, draw, y = 0, scale = 1, turn = 0) {
  if (r.sees(x, half)) at(c, x, y, draw, scale, turn);
}

/** What is under the ground: quiet, painted once and repeated. */
export const below = (c, r, name, y, paint) => cells(r.x0, r.x1, 480, (x) => stamp(c, `below ${name}`, x, y, 481, 260, 0.6, paint));

// --- 1 Main Desktop: a town of windows, in the morning --------------------------------------------
export const TOWN = Object.freeze([
  [-1130, 210, 330, '#9ccbe8', '#f4a261'], [-880, 170, 250, '#b7dcf0', '#7fb8e0'], [-690, 230, 410, '#8fc1e2', '#f2cc5c'], [-430, 180, 290, '#aed6ee', '#ef8a80'],
  [-215, 150, 210, '#bfe0f2', '#8ecf9a'], [240, 170, 270, '#aed6ee', '#f2cc5c'], [430, 230, 390, '#93c5e4', '#ef8a80'], [690, 180, 300, '#b7dcf0', '#8ecf9a'],
  [890, 230, 430, '#93c5e4', '#7fb8e0'], [1130, 180, 280, '#aed6ee', '#f4a261']
]);
const TASKS = Object.freeze(['DRAW', 'Notes', 'My pictures', 'Zombies (6)']);
const desktop = {
  back(c, r) {
    if (r.sees(-330, 90)) at(c, -330, -470, () => drawSunClock(c, r.calm ? 0 : r.t));
    if (r.deep) return;
    [[-820, -520, 0.7], [-60, -540, 0.6], [330, -470, 0.75], [760, -540, 0.65]].forEach(([x, y, s], i) => stand(c, r, x, 120, () => drawPaperCloud(c, '#cbe6f6'), y, s));
    for (const [x, w, h, wall, bar] of TOWN) {
      if (r.sees(x, w)) stamp(c, `town ${x}`, x - w / 2 - 4, -h - 4, w + 8, h + 26, 1.4, (s) => at(s, w / 2 + 4, h + 4, () => drawWindowHouse(s, w, h, wall, bar)));
    }
  },
  things(c, r) {
    stand(c, r, 0, 130, () => drawEasel(c));
    stand(c, r, -520, 70, () => drawPencilMug(c));
    stand(c, r, 530, 70, () => drawPottedPlant(c));
    stand(c, r, -1000, 60, () => drawNote(c, '#fff07a', 'BUY', 'INK'), -206, 1, 0.06);
    stand(c, r, 330, 60, () => drawNote(c, '#ffb3c7', 'HI!'), -206, 1, -0.08);
    stand(c, r, 1000, 60, () => drawNote(c, '#b9f0a4', 'NO', 'ZOMBIES'), -226, 1, 0.05);
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 900, '#24476e');
    rect(c, r.x0, 0, wide(r), 52, '#3f7fb5');
    rect(c, r.x0, 0, wide(r), 6, '#a9dcff');
    cells(r.x0, r.x1, 230, (x, i) => {
      const k = ((i % 4) + 4) % 4;
      rect(c, x + 10, 13, 206, 30, k ? '#6aa7d6' : '#ffb02e', 2.4, INK, 7);
      if (!k) drawIcon(c, 'pencil', x + 78, 28, 24);
      word(c, TASKS[k], x + (k ? 113 : 120), 29, plain(14), k ? '#f3faff' : '#4a2a08');
    });
    below(c, r, 'windows', 60, (s) => {
      for (const [x, y, w, h] of [[24, 14, 150, 84], [210, 40, 110, 66], [350, 10, 112, 100], [90, 128, 170, 96], [300, 140, 140, 80]]) {
        rect(s, x, y, w, h, '#2a5078', 3, '#326090', 7);
        rect(s, x, y, w, 15, '#326090', 0, INK, 7);
      }
    });
    floorLine(c, r);
  }
};

// --- 2 Animation Timeline: the drawing room, one frame short ----------------------------------------
const LAYERS = Object.freeze(['#7fb2e8', '#f2a0a0', '#8fd19a', '#f2cc5c']);
const animate = {
  back(c, r) {
    rect(c, r.x0, TOP, wide(r), -TOP, '#f3e4c2');
    cells(r.x0, r.x1, 64, (x) => line(c, [x, TOP, x, -126], 'rgba(190, 150, 90, 0.16)', 2));
    rect(c, r.x0, -120, wide(r), 120, '#e2c99a');
    rect(c, r.x0, -126, wide(r), 8, '#b98a52');
    const top = r.deep ? -500 : -540;
    cells(r.x0, r.x1, 156, (x, i) => stamp(c, `film ${i === 2 ? 'gone' : ((i % 8) + 8) % 8}`, x, top, 157, 150, 1.4, (s) => drawFilmFrame(s, ((i % 8) + 8) % 8, i === 2)));
    for (const y of [top, top + 150]) line(c, [r.x0, y, r.x1, y], INK, 3);
    for (const [x, y, turn, k] of [[-480, -304, -0.07, 1], [470, -316, 0.06, 5], [1010, -304, -0.05, 3], [-1040, -316, 0.05, 6]]) stand(c, r, x, 70, () => drawPinnedSheet(c, k), y, 1, turn);
  },
  things(c, r) {
    if (r.sees(0, 230)) {
      shine(c, 0, -150, 220, '#ffffff', 0.55);
      at(c, 0, 0, () => drawLightTable(c));
    }
    stand(c, r, -800, 120, () => drawPaintShelf(c));
    if (r.sees(780, 120)) {
      at(c, 780, 0, () => drawDeskLamp(c));
      shine(c, 770, -170, 90, '#fff2b0', 0.7);
    }
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 900, '#5a4a6e');
    rect(c, r.x0, 0, wide(r), 30, '#fff8e6');
    cells(r.x0, r.x1, 22, (x, i) => {
      line(c, [x, 0, x, i % 5 ? 9 : 17], '#7a6a8c', i % 5 ? 2 : 3);
      if (i % 5 === 0) word(c, String(Math.abs(i) + 1), x + 11, 21, plain(11), '#7a6a8c');
    });
    LAYERS.forEach((color, n) => {
      rect(c, r.x0, 34 + n * 34, wide(r), 28, color);
      cells(r.x0, r.x1, 88, (x, i) => disc(c, x + 11 + n * 22, 48 + n * 34, 6, i % 3 ? INK : '#fffaf0', 2), 88);
    });
    below(c, r, 'pencils', 176, (s) => {
      for (const [x, y] of [[30, 14], [270, 34], [120, 74], [370, 92]]) {
        rect(s, x, y, 96, 12, '#685780', 0, INK, 3);
        poly(s, [x + 96, y, x + 116, y + 6, x + 96, y + 12], '#786691');
      }
    });
    floorLine(c, r);
  }
};

// --- 3 Downloads: the harbour where parcels land ----------------------------------------------------
const FALLING = Object.freeze([-560, -230, 170, 420, 640, -30]);
const downloads = {
  back(c, r) {
    shine(c, 300, -230, 230, '#ffe9a8', 0.5);
    disc(c, 300, -230, 74, '#ffe9a8');
    for (const [x, y, s] of [[-700, -500, 1.1], [60, -560, 1.5], [720, -520, 1.15]]) stand(c, r, x, 200, () => drawPaperCloud(c, '#8ccbc4', '#e9fbf2'), y, s);
    rect(c, r.x0, -170, wide(r), 170, '#3fa8a0');
    c.beginPath();
    cells(r.x0, r.x1, 120, (x) => {
      for (let k = 0; k < 4; k++) {
        const y = -150 + k * 36;
        c.moveTo(x + (k % 2) * 60, y);
        c.quadraticCurveTo(x + (k % 2) * 60 + 15, y - 9, x + (k % 2) * 60 + 30, y);
        c.quadraticCurveTo(x + (k % 2) * 60 + 45, y + 9, x + (k % 2) * 60 + 60, y);
      }
    }, 60);
    c.lineWidth = 3;
    c.strokeStyle = '#8fdcd0';
    c.stroke();
    [[-420, 1, '#c9584c'], [560, -1, '#3f5f9c']].forEach(([x, d, hull], i) => stand(c, r, x, 200, () => {
      c.scale(d * 0.9, 0.9);
      drawCargoShip(c, hull, i);
    }, -132));
  },
  things(c, r) {
    for (const d of [-1, 1]) {
      stand(c, r, d * 880, 340, () => {
        c.scale(-d, 1);
        drawCrane(c);
        at(c, 250, -276 + (r.calm ? 0 : Math.sin(r.t * 0.8) * 10), () => drawParcel(c, 66, 52, CARGO[d < 0 ? 0 : 3]));
      });
    }
    FALLING.forEach((x, i) => stand(c, r, x, 50, () => drawParachute(c, i), -640 + ((r.t * 26 + i * 97) % 470), 1, r.calm ? 0 : Math.sin(r.t + i) * 0.08));
    [-1010, -300, 330, 1020].forEach((x, n) => stand(c, r, x, 80, () => {
      at(c, -30, 0, () => drawParcel(c, 58, 48, CARGO[n]));
      at(c, 34, 0, () => drawParcel(c, 62, 40, CARGO[(n + 2) % 5]));
      at(c, 2, -44, () => drawParcel(c, 50, 38, CARGO[(n + 4) % 5]));
    }));
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 900, '#1f4a54');
    rect(c, r.x0, 0, wide(r), 26, '#4d5a72');
    const run = r.calm ? 0 : (r.t * 40) % 60;
    cells(r.x0, r.x1, 60, (x) => poly(c, [x + run, 3, x + 16 + run, 3, x + 30 + run, 13, x + 16 + run, 23, x + run, 23, x + 14 + run, 13], '#7fdca0'), 60);
    line(c, [r.x0, 26, r.x1, 26], INK, 3);
    cells(r.x0, r.x1, 74, (x) => {
      disc(c, x + 37, 44, 16, '#8fa0b8', 3);
      disc(c, x + 37, 44, 5, '#4d5a72');
    });
    rect(c, r.x0, 62, wide(r), 8, '#f2bd3e');
    below(c, r, 'piles', 70, (s) => {
      rect(s, 0, 96, 481, 170, '#1a4049');
      for (const x of [40, 200, 360]) {
        rect(s, x, 0, 34, 260, '#2a5a64', 3, '#173b44');
        rect(s, x, 60, 34, 14, '#326a74');
      }
      for (let i = 0; i < 12; i++) line(s, [20 + i * 40, 112 + (i % 3) * 38, 44 + i * 40, 112 + (i % 3) * 38], '#2a5a64', 4);
    });
    floorLine(c, r);
  }
};

// --- 4 Firewall: a wall of furnaces -----------------------------------------------------------------
const firewall = {
  back(c, r) {
    cells(r.x0, r.x1, 576, (x) => stamp(c, 'fire bricks', x, TOP, 576, 720, 1, (s) => drawBricks(s, 576, 720, '#d99a74', '#b9775a', '#e6b08a')));
    rect(c, r.x0, TOP, wide(r), 330, 'rgba(110, 40, 48, 0.4)');
    if (!r.deep) [-675, -225, 225, 675].forEach((x, i) => stand(c, r, x, 60, () => {
      rect(c, -44, -400, 88, 400, '#c98866', 3.5);
      rect(c, -54, -416, 108, 20, '#8a94a8', 3.5);
      rect(c, -54, -18, 108, 18, '#8a94a8', 3.5);
      if (i % 2) drawFireBell(c);
      else drawFireHose(c);
    }));
  },
  things(c, r) {
    for (const x of [-900, -450, 0, 450, 900]) stand(c, r, x, 170, () => drawFurnace(c, r.calm ? 0 : r.t, x));
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 900, '#5a3440');
    cells(r.x0, r.x1, 128, (x, i) => {
      rect(c, x + 2, 3, 124, 34, i % 2 ? '#a9b0c0' : '#959db0', 3, INK, 4);
      if (i % 3 === 0) for (let k = 0; k < 6; k++) rect(c, x + 18 + k * 16, 10, 8, 20, '#3a2430', 0, INK, 3);
    });
    below(c, r, 'old bricks', 44, (s) => {
      for (let k = 0; k < 6; k++) for (let i = 0; i < 6; i++) if (chance(k * 6 + i, 3) > k * 0.13) rect(s, i * 96 + (k % 2) * 48 - 46, k * 38, 90, 32, k % 3 ? '#643b47' : '#6e4450', 0, INK, 4);
    });
    floorLine(c, r);
  }
};

// --- 5 Blue Screen: where the Titan came through ------------------------------------------------------
const blueScreen = {
  back(c, r) {
    c.beginPath();
    cells(r.x0, r.x1, 74, (x) => {
      c.moveTo(x, TOP);
      c.lineTo(x, 0);
    });
    for (let y = -660; y < 0; y += 74) {
      c.moveTo(r.x0, y);
      c.lineTo(r.x1, y);
    }
    c.lineWidth = 2;
    c.strokeStyle = 'rgba(160, 200, 255, 0.13)';
    c.stroke();
    for (const [x, y, n] of [[-1000, -470, 5], [-560, -380, 6], [460, -400, 6], [900, -480, 5]]) {
      if (r.sees(x, 260)) for (let i = 0; i < n; i++) line(c, [x, y + i * 24, x + 60 + chance(i, x) * 190, y + i * 24], 'rgba(214, 230, 255, 0.5)', 7);
    }
  },
  things(c, r) {
    if (r.sees(0, 500)) {
      stamp(c, 'the break', -480, -740, 960, 820, 1, (s) => at(s, 480, 410, () => drawBreak(s)));
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + (r.calm ? 0 : r.t * 0.12);
        at(c, Math.cos(a) * (240 + i * 14), -330 + Math.sin(a) * (150 + i * 9), () => drawShard(c, i), 1, a * 1.7);
      }
    }
    for (const [x, heap] of OOPS_HEAPS) stand(c, r, x, 180, () => heap.forEach(([dx, y, turn]) => at(c, dx, y, () => drawOops(c), 1, turn)));
    stand(c, r, -1060, 70, () => drawWarning(c));
    stand(c, r, 560, 270, () => drawPlug(c), -22);
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 900, '#14309a');
    cells(r.x0, r.x1, 150, (x, i) => {
      poly(c, [x + 3, 3, x + 146, 3, x + 138 + (i & 1) * 8, 34, x + 74, 40, x + 6 + (Math.abs(i) % 3) * 5, 32], i & 1 ? '#e8f1ff' : '#cfe2ff', 3);
      if (i % 3 === 0) line(c, [x + 40, 4, x + 58, 18, x + 48, 34], '#8fb4f2', 3);
    });
    below(c, r, 'deep cracks', 44, (s) => {
      for (const p of [[70, 0, 90, 40, 60, 78, 96, 130], [230, 0, 214, 52, 250, 96, 236, 160], [400, 0, 420, 60, 388, 110]]) line(s, p, '#1f46c4', 5);
      for (let i = 0; i < 9; i++) line(s, [20 + (i % 3) * 160, 60 + Math.floor(i / 3) * 62, 60 + (i % 3) * 160 + chance(i, 4) * 70, 60 + Math.floor(i / 3) * 62], '#1a3cb2', 7);
    });
    floorLine(c, r);
  }
};

// --- 6 Recycle Bin: inside, looking up ------------------------------------------------------------------
const SHEETS = Object.freeze(['#fbfaf4', '#e9eef5', '#fff2c9']);
const HEAP = Object.freeze([[-1120, 64], [-1010, 46], [-900, 70], [-770, 50], [-660, 60], [-330, 44], [-250, 58], [240, 56], [340, 42], [640, 58], [760, 66], [880, 48], [990, 68], [1110, 56]]);
const MOUTH = 'M-560 -700 Q-470 -500 0 -488 Q470 -500 560 -700';
const recycle = {
  back(c, r) {
    cells(r.x0, r.x1, 86, (x, i) => {
      rect(c, x, TOP, 87, -TOP, i & 1 ? '#a5dcc4' : '#94cfb6');
      rect(c, x, TOP, 9, -TOP, '#7dbda3');
    });
    for (let y = -560; y < -40; y += 150) {
      rect(c, r.x0, y, wide(r), 14, '#7dbda3');
      rect(c, r.x0, y, wide(r), 4, '#c5ecdc');
    }
    shape(c, 'M-560 -700 Q-470 -520 0 -508 Q470 -520 560 -700Z', '#eafbff', 5);
    shape(c, MOUTH, null, 16, '#5fa68a');
    shape(c, MOUTH, null, 4);
    poly(c, [-300, -520, 300, -520, 560, 0, -560, 0], 'rgba(255, 255, 255, 0.3)');
  },
  things(c, r) {
    [-230, 120, 300, -90, 20].forEach((x, i) => at(c, x + (r.calm ? 0 : Math.sin(r.t + i * 2) * 24), -500 + ((r.t * 34 + i * 120) % 500), () => drawCrumple(c, 13, '#fbfaf4', i), 1, r.t * 0.8 + i));
    for (const [x, q] of HEAP) stand(c, r, x, 90, () => drawCrumple(c, q, SHEETS[q % 3], q % 7), -q * 0.62);
    stand(c, r, -540, 100, () => drawTornSheet(c), -8, 1, -0.2);
    stand(c, r, 480, 120, () => drawPencilStub(c), -26, 1, -0.3);
    stand(c, r, 574, 50, () => drawAppleCore(c), -24);
    stand(c, r, -110, 60, () => drawOldDisc(c), -40);
    stand(c, r, 110, 60, () => drawFloppy(c), -34, 1, 0.16);
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 900, '#6fae95');
    for (let k = 3; k >= 0; k--) {
      cells(r.x0, r.x1, 62, (x, i) => {
        const n = (((i + k) % 3) + 3) % 3;
        const q = ((i % 5) + 5) % 5;
        stamp(c, `sheet ${n} ${q}`, x + (k % 2) * 31 - 22, k * 34 - 16, 84, 84, 1.4, (s) => at(s, 42, 42, () => drawCrumple(s, 34, SHEETS[n], q)));
      }, 40);
    }
    rect(c, r.x0, -2, wide(r), 8, '#ffffff');
    floorLine(c, r);
  }
};

// --- 7 Lava Core: the forge inside the chip ----------------------------------------------------------------
const lavaCore = {
  back(c, r) {
    cells(r.x0, r.x1, 120, (x) => {
      rect(c, x, TOP, 121, 900 - TOP, '#54202e');
      rect(c, x + 18, TOP, 56, 900 - TOP, '#6b2b38');
      rect(c, x + 18, TOP, 8, 900 - TOP, '#8a3c46');
    });
    for (const y of [-520, -300, -90]) {
      rect(c, r.x0, y, wide(r), 26, '#3b1523');
      cells(r.x0, r.x1, 60, (x) => disc(c, x + 30, y + 13, 5, '#8a3c46'));
    }
  },
  things(c, r) {
    for (const x of [-360, 360, -980, 980]) {
      if (!r.sees(x, 270)) continue;
      shine(c, x, -250, 260, '#ff7a2e', 0.42);
      at(c, x, 0, () => drawLavaFall(c, r.calm ? 0 : r.t));
    }
    if (r.sees(0, 270)) {
      const beat = r.calm ? 0.5 : 0.5 + 0.5 * Math.sin(r.t * 2.2);
      for (const d of [-1, 1]) {
        line(c, [d * 84, -426, d * 144, TOP], '#3b1523', 12);
        line(c, [d * 84, -426, d * 144, TOP], '#a9b0c0', 5);
      }
      shine(c, 0, -330, 260, '#ff9a3e', 0.35 + beat * 0.25);
      at(c, 0, -330, () => drawChip(c, beat));
    }
    stand(c, r, -760, 90, () => drawGauges(c, r.calm ? 0 : r.t, 0.6 + 0.2 * Math.sin(r.t)));
    stand(c, r, 740, 110, () => drawAnvil(c));
    for (let i = 0; i < 16; i++) disc(c, -1050 + i * 140 + (r.calm ? 0 : Math.sin(r.t * 1.3 + i) * 16), -((r.t * (34 + chance(i, 2) * 40) + i * 53) % 560), 2.4 + chance(i, 5) * 3, '#ffc23e');
  },
  ground(c, r) {
    lavaSea(c, r);
    const x0 = Math.max(r.x0, -ISLAND);
    const x1 = Math.min(r.x1, ISLAND);
    if (x1 > x0) {
      rect(c, x0, 0, x1 - x0, 132, '#2b1220');
      cells(x0, x1, 118, (x, i) => {
        if (x < -ISLAND - 20 || x + 112 > ISLAND + 20) return;
        poly(c, [x + 4, 4, x + 112, 4, x + 106, 36, x + 60, 44, x + 9, 34], i & 1 ? '#8f7f96' : '#9c8ba2', 3.2);
        rect(c, x + 12, 7, 88, 5, '#c9b8cc', 0, INK, 2);
        if (i & 1) line(c, [x + 8, 60, x + 52, 70, x + 96, 58], '#ff7a22', 5);
      });
      line(c, [x0, 2, x1, 2], INK, 3.4);
      for (const d of [-1, 1]) if (r.sees(d * ISLAND, 20)) line(c, [d * ISLAND, 2, d * (ISLAND - 14), 132], '#fb923c', 5);
    }
    for (const p of r.pools) if (r.sees(p.x, p.width)) lavaPool(c, p, r);
  }
};
/** What is under the island, and beside it. */
function lavaSea(c, r) {
  rect(c, r.x0, 128, wide(r), 900, '#a82318');
  rect(c, r.x0, 128, wide(r), 36, '#ff7a22');
  cells(r.x0, r.x1, 145, (x, i) => rect(c, x + (r.calm ? 0 : Math.sin(r.t * 2.2 + i) * 24), 134 + (i & 1) * 9, 84, 7, '#ffc23e', 0, INK, 3), 40);
}
function lavaPool(c, p, r) {
  const w = p.width / 2 + 6;
  shine(c, p.x, -10, w * 1.7, '#ff8a2e', 0.5);
  at(c, p.x, 0, () => {
    poly(c, [-w, -4, -w * 0.5, -10, 0, -5, w * 0.5, -1, w, -4, w - 10, 30, 0, 38, 10 - w, 30], '#ff7a22', 4);
    for (let i = 0; i < 4; i++) {
      const b = (r.t * 0.7 + i / 4) % 1;
      disc(c, -w * 0.6 + i * w * 0.4, 14 - b * 16, 3 + b * 6, '#ffd24a', b > 0.7 ? 2 : 0);
    }
  });
}

// --- 8 Terminal: the room behind the prompt ------------------------------------------------------------------
const KEYS = 'QWERTYUIOPASDFGHJKLZXCVBNM';
const TAPE = 'M-1160 -596 Q-900 -520 -640 -598 T-120 -600 T400 -596 T920 -600 T1300 -590';
const terminal = {
  back(c, r) {
    rect(c, r.x0, TOP, wide(r), -TOP, '#2f7a66');
    if (!r.deep) cells(r.x0, r.x1, 330, (x, i) => {
      const kind = ((i % 3) + 3) % 3;
      stamp(c, `panel ${kind}`, x + 6, -564, 318, 566, 1, (s) => at(s, 159, 564, () => drawCabinetPanel(s, kind)));
      at(c, x + 165, 0, () => drawCabinetLamps(c, i, r.calm ? 0 : r.t));
      if (kind === 0) for (const d of [-1, 1]) at(c, x + 165 + d * 63, -404, () => drawReel(c, r.calm ? 0 : r.t * (d < 0 ? 0.9 : 1.2) + i));
    });
    shape(c, TAPE, null, 26, '#fff3cf');
    shape(c, TAPE, null, 2, '#c7b88a');
  },
  things(c, r) {
    stand(c, r, 0, 240, () => drawBigScreen(c));
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 900, '#123b31');
    cells(r.x0, r.x1, 66, (x, i) => {
      const n = ((i % 26) + 26) % 26;
      rect(c, x + 3, 3, 60, 48, '#c9bd93', 3, INK, 8);
      rect(c, x + 7, 3, 52, 38, '#f7efd2', 0, INK, 7);
      word(c, KEYS[n], x + 33, 23, plain(19), '#3d4a3f');
      rect(c, x + 36, 58, 60, 48, '#b8ac82', 3, INK, 8);
      rect(c, x + 40, 58, 52, 38, '#e6dcba', 0, INK, 7);
      word(c, KEYS[(n + 11) % 26], x + 66, 78, plain(18), '#6d7363');
    }, 40);
    below(c, r, 'cables', 112, (s) => {
      for (const [y, color] of [[30, '#1d5546'], [64, '#184a3d'], [100, '#1d5546']]) shape(s, `M-120 ${y} Q-60 ${y + 26} 0 ${y} T120 ${y} T240 ${y} T360 ${y} T480 ${y} T600 ${y}`, null, 9, color);
    });
    floorLine(c, r);
  }
};

// --- 9 ViraBot Nexus: the laboratory, and their mother ---------------------------------------------------------
const CABLES = Object.freeze([[-1000, -640], [-640, -700], [-260, -700], [260, -700], [640, -700], [1000, -640], [-560, -420], [560, -420]].map(([x, y]) => [`M0 -372 Q${x * 0.5} ${y * 0.55 - 60} ${x} ${y}`, x]));
const virabot = {
  back(c, r) {
    cells(r.x0, r.x1, 164, (x) => stamp(c, 'lab tiles', x, -738, 164, 738, 1, (s) => {
      for (let i = 0; i < 2; i++) for (let k = 0; k < 9; k++) rect(s, i * 82 + 2, k * 82 + 2, 78, 78, (i + k) % 2 ? '#dcb3d6' : '#d6a9cf', 0, INK, 6);
    }));
    rect(c, r.x0, TOP, wide(r), 220, 'rgba(110, 50, 120, 0.35)');
    rect(c, r.x0, -482, wide(r), 9, '#fdf0f8', 2.6, '#8a4a86');
    if (!r.deep) for (const [path, x] of CABLES) {
      shape(c, path, null, 11, INK);
      shape(c, path, null, 6, x < 0 ? '#ff7ab0' : '#7a5fd6');
    }
  },
  things(c, r) {
    const t = r.calm ? 0 : r.t;
    stand(c, r, 0, 200, () => drawMother(c, t), -376);
    for (const x of [-820, 820]) {
      stand(c, r, x, 190, () => {
        for (const y of [-120, -290]) rect(c, -170, y, 340, 13, '#fdfdff', 3.4);
        for (const d of [-1, 1]) {
          line(c, [d * 162, 0, d * 162, -310], INK, 9);
          line(c, [d * 162, 0, d * 162, -310], '#c9d3e0', 4);
        }
        ['#f58ab8', '#a58cf0', '#8fe0c4'].forEach((color, i) => at(c, [-105, -5, 98][i], -120, () => drawJar(c, 74, 98, color, t, i + x)));
        for (const d of [-1, 1]) at(c, d * 101, -290, () => drawJar(c, 62, 80, d < 0 ? '#8fe0c4' : '#f58ab8', t, d + x));
      });
    }
    stand(c, r, -420, 90, () => drawMicroscope(c));
    stand(c, r, 420, 80, () => drawFlasks(c, t));
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 900, '#6a3a68');
    cells(r.x0, r.x1, 84, (x, i) => {
      rect(c, x + 2, 3, 80, 34, i & 1 ? '#fbe9f3' : '#e7bfdb', 3, INK, 4);
    });
    below(c, r, 'lab bricks', 42, (s) => {
      for (let k = 0; k < 6; k++) for (let i = 0; i < 7; i++) rect(s, i * 80 + (k % 2) * 40 - 38, k * 36, 76, 31, k ? ['#7a4677', '#73406f'][(i + k) % 2] : ['#a86c9c', '#94598a'][i % 2], 0, INK, 4);
    });
    floorLine(c, r);
  }
};

export const ROOMS_A = Object.freeze({
  desktop: { ...desktop, haze: ['#fffaf0', 0.5], sky: [0, '#7cc8f2', 0.6, '#c9e8f8', 1, '#fff0d0'], sign: 'DESKTOP://MORNING — SOMEBODY LEFT IT ON ALL NIGHT', ink: '#1f5a80' },
  animate: { ...animate, roof: true, haze: ['#fffaf0', 0.45], sky: [0, '#f3e4c2', 1, '#e2c99a'], sign: 'FILM://TIMELINE — FRAME 1 OF 34 IS MISSING', ink: '#7a5a2a' },
  downloads: { ...downloads, haze: ['#eafff4', 0.62], sky: [0, '#1f6f7a', 0.55, '#5fb8a8', 1, '#ffe0b0'], sign: 'PORT://DOWNLOADS — PLEASE SIGN HERE', ink: '#e9fbf2' },
  firewall: { ...firewall, roof: true, haze: ['#ffe6cc', 0.55], sky: [0, '#8a4a44', 1, '#d99a74'], sign: 'WALL://FURNACES — DO NOT POKE', ink: '#ffe0b0' },
  bsod: { ...blueScreen, haze: ['#dce9ff', 0.55], sky: [0, '#1b3fc4', 1, '#3f74f0'], sign: 'SCREEN://BLUE — SOMETHING BIG CAME THROUGH', ink: '#dbe8ff' },
  recycle: { ...recycle, roof: true, haze: ['#ffffff', 0.42], sky: [0, '#c5ecdc', 1, '#94cfb6'], sign: 'BIN://INSIDE — NOTHING HERE IS REALLY GONE', ink: '#2c6b54' },
  lava_core: { ...lavaCore, roof: true, haze: ['#ffd3a8', 0.52], sky: [0, '#54202e', 1, '#6b2b38'], sign: 'CORE://FORGE — IT BREATHES', ink: '#ffc98a' },
  terminal: { ...terminal, roof: true, haze: ['#d9f7e8', 0.58], sky: [0, '#2f7a66', 1, '#3f9079'], sign: 'ROOM://BEHIND_THE_PROMPT — TWO CURSORS, ONE KEYBOARD', ink: '#d5ffe8' },
  virabot: { ...virabot, roof: true, haze: ['#fff4fb', 0.55], sky: [0, '#b98ab8', 1, '#dcb3d6'], sign: 'LAB://VIRABOTS — DO NOT TAP THE GLASS', ink: '#5a1f4a' }
});
