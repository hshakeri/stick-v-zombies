// The 3D scenery of our own places: The Drawing Vault (18), The Back Cover (19), The Updraft
// (20), Hushabye City (21), Thyme Garden (22), the Half-Drawn Village (25), The Spillover (26). Arena3DBuilder
// methods, mixed onto its prototype by arena3d.js. What is flat or has a face is painted
// with the 2D drawings (place_props.js), so both editions show the same things.
//
// Fighters reach z = -10.6: everything below head height stands behind -10.84.
import * as THREE from '../lib/three.module.min.js';
import { getVoxelTexture } from './textures3d.js?v=11.8';
import { ball, box, group, lit, matte, painted, put, rod, tube } from './rig_kit3d.js?v=1.0';
import { at, chance, rect, word } from './pen.js?v=1.0';
import { isPlace3D } from './place_looks.js?v=1.1';
import { STAR_GAP, placeLife } from './place_life.js?v=1.4';
import { drawStar } from './place_tiles.js?v=1.1';
import {
  drawCounter, drawCrayonSun, drawDandelionHead, drawDial, drawDigits, drawEmptyBed, drawHouse, drawHushSign, drawKeyhole, drawLibraryCard,
  drawPaperCloud, drawPaperSun, drawPlatformFace, drawSeed, village
} from './place_props.js?v=1.1';

const PX = 1 / 34; // one unit of a drawing
const TAU = Math.PI * 2;
const BACK = -11.6;

/** A flat thing cut out of card. The drawing gets `scale` pixels for each of its units. */
function cutout(parent, w, h, draw, x, y, z, scale = 2, glows = false) {
  const map = painted(Math.ceil(w * scale), Math.ceil(h * scale), (c) => {
    c.scale(scale, scale);
    c.lineJoin = c.lineCap = 'round';
    draw(c);
  });
  const look = { map, alphaTest: 0.45, side: THREE.DoubleSide };
  const mat = glows ? new THREE.MeshBasicMaterial(look) : new THREE.MeshStandardMaterial({ ...look, roughness: 0.85 });
  return put(parent, new THREE.PlaneGeometry(w * PX, h * PX), mat, x, y, z);
}
/** A soft light behind something. */
function halo(parent, color, size, x, y, z, opacity) {
  const map = painted(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  const mat = new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  return put(parent, new THREE.PlaneGeometry(size, size), mat, x, y, z, false);
}
const tiled = (kind, u, v, roughness = 0.7) => new THREE.MeshStandardMaterial({ map: getVoxelTexture(kind, u, v), roughness });
/** Triangles from corner lists, flat shaded. */
function triangles(points) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g;
}
/** A round plate that faces the player. */
function plate(parent, mat, r, depth, z) {
  const m = put(parent, new THREE.CylinderGeometry(r, r, depth, 40), mat, 0, 0, z);
  m.rotation.x = Math.PI / 2;
  return m;
}

/** Makes one mesh of all the parts of a group that share a material: fewer draw calls. */
function fuse(g) {
  const byMaterial = new Map();
  g.traverse((m) => {
    if (!m.isMesh) return;
    m.updateMatrix();
    if (!byMaterial.has(m.material)) byMaterial.set(m.material, []);
    byMaterial.get(m.material).push(m);
  });
  const out = [];
  for (const [material, meshes] of byMaterial) {
    if (meshes.length === 1) {
      out.push(meshes[0]);
      continue;
    }
    const flat = meshes.map((m) => {
      const geometry = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      m.geometry.dispose();
      g.remove(m);
      return geometry.applyMatrix4(m.matrix);
    });
    const all = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const data = new Float32Array(flat.reduce((n, f) => n + f.attributes.position.count * size, 0));
      let from = 0;
      for (const f of flat) {
        data.set(f.attributes[name].array, from);
        from += f.attributes[name].array.length;
      }
      all.setAttribute(name, new THREE.BufferAttribute(data, size));
    }
    for (const f of flat) f.dispose();
    const mesh = new THREE.Mesh(all, material);
    g.add(mesh);
    out.push(mesh);
  }
  return out;
}

