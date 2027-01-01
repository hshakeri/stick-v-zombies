// The rooms of stage 10 and of the last chapters: 23, 24 and 27 to 34. See rooms_a.js.
import { INK, at, cells, chance, disc, line, poly, rect, shape, stamp, word } from './pen.js?v=1.1';
import { TAU, TOP, comic, drawCrumple, drawFloppy, drawPencilMug, drawPottedPlant, drawReel, plain, shine } from './room_props_a.js?v=1.0';
import {
  drawBellGate, drawBrushReeds, drawClayJar, drawCrystal, drawFeatherReed, drawFoam, drawGlyph, drawIceBlock, drawIceOrgan, drawInkBottle, drawInkFall, drawMural, drawMusicNote, drawNoteMark, drawPaperBoat,
  drawPaperCliff, drawPopcorn, drawPoster, drawRingLamp, drawSeat, drawShack, drawShellHorn, drawSign, drawSkyHole, drawSnowman, drawStoneCat, drawTapeReel, drawTorch
} from './room_props_c.js?v=1.0';
import {
  drawBillboard, drawBoard, drawCableRun, drawCassette, drawChamber, drawConveyor, drawCopy, drawCrayonBar, drawDoorLight, drawEmployee, drawEraserPile, drawFloodlight, drawGantry, drawGuardBooth,
  drawHotelDoor, drawHumSpeaker, drawKeyRack, drawLabPoster, drawMugTower, drawOfficeChair, drawOfficeTower, drawOfficeWindow, drawOrangeBox, drawPie, drawRecord, drawRocket, drawRocketBadge,
  drawSconce, drawSleeve, drawStolenFrame, drawThiefsDesk, drawTrolley, drawWaterCooler
} from './room_props_d.js?v=1.0';
import { drawAjar, drawEye, drawHourglass, drawWordmark, lidAt } from './our_apps.js?v=1.5';
import { below, floorLine, stand } from './rooms_a.js?v=1.0';
import { getSiftTide, mixTideValue } from './stage_toy_fx.js?v=3.1';

