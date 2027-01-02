// ============================================================================
// The doors of the 3D edition: the outlines and pictures of doors.js, built. The frame and
// the leaf are cut from the same outline, the picture is on both sides of the leaf, and
// behind it lies the light of the next room.
// ============================================================================
import * as THREE from '../lib/three.module.min.js';
import { DOOR_H, DOOR_W, doorLight, doorLook, doorMarks, doorOutline, POST, paintBeyond, paintLeaf, paintLock } from './doors.js?v=1.0';
import { INK, PAPER, rect, word } from './pen.js?v=1.1';

export const DOOR_SCALE = 3.5 / DOOR_H; // world units for each unit of the drawing
const DEEP = 0.62;
const OPENS = 0.6;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** A THREE.Shape through the points of an outline. */
function shapeOf(points, Kind = THREE.Shape) {
  const s = new Kind();
  points.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x * DOOR_SCALE, y * DOOR_SCALE));
  s.closePath();
  return s;
}
/** Paints into a texture with (0, 0) at the middle of its bottom edge; null without a canvas. */
function picture(w, h, paint) {
  const canvas = globalThis.document?.createElement?.('canvas');
  const c = canvas?.getContext?.('2d');
  if (!c) return null;
  const px = 3;
  canvas.width = w * px;
  canvas.height = h * px;
  c.scale(px, px);
  c.translate(w / 2, h);
  paint(c);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
/** The word over a door, on a board of paper. */
export function buildDoorWord(text) {
  const w = Math.max(64, text.length * 11 + 22);
  const map = picture(w, 28, (c) => {
    c.translate(0, -14);
    rect(c, -w / 2 + 3, -11, w - 6, 22, PAPER, 3, INK, 6);
    word(c, text, 0, 1, "400 15px 'Bungee', Impact, sans-serif", INK);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w * DOOR_SCALE, 28 * DOOR_SCALE), new THREE.MeshBasicMaterial({ map, color: map ? 0xffffff : 0xfff6dc, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
}
/** A flat cut of an outline, with the picture laid over it from foot to top. */
function sheetOf(top, material, side = 1) {
  const geo = new THREE.ShapeGeometry(shapeOf(doorOutline(top)));
  const at = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < at.count; i++) uv.setXY(i, 0.5 + (at.getX(i) / (DOOR_W * DOOR_SCALE)) * side, at.getY(i) / (DOOR_H * DOOR_SCALE));
  const mesh = new THREE.Mesh(geo, material);
  if (side < 0) mesh.rotation.y = Math.PI;
  return mesh;
}
const matte = (color, rough = 0.72) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.04 });
const add = (to, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; to.add(m); return m; };

/** What stands on the frame: the same signs as on the drawings. */
function crown(group, look) {
  const top = (DOOR_H + POST) * DOOR_SCALE;
  const gold = matte('#ffc83d', 0.4);
  if (look.name === 'window') add(group, new THREE.BoxGeometry(1.05, 0.3, 0.5), matte('#58c8ff'), 0, top + 0.15);
  else if (look.name === 'hatch') {
    add(group, new THREE.BoxGeometry(0.8, 0.22, 0.44), matte(look.edge), 0, top + 0.1);
    const lamp = add(group, new THREE.SphereGeometry(0.2, 14, 10), matte('#ffb347'), 0, top + 0.34);
    lamp.material.emissive.set('#ff9a2e');
    lamp.material.emissiveIntensity = 0.5;
  } else if (look.name === 'palace') {
    add(group, new THREE.CylinderGeometry(0.44, 0.4, 0.24, 14), gold, 0, top + 0.08);
    for (let i = 0; i < 5; i++) add(group, new THREE.ConeGeometry(0.13, 0.34, 6), gold, Math.cos((i / 5) * 6.283) * 0.34, top + 0.34, Math.sin((i / 5) * 6.283) * 0.34);
  } else if (look.name === 'golden') {
    const pts = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2; const q = i % 2 ? 0.18 : 0.4; return new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q); });
    add(group, new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.16, bevelEnabled: false }), gold, 0, top + 0.24, 0.1);
  } else if (look.name === 'night') {
    add(group, new THREE.CylinderGeometry(0.03, 0.03, 0.26, 6), matte('#1a1c2e'), 0, top + 0.1);
    const lamp = add(group, new THREE.CylinderGeometry(0.24, 0.18, 0.4, 6), matte('#ffe9a8'), 0, top + 0.4);
    lamp.material.emissive.set('#ffd774');
    lamp.material.emissiveIntensity = 0.75;
    add(group, new THREE.ConeGeometry(0.34, 0.24, 6), matte(look.edge), 0, top + 0.72);
  } else if (look.name === 'stone') {
    const slab = add(group, new THREE.CylinderGeometry(1.5, 1.72, 0.36, 4, 1), matte('#d9ae70'), 0, top + 0.16);
    slab.rotation.y = Math.PI / 4;
    slab.scale.z = 0.42;
  } else add(group, new THREE.BoxGeometry(1.3, 0.42, 0.4), matte('#232a47'), 0, top + 0.22);
}

