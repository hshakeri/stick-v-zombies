// ============================================================================
// The giant monitor behind the story stages that share the plain desktop room:
// one scene per theme, with its own wall frame and air colour.
//
// The camera mostly sees the lower half of the screen, so each scene keeps its
// subject there. The heading at the top is for looking up and for wide shots.
// arena3d.js repaints this only when the stage or the mission changes.
// ============================================================================

import { paintPlaceTile } from './place_tiles.js?v=1.1';
import { paintPlaceWall } from './place_walls.js?v=1.1';
import { PLACE_LOOKS } from './place_looks.js?v=1.1';

const HEADER_H = 128;

function hash(i, j = 0) {
  return (Math.imul(i + 911, 0x9e3779b1) ^ Math.imul(j + 37, 0x85ebca6b)) >>> 8;
}

function poly(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function disc(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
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

// Orange's wallpaper: the bright window and the taskbar he lives above.
function desktop(ctx, w, h) {
  ctx.fillStyle = 'rgba(190, 235, 255, 0.24)';
  for (let i = 0; i < 4; i++) {
    const right = i % 2;
    const low = i > 1;
    const x = w / 2 - 128 + right * 134;
    const y = 158 + (low ? 104 : 0);
    poly(ctx, right
      ? [x, y + 6, x + 140, y - 8 + (low ? 14 : 0), x + 140, y + 96 + (low ? 10 : 0), x, y + 96]
      : [x, y + 14, x + 126, y + 6, x + 126, y + 96, x, y + 92 + (low ? 2 : 0)]);
  }
  ctx.fillStyle = '#0b4989';
  ctx.fillRect(0, h - 52, w, 52);
  ctx.fillStyle = '#1682c4';
  ctx.fillRect(14, h - 44, 130, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('🪟 START 3D', 26, h - 19);
}

// The Animate stage: cels of a run cycle over a ruled timeline.
function animate(ctx, w, h) {
  for (let i = 0; i < 6; i++) {
    const x = 34 + i * 164;
    ctx.fillStyle = '#f2ede0';
    ctx.fillRect(x, 150, 142, 154);
    ctx.fillStyle = 'rgba(255, 138, 0, 0.12)';
    if (i > 0) ctx.fillRect(x + 6, 156, 130, 142);
    stickman(ctx, x + 71, 292, 122, i * 1.05, i === 3 ? '#ff7a00' : '#c9a27a');
  }
  for (let row = 0; row < 4; row++) {
    const y = 322 + row * 30;
    ctx.fillStyle = row % 2 ? '#262936' : '#30343f';
    ctx.fillRect(0, y, w, 28);
    ctx.fillStyle = ['#4f6fae', '#5b8f5d', '#8a5f9e', '#a77a45'][row];
    for (let x = (row * 90) % 210 - 120; x < w; x += 250) ctx.fillRect(x, y + 5, 150 + (hash(x, row) % 60), 18);
  }
  ctx.fillStyle = '#ff4d4d';
  ctx.fillRect(w * 0.55, 312, 4, h - 312);
  ctx.fillRect(w * 0.55 - 10, 312, 24, 14);
}

// Downloads: a queue as tall as a building, and red among the green.
function downloads(ctx, w, h) {
  const names = ['free_ram.exe', 'cursor_pack(1).rar', 'totally_safe.zip', 'song_hq.mp3', 'invoice.pdf.exe', 'patch_final_2.msi'];
  ctx.font = 'bold 17px sans-serif';
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      const x = 24 + col * 332;
      const y = 142 + row * 60;
      const n = hash(col, row);
      const bad = n % 4 === 0;
      ctx.fillStyle = '#12303a';
      ctx.fillRect(x, y, 312, 50);
      ctx.fillStyle = bad ? '#ff8f7a' : '#a9d8c6';
      ctx.fillText(names[n % names.length], x + 14, y + 21);
      ctx.fillStyle = '#081a20';
      ctx.fillRect(x + 14, y + 30, 284, 11);
      ctx.fillStyle = bad ? '#d2543f' : '#2ecc71';
      ctx.fillRect(x + 14, y + 30, 284 * (0.2 + (n % 75) / 100), 11);
    }
  }
}

// The firewall: courses of hot brick around a sealed gate.
function firewall(ctx, w, h) {
  ctx.fillStyle = '#ff5a2e';
  ctx.fillRect(0, 138, w, h);
  const shades = ['#6d1c1d', '#7d2321', '#5c1518', '#8b2a25'];
  for (let row = 0; row < 9; row++) {
    for (let x = -(row % 2) * 48; x < w; x += 96) {
      ctx.fillStyle = shades[hash(x, row) % 4];
      ctx.fillRect(x + 2, 140 + row * 34, 92, 30);
    }
  }
  ctx.fillStyle = '#2a0a0c';
  ctx.fillRect(w / 2 - 130, 176, 260, h);
  ctx.fillStyle = '#ffb089';
  ctx.fillRect(w / 2 - 34, 286, 68, 58);
  ctx.strokeStyle = '#ffb089';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(w / 2, 286, 24, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#2a0a0c';
  disc(ctx, w / 2, 310, 8);
  ctx.fillRect(w / 2 - 3, 310, 6, 20);
}

// The blue screen, at the size it feels.
function bsod(ctx, w) {
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 190px sans-serif';
  ctx.fillText(':(', 60, 330);
  ctx.font = 'bold 25px monospace';
  ctx.fillText('A problem has been detected.', 330, 200);
  ctx.fillText('It is large and it has teeth.', 330, 236);
  ctx.font = '21px monospace';
  ctx.fillStyle = '#c9dcff';
  ctx.fillText('*** STOP: 0x000000D1 (TITAN_UNDEAD.SYS)', 330, 292);
  ctx.fillText('Dumping physical memory . . . 34%', 330, 324);
  ctx.fillRect(330, 352, w - 400, 14);
  ctx.fillStyle = '#0047b3';
  ctx.fillRect(330 + (w - 400) * 0.34, 354, (w - 400) * 0.66 - 2, 10);
}

// The bin, seen from the bottom of it.
function recycle(ctx, w, h) {
  ctx.strokeStyle = '#3d666f';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let x = -200; x < w + 200; x += 64) {
    ctx.moveTo(x, 138); ctx.lineTo(x + 170, h);
    ctx.moveTo(x + 170, 138); ctx.lineTo(x, h);
  }
  ctx.stroke();
  const papers = ['#dfe9ea', '#c4d6d8', '#f3efe0', '#9fbabf'];
  for (let i = 0; i < 46; i++) {
    const n = hash(i);
    const x = (i * 131) % (w + 60) - 30;
    const y = h - 14 - ((i * 47) % 120) * (0.5 + Math.abs(x - w / 2) / w);
    const r = 26 + (n % 20);
    ctx.fillStyle = papers[n % 4];
    const pts = [];
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + (n % 6);
      const rr = r * (0.76 + (hash(i, k) % 34) / 100);
      pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    poly(ctx, pts);
  }
}

// The Lava Core: basalt teeth over a lava sea.
function lavaCore(ctx, w, h) {
  ctx.fillStyle = '#ff6a1c';
  ctx.fillRect(0, h - 70, w, 70);
  ctx.fillStyle = '#ffb03a';
  for (let x = 0; x < w; x += 72) ctx.fillRect(x + (hash(x) % 30), h - 60 + (hash(x, 2) % 40), 38, 8);
  ctx.fillStyle = '#3c1620';
  for (let x = 0; x < w; x += 58) ctx.fillRect(x, 0, 58, 130 + (hash(x) % 90));
  ctx.fillStyle = '#1b0b12';
  ctx.fillRect(130, 238, 300, 34);
  for (const x of [150, 250, 350]) ctx.fillRect(x, 262, 38, h);
  for (let x = 130; x < 430; x += 44) ctx.fillRect(x, 218, 26, 24);
  for (const [x, tall] of [[560, 150], [640, 210], [840, 180], [930, 240]]) ctx.fillRect(x, h - 60 - tall, 48, tall);
}

// The terminal: rain, and one line that matters.
function terminal(ctx, w, h) {
  ctx.font = 'bold 19px monospace';
  for (let col = 0; col < 44; col++) {
    const tail = 4 + (hash(col) % 9);
    const top = hash(col, 7) % 14;
    for (let k = 0; k < tail; k++) {
      ctx.fillStyle = k === tail - 1 ? '#d7ffe2' : `rgba(51, 255, 119, ${0.16 + (k / tail) * 0.5})`;
      ctx.fillText(String(hash(col, k) % 2), 14 + col * 23, 152 + (top + k) * 20);
    }
  }
  ctx.fillStyle = '#04140a';
  ctx.fillRect(196, 226, 632, 116);
  ctx.strokeStyle = '#33ff77';
  ctx.lineWidth = 3;
  ctx.strokeRect(196, 226, 632, 116);
  ctx.fillStyle = '#33ff77';
  ctx.font = 'bold 27px monospace';
  ctx.fillText('root@desktop:~$ sudo purge', 224, 276);
  ctx.fillText('[sudo] password: ******█', 224, 316);
}

// The nest: pods strung between ribs.
function virabot(ctx, w, h) {
  ctx.strokeStyle = '#7a1250';
  ctx.lineWidth = 26;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const x = 40 + i * 190;
    ctx.moveTo(x, h); ctx.quadraticCurveTo(x - 70, 250, x + 60, 136);
  }
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const n = hash(i);
    const x = 70 + i * 112;
    const y = 214 + (n % 130);
    ctx.fillStyle = '#c3185f';
    disc(ctx, x, y, 40 + (n % 14));
    ctx.fillStyle = '#ff5c96';
    disc(ctx, x - 8, y - 8, 26 + (n % 10));
    ctx.fillStyle = '#24061c';
    disc(ctx, x, y, 14);
    ctx.fillStyle = '#fff0f6';
    disc(ctx, x + 4, y - 4, 5);
  }
}

