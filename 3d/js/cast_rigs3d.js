// Bosses of our own, in 3D: the Titan (5), Director Kaboom (15), the Giant Cat (16), Foldwing (19),
// The Light Sleeper (21), Old Tock (22), The Long Error (26) and Nobody (25, secret). The 2D drawings are
// in 2d/cast2d.js. A rig faces +Z, stands on y = 0 and is moved by update(state) alone.
import * as THREE from '../lib/three.module.min.js';
import { ball, box, group, lit, matte, paintedMat, put, rod, tube } from './rig_kit3d.js?v=1.0';
import { SCREEN_H, SCREEN_W, paintScreen, screenKey } from './titan_pose.js?v=1.2';

const INK = 0x1a1c2e;
const PAPER = 0xfff6dc;
const unit = (v) => (v > 0 ? Math.min(1, v) : 0);
const flinchOf = (state) => unit((state.flinchTimer || 0) / 0.18);
const walks = (state) => state.pose === 'zombie_walk' || state.pose === 'run' || state.pose === 'walk';
function glow(mat, hex, strength) {
  mat.emissive.setHex(hex);
  mat.emissiveIntensity = strength;
}
/** Hurt, frozen or in its second act: how the big surfaces of a rig light up. */
function mood(rig, mat, state, rage, quiet = 0x000000) {
  if (state.hitFlash || rig._flashOn) return; // rig_feel3d owns them while a hit flashes
  if (state.isHurt) glow(mat, 0xffffff, 0.45);
  else if (state.isFrozen) glow(mat, 0x38bdf8, 0.45);
  else if (state.isAwakened) glow(mat, rage, 0.22 + Math.sin((state.animTimer || 0) * 10) * 0.1);
  else glow(mat, quiet, quiet ? 0.12 : 0);
}
function eye(parent, x, y, z, r, white, pupil) {
  const g = group(parent, x, y, z);
  const ball1 = ball(g, white, r);
  ball1.scale.z = 0.55;
  const dot = ball(g, pupil, r * 0.44, r * 0.18, 0, r * 0.5);
  dot.scale.z = 0.4;
  return g;
}

// --- 15. Director Kaboom ------------------------------------------------------------
export class DirectorKaboomRig3D {
  constructor() {
    this.root = new THREE.Group();
    this.shellMat = matte(0x4b3a6e, 0.38, 0.2);
    const dark = matte(0x2b2140, 0.6);
    const ink = matte(INK, 0.6);
    const white = matte(0xffffff, 0.35);
    const red = matte(0xe8452c, 0.7);
    const teal = matte(0x2bb3a3, 0.65);
    const gold = matte(0xffc24a, 0.4, 0.2);
    const stripes = paintedMat(128, 16, (c, w, h) => {
      c.fillStyle = '#f4f6ff';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#1a1c2e';
      for (let i = -1; i < 6; i++) {
        c.beginPath();
        c.moveTo(i * 26, h);
        c.lineTo(i * 26 + 13, h);
        c.lineTo(i * 26 + 27, 0);
        c.lineTo(i * 26 + 14, 0);
        c.fill();
      }
    });
    const slate = paintedMat(128, 48, (c, w, h) => {
      c.fillStyle = '#23263a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffffff';
      c.font = "400 23px 'Bungee', Impact, sans-serif";
      c.textAlign = 'center';
      c.fillText('TAKE 2', w / 2, 33);
    });

    this.legL = group(this.root, -0.72, 0.9, 0);
    this.legR = group(this.root, 0.72, 0.9, 0);
    for (const leg of [this.legL, this.legR]) {
      tube(leg, dark, 0.26, 0.26, 0.7, 0, -0.3, 0);
      box(leg, matte(0xff6b4a, 0.55), 0.62, 0.34, 1, 0, -0.73, 0.16);
    }

    this.body = group(this.root, 0, 2.3, 0);
    ball(this.body, this.shellMat, 1.72);
    const collar = put(this.body, new THREE.TorusGeometry(1.42, 0.2, 8, 22), teal, 0, -0.88, 0);
    collar.rotation.x = Math.PI / 2;
    const tail = box(this.body, teal, 0.36, 1, 0.14, 0.7, -1.25, 1.18);
    tail.rotation.z = -0.3;

    this.head = group(this.body);
    for (const side of [-1, 1]) {
      eye(this.head, side * 0.56, 0.62, 1.42, 0.42, white, ink);
      const brow = box(this.head, dark, 0.78, 0.15, 0.2, side * 0.54, 1.12, 1.44);
      brow.rotation.z = side * 0.32;
    }
    // His mouth
    const board = group(this.head, 0, -0.42, 1.62);
    board.rotation.x = 0.16;
    box(board, slate, 2, 0.78, 0.14, 0, -0.32, 0);
    box(board, stripes, 2, 0.26, 0.17, 0, 0.16, 0);
    this.clap = group(board, -1, 0.32, 0);
    box(this.clap, stripes, 2, 0.26, 0.17, 1, 0.1, 0);
    // Beret, and the fuse for a stalk
    const beret = ball(this.head, red, 1.22, -0.12, 1.42, -0.1);
    beret.scale.y = 0.42;
    beret.rotation.z = 0.12;
    this.fuse = group(this.head, 0, 1.85, 0);
    const cord = matte(0xc9a06a, 0.8);
    rod(this.fuse, cord, 0.08, 0, 0, 0, -0.06, 0.62, 0);
    rod(this.fuse, cord, 0.08, -0.06, 0.62, 0, 0.32, 1.02, 0);
    rod(this.fuse, cord, 0.08, 0.32, 1.02, 0, 0.7, 1.42, 0);
    this.spark = group(this.head, 0.7, 3.27, 0);
    put(this.spark, new THREE.OctahedronGeometry(0.42), lit(0xff6b2e, 0.5), 0, 0, 0, false);
    put(this.spark, new THREE.OctahedronGeometry(0.27), lit(0xffb02e), 0, 0, 0, false).rotation.set(0.6, 0.7, 0);
    put(this.spark, new THREE.OctahedronGeometry(0.14), lit(0xfff3c4), 0, 0, 0, false);

    // Left hand: the script. Right hand: the megaphone.
    this.script = group(this.body, -1.5, 0.1, 0.2);
    rod(this.script, this.shellMat, 0.15, 0, 0, 0, -0.62, -0.3, 0.5);
    rod(this.script, this.shellMat, 0.15, -0.62, -0.3, 0.5, -0.66, 0.36, 0.72);
    const sheet = box(this.script, matte(PAPER, 0.8), 0.9, 1.15, 0.05, -0.7, 0.86, 0.76);
    sheet.rotation.set(-0.2, 0.25, 0.14);
    this.megaphone = group(this.body, 1.5, 0.1, 0.2);
    rod(this.megaphone, this.shellMat, 0.15, 0, 0, 0, 0.52, -0.1, 0.66);
    ball(this.megaphone, white, 0.24, 0.52, -0.06, 0.74);
    const cone = tube(this.megaphone, gold, 0.72, 0.18, 1.3, 0.52, 0.2, 1.42);
    cone.rotation.x = Math.PI / 2 - 0.16;
    const inside = tube(this.megaphone, matte(0xd98a2b, 0.6), 0.6, 0.6, 0.04, 0.52, 0.31, 2.08);
    inside.rotation.x = Math.PI / 2 - 0.16;
  }

  update(state = {}) {
    const t = state.animTimer || 0;
    const swell = unit(state.swellScale);
    const phase = unit(state.actionPhase);
    const flinch = flinchOf(state);
    const step = walks(state) ? Math.sin(t * 7) * 0.5 : 0;
    this.legL.rotation.x = step;
    this.legR.rotation.x = -step;
    const pulse = swell > 0 ? 1 + swell * (0.14 + 0.06 * Math.sin(t * 28)) : 1;
    this.body.scale.set(pulse, 1 + swell * 0.08, pulse);
    this.body.rotation.x = -flinch * 0.24;
    this.body.position.y = 2.3 + Math.abs(step) * 0.14 + Math.sin(t * 2.4) * 0.04;
    this.head.rotation.y = Math.sin(t * 1.7) * 0.1;
    this.clap.rotation.z = 0.12 + phase * 0.5 + Math.max(0, Math.sin(t * 2.3)) * 0.06;
    this.megaphone.rotation.x = -0.3 + phase * -0.45;
    this.megaphone.rotation.z = phase * 0.2;
    this.script.rotation.z = Math.sin(t * 3) * 0.06;
    // The fuse is as long as there is time left
    const left = state.actionKind === 'kaboom_blast' ? 1 - Math.max(phase, swell * 0.2) * 0.92 : 1;
    this.fuse.scale.setScalar(left);
    this.spark.position.set(0.7 * left, 1.85 + 1.42 * left, 0);
    const s = 1 + Math.sin(t * 31) * 0.16 + (1 - left) * 0.8;
    this.spark.scale.setScalar(s);
    this.spark.rotation.set(t * 5, t * 7, 0);
    mood(this, this.shellMat, state, 0xb93a1c);
  }
}

