// ============================================================================
// The shaped rooms (room_shapes.js) in the 3D arena, apart from their platforms:
// stairs that are not there yet, rising draughts, shelves that slide apart, and
// what fills a room from below.
// ============================================================================
import * as THREE from '../lib/three.module.min.js';
import { WORLD_TO_3D, to3DX, to3DY } from './arena3d_shared.js?v=2.9';
import { getVoxelTexture } from './textures3d.js?v=11.8';
import { stageRules } from './stage_rules.js?v=1.8';
import { DRAWER, TIDE_LEVEL, drawers, inTide, tideHeight } from './shape_art.js?v=1.0';

const FLOOR = 62;                 // the arena's floor, in 3D units
const DEPTH = 26;
const SHELF = 800;                // px
const HIGH = 740;
const STRIPS = 10;                // paper strips in one draught

function drawn(w, h, scale, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  paint(ctx, w, h);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export class RoomShapes3D {
  constructor(parent, sm) {
    this.group = new THREE.Group();
    this.group.name = 'roomShape';
    parent.add(this.group);
    this.ghosts = [];
    this.strips = [];
    this.shelves = null;
    this.tide = null;
    for (const p of sm.platforms) if (p.stairs) this.ghost(p);
    for (const d of sm.draughts || []) this.draught(d);
    for (const g of sm.gaps || []) this.rim(g);
    if (sm.walls) this.shelf();
  }

  /** The outline of stairs somebody will draw later. */
  ghost(p) {
    const box = new THREE.BoxGeometry(p.width * WORLD_TO_3D, p.height * WORLD_TO_3D, (p.deep || 260) * WORLD_TO_3D);
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: 0xfff6dc, transparent: true, opacity: 0.75 }));
    box.dispose();
    lines.position.set(to3DX(p.x), to3DY(p.y - p.height / 2), 0);
    this.group.add(lines);
    this.ghosts.push({ lines, p });
  }

  /** The edge of a cloud, so that a gap is seen from afar. */
  rim(g) {
    this.lip ||= { blue: new THREE.MeshStandardMaterial({ color: 0x4a5594, roughness: 0.7 }), white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }) };
    for (const [x, dir] of [[g.minX, -1], [g.maxX, 1]]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, DEPTH - 0.6), this.lip.blue);
      line.position.set(to3DX(x) + dir * 0.08, 0.05, 0);
      const puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.85, 12, 9), this.lip.white, 20);
      const m = new THREE.Matrix4();
      for (let i = 0; i < 20; i++) puffs.setMatrixAt(i, m.makeTranslation(to3DX(x) + dir * 0.2, -0.95 - (i % 3) * 0.2, -DEPTH / 2 + 0.9 + i * 1.27));
      this.group.add(line, puffs);
    }
  }

  draught(d) {
    const high = (-d.top + 40) * WORLD_TO_3D;
    const r = d.half * WORLD_TO_3D;
    const x = to3DX(d.x);
    const map = drawn(4, 64, 1, (c) => {
      const light = c.createLinearGradient(0, 0, 0, 64);
      light.addColorStop?.(0, 'rgba(255, 255, 255, 0)');
      light.addColorStop?.(1, 'rgba(255, 255, 255, 0.75)');
      c.fillStyle = light;
      c.fillRect(0, 0, 4, 64);
    });
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, high, 20, 1, true),
      new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })
    );
    beam.position.set(x, high / 2, 0);
    const grate = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.25, r + 0.35, 0.16, 20), new THREE.MeshStandardMaterial({ color: 0x8fb8cc, roughness: 0.5 }));
    grate.position.set(x, 0.08, 0);
    const slot = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.2, r - 0.2, 0.06, 20), new THREE.MeshStandardMaterial({ color: 0x2f5468, roughness: 0.8 }));
    slot.position.set(x, 0.15, 0);
    this.group.add(beam, grate, slot);
    this.paper ||= new THREE.PlaneGeometry(0.62, 0.34);
    this.inks ||= [0xffffff, 0xff7a59, 0xffffff, 0xffc93c, 0x7ed957].map((color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    for (let i = 0; i < STRIPS; i++) {
      const strip = new THREE.Mesh(this.paper, this.inks[i % this.inks.length]);
      this.group.add(strip);
      this.strips.push({ strip, i, x, r, high });
    }
  }

  shelf() {
    const w = SHELF * WORLD_TO_3D;
    const h = HIGH * WORLD_TO_3D;
    const map = drawn(264, DRAWER * 3, 1.5, drawers);
    const face = (rx, ry) => {
      const m = map.clone();
      m.repeat.set(rx, ry);
      m.needsUpdate = true;
      return new THREE.MeshStandardMaterial({ map: m, roughness: 0.75 });
    };
    const rows = HIGH / (DRAWER * 3);
    const side = face(DEPTH / WORLD_TO_3D / 264, rows);
    const front = face(SHELF / 264, rows);
    const wood = new THREE.MeshStandardMaterial({ color: 0x2a3d4c, roughness: 0.9 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xd9ae52, roughness: 0.35, metalness: 0.4 });
    this.shelves = [-1, 1].map((dir) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, DEPTH - 1), [side, side, wood, wood, front, wood]);
      body.position.set(dir * w / 2, h / 2, 0);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.4, h, 0.5), brass);
      edge.position.set(dir * 0.1, h / 2, DEPTH / 2 - 0.5);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, DEPTH - 1), brass);
      foot.position.set(dir * 0.1, 0.17, 0);
      g.add(body, edge, foot);
      this.group.add(g);
      return g;
    });
  }

  /** Lava or blank paper, as high as the rule says. */
  fill(kind) {
    this.tide?.box.removeFromParent();
    this.tide?.line.removeFromParent();
    const lava = kind === 'lava';
    const map = lava ? getVoxelTexture('lava', 18, 8) : null;
    const body = new THREE.MeshStandardMaterial({
      map, color: lava ? 0xff7a2a : 0xfaf6ec, emissive: lava ? 0xff4400 : 0xfaf6ec, emissiveIntensity: lava ? 0.7 : 0.45,
      roughness: 0.6, transparent: true, opacity: lava ? 0.84 : 0.93
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(FLOOR + 1, 1, DEPTH + 1), body);
    box.renderOrder = 2;
    const shape = new THREE.BoxGeometry(FLOOR + 1.1, 0.02, DEPTH + 1.1);
    const line = new THREE.LineSegments(new THREE.EdgesGeometry(shape), new THREE.LineBasicMaterial({ color: lava ? 0xffb02e : 0xff9cb8, transparent: true }));
    shape.dispose();
    // A sheet at the height it is going to reach
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR, DEPTH), new THREE.MeshBasicMaterial({ color: lava ? 0xffb02e : 0xff9cb8, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
    sheet.rotation.x = -Math.PI / 2;
    line.add(sheet);
    this.group.add(box, line);
    this.tide = { kind, box, line, sheet };
  }

  step(sm, t, reduced = false) {
    for (const g of this.ghosts) g.lines.visible = g.p.off === true;
    for (const s of this.strips) {
      const k = ((reduced ? 0 : t * 0.42) + s.i / STRIPS) % 1;
      const turn = t * 1.6 + s.i * 2.1;
      s.strip.position.set(s.x + Math.cos(turn) * s.r * 0.6, k * s.high, Math.sin(turn) * s.r * 0.6);
      s.strip.rotation.set(turn * 0.7, turn, 0.4);
      s.strip.scale.setScalar(Math.max(0.01, Math.sin(k * Math.PI)));
    }
    if (this.shelves && sm.walls) {
      this.shelves[0].position.x = to3DX(sm.walls.left);
      this.shelves[1].position.x = to3DX(sm.walls.right);
      this.shelves[0].visible = this.shelves[1].visible = sm.walls.right < 975;
    }
    let zone = null;
    for (const z of stageRules.zones) if (z.level >= TIDE_LEVEL) zone = z;
    if (zone && this.tide?.kind !== zone.kind) this.fill(zone.kind);
    if (!this.tide) return;
    const { box, line } = this.tide;
    box.visible = Boolean(zone);
    line.visible = zone?.warn > 0;
    if (!zone) return;
    const wave = reduced || zone.warn > 0 ? 0 : Math.sin(t * 2.6) * 0.07;
    const high = Math.max(0.03, tideHeight(zone) * WORLD_TO_3D + wave);
    const full = zone.kind === 'lava' ? 0.84 : 0.93;
    const want = inTide(zone, stageRules.player, stageRules.groundY) ? 0.4 : full;
    box.material.opacity += (want - box.material.opacity) * 0.12;
    box.scale.y = high;
    box.position.set(0, high / 2 + 0.02, 0);
    line.position.y = zone.level * WORLD_TO_3D;
    line.material.opacity = reduced ? 0.9 : 0.6 + 0.4 * Math.sin(t * (6 + 14 * (1 - zone.warn / zone.full)));
  }
}
