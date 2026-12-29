// ============================================================================
// STICKMAN VS ZOMBIES — 2D stage floors
// Each story stage stands on something from its own world: the desktop has its
// taskbar, the Animate timeline has frames, the firewall has bricks.
//
// Stages with a landscape of their own (islands, caves, app floors) draw it in
// arenas2d.js and never reach this file.
//
// A floor is a 42 px strip under the fighters' feet and a body below it. Only
// the visible span [x0, x1] is painted. Everything is placed from fixed grids,
// so a floor holds still while the camera moves.
// ============================================================================

const STRIP_H = 42;
const BODY_H = 1000;
const ART_H = 210; // how far down the body carries detail; below it is out of view

/** Fill for the rows of a grid that touch [x0, x1]. */
function eachCell(x0, x1, size, offset, paint) {
  const first = Math.floor((x0 - offset) / size);
  const last = Math.ceil((x1 - offset) / size);
  for (let i = first; i < last; i++) paint(offset + i * size, i);
}

function base(ctx, x0, x1, groundY, body, strip, trim) {
  ctx.fillStyle = body;
  ctx.fillRect(x0, groundY, x1 - x0, BODY_H);
  ctx.fillStyle = strip;
  ctx.fillRect(x0, groundY, x1 - x0, STRIP_H);
  ctx.fillStyle = trim;
  ctx.fillRect(x0, groundY + STRIP_H - 2, x1 - x0, 2);
}

function hash(i, j = 0) {
  return (Math.imul(i + 911, 0x9e3779b1) ^ Math.imul(j + 37, 0x85ebca6b)) >>> 8;
}

