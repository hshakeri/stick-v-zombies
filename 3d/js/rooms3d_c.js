// The scenery of stage 10 and of the last chapters (23, 24, 27 to 34) in 3D. See rooms3d_a.js.
import * as THREE from '../lib/three.module.min.js';
import { ball, box, group, lit, matte, paintedMat, put, rod, tube } from './rig_kit3d.js?v=1.0';
import { INK, at, chance, disc, line, poly, rect, word } from './pen.js?v=1.1';
import { PX, TAU, carve, cord, cutout, fuse, halo, plate, upright } from './place_kit3d.js?v=1.3';
import { comic, drawPottedPlant } from './room_props_a.js?v=1.1';
import { PIPES, drawCinemaScreen, drawMural, drawMusicNote, drawPoster, drawSign } from './room_props_c.js?v=1.0';
import { drawBillboard, drawBoard, drawCassette, drawHotelSign, drawJukeSign, drawKeyRack, drawLabPoster, drawOfficeWindow, drawRecord, drawStolenFrame, drawTrolley } from './room_props_d.js?v=1.0';
import { drawEye, drawHourglass, lidAt } from './our_apps.js?v=1.6';
import { DOORS } from './rooms_c.js?v=1.0';

const NEAR = -11.7;
const flat = (mat) => { mat.flatShading = true; return mat; };
const ink = () => matte(0x1a1c2e, 0.6);
const clear = (color, opacity) => new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.12, depthWrite: false });
/** A solid of revolution through [radius, height] pairs in drawing units. */
function lathe(parent, mat, points, x, y, z, steps = 22) {
  return put(parent, new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r * PX, h * PX)), steps), mat, x, y, z);
}
/** A crystal with six sides and a point. */
function crystal(parent, mat, r, h, x, z, tilt = 0) {
  const g = group(parent, x, 0, z);
  g.rotation.z = tilt;
  put(g, new THREE.CylinderGeometry(r, r * 1.06, h - r, 6), mat, 0, (h - r) / 2, 0);
  put(g, new THREE.ConeGeometry(r, r * 1.3, 6), mat, 0, h - r + r * 0.65, 0);
  g.updateMatrix();
  for (const m of [...g.children]) {
    m.updateMatrix();
    m.applyMatrix4(g.matrix);
    parent.add(m);
  }
  parent.remove(g);
}
/** A pencil that stands for a post: painted wood, its point down. */
function pencilPost(parent, color, x, y0, y1, z, r = 0.24) {
  tube(parent, matte(color, 0.6), r, r, y1 - y0 - 0.5, x, (y0 + y1) / 2 + 0.25, z);
  put(parent, new THREE.ConeGeometry(r, 0.6, 12), matte(0xffe6b8, 0.8), x, y0 + 0.25, z).rotation.x = Math.PI;
}

