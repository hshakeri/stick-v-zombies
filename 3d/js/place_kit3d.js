// What the scenery of our own places is put together with (places3d.js, rooms3d_a.js,
// rooms3d_b.js): flat things cut out of card, soft light, extruded outlines, cords, and
// fuse(), which makes one mesh of everything that shares a material.
import * as THREE from '../lib/three.module.min.js';
import { getVoxelTexture } from './textures3d.js?v=12.1';
import { painted, put } from './rig_kit3d.js?v=1.0';
import { at } from './pen.js?v=1.1';

export const PX = 1 / 34; // one unit of a drawing
export const TAU = Math.PI * 2;
export const BACK = -11.6;

/** A flat thing cut out of card. The drawing gets `scale` pixels for each of its units. */
export function cutout(parent, w, h, draw, x, y, z, scale = 2, glows = false) {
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
export function halo(parent, color, size, x, y, z, opacity) {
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
export const tiled = (kind, u, v, roughness = 0.7) => new THREE.MeshStandardMaterial({ map: getVoxelTexture(kind, u, v), roughness });
/** Triangles from corner lists, flat shaded. */
export function triangles(points) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g;
}
/** A round plate that faces the player. */
export function plate(parent, mat, r, depth, z) {
  const m = put(parent, new THREE.CylinderGeometry(r, r, depth, 40), mat, 0, 0, z);
  m.rotation.x = Math.PI / 2;
  return m;
}

/** Makes one mesh of all the parts of a group that share a material: fewer draw calls. */
export function fuse(g) {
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
/** A drawn thing that stands on the floor: draw(c) has its foot at (0, 0), `w` wide, `h` high. */
export const upright = (parent, w, h, draw, x, z, scale = 1.6, glows = false) =>
  cutout(parent, w + 12, h + 12, (c) => at(c, w / 2 + 6, h + 6, draw), x, h * PX / 2, z, scale, glows);
/** An outline through [x, y] pairs in drawing units (up is positive here), some way deep. Holes are outlines too. */
export function carve(parent, mat, points, depth, x, y, z, ...holes) {
  const trace = (path, pts) => pts.forEach(([px, py], i) => path[i ? 'lineTo' : 'moveTo'](px * PX, py * PX));
  const outline = new THREE.Shape();
  trace(outline, points);
  for (const pts of holes) {
    const hole = new THREE.Path();
    trace(hole, pts);
    outline.holes.push(hole);
  }
  return put(parent, new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false }), mat, x, y, z);
}
/** The outline of an arch, `w` wide and `h` high, for carve(). */
export function arch(w, h, steps = 14) {
  const r = w / 2;
  const pts = [[-r, 0]];
  for (let i = 0; i <= steps; i++) pts.push([-Math.cos((i / steps) * Math.PI) * r, h - r * 0.96 + Math.sin((i / steps) * Math.PI) * r * 0.96]);
  pts.push([r, 0]);
  return pts;
}
/** The same as a frame with nothing under it: a gate, a furnace. */
export const archway = (w, h, innerW, innerH) => [...arch(w, h), ...arch(innerW, innerH).reverse()];
/** A rounded rectangle around (0, 0), for carve(). */
export function rounded(w, h, r, steps = 5) {
  const pts = [];
  for (let k = 0; k < 4; k++) {
    const cx = (k === 0 || k === 3 ? 1 : -1) * (w / 2 - r);
    const cy = (k < 2 ? 1 : -1) * (h / 2 - r);
    for (let i = 0; i <= steps; i++) {
      const a = (k + i / steps) * Math.PI / 2;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}
/** A cord or a root through points in space. */
export function cord(parent, mat, r, points, steps = 26) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return put(parent, new THREE.TubeGeometry(curve, steps, r, 7), mat);
}