const wide = (r) => r.x1 - r.x0;
const swing = (r, speed, far) => (r.calm ? 0 : Math.sin(r.t * speed) * far);
/** A wave line from end to end. */
function waves(c, r, y, color, width, size = 60, high = 9) {
  c.beginPath();
  c.moveTo(Math.floor(r.x0 / size) * size, y);
  cells(r.x0, r.x1, size, (x) => {
    c.quadraticCurveTo(x + size * 0.25, y - high, x + size * 0.5, y);
    c.quadraticCurveTo(x + size * 0.75, y + high, x + size, y);
  });
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

// --- 10 Showdown Lake: somebody knocked over the ink ------------------------------------------------
const PEAKS = Object.freeze([[-900, 520, 360], [-420, 460, 300], [60, 560, 250], [520, 480, 330], [960, 540, 380]]);
const darkCore = {
  back(c, r) {
    shine(c, 300, -350, 300, '#fff0c4', 0.75);
    disc(c, 300, -350, 86, '#fff3cf');
    for (const [x, w, h] of PEAKS) if (r.sees(x + 120, w)) poly(c, [x + 120 - w / 2, -110, x + 120 - w * 0.1, -h - 70, x + 120 + w * 0.06, -h - 40, x + 120 + w / 2, -110], '#a9bfe2');
    for (const [x, w, h] of PEAKS) {
      if (!r.sees(x, w)) continue;
      poly(c, [x - w / 2, -104, x - w * 0.08, -h, x + w * 0.05, -h * 0.9, x + w / 2, -104], '#86a3d4', 3.4, '#6480b4');
      poly(c, [x - w * 0.19, -h * 0.76, x - w * 0.08, -h, x + w * 0.05, -h * 0.9, x + w * 0.14, -h * 0.72, x + w * 0.05, -h * 0.79, x - w * 0.03, -h * 0.7, x - w * 0.11, -h * 0.8], '#f4f7ff');
    }
    rect(c, r.x0, -112, wide(r), 120, '#4f7fd6');
    for (const [y, w] of [[-100, 150], [-84, 112], [-66, 168], [-48, 96]]) rect(c, 300 - w / 2 + swing(r, 1.1 + y * 0.01, 10), y, w, 6, '#ffe9b0', 0, INK, 3);
    waves(c, r, -86, '#86aef0', 3.4, 84);
    waves(c, r, -52, '#7aa4ea', 4, 110);
    line(c, [r.x0, -112, r.x1, -112], '#3a64b8', 3.4);
  },
  things(c, r) {
    stand(c, r, 800, 260, () => drawPaperCliff(c, 420, 236), -20);
    stand(c, r, 800, 110, () => drawShack(c), -246);
    stand(c, r, -800, 330, () => drawPaperCliff(c, 560, 402), -20);
    stand(c, r, -660, 230, () => drawInkBottle(c), -420, 1, 0.05);
    if (r.sees(-512, 130)) {
      at(c, -512, -470, () => drawInkFall(c, 74, 416, r.calm ? 0 : r.t));
      at(c, -512, -50, () => drawFoam(c, r.calm ? 0 : r.t));
    }
    stand(c, r, 96, 80, () => drawPaperBoat(c), -72 + swing(r, 1.3, 5), 1, swing(r, 1.1, 0.06));
    stand(c, r, -300, 90, () => drawBrushReeds(c, 1, swing(r, 0.9, 0.03)));
    stand(c, r, 470, 90, () => drawBrushReeds(c, 2, swing(r, 0.8, 0.03)));
    stand(c, r, 250, 80, () => drawSign(c, 'NO SWIMMING', 'IT STAINS'));
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#2f5fc4');
    waves(c, r, 92, '#4f7fdc', 5, 120, 12);
    waves(c, r, 150, '#3f6fd0', 5, 150, 12);
    below(c, r, 'in the ink', 74, (s) => {
      for (const [x, y, k] of [[70, 50, 1], [300, 96, -1], [180, 170, 1], [420, 30, -1]]) at(s, x, y, () => {
        s.scale(k, 1);
        shape(s, 'M-22 0 Q0 -15 20 0 L34 -11 V11 L20 0 Q0 15 -22 0Z', '#6b98ee');
        disc(s, -12, -2, 2.6, '#2f5fc4');
      });
    });
    cells(r.x0, r.x1, 300, (x) => {
      rect(c, x + 20, 26, 26, 200, '#a8733f', 3.4);
      line(c, [x + 33, 40, x + 33, 200], '#8a5a34', 3);
    }, 30);
    cells(r.x0, r.x1, 76, (x, i) => {
      rect(c, x + 1, 2, 73, 27, i % 2 ? '#e3b07a' : '#d9a269', 3, INK, 3);
      for (const q of [10, 62]) disc(c, x + q, 13, 2.6, '#8a5a34');
    }, 10);
    floorLine(c, r);
  }
};

// --- 23 Ice Caves: the cave that sings ------------------------------------------------------------------
const SPIKES = Object.freeze([46, 120, 74, 168, 58, 96, 138, 66]);
function iceWall(s) {
  // The facets at both ends match, so the wall has no seam
  for (const [pts, tone] of [[[-9, 0, 210, 0, 130, 230, -9, 150], '#98d0ee'], [[210, 0, 489, 0, 489, 150, 330, 250, 130, 230], '#98d0ee'], [[-9, 150, 130, 230, 90, 470, -9, 440], '#b9e5f8'],
    [[130, 230, 330, 250, 300, 500, 90, 470], '#a6daf3'], [[330, 250, 489, 150, 489, 440, 300, 500], '#b9e5f8'], [[-9, 440, 90, 470, 300, 500, 260, 729, -9, 729], '#9fd5f0'], [[300, 500, 489, 440, 489, 729, 260, 729], '#9fd5f0']]) {
    poly(s, pts, tone, 3, '#7fbfe2');
  }
  for (const [x, y] of [[60, 60], [380, 60], [200, 320], [410, 300], [60, 600], [370, 610]]) line(s, [x, y, x + 34, y + 44], '#d9f2fc', 5);
}
const iceCaves = {
  back(c, r) {
    cells(r.x0, r.x1, 480, (x) => stamp(c, 'ice wall', x, TOP, 481, 720, 0.7, iceWall));
    stand(c, r, 560, 170, () => drawSkyHole(c, r.calm ? 0 : r.t), -452);
    if (r.deep) return;
    cells(r.x0, r.x1, 62, (x, i) => {
      const h = SPIKES[((i % 8) + 8) % 8];
      poly(c, [x - 24, TOP, x + 24, TOP, x + 3, TOP + 60 + h, x - 3, TOP + 60 + h], '#d3effb', 3, '#6fb0d4');
    }, 30);
  },
  things(c, r) {
    for (const [x, h, w] of [[-1060, 250, 70], [-980, 170, 52], [1050, 230, 66], [970, 150, 48], [-420, 120, 44], [-378, 78, 32], [400, 104, 40]]) stand(c, r, x, 50, () => drawCrystal(c, w, h, '#a78bfa', '#ded2ff', '#7f63d6'));
    const beat = r.calm ? 0.5 : 0.5 + 0.5 * Math.sin(r.t * 2.4);
    stand(c, r, 0, 240, () => drawIceOrgan(c, beat));
    for (let i = 0; i < 4; i++) {
      const k = r.calm ? 0.25 + i * 0.16 : (r.t * 0.16 + i / 4) % 1;
      const x = [-150, -64, 84, 168][i] + Math.sin(k * 9 + i) * 18;
      if (!r.sees(x, 40)) continue;
      c.globalAlpha = Math.min(1, (1 - k) * 2.4);
      at(c, x, -330 - k * 210, () => drawMusicNote(c, ['#ff9fd0', '#ffc62e', '#7cf0c4', '#a78bfa'][i], 0.8), 1, Math.sin(k * 7) * 0.2);
      c.globalAlpha = 1;
    }
    stand(c, r, -590, 80, () => drawIceBlock(c, 0));
    stand(c, r, 690, 80, () => drawIceBlock(c, 1));
    stand(c, r, -770, 80, () => drawSnowman(c, r.calm ? 0 : r.t));
    c.beginPath();
    c.moveTo(r.x0 - 20, 6);
    cells(r.x0, r.x1, 210, (x, i) => c.quadraticCurveTo(x + 105, -26 - (Math.abs(i) % 3) * 12, x + 210, 2), 210);
    c.lineTo(r.x1 + 300, 6);
    c.fillStyle = '#f4fbff';
    c.fill();
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#7fc0e6');
    rect(c, r.x0, 0, wide(r), 50, '#aee0f7');
    cells(r.x0, r.x1, 190, (x, i) => {
      line(c, [x + 20, 50, x + 62, 24, x + 54, 10], '#dff4ff', 3.4);
      line(c, [x + 62, 24, x + 112, 34], '#dff4ff', 3.4);
      for (let k = 0; k < 3; k++) disc(c, x + 140 + k * 15, 22 + ((i + k) % 3) * 8, 3 + k, '#dff4ff');
    });
    below(c, r, 'under the ice', 56, (s) => {
      rect(s, 0, 0, 481, 4, '#5fa9d6');
      for (const [x, y, k] of [[90, 62, 1], [350, 110, -1]]) at(s, x, y, () => {
        s.scale(k, 1);
        shape(s, 'M-40 0 Q-4 -30 34 0 L56 -18 V18 L34 0 Q-4 30 -40 0Z', '#a3d8f2', 3, '#5fa9d6');
        disc(s, -22, -4, 4, '#5fa9d6');
      });
      at(s, 230, 66, () => drawNoteMark(s, '#a3d8f2', 1.2));
      for (let i = 0; i < 12; i++) disc(s, chance(i, 3) * 470, 20 + chance(i, 8) * 200, 3 + chance(i, 5) * 6, '#a3d8f2');
    });
    rect(c, r.x0, 0, wide(r), 9, '#ffffff');
    floorLine(c, r, '#2f6f9f');
  }
};

// --- 24 Desert Pyramid: the oldest animation ---------------------------------------------------------------
function tombWall(s) {
  rect(s, 0, 0, 480, 720, '#cf9f5e');
  for (let y = 0, j = 0; y < 720; y += 90, j++) for (let i = -1; i < 3; i++) {
    const x = i * 160 + (j % 2) * 80;
    rect(s, x + 3, y + 3, 154, 84, chance(i * 5 + j, 4) > 0.5 ? '#e8c284' : '#e0b876', 0, INK, 7);
    if (chance(i * 3 + j * 7, 9) > 0.5) at(s, x + 80, y + 45, () => drawGlyph(s, (i + j * 2 + 5) % 5));
  }
}
const desertPyramid = {
  back(c, r) {
    cells(r.x0, r.x1, 480, (x) => stamp(c, 'tomb wall', x, TOP, 481, 720, 0.7, tombWall));
    rect(c, r.x0, -622, wide(r), 50, '#2f8f8a', 4, '#8a6234');
    cells(r.x0, r.x1, 74, (x, i) => poly(c, [x, -576, x + 37, -618, x + 74, -576], i % 2 ? '#f3dcae' : '#d2694a', 3, '#8a6234'));
    const flip = !r.calm && Math.floor(r.t * 2.2) % 2 === 1;
    for (const x of [-620, 620]) stand(c, r, x, 300, () => drawMural(c, flip), -420);
  },
  things(c, r) {
    // Daylight, all the way down the shaft
    if (r.sees(0, 260)) {
      poly(c, [-54, TOP, 54, TOP, 196, 0, -196, 0], 'rgba(255, 246, 210, 0.42)');
      poly(c, [-54, TOP, 54, TOP, 48, -660, -48, -660], '#fff6d2', 4, '#8a6234');
      at(c, 0, -470, () => {
        for (const d of [-1, 1]) {
          for (let k = 0; k < 4; k++) shape(c, `M${d * 52} ${-16 + k * 13} Q${d * (168 - k * 14)} ${-52 + k * 22} ${d * (206 - k * 30)} ${-8 + k * 21} Q${d * 130} ${4 + k * 13} ${d * 52} ${-2 + k * 13}Z`, k % 2 ? '#f3dcae' : '#2f8f8a', 3.4, '#8a6234');
        }
        disc(c, 0, 0, 54, '#ffb02e', 4.4, '#8a6234');
        drawEye(c, 0, 2, 74, swing(r, 0.5, 0.9), r.calm ? 0 : lidAt(r.t + 2));
      });
    }
    const glow = r.calm ? 0.2 : Math.max(0, Math.sin(r.t * 0.6)) * 0.7;
    stand(c, r, -770, 90, () => drawStoneCat(c, glow));
    stand(c, r, 770, 90, () => {
      c.scale(-1, 1);
      drawStoneCat(c, glow);
    });
    [-594, 594, -330, 330].forEach((x, i) => {
      if (!r.sees(x, 120)) return;
      shine(c, x, -290, 120, '#ffc26a', 0.5);
      at(c, x, -210, () => drawTorch(c, r.calm ? 0 : r.t, i));
    });
    for (const [x, color, band, s] of [[-656, '#c8703f', '#2f8f8a', 1], [-600, '#e0a050', '#8f3b2e', 0.76], [640, '#c8703f', '#2f8f8a', 1.05], [-1050, '#e0a050', '#2f8f8a', 1.1], [1060, '#c8703f', '#8f3b2e', 1]]) stand(c, r, x, 50, () => drawClayJar(c, color, band), 0, s);
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#d9a862');
    rect(c, r.x0, 0, wide(r), 54, '#f2d08e');
    waves(c, r, 20, '#dcb26a', 3.6, 130, 7);
    waves(c, r, 38, '#dcb26a', 3.6, 170, 8);
    below(c, r, 'under the sand', 54, (s) => {
      for (const [x, y] of [[60, 40], [330, 120]]) at(s, x, y, () => {
        line(s, [-26, 0, 26, 0], '#f0d9a4', 9);
        for (const d of [-1, 1]) for (const q of [-5, 5]) disc(s, d * 29, q, 7, '#f0d9a4');
      }, 1, 0.3);
      s.globalAlpha = 0.5;
      at(s, 200, 104, () => drawClayJar(s, '#c98f4c', '#b87a3c'), 0.8, 0.5);
      s.globalAlpha = 1;
      for (let i = 0; i < 16; i++) disc(s, chance(i, 2) * 470, 20 + chance(i, 6) * 220, 3 + chance(i, 4) * 6, '#c4934f', 0, INK, 3);
    });
    floorLine(c, r);
  }
};

// --- 27 The Sift: a beach that plays everything back ----------------------------------------------------------
const TIDE_TINT = Object.freeze({ thrive: ['#ff8f8f', 0.24], endure: ['#1f4a7a', 0.34] });
const DUNES = Object.freeze([[-980, 420, 118], [-420, 380, 84], [140, 460, 100], [700, 420, 126], [1120, 300, 90]]);
const theSift = {
  back(c, r) {
    // Flow, thrive, endure: the tide colours the sky (stage_toy_fx.js)
    const tide = getSiftTide(r.calm ? 0 : r.t);
    for (const [look, k] of [[TIDE_TINT[tide.tide.id], 1 - tide.blend], [TIDE_TINT[tide.nextTide.id], tide.blend]]) {
      if (!look || k < 0.01) continue;
      const was = c.globalAlpha;
      c.globalAlpha = was * look[1] * k;
      rect(c, r.x0, TOP, wide(r), -TOP, look[0]);
      c.globalAlpha = was;
    }
    // The sun is a record, and it is still playing
    if (r.sees(470, 200)) {
      shine(c, 470, -400, 210, '#ffe3c0', 0.8);
      disc(c, 470, -400, 104, '#ff9d7a');
      for (const q of [88, 72, 56]) disc(c, 470, -400, q, null, 4, '#ffb89a');
      at(c, 470, -400, () => line(c, [0, -40, 0, -98], '#ffd9c4', 6), 1, r.calm ? 0.4 : r.t * 0.7);
      disc(c, 470, -400, 30, '#ffe9c8');
    }
    for (const [x, y, w] of [[-760, -520, 210], [-250, -580, 160], [60, -500, 120], [860, -560, 190]]) if (r.sees(x, w)) for (let k = 0; k < 3; k++) rect(c, x - w / 2 + k * 18, y + k * 17, w - k * 36, 9, 'rgba(255, 255, 255, 0.6)', 0, INK, 5);
    rect(c, r.x0, -190, wide(r), 190, '#4fb8b0');
    waves(c, r, -168, '#8fe3d6', 4, 90);
    waves(c, r, -138, '#7ad8cb', 4, 120);
    for (const [x, w, h] of DUNES) {
      if (!r.sees(x, w)) continue;
      c.beginPath();
      c.moveTo(x - w / 2, 4);
      c.quadraticCurveTo(x - w * 0.1, -h * 2, x + w / 2, 4);
      c.closePath();
      c.fillStyle = '#f2c79c';
      c.fill();
      c.lineWidth = 3.4;
      c.strokeStyle = '#d19a6e';
      c.stroke();
      for (let k = 1; k < 3; k++) shape(c, `M${x - w * (0.34 - k * 0.07)} ${-h * 0.14} Q${x - w * 0.07} ${-h * (1.72 - k * 0.5)} ${x + w * (0.34 - k * 0.07)} ${-h * 0.14}`, null, 3.4, '#e0ac80');
    }
  },
  things(c, r) {
    stand(c, r, -830, 190, () => drawTapeReel(c, r.calm ? 0.3 : r.t * 0.5));
    const ring = Math.sin(r.calm ? 0 : r.t * 1.6);
    if (r.sees(0, 320)) {
      for (let k = 0; k < 3; k++) {
        const q = r.calm ? 0.3 + k * 0.25 : (r.t * 0.5 + k / 3) % 1;
        c.globalAlpha = (1 - q) * 0.75;
        disc(c, 0, -226, 96 + q * 190, null, 6, '#ffffff', 76 + q * 130);
      }
      c.globalAlpha = 1;
      at(c, 0, 0, () => drawBellGate(c, ring * 0.12));
    }
    const listen = r.calm ? 0 : Math.sin(r.t * 3.2) * 0.03;
    stand(c, r, -600, 130, () => drawShellHorn(c, '#ff9fb4', '#ffe0e6', listen));
    stand(c, r, 620, 130, () => {
      c.scale(-1, 1);
      drawShellHorn(c, '#a78bfa', '#ece4ff', -listen);
    });
    stand(c, r, -330, 90, () => {
      c.scale(-0.62, 0.62);
      drawShellHorn(c, '#ffc766', '#fff3d4', listen * 2);
    });
    for (const [x, h, color] of [[-1040, 190, '#ff8fa8'], [-980, 140, '#ffb89a'], [-440, 170, '#ffb89a'], [-395, 120, '#ff8fa8'], [430, 180, '#ff8fa8'], [820, 200, '#ffb89a'], [880, 142, '#ff8fa8'], [1050, 170, '#ffb89a']]) stand(c, r, x, 60, () => drawFeatherReed(c, h, color, swing(r, 1.2 + h * 0.002, 12)));
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#d9a678');
    for (const [y, color] of [[0, '#ffe3bd'], [44, '#f2c79c'], [104, '#e0ac80'], [176, '#cc9468']]) {
      rect(c, r.x0, y, wide(r), 80, color);
      if (y) waves(c, r, y, color, 16, 150, 12);
    }
    cells(r.x0, r.x1, 150, (x, i) => shape(c, `M${x + 20} 26 q14 -9 28 0 t28 0 M${x + 96 + (i % 2) * 10} 18 q12 -7 24 0`, null, 3.2, '#e8bd8c'));
    below(c, r, 'in the sand', 60, (s) => {
      for (const [x, y, q] of [[70, 30, 0.3], [260, 96, -0.4], [410, 40, 0.1]]) at(s, x, y, () => {
        shape(s, 'M-22 14 Q-26 -16 0 -22 Q26 -16 22 14 Q0 20 -22 14Z', '#ffe3bd');
        for (const k of [-10, 0, 10]) line(s, [k * 0.4, 12, k, -12], '#e0ac80', 3);
      }, 1, q);
      for (const [x, y] of [[150, 130], [350, 170]]) at(s, x, y, () => drawNoteMark(s, '#c08a62', 0.9), 1, 0.4);
    });
    const glow = mixTideValue(getSiftTide(r.t), 'ichorGlow') || 0.85;
    for (const p of r.pools) if (r.sees(p.x, p.width)) tidePool(c, p, r, glow);
    floorLine(c, { x0: r.x0, x1: r.x1 });
  }
};
/** A pool of what the tide left. It burns. */
function tidePool(c, p, r, glow) {
  const w = p.width / 2 + 5;
  shine(c, p.x, -12, w * 1.7, '#ff6ad5', 0.3 + glow * 0.24);
  at(c, p.x, 0, () => {
    poly(c, [-w, -4, -w * 0.5, -9, 0, -5, w * 0.5, -9, w, -4, w - 12, 28, 0, 36, 12 - w, 28], '#e04fd0', 4);
    for (const [q, color] of [[0.9, '#ffb0f0'], [-1.2, '#8ff0e4']]) line(c, [-w * 0.5 + Math.sin(r.t * q) * 14, 7, -w * 0.1 + Math.sin(r.t * q) * 14, 8], color, 5);
    for (let i = 0; i < 3; i++) {
      const b = (r.t * 0.6 + i / 3) % 1;
      disc(c, -w * 0.5 + i * w * 0.5, 12 - b * 18, 3 + b * 5, '#ffe0f8', b > 0.7 ? 2 : 0);
    }
  });
}

// --- 28 Video Studio: a cinema with one viewer -----------------------------------------------------------------
function velvet(s) {
  rect(s, 0, 0, 480, 720, '#8a74c8');
  for (let i = 0; i < 8; i++) {
    rect(s, i * 60, 0, 30, 720, '#957fd2');
    line(s, [i * 60, 0, i * 60, 720], '#7460b4', 4);
  }
}
const videoStudio = {
  back(c, r) {
    cells(r.x0, r.x1, 480, (x) => stamp(c, 'velvet', x, TOP, 481, 720, 0.6, velvet));
    rect(c, r.x0, -612, wide(r), 20, '#ffc766', 4);
    cells(r.x0, r.x1, 80, (x) => shape(c, `M${x} -594 q40 62 80 0`, '#c8475f', 4));
    [[-690, '#4f9fe0', 1], [640, '#7ed957', 0]].forEach(([x, color, k]) => stand(c, r, x, 90, () => drawPoster(c, color, k, ...(k ? ['A ZOMBIE', 'LEARNS TO TYPE'] : ['PAINT DRYING', 'PART 9'])), -410));
  },
  things(c, r) {
    // The screen, and who looks out of it
    const x = -400;
    const y = -500;
    if (r.sees(0, 480)) {
      shine(c, 0, -330, 470, '#f2e6ff', 0.5);
      rect(c, x - 16, y - 16, 832, 372, '#3a2f5c', 5, INK, 12);
      rect(c, x, y, 800, 340, '#efe6ff', 4, INK, 6);
      drawEye(c, 0, y + 122, 226, swing(r, 0.7, 0.9), r.calm ? 0 : lidAt(r.t));
      word(c, 'THE MISSING FRAME', x + 24, y + 30, comic(20), '#5a4590', 'left');
      word(c, '1 VIEW', x + 776, y + 30, comic(17), '#8a74c8', 'right');
      const played = 760 * (r.calm ? 0.42 : 0.5 + Math.sin(r.t * 0.11) * 0.3);
      rect(c, x + 20, y + 288, 760, 10, '#c9b9ea', 0, INK, 5);
      rect(c, x + 20, y + 288, played, 10, '#ff4a5f', 0, INK, 5);
      disc(c, x + 20 + played, y + 293, 11, '#ff4a5f', 3.4);
      poly(c, [x + 24, y + 310, x + 40, y + 320, x + 24, y + 330], '#5a4590');
      word(c, '04:20 / 10:01', x + 56, y + 321, plain(16), '#5a4590', 'left');
    }
    for (const q of [-470, 470]) stand(c, r, q, 60, () => drawRingLamp(c));
    stand(c, r, -650, 60, () => at(c, 0, -66, () => drawReel(c, r.calm ? 0 : r.t * 0.8)));
    stand(c, r, 660, 50, () => drawPopcorn(c, 1.25));
    // Ninety-nine empty seats
    cells(Math.max(r.x0, -1180), Math.min(r.x1, 1180), 88, (q, i) => {
      if (Math.abs(q + 44) > 880) return;
      at(c, q + 44, 0, () => drawSeat(c, i === 2 ? '#ffb02e' : '#c8475f', String(i + 50)));
      if (i === 2) at(c, q + 44, -106, () => drawEye(c, 0, 0, 58, 0, r.calm ? 0 : lidAt(r.t + 1.3)));
    });
    if (r.sees(0, 130)) at(c, 0, -560, () => {
      rect(c, -104, -25, 208, 50, r.calm || Math.sin(r.t * 3) > -0.5 ? '#ff4a5f' : '#a8384a', 4.6, INK, 9);
      word(c, '● LIVE (HELLO?)', 0, 1, comic(18), '#ffffff');
    });
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#5a3a6c');
    rect(c, r.x0, 0, wide(r), 48, '#b04a68');
    cells(r.x0, r.x1, 92, (x) => {
      poly(c, [x + 46, 10, x + 66, 25, x + 46, 40, x + 26, 25], '#c8607c');
      disc(c, x, 25, 5, '#ffc766');
    });
    rect(c, r.x0, 44, wide(r), 9, '#ffc766', 3);
    below(c, r, 'film', 60, (s) => {
      for (const [y, x] of [[30, 0], [124, 40]]) {
        rect(s, 0, y, 481, 62, '#463058');
        for (let i = 0; i < 10; i++) {
          rect(s, i * 48 + x % 48, y + 5, 20, 8, '#6f4f86', 0, INK, 2);
          rect(s, i * 48 + x % 48, y + 49, 20, 8, '#6f4f86', 0, INK, 2);
        }
        for (let i = 0; i < 5; i++) rect(s, i * 96 + 10, y + 17, 76, 28, '#6a4a80', 0, INK, 3);
      }
    });
    floorLine(c, r);
  }
};

// --- 29 Browser Cache: a hotel where no door quite closes ---------------------------------------------------------
export const DOORS = Object.freeze([
  [-1010, '#ff9f6b', '#c9693a', 'FRONT', 0.5, false], [-800, '#6fb0e8', '#3f7fbf', '404', 0.12, true], [-560, '#ff8fb4', '#c9577f', '403', 0.34, false],
  [-330, '#8fd6b0', '#4f9f78', '200', 0.7, false], [330, '#c9a0ff', '#8f63d0', '418', 0.28, false], [560, '#ffd166', '#c9962e', 'DO NOT', 0.14, true], [800, '#ff8f7a', '#c9574a', '502', 0.44, false], [1010, '#6fd0d6', '#3a98a0', 'F12', 0.3, false]
]);
function hotelWall(s) {
  rect(s, 0, 0, 480, 720, '#6f92cf');
  for (let i = 0; i < 6; i++) {
    rect(s, i * 80, 0, 40, 720, '#7b9dd8');
    for (let y = 50; y < 690; y += 94) at(s, i * 80 + 20, y + (i % 2) * 47, () => {
      disc(s, 0, -6, 8, '#9dbaea');
      poly(s, [-5, -2, 5, -2, 9, 16, -9, 16], '#9dbaea');
    });
  }
}
const browserCache = {
  back(c, r) {
    cells(r.x0, r.x1, 480, (x) => stamp(c, 'hotel wall', x, TOP, 481, 720, 0.7, hotelWall));
    rect(c, r.x0, -126, wide(r), 126, '#4f6fae');
    cells(r.x0, r.x1, 116, (x) => rect(c, x + 12, -106, 92, 88, null, 4, '#3f5c98', 5));
    rect(c, r.x0, -136, wide(r), 13, '#ffe2a0', 3.4);
    rect(c, r.x0, -610, wide(r), 20, '#ffe2a0', 3.4);
  },
  things(c, r) {
    for (const [x, color, dark, plate, gap, eyes] of DOORS) {
      const open = r.calm ? gap : Math.max(0.04, gap + Math.sin(r.t * 0.8 + x) * 0.09);
      const look = eyes && !r.calm && Math.sin(r.t * 1.3 + x) < -0.94; // it blinks
      stand(c, r, x, 120, () => drawHotelDoor(c, color, dark, plate, open, eyes && !look));
    }
    for (const x of [-905, -680, -445, 445, 680, 905]) {
      if (!r.sees(x, 110)) continue;
      shine(c, x, -250, 96, '#ffe9a8', 0.55);
      at(c, x, -228, () => drawSconce(c));
    }
    // The desk, and the sign that lets the draught in
    if (r.sees(0, 260)) {
      shine(c, 0, -420, 230, '#fff0b8', 0.5);
      drawAjar(c, 0, -420, 218, 0.55 + swing(r, 0.9, 0.3), r.calm ? 0 : r.t);
      at(c, 0, -222, () => drawKeyRack(c));
      rect(c, -176, -104, 352, 104, '#9c6a42', 4.8, INK, 8);
      for (let i = 0; i < 4; i++) rect(c, -160 + i * 82, -82, 74, 68, null, 3.6, '#7a4e2e', 5);
      rect(c, -190, -118, 380, 20, '#ffe2a0', 4.4, INK, 6);
      shape(c, 'M96 -120 a20 20 0 0 1 40 0Z', '#ffd23e', 4);
      disc(c, 116, -143, 4, '#ffd23e', 3);
      rect(c, -128, -142, 96, 24, '#fffdf6', 3.4, INK, 3);
      word(c, 'BACK SOON', -80, -129, comic(12), INK);
    }
    stand(c, r, -700, 60, () => drawHourglass(c, 0, 0, 0.78, r.calm ? 0 : r.t, r.calm ? 0 : Math.max(0, Math.sin(r.t * 2.6)) ** 0.7 * 26));
    stand(c, r, 690, 100, () => drawTrolley(c));
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#3f5488');
    rect(c, r.x0, 0, wide(r), 46, '#c8526a');
    for (const [x, , , , gap] of DOORS) if (r.sees(x, 160)) at(c, x, 0, () => drawDoorLight(c, gap));
    cells(r.x0, r.x1, 78, (x) => shape(c, `M${x + 10} 30 q29 -26 58 0`, null, 4, '#ffb89a'));
    rect(c, r.x0, 6, wide(r), 5, '#ffd76a');
    rect(c, r.x0, 42, wide(r), 8, '#ffd76a', 3);
    below(c, r, 'the basement', 60, (s) => {
      for (const [x, y] of [[40, 24], [200, 24], [360, 24], [120, 140], [280, 140], [430, 140]]) {
        rect(s, x, y, 52, 92, '#5670ac', 3, '#6c88c6', 5);
        disc(s, x + 42, y + 48, 4, '#8fa8de');
      }
      rect(s, 0, 122, 481, 6, '#5670ac');
    });
    floorLine(c, r);
  }
};

// --- 30 Music Player: inside the jukebox ------------------------------------------------------------------------------
const ARCHES = Object.freeze([[640, '#ff8fb4'], [590, '#ffd166'], [540, '#6fe0e8']]);
const musicPlayer = {
  back(c, r) {
    cells(r.x0, r.x1, 480, (x) => stamp(c, 'sleeves', x, TOP, 481, 720, 0.6, (s) => {
      rect(s, 0, 0, 481, 720, '#8a63c0');
      for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) at(s, i * 120 + 60, j * 120 + 60, () => drawSleeve(s, i * 3 + j * 7));
      rect(s, 0, 0, 481, 720, 'rgba(138, 99, 192, 0.5)');
    }));
    if (r.sees(0, 700)) {
      c.save();
      c.beginPath();
      c.arc(0, -130, 520, Math.PI, 0);
      c.lineTo(520, 10);
      c.lineTo(-520, 10);
      c.closePath();
      c.fillStyle = '#e6d2ff';
      c.fill();
      for (const [q, color] of ARCHES) {
        for (const [w, k] of [[40, INK], [30, color], [9, 'rgba(255, 255, 255, 0.6)']]) {
          c.beginPath();
          c.moveTo(-q, 10);
          c.lineTo(-q, -130);
          c.arc(0, -130, q, Math.PI, 0);
          c.lineTo(q, 10);
          c.lineWidth = w;
          c.strokeStyle = k;
          c.stroke();
        }
      }
      c.restore();
    }
  },
  things(c, r) {
    const beat = r.calm ? 0.3 : Math.max(0, Math.sin(r.t * 7.4)) ** 2;
    if (r.sees(0, 300)) {
      shine(c, 0, -400, 300, '#fff6dc', 0.5);
      at(c, 0, -400, () => drawRecord(c, 172, r.calm ? 0.2 : r.t * 1.9));
      // the arm
      line(c, [214, -556, 210, -470, 124, -404], INK, 17);
      line(c, [214, -556, 210, -470, 124, -404], '#fdfdff', 9);
      disc(c, 214, -558, 20, '#ff8fb4', 4.6);
      rect(c, 96, -420, 36, 22, '#ff8fb4', 4, INK, 5);
    }
    const colors = [['#ff8fb4', '#ffd0de'], ['#ffc766', '#ffe9b8'], ['#8fd673', '#d2f2bf'], ['#5fc4d6', '#c0edf4'], ['#a78bfa', '#ddd0ff']];
    for (let i = 0; i < 22; i++) {
      const x = -483 + i * 46;
      if (!r.sees(x, 30)) continue;
      const h = r.calm ? 90 + chance(i, 4) * 60 : 56 + ((Math.sin(r.t * 7.4 + i * 0.58) * 0.5 + 0.5) * 0.65 + (Math.cos(r.t * 4.9 - i * 0.33) * 0.5 + 0.5) * 0.35) * 118;
      at(c, x, 0, () => drawCrayonBar(c, h, ...colors[i % 5]));
    }
    for (const [x, f] of [[-760, false], [760, true]]) stand(c, r, x, 90, () => drawHumSpeaker(c, beat, f));
    stand(c, r, -950, 80, () => drawCassette(c));
    stand(c, r, 950, 80, () => drawCassette(c, '#6fe0e8'));
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#5a3a8c');
    cells(r.x0, r.x1, 52, (x) => rect(c, x + 1, 0, 50, 58, '#fffdf6', 3.4, INK, 5));
    cells(r.x0, r.x1, 52, (x, i) => {
      if ([0, 1, 3, 4, 5].includes(((i % 7) + 7) % 7)) rect(c, x + 37, 0, 30, 33, '#3a2a5c', 3, INK, 4);
    }, 60);
    rect(c, r.x0, 58, wide(r), 10, '#ffd166', 3.4);
    below(c, r, 'the works', 74, (s) => {
      for (const [x, y, q] of [[80, 70, 46], [190, 128, 34], [330, 62, 52], [430, 150, 38]]) {
        for (let i = 0; i < 10; i++) at(s, x, y, () => rect(s, -6, -q - 8, 12, 16, '#7450ac', 0, INK, 2), 1, (i / 10) * TAU);
        disc(s, x, y, q, '#7450ac');
        disc(s, x, y, q * 0.45, '#5a3a8c');
      }
    });
    floorLine(c, r);
  }
};