const BUILD = {
  drawing_vault(root) {
    const steel = matte(0x7a93a5, 0.5, 0.1);
    const dark = matte(0x4a5f6e, 0.55, 0.1);
    const brass = matte(0xf0bd52, 0.45, 0.12);
    const wall = matte(0x1c2a35, 0.9);
    const papers = matte(0xf3e6c0, 0.9);
    box(root, wall, 11.4, 11, 0.6, 0, 5.5, -13.2);
    for (let i = 0; i < 6; i++) {
      for (const side of [-1, 1]) {
        const x = side * (7.7 + i * 3.96);
        const h = 9.2 + ((i * 2 + (side > 0 ? 1 : 0)) % 3) * 0.9;
        box(root, tiled('vault_drawers', 2, Math.round(h / 2)), 3.9, h, 1.6, x, h / 2, -12.5);
        if ((i + (side > 0 ? 1 : 0)) % 2) continue;
        const y = 3.4 + (i % 3) * 1.9;
        box(root, steel, 1.8, 0.86, 1.1, x + 0.9, y, -11.6);
        const page = box(root, papers, 1.1, 1, 0.05, x + 0.8, y + 0.7, -11.7);
        page.rotation.z = 0.14 * side;
      }
    }
    const shade = matte(0x2f9c6b, 0.5);
    const bulb = lit(0xeafff0);
    for (const x of [-21.6, -13.6, -5.7, 5.7, 13.6, 21.6]) {
      box(root, wall, 0.95, 10.4, 0.9, x, 5.2, -11.6);
      box(root, brass, 1.3, 0.35, 1.1, x, 0.17, -11.6);
      tube(root, shade, 0.22, 0.78, 0.62, x, 5.75, -10.95);
      ball(root, bulb, 0.2, x, 5.46, -10.95);
      halo(root, '#8dffb5', 4.2, x, 5.3, -11.1, 0.32);
    }
    // The round door
    const door = group(root, 0, 4.35, BACK);
    door.name = 'vaultDoor';
    const light = halo(door, '#ffd98a', 15, 0, 0, -0.6, 0.4);
    plate(door, dark, 3.95, 0.7, 0);
    plate(door, steel, 3.35, 0.9, 0.02);
    plate(door, matte(0x92aabb, 0.5, 0.1), 2.45, 1.05, 0.03);
    const bolts = group(door);
    for (let i = 0; i < 5; i++) {
      const arm = group(bolts);
      arm.rotation.z = (i / 5) * TAU + 0.3;
      box(arm, brass, 0.42, 0.95, 0.34, 0, 2.7, 0.55);
    }
    plate(door, brass, 1.7, 1.2, 0.04);
    cutout(door, 60, 96, (c) => at(c, 30, 40, () => drawKeyhole(c)), 0, -0.25, 0.68, 2, true);
    const open = lit(0xffc83d);
    const shut = matte(0x2b3a46, 0.6);
    const locks = [];
    for (let i = 0; i < 12; i++) {
      const a = Math.PI / 2 - (i / 12) * TAU;
      locks.push(ball(door, shut, 0.29, Math.cos(a) * 3.62, Math.sin(a) * 3.62, 0.38));
    }
    // An eraser, behind bars at last
    const cage = group(root, 10.4, 0, -11.7);
    const bars = matte(0x9fb4c2, 0.5, 0.15);
    box(cage, dark, 3.4, 0.24, 1.4, 0, 0.12, 0);
    box(cage, dark, 3.4, 0.24, 1.4, 0, 3.4, 0);
    for (let i = 0; i < 6; i++) for (const z of [-0.6, 0.6]) tube(cage, bars, 0.055, 0.055, 3.2, -1.5 + i * 0.6, 1.75, z);
    const eraser = group(cage, 0, 0.8, 0);
    box(eraser, matte(0xff9fb4), 1.2, 1, 0.7, 0.3, 0, 0);
    box(eraser, matte(0x5b8dff), 0.62, 1.02, 0.72, -0.6, 0, 0);
    for (const x of [0.12, 0.54]) ball(eraser, matte(0x1a1c2e), 0.08, x, 0.12, 0.35);
    cutout(cage, 110, 20, (c) => word(c, 'NEVER AGAIN', 55, 11, 'bold 14px monospace', '#ffb8c6'), 0, 3.85, 0.7, 2, true);
    // Folders, rolls, boxes
    [[0x8a3b3b, 2.5], [0x3b6a8a, 2.9], [0x8a7a3b, 2.2], [0x4a8a5b, 2.7], [0x7a4a8a, 2.35]].forEach(([color, h], i) => box(root, matte(color), 0.52, h, 0.9, -11.6 + i * 0.57, h / 2, -11.5));
    for (let i = 0; i < 4; i++) rod(root, matte(0xe8dcb8), 0.24, -18 + i * 0.4, 0.4, -11.5, -18.4 + i * 0.7, 3.6 + (i % 2) * 0.5, -11.7);
    tube(root, matte(0x7a5a3c), 1.15, 0.95, 1.9, -17.5, 0.95, -11.9);
    [['UNFINISHED', 17, 0.7, 2.3], ['SKETCHES', 19.2, 0.7, 2], ['LOST', 18, 2.05, 2.1]].forEach(([label, x, y, w]) => {
      box(root, matte(0xb98a5c, 0.9), w, 1.35, 0.9, x, y, -11.6);
      cutout(root, 78, 20, (c) => { rect(c, 1, 1, 76, 18, '#f3e6c0', 2); word(c, label, 39, 11, 'bold 11px monospace', '#1a1c2e'); }, x, y, -11.13);
    });
    return { door, bolts, locks, open, shut, light, eraser };
  },

  back_cover(root) {
    const lilac = matte(0x9a89b4, 0.8);
    const rim = matte(0xe9d8b2, 0.8);
    const tip = [0, 17.4, -13];
    [[-26, 7.4, 0xff9fd0], [-16, 9.2, 0xff7f50], [-6.6, 6.4, 0x5bc6ff], [6.6, 7.7, 0xffd23e], [16, 10, 0x7ee08a], [26, 7, 0xc9a0ff]].forEach(([x, h, color]) => {
      for (const [dx, w] of [[-0.7, 1.9], [0.75, 0.42], [1.55, 0.8]]) box(root, lilac, w, h, 0.9, x + dx, h / 2, -12.3);
      const thread = matte(color, 0.9);
      const sx = x - 0.7;
      tube(root, rim, 0.72, 0.72, 0.22, sx, h + 0.11, -12.3);
      tube(root, thread, 0.52, 0.52, 0.95, sx, h + 0.68, -12.3);
      tube(root, rim, 0.72, 0.72, 0.22, sx, h + 1.25, -12.3);
      rod(root, lit(color), 0.035, sx, h + 1.2, -12.3, tip[0], tip[1], tip[2]);
    });
    const needle = group(root, tip[0], tip[1], tip[2]);
    const steel = matte(0xe8ecf5, 0.3, 0.15);
    put(needle, new THREE.ConeGeometry(0.2, 4.6, 10), steel, 0, -2.3, 0).rotation.x = Math.PI;
    put(needle, new THREE.TorusGeometry(0.24, 0.08, 8, 16), steel, 0, 0.1, 0);
    // The stubs of the pages that were torn out
    const page = [matte(0xefe0b8, 0.95), matte(0xd9c79c, 0.95)];
    for (const m of page) m.side = THREE.DoubleSide;
    for (let i = 0; i < 25; i++) {
      const x = -28 + i * 2.33 + chance(i, 4) * 0.7;
      if (Math.abs(x) < 2.6) continue;
      const h = 0.8 + chance(i, 8) * 1.1;
      const g = triangles([0, 0, 0, 0.95, 0, 0, -0.05, h * 0.7, 0, 0.95, 0, 0, 0.3, h, 0, -0.05, h * 0.7, 0, 0.95, 0, 0, 0.5, h * 0.6, 0, 0.3, h, 0, 0.95, 0, 0, 0.8, h * 0.88, 0, 0.5, h * 0.6, 0]);
      put(root, g, page[i % 2], x, 0, -11.2).rotation.x = -0.12;
    }
    const pocket = group(root, 0, 0, BACK);
    pocket.name = 'libraryCard';
    box(pocket, matte(0xc9a56a, 0.9), 3.6, 2.7, 0.5, 0, 1.35, 0);
    cutout(pocket, 130, 136, (c) => at(c, 65, 134, () => drawLibraryCard(c)), 0, 2, 0.3);
    // Bookmarks over both ends: this is where the ground stops
    const ribbons = [];
    const silk = matte(0xffd23e, 0.7);
    for (const side of [-1, 1]) {
      for (const z of [-7.5, 0, 7.5]) {
        const strip = group(root, side * 28.86, 0.04, z);
        box(strip, silk, 0.08, 3.4, 0.62, 0, -1.7, 0);
        box(strip, silk, 0.9, 0.06, 0.62, -side * 0.45, 0, 0);
        ribbons.push(strip);
      }
    }
    return { needle, pocket, ribbons };
  },

  updraft(root) {
    const white = matte(0xffffff, 0.85);
    const red = matte(0xff7a59, 0.8);
    const wood = matte(0xc98f55, 0.85);
    const string = matte(0x8ba3bb, 1);
    // A hoop to fly through
    const hoop = group(root, 0, 0, BACK);
    hoop.name = 'paperHoop';
    for (const x of [-2.97, 2.97]) box(hoop, white, 0.42, 5.5, 0.42, x, 2.75, 0);
    for (let i = 0; i < 9; i++) {
      const arc = put(hoop, new THREE.TorusGeometry(2.97, 0.24, 8, 6, Math.PI / 9), i % 2 ? white : red, 0, 5.5, 0);
      arc.rotation.z = (i * Math.PI) / 9;
    }
    const sock = group(hoop, 3.1, 5.2, 0.3);
    const cone = group(sock);
    for (let i = 0; i < 4; i++) tube(cone, i % 2 ? white : red, 0.5 - i * 0.08, 0.42 - i * 0.08, 0.72, 0.4 + i * 0.7, 0, 0).rotation.z = Math.PI / 2;
    // Pinwheels
    const wheels = [];
    [[-21, 6, 1.15, 0xc77dff, 0x3fa7d6], [-12, 5.7, 1.2, 0xff7a59, 0xffc93c], [12, 6.1, 1.2, 0x3fa7d6, 0x7ed957], [21, 5.6, 1.15, 0xffc93c, 0xff9fd0], [-7.2, 3.2, 0.62, 0xff9fd0, 0xc77dff], [16.4, 3.1, 0.62, 0xff7a59, 0x7ed957]].forEach(([x, h, s, a, b]) => {
      box(root, wood, 0.28, h, 0.28, x, h / 2, -11.7);
      const wheel = group(root, x, h, -11.35);
      wheel.scale.setScalar(s);
      const mats = [matte(a, 0.8), matte(b, 0.8)];
      for (const m of mats) m.side = THREE.DoubleSide;
      for (let i = 0; i < 4; i++) {
        const sail = put(wheel, triangles([0, 0, 0, 1.82, 0.23, 0.05, 1.41, 1.53, 0.3, 0, 0, 0, 1.41, 1.53, 0.3, 0.3, 1, 0.05]), mats[i % 2], 0, 0, 0);
        sail.rotation.z = (i / 4) * TAU;
      }
      ball(wheel, white, 0.27, 0, 0, 0.12);
      wheels.push(wheel);
    });
    // Clouds and a sun, all on strings
    const hung = [];
    [[-25, 11, -12.6, 1.2], [-16.5, 13, -13.2, 1], [-7.5, 10.6, -12.8, 0.8], [5.5, 13.4, -13, 0.9], [18, 11.4, -12.6, 1.15], [26.5, 13, -13.2, 1]].forEach(([x, y, z, s]) => {
      const cloud = group(root, x, y, z);
      cutout(cloud, 250, 120, (c) => at(c, 122, 74, () => drawPaperCloud(c)), 0, 0, 0, 1.5);
      cloud.scale.setScalar(s);
      rod(cloud, string, 0.03, 0, 1.4, -0.05, 0, 16, -0.05);
      hung.push(cloud);
    });
    const sun = cutout(root, 200, 200, (c) => at(c, 100, 100, () => drawPaperSun(c)), 10.5, 12.6, -13.6, 1.6);
    rod(root, string, 0.03, 10.5, 15, -13.7, 10.5, 30, -13.7);
    // Paper planes
    const planes = [];
    for (let i = 0; i < 3; i++) {
      const plane = group(root, 0, 9 + i * 1.6, -9.5 - i);
      put(plane, triangles([-0.95, 0, 0.5, 1.1, 0, 0, -0.95, 0.1, 0, -0.95, 0.1, 0, 1.1, 0, 0, -0.95, 0, -0.5, -0.95, 0.1, 0, 1.1, 0, 0, -0.95, -0.4, 0]), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide }), 0, 0, 0);
      planes.push(plane);
    }
    // Little flags where the ground stops
    const flags = [];
    for (const side of [-1, 1]) {
      for (const z of [-8, 0, 8]) {
        box(root, wood, 0.16, 1.8, 0.16, side * 28.7, 0.9, z);
        const flag = put(root, triangles([0, 0.35, 0, 0, -0.35, 0, 1, 0, 0]), new THREE.MeshStandardMaterial({ color: 0xff7a59, roughness: 0.8, side: THREE.DoubleSide }), side * 28.7, 1.4, z);
        flags.push(flag);
      }
    }
    return { hoop, sock, cone, wheels, hung, sun, planes, flags };
  },

  hushabye_city(root) {
    const sleepers = [];
    [[-27, 3, 6.4, 0, 1], [-22.4, 3.4, 8.8, 1, 0], [-17.6, 2.8, 6.2, 2, 2], [-12.8, 3.2, 8, 0, 0], [-8.6, 2.6, 5.8, 1, 1], [8.6, 2.8, 6.2, 2, 2], [12.9, 3.3, 9, 1, 0], [17.7, 2.8, 6.6, 0, 1], [22.4, 3.4, 8.2, 2, 2], [27, 3, 6, 1, 1]].forEach(([x, w, h, wall, cap], i) => {
      const house = group(root, x, 0, -12.7);
      const color = [0x1d4058, 0x22496a, 0x1a3850][wall];
      const side = matte(color, 0.9);
      box(house, side, w, h, 1.7, 0, h / 2, 0);
      const face = [['#1d4058', '#22496a', '#1a3850'][wall], ['#3a4a8c', '#7a4a86', '#2f6a83'][cap]];
      // Only the sleeping face is painted; the nightcap has a shape of its own.
      cutout(house, w * 34 - 6, 90, (c) => at(c, w * 17 - 3, 110, () => drawHouse(c, w * 34 - 4, 110, face[0], 'rgba(0,0,0,0)', 1)), 0, h - 1.6, 0.87);
      const cloth = matte([0x4a5aa0, 0x8a5596, 0x3a7d98][cap], 0.9);
      const hat = put(house, new THREE.ConeGeometry(w * 0.56, 2.7, 16), cloth, w * 0.08, h + 1.2, 0);
      hat.scale.z = 0.62;
      hat.rotation.z = -0.3;
      const roll = put(house, new THREE.CylinderGeometry(w * 0.58, w * 0.58, 0.42, 18), matte(0xcfe0ee, 1), 0, h + 0.1, 0);
      roll.scale.z = 0.62;
      ball(house, matte(0xdfeaf5, 1), 0.3, w * 0.5, h + 2.35, 0);
      sleepers.push({ house, phase: i * 1.3 });
    });
    // The guard's bed, still warm
    const bed = group(root, 0, 0, BACK);
    bed.name = 'emptyBed';
    halo(bed, '#59e0f0', 17, 0, 3.6, -0.9, 0.22);
    cutout(bed, 372, 268, (c) => at(c, 186, 266, () => drawEmptyBed(c)), 0, 3.92, 0, 2);
    const wood = matte(0x4c342b, 0.8);
    const brass = matte(0xf0bd52, 0.45, 0.12);
    for (const x of [-5.2, 5.2]) {
      tube(bed, wood, 0.27, 0.3, 7.1, x, 3.55, 0.1);
      ball(bed, brass, 0.44, x, 7.3, 0.1);
    }
    const duvet = put(bed, new THREE.CylinderGeometry(0.95, 0.95, 8.7, 18), tiled('star_quilt', 6, 2, 0.95), 0, 0.72, 0.05);
    duvet.rotation.z = Math.PI / 2;
    duvet.scale.z = 0.7;
    // Lamps with earmuffs
    const pole = matte(0x2b4256, 0.6, 0.3);
    const bulb = lit(0xffe2a0);
    const muff = matte(0xe67a9b, 0.95);
    for (const x of [-25, -15.2, -6.7, 6.7, 15.2, 25]) {
      tube(root, pole, 0.1, 0.13, 4.5, x, 2.25, -11.2);
      ball(root, bulb, 0.46, x, 4.85, -11.2);
      put(root, new THREE.TorusGeometry(0.58, 0.07, 8, 16, Math.PI), muff, x, 4.95, -11.2);
      for (const k of [-1, 1]) ball(root, muff, 0.24, x + k * 0.56, 4.85, -11.2);
      halo(root, '#ffd98a', 4, x, 4.85, -11.3, 0.3);
    }
    cutout(root, 78, 96, (c) => at(c, 39, 94, () => drawHushSign(c)), -10.7, 1.4, -11);
    cutout(root, 78, 96, (c) => at(c, 39, 94, () => drawHushSign(c, 'PSST')), 20, 1.4, -11);
    // The stars of the quilt: a noise lights the nearest
    const stars = [];
    for (let i = -5; i <= 5; i++) {
      for (const z of [-6.2, 0, 6.2]) {
        const mat = new THREE.MeshBasicMaterial({
          map: painted(96, 96, (c) => {
            const g = c.createRadialGradient(48, 48, 6, 48, 48, 48);
            g.addColorStop(0, 'rgba(95, 240, 255, 0.9)');
            g.addColorStop(1, 'rgba(95, 240, 255, 0)');
            c.fillStyle = g;
            c.fillRect(0, 0, 96, 96);
            drawStar(c, 48, 48, 24, '#d9fdff', 3);
          }),
          transparent: true, opacity: 0, depthWrite: false
        });
        const star = put(root, new THREE.PlaneGeometry(3, 3), mat, i * STAR_GAP * PX, 0.05, z + ((i % 2) ? 1.4 : -1.4), false);
        star.rotation.x = -Math.PI / 2;
        star.visible = false;
        stars.push({ star, mat, i });
      }
    }
    return { bed, sleepers, stars };
  },

  thyme_garden(root) {
    const wood = matte(0x7b5a3d, 0.85);
    const leaves = [matte(0x6d8a4e, 0.95), matte(0x58763f, 0.95), matte(0x496a45, 0.95)];
    const gold = matte(0xdcae4a, 0.45, 0.12);
    const arch = group(root, 0, 0, BACK);
    arch.name = 'clockArch';
    for (const x of [-3.7, 3.7]) box(arch, wood, 0.95, 5.6, 0.9, x, 2.8, 0);
    const bow = put(arch, new THREE.TorusGeometry(3.7, 0.46, 8, 28, Math.PI), wood, 0, 5.6, 0);
    bow.scale.y = 0.8;
    for (let i = 0; i < 18; i++) {
      const a = (i / 17) * Math.PI;
      ball(arch, leaves[i % 3], 0.4 + (i % 3) * 0.07, Math.cos(a) * 3.72, 5.6 + Math.sin(a) * 2.98, 0.42);
    }
    for (const x of [-3.7, 3.7]) for (const y of [0.6, 2, 3.3, 4.4]) ball(arch, leaves[Math.round(y) % 3], 0.38, x + (y % 1) * 0.3, y, 0.46);
    // The big watch hangs in it, with the warm heart
    const watch = group(arch, 0, 8.4, 0.1);
    halo(watch, '#ff9a3c', 9, 0, -3.5, -0.2, 0.5);
    rod(watch, gold, 0.06, 0, 0, 0, 0, -1.5, 0);
    const body = group(watch, 0, -3.5, 0);
    plate(body, gold, 1.95, 0.5, 0);
    cutout(body, 116, 116, (c) => drawDial(c, 58, 58, 57, 7, 9, '#ffe9bd', '#c79a3d', 1), 0, 0, 0.27, 2.5);
    const heartMat = new THREE.MeshStandardMaterial({ color: 0xff7a2e, emissive: 0xff5a10, emissiveIntensity: 0.8, roughness: 0.4 });
    const heart = group(body, 0, -0.55, 0.42);
    const outline = new THREE.Shape();
    outline.moveTo(0, -0.62);
    outline.bezierCurveTo(-1.05, 0.12, -0.52, 0.8, 0, 0.38);
    outline.bezierCurveTo(0.52, 0.8, 1.05, 0.12, 0, -0.62);
    put(heart, new THREE.ExtrudeGeometry(outline, { depth: 0.22, bevelEnabled: false, curveSegments: 8 }), heartMat, 0, 0, 0);
    const minute = group(body, 0, 0, 0.38);
    box(minute, matte(0x1a1c2e), 0.1, 1.25, 0.05, 0, 0.62, 0);
    // Hedges cut into clocks and hourglasses
    for (const x of [-16.6, 16.6]) {
      tube(root, wood, 0.28, 0.34, 4.4, x, 2.2, -12);
      put(root, new THREE.IcosahedronGeometry(2.2, 2), leaves[2], x, 6, -12);
      for (let i = 0; i < 9; i++) ball(root, leaves[i % 3], 0.75, x + Math.cos((i / 9) * TAU) * 1.8, 6 + Math.sin((i / 9) * TAU) * 1.8, -11.6);
      cutout(root, 90, 90, (c) => drawDial(c, 45, 45, 42, x, x * 2.3, '#e6dfbd', '#8a7a4c', 2), x, 6, -9.75, 2.5);
    }
    for (const x of [-25, 25]) {
      const hedge = group(root, x, 0, -12);
      hedge.scale.z = 0.6;
      put(hedge, new THREE.ConeGeometry(1.7, 3.2, 18), leaves[2], 0, 6.6, 0).rotation.x = Math.PI;
      put(hedge, new THREE.ConeGeometry(1.7, 3.2, 18), leaves[2], 0, 3.4, 0);
      for (const y of [1.8, 8.2]) put(hedge, new THREE.CylinderGeometry(1.95, 1.95, 0.6, 18), leaves[1], 0, y, 0);
      tube(hedge, wood, 0.3, 0.3, 1.6, 0, 0.8, 0);
    }
    // Dandelion clocks
    const heads = [];
    [[-28.4, 5, 0.9], [-21, 6.6, 1.15], [-12.4, 4.4, 0.85], [-8.4, 7, 1.2], [8.4, 5.2, 1], [12.4, 7.2, 1.15], [21, 4.8, 0.9], [28.4, 6.2, 1.1]].forEach(([x, h, s], i) => {
      const stem = group(root, x, 0, -11.3);
      rod(stem, leaves[0], 0.09, 0, 0, 0, 0, h, 0);
      const head = cutout(stem, 140, 140, (c) => at(c, 70, 70, () => drawDandelionHead(c, 62, i * 1.7, i * 2.3)), 0, h, 0.12, 2, true);
      head.scale.setScalar(s);
      heads.push({ stem, phase: i * 1.3 });
    });
    // Seeds in the air, thyme along the edge
    const seeds = [];
    for (let i = 0; i < 9; i++) {
      const seed = cutout(root, 30, 34, (c) => {
        c.beginPath();
        drawSeed(c, 13, 14);
        c.lineWidth = 2.4;
        c.strokeStyle = '#fffae8';
        c.stroke();
      }, 0, 3 + (i % 4) * 1.6, -9.6 + (i % 3) * 1.3, 3, true);
      seeds.push({ seed, x: -26 + i * 6.4, y: 3.6 + (i % 4) * 1.6, pace: 0.5 + (i % 3) * 0.25 });
    }
    const flowers = [matte(0xc79be0, 0.9), matte(0xb485d2, 0.9)];
    for (let i = 0; i < 26; i++) {
      const x = -29 + i * 2.32 + chance(i, 3) * 0.8;
      if (Math.abs(x) < 4.6) continue;
      const h = 0.55 + chance(i, 6) * 0.55;
      rod(root, leaves[0], 0.05, x, 0, -10.95, x + 0.1, h, -10.95);
      ball(root, flowers[i % 2], 0.15, x + 0.1, h, -10.95);
      ball(root, flowers[(i + 1) % 2], 0.11, x - 0.08, h * 0.6, -10.9);
    }
    return { arch, watch, heart, heartMat, minute, heads, seeds };
  },

  pencil_village(root) {
    const matte = (color) => new THREE.MeshLambertMaterial({ color }); // a crayon does not shine
    // Each piece is a painted model and a paper one: paper until the paint has reached it
    const blank = matte(0xfffaf0);
    const lead = new THREE.LineBasicMaterial({ color: 0x6b7183 });
    const pieces = [];
    const piece = (x, z, make) => {
      const g = group(root, x, 0, z);
      make(g);
      const parts = fuse(g);
      pieces.push({
        x: x / PX, painted: true,
        parts, paints: parts.map((m) => m.material),
        lines: parts.map((m) => {
          const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 24), lead);
          l.visible = false;
          m.add(l);
          return l;
        }),
        blank
      });
    };
    const bark = matte(0x9a6a3c);
    const leaves = [matte(0x74c04f), matte(0x82cc5c), matte(0x66b044)];
    [[-27.5, 5, 1.9], [-21, 4, 1.6], [-14.5, 5.2, 2], [-8.8, 4.1, 1.5], [8.9, 4.6, 1.7], [14.8, 5.4, 2], [20.5, 4, 1.6], [27, 5.4, 2]].forEach(([x, h, r], i) => piece(x, -12.2, (g) => {
      tube(g, bark, 0.26, 0.36, h, 0, h / 2, 0);
      const crowns = [[0, 0.5, 1, 0], [-0.75, 0.1, 0.72, 0.3], [0.8, 0.15, 0.7, -0.2], [0.1, 1.15, 0.62, 0.1]];
      crowns.forEach(([dx, dy, k, dz]) => put(g, new THREE.IcosahedronGeometry(r * k, 1), leaves[i % 3], dx * r, h + dy * r, dz));
    }));
    const hill = [matte(0xa7d98a), matte(0xb9e39a)];
    [[-25, 8, 4.6], [-13, 9, 4], [2, 10, 3.2], [15, 8, 4.4], [27, 8, 4.2]].forEach(([x, w, h], i) => piece(x, -13.6, (g) => put(g, new THREE.SphereGeometry(1, 20, 10), hill[i % 2], 0, 0, 0).scale.set(w, h, 0.9)));
    // The workshop, half by half
    const wall = matte(0xffc987);
    const roof = matte(0xe2574c);
    const plum = matte(0x8a4a7c);
    const sky = matte(0x8fd3f5);
    const FRONT = -11.1;
    for (const side of [-1, 1]) {
      piece(side * 2.1, -12.4, (g) => box(g, wall, 4.2, 5.8, 2.6, 0, 2.9, 0));
      piece(side * 2.7, -12.4, (g) => { box(g, roof, 6.4, 0.5, 3.4, 0, 7.05, 0).rotation.z = -side * 0.525; });
      piece(side * 1.4, FRONT, (g) => {
        const gable = put(g, triangles([-side * 1.4, 5.7, 0, side * 2.8, 5.7, 0, -side * 1.4, 8.1, 0]), wall.clone(), 0, 0, 0);
        gable.material.side = THREE.DoubleSide;
      });
    }
    piece(-2.5, FRONT, (g) => { box(g, plum, 1.95, 2.9, 0.16, 0, 1.45, 0.04); ball(g, matte(0xffd23e), 0.14, 0.62, 1.35, 0.18); });
    piece(1.9, FRONT, (g) => {
      const frame = matte(0x1a1c2e);
      box(g, frame, 2.6, 1.85, 0.1, 0, 3.5, 0);
      for (const x of [-0.62, 0.62]) for (const y of [3.08, 3.92]) box(g, sky, 1.1, 0.72, 0.1, x, y, 0.06);
    });
    const sign = cutout(root, 72, 40, (c) => { rect(c, 3, 3, 66, 34, '#fff6dc', 3, '#1a1c2e', 4); word(c, 'PENCILS', 36, 21, "400 13px 'Bungee', Impact, sans-serif", '#7a4a5a'); }, 0, 6.6, FRONT + 0.2, 3);
    // A fence along the back
    const post = matte(0xe0b27a);
    for (let i = 0; i < 12; i++) {
      const x = -27.5 + i * 5;
      if (Math.abs(x) < 6.5) continue;
      piece(x, -11.2, (g) => {
        for (let k = 0; k < 4; k++) box(g, post, 0.26, 0.95, 0.12, -1.8 + k * 1.2, 0.47, 0);
        for (const y of [0.36, 0.72]) box(g, post, 4.7, 0.12, 0.08, 0, y, -0.08);
      });
    }
    // Sun and clouds are paint only
    const skies = [[-12.5, 12.8, 200, 200, (c) => at(c, 100, 100, () => drawCrayonSun(c)), 1], [-24, 11.4, 250, 120, (c) => at(c, 122, 74, () => drawPaperCloud(c, '#cfe8f6')), 0.9], [-4, 13, 250, 120, (c) => at(c, 122, 74, () => drawPaperCloud(c, '#cfe8f6')), 0.8], [10, 11.6, 250, 120, (c) => at(c, 122, 74, () => drawPaperCloud(c, '#cfe8f6')), 0.9], [24, 12.8, 250, 120, (c) => at(c, 122, 74, () => drawPaperCloud(c, '#cfe8f6')), 0.85]].map(([x, y, w, h, draw, k]) => {
      const mesh = cutout(root, w, h, draw, x, y, -13.8, 1.5);
      mesh.scale.setScalar(k);
      return { mesh, x: x / PX };
    });
    // The pencil that draws it all, tip down at its own origin
    const pencil = group(root, 0, 4, -10.9);
    pencil.name = 'bigPencil';
    const yellow = matte(0xffb02e);
    put(pencil, new THREE.ConeGeometry(0.42, 0.95, 6), matte(0xffe6b8), 0, 0.47, 0).rotation.x = Math.PI;
    put(pencil, new THREE.ConeGeometry(0.15, 0.34, 6), matte(0x1a1c2e), 0, 0.16, 0).rotation.x = Math.PI;
    put(pencil, new THREE.CylinderGeometry(0.42, 0.42, 4, 6), yellow, 0, 2.95, 0);
    tube(pencil, matte(0xc9d3e0), 0.43, 0.43, 0.4, 0, 5.15, 0);
    tube(pencil, matte(0xff8fa3), 0.4, 0.42, 0.55, 0, 5.6, 0);
    // The floor on the paper side: ruled lines along the stage, so it may be any length
    const ruled = painted(4, 512, (c) => {
      rect(c, 0, 0, 4, 512, '#fffaf0');
      for (let y = 10; y < 512; y += 22) rect(c, 0, y, 4, 2, '#c3d3ee');
    });
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(1, 26), new THREE.MeshLambertMaterial({ map: ruled, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    paper.name = 'paperFloor';
    paper.rotation.x = -Math.PI / 2;
    paper.position.y = 0.012;
    paper.receiveShadow = true;
    root.add(paper);
    return { pieces, sign, skies, pencil, paper };
  },

  spillover(root) {
    const bars = [matte(0x8a4aac, 0.6), matte(0x3f7f9f, 0.6)];
    const body = matte(0x4a3e80, 0.8);
    [[-28, 5, 8.4], [-22.4, 4.6, 11.4], [-16.6, 5.4, 7.6], [-8.6, 5, 9.8], [8.6, 5.2, 8.4], [16.8, 5, 11], [22.6, 5, 8], [28, 4.8, 10.6]].forEach(([x, w, h], i) => {
      box(root, tiled('window_pile', 1, h / 3.1), w, h, 1.7, x, h / 2, -12.7);
      // A few of the copies stick out
      for (let k = 0; k < 4; k++) {
        const y = 2.7 + ((k * 2.9 + i * 1.1) % (h - 2.6));
        const shift = ((k + i) % 2 ? 1 : -1) * (0.28 + k * 0.08);
        box(root, body, w, 0.72, 1.9, x + shift, y, -12.6);
        box(root, bars[(k + i) % 2], w + 0.02, 0.24, 1.94, x + shift, y + 0.26, -12.6);
      }
    });
    // Digits pour out between them
    const falls = [];
    [[-25.2, 9.4, '#6fe0ff', 0.32], [-12.6, 11, '#ffb14a', 0.2], [12.7, 10.4, '#6fe0ff', 0.34], [25.3, 9.2, '#ffb14a', 0.22]].forEach(([x, h, color, speed], i) => {
      const map = painted(102, 420, (c) => {
        c.scale(2, 2);
        rect(c, 0, 0, 51, 210, i % 2 ? '#4a2536' : '#1c2f66');
        for (let k = 0; k < 3; k++) at(c, k * 17, 0, () => drawDigits(c, color, k + i));
      });
      if (map) {
        map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(1, h / 6.2);
      }
      const mat = new THREE.MeshBasicMaterial({ map });
      const strip = put(root, new THREE.PlaneGeometry(1.5, h), mat, x, h / 2, -11.5, false);
      strip.name = 'digitFall';
      halo(root, color, 6, x, 0.8, -11.3, 0.4);
      falls.push({ map, speed });
    });
    // The counter that ran out of room
    const counter = group(root, 0, 8.2, BACK);
    counter.name = 'tornCounter';
    box(counter, matte(0x130a2e, 0.6), 9.2, 2, 0.4, -0.9, 0.2, -0.24);
    cutout(counter, 400, 100, (c) => at(c, 200, 52, () => drawCounter(c, 0, 0)), 0, 0, 0, 2.5, true);
    const zeros = [];
    for (let i = 0; i < 4; i++) {
      const zero = cutout(root, 26, 34, (c) => word(c, '0', 13, 18, 'bold 34px monospace', '#ffe9a8'), 5.6, 7, -11.2, 3, true);
      zero.name = 'fallingZero';
      zeros.push(zero);
    }
    // An hourglass that never runs out
    const wait = group(root, 0, 3.1, -12.2);
    wait.name = 'waiting';
    const glass = new THREE.MeshStandardMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.55, roughness: 0.1 });
    const sand = matte(0xffc95a, 0.9);
    const lid = matte(0x8d7cc4, 0.5);
    for (const k of [-1, 1]) {
      put(wait, new THREE.ConeGeometry(1.15, 1.7, 20), glass, 0, k * 0.85, 0, false).rotation.x = k > 0 ? Math.PI : 0;
      put(wait, new THREE.ConeGeometry(0.7, 0.95, 16), sand, 0, k * (k > 0 ? 0.6 : 1.15), 0, false).rotation.x = k > 0 ? Math.PI : 0;
      tube(wait, lid, 1.4, 1.4, 0.3, 0, k * 1.85, 0);
    }
    // Windows that lost their place
    const strays = [];
    for (let i = 0; i < 9; i++) {
      const w = 1.9 + (i % 3) * 0.5;
      const front = painted(w * 40, 52, (c, pw) => {
        rect(c, 0, 0, pw, 52, i % 3 ? '#574a8f' : '#f4f0ff');
        rect(c, 0, 0, pw, 13, i % 2 ? '#6fe0ff' : '#ff9df2');
        for (let k = 0; k < 3; k++) rect(c, pw - 13 - k * 11, 4, 6, 5, '#241a4c');
      });
      const sides = matte(0x3a3064, 0.7);
      const mesh = put(root, new THREE.BoxGeometry(w, 1.3, 0.16), [sides, sides, sides, sides, front ? new THREE.MeshStandardMaterial({ map: front, roughness: 0.6 }) : sides, sides], 0, 0, 0);
      mesh.name = 'strayWindow';
      strays.push({ mesh, x: -24 + i * 6 + (i % 2) * 0.8, y: 5.2 + ((i * 2.9) % 6), z: -9.8 + (i % 3) * 1.2, phase: i * 1.37 });
    }
    return { falls, counter, zeros, wait, strays };
  }
};

