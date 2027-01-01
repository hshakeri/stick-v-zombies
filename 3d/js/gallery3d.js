// The hall at the end in 3D (room_gallery.js draws it in 2D): panelling, a glass roof, the
// last frame in gold, and everybody who was ever in the way on a plinth.
import * as THREE from '../lib/three.module.min.js';
import { ball, box, group, lit, matte, put, tube } from './rig_kit3d.js?v=1.0';
import { INK, chance, rect, word } from './pen.js?v=1.1';
import { PX, cutout, fuse, halo, upright } from './place_kit3d.js?v=1.2';
import { comic, drawPottedPlant, plain } from './room_props_a.js?v=1.0';
import { FRAME_H, FRAME_W, drawLastFrame } from './last_frame.js?v=1.1';
import { PICTURE, pictureState, plateLines, plateSize } from './room_gallery.js?v=1.1';
import { TROPHY_MONUMENT_ROWS, getBossRow } from './boss_registry.js?v=1.6';
import { standing } from './trophies.js?v=1.1';

const FLOOR_Z = -5.3;   // the statues on the floor stand under the gallery
const UP_Z = -3.9;
const PLINTH = 1.35;

/** Panelling, lamps, ropes and plants. Returns what moves. */
export function buildGallery(root) {
  const wood = matte(0x8f5f3f);
  const light = matte(0xb07a50);
  const gold = matte(0xe0ab45, 0.35, 0.45);
  const wall = group(root, 0, 0, -11.9);
  box(wall, wood, 62, 3.1, 0.3, 0, 1.55, 0);
  box(wall, gold, 62, 0.22, 0.42, 0, 3.2, 0.02);
  for (let i = -8; i <= 8; i++) box(wall, light, 2.9, 2.1, 0.16, i * 3.53, 1.6, 0.2);
  fuse(wall);
  // The frame, and the picture in it
  const w = PICTURE.w * PX;
  const h = w * FRAME_H / FRAME_W;
  const y = -(PICTURE.y * PX) - h / 2 - 1.2; // a little lower than in 2D: the camera looks from further away
  const frame = group(root, 0, y, -11.3);
  for (const d of [-1, 1]) {
    box(frame, gold, w + 1.5, 0.62, 0.5, 0, d * (h / 2 + 0.3), 0);
    box(frame, gold, 0.62, h + 0.4, 0.5, d * (w / 2 + 0.3), 0, 0);
    for (const e of [-1, 1]) ball(frame, gold, 0.5, d * (w / 2 + 0.36), e * (h / 2 + 0.36), 0.12);
  }
  fuse(frame);
  let state = pictureState();
  const paint = (c) => drawLastFrame(c, 0, 0, FRAME_W, state);
  const picture = cutout(root, FRAME_W, FRAME_H, paint, 0, y, -11.22, 2.4, true);
  picture.scale.set(w / (FRAME_W * PX), w / (FRAME_W * PX), 1);
  const plate = (done) => (c) => { rect(c, 2, 2, 196, 30, '#f3cf73', 3.4, INK, 5); word(c, done ? 'THE LAST FRAME' : 'ONE FRAME MISSING', 100, 18, plain(15), '#4a2e12'); };
  let sign = cutout(root, 200, 34, plate(state.done), 0, y - h / 2 - 1.05, -11.0, 2);
  halo(root, 'rgba(255, 240, 190, 0.8)', 17, 0, y, -11.5, 0.45);
  for (const d of [-1, 1]) {
    tube(root, gold, 0.06, 0.06, 2.4, d * 3.4, y + h / 2 + 2.3, -10.6);
    tube(root, gold, 0.2, 0.55, 0.6, d * 3.4, y + h / 2 + 0.95, -10.5);
    upright(root, 120, 150, (c) => drawPottedPlant(c), d * 6.9, -10.2);
  }
  // A rope keeps it safe
  const ropes = group(root, 0, 0, -8.6);
  const red = matte(0xc23b50);
  for (const d of [-1, 1]) {
    for (const q of [1.9, 5.3]) { tube(ropes, gold, 0.09, 0.09, 1.7, d * q, 0.85, 0); ball(ropes, gold, 0.2, d * q, 1.75, 0); tube(ropes, gold, 0.42, 0.5, 0.12, d * q, 0.06, 0); }
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(d * 1.9, 1.55, 0), new THREE.Vector3(d * 3.6, 0.5, 0), new THREE.Vector3(d * 5.3, 1.55, 0));
    put(ropes, new THREE.TubeGeometry(curve, 14, 0.1, 7), red);
  }
  fuse(ropes);
  return {
    /** The photo has been taken: the picture is painted again. */
    step() {
      const now = pictureState();
      if (now.done === state.done) return;
      state = now;
      const fresh = cutout(root, FRAME_W, FRAME_H, paint, 0, y, -11.22, 2.4, true);
      picture.material.map.dispose();
      picture.material.map = fresh.material.map;
      picture.material.needsUpdate = true;
      root.remove(fresh);
      fresh.geometry.dispose();
      root.remove(sign);
      sign.geometry.dispose();
      sign = cutout(root, 200, 34, plate(true), 0, y - h / 2 - 1.05, -11.0, 2);
    }
  };
}

