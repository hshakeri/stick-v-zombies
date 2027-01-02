// The Lucky Orb (17) in 3D: a golden capsule toy with a top hat, two gloves and a loaded
// die. It is moved by the same numbers as the 2D drawing (orb_pose.js), and its eyes are the
// same painted reels. The rig faces +Z and stands on y = 0.
import * as THREE from '../lib/three.module.min.js';
import { ball, box, group, lit, matte, paintedMat, put, tube } from './rig_kit3d.js?v=1.0';
import { REEL_H, REEL_W, paintDie, paintReel, reelKey } from './orb_pose.js?v=1.0';

const R = 1.5;
const INK = 0x1a1c2e;
const PX = 4;
const DEEP = [0xef8f1c, 0xe5542f, 0xc8309a];
const unit = (v) => (v > 0 ? Math.min(1, v) : 0);

/** What the pose looks like when only the time is known (previews and tests). */
const stance = (state) => ({
  t: state.animTimer || 0, reel: 'look', spin: 0, air: 0, squash: 0, open: 0.05, hands: 0, push: 0, shake: 0,
  act: state.isAwakened ? 1 : 0, off: 0, dizzy: false, facing: 0, cold: Boolean(state.isFrozen)
});
function star() {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2; const q = i % 2 ? 0.15 : 0.34; return new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q); });
  return new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.12, bevelEnabled: false });
}

