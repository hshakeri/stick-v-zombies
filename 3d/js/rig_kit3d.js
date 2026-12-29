// The few parts our own bosses are built from (chef_rig3d.js, cast_rigs3d.js).
// Every rig gets materials and geometry of its own, so a hit can flash it and
// clearing the stage can throw it away.
import * as THREE from '../lib/three.module.min.js';

export const matte = (color, roughness = 0.62, metalness = 0.05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
export const lit = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });

export function put(parent, geometry, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  parent.add(m);
  return m;
}
export const box = (parent, mat, w, h, d, x, y, z) => put(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
export const ball = (parent, mat, r, x, y, z) => put(parent, new THREE.SphereGeometry(r, 14, 10), mat, x, y, z);
export const tube = (parent, mat, top, bottom, h, x, y, z) => put(parent, new THREE.CylinderGeometry(top, bottom, h, 14), mat, x, y, z);
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

const UP = new THREE.Vector3(0, 1, 0);
/** A rod from one point to another. */
export function rod(parent, mat, r, ax, ay, az, bx, by, bz, tip = r) {
  const dir = new THREE.Vector3(bx - ax, by - ay, bz - az);
  const len = dir.length();
  const m = put(parent, new THREE.CylinderGeometry(tip, r, len, 8), mat, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  m.quaternion.setFromUnitVectors(UP, dir.divideScalar(len));
  return m;
}

/** A small painted texture; null where there is no canvas. */
export function painted(w, h, paint) {
  const canvas = globalThis.document?.createElement?.('canvas');
  const ctx = canvas?.getContext?.('2d');
  if (!ctx) return null;
  canvas.width = w;
  canvas.height = h;
  paint(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
export function paintedMat(w, h, paint, roughness = 0.6) {
  const map = painted(w, h, paint);
  return new THREE.MeshStandardMaterial(map ? { map, roughness } : { color: 0xffffff, roughness });
}
