// The rooms of stages 11 to 17. See rooms_a.js.
import { INK, at, cells, chance, disc, line, poly, rect, shape, stamp, word } from './pen.js?v=1.1';
import { TAU, TOP, plain, shine } from './room_props_a.js?v=1.1';
import {
  GATE_ROOTS, GIFTS, drawBackdrop, drawBackupLadder, drawBalloon, drawBookcase, drawCamera, drawCatWindow, drawClapper, drawCloudCabinet, drawCurtain, drawDirectorsChair, drawFishbowl, drawFossil,
  drawGift, drawGlobeLamp, drawGumballs, drawHallWindow, drawLantern, drawLoopBanner, drawMushroom, drawPillar, drawPuff, drawPuppetCross, drawRoot, drawRootGate, drawScratchPost, drawSpotlight,
  drawStall, drawTabHouse, drawThrone, drawWheelHub, drawWheelRim, drawYarn
} from './room_props_b.js?v=1.2';
import { ISLAND, below, floorLine, stand } from './rooms_a.js?v=1.1';

const wide = (r) => r.x1 - r.x0;
const swing = (r, speed, far) => (r.calm ? 0 : Math.sin(r.t * speed) * far);

// --- 11 Command Realm: the hall of a king on strings -------------------------------------------------
const commandRealm = {
  back(c, r) {
    cells(r.x0, r.x1, 120, (x) => stamp(c, 'hall paper', x, TOP, 120, 582, 1, (s) => {
      rect(s, 0, 0, 120, 582, '#5a3f95');
      for (let i = 0; i < 3; i++) for (let k = 0; k < 9; k++) at(s, i * 60 + (k % 2) * 30, 40 + k * 66, () => poly(s, [0, -11, 8, 0, 0, 11, -8, 0], '#694ba8'));
    }));
    rect(c, r.x0, -118, wide(r), 118, '#432c78');
    rect(c, r.x0, -126, wide(r), 11, '#e0a52e', 3);
    for (const x of [-820, -420, 420, 820]) stand(c, r, x, 120, () => drawHallWindow(c, Math.abs(x) > 600 ? '#ffcf87' : '#ff9d8a'));
    if (!r.deep) for (const x of [-1080, -620, 620, 1080]) stand(c, r, x, 60, () => drawPillar(c));
  },
  things(c, r) {
    for (const d of [-1, 1]) {
      stand(c, r, d * 250, 130, () => {
        c.scale(d, 1);
        drawCurtain(c);
      });
    }
    stand(c, r, 0, 180, () => drawPuppetCross(c), -610, 1, swing(r, 1.1, 0.06));
    stand(c, r, 0, 180, () => drawThrone(c));
    rect(c, -180, -330, 360, 330, 'rgba(90, 63, 149, 0.26)');
    for (const [x, sign] of [[-515, '↻'], [-925, '▶'], [515, '↻'], [925, '▶']]) stand(c, r, x, 50, () => drawLoopBanner(c, sign), -410);
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#2f1d56');
    cells(r.x0, r.x1, 96, (x, i) => poly(c, [x, 3, x + 96, 3, x + 84, 40, x - 12, 40], i & 1 ? '#f6e6c4' : '#c9a5e0', 3), 20);
    below(c, r, 'foundation', 50, (s) => {
      for (let k = 0; k < 4; k++) for (let i = -1; i < 5; i++) at(s, i * 120 + (k % 2) * 60 + 30, 36 + k * 56, () => poly(s, [0, -24, 34, 0, 0, 24, -34, 0], '#38246a', 3, '#432c78'));
    });
    rect(c, r.x0, 40, wide(r), 12, '#e0a52e', 3);
    floorLine(c, r);
  }
};