// --- 31 Slide Deck: the meeting that could have been a letter -------------------------------------------------------------
const slides = {
  back(c, r) {
    rect(c, r.x0, TOP, wide(r), -TOP, '#f6e9cf');
    cells(r.x0, r.x1, 60, (x) => line(c, [x, TOP, x, -120], '#efdfbf', 5));
    rect(c, r.x0, -116, wide(r), 116, '#dcc39a');
    rect(c, r.x0, -124, wide(r), 12, '#c9a873', 3, '#a8884f');
    [-880, 620, 900].forEach((x, k) => stand(c, r, x, 120, () => drawOfficeWindow(c, k), -360));
    cells(r.x0, r.x1, 560, (x) => {
      rect(c, x + 150, -640, 260, 26, '#ffffff', 4, '#b59a6a', 6);
      shine(c, x + 280, -600, 190, '#ffffff', 0.7);
    });
  },
  things(c, r) {
    stand(c, r, -330, 340, () => drawBoard(c, swing(r, 1.4, 0.014)));
    stand(c, r, 500, 90, () => drawPie(c));
    stand(c, r, 760, 60, () => drawWaterCooler(c, r.calm ? 0 : r.t));
    stand(c, r, -740, 60, () => drawMugTower(c), 0, 1, swing(r, 1.7, 0.02));
    stand(c, r, -960, 70, () => drawPottedPlant(c), 0, 1.2);
    stand(c, r, 960, 70, () => drawPottedPlant(c), 0, 1.2);
    for (const [x, color] of [[170, '#ef8a6b'], [270, '#5f8fb5'], [640, '#8fb56a']]) stand(c, r, x, 50, () => drawOfficeChair(c, color));
    for (const [x, color, a, b] of [[100, '#fff07a', 'LUNCH', '12:00'], [186, '#ffb3c7', 'WHO', 'ATE IT?'], [272, '#b9f0a4', 'NOT', 'ME']]) stand(c, r, x, 50, () => {
      rect(c, -36, 0, 72, 72, color, 3);
      word(c, a, 0, 28, comic(14), '#4a4632');
      word(c, b, 0, 48, comic(13), '#4a4632');
      disc(c, 0, 2, 5, '#e2574c', 2.4);
    }, -404 + (x % 3) * 9, 1, ((x % 5) - 2) * 0.03);
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#9a86a8');
    cells(r.x0, r.x1, 120, (x, i) => {
      rect(c, x + 1, 2, 118, 48, i % 2 ? '#b9a6c4' : '#c9b8d2', 3, INK, 4);
      for (let k = 0; k < 3; k++) line(c, [x + 18 + k * 34, 17 + (k % 2) * 14, x + 32 + k * 34, 17 + (k % 2) * 14], '#a08cae', 4);
    });
    below(c, r, 'the archive', 56, (s) => {
      for (const [x, y, label] of [[24, 30, 'Q1'], [180, 30, 'Q2'], [336, 30, 'Q3'], [100, 136, 'Q4'], [262, 136, 'OOPS']]) {
        rect(s, x, y, 124, 84, '#8a7598', 3, '#7a6688', 4);
        rect(s, x - 6, y - 8, 136, 20, '#8a7598', 3, '#7a6688', 4);
        word(s, label, x + 62, y + 48, comic(22), '#a997b6');
      }
    });
    floorLine(c, r);
  }
};