// The throne room, as the replay remembers it.
function commandRealm(ctx, w, h) {
  for (let col = 0; col < 16; col++) {
    const from = Math.abs(col - 7.5);
    const tall = 1 + Math.floor(from * 0.62);
    for (let k = 0; k < tall; k++) {
      const x = col * 64;
      const y = h - (k + 1) * 62;
      ctx.fillStyle = (col + k) % 2 ? '#a8642a' : '#8c5021';
      ctx.fillRect(x + 1, y + 1, 62, 60);
      ctx.fillStyle = '#e9c08e';
      ctx.fillRect(x + 17, y + 17, 30, 28);
      ctx.fillStyle = '#6a3a14';
      poly(ctx, [x + 26, y + 22, x + 42, y + 31, x + 26, y + 40]);
    }
  }
  ctx.fillStyle = '#ffc042';
  poly(ctx, [w / 2 - 84, 274, w / 2 - 84, 188, w / 2 - 44, 232, w / 2, 168, w / 2 + 44, 232, w / 2 + 84, 188, w / 2 + 84, 274]);
  ctx.fillRect(w / 2 - 84, 280, 168, 20);
  ctx.fillStyle = '#7a3a08';
  for (const x of [-48, 0, 48]) disc(ctx, w / 2 + x, 290, 7);
}