// --- 12 Glitch Browser: a street of tabs, one of them real --------------------------------------------
export const TABS = Object.freeze([
  [-900, 236, 330, '#ff9dc0', '#b04f86', 'NOT FOUND', false], [-600, 206, 280, '#8fd3ff', '#3f7fc0', 'THIS WAY', true], [-150, 214, 310, '#c9a8ff', '#6f4fc0', '404', false],
  [160, 200, 262, '#ffd08a', '#c07a2e', 'REAL TAB?', true], [600, 226, 330, '#8fe0c0', '#2f8f78', 'NOT ME', false], [900, 230, 286, '#ff9dc0', '#b04f86', 'TRY ME', true]
]);
const browserGlitch = {
  back(c, r) {
    disc(c, -240, -330, 96, '#ffe3a0');
    for (let i = 0; i < 5; i++) rect(c, -350, -300 + i * 17, 220, 5 + i * 1.5, '#f58aa8');
    for (let i = 0; i < 30; i++) rect(c, -1100 + chance(i, 2) * 2200, -690 + chance(i, 5) * 240, 5, 5, '#ffe9ff');
    for (const [x, w, h] of [[-1080, 180, 330], [-700, 150, 420], [-360, 170, 300], [-20, 160, 450], [330, 180, 340], [690, 160, 430], [1050, 190, 320]]) if (r.sees(x, w)) rect(c, x - w / 2, -h, w, h, '#a8569c', 0, INK, 10);
  },
  things(c, r) {
    TABS.forEach(([x, w, h, wall, dark, sign, on], i) => {
      if (!r.sees(x, w)) return;
      const jolt = !r.calm && Math.sin(r.t * 2 + i * 9) > 0.94 ? 9 : 0;
      stamp(c, `tab ${x}`, x - w / 2 - 30 + jolt, -h - 6, w + 60, h + 10, 1.4, (s) => at(s, w / 2 + 30, h + 6, () => drawTabHouse(s, w, h, wall, dark, sign, on)));
    });
    for (const x of [-420, 385, -1090, 1090]) {
      if (!r.sees(x, 90)) continue;
      shine(c, x, -212, 90, '#fff0a8', 0.6);
      at(c, x, 0, () => drawGlobeLamp(c));
    }
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#38246b');
    rect(c, r.x0, 0, wide(r), 54, '#5b44a0');
    rect(c, r.x0, 0, wide(r), 7, '#ffb0d8');
    cells(r.x0, r.x1, 520, (x) => {
      rect(c, x + 8, 13, 500, 32, '#fdfaff', 3.4, INK, 16);
      rect(c, x + 23, 27, 14, 11, '#6f4fc0', 2, INK, 2);
      disc(c, x + 30, 25, 5, null, 2.4, '#6f4fc0');
      word(c, 'way://home/home/home/home', x + 48, 30, plain(15), '#6a5a92', 'left');
      disc(c, x + 484, 29, 9, null, 3, '#6f4fc0');
    });
    cells(r.x0, r.x1, 100, (x) => rect(c, x + 10, 78, 56, 7, '#ffe27a', 0, INK, 3));
    floorLine(c, r);
  }
};