// --- 16. The Giant Cat ------------------------------------------------------------------
const Y_UP = new THREE.Vector3(0, 1, 0);
const reachTo = new THREE.Vector3();
/** Lays a one-unit tube from a to b. */
function reach(mesh, ax, ay, az, b) {
  reachTo.set(b.x - ax, b.y - ay, b.z - az);
  const len = Math.max(0.01, reachTo.length());
  mesh.position.set(ax, ay, az).addScaledVector(reachTo, 0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(Y_UP, reachTo.divideScalar(len));
}
/** What the pose looks like when only the action is known (previews and tests). */
function catStance(state) {
  const k = unit(state.actionPhase);
  const swipe = state.actionKind === 'cat_swipe';
  return {
    t: state.animTimer || 0, walk: walks(state) ? (state.animTimer || 0) * 9 : 0, awake: 0.8, cross: 0.3, chonk: 0,
    coil: unit(state.coilCharge), raise: swipe ? Math.sin(k * Math.PI) : 0, strike: swipe ? k : 0, stretch: 0, yell: swipe ? k : 0, mask: 0, facing: 0, dizzy: false
  };
}
export class GiantCatRig3D {
  constructor() {
    this.root = new THREE.Group();
    this.furMat = matte(0xef8a3a, 0.85);
    const dark = matte(0xc2602a, 0.85);
    const cream = matte(0xfff0d7, 0.85);
    const ink = matte(INK, 0.5);
    const pink = matte(0xff8fa8, 0.5);
    const red = matte(0xd93a4a, 0.55);
    const gold = matte(0xffd23e, 0.3, 0.4);
    const blue = matte(0x5f6fd6, 0.6);
    // The coat: u runs around the cat (the back is at three quarters), v from tail to chest
    this.coatMat = paintedMat(256, 128, (c, w, h) => {
      c.fillStyle = '#ef8a3a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#c2602a';
      for (const y of [34, 54, 74, 93]) {
        c.beginPath();
        c.moveTo(w * 0.53, y + 3);
        c.quadraticCurveTo(w * 0.75, y - 13, w * 0.97, y + 3);
        c.quadraticCurveTo(w * 0.75, y + 9, w * 0.53, y + 3);
        c.fill();
      }
      c.fillStyle = '#fff0d7';
      c.beginPath();
      c.ellipse(w * 0.25, h * 0.34, w * 0.13, h * 0.5, 0, 0, Math.PI * 2);
      c.fill();
    }, 0.85);

    this.body = group(this.root, 0, 1.95, -0.1);
    this.barrel = put(this.body, new THREE.SphereGeometry(1, 26, 18), this.coatMat);
    this.barrel.rotation.x = Math.PI / 2;
    this.haunches = [-1, 1].map((side) => {
      const h = ball(this.body, this.furMat, 0.95, side * 0.72, -0.42, -1.05);
      h.scale.set(0.62, 0.94, 1);
      for (const q of [-0.3, 0.16]) {
        const s = box(h, dark, 0.16, 0.5, 0.15, side * 0.86, 0.26, q);
        s.rotation.z = side * 0.3;
      }
      return h;
    });

    // The head
    this.look = 0;
    this.head = group(this.root, 0, 3.15, 1.75);
    const skull = ball(this.head, this.furMat, 1.16);
    skull.scale.set(1.1, 0.94, 0.94);
    const jaw = ball(this.head, cream, 0.62, 0, -0.5, 0.62);
    jaw.scale.set(1.1, 0.6, 0.84);
    for (const side of [-1, 1]) {
      ball(this.head, cream, 0.36, side * 0.25, -0.34, 0.98).scale.set(1, 0.8, 0.8);
      const ear = group(this.head, side * 0.78, 0.86, 0.02);
      ear.rotation.z = side * -0.34;
      put(ear, new THREE.ConeGeometry(0.46, 1, 14), this.furMat, 0, 0.2, 0).scale.z = 0.5;
      put(ear, new THREE.ConeGeometry(0.28, 0.68, 12), pink, 0, 0.13, 0.15).scale.z = 0.4;
      for (const q of [-1, 0, 1]) rod(this.head, ink, 0.022, side * 0.5, -0.32 - q * 0.08, 1.14, side * 1.56, -0.28 - q * 0.26, 1.2, 0.008);
      for (const y of [0.06, -0.24]) {
        const s = box(this.head, dark, 0.14, 0.13, 0.5, side * 1.2, y, 0.16);
        s.rotation.x = 0.2;
      }
    }
    for (const x of [-0.28, 0, 0.28]) {
      const s = box(this.head, dark, 0.13, 0.36, 0.1, x, 0.62, 0.86 - Math.abs(x) * 0.12);
      s.rotation.x = -0.56;
    }
    ball(this.head, pink, 0.17, 0, -0.16, 1.28).scale.set(1.15, 0.74, 0.7);
    this.eyeMat = lit(0xfff3a8);
    const lidMat = matte(0xcf6f2a, 0.85);
    this.eyes = [-1, 1].map((side) => {
      const g = group(this.head, side * 0.5, 0.16, 0.96);
      g.rotation.y = side * 0.36;
      const white = ball(g, this.eyeMat, 0.34);
      white.scale.z = 0.62;
      const rim = put(g, new THREE.TorusGeometry(0.335, 0.05, 8, 22), ink, 0, 0, 0.05);
      const pupil = ball(g, ink, 0.2, 0, 0, 0.17);
      pupil.scale.set(0.44, 1.12, 0.36);
      ball(g, lit(0xffffff), 0.055, 0.08, 0.13, 0.25).castShadow = false;
      const lid = group(g);
      const shell = put(lid, new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), lidMat);
      shell.scale.z = 0.76;
      rim.castShadow = false;
      return { pupil, lid };
    });
    this.smile = group(this.head, 0, -0.42, 1.24);
    for (const side of [-1, 1]) {
      const m = put(this.smile, new THREE.TorusGeometry(0.15, 0.03, 6, 10, Math.PI), ink, side * 0.15, 0, 0, false);
      m.rotation.z = Math.PI;
    }
    this.mouth = group(this.head, 0, -0.46, 1.02);
    ball(this.mouth, matte(0x7a1f36, 0.7), 0.36).scale.set(1, 1, 0.62);
    ball(this.mouth, pink, 0.2, 0, -0.16, 0.12).scale.set(1, 0.6, 0.6);
    for (const side of [-1, 1]) put(this.mouth, new THREE.ConeGeometry(0.07, 0.24, 8), matte(0xffffff, 0.3), side * 0.2, 0.16, 0.2).rotation.x = Math.PI;

    // The sleep mask, pushed up for now
    this.mask = group(this.head, 0, 0.92, 0.56);
    this.mask.rotation.set(-0.8, 0, 0.08);
    for (const side of [-1, 1]) {
      const pad = ball(this.mask, blue, 0.44, side * 0.36, 0, 0);
      pad.scale.set(1, 0.68, 0.3);
      const lash = put(this.mask, new THREE.TorusGeometry(0.18, 0.028, 6, 12, Math.PI), matte(0xdfe4ff, 0.6), side * 0.36, 0.02, 0.13, false);
      lash.rotation.z = Math.PI;
    }
    box(this.mask, blue, 0.3, 0.3, 0.18, 0, 0.04, 0);
    this.strap = put(this.head, new THREE.TorusGeometry(0.98, 0.06, 6, 30), ink, 0, 0.6, 0.02, false);

    // Collar and bell
    this.collar = group(this.root, 0, 2.4, 1.36);
    const band = put(this.collar, new THREE.TorusGeometry(0.94, 0.16, 10, 26), red);
    band.rotation.x = Math.PI / 2 + 0.52;
    this.bell = group(this.collar, 0, -0.7, 0.9);
    ball(this.bell, gold, 0.25);
    box(this.bell, ink, 0.05, 0.22, 0.06, 0, -0.1, 0.22);

    // Four legs: each tube is laid from the shoulder to the paw in every frame
    const limb = (x, z) => {
      const paw = group(this.root, x, 0.34, z);
      const pad = ball(paw, cream, 0.5, 0, -0.02, 0.1);
      pad.scale.set(0.92, 0.66, 1.2);
      if (z > 0) for (const q of [-0.14, 0.14]) box(paw, ink, 0.035, 0.2, 0.05, q, 0.02, 0.68);
      return paw;
    };
    this.pawFL = limb(-0.72, 1.45);
    this.pawFR = limb(0.72, 1.45);
    this.pawBL = limb(-0.8, -1.35);
    this.pawBR = limb(0.8, -1.35);
    this.legs = [this.pawFL, this.pawFR, this.pawBL, this.pawBR].map((paw, i) => ({
      paw, x: paw.position.x, z: paw.position.z, mesh: put(this.root, new THREE.CylinderGeometry(i < 2 ? 0.4 : 0.44, 0.33, 1, 14), this.furMat)
    }));
    this.claws = group(this.pawFR, 0, 0.02, 0.6);
    for (const q of [-0.26, 0, 0.26]) put(this.claws, new THREE.ConeGeometry(0.08, 0.5, 8), matte(0xffffff, 0.3), q, 0, 0.2).rotation.x = Math.PI / 2;

    // The tail: nine joints, each hanging on the last
    this.tail = group(this.root, 0, 2.1, -1.85);
    this.tail.rotation.x = -1.2;
    this.joints = [];
    for (let i = 0, on = this.tail; i < 9; i++) {
      const g = group(on, 0, i ? 0.4 : 0, 0);
      put(g, new THREE.CapsuleGeometry(0.27, 0.42, 3, 12), i > 6 ? dark : this.furMat, 0, 0.2, 0);
      this.joints.push(g);
      on = g;
    }
  }

  update(state = {}) {
    const p = state.cat || catStance(state);
    const t = p.t;
    const flinch = flinchOf(state);
    const wiggle = Math.sin(t * 24) * 0.1 * p.coil;
    const breath = Math.sin(t * 2.1);
    const step = Math.sin(p.walk);
    const air = p.stretch * 0.5;
    const puff = p.chonk * 0.08;

    this.body.position.set(wiggle, 1.95 - p.coil * 0.4 + air + Math.abs(step) * 0.08 + puff, -0.1 - p.coil * 0.2);
    this.body.rotation.x = p.coil * 0.16 - flinch * 0.28;
    this.barrel.scale.set(1.28 + puff + p.coil * 0.08, 1.98 + p.stretch * 0.42 - p.coil * 0.12, 1.18 + puff + breath * 0.015 - p.stretch * 0.14 - p.coil * 0.1);
    for (const h of this.haunches) h.position.z = -1.05 - p.stretch * 0.4;

    // It looks a little towards us, so its face can be read from the side
    const look = (p.facing || 0) * (p.raise || p.strike || p.stretch ? -0.34 : -0.62);
    this.look += (look - this.look) * 0.14;
    // Half asleep, it nods off between two steps
    const nod = p.awake < 0.5 && !p.coil ? Math.sin(t * 0.9) * 0.07 : 0;
    this.head.position.set(wiggle * 0.4, 3.15 - p.coil * 0.52 + air * 0.7 + breath * 0.03 + puff, 1.75 + p.stretch * 0.5 - p.coil * 0.2);
    this.head.rotation.set(nod - flinch * 0.3 - p.raise * 0.12 - p.yell * 0.08 + p.strike * 0.16, this.look + p.strike * -0.2, p.dizzy ? Math.sin(t * 4) * 0.16 : Math.sin(t * 2.5) * 0.04);
    this.collar.position.set(wiggle * 0.5, this.head.position.y - 0.76, this.head.position.z - 0.38);
    this.bell.rotation.z = Math.sin(t * 8) * (p.walk ? 0.3 : 0.06);

    const open = p.dizzy ? 0.55 : Math.min(Math.max(0.1, p.awake), 1 - p.cross * 0.2);
    this.eyeMat.color.setHex(p.cross > 0.5 ? 0xffe35c : 0xfff3a8);
    this.eyes.forEach(({ pupil, lid }, i) => {
      const side = i ? 1 : -1;
      lid.rotation.set(0.5 - open * 1.35, 0, side * p.cross * 0.42);
      const spin = p.dizzy ? t * 9 * side : 0;
      pupil.position.set(p.dizzy ? Math.cos(spin) * 0.12 : 0, p.dizzy ? Math.sin(spin) * 0.12 : -0.02, 0.17);
      pupil.scale.x = p.dizzy ? 0.6 : p.cross > 0.5 ? 0.28 : 0.46;
      pupil.scale.y = p.dizzy ? 0.6 : 1.12;
    });
    this.mask.position.set(0, 0.92 - p.mask * 0.74, 0.56 + p.mask * 0.78);
    this.mask.rotation.x = -0.8 * (1 - p.mask);
    this.mask.scale.setScalar(1 + p.mask * 0.28);
    this.strap.position.y = 0.6 - p.mask * 0.44;
    this.strap.rotation.x = Math.PI / 2 - 0.34 * (1 - p.mask);
    this.strap.scale.set(1.02 + p.mask * 0.28, 0.94 + p.mask * 0.16, 1);
    const yell = p.yell > 0.05;
    this.smile.visible = !yell;
    this.mouth.visible = yell;
    if (yell) this.mouth.scale.set(1, 0.35 + p.yell * 0.7, 1);

    // The legs walk in pairs; the pounce throws them out fore and aft
    for (let i = 0; i < 4; i++) {
      const { paw, x, z, mesh } = this.legs[i];
      const front = i < 2;
      const beat = p.walk + (i === 0 || i === 3 ? 0 : Math.PI);
      const lift = p.walk ? Math.max(0, Math.cos(beat)) * 0.24 : 0;
      paw.position.set(x, 0.34 + lift + p.stretch * (front ? 0.85 : 0.5), z + (p.walk ? Math.sin(beat) * 0.42 : 0) + p.stretch * (front ? 1.5 : -1.15));
      if (i === 1) {
        paw.position.x = x - p.raise * 0.3 - p.strike * 0.5;
        paw.position.y += p.raise * 2.5 + p.strike * 0.5;
        paw.position.z += p.raise * 1.3 + p.strike * 1.5;
        paw.rotation.x = p.raise * -0.9 + p.strike * 0.9;
        const out = Math.max(p.raise, p.strike);
        this.claws.visible = out > 0.1;
        this.claws.scale.z = 0.4 + out * 0.8;
      } else paw.rotation.x = p.stretch * (front ? -0.3 : 0.7);
      reach(mesh, x * 0.84 + this.body.position.x, this.body.position.y - (front ? 0.3 : 0.55), (front ? z - 0.35 : z + 0.05) + p.stretch * (front ? 0.3 : -0.3), paw.position);
    }

    this.tail.position.set(wiggle, this.body.position.y + 0.12, -1.85 - p.stretch * 0.4 - p.coil * 0.1);
    this.tail.rotation.x = -1.25 - p.stretch * 0.35;
    const sway = 0.07 + p.coil * 0.1 + p.cross * 0.04;
    for (let i = 0; i < this.joints.length; i++) {
      const j = this.joints[i].rotation;
      j.x = (i < 6 ? 0.2 : -0.14) * (1 - p.stretch * 0.9);
      j.z = Math.sin(t * (2.2 + p.coil * 7 + p.cross * 2) - i * 0.5) * sway;
    }
    mood(this, this.furMat, state, 0xff6a1f);
    mood(this, this.coatMat, state, 0xff6a1f);
  }
}

