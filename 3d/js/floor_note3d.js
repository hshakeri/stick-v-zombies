// The mission note of the 3D edition: a sheet taped to the floor in front of both doors. The
// far wall is full of scenery and mostly out of the picture; the floor by a door is always
// free and always in view, on a phone held upright too.
//
// A camera that stands low and far away squashes what lies on the floor, so the sheet is
// stretched away from the camera until it looks right, as letters on a road are.
import * as THREE from '../lib/three.module.min.js';
import { missionNote } from './mission_note.js?v=1.0';
import { painted } from './rig_kit3d.js?v=1.0';
import { to3DX, to3DZ } from './arena3d_shared.js?v=3.6';

const WIDTH = 6.2;       // of the paper
const FAR_EDGE = 1.1;    // just in front of the fighter's feet
const FAR_EDGE_TABLET = -0.5; // held upright, a tablet has the bar with the friends right below them
const MARGIN = 18;       // room for the tape, in units of the drawing
const LOOKS = 0.72;      // how much of its true height is left to the eye
const DETAIL = 3.2;

/** How far the sheet reaches towards the camera so that it looks LOOKS as high as it is. */
export function noteDepth(ratio, distance, height, edge = FAR_EDGE) {
  const far = distance - edge;
  const near = far * Math.max(0.5, 1 - (LOOKS * ratio * WIDTH) / height);
  return Math.min(far - near, 10.6);
}

export class FloorNotes3D {
  constructor(parent, stages) {
    this.sheets = [];
    this.note = missionNote(stages);
    if (!this.note) return;
    const { w, h } = this.note;
    const size = [Math.ceil((w + 2 * MARGIN) * DETAIL), Math.ceil((h + 2 * MARGIN) * DETAIL)];
    const map = painted(...size, (c) => this.paint(c));
    if (!map) return;
    map.anisotropy = 8;
    this.map = map;
    const mat = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 });
    for (const [door, inward] of [[stages.entranceDoor, 2.1], [stages.exitDoor, -2.6]]) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      mesh.name = 'missionNote';
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(to3DX(door.x) + inward, 0.012, 0);
      mesh.receiveShadow = true;
      mesh.renderOrder = -1; // under every ring and shadow on the floor
      parent.add(mesh);
      this.sheets.push(mesh);
    }
    this.fit(14.8, 3.95);
  }

  paint(c) {
    c.save();
    c.scale(DETAIL, DETAIL);
    c.translate(MARGIN, MARGIN);
    this.note.draw(c, true);
    c.restore();
  }

  /** The lettering of the game may arrive after the sheet was drawn. */
  repaint() {
    const c = this.map?.image?.getContext?.('2d');
    if (!c) return;
    c.clearRect(0, 0, this.map.image.width, this.map.image.height);
    this.paint(c);
    this.map.needsUpdate = true;
  }

  /** Called every frame with where the camera rests: how far from the fighter and how high. */
  fit(distance, height, upright = false) {
    if (!this.sheets.length || (distance === this.distance && height === this.height && upright === this.upright)) return;
    this.upright = upright;
    this.distance = distance;
    this.height = height;
    const { w, h } = this.note;
    const edge = upright && distance < 20 ? FAR_EDGE_TABLET : FAR_EDGE;
    const depth = noteDepth(h / w, distance, height, edge);
    const tape = 1 + (2 * MARGIN) / h;
    for (const mesh of this.sheets) {
      mesh.scale.set(WIDTH * (1 + (2 * MARGIN) / w), depth * tape, 1);
      mesh.position.z = edge + depth / 2;
    }
  }

  /** A sheet goes with the floor it lies on. */
  setHoles(holes) {
    for (const mesh of this.sheets) {
      const x = mesh.scale.x / 2;
      const z = mesh.scale.y / 2;
      const { position: p } = mesh;
      mesh.visible = !holes.some((hole) => to3DX(hole.maxX) > p.x - x && to3DX(hole.minX) < p.x + x && to3DZ(hole.maxZ) > p.z - z && to3DZ(hole.minZ) < p.z + z);
    }
  }
}