/** A dust sheet over somebody: a cone of folds. */
function dustSheet(parent, y) {
  const cloth = new THREE.CylinderGeometry(0.62, 1.32, 2.7, 36, 7, true);
  const p = cloth.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const low = 0.5 - p.getY(i) / 2.7;
    const k = 1 + Math.sin(a * 9) * 0.085 * low + Math.sin(a * 4 + 1) * 0.06;
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  cloth.computeVertexNormals();
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.95, side: THREE.DoubleSide });
  put(parent, cloth, white, 0, y + 1.35, 0);
  const top = ball(parent, white, 0.66, 0, y + 2.66, 0);
  top.scale.y = 0.62;
  cutout(parent, 40, 46, (c) => word(c, '?', 20, 24, comic(40), '#9d927d'), 0, y + 1.7, 1.25, 2);
}

/** One colour for all of somebody: chalk, for whoever is still to come. */
function inChalk(rig) {
  const chalk = new THREE.MeshStandardMaterial({ color: 0xeee2c8, roughness: 1, transparent: true, opacity: 0.5 });
  rig.traverse((m) => {
    if (m.isLine || m.isLineSegments) { m.visible = false; return; }
    if (!m.isMesh && !m.isSprite) return;
    const old = Array.isArray(m.material) ? m.material : [m.material];
    if (m.isSprite || old.some((x) => x?.transparent && x.opacity < 0.6)) { m.visible = false; return; } // glows
    m.material = chalk;
    m.castShadow = false;
  });
}

/** Everybody, on their plinths. `figure(label)` gives the small model of a boss (arena3d.js). */
export function buildStatues(parent, figure) {
  const root = group(parent);
  root.name = 'statues';
  const cream = matte(0xf2e8d2, 0.8);
  const white = matte(0xfff8e8, 0.7);
  const stones = group(root);
  TROPHY_MONUMENT_ROWS.forEach((m, i) => {
    const look = standing(m.bossType);
    const row = getBossRow(m.bossType);
    const color = new THREE.Color(row.trophy?.color || row.color);
    const x = m.x * PX;
    const y = -m.y * PX;
    const z = m.y ? UP_Z : FLOOR_Z;
    box(stones, white, 2.95, 0.2, 2.3, x, y + 0.1, z);
    box(stones, cream, 2.5, PLINTH - 0.4, 1.9, x, y + PLINTH / 2, z);
    box(stones, white, 2.95, 0.22, 2.3, x, y + PLINTH - 0.11, z);
    const spot = group(root, x, y, z);
    if (look === 'won') box(spot, lit(color), 2.52, 0.1, 1.92, 0, PLINTH - 0.3, 0);
    const lines = look === 'won' ? plateLines(m.label) : [`STAGE ${m.stage}`];
    cutout(spot, 84, 32, (c) => { rect(c, 1, 1, 82, 30, '#fffaf0', 2, '#b9a67f', 3); lines.forEach((text, k) => word(c, text, 42, 16.5 + (k - (lines.length - 1) / 2) * 12, plain(plateSize(lines) * 1.08), '#5a4026')); }, 0, PLINTH / 2 - 0.02, 0.97, 3);
    if (look === 'veiled') { dustSheet(spot, PLINTH); return; }
    const rig = figure(m.label.toUpperCase());
    if (!rig) return;
    rig.position.y += PLINTH;
    rig.scale.multiplyScalar(1.25);
    rig.rotation.y = (chance(i, 5) - 0.5) * 0.5;
    if (look === 'sketch') inChalk(rig);
    spot.add(rig);
  });
  fuse(stones);
  return root;
}