// --- 5. The Titan -----------------------------------------------------------------------
/** What the pose looks like when only the action is known (previews and tests). */
function titanStance(state) {
  const k = unit(state.actionPhase);
  const smash = state.actionKind === 'titan_smash';
  return {
    t: state.animTimer || 0, walk: walks(state) ? (state.animTimer || 0) * 7 : 0, raise: smash ? Math.sin(k * Math.PI) : 0, slam: 0, crouch: 0,
    rise: 0, fall: 0, load: k, act: state.isAwakened ? 1 : 0, shout: smash ? k : 0, off: 0, dizzy: false, facing: 0, cold: Boolean(state.isFrozen)
  };
}
/** A box with its edges taken off: a fist, a casing. */
function softBox(w, h, d, soft) {
  const geo = new THREE.BoxGeometry(w, h, d, 4, 4, 4);
  const at = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    v.set(at.getX(i) / (w / 2), at.getY(i) / (h / 2), at.getZ(i) / (d / 2));
    const far = 1 / Math.max(1, v.length() * 0.78);
    at.setXYZ(i, (v.x * w * (1 + (far - 1) * soft)) / 2, (v.y * h * (1 + (far - 1) * soft)) / 2, (v.z * d * (1 + (far - 1) * soft)) / 2);
  }
  geo.computeVertexNormals();
  return geo;
}
/** Many small boxes that the card draws in one go. */
function pieces(parent, mat, w, h, d, spots) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(w, h, d), mat, spots.length);
  const at = new THREE.Matrix4();
  spots.forEach(([x, y, z], i) => m.setMatrixAt(i, at.makeTranslation(x, y, z)));
  m.frustumCulled = false;
  parent.add(m);
  return m;
}
const FACE_PX = 3;
const shoulderAt = new THREE.Vector3();
const elbowAt = new THREE.Vector3();
export class TitanRig3D {
  constructor() {
    this.root = new THREE.Group();
    this.skinMat = matte(0x5a9a4c, 0.8);
    const dark = matte(0x40763a, 0.8);
    const ink = matte(INK, 0.6);
    const casing = matte(0xd9dded, 0.5);
    const ivory = matte(0xfff1cf, 0.55);
    const gold = matte(0xffc83d, 0.3, 0.35);

    // Legs, short and heavy
    this.feet = [-1, 1].map((side) => {
      const foot = group(this.root, side * 0.5, 0.2, 0);
      ball(foot, this.skinMat, 0.44, 0, 0, 0.16).scale.set(0.86, 0.5, 1.15);
      const leg = put(this.root, new THREE.CylinderGeometry(0.34, 0.3, 1, 12), this.skinMat);
      return { side, foot, leg };
    });

    // Trunk: it leans from the hips
    this.trunk = group(this.root, 0, 1.3, 0);
    const profile = [[0, -0.12], [0.72, -0.1], [0.78, 0.2], [0.98, 0.75], [1.2, 1.25], [1.18, 1.62], [0.86, 1.94], [0.4, 2.08], [0, 2.1]].map(([x, y]) => new THREE.Vector2(x, y));
    const chest = put(this.trunk, new THREE.LatheGeometry(profile, 24), this.skinMat);
    chest.scale.z = 0.78;
    const scar = ball(this.trunk, dark, 0.2, -0.62, 1.5, 0.6);
    scar.scale.z = 0.5;
    scar.castShadow = false;
    const shorts = tube(this.trunk, matte(0x39406b, 0.8), 0.84, 0.94, 0.62, 0, -0.14, 0);
    shorts.scale.z = 0.8;
    const belt = tube(this.trunk, matte(0xffb02e, 0.55), 0.86, 0.87, 0.2, 0, 0.16, 0);
    belt.scale.z = 0.81;
    belt.castShadow = false;

    // The head: his monitor, with the horns of the emblem
    this.look = 0;
    this.head = group(this.trunk, 0, 1.36, 0.86); // hunched, as in 2D
    put(this.head, softBox(2.2, 1.72, 0.9, 0.16), casing, 0, 0.86, 0);
    put(this.head, softBox(1.6, 1.26, 0.7, 0.3), matte(0xaab1ca, 0.6), 0, 0.84, -0.66);
    box(this.head, ink, 1.84, 1.4, 0.04, 0, 0.88, 0.44).castShadow = false;
    this.canvas = globalThis.document?.createElement?.('canvas') || null;
    this.pen = this.canvas?.getContext?.('2d') || null;
    let map = null;
    if (this.pen) {
      this.canvas.width = SCREEN_W * FACE_PX;
      this.canvas.height = SCREEN_H * FACE_PX;
      map = new THREE.CanvasTexture(this.canvas);
      map.colorSpace = THREE.SRGBColorSpace;
    }
    this.screenMat = new THREE.MeshBasicMaterial({ map, color: map ? 0xffffff : 0x2b7de9 });
    put(this.head, new THREE.PlaneGeometry(1.74, 1.3), this.screenMat, 0, 0.88, 0.47, false);
    this.shown = '';
    for (const side of [-1, 1]) {
      const horn = group(this.head, side * 0.84, 1.58, 0);
      horn.rotation.z = side * -0.72;
      put(horn, new THREE.CylinderGeometry(0.17, 0.27, 0.46, 12), ivory, 0, 0.18, 0);
      const tip = group(horn, 0, 0.4, 0);
      tip.rotation.z = side * 0.62;
      put(tip, new THREE.ConeGeometry(0.17, 0.66, 12), ivory, 0, 0.3, 0);
    }
    // The cable he tore out of the wall
    this.cable = group(this.trunk, 0, 1.98, -0.3);
    const run = new THREE.CatmullRomCurve3([[0, 0, 0.3], [0.1, 0.3, -0.35], [0.34, -0.4, -0.95], [0.3, -1.5, -0.85]].map((p) => new THREE.Vector3(...p)));
    put(this.cable, new THREE.TubeGeometry(run, 18, 0.07, 7), matte(0xe8ecf7, 0.6));
    const plug = group(this.cable, 0.3, -1.64, -0.85);
    put(plug, softBox(0.42, 0.4, 0.3, 0.2), matte(0xffb37a, 0.6));
    pieces(plug, gold, 0.06, 0.26, 0.05, [[-0.1, -0.3, 0], [0.1, -0.3, 0]]);

    // Arms: two tubes each, laid from the shoulder over the elbow to the fist
    this.arms = [-1, 1].map((side) => {
      const fist = group(this.root, side * 1.7, 0.5, 0.3);
      put(fist, softBox(1.02, 0.92, 1.06, 0.34), this.skinMat);
      pieces(fist, ink, 0.05, 0.42, 0.05, [-0.26, 0, 0.26].flatMap((q) => [[q, -0.14, 0.51], [side * 0.49, -0.14, q]]));
      const upper = put(this.root, new THREE.CylinderGeometry(0.28, 0.31, 1, 12), this.skinMat);
      const lower = put(this.root, new THREE.CylinderGeometry(0.33, 0.28, 1, 12), this.skinMat);
      const elbow = ball(this.root, this.skinMat, 0.29);
      ball(this.trunk, this.skinMat, 0.42, side * 1.1, 1.52, 0);
      return { side, fist, upper, lower, elbow };
    });
    // The first piece of the key, in the left one
    const ring = put(this.arms[0].fist, new THREE.TorusGeometry(0.27, 0.085, 10, 22), gold, 0, 0.5, 0.42);
    ring.rotation.y = 1.15;
    glow(gold, 0xffb020, 0.35);
    this.root.scale.setScalar(0.86);
  }