export const BUILD_C = {
  dark_core(root) {
    const cream = matte(0xf4ecd8, 0.95);
    const white = matte(0xfffaf0, 0.95);
    const grey = matte(0xd9ccb0, 0.95);
    const wood = matte(0xb07c46, 0.85);
    const still = group(root);
    // Two cliffs of stacked paper
    for (const [x, w, n] of [[-23.6, 15.6, 12], [23.6, 11.4, 7]]) for (let i = 0; i < n; i++) {
      box(still, [cream, white, cream, grey][i % 4], w, 0.92, 2.4, x + (chance(i, n) - 0.5) * 0.9, 0.48 + i * 0.97, -12.9).rotation.y = (chance(i, 4) - 0.5) * 0.04;
    }
    // The ink bottle on its side
    const by = 13.9;
    const glass = clear(0xd6e9fa, 0.55);
    put(root, new THREE.CylinderGeometry(1.95, 1.95, 5.2, 26), glass, -20, by, -12.6).rotation.z = Math.PI / 2;
    const inside = put(still, new THREE.CylinderGeometry(1.7, 1.7, 4.9, 26, 1, false, 0, Math.PI), matte(0x2f5fc4, 0.3), -20, by - 0.3, -12.6);
    inside.rotation.set(0, 0, Math.PI / 2);
    inside.rotation.order = 'ZYX';
    put(still, new THREE.CylinderGeometry(1, 1, 0.8, 20), matte(0xcfe3f7, 0.3), -17, by, -12.6).rotation.z = Math.PI / 2;
    put(still, new THREE.CylinderGeometry(1.25, 1.25, 0.6, 20), matte(0x3a3f5c, 0.5), -16.4, by, -12.6).rotation.z = Math.PI / 2;
    cutout(root, 104, 54, (c) => {
      rect(c, 3, 3, 98, 48, '#fff6dc', 3.4, INK, 5);
      word(c, 'BLUE', 52, 29, comic(25), '#2f5fc4');
    }, -20.4, by + 0.1, -10.62, 2);
    // ... and what runs out of it
    const ink1 = matte(0x3f74d8, 0.25);
    put(still, new THREE.TorusGeometry(1, 0.62, 10, 12, Math.PI / 2), ink1, -16.1, by - 1, -12.4);
    box(still, ink1, 1.9, by - 1, 0.5, -15.1, (by - 1) / 2, -12.4);
    const runs = [0, 1, 2, 3].map((i) => box(root, lit(i % 2 ? 0x8fb4f7 : 0x6b98ee), 0.16, 1.9, 0.08, -15.75 + i * 0.44, 5, -12.1));
    const foam = [0, 1, 2, 3, 4].map((i) => ball(root, matte(0xeaf1ff, 0.9), 0.62 + (i % 2) * 0.16, -16.5 + i * 0.72, 0.25, -12 + (i % 2) * 0.35));
    // A house on pencils
    const sx = 23.4;
    [[-1.9, 0xffc62e], [-0.6, 0xef6f6c], [0.7, 0x7ed957], [2, 0xffc62e]].forEach(([dx, color]) => pencilPost(still, color, sx + dx, 6.9, 9.4, -12.7));
    box(still, wood, 5.6, 0.5, 2.4, sx, 9.6, -12.6);
    box(still, matte(0xd99a5b, 0.85), 4.4, 3, 1.9, sx, 11.3, -12.8);
    put(still, new THREE.ConeGeometry(4, 2.1, 4), flat(matte(0xc8524a, 0.8)), sx, 13.8, -12.8).rotation.y = Math.PI / 4;
    box(still, lit(0xffe9a8), 1.3, 1.2, 0.1, sx - 1, 11.5, -11.82);
    box(still, matte(0x8a5a34), 1.1, 2.1, 0.12, sx + 1.1, 10.9, -11.82);
    for (const [w, h] of [[0.1, 1.2], [1.3, 0.1]]) box(still, ink(), w, h, 0.12, sx - 1, 11.5, -11.8);
    // Brushes that grow like reeds
    const ferrule = matte(0xb9c4d8, 0.4, 0.4);
    for (const q of [-300, 470]) for (let i = 0; i < 5; i++) {
      const h = 2.7 + chance(i, q + 900) * 2;
      const g = group(root, q * PX - 1.4 + i * 0.7, 0, -12.1 + (i % 2) * 0.3);
      g.rotation.z = (2 - i) * 0.06;
      tube(g, wood, 0.11, 0.14, h, 0, h / 2, 0);
      tube(g, ferrule, 0.17, 0.15, 0.5, 0, h + 0.1, 0);
      const tip = ball(g, matte([0xef6f6c, 0x4db4f0, 0xffc62e, 0x7ed957][i % 4], 0.8), 0.27, 0, h + 0.85, 0);
      tip.scale.y = 2.1;
      fuse(g);
    }
    fuse(still);
    upright(root, 176, 120, (c) => drawSign(c, 'NO SWIMMING', 'IT STAINS'), 250 * PX, -11.9, 1.8);
    const boat = group(root, 2.8, 2.5, -12.9);
    carve(boat, white, [[-58, 30], [58, 30], [36, -4], [-36, -4]], 0.5, 0, 0, 0);
    carve(boat, matte(0xe3e9f5, 0.9), [[-26, 30], [0, 74], [26, 30]], 0.3, 0, 0, 0.1);
    return { runs, foam, boat, by };
  },

  ice_caves(root) {
    const ice = flat(new THREE.MeshStandardMaterial({ color: 0x8fd8f7, emissive: 0x2f7fb0, emissiveIntensity: 0.22, roughness: 0.18 }));
    const pale = flat(new THREE.MeshStandardMaterial({ color: 0xd6f2fd, emissive: 0x6fbfe0, emissiveIntensity: 0.25, roughness: 0.15 }));
    const violet = flat(new THREE.MeshStandardMaterial({ color: 0xa78bfa, emissive: 0x6a4fd0, emissiveIntensity: 0.3, roughness: 0.2 }));
    const snow = matte(0xf8fcff, 0.95);
    const bench = matte(0x6fb0dc, 0.45);
    const still = group(root);
    // The organ
    for (const [x, w, h] of PIPES) crystal(still, ice, w * PX * 0.52, h * PX, x * PX, -12.7);
    for (const m of still.children) m.position.y += 1.7;
    crystal(still, pale, 1.15, 12.2, 0, -12.5);
    box(still, bench, 12.6, 1.9, 1.7, 0, 0.95, -11.9);
    box(still, snow, 13, 0.5, 2, 0, 1.95, -11.9);
    fuse(still);
    cutout(root, 250, 26, (c) => {
      rect(c, 2, 2, 246, 22, '#ffffff', 3);
      for (let i = 1; i < 15; i++) line(c, [2 + i * 16.4, 2, 2 + i * 16.4, 24], '#7fa9c8', 2);
    }, 0, 1.15, -11.02, 1.8);
    const note = cutout(root, 90, 90, (c) => at(c, 48, 62, () => drawMusicNote(c, '#ffc62e', 1.5)), 0, 6.6, -11.3, 1.8, true);
    const light = halo(root, '#ffe27a', 7, 0, 6.6, -11.4, 0.5);
    const notes = [-150, -64, 84, 168].map((x, i) => {
      const n = cutout(root, 60, 62, (c) => at(c, 32, 44, () => drawMusicNote(c, ['#ff9fd0', '#ffc62e', '#7cf0c4', '#a78bfa'][i])), x * PX, 11, -11.6, 1.8, true);
      n.userData.x = x * PX;
      return n;
    });
    const more = group(root);
    for (const [x, h, w] of [[-1060, 250, 70], [-980, 170, 52], [1050, 230, 66], [970, 150, 48], [-420, 120, 44], [-378, 78, 32], [400, 104, 40]]) crystal(more, violet, w * PX * 0.5, h * PX, x * PX, -12.3, (chance(h, 3) - 0.5) * 0.24);
    for (let i = 0; i < 15; i++) ball(more, snow, 2.2 + chance(i, 4) * 1.2, -29 + i * 4.15, -0.5, -12.7).scale.set(1.5, 0.52, 0.5);
    for (let i = 0; i < 24; i++) put(more, new THREE.ConeGeometry(0.5, 2 + chance(i, 8) * 3.4, 6), pale, -29 + i * 2.5, 18.6 - chance(i, 8) * 1.7, -12.6).rotation.x = Math.PI;
    // Two who did not see it coming
    const frozen = clear(0xbfe8fb, 0.5);
    [[-590, 0], [690, 1]].forEach(([q, k]) => {
      const x = q * PX;
      box(root, frozen, 3.7, 4.2, 1.6, x, 2.1, -12.1);
      box(more, snow, 4, 0.4, 1.9, x, 4.3, -12.1);
      if (k) {
        const gold = matte(0xff9d6b, 0.6);
        ball(more, gold, 1, x, 2.3, -12.1).scale.set(1.1, 0.72, 0.4);
        put(more, new THREE.ConeGeometry(0.7, 1, 4), gold, x + 1.4, 2.3, -12.1).rotation.z = Math.PI / 2;
        ball(more, ink(), 0.12, x - 0.55, 2.5, -11.7);
      } else {
        const green = matte(0x6fbf5a, 0.7);
        ball(more, green, 0.48, x, 3.2, -12.1);
        rod(more, green, 0.12, x, 2.8, -12.1, x, 1.5, -12.1);
        for (const d of [-1, 1]) rod(more, green, 0.12, x, 1.5, -12.1, x + d * 0.45, 0.5, -12.1);
        rod(more, green, 0.11, x, 2.5, -12.1, x + 0.85, 2, -12);
        rod(more, green, 0.11, x + 0.85, 2, -12, x + 0.95, 2.9, -12);
        rod(more, green, 0.11, x, 2.5, -12.1, x - 0.75, 1.9, -12.1);
      }
    });
    fuse(more);
    // The snowman nods along
    const sx = -770 * PX;
    const red = matte(0xd6405a, 0.6);
    const man = group(root, sx, 0, -12);
    ball(man, snow, 1.25, 0, 1, 0);
    ball(man, snow, 0.88, 0, 2.75, 0);
    fuse(man);
    const head = group(root, sx, 3.4, -12);
    ball(head, snow, 0.68, 0, 0.55, 0);
    put(head, new THREE.TorusGeometry(0.72, 0.1, 8, 20, Math.PI), red, 0, 0.6, 0);
    for (const d of [-1, 1]) tube(head, red, 0.26, 0.26, 0.24, d * 0.72, 0.52, 0).rotation.z = Math.PI / 2;
    put(head, new THREE.ConeGeometry(0.13, 0.62, 8), matte(0xff9d3b), 0.05, 0.5, 0.86).rotation.x = Math.PI / 2;
    for (const d of [-1, 1]) box(head, ink(), 0.22, 0.06, 0.06, d * 0.25, 0.72, 0.62);
    fuse(head);
    return { note, light, notes, head };
  },

  desert_pyramid(root) {
    const stone = matte(0xe0b878, 0.95);
    const dark = matte(0xc99a58, 0.95);
    const teal = matte(0x2f8f8a, 0.7);
    const gold = matte(0xd9a43a, 0.4, 0.35);
    const still = group(root);
    // Two cats of stone
    const eyes = [];
    for (const d of [-1, 1]) {
      const x = d * 770 * PX;
      box(still, dark, 4.8, 1, 2.2, x, 0.5, -12.1);
      const body = ball(still, stone, 1.6, x - d * 0.2, 2.5, -12.2);
      body.scale.set(0.98, 1.15, 0.72);
      tube(still, stone, 0.92, 1.35, 3, x, 4, -12.1);
      for (const k of [-1, 1]) tube(still, stone, 0.34, 0.4, 2.2, x + k * 0.55, 2, -11.4);
      ball(still, stone, 1.16, x, 6.3, -12).scale.set(1.08, 0.94, 0.92);
      for (const k of [-1, 1]) put(still, new THREE.ConeGeometry(0.46, 1.1, 4), stone, x + k * 0.68, 7.5, -12.1);
      for (const [y, mat] of [[4.7, teal], [4.45, gold], [4.2, teal]]) tube(still, mat, 1.06, 1.08, 0.2, x, y, -12.1);
      put(still, new THREE.ConeGeometry(0.16, 0.2, 3), matte(0x8f3b2e), x, 6.15, -10.95).rotation.x = Math.PI;
      for (const k of [-1, 1]) {
        const e = ball(root, new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc62e, emissiveIntensity: 0.2 }), 0.2, x + k * 0.45, 6.45, -11.02);
        e.scale.set(1.2, 0.8, 0.5);
        eyes.push(e);
      }
    }
    // What they guard: five pictures, one of them gone
    const murals = [-620, 620].map((q) => {
      box(still, dark, 17.6, 6.1, 0.4, q * PX, 12.3, -13.4);
      return [false, true].map((flip) => cutout(root, 584, 196, (c) => at(c, 292, 98, () => drawMural(c, flip)), q * PX, 12.3, -13.15, 1.3));
    });
    // Torches
    const flame = lit(0xff9a3a);
    const core = lit(0xffe27a);
    const flames = [-594, 594, -330, 330].map((q) => {
      const x = q * PX;
      rod(still, dark, 0.2, x, 5.6, -12.5, x, 7.2, -12);
      tube(still, gold, 0.7, 0.36, 0.7, x, 7.4, -12);
      const f = group(root, x, 7.7, -12);
      put(f, new THREE.ConeGeometry(0.52, 1.7, 9), flame, 0, 0.8, 0);
      put(f, new THREE.ConeGeometry(0.27, 1, 8), core, 0, 0.55, 0.3);
      halo(f, '#ffb04a', 7, 0, 0.7, -0.4, 0.42);
      return f;
    });
    // Jars
    const profile = [[0, 0], [20, 0], [36, 20], [40, 40], [32, 62], [18, 82], [24, 92], [22, 94]];
    for (const [q, color, s] of [[-656, 0xc8703f, 1], [-600, 0xe0a050, 0.76], [640, 0xc8703f, 1.05], [-1050, 0xe0a050, 1.1], [1060, 0xc8703f, 1]]) {
      lathe(still, matte(color, 0.85), profile, q * PX, 0, NEAR - 0.3).scale.setScalar(s);
      tube(still, teal, 1.19 * s, 1.17 * s, 0.34 * s, q * PX, 1.25 * s, NEAR - 0.3);
    }
    fuse(still);
    // Daylight, all the way down the shaft
    const beam = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    put(root, new THREE.CylinderGeometry(1.6, 5.6, 20, 24, 1, true), beam, 0, 10, -12.2, false);
    plate(root, matte(0xffb02e, 0.4, 0.3), 1.75, 0.5, -12.9).position.y = 14.6;
    const eye = cutout(root, 90, 60, (c) => drawEye(c, 45, 30, 82), 0, 14.6, -12.6, 2);
    for (const d of [-1, 1]) for (let k = 0; k < 4; k++) carve(root, k % 2 ? matte(0xf3dcae, 0.8) : teal, [[d * 54, 12 - k * 13], [d * (180 - k * 16), 46 - k * 20], [d * (206 - k * 30), 8 - k * 20], [d * 54, 0 - k * 13]], 0.24, 0, 14.6, -13 + k * 0.05);
    return { eyes, murals, flames, eye };
  },

  the_sift(root, arena) {
    const wood = matte(0xb98a68, 0.95);
    const pale = matte(0xc99a76, 0.95);
    const sand = matte(0xf2c79c, 1);
    const still = group(root);
    for (const [x, w, h] of [[-980, 420, 118], [-420, 380, 84], [190, 460, 84], [700, 420, 126], [1120, 300, 90]]) ball(still, sand, 1, x * PX, -0.3, -13.1).scale.set(w * PX * 0.5, h * PX * 1.05, 0.9);
    // The gate the sea built, and the bell in it
    for (const d of [-1, 1]) {
      cord(still, wood, 0.48, [[d * 4.2, 0, -12], [d * 3.9, 3.6, -12.1], [d * 4.3, 7, -12], [d * 4.05, 10.6, -12.1]], 20);
      for (const y of [2, 4.6, 7.4]) ball(still, pale, 0.3, d * 4.1 + 0.3 * d, y, -11.7);
    }
    cord(still, pale, 0.5, [[-6, 9.9, -12], [-3, 10.7, -12.1], [0, 11, -12.1], [3, 10.7, -12.1], [6, 9.9, -12]], 24);
    const metal = new THREE.MeshStandardMaterial({ color: 0x5fd6c4, emissive: 0x2dd4bf, emissiveIntensity: 0.12, roughness: 0.28, metalness: 0.35, side: THREE.DoubleSide });
    metal.name = 'siftBellMat';
    const bell = group(root, 0, 10.5, -12.1);
    bell.name = 'siftBell';
    lathe(bell, metal, [[0, -16], [22, -18], [46, -36], [58, -70], [62, -104], [72, -132], [88, -152], [84, -156]], 0, 0, 0, 28);
    tube(bell, wood, 0.3, 0.3, 0.7, 0, -0.2, 0);
    ball(bell, matte(0xffc62e, 0.35, 0.3), 0.62, 0, -5, 0);
    const rings = [0, 1, 2].map(() => {
      const m = put(root, new THREE.TorusGeometry(1, 0.03, 6, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }), 0, 7.2, -11.9, false);
      m.name = 'siftBellRing';
      return m;
    });
    // Shells like the horns of gramophones
    [[-600, 0xff9fb4, 0xffe0e6, 1, 1], [620, 0xa78bfa, 0xece4ff, -1, 1], [-330, 0xffc766, 0xfff3d4, -1, 0.62]].forEach(([q, color, light, d, s]) => {
      const g = group(still, q * PX, 0, -12.35);
      const skin = matte(color, 0.6);
      cord(g, skin, 0.62, [[-0.5 * d, 0.7, 0], [-1.7 * d, 1, 0], [-1.8 * d, 2.3, 0.1], [-0.7 * d, 2.7, 0.2], [-0.2 * d, 1.9, 0.3], [-0.8 * d, 1.5, 0.5]], 30);
      const horn = put(g, new THREE.CylinderGeometry(2, 0.55, 3.6, 20, 1, true), matte(color, 0.6), 1.5 * d, 2.1, 0.1);
      horn.material.side = THREE.DoubleSide;
      horn.rotation.z = d * -0.95;
      horn.scale.z = 0.62; // flat enough to stay out of the fight
      const lip = put(g, new THREE.CircleGeometry(1.95, 22), matte(light, 0.7), 2.9 * d, 3.1, 0.1);
      lip.rotation.set(0, d * 0.95, 0);
      lip.rotation.order = 'ZYX';
      lip.rotation.z = d * 0.6;
      lip.scale.x = 0.62;
      g.scale.setScalar(s);
      // take the group's own place and size along
      g.updateMatrix();
      for (const m of [...g.children]) {
        m.updateMatrix();
        m.applyMatrix4(g.matrix);
        still.add(m);
      }
      still.remove(g);
    });
    // A reel of tape the sea brought in
    const reel = group(root, -830 * PX, 2.1, -12.3);
    const tape = matte(0x6f4a3c, 0.8);
    const white = matte(0xe8eef7, 0.5);
    for (const z of [-0.42, 0.42]) put(reel, new THREE.TorusGeometry(3.1, 0.14, 8, 36), white, 0, 0, z);
    put(reel, new THREE.CylinderGeometry(2.7, 2.7, 0.7, 34), tape).rotation.x = Math.PI / 2;
    put(reel, new THREE.CylinderGeometry(1, 1, 0.95, 24), white).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) box(reel, matte(0x6f7f9c), 0.32, 0.6, 0.12, Math.sin((i * TAU) / 3) * 0.6, Math.cos((i * TAU) / 3) * 0.6, 0.5).rotation.z = -(i * TAU) / 3;
    fuse(reel);
    cord(still, tape, 0.09, [[-21.6, 1, -11.7], [-20, 1.9, -11.6], [-18.6, 0.5, -11.5], [-17, 1, -11.5], [-16, 0.08, -11.5]], 30);
    fuse(still);
    // Reeds with feathers
    const stem = matte(0x8a9c5a, 0.9);
    const reeds = [[-1040, 190, 0xff8fa8], [-980, 140, 0xffb89a], [-440, 170, 0xffb89a], [-395, 120, 0xff8fa8], [430, 180, 0xff8fa8], [820, 200, 0xffb89a], [880, 142, 0xff8fa8], [1050, 170, 0xffb89a]].map(([q, h, color]) => {
      const g = group(root, q * PX, 0, -12.2);
      tube(g, stem, 0.07, 0.11, h * PX, 0, h * PX / 2, 0);
      ball(g, matte(color, 0.95), 0.62, 0, h * PX + 1.1, 0).scale.set(0.8, 2.3, 0.42);
      return g;
    });
    // Notes that the tide carries: fewer and slower, or none on a tired machine
    arena.siftTideSpores = ['#ff8fa8', '#2f9a90', '#a78bfa', '#ffb02e', '#ff8fa8', '#2f9a90'].map((color, i) => {
      const mesh = cutout(root, 44, 52, (c) => at(c, 24, 42, () => drawMusicNote(c, color, 0.84)), 0, 0, 0, 1.8, true);
      mesh.name = 'siftTideSpore';
      mesh.castShadow = false;
      const s = { mesh, baseX: -23 + i * 9.2, baseY: 5.4 + ((i * 2.7) % 5.6), phase: i * 1.15 };
      mesh.position.set(s.baseX, s.baseY, -11.2);
      return s;
    });
    return { bell, metal, rings, reel, reeds, spores: arena.siftTideSpores };
  },

  video_studio(root) {
    const plum = matte(0x3a2f5c, 0.6);
    const cloth = matte(0xc8475f, 0.9);
    const arms = matte(0x8f2f48, 0.8);
    const still = group(root);
    // The screen, and who looks out of it
    const y = 9.2;
    box(still, plum, 24.6, 11.2, 0.7, 0, y, -13.2);
    cutout(root, 800, 344, (c) => drawCinemaScreen(c), 0, y, -12.8, 1.2, true);
    const bar = box(root, lit(0xff4a5f), 1, 0.3, 0.06, -11.2, y - 3.68, -12.74);
    const dot = put(root, new THREE.CircleGeometry(0.34, 18), lit(0xff4a5f), 0, y - 3.68, -12.68);
    const eye = group(root, 0, y + 0.7, -12.5);
    carve(eye, lit(0x1a1c2e), almond(3.55, 2.45), 0.04, 0, 0, -0.1);
    carve(eye, lit(0xfff6dc), almond(3.2, 2.1), 0.04, 0, 0, -0.04);
    const pupil = group(eye, 0, 0, 0.06);
    put(pupil, new THREE.CircleGeometry(1.45, 30), lit(0x1a1c2e));
    put(pupil, new THREE.CircleGeometry(1.25, 30), lit(0xff4a5f), 0, 0, 0.02);
    put(pupil, new THREE.CircleGeometry(0.6, 24), lit(0x1a1c2e), 0.12, 0, 0.04);
    put(pupil, new THREE.CircleGeometry(0.22, 16), lit(0xffffff), 0.42, 0.5, 0.06);
    // Ninety-nine empty seats
    const seat = (x, mat, side) => {
      box(still, mat, 1.95, 2.2, 0.5, x, 1.5, -12.1);
      box(still, mat, 1.95, 0.45, 1, x, 0.9, -11.6);
      for (const d of [-1, 1]) box(still, side, 0.34, 1.5, 1.05, x + d * 1.12, 0.75, -11.65);
    };
    for (let i = -10; i < 10; i++) if (Math.abs(i * 88 + 44) < 880) seat((i * 88 + 44) * PX, i === 2 ? matte(0xffb02e, 0.9) : cloth, arms);
    const fan = group(root, 220 * PX, 3.5, -12);
    cutout(fan, 76, 52, (c) => drawEye(c, 38, 26, 68), 0, 0, 0, 2);
    // Lamps in a ring
    for (const q of [-470, 470]) {
      const x = q * PX;
      for (const dx of [-1, 0, 1]) rod(still, plum, 0.1, x, 2.9, -12.3, x + dx, 0, -12.3 + (dx ? 0.5 : -0.3));
      rod(still, plum, 0.12, x, 2.9, -12.3, x, 5.4, -12.3);
      put(root, new THREE.TorusGeometry(1.5, 0.28, 10, 34), lit(0xfff8e0), x, 6.9, -12.3, false);
      box(still, plum, 0.7, 1.3, 0.24, x, 6.9, -12.3);
      halo(root, '#fff2cc', 8, x, 6.9, -12.5, 0.34);
    }
    // Popcorn, and two posters
    const px = 660 * PX;
    const stripes = paintedMat(128, 32, (c) => { for (let i = 0; i < 8; i++) rect(c, i * 16, 0, 16, 32, i % 2 ? '#ef5f6a' : '#ffffff'); });
    tube(still, stripes, 1.35, 1, 3.2, px, 1.6, -12.6);
    for (let i = 0; i < 12; i++) ball(still, matte(0xfff3c4, 0.95), 0.42, px + Math.cos(i * 2.4) * (i % 3) * 0.45, 3.4 + (i % 4) * 0.2, -12.6 + Math.sin(i * 2.4) * (i % 3) * 0.4);
    fuse(still);
    [[-690, '#4f9fe0', 1, ['A ZOMBIE', 'LEARNS TO TYPE']], [640, '#7ed957', 0, ['PAINT DRYING', 'PART 9']]].forEach(([q, color, k, lines]) => cutout(root, 164, 216, (c) => at(c, 82, 106, () => drawPoster(c, color, k, ...lines)), q * PX, 12.2, -13, 1.5));
    const live = cutout(root, 216, 58, (c) => {
      rect(c, 4, 4, 208, 50, '#ff4a5f', 4.6, INK, 9);
      word(c, '● LIVE (HELLO?)', 108, 30, comic(18), '#ffffff');
    }, 0, 16.6, -12.6, 1.6, true);
    return { eye, pupil, bar, dot, fan, live, y };
  },

  browser_cache(root) {
    const brass = matte(0xd9a43a, 0.4, 0.3);
    const trim = matte(0xe0c48a, 0.7);
    const wood = matte(0x9c6a42, 0.8);
    const still = group(root);
    const doors = DOORS.map(([q, color, dark, sign, gap, eyes], i) => {
      const x = q * PX;
      for (const d of [-1, 1]) box(still, trim, 0.42, 7.8, 0.7, x + d * 2.05, 3.9, -12.5);
      box(still, trim, 4.5, 0.42, 0.7, x, 7.75, -12.5);
      box(root, eyes ? matte(0x1a2238) : lit(0xfff0b8), 3.7, 7.5, 0.06, x, 3.78, -12.95);
      const leaf = group(root, x + 1.84, 0, -12.6);
      const skin = matte(color, 0.7);
      const deep = matte(dark, 0.8);
      box(leaf, skin, 3.68, 7.5, 0.24, -1.84, 3.78, 0);
      for (const [y, h] of [[2.1, 2.8], [5.5, 2.9]]) for (const z of [-0.13, 0.13]) box(leaf, deep, 2.5, h, 0.02, -1.84, y, z);
      for (const z of [-0.26, 0.26]) ball(leaf, brass, 0.2, -3.3, 3.5, z);
      fuse(leaf);
      const look = eyes ? group(root, x - 1.1, 4.5, -12.75) : null;
      if (look) for (const d of [-1, 1]) ball(look, lit(0xffe27a), 0.19, d * 0.27, 0, 0);
      cutout(root, 76, 38, (c) => {
        rect(c, 4, 4, 68, 30, '#fff6dc', 3.6, INK, 6);
        word(c, sign, 38, 20, comic(sign.length > 4 ? 12 : 17), INK);
      }, x, 8.6, -12.3, 2);
      if (!eyes) halo(root, '#ffe9a8', 7, x, 3.6, -12.3, 0.16);
      return { leaf, look, gap, phase: i * 1.7 };
    });
    for (const q of [-905, -680, -445, 445, 680, 905]) {
      put(still, new THREE.CylinderGeometry(0.42, 0.68, 1, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffd98a, emissiveIntensity: 0.7, side: THREE.DoubleSide }), q * PX, 7.4, -12.6);
      ball(still, brass, 0.22, q * PX, 6.5, -12.6);
      halo(root, '#ffe2a0', 5.4, q * PX, 7.3, -12.4, 0.34);
    }
    // The desk, and the sign that lets the draught in
    box(still, wood, 10.4, 3.1, 1.6, 0, 1.55, -12);
    box(still, matte(0xffe2a0, 0.6), 11.2, 0.45, 2, 0, 3.3, -12);
    for (let i = 0; i < 4; i++) box(still, matte(0x7a4e2e, 0.8), 2.1, 2, 0.08, -3.6 + i * 2.42, 1.5, -11.18);
    put(still, new THREE.SphereGeometry(0.5, 16, 8, 0, TAU, 0, Math.PI / 2), brass, 3.4, 3.5, -11.6);
    fuse(still);
    cutout(root, 100, 28, (c) => {
      rect(c, 2, 2, 96, 24, '#fffdf6', 3.4, INK, 3);
      word(c, 'BACK SOON', 50, 15, comic(12), INK);
    }, -2.4, 3.95, -11.5, 2);
    cutout(root, 200, 132, (c) => at(c, 100, 66, () => drawKeyRack(c)), 0, 6.6, -12.9, 1.8);
    const sign = cutout(root, 250, 262, (c) => at(c, 120, 118, () => drawHotelSign(c, 0.7, 1.3)), 0, 12.5, -12.7, 1.6, true);
    halo(root, '#fff0b8', 13, 0, 12.5, -12.9, 0.3);
    const glass = group(root, -700 * PX, 0, -11.9);
    upright(glass, 110, 150, (c) => drawHourglass(c, 0, 0, 0.9, 1.2, 0), 0, 0, 1.8);
    upright(root, 184, 196, (c) => drawTrolley(c), 690 * PX, -11.9, 1.7);
    return { doors, glass, sign };
  },

  music_player(root) {
    const still = group(root);
    // The arch of the jukebox
    [[640, 0xff8fb4], [590, 0xffd166], [540, 0x6fe0e8]].forEach(([q, color], i) => {
      const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.34, roughness: 0.3 });
      const r = q * PX;
      put(still, new THREE.TorusGeometry(r, 0.48, 10, 60, Math.PI), mat, 0, 3.9, -12.9 + i * 0.12);
      for (const d of [-1, 1]) tube(still, mat, 0.48, 0.48, 3.9, d * r, 1.95, -12.9 + i * 0.12);
    });
    // The record
    const record = group(root, 0, 11.8, -12.6);
    plate(record, matte(0x2c2b40, 0.3), 5.06, 0.3, 0);
    cutout(record, 352, 352, (c) => at(c, 176, 176, () => drawRecord(c, 172)), 0, 0, 0.17, 1.6);
    const arm = matte(0xfdfdff, 0.4);
    rod(still, arm, 0.2, 6.3, 16.4, -12.2, 6.2, 13.8, -12.1);
    rod(still, arm, 0.2, 6.2, 13.8, -12.1, 3.7, 11.9, -12);
    ball(still, matte(0xff8fb4, 0.5), 0.6, 6.3, 16.4, -12.2);
    box(still, matte(0xff8fb4, 0.5), 1, 0.6, 0.4, 3.5, 11.8, -12);
    // Crayons that jump with the music
    const colors = [0xff8fb4, 0xffc766, 0x8fd673, 0x5fc4d6, 0xa78bfa].map((hex) => matte(hex, 0.7));
    const bars = [];
    for (let i = 0; i < 22; i++) {
      const g = group(root, (-483 + i * 46) * PX, 0, -12.2);
      tube(g, colors[i % 5], 0.5, 0.5, 5, 0, -2.5, 0);
      put(g, new THREE.ConeGeometry(0.5, 0.9, 14), colors[i % 5], 0, 0.45, 0);
      bars.push(fuse(g)[0].parent);
    }
    // Speakers that hum along
    const skin = matte(0x8f63d6, 0.7);
    const side = matte(0x7a4fc0, 0.7);
    const dark = matte(0x3a2a5c, 0.5);
    const cones = [-760, 760].map((q) => {
      const x = q * PX;
      box(still, side, 4.3, 7.7, 1.5, x, 3.85, -12.5);
      box(still, skin, 3.8, 7.1, 0.1, x, 3.85, -11.72);
      for (const d of [-1, 1]) put(still, new THREE.ConeGeometry(0.5, 1, 4), side, x + d * 1.5, 8.1, -12.4);
      put(still, new THREE.TorusGeometry(1.35, 0.2, 8, 30), dark, x, 2.3, -11.6);
      cutout(root, 110, 76, (c) => {
        for (const d of [-1, 1]) {
          c.beginPath();
          c.moveTo(55 + d * 26 - 13, 34);
          c.quadraticCurveTo(55 + d * 26, 18, 55 + d * 26 + 13, 34);
          c.lineWidth = 5;
          c.strokeStyle = INK;
          c.stroke();
          disc(c, 55 + d * 42, 48, 9, '#ff8fb4');
        }
        disc(c, 55, 56, 10, '#3a2a5c', 3.4);
      }, x, 5.5, -11.6, 2);
      const cone = group(root, x, 2.3, -11.6);
      put(cone, new THREE.CylinderGeometry(1.2, 0.5, 0.3, 26), dark).rotation.x = Math.PI / 2;
      ball(cone, matte(0xffc62e, 0.4), 0.45, 0, 0, 0.1).scale.z = 0.5;
      return cone;
    });
    fuse(still);
    [[-950, '#ff8fb4'], [950, '#6fe0e8']].forEach(([q, color]) => upright(root, 152, 98, (c) => drawCassette(c, color), q * PX, -11.9, 1.8));
    halo(root, '#fff6dc', 16, 0, 11.8, -13, 0.3);
    cutout(root, 312, 66, (c) => at(c, 156, 33, () => drawJukeSign(c)), 0, 6.3, -12.5, 1.6, true);
    return { record, bars, cones };
  },

  slides(root) {
    const wood = matte(0xc98f55, 0.85);
    const grey = matte(0x8f9ab0, 0.5, 0.2);
    const still = group(root);
    // The board on its easel, one leg short
    const board = group(root, -330 * PX, 0, -12.3);
    box(board, matte(0xffffff, 0.7), 17.8, 8.8, 0.3, 0, 7.9, -0.2);
    cutout(board, 648, 336, (c) => at(c, 324, 428, () => drawBoard(c, 0, false)), 0, 7.68, 0, 1.4);
    for (const [d, foot] of [[-1, 0], [1, 0.7]]) rod(still, wood, 0.24, -330 * PX + d * 6.2, 3.6, -12.2, -330 * PX + d * 7.4, foot, -11.8);
    [[0.18, 0x4db4f0], [0.52, 0xef6f6c]].forEach(([y, color]) => box(still, matte(color, 0.8), 2.2, 0.32, 1.5, -330 * PX + 7.4, y, -11.9));
    // A chart one can eat
    const px = 500 * PX;
    tube(still, wood, 0.2, 0.2, 1.9, px, 0.95, -12);
    tube(still, wood, 1.1, 1.2, 0.2, px, 0.1, -12);
    box(still, matte(0xfffdf6, 0.5), 3.7, 0.3, 1.4, px, 1.85, -12);
    const pie = group(root, px, 4, -12.2);
    const slice = (from, size, crust, fill, out) => {
      const g = group(pie, Math.sin(from + size / 2) * out, Math.cos(from + size / 2) * out, 0);
      for (const [r, mat, depth] of [[2.1, crust, 0.5], [1.65, fill, 0.62]]) put(g, new THREE.CylinderGeometry(r, r, depth, 30, 1, false, from, size), mat).rotation.x = Math.PI / 2;
      fuse(g);
    };
    const crust = matte(0xe0a050, 0.9);
    slice(0.5, 2.6, crust, matte(0xe2574c, 0.6), 0);
    slice(3.1, 2.6, crust, matte(0xffd98a, 0.7), 0);
    slice(5.75, 0.95, crust, matte(0x8a5fc0, 0.6), 0.5);
    // The water cooler
    const wx = 760 * PX;
    box(still, matte(0xf4f6fb, 0.5), 2, 3.3, 1.6, wx, 1.65, -12.1);
    for (const [d, color] of [[-1, 0x4db4f0], [1, 0xef6f6c]]) box(still, matte(color), 0.3, 0.4, 0.3, wx + d * 0.4, 2.4, -11.2);
    box(still, grey, 1.3, 0.18, 0.5, wx, 1.6, -11.2);
    ball(root, clear(0x8fd3f5, 0.6), 1.15, wx, 4.7, -12.1).scale.y = 1.2;
    const bubbles = [0, 1, 2].map((i) => ball(root, lit(0xffffff, 0.8), 0.11 + i * 0.03, wx - 0.3 + i * 0.3, 4, -11.5));
    // Coffee, and the coffee before it
    const mugs = group(root, -740 * PX, 0, -12);
    [[0xef6f6c, 0], [0x4db4f0, 0.14], [0xffc62e, -0.1], [0x7ed957, 0.08]].forEach(([color, dx], i) => {
      const mat = matte(color, 0.4);
      tube(mugs, mat, 0.86, 0.8, 1.24, dx, 0.64 + i * 1.28, 0);
      put(mugs, new THREE.TorusGeometry(0.4, 0.12, 8, 16), mat, dx + 1, 0.66 + i * 1.28, 0);
    });
    tube(mugs, matte(0x6f4a2e), 0.7, 0.7, 0.05, 0.08, 5.12, 0);
    fuse(mugs);
    // Chairs
    for (const [q, color] of [[170, 0xef8a6b], [270, 0x5f8fb5], [640, 0x8fb56a]]) {
      const x = q * PX;
      const mat = matte(color, 0.9);
      for (const d of [-1, 1]) rod(still, grey, 0.09, x, 0.7, -11.9, x + d * 0.85, 0.18, -11.9);
      tube(still, grey, 0.1, 0.1, 1, x, 1.2, -11.9);
      box(still, mat, 2.1, 0.4, 1.5, x, 1.8, -11.9);
      box(still, mat, 1.9, 2, 0.35, x, 3.2, -12.5);
    }
    // Lamps, and the rest of the office
    for (let i = -2; i <= 2; i++) box(still, lit(0xffffff), 7, 0.5, 1.4, i * 16.5 - 2, 18.4, -12.2);
    fuse(still);
    [[-880, 0], [640, 1], [930, 2]].forEach(([q, k]) => cutout(root, 232, 244, (c) => at(c, 116, 122, () => drawOfficeWindow(c, k)), q * PX, 11, -13.2, 1.3));
    for (const q of [-960, 960]) upright(root, 130, 130, (c) => at(c, 0, 0, () => drawPottedPlant(c), 1.1), q * PX, -11.9, 1.6);
    [[100, '#fff07a', 'LUNCH', '12:00'], [186, '#ffb3c7', 'WHO', 'ATE IT?'], [272, '#b9f0a4', 'NOT', 'ME']].forEach(([q, color, a, b], i) => {
      cutout(root, 80, 82, (c) => {
        rect(c, 4, 6, 72, 72, color, 3);
        word(c, a, 40, 34, comic(14), '#4a4632');
        word(c, b, 40, 54, comic(13), '#4a4632');
        disc(c, 40, 8, 5, '#e2574c', 2.4);
      }, q * PX, 11.6 + (i % 2) * 0.3, -13, 2).rotation.z = (i - 1) * 0.06;
    });
    return { board, bubbles, mugs, pie };
  },

  rocket_corp_exterior(root) {
    const steel = matte(0xff8a4a, 0.5, 0.2);
    const rust = matte(0xc9583a, 0.6, 0.2);
    const pale = matte(0xffb07a, 0.6);
    const white = matte(0xfdfdff, 0.35);
    const red = matte(0xef5f4a, 0.45);
    const post = matte(0x8a6f9c, 0.6);
    const still = group(root);
    // The rocket on its pad
    const rx = 420 * PX;
    const s = 1.5;
    const g = group(root, rx, 7.7, -12.4);
    lathe(g, white, [[0, -128], [32, -128], [48, -92], [52, -44], [54, 0], [47, 66]], 0, 0, 0, 30);
    lathe(g, red, [[47, 66], [36, 104], [20, 134], [0, 152]], 0, 0, 0, 30);
    for (const d of [-1, 1]) carve(g, red, [[d * 44, -40], [d * 92, -82], [d * 86, -142], [d * 36, -116]], 0.3, 0, 0, -0.15);
    put(g, new THREE.TorusGeometry(0.72, 0.17, 10, 24), ink(), 0, 0.53, 1.42);
    ball(g, matte(0x8fd8f7, 0.15), 0.68, 0, 0.53, 1.36).scale.z = 0.3;
    tube(g, matte(0xffc62e, 0.5), 1.5, 1.46, 0.36, 0, -2, 0);
    fuse(g);
    g.scale.setScalar(s * 0.82);
    // The scaffold beside it
    const gx = 560 * PX;
    for (const d of [-1, 1]) for (const z of [-11.9, -13.2]) tube(still, steel, 0.17, 0.17, 18, gx + d * 1.9, 9, z);
    for (let y = 0; y < 17; y += 2.47) {
      rod(still, rust, 0.1, gx - 1.9, y, -11.9, gx + 1.9, y + 2.47, -11.9);
      rod(still, rust, 0.1, gx + 1.9, y, -11.9, gx - 1.9, y + 2.47, -11.9);
      box(still, pale, 4.3, 0.24, 1.7, gx, y + 0.12, -12.5);
    }
    for (const y of [5.4, 11.2]) box(still, pale, 2.6, 0.34, 0.7, gx - 2.9, y, -12.4);
    const puffs = Array.from({ length: 6 }, () => ball(root, new THREE.MeshStandardMaterial({ color: 0xfff3e6, transparent: true, opacity: 0.8, roughness: 1 }), 1, rx, 0.4, -11.9));
    // The gate
    const bx = -760 * PX;
    box(still, matte(0xf4ead8, 0.8), 4, 5, 1.6, bx, 2.5, -12.1);
    box(still, steel, 4.8, 0.7, 2, bx, 5.2, -12.1);
    box(still, lit(0x9fdcf5), 2.9, 2.1, 0.08, bx, 3.2, -11.28);
    const guard = group(root, bx + 0.1, 2.9, -11.2);
    ball(guard, matte(0x6fbf5a, 0.7), 0.46, 0, 0, 0).scale.z = 0.4;
    box(guard, matte(0x3a3f5c), 1.1, 0.3, 0.3, 0, 0.52, 0);
    for (const d of [-1, 1]) box(guard, ink(), 0.17, 0.05, 0.05, d * 0.18, 0.04, 0.2);
    cutout(root, 120, 30, (c) => word(c, 'GATE 1', 60, 17, comic(20), '#fff6dc'), bx, 5.2, -11.08, 2);
    // Floodlights
    const beams = [-560, 180].map((q) => {
      const x = q * PX;
      tube(still, post, 0.14, 0.16, 3.9, x, 1.95, -12);
      const head = group(root, x, 4.1, -12);
      put(head, new THREE.CylinderGeometry(0.72, 0.5, 1.1, 18), matte(0x3a3f5c, 0.5), 0, 0, 0);
      tube(head, lit(0xfff3c4), 0.66, 0.66, 0.08, 0, 0.58, 0);
      put(head, new THREE.CylinderGeometry(2.9, 0.62, 9, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 0, 5.2, 0, false);
      return head;
    });
    fuse(still);
    [[-330, 'WE NEVER DELETE', 'ANYTHING'], [820, 'NOW HIRING', '(NOT YOU)']].forEach(([q, ...lines]) => upright(root, 268, 212, (c) => drawBillboard(c, ...lines), q * PX, -11.8, 1.5));
    return { puffs, guard, beams, rx };
  },

  rocket_corp(root) {
    const steel = matte(0x8f9ab0, 0.45, 0.3);
    const white = matte(0xc3cfe0, 0.4, 0.2);
    const still = group(root);
    // The chamber
    box(still, steel, 10.4, 1.25, 2, 0, 0.62, -12.1);
    box(still, steel, 10.4, 1, 2, 0, 9.2, -12.1);
    cutout(root, 348, 36, (c) => { for (let x = 6; x < 340; x += 44) poly(c, [x, 33, x + 20, 33, x + 36, 3, x + 16, 3], '#ffc62e', 2.6); }, 0, 0.62, -11.06, 1.6);
    const cube = group(root, 0, 5.2, -12.5);
    const [light, mid, deep] = [0xffc47a, 0xff9a3a, 0xe8812a].map((hex) => matte(hex, 0.75));
    for (const mat of [light, mid, deep]) mat.emissive.copy(mat.color).multiplyScalar(0.28);
    put(cube, new THREE.BoxGeometry(2, 2, 2), [mid, mid, light, deep, deep, mid]);
    for (const k of [0, 0.34, 0.68]) box(cube, lit(0xfff6dc), 0.12, 0.76, 0.04, -0.64 + k, 0.24, 1.02).rotation.z = -0.24;
    put(cube, new THREE.CircleGeometry(0.2, 18), lit(0xa6ff3a), 0.56, -0.4, 1.03);
    const arms = [-1, 1].map((d) => {
      const a = group(root, d * 4.3, 7.6, -12.1);
      rod(a, white, 0.2, 0, 0, 0, d * -1.5, -1, 0);
      for (const k of [-1, 1]) cord(a, ink(), 0.1, [[d * -1.5, -1, 0], [d * -2.1, -0.9 + k * 0.45, 0.2], [d * -2.3, -1.1 + k * 0.55, 0.3]], 10);
      fuse(a);
      return a;
    });
    // Two belts
    const belts = [-590, 590].map((q) => {
      const x = q * PX;
      box(still, matte(0x3a3f5c, 0.6), 9.7, 0.55, 1.7, x, 1.2, -12.1);
      for (const d of [-1, 1]) {
        box(still, steel, 0.5, 1, 1.4, x + d * 4.1, 0.5, -12.1);
        put(still, new THREE.CylinderGeometry(0.32, 0.32, 1.72, 16), steel, x + d * 4.85, 1.2, -12.1).rotation.x = Math.PI / 2;
      }
      const crates = [0, 1, 2].map(() => {
        const c = group(root, x, 2.15, -12.1);
        box(c, matte(0xd9a86a, 0.9), 1.45, 1.3, 1.3, 0, 0, 0);
        box(c, matte(0xf0cc96, 0.9), 0.34, 1.33, 1.33, 0, 0, 0);
        fuse(c);
        return c;
      });
      return { x, crates };
    });
    const card = matte(0xff9a3a, 0.8);
    box(still, card, 2, 2, 1.8, 840 * PX, 1, -12).rotation.y = 0.3;
    box(still, card, 1.4, 1.4, 1.3, 930 * PX, 0.7, -11.9).rotation.y = -0.2;
    fuse(still);
    const glass = clear(0xcfeefb, 0.24);
    box(root, glass, 8.7, 7.5, 2.7, 0, 5, -12.2);
    halo(root, '#ffc98a', 13, 0, 5, -13.1, 0.4);
    cutout(root, 232, 40, (c) => {
      rect(c, 4, 4, 224, 32, '#fff6dc', 4, INK, 5);
      word(c, 'DO NOT OPEN. WE DID.', 116, 21, comic(15), INK);
    }, 0, 2, -11.15, 1.8);
    [[-700, 'THINK', 'INSIDE', 'THE BOX'], [700, 'THE BOX', 'IS ALWAYS', 'RIGHT']].forEach(([q, ...lines]) => cutout(root, 140, 176, (c) => at(c, 70, 88, () => drawLabPoster(c, ...lines)), q * PX, 12, -13, 1.5));
    return { cube, arms, belts };
  },

  zero_day(root) {
    const teal = matte(0x2c5a68, 0.6);
    const top = matte(0x4f8f98, 0.55);
    const shell = matte(0x2c3f58, 0.5);
    const still = group(root);
    // Racks
    const lamps = [];
    const on = [0xa6ff8c, 0xffc62e, 0xff8fa8];
    for (const q of [-620, 620]) {
      const x = q * PX;
      box(still, teal, 3.9, 6.5, 1.7, x, 3.25, -12.3);
      for (let i = 0; i < 5; i++) {
        box(still, top, 3.3, 0.9, 0.12, x, 1 + i * 1.18, -11.4);
        for (let k = 0; k < 4; k++) lamps.push(put(root, new THREE.CircleGeometry(0.13, 12), lit(on[(i + k) % 3]), x - 1.2 + k * 0.44, 1 + i * 1.18, -11.32, false));
        box(still, teal, 0.7, 0.12, 0.05, x + 1, 1 + i * 1.18, -11.32);
      }
    }
    // Cables up to the ceiling
    [[-620, -520, 0xef6f6c, 0], [-590, -470, 0xffc62e, 0.3], [600, 500, 0xa78bfa, 0], [632, 540, 0x6fe0e8, 0.3]].forEach(([a, b, color, dz]) => cord(still, matte(color, 0.5), 0.2, [[a * PX, 6.4, -12.6 + dz], [a * PX, 8.6, -12.7 + dz], [b * PX, 11, -12.8 + dz], [b * PX, 19, -12.9 + dz]], 34));
    // His desk
    box(still, top, 12.6, 0.5, 1.9, 0, 2.75, -12);
    for (const d of [-1, 1]) box(still, teal, 0.6, 2.5, 1.6, d * 5.2, 1.25, -12);
    const screens = [-134, 134].map((q, k) => {
      const x = q * PX;
      tube(still, shell, 0.24, 0.5, 0.8, x, 3.3, -12.3);
      box(still, shell, 4, 2.6, 0.4, x, 4.9, -12.4);
      box(still, lit(0x0f2a38), 3.5, 2.1, 0.05, x, 4.9, -12.18);
      return Array.from({ length: 5 }, (_, i) => box(root, lit([0x7cf0c4, 0x8fd8ff, 0xffc62e][(i + k) % 3]), 1, 0.15, 0.03, x, 5.7 - i * 0.38, -12.14));
    });
    tube(still, matte(0xe6f2f6, 0.5), 0.75, 0.7, 1.4, -0.2, 3.7, -11.8);
    [[0xffc62e, -0.24], [0xef6f6c, -0.06], [0x7ed957, 0.1], [0xffc62e, 0.28]].forEach(([color, turn], i) => {
      const p = tube(still, matte(color, 0.6), 0.13, 0.13, 1.9, -0.65 + i * 0.3, 4.9, -11.8);
      p.rotation.z = -turn;
    });
    tube(still, matte(0xffffff, 0.4), 0.5, 0.46, 0.95, 1.5, 3.48, -11.7);
    // Erasers, and a cup of somebody else's pencils
    [[-1.3, 0.42, 0xff9cb8], [0.7, 0.42, 0x8fd8ff], [-0.3, 1.24, 0xffc9d8], [-0.2, 2.06, 0xff9cb8]].forEach(([dx, y, color], i) => {
      const x = -450 * PX + dx;
      box(still, matte(color, 0.9), 2, 0.8, 1.2, x, y, NEAR - 0.3).rotation.y = (i - 1.5) * 0.12;
      box(still, matte(0xfff6dc, 0.9), 0.95, 0.83, 1.23, x + 0.2, y, NEAR - 0.3).rotation.y = (i - 1.5) * 0.12;
    });
    const mx = 370 * PX;
    tube(still, matte(0xef6f6c, 0.5), 1.15, 1.1, 2.4, mx, 1.2, -12);
    put(still, new THREE.TorusGeometry(0.66, 0.17, 8, 20), matte(0xef6f6c, 0.5), mx + 1.5, 1.3, -12);
    [[-0.55, 0xffc62e, 0.16], [0, 0x7ed957, -0.03], [0.5, 0x4db4f0, -0.2]].forEach(([dx, color, turn]) => {
      const g = group(still, mx + dx, 2.2, -12);
      tube(g, matte(color, 0.6), 0.27, 0.27, 2.6, 0, 1.3, 0);
      put(g, new THREE.ConeGeometry(0.27, 0.66, 12), matte(0xffe6b8, 0.8), 0, 2.93, 0);
      g.rotation.z = turn;
      g.updateMatrix();
      for (const m of [...g.children]) {
        m.updateMatrix();
        m.applyMatrix4(g.matrix);
        still.add(m);
      }
      still.remove(g);
    });
    fuse(still);
    // The frame he took
    const frame = group(root, -312 * PX, 8.4, -12.2);
    box(frame, matte(0x123f4a, 0.5), 8, 6.1, 0.3, 0, 0, -0.2);
    cutout(frame, 348, 268, (c) => at(c, 174, 134, () => drawStolenFrame(c, 0)), 0, 0, 0, 1.6, true).scale.setScalar(0.78);
    for (const d of [-1, 1]) rod(frame, lit(0xcfeee8), 0.04, d * 2.6, 3, 0, d * 2.6, 11, 0);
    const shine = halo(root, '#bffcf0', 15, -312 * PX, 8.4, -12.8, 0.3);
    return { lamps, screens, frame, shine };
  }
};
/** The outline of an eye, for carve(). */
function almond(w, h) {
  const pts = [];
  for (let i = 0; i <= 12; i++) pts.push([(-w + (i / 12) * w * 2) / PX, (Math.sin((i / 12) * Math.PI) * h * 0.5) / PX]);
  for (let i = 11; i > 0; i--) pts.push([(-w + (i / 12) * w * 2) / PX, (-Math.sin((i / 12) * Math.PI) * h * 0.5) / PX]);
  return pts;
}

