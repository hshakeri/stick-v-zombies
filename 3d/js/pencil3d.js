// ============================================================================
// The pencil's work as solid objects for the 3D edition: lines are ribbons with
// a top to walk on, springs are coils, a page stands behind whoever is stuck on
// it. The door and the scraps are pictures painted by pencil_art.js.
// ============================================================================
import * as THREE from '../lib/three.module.min.js';
import { to3DX, to3DY, to3DZ, WORLD_TO_3D } from './arena3d_shared.js?v=2.2';
import { LINE, lineAlpha, paintDoor, paintScrap } from './pencil_art.js?v=1.3';
import { DOOR, REACH_Z, pencil } from './pencil.js?v=1.3';

const THICK = 9;
const TOP = new THREE.Color('#ffb04a');
const SIDE = new THREE.Color('#c4590c');
const EDGE = new THREE.Color('#ffe3a8');
const DOOR_Z = -120;          // behind the fighters, clear of the floor's middle
const DOOR_W = 340;           // the painted picture, in px of the arena
const DOOR_H = 300;

/** A box swept along points: { x, y } in arena px, the walking surface on top. */
export function ribbon(pts, depth = REACH_Z * 2, thick = THICK) {
  const half = depth / 2;
  const n = pts.length;
  const pos = [];
  const col = [];
  const rim = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    // The side away from the feet: down for a floor, whatever way it was drawn.
    let nx = -(b.y - a.y) / len;
    let ny = (b.x - a.x) / len;
    if (ny < -0.01 || (Math.abs(ny) <= 0.01 && nx < 0)) { nx = -nx; ny = -ny; }
    rim.push([pts[i].x, pts[i].y, pts[i].x + nx * thick, pts[i].y + ny * thick]);
  }
  const put = (x, y, z, c) => {
    pos.push(to3DX(x), to3DY(y), to3DZ(z));
    col.push(c.r, c.g, c.b);
  };
  const quad = (p, q, r, s, c) => { for (const v of [p, q, r, p, r, s]) put(v[0], v[1], v[2], c); };
  const lip = Math.min(7, half / 3);
  for (let i = 1; i < n; i++) {
    const [ax, ay, au, av] = rim[i - 1];
    const [bx, by, bu, bv] = rim[i];
    quad([ax, ay, half - lip], [bx, by, half - lip], [bx, by, -half + lip], [ax, ay, -half + lip], TOP);
    for (const z of [half - lip, -half]) quad([ax, ay, z + lip], [bx, by, z + lip], [bx, by, z], [ax, ay, z], EDGE);
    quad([au, av, half], [bu, bv, half], [bx, by, half], [ax, ay, half], SIDE);
    quad([au, av, -half], [bu, bv, -half], [bx, by, -half], [ax, ay, -half], SIDE);
    quad([au, av, half], [bu, bv, half], [bu, bv, -half], [au, av, -half], SIDE);
  }
  for (const [x, y, u, v] of [rim[0], rim[n - 1]]) quad([x, y, half], [x, y, -half], [u, v, -half], [u, v, half], SIDE);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

function shapeGeometry(points, minX, maxY, w, h) {
  const shape = new THREE.Shape(points.map((p) => new THREE.Vector2(to3DX(p.x), to3DY(p.y))));
  const geo = new THREE.ShapeGeometry(shape);
  const at = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < at.count; i++) uv.setXY(i, (at.getX(i) - to3DX(minX)) / (w * WORLD_TO_3D), (at.getY(i) - to3DY(maxY)) / (h * WORLD_TO_3D));
  return geo;
}

function picture(w, h, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const redraw = (...args) => {
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    paint(ctx, ...args);
    texture.needsUpdate = true;
  };
  return { texture, redraw };
}

const solid = () => new THREE.MeshBasicMaterial({ toneMapped: false, vertexColors: true, side: THREE.DoubleSide, transparent: true });

export class Pencil3D {
  constructor(parent) {
    this.group = new THREE.Group();
    this.group.visible = false;
    parent.add(this.group);
    this.made = new Map(); // what is drawn -> { root, update }
    this.strokeMesh = null;
    this.strokePoints = 0;
  }

  sync(time, reduced = false) {
    const live = new Set();
    const show = (key, build) => {
      let it = this.made.get(key);
      if (!it) {
        it = build();
        this.group.add(it.root);
        this.made.set(key, it);
      }
      it.update?.();
      live.add(key);
    };
    if (pencil.on) {
      for (const line of pencil.lines) show(line, () => this.line(line));
      for (const s of pencil.springs) show(s, () => this.spring(s));
      for (const p of pencil.pages) show(p, () => this.page(p));
      for (const s of pencil.scraps) show(s, () => this.scrap(s, () => time, reduced));
      if (pencil.door) show(pencil.door, () => this.door(pencil.door));
    }
    this.time = time;
    this.reduced = reduced;
    for (const [key, it] of this.made) {
      if (live.has(key)) continue;
      this.drop(it.root);
      this.made.delete(key);
    }
    this.syncStroke();
    this.group.visible = this.made.size > 0 || this.strokeMesh !== null;
  }