// 1: the taskbar of Orange's own PC.
function desktopFloor(ctx, groundY, x0, x1, manager) {
  const left = manager.bounds.minX;
  base(ctx, x0, x1, groundY, '#04162d', '#0b4989', '#86d3ff');
  ctx.fillStyle = '#1682c4';
  ctx.fillRect(left + 10, groundY + 6, 80, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
  ctx.textAlign = 'center';
  ctx.fillText('🪟 START', left + 50, groundY + 25);
  const tabs = ['Stick_vs_Zombies.exe', 'Animation_v2.fla', 'Zombies_Horde.cmd'];
  ctx.font = "11px 'Trebuchet MS', sans-serif";
  for (let i = 0; i < tabs.length; i++) {
    const tx = left + 100 + i * 160;
    ctx.fillStyle = i === 0 ? '#277db9' : '#15558d';
    ctx.fillRect(tx, groundY + 6, 150, 28);
    ctx.fillStyle = '#a5accb';
    ctx.fillText(tabs[i], tx + 75, groundY + 23);
  }
}

// 2: layers, frames, keyframes and a playhead that never stops.
function timelineFloor(ctx, groundY, x0, x1, manager, t) {
  base(ctx, x0, x1, groundY, '#1b1d26', '#3a3d4b', '#767c92');
  const rowH = 28;
  const tweens = ['#4f6fae', '#5b8f5d', '#8a5f9e', '#a77a45'];
  for (let row = 0; row < 5; row++) {
    const y = groundY + STRIP_H + 4 + row * (rowH + 4);
    ctx.fillStyle = row % 2 ? '#252834' : '#2b2e3b';
    ctx.fillRect(x0, y, x1 - x0, rowH);
    ctx.fillStyle = tweens[row % 4];
    ctx.globalAlpha = 0.75;
    eachCell(x0, x1, 440, -1100 + row * 118, (x, i) => ctx.fillRect(x, y + 3, 176 + (hash(i, row) % 5) * 22, rowH - 6));
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0d0e13';
    eachCell(x0, x1, 440, -1100 + row * 118, (x) => {
      ctx.beginPath();
      ctx.arc(x + 8, y + rowH / 2, 5, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.strokeStyle = 'rgba(12, 13, 18, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  eachCell(x0, x1, 22, 0, (x) => { ctx.moveTo(x, groundY + 24); ctx.lineTo(x, groundY + ART_H); });
  ctx.stroke();
  ctx.fillStyle = '#c4c9da';
  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  eachCell(x0, x1, 110, 0, (x, i) => ctx.fillText(String((i + 10) * 5), x + 3, groundY + 20));
  const span = manager.bounds.maxX - manager.bounds.minX;
  const head = manager.bounds.minX + ((t * 132) % span);
  ctx.fillStyle = '#ff4d4d';
  ctx.fillRect(head - 1, groundY, 2, ART_H);
  ctx.fillRect(head - 9, groundY, 18, 12);
}

// 3: one long download that never quite finishes.
function downloadsFloor(ctx, groundY, x0, x1, manager, t) {
  base(ctx, x0, x1, groundY, '#0d1a24', '#16303a', '#2ecc71');
  const { minX, maxX } = manager.bounds;
  const done = minX + (maxX - minX) * 0.64;
  const fillEnd = Math.min(x1, done);
  if (fillEnd > x0) {
    ctx.fillStyle = '#1f8f55';
    ctx.fillRect(x0, groundY + 8, fillEnd - x0, 24);
    ctx.fillStyle = '#34c878';
    const slide = (t * 40) % 48;
    eachCell(x0, fillEnd, 48, slide, (x) => {
      const right = Math.min(x + 22, fillEnd);
      if (right > x) ctx.fillRect(x, groundY + 8, right - x, 24);
    });
  }
  const files = ['free_ram.exe', 'totally_safe.zip', 'cursor_pack(1).rar', 'invoice.pdf.exe', 'song_hq.mp3', 'patch_final_2.msi'];
  ctx.font = "12px 'Trebuchet MS', sans-serif";
  ctx.textAlign = 'left';
  for (let row = 0; row < 3; row++) {
    const y = groundY + 54 + row * 46;
    eachCell(x0, x1, 340, -1100 + (row % 2) * 90, (x, i) => {
      const n = hash(i, row);
      const done01 = 0.15 + (n % 80) / 100;
      ctx.fillStyle = '#152a36';
      ctx.fillRect(x, y, 322, 38);
      ctx.fillStyle = '#7f9dae';
      ctx.fillText(files[n % files.length], x + 12, y + 16);
      ctx.fillStyle = '#0b1820';
      ctx.fillRect(x + 12, y + 23, 298, 7);
      ctx.fillStyle = n % 5 === 0 ? '#d2543f' : '#279a60';
      ctx.fillRect(x + 12, y + 23, 298 * done01, 7);
    });
  }
}

// 4: the firewall is a wall. Heat glows through the mortar.
function brickFloor(ctx, groundY, x0, x1, manager, t) {
  base(ctx, x0, x1, groundY, '#ff5a2e', '#ff5a2e', '#ffb089');
  ctx.globalAlpha = 0.55 + Math.sin(t * 2.2) * 0.12;
  ctx.fillStyle = '#5b0f12';
  ctx.fillRect(x0, groundY, x1 - x0, BODY_H);
  ctx.globalAlpha = 1;
  const shades = ['#7d2321', '#8b2a25', '#6d1c1d', '#96342b'];
  for (let row = 0; row * 38 < ART_H + 40; row++) {
    const y = groundY + 4 + row * 38;
    eachCell(x0, x1, 92, (row % 2) * 46, (x, i) => {
      ctx.fillStyle = shades[hash(i, row) % 4];
      ctx.fillRect(x + 2, y, 88, 34);
    });
    ctx.fillStyle = 'rgba(20, 2, 4, 0.28)';
    if (row > 1) ctx.fillRect(x0, y - 4, x1 - x0, 38);
  }
}

// 5: the crash dump itself.
function crashFloor(ctx, groundY, x0, x1) {
  base(ctx, x0, x1, groundY, '#00317f', '#f3f6ff', '#9fc0ff');
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0047b3';
  eachCell(x0, x1, 560, -1100, (x) => ctx.fillText('Physical memory dump in progress . . .', x + 16, groundY + 26));
  ctx.font = '14px monospace';
  ctx.fillStyle = 'rgba(190, 214, 255, 0.62)';
  for (let row = 0; row < 6; row++) {
    eachCell(x0, x1, 230, -1100, (x, i) => {
      const n = hash(i, row);
      ctx.fillText(`0x${(n & 0xffffff).toString(16).padStart(8, '0').toUpperCase()}  ${(n % 251).toString(16).padStart(2, '0')}`, x + 10, groundY + 70 + row * 25);
    });
  }
}

// 6: crumpled drafts heaped over the wire of the bin.
function recycleFloor(ctx, groundY, x0, x1) {
  base(ctx, x0, x1, groundY, '#0f2229', '#33525c', '#9adbe0');
  ctx.strokeStyle = '#1f3d46';
  ctx.lineWidth = 5;
  ctx.beginPath();
  eachCell(x0 - 220, x1 + 40, 58, 0, (x) => {
    ctx.moveTo(x, groundY + STRIP_H); ctx.lineTo(x + 180, groundY + ART_H + 30);
    ctx.moveTo(x + 180, groundY + STRIP_H); ctx.lineTo(x, groundY + ART_H + 30);
  });
  ctx.stroke();
  const papers = ['#dfe9ea', '#c4d6d8', '#f3efe0', '#b3c9cd'];
  eachCell(x0 - 40, x1 + 40, 62, 0, (x, i) => {
    const n = hash(i);
    const cy = groundY + 24 + (n % 9);
    const r = 19 + (n % 8);
    ctx.fillStyle = papers[n % 4];
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + (n % 6);
      const rr = r * (0.8 + (hash(i, k) % 30) / 100);
      ctx.lineTo(x + 24 + Math.cos(a) * rr, Math.max(groundY + 2, cy + Math.sin(a) * rr));
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(38, 66, 74, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 12, cy - 6); ctx.lineTo(x + 26, cy + 3); ctx.lineTo(x + 20, cy + 14);
    ctx.moveTo(x + 26, cy + 3); ctx.lineTo(x + 38, cy - 4);
    ctx.stroke();
  });
}

// 8: a shell prompt to stand on, with the log running underneath.
function terminalFloor(ctx, groundY, x0, x1, manager, t) {
  base(ctx, x0, x1, groundY, '#020a05', '#06200f', '#33ff77');
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#33ff77';
  const cursor = Math.floor(t * 2) % 2 ? '█' : ' ';
  eachCell(x0, x1, 520, -1100, (x, i) => {
    ctx.fillText(`root@desktop:~$ ${i % 2 ? './purge --horde' : 'tail -f zombies.log'} ${cursor}`, x + 14, groundY + 26);
  });
  const lines = ['[ OK ] pencil.service', '[FAIL] brains.mount', 'kill -9 walker', '0110 1001 0111', '[WARN] horde at port 80', 'segfault: crawler'];
  ctx.font = '13px monospace';
  for (let row = 0; row < 6; row++) {
    ctx.fillStyle = `rgba(51, 255, 119, ${0.5 - row * 0.06})`;
    const step = Math.floor(t * 1.5);
    eachCell(x0, x1, 270, -1100, (x, i) => ctx.fillText(lines[hash(i, row + step) % lines.length], x + 14, groundY + 66 + row * 24));
  }
}

// 9: the nest. Cells swell with the pulse of the hive.
function hiveFloor(ctx, groundY, x0, x1, manager, t) {
  base(ctx, x0, x1, groundY, '#16061f', '#3d0d3a', '#ff2368');
  const r = 34;
  for (let row = 0; row < 4; row++) {
    const y = groundY + STRIP_H + 30 + row * 50;
    eachCell(x0 - r, x1 + r, 60, (row % 2) * 30, (x, i) => {
      const n = hash(i, row);
      const swell = 0.86 + Math.sin(t * 2.4 + (n % 12)) * 0.06;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 6 + (k * Math.PI) / 3;
        ctx.lineTo(x + Math.cos(a) * r * swell, y + Math.sin(a) * r * swell);
      }
      ctx.closePath();
      ctx.fillStyle = n % 6 === 0 ? '#8c1450' : (n % 3 === 0 ? '#3a0f45' : '#260a31');
      ctx.fill();
    });
  }
  ctx.strokeStyle = '#ff2368';
  ctx.lineWidth = 3;
  ctx.beginPath();
  eachCell(x0, x1, 74, 0, (x, i) => {
    const drop = 14 + (hash(i) % 22);
    ctx.moveTo(x, groundY + 4);
    ctx.quadraticCurveTo(x + 37, groundY + drop + 8, x + 74, groundY + 4);
  });
  ctx.stroke();
}

// 11: a run of command blocks, each with its arrow pointing at the throne.
function commandFloor(ctx, groundY, x0, x1, manager, t) {
  base(ctx, x0, x1, groundY, '#2a1406', '#7a4417', '#ffc042');
  const size = 56;
  const lit = Math.floor(t * 6);
  for (let row = 0; row < 4; row++) {
    const y = groundY + row * size;
    eachCell(x0, x1, size, 0, (x, i) => {
      const on = row === 0 && (((i - lit) % 14) + 14) % 14 === 0;
      ctx.fillStyle = on ? '#ffd873' : ((i + row) % 2 ? '#a8642a' : '#8c5021');
      ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
      ctx.fillStyle = on ? '#fff6d8' : '#e0b48a';
      ctx.fillRect(x + 13, y + 13, size - 26, size - 26);
      ctx.fillStyle = '#6a3a14';
      ctx.fillRect(x + 20, y + 25, 12, 6);
      ctx.beginPath();
      ctx.moveTo(x + 30, y + 19); ctx.lineTo(x + 40, y + 28); ctx.lineTo(x + 30, y + 37);
      ctx.fill();
    });
    if (row > 0) {
      ctx.fillStyle = `rgba(26, 11, 2, ${0.22 + row * 0.16})`;
      ctx.fillRect(x0, y, x1 - x0, size);
    }
  }
}

// 12: an address bar with the page torn underneath it.
function browserFloor(ctx, groundY, x0, x1, manager, t) {
  base(ctx, x0, x1, groundY, '#0c1322', '#2d3a58', '#6ee7ff');
  ctx.font = "13px 'Trebuchet MS', sans-serif";
  ctx.textAlign = 'left';
  eachCell(x0, x1, 620, -1100, (x) => {
    ctx.fillStyle = '#111a2e';
    ctx.fillRect(x + 84, groundY + 7, 500, 27);
    ctx.fillStyle = '#9fb3d9';
    ctx.fillText('◀  ▶  ⟳', x + 14, groundY + 26);
    ctx.fillText('https://not-responding.example/undefined?zombies=true', x + 98, groundY + 25);
  });
  const tear = Math.floor(t * 3);
  for (let row = 0; row < 6; row++) {
    const y = groundY + 52 + row * 27;
    eachCell(x0 - 60, x1 + 60, 210, (row % 3) * 70, (x, i) => {
      const n = hash(i, row);
      const shift = (n + tear) % 7 === 0 ? 16 : 0;
      const w = 90 + (n % 100);
      ctx.fillStyle = shift ? '#ff3d81' : '#243352';
      ctx.fillRect(x + shift, y, w, 17);
      if (shift) {
        ctx.fillStyle = '#6ee7ff';
        ctx.fillRect(x - 8, y + 4, w, 4);
      }
    });
  }
}

// 14: port plates. Green lamps are open, red lamps are guarded.
function gatewayFloor(ctx, groundY, x0, x1, manager, t) {
  base(ctx, x0, x1, groundY, '#050d0a', '#1c3a2c', '#37ff80');
  const ports = [22, 53, 80, 443, 8080, 31337];
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  for (let row = 0; row < 3; row++) {
    const y = groundY + 46 + row * 62;
    eachCell(x0, x1, 130, (row % 2) * 65, (x, i) => {
      const n = hash(i, row);
      ctx.fillStyle = row === 0 ? '#16291f' : '#0e1c15';
      ctx.fillRect(x + 3, y, 124, 56);
      ctx.fillStyle = '#04090650';
      for (let slot = 0; slot < 4; slot++) ctx.fillRect(x + 14, y + 9 + slot * 11, 62, 5);
      ctx.fillStyle = (n + Math.floor(t * 2)) % 5 === 0 ? '#ff5148' : '#37ff80';
      ctx.fillRect(x + 92, y + 10, 18, 8);
      ctx.fillStyle = '#6fae8a';
      ctx.fillText(String(ports[n % ports.length]), x + 101, y + 40);
    });
  }
  ctx.fillStyle = '#0a1b13';
  eachCell(x0, x1, 26, 0, (x) => ctx.fillRect(x + 4, groundY + 12, 16, 18));
}

// 15: a film set. Dark boards, tape crosses for the marks, cables that trip you up.
function filmFloor(ctx, groundY, x0, x1) {
  base(ctx, x0, x1, groundY, '#2b1c2e', '#7a4a4a', '#ff9a6b');
  for (let row = 0; row < 7; row++) {
    const y = groundY + 10 + row * 34;
    eachCell(x0, x1, 190, row % 2 ? 95 : 0, (x, i) => {
      ctx.fillStyle = ['#4a3040', '#553748', '#412a3a'][hash(i, row + 1) % 3];
      ctx.fillRect(x + 2, y, 186, 31);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(x + 8, y + 14, 5, 5);
      ctx.fillRect(x + 176, y + 14, 5, 5);
    });
  }
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  eachCell(x0, x1, 420, 150, (x) => {
    ctx.moveTo(x, groundY + 18);
    ctx.lineTo(x + 34, groundY + 38);
    ctx.moveTo(x + 34, groundY + 18);
    ctx.lineTo(x, groundY + 38);
  });
  ctx.stroke();
  ctx.strokeStyle = '#140d18';
  ctx.lineWidth = 7;
  ctx.beginPath();
  eachCell(x0, x1, 420, 0, (x) => {
    ctx.moveTo(x, groundY + 62);
    ctx.quadraticCurveTo(x + 105, groundY + 92, x + 210, groundY + 62);
    ctx.quadraticCurveTo(x + 315, groundY + 34, x + 420, groundY + 62);
  });
  ctx.stroke();
}

// 16: the desk the monitor stands on. This is the cat's, and it knows it.
function deskFloor(ctx, groundY, x0, x1) {
  base(ctx, x0, x1, groundY, '#6d4022', '#b87840', '#e8b277');
  const planks = ['#8f5a30', '#9c6437', '#84512a'];
  for (let row = 0; row < 4; row++) {
    const y = groundY + STRIP_H + row * 46;
    eachCell(x0, x1, 330, row * 110, (x, i) => {
      ctx.fillStyle = planks[hash(i, row) % 3];
      ctx.fillRect(x, y, 326, 43);
    });
  }
  ctx.strokeStyle = 'rgba(66, 34, 14, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  eachCell(x0, x1, 176, 0, (x, i) => {
    const y = groundY + 60 + (hash(i) % 130);
    ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 50, y + 7, x + 104, y);
  });
  ctx.stroke();
  // Claw marks.
  ctx.strokeStyle = '#4a2812';
  ctx.lineWidth = 3;
  ctx.beginPath();
  eachCell(x0 - 60, x1 + 60, 520, 210, (x) => {
    for (let k = 0; k < 4; k++) { ctx.moveTo(x + k * 13, groundY + 10); ctx.lineTo(x + 26 + k * 13, groundY + 84); }
  });
  ctx.stroke();
}

// 34: the stage itself has been selected with the Free Transform tool.
function transformFloor(ctx, groundY, x0, x1, manager, t) {
  base(ctx, x0, x1, groundY, '#05080f', '#0d1c2a', '#67e8f9');
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  eachCell(x0, x1, 48, 0, (x) => { ctx.moveTo(x, groundY + STRIP_H); ctx.lineTo(x, groundY + ART_H); });
  for (let y = groundY + STRIP_H; y <= groundY + ART_H; y += 48) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
  ctx.stroke();
  const { minX, maxX } = manager.bounds;
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -(t * 24) % 18;
  ctx.strokeRect(minX + 60, groundY + 8, maxX - minX - 120, 24);
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  ctx.fillStyle = '#e9fdff';
  for (const hx of [minX + 60, 0, maxX - 60]) {
    ctx.fillRect(hx - 5, groundY + 3, 10, 10);
    ctx.fillRect(hx - 5, groundY + 27, 10, 10);
  }
}

// Epilogue: marble and gold for the gallery.
function galleryFloor(ctx, groundY, x0, x1) {
  base(ctx, x0, x1, groundY, '#0c1c36', '#d9dfeb', '#ffd54a');
  for (let row = 0; row < 3; row++) {
    const y = groundY + STRIP_H + row * 58;
    eachCell(x0, x1, 116, (row % 2) * 58, (x, i) => {
      ctx.fillStyle = (i + row) % 2 ? '#1d3156' : '#16284a';
      ctx.fillRect(x, y, 114, 56);
    });
  }
  ctx.fillStyle = '#b9c3d6';
  eachCell(x0, x1, 116, 0, (x) => ctx.fillRect(x, groundY + 4, 2, 32));
}

export const STAGE_FLOORS_2D = Object.freeze({
  desktop: desktopFloor,
  animate: timelineFloor,
  downloads: downloadsFloor,
  firewall: brickFloor,
  bsod: crashFloor,
  recycle: recycleFloor,
  terminal: terminalFloor,
  virabot: hiveFloor,
  command_realm: commandFloor,
  browser_glitch: browserFloor,
  root_gateway: gatewayFloor,
  film_set: filmFloor,
  giant_cat: deskFloor,
  zero_day: transformFloor,
  trophy: galleryFloor
});

/** Floor key for a stage: the two archive replays share a theme and need different ground. */
export function stageFloorKey2D(manager) {
  if (manager.theme === 'film_set' && manager.currentStage === 16) return 'giant_cat';
  return STAGE_FLOORS_2D[manager.theme] ? manager.theme : 'desktop';
}

/**
 * Paint the floor of an indoor stage, then the key and run-time readout.
 * [viewX0, viewX1] is the visible world span; leave it out to paint all of it.
 */
export function drawStageFloor2D(manager, ctx, groundY, viewX0 = -Infinity, viewX1 = Infinity) {
  const { minX, maxX } = manager.bounds;
  const x0 = Math.max(minX - 500, Math.floor(viewX0));
  const x1 = Math.min(maxX + 500, Math.ceil(viewX1));
  if (!(x1 > x0)) return;
  const t = manager.stageTime || 0;
  ctx.save();
  STAGE_FLOORS_2D[stageFloorKey2D(manager)](ctx, groundY, x0, x1, manager, t);

  const seconds = Math.floor(t);
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const cleared = manager.currentStage - (manager.isObjectiveComplete ? 0 : 1);
  const pieces = cleared < 5 ? 0 : (cleared < 10 ? 1 : (cleared < 11 ? 2 : 3));
  ctx.fillStyle = 'rgba(6, 12, 22, 0.82)';
  ctx.fillRect(maxX - 190, groundY + 8, 180, 25);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`KEY ${pieces}/3 | RUN ${clock}`, maxX - 20, groundY + 25);
  ctx.restore();
}