// --- 13 Cloud Cache: a filing cabinet in the sky --------------------------------------------------------
export const CABINETS = Object.freeze([[-900, 3, 1, false], [-470, 4, 2, false], [470, 4, 2, true], [900, 3, 1, false]]);
const cloudCache = {
  back(c, r) {
    shine(c, 420, -300, 280, '#fff1b8', 0.7);
    disc(c, 420, -300, 82, '#fff4cc');
    for (let i = 0; i < 9; i++) stand(c, r, -1100 + i * 275, 220, () => drawPuff(c, 330, 120, i % 2 ? '#e4d3f7' : '#f7d3e4', INK, 0), -150 - (i % 3) * 60);
  },
  things(c, r) {
    // The same desktop, saved four times. One of them has a shadow
    for (const [x, rows, out, real] of CABINETS) stand(c, r, x, 130, () => drawCloudCabinet(c, rows, out, real));
    [[-690, -430, '#ff9db4'], [160, -520, '#7fb8f5'], [720, -470, '#ffc766']].forEach(([x, y, color], i) => stand(c, r, x, 70, () => drawBalloon(c, color, r.calm ? 0 : r.t), y + (r.calm ? 0 : Math.sin(r.t * 0.6 + i * 1.6) * 14)));
    stand(c, r, 0, 150, () => drawBackupLadder(c));
  },
  ground(c, r) {
    const x0 = Math.max(r.x0, -ISLAND);
    const x1 = Math.min(r.x1, ISLAND);
    cells(r.x0, r.x1, 230, (x, i) => at(c, x + 90, 208 + (i & 1) * 40, () => drawPuff(c, 260, 70, 'rgba(255, 255, 255, 0.45)', INK, 0)), 100);
    if (x1 <= x0) return;
    // One cloud, or what is left between the gaps
    let from = -ISLAND;
    for (const gap of [...r.gaps].sort((a, b) => a.minX - b.minX)) {
      cloudBank(c, r, from, gap.minX);
      from = gap.maxX;
    }
    cloudBank(c, r, from, ISLAND);
  }
};
function cloudBank(c, r, a, b) {
  if (b - a < 20 || b < r.x0 || a > r.x1) return;
  const n = Math.max(2, Math.round((b - a) / 98));
  const w = (b - a) / n;
  c.beginPath();
  c.moveTo(a + 8, 0);
  c.lineTo(b - 8, 0);
  c.quadraticCurveTo(b + 16, 22, b - 6, 46);
  for (let i = 0; i < n; i++) {
    const x = b - i * w;
    c.quadraticCurveTo(x - w / 2, (i === 0 || i === n - 1 ? 78 : 108) + (i % 3) * 18, i === n - 1 ? a + 6 : x - w, 46);
  }
  c.quadraticCurveTo(a - 16, 22, a + 8, 0);
  c.closePath();
  c.fillStyle = '#b9c8f4';
  c.fill();
  c.lineWidth = 3.4;
  c.strokeStyle = '#7f8fc9';
  c.stroke();
  c.beginPath();
  c.moveTo(a + 6, 0);
  c.lineTo(b - 6, 0);
  c.quadraticCurveTo(b + 6, 8, b - 4, 16);
  const m = Math.max(2, Math.round((b - a) / 64));
  for (let i = 0; i < m; i++) c.quadraticCurveTo(b - (i + 0.5) * (b - a) / m, 40, i === m - 1 ? a + 4 : b - (i + 1) * (b - a) / m, 15);
  c.quadraticCurveTo(a - 6, 8, a + 6, 0);
  c.fillStyle = '#ffffff';
  c.fill();
  line(c, [a + 6, 1, b - 6, 1], '#4a5594', 3.6);
}