/**
 * Builds a door with its feet in the middle of its group.
 * @returns {{ group, core, step(open: boolean, t: number, calm?: boolean): void, exit: boolean }}
 */
export function buildDoor3D(stage, { exit = false, hall = false } = {}) {
  const look = doorLook(stage, hall);
  const mark = doorMarks(stage, hall)[exit ? 1 : 0];
  const group = new THREE.Group();

  const ring = shapeOf(doorOutline(look.top, POST));
  ring.holes.push(shapeOf(doorOutline(look.top).reverse(), THREE.Path));
  const frame = add(group, new THREE.ExtrudeGeometry(ring, { depth: DEEP, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 }), matte(look.frame), 0, 0, -DEEP / 2);
  frame.receiveShadow = true;
  crown(group, look);

  const light = exit ? doorLight(stage) : doorLight(Math.max(0, stage - 2));
  const beyond = picture(DOOR_W, DOOR_H, (c) => paintBeyond(c, light));
  const lit = beyond ? 0xffffff : light;
  const glow = new THREE.MeshBasicMaterial({ color: lit, map: beyond, side: THREE.DoubleSide });
  const core = sheetOf(look.top, glow);
  core.position.z = -DEEP * 0.36;
  group.add(core);

  // The leaf, or its two halves
  const map = picture(DOOR_W, DOOR_H, (c) => paintLeaf(c, look, mark));
  const skin = new THREE.MeshStandardMaterial({ color: map ? 0xffffff : look.leaf, map, roughness: 0.7, side: THREE.DoubleSide });
  const body = matte(look.edge);
  const hinge = new THREE.Group();
  group.add(hinge);
  const halves = [];
  const wide = DOOR_W * DOOR_SCALE;
  const tall = DOOR_H * DOOR_SCALE;
  if (look.how === 'split') {
    for (const s of [-1, 1]) {
      const half = new THREE.Group();
      const geo = new THREE.PlaneGeometry(wide / 2, tall);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / 2 + (s > 0 ? 0.5 : 0));
      const face = new THREE.Mesh(geo, skin);
      face.position.set((s * wide) / 4, tall / 2, 0.05);
      half.add(face);
      hinge.add(half);
      halves.push(half);
    }
  } else {
    const off = look.how === 'swing' ? -wide / 2 : 0;
    const slab = add(hinge, new THREE.ExtrudeGeometry(shapeOf(doorOutline(look.top)), { depth: 0.1, bevelEnabled: false }), body, off, 0, -0.05);
    slab.scale.set(0.985, 0.985, 1);
    for (const s of [1, -1]) { const face = sheetOf(look.top, skin, s); face.position.set(off, 0, s * 0.058); hinge.add(face); }
    if (look.how === 'swing') hinge.position.x = wide / 2;
  }

  let lock = null;
  if (exit) {
    const face = picture(40, 50, (c) => { c.translate(0, -24); paintLock(c); });
    lock = new THREE.Mesh(new THREE.PlaneGeometry(40 * DOOR_SCALE, 50 * DOOR_SCALE), new THREE.MeshBasicMaterial({ map: face, color: face ? 0xffffff : 0xff5d5d, transparent: true, alphaTest: 0.4 }));
    lock.position.set(0, 24 * DOOR_SCALE, 0.24);
    group.add(lock);
  }

  let since = null;
  const pose = (open) => {
    if (look.how === 'swing') hinge.rotation.y = open * 1.95; // towards us
    else if (look.how === 'rise') { hinge.scale.y = 1 - open * 0.92; hinge.position.y = open * 0.92 * tall; } // into the lintel
    else halves.forEach((h, i) => { h.position.x = (i ? 1 : -1) * open * (wide / 2 - 0.12); h.scale.x = 1 - open * 0.86; });
    glow.color.set(lit).multiplyScalar(0.1 + open * 0.9);
  };
  pose(0);
  return {
    group, core, exit, look,
    /** `open`: the way out is free. The way in starts open and falls shut. */
    step(open, t, calm = false) {
      if (!exit) {
        const k = clamp01(t / 0.5);
        pose(1 - k * k);
        return;
      }
      if (!open) since = null;
      else if (since === null || since > t) since = t;
      const age = open ? t - since : -1;
      const k = clamp01(age / OPENS) - 1;
      pose(open ? 1 + 2.1 * k * k * k + 1.1 * k * k : 0);
      if (open && !calm) glow.color.multiplyScalar(1 + Math.sin(t * 3) * 0.05);
      lock.visible = age < 0.6;
      const fall = Math.max(0, age);
      lock.position.y = Math.max(0.35, 24 * DOOR_SCALE + fall * 1.4 - fall * fall * 12);
      lock.position.z = 0.24 + fall * 1.6;
      lock.rotation.z = -fall * 4;
    }
  };
}