// One step per place. They run every frame: indexed loops and plain numbers only.
const STEP = {
  drawing_vault(p, dt, t) {
    p.bolts.rotation.z = -placeLife.turn;
    for (let i = 0; i < 12; i++) p.locks[i].material = i < placeLife.locks ? p.open : p.shut;
    p.light.material.opacity = 0.3 + placeLife.locks * 0.045 + Math.sin(t * 2.4) * 0.03;
    p.eraser.position.x = Math.sin(t * 0.8) * 0.42;
    p.eraser.rotation.z = Math.sin(t * 0.8) * -0.1;
  },
  back_cover(p, dt, t) {
    p.needle.rotation.z = Math.sin(t * 0.9) * 0.05;
    for (let i = 0; i < p.ribbons.length; i++) p.ribbons[i].children[0].rotation.x = Math.sin(t * 2.6 + i) * 0.12;
  },
  updraft(p, dt, t) {
    const wind = placeLife.wind;
    const force = wind < 0 ? -wind : wind;
    for (let i = 0; i < p.wheels.length; i++) p.wheels[i].rotation.z = i * 0.7 - placeLife.spin;
    p.sock.rotation.y = wind < 0 ? Math.PI : 0;
    p.cone.rotation.z = -1.25 + force * 1.3 + Math.sin(t * (2 + force * 9)) * 0.05;
    for (let i = 0; i < p.hung.length; i++) p.hung[i].rotation.z = Math.sin(t * 0.8 + i * 1.7) * 0.03 + wind * 0.08;
    p.sun.rotation.z = t * 0.05;
    for (let i = 0; i < p.planes.length; i++) {
      const plane = p.planes[i];
      const k = (t * (0.05 + i * 0.012) + i * 0.33) % 1;
      plane.position.x = -36 + k * 72;
      plane.position.y = 8.6 + i * 1.5 + Math.sin(t * 1.3 + i * 2) * 0.7;
      plane.rotation.z = Math.cos(t * 1.3 + i * 2) * 0.18;
      plane.rotation.x = 0.5;
    }
    for (let i = 0; i < p.flags.length; i++) p.flags[i].rotation.y = (wind < 0 ? Math.PI : 0) + Math.sin(t * 6 + i) * 0.3;
  },
  hushabye_city(p, dt, t) {
    for (let i = 0; i < p.sleepers.length; i++) p.sleepers[i].house.scale.y = 1 + Math.sin(t * 1.3 + p.sleepers[i].phase) * 0.014;
    for (let i = 0; i < p.stars.length; i++) {
      const s = p.stars[i];
      const lit3 = placeLife.star(s.i);
      s.star.visible = lit3 > 0.03;
      s.mat.opacity = lit3;
    }
  },
  thyme_garden(p, dt, t) {
    p.watch.rotation.z = Math.sin(t * 1.1) * 0.06;
    const beat = Math.sin(t * 4.2);
    p.heart.scale.setScalar(1 + (beat > 0 ? beat * 0.12 : 0));
    p.heartMat.emissiveIntensity = 0.7 + (beat > 0 ? beat * 0.5 : 0);
    p.minute.rotation.z = -t * 0.6;
    for (let i = 0; i < p.heads.length; i++) p.heads[i].stem.rotation.z = Math.sin(t * 0.9 + p.heads[i].phase) * 0.035;
    for (let i = 0; i < p.seeds.length; i++) {
      const s = p.seeds[i];
      s.seed.position.x = ((s.x + 30 + t * s.pace) % 60) - 30;
      s.seed.position.y = s.y + Math.sin(t * 0.7 + i) * 0.5;
      s.seed.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.25;
    }
  },
  pencil_village(p, dt, t, arena) {
    const edge = village.edge;
    for (let i = 0; i < p.pieces.length; i++) {
      const piece = p.pieces[i];
      const now = piece.x < edge;
      if (piece.painted === now) continue;
      piece.painted = now;
      for (let k = 0; k < piece.parts.length; k++) {
        piece.parts[k].material = now ? piece.paints[k] : piece.blank;
        piece.lines[k].visible = !now;
      }
    }
    for (let i = 0; i < p.skies.length; i++) p.skies[i].mesh.visible = p.skies[i].x < edge;
    p.sign.visible = edge > 0;
    const x = edge * PX;
    p.pencil.visible = x < 28;
    p.pencil.position.x = x;
    p.pencil.position.y = 5 + Math.sin(t * 0.9) * 1.5;
    p.pencil.rotation.z = -0.95 + Math.sin(t * 7) * 0.05;
    // The paper floor ends where the paint begins, and never lies over a crater
    const long = 31 - x;
    p.paper.visible = long > 0.1 && arena.groundHoles.length === 0;
    p.paper.scale.x = long > 0.1 ? long : 0.1;
    p.paper.position.x = 31 - long / 2;
  },
  spillover(p, dt, t) {
    for (let i = 0; i < p.falls.length; i++) if (p.falls[i].map) p.falls[i].map.offset.y = (t * p.falls[i].speed) % 1;
    for (let i = 0; i < p.zeros.length; i++) {
      const k = (t * 0.28 + i / 4) % 1;
      const zero = p.zeros[i];
      zero.position.x = 5.4 + Math.sin(k * 5 + i) * 0.8;
      zero.position.y = 7.4 - k * k * 7;
      zero.rotation.z = k * 6 + i;
    }
    const turn = t * 0.5;
    const whole = Math.floor(turn);
    const part = (turn - whole) * 4;
    p.wait.rotation.z = (whole + (part < 1 ? part : 1)) * Math.PI;
    const stutter = Math.floor(t * 7);
    for (let i = 0; i < p.strays.length; i++) {
      const s = p.strays[i];
      s.mesh.position.x = s.x + Math.sin(stutter * 2.1 + s.phase) * 0.16;
      s.mesh.position.y = s.y + Math.sin(t * 1.9 + s.phase) * 0.35;
      s.mesh.position.z = s.z;
    }
  }
};

export const PLACE_BUILDERS = {
  /** Builds the scenery of one of our own places. False for every other theme. */
  buildPlace(theme) {
    if (!isPlace3D(theme)) return false;
    const scenery = group(this.group);
    scenery.name = 'placeScenery';
    this.place = BUILD[theme](scenery);
    // All of it stands at the back wall, where its shadows would fall behind it.
    scenery.traverse((m) => { m.castShadow = false; });
    this.place.step = STEP[theme];
    this.place.step(this.place, 0, 0, this); // everything starts where it belongs
    return true;
  },
  stepPlace(dt, t) {
    if (this.place) this.place.step(this.place, dt, t, this);
  },
  /** The front of a platform, drawn as it is in 2D. */
  dressPlatform(mesh, p, theme, d) {
    const w = p.width + 16;
    cutout(mesh, w, p.height + 76, (c) => drawPlatformFace(c, theme, 8, 4, p.width, p.height, p, 1), 0, -(p.height + 76) * PX / 2 + (p.height / 2 + 4) * PX, d / 2 + 0.04, 2);
  }
};