// --- 32 Rocket Corp Gates: the launch tower at dusk ----------------------------------------------------------------------------
const TOWNS = Object.freeze([[-1080, 170, 420], [-900, 150, 560], [-700, 180, 380], [-500, 140, 500], [740, 150, 470], [900, 180, 590], [1090, 160, 400]]);
const rocketGates = {
  back(c, r) {
    shine(c, -420, -520, 260, '#fff0d0', 0.7);
    disc(c, -420, -520, 74, '#fff3da');
    for (let i = 0; i < 26; i++) disc(c, -1150 + chance(i, 1) * 2300, -700 + chance(i, 4) * 200, 1.6 + chance(i, 6) * 1.6, '#fff0d8');
    for (const [x, w, h] of TOWNS) if (r.sees(x + 70, w)) rect(c, x + 70 - w * 0.4, -h * 0.72, w * 0.8, h * 0.72, '#c97a9c', 0, INK, 5);
    for (const [x, w, h] of TOWNS) {
      if (r.sees(x, w)) stamp(c, `town ${x}`, x - w / 2 - 4, -h - 4, w + 8, h + 8, 1, (s) => at(s, w / 2 + 4, h + 4, () => drawOfficeTower(s, w, h, '#a86a96', '#ffe2a0', x)));
    }
    // Head office
    if (r.sees(-40, 320)) {
      stamp(c, 'head office', -330, -664, 580, 668, 1, (s) => at(s, 290, 664, () => {
        drawOfficeTower(s, 560, 640, '#f2dcc8', '#8fd0e8', 3);
        rect(s, -280, -640, 560, 46, '#ff8a4a', 4, '#5b3f78', 5);
        rect(s, -280, -70, 560, 74, '#e0bfa6', 3.4, '#5b3f78');
        rect(s, -70, -76, 140, 80, '#8fd0e8', 4, '#5b3f78', 5);
        line(s, [0, -74, 0, 0], '#5b3f78', 4);
      }));
      at(c, -40, -366, () => drawRocketBadge(c, 78));
    }
  },
  things(c, r) {
    if (r.sees(470, 200)) {
      at(c, 560, 0, () => drawGantry(c, 130, 620));
      const puff = r.calm ? 0 : r.t;
      at(c, 420, -262, () => drawRocket(c, false), 1.5);
      for (let i = 0; i < 6; i++) {
        const k = (puff * 0.22 + i / 6) % 1;
        c.globalAlpha = (1 - k) * 0.85;
        disc(c, 420 + (i % 2 ? 1 : -1) * (20 + k * 130), -26 - k * 34, 20 + k * 34, '#fff3e6');
      }
      c.globalAlpha = 1;
      for (const y of [-180, -380]) rect(c, 478, y, 62, 14, '#ffb07a', 3.6, INK, 3);
    }
    stand(c, r, -760, 90, () => drawGuardBooth(c, r.calm ? 0 : 0.5 + 0.5 * Math.sin(r.t * 1.6)));
    stand(c, r, -330, 140, () => drawBillboard(c, 'WE NEVER DELETE', 'ANYTHING'));
    stand(c, r, 820, 140, () => drawBillboard(c, 'NOW HIRING', '(NOT YOU)'));
    for (const [x, turn] of [[-560, -1.1], [180, -2.1]]) stand(c, r, x, 260, () => drawFloodlight(c, turn + swing(r, 0.5, 0.22)));
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#6a5484');
    rect(c, r.x0, 0, wide(r), 50, '#a890b4');
    cells(r.x0, r.x1, 56, (x) => poly(c, [x, 24, x + 26, 24, x + 14, 44, x - 12, 44], '#ffc62e'), 20);
    for (const y of [22, 45]) line(c, [r.x0, y, r.x1, y], INK, 3);
    below(c, r, 'the pipes', 56, (s) => {
      for (const [y, color] of [[30, '#806a9a'], [84, '#7a6494'], [150, '#806a9a']]) {
        rect(s, 0, y, 481, 30, color);
        rect(s, 0, y + 4, 481, 5, '#9a86b2');
        for (const x of [60, 300]) rect(s, x + y * 0.4, y - 6, 20, 42, '#9a86b2', 0, INK, 4);
      }
    });
    floorLine(c, r);
  }
};