  drop(root) {
    this.group.remove(root);
    root.traverse((o) => {
      o.geometry?.dispose?.();
      o.material?.map?.dispose?.();
      o.material?.dispose?.();
    });
  }

  /** The line under the pencil grows as it is drawn. */
  syncStroke() {
    const s = pencil.on ? pencil.stroke : null;
    if (!s || s.len < 4) {
      if (this.strokeMesh) this.drop(this.strokeMesh);
      this.strokeMesh = null;
      this.strokePoints = 0;
      return;
    }
    if (s.len === this.strokePoints) return;
    this.strokePoints = s.len;
    const geo = ribbon([...s.pts, s.tip]);
    if (!this.strokeMesh) {
      this.strokeMesh = new THREE.Mesh(geo, solid());
      this.strokeMesh.frustumCulled = false;
      this.group.add(this.strokeMesh);
    } else {
      this.strokeMesh.geometry.dispose();
      this.strokeMesh.geometry = geo;
    }
    this.strokeMesh.position.z = to3DZ(s.z);
  }

  line(line) {
    const root = new THREE.Mesh(ribbon(line.pts), solid());
    root.position.z = to3DZ(line.z);
    return { root, update: () => { root.material.opacity = lineAlpha(line); } };
  }

  spring(s) {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 8;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.46, i / 60, Math.sin(a) * 0.46));
    }
    const root = new THREE.Group();
    const coil = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 72, 0.075, 6),
      new THREE.MeshBasicMaterial({ toneMapped: false, color: LINE })
    );
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 18), new THREE.MeshBasicMaterial({ toneMapped: false, color: '#ffe3a8' }));
    root.add(coil, lid);
    root.position.set(to3DX(s.x), to3DY(s.y), to3DZ(s.z));
    return {
      root,
      update: () => {
        const tall = Math.max(0.05, Math.min(1, s.age / 0.1) * (1 - 0.65 * s.press) * 0.8 * Math.min(1, s.life / 0.3));
        coil.scale.y = tall;
        lid.position.y = tall + 0.06;
      }
    };
  }

  page(p) {
    const w = p.maxX - p.minX;
    const h = p.maxY - p.minY;
    const { texture, redraw } = picture(256, 256, (ctx) => {
      ctx.fillStyle = '#fff8d8';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#bcdfe9';
      for (let y = 20; y < 256; y += 24) ctx.fillRect(0, y, 256, 3);
      ctx.fillStyle = '#e58a85';
      ctx.fillRect(22, 0, 3, 256);
    });
    redraw();
    const root = new THREE.Group();
    const sheet = new THREE.Mesh(shapeGeometry(p.shape, p.minX, p.maxY, w, h),
      new THREE.MeshBasicMaterial({ toneMapped: false, map: texture, side: THREE.DoubleSide, transparent: true }));
    sheet.position.z = to3DZ((p.z || 0) - 60);
    const edge = new THREE.Mesh(ribbon([...p.shape, p.shape[0]], 124, 10), solid());
    edge.position.z = to3DZ(p.z || 0);
    root.add(sheet, edge);
    return {
      root,
      update: () => {
        const a = Math.max(0, Math.min(1, p.left / 0.25));
        sheet.material.opacity = 0.9 * a;
        edge.material.opacity = a;
      }
    };
  }

  scrap(s) {
    const { texture, redraw } = picture(96, 96, (ctx) => {
      ctx.setTransform(2, 0, 0, 2, 48, 48);
      paintScrap(ctx);
    });
    redraw();
    const root = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6),
      new THREE.MeshBasicMaterial({ toneMapped: false, map: texture, transparent: true, side: THREE.DoubleSide }));
    return {
      root,
      update: () => {
        const t = this.reduced ? 0 : this.time || 0;
        root.position.set(to3DX(s.x), to3DY(s.y) + 0.14 * Math.sin(t * 2.4 + s.x), to3DZ(s.z));
        root.rotation.y = 0.5 * Math.sin(t * 1.3 + s.x);
      }
    };
  }

  door(d) {
    const { texture, redraw } = picture(DOOR_W * 2, DOOR_H * 2, (ctx, time) => {
      ctx.setTransform(2, 0, 0, 2, DOOR_W, (DOOR_H - 44) * 2);
      paintDoor(ctx, d, time, this.reduced);
    });
    const root = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W * WORLD_TO_3D, DOOR_H * WORLD_TO_3D),
      new THREE.MeshBasicMaterial({ toneMapped: false, map: texture, transparent: true, depthWrite: false }));
    let last = '';
    return {
      root,
      update: () => {
        // It is only repainted while something on it moves.
        const state = `${d.state}|${d.sides}|${d.grow.toFixed(2)}|${d.last.toFixed(2)}|${d.state === 'open' ? Math.min(d.t, 0.6).toFixed(2) : ''}|`
          + (d.state === 'ask' && !this.reduced ? Math.floor((this.time || 0) * 15) : '');
        if (state !== last) redraw(this.time || 0);
        last = state;
        root.position.set(to3DX(d.x), to3DY(pencil.groundY - DOOR.lift) + (DOOR_H / 2 - 44) * WORLD_TO_3D, to3DZ((d.z ?? 0) + DOOR_Z));
      }
    };
  }
}