// The browser: one page, cut into strips that no longer agree.
function browserGlitch(ctx, w, h) {
  ctx.fillStyle = '#33456b';
  ctx.fillRect(0, 138, w, 46);
  ctx.fillStyle = '#0e1730';
  ctx.fillRect(150, 146, 700, 30);
  ctx.fillStyle = '#9fb3d9';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText('https://not-responding.example/undefined', 168, 168);
  for (let row = 0; row < 8; row++) {
    const y = 192 + row * 31;
    const slip = ((hash(row) % 5) - 2) * 34;
    ctx.fillStyle = row % 3 === 1 ? '#ff3d81' : '#24365c';
    ctx.fillRect(70 + slip, y, w - 140, 27);
    ctx.fillStyle = '#6ee7ff';
    ctx.fillRect(70 + slip, y + 21, 120 + (hash(row, 3) % 420), 5);
  }
  ctx.fillStyle = '#e8f6ff';
  ctx.font = 'bold 104px monospace';
  ctx.fillText('404', w / 2 - 94, 344);
}

// The cache: servers above the weather.
function cloudCache(ctx, w, h) {
  for (const [x, y, s] of [[110, 250, 1], [330, 200, 0.8], [600, 262, 1.15], [880, 212, 0.95]]) {
    ctx.fillStyle = '#5f93bb';
    for (const [dx, dy, r] of [[-46, 8, 34], [0, -8, 46], [50, 8, 36], [90, 20, 24], [-84, 20, 22]]) disc(ctx, x + dx * s, y + dy * s, r * s);
    ctx.fillStyle = '#dff3ff';
    for (const [dx, dy, r] of [[-46, 0, 30], [0, -18, 42], [50, -2, 32], [88, 14, 20], [-82, 14, 18]]) disc(ctx, x + dx * s, y + dy * s, r * s);
    ctx.fillStyle = '#21486b';
    ctx.fillRect(x - 24 * s, y - 8 * s, 48 * s, 40 * s);
    ctx.fillStyle = '#67e8f9';
    for (let k = 0; k < 3; k++) ctx.fillRect(x - 17 * s, y + (k * 12 - 2) * s, 34 * s, 5 * s);
  }
  ctx.fillStyle = 'rgba(223, 243, 255, 0.4)';
  for (let x = 0; x < w; x += 90) disc(ctx, x, h + 6, 58);
}