// --- 33 Rocket Corp HQ: think inside the box ----------------------------------------------------------------------------------------
function labWall(s) {
  rect(s, 0, 0, 480, 720, '#dfe7f2');
  for (let j = 0; j < 6; j++) for (let i = 0; i < 3; i++) {
    rect(s, i * 160 + 4, j * 120 + 4, 152, 112, (i + j) % 2 ? '#e9eff8' : '#e4ebf5', 3, '#c6d2e2', 8);
    for (const [x, y] of [[16, 16], [144, 16], [16, 104], [144, 104]]) disc(s, i * 160 + x, j * 120 + y, 3, '#c6d2e2');
  }
}
const rocketCorp = {
  back(c, r) {
    cells(r.x0, r.x1, 480, (x) => stamp(c, 'lab wall', x, TOP, 481, 720, 0.7, labWall));
    rect(c, r.x0, -212, wide(r), 26, '#ff8a4a', 3.4, '#c9683a');
    rect(c, r.x0, -178, wide(r), 8, '#ffc62e');
    ['JAN', 'FEB', 'MAR', 'APR'].forEach((m, i) => stand(c, r, [-590, -482, 482, 590][i], 60, () => drawEmployee(c, m), -380 + (i % 2) * 12, 1, (i - 1.5) * 0.015));
    for (const x of [-900, 900]) stand(c, r, x, 120, () => {
      disc(c, 0, 0, 104, '#8f9ab0', 5);
      disc(c, 0, 0, 84, '#4f86c4', 4);
      for (let i = 0; i < 8; i++) disc(c, -60 + chance(i, 2) * 120, -60 + chance(i, 5) * 110, 2.6, '#ffffff');
      at(c, 0, 14, () => drawRocket(c, true, r.calm ? 0 : r.t), 0.36, 0.5);
      for (let i = 0; i < 8; i++) disc(c, Math.cos((i * TAU) / 8) * 94, Math.sin((i * TAU) / 8) * 94, 4, '#dfe7f2', 2);
    }, -400);
  },
  things(c, r) {
    stand(c, r, 0, 200, () => {
      shine(c, 0, -170, 260, '#ffe9c8', 0.5);
      drawChamber(c, swing(r, 1.5, 7));
    });
    stand(c, r, -590, 200, () => drawConveyor(c, 330, r.calm ? 0 : r.t));
    stand(c, r, 590, 200, () => drawConveyor(c, 330, r.calm ? 0 : r.t + 1.2));
    stand(c, r, -700, 80, () => drawLabPoster(c, 'THINK', 'INSIDE', 'THE BOX'), -400);
    stand(c, r, 700, 80, () => drawLabPoster(c, 'THE BOX', 'IS ALWAYS', 'RIGHT'), -400);
    stand(c, r, 840, 60, () => drawOrangeBox(c, 74), -44);
    stand(c, r, 930, 50, () => drawOrangeBox(c, 52), -30);
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#8fa0b8');
    cells(r.x0, r.x1, 130, (x, i) => {
      rect(c, x + 1, 2, 128, 44, i % 2 ? '#f6f9fd' : '#e6ecf5', 3, INK, 3);
      line(c, [x + 18, 14, x + 62, 12], '#ffffff', 5);
    });
    cells(r.x0, r.x1, 48, (x) => poly(c, [x, 48, x + 24, 48, x + 14, 64, x - 10, 64], '#ff8a4a'), 20);
    for (const y of [47, 65]) line(c, [r.x0, y, r.x1, y], INK, 3);
    below(c, r, 'the stock', 72, (s) => {
      for (const [x, y] of [[70, 62], [200, 62], [330, 62], [450, 62], [135, 160], [265, 160], [395, 160]]) at(s, x, y, () => {
        poly(s, [0, -40, 38, -20, 0, 0, -38, -20], '#a9b8ce');
        poly(s, [-38, -20, 0, 0, 0, 42, -38, 22], '#9aabc2');
        poly(s, [38, -20, 0, 0, 0, 42, 38, 22], '#8496b0');
      });
    });
    floorLine(c, r);
  }
};