// --- 14 Root Gateway: under everything ---------------------------------------------------------------------
const STRATA = Object.freeze([[0, 110, '#8f6a48'], [190, 80, '#6d4a36'], [400, 100, '#856044'], [580, 140, '#694733']]);
const GRASS = 'M-1700 -700 H1700 V-610 Q1500 -570 1320 -606 T900 -604 T480 -606 T60 -602 T-360 -606 T-780 -604 T-1200 -606 T-1700 -600Z';
const LONG_ROOTS = Object.freeze([
  ['M-1160 -640 Q-1040 -430 -900 -380 T-560 -330 C-400 -300 -270 -390 -210 -740', 26], ['M1160 -640 Q1050 -420 880 -360 T560 -310 C410 -290 290 -400 235 -740', 26], ['M-900 -380 Q-960 -200 -880 0', 20],
  ['M900 -368 Q960 -190 870 0', 20], ['M-430 -640 Q-470 -520 -400 -440 T-430 -300', 13], ['M470 -640 Q520 -520 440 -430 T480 -290', 13]
]);
function earth(s) {
  rect(s, 0, 0, 3200, 720, '#7a553d');
  for (const [y, h, color] of STRATA) {
    s.beginPath();
    s.moveTo(0, y);
    for (let i = 0; i <= 32; i++) s.quadraticCurveTo(i * 100 - 50, y + (i % 2 ? 26 : -20), i * 100, y);
    for (let i = 32; i >= 0; i--) s.lineTo(i * 100, y + h + (i % 3) * 12);
    s.closePath();
    s.fillStyle = color;
    s.fill();
  }
  for (let i = 0; i < 90; i++) disc(s, chance(i, 1) * 3200, chance(i, 2) * 700, 6 + chance(i, 3) * 14, ['#9a7a5a', '#5c3f2f', '#a88a68'][i % 3], 0, INK, 5 + chance(i, 4) * 8);
}
const rootGateway = {
  back(c, r) {
    stamp(c, 'deep earth', -1600, TOP, 3200, 720, 0.5, earth);
    shape(c, GRASS, '#7fbf57', 4);
    for (const [x, y, kind] of [[-760, -420, 0], [330, -470, 1], [760, -400, 2], [-330, -500, 1]]) stand(c, r, x, 50, () => drawFossil(c, kind), y, 1, kind * 0.7 - 0.5);
    if (!r.deep) for (const [path, w] of LONG_ROOTS) drawRoot(c, path, w);
  },
  things(c, r) {
    if (r.sees(0, 340)) {
      shine(c, 0, -170, 330, '#9dff8a', 0.34);
      at(c, 0, 0, () => drawRootGate(c, r.calm ? 0.85 : 0.75 + 0.25 * Math.sin(r.t * 1.8)));
      for (const [path, w] of GATE_ROOTS) drawRoot(c, path, w, '#c08d5c');
    }
    for (const [x, s, cap] of [[-660, 1, '#ff8a6a'], [-610, 0.65, '#ffc766'], [590, 0.8, '#7fe0d0'], [650, 1.1, '#ff8a6a'], [-1040, 0.9, '#7fe0d0'], [1030, 0.8, '#ffc766']]) {
      if (!r.sees(x, 90)) continue;
      shine(c, x, -52 * s, 84 * s, cap, 0.5);
      at(c, x, 0, () => drawMushroom(c, cap), s);
    }
    for (const x of [-420, 420]) {
      if (!r.sees(x, 90)) continue;
      shine(c, x, -316, 90, '#ffe27a', 0.6);
      at(c, x, -314, () => drawLantern(c), 1, swing(r, 0.9, 0.05));
    }
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#5c3f2f');
    cells(r.x0, r.x1, 150, (x, i) => disc(c, x + 60, 88 + (Math.abs(i) % 3) * 26, 20, '#7a553d', 0, INK, 13));
    rect(c, r.x0, 0, wide(r), 24, '#7fbf57');
    c.beginPath();
    c.moveTo(r.x0 - 40, 12);
    cells(r.x0, r.x1, 34, (x, i) => c.quadraticCurveTo(x + 17, 44 + (Math.abs(i) % 3) * 5, x + 34, 22), 34);
    c.lineTo(r.x1 + 60, 12);
    c.closePath();
    c.fillStyle = '#7fbf57';
    c.fill();
    cells(r.x0, r.x1, 60, (x) => line(c, [x, 10, x + 13, 7], '#5f9a3e', 3));
    floorLine(c, r);
  }
};