  /** Paints the face when it has changed. */
  face(p) {
    const key = screenKey(p);
    if (key === this.shown) return;
    this.shown = key;
    if (!this.pen) return;
    this.pen.setTransform?.(FACE_PX, 0, 0, FACE_PX, (SCREEN_W * FACE_PX) / 2, (SCREEN_H * FACE_PX) / 2);
    paintScreen(this.pen, p);
    this.screenMat.map.needsUpdate = true;
  }

  update(state = {}) {
    const p = state.titan || titanStance(state);
    const { t, raise, slam, crouch, rise, fall } = p;
    const flinch = flinchOf(state);
    const step = Math.sin(p.walk);
    const breath = Math.sin(t * 2.2);
    const shake = raise > 0.55 ? Math.sin(t * 50) * (raise - 0.55) * 0.14 : 0;
    const low = crouch * 0.56 + slam * 0.4 + (p.dizzy ? 0.24 : 0) + p.off * 0.45;
    const hips = 1.3 + (p.walk ? Math.abs(step) * 0.14 : breath * 0.02) - low;

    this.trunk.position.set(0, hips, 0);
    this.trunk.rotation.set(slam * 0.55 - raise * 0.24 + crouch * 0.4 + (rise - fall) * 0.14 + (p.walk ? 0.12 : 0.04) - flinch * 0.24, 0, p.dizzy ? Math.sin(t * 3) * 0.08 : step * 0.04);
    // He turns his screen a little towards us, so it can be read from the side
    this.look += ((p.facing || 0) * -0.72 - this.look) * 0.14;
    this.head.rotation.set(-raise * 0.12 - slam * 0.3 + p.off * 0.5, this.look, p.dizzy ? Math.sin(t * 3.4) * 0.18 : breath * 0.02);
    this.cable.rotation.set(0, 0, Math.sin(t * 2) * 0.08 + step * 0.06);
    this.face(p);

    for (const { side, foot, leg } of this.feet) {
      const k = p.walk ? side * step : 0;
      foot.position.set(side * 0.52, 0.2 + Math.max(0, k) * 0.22 + rise * 0.3, k * 0.5 + (rise || fall ? side * 0.24 : 0));
      reach(leg, side * 0.42, hips + 0.1, 0, foot.position);
    }
    for (const { side, fist, upper, lower, elbow } of this.arms) {
      const swing = p.walk ? -side * step : 0;
      let x = 1.66;
      let y = 0.52 + Math.max(0, swing) * 0.3;
      let z = 0.3 + swing * 0.48;
      const go = (k, tx, ty, tz) => { x += (tx - x) * k; y += (ty - y) * k; z += (tz - z) * k; };
      go(raise, 1.25, 5.35, -1);
      x += Math.sin(raise * Math.PI) * 0.7; // round his face, which shows how far he is
      z -= Math.sin(raise * Math.PI) * 0.8;
      go(slam, 0.82, 0.5, 2.3);
      go(crouch * 0.8, 1.5, 0.48, 0.7);
      go(rise, 1.9, 4, -0.5);
      go(fall, 0.8, 0.36, 1.3);
      fist.position.set(side * x + shake, y, z);
      fist.rotation.set(raise * -0.6 + slam * 0.3, 0, side * raise * -0.2);
      shoulderAt.set(side * 1.12, 1.5, 0).applyEuler(this.trunk.rotation).add(this.trunk.position);
      elbowAt.copy(shoulderAt).add(fist.position).multiplyScalar(0.5);
      const bend = Math.max(0.12, 1 - shoulderAt.distanceTo(fist.position) / 3.6);
      elbowAt.x += side * bend * 1.1;
      elbowAt.z -= bend * 0.9 * (1 - raise);
      elbow.position.copy(elbowAt);
      reach(upper, shoulderAt.x, shoulderAt.y, shoulderAt.z, elbowAt);
      reach(lower, elbowAt.x, elbowAt.y, elbowAt.z, fist.position);
    }
    mood(this, this.skinMat, state, 0xff2a3c);
  }
}

// --- 19. Foldwing ----------------------------------------------------------------------
const foldLine = () => new THREE.LineBasicMaterial({ color: INK });
/** Paper facets: a list of [material index, x, y, z, x, y, z, x, y, z], creases drawn in ink. */
function folded(parent, mats, facets, ink) {
  for (let k = 0; k < mats.length; k++) {
    const pos = [];
    const uv = [];
    for (const f of facets) {
      if (f[0] !== k) continue;
      pos.push(...f.slice(1, 10));
      uv.push(0, 0, 1, 0, 0.35, 1);
    }
    if (!pos.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    put(parent, g, mats[k]);
  }
  const edges = [];
  for (const f of facets) edges.push(...f.slice(1, 7), ...f.slice(4, 10), ...f.slice(7, 10), ...f.slice(1, 4));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(edges, 3));
  parent.add(new THREE.LineSegments(g, ink));
}
const mirror = (facets) => facets.map((f) => f.map((v, i) => (i % 3 === 1 ? -v : v)));

export class FoldwingRig3D {
  constructor() {
    this.root = new THREE.Group();
    this.leafMat = matte(PAPER, 0.85);
    const paper = (color) => matte(color, 0.85);
    const page = paintedMat(128, 128, (c, w, h) => {
      c.fillStyle = '#fff6dc';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(80, 120, 210, 0.6)';
      c.lineWidth = 2;
      for (let y = 10; y < h; y += 12) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(w, y);
        c.stroke();
      }
      c.strokeStyle = '#ff8a22'; // somebody's unfinished drawing
      c.lineWidth = 5;
      c.beginPath();
      c.arc(52, 78, 8, 0, Math.PI * 2);
      c.moveTo(52, 86);
      c.lineTo(52, 104);
      c.moveTo(40, 93);
      c.lineTo(64, 93);
      c.moveTo(52, 104);
      c.lineTo(42, 118);
      c.stroke();
    }, 0.85);
    const mats = [this.leafMat, paper(0xefe0b8), paper(0xd8c493), matte(0x8f63ff, 0.7), page];
    for (const m of mats) m.side = THREE.DoubleSide;
    const ink = foldLine();
    this.flightGroup = group(this.root, 0, 3, 0);

    // Body: a long folded diamond
    const side = [
      [0, 0, 0.72, 0.1, 0.95, 0, 0, 0.1, 0, 1.5],
      [1, 0, 0.72, 0.1, 0, 0.2, -1.7, 0.95, 0, 0],
      [2, 0.95, 0, 0, 0, -0.72, -0.2, 0, 0.1, 1.5],
      [1, 0.95, 0, 0, 0, 0.2, -1.7, 0, -0.72, -0.2]
    ];
    folded(this.flightGroup, mats, [...side, ...mirror(side)], ink);

    // Wings, a page each: the arm to the elbow, then the rest of the sheet
    const wing = (dir) => {
      const flip = (f) => (dir < 0 ? mirror(f) : f);
      const wingRoot = group(this.flightGroup, dir * 0.55, 0.3, 0.1);
      folded(wingRoot, mats, flip([[4, 0, 0, 0.9, 2, 0.35, 1, 0.3, 0.1, -1.5], [2, 2, 0.35, 1, 2.2, 0.2, -1.3, 0.3, 0.1, -1.5]]), ink);
      const outerPivot = group(wingRoot, dir * 2, 0.35, 0);
      folded(outerPivot, mats, flip([[0, 0, 0, 1, 2.1, 0.1, 0.1, 0.2, -0.15, -1.3], [1, 2.1, 0.1, 0.1, 1.3, 0, -1.5, 0.2, -0.15, -1.3], [3, 2.1, 0.1, 0.1, 2.6, 0.2, -0.5, 1.7, 0.05, -0.75]]), ink);
      return { wingRoot, outerPivot };
    };
    this.wingL = wing(-1);
    this.wingR = wing(1);

    // Tail: three folds, the last one violet
    this.tailSegments = [];
    for (let i = 0; i < 3; i++) {
      const k = 1 - i * 0.24;
      const seg = group(this.flightGroup, 0, 0.12 - i * 0.05, -1.45 - i * 1.02);
      const tip = i === 2 ? 3 : 0;
      const f = [[tip, 0, 0.32 * k, 0, 0.4 * k, 0, 0, 0, 0, -1.25], [i === 2 ? 3 : 1, 0.4 * k, 0, 0, 0, -0.26 * k, 0, 0, 0, -1.25]];
      folded(seg, mats, [...f, ...mirror(f)], ink);
      this.tailSegments.push(seg);
    }

    for (const [x, z] of [[0.45, 0.55], [-0.45, 0.55], [0.4, -0.6], [-0.4, -0.6]]) {
      const leg = group(this.flightGroup, x, -0.45, z);
      folded(leg, mats, [[1, -0.18, 0, 0.1, 0.18, 0, 0.1, 0, -0.95, 0.3], [2, 0.18, 0, 0.1, 0, 0, -0.22, 0, -0.95, 0.3], [0, 0, 0, -0.22, -0.18, 0, 0.1, 0, -0.95, 0.3], [3, -0.14, -0.86, 0.26, 0.14, -0.86, 0.26, 0, -1.02, 0.75]], ink);
    }