// --- 34 Zero-Day: where the last frame went ----------------------------------------------------------------------------------------------
const zeroDay = {
  back(c, r) {
    cells(r.x0, r.x1, 480, (x) => stamp(c, 'the wall of copies', x, TOP, 481, 720, 0.8, (s) => {
      rect(s, 0, 0, 481, 720, '#3a8a92');
      for (let i = 0; i < 481; i += 40) line(s, [i, 0, i, 720], '#43969e', 2);
      for (let j = 0; j < 720; j += 40) line(s, [0, j, 481, j], '#43969e', 2);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) at(s, i * 160 + 80, j * 136 + 104, () => drawCopy(s, i + j * 3 + 1), 1, (chance(i + j * 5, 3) - 0.5) * 0.14);
      for (let j = 0; j < 4; j++) {
        shape(s, `M0 ${j * 136 + 46} q60 12 120 2 t120 2 t120 -2 t121 -2`, null, 3, '#cfeee8');
        for (let i = 0; i < 3; i++) rect(s, i * 160 + 76, j * 136 + 38, 9, 20, '#ffc62e', 2.4, INK, 2);
      }
    }));
    rect(c, r.x0, -118, wide(r), 118, '#2a6a72');
    rect(c, r.x0, -126, wide(r), 11, '#8ff0e4', 3.4);
  },
  things(c, r) {
    const t = r.calm ? 0 : r.t;
    for (const [pts, color] of [[[-620, -90, -620, -300, -520, -360, -520, TOP], '#ef6f6c'], [[-590, -70, -590, -270, -470, -330, -470, TOP], '#ffc62e'], [[600, -90, 600, -290, 500, -350, 500, TOP], '#a78bfa'], [[632, -70, 632, -330, 540, -390, 540, TOP], '#6fe0e8']]) {
      if (r.sees((pts[0] + pts[6]) / 2, 120)) drawCableRun(c, pts, color);
    }
    if (r.sees(-312, 180)) {
      const y = -268 + swing(r, 0.9, 4);
      for (const d of [-1, 1]) line(c, [-312 + d * 84, TOP, -312 + d * 84, y - 92], '#cfeee8', 4);
      at(c, -312, y, () => drawStolenFrame(c, r.calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.7)), 0.74);
    }
    stand(c, r, 0, 230, () => drawThiefsDesk(c, t));
    for (const [x, k] of [[-620, 0], [620, 1]]) stand(c, r, x, 90, () => {
      // what he stores it all on
      rect(c, -66, -218, 132, 218, '#2c5a68', 4.6, INK, 8);
      for (let i = 0; i < 5; i++) {
        rect(c, -54, -204 + i * 40, 108, 30, '#4f8f98', 3, INK, 4);
        for (let q = 0; q < 4; q++) disc(c, -42 + q * 15, -189 + i * 40, 4, Math.sin(t * (3 + q) + i * 2 + q * 5 + k) > 0.2 ? ['#a6ff8c', '#ffc62e', '#ff8fa8'][(i + q) % 3] : '#2c5a68', 1.6);
        line(c, [22, -189 + i * 40, 44, -189 + i * 40], '#2c5a68', 4);
      }
    });
    stand(c, r, -450, 70, () => drawEraserPile(c));
    stand(c, r, 370, 70, () => drawPencilMug(c), 0, 1.3);
    stand(c, r, -800, 60, () => drawCrumple(c, 26, '#effbf8', 1), -24);
    stand(c, r, -860, 60, () => drawCrumple(c, 20, '#d6f4ee', 2), -18);
    stand(c, r, 800, 60, () => drawFloppy(c), 0, 0.9);
  },
  ground(c, r) {
    // A cutting mat, with a ruler at its edge
    rect(c, r.x0, 0, wide(r), 420, '#226a5e');
    rect(c, r.x0, 0, wide(r), 30, '#ffe2a0', 3);
    cells(r.x0, r.x1, 12, (x, i) => line(c, [x, 2, x, i % 10 === 0 ? 20 : i % 5 === 0 ? 14 : 9], '#6a4a1e', i % 10 === 0 ? 3 : 2));
    cells(r.x0, r.x1, 120, (x, i) => word(c, String(Math.abs(i)), x + 9, 20, plain(12), '#6a4a1e'));
    cells(r.x0, r.x1, 480, (x) => stamp(c, 'cutting mat', x, 32, 481, 300, 0.7, (s) => {
      rect(s, 0, 0, 481, 300, '#2f8577');
      for (let i = 0; i < 481; i += 24) line(s, [i, 0, i, 300], i % 120 ? '#3a9486' : '#8fe0cc', i % 120 ? 1.6 : 3);
      for (let j = 0; j < 300; j += 24) line(s, [0, j, 481, j], j % 120 ? '#3a9486' : '#8fe0cc', j % 120 ? 1.6 : 3);
      line(s, [120, 240, 360, 0], '#6cc8b4', 3);
      disc(s, 240, 120, 84, null, 3, '#6cc8b4');
    }));
    floorLine(c, r);
  }
};

