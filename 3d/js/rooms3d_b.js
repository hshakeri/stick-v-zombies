// The scenery of stages 11 to 17 in 3D. See rooms3d_a.js.
import * as THREE from '../lib/three.module.min.js';
import { ball, box, group, lit, matte, put, rod, tube } from './rig_kit3d.js?v=1.0';
import { INK, at, chance, disc, line, rect, word } from './pen.js?v=1.1';
import { PX, TAU, arch, archway, carve, cord, cutout, fuse, halo, plate, rounded, upright } from './place_kit3d.js?v=1.1';
import { comic } from './room_props_a.js?v=1.0';
import {
  GIFTS, drawBackdrop, drawBalloon, drawBookcase, drawCloudCabinet, drawLoopBanner, drawPuppetCross, drawTabHouse
} from './room_props_b.js?v=1.1';
import { CABINETS, TABS } from './rooms_b.js?v=1.2';

const NEAR = -11.7;
const flat = (mat) => { mat.flatShading = true; return mat; };
/** A present with a ribbon and a bow. */
function gift(parent, paper, ribbon, w, h, x, y, z) {
  box(parent, paper, w, h, w * 0.9, x, y + h / 2, z);
  box(parent, paper, w * 1.1, h * 0.24, w, x, y + h * 0.98, z);
  box(parent, ribbon, w * 0.18, h * 1.12, w * 1.02, x, y + h * 0.56, z);
  for (const d of [-1, 1]) ball(parent, ribbon, w * 0.2, x + d * w * 0.22, y + h * 1.28, z).scale.set(1.2, 0.72, 0.5);
}

