// Chef Scorch in 3D: the burning cook (setCuredMode(false)) and the cook he turns
// back into (setCuredMode(true)), his cleaver and his meatball. Feet flush at y = 0.
// The fight is in chef_scorch.js, the 2D drawing in 2d/chef2d.js.
import * as THREE from '../lib/three.module.min.js';

const matte = (color, roughness = 0.62, metalness = 0.05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const lit = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });

function box(parent, mat, w, h, d, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}
function ball(parent, mat, r, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}
function tube(parent, mat, r0, r1, h, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 14), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

/** The cleaver he throws: a square blade with a hole, on a riveted handle. */
export function createCleaverMesh3D() {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xdfe6f0, emissive: 0x334155, emissiveIntensity: 0.22, metalness: 0.7, roughness: 0.22 });
  box(g, matte(0x8a5a33, 0.75), 0.17, 0.66, 0.17, 0, -0.42);
  const rivet = matte(0xe8c27a, 0.3, 0.6);
  box(g, rivet, 0.09, 0.09, 0.2, 0, -0.3);
  box(g, rivet, 0.09, 0.09, 0.2, 0, -0.56);
  box(g, steel, 0.8, 0.82, 0.09, 0.2, 0.32);
  box(g, lit(0xffffff), 0.07, 0.8, 0.11, 0.58, 0.32);
  const hole = tube(g, matte(0x2e3347), 0.09, 0.09, 0.12, -0.02, 0.56);
  hole.rotation.x = Math.PI / 2;
  return g;
}

/** A meatball in flames, with a little sauce. */
export function createMeatballMesh3D() {
  const g = new THREE.Group();
  ball(g, matte(0x7a4128, 0.85), 0.3);
  const sauce = matte(0xe8452c, 0.35);
  box(g, sauce, 0.3, 0.1, 0.3, 0.02, 0.25, 0.02);
  box(g, sauce, 0.1, 0.2, 0.1, 0.16, 0.16, 0.18);
  const hot = [lit(0xff8a2b, 0.9), lit(0xffd84d, 0.9), lit(0xe8452c, 0.85)];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.32, 6), hot[i % 3]);
    tongue.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, (i % 2 ? 0.1 : -0.1));
    tongue.rotation.z = a - Math.PI / 2;
    g.add(tongue);
  }
  return g;
}

export class ChefScorchRig3D {
  constructor() {
    this.root = new THREE.Group();
    this.isCured = false;
    this.flames = [];

    // Materials of its own, so the hit flash and the disposal stay clean
    this.clothMat = matte(0xf4efe2, 0.7);
    this.checkMat = matte(0xe4e1d6, 0.72);
    this.checkDarkMat = matte(0x4b5170, 0.72);
    this.clogMat = matte(0x23263a, 0.55);
    this.skinMat = matte(0xe3a573, 0.68);
    this.scarfMat = matte(0x2bb3a3, 0.6);
    this.buttonMat = matte(0xff6b4a, 0.35);
    this.charMat = matte(0x4a342b, 0.9);
    this.potMat = matte(0x2e3347, 0.45, 0.35);
    this.potRimMat = matte(0x4a5270, 0.4, 0.4);
    this.sausageMat = matte(0xd1603f, 0.5);
    this.steelMat = matte(0xdfe6f0, 0.25, 0.65);
    this.inkMat = lit(0x1a1c2e);
    this.whiteMat = lit(0xffffff);
    this.emberMat = lit(0xffb02e);
    this.blushMat = lit(0xf08d84);
    this.starMat = lit(0xffd84d);
    this.flameMats = [lit(0xe8452c, 0.85), lit(0xff8a2b, 0.92), lit(0xffd84d, 0.98)];
    for (const m of this.flameMats) m.depthWrite = false; // so the inner tongues show through

    this._legs();
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.y = 1.24;
    this.root.add(this.bodyPivot);
    this._jacket();
    this._pot();
    this.sootGroups = [];
    this.armL = this._arm(-1);
    this.armR = this._arm(1);
    this.handCleaver = createCleaverMesh3D();
    this.handCleaver.position.set(0.06, -1.62, 0.3);
    this.handCleaver.rotation.x = Math.PI;
    this.handCleaver.visible = false;
    this.ladle = new THREE.Group();
    this.ladle.visible = false;
    tube(this.ladle, this.steelMat, 0.05, 0.05, 0.9, 0, -1.72, 0.1);
    const bowl = ball(this.ladle, this.steelMat, 0.24, 0, -2.2, 0.1);
    bowl.scale.y = 0.7;
    this.armR.add(this.handCleaver, this.ladle);
    this.bodyPivot.add(this.armL, this.armR);
    this._head();

    this.starGroup = new THREE.Group();
    this.starGroup.visible = false;
    this.stars = [];
    for (let i = 0; i < 6; i++) this.stars.push(box(this.starGroup, this.starMat, 0.18, 0.18, 0.18));
    this.root.add(this.starGroup);
    this.root.scale.setScalar(1.18);
  }