    // Neck and head; the jaw is one more fold
    const neck = [[0, 0, 0.35, 0.9, 0.42, 0, 1.1, 0, 1.45, 2.35], [2, 0.42, 0, 1.1, 0, -0.2, 1.35, 0, 1.45, 2.35], [1, 0, -0.2, 1.35, 0.2, 1.1, 2.4, 0, 1.45, 2.35]];
    folded(this.flightGroup, mats, [...neck, ...mirror(neck)], ink);
    this.headPivot = group(this.flightGroup, 0, 1.4, 2.3);
    const skull = [[0, 0, 0.5, 0, 0.46, 0.05, 0.12, 0, 0.12, 1.75], [1, 0.46, 0.05, 0.12, 0, -0.1, 0.1, 0, 0.12, 1.75], [2, 0, 0.5, 0, 0, 0, -0.45, 0.46, 0.05, 0.12], [2, 0.18, 0.4, 0, 0.36, 0.24, 0.1, 0.42, 1.15, -0.55], [3, 0.08, 0.46, 0.2, 0.2, 0.36, 0.3, 0.18, 1, -0.1]];
    folded(this.headPivot, mats, [...skull, ...mirror(skull)], ink);
    const ember = lit(0xff5a5f);
    for (const x of [-0.29, 0.29]) {
      const e = ball(this.headPivot, ember, 0.11, x, 0.26, 0.52);
      e.scale.set(0.5, 0.7, 1.5);
    }
    this.jaw = group(this.headPivot, 0, -0.06, 0.15);
    const jaw = [[1, 0, 0.02, 1.35, 0.36, 0, 0, 0, -0.2, 0.1], [2, 0, 0.02, 1.35, 0.36, 0, 0, 0, 0.02, 0]];
    folded(this.jaw, mats, [...jaw, ...mirror(jaw)], ink);
    this.mouthGlow = ball(this.headPivot, lit(0x8f63ff, 0.92), 0.34, 0, -0.1, 1.55);
    ball(this.mouthGlow, lit(0xd9c8ff), 0.18, 0, 0, 0.12);
    this.mouthGlow.visible = false;
    this.root.scale.setScalar(1.12);
  }

  update(state = {}) {
    const t = state.animTimer || 0;
    const swooping = state.actionKind === 'fold_swoop';
    const breathing = state.actionKind === 'fold_breath';
    const perch = unit(state.perchBlend);
    const flinch = flinchOf(state);
    const speed = swooping ? 11 : 5.2 * (1 - perch * 0.45);
    const reach = 1 - perch * 0.55;
    const flap = Math.sin(t * speed);
    const inner = flap * 0.62 * reach - perch * 0.28;
    const outer = Math.sin(t * speed - 0.7) * 0.5 * reach - perch * 0.18;
    this.wingL.wingRoot.rotation.z = -inner;
    this.wingL.outerPivot.rotation.z = -outer;
    this.wingR.wingRoot.rotation.z = inner;
    this.wingR.outerPivot.rotation.z = outer;

    const height = Number.isFinite(state.hoverAltitude)
      ? Math.max(1.15, Math.abs(state.hoverAltitude) / 34)
      : (swooping ? 1.55 : 2.95 + Math.sin(t * 2.6) * 0.35);
    const target = height * (1 - perch) + 1.25 * perch;
    this.flightGroup.position.y += (target - this.flightGroup.position.y) * 0.18;
    const pitch = Number.isFinite(state.pitchAngle) ? state.pitchAngle : (swooping ? 0.26 : Math.cos(t * 2.6) * 0.08);
    this.flightGroup.rotation.x = pitch * (1 - perch * 0.65) - flinch * 0.28;
    const bank = Number.isFinite(state.bankAngle) ? state.bankAngle : 0;
    this.flightGroup.rotation.z = bank * (1 - perch * 0.8) + (flinch > 0 ? Math.sin(t * 42) * 0.08 * flinch : 0);

    this.headPivot.rotation.x = -flinch * 0.24 + Math.sin(t * 3.1) * 0.06;
    this.jaw.rotation.x = breathing ? 0.48 + Math.sin(t * 16) * 0.1 : 0.06 + Math.max(0, flap) * 0.08;
    this.mouthGlow.visible = breathing;
    if (breathing) this.mouthGlow.scale.setScalar(0.8 + unit(state.actionPhase) * 0.5 + Math.sin(t * 24) * 0.08);
    for (let i = 0; i < this.tailSegments.length; i++) {
      this.tailSegments[i].position.x = Math.sin(t * 4.5 - i * 0.7) * (0.1 + i * 0.16) * (1 - perch * 0.65);
      this.tailSegments[i].rotation.y = Math.sin(t * 4.5 - i * 0.7) * -0.2;
    }
    mood(this, this.leafMat, state, 0x8f63ff);
  }
}

// --- 21. The Light Sleeper ----------------------------------------------------------------
export class LightSleeperRig3D {
  constructor() {
    this.root = new THREE.Group();
    this.feltMat = matte(0x2f6f7d, 0.9);
    const dark = matte(0x24545f, 0.9);
    const ink = matte(INK, 0.6);
    const brass = matte(0xe6ad3f, 0.3, 0.55);
    const brassDark = matte(0x6d4413, 0.6);
    const cream = matte(PAPER, 0.85);
    const striped = (a, b, n) => paintedMat(128, 32, (c, w, h) => {
      c.fillStyle = a;
      c.fillRect(0, 0, w, h);
      c.fillStyle = b;
      for (let i = 0; i < n; i++) c.fillRect((i * w) / n, 0, w / n / 2.4, h);
    }, 0.9);
    const pyjamas = striped('#2f6f7d', '#5f9aa6', 12);
    const cap = striped('#6c7fe0', '#a9b6ff', 7);

    const leg = (side) => {
      const g = group(this.root, side * 0.66, 1.05, 0);
      tube(g, dark, 0.4, 0.42, 0.8, 0, -0.42, 0);
      const slipper = ball(g, matte(0xd1603f, 0.8), 0.5, 0, -0.82, 0.18);
      slipper.scale.set(0.9, 0.46, 1.4);
      ball(g, cream, 0.16, 0, -0.62, 0.66);
      return g;
    };
    this.legL = leg(-1);
    this.legR = leg(1);

    this.bodyPivot = group(this.root, 0, 1.0, 0);
    tube(this.bodyPivot, pyjamas, 0.86, 1.38, 2.2, 0, 1.12, 0).scale.z = 0.82;
    const shoulders = ball(this.bodyPivot, this.feltMat, 0.98, 0, 2.12, 0);
    shoulders.scale.set(1.18, 0.6, 0.86);

    // The heart is a loudspeaker
    const speaker = group(this.bodyPivot, 0, 1.2, 0.96);
    speaker.rotation.x = Math.PI / 2 - 0.16;
    tube(speaker, matte(0x14252b, 0.5), 0.78, 0.84, 0.2);
    this.heartMat = new THREE.MeshStandardMaterial({ color: 0x22bcd0, emissive: 0x22d3ee, emissiveIntensity: 0.8, roughness: 0.3, transparent: true, opacity: 0.95 });
    this.heart = tube(speaker, this.heartMat, 0.58, 0.58, 0.1, 0, 0.1, 0);
    tube(speaker, matte(0x14404a, 0.5), 0.38, 0.38, 0.06, 0, 0.16, 0);
    tube(speaker, lit(0x9af6ff), 0.2, 0.2, 0.06, 0, 0.21, 0);

    this.headPivot = group(this.bodyPivot, 0, 2.45, 0.08);
    const head = ball(this.headPivot, this.feltMat, 0.86, 0, 0.42, 0);
    head.scale.set(1, 0.86, 0.92);
    this.shut = group(this.headPivot);
    this.open = group(this.headPivot);
    this.open.visible = false;
    for (const side of [-1, 1]) {
      const lid = put(this.shut, new THREE.TorusGeometry(0.17, 0.04, 6, 12, Math.PI), ink, side * 0.33, 0.5, 0.74);
      lid.rotation.z = Math.PI;
      const brow = box(this.headPivot, ink, 0.42, 0.08, 0.1, side * 0.34, 0.74, 0.7);
      brow.rotation.z = side * 0.3;
      eye(this.open, side * 0.33, 0.48, 0.7, 0.2, matte(0xffffff, 0.35), ink);
    }
    this.mouth = ball(this.headPivot, matte(0x0d2228, 0.7), 0.2, 0, 0.12, 0.74);
    this.mouth.scale.set(1, 0.25, 0.4);
    // Gramophone horns for ears: they turn towards any sound
    const horn = (side) => {
      const g = group(this.headPivot, side * 0.72, 0.42, 0);
      rod(g, brass, 0.13, 0, 0, 0, side * 0.42, 0.06, 0);
      const bell = tube(g, brass, 0.74, 0.14, 1.05, side * 0.86, 0.24, 0);
      bell.rotation.z = side * -1.2;
      const inside = tube(g, brassDark, 0.62, 0.62, 0.04, side * 1.36, 0.43, 0);
      inside.rotation.z = side * -1.2;
      return g;
    };
    this.hornL = horn(-1);
    this.hornR = horn(1);
    // The nightcap
    const band = put(this.headPivot, new THREE.TorusGeometry(0.74, 0.13, 8, 20), cream, 0, 0.82, 0);
    band.rotation.x = Math.PI / 2;
    const dome = put(this.headPivot, new THREE.ConeGeometry(0.76, 1.15, 14), cap, 0, 1.38, -0.05);
    dome.rotation.z = -0.22;
    this.tip = group(this.headPivot, 0.26, 1.88, -0.05);
    rod(this.tip, cap, 0.2, 0, 0, 0, 0.66, -0.36, 0, 0.1);
    ball(this.tip, cream, 0.2, 0.74, -0.42, 0);

    const arm = (side, mat) => {
      const g = group(this.bodyPivot, side * 1.16, 2.1, 0);
      rod(g, mat, 0.36, 0, 0, 0, side * 0.34, -0.7, 0.1, 0.32);
      rod(g, mat, 0.33, side * 0.34, -0.7, 0.1, side * 0.3, -1.42, 0.3, 0.3);
      ball(g, this.feltMat, 0.42, side * 0.3, -1.6, 0.34);
      return g;
    };
    this.armL = arm(-1, dark);
    this.armR = arm(1, this.feltMat);
    // The pillow: a slab with four puffed corners
    const linen = striped('#f3f7ff', '#a9bfe6', 5);
    this.pillow = group(this.armL, -0.32, -2, 0.55);
    this.pillow.rotation.y = 0.2;
    box(this.pillow, linen, 1.5, 0.96, 0.44);
    const belly = ball(this.pillow, linen, 0.72);
    belly.scale.set(1, 0.62, 0.46);
    for (const x of [-0.7, 0.7]) for (const y of [-0.44, 0.44]) ball(this.pillow, linen, 0.2, x, y, 0);

    this.sonicGroup = group(this.root, 0, 2.2, 0);
    this.sonicGroup.visible = false;
    this.sonicRings = [];
    const wave = lit(0x67e8f9, 0.75);
    for (let i = 0; i < 5; i++) this.sonicRings.push(put(this.sonicGroup, new THREE.TorusGeometry(0.75 + i * 0.16, 0.09, 8, 26), wave, 0, 0, 1 + i * 3.1, false));
    this.root.scale.setScalar(1.12);
  }