// The gate: a vault door that nobody was meant to find.
function rootGateway(ctx, w, h) {
  ctx.fillStyle = '#0c2519';
  for (let x = 0; x < w; x += 86) ctx.fillRect(x + 3, 140, 80, h);
  ctx.fillStyle = '#37ff80';
  for (let x = 0; x < w; x += 86) {
    for (let k = 0; k < 5; k++) if (hash(x, k) % 3) ctx.fillRect(x + 12, 158 + k * 54, 22, 7);
  }
  ctx.fillStyle = '#173d2a';
  disc(ctx, w / 2, 290, 142);
  ctx.strokeStyle = '#37ff80';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(w / 2, 290, 124, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 15;
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    ctx.moveTo(w / 2 + Math.cos(a) * 36, 290 + Math.sin(a) * 36);
    ctx.lineTo(w / 2 + Math.cos(a) * 92, 290 + Math.sin(a) * 92);
  }
  ctx.stroke();
  ctx.fillStyle = '#37ff80';
  ctx.font = 'bold 30px monospace';
  ctx.fillText('#', w / 2 - 9, 300);
}

// The set: red curtains, two lamps, and the countdown before a film starts.
function filmSet(ctx, w, h) {
  for (let x = 0; x < w; x += 32) {
    ctx.fillStyle = (x / 32) % 2 ? '#7a2233' : '#932a3c';
    if (x < 230 || x > w - 262) ctx.fillRect(x, 0, 32, h);
  }
  ctx.fillStyle = '#e9dfc9';
  ctx.fillRect(262, 142, w - 524, h - 176);
  const cx = w / 2;
  const cy = 142 + (h - 176) / 2;
  ctx.strokeStyle = '#3a2a30';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 104, 0, Math.PI * 2);
  ctx.moveTo(cx + 84, cy);
  ctx.arc(cx, cy, 84, 0, Math.PI * 2);
  ctx.moveTo(262, cy);
  ctx.lineTo(w - 262, cy);
  ctx.moveTo(cx, 142);
  ctx.lineTo(cx, h - 34);
  ctx.stroke();
  ctx.fillStyle = 'rgba(58, 42, 48, 0.24)';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, 104, -Math.PI / 2, Math.PI * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a2a30';
  ctx.font = 'bold 128px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('3', cx, cy + 44);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 226, 140, 0.2)';
  poly(ctx, [60, 110, 420, h, 220, h, 40, 130]);
  poly(ctx, [w - 60, 110, w - 420, h, w - 220, h, w - 40, 130]);
}

// The desk after dark: something is looking over the edge.
function giantCat(ctx, w, h) {
  ctx.fillStyle = '#ffd9a0';
  disc(ctx, 838, 206, 52);
  ctx.fillStyle = '#4a2a14';
  ctx.fillRect(0, h - 66, w, 66);
  ctx.fillStyle = '#c9732e';
  ctx.fillRect(w / 2 - 170, 236, 340, 142);
  poly(ctx, [w / 2 - 170, 240, w / 2 - 150, 158, w / 2 - 70, 240]);
  poly(ctx, [w / 2 + 170, 240, w / 2 + 150, 158, w / 2 + 70, 240]);
  ctx.fillStyle = '#8f4a18';
  for (const x of [-26, 0, 26]) ctx.fillRect(w / 2 + x - 6, 236, 12, 44);
  ctx.fillStyle = '#b7f36b';
  for (const x of [-86, 86]) disc(ctx, w / 2 + x, 302, 31);
  ctx.fillStyle = '#1d1008';
  for (const x of [-86, 86]) ctx.fillRect(w / 2 + x - 6, 276, 12, 52);
  ctx.fillStyle = '#ffb7a0';
  poly(ctx, [w / 2 - 16, 334, w / 2 + 16, 334, w / 2, 352]);
  ctx.fillStyle = '#e59a5c';
  for (const x of [-250, 250]) ctx.fillRect(w / 2 + x - 42, h - 92, 84, 42);
}