export const ROOMS_C = Object.freeze({
  dark_core: { ...darkCore, haze: ['#f4f7ff', 0.5], sky: [0, '#7fa9e0', 0.55, '#c9d8f2', 1, '#ffe6c8'], sign: 'LAKE://SHOWDOWN — SOMEBODY KNOCKED OVER THE INK', ink: '#1f3f8f' },
  ice_caves: { ...iceCaves, roof: true, haze: ['#ffffff', 0.5], sky: [0, '#8fc9e8', 1, '#c9ecfa'], sign: 'CAVE://THIN_ICE — SING QUIETLY', ink: '#2f6f9f' },
  desert_pyramid: { ...desertPyramid, roof: true, haze: ['#fff3d4', 0.5], sky: [0, '#cf9f5e', 1, '#e8c284'], sign: 'TOMB://FRAME_ONE — THE OLDEST ANIMATION', ink: '#6b3f1c' },
  the_sift: { ...theSift, haze: ['#fff6ea', 0.5], sky: [0, '#5fc0c4', 0.5, '#b6e6dc', 1, '#ffd9d0'], sign: 'BEACH://THE_SIFT — IT PLAYS EVERYTHING BACK', ink: '#1f6a70' },
  video_studio: { ...videoStudio, roof: true, haze: ['#f4ecff', 0.45], sky: [0, '#7460b4', 1, '#8a74c8'], sign: 'LONELYVISION://CINEMA — 99 SEATS LEFT', ink: '#fff0c8' },
  browser_cache: { ...browserCache, roof: true, haze: ['#eef4ff', 0.48], sky: [0, '#5f82c0', 1, '#6f92cf'], sign: 'AJAR://HOTEL — PLEASE CLOSE THE DOOR. ANY DOOR', ink: '#fff6dc' },
  music_player: { ...musicPlayer, roof: true, haze: ['#fff4ff', 0.45], sky: [0, '#7a4fb0', 1, '#a078d0'], sign: 'HUMDINGER://JUKEBOX — IT KNOWS ONE SONG', ink: '#fff0c8' },
  slides: { ...slides, roof: true, haze: ['#fffdf6', 0.55], sky: [0, '#f6e9cf', 1, '#dcc39a'], sign: 'WOBBLY_EASEL://MEETING — THIS COULD HAVE BEEN A LETTER', ink: '#6b5a3c' },
  rocket_corp_exterior: { ...rocketGates, haze: ['#fff0e2', 0.45], sky: [0, '#6a5aa8', 0.5, '#d9869c', 1, '#ffcf9a'], sign: 'GATE://ROCKET_CORP — TAKE THE STAIRS', ink: '#fff0d8' },
  rocket_corp: { ...rocketCorp, roof: true, haze: ['#ffffff', 0.5], sky: [0, '#dfe7f2', 1, '#c9d6e6'], sign: 'LAB://THE_BOX — THINK INSIDE', ink: '#4a5a78' },
  zero_day: { ...zeroDay, roof: true, haze: ['#e6fffa', 0.48], sky: [0, '#2f7a82', 1, '#3a8a92'], sign: 'ROOT://ZERO_DAY — 34 COPIES, NONE OF THEM RIGHT', ink: '#effffb' }
});