  update(state = {}) {
    const t = state.animTimer || 0;
    const phase = unit(state.actionPhase);
    const sonic = state.actionKind === 'sleeper_sonic';
    const slam = state.actionKind === 'sleeper_slam';
    const charge = state.actionKind === 'sleeper_charge';
    const listening = Boolean(state.sniffing);
    const awake = Boolean(state.isAwakened);
    const flinch = flinchOf(state);

    const beat = 0.5 + 0.5 * Math.sin(t * (sonic ? 26 : awake ? 12 : 5));
    this.heartMat.emissiveIntensity = (sonic ? 1.8 : 0.7) + beat * 0.8;
    this.heart.scale.setScalar(0.94 + beat * 0.12 + (sonic ? 0.12 : 0));
    this.shut.visible = !awake;
    this.open.visible = awake;
    const buzz = Math.sin(t * (listening ? 40 : 5)) * (listening ? 0.2 : 0.05) + (sonic ? 0.22 : 0);
    this.hornL.rotation.z = -buzz;
    this.hornR.rotation.z = buzz;
    this.hornL.rotation.y = this.hornR.rotation.y = listening ? Math.sin(t * 6) * 0.3 : 0;
    this.mouth.scale.y = sonic ? 1.3 + Math.sin(t * 30) * 0.2 : (awake ? 0.7 : 0.25 + Math.max(0, Math.sin(t * 1.9)) * 0.3);
    this.tip.rotation.z = Math.sin(t * 3) * 0.12;

    const gait = Number.isFinite(state.stridePhase) ? state.stridePhase : t * (charge ? 13 : 5.5);
    const step = walks(state) || charge ? Math.sin(gait) * (charge ? 0.62 : 0.36) : 0;
    this.legL.rotation.x = step;
    this.legR.rotation.x = -step;
    this.bodyPivot.position.y = 1 + (step ? Math.abs(Math.cos(gait)) * 0.1 : Math.sin(t * 1.9) * 0.04);

    const { bodyPivot: body, headPivot: head, armL, armR } = this;
    armL.rotation.z = -0.1;
    armR.rotation.z = 0.1;
    head.rotation.set(0, 0, Math.sin(t * 1.4) * 0.07);
    if (sonic) { // arms wide, chest out
      body.rotation.x = -0.16 + phase * 0.24;
      armL.rotation.set(0.5, 0, -0.6);
      armR.rotation.set(0.5, 0, 0.6);
    } else if (slam) { // the pillow goes up with both arms, and comes down
      const lift = phase < 0.45 ? -2.5 * (phase / 0.45) : -2.5 + 3.3 * ((phase - 0.45) / 0.55);
      body.rotation.x = phase < 0.45 ? -0.18 : 0.42;
      armL.rotation.x = armR.rotation.x = lift;
    } else if (charge) {
      body.rotation.x = 0.36;
      armL.rotation.x = -0.85 - step * 0.55;
      armR.rotation.x = -0.85 + step * 0.55;
    } else {
      body.rotation.x = 0.06 + Math.sin(t * 1.9) * 0.03;
      armL.rotation.x = -step * 0.85 - 0.12;
      armR.rotation.x = step * 0.85 - 0.12;
      if (listening) head.rotation.set(-0.24 + Math.sin(t * 9) * 0.06, Math.sin(t * 2.2) * 0.4, 0.16);
    }
    if (flinch > 0) {
      body.rotation.x -= flinch * 0.32;
      head.rotation.x -= flinch * 0.18;
    }
    this.sonicGroup.visible = sonic && phase > 0.25;
    if (this.sonicGroup.visible) {
      const k = (phase - 0.25) / 0.75;
      for (let i = 0; i < this.sonicRings.length; i++) {
        this.sonicRings[i].position.z = 1 + i * 3.1 + k * 5.5;
        this.sonicRings[i].scale.setScalar(0.85 + k * 0.65 + i * 0.12);
      }
    }
    mood(this, this.feltMat, state, 0x0e7490);
  }
}

// --- 22. Old Tock ----------------------------------------------------------------------------
export class OldTockRig3D {
  constructor() {
    this.root = new THREE.Group();
    this.woodMat = matte(0x9a6844, 0.75);
    const woodDark = matte(0x6f4630, 0.78);
    this.rootMat = matte(0xdccfb2, 0.85);
    const leaf = matte(0x9cbf6a, 0.75);
    const ink = matte(INK, 0.6);
    const gold = matte(0xffc24a, 0.35, 0.5);
    const face = matte(0xfff3d6, 0.6);
    this.emberMat = lit(0xff6b1f);

    // It grew roots, and learned to walk on them
    const leg = (side) => {
      const g = group(this.root, side * 0.34, 0.75, 0);
      rod(g, this.rootMat, 0.17, 0, 0, 0, side * 0.42, -0.4, 0.12, 0.14);
      rod(g, this.rootMat, 0.14, side * 0.42, -0.4, 0.12, side * 0.95, -0.74, 0.34, 0.07);
      rod(g, this.rootMat, 0.13, side * 0.1, -0.1, 0, side * 0.24, -0.74, 0.5, 0.06);
      rod(g, this.rootMat, 0.13, side * 0.1, -0.1, 0, side * 0.3, -0.74, -0.5, 0.06);
      return g;
    };
    this.legL = leg(-1);
    this.legR = leg(1);

    this.bodyPivot = group(this.root, 0, 0.72, 0);
    const b = this.bodyPivot;
    box(b, woodDark, 2, 0.34, 1.16, 0, 0.12, 0);
    box(b, this.woodMat, 1.5, 2.1, 0.86, 0, 1.3, 0);
    box(b, matte(0x24140e, 0.7), 0.96, 1.6, 0.08, 0, 1.36, 0.42);
    for (const x of [-0.56, 0.56]) box(b, woodDark, 0.12, 1.86, 0.1, x, 1.34, 0.44);

    // The pendulum is its heart
    this.pendulum = group(b, 0, 2.16, 0.52);
    rod(this.pendulum, gold, 0.035, 0, 0, 0, 0, -0.98, 0);
    this.heart = group(this.pendulum, 0, -1.08, 0.02);
    this.heartMat = lit(0xff7a2b);
    ball(this.heart, this.heartMat, 0.2, -0.13, 0.08, 0);
    ball(this.heart, this.heartMat, 0.2, 0.13, 0.08, 0);
    const point = put(this.heart, new THREE.ConeGeometry(0.28, 0.42, 10), this.heartMat, 0, -0.2, 0);
    point.rotation.x = Math.PI;
    for (const m of this.heart.children) m.scale.z = 0.45;

    // Head: the hood, the dial, the hands for a brow
    this.headPivot = group(b, 0, 2.42, 0.02);
    const h = this.headPivot;
    box(h, woodDark, 1.98, 1.42, 1, 0, 0.72, 0);
    const roof = put(h, new THREE.CylinderGeometry(0.62, 1.14, 0.5, 4), woodDark, 0, 1.66, 0);
    roof.rotation.y = Math.PI / 4;
    roof.scale.z = 0.62;
    const dial = tube(h, face, 0.76, 0.76, 0.08, 0, 0.76, 0.52);
    dial.rotation.x = Math.PI / 2;
    const rim = put(h, new THREE.TorusGeometry(0.78, 0.06, 6, 24), gold, 0, 0.76, 0.54);
    rim.castShadow = false;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const tick = box(h, ink, i % 3 ? 0.035 : 0.07, 0.14, 0.03, Math.sin(a) * 0.63, 0.76 + Math.cos(a) * 0.63, 0.575);
      tick.rotation.z = -a;
    }
    const hand = (len) => {
      const g = group(h, 0, 0.8, 0.6);
      box(g, ink, 0.09, len, 0.04, 0, len / 2, 0);
      return g;
    };
    this.handL = hand(0.56);
    this.handR = hand(0.5);
    this.eyeL = ball(h, this.emberMat, 0.13, -0.27, 0.78, 0.6);
    this.eyeR = ball(h, this.emberMat, 0.13, 0.27, 0.78, 0.6);
    for (let i = 0; i < 4; i++) { // a worried little mouth
      const m = box(h, ink, 0.17, 0.045, 0.03, -0.21 + i * 0.14, 0.42, 0.58);
      m.rotation.z = i % 2 ? -0.7 : 0.7;
    }
    for (const side of [-1, 1]) {
      rod(h, this.rootMat, 0.13, side * 0.6, 1.5, 0, side * 1, 2.2, -0.05, 0.1);
      rod(h, this.rootMat, 0.1, side * 1, 2.2, -0.05, side * 1.5, 2.42, 0, 0.05);
      rod(h, this.rootMat, 0.09, side * 1, 2.2, -0.05, side * 0.86, 2.75, 0.1, 0.05);
      for (const [x, y, z] of [[1.6, 2.5, 0], [0.84, 2.88, 0.1], [0.78, 1.96, 0.1]]) {
        const l = ball(h, leaf, 0.2, side * x, y, z);
        l.scale.set(1, 0.5, 0.35);
        l.rotation.z = side * 0.6;
      }
    }

    const arm = (side) => {
      const g = group(b, side * 0.8, 2.05, 0);
      rod(g, this.rootMat, 0.16, 0, 0, 0, side * 0.5, -0.62, 0.16, 0.13);
      rod(g, this.rootMat, 0.13, side * 0.5, -0.62, 0.16, side * 0.42, -1.3, 0.62, 0.1);
      for (const [dx, dz] of [[-0.22, 0.4], [0, 0.52], [0.22, 0.4]]) rod(g, this.rootMat, 0.065, side * 0.42, -1.3, 0.62, side * 0.42 + dx, -1.64, 0.62 + dz, 0.02);
      const l = ball(g, leaf, 0.16, side * 0.3, -0.3, 0.16);
      l.scale.set(1, 0.5, 0.4);
      return g;
    };
    this.armL = arm(-1);
    this.armR = arm(1);