export class LuckyOrbRig3D {
  constructor() {
    this.root = new THREE.Group();
    this.look = 0;
    this.turn = group(this.root); // turns the face towards us
    this.ball = group(this.turn, 0, R + 0.08, 0);
    this.goldMat = matte(0xffcb35, 0.28, 0.18);
    this.deepMat = matte(DEEP[0], 0.34, 0.1);
    const cream = matte(0xfff1bd, 0.5);
    const ink = matte(INK, 0.55);
    const white = matte(0xffffff, 0.6);
    const red = matte(0xff5d78, 0.6);

    // The lower half: teeth on the rim, and what one could win inside
    put(this.ball, new THREE.SphereGeometry(R, 30, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), this.deepMat);
    const rim = put(this.ball, new THREE.TorusGeometry(R + 0.01, 0.1, 8, 34), cream, 0, -0.06, 0);
    rim.rotation.x = Math.PI / 2;
    const dark = put(this.ball, new THREE.CircleGeometry(R - 0.03, 30), matte(0x431a58, 0.9), 0, -0.05, 0, false);
    dark.rotation.x = -Math.PI / 2;
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.3;
      put(this.ball, new THREE.ConeGeometry(0.13, 0.26, 4), white, Math.sin(a) * (R - 0.14), 0.1, Math.cos(a) * (R - 0.14));
    }
    const badge = put(this.ball, new THREE.CircleGeometry(0.42, 22), paintedMat(64, 64, (c) => {
      c.fillStyle = '#fff6dc';
      c.fillRect(0, 0, 64, 64);
      c.lineWidth = 7;
      c.strokeStyle = '#1a1c2e';
      c.beginPath();
      c.arc(32, 32, 28.5, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#1a1c2e';
      c.font = "400 42px 'Bungee', Impact, sans-serif";
      c.textAlign = 'center';
      c.fillText('?', 32, 47);
    }), 0, -0.86, 1.28, false);
    badge.rotation.x = 0.6;
    this.prizes = group(this.ball, 0, -0.5, 0.2);
    this.star = put(this.prizes, star(), lit(0xffe14d), -0.3, 0.3, 0.3, false);
    const dieMat = paintedMat(64, 64, (c) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 64, 64); c.translate(32, 32); paintDie(c, 60); });
    this.won = box(this.prizes, dieMat, 0.4, 0.4, 0.4, 0.4, 0.28, 0.35);

    // The upper half, hinged at the back
    this.lid = group(this.ball, 0, 0.06, -R + 0.1);
    const lid = group(this.lid, 0, 0, R - 0.1);
    put(lid, new THREE.SphereGeometry(R, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2), this.goldMat);
    const band = put(lid, new THREE.TorusGeometry(R + 0.01, 0.1, 8, 34), cream, 0, 0.02, 0);
    band.rotation.x = Math.PI / 2;
    const inside = put(lid, new THREE.CircleGeometry(R - 0.03, 30), new THREE.MeshStandardMaterial({ color: 0x5a2673, roughness: 0.9, side: THREE.DoubleSide }), 0, 0.01, 0, false);
    inside.rotation.x = Math.PI / 2;
    this.shown = '';
    this.reels = [-1, 1].map((side, i) => {
      const at = new THREE.Vector3(side * 0.44, 0.66, 1.3).normalize();
      const eye = group(lid, at.x * R, at.y * R, at.z * R);
      eye.lookAt(at.x * 9, at.y * 9, at.z * 9);
      box(eye, ink, REEL_W / 31, REEL_H / 31, 0.3, 0, 0, -0.12);
      const canvas = globalThis.document?.createElement?.('canvas');
      const pen = canvas?.getContext?.('2d') || null;
      let map = null;
      if (pen) {
        canvas.width = (REEL_W + 3) * PX;
        canvas.height = (REEL_H + 3) * PX;
        map = new THREE.CanvasTexture(canvas);
        map.colorSpace = THREE.SRGBColorSpace;
      }
      const mat = new THREE.MeshBasicMaterial({ map, color: 0xffffff, transparent: Boolean(map), alphaTest: map ? 0.4 : 0 });
      put(eye, new THREE.PlaneGeometry((REEL_W + 3) / 30, (REEL_H + 3) / 30), mat, 0, 0, 0.05, false);
      return { pen, mat, i };
    });

    // The hat keeps upright while the ball rolls
    this.hat = group(this.turn, 0, 0, 0);
    const felt = matte(0x4a3f7a, 0.8);
    tube(this.hat, matte(0x39305f, 0.8), 0.84, 0.84, 0.09, 0, 0, 0);
    tube(this.hat, felt, 0.6, 0.5, 0.94, 0, 0.5, 0);
    tube(this.hat, red, 0.525, 0.515, 0.22, 0, 0.18, 0);
    const ticket = box(this.hat, matte(0xfff6dc, 0.7), 0.34, 0.44, 0.04, 0.26, 0.42, 0.5);
    ticket.rotation.set(-0.1, 0.4, -0.25);

    this.gloves = [-1, 1].map((side) => {
      const g = group(this.turn, side * 1.9, 0.9, 0.3);
      ball(g, white, 0.34);
      for (const q of [-0.2, 0, 0.2]) { const f = put(g, new THREE.CapsuleGeometry(0.105, 0.24, 3, 8), white, q, 0.4, 0); f.rotation.z = -q * 0.6; }
      const thumb = put(g, new THREE.CapsuleGeometry(0.1, 0.16, 3, 8), white, -side * 0.34, 0.14, 0.04);
      thumb.rotation.z = side * 0.9;
      tube(g, red, 0.27, 0.3, 0.18, 0, -0.32, 0);
      return { side, g };
    });
    this.die = box(this.turn, dieMat, 0.46, 0.46, 0.46, -1.9, 1.7, 0.3);
    this.halo = [0, 1, 2].map(() => put(this.turn, star(), lit(0xffe14d), 0, 0, 0, false));
  }

  /** Paints the two reels when they have changed. */
  paint(p) {
    const back = p.facing < 0 && (p.reel === 'look' || p.reel === 'dash') ? -1 : 1; // they point to where it goes
    const key = `${reelKey(p)} ${back}`;
    if (key === this.shown) return;
    this.shown = key;
    for (const { pen, mat, i } of this.reels) {
      if (!pen) continue;
      pen.setTransform?.(1, 0, 0, 1, 0, 0);
      pen.clearRect?.(0, 0, (REEL_W + 3) * PX, (REEL_H + 3) * PX);
      pen.setTransform?.(PX * back, 0, 0, PX, ((REEL_W + 3) * PX) / 2, ((REEL_H + 3) * PX) / 2);
      paintReel(pen, p, back < 0 ? 1 - i : i);
      mat.map.needsUpdate = true;
    }
  }

  update(state = {}) {
    const p = state.orb || stance(state);
    const { t, open, hands, push, squash, spin } = p;
    const rolling = p.reel === 'dash' && push === 0;
    const flinch = unit((state.flinchTimer || 0) / 0.18);
    const bob = rolling ? 0 : Math.sin(t * 3.2) * 0.06;
    const shake = p.shake ? Math.sin(t * 46) * 0.09 : 0;

    this.look += ((p.facing || 0) * (rolling ? -0.3 : -0.74) - this.look) * 0.14;
    this.turn.rotation.y = this.look;
    this.ball.position.set(shake, R + 0.08 + bob - squash * 0.26, 0);
    this.ball.scale.set(1 + squash * 0.13, 1 - squash * 0.17, 1 + squash * 0.13);
    this.ball.rotation.set(spin - push * 0.2 - flinch * 0.2 + p.off * 0.5, 0, p.dizzy ? Math.sin(t * 3.4) * 0.2 : 0);
    this.lid.rotation.x = -open * 0.66;
    this.prizes.visible = open > 0.12;
    this.prizes.position.y = -0.5 + open * 0.55;
    this.star.rotation.z = t * 1.6;
    this.won.rotation.set(t * 1.3, t * 1.7, 0);
    this.paint(p);

    // On its head, or flying along above it
    const top = this.ball.position.y + R * this.ball.scale.y;
    if (rolling) this.hat.position.set(0, top + 0.16 + p.air * 0.34, -0.2);
    else this.hat.position.set(shake, top - 0.08 + open * 0.42, -0.42 - open * 0.5);
    this.hat.rotation.set(rolling ? -0.1 : -0.24 - open * 0.6 + p.off * 0.4, 0, rolling ? Math.sin(t * 14) * 0.14 : 0.1);

    for (const { side, g } of this.gloves) {
      const up = Math.max(0, hands);
      const down = Math.max(0, -hands);
      const wave = Math.sin(t * 3 + side) * 0.1;
      g.visible = !rolling;
      g.position.set(side * (1.92 - up * 0.3), 0.95 + wave + up * 2.5 - down * 0.6 + push * 0.1, 0.35 + down * 0.6 - push * 1.5);
      g.rotation.set(push * -1.2 - down * 1.2, 0, up > 0.2 ? side * -0.2 : side * -2.5 * (1 - push));
    }
    const near = this.gloves[0].g.position;
    const toss = Math.abs(Math.sin(t * 2.6));
    this.die.visible = !rolling && hands <= 0.05 && push < 0.05 && !p.dizzy && !p.off;
    this.die.position.set(near.x, near.y + 0.66 + toss * 0.85, near.z);
    this.die.rotation.set(t * 4, t * 3, 0);
    this.halo.forEach((s, i) => {
      s.visible = p.dizzy;
      s.position.set(Math.cos(t * 5 + i * 2.1) * 1.25, top + 1.25, Math.sin(t * 5 + i * 2.1) * 1.25);
    });

    this.deepMat.color.setHex(p.cold ? 0x7db9d1 : DEEP[p.act] || DEEP[0]);
    if (state.hitFlash || this._flashOn) return; // rig_feel3d owns the surfaces while a hit flashes
    for (const mat of [this.goldMat, this.deepMat]) {
      mat.emissive.setHex(state.isHurt ? 0xffffff : p.cold ? 0x38bdf8 : 0xffa51f);
      mat.emissiveIntensity = state.isHurt ? 0.45 : p.cold ? 0.35 : 0.1 + p.act * 0.05 * (1 + Math.sin(t * 8));
    }
  }
}