  /** A flame that flickers in update(): three cones inside one another. */
  _flame(parent, x, y, z, size) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    for (let i = 0; i < 3; i++) {
      const k = 1 - i * 0.3;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(size * 0.38 * k, size * k, 7), this.flameMats[i]);
      cone.position.y = size * k * 0.5;
      cone.renderOrder = i + 1;
      g.add(cone);
    }
    parent.add(g);
    this.flames.push(g);
    return g;
  }

  _legs() {
    const leg = (side) => {
      const g = new THREE.Group();
      g.position.set(side * 0.34, 1.24, 0);
      box(g, this.checkMat, 0.5, 0.9, 0.52, 0, -0.44);
      for (let i = 0; i < 4; i++) box(g, this.checkDarkMat, 0.25, 0.2, 0.54, i % 2 ? 0.13 : -0.13, -0.12 - i * 0.21);
      box(g, this.clogMat, 0.54, 0.36, 0.72, 0, -1.06, 0.08);
      this.root.add(g);
      return g;
    };
    this.legL = leg(-1);
    this.legR = leg(1);
  }

  _jacket() {
    const b = this.bodyPivot;
    box(b, this.clothMat, 1.26, 1.34, 0.76, 0, 0.62);
    for (let i = 0; i < 6; i++) {
      const btn = tube(b, this.buttonMat, 0.075, 0.075, 0.07, i % 2 ? 0.24 : -0.24, 0.98 - (i >> 1) * 0.3, 0.4);
      btn.rotation.x = Math.PI / 2;
    }
    box(b, this.scarfMat, 0.96, 0.18, 0.86, 0, 1.24, 0.02);
    const knot = box(b, this.scarfMat, 0.34, 0.34, 0.12, 0, 1.08, 0.42);
    knot.rotation.z = Math.PI / 4;
    this.charGroup = new THREE.Group(); // a burnt hem and a hole
    for (let i = 0; i < 6; i++) box(this.charGroup, this.charMat, 0.22, 0.16 + (i % 2) * 0.12, 0.79, -0.53 + i * 0.212, 0.05 + (i % 2) * 0.05);
    box(this.charGroup, this.charMat, 0.26, 0.24, 0.05, 0.42, 0.72, 0.38);
    b.add(this.charGroup);
  }

  _pot() {
    this.potGroup = new THREE.Group();
    this.potGroup.position.set(0, 0.68, -0.86);
    const belly = ball(this.potGroup, this.potMat, 0.82);
    belly.scale.y = 0.92;
    tube(this.potGroup, this.potRimMat, 0.78, 0.78, 0.18, 0, 0.62);
    tube(this.potGroup, this.emberMat, 0.66, 0.66, 0.04, 0, 0.72);
    box(this.potGroup, this.potRimMat, 0.22, 0.34, 0.24, -0.86, 0.34);
    box(this.potGroup, this.potRimMat, 0.22, 0.34, 0.24, 0.86, 0.34);
    for (let i = 0; i < 4; i++) this._flame(this.potGroup, -0.42 + i * 0.28, 0.72, i % 2 ? 0.12 : -0.14, 0.62 + (i % 2) * 0.24);
    this.bodyPivot.add(this.potGroup);

    this.sausageGroup = new THREE.Group();
    this.sausageGroup.position.set(0.2, 0.36, -1.3);
    for (let i = 0; i < 4; i++) {
      const s = ball(this.sausageGroup, this.sausageMat, 0.17, i % 2 ? 0.1 : -0.06, -0.16 - i * 0.28, -0.3 - i * 0.12);
      s.scale.set(0.85, 1.35, 0.85);
      s.rotation.z = i % 2 ? 0.5 : -0.5;
    }
    this.bodyPivot.add(this.sausageGroup);
  }

  _arm(side) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.86, 1.14, 0.02);
    box(arm, this.clothMat, 0.5, 0.66, 0.5, 0, -0.28);
    box(arm, this.skinMat, 0.4, 0.34, 0.4, 0, -0.76);
    const soot = new THREE.Group();
    box(soot, this.charMat, 0.24, 0.2, 0.05, 0.04, -0.74, 0.2);
    box(soot, this.charMat, 0.05, 0.22, 0.22, side * 0.2, -0.78, -0.04);
    box(soot, this.charMat, 0.4, 0.14, 0.42, 0, -1.4, 0.02);
    this.sootGroups.push(soot);
    box(arm, this.clothMat, 0.5, 0.12, 0.5, 0, -0.96);
    box(arm, this.scarfMat, 0.46, 0.42, 0.48, 0, -1.2);
    box(arm, this.scarfMat, 0.14, 0.26, 0.22, -side * 0.28, -1.14, 0.1);
    arm.add(soot);
    return arm;
  }

  _head() {
    const h = this.headPivot = new THREE.Group();
    h.position.set(0, 1.32, 0.04);
    this.bodyPivot.add(h);
    box(h, this.skinMat, 1.04, 0.98, 1, 0, 0.49);
    ball(h, this.skinMat, 0.15, 0, 0.44, 0.56);

    this.faceSoot = new THREE.Group();
    for (const [x, y, w, t] of [[-0.36, 0.84, 0.24, 0.16], [0.3, 0.88, 0.28, 0.14], [-0.4, 0.34, 0.2, 0.28], [0.38, 0.28, 0.22, 0.2], [0.02, 0.06, 0.34, 0.1]]) {
      box(this.faceSoot, this.charMat, w, t, 0.04, x, y, 0.5);
    }

    this.emberEyes = new THREE.Group();
    this.kindEyes = new THREE.Group();
    for (const side of [-1, 1]) {
      box(this.emberEyes, this.inkMat, 0.3, 0.26, 0.04, side * 0.24, 0.6, 0.505);
      box(this.emberEyes, this.emberMat, 0.2, 0.17, 0.05, side * 0.23, 0.6, 0.515);
      box(this.emberEyes, this.whiteMat, 0.08, 0.08, 0.05, side * 0.21, 0.61, 0.53);
      this._flame(this.emberEyes, side * 0.25, 0.72, 0.5, 0.3);
      box(this.kindEyes, this.inkMat, 0.12, 0.17, 0.05, side * 0.22, 0.58, 0.51);
      box(this.kindEyes, this.whiteMat, 0.05, 0.05, 0.05, side * 0.22 + 0.03, 0.63, 0.525);
      box(this.kindEyes, this.blushMat, 0.18, 0.1, 0.04, side * 0.37, 0.36, 0.5);
    }

    this.mouthCavity = box(h, this.inkMat, 0.5, 0.17, 0.06, 0, 0.18, 0.5);
    this.teeth = new THREE.Group();
    for (let i = 0; i < 4; i++) box(this.teeth, this.whiteMat, 0.09, 0.09, 0.06, -0.165 + i * 0.11, 0.23, 0.52);
    this.mouthFire = this._flame(h, 0, 0.06, 0.56, 0.42);
    this.mouthFire.visible = false;
    this.smile = new THREE.Group();
    box(this.smile, this.inkMat, 0.3, 0.07, 0.05, 0, 0.2, 0.505);
    box(this.smile, this.inkMat, 0.07, 0.09, 0.05, -0.17, 0.25, 0.505);
    box(this.smile, this.inkMat, 0.07, 0.09, 0.05, 0.17, 0.25, 0.505);

    // The hat: a band and three puffs, burnt open on top until he is put out
    tube(h, this.clothMat, 0.58, 0.56, 0.36, 0, 1.12);
    ball(h, this.clothMat, 0.44, -0.3, 1.5, 0.06);
    ball(h, this.clothMat, 0.42, 0.32, 1.52, -0.04);
    ball(h, this.clothMat, 0.48, 0, 1.62, 0);
    this.hatFire = new THREE.Group();
    for (let i = 0; i < 5; i++) box(this.hatFire, this.charMat, 0.24, 0.2, 0.7, -0.44 + i * 0.22, 1.86 + (i % 2) * 0.07, 0);
    this._flame(this.hatFire, -0.24, 1.92, 0, 0.6);
    this._flame(this.hatFire, 0.06, 1.98, 0.06, 0.86);
    this._flame(this.hatFire, 0.32, 1.92, -0.06, 0.56);

    h.add(this.faceSoot, this.emberEyes, this.kindEyes, this.teeth, this.smile, this.hatFire);
    this.kindEyes.visible = this.smile.visible = false;
  }

  /** From the burning boss to the cook he was, and back. */
  setCuredMode(cured) {
    const on = this.isCured = Boolean(cured);
    for (const g of [this.potGroup, this.sausageGroup, this.charGroup, this.faceSoot, this.emberEyes, this.teeth, this.mouthCavity, this.hatFire, ...this.sootGroups]) g.visible = !on;
    for (const g of [this.kindEyes, this.smile, this.ladle, this.starGroup]) g.visible = on;
    this.clothMat.color.setHex(on ? 0xffffff : 0xf4efe2);
    this.skinMat.color.setHex(on ? 0xf3bd92 : 0xe3a573);
    if (on) this.handCleaver.visible = this.mouthFire.visible = false;
  }

  _glow(mat, hex, strength) {
    mat.emissive.setHex(hex);
    mat.emissiveIntensity = strength;
  }

  update({
    pose = 'idle',
    animTimer = 0,
    isGrounded = true,
    isHurt = false,
    hitFlash = false,
    isAwakened = false,
    isFrozen = false,
    actionKind = null,
    actionPhase = 0,
    jawOpen = 0.14,
    coilCharge = 0,
    holdingCleaver = false,
    mouthFireCharge = 0,
    stridePhase = null,
    flinchTimer = 0,
    isCured = false,
    transformProgress = 1
  } = {}) {
    if (isCured !== this.isCured) this.setCuredMode(isCured);

    if (this.isCured) {
      const p = Math.max(0, Math.min(1, transformProgress ?? 1));
      this.root.scale.setScalar(1.18 - p * 0.34);
      this.bodyPivot.position.y = 1.24;
      this.bodyPivot.rotation.set(0, 0, Math.sin(animTimer * 4.5) * 0.05);
      this.headPivot.rotation.set(-0.08, Math.sin(animTimer * 3.5) * 0.12, Math.sin(animTimer * 6) * 0.07);
      this.armR.rotation.set(-2.55, 0, -0.45 + Math.sin(animTimer * 10) * 0.42); // the ladle, waved
      this.armL.rotation.set(-0.35, 0, 0.38);
      this.legL.rotation.x = Math.sin(animTimer * 7) * 0.18;
      this.legR.rotation.x = -this.legL.rotation.x;
      const glow = p < 1 ? (1 - p) * 0.9 : 0;
      this._glow(this.clothMat, glow > 0.02 ? 0xffd84d : 0x000000, glow);
      for (let i = 0; i < this.stars.length; i++) {
        const a = animTimer * 2.8 + (i * Math.PI) / 3;
        const r = 1.05 + (1 - p) * 0.8;
        this.stars[i].position.set(Math.cos(a) * r, 0.9 + ((animTimer * 0.9 + i / 6) % 1) * 2.6, Math.sin(a) * r);
        this.stars[i].rotation.set(animTimer * 4, animTimer * 3, 0);
      }
      return;
    }

    const phase = Math.max(0, Math.min(1, actionPhase || 0));
    if (!hitFlash && !this._flashOn) { // rig_feel3d owns these while a hit flashes
      if (isHurt) {
        this._glow(this.potMat, 0xff8a2b, 0.7);
        this._glow(this.clothMat, 0xffd84d, 0.45);
      } else if (isFrozen) {
        this._glow(this.potMat, 0x38bdf8, 0.45);
        this._glow(this.clothMat, 0x38bdf8, 0.35);
      } else if (isAwakened) {
        const pulse = 0.25 + Math.sin(animTimer * 11) * 0.12;
        this._glow(this.potMat, 0xb93a1c, pulse * 1.6);
        this._glow(this.clothMat, 0xc2501c, pulse * 0.7);
      } else {
        this._glow(this.potMat, 0x000000, 0);
        this._glow(this.clothMat, 0x000000, 0);
      }
    }

    const heat = isAwakened ? 1.4 : 1;
    for (let i = 0; i < this.flames.length; i++) {
      const f = this.flames[i];
      f.scale.set(heat, heat * (1 + Math.sin(animTimer * 13 + i * 2.1) * 0.2), heat);
      f.rotation.z = Math.sin(animTimer * 9 + i * 1.7) * 0.16;
    }
    this.mouthCavity.scale.y = 0.65 + Math.max(0.08, Math.min(1, jawOpen || 0.14)) * 1.35;
    this.mouthFire.visible = mouthFireCharge > 0.08;
    if (this.mouthFire.visible) this.mouthFire.scale.multiplyScalar(0.55 + Math.min(1, mouthFireCharge) * 0.95);
    this.handCleaver.visible = Boolean(holdingCleaver);
    this.sausageGroup.rotation.z = Math.sin(animTimer * (isAwakened ? 7.5 : 4.2)) * 0.24;

    const sp = Number.isFinite(stridePhase) ? stridePhase : animTimer * 7.5;
    const moving = isGrounded && (pose === 'walk' || pose === 'run' || pose === 'zombie_walk');
    const stride = moving ? Math.sin(sp) * 0.58 : 0;
    const drop = Math.max(0, Math.min(1, coilCharge || 0)) * 0.32;
    this.root.scale.set(1.18 * (1 + drop * 0.35), 1.18 * (1 - drop * 0.32), 1.18 * (1 + drop * 0.2));
    const { legL, legR, bodyPivot: body, armL, armR, headPivot: head } = this;
    body.position.y = 1.24;

    if (!isGrounded) { // up in the air, arms wide, about to land flat
      legL.rotation.x = -0.68;
      legR.rotation.x = 0.45;
      body.rotation.set(0.28, 0, 0);
      armL.rotation.set(-2.25, 0, 0.45);
      armR.rotation.set(-2.25, 0, -0.45);
      head.rotation.set(0.18, 0, 0);
    } else if (actionKind === 'chef_stomp') {
      legL.rotation.x = legR.rotation.x = 0;
      body.position.y -= drop * 0.45;
      body.rotation.set(0.32, 0, 0);
      armL.rotation.set(-0.6, 0, 0.55);
      armR.rotation.set(-0.6, 0, -0.55);
      head.rotation.set(-0.15, 0, 0);
    } else if (actionKind === 'chef_cleaver') {
      legL.rotation.x = -0.2;
      legR.rotation.x = 0.2;
      body.rotation.set(0.08, holdingCleaver ? -0.35 : 0.25, 0);
      armR.rotation.set(holdingCleaver ? -2.35 : -2.35 + phase * 3.1, 0, -0.25);
      armL.rotation.set(-0.45, 0, 0.35);
      head.rotation.set(0, 0, 0);
    } else if (actionKind === 'chef_fire' || actionKind === 'chef_roar') {
      const roar = actionKind === 'chef_roar';
      legL.rotation.x = -0.15;
      legR.rotation.x = 0.15;
      body.rotation.set(roar ? -0.22 : 0.14, 0, 0);
      armL.rotation.set(-1.15, 0, 0.65);
      armR.rotation.set(-1.15, 0, -0.65);
      head.rotation.set(roar ? -0.25 : 0.08, 0, Math.sin(animTimer * 18) * 0.06);
    } else {
      legL.rotation.x = stride;
      legR.rotation.x = -stride;
      body.position.y += moving ? Math.abs(Math.cos(sp)) * 0.1 : Math.sin(animTimer * 3.5) * 0.03;
      body.rotation.set(flinchTimer > 0 ? -0.04 : 0.14, 0, moving ? Math.sin(sp) * 0.06 : 0);
      armL.rotation.set(-stride * 0.7 - 0.24, 0, 0.24);
      armR.rotation.set(stride * 0.7 - 0.24, 0, -0.24);
      head.rotation.set(0.02, 0, Math.sin(animTimer * 2.8) * 0.04);
    }
  }
}
