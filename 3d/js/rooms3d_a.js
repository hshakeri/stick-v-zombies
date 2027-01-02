// The scenery of stages 1 to 9 in 3D, the models of what rooms_a.js draws. places3d.js
// builds it (BUILD_A) and moves it once a frame (STEP_A, which makes no garbage).
// Positions are those of the drawings times PX, so both editions have the same rooms.
import * as THREE from '../lib/three.module.min.js';
import { ball, box, group, lit, matte, painted, put, rod, tube } from './rig_kit3d.js?v=1.0';
import { INK, at, chance, line, rect, word } from './pen.js?v=1.1';
import { PX, TAU, arch, archway, carve, cord, cutout, fuse, halo, plate, rounded, upright } from './place_kit3d.js?v=1.3';
import {
  CARGO, OOPS_HEAPS, comic, drawAppleCore, drawBreak, drawCabinetLamps, drawCabinetPanel, drawDeskLamp, drawEasel, drawFireBell, drawFlasks, drawFloppy, drawGauges, drawMicroscope,
  drawNote, drawOldDisc, drawOops, drawParachute, drawPencilStub, drawReel, drawRunner, drawTornSheet, drawWarning, drawWindowHouse
} from './room_props_a.js?v=1.1';
import { drawPaperCloud } from './place_props.js?v=1.3';
import { TOWN } from './rooms_a.js?v=1.3';

const FAR = -12.6;
const NEAR = -11.7;
/** Three clouds that drift along the wall. */
function clouds(root, shade, places) {
  return places.map(([x, y, s]) => cutout(root, 190 * s, 90 * s, (c) => at(c, 95 * s, 50 * s, () => drawPaperCloud(c, shade), s), x, y, -13.6, 1.4));
}
function drift(list, t, speed) {
  for (let i = 0; i < list.length; i++) {
    const x = (list[i].userData.x ??= list[i].position.x);
    list[i].position.x = ((x + t * speed * (1 + i * 0.3) + 32) % 64) - 32;
  }
}
/** A pencil that stands or lies: its foot at the origin of the group. */
export function pencil3D(parent, color, long, r, x, y, z) {
  const g = group(parent, x, y, z);
  tube(g, matte(color), r, r, long, 0, long / 2, 0);
  put(g, new THREE.ConeGeometry(r, r * 2.6, 14), matte(0xffe6b8), 0, long + r * 1.3, 0);
  put(g, new THREE.ConeGeometry(r * 0.36, r * 0.95, 10), matte(0x1a1c2e), 0, long + r * 2.15, 0);
  return g;
}
/** A sheet crumpled into a ball. */
export function crumple(parent, mat, r, x, y, z, seed = 0) {
  const geometry = new THREE.IcosahedronGeometry(r, 1).toNonIndexed();
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.84 + chance(Math.round((p.getX(i) + p.getY(i) * 3 + p.getZ(i) * 7) * 40), seed + 3) * 0.3;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  geometry.computeVertexNormals();
  return put(parent, geometry, mat, x, y, z);
}