    // Sparks between the heart and the clock in the middle of the garden
    this.tetherGroup = group(b, 0, 1.2, 0);
    this.tetherGroup.visible = false;
    this.tetherMotes = [];
    const mote = lit(0xffb02e, 0.9);
    for (let i = 0; i < 4; i++) this.tetherMotes.push(put(this.tetherGroup, new THREE.OctahedronGeometry(0.17), mote, 0, 0, 0, false));
  }

  update(state = {}) {
    const { actionKind } = state;
    const still = actionKind === 'tock_statue';
    const time = state.animTimer || 0;
    const t = still ? 0 : Math.floor(time * 12) / 12; // one tick at a time
    const phase = unit(state.actionPhase);
    const late = Boolean(state.isAwakened);
    const flinch = still ? 0 : flinchOf(state);
    const leaping = actionKind === 'tock_blink';
    const surge = actionKind === 'tock_surge';

    this.pendulum.rotation.z = still ? 0.22 : Math.sin(time * (late || surge ? 11 : 5)) * 0.34;
    this.heart.scale.setScalar(1 + (surge ? 0.3 : 0) + (still ? 0 : Math.sin(time * 10) * 0.06));
    this.heartMat.color.setHex(still ? 0x8a5a42 : 0xff7a2b);
    this.emberMat.color.setHex(still ? 0x6b4a3a : 0xff6b1f);
    if (late && !still) { // out of time: the hands spin
      this.handL.rotation.z = -time * 9;
      this.handR.rotation.z = -time * 2;
    } else {
      this.handL.rotation.z = 1.02;
      this.handR.rotation.z = -1.02;
    }

    const gait = Number.isFinite(state.stridePhase) ? Math.floor(state.stridePhase * 3) / 3 : t * 9.5;
    const step = !still && (walks(state) || leaping) ? Math.sin(gait) * 0.5 : 0;
    this.legL.rotation.x = step;
    this.legR.rotation.x = step ? -step : 0;
    this.bodyPivot.position.y = 0.72 + (step ? Math.abs(Math.cos(gait)) * 0.1 : 0);

    const { bodyPivot: body, headPivot: head, armL, armR } = this;
    if (still) {
      body.rotation.set(0.06, 0, -0.05);
      head.rotation.set(0.06, 0, -0.26);
      armL.rotation.set(-0.42, 0, -0.22);
      armR.rotation.set(-0.68, 0, 0.18);
    } else if (leaping) {
      const slash = -1.75 + phase * 2.6;
      body.rotation.set(0.34, 0, 0);
      armL.rotation.set(slash, 0, -0.16);
      armR.rotation.set(slash - 0.22, 0, 0.16);
      head.rotation.set(0, 0, 0.12);
    } else if (actionKind === 'tock_roots') {
      const plunge = phase < 0.45 ? -2 * (phase / 0.45) : -2 + 2.9 * ((phase - 0.45) / 0.55);
      body.rotation.set(phase < 0.45 ? -0.14 : 0.4, 0, 0);
      armL.rotation.set(plunge, 0, -0.14);
      armR.rotation.set(plunge, 0, 0.14);
      head.rotation.set(0, 0, Math.sin(time * 14) * 0.1);
    } else if (surge) {
      body.rotation.set(-0.18, 0, 0);
      armL.rotation.set(-0.95, 0, -0.6);
      armR.rotation.set(-0.95, 0, 0.6);
      head.rotation.set(0, 0, Math.sin(time * 18) * 0.12);
    } else {
      body.rotation.set(0.08, 0, Math.sin(t * 5) * 0.07); // it rocks, like a clock on bad floorboards
      armL.rotation.set(-step * 0.9 - 0.24, 0, -0.1);
      armR.rotation.set(step * 0.9 - 0.3, 0, 0.12);
      head.rotation.set(0, 0, Math.sin(t * 5 + 1) * 0.08);
    }
    if (flinch > 0) {
      body.rotation.x -= flinch * 0.36;
      head.rotation.x = -flinch * 0.22;
    }
    this.tetherGroup.visible = !still && Boolean(state.isHurt || surge || late);
    if (this.tetherGroup.visible) {
      for (let i = 0; i < this.tetherMotes.length; i++) {
        const k = (time * 2.6 + i * 0.25) % 1;
        this.tetherMotes[i].position.set(Math.sin(time * 6 + i) * 0.25, k * 2.2, -k * 3.4);
        this.tetherMotes[i].scale.setScalar(1.1 - k * 0.55);
      }
    }
    mood(this, this.woodMat, state, 0xc2501c);
  }
}

// --- 26. The Long Error --------------------------------------------------------------------------
export class LongErrorRig3D {
  constructor() {
    this.root = new THREE.Group();
    const fade = (m) => { m.transparent = true; return m; };
    this.bodyMat = fade(matte(0xece8f6, 0.5));
    this.barMat = fade(matte(0xd23bd8, 0.4));
    this.limbMat = fade(matte(0x7a55c9, 0.5));
    this.headMat = fade(matte(0x1d1233, 0.45));
    this.eyeMat = lit(0xff8df5);
    this.whiteMat = lit(0xffffff);
    this.fading = [this.bodyMat, this.barMat, this.limbMat, this.headMat];

    const leg = (side) => {
      const g = group(this.root, side * 0.24, 1.45, 0);
      rod(g, this.limbMat, 0.11, 0, 0, 0, side * 0.24, -0.72, 0.12);
      rod(g, this.limbMat, 0.11, side * 0.24, -0.72, 0.12, side * 0.18, -1.45, 0, 0.08);
      return g;
    };
    this.legL = leg(-1);
    this.legR = leg(1);
    this.bodyPivot = group(this.root, 0, 1.45, 0);

    const pane = (parent, body, bar, w, h, d, x, y, z) => {
      const g = group(parent, x, y, z);
      box(g, body, w, h, d);
      box(g, bar, w + 0.02, 0.2, d + 0.02, 0, h / 2 - 0.1, 0);
      box(g, this.whiteMat, 0.12, 0.1, 0.02, w / 2 - 0.14, h / 2 - 0.1, d / 2 + 0.02);
      return g;
    };
    // A spine of windows that will not close
    this.spine = [];
    for (let i = 0; i < 6; i++) this.spine.push(pane(this.bodyPivot, this.bodyMat, this.barMat, 1.12, 0.62, 0.42, 0, 0.2 + i * 0.4, i % 2 ? 0.05 : -0.05));
    // The copies it left behind
    this.copies = [];
    const ghost = lit(0xcfc6ea, 0.4);
    const ghostBar = lit(0x8b5bd6, 0.45);
    for (let i = 0; i < 4; i++) this.copies.push(pane(this.bodyPivot, ghost, ghostBar, 1.05, 0.72, 0.06, -0.3 - i * 0.26, 0.9 + i * 0.26, -0.5 - i * 0.42));

    this.headPivot = group(this.bodyPivot, 0, 2.62, 0.06);
    const h = this.headPivot;
    this.upper = group(h, 0, 0.62, 0);
    box(this.upper, this.headMat, 1.84, 0.98, 0.66);
    box(this.upper, this.barMat, 1.88, 0.26, 0.7, 0, 0.42, 0);
    const label = paintedMat(128, 24, (c, w, hh) => {
      c.fillStyle = '#d23bd8';
      c.fillRect(0, 0, w, hh);
      c.fillStyle = '#ffffff';
      c.font = "bold 19px 'Trebuchet MS', sans-serif";
      c.textAlign = 'left';
      c.fillText('Error', 6, 18);
      c.fillRect(w - 20, 6, 13, 12);
    }, 0.5);
    put(this.upper, new THREE.PlaneGeometry(1.8, 0.24), label, 0, 0.42, 0.356, false);
    this.eyeL = box(this.upper, this.eyeMat, 0.42, 0.24, 0.05, -0.42, 0, 0.35);
    this.eyeR = box(this.upper, this.eyeMat, 0.42, 0.24, 0.05, 0.42, 0, 0.35);
    this.lowerJaw = group(h, 0, 0.02, 0);
    box(this.lowerJaw, this.headMat, 1.84, 0.3, 0.66);
    for (let i = 0; i < 7; i++) {
      const tooth = put(this.lowerJaw, new THREE.ConeGeometry(0.12, 0.26, 4), this.whiteMat, -0.72 + i * 0.24, 0.2, 0.3, false);
      tooth.scale.z = 0.4;
    }
    this.mouthGlow = box(h, lit(0xff5df0, 0.9), 1.6, 0.3, 0.5, 0, 0.1, -0.02);
    this.mouthGlow.visible = false;

    // Cursors for claws
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    for (const [x, y] of [[0, -0.6], [0.14, -0.46], [0.25, -0.72], [0.37, -0.67], [0.25, -0.42], [0.44, -0.42]]) shape.lineTo(x, y);
    const arm = (side) => {
      const g = group(this.bodyPivot, side * 0.56, 2.3, 0);
      rod(g, this.limbMat, 0.1, 0, 0, 0, side * 0.6, -0.8, 0.1);
      rod(g, this.limbMat, 0.1, side * 0.6, -0.8, 0.1, side * 0.5, -1.86, 0.5, 0.07);
      for (let i = -1; i <= 1; i++) {
        const claw = put(g, new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }), this.whiteMat, side * 0.5 + i * 0.24 - 0.1, -1.78, 0.5);
        claw.rotation.set(0.5, 0, Math.PI + i * 0.35);
        claw.scale.setScalar(0.82);
      }
      return g;
    };
    this.armL = arm(-1);
    this.armR = arm(1);

    // Pieces of the screen, waiting to be thrown
    this.orbitChunks = [];
    const tiles = paintedMat(64, 64, (c) => {
      c.fillStyle = '#3d5490';
      c.fillRect(0, 0, 64, 64);
      c.fillStyle = '#ffc24a';
      c.fillRect(7, 7, 23, 17);
      c.fillStyle = '#7ef0b8';
      c.fillRect(36, 28, 21, 25);
      c.fillStyle = '#ff5d8f';
      c.fillRect(7, 34, 17, 17);
    }, 0.5);
    for (let i = 0; i < 3; i++) this.orbitChunks.push(box(this.bodyPivot, tiles, 0.6, 0.6, 0.6));
    // Dead pixels
    this.pixels = [];
    const cyan = lit(0x22e3f0, 0.85);
    const pink = lit(0xff3bbd, 0.85);
    for (let i = 0; i < 6; i++) this.pixels.push(put(this.bodyPivot, new THREE.BoxGeometry(0.14, 0.14, 0.14), i % 2 ? cyan : pink, 0, 0, 0, false));
    this.root.scale.setScalar(1.06);
  }

  update(state = {}) {
    const t = state.animTimer || 0;
    const { actionKind } = state;
    const phase = unit(state.actionPhase);
    const flinch = flinchOf(state);
    const stare = unit(state.stareCharge);
    const awake = Boolean(state.isAwakened);
    const blink = actionKind === 'error_blink';
    const throwing = actionKind === 'error_chunks';
    const scream = actionKind === 'error_scream';
    const glitch = Math.min(1, (Number.isFinite(state.glitchIntensity) ? unit(state.glitchIntensity) : (scream || state.isHurt ? 0.95 : awake ? 0.65 : 0.25)) + stare * 0.4);
    const wide = Number.isFinite(state.jawOpen) ? unit(state.jawOpen) : (scream ? 1 : blink ? 0.85 : awake ? 0.3 : 0.08);
    const jaw = Math.min(1, wide + (stare ? stare * (0.24 + 0.16 * Math.sin(t * 32)) : 0));
    const rate = awake ? 18 : 11;
    const tick = Math.floor(t * rate) / rate; // it updates less often than you do
    const jitter = Math.sin(tick * 73.1) * 0.06 * glitch + (stare ? Math.sin(t * 58) * 0.05 * stare : 0);

    const alpha = Math.max(0.15, Math.min(1, Number.isFinite(state.blinkAlpha) ? state.blinkAlpha : 1));
    for (let i = 0; i < this.fading.length; i++) this.fading[i].opacity = alpha;
    for (let i = 0; i < this.spine.length; i++) this.spine[i].position.x = Math.sin(i * 1.3 + tick * 5) * (0.05 + glitch * 0.16);
    for (let i = 0; i < this.copies.length; i++) {
      this.copies[i].position.x = -0.3 - i * 0.26 + Math.sin(tick * 5 + i) * 0.05;
      this.copies[i].visible = alpha > 0.4;
    }

    this.lowerJaw.position.y = 0.02 - jaw * 0.42;
    this.upper.position.y = 0.62 + jaw * 0.16;
    this.mouthGlow.visible = jaw > 0.12;
    this.mouthGlow.scale.y = Math.max(0.1, jaw * 1.9);

    const gait = Number.isFinite(state.stridePhase) ? state.stridePhase : t * 8.5;
    const step = walks(state) || blink ? Math.sin(gait) * 0.56 : 0;
    this.legL.rotation.x = step;
    this.legR.rotation.x = step ? -step : 0;
    this.bodyPivot.position.set(jitter, 1.45 + (step ? Math.abs(Math.cos(gait)) * 0.1 : Math.sin(t * 3.2) * 0.04), 0);

    const { bodyPivot: body, headPivot: head, armL, armR } = this;
    head.rotation.set(0, 0, Math.sin(tick * 9) * 0.08 * (0.4 + glitch));
    if (blink) {
      const slash = -1.85 + phase * 2.9;
      body.rotation.set(0.32, 0, jitter * 1.4);
      armL.rotation.set(slash, 0, -0.34);
      armR.rotation.set(slash - 0.3, 0, 0.34);
    } else if (throwing) {
      const lift = phase < 0.5 ? -2.5 * (phase / 0.5) : -2.5 + 3.3 * ((phase - 0.5) / 0.5);
      body.rotation.set(phase < 0.5 ? -0.18 : 0.42, 0, 0);
      armL.rotation.set(lift, 0, -0.26);
      armR.rotation.set(lift, 0, 0.26);
    } else if (scream) {
      body.rotation.set(-0.24, 0, 0);
      armL.rotation.set(-0.9, 0, -0.8);
      armR.rotation.set(-0.9, 0, 0.8);
    } else {
      body.rotation.set(0.12, 0, jitter);
      armL.rotation.set(-step * 0.8 - 0.25 + Math.sin(tick * 4) * 0.06, 0, -0.1);
      armR.rotation.set(step * 0.8 - 0.4 + Math.cos(tick * 4) * 0.06, 0, 0.12);
    }
    if (flinch > 0) {
      body.rotation.x -= flinch * 0.34;
      head.rotation.x = -flinch * 0.22;
    }
    const held = Number.isFinite(state.heldChunks) ? state.heldChunks : 3;
    const lifted = throwing && phase < 0.6;
    for (let i = 0; i < this.orbitChunks.length; i++) {
      const c = this.orbitChunks[i];
      c.visible = i < held;
      const a = t * (lifted ? 5.6 : 2.1) + (i * Math.PI * 2) / 3;
      c.position.set(Math.cos(a) * 1.7, (lifted ? 4.6 : 1.4) + Math.sin(a * 2) * 0.24, Math.sin(a) * 1.7);
      c.rotation.set(a, a * 0.7, 0);
    }
    for (let i = 0; i < this.pixels.length; i++) {
      const k = (t * (0.6 + (i % 3) * 0.2) + i / 6) % 1;
      this.pixels[i].position.set(Math.sin(t * 2.5 + i * 1.3) * 1.2, -1.2 + k * 5, Math.cos(t * 2.1 + i) * 0.7);
    }
    mood(this, this.bodyMat, state, 0x86198f);
  }
}