export const BUILD_B = {
  command_realm(root) {
    const gold = matte(0xe0a52e, 0.4, 0.3);
    const bright = matte(0xffd76a, 0.45, 0.2);
    const red = matte(0xc2364a, 0.85);
    const wine = matte(0xa02a40, 0.9);
    const stone = matte(0xf0d9b0, 0.8);
    const still = group(root);
    for (const q of [-1080, -620, 620, 1080]) {
      const x = q * PX;
      tube(still, stone, 0.82, 0.92, 16.6, x, 8.3, -12.2);
      for (let i = 0; i < 6; i++) tube(still, stone, 0.12, 0.12, 15.4, x + Math.cos(i * 0.6 + 0.08) * 0.88, 8.3, -12.2 + Math.sin(i * 0.6 + 0.08) * 0.88);
      for (const y of [0.4, 16.6]) box(still, gold, 2.6, 0.8, 1.8, x, y, -12.1);
    }
    // Curtains in folds
    for (const d of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const top = d * (5.6 + i * 0.86);
        const waist = d * (7 + i * 0.27);
        rod(still, i % 2 ? red : wine, 0.42, top, 17.6, -12.6, waist, 6.9, -12.5, 0.24);
        rod(still, i % 2 ? red : wine, 0.24, waist, 6.9, -12.5, d * (6.5 + i * 0.5), 0, -12.4, 0.4);
      }
      put(still, new THREE.TorusGeometry(0.98, 0.17, 8, 20), bright, d * 7.7, 6.9, -12.4).rotation.x = Math.PI / 2;
    }
    // The throne
    box(still, gold, 10, 0.75, 1.5, 0, 0.38, NEAR);
    box(still, bright, 8.2, 0.7, 1.3, 0, 1.1, NEAR - 0.1);
    carve(still, gold, rounded(148, 206, 14), 0.6, 0, 4.5, -12.6);
    carve(still, red, rounded(112, 122, 10), 0.24, 0, 5.1, -12.02);
    box(still, red, 5, 1.8, 1.6, 0, 2.3, -12);
    for (const d of [-1, 1]) {
      box(still, bright, 0.86, 2.7, 1.7, d * 2.5, 2.7, -11.95);
      ball(still, bright, 0.52, d * 2.2, 7.8, -12.3);
    }
    const crown = carve(still, bright, [[-52, 0], [-60, 60], [-26, 30], [0, 76], [26, 30], [60, 60], [52, 0]], 0.5, 0, 7.4, -12.5);
    crown.name = 'crown';
    [[-0.85, 0x5fc4ff], [0, 0xff6b8a], [0.85, 0x7ed957]].forEach(([x, color]) => ball(still, matte(color, 0.3), 0.21, x, 7.85, -11.95));
    for (const [x, y] of [[-0.85, 6.1], [0.85, 6.1], [0, 5.1], [-0.85, 4.1], [0.85, 4.1]]) ball(still, bright, 0.15, x, y, -11.76);
    fuse(still);
    // The hand that will not let go
    const cross = group(root, 0, 15.6, -12.1);
    cutout(cross, 270, 160, (c) => at(c, 135, 96, () => drawPuppetCross(c, 0)), 0, 0.4, 0.2, 1.6);
    const string = lit(0xfff3d6);
    for (const q of [-110, -40, 40, 110]) rod(cross, string, 0.035, q * PX, -0.4, 0, q * PX * 0.55, -7.6, 0);
    const banners = [[-515, '↻'], [-925, '▶'], [515, '↻'], [925, '▶']].map(([x, sign]) => {
      const b = group(root, x * PX, 11.6, -12.2);
      cutout(b, 76, 126, (c) => at(c, 38, 4, () => drawLoopBanner(c, sign)), 0, -1.8, 0, 1.6);
      return b;
    });
    return { cross, banners };
  },

  browser_glitch(root) {
    const houses = TABS.map(([x, w, h, wall, dark, sign, on], i) => {
      const g = group(root, x * PX, 0, -12.7 + (i % 2) * 0.5);
      box(g, matte(wall, 0.85), w * PX - 0.3, h * PX - 0.6, 1.3, 0, h * PX / 2 - 0.3, -0.75);
      upright(g, w + 52, h, (c) => drawTabHouse(c, w, h, wall, dark, sign, on), 0, 0, 1.4);
      if (on) halo(g, '#ffd98a', 5, 0, 1.4, 0.2, 0.18);
      return g;
    });
    const post = matte(0x6f5fae, 0.6);
    const lamps = group(root);
    for (const x of [-420, 385, -1090, 1090]) {
      tube(lamps, post, 0.14, 0.2, 5.8, x * PX, 2.9, NEAR);
      tube(lamps, post, 0.5, 0.6, 0.35, x * PX, 0.18, NEAR);
      ball(lamps, lit(0xfff6cf), 0.62, x * PX, 6.2, NEAR);
      halo(root, '#ffd98a', 5, x * PX, 6.2, NEAR - 0.1, 0.28);
    }
    // Pixels that fell out of the sky
    const bits = [];
    const colours = [lit(0x49e0f0), lit(0xff5aa8), lit(0xffe27a)];
    for (let i = 0; i < 9; i++) bits.push(box(root, colours[i % 3], 0.24, 0.24, 0.24, -25 + i * 6.2, 9, -11.6));
    return { houses, bits };
  },

  cloud_cache(root) {
    const white = matte(0xffffff, 0.95);
    const lilac = matte(0xdfe6ff, 0.95);
    const metal = matte(0xc3d0f7, 0.6);
    const edge = matte(0x5a67a8, 0.6);
    const still = group(root);
    const puff = (mat, x, y, z, s) => { for (const [dx, dy, r] of [[-1.5, 0, 1], [-0.4, 0.55, 1.3], [0.9, 0.35, 1.15], [1.9, -0.05, 0.85]]) ball(still, mat, r * s, x + dx * s, y + dy * s, z); };
    for (const [q, rows, out, real] of CABINETS) {
      const x = q * PX;
      const h = rows * 62 * PX;
      box(still, metal, 4.4, h, 1.5, x, h / 2, -12.6);
      puff(white, x, h + 0.3, -12.3, 1.35);
      upright(root, 170, rows * 62 + 20, (c) => drawCloudCabinet(c, rows, -1, false), x, -11.8, 1.5);
      const y = h - (out + 0.56) * 62 * PX;
      box(still, metal, 4.1, 1.3, 1, x, y, -11.35);
      box(still, edge, 0.9, 0.2, 0.1, x, y - 0.3, -10.86);
      [0xffd0dc, 0xd3ecff, 0xfff0b0].forEach((color, k) => box(still, matte(color), 0.9, 0.9, 0.06, x - 0.95 + k * 0.95, y + 0.85, -11.4 + k * 0.1));
      if (real) put(still, new THREE.CylinderGeometry(3.1, 3.1, 0.02, 30), matte(0x9aa6dd), x + 0.6, 0.02, -12).scale.z = 0.4;
    }
    for (let i = 0; i < 9; i++) if (i !== 4) puff(i % 2 ? white : lilac, -28 + i * 7, 0.05, -12.9 - (i % 2) * 0.4, 1.25 + chance(i, 3) * 0.5);
    // The ladder everybody forgets
    const wood = matte(0xb07a45, 0.8);
    for (const d of [-1, 1]) rod(still, wood, 0.15, d * 1.2, 0, NEAR, d * 0.9, 14, -12.6);
    for (let i = 0; i < 12; i++) rod(still, wood, 0.12, -1.15 + i * 0.02, 0.9 + i * 1.08, NEAR - i * 0.07, 1.15 - i * 0.02, 0.9 + i * 1.08, NEAR - i * 0.07);
    puff(white, 0, 13.6, -12.8, 1.9);
    fuse(still);
    cutout(root, 132, 42, (c) => {
      rect(c, 4, 4, 124, 34, '#5a67a8', 3, INK, 6);
      word(c, 'BACKUPS', 66, 22, comic(15), '#fff6dc');
    }, 0, 12.9, -10.9, 2);
    const balloons = [[-690, 10.2, 0xff9db4, '#ff9db4'], [215, 11.4, 0x7fb8f5, '#7fb8f5'], [700, 10.6, 0xffc766, '#ffc766']].map(([x, y, color, hex]) => {
      const g = group(root, x * PX, y, -12);
      const skin = ball(g, matte(color, 0.7), 1.65, 0, 0.6, 0);
      skin.scale.y = 1.15;
      cutout(g, 116, 190, (c) => at(c, 58, 86, () => drawBalloon(c, hex)), 0, -0.3, 1.5, 1.6);
      return g;
    });
    return { balloons };
  },

  root_gateway(root) {
    const stone = flat(matte(0xa9a390, 0.95));
    const door = matte(0x2f4a3a, 0.8);
    const band = matte(0x7a8f6a, 0.6, 0.1);
    const bark = matte(0xb98455, 0.95);
    const pale = matte(0xc99563, 0.95);
    const still = group(root);
    carve(still, stone, archway(352, 372, 272, 332), 1.5, 0, 0, -12.9);
    carve(still, door, arch(276, 334), 0.3, 0, 0, -12.9);
    for (const y of [1.8, 7.35]) box(still, band, 7.9, 0.34, 0.2, 0, y, -12.5);
    box(still, matte(0x1a1c2e), 0.1, 9.4, 0.06, 0, 4.7, -12.56);
    for (let i = 0; i < 7; i++) box(still, stone, 1.2 + chance(i, 3), 0.9 + chance(i, 5) * 0.7, 1, (i < 4 ? -9 - i * 5 : 8 + (i - 4) * 6.5), 0.4, -12.6).rotation.z = chance(i, 7) * 0.4;
    // Roots around it and across the wall
    cord(still, bark, 0.4, [[-7.6, 0, NEAR], [-6.4, 5, -11.8], [-4.6, 8.4, -11.6], [-0.6, 11.4, -11.7], [3.4, 11, -11.6], [6, 7.6, -11.7], [6.5, 0, NEAR]], 44);
    cord(still, pale, 0.3, [[-5.8, 0, -11.4], [-6, 2.4, -11.5], [-4.6, 4, -11.9]]);
    cord(still, pale, 0.32, [[8.6, 0, -11.5], [7.9, 3.4, -11.6], [5.2, 4.8, -12]]);
    for (const d of [-1, 1]) {
      cord(still, bark, 0.44, [[d * 34, 19, -13], [d * 27, 11.4, -12.8], [d * 17, 9.6, -12.7], [d * 9, 11.4, -12.8], [d * 6.4, 21, -13]], 40);
      cord(still, pale, 0.34, [[d * 27, 11.4, -12.8], [d * 28, 6, -12.3], [d * 26, 0, -12]]);
      cord(still, pale, 0.2, [[d * 14, 20, -12.4], [d * 11.6, 14.6, -12.2], [d * 12.4, 10.4, -11.9]]);
    }
    // Mushrooms
    const stem = matte(0xfff3dc, 0.9);
    const spot = matte(0xfff6dc, 0.8);
    const caps = [0xff8a6a, 0xffc766, 0x7fe0d0].map((color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.28, roughness: 0.7 }));
    [[-660, 1, 0], [-606, 0.62, 1], [590, 0.8, 2], [652, 1.12, 0], [-1040, 0.9, 2], [1030, 0.8, 1]].forEach(([q, s, k]) => {
      const x = q * PX;
      tube(still, stem, 0.26 * s, 0.36 * s, 1.7 * s, x, 0.85 * s, NEAR - 0.75);
      put(still, new THREE.SphereGeometry(1.3 * s, 20, 10, 0, TAU, 0, Math.PI / 2), caps[k], x, 1.5 * s, NEAR - 0.75).scale.y = 0.95;
      for (const [dx, dy, r] of [[-0.5, 0.75, 0.2], [0.35, 0.95, 0.22], [0.75, 0.4, 0.14]]) ball(still, spot, r * s, x + dx * s, (1.5 + dy) * s, NEAR - 0.75 + 0.92 * s);
      halo(root, ['#ff8a6a', '#ffc766', '#7fe0d0'][k], 5.4 * s, x, 1.6 * s, NEAR - 1.6, 0.35);
    });
    const blade = matte(0x7fbf57, 0.9);
    for (let i = 0; i < 40; i++) put(still, new THREE.ConeGeometry(0.1, 0.7 + chance(i, 2) * 0.6, 5), blade, -29 + i * 1.5 + chance(i, 4) * 0.8, 0.35, -11.3 - chance(i, 6) * 0.5).rotation.z = (chance(i, 8) - 0.5) * 0.6;
    fuse(still);
    const plateOfRoot = plate(root, matte(0x16281f, 0.8), 1.95, 0.2, -12.45);
    plateOfRoot.position.y = 5;
    const sign = cutout(root, 110, 110, (c) => word(c, '#', 55, 58, comic(86), '#a6ff8c'), 0, 5, -12.3, 1.6, true);
    const light = halo(root, '#7dff6a', 15, 0, 5, -12.42, 0.4);
    const lanterns = [-1, 1].map((d) => {
      const g = group(root, d * 12.4, 10.4, NEAR);
      box(g, matte(0x1a1c2e), 0.06, 1, 0.06, 0, -0.5, 0);
      box(g, lit(0xfff0a8), 0.85, 1.3, 0.85, 0, -1.65, 0);
      for (const y of [-0.98, -2.34]) box(g, matte(0x8a5a34), 1.1, 0.24, 1.1, 0, y, 0);
      halo(g, '#ffe27a', 6.4, 0, -1.6, -0.6, 0.5);
      return g;
    });
    return { sign, light, lanterns };
  },

  film_set(root) {
    const wood = matte(0xa8733f, 0.85);
    const black = matte(0x2f3b4e, 0.55, 0.15);
    const grey = matte(0x55627a, 0.5, 0.2);
    const pale = matte(0x8a94a8, 0.5, 0.2);
    const still = group(root);
    // A paper world on a wooden stand
    for (const d of [-1, 1]) {
      rod(still, wood, 0.17, d * 9.4, 0, -12.2, d * 7.6, 3.5, -12.7);
      rod(still, wood, 0.17, d * 6.8, 0, -12, d * 6.8, 3.5, -12.7);
    }
    box(still, wood, 19.8, 0.4, 0.4, 0, 3.6, -12.9);
    cutout(root, 676, 406, (c) => at(c, 338, 488, () => drawBackdrop(c, false)), 0, 9.2, -12.55, 1.2);
    // The camera
    const cam = -760 * PX;
    for (const [dx, dz] of [[-1.6, 0.3], [1.6, 0.3], [0, -0.9]]) rod(still, pale, 0.13, cam + dx, 0, -11.9 + dz, cam, 3.9, -11.9);
    box(still, black, 3.5, 2, 1.5, cam, 4.8, -11.9);
    box(still, grey, 1, 1.15, 1, cam + 2.2, 4.75, -11.9);
    box(still, black, 0.36, 1.6, 1.4, cam + 2.8, 4.75, -11.9);
    // A chair for the director
    const seat = matte(0xd9433e, 0.9);
    const cx = 760 * PX;
    for (const z of [-11.4, -12.6]) for (const d of [-1, 1]) rod(still, wood, 0.13, cx + d * 1.4, 0, z, cx - d * 1.3, 2.4, z);
    box(still, seat, 3.2, 0.36, 1.5, cx, 2.5, -12);
    for (const d of [-1, 1]) box(still, wood, 0.24, 2.9, 0.24, cx + d * 1.5, 3.8, -12.5);
    box(still, seat, 3.4, 1.3, 0.2, cx, 4.6, -12.45);
    cutout(root, 108, 34, (c) => word(c, 'KABOOM', 54, 19, comic(19), '#fff6dc'), cx, 4.6, -12.32, 2);
    box(still, black, 2.85, 1.95, 0.3, -440 * PX, 1.05, NEAR);
    fuse(still);
    cutout(root, 90, 60, (c) => {
      word(c, 'TAKE 99', 45, 18, comic(15), '#fff6dc');
      line(c, [11, 40, 79, 40], '#8f98c4', 4);
    }, -440 * PX, 1.1, NEAR + 0.17, 2);
    const arm = group(root, -440 * PX - 1.42, 2.15, NEAR);
    cutout(arm, 104, 26, (c) => {
      rect(c, 3, 3, 98, 20, '#fdfdff', 3.6, INK, 3);
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        for (const [x, y] of [[9, 3], [21, 3], [13, 22], [1, 22]]) c.lineTo(x + i * 24 + 2, y);
        c.closePath();
        c.fillStyle = INK;
        c.fill();
      }
    }, 1.42, 0.3, 0.02, 2);
    const reels = [-1, 0.75].map((dx) => {
      const g = group(root, cam + dx, 6.6, -11.9);
      plate(g, grey, 0.85, 0.4, 0);
      for (let i = 0; i < 3; i++) plate(g, black, 0.19, 0.46, 0).position.set(Math.cos((i / 3) * TAU) * 0.44, Math.sin((i / 3) * TAU) * 0.44, 0);
      fuse(g);
      return g;
    });
    const lamp = ball(root, lit(0xff5a5f), 0.17, cam - 1.35, 5.4, -11.1);
    // Lights on the rail
    [[-560, 0.34, 0xfff2b0], [560, -0.34, 0xfff2b0], [-980, 0.18, 0xffc9a0], [980, -0.18, 0xffc9a0]].forEach(([q, turn, color]) => {
      const g = group(root, q * PX, 14.6, -11.8);
      g.rotation.z = turn;
      box(g, black, 1.9, 1.5, 1.5, 0, 0, 0);
      box(g, lit(color), 2.1, 0.36, 1.6, 0, -0.9, 0);
      for (const d of [-1, 1]) box(g, grey, 0.14, 1.1, 1.5, d * 1.35, -1.35, 0).rotation.z = d * 0.6;
      const beam = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      put(g, new THREE.CylinderGeometry(0.9, 4.2, 13.4, 20, 1, true), beam, 0, -7.7, 0);
    });
    return { reels, arm, lamp };
  },

  cat_archive(root) {
    const wood = matte(0x8a5a34, 0.85);
    const light = matte(0xa8733f, 0.85);
    const still = group(root);
    // The window at night
    const y0 = 8.1;
    cutout(root, 372, 264, (c) => {
      rect(c, 0, 0, 372, 264, '#2f4a86');
      disc(c, 290, 68, 40, '#fff3c4');
      for (let i = 0; i < 18; i++) disc(c, chance(i, 2) * 372, chance(i, 7) * 150, 2.2, '#fff6dc');
      disc(c, 146, 330, 260, '#1f3566', 0, INK, 110);
    }, 0, y0, -13.4, 1.2, true);
    for (const d of [-1, 1]) box(still, wood, 0.7, 8.7, 0.8, d * 5.7, y0, -12.5);
    for (const y of [-4.1, 4.1]) box(still, wood, 12, 0.7, 0.8, 0, y0 + y, -12.5);
    box(still, wood, 0.3, 8, 0.3, 0, y0, -12.3);
    box(still, wood, 11, 0.3, 0.3, 0, y0 + 0.6, -12.3);
    box(still, light, 13.4, 0.5, 1.6, 0, y0 - 4.6, -12.1);
    // Who watches from it
    const cat = group(root, -2.6, y0 - 0.5, -12.95);
    const fur = matte(0xef8a3a, 0.9);
    const stripe = matte(0xc2602a, 0.9);
    ball(cat, fur, 1.9, 0, 0, -0.1).scale.set(1.08, 0.94, 0.3);
    box(cat, fur, 3.3, 3.2, 0.5, 0, -2.2, -0.2);
    for (const d of [-1, 1]) put(cat, new THREE.ConeGeometry(0.72, 1.7, 4), fur, d * 1.25, 1.95, -0.1).scale.z = 0.4;
    for (const d of [-1, 0, 1]) box(cat, stripe, 0.2, 0.62, 0.1, d * 0.52, 1.35, 0.4);
    put(cat, new THREE.ConeGeometry(0.2, 0.26, 3), matte(0xff9db4), 0, -0.72, 0.5).rotation.x = Math.PI;
    for (const d of [-1, 1]) for (const q of [-0.2, 0.2]) rod(cat, matte(0x1a1c2e), 0.03, d * 0.7, -0.8 + q * 0.3, 0.5, d * 2.3, -0.8 + q * 2, 0.55);
    fuse(cat);
    const eyes = group(cat, 0, 0.18, 0.46);
    const pupils = group(eyes, 0, 0, 0.12);
    for (const d of [-1, 1]) {
      ball(eyes, lit(0xfff3a8), 0.5, d * 0.82, 0, 0).scale.z = 0.2;
      ball(pupils, lit(0x1a1c2e), 0.32, d * 0.82, 0, 0).scale.set(0.36, 1.1, 0.2);
    }
    // Posts to scratch, with a fish each
    const rope = matte(0xe6d0a4, 0.95);
    const wound = matte(0xc2a470, 0.95);
    const plush = matte(0xd9766a, 0.95);
    const fishes = [];
    for (const [q, h] of [[-640, 8.6], [660, 10.2]]) {
      const x = q * PX;
      box(still, light, 4.6, 0.5, 1.7, x, 0.25, -11.9);
      tube(still, rope, 0.62, 0.62, h, x, h / 2, -11.9);
      for (let y = 0.8; y < h; y += 0.62) put(still, new THREE.TorusGeometry(0.62, 0.075, 6, 18), wound, x, y, -11.9).rotation.x = Math.PI / 2;
      box(still, plush, 5.2, 0.6, 1.8, x, h + 0.2, -11.9);
      const fish = group(root, x + 1.9, h, -11.4);
      box(fish, matte(0x1a1c2e), 0.05, 1.6, 0.05, 0, -0.8, 0);
      ball(fish, matte(0x8fd3f5), 0.5, 0, -2, 0).scale.set(1.15, 0.9, 0.5);
      put(fish, new THREE.ConeGeometry(0.36, 0.6, 4), matte(0x8fd3f5), 0.78, -2, 0).rotation.z = Math.PI / 2;
      ball(fish, matte(0x1a1c2e), 0.08, -0.25, -1.9, 0.24);
      fuse(fish);
      fishes.push(fish);
    }
    box(still, wood, 6.1, 11.8, 1.3, -960 * PX, 5.9, -12.7);
    upright(root, 208, 400, (c) => drawBookcase(c), -960 * PX, -12, 1.3);
    // A bowl on a table
    const bx = 1000 * PX;
    box(still, light, 5, 0.4, 1.7, bx, 3.05, -11.9);
    for (const d of [-1, 1]) for (const z of [-11.3, -12.5]) box(still, light, 0.32, 2.9, 0.32, bx + d * 2.1, 1.45, z);
    const wool = [[-300, 1.15, 0xe0607a, 0xb53f5a], [290, 0.92, 0x5fb0a0, 0x3f8577], [-820, 0.8, 0xf2bd3e, 0xc08a1e], [430, 0.7, 0x8a7fd6, 0x655ab0]].map(([q, r, color, dark]) => {
      const g = group(root, q * PX, r, NEAR - 0.3);
      ball(g, matte(color, 0.95), r, 0, 0, 0);
      const thread = matte(dark, 0.95);
      for (let i = 0; i < 4; i++) {
        const loop = put(g, new THREE.TorusGeometry(r * 0.99, r * 0.045, 6, 26), thread);
        loop.rotation.set(i * 0.8, i * 0.6, 0);
      }
      fuse(g);
      return g;
    });
    fuse(still);
    const glass = new THREE.MeshStandardMaterial({ color: 0xdff3fc, transparent: true, opacity: 0.3, roughness: 0.1, depthWrite: false });
    const water = new THREE.MeshStandardMaterial({ color: 0x6fc0e8, transparent: true, opacity: 0.62, roughness: 0.3 });
    put(root, new THREE.SphereGeometry(1.45, 20, 12, 0, TAU, Math.PI * 0.45, Math.PI * 0.5), water, bx, 4.55, -12.2);
    ball(root, glass, 1.6, bx, 4.6, -12.2);
    const gold = group(root, bx, 4.3, -11.7);
    ball(gold, matte(0xff8a3a), 0.32, 0, 0, 0).scale.z = 0.5;
    put(gold, new THREE.ConeGeometry(0.24, 0.42, 4), matte(0xff8a3a), -0.46, 0, 0).rotation.z = -Math.PI / 2;
    return { eyes, pupils, fishes, wool, gold, bx };
  },

  lucky_orb(root) {
    const yellow = matte(0xffd76a, 0.5, 0.1);
    const lilac = matte(0xc9a0ff, 0.6);
    const cream = matte(0xfff6dc, 0.8);
    const wood = matte(0xa8733f, 0.85);
    const papers = GIFTS.map((hex) => matte(hex, 0.8));
    const hy = 8.6;
    const R = 6;
    const still = group(root);
    for (const d of [-1, 1]) for (const z of [-11.9, -13.3]) rod(still, yellow, 0.26, d * 4.1, 0, z, d * 0.3, hy - 0.9, z + 0.1);
    // The wheel turns, its presents stay upright
    const wheel = group(root, 0, hy, -12.6);
    for (const z of [-0.5, 0.5]) put(wheel, new THREE.TorusGeometry(R, 0.16, 8, 44), yellow, 0, 0, z);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      rod(wheel, lilac, 0.07, 0, 0, 0, Math.cos(a) * R, Math.sin(a) * R, 0);
      ball(wheel, i % 2 ? cream : yellow, 0.22, Math.cos(a) * R, Math.sin(a) * R, 0.55);
    }
    fuse(wheel);
    const cars = [];
    for (let i = 0; i < 8; i++) {
      const car = group(root, 0, hy, -12.6);
      gift(car, papers[i % 4], cream, 1.5, 1.1, 0, -1.75, 0);
      tube(car, yellow, 0.06, 0.06, 0.7, 0, -0.35, 0);
      fuse(car);
      cars.push(car);
    }
    plate(root, matte(0xffd23e, 0.45, 0.1), 1.35, 1.7, -12.5).position.y = hy;
    cutout(root, 90, 90, (c) => word(c, '?', 45, 49, comic(62), '#7a3f1c'), 0, hy, -11.45, 1.8, true);
    halo(root, '#ffb45c', 19, 0, hy, -13.4, 0.3);
    // Two stalls
    [[-860, 0xff7a9c, '#ff7a9c', 'HOOK A STAR'], [860, 0x5fc4d6, '#5fc4d6', 'ONE EACH']].forEach(([q, color, hex, sign]) => {
      const x = q * PX;
      const cloth = matte(color, 0.85);
      box(still, wood, 7.7, 2.5, 1.5, x, 1.25, -12);
      box(still, matte(0x4a2a72), 7, 5.2, 0.3, x, 5, -13);
      for (const d of [-1, 1]) box(still, cream, 0.36, 5.6, 0.36, x + d * 3.6, 5.2, NEAR);
      for (let i = 0; i < 6; i++) box(still, i % 2 ? cream : cloth, 1.48, 0.24, 2.6, x - 3.7 + i * 1.48, 8.4, -12).rotation.x = 0.42;
      for (let i = 0; i < 4; i++) gift(still, papers[(i + 2) % 4], cream, 1.05, 0.8 + (i % 2) * 0.45, x - 2.3 + i * 1.55, 2.5, -12.1);
      cutout(root, 260, 44, (c) => {
        rect(c, 4, 4, 252, 36, hex, 4, INK, 6);
        word(c, sign, 130, 23, comic(20), '#2b2140');
      }, x, 9.5, NEAR, 1.6);
    });
    // Gumballs
    const red = matte(0xd9433e, 0.5);
    const gum = [0xff7a9c, 0xffc62e, 0x5fc4d6, 0x8fd673].map((color) => matte(color, 0.4));
    const glass = new THREE.MeshStandardMaterial({ color: 0xeef4ff, transparent: true, opacity: 0.28, roughness: 0.08, depthWrite: false });
    for (const q of [-430, 430]) {
      const x = q * PX;
      tube(still, red, 0.92, 1.15, 2.1, x, 1.05, NEAR - 0.9);
      box(still, yellow, 0.8, 0.7, 0.2, x, 1, NEAR - 0.9 + 1.05);
      for (let i = 0; i < 34; i++) {
        const a = chance(i, 3 + q) * TAU;
        const y = 2.65 + chance(i, 5) * 1.7;
        const l = Math.sqrt(chance(i, 8)) * Math.sqrt(Math.max(0, 2.2 - (y - 3.6) ** 2)) * 0.92;
        put(still, new THREE.IcosahedronGeometry(0.27, 1), gum[i % 4], x + Math.cos(a) * l, y, NEAR - 0.9 + Math.sin(a) * l);
      }
      ball(root, glass, 1.72, x, 3.6, NEAR - 0.9);
      tube(still, red, 0.7, 0.8, 0.5, x, 5.3, NEAR - 0.9);
    }
    [[-1060, 2.7, 2.3, 3], [-650, 2.3, 1.9, 2], [-590, 1.5, 1.3, 0], [620, 2.4, 2, 1], [690, 1.5, 1.3, 2], [1070, 2.7, 2.4, 0]].forEach(([q, w, h, k]) => gift(still, papers[k], cream, w, h, q * PX, 0, -12.2));
    fuse(still);
    return { wheel, cars, hy, R };
  }
};