export const BUILD_A = {
  desktop(root) {
    const walls = new Map();
    const colour = (hex) => walls.get(hex) || walls.set(hex, matte(hex, 0.85)).get(hex);
    const town = group(root);
    TOWN.forEach(([x, w, h, wall, bar], i) => {
      const z = -13.1 + (i % 3) * 0.35;
      box(town, colour(wall), w * PX, h * PX, 1.5, x * PX, h * PX / 2, z);
      box(town, colour(bar), w * PX + 0.16, 0.7, 1.66, x * PX, h * PX - 0.3, z);
      cutout(root, w + 8, h + 8, (c) => at(c, w / 2 + 4, h + 4, () => drawWindowHouse(c, w, h, wall, bar)), x * PX, h * PX / 2, z + 0.85, 1.3);
    });
    fuse(town);
    // The empty frame everybody is looking for
    const easel = group(root, 0, 0, NEAR);
    const wood = matte(0xb07a45, 0.8);
    for (const d of [-1, 1]) rod(easel, wood, 0.16, d * 2.9, 0, 0.3, d * 1.5, 9.6, -0.3);
    rod(easel, wood, 0.14, 0, 0, -1.3, 0, 9.4, -0.35);
    box(easel, wood, 6.4, 0.34, 0.6, 0, 3.95, 0.1);
    box(easel, wood, 7.5, 5.8, 0.3, 0, 6.95, -0.1);
    cutout(easel, 252, 200, (c) => at(c, 126, 335, () => drawEasel(c, false)), 0, 6.9, 0.14, 1.6);
    fuse(easel);
    const desk = group(root, -520 * PX, 0, -11.9);
    tube(desk, matte(0xef6f6c), 1.05, 0.95, 2.1, 0, 1.05, 0);
    put(desk, new THREE.TorusGeometry(0.6, 0.17, 8, 18), matte(0xef6f6c), 1.15, 1.05, 0);
    [[0xffc62e, -0.45, 0.16], [0x7ed957, 0, -0.03], [0x4db4f0, 0.42, -0.2]].forEach(([color, x, turn]) => {
      pencil3D(desk, color, 3.6, 0.17, x, 0.6, 0).rotation.z = turn;
    });
    const plant = group(root, 530 * PX, 0, -11.9);
    tube(plant, matte(0xd9824a), 1.15, 0.85, 1.7, 0, 0.85, 0);
    const leaf = matte(0x5fae3f, 0.8);
    for (const [turn, long, z] of [[-0.75, 2.6, 0.1], [-0.3, 3.5, -0.1], [0.2, 3.3, 0.15], [0.7, 2.7, 0]]) {
      const l = put(plant, new THREE.SphereGeometry(0.46, 10, 10), leaf, -Math.sin(turn) * long * 0.5, 1.6 + Math.cos(turn) * long * 0.5, z);
      l.scale.set(1, long, 0.4);
      l.rotation.z = turn;
    }
    [[-1000, 5, '#fff07a', ['BUY', 'INK'], 0.06], [330, 5.2, '#ffb3c7', ['HI!'], -0.08], [1000, 5.6, '#b9f0a4', ['NO', 'ZOMBIES'], 0.05]].forEach(([x, y, color, words, turn]) => {
      cutout(root, 84, 88, (c) => at(c, 42, 9, () => drawNote(c, color, ...words)), x * PX, y, -11.4, 1.8).rotation.z = turn;
    });
    return { clouds: clouds(root, '#cbe6f6', [[-20, 13.6, 1.2], [-3, 12.4, 1], [14, 14, 1.3]]) };
  },

  animate(root) {
    const wood = matte(0xb98247, 0.8);
    const dark = matte(0x8a5a34, 0.85);
    // The light table, leaning back, and the run that plays on it
    const table = group(root);
    for (const d of [-1, 1]) {
      rod(table, dark, 0.2, d * 4.1, 0, -10.95, d * 3.7, 3.4, -11.3);
      rod(table, dark, 0.2, d * 3.9, 0, -13, d * 3.6, 5.6, -12.6);
    }
    fuse(table);
    const top = group(root, 0, 4.7, -11.95);
    top.rotation.x = -0.42;
    carve(top, wood, rounded(360, 176, 12), 0.36, 0, 0, -0.42);
    cutout(top, 330, 148, (c) => {
      rect(c, 0, 0, 330, 148, '#eaf8ff', 5);
      for (let i = 1; i < 6; i++) line(c, [i * 55, 6, i * 55, 142], '#cfe9f7', 2);
      at(c, 62, 128, () => drawRunner(c, 2, '#a9cbf2', 6), 1.35);
      at(c, 268, 128, () => drawRunner(c, 4, '#f2b7b7', 6), 1.35);
    }, 0, 0, 0.02, 2, true);
    const run = [];
    for (let k = 0; k < 6; k++) run.push(cutout(top, 110, 140, (c) => at(c, 55, 124, () => drawRunner(c, k * 1.31, '#ff8a1f', 8), 1.5), 0, 0, 0.05, 1.8, true));
    halo(root, '#dff4ff', 17, 0, 5, -12.9, 0.45);
    // Paint
    const shelf = group(root, -800 * PX, 0, -12.1);
    const glassy = matte(0xf2f6f8);
    for (const d of [-1, 1]) box(shelf, dark, 0.26, 7, 1, d * 3.2, 3.5, 0);
    for (const y of [3.4, 6.1]) box(shelf, wood, 6.7, 0.32, 1.4, 0, y, 0);
    [0xe2574c, 0xffc62e, 0x5fc48a, 0x4d9be8, 0xa66fd6].forEach((color, i) => {
      tube(shelf, matte(color), 0.46, 0.46, 0.8, -2.4 + i * 1.2, 3.96, 0);
      tube(shelf, glassy, 0.48, 0.48, 0.32, -2.4 + i * 1.2, 4.5, 0);
      if (i % 2) tube(shelf, glassy, 0.42, 0.42, 1.2, -2.4 + i * 1.2, 6.85, 0);
      else ball(shelf, matte(color), 0.48, -2.4 + i * 1.2, 6.72, 0);
    });
    fuse(shelf);
    // Paper by the pile
    const pile = group(root, -13, 0, -11.9);
    const paper = [matte(0xfffaf0, 0.9), matte(0xe6dcc4, 0.9)];
    for (let i = 0; i < 9; i++) box(pile, paper[i % 2], 3.1, 0.24, 1.7, (chance(i, 4) - 0.5) * 0.5, 0.13 + i * 0.25, 0);
    fuse(pile);
    const pen = pencil3D(root, 0x6d8fc4, 2.6, 0.17, -14.6, 2.45, -11.7);
    pen.rotation.z = -1.42;
    // The lamp
    upright(root, 180, 250, (c) => at(c, 0, 0, () => drawDeskLamp(c)), 780 * PX, NEAR);
    halo(root, '#ffe9a0', 7, 770 * PX, 4.9, -11.55, 0.5);
    return { run };
  },

  downloads(root) {
    const yellow = matte(0xf0b63a, 0.6, 0.1);
    const pale = matte(0xf4f6fa, 0.7);
    const rope = matte(0x1a1c2e, 0.9);
    const steel = group(root);
    const hooks = [];
    const box3D = (parent, w, h, k, x, y, z) => {
      box(parent, colours[k % 5], w, h, w * 0.7, x, y + h / 2, z);
      box(parent, tape, w * 0.24, h + 0.03, w * 0.7 + 0.04, x, y + h / 2, z);
    };
    const colours = CARGO.map((hex) => matte(hex, 0.8));
    const tape = matte(0xfff6dc, 0.8);
    for (const d of [-1, 1]) {
      const cx = d * 880 * PX;
      for (const q of [-1.6, 1.6]) for (const z of [-11.2, -12.9]) rod(steel, yellow, 0.24, cx + q, 0, z, cx + q * 0.6, 12.6, z + (z < -12 ? 0.3 : -0.3));
      for (let k = 0; k < 5; k++) rod(steel, yellow, 0.1, cx + (k % 2 ? -1.4 : 1.4), 0.6 + k * 2.4, -11.25, cx + (k % 2 ? 1.25 : -1.25), 3 + k * 2.4, -11.35);
      box(steel, yellow, 13.4, 0.8, 1.5, cx - d * 3.4, 13, -12);
      box(steel, pale, 1.9, 1.5, 1.6, cx, 11.9, -12);
      const hook = group(root, cx - d * 7.6, 12.6, -12);
      box(hook, rope, 0.09, 3.9, 0.09, 0, -1.95, 0);
      box3D(hook, 2.1, 1.7, d < 0 ? 0 : 3, 0, -5.6, 0);
      fuse(hook);
      hooks.push(hook);
    }
    [-1010, -300, 330, 1020].forEach((x, n) => {
      box3D(steel, 1.8, 1.45, n, x * PX - 1, 0, -11.9);
      box3D(steel, 1.85, 1.25, n + 2, x * PX + 1, 0, -11.9);
      box3D(steel, 1.5, 1.15, n + 4, x * PX + 0.05, 1.45, -11.9);
    });
    for (let i = 0; i < 7; i++) {
      tube(steel, rope, 0.3, 0.38, 1, -21 + i * 7, 0.5, -11.3);
      tube(steel, rope, 0.45, 0.45, 0.22, -21 + i * 7, 1.05, -11.3);
    }
    fuse(steel);
    const falling = [-560, -230, 170, 420, 640, -30].map((x, i) => cutout(root, 84, 116, (c) => at(c, 42, 82, () => drawParachute(c, i)), x * PX, 8, -12.4, 1.8));
    return { hooks, falling };
  },

  firewall(root) {
    const steel = matte(0x8a94a8, 0.6, 0.15);
    const iron = matte(0x2b2433, 0.7);
    const brick = matte(0xc98866, 0.9);
    const dark = lit(0x431624);
    const hose = matte(0xd9433e);
    const nozzle = matte(0xf2cc5c);
    const still = group(root);
    const xs = [-900, -450, 0, 450, 900];
    const fires = [];
    const FLAMES = [['#8a2f2c', 206, 200, -12.35], ['#d9622f', 196, 158, -12.2], ['#ffb84a', 176, 104, -12.05]];
    const flame = FLAMES.map(([color, w, h]) => {
      const map = painted(w, h, (c) => {
        c.beginPath();
        c.moveTo(0, h);
        for (let i = 0; i <= 8; i++) c.quadraticCurveTo((i - 0.5) * w / 8, h - h * (i % 2 ? 1 : 0.62) + 2, i * w / 8, h - h * (i % 2 ? 0.45 : 0.7));
        c.lineTo(w, h);
        c.fillStyle = color;
        c.fill();
      });
      return { mat: new THREE.MeshBasicMaterial({ map, alphaTest: 0.4 }), geometry: new THREE.PlaneGeometry(w * PX, h * PX).translate(0, h * PX / 2, 0) };
    });
    for (const at0 of xs) {
      const x = at0 * PX;
      carve(still, steel, archway(256, 318, 208, 292), 1.1, x, 0, -12.3);
      carve(still, dark, arch(214, 296), 0.05, x, 0, -12.6);
      for (let i = -3; i <= 3; i++) tube(still, iron, 0.1, 0.1, 5.5 + Math.sqrt(1 - (i * 0.254) ** 2) * 3, x + i * 0.88, 2.75 + Math.sqrt(1 - (i * 0.254) ** 2) * 1.5, -11.5);
      for (const y of [1.76, 4.4]) box(still, iron, 6, 0.2, 0.2, x, y, -11.5);
      halo(root, '#ff9d3e', 11, x, 2.6, -11.35, 0.2);
      FLAMES.forEach(([, , , z], n) => fires.push(put(root, flame[n].geometry, flame[n].mat, x, 0, z)));
    }
    [-675, -225, 225, 675].forEach((q, i) => {
      const x = q * PX;
      box(still, brick, 2.6, 11.4, 1.4, x, 5.7, -12.3);
      for (const y of [0.3, 11.5]) box(still, steel, 3.2, 0.6, 1.8, x, y, -12.3);
      if (i % 2) cutout(root, 84, 110, (c) => at(c, 42, 344, () => drawFireBell(c)), x, 8.4, -11.5, 1.8);
      else {
        put(still, new THREE.TorusGeometry(0.95, 0.22, 10, 24), hose, x, 8.2, -11.45);
        ball(still, nozzle, 0.34, x, 8.2, -11.45);
        rod(still, hose, 0.13, x + 0.9, 7.8, -11.4, x + 1, 5.6, -11.4);
      }
    });
    fuse(still);
    return { fires };
  },

  bsod(root) {
    cutout(root, 960, 700, (c) => at(c, 480, 400, () => drawBreak(c)), 0, 9.7 + 50 * PX, -13.5, 1, true);
    const hole = halo(root, '#9fc0ff', 24, 0, 9.7, -13.6, 0.25);
    const shards = [];
    const ice = [matte(0xdbe8ff, 0.4), matte(0x7fa8ff, 0.4)];
    for (let i = 0; i < 9; i++) shards.push(put(root, new THREE.TetrahedronGeometry(0.42 + (i % 3) * 0.16), ice[i % 2], 0, 9, -12.2));
    // The windows it left behind
    const face = new THREE.MeshStandardMaterial({ map: painted(280, 140, (c) => { c.scale(2, 2); drawOops(c, 140, 70); }), alphaTest: 0.45, roughness: 0.7 });
    const paper = matte(0xd3dae8, 0.8);
    const heap = group(root);
    for (const [x, windows] of OOPS_HEAPS) {
      windows.forEach(([dx, y, turn], i) => {
        const cx = (x + dx + 70) * PX;
        const cy = -(y + 35) * PX;
        const z = -12.4 + i * 0.5;
        box(heap, paper, 4, 1.95, 0.24, cx, cy, z).rotation.z = -turn;
        put(heap, new THREE.PlaneGeometry(140 * PX, 70 * PX), face, cx, cy, z + 0.14).rotation.z = -turn;
      });
    }
    const orange = matte(0xff9d2e);
    box(heap, orange, 1.35, 1.2, 0.9, 535 * PX, 0.62, NEAR);
    for (const d of [-1, 1]) box(heap, matte(0xc9d3e0, 0.4, 0.3), 0.55, 0.22, 0.12, 507 * PX, 0.62 + d * 0.3, NEAR);
    cord(heap, matte(0xe9edf7), 0.16, [[16.3, 0.62, NEAR], [17.6, 1.4, NEAR], [19.4, 0.5, NEAR - 0.4], [21.4, 0.9, NEAR], [23, 0.18, NEAR]]);
    fuse(heap);
    upright(root, 140, 126, (c) => drawWarning(c), -31, NEAR);
    upright(root, 140, 126, (c) => drawWarning(c), -620 * PX, NEAR);
    return { hole, shards };
  },

  recycle(root) {
    const sheets = [matte(0xfbfaf4, 0.95), matte(0xe3e9f1, 0.95), matte(0xfff0c2, 0.95)];
    for (const m of sheets) m.flatShading = true;
    const heap = group(root);
    [[-1120, 64], [-1010, 46], [-900, 70], [-770, 50], [-660, 60], [-330, 44], [-250, 58], [240, 56], [340, 42], [640, 58], [760, 66], [880, 48], [990, 68], [1110, 56]].forEach(([x, q], i) => {
      const r = q * PX * 1.12;
      crumple(heap, sheets[q % 3], r, x * PX, r * 0.72, -12.4, i);
      if (i % 2) crumple(heap, sheets[(q + 1) % 3], r * 0.62, x * PX + r * 1.1, r * 0.5, -11.7, i + 20);
      if (i % 3 === 0) crumple(heap, sheets[(q + 2) % 3], r * 0.7, x * PX + 0.3, r * 1.75, -12.9, i + 40);
    });
    fuse(heap);
    upright(root, 130, 130, (c) => at(c, 0, -10, () => drawTornSheet(c), 1, -0.2), -540 * PX, NEAR);
    upright(root, 110, 96, (c) => at(c, 0, -46, () => drawOldDisc(c)), -110 * PX, NEAR, 2);
    upright(root, 100, 96, (c) => at(c, 0, -42, () => drawFloppy(c), 1, 0.16), 110 * PX, NEAR, 2);
    upright(root, 70, 90, (c) => at(c, 0, -34, () => drawAppleCore(c)), 588 * PX, NEAR, 2);
    upright(root, 220, 90, (c) => at(c, 0, -34, () => drawPencilStub(c), 1, -0.16), 455 * PX, NEAR, 2);
    const rim = put(root, new THREE.TorusGeometry(17, 0.5, 10, 48), matte(0x5fa68a, 0.6), 0, 19.6, -12.4);
    rim.scale.y = 0.38;
    const falling = [-230, 120, 300, -90, 20].map((x, i) => crumple(root, sheets[i % 3], 0.44, x * PX, 8, -12, i + 60));
    return { falling };
  },

  lava_core(root) {
    const steel = matte(0x8a94a8, 0.5, 0.2);
    const dark = matte(0x3d4a63, 0.6, 0.15);
    const gold = matte(0xf2cc5c, 0.45, 0.2);
    const flow = painted(64, 256, (c) => {
      rect(c, 0, 0, 64, 256, '#ff7a22');
      for (let i = 0; i < 9; i++) rect(c, 4 + (i % 3) * 20, (i * 61) % 256, 12, 58, i % 2 ? '#ffc23e' : '#ff9a30', 0, INK, 6);
    });
    if (flow) flow.wrapS = flow.wrapT = THREE.RepeatWrapping;
    const lava = new THREE.MeshBasicMaterial(flow ? { map: flow } : { color: 0xff7a22 });
    const still = group(root);
    for (const q of [-360, 360, -980, 980]) {
      const x = q * PX;
      put(root, new THREE.PlaneGeometry(2.3, 18), lava, x, 9, -13);
      for (const d of [-1, 1]) box(still, dark, 0.26, 18, 0.7, x + d * 1.28, 9, -13);
      box(still, steel, 3.4, 1.3, 1.4, x, 17.6, -12.9);
      box(still, steel, 3.2, 0.5, 1.2, x, 0.25, -12.5);
      halo(root, '#ff7a2e', 13, x, 6, -12.85, 0.3);
    }
    // The chip the forge was built around
    const chip = group(root, 0, 8.9, -12.4);
    carve(chip, dark, rounded(208, 208, 16), 0.9, 0, 0, -0.45);
    carve(chip, matte(0x55678a, 0.55, 0.15), rounded(164, 164, 10), 0.16, 0, 0, 0.45);
    for (let i = -3; i <= 3; i++) {
      for (const d of [-1, 1]) {
        box(chip, gold, 0.36, 0.8, 0.3, i * 0.82, d * 3.4, 0);
        box(chip, gold, 0.8, 0.36, 0.3, d * 3.4, i * 0.82, 0);
      }
    }
    for (const d of [-1, 1]) rod(chip, steel, 0.12, d * 2.5, 3, 0, d * 4.4, 11, 0);
    for (const x of [-1.95, 1.95]) for (const y of [-1.95, 1.95]) ball(chip, steel, 0.24, x, y, 0.6);
    fuse(chip);
    const glow = halo(root, '#ff9a3e', 17, 0, 8.9, -11.6, 0.4);
    const core = ball(root, lit(0xffb52e), 1.5, 0, 8.9, -11.9);
    core.scale.z = 0.4;
    put(root, new THREE.TorusGeometry(1.75, 0.2, 10, 30), matte(0x7a2418), 0, 8.9, -11.75);
    // Tools
    const anvil = group(root, 740 * PX, 0, NEAR);
    box(anvil, steel, 3.2, 0.7, 1.6, 0, 0.35, 0);
    box(anvil, dark, 1.6, 1.2, 1, 0, 1.2, 0);
    box(anvil, steel, 4, 0.9, 1.5, 0, 2.1, 0);
    put(anvil, new THREE.ConeGeometry(0.5, 1.5, 12), steel, 2.6, 2.15, 0).rotation.z = -Math.PI / 2;
    rod(anvil, matte(0xa8733f, 0.8), 0.16, 0.6, 2.6, 0, 1.8, 5, 0);
    const head = box(anvil, matte(0xc9d3e0, 0.4, 0.25), 1.9, 1.05, 1.05, 1.95, 5.2, 0);
    head.rotation.z = -0.5;
    fuse(anvil);
    box(root, dark, 4.1, 2.7, 1, -760 * PX, 1.35, NEAR - 0.5);
    cutout(root, 148, 98, (c) => at(c, 74, 95, () => drawGauges(c, 0.7)), -760 * PX, 1.38, NEAR + 0.06, 2);
    const embers = [];
    const spark = lit(0xffc23e);
    for (let i = 0; i < 9; i++) embers.push(ball(root, spark, 0.07 + chance(i, 5) * 0.08, -26 + i * 6.5, 2, -11.4));
    return { flow, glow, core, embers };
  },

  terminal(root) {
    const wall = [matte(0x2c7461, 0.8), matte(0x34806c, 0.8)];
    const shells = group(root);
    const lamps = [[], []];
    const phases = [0, 1].map((k) => [0, 1, 2].map((kind) => new THREE.MeshStandardMaterial({
      map: painted(400, 720, (c) => {
        c.scale(1.25, 1.25);
        at(c, 160, 572, () => {
          drawCabinetPanel(c, kind);
          drawCabinetLamps(c, kind, k * 1.3);
        });
      }), roughness: 0.8
    })));
    const front = new THREE.PlaneGeometry(320 * PX, 576 * PX);
    const reels = [];
    const tape = new THREE.MeshStandardMaterial({ map: painted(200, 200, (c) => { c.scale(2, 2); at(c, 50, 50, () => drawReel(c)); }), alphaTest: 0.4, roughness: 0.7 });
    const disc = new THREE.PlaneGeometry(100 * PX, 100 * PX);
    for (let i = -3; i < 4; i++) {
      const kind = ((i % 3) + 3) % 3;
      const x = i * 9.7;
      box(shells, wall[Math.abs(i) % 2], 9.5, 17, 1.6, x, 8.5, -13.5);
      for (const k of [0, 1]) lamps[k].push(put(root, front, phases[k][kind], x, 576 * PX / 2 - 0.1, -12.66));
      if (kind === 0) for (const d of [-1, 1]) reels.push(put(root, disc, tape, x + d * 1.86, 11.9, -12.5));
    }
    // The big screen the prompt lives in
    const beige = matte(0xefe6c6, 0.75);
    const stand = matte(0xd9cfae, 0.8);
    carve(shells, beige, rounded(452, 290, 34), 1.7, 0, 7.45, -13.2, rounded(392, 226, 26));
    carve(shells, stand, [[-86, 0], [86, 0], [60, 118], [-60, 118]], 1, 0, 0, -12.9);
    fuse(shells);
    cutout(root, 396, 230, (c) => {
      rect(c, 0, 0, 396, 230, '#0f3a2f');
      for (let y = 6; y < 230; y += 11) line(c, [0, y, 396, y], 'rgba(126, 240, 184, 0.1)', 2);
      word(c, 'user@home:~$ who', 24, 36, 'bold 19px monospace', '#7ef0b8', 'left');
      word(c, 'orange   here', 24, 66, 'bold 19px monospace', '#4cb98b', 'left');
      word(c, '?        here too', 24, 92, 'bold 19px monospace', '#4cb98b', 'left');
      word(c, 'WHO ARE YOU?', 24, 134, comic(26), '#b8ffdc', 'left');
      word(c, '$', 24, 178, 'bold 19px monospace', '#7ef0b8', 'left');
    }, 0, 7.45, -11.9, 1.8, true);
    const cursor = box(root, lit(0x7ef0b8), 0.42, 0.68, 0.04, -4.5, 5.55, -11.84);
    halo(root, '#38c98a', 19, 0, 7.5, -11.45, 0.14);
    return { lamps, reels, cursor };
  },

  virabot(root) {
    const steel = matte(0xc9d3e0, 0.45, 0.2);
    const white = matte(0xfdfdff, 0.7);
    const eyeWhite = matte(0xfff6fb, 0.5);
    const iris = matte(0xd6336c, 0.5);
    const ink = matte(0x1a1c2e, 0.5);
    const still = group(root);
    // The jars
    const wet = [matte(0xf58ab8), matte(0xa58cf0), matte(0x8fe0c4)];
    const glass = new THREE.MeshStandardMaterial({ color: 0xffeaf5, transparent: true, opacity: 0.32, roughness: 0.15, depthWrite: false });
    const lidOfJar = matte(0x8a94a8);
    const wires = [matte(0xff7ab0), matte(0x7a5fd6)];
    const jar = (x, y, r, h, k) => {
      tube(still, glass, r, r, h, x, y + h / 2, -12);
      tube(still, wet[k], r * 0.9, r * 0.9, h * 0.72, x, y + h * 0.38, -12.02);
      tube(still, lidOfJar, r * 1.1, r * 1.1, 0.3, x, y + h + 0.1, -12);
      ball(still, eyeWhite, r * 0.52, x, y + h * 0.42, -12 + r * 0.62);
      ball(still, iris, r * 0.27, x + (k - 1) * 0.06, y + h * 0.42, -12 + r * 1.02);
      ball(still, ink, r * 0.13, x + (k - 1) * 0.08, y + h * 0.42, -12 + r * 1.24);
    };
    for (const d of [-1, 1]) {
      const x = d * 820 * PX;
      for (const q of [-4.8, 4.8]) tube(still, steel, 0.14, 0.14, 9.2, x + q, 4.6, -12);
      for (const y of [3.5, 8.5]) box(still, white, 10.2, 0.34, 1.7, x, y, -12);
      for (let i = 0; i < 3; i++) jar(x - 3.1 + i * 3, 3.7, 1.05, 2.9, i);
      for (const q of [-1, 1]) jar(x + q * 3, 8.7, 0.9, 2.3, q > 0 ? 0 : 2);
    }
    // The mother of them, and what she is wired to
    [[-26, 17], [-18.5, 19], [-7.6, 19.5], [7.6, 19.5], [18.5, 19], [26, 17], [-15.5, 11.8], [15.5, 11.8]].forEach(([x, y]) => cord(still, wires[x < 0 ? 0 : 1], 0.19, [[0, 10.2, -12.8], [x * 0.5, 11.4 + (y - 10) * 0.2, -13], [x, y, -13.4]]));
    fuse(still);
    const mother = group(root, 0, 10, -12.3);
    const shell = matte(0x7a2a56, 0.6);
    const body = put(mother, new THREE.SphereGeometry(2.65, 26, 18), shell);
    body.scale.z = 0.7;
    const eye = group(mother);
    ball(eye, eyeWhite, 2.15, 0, 0, 0.55).scale.z = 0.75;
    plate(eye, matte(0xe0407a, 0.45), 1.15, 0.24, 2.08);
    plate(eye, ink, 0.56, 0.3, 2.1);
    ball(eye, lit(0xffffff), 0.24, -0.36, 0.4, 2.24);
    const lid = put(mother, new THREE.SphereGeometry(2.5, 24, 10, 0, TAU, 0, Math.PI * 0.32), matte(0xa13a70, 0.55), 0, 0.18, 0.5);
    lid.scale.z = 0.85;
    const legs = [];
    const limb = matte(0xe05a92, 0.55);
    for (let i = 0; i < 8; i++) {
      const d = i < 4 ? -1 : 1;
      const q = i % 4;
      const leg = group(mother, d * 2, 0.9 - q * 0.62, 0);
      rod(leg, limb, 0.15, 0, 0, 0, d * 2.2, 1.5 - q * 1.5, 0.4);
      rod(leg, limb, 0.15, d * 2.2, 1.5 - q * 1.5, 0.4, d * (3.4 - q * 0.3), -0.6 - q * 1.3, 0.7, 0.06);
      fuse(leg);
      legs.push(leg);
    }
    upright(root, 150, 200, (c) => drawMicroscope(c), -420 * PX, NEAR);
    upright(root, 140, 150, (c) => drawFlasks(c, 0.5), 420 * PX, NEAR);
    return { mother, eye, legs };
  }
};