// --- Secret, 25. Nobody ----------------------------------------------------------------------------
export class NobodyRig3D {
  constructor() {
    this.root = new THREE.Group();
    const fade = (m) => { m.transparent = true; return m; };
    this.coatMat = fade(matte(0x2b3c7c, 0.8));
    const dark = fade(matte(0x1a2450, 0.85));
    const lining = fade(matte(0x8fb4ff, 0.7));
    const glove = fade(matte(0xf4f6ff, 0.6));
    const hollow = fade(matte(0x0a0e22, 0.9));
    this.fading = [this.coatMat, dark, lining, glove, hollow];
    this.lightMat = lit(0xffffff);

    this.float = group(this.root, 0, 0.42, 0);
    const f = this.float;
    const coat = put(f, new THREE.CylinderGeometry(0.42, 0.94, 1.62, 12), this.coatMat, 0, 0.92, 0);
    coat.scale.z = 0.74;
    this.hem = []; // where the feet would be, it goes to pieces
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const flap = box(f, i % 3 ? this.coatMat : dark, 0.36, 0.4, 0.06, Math.sin(a) * 0.9, 0.04, Math.cos(a) * 0.66);
      flap.rotation.y = a;
      this.hem.push(flap);
    }
    const tie = box(f, lining, 0.3, 1.2, 0.04, 0, 1.02, 0.52);
    tie.rotation.x = -0.24;
    this.bits = [];
    for (let i = 0; i < 6; i++) this.bits.push(put(f, new THREE.BoxGeometry(0.13, 0.13, 0.13), this.coatMat, 0, 0, 0, false));

    // A collar with nobody in it
    for (const side of [-1, 1]) {
      const flap = box(f, dark, 0.42, 0.6, 0.1, side * 0.32, 1.86, 0.12);
      flap.rotation.set(-0.12, side * 0.5, side * -0.36);
    }
    box(f, dark, 0.8, 0.56, 0.1, 0, 1.86, -0.28);
    tube(f, hollow, 0.3, 0.34, 0.1, 0, 1.74, 0);

    const arm = (side) => {
      const g = group(f, side * 0.46, 1.6, 0);
      rod(g, this.coatMat, 0.2, 0, 0, 0, side * 0.42, -0.62, 0.16, 0.27);
      const hand = ball(g, glove, 0.19, side * 0.56, -0.96, 0.3); // a gap, then a glove
      return { g, hand };
    };
    this.armL = arm(-1);
    this.armR = arm(1);
    this.bolt = group(this.armR.g, 0.56, -1.3, 0.34);
    const spark = lit(0xeaf5ff);
    rod(this.bolt, spark, 0.05, 0, 0, 0, 0.16, -0.36, 0);
    rod(this.bolt, spark, 0.05, 0.16, -0.36, 0, -0.04, -0.34, 0);
    rod(this.bolt, spark, 0.05, -0.04, -0.34, 0, 0.18, -0.86, 0, 0.01);
    this.bolt.visible = false;

    // Two lights under a hat that touches nothing
    this.eyes = group(f, 0, 2.2, 0.16);
    for (const x of [-0.19, 0.19]) {
      ball(this.eyes, this.lightMat, 0.11, x, 0, 0);
      put(this.eyes, new THREE.SphereGeometry(0.19, 10, 8), lit(0xbfdcff, 0.28), x, 0, 0, false);
    }
    this.hat = group(f, 0, 2.52, 0.04);
    const brim = tube(this.hat, dark, 0.82, 0.84, 0.08);
    brim.scale.z = 0.88;
    tube(this.hat, this.coatMat, 0.42, 0.5, 0.52, 0, 0.3, 0);
    tube(this.hat, lining, 0.515, 0.52, 0.13, 0, 0.12, 0);
    this.root.scale.setScalar(1.12);
  }

  update(state = {}) {
    const t = state.animTimer || 0;
    const phase = unit(state.actionPhase);
    const { actionKind } = state;
    const flinch = flinchOf(state);
    const strike = actionKind === 'nobody_blink';
    const casting = actionKind === 'nobody_bolts' || actionKind === 'nobody_pillars';
    const awake = Boolean(state.isAwakened);
    const alpha = Math.max(0.12, Math.min(1, Number.isFinite(state.blinkAlpha) ? state.blinkAlpha : 1));
    for (let i = 0; i < this.fading.length; i++) this.fading[i].opacity = alpha;

    this.float.position.y = 0.42 + Math.sin(t * 2.6) * 0.09;
    this.float.rotation.set((strike ? 0.3 : 0.06) - flinch * 0.36, 0, Math.sin(t * 1.7) * 0.04);
    for (let i = 0; i < this.hem.length; i++) this.hem[i].position.y = 0.02 + Math.sin(t * 6 + i * 1.7) * 0.07;
    for (let i = 0; i < this.bits.length; i++) {
      const k = (t * 0.8 + i * 0.37) % 1;
      this.bits[i].position.set(Math.sin(i * 2.4) * 0.8, 0.05 - k * 0.42, Math.cos(i * 2.4) * 0.6);
      this.bits[i].scale.setScalar(1 - k);
    }
    this.eyes.position.y = 2.2 + Math.sin(t * 2.6 + 0.8) * 0.05;
    this.eyes.scale.setScalar(awake ? 1.28 + Math.sin(t * 12) * 0.08 : 1);
    this.hat.position.y = 2.52 + Math.sin(t * 2.6 + 1.6) * 0.07;
    this.hat.rotation.set(-flinch * 0.3, 0, Math.sin(t * 1.9) * 0.05);
    this.armL.hand.position.y = -0.96 + Math.sin(t * 3.4) * 0.05;
    this.armR.hand.position.y = -0.96 + Math.sin(t * 3.4 + 1) * 0.05;

    const { armL, armR } = this;
    if (strike) {
      const sweep = -1.9 + phase * 2.8;
      armL.g.rotation.set(sweep, 0, -0.2);
      armR.g.rotation.set(sweep - 0.3, 0, 0.2);
    } else if (casting) { // one glove up, holding the weather
      armR.g.rotation.set(-2.9 + (actionKind === 'nobody_bolts' ? phase * 1.5 : 0), 0, 0.12);
      armL.g.rotation.set(-0.3, 0, -0.5);
    } else {
      armL.g.rotation.set(-0.12 + Math.sin(t * 2) * 0.08, 0, -0.08);
      armR.g.rotation.set(-0.12 - Math.sin(t * 2) * 0.08, 0, 0.08);
    }
    this.bolt.visible = casting;
    if (casting) this.bolt.scale.setScalar(0.8 + phase * 0.6 + Math.sin(t * 40) * 0.12);
    mood(this, this.coatMat, state, 0x4a6cff);
  }
}