// --- 15 Film Set: a paper world on a wooden stand -------------------------------------------------------------
const filmSet = {
  back(c, r) {
    cells(r.x0, r.x1, 150, (x) => {
      rect(c, x, TOP, 150, -TOP, '#457484', 3, '#335866');
      line(c, [x + 75, TOP, x + 75, 0], '#3a6270', 3);
    });
    rect(c, r.x0, TOP, wide(r), 130, 'rgba(20, 34, 46, 0.5)');
    rect(c, r.x0, -606, wide(r), 13, '#c9d3e0', 3.4);
    rect(c, r.x0, -570, wide(r), 9, '#c9d3e0', 3);
    cells(r.x0, r.x1, 44, (x) => line(c, [x, -594, x + 22, -570, x + 44, -594], '#c9d3e0', 4));
  },
  things(c, r) {
    if (r.sees(0, 340)) stamp(c, 'the backdrop', -336, -486, 672, 490, 1.2, (s) => at(s, 336, 486, () => drawBackdrop(s)));
    for (const [x, turn, light] of [[-560, 0.42, '#fff2b0'], [560, -0.42, '#fff2b0'], [-980, 0.2, '#ffc9a0'], [980, -0.2, '#ffc9a0']]) stand(c, r, x, 440, () => drawSpotlight(c, light), -560, 1, turn);
    stand(c, r, -760, 120, () => drawCamera(c, r.calm ? 0 : r.t * 1.6, Math.sin(r.t * 4) > 0));
    stand(c, r, 760, 90, () => drawDirectorsChair(c));
    stand(c, r, -440, 70, () => drawClapper(c, r.calm ? 0 : Math.max(0, Math.sin(r.t * 1.2)) * 0.12), 0, 1, -0.06);
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#6b4a34');
    cells(r.x0, r.x1, 170, (x, i) => {
      rect(c, x, 2, 168, 30, i & 1 ? '#d9b07c' : '#cba06a', 3);
      line(c, [x + 24, 16, x + 100, 14], '#a97c4a', 2.6);
    });
    below(c, r, 'under the stage', 34, (s) => {
      rect(s, 0, 0, 481, 30, '#8f6644');
      for (const x of [-240, 0, 240]) {
        rect(s, x + 20, 30, 26, 230, '#7d583e');
        line(s, [x + 33, 40, x + 153, 150, x + 273, 40], '#7d583e', 12);
      }
      rect(s, 0, 150, 481, 18, '#7d583e');
    });
    cells(r.x0, r.x1, 440, (x) => {
      line(c, [x + 60, 8, x + 88, 26], '#ff5a5f', 6);
      line(c, [x + 88, 8, x + 60, 26], '#ff5a5f', 6);
    });
    floorLine(c, r);
  }
};

// --- 16 Cat Archive: somebody very large lives here --------------------------------------------------------------
const catArchive = {
  back(c, r) {
    cells(r.x0, r.x1, 208, (x) => stamp(c, 'paw paper', x, TOP, 208, 560, 1, (s) => {
      rect(s, 0, 0, 208, 560, '#f2cf9a');
      for (let i = 0; i < 2; i++) {
        rect(s, i * 104, 0, 52, 560, '#efc68c');
        for (let y = 40; y < 540; y += 104) {
          at(s, i * 104 + 26, y + i * 52, () => {
            disc(s, 0, 5, 9, '#e0b074', 0, INK, 7);
            for (const q of [-10, -3.5, 3.5, 10]) disc(s, q, -6 + Math.abs(q) * 0.35, 3.4, '#e0b074');
          });
        }
      }
    }));
    rect(c, r.x0, -140, wide(r), 140, '#b97c4e');
    cells(r.x0, r.x1, 130, (x) => rect(c, x + 12, -122, 106, 106, null, 4, '#a0683c', 5));
    rect(c, r.x0, -150, wide(r), 13, '#8a5a34', 3);
  },
  things(c, r) {
    stand(c, r, 0, 230, () => drawCatWindow(c, r.calm ? 0 : r.t, !r.calm && Math.sin(r.t * 0.7) > 0.97), -372);
    for (const [x, h] of [[-640, 330], [660, 380]]) stand(c, r, x, 110, () => drawScratchPost(c, h, swing(r, 1.4, 0.16)));
    stand(c, r, -960, 110, () => drawBookcase(c));
    stand(c, r, 1000, 90, () => drawFishbowl(c, r.calm ? 0 : r.t));
    shape(c, 'M-268 -4 Q-200 -34 -150 -6 T-40 -6 T40 -10', null, 4, '#e0607a');
    for (const [x, q, color, dark] of [[-300, 38, '#e0607a', '#b53f5a'], [290, 30, '#5fb0a0', '#3f8577'], [-820, 26, '#f2bd3e', '#c08a1e'], [430, 22, '#8a7fd6', '#655ab0']]) stand(c, r, x, 60, () => drawYarn(c, q, color, dark));
  },
  ground(c, r) {
    rect(c, r.x0, 0, wide(r), 420, '#8a5a34');
    below(c, r, 'floor boards', 40, (s) => {
      for (let k = 0; k < 6; k++) {
        line(s, [0, k * 44 + 22, 481, k * 44 + 22], '#74492a', 3);
        const x = 60 + ((k * 170) % 400);
        line(s, [x, k * 44 - 22, x, k * 44 + 22], '#74492a', 3);
        line(s, [x + 60, k * 44, x + 130, k * 44 + 2], '#7e512f', 3);
      }
    });
    c.beginPath();
    cells(r.x0, r.x1, 13, (x) => {
      c.moveTo(x, 34);
      c.lineTo(x, 45);
    });
    c.lineWidth = 4;
    c.strokeStyle = '#f2cf9a';
    c.stroke();
    rect(c, r.x0, 0, wide(r), 34, '#3f8f8a');
    rect(c, r.x0, 6, wide(r), 5, '#7fd0c4');
    cells(r.x0, r.x1, 56, (x) => poly(c, [x + 14, 23, x + 28, 14, x + 42, 23, x + 28, 32], '#f2cc5c'));
    floorLine(c, r);
  }
};