export const STEP_A = {
  desktop(p, dt, t) { drift(p.clouds, t, 0.35); },
  animate(p, dt, t) {
    const now = Math.floor(t * 9) % 6;
    for (let i = 0; i < 6; i++) p.run[i].visible = i === now;
  },
  downloads(p, dt, t) {
    for (let i = 0; i < p.hooks.length; i++) p.hooks[i].rotation.z = Math.sin(t * 0.9 + i * 2) * 0.09;
    for (let i = 0; i < p.falling.length; i++) {
      p.falling[i].position.y = 17 - ((t * 0.8 + i * 2.7) % 15.4);
      p.falling[i].rotation.z = Math.sin(t + i) * 0.1;
    }
  },
  firewall(p, dt, t) {
    for (let i = 0; i < p.fires.length; i++) {
      p.fires[i].scale.y = 1 + Math.sin(t * (3.1 + (i % 3)) + i * 1.3) * 0.13;
      p.fires[i].scale.x = i % 2 ? 1 : -1;
    }
  },
  bsod(p, dt, t) {
    for (let i = 0; i < p.shards.length; i++) {
      const a = i * 0.7 + t * 0.12;
      const s = p.shards[i];
      s.position.x = Math.cos(a) * (7.4 + (i % 4) * 0.6);
      s.position.y = 9.7 + Math.sin(a) * (4.6 + (i % 3) * 0.6);
      s.rotation.x = a * 2.1;
      s.rotation.y = a * 1.7;
    }
    p.hole.material.opacity = 0.22 + Math.sin(t * 1.4) * 0.06;
  },
  recycle(p, dt, t) {
    for (let i = 0; i < p.falling.length; i++) {
      p.falling[i].position.y = 15 - ((t * 1.1 + i * 3.3) % 14.6);
      p.falling[i].rotation.x = t * 0.9 + i;
      p.falling[i].rotation.z = t * 0.7;
    }
  },
  lava_core(p, dt, t) {
    if (p.flow) p.flow.offset.y = (t * 0.35) % 1;
    const beat = 0.5 + 0.5 * Math.sin(t * 2.2);
    p.glow.material.opacity = 0.3 + beat * 0.24;
    p.core.scale.x = p.core.scale.y = 0.94 + beat * 0.1;
    for (let i = 0; i < p.embers.length; i++) {
      p.embers[i].position.y = 1 + ((t * (0.9 + (i % 3) * 0.5) + i * 2.3) % 13);
      p.embers[i].position.x = -26 + i * 6.5 + Math.sin(t * 1.3 + i) * 0.5;
    }
  },
  terminal(p, dt, t) {
    const now = Math.floor(t * 1.6) % 2;
    for (let i = 0; i < p.lamps[0].length; i++) {
      p.lamps[0][i].visible = now === i % 2;
      p.lamps[1][i].visible = now !== i % 2;
    }
    for (let i = 0; i < p.reels.length; i++) p.reels[i].rotation.z = -t * (i % 2 ? 1.2 : 0.9);
    p.cursor.visible = t % 1 < 0.55;
  },
  virabot(p, dt, t) {
    p.eye.rotation.y = Math.sin(t * 0.6) * 0.42;
    p.eye.rotation.x = Math.sin(t * 0.43) * 0.12 + 0.16;
    p.mother.position.y = 10 + Math.sin(t * 0.8) * 0.16;
    for (let i = 0; i < 8; i++) p.legs[i].rotation.z = Math.sin(t * 1.6 + i) * 0.07;
  }
};