export const STEP_C = {
  dark_core(p, dt, t) {
    for (let i = 0; i < p.runs.length; i++) p.runs[i].position.y = p.by - 1.9 - ((t * 5.4 + i * 2.9) % (p.by - 2.6));
    for (let i = 0; i < p.foam.length; i++) p.foam[i].position.y = 0.25 + Math.sin(t * 3 + i) * 0.1;
    p.boat.position.y = 2.5 + Math.sin(t * 1.3) * 0.14;
    p.boat.rotation.z = Math.sin(t * 1.1) * 0.06;
  },
  ice_caves(p, dt, t) {
    const beat = 0.5 + 0.5 * Math.sin(t * 2.4);
    p.light.material.opacity = 0.3 + beat * 0.34;
    p.note.scale.x = p.note.scale.y = 0.94 + beat * 0.1;
    p.head.rotation.z = Math.sin(t * 3.1) * 0.09;
    for (let i = 0; i < p.notes.length; i++) {
      const k = (t * 0.16 + i / 4) % 1;
      const n = p.notes[i];
      n.position.y = 10 + k * 6.4;
      n.position.x = n.userData.x + Math.sin(k * 9 + i) * 0.5;
      n.rotation.z = Math.sin(k * 7) * 0.2;
      n.scale.x = n.scale.y = Math.max(0.01, Math.min(1, (1 - k) * 4, k * 6));
    }
  },
  desert_pyramid(p, dt, t) {
    const glow = 0.15 + Math.max(0, Math.sin(t * 0.6)) * 1.1;
    for (let i = 0; i < p.eyes.length; i++) p.eyes[i].material.emissiveIntensity = glow;
    const flip = Math.floor(t * 2.2) % 2 === 1;
    for (let i = 0; i < 2; i++) {
      p.murals[i][0].visible = !flip;
      p.murals[i][1].visible = flip;
    }
    for (let i = 0; i < p.flames.length; i++) {
      p.flames[i].scale.y = 1 + Math.sin(t * 11 + i * 2) * 0.14;
      p.flames[i].rotation.z = Math.sin(t * 7 + i * 3) * 0.07;
    }
    p.eye.scale.y = 1 - lidAt(t + 2) * 0.9;
  },
  the_sift(p, dt, t, arena) {
    const flash = arena._siftPortalFlash || 0;
    p.bell.rotation.z = Math.sin(t * 1.6) * 0.1 + Math.sin(t * 9) * flash * 0.26;
    p.metal.emissiveIntensity = arena.tideTealGlow * 0.16 + flash * 0.9;
    for (let i = 0; i < 3; i++) {
      const q = (t * (0.5 + flash * 0.3) + i / 3) % 1;
      const ring = p.rings[i];
      ring.scale.set(2.8 + q * 5.6, 2.2 + q * 3.9, 1);
      ring.material.opacity = (1 - q) * (0.34 + flash * 0.5);
    }
    p.reel.rotation.z = -t * 0.5;
    for (let i = 0; i < p.reeds.length; i++) p.reeds[i].rotation.z = Math.sin(t * 1.3 + i * 0.8) * 0.05;
    if (arena.qualityTier >= 2) return;
    const speed = arena.tideSporeSpeed * (dt < 0.25 ? dt : 0.25); // a hitch does not throw them about
    for (let i = 0; i < p.spores.length; i++) {
      const s = p.spores[i];
      s.phase += speed;
      s.mesh.position.y = s.baseY + Math.sin(s.phase) * 0.8;
      s.mesh.position.x = s.baseX + Math.sin(s.phase * 0.5) * 1.1;
      s.mesh.rotation.z = Math.sin(s.phase * 0.8) * 0.2;
    }
  },
  video_studio(p, dt, t) {
    p.pupil.position.x = Math.sin(t * 0.7) * 1.15;
    p.eye.scale.y = 1 - lidAt(t) * 0.94;
    p.fan.scale.y = 1 - lidAt(t + 1.3) * 0.9;
    const k = 0.5 + Math.sin(t * 0.11) * 0.3;
    p.bar.scale.x = k * 22.35;
    p.bar.position.x = -11.18 + k * 11.18;
    p.dot.position.x = -11.18 + k * 22.35;
    p.live.visible = Math.sin(t * 3) > -0.5;
  },
  browser_cache(p, dt, t) {
    for (let i = 0; i < p.doors.length; i++) {
      const d = p.doors[i];
      d.leaf.rotation.y = -(Math.max(0.04, d.gap + Math.sin(t * 0.8 + d.phase) * 0.09)) * 1.25;
      if (d.look) d.look.scale.y = Math.sin(t * 1.3 + d.phase) < -0.94 ? 0.1 : 1;
    }
    p.glass.position.y = Math.max(0, Math.sin(t * 2.6)) ** 0.7 * 0.8;
    p.sign.rotation.z = Math.sin(t * 0.9) * 0.025;
  },
  music_player(p, dt, t) {
    p.record.rotation.z = -t * 1.9;
    for (let i = 0; i < p.bars.length; i++) p.bars[i].position.y = 1.7 + ((Math.sin(t * 7.4 + i * 0.58) * 0.5 + 0.5) * 0.65 + (Math.cos(t * 4.9 - i * 0.33) * 0.5 + 0.5) * 0.35) * 3.1;
    const beat = Math.max(0, Math.sin(t * 7.4)) ** 2;
    for (let i = 0; i < 2; i++) p.cones[i].scale.setScalar(1 + beat * 0.16);
  },
  slides(p, dt, t) {
    p.board.rotation.z = Math.sin(t * 1.4) * 0.012;
    p.mugs.rotation.z = Math.sin(t * 1.7) * 0.02;
    for (let i = 0; i < 3; i++) p.bubbles[i].position.y = 3.9 + ((t * 0.35 + i / 3) % 1) * 1.7;
  },
  rocket_corp_exterior(p, dt, t) {
    for (let i = 0; i < p.puffs.length; i++) {
      const k = (t * 0.22 + i / 6) % 1;
      const m = p.puffs[i];
      m.position.x = p.rx + (i % 2 ? 1 : -1) * (0.6 + k * 3.8);
      m.position.y = 0.5 + k * 0.9;
      m.scale.setScalar(0.5 + k * 0.9);
      m.material.opacity = (1 - k) * 0.55;
    }
    p.guard.position.y = 2.95 - (0.5 + 0.5 * Math.sin(t * 1.6)) * 0.1;
    p.beams[0].rotation.z = -0.42 + Math.sin(t * 0.5) * 0.22;
    p.beams[1].rotation.z = 0.46 + Math.sin(t * 0.43 + 1) * 0.22;
  },
  rocket_corp(p, dt, t) {
    const hover = Math.sin(t * 1.5) * 0.2;
    p.cube.position.y = 5.2 + hover;
    p.cube.rotation.set(0.36, 0.5 + t * 0.35, 0);
    for (let i = 0; i < 2; i++) p.arms[i].position.y = 7.6 + hover * 0.5;
    for (let b = 0; b < 2; b++) {
      const belt = p.belts[b];
      for (let i = 0; i < 3; i++) belt.crates[i].position.x = belt.x - 4.1 + ((t * 0.9 + b + i * 2.75) % 8.25);
    }
  },
  zero_day(p, dt, t) {
    for (let i = 0; i < p.lamps.length; i++) p.lamps[i].visible = Math.sin(t * (3 + (i % 4)) + i * 2.3) > -0.1;
    for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) {
      const w = 0.7 + chance(i + Math.floor(t * 1.4 + k * 2), 3 + k) * 2.3;
      const bar = p.screens[k][i];
      bar.scale.x = w;
      bar.position.x = (k ? 134 : -134) * PX - 1.55 + w / 2;
    }
    p.shine.material.opacity = 0.26 + Math.sin(t * 1.7) * 0.1;
    p.frame.rotation.z = Math.sin(t * 0.9) * 0.012;
  }
};