export const STEP_B = {
  command_realm(p, dt, t) {
    p.cross.rotation.z = Math.sin(t * 1.1) * 0.06;
    for (let i = 0; i < p.banners.length; i++) p.banners[i].rotation.z = Math.sin(t * 0.9 + i * 1.7) * 0.05;
  },
  browser_glitch(p, dt, t) {
    for (let i = 0; i < p.houses.length; i++) {
      const h = p.houses[i];
      const home = (h.userData.x ??= h.position.x);
      h.position.x = Math.sin(t * 2 + i * 9) > 0.94 ? home + 0.28 : home;
    }
    for (let i = 0; i < p.bits.length; i++) {
      p.bits[i].position.y = 15 - ((Math.floor(t * 6) * 0.3 + i * 2.9) % 14.6);
      p.bits[i].visible = (Math.floor(t * 6) + i) % 5 !== 0;
    }
  },
  cloud_cache(p, dt, t) {
    for (let i = 0; i < p.balloons.length; i++) {
      const b = p.balloons[i];
      const home = (b.userData.y ??= b.position.y);
      b.position.y = home + Math.sin(t * 0.6 + i * 1.6) * 0.45;
      b.rotation.z = Math.sin(t * 0.5 + i) * 0.04;
    }
  },
  root_gateway(p, dt, t) {
    const beat = 0.75 + 0.25 * Math.sin(t * 1.8);
    p.light.material.opacity = beat * 0.46;
    p.sign.scale.x = p.sign.scale.y = 0.95 + beat * 0.07;
    for (let i = 0; i < 2; i++) p.lanterns[i].rotation.z = Math.sin(t * 0.9 + i * 2) * 0.07;
  },
  film_set(p, dt, t) {
    for (let i = 0; i < 2; i++) p.reels[i].rotation.z = -t * 1.6;
    p.arm.rotation.z = 0.12 + Math.max(0, Math.sin(t * 1.2)) * 0.34;
    p.lamp.visible = Math.sin(t * 4) > 0;
  },
  cat_archive(p, dt, t) {
    p.eyes.scale.y = Math.sin(t * 0.7) > 0.97 ? 0.12 : 1;
    p.pupils.position.x = Math.sin(t * 0.5) * 0.18;
    for (let i = 0; i < 2; i++) p.fishes[i].rotation.z = Math.sin(t * 1.4 + i) * 0.18;
    p.wool[1].rotation.z = Math.sin(t * 0.4) * 0.7;
    p.gold.position.x = p.bx + Math.sin(t * 0.8) * 0.7;
    p.gold.rotation.y = Math.cos(t * 0.8) > 0 ? 0 : Math.PI;
  },
  lucky_orb(p, dt, t) {
    const a = t * 0.16;
    p.wheel.rotation.z = a;
    for (let i = 0; i < 8; i++) {
      const q = a + (i / 8) * TAU;
      p.cars[i].position.x = Math.cos(q) * p.R;
      p.cars[i].position.y = p.hy + Math.sin(q) * p.R;
    }
  }
};