// --- 17 Lucky Dimension: the fair that gives everything away ---------------------------------------------------------
const luckyOrb = {
  back(c, r) {
    for (let i = 0; i < 46; i++) disc(c, -1150 + chance(i, 1) * 2300, -690 + chance(i, 4) * 360, 1.4 + chance(i, 6) * 2, '#ffe9a8');
    for (const y of [-600, -556]) shape(c, `M-1200 ${y} Q-900 ${y + 96} -600 ${y} T0 ${y} T600 ${y} T1200 ${y}`, null, 3, INK);
    for (let i = 0; i < 40; i++) {
      const x = -1180 + i * 60;
      if (!r.sees(x, 20)) continue;
      const k = ((x + 1200) % 600) / 600;
      const y = -600 + (Math.floor((x + 1200) / 600) % 2 ? -1 : 1) * 48 * Math.sin(k * Math.PI);
      poly(c, [x - 13, y, x + 13, y, x, y + 28], ['#ff7a9c', '#ffc62e', '#5fc4d6', '#8fd673'][i % 4], 2.8);
    }
  },
  things(c, r) {
    if (r.sees(0, 340)) {
      const a = r.calm ? 0.2 : r.t * 0.12;
      shine(c, 0, -330, 330, '#ffb45c', 0.3);
      for (const d of [-1, 1]) {
        line(c, [0, -330, d * 128, 0], INK, 18);
        line(c, [0, -330, d * 128, 0], '#ffd76a', 10);
      }
      at(c, 0, -330, () => stamp(c, 'the wheel', -230, -230, 460, 460, 1.4, (s) => at(s, 230, 230, () => drawWheelRim(s))), 1, a);
      for (let i = 0; i < 8; i++) {
        const q = a + (i / 8) * TAU;
        const x = Math.cos(q) * 218;
        const y = -330 + Math.sin(q) * 218;
        line(c, [x, y, x, y + 14], INK, 4);
        stamp(c, `car ${i % 4}`, x - 34, y + 2, 68, 64, 1.6, (s) => at(s, 34, 60, () => drawGift(s, 46, 34, GIFTS[i % 4])));
      }
      at(c, 0, -330, () => drawWheelHub(c));
    }
    stand(c, r, -860, 160, () => drawStall(c, '#ff7a9c', 'HOOK A STAR'));
    stand(c, r, 860, 160, () => drawStall(c, '#5fc4d6', 'ONE EACH'));
    [-430, 430].forEach((x, i) => stand(c, r, x, 70, () => drawGumballs(c, i)));
    for (const [x, w, h, color] of [[-1060, 90, 80, '#8fd673'], [-650, 80, 66, '#ffc766'], [-590, 56, 46, '#ff7a9c'], [620, 86, 72, '#c9a0ff'], [690, 54, 48, '#ffc766'], [1070, 92, 84, '#ff7a9c']]) stand(c, r, x, 70, () => drawGift(c, w, h, color));
  },
  ground(c, r) {
    const x0 = Math.max(r.x0, -ISLAND);
    const x1 = Math.min(r.x1, ISLAND);
    if (x1 <= x0) return;
    c.save();
    c.beginPath();
    c.rect(x0, -4, x1 - x0, 500);
    c.clip();
    // The whole fair stands on one big present
    rect(c, x0, 0, x1 - x0, 210, '#7a3f8c');
    cells(x0, x1, 110, (x) => word(c, '★', x + 40, 96, plain(30), '#94549f'));
    rect(c, x0, 0, x1 - x0, 40, '#ffc62e');
    cells(x0, x1, 80, (x) => poly(c, [x, 4, x + 34, 4, x + 14, 38, x - 20, 38], '#ff7a9c'), 40);
    rect(c, x0 - 9, 40, x1 - x0 + 18, 10, '#fff6dc', 3);
    rect(c, x0 - 9, 196, x1 - x0 + 18, 14, '#5c2d6e', 3);
    line(c, [x0, 1, x1, 1], INK, 3.4);
    c.restore();
    for (const d of [-1, 1]) if (r.sees(d * ISLAND, 20)) line(c, [d * ISLAND, 0, d * ISLAND, 208], INK, 4);
  }
};