// Chance, stacked to the ceiling.
function luckyOrb(ctx, w, h) {
  // Presents, stacked to the ceiling
  for (let i = 0; i < 24; i++) {
    const n = hash(i);
    if (i > 11 && n % 3 === 0) continue;
    paintPlaceTile(ctx, 'present', (i % 12) * 88 - 8, h - 92 * (1 + Math.floor(i / 12)) - (n % 26), 82);
    if (n % 2) {
      ctx.fillStyle = n % 4 === 1 ? 'rgba(80, 60, 220, 0.42)' : 'rgba(255, 190, 40, 0.42)'; // not all of them pink
      ctx.fillRect((i % 12) * 88 - 8, h - 92 * (1 + Math.floor(i / 12)) - (n % 26), 82, 82);
    }
  }
  ctx.fillStyle = '#c084fc';
  for (let i = 0; i < 26; i++) ctx.fillRect((i * 173) % w, 146 + ((i * 59) % 100), 7, 7);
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
  desktop: { back: '#08305f', frame: 0x0f172a, air: 0x0b1a33, title: '#8fdcff', paint: desktop },
  animate: { back: '#3a3d4b', frame: 0x4a4d5c, air: 0x1d1f29, title: '#ffb060', paint: animate },
  downloads: { back: '#0c2029', frame: 0x14513a, air: 0x081c1c, title: '#7ff0b2', paint: downloads },
  firewall: { back: '#1c0709', frame: 0x5a1518, air: 0x1d0709, title: '#ffb089', paint: firewall },
  bsod: { back: '#0047b3', frame: 0x9fc0ff, air: 0x002b7a, title: '#ffffff', paint: bsod },
  recycle: { back: '#1c3b44', frame: 0x6f959c, air: 0x12282f, title: '#d8eef0', paint: recycle },
  lava_core: { back: '#421420', frame: 0x1b0b12, air: 0x220c12, title: '#ffb03a', paint: lavaCore },
  terminal: { back: '#020c05', frame: 0x0b3a1c, air: 0x031008, title: '#33ff77', paint: terminal },
  virabot: { back: '#2a0720', frame: 0x4a0c3c, air: 0x1e0619, title: '#ff8ab5', paint: virabot },
  command_realm: { back: '#3a1d08', frame: 0x8c5021, air: 0x1f1105, title: '#ffd873', paint: commandRealm },
  browser_glitch: { back: '#141f3c', frame: 0x2d3a58, air: 0x10132b, title: '#6ee7ff', paint: browserGlitch },
  cloud_cache: { back: '#3f7cab', frame: 0xdff3ff, air: 0x2f658f, title: '#ffffff', paint: cloudCache },
  root_gateway: { back: '#05130c', frame: 0x1c3a2c, air: 0x04110b, title: '#37ff80', paint: rootGateway },
  film_set: { back: '#2a1626', frame: 0x5a2436, air: 0x1c1224, title: '#ffb58a', paint: filmSet },
  giant_cat: { back: '#2b1710', frame: 0x6d4022, air: 0x22130b, title: '#ffcf96', paint: giantCat },
  lucky_orb: { back: '#331a49', frame: 0xc8951a, air: 0x21112d, title: '#ffe06b', paint: luckyOrb },
  ...PLACE_WALLS,
  zero_day: { back: '#060a14', frame: 0x0b2b38, air: 0x060a14, title: '#67e8f9', paint: zeroDay },
  trophy: { back: '#071c3c', frame: 0xd6a92c, air: 0x041838, title: '#ffd54a', paint: trophy }
});

/** The story monitor for a stage, or null when the theme has a landscape of its own. */
export function getStoryMonitor(theme, stage = 0) {
  if (theme === 'film_set' && stage === 16) return STORY_MONITORS.giant_cat;
  return STORY_MONITORS[theme] || null;
}

export function drawStoryMonitor(ctx, w, h, sm, keyPieces) {
  const look = getStoryMonitor(sm.theme, sm.currentStage) || STORY_MONITORS.desktop;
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