export const ROOMS_B = Object.freeze({
  command_realm: { ...commandRealm, roof: true, haze: ['#efe2ff', 0.5], sky: [0, '#4b2f78', 1, '#5a3f95'], sign: 'HALL://THE_KING — STUCK ON REPEAT', ink: '#ffe27a' },
  browser_glitch: { ...browserGlitch, haze: ['#fff0fa', 0.5], sky: [0, '#4a2f8f', 0.5, '#c25a9c', 1, '#ffb38a'], sign: 'STREET://TABS — ONE OF THEM IS REAL', ink: '#ffe9ff' },
  cloud_cache: { ...cloudCache, haze: ['#ffffff', 0.5], sky: [0, '#8fb0f5', 0.5, '#e4c6ee', 1, '#ffe3c8'], sign: 'CLOUD://CACHE — SAVED FOUR TIMES TO BE SAFE', ink: '#3a4590' },
  root_gateway: { ...rootGateway, roof: true, haze: ['#f6e8c4', 0.45], sky: [0, '#7a553d', 1, '#694733'], sign: 'ROOT://GATE — THIS IS AS DEEP AS IT GOES', ink: '#d9ffb8' },
  film_set: { ...filmSet, roof: true, haze: ['#dcebf0', 0.55], sky: [0, '#35596a', 1, '#457484'], sign: 'SET://SCENE_15 — QUIET PLEASE', ink: '#fff2b0' },
  cat_archive: { ...catArchive, roof: true, haze: ['#fff3da', 0.6], sky: [0, '#f2cf9a', 1, '#b97c4e'], sign: 'HOME://CAT — SHOES OFF', ink: '#7a4a24' },
  lucky_orb: { ...luckyOrb, haze: ['#ffe3f2', 0.52], sky: [0, '#3d2270', 0.6, '#7a3f9c', 1, '#d670a8'], sign: 'FAIR://LUCKY — EVERY TICKET WINS SOMETHING', ink: '#ffe9a8' }
});
