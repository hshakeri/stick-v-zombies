import { strikeTime } from '../../js/entities/stickman.js?v=11.1';
import * as THREE from '../lib/three.module.min.js';
import { getVoxelTexture } from './textures3d.js?v=11.3';
import { HIT_FLASH_INTENSITY, hitFlashColor } from './rig_feel3d.js?v=1.1';

export const SHOULDER_Y = 1.60;
export const LINE_RADIUS = 0.052;

export const SHARED_GEOS = {
  segment: new THREE.CylinderGeometry(LINE_RADIUS, LINE_RADIUS, 1.0, 12),
  solidHead: new THREE.SphereGeometry(0.35, 18, 16),
  hollowHead: new THREE.TorusGeometry(0.34, 0.058, 14, 32),
  eye: new THREE.SphereGeometry(0.05, 8, 8),
  // One four-sided mesh for the knot and loose end, visible even in profile.
  officeTie: new THREE.LatheGeometry([
    new THREE.Vector2(0, -0.62), new THREE.Vector2(0.11, -0.50),
    new THREE.Vector2(0.045, -0.14), new THREE.Vector2(0.11, 0), new THREE.Vector2(0, 0)
  ], 4)
};
for (const geo of Object.values(SHARED_GEOS)) {
  geo.isShared = true;
  geo.userData = geo.userData || {};
  geo.userData.isShared = true;
}

export const POSE_KEYS = Object.freeze([
  'torsoLean',
  'headTilt',
  'hipZ',
  'liftY',
  'thighL',
  'kneeL',
  'thighR',
  'kneeR',
  'uArmL',
  'elbowL',
  'uArmR',
  'elbowR'
]);
const UP_VEC = new THREE.Vector3(0, 1, 0);
const TEMP_A = new THREE.Vector3();
const TEMP_B = new THREE.Vector3();
const TEMP_DIR = new THREE.Vector3();

export function disposeHierarchy(root, keepShared = true) {
  if (!root) return;
  root.traverse((child) => {
    if (child.geometry) {
      if (!keepShared || (!child.geometry.isShared && !child.geometry.userData?.isShared)) {
        child.geometry.dispose?.();
      }
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m) continue;
        if (!keepShared || (!m.isShared && !m.userData?.isShared)) {
          // Canvas textures (signs, labels) are not freed by material.dispose().
          if (m.map && (!keepShared || !m.map.isShared)) m.map.dispose?.();
          m.dispose?.();
        }
      }
    }
  });
}

export function setCylinderBetween(mesh, x1, y1, z1, x2, y2, z2) {
  if (mesh.setCyl) {
    mesh.setCyl(x1, y1, z1, x2, y2, z2);
    return;
  }
  const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
  const lenSq = dx * dx + dy * dy + dz * dz;
  if (lenSq < 1e-8) { mesh.visible = false; return; }
  mesh.visible = true;
  mesh.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
  const len = Math.sqrt(lenSq);
  mesh.scale.set(1.0, len + LINE_RADIUS * 0.85, 1.0);
  const invLen = 1.0 / len;
  const ex = dx * invLen, ey = dy * invLen, ez = dz * invLen;
  const n = ey + 1.0;
  if (n < 1e-6) {
    mesh.quaternion.set(0.0, 0.0, 1.0, 0.0);
  } else {
    const qx = ez, qz = -ex, qw = n;
    const qLen = 1.0 / Math.sqrt(qx * qx + qz * qz + qw * qw);
    mesh.quaternion.set(qx * qLen, 0.0, qz * qLen, qw * qLen);
  }
}

export function buildVoxelWeaponMesh(weaponType) {
  const group = new THREE.Group();
  if (weaponType === 'pencil') {
    const shaftMat = new THREE.MeshStandardMaterial({ color: 0xff9800, roughness: 0.4 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffb74d, roughness: 0.4 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xffcc80, roughness: 0.6 });
    const leadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3 });
    const ferruleMat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, metalness: 0.7, roughness: 0.25 });
    const eraserMat = new THREE.MeshStandardMaterial({ color: 0xff80ab, roughness: 0.5 });

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.0, 6), shaftMat);
    shaft.position.y = 0.6;
    shaft.castShadow = true;

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.02, 0.23), stripeMat);
    stripe.position.y = 0.6;

    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.45, 6), woodMat);
    cone.position.y = 1.82;

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 6), leadMat);
    tip.position.y = 1.98;

    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.2, 8), ferruleMat);
    ferrule.position.y = -0.48;

    const eraser = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 8), eraserMat);
    eraser.position.y = -0.72;

    group.add(shaft, stripe, cone, tip, ferrule, eraser);
  } else if (weaponType === 'staff') {
    const rodMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.55, roughness: 0.3 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.7, roughness: 0.2, emissive: 0x553300 });
    const cmdMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture('command_block'),
      emissive: 0xff8800,
      emissiveIntensity: 0.35
    });

    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.5, 0.11), rodMat);
    rod.position.y = 0.55;
    rod.castShadow = true;

    const ringBot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), goldMat);
    ringBot.position.y = -0.65;

    const prongBase = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.16), goldMat);
    prongBase.position.y = 1.8;

    const prongL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.16), goldMat);
    prongL.position.set(-0.25, 2.12, 0);

    const prongR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.16), goldMat);
    prongR.position.set(0.25, 2.12, 0);

    const cmdBlock = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), cmdMat);
    cmdBlock.position.set(0, 2.15, 0);
    cmdBlock.name = 'cmdCore';

    group.add(rod, ringBot, prongBase, prongL, prongR, cmdBlock);
  } else if (weaponType === 'eraser') {
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xff80ab, roughness: 0.45 });
    const darkPinkMat = new THREE.MeshStandardMaterial({ color: 0xf50057, roughness: 0.45 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.35 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.15, 0.3), pinkMat);
    body.position.y = 0.55;
    body.castShadow = true;

    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.17, 0.32), darkPinkMat);
    edge.position.set(0.24, 0.55, 0);

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.45, 0.34), sleeveMat);
    sleeve.position.y = 0.28;

    group.add(body, edge, sleeve);
  } else if (weaponType === 'vira_blades') {
    const hiltMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4 });
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xff1744,
      emissive: 0xff0033,
      emissiveIntensity: 0.85,
      roughness: 0.2
    });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.14), hiltMat);
    hilt.position.y = 0.08;

    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1.85, 4), bladeMat);
    blade.position.y = 1.02;

    const core = new THREE.Mesh(new THREE.ConeGeometry(0.06, 1.65, 4), coreMat);
    core.position.y = 0.98;

    group.add(hilt, blade, core);
  } else if (weaponType === 'toolbar_staff') {
    // Agent's Adobe/Media UI Toolbar Staff (AvA Season 3)
    const barMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.25 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const pauseMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 0.12), barMat);
    rod.position.y = 0.65;
    const uiPanel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.16), barMat);
    uiPanel.position.y = 1.65;
    const pauseL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.32, 0.18), pauseMat);
    pauseL.position.set(-0.07, 1.82, 0);
    const pauseR = pauseL.clone();
    pauseR.position.x = 0.07;
    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.18), glowMat);
    slider.position.set(0, 1.42, 0);
    group.add(rod, uiPanel, pauseL, pauseR, slider);
  } else if (weaponType === 'pixel_bazooka') {
    // Ballista's 8-Bit Pixel Bazooka / Heavy Blaster
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.4 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
    const muzzleMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });

    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.85, 0.38), gunMat);
    barrel.position.y = 0.75;
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.45, 0.44), darkMat);
    vent.position.y = 1.35;
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.3), muzzleMat);
    muzzle.position.y = 1.72;
    group.add(barrel, vent, muzzle);
  } else if (weaponType === 'stone_spear') {
    // Primal's Prehistoric Stone Spear
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
    const wrapMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.2 });

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.5, 6), woodMat);
    shaft.position.y = 0.65;
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.2), wrapMat);
    wrap.position.y = 1.75;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 4), stoneMat);
    tip.position.y = 2.18;
    group.add(shaft, wrap, tip);
  } else if (weaponType === 'hazard_sign') {
    // Hazard's High-Voltage Caution Triangle Gadget
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
    const signMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
      roughness: 0.3
    });
    const bangMat = new THREE.MeshBasicMaterial({ color: 0x111827 });

    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.1), poleMat);
    pole.position.y = 0.45;
    const triangle = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.75, 3), signMat);
    triangle.position.y = 1.45;
    triangle.rotation.y = Math.PI / 2;
    const bang = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.32), bangMat);
    bang.position.y = 1.42;
    group.add(pole, triangle, bang);
  }
  return group;
}

// The player's move clock drives these angles, even when the simulation stops
// on a hit. Each row uses POSE_KEYS order: body, legs, then arms (in radians).
// Keep the pencil hand behind kicks so the silhouette reads at close range.
const guard = [ .10, 0, .02, 0,   .92,.91,-.06,.84,   .68,1.72, -1.01,.65 ];
const tuck = [ -.20,.08,.06, 0,   1.98,1.98, .38,1.68,   .60,1.40, -1.06,.70 ];
const STRIKES = {
  attack_jab: [guard,
    [ .06,.09,-.03,0,   0,0,0,0,   .45,1.90, -.94,.71 ],
    [ .36,-.15,.14,0,   0,0,0,0,   1.57,.11, -1.24,.48 ],
    [ .42,-.18,.16,0,   0,0,0,0,   1.49,.16, -1.17,.58 ], guard],
  attack_cross: [guard,
    [ -.02,.10,-.03,0,   0,0,0,0,   .76,1.60, -.55,1.40 ],
    [ .48,-.22,.19,0,   0,0,0,0,   -.81,1.63, 1.60,.08 ],
    [ .57,-.27,.21,0,   0,0,0,0,   -.95,1.78, 1.48,.16 ], guard],
  attack_kick: [guard,
    [ -.10,.04,.03,0,   1.97,1.73,.34,.91,   .58,1.48, -.73,.90 ],
    [ -.40,.23,.20,0,   2.06,.09,-.20,.34,   .73,1.54, -1.27,.63 ],
    [ -.46,.28,.21,0,   2.22,.18,-.19,.36,   .85,1.38, -1.40,.53 ], guard],
  attack_axe_kick: [guard,
    [ -.43,.25,.06,0,   2.78,.14,.15,.66,   .54,1.44, -1.40,.49 ],
    [ -.07,.12,.20,0,   1.96,.07,-.16,.38,   .74,1.32, -1.69,.41 ],
    [ .41,-.13,.21,0,   1.12,.09,-.09,.61,   .84,1.21, -1.92,.51 ], guard],
  attack_spin: [guard,
    [ -.12,.10,.03,.07,   1.59,1.76,.12,1.38,   .65,1.17, -.92,.76 ],
    [ -.69,.40,.25,.22,   2.10,.10,-1.00,.78,   .93,1.32, -1.73,.22 ],
    [ -.53,.33,.28,.13,   1.62,.16,-.67,.91,   1.08,1.19, -1.39,.38 ], guard],
  attack_uppercut: [guard,
    [ .35,-.06,-.04,0,   1.40,1.34,.24,1.49,   .79,1.55, -.55,1.24 ],
    [ .12,-.18,.17,.06,   1.89,1.60,-.30,.37,   -.69,1.24, 1.97,.66 ],
    [ -.09,-.20,.21,.09,   2.05,1.77,-.49,.39,   -.97,1.16, 2.16,.52 ], tuck],
  attack_air_flurry: [tuck,
    [ -.24,.16,.06,0,   2.12,1.95,.09,1.75,   .78,1.34, -1.13,.73 ],
    [ -.51,.32,.24,0,   1.45,.09,.29,2.16,   .89,1.27, -1.66,.50 ],
    [ -.33,.26,.26,0,   1.08,.11,.41,2.01,   .94,1.12, -1.48,.49 ], tuck],
  attack_slide: [guard,
    [ -.33,.15,.02,0,   1.42,1.56,.19,1.79,   .73,1.32, -.84,.32 ],
    [ -.87,.53,.18,0,   1.34,.09,.29,2.28,   .67,1.04, -1.22,.42 ],
    [ -.93,.56,.19,0,   1.33,.15,.36,2.32,   .72,1.12, -1.41,.44 ], guard]
};

function sampleStrike(out, clip, t) {
  const i = Math.min(3, Math.floor(t));
  const a = clip[i], b = clip[i + 1];
  for (let j = 0; j < POSE_KEYS.length; j++) {
    out[POSE_KEYS[j]] = a[j] + (b[j] - a[j]) * (t - i);
  }
  if (clip === STRIKES.attack_jab || clip === STRIKES.attack_cross) {
    // Two equal 0.4-unit segments per leg. Solve both knees around fixed
    // heels as the hips move over the front foot and the rear leg extends.
    const height = .61 - out.hipZ * .16;
    const front = .46 - out.hipZ, rear = -.32 - out.hipZ;
    out.kneeL = 2 * Math.acos(Math.min(1, Math.hypot(front, height) / .8));
    out.kneeR = 2 * Math.acos(Math.min(1, Math.hypot(rear, height) / .8));
    out.thighL = Math.atan2(front, height) + out.kneeL * .5;
    out.thighR = Math.atan2(rear, height) + out.kneeR * .5;
  }
  return out;
}

export class StickRig3D {
  constructor(options = {}) {
    const {
      color = '#ff7700',
      scale = 1.0,
      isHollowHead = false,
      isZombie = false,
      isHunched = false,
      hasCrown = false,
      hasElytra = false,
      zombieType = null,
      weaponType = null
    } = options;

    this.color = new THREE.Color(color);
    this.baseScale = scale;
    this.isHollowHead = isHollowHead;
    this.isZombie = isZombie;
    this.isHunched = isHunched;
    this.hasElytra = Boolean(hasElytra);
    this.zombieType = zombieType;
    this.shoulderY = SHOULDER_Y;
    this.lastPose = null;
    this._emissiveKey = -1;
    this._wingSpread = 0.2;
    this.elytraGroup = null;
    this.elytraWingL = null;
    this.elytraWingR = null;

    this._targetPose = {
      torsoLean: 0.0,
      headTilt: 0.0,
      hipZ: 0.0,
      liftY: 0.0,
      thighL: 0.0,
      kneeL: 0.0,
      thighR: 0.0,
      kneeR: 0.0,
      uArmL: 0.0,
      elbowL: 0.0,
      uArmR: 0.0,
      elbowR: 0.0
    };
    this.poseAngles = {
      torsoLean: 0.0,
      headTilt: 0.0,
      hipZ: 0.0,
      liftY: 0.0,
      thighL: 0.0,
      kneeL: 0.0,
      thighR: 0.0,
      kneeR: 0.0,
      uArmL: 0.0,
      elbowL: 0.0,
      uArmR: 0.0,
      elbowR: 0.0
    };

    this.root = new THREE.Group();
    this.root.scale.setScalar(scale);

    this.material = new THREE.MeshStandardMaterial({
      color: this.color,
      roughness: 0.32,
      metalness: 0.08,
      emissive: this.color.clone().multiplyScalar(isZombie ? 0.18 : 0.32),
      emissiveIntensity: 1.0
    });

    // Simple, joint-free stick figure segments with monomorphic zero-allocation setCyl method
    const makeSeg = () => {
      const m = new THREE.Mesh(SHARED_GEOS.segment, this.material);
      m.quaternion._onChangeCallback = () => {};
      m.rotation._onChangeCallback = () => {};
      m.setCyl = function(x1, y1, z1, x2, y2, z2) {
        const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
        const lenSq = dx * dx + dy * dy + dz * dz;
        if (lenSq < 1e-8) { this.visible = false; return; }
        this.visible = true;
        const p = this.position;
        p.x = (x1 + x2) * 0.5;
        p.y = (y1 + y2) * 0.5;
        p.z = (z1 + z2) * 0.5;
        const len = Math.sqrt(lenSq);
        this.scale.y = len + LINE_RADIUS * 0.85;
        const invLen = 1.0 / len;
        const ex = dx * invLen, ey = dy * invLen, ez = dz * invLen;
        const n = ey + 1.0;
        const q = this.quaternion;
        if (n < 1e-6) {
          q._x = 0.0; q._y = 0.0; q._z = 1.0; q._w = 0.0;
        } else {
          const qx = ez, qz = -ex, qw = n;
          const qLen = 1.0 / Math.sqrt(qx * qx + qz * qz + qw * qw);
          q._x = qx * qLen; q._y = 0.0; q._z = qz * qLen; q._w = qw * qLen;
        }
      };
      m.castShadow = true;
      this.root.add(m);
      return m;
    };

    this.spineSeg = makeSeg();
    this.thighLSeg = makeSeg();
    this.shinLSeg = makeSeg();
    this.thighRSeg = makeSeg();
    this.shinRSeg = makeSeg();
    this.uArmLSeg = makeSeg();
    this.fArmLSeg = makeSeg();
    this.uArmRSeg = makeSeg();
    this.fArmRSeg = makeSeg();

    this._segments = [
      this.spineSeg, this.thighLSeg, this.shinLSeg,
      this.thighRSeg, this.shinRSeg, this.uArmLSeg,
      this.fArmLSeg, this.uArmRSeg, this.fArmRSeg
    ];
    this._segEndpoints = new Float64Array(54);

    // Chest anchor for props
    this.chest = new THREE.Group();
    this.chest.position.set(0, 1.25, 0);
    this.root.add(this.chest);
    if (zombieType === 'walker' && options.officeTie) {
      this.officeTie = new THREE.Mesh(SHARED_GEOS.officeTie, new THREE.MeshStandardMaterial({
        color: 0xff685b, emissive: 0x6c1b18, flatShading: true
      }));
      this.root.add(this.officeTie);
    }

    // Head group
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 2.06, 0);
    this.root.add(this.headGroup);

    if (isHollowHead) {
      this.headMesh = new THREE.Mesh(SHARED_GEOS.hollowHead, this.material);
      // Rotate torus 90 deg around Y so when character faces +X/-X (rotation.y = ±PI/2),
      // the hollow ring faces the camera cleanly!
      this.headMesh.rotation.y = Math.PI / 2;
      this.headMesh.castShadow = true;
      this.headGroup.add(this.headMesh);
    } else {
      this.headMesh = new THREE.Mesh(SHARED_GEOS.solidHead, this.material);
      this.headMesh.castShadow = true;
      this.headGroup.add(this.headMesh);
    }

    if (hasCrown) {
      const crownMat = new THREE.MeshStandardMaterial({
        color: 0xffd23e,
        metalness: 0.2,
        roughness: 0.3,
        emissive: 0x8a5a00
      });
      const crownGroup = new THREE.Group();
      crownGroup.position.y = 0.3;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.28, 0.15, 12, 1, true), crownMat);
      crownMat.side = THREE.DoubleSide;
      crownGroup.add(band);
      const ruby = new THREE.MeshStandardMaterial({ color: 0xe53950, emissive: 0x9b1020, roughness: 0.15 });
      const sapphire = new THREE.MeshStandardMaterial({ color: 0x4fc3ff, emissive: 0x0b5c8f, roughness: 0.15 });
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const x = Math.sin(angle);
        const z = Math.cos(angle);
        const point = new THREE.Mesh(new THREE.ConeGeometry(0.1, i % 3 ? 0.2 : 0.28, 4), crownMat);
        point.position.set(x * 0.3, i % 3 ? 0.16 : 0.2, z * 0.3);
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), i % 2 ? sapphire : ruby);
        gem.position.set(x * 0.31, 0, z * 0.31);
        crownGroup.add(point, gem);
      }
      this.headGroup.add(crownGroup);
    }

    if (hasElytra) {
      this._buildElytraRig();
    }

    // Eyes for solid-headed zombies
    this.eyeGroup = new THREE.Group();
    const eyeMat = new THREE.MeshBasicMaterial({ color: isZombie ? 0xff1744 : 0xffffff });
    const eyeL = new THREE.Mesh(SHARED_GEOS.eye, eyeMat);
    const eyeR = new THREE.Mesh(SHARED_GEOS.eye, eyeMat);
    eyeL.position.set(-0.12, 0.04, 0.33);
    eyeR.position.set(0.12, 0.04, 0.33);
    this.eyeGroup.add(eyeL, eyeR);
    this.eyeGroup.visible = isZombie && !isHollowHead;
    this.headGroup.add(this.eyeGroup);

    // Hand mounts for weapons
    this.handL = new THREE.Group();
    this.handR = new THREE.Group();
    this.root.add(this.handL, this.handR);

    // Awakened Aura Shell
    this.auraMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.85, 3.1, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffe600,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    this.auraMesh.position.y = 1.45;
    this.auraMesh.visible = false;
    this.root.add(this.auraMesh);

    this.currentWeaponType = null;
    this.weaponMeshR = null;
    this.weaponMeshL = null;
    if (weaponType) {
      this.setWeapon(weaponType);
    }

    if (zombieType) {
      this.attachZombieVoxelProps(zombieType);
    }

    this.update({ pose: 'idle', animTimer: 0 });
  }

  _buildElytraRig() {
    const carapaceMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.4,
      metalness: 0.25,
      emissive: 0x3b0764,
      emissiveIntensity: 0.22
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xb8c4d4,
      roughness: 0.35,
      metalness: 0.2,
      emissive: 0x9333ea,
      emissiveIntensity: 0.2
    });
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.42,
      metalness: 0.18,
      emissive: 0x6b21a8,
      emissiveIntensity: 0.16
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xa855f7,
      emissiveIntensity: 0.55,
      roughness: 0.25
    });

    const buildWing = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.08, 0.24, -0.1);

      // Shoulder carapace
      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.065), carapaceMat);
      shoulder.position.set(side * 0.07, -0.1, 0);
      shoulder.castShadow = true;

      // Primary Minecraft Elytra membrane blade
      const mainBlade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.02, 0.05), wingMat);
      mainBlade.position.set(side * 0.19, -0.52, -0.02);
      mainBlade.castShadow = true;

      // Scalloped lower wingtip fin
      const lowerTip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, 0.045), tipMat);
      lowerTip.position.set(side * 0.24, -1.12, -0.03);
      lowerTip.castShadow = true;

      // Violet enchanted leading-edge trim
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.96, 0.065), trimMat);
      trim.position.set(side * 0.36, -0.52, -0.01);

      pivot.add(shoulder, mainBlade, lowerTip, trim);
      return pivot;
    };

    this.elytraGroup = new THREE.Group();
    this.elytraGroup.name = 'elytraGroup';
    this.elytraWingL = buildWing(-1);
    this.elytraWingR = buildWing(1);
    this.elytraGroup.add(this.elytraWingL, this.elytraWingR);
    this.chest.add(this.elytraGroup);
  }

  setWeapon(weaponType) {
    if (this.currentWeaponType === weaponType) return;
    this.currentWeaponType = weaponType;
    if (this.weaponMeshR) {
      this.handR.remove(this.weaponMeshR);
      disposeHierarchy(this.weaponMeshR, true);
      this.weaponMeshR = null;
    }
    if (this.weaponMeshL) {
      this.handL.remove(this.weaponMeshL);
      disposeHierarchy(this.weaponMeshL, true);
      this.weaponMeshL = null;
    }
    if (!weaponType) return;
    this.weaponMeshR = buildVoxelWeaponMesh(weaponType);
    this.handR.add(this.weaponMeshR);

    if (weaponType === 'vira_blades') {
      this.weaponMeshL = buildVoxelWeaponMesh('vira_blades');
      this.handL.add(this.weaponMeshL);
    }
  }

  attachZombieVoxelProps(type) {
    if (type === 'shieldbearer' || type === 'warden') {
      const isWarden = type === 'warden';
      const shieldMat = new THREE.MeshStandardMaterial({
        color: isWarden ? 0x1d3b32 : 0x263845,
        metalness: 0.5,
        roughness: 0.3,
        emissive: isWarden ? 0x0d9488 : 0x0284c7,
        emissiveIntensity: 0.25
      });
      const rimMat = new THREE.MeshStandardMaterial({
        color: isWarden ? 0x5eead4 : 0x7dd3fc,
        emissive: isWarden ? 0x2dd4bf : 0x38bdf8,
        emissiveIntensity: 0.4
      });
      const shieldGroup = new THREE.Group();
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(isWarden ? 1.05 : 0.85, isWarden ? 1.85 : 1.45, 0.16),
        shieldMat
      );
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(isWarden ? 1.12 : 0.92, 0.12, 0.2),
        rimMat
      );
      rim.position.y = isWarden ? 0.8 : 0.62;
      shieldGroup.add(plate, rim);
      shieldGroup.position.set(0, -0.1, 0.48);
      this.chest.add(shieldGroup);
      this.shield = shieldGroup;
    } else if (type === 'spitter') {
      const sacMat = new THREE.MeshStandardMaterial({
        color: 0x64dd17,
        emissive: 0x76ff03,
        emissiveIntensity: 0.6,
        roughness: 0.25
      });
      const sac = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), sacMat);
      sac.position.set(0, 0.05, -0.25);
      this.chest.add(sac);
    } else if (type === 'boom_bug') {
      const tntMat = new THREE.MeshStandardMaterial({
        map: getVoxelTexture('tnt_block'),
        emissive: 0xff5500,
        emissiveIntensity: 0.35
      });
      const tnt = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), tntMat);
      tnt.position.set(0, -0.05, 0.05);
      this.chest.add(tnt);
      this.boomCore = tnt;
    } else if (type === 'stalker') {
      const glitchMat = new THREE.MeshBasicMaterial({ color: 0xd946ef });
      this.glitchShards = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const shard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.16), glitchMat);
        shard.position.set(Math.cos(i * 1.57) * 0.48, (i - 1.5) * 0.22, Math.sin(i * 1.57) * 0.48);
        this.glitchShards.add(shard);
      }
      this.chest.add(this.glitchShards);
    } else if (type === 'smudge') {
      // A grey smear at its feet and the eraser it works with.
      const smear = new THREE.MeshStandardMaterial({ color: 0x8b91a6, transparent: true, opacity: 0.55, roughness: 1 });
      for (let i = 0; i < 5; i++) {
        const blob = new THREE.Mesh(new THREE.SphereGeometry(0.3 - i * 0.025, 10, 8), smear);
        blob.scale.set(1.5, 0.5, 1.1);
        blob.position.set(Math.cos(i * 1.26) * 0.34, -0.62 + (i % 2) * 0.1, Math.sin(i * 1.26) * 0.3);
        this.chest.add(blob);
      }
      const eraser = new THREE.Group();
      const rubber = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.3), new THREE.MeshStandardMaterial({ color: 0xff9cb8, roughness: 0.9 }));
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.32, 0.33), new THREE.MeshStandardMaterial({ color: 0x4a86ff, roughness: 0.6 }));
      rubber.position.y = -0.24;
      sleeve.position.y = 0.06;
      eraser.add(rubber, sleeve);
      this.handR.add(eraser);
    } else if (type === 'copycat') {
      // Tracing paper: see-through, inside a dotted outline.
      const dots = new THREE.MeshBasicMaterial({ color: 0xe6faff });
      const outline = new THREE.Group();
      for (let i = 0; i < 16; i++) {
        const dot = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.07), dots);
        const a = i / 16 * Math.PI * 2;
        dot.position.set(0, Math.sin(a) * 1.05 - 0.1, Math.cos(a) * 0.66);
        dot.rotation.x = -a;
        outline.add(dot);
      }
      this.chest.add(outline);
    } else if (type === 'titan_boss') {
      const hornMat = new THREE.MeshStandardMaterial({
        color: 0xff1744,
        emissive: 0xd50000,
        emissiveIntensity: 0.7
      });
      const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 5), hornMat);
      hornL.position.set(-0.32, 0.42, 0.05);
      hornL.rotation.z = 0.45;
      const hornR = hornL.clone();
      hornR.position.x = 0.32;
      hornR.rotation.z = -0.45;
      this.headGroup.add(hornL, hornR);

      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), hornMat);
      core.position.set(0, 0.0, 0.18);
      this.chest.add(core);
    } else if (type === 'h4c3r') {
      const handleMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
      this.hackerHandles = new THREE.Group();
      const corners = [
        [-0.55, 0.55], [0.55, 0.55], [-0.55, -0.55], [0.55, -0.55]
      ];
      for (const [cx, cy] of corners) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), handleMat);
        box.position.set(0, cy, cx);
        this.hackerHandles.add(box);
      }
      this.chest.add(this.hackerHandles);
    } else if (type === 'mercenary_agent') {
      // Agent's signature dark sunglasses (AvA Season 3)
      const shadeMat = new THREE.MeshStandardMaterial({ color: 0x05070b, roughness: 0.15, metalness: 0.85 });
      const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.6 });
      const shades = new THREE.Group();
      const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.12), shadeMat);
      lensL.position.set(-0.15, 0.05, 0.33);
      const lensR = lensL.clone();
      lensR.position.x = 0.15;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.11), rimMat);
      bridge.position.set(0, 0.11, 0.33);
      shades.add(lensL, lensR, bridge);
      this.headGroup.add(shades);
      this.eyeGroup.visible = false;
    } else if (type === 'mercenary_ballista') {
      // Ballista's boxy 8-bit pixel-art head & visor (AvA Season 3)
      this.headMesh.visible = false;
      this.eyeGroup.visible = false;
      const pixMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
      const bandMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.4 });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
      const pixHead = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.66, 0.66), pixMat);
      const headband = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.7), bandMat);
      headband.position.y = 0.16;
      const pEyeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.08), eyeMat);
      pEyeL.position.set(-0.15, 0.0, 0.34);
      const pEyeR = pEyeL.clone();
      pEyeR.position.x = 0.15;
      this.headGroup.add(pixHead, headband, pEyeL, pEyeR);
    } else if (type === 'mercenary_primal') {
      // Primal's prehistoric animal skull / horned pelt hood & shoulder fur (AvA Season 3)
      const boneMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 });
      const furMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
      const skull = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.36, 0.68), boneMat);
      skull.position.set(0, 0.24, 0.04);
      const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.52, 5), boneMat);
      hornL.position.set(-0.34, 0.38, 0.08);
      hornL.rotation.z = 0.55;
      const hornR = hornL.clone();
      hornR.position.x = 0.34;
      hornR.rotation.z = -0.55;
      this.headGroup.add(skull, hornL, hornR);
      const pelt = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.45, 0.38), furMat);
      pelt.position.set(0, 0.18, -0.06);
      this.chest.add(pelt);
      this.eyeGroup.visible = false;
    } else if (type === 'mercenary_hazard') {
      // Hazard's Caution-Sign / Bathroom-Pictogram flat wide shoulders & warning vest (AvA Season 3)
      const signBlack = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35 });
      const signYellow = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.35,
        roughness: 0.3
      });
      const signPlate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.72), signBlack);
      signPlate.position.set(0, 0.08, 0);
      const borderFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.78), signYellow);
      borderFrame.position.set(0, 0.08, 0);
      this.chest.add(borderFrame, signPlate);
      this.eyeGroup.visible = false;
    } else if (type === 'herobrine_boss') {
      // Herobrine (Possessed Red): blazing white rectangular eyes + orbiting ender motes
      this.eyeGroup.visible = false;
      const whiteGlowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const moteMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
      const hbEyes = new THREE.Group();
      hbEyes.name = 'herobrineEyes';
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.08), whiteGlowMat);
      eyeL.position.set(-0.12, 0.04, 0.34);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.12;
      hbEyes.add(eyeL, eyeR);
      this.headGroup.add(hbEyes);

      this.herobrineMotes = new THREE.Group();
      this.herobrineMotes.name = 'herobrineMotes';
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const mote = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), i % 2 === 0 ? moteMat : whiteGlowMat);
        mote.position.set(Math.cos(ang) * 0.56, ((i % 2) - 0.5) * 0.42, Math.sin(ang) * 0.56);
        this.herobrineMotes.add(mote);
      }
      this.chest.add(this.herobrineMotes);
    } else if (type === 'victim_boss') {
      // Victim (Rocket Corp CEO): hollow grey head + glowing cyan UI containment reticle on chest
      this.eyeGroup.visible = false;
      const cyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      this.victimReticle = new THREE.Group();
      this.victimReticle.name = 'victimReticle';
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.08), cyanMat);
      topBar.position.set(0, 0.34, 0.24);
      const botBar = topBar.clone();
      botBar.position.y = -0.34;
      const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 0.08), cyanMat);
      leftBar.position.set(-0.32, 0, 0.24);
      const rightBar = leftBar.clone();
      rightBar.position.x = 0.32;
      this.victimReticle.add(topBar, botBar, leftBar, rightBar);
      this.chest.add(this.victimReticle);
    }

    // Warm up V8 inline caches and polymorphic feedback vectors across poses and float fields.
    // Once per page is enough: doing it for every spawned enemy cost a frame hitch per pack.
    if (!StickRig3D._jitWarmed) {
      StickRig3D._jitWarmed = true;
      const _warmupState = {
        pose: 'idle',
        animTimer: 0.016,
        dt: 0.016,
        isGrounded: true,
        isHurt: false,
        actionKind: null,
        actionPhase: 0.5
      };
      for (let j = 0; j < 60; j++) {
        _warmupState.pose = (j % 2 === 0) ? 'idle' : 'run';
        _warmupState.animTimer = j * 0.016;
        _warmupState.actionPhase = (j % 60) / 60;
        this.update(_warmupState);
      }
    }
    this.shoulderY = SHOULDER_Y;
    this.lastPose = null;
  }

  _applySegments() {
    const b = this._segEndpoints;
    const segs = this._segments;
    for (let m = 0; m < 9; m++) {
      const idx = m * 6;
      const x1 = b[idx], y1 = b[idx + 1], z1 = b[idx + 2];
      const x2 = b[idx + 3], y2 = b[idx + 4], z2 = b[idx + 5];
      const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
      const lenSq = dx * dx + dy * dy + dz * dz;
      const mesh = segs[m];
      if (lenSq < 1e-8) { mesh.visible = false; continue; }
      mesh.visible = true;
      const p = mesh.position;
      p.x = (x1 + x2) * 0.5; p.y = (y1 + y2) * 0.5; p.z = (z1 + z2) * 0.5;
      const len = Math.sqrt(lenSq);
      mesh.scale.y = len + LINE_RADIUS * 0.85;
      const invLen = 1.0 / len;
      const ex = dx * invLen, ey = dy * invLen, ez = dz * invLen;
      const n = ey + 1.0;
      const q = mesh.quaternion;
      if (n < 1e-6) {
        q._x = 0.0; q._y = 0.0; q._z = 1.0; q._w = 0.0;
      } else {
        const qx = ez, qz = -ex, qw = n;
        const qLen = 1.0 / Math.sqrt(qx * qx + qz * qz + qw * qw);
        q._x = qx * qLen; q._y = 0.0; q._z = qz * qLen; q._w = qw * qLen;
      }
    }
  }

  update(state = {}) {
    const {
      pose = 'idle',
      animTimer = 0,
      isGrounded = true,
      isHurt = false,
      isAwakened = false,
      isFrozen = false,
      weaponType = this.currentWeaponType,
      actionKind = null,
      actionPhase = 0,
      wingSpread = null,
      hitFlash = null,
      dt = 0.016
    } = state;

    if (weaponType !== undefined && weaponType !== this.currentWeaponType) {
      this.setWeapon(weaponType);
    }

    // A short hit flash when the caller provides one; otherwise the whole hurt window glows.
    const flashing = hitFlash === null ? isHurt : Boolean(hitFlash);
    const emissiveKey = flashing ? 1 : (isFrozen ? 2 : (isAwakened ? 3 : 0));
    if (this._emissiveKey !== emissiveKey) {
      this._emissiveKey = emissiveKey;
      if (flashing) {
        this.material.emissive.setHex(hitFlashColor(this.material));
        this.material.emissiveIntensity = HIT_FLASH_INTENSITY;
      } else if (isFrozen) {
        this.material.emissive.setHex(0x38bdf8);
        this.material.emissiveIntensity = 0.65;
      } else if (isAwakened) {
        this.material.emissive.setHex(0xffd700);
        this.material.emissiveIntensity = 0.8;
      } else {
        this.material.emissive.copy(this.color).multiplyScalar(this.isZombie ? 0.22 : 0.35);
        this.material.emissiveIntensity = 1.0;
      }
    }

    if (this.auraMesh.visible !== Boolean(isAwakened)) {
      this.auraMesh.visible = Boolean(isAwakened);
    }
    if (isAwakened) {
      this.auraMesh.rotation.y = animTimer * 4;
    }
    if (this.glitchShards) {
      this.glitchShards.rotation.y = animTimer * 5;
    }
    if (this.herobrineMotes) {
      this.herobrineMotes.rotation.y = animTimer * 4.2;
    }
    if (this.victimReticle) {
      this.victimReticle.scale.setScalar(1 + Math.sin(animTimer * 6) * 0.06);
    }
    if (this.boomCore) {
      this.boomCore.scale.setScalar(1 + Math.sin(animTimer * 16) * 0.14);
    }

    const safeDt = (dt >= 0.004 && dt <= 0.05) ? dt : (Number.isFinite(dt) ? (dt < 0.004 ? 0.004 : 0.05) : 0.016);
    const contact = state.contactPhase;
    const clip = !isHurt && !this.isZombie && contact > 0 && contact < 1 && Number.isFinite(actionPhase) && STRIKES[pose];
    const spinning = clip === STRIKES.attack_spin;
    const turnMounts = spinning || this.lastPose === 'attack_spin';
    const frame = clip ? strikeTime(actionPhase, contact) : 0;
    const target = clip ? sampleStrike(this._targetPose, clip, frame)
      : this.computeNaturalPoseAngles(pose, animTimer, isGrounded, isHurt, actionKind, actionPhase, state.stridePhase, state.rollAngle);
    if (!clip && !isHurt) this.gear?.pose(target, pose, animTimer);
    const isExitingRoll = (this.lastPose === 'roll' && pose !== 'roll');
    if (!this.poseAngles) {
      this.poseAngles = {
        torsoLean: 0.0, headTilt: 0.0, hipZ: 0.0, liftY: 0.0,
        thighL: 0.0, kneeL: 0.0, thighR: 0.0, kneeR: 0.0,
        uArmL: 0.0, elbowL: 0.0, uArmR: 0.0, elbowR: 0.0
      };
    }
    const a = this.poseAngles;

    // A smoothing filter here would still be winding up when the hit lands.
    if ((clip && frame >= 1) || pose === 'roll' || isExitingRoll) {
      a.torsoLean = target.torsoLean;
      a.headTilt  = target.headTilt;
      a.hipZ      = target.hipZ;
      a.liftY     = target.liftY;
      a.thighL    = target.thighL;
      a.kneeL     = target.kneeL;
      a.thighR    = target.thighR;
      a.kneeR     = target.kneeR;
      a.uArmL     = target.uArmL;
      a.elbowL    = target.elbowL;
      a.uArmR     = target.uArmR;
      a.elbowR    = target.elbowR;
    } else {
      const isAttack = (pose[0] === 'a' && pose[1] === 't') || pose === 'weapon_slash' || pose === 'dive_kick';
      const isFlinch = Boolean(isHurt || pose === 'hurt');
      const rate = isFlinch ? 36 : (isAttack ? 28 : 18);
      const rawAlpha = 1.0 - Math.exp(-rate * safeDt);
      const alpha = rawAlpha < 1.0 ? rawAlpha : 1.0;

      a.torsoLean += (target.torsoLean - a.torsoLean) * alpha;
      a.headTilt  += (target.headTilt - a.headTilt) * alpha;
      a.hipZ      += (target.hipZ - a.hipZ) * alpha;
      a.liftY     += (target.liftY - a.liftY) * alpha;
      a.thighL    += (target.thighL - a.thighL) * alpha;
      a.kneeL     += (target.kneeL - a.kneeL) * alpha;
      a.thighR    += (target.thighR - a.thighR) * alpha;
      a.kneeR     += (target.kneeR - a.kneeR) * alpha;
      a.uArmL     += (target.uArmL - a.uArmL) * alpha;
      a.elbowL    += (target.elbowL - a.elbowL) * alpha;
      a.uArmR     += (target.uArmR - a.uArmR) * alpha;
      a.elbowR    += (target.elbowR - a.elbowR) * alpha;
    }
    this.lastPose = pose;

    const SPINE_LEN = 0.80;
    const THIGH_LEN = 0.40;
    const SHIN_LEN = 0.40;
    const UARM_LEN = 0.41;
    const FARM_LEN = 0.39;
    const HEAD_RADIUS = 0.34;
    const zSep = 0.022;

    // Compute leg positions relative to hip = (0, 0, hipZ) first so we can plant the stance foot on the floor
    const hipZ = a.hipZ;
    const relKneeLY = -Math.cos(a.thighL) * THIGH_LEN;
    const relKneeLZ = hipZ + Math.sin(a.thighL) * THIGH_LEN;
    const shinAngleL = a.thighL - a.kneeL;
    const relFootLY = relKneeLY - Math.cos(shinAngleL) * SHIN_LEN;
    const relFootLZ = relKneeLZ + Math.sin(shinAngleL) * SHIN_LEN;

    const relKneeRY = -Math.cos(a.thighR) * THIGH_LEN;
    const relKneeRZ = hipZ + Math.sin(a.thighR) * THIGH_LEN;
    const shinAngleR = a.thighR - a.kneeR;
    const relFootRY = relKneeRY - Math.cos(shinAngleR) * SHIN_LEN;
    const relFootRZ = relKneeRZ + Math.sin(shinAngleR) * SHIN_LEN;

    const minRelFootY = relFootLY < relFootRY ? relFootLY : relFootRY;
    const rolling = pose === 'roll';
    const spine = rolling ? 0.62 : SPINE_LEN;
    const torsoH = Math.cos(a.torsoLean) * spine;
    const headAngle = a.torsoLean * (rolling ? 1 : 0.65) + a.headTilt;
    const headCenterDist = HEAD_RADIUS + 0.02;

    let hipY;
    if (rolling) {
      // Rotate the tuck about its centre and plant whichever joint is lowest.
      const armFloor = (arm, elbow) => torsoH - Math.cos(arm) * UARM_LEN
        - Math.max(0, Math.cos(arm + elbow) * FARM_LEN);
      hipY = Math.max(
        0.70 - torsoH * 0.5,
        0.40 - torsoH - Math.cos(headAngle) * headCenterDist,
        LINE_RADIUS - Math.min(minRelFootY, relKneeLY, relKneeRY,
          armFloor(a.uArmL, a.elbowL), armFloor(a.uArmR, a.elbowR))
      );
    } else if (clip) {
      // Let strikes bend lower than the standing shoulder-height clamp.
      const floor = LINE_RADIUS - Math.min(minRelFootY, relKneeLY, relKneeRY);
      const lift = spinning ? Math.min(frame, 1, 4 - frame)
        : (clip === STRIKES.attack_air_flurry || !isGrounded ? 1 : 0);
      hipY = floor + Math.max(0, .82 + a.liftY - floor) * lift;
    } else if (pose === 'elytra_glide') {
      hipY = 1.05;
    } else if (pose === 'crouch' || this.zombieType === 'crawler') {
      const cHip = -minRelFootY + 0.03 + a.liftY;
      hipY = cHip > 0.28 ? cHip : 0.28;
    } else {
      // Aerial IK & root elevation: decouple pelvis height from kicking leg angles while
      // respecting floor clearance and bounding shoulderY strictly to [1.45, 1.75]
      const rootHipY = 0.82 + a.liftY * 0.2;
      const footClearance = -minRelFootY + 0.03;
      hipY = rootHipY > footClearance ? rootHipY : footClearance;
      const minH = 1.45 - torsoH;
      const maxH = 1.75 - torsoH;
      if (hipY < minH) hipY = minH;
      else if (hipY > maxH) hipY = maxH;
    }

    const kLY = hipY + relKneeLY, kLZ = relKneeLZ;
    const fLY = hipY + relFootLY, fLZ = relFootLZ;
    const kRY = hipY + relKneeRY, kRZ = relKneeRZ;
    const fRY = hipY + relFootRY, fRZ = relFootRZ;

    // 1. Spine: from hip (0, hipY, hipZ) up to neck (0, neckY, neckZ)
    const neckY = hipY + torsoH;
    const neckZ = hipZ + Math.sin(a.torsoLean) * spine;
    const shoulderY = neckY;
    this.shoulderY = shoulderY;
    const cp = this.chest.position;
    cp.x = 0; cp.y = (hipY + neckY) * 0.55; cp.z = (hipZ + neckZ) * 0.55;
    if (this.officeTie) {
      this.officeTie.position.set(0, neckY, neckZ + 0.06);
      const sway = pose === 'zombie_walk' ? 0.24 * Math.sin(animTimer * 6.8 - 0.6) : 0;
      this.officeTie.rotation.x = -0.16 + sway;
    }

    // 2. Head: bottom of head connects directly to the neck (0, neckY, neckZ)
    const hp = this.headGroup.position;
    hp.x = 0;
    hp.y = neckY + Math.cos(headAngle) * headCenterDist;
    hp.z = neckZ + Math.sin(headAngle) * headCenterDist;

    // 3. Arms: both upper arms ALWAYS start from the exact neck point (0, neckY, neckZ)
    const eLY = neckY - Math.cos(a.uArmL) * UARM_LEN;
    const eLZ = neckZ + Math.sin(a.uArmL) * UARM_LEN;
    const fAngleL = a.uArmL + a.elbowL; // Elbow always bends forward (elbowL >= 0)
    const hLY = eLY - Math.cos(fAngleL) * FARM_LEN;
    const hLZ = eLZ + Math.sin(fAngleL) * FARM_LEN;

    const eRY = neckY - Math.cos(a.uArmR) * UARM_LEN;
    const eRZ = neckZ + Math.sin(a.uArmR) * UARM_LEN;
    const fAngleR = a.uArmR + a.elbowR;
    const hRY = eRY - Math.cos(fAngleR) * FARM_LEN;
    const hRZ = eRZ + Math.sin(fAngleR) * FARM_LEN;

    // 4. Pack segment endpoints into typed array and update segment meshes in unified pass
    const b = this._segEndpoints;
    // 0: Spine
    b[0] = 0; b[1] = hipY; b[2] = hipZ; b[3] = 0; b[4] = neckY; b[5] = neckZ;
    // 1: ThighL
    b[6] = 0; b[7] = hipY; b[8] = hipZ; b[9] = -zSep; b[10] = kLY; b[11] = kLZ;
    // 2: ShinL
    b[12] = -zSep; b[13] = kLY; b[14] = kLZ; b[15] = -zSep * 1.4; b[16] = fLY; b[17] = fLZ;
    // 3: ThighR
    b[18] = 0; b[19] = hipY; b[20] = hipZ; b[21] = zSep; b[22] = kRY; b[23] = kRZ;
    // 4: ShinR
    b[24] = zSep; b[25] = kRY; b[26] = kRZ; b[27] = zSep * 1.4; b[28] = fRY; b[29] = fRZ;
    // 5: UArmL
    b[30] = 0; b[31] = neckY; b[32] = neckZ; b[33] = -zSep * 1.4; b[34] = eLY; b[35] = eLZ;
    // 6: FArmL
    b[36] = -zSep * 1.4; b[37] = eLY; b[38] = eLZ; b[39] = -zSep * 2.0; b[40] = hLY; b[41] = hLZ;
    // 7: UArmR
    b[42] = 0; b[43] = neckY; b[44] = neckZ; b[45] = zSep * 1.4; b[46] = eRY; b[47] = eRZ;
    // 8: FArmR
    b[48] = zSep * 1.4; b[49] = eRY; b[50] = eRZ; b[51] = zSep * 2.0; b[52] = hRY; b[53] = hRZ;

    // Turn the local skeleton through the wind-up, presenting the full
    // profile precisely at contact. Leave the world root and player aim alone.
    let turn = 0;
    if (spinning) {
      const p = Math.max(0, Math.min(1, actionPhase / contact));
      turn = p < 1 ? Math.PI * 2 * p * p * (3 - 2 * p)
        : .49 * Math.sin(Math.max(0, frame - 2) * Math.PI * .5);
      const c = Math.cos(turn), s = Math.sin(turn);
      for (let i = 0; i < b.length; i += 3) {
        const x = b[i], z = b[i + 2] - hipZ;
        b[i] = x * c + z * s;
        b[i + 2] = hipZ + z * c - x * s;
      }
      hp.x = (hp.z - hipZ) * s;
      hp.z = hipZ + (hp.z - hipZ) * c;
      cp.x = (cp.z - hipZ) * s;
      cp.z = hipZ + (cp.z - hipZ) * c;
    }
    this._applySegments();

    // 5. Hand Weapon Mounts follow the hand position and forearm angle naturally
    if (this.weaponMeshR) this.weaponMeshR.visible = !rolling;
    if (this.weaponMeshL) this.weaponMeshL.visible = !rolling;
    const lp = this.handL.position;
    lp.x = b[39]; lp.y = hLY; lp.z = b[41];
    const rp = this.handR.position;
    rp.x = b[51]; rp.y = hRY; rp.z = b[53];

    let weaponPitch = fAngleR * 0.65 + 0.15;
    if (pose === 'weapon_slash') {
      weaponPitch = -0.95 + (actionPhase || 0.5) * 2.45;
    } else if (pose[0] === 'a' && pose[1] === 't') {
      weaponPitch = fAngleR * 0.75 + 0.35;
    }
    if (this.currentWeaponType === 'pencil' && this.weaponMeshR) {
      // Shift the grip near the eraser to clear the head and torso.
      this.weaponMeshR.position.y = clip ? .5 : 0;
      if (clip === STRIKES.attack_uppercut) weaponPitch = 1.3 - .85 * Math.max(0, Math.min(1, frame - 1));
      else if (clip && pose !== 'attack_cross') weaponPitch = -.88;
    }
    if (turnMounts) {
      this.chest.rotation.y = turn;
      this.handR.rotation.set(weaponPitch, turn, 0, 'YXZ');
      this.handL.rotation.set(fAngleL * 0.65 + 0.15, turn, 0, 'YXZ');
    } else {
      this.handR.rotation.x = weaponPitch;
      this.handL.rotation.x = fAngleL * 0.65 + 0.15;
    }

    this.gear?.move(pose, animTimer, rolling ? headAngle : a.headTilt + a.torsoLean * 0.4, turn, neckY - cp.y, neckZ - cp.z);

    // 6. Articulated Minecraft Elytra wings (smooth spread/fold + airflow flutter)
    if (this.elytraGroup && this.elytraWingL && this.elytraWingR) {
      const desiredSpread = Number.isFinite(wingSpread)
        ? Math.max(0.12, Math.min(1.05, wingSpread))
        : (pose === 'elytra_glide' ? 1.0 : 0.18);
      const wingAlpha = 1.0 - Math.exp(-14.0 * safeDt);
      this._wingSpread += (desiredSpread - this._wingSpread) * wingAlpha;
      const s = this._wingSpread;
      const flutter = s > 0.35 ? Math.sin((animTimer || 0) * 20) * 0.075 * s : 0;

      this.elytraGroup.rotation.x = a.torsoLean * 0.85;
      // Folded cape rests sleekly down back; spread sweeps wide horizontally
      this.elytraWingL.rotation.z = -(0.14 + s * 1.18 + flutter);
      this.elytraWingR.rotation.z = 0.14 + s * 1.18 + flutter;
      this.elytraWingL.rotation.x = 0.18 + s * 0.36;
      this.elytraWingR.rotation.x = 0.18 + s * 0.36;
      this.elytraWingL.rotation.y = s * 0.24;
      this.elytraWingR.rotation.y = -s * 0.24;
    }
  }

  computeNaturalPoseAngles(pose, timer, isGrounded, isHurt, actionKind, actionPhase, stridePhase, rollAngle) {
    let p = typeof actionPhase === 'number' ? actionPhase : 0.0;
    if (p < 0.0) p = 0.0;
    else if (p > 1.0) p = 1.0;
    const isCombatPose = (pose[0] === 'a' && pose[1] === 't') || pose === 'weapon_slash' || pose === 'dive_kick' || Boolean(actionKind);
    const swing = isCombatPose ? Math.sin(p * Math.PI) : 0.0;
    const drive = isCombatPose ? (p < 0.45 ? (p / 0.45) : 1.0 - (p - 0.45) * 0.35) : 0.0;

    if (!this._targetPose) {
      this._targetPose = {
        torsoLean: 0.0,
        headTilt: 0.0,
        hipZ: 0.0,
        liftY: 0.0,
        thighL: 0.0,
        kneeL: 0.0,
        thighR: 0.0,
        kneeR: 0.0,
        uArmL: 0.0,
        elbowL: 0.0,
        uArmR: 0.0,
        elbowR: 0.0
      };
    }
    const out = this._targetPose;
    out.torsoLean = this.isHunched ? 0.28 : 0.06;
    out.headTilt = 0.0;
    out.hipZ = 0.0;
    out.liftY = 0.0;
    out.thighL = -0.16;
    out.kneeL = 0.14;
    out.thighR = 0.20;
    out.kneeR = 0.18;
    out.uArmL = -0.18;
    out.elbowL = 0.68;
    out.uArmR = 0.24;
    out.elbowR = 0.88;

    if (isHurt) {
      out.torsoLean = -0.28;
      out.headTilt = -0.22;
      out.hipZ = -0.08;
      out.thighL = -0.25;
      out.kneeL = 0.35;
      out.thighR = 0.32;
      out.kneeR = 0.42;
      out.uArmL = -0.55;
      out.elbowL = 0.95;
      out.uArmR = 0.45;
      out.elbowR = 1.05;
      return out;
    }

    if (this.zombieType === 'crawler') {
      const t = timer * 9.0;
      const s = Math.sin(t);
      out.torsoLean = 1.18 + Math.sin(t * 2) * 0.05;
      out.headTilt = -0.45;
      out.thighL = -0.75 + s * 0.35;
      out.kneeL = 0.85;
      out.thighR = -0.75 - s * 0.35;
      out.kneeR = 0.85;
      out.uArmL = 0.95 + s * 0.48;
      out.elbowL = 0.65;
      out.uArmR = 0.95 - s * 0.48;
      out.elbowR = 0.65;
      return out;
    }

    switch (pose) {
      case 'zombie_idle': {
        const b = Math.sin(timer * 2.8);
        out.torsoLean = 0.34 + b * 0.05;
        out.headTilt = 0.10 + b * 0.06;
        out.thighL = -0.20;
        out.kneeL = 0.32;
        out.thighR = 0.24;
        out.kneeR = 0.36;
        out.uArmL = 0.96 + b * 0.08;
        out.elbowL = 0.38;
        out.uArmR = 0.82 - b * 0.08;
        out.elbowR = 0.48;
        break;
      }
      case 'zombie_walk': {
        const t = timer * 6.8;
        const s = Math.sin(t);
        const c = Math.cos(t);
        out.torsoLean = 0.36 + Math.sin(t * 2) * 0.05;
        out.headTilt = 0.08 + Math.cos(t) * 0.06;
        out.thighL = s * 0.54 + 0.04;
        const c1 = c * 0.65 + 0.35;
        out.kneeL = 0.22 + (c1 > 0 ? c1 : 0) * 0.58;
        out.thighR = -s * 0.54 + 0.04;
        const c2 = -c * 0.65 + 0.35;
        out.kneeR = 0.22 + (c2 > 0 ? c2 : 0) * 0.58;
        out.uArmL = 0.92 - s * 0.24;
        out.elbowL = 0.40 + (s > 0 ? s : 0) * 0.22;
        out.uArmR = 0.84 + s * 0.24;
        out.elbowR = 0.46 + (-s > 0 ? -s : 0) * 0.22;
        if (this.officeTie && isGrounded && !actionKind) {
          out.torsoLean += Math.max(0, s) * 0.12;
          out.uArmR -= 0.20;
          out.thighR *= 0.67;
        }
        if (actionKind) {
          out.torsoLean += swing * 0.22;
          out.uArmL += swing * 0.55;
          out.uArmR += swing * 0.65;
        }
        break;
      }
      case 'idle': {
        const b = Math.sin(timer * 3.2);
        const b2 = Math.cos(timer * 1.6);
        out.torsoLean = 0.06 + b * 0.025;
        out.headTilt = -b * 0.03;
        out.thighL = -0.16 + b2 * 0.02;
        out.kneeL = 0.14 + (-b > 0 ? -b : 0) * 0.05;
        out.thighR = 0.20 - b2 * 0.02;
        out.kneeR = 0.18 + (b > 0 ? b : 0) * 0.05;
        out.uArmL = -0.18 + b * 0.04;
        out.elbowL = 0.68 + b * 0.05;
        out.uArmR = 0.24 - b * 0.04;
        out.elbowR = 0.88 - b * 0.05;
        break;
      }
      case 'run': {
        const t = Number.isFinite(stridePhase) ? stridePhase + Math.PI / 2 : timer * 11.5;
        const s = Math.sin(t);
        const c = Math.cos(t);
        out.torsoLean = 0.25 + Math.sin(t * 2) * 0.035;
        out.headTilt = -0.07 + Math.cos(t * 2) * 0.03;
        const lVal = Math.sin(t * 2 - 0.5) * 0.065;
        out.liftY = lVal > 0 ? lVal : 0;
        out.thighL = s * 0.78 + 0.08;
        const k1 = c * 0.72 + 0.28;
        out.kneeL = 0.14 + (k1 > 0 ? k1 : 0) * 0.82;
        out.thighR = -s * 0.78 + 0.08;
        const k2 = -c * 0.72 + 0.28;
        out.kneeR = 0.14 + (k2 > 0 ? k2 : 0) * 0.82;
        out.uArmL = -s * 0.68 - 0.06;
        out.elbowL = 1.02 + (-s > 0 ? -s : 0) * 0.42;
        out.uArmR = s * 0.68 - 0.06;
        out.elbowR = 1.02 + (s > 0 ? s : 0) * 0.42;
        break;
      }
      case 'jump_rise': {
        out.torsoLean = 0.12;
        out.headTilt = -0.14;
        out.thighL = -0.32;
        out.kneeL = 0.42;
        out.thighR = 0.78;
        out.kneeR = 1.15;
        out.uArmL = -0.42;
        out.elbowL = 0.85;
        out.uArmR = 0.82;
        out.elbowR = 0.95;
        break;
      }
      case 'jump_fall': {
        out.torsoLean = 0.18;
        out.headTilt = 0.10;
        out.thighL = 0.24;
        out.kneeL = 0.68;
        out.thighR = 0.52;
        out.kneeR = 0.82;
        out.uArmL = -0.52;
        out.elbowL = 0.58;
        out.uArmR = 0.62;
        out.elbowR = 0.68;
        break;
      }
      case 'wall_slide': {
        out.torsoLean = -0.12;
        out.thighL = 0.65;
        out.kneeL = 0.95;
        out.thighR = -0.15;
        out.kneeR = 0.25;
        out.uArmL = 1.25;
        out.elbowL = 0.45;
        out.uArmR = -0.35;
        out.elbowR = 0.75;
        break;
      }
      case 'crouch': {
        out.torsoLean = 0.34;
        out.headTilt = -0.16;
        out.thighL = 0.68;
        out.kneeL = 1.32;
        out.thighR = 0.82;
        out.kneeR = 1.38;
        out.uArmL = 0.55;
        out.elbowL = 1.35;
        out.uArmR = 0.75;
        out.elbowR = 1.45;
        break;
      }
      case 'roll': {
        const rot = rollAngle ?? timer * Math.PI * 5.5;
        out.hipZ = -0.31 * Math.sin(rot);
        out.torsoLean = rot;
        out.headTilt = 0.72;
        out.thighL = 1.85 - rot;
        out.kneeL = 2.15;
        out.thighR = 2.25 - rot;
        out.kneeR = 2.30;
        out.uArmL = 0.35 - rot;
        out.elbowL = 1.45;
        out.uArmR = 0.70 - rot;
        out.elbowR = 1.45;
        break;
      }
      case 'hurt': {
        out.torsoLean = -0.28;
        out.headTilt = -0.22;
        out.hipZ = -0.08;
        out.thighL = -0.25;
        out.kneeL = 0.35;
        out.thighR = 0.32;
        out.kneeR = 0.42;
        out.uArmL = -0.55;
        out.elbowL = 0.95;
        out.uArmR = 0.45;
        out.elbowR = 1.05;
        break;
      }
      case 'attack_jab': {
        out.torsoLean = 0.14 + drive * 0.12;
        out.hipZ = drive * 0.08;
        out.thighL = -0.28;
        out.kneeL = 0.22;
        out.thighR = 0.38;
        out.kneeR = 0.32;
        out.uArmL = 0.45 + drive * 1.05;
        out.elbowL = Math.max(0.08, 1.15 - drive * 1.02);
        out.uArmR = 0.18;
        out.elbowR = 1.25;
        break;
      }
      case 'attack_cross': {
        out.torsoLean = 0.18 + drive * 0.18;
        out.hipZ = drive * 0.12;
        out.thighL = -0.34;
        out.kneeL = 0.26;
        out.thighR = 0.44;
        out.kneeR = 0.38;
        out.uArmL = 0.22;
        out.elbowL = 1.25;
        out.uArmR = 0.35 + drive * 1.22;
        out.elbowR = Math.max(0.08, 1.20 - drive * 1.08);
        break;
      }
      case 'attack_kick': {
        out.torsoLean = -0.18 * drive;
        out.headTilt = 0.12;
        out.thighL = 0.45 + drive * 1.18;
        out.kneeL = Math.max(0.10, 0.85 - drive * 0.72);
        out.thighR = -0.12;
        out.kneeR = 0.16;
        out.uArmL = -0.45;
        out.elbowL = 0.85;
        out.uArmR = 0.55;
        out.elbowR = 0.95;
        break;
      }
      case 'attack_axe_kick': {
        const sweep = p < 0.5 ? (p / 0.5) * 2.15 : 2.15 - ((p - 0.5) / 0.5) * 1.05;
        out.torsoLean = 0.12;
        out.thighL = sweep;
        out.kneeL = 0.12;
        out.thighR = -0.18;
        out.kneeR = 0.20;
        out.uArmL = -0.55;
        out.elbowL = 0.75;
        out.uArmR = 0.65;
        out.elbowR = 0.85;
        break;
      }
      case 'attack_spin': {
        const spinPhase = p > 0 ? (p * Math.PI * 2) : ((timer || 0) * 18);
        const spin = Math.sin(spinPhase);
        out.torsoLean = 0.08;
        out.liftY = 0.18;
        out.thighL = (p > 0 ? (0.65 + swing * 0.70) : spin * 1.35);
        out.kneeL = 0.18;
        out.thighR = (p > 0 ? (-0.55 - swing * 0.60) : -spin * 1.15);
        out.kneeR = 0.35;
        out.uArmL = -spin * 0.95;
        out.elbowL = 0.65;
        out.uArmR = spin * 0.95;
        out.elbowR = 0.65;
        break;
      }
      case 'attack_uppercut': {
        out.torsoLean = -0.08;
        out.headTilt = -0.18;
        out.liftY = drive * 0.16;
        out.thighL = -0.22;
        out.kneeL = 0.25;
        out.thighR = 0.68;
        out.kneeR = 0.95;
        out.uArmL = -0.35;
        out.elbowL = 0.85;
        out.uArmR = 0.65 + drive * 1.55;
        out.elbowR = 0.38;
        break;
      }
      case 'attack_drill_thrust': {
        out.torsoLean = 0.36;
        out.hipZ = drive * 0.16;
        out.thighL = -0.42;
        out.kneeL = 0.22;
        out.thighR = 0.52;
        out.kneeR = 0.48;
        out.uArmL = 0.75;
        out.elbowL = 0.65;
        out.uArmR = 1.48;
        out.elbowR = 0.08;
        break;
      }
      case 'attack_vault_kick': {
        out.torsoLean = -0.28;
        out.liftY = 0.24;
        out.thighL = 1.38;
        out.kneeL = 0.14;
        out.thighR = 1.22;
        out.kneeR = 0.22;
        out.uArmL = -0.65;
        out.elbowL = 0.45;
        out.uArmR = -0.45;
        out.elbowR = 0.55;
        break;
      }
      case 'attack_air_flurry': {
        const alt = Math.sin(timer * 22);
        out.torsoLean = 0.14;
        out.liftY = 0.18;
        out.thighL = 0.95 + alt * 0.45;
        out.kneeL = 0.22;
        out.thighR = 0.85 - alt * 0.45;
        out.kneeR = 0.28;
        out.uArmL = -0.45;
        out.elbowL = 0.85;
        out.uArmR = 0.65;
        out.elbowR = 0.75;
        break;
      }
      case 'attack_slide': {
        out.torsoLean = -0.42;
        out.thighL = 1.32;
        out.kneeL = 0.12;
        out.thighR = 0.25;
        out.kneeR = 1.25;
        out.uArmL = -0.55;
        out.elbowL = 0.45;
        out.uArmR = 0.45;
        out.elbowR = 0.65;
        break;
      }
      case 'dive_kick': {
        out.torsoLean = 0.42;
        out.liftY = 0.15;
        out.thighL = 1.18;
        out.kneeL = 0.08;
        out.thighR = -0.25;
        out.kneeR = 1.15;
        out.uArmL = -0.65;
        out.elbowL = 0.55;
        out.uArmR = -0.45;
        out.elbowR = 0.65;
        break;
      }
      case 'weapon_slash': {
        const slashArc = 2.05 - p * 1.45;
        out.torsoLean = 0.12 + p * 0.22;
        out.hipZ = p * 0.10;
        out.thighL = -0.26;
        out.kneeL = 0.22;
        out.thighR = 0.38;
        out.kneeR = 0.34;
        out.uArmL = 0.65;
        out.elbowL = 0.75;
        out.uArmR = slashArc;
        out.elbowR = 0.24;
        break;
      }
      case 'elytra_glide': {
        const flutter = Math.sin((timer || 0) * 16) * 0.08;
        out.torsoLean = 1.24;
        out.headTilt = -0.52;
        out.liftY = 0.35;
        out.thighL = -1.08 + flutter;
        out.kneeL = 0.16;
        out.thighR = -1.16 - flutter;
        out.kneeR = 0.16;
        out.uArmL = -0.32 + flutter * 0.4;
        out.elbowL = 0.18;
        out.uArmR = -0.32 - flutter * 0.4;
        out.elbowR = 0.18;
        break;
      }
      case 'wave': {
        const wave = Math.sin((timer || 0) * 13);
        const bob = Math.sin((timer || 0) * 3.5);
        out.torsoLean = 0.04 + bob * 0.02;
        out.headTilt = -0.06;
        out.thighL = -0.14;
        out.kneeL = 0.12;
        out.thighR = 0.18;
        out.kneeR = 0.14;
        out.uArmL = -0.16;
        out.elbowL = 0.62;
        // In front of the face, so the hand is seen from the side camera.
        out.uArmR = 1.95 + wave * 0.12;
        out.elbowR = 0.6 + wave * 0.34;
        break;
      }
      case 'awakening_god': {
        const fl = Math.sin(timer * 5.0);
        out.torsoLean = -0.06;
        out.headTilt = -0.10;
        out.liftY = 0.32 + fl * 0.08;
        out.thighL = -0.12;
        out.kneeL = 0.35;
        out.thighR = 0.18;
        out.kneeR = 0.42;
        out.uArmL = 1.15 + fl * 0.08;
        out.elbowL = 0.45;
        out.uArmR = 1.25 - fl * 0.08;
        out.elbowR = 0.45;
        break;
      }
      default:
        break;
    }
    return out;
  }
}

export class CreeperLordRig3D {
  constructor() {
    this.root = new THREE.Group();
    const mossMat = new THREE.MeshStandardMaterial({ map: getVoxelTexture('creeper_moss'), roughness: 0.6 });
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x6d4724, roughness: 0.7 });
    const goldMat = new THREE.MeshStandardMaterial({ map: getVoxelTexture('gold_block'), metalness: 0.6, roughness: 0.25 });
    const rubyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, roughness: 0.2 });
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x111814 });

    this.footFL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), mossMat);
    this.footFL.position.set(-0.75, 0.45, 0.65);
    this.footFR = this.footFL.clone();
    this.footFR.position.set(0.75, 0.45, 0.65);
    this.footBL = this.footFL.clone();
    this.footBL.position.set(-0.75, 0.45, -0.65);
    this.footBR = this.footFL.clone();
    this.footBR.position.set(0.75, 0.45, -0.65);
    this.root.add(this.footFL, this.footFR, this.footBL, this.footBR);

    this.body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.7, 1.35), robeMat);
    this.body.position.y = 2.15;
    this.body.castShadow = true;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.35, 1.42), goldMat);
    trim.position.y = 1.1;
    this.root.add(this.body, trim);

    this.head = new THREE.Group();
    this.head.position.y = 4.35;
    const headBox = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.95, 1.95), mossMat);
    headBox.castShadow = true;
    this.head.add(headBox);

    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.1), darkMat);
    eyeL.position.set(-0.45, 0.25, 0.98);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.45;
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 0.1), darkMat);
    mouth.position.set(0, -0.35, 0.98);
    this.head.add(eyeL, eyeR, mouth);

    const crownBand = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 2.1), goldMat);
    crownBand.position.y = 1.12;
    const ruby = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.26, 0.2), rubyMat);
    ruby.position.set(0, 1.12, 1.02);
    this.head.add(crownBand, ruby);
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 0.28), goldMat);
      spike.position.set(i * 0.42, 1.55, 0.9);
      this.head.add(spike);
    }
    this.root.add(this.head);

    this.staffGroup = new THREE.Group();
    this.staffGroup.position.set(1.35, 2.2, 0.3);
    const staffRod = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 4.4, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x9a7438, roughness: 0.7 })
    );
    this.staffOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.48, 0),
      new THREE.MeshStandardMaterial({ color: 0xb8ef58, emissive: 0x84cc16, emissiveIntensity: 0.8 })
    );
    this.staffOrb.position.y = 2.35;
    this.staffGroup.add(staffRod, this.staffOrb);
    this.root.add(this.staffGroup);
  }

  update(state = {}) {
    const t = state.animTimer || 0;
    const swell = Number.isFinite(state.swellScale) ? Math.max(0, Math.min(1, state.swellScale)) : 0;
    const flinch = state.flinchTimer > 0 ? Math.max(0, Math.min(1, state.flinchTimer / 0.18)) : 0;
    const step = Math.sin(t * 6) * 0.25;
    this.footFL.position.z = 0.65 + step;
    this.footBR.position.z = -0.65 + step;
    this.footFR.position.z = 0.65 - step;
    this.footBL.position.z = -0.65 - step;
    const pulse = swell > 0 ? 1 + swell * (0.14 + 0.06 * Math.sin(t * 28)) : 1;
    this.body.scale.set(pulse, 1 + swell * 0.06, pulse);
    this.body.rotation.x = -flinch * 0.24;
    this.head.scale.setScalar(1 + swell * 0.12);
    this.head.rotation.x = -flinch * 0.28;
    this.head.rotation.y = Math.sin(t * 2.2) * 0.14;
    this.staffOrb.rotation.y = t * 4;
    this.staffGroup.rotation.x = state.actionPhase ? -0.45 + state.actionPhase * 0.9 : Math.sin(t * 3) * 0.1;
  }
}

export class GiantCatRig3D {
  constructor() {
    this.root = new THREE.Group();
    const furMat = new THREE.MeshStandardMaterial({ map: getVoxelTexture('cat_wool'), roughness: 0.65 });
    const faceMat = new THREE.MeshStandardMaterial({ color: 0xe88932, roughness: 0.55 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfff4df, roughness: 0.5 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x4fba42 });
    const noseMat = new THREE.MeshBasicMaterial({ color: 0xef8fa5 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });

    this.body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.9, 3.6), furMat);
    this.body.position.set(0, 1.55, -0.2);
    this.body.castShadow = true;
    this.root.add(this.body);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.35, 0.5), collarMat);
    collar.position.set(0, 1.8, 1.55);
    this.root.add(collar);

    this.head = new THREE.Group();
    this.head.position.set(0, 2.75, 1.75);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.85, 1.9), faceMat);
    skull.castShadow = true;
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.75, 0.55), whiteMat);
    muzzle.position.set(0, -0.32, 1.02);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.15), noseMat);
    nose.position.set(0, -0.12, 1.32);

    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.75, 4), furMat);
    earL.position.set(-0.68, 1.2, 0.1);
    const earR = earL.clone();
    earR.position.x = 0.68;

    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.1), eyeMat);
    eyeL.position.set(-0.52, 0.25, 0.96);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.52;

    this.head.add(skull, muzzle, nose, earL, earR, eyeL, eyeR);
    this.root.add(this.head);

    this.pawFL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.9, 1.15), whiteMat);
    this.pawFL.position.set(-0.85, 0.45, 1.35);
    this.pawFR = this.pawFL.clone();
    this.pawFR.position.set(0.85, 0.45, 1.35);
    this.pawBL = this.pawFL.clone();
    this.pawBL.position.set(-0.85, 0.45, -1.35);
    this.pawBR = this.pawFL.clone();
    this.pawBR.position.set(0.85, 0.45, -1.35);
    this.root.add(this.pawFL, this.pawFR, this.pawBL, this.pawBR);

    this.tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 2.2), furMat);
    this.tail.position.set(0, 2.35, -2.5);
    this.tail.rotation.x = 0.55;
    this.root.add(this.tail);
  }

  update(state = {}) {
    const t = state.animTimer || 0;
    const coil = Number.isFinite(state.coilCharge) ? Math.max(0, Math.min(1, state.coilCharge)) : 0;
    const flinch = state.flinchTimer > 0 ? Math.max(0, Math.min(1, state.flinchTimer / 0.18)) : 0;
    const coilWiggle = coil > 0 ? Math.sin(t * 24) * 0.12 * coil : 0;
    this.body.position.y = 1.55 - coil * 0.34;
    this.body.position.z = -0.2 - coil * 0.35;
    this.body.scale.set(1 + coil * 0.12, 1 - coil * 0.18, 1 - coil * 0.1);
    this.body.rotation.x = coil * 0.14 - flinch * 0.28;
    this.head.position.y = 2.75 - coil * 0.36;
    this.head.position.z = 1.75 - coil * 0.25;
    this.head.rotation.x = -flinch * 0.3;
    this.tail.rotation.y = Math.sin(t * (5 + coil * 10)) * 0.45 + coilWiggle;
    this.head.rotation.z = Math.sin(t * 2.5) * 0.08 + coilWiggle * 0.8;
    const swipe = state.actionKind === 'cat_swipe' ? (state.actionPhase || 0) : 0;
    this.pawFR.position.z = 1.35 + swipe * 1.6;
    this.pawFR.position.y = 0.45 + Math.sin(swipe * Math.PI) * 0.75;
  }
}

export class LuckyOrbRig3D {
  constructor() {
    this.root = new THREE.Group();
    this.center = new THREE.Group();
    this.center.position.y = 2.4;
    this.root.add(this.center);

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffd43b,
      emissiveIntensity: 1.1,
      roughness: 0.1
    });
    this.coreSphere = new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 20), coreMat);
    this.center.add(this.coreSphere);

    const cageMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture('lucky_block'),
      transparent: true,
      opacity: 0.82,
      roughness: 0.3
    });
    this.cage = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.15, 2.15), cageMat);
    this.center.add(this.cage);

    const wireGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(2.35, 2.35, 2.35));
    this.wireCage = new THREE.LineSegments(
      wireGeo,
      new THREE.LineBasicMaterial({ color: 0x35e6ff })
    );
    this.center.add(this.wireCage);

    this.orbitRing = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const staff = buildVoxelWeaponMesh('staff');
      staff.scale.setScalar(0.55);
      const angle = (i * Math.PI * 2) / 3;
      staff.position.set(Math.cos(angle) * 2.1, 0, Math.sin(angle) * 2.1);
      staff.rotation.z = 0.4;
      this.orbitRing.add(staff);
    }
    this.center.add(this.orbitRing);
  }

  update(state = {}) {
    const t = state.animTimer || 0;
    this.cage.rotation.x = t * 1.4;
    this.cage.rotation.y = t * 2.1;
    this.wireCage.rotation.x = -t * 1.1;
    this.wireCage.rotation.z = t * 1.6;
    this.orbitRing.rotation.y = -t * 3.2;
  }
}

export function createTurretMesh3D() {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ map: getVoxelTexture('anvil_iron'), roughness: 0.5 });
  const headMat = new THREE.MeshStandardMaterial({ map: getVoxelTexture('command_block'), roughness: 0.4 });
  const redstoneMat = new THREE.MeshBasicMaterial({ color: 0xff1744 });

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.55, 0.9, 6), baseMat);
  stand.position.y = 0.45;
  const dispenser = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.1), headMat);
  dispenser.position.y = 1.2;
  dispenser.castShadow = true;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.65, 8), baseMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 1.2, 0.68);
  const torch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.45, 0.18), redstoneMat);
  torch.position.set(0, 1.9, 0);

  group.add(stand, dispenser, barrel, torch);
  return group;
}

export function createViraBotMesh3D() {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1a0008,
    emissive: 0xff0033,
    emissiveIntensity: 0.6,
    roughness: 0.3
  });
  const legMat = new THREE.MeshBasicMaterial({ color: 0xff1744 });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), bodyMat);
  core.position.y = 0.5;
  group.add(core);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.12), legMat);
    leg.position.set(Math.cos(angle) * 0.45, 0.28, Math.sin(angle) * 0.45);
    leg.rotation.z = Math.cos(angle) * -0.5;
    leg.rotation.x = Math.sin(angle) * 0.5;
    group.add(leg);
  }
  return group;
}

export class EnderDragonRig3D {
  constructor() {
    this.root = new THREE.Group();
    this.flightGroup = new THREE.Group();
    this.flightGroup.position.y = 3.35;
    this.root.add(this.flightGroup);

    const scaleMat = new THREE.MeshStandardMaterial({
      color: 0x111118,
      roughness: 0.45,
      metalness: 0.2
    });
    const spineMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.5,
      metalness: 0.25
    });
    const wingMembraneMat = new THREE.MeshStandardMaterial({
      color: 0x2e1065,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.35,
      roughness: 0.5,
      side: THREE.DoubleSide
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xe879f9 });
    const breathMat = new THREE.MeshBasicMaterial({ color: 0xd946ef });

    // Torso & Dorsal Spine Plates
    this.torso = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.45, 3.6), scaleMat);
    this.torso.castShadow = true;
    this.flightGroup.add(this.torso);

    for (let i = -2; i <= 2; i++) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.46), spineMat);
      plate.position.set(0, 0.9, i * 0.65);
      this.flightGroup.add(plate);
    }

    // Neck & Articulated Dragon Head (extending forward along +Z in local space)
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 0.35, 2.1);
    this.flightGroup.add(this.headPivot);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 1.35), scaleMat);
    neck.position.set(0, 0, -0.35);
    this.headPivot.add(neck);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.05, 1.55), scaleMat);
    skull.position.set(0, 0.18, 0.65);
    skull.castShadow = true;
    const upperSnout = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 1.25), scaleMat);
    upperSnout.position.set(0, 0.08, 1.75);
    const nostrilL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.18), spineMat);
    nostrilL.position.set(-0.28, 0.34, 2.15);
    const nostrilR = nostrilL.clone();
    nostrilR.position.x = 0.28;

    const hornL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.88), spineMat);
    hornL.position.set(-0.42, 0.78, 0.22);
    hornL.rotation.x = 0.38;
    const hornR = hornL.clone();
    hornR.position.x = 0.42;

    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.18), eyeMat);
    eyeL.position.set(-0.66, 0.28, 0.95);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.66;

    this.jaw = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.28, 1.22), scaleMat);
    this.jaw.position.set(0, -0.28, 1.68);
    this.mouthGlow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), breathMat);
    this.mouthGlow.position.set(0, -0.05, 1.65);
    this.mouthGlow.visible = false;

    this.headPivot.add(skull, upperSnout, nostrilL, nostrilR, hornL, hornR, eyeL, eyeR, this.jaw, this.mouthGlow);

    // Articulated Bat-like Wings (Left & Right)
    const createWing = (side) => {
      const wingRoot = new THREE.Group();
      wingRoot.position.set(side * 1.0, 0.55, 0.4);
      const innerBone = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.26), spineMat);
      innerBone.position.set(side * 1.3, 0, 0.6);
      const innerMembrane = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 2.5), wingMembraneMat);
      innerMembrane.position.set(side * 1.3, -0.04, -0.55);

      const outerPivot = new THREE.Group();
      outerPivot.position.set(side * 2.55, 0, 0.6);
      const outerBone = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.22), spineMat);
      outerBone.position.set(side * 1.2, 0, -0.15);
      const outerMembrane = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.07, 2.15), wingMembraneMat);
      outerMembrane.position.set(side * 1.18, -0.04, -0.95);
      outerPivot.add(outerBone, outerMembrane);

      wingRoot.add(innerBone, innerMembrane, outerPivot);
      return { wingRoot, outerPivot };
    };

    this.wingL = createWing(-1);
    this.wingR = createWing(1);
    this.flightGroup.add(this.wingL.wingRoot, this.wingR.wingRoot);

    // Segmented Dragon Tail
    this.tailSegments = [];
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(0.75 - i * 0.12, 0.65 - i * 0.1, 1.05),
        scaleMat
      );
      seg.position.set(0, 0.05 - i * 0.08, -2.3 - i * 0.98);
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.36), spineMat);
      crest.position.y = 0.4;
      seg.add(crest);
      this.flightGroup.add(seg);
      this.tailSegments.push(seg);
    }
  }

  update(state = {}) {
    const t = state.animTimer || 0;
    const isSwooping = state.actionKind === 'dragon_swoop';
    const isBreathing = state.actionKind === 'dragon_breath';
    const perch = Number.isFinite(state.perchBlend) ? Math.max(0, Math.min(1, state.perchBlend)) : 0;
    const flinch = state.flinchTimer > 0 ? Math.max(0, Math.min(1, state.flinchTimer / 0.18)) : 0;
    const flapSpeed = isSwooping ? 11.0 : (5.2 * (1 - perch * 0.45));
    const flap = Math.sin(t * flapSpeed);

    // Wing flap kinematics (tuck & slow smoothly when perched)
    const wingAmp = 1 - perch * 0.55;
    const wingAngle = flap * 0.58 * wingAmp - perch * 0.28;
    const outerAngle = Math.sin(t * flapSpeed - 0.7) * 0.45 * wingAmp - perch * 0.18;
    this.wingL.wingRoot.rotation.z = -wingAngle;
    this.wingL.outerPivot.rotation.z = -outerAngle;
    this.wingR.wingRoot.rotation.z = wingAngle;
    this.wingR.outerPivot.rotation.z = outerAngle;

    // Hover altitude, perch blend, pitch & bank angles, and flinch recoil
    const hasHoverAlt = Number.isFinite(state.hoverAltitude);
    const baseAlt = hasHoverAlt
      ? Math.max(1.15, Math.abs(state.hoverAltitude) / 34)
      : (isSwooping ? 1.55 : (2.95 + Math.sin(t * 2.6) * 0.35));
    const targetY = baseAlt * (1 - perch) + 1.25 * perch;
    this.flightGroup.position.y += (targetY - this.flightGroup.position.y) * 0.18;

    const basePitch = Number.isFinite(state.pitchAngle)
      ? state.pitchAngle
      : (isSwooping ? 0.26 : Math.cos(t * 2.6) * 0.08);
    this.flightGroup.rotation.x = basePitch * (1 - perch * 0.65) - flinch * 0.28;

    const baseBank = Number.isFinite(state.bankAngle) ? state.bankAngle : 0;
    this.flightGroup.rotation.z = baseBank * (1 - perch * 0.8) + (flinch > 0 ? Math.sin(t * 42) * 0.08 * flinch : 0);
    this.headPivot.rotation.x = -flinch * 0.24;

    // Jaw & Dragon's Breath glow
    this.jaw.rotation.x = isBreathing ? 0.48 + Math.sin(t * 16) * 0.1 : (0.12 + Math.max(0, flap) * 0.12);
    this.mouthGlow.visible = Boolean(isBreathing);

    // Whipping tail wave
    const tailAmp = 1 - perch * 0.65;
    for (let i = 0; i < this.tailSegments.length; i++) {
      this.tailSegments[i].position.x = Math.sin(t * 4.5 - i * 0.7) * (0.22 + i * 0.12) * tailAmp;
    }
  }
}

export class WardenBossRig3D {
  constructor() {
    this.root = new THREE.Group();

    const sculkTex = getVoxelTexture('sculk', 2, 2);
    sculkTex.isShared = true;
    const sculkMat = new THREE.MeshStandardMaterial({
      map: sculkTex,
      color: 0x0d3344,
      roughness: 0.55,
      metalness: 0.15
    });
    const darkSculkMat = new THREE.MeshStandardMaterial({
      color: 0x05131c,
      roughness: 0.65
    });
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3c4,
      roughness: 0.45,
      metalness: 0.1
    });
    this.soulHeartMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: new THREE.Color(0x06b6d4),
      emissiveIntensity: 1.15,
      roughness: 0.2
    });
    this.tendrilTipMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: new THREE.Color(0x06b6d4),
      emissiveIntensity: 0.9,
      roughness: 0.25
    });

    // 1. ThickSculk Legs (pivots at hip y = 1.45, bottoms flush at y = 0.0)
    const createLeg = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.62, 1.45, 0);
      const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.45, 0.92), sculkMat);
      legMesh.position.y = -0.725;
      legMesh.castShadow = true;
      const kneeBone = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.22), boneMat);
      kneeBone.position.set(0, -0.58, 0.42);
      const toeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.18), this.tendrilTipMat);
      toeGlow.position.set(0, -1.35, 0.44);
      pivot.add(legMesh, kneeBone, toeGlow);
      return pivot;
    };
    this.legL = createLeg(-1);
    this.legR = createLeg(1);
    this.root.add(this.legL, this.legR);

    // 2. Massive Torso, Glowing Cyan Soul Heart & Curved Bone Ribcage
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.set(0, 1.45, 0);
    this.root.add(this.bodyPivot);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.85, 1.32), sculkMat);
    torso.position.y = 0.92;
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    // Recessed chest cavity & pulsing Soul Heart
    const cavity = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.1, 0.22), darkSculkMat);
    cavity.position.set(0, 0.95, 0.58);
    this.soulHeart = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 0.24), this.soulHeartMat);
    this.soulHeart.position.set(0, 0.95, 0.62);
    this.bodyPivot.add(cavity, this.soulHeart);

    // Three bone rib pairs framing the Soul Heart
    for (let i = 0; i < 3; i++) {
      const ry = 0.58 + i * 0.36;
      const ribL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.26), boneMat);
      ribL.position.set(-0.46, ry, 0.68);
      const ribR = ribL.clone();
      ribR.position.x = 0.46;
      this.bodyPivot.add(ribL, ribR);
    }

    // Dorsal bone spine plates on back
    for (let i = 0; i < 3; i++) {
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.28), boneMat);
      spine.position.set(0, 0.55 + i * 0.48, -0.72);
      this.bodyPivot.add(spine);
    }

    // 3. Blind Warden Skull, Roaring Jaw & Vibrating Sculk Tendril Ears
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 1.88, 0.12);
    this.bodyPivot.add(this.headPivot);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(1.78, 1.28, 1.32), sculkMat);
    skull.position.y = 0.64;
    skull.castShadow = true;
    this.headPivot.add(skull);

    // Blind swirling dark face plate (no eyes!)
    const blindHollow = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.64, 0.16), darkSculkMat);
    blindHollow.position.set(0, 0.72, 0.64);
    const browBone = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 0.22), boneMat);
    browBone.position.set(0, 1.08, 0.64);
    this.headPivot.add(blindHollow, browBone);

    this.jaw = new THREE.Group();
    this.jaw.position.set(0, 0.26, 0.48);
    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.28, 0.52), boneMat);
    const fangL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.18), boneMat);
    fangL.position.set(-0.44, 0.2, 0.16);
    const fangR = fangL.clone();
    fangR.position.x = 0.44;
    this.jaw.add(lowerJaw, fangL, fangR);
    this.headPivot.add(this.jaw);

    // Curved Sculk Sensor Tendril "Ears" (Left & Right)
    const createTendril = (side) => {
      const earPivot = new THREE.Group();
      earPivot.position.set(side * 0.88, 0.96, 0.05);
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.26, 0.24), sculkMat);
      stem.position.set(side * 0.32, 0.12, 0);
      stem.rotation.z = side * 0.35;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.56, 0.22), this.tendrilTipMat);
      tip.position.set(side * 0.72, 0.46, 0);
      tip.rotation.z = side * 0.22;
      earPivot.add(stem, tip);
      return earPivot;
    };
    this.tendrilL = createTendril(-1);
    this.tendrilR = createTendril(1);
    this.headPivot.add(this.tendrilL, this.tendrilR);

    // 4. Colossal Gorilla-Style Sculk & Bone Arms
    const createArm = (side) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(side * 1.42, 1.62, 0.05);
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.94), boneMat);
      pauldron.position.set(0, 0.12, 0);
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.15, 0.84), sculkMat);
      upperArm.position.set(0, -0.52, 0);
      upperArm.castShadow = true;
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.22, 0.94), sculkMat);
      forearm.position.set(0, -1.55, 0.14);
      forearm.castShadow = true;
      const knuckles = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.32, 0.36), boneMat);
      knuckles.position.set(0, -2.05, 0.42);
      const armVein = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.75, 0.98), this.tendrilTipMat);
      armVein.position.set(0, -1.45, 0.14);
      armPivot.add(pauldron, upperArm, forearm, knuckles, armVein);
      return armPivot;
    };
    this.armL = createArm(-1);
    this.armR = createArm(1);
    this.bodyPivot.add(this.armL, this.armR);

    // 5. 3D Sonic Boom Concentric Rings (projected along +Z forward axis during warden_sonic)
    this.sonicGroup = new THREE.Group();
    this.sonicGroup.position.set(0, 0.95, 1.2);
    this.sonicGroup.visible = false;
    this.sonicRings = [];
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.85
    });
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55 + i * 0.22, 0.09, 8, 20), ringMat);
      ring.position.z = i * 2.4;
      this.sonicGroup.add(ring);
      this.sonicRings.push(ring);
    }
    this.bodyPivot.add(this.sonicGroup);
  }

  update(state = {}) {
    const t = state.animTimer || 0;
    const phase = typeof state.actionPhase === 'number' ? state.actionPhase : 0;
    const action = state.actionKind || '';
    const isSonic = action === 'warden_sonic';
    const isSlam = action === 'warden_slam';
    const isCharge = action === 'warden_charge';
    const isAwakened = Boolean(state.isAwakened);
    const isSniffing = Boolean(state.sniffing);
    const flinch = state.flinchTimer > 0 ? Math.max(0, Math.min(1, state.flinchTimer / 0.18)) : 0;
    const stridePhase = Number.isFinite(state.stridePhase) ? state.stridePhase : null;

    // Pulsing Soul Heartbeat (faster in Phase 2 or during Sonic Boom)
    const heartRate = isSonic ? 18.0 : (isAwakened ? 9.5 : 4.8);
    const beat = 0.5 + 0.5 * Math.sin(t * heartRate);
    this.soulHeartMat.emissiveIntensity = (isSonic ? 1.8 : 0.75) + beat * 0.95;
    const heartScale = 0.94 + beat * 0.14;
    this.soulHeart.scale.set(heartScale, heartScale, 1);

    // Tendril ear vibration when sensing sound / sniffing / roaring
    const earBuzz = (isSonic || isSlam || isCharge || isSniffing)
      ? Math.sin(t * (isSniffing ? 36.0 : 28.0)) * (isSniffing ? 0.30 : 0.24)
      : Math.sin(t * 3.5) * 0.07;
    this.tendrilL.rotation.z = earBuzz;
    this.tendrilR.rotation.z = -earBuzz;
    this.tendrilTipMat.emissiveIntensity = isSonic ? 1.7 : (isSniffing ? 1.25 + beat * 0.45 : 0.75 + beat * 0.55);

    // Heavy lumbering walk / charge stride
    const isWalking = state.pose === 'zombie_walk' || state.pose === 'run' || isCharge;
    const strideSpeed = isCharge ? 13.0 : 5.5;
    const gaitAngle = stridePhase !== null ? stridePhase : t * strideSpeed;
    const stride = isWalking
      ? Math.sin(gaitAngle) * (isCharge ? 0.62 : 0.36)
      : Math.sin(t * 2.2) * 0.05;
    this.legL.rotation.x = stride;
    this.legR.rotation.x = -stride;
    const stompBob = isWalking && !isSniffing
      ? Math.abs(Math.cos(gaitAngle)) * (isCharge ? 0.14 : 0.11)
      : Math.sin(t * 2.4) * 0.03;
    this.bodyPivot.position.y = 1.45 + stompBob;

    // Torso, Jaw & Arm combat choreography
    if (isSonic) {
      // Throw arms wide back to expose chest Soul Heart & fire Sonic Boom!
      this.bodyPivot.rotation.x = -0.16 + phase * 0.24;
      this.armL.rotation.x = 0.65;
      this.armL.rotation.z = 0.48;
      this.armR.rotation.x = 0.65;
      this.armR.rotation.z = -0.48;
      this.jaw.rotation.x = 0.45 + Math.sin(t * 20) * 0.08;
      this.headPivot.rotation.x = 0;
      this.headPivot.rotation.z = Math.sin(t * 14) * 0.08;
    } else if (isSlam) {
      // Raise both colossal arms high overhead, then smash into the deepslate floor!
      const slamArc = phase < 0.45 ? -2.25 * (phase / 0.45) : -2.25 + 3.25 * ((phase - 0.45) / 0.55);
      this.bodyPivot.rotation.x = phase < 0.45 ? -0.18 : 0.42;
      this.armL.rotation.x = slamArc;
      this.armR.rotation.x = slamArc;
      this.armL.rotation.z = 0.12;
      this.armR.rotation.z = -0.12;
      this.jaw.rotation.x = 0.38;
      this.headPivot.rotation.x = 0;
      this.headPivot.rotation.z = 0;
    } else if (isCharge) {
      // Hunched bull-rush charge
      this.bodyPivot.rotation.x = 0.36;
      this.armL.rotation.x = -0.85 - stride * 0.55;
      this.armR.rotation.x = -0.85 + stride * 0.55;
      this.armL.rotation.z = 0.1;
      this.armR.rotation.z = -0.1;
      this.jaw.rotation.x = 0.32;
      this.headPivot.rotation.x = 0;
      this.headPivot.rotation.z = Math.sin(t * 10) * 0.1;
    } else {
      // Blind sniffing stalk / idle
      this.bodyPivot.rotation.x = isSniffing ? (0.04 + Math.sin(t * 4.5) * 0.05) : (0.12 + Math.sin(t * 2.4) * 0.04);
      this.armL.rotation.x = -stride * 0.85 - 0.18;
      this.armR.rotation.x = stride * 0.85 - 0.18;
      this.armL.rotation.z = 0.08;
      this.armR.rotation.z = -0.08;
      this.jaw.rotation.x = isSniffing
        ? (0.16 + Math.max(0, Math.sin(t * 9.0)) * 0.14)
        : (0.08 + Math.max(0, Math.sin(t * 3.0)) * 0.12);
      this.headPivot.rotation.x = isSniffing ? (-0.22 + Math.sin(t * 9.0) * 0.08) : 0;
      this.headPivot.rotation.z = isSniffing ? (0.18 + Math.sin(t * 7.5) * 0.14) : (Math.sin(t * 2.1) * 0.11);
    }

    if (flinch > 0) {
      this.bodyPivot.rotation.x -= flinch * 0.32;
      this.headPivot.rotation.x -= flinch * 0.18;
      this.armL.rotation.z += flinch * 0.18;
      this.armR.rotation.z -= flinch * 0.18;
    }

    // Animate 3D Sonic Boom expanding wave rings
    this.sonicGroup.visible = isSonic && phase > 0.25;
    if (this.sonicGroup.visible) {
      const waveProg = Math.max(0, (phase - 0.25) / 0.75);
      for (let i = 0; i < this.sonicRings.length; i++) {
        const ring = this.sonicRings[i];
        ring.position.z = 1.0 + i * 3.1 + waveProg * 5.5;
        const sc = 0.85 + waveProg * 0.65 + i * 0.12;
        ring.scale.set(sc, sc, 1);
      }
    }
  }
}

// ============================================================================
// 5b. THE CREAKING BOSS RIG (Stage 21: Pale Garden — Asymmetrical Pale Oak Puppet)
// ============================================================================
export class CreakingBossRig3D {
  constructor() {
    this.root = new THREE.Group();

    const barkTex = getVoxelTexture('pale_oak_log', 2, 3);
    barkTex.isShared = true;
    const mossTex = getVoxelTexture('pale_moss', 1, 1);
    mossTex.isShared = true;

    this.barkMat = new THREE.MeshStandardMaterial({
      map: barkTex,
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.08
    });
    this.darkWoodMat = new THREE.MeshStandardMaterial({
      color: 0x3b3f46,
      roughness: 0.8
    });
    this.mossMat = new THREE.MeshStandardMaterial({
      map: mossTex,
      roughness: 0.85
    });
    this.eyeMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c
    });
    this.eyeCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a
    });
    this.resinMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.88
    });

    // 1. Asymmetrical Splintered Wooden Stilt Legs (Flush foot alignment: bottom exactly at y = 0)
    this.legL = new THREE.Group();
    this.legL.position.set(-0.36, 1.38, 0);
    const stiltL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.38, 0.34), this.barkMat);
    stiltL.position.y = -0.69;
    stiltL.castShadow = true;
    const mossKneeL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.38), this.mossMat);
    mossKneeL.position.y = -0.42;
    this.legL.add(stiltL, mossKneeL);

    this.legR = new THREE.Group();
    this.legR.position.set(0.38, 1.38, 0);
    const stiltR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.38, 0.38), this.barkMat);
    stiltR.position.y = -0.69;
    stiltR.castShadow = true;
    const resinAnkleR = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.16, 0.41), this.resinMat);
    resinAnkleR.position.y = -1.05;
    this.legR.add(stiltR, resinAnkleR);
    this.root.add(this.legL, this.legR);

    // 2. Crooked Pale Oak Torso & Glowing Resin Heart Fissures
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.set(0, 1.38, 0);
    this.root.add(this.bodyPivot);

    const lowerTrunk = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.58), this.barkMat);
    lowerTrunk.position.set(-0.04, 0.36, 0);
    lowerTrunk.rotation.z = 0.06;
    const upperTrunk = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.92, 0.68), this.barkMat);
    upperTrunk.position.set(0.05, 1.12, 0.04);
    upperTrunk.rotation.z = -0.07;
    upperTrunk.castShadow = true;

    const chestHollow = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.46), this.darkWoodMat);
    chestHollow.position.set(0.04, 1.1, 0.16);

    // Pulsing Resin Heart Core inside splintered chest bark
    this.resinCore = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.34), this.resinMat);
    this.resinCore.position.set(0.04, 1.1, 0.22);

    // Asymmetrical deadwood shoulder boughs & hanging pale moss
    const boughL = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.24, 0.36), this.barkMat);
    boughL.position.set(-0.72, 1.48, 0);
    boughL.rotation.z = 0.28;
    const boughR = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.28, 0.38), this.barkMat);
    boughR.position.set(0.78, 1.56, 0);
    boughR.rotation.z = -0.34;
    const mossDrape = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.14), this.mossMat);
    mossDrape.position.set(-0.56, 1.05, 0.28);

    this.bodyPivot.add(lowerTrunk, upperTrunk, chestHollow, this.resinCore, boughL, boughR, mossDrape);

    // 3. Iconic Crooked Wooden Crown Head & 3 Staggered Glowing Orange Eyes
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0.08, 1.62, 0.08);
    this.bodyPivot.add(this.headPivot);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.16, 0.72), this.barkMat);
    skull.position.set(0, 0.56, 0);
    skull.rotation.z = -0.08;
    skull.castShadow = true;

    const faceSplit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.75), this.darkWoodMat);
    faceSplit.position.set(-0.04, 0.54, 0.01);
    faceSplit.rotation.z = -0.08;

    // Uneven jagged wooden crown prongs atop The Creaking's head
    const prongL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.62, 0.24), this.barkMat);
    prongL.position.set(-0.3, 1.36, 0);
    prongL.rotation.z = 0.12;
    const prongM = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.2), this.darkWoodMat);
    prongM.position.set(0.02, 1.24, -0.05);
    const prongR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.26), this.barkMat);
    prongR.position.set(0.3, 1.44, 0.02);
    prongR.rotation.z = -0.14;

    // 3 Asymmetrical Glowing Orange Eyes (The Creaking's signature vertical/diagonal triad!)
    const makeEye = (ex, ey) => {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.08), this.eyeMat);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.1), this.eyeCoreMat);
      g.add(outer, inner);
      g.position.set(ex, ey, 0.36);
      return g;
    };
    this.eyeTop = makeEye(0.16, 0.84);
    this.eyeMid = makeEye(-0.18, 0.58);
    this.eyeLow = makeEye(0.14, 0.34);

    this.headPivot.add(skull, faceSplit, prongL, prongM, prongR, this.eyeTop, this.eyeMid, this.eyeLow);

    // 4. Long Lanky Asymmetrical Wooden Puppet Arms & Branch Claws
    const buildCreakingArm = (side, length) => {
      const armGroup = new THREE.Group();
      armGroup.position.set(side * 0.82, 1.48 + (side > 0 ? 0.08 : 0), 0.04);

      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.28, length * 0.52, 0.28), this.barkMat);
      upper.position.y = -length * 0.26;
      upper.castShadow = true;

      const resinJoint = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.32), this.resinMat);
      resinJoint.position.y = -length * 0.52;

      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.24, length * 0.52, 0.26), this.barkMat);
      forearm.position.set(0, -length * 0.78, 0.08);
      forearm.rotation.x = -0.18;

      // 3 jagged wooden branch-claws
      for (const cx of [-0.09, 0, 0.09]) {
        const claw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.08), this.darkWoodMat);
        claw.position.set(cx, -length * 1.06, 0.16);
        claw.rotation.x = -0.28;
        armGroup.add(claw);
      }

      armGroup.add(upper, resinJoint, forearm);
      return armGroup;
    };
    this.armL = buildCreakingArm(-1, 2.05);
    this.armR = buildCreakingArm(1, 2.22);
    this.bodyPivot.add(this.armL, this.armR);

    // 5. Orange Resin Heart-Tether Particle Stream (points toward Creaking Heart when struck/surging!)
    this.tetherGroup = new THREE.Group();
    this.tetherGroup.position.set(0, 2.48, 0);
    this.tetherMotes = [];
    const moteGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    for (let i = 0; i < 4; i++) {
      const mote = new THREE.Mesh(moteGeo, this.resinMat);
      this.tetherGroup.add(mote);
      this.tetherMotes.push(mote);
    }
    this.tetherGroup.visible = false;
    this.root.add(this.tetherGroup);
  }

  update({
    pose = 'idle',
    animTimer = 0,
    isGrounded = true,
    isHurt = false,
    isAwakened = false,
    isFrozen = false,
    actionKind = null,
    actionPhase = 0,
    flinchTimer = 0,
    stridePhase = null
  } = {}) {
    const isStatue = actionKind === 'creaking_statue';
    const isBlink = actionKind === 'creaking_blink';
    const isRoots = actionKind === 'creaking_roots';
    const isSurge = actionKind === 'creaking_surge';
    const phase = Math.max(0, Math.min(1, actionPhase || 0));
    const flinch = (!isStatue && flinchTimer > 0) ? Math.max(0, Math.min(1, flinchTimer / 0.18)) : 0;

    // Stop-motion puppet cadence when stalking; dead-still when observed as a statue!
    const t = isStatue ? 0 : Math.floor(animTimer * 12) / 12;

    if (isHurt) {
      this.barkMat.emissive.setHex(0xf97316);
      this.barkMat.emissiveIntensity = 0.72;
    } else if (isFrozen) {
      this.barkMat.emissive.setHex(0x38bdf8);
      this.barkMat.emissiveIntensity = 0.45;
    } else if (isAwakened) {
      this.barkMat.emissive.setHex(0xea580c);
      this.barkMat.emissiveIntensity = 0.28 + Math.sin(animTimer * 9) * 0.12;
    } else {
      this.barkMat.emissive.setHex(0x000000);
      this.barkMat.emissiveIntensity = 0;
    }

    // Pulsing Resin Heart core
    const heartPulse = isStatue
      ? 0.45
      : (0.65 + 0.35 * Math.sin(animTimer * (isAwakened || isSurge ? 12.0 : 5.0)));
    this.resinMat.opacity = Math.min(1, heartPulse);
    this.resinCore.scale.setScalar(0.92 + heartPulse * 0.16);

    const isMoving = !isStatue && (pose === 'run' || pose === 'walk' || pose === 'zombie_walk' || isBlink);
    const gaitAngle = Number.isFinite(stridePhase) ? Math.floor(stridePhase * 3) / 3 : t * 9.5;
    const stride = isMoving ? Math.sin(gaitAngle) * 0.62 : 0;
    this.legL.rotation.x = stride;
    this.legR.rotation.x = stride ? -stride : 0;

    const bob = (!isStatue && isGrounded && isMoving) ? Math.abs(Math.cos(gaitAngle)) * 0.11 : 0;
    this.bodyPivot.position.y = 1.38 + bob;

    if (isStatue) {
      // Eerie frozen Weeping-Statue posture when player gazes at The Creaking!
      this.bodyPivot.rotation.x = 0.08;
      this.bodyPivot.rotation.z = -0.09;
      this.headPivot.rotation.z = -0.26;
      this.headPivot.rotation.x = 0.06;
      this.armL.rotation.x = -0.42;
      this.armL.rotation.z = 0.22;
      this.armR.rotation.x = -0.68;
      this.armR.rotation.z = -0.18;
    } else if (isBlink) {
      // Sudden lunging puppet claw slash after blinking behind player!
      this.bodyPivot.rotation.x = 0.34;
      this.bodyPivot.rotation.z = 0;
      const slash = -1.65 + phase * 2.55;
      this.armL.rotation.x = slash;
      this.armR.rotation.x = slash - 0.22;
      this.armL.rotation.z = 0.16;
      this.armR.rotation.z = -0.16;
      this.headPivot.rotation.x = 0;
      this.headPivot.rotation.z = 0.15;
    } else if (isRoots) {
      // Impales long wooden claws downward into Pale Moss floor to erupt root snares!
      const plunge = phase < 0.45 ? -1.9 * (phase / 0.45) : -1.9 + 2.9 * ((phase - 0.45) / 0.55);
      this.bodyPivot.rotation.x = phase < 0.45 ? -0.14 : 0.44;
      this.bodyPivot.rotation.z = 0;
      this.armL.rotation.x = plunge;
      this.armR.rotation.x = plunge;
      this.armL.rotation.z = 0.14;
      this.armR.rotation.z = -0.14;
      this.headPivot.rotation.x = 0;
      this.headPivot.rotation.z = Math.sin(animTimer * 14) * 0.12;
    } else if (isSurge) {
      // Channels fiery orange Resin Surge from Creaking Heart!
      this.bodyPivot.rotation.x = -0.2;
      this.bodyPivot.rotation.z = 0;
      this.armL.rotation.x = -0.95;
      this.armL.rotation.z = 0.52;
      this.armR.rotation.x = -0.95;
      this.armR.rotation.z = -0.52;
      this.headPivot.rotation.x = 0;
      this.headPivot.rotation.z = Math.sin(animTimer * 18) * 0.14;
    } else {
      // Jerky crooked puppet stalk
      this.bodyPivot.rotation.x = 0.14;
      this.bodyPivot.rotation.z = Math.sin(t * 4.5) * 0.07;
      this.armL.rotation.x = -stride * 0.9 - 0.28;
      this.armR.rotation.x = stride * 0.9 - 0.34;
      this.armL.rotation.z = 0.1;
      this.armR.rotation.z = -0.12;
      this.headPivot.rotation.x = 0;
      this.headPivot.rotation.z = -0.16 + Math.sin(t * 3.8) * 0.14;
    }

    if (flinch > 0) {
      this.bodyPivot.rotation.x -= flinch * 0.36;
      this.headPivot.rotation.x = -flinch * 0.22;
      this.armL.rotation.z += flinch * 0.2;
      this.armR.rotation.z -= flinch * 0.2;
    }

    // Orange Resin Heart-Tether particle stream (visible when hurt, surging, or Phase 2 awakened)
    this.tetherGroup.visible = Boolean(isHurt || isSurge || isAwakened);
    if (this.tetherGroup.visible) {
      for (let i = 0; i < this.tetherMotes.length; i++) {
        const prog = ((animTimer * 2.6) + i * 0.25) % 1;
        const mote = this.tetherMotes[i];
        mote.position.set(
          Math.sin(animTimer * 6 + i) * 0.25,
          prog * 2.2,
          -prog * 3.4
        );
        mote.scale.setScalar(1.1 - prog * 0.55);
      }
    }
  }
}

// ============================================================================
// 5c. MUTATED ENDERMAN BOSS RIG (Stage 26: The Far Lands — AvM Ep. 38–39)
//     Towering 4-armed corrupted Enderman with fractured obsidian anatomy,
//     unhinging screaming jaw, flashing chromatic eyes, orbiting Far Lands
//     glitch chunks & drifting ender static motes. Feet flush at y = 0.
// ============================================================================
export class MutatedEndermanRig3D {
  constructor() {
    this.root = new THREE.Group();

    const obsidianTex = getVoxelTexture('obsidian', 1, 2);
    obsidianTex.isShared = true;
    const farStoneTex = getVoxelTexture('far_lands_stone', 1, 1);
    farStoneTex.isShared = true;
    const glitchBedrockTex = getVoxelTexture('glitch_bedrock', 1, 1);
    glitchBedrockTex.isShared = true;

    this.bodyMat = new THREE.MeshStandardMaterial({
      map: obsidianTex,
      color: 0x1a1428,
      roughness: 0.42,
      metalness: 0.28,
      transparent: true,
      opacity: 1
    });
    this.chitinMat = new THREE.MeshStandardMaterial({
      color: 0x090712,
      roughness: 0.34,
      metalness: 0.35,
      transparent: true,
      opacity: 1
    });
    this.glitchMagentaMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xd946ef,
      emissiveIntensity: 0.88,
      roughness: 0.22,
      transparent: true,
      opacity: 0.94
    });
    this.glitchCyanMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.84,
      roughness: 0.22,
      transparent: true,
      opacity: 0.9
    });
    this.eyeOuterMat = new THREE.MeshBasicMaterial({
      color: 0xe879f9,
      transparent: true,
      opacity: 1
    });
    this.eyeCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1
    });
    this.eyeGlitchMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.92
    });
    this.mouthMat = new THREE.MeshBasicMaterial({
      color: 0xf5d0fe,
      transparent: true,
      opacity: 0.96
    });
    this.chunkStoneMat = new THREE.MeshStandardMaterial({
      map: farStoneTex,
      color: 0xffffff,
      emissive: 0x701a75,
      emissiveIntensity: 0.28,
      roughness: 0.62
    });
    this.chunkBedrockMat = new THREE.MeshStandardMaterial({
      map: glitchBedrockTex,
      color: 0xffffff,
      emissive: 0x0891b2,
      emissiveIntensity: 0.32,
      roughness: 0.54
    });

    // 1. Extra-Tall Slender Fractured Obsidian Stilt Legs (bottom flush at y = 0)
    const buildEnderLeg = (side) => {
      const g = new THREE.Group();
      g.position.set(side * 0.36, 1.86, 0);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.94, 0.24), this.bodyMat);
      thigh.position.set(0, -0.47, 0);
      thigh.castShadow = true;
      const kneeGlitch = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.14, 0.3),
        side < 0 ? this.glitchMagentaMat : this.glitchCyanMat
      );
      kneeGlitch.position.set(side * 0.04, -0.94, 0.02);
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.92, 0.22), this.chitinMat);
      shin.position.set(side * 0.02, -1.4, -0.02);
      shin.castShadow = true;
      const ankleBand = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.1, 0.26),
        side < 0 ? this.glitchCyanMat : this.glitchMagentaMat
      );
      ankleBand.position.set(side * 0.02, -1.64, -0.02);
      g.add(thigh, kneeGlitch, shin, ankleBand);
      return g;
    };
    this.legL = buildEnderLeg(-1);
    this.legR = buildEnderLeg(1);
    this.root.add(this.legL, this.legR);

    // 2. Mutated Split Rib-Cage Torso & Pulsing Void Glitch Core
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.set(0, 1.86, 0);
    this.root.add(this.bodyPivot);

    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.64, 0.44), this.chitinMat);
    waist.position.set(0, 0.32, 0);
    waist.castShadow = true;

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.18, 0.38), this.bodyMat);
    spine.position.set(0, 1.06, -0.08);
    spine.castShadow = true;

    const shoulderBar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.46, 0.62), this.bodyMat);
    shoulderBar.position.set(0, 1.56, 0.02);
    shoulderBar.castShadow = true;

    // Corrupted missing-texture diagonal seam patches on shoulders
    const seamL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.66), this.glitchMagentaMat);
    seamL.position.set(-0.48, 1.62, 0.02);
    const seamR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.66), this.glitchCyanMat);
    seamR.position.set(0.52, 1.54, 0.02);

    // Jagged asymmetric shoulder spikes
    const spikeL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.22), this.chitinMat);
    spikeL.position.set(-0.78, 1.94, -0.04);
    spikeL.rotation.z = 0.28;
    const spikeR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.24), this.chitinMat);
    spikeR.position.set(0.8, 2.0, -0.02);
    spikeR.rotation.z = -0.32;

    // Exposed floating obsidian rib-shards wrapping the pulsing Void Core
    this.ribShards = [];
    const ribGeo = new THREE.BoxGeometry(0.46, 0.14, 0.48);
    for (let r = 0; r < 3; r++) {
      const ry = 0.72 + r * 0.28;
      const ribL = new THREE.Mesh(ribGeo, this.bodyMat);
      ribL.position.set(-0.34, ry, 0.06);
      ribL.rotation.z = 0.12;
      const ribR = new THREE.Mesh(ribGeo, this.bodyMat);
      ribR.position.set(0.34, ry, 0.06);
      ribR.rotation.z = -0.12;
      this.bodyPivot.add(ribL, ribR);
      this.ribShards.push(ribL, ribR);
    }

    this.voidCore = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.34), this.glitchMagentaMat);
    this.voidCore.position.set(0, 1.04, 0.12);
    this.voidCoreInner = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.38), this.eyeCoreMat);
    this.voidCoreInner.position.set(0, 1.04, 0.14);

    this.bodyPivot.add(waist, spine, shoulderBar, seamL, seamR, spikeL, spikeR, this.voidCore, this.voidCoreInner);

    // 3. Unhinging Screaming Enderman Head + Flashing Chromatic Eyes
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 1.84, 0.14);
    this.bodyPivot.add(this.headPivot);

    this.upperSkull = new THREE.Group();
    this.upperSkull.position.set(0, 0.42, 0);
    const skullBox = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.66, 0.86), this.chitinMat);
    skullBox.position.set(0, 0.24, 0);
    skullBox.castShadow = true;

    // Glitch-fractured crown shards floating slightly off top of cranium
    this.crownShardL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), this.glitchMagentaMat);
    this.crownShardL.position.set(-0.34, 0.68, -0.06);
    this.crownShardR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.22), this.glitchCyanMat);
    this.crownShardR.position.set(0.3, 0.72, 0.04);

    // Wide piercing Enderman horizontal eyes (magenta glow + white pupil + cyan glitch echo)
    const makeEnderEye = (side) => {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.06), this.eyeOuterMat);
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.08), this.eyeCoreMat);
      const echo = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.05), this.eyeGlitchMat);
      echo.position.set(side * 0.06, 0.05, 0.01);
      g.add(outer, pupil, echo);
      g.position.set(side * 0.24, 0.16, 0.43);
      return g;
    };
    this.eyeL = makeEnderEye(-1);
    this.eyeR = makeEnderEye(1);
    // Fractured flickering 3rd Far Lands glitch-eye on forehead
    this.eyeGlitch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.07), this.eyeGlitchMat);
    this.eyeGlitch.position.set(0.06, 0.4, 0.43);

    this.upperSkull.add(skullBox, this.crownShardL, this.crownShardR, this.eyeL, this.eyeR, this.eyeGlitch);

    // Bright glowing mouth throat cavity revealed when jaw unhinges
    this.mouthGlow = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.36, 0.56), this.mouthMat);
    this.mouthGlow.position.set(0, 0.22, 0.14);
    this.mouthGlow.scale.y = 0.2;

    // Separate hinged lower jaw + jagged pixel fangs
    this.lowerJaw = new THREE.Group();
    this.lowerJaw.position.set(0, 0.18, 0.04);
    const jawBox = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 0.8), this.bodyMat);
    jawBox.position.set(0, -0.06, 0);
    jawBox.castShadow = true;
    const fangGeo = new THREE.BoxGeometry(0.08, 0.12, 0.08);
    for (const fx of [-0.26, -0.08, 0.1, 0.28]) {
      const fang = new THREE.Mesh(fangGeo, this.eyeCoreMat);
      fang.position.set(fx, 0.1, 0.35);
      this.lowerJaw.add(fang);
    }
    this.lowerJaw.add(jawBox);

    this.headPivot.add(this.upperSkull, this.mouthGlow, this.lowerJaw);

    // 4. FOUR Articulated Mutated Arms (2 massive outer clawed arms + 2 twitching inner rib arms)
    const buildOuterArm = (side) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.92, 1.56, 0.04);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.24, 0.28), this.bodyMat);
      upper.position.y = -0.62;
      upper.castShadow = true;
      const elbow = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.18, 0.34),
        side < 0 ? this.glitchMagentaMat : this.glitchCyanMat
      );
      elbow.position.y = -1.24;
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.22, 0.3), this.chitinMat);
      forearm.position.set(0, -1.84, 0.12);
      forearm.rotation.x = -0.2;
      forearm.castShadow = true;
      const cuff = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.14, 0.34),
        side < 0 ? this.glitchCyanMat : this.glitchMagentaMat
      );
      cuff.position.set(0, -2.32, 0.22);
      for (const cx of [-0.1, 0, 0.1]) {
        const claw = new THREE.Mesh(
          new THREE.BoxGeometry(0.065, 0.44, 0.08),
          cx === 0 ? this.glitchMagentaMat : this.chitinMat
        );
        claw.position.set(cx, -2.62, 0.28);
        claw.rotation.x = -0.3;
        arm.add(claw);
      }
      arm.add(upper, elbow, forearm, cuff);
      return arm;
    };

    const buildInnerArm = (side) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.62, 1.04, 0.1);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.78, 0.18), this.chitinMat);
      upper.position.y = -0.39;
      const joint = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.12, 0.22),
        side < 0 ? this.glitchCyanMat : this.glitchMagentaMat
      );
      joint.position.y = -0.78;
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.76, 0.16), this.bodyMat);
      forearm.position.set(0, -1.14, 0.16);
      forearm.rotation.x = -0.45;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.09), this.glitchCyanMat);
      tip.position.set(0, -1.52, 0.32);
      tip.rotation.x = -0.5;
      arm.add(upper, joint, forearm, tip);
      return arm;
    };

    this.armOuterL = buildOuterArm(-1);
    this.armOuterR = buildOuterArm(1);
    this.armInnerL = buildInnerArm(-1);
    this.armInnerR = buildInnerArm(1);
    // Also expose standard aliases
    this.armL = this.armOuterL;
    this.armR = this.armOuterR;
    this.bodyPivot.add(this.armOuterL, this.armOuterR, this.armInnerL, this.armInnerR);

    // 5. Three Orbiting Corrupted Far Lands Chunk Cubes
    this.orbitChunksGroup = new THREE.Group();
    this.orbitChunksGroup.position.set(0, 2.75, 0);
    this.orbitChunks = [];
    const chunkGeo = new THREE.BoxGeometry(0.56, 0.56, 0.56);
    for (let c = 0; c < 3; c++) {
      const chunk = new THREE.Mesh(chunkGeo, c % 2 === 0 ? this.chunkStoneMat : this.chunkBedrockMat);
      chunk.castShadow = true;
      this.orbitChunksGroup.add(chunk);
      this.orbitChunks.push(chunk);
    }
    this.root.add(this.orbitChunksGroup);

    // 6. Six Drifting Ender-Glitch Static Motes
    this.enderMotesGroup = new THREE.Group();
    this.enderMotes = [];
    const moteGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    for (let m = 0; m < 6; m++) {
      const mote = new THREE.Mesh(moteGeo, m % 2 === 0 ? this.glitchMagentaMat : this.glitchCyanMat);
      this.enderMotesGroup.add(mote);
      this.enderMotes.push(mote);
    }
    this.root.add(this.enderMotesGroup);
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
    blinkAlpha = 1,
    jawOpen = null,
    heldChunks = 3,
    glitchIntensity = null,
    stareCharge = 0,
    flinchTimer = 0,
    stridePhase = null
  } = {}) {
    const stare = stareCharge > 0 ? Math.max(0, Math.min(1, stareCharge)) : 0;
    const flinch = flinchTimer > 0 ? Math.max(0, Math.min(1, flinchTimer / 0.18)) : 0;
    const isBlink = actionKind === 'ender_blink';
    const isChunks = actionKind === 'ender_chunks';
    const isScream = actionKind === 'ender_scream';
    const phase = Math.max(0, Math.min(1, actionPhase || 0));
    const baseGlitch = glitchIntensity !== null
      ? Math.max(0, Math.min(1, glitchIntensity))
      : (isHurt || isScream ? 0.95 : (isAwakened ? 0.65 : 0.25));
    const glitch = Math.min(1, baseGlitch + stare * 0.4);
    const stareJawPulse = stare > 0 ? stare * (0.24 + 0.16 * Math.sin(animTimer * 32)) : 0;
    const baseJaw = jawOpen !== null
      ? Math.max(0, Math.min(1, jawOpen))
      : (isScream ? 1.0 : (isBlink ? 0.85 : (isAwakened ? 0.3 : 0.08)));
    const jaw = Math.max(0, Math.min(1, baseJaw + stareJawPulse));

    // Quantized Far Lands twitching cadence layered over smooth motion
    const snapT = Math.floor(animTimer * (isAwakened ? 18 : 11)) / (isAwakened ? 18 : 11);
    const stareTremble = stare > 0 ? Math.sin(animTimer * 58) * 0.06 * stare : 0;
    const jitterX = Math.sin(snapT * 73.1) * 0.06 * glitch + stareTremble;

    // Respect rig_feel3d setRigFlash while the hit flash is active
    if (!hitFlash && !this._flashOn) {
      if (isHurt) {
        this.bodyMat.emissive.setHex(0xe879f9);
        this.bodyMat.emissiveIntensity = 0.78;
      } else if (isFrozen) {
        this.bodyMat.emissive.setHex(0x38bdf8);
        this.bodyMat.emissiveIntensity = 0.45;
      } else if (isAwakened) {
        this.bodyMat.emissive.setHex(0x86198f);
        this.bodyMat.emissiveIntensity = 0.34 + Math.sin(animTimer * 12) * 0.14;
      } else {
        this.bodyMat.emissive.setHex(0x1e0b36);
        this.bodyMat.emissiveIntensity = 0.12;
      }
    }

    // Blink fade opacity
    const alpha = Math.max(0.15, Math.min(1, Number.isFinite(blinkAlpha) ? blinkAlpha : 1));
    this.bodyMat.opacity = alpha;
    this.chitinMat.opacity = alpha;
    this.glitchMagentaMat.opacity = Math.min(1, alpha * 0.96);
    this.glitchCyanMat.opacity = Math.min(1, alpha * 0.92);
    this.eyeOuterMat.opacity = Math.max(0.45, alpha);
    this.eyeCoreMat.opacity = Math.max(0.55, alpha);

    // Pulsing Void Glitch Core & flickering 3rd eye
    const corePulse = 0.9 + 0.22 * Math.sin(animTimer * (isAwakened || isScream || stare > 0.2 ? 16 : 7));
    this.voidCore.scale.set(corePulse, 0.95 + jaw * 0.2, corePulse);
    this.eyeGlitch.visible = Math.sin(animTimer * 29) > (isAwakened || stare > 0.25 ? -0.45 : 0.15);

    // Unhinging screaming jaw
    this.lowerJaw.position.y = 0.18 - jaw * 0.36;
    this.lowerJaw.rotation.x = jaw * 0.38;
    this.upperSkull.position.y = 0.42 + jaw * 0.14;
    this.mouthGlow.scale.y = Math.max(0.08, jaw * 1.35);
    this.mouthGlow.visible = jaw > 0.12;

    // Floating crown shards & rib jitter
    this.crownShardL.position.y = 0.68 + Math.sin(animTimer * 6.5) * 0.08;
    this.crownShardR.position.y = 0.72 + Math.cos(animTimer * 7.2) * 0.09;
    for (let i = 0; i < this.ribShards.length; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const spread = 0.34 + jaw * 0.09 + Math.sin(snapT * 21 + i) * 0.03 * glitch;
      this.ribShards[i].position.x = side * spread;
    }

    // Slender Enderman legs & hunched jitter torso
    const isMoving = pose === 'run' || pose === 'walk' || pose === 'zombie_walk' || isBlink;
    const gaitAngle = Number.isFinite(stridePhase) ? stridePhase : animTimer * 8.5;
    const stride = isMoving ? Math.sin(gaitAngle) * 0.56 : 0;
    this.legL.rotation.x = stride;
    this.legR.rotation.x = stride ? -stride : 0;
    const bob = isGrounded && isMoving ? Math.abs(Math.cos(gaitAngle)) * 0.1 : Math.sin(animTimer * 3.2) * 0.04;
    this.bodyPivot.position.set(jitterX, 1.86 + bob, 0);

    // 4-Arm Attack & Stalk Poses
    if (isBlink) {
      this.bodyPivot.rotation.x = 0.32;
      this.bodyPivot.rotation.z = jitterX * 1.4;
      const slash = -1.85 + phase * 2.9;
      this.armOuterL.rotation.x = slash;
      this.armOuterR.rotation.x = slash - 0.3;
      this.armOuterL.rotation.z = 0.34;
      this.armOuterR.rotation.z = -0.34;
      this.armInnerL.rotation.x = -1.2 + phase * 1.8;
      this.armInnerR.rotation.x = -1.0 + phase * 1.6;
      this.armInnerL.rotation.z = 0.45;
      this.armInnerR.rotation.z = -0.45;
      this.headPivot.rotation.z = Math.sin(snapT * 30) * 0.22;
    } else if (isChunks) {
      const lift = phase < 0.5 ? -2.35 * (phase / 0.5) : -2.35 + 3.25 * ((phase - 0.5) / 0.5);
      this.bodyPivot.rotation.x = phase < 0.5 ? -0.18 : 0.42;
      this.bodyPivot.rotation.z = 0;
      this.armOuterL.rotation.x = lift;
      this.armOuterR.rotation.x = lift;
      this.armOuterL.rotation.z = 0.26;
      this.armOuterR.rotation.z = -0.26;
      this.armInnerL.rotation.x = -1.45;
      this.armInnerR.rotation.x = -1.45;
      this.armInnerL.rotation.z = 0.62;
      this.armInnerR.rotation.z = -0.62;
      this.headPivot.rotation.z = Math.sin(snapT * 18) * 0.14;
    } else if (isScream) {
      this.bodyPivot.rotation.x = -0.26;
      this.bodyPivot.rotation.z = Math.sin(snapT * 38) * 0.08;
      this.armOuterL.rotation.x = -1.35 + Math.sin(animTimer * 24) * 0.18;
      this.armOuterR.rotation.x = -1.35 - Math.sin(animTimer * 24) * 0.18;
      this.armOuterL.rotation.z = 0.72;
      this.armOuterR.rotation.z = -0.72;
      this.armInnerL.rotation.x = -0.85;
      this.armInnerR.rotation.x = -0.85;
      this.armInnerL.rotation.z = 0.92;
      this.armInnerR.rotation.z = -0.92;
      this.headPivot.rotation.x = -0.24;
      this.headPivot.rotation.z = Math.sin(snapT * 42) * 0.2;
    } else {
      this.bodyPivot.rotation.x = 0.18;
      this.bodyPivot.rotation.z = Math.sin(animTimer * 3.1) * 0.06;
      this.armOuterL.rotation.x = -stride * 0.85 - 0.22;
      this.armOuterR.rotation.x = stride * 0.85 - 0.26;
      this.armOuterL.rotation.z = 0.14 + Math.sin(snapT * 9) * 0.05;
      this.armOuterR.rotation.z = -0.14 - Math.cos(snapT * 9) * 0.05;
      this.armInnerL.rotation.x = -0.68 + Math.sin(snapT * 14) * 0.18;
      this.armInnerR.rotation.x = -0.74 + Math.cos(snapT * 13) * 0.18;
      this.armInnerL.rotation.z = 0.36;
      this.armInnerR.rotation.z = -0.36;
      this.headPivot.rotation.x = 0.04;
      this.headPivot.rotation.z = Math.sin(snapT * 5.2) * 0.18 * (0.5 + glitch);
    }

    this.headPivot.rotation.y = stareTremble * 1.8;
    if (flinch > 0) {
      this.bodyPivot.rotation.x -= flinch * 0.44;
      this.headPivot.rotation.x -= flinch * 0.24;
      this.armOuterL.rotation.z += flinch * 0.22;
      this.armOuterR.rotation.z -= flinch * 0.22;
    }

    // Orbiting Far Lands Glitch Chunks (rise overhead during chunk_windup, hide when slammed)
    const count = Math.max(0, Math.min(3, heldChunks ?? 3));
    for (let c = 0; c < this.orbitChunks.length; c++) {
      const ch = this.orbitChunks[c];
      ch.visible = c < count && alpha > 0.25;
      if (!ch.visible) continue;
      const ang = animTimer * (isChunks ? 5.8 : 2.1) + (c * Math.PI * 2) / 3;
      const rad = isChunks ? 1.55 : 1.32;
      const cy = isChunks ? 1.55 + Math.sin(animTimer * 10 + c) * 0.16 : 0.25 + Math.sin(animTimer * 3.4 + c * 2) * 0.35;
      ch.position.set(Math.cos(ang) * rad, cy, Math.sin(ang) * rad * 0.72);
      ch.rotation.set(animTimer * 2.2 + c, animTimer * 1.7 + c * 0.8, 0);
    }

    // Drifting purple/cyan Ender static motes
    for (let m = 0; m < this.enderMotes.length; m++) {
      const mote = this.enderMotes[m];
      const u = (animTimer * (0.85 + (m % 3) * 0.28) + m / 6) % 1;
      const ang = animTimer * 1.4 + m * 1.05;
      const r = 0.85 + Math.sin(u * Math.PI) * 0.55;
      mote.position.set(Math.cos(ang) * r, 0.35 + u * 4.2, Math.sin(ang) * r);
      mote.scale.setScalar((1 - Math.abs(u - 0.5) * 1.6) * (0.85 + glitch * 0.45));
    }
  }
}

// ============================================================================
// 5d. BOWSY MARIO BOSS RIG + SPINNING AXE & BOUNCING FIREBALL MESHES
//     Mutated Mario-into-Bowser voxel hybrid (red M cap pierced by curved
//     Bowser horns, mottled green scaly patches, yellow-red eyes, mustache +
//     fangs, blue overalls w/ gold buttons, spiked wrist cuffs, green spiked
//     shell & tail). Transforms seamlessly into cheerful Normal Mario via
//     setCuredMode(true)! Feet flush at y = 0.
// ============================================================================
function makeMarioCapEmblemTexture() {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext?.('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#c81e1e';
  ctx.fillRect(0, 0, 32, 32);
  // Crisp white-silver Mario cap emblem circle
  ctx.fillStyle = '#e5e7eb';
  ctx.beginPath();
  ctx.arc(16, 16, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pixelated bold dark-red "M"
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(7, 9, 4, 15);
  ctx.fillRect(21, 9, 4, 15);
  ctx.fillRect(10, 11, 3, 5);
  ctx.fillRect(19, 11, 3, 5);
  ctx.fillRect(13, 14, 6, 5);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Builds a chunky double-bladed voxel battle-axe for Bowsy Mario's axe throw. */
export function createBowsyAxeMesh3D() {
  const g = new THREE.Group();
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x5c3415, roughness: 0.75 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.35, metalness: 0.65, roughness: 0.25 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x334155, emissiveIntensity: 0.22, metalness: 0.72, roughness: 0.22 });
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.38, 0.16), handleMat);
  const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.24), goldMat);
  pommel.position.y = -0.68;
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.26), goldMat);
  collar.position.y = 0.42;

  const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.12), steelMat);
  bladeCore.position.y = 0.44;
  const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.78, 0.1), steelMat);
  tipL.position.set(-0.48, 0.44, 0);
  const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.78, 0.1), steelMat);
  tipR.position.set(0.48, 0.44, 0);
  const glintL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 0.12), edgeMat);
  glintL.position.set(-0.58, 0.44, 0);
  const glintR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 0.12), edgeMat);
  glintR.position.set(0.58, 0.44, 0);

  g.add(shaft, pommel, collar, bladeCore, tipL, tipR, glintL, glintR);
  return g;
}

/** Builds a blazing voxel fireball orb for Bowsy Mario's bouncing fireballs. */
export function createBowsyFireballMesh3D() {
  const g = new THREE.Group();
  const outerMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88 });
  const midMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const outer = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.58), outerMat);
  const mid = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), midMat);
  mid.rotation.set(0.6, 0.7, 0.4);
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), coreMat);
  const emberA = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), emberMat);
  emberA.position.set(0.32, 0.14, 0.08);
  const emberB = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), midMat);
  emberB.position.set(-0.3, -0.12, -0.06);

  g.add(outer, mid, core, emberA, emberB);
  return g;
}

export class BowsyMarioRig3D {
  constructor() {
    this.root = new THREE.Group();
    this.isCured = false;

    // Materials (all unique non-shared so setRigFlash & disposeHierarchy stay clean)
    this.redCapMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.58, metalness: 0.05 });
    this.redShirtMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.62 });
    this.blueOverallMat = new THREE.MeshStandardMaterial({ color: 0x254f8c, roughness: 0.68 });
    this.goldBtnMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.25, metalness: 0.55, roughness: 0.25 });
    this.bootMat = new THREE.MeshStandardMaterial({ color: 0x4a2810, roughness: 0.78 });
    this.skinMat = new THREE.MeshStandardMaterial({ color: 0xf0b37e, roughness: 0.68 });
    this.handMat = new THREE.MeshStandardMaterial({ color: 0xd9b977, roughness: 0.65 });
    this.hairMat = new THREE.MeshStandardMaterial({ color: 0x3b1d0c, roughness: 0.78 });
    this.scaleDarkMat = new THREE.MeshStandardMaterial({ color: 0x4d7c22, roughness: 0.62 });
    this.scaleBrightMat = new THREE.MeshStandardMaterial({ color: 0x76ad35, roughness: 0.58 });
    this.shellGreenMat = new THREE.MeshStandardMaterial({ color: 0x3f7d20, roughness: 0.52 });
    this.shellRimMat = new THREE.MeshStandardMaterial({ color: 0xede6d1, roughness: 0.55 });
    this.tailBellyMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 });
    this.hornMat = new THREE.MeshStandardMaterial({ color: 0xf3e5ab, roughness: 0.45 });
    this.hornBaseMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.62 });
    this.cuffMat = new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.42, metalness: 0.35 });
    this.studMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.2 });
    this.eyeYellowMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    this.eyeRedMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
    this.eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.eyeBlueMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
    this.mouthDarkMat = new THREE.MeshBasicMaterial({ color: 0x1f0707 });
    this.fireGlowMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 });
    this.starMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

    const emblemTex = makeMarioCapEmblemTexture();
    this.emblemMat = emblemTex
      ? new THREE.MeshBasicMaterial({ map: emblemTex })
      : new THREE.MeshBasicMaterial({ color: 0xe5e7eb });

    // 1. Sturdy Blue Overall Legs & Dark-Brown Mario Boots (flush at y = 0)
    const buildLeg = (side) => {
      const g = new THREE.Group();
      g.position.set(side * 0.34, 1.24, 0);
      const pant = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.86, 0.52), this.blueOverallMat);
      pant.position.y = -0.43;
      pant.castShadow = true;
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.38, 0.68), this.bootMat);
      boot.position.set(0, -1.05, 0.08);
      boot.castShadow = true;
      g.add(pant, boot);
      return g;
    };
    this.legL = buildLeg(-1);
    this.legR = buildLeg(1);
    this.root.add(this.legL, this.legR);

    // 2. Torso (Red Mario Shirt + Blue Overalls w/ Gold Buttons + Bowser Shell + Tail)
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.set(0, 1.24, 0);
    this.root.add(this.bodyPivot);

    const shirt = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.24, 0.72), this.redShirtMat);
    shirt.position.set(0, 0.66, 0);
    shirt.castShadow = true;

    const overallPelvis = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.34, 0.74), this.blueOverallMat);
    overallPelvis.position.set(0, 0.17, 0);
    const overallBib = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.74, 0.78), this.blueOverallMat);
    overallBib.position.set(0, 0.56, 0.02);
    overallBib.castShadow = true;

    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.77), this.blueOverallMat);
    strapL.position.set(-0.34, 1.0, 0.01);
    const strapR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.77), this.blueOverallMat);
    strapR.position.set(0.34, 1.0, 0.01);

    const btnL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.08), this.goldBtnMat);
    btnL.position.set(-0.34, 0.82, 0.4);
    const btnR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.08), this.goldBtnMat);
    btnR.position.set(0.34, 0.82, 0.4);

    this.bodyPivot.add(shirt, overallPelvis, overallBib, strapL, strapR, btnL, btnR);

    // 2a. Massive Green Spiked Bowser Shell with Thick White Rim
    this.shellGroup = new THREE.Group();
    this.shellGroup.position.set(0, 0.72, -0.44);
    const shellRim = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.48, 0.28), this.shellRimMat);
    shellRim.castShadow = true;
    const shellDome = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.28, 0.48), this.shellGreenMat);
    shellDome.position.z = -0.26;
    shellDome.castShadow = true;
    const shellCap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.94, 0.24), this.scaleBrightMat);
    shellCap.position.z = -0.54;
    this.shellGroup.add(shellRim, shellDome, shellCap);

    // 5 stepped ivory voxel shell spikes (center column + 2 side spikes)
    const spikeCoords = [
      [0, 0.52, -0.56, -0.52, 0],
      [0, 0.02, -0.68, -0.08, 0],
      [0, -0.46, -0.56, 0.36, 0],
      [-0.42, 0.18, -0.52, -0.15, 0.48],
      [0.42, 0.18, -0.52, -0.15, -0.48]
    ];
    for (let i = 0; i < spikeCoords.length; i++) {
      const [sx, sy, sz, rx, ry] = spikeCoords[i];
      const sg = new THREE.Group();
      sg.position.set(sx, sy, sz);
      sg.rotation.set(rx, ry, 0);
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.12), this.hornBaseMat);
      const spBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.24), this.hornMat);
      spBase.position.z = -0.14;
      const spTip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.18), this.hornMat);
      spTip.position.z = -0.32;
      sg.add(collar, spBase, spTip);
      this.shellGroup.add(sg);
    }
    this.bodyPivot.add(this.shellGroup);

    // 2b. Spiked Green & Yellow Bowser Tail
    this.tailGroup = new THREE.Group();
    this.tailGroup.position.set(0, 0.22, -0.38);
    const tSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.54), this.shellGreenMat);
    tSeg1.position.set(0, -0.12, -0.26);
    tSeg1.rotation.x = 0.25;
    const tBelly1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.52), this.tailBellyMat);
    tBelly1.position.set(0, -0.26, -0.26);
    tBelly1.rotation.x = 0.25;
    const tSeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.48), this.scaleBrightMat);
    tSeg2.position.set(0, -0.22, -0.68);
    tSeg2.rotation.x = -0.15;
    const tSp1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.11), this.hornMat);
    tSp1.position.set(0, 0.08, -0.32);
    const tSp2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.09), this.hornMat);
    tSp2.position.set(0, -0.02, -0.68);
    this.tailGroup.add(tSeg1, tBelly1, tSeg2, tSp1, tSp2);
    this.bodyPivot.add(this.tailGroup);

    // 3. Bulky Arms (Torn Red Sleeves + Green Scaly Forearms + Spiked Cuffs + Clawed Hands)
    this.armScaleGroups = [];
    this.cuffGroups = [];
    this.clawGroups = [];
    const buildArm = (side) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.86, 1.14, 0.02);

      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.48), this.redShirtMat);
      sleeve.position.y = -0.18;
      sleeve.castShadow = true;
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.44), this.skinMat);
      forearm.position.y = -0.64;
      forearm.castShadow = true;

      // 3D mottled green Bowser scale patches wrapping forearm
      const scales = new THREE.Group();
      const patchSpecs = [
        [side * 0.21, -0.46, 0.08, 0.06, 0.2, 0.2],
        [side * 0.21, -0.7, -0.08, 0.06, 0.22, 0.2],
        [0, -0.56, 0.21, 0.22, 0.24, 0.06],
        [side * 0.1, -0.78, 0.21, 0.18, 0.18, 0.06],
        [-side * 0.06, -0.6, -0.21, 0.24, 0.28, 0.06],
        [side * 0.14, -0.42, -0.14, 0.18, 0.14, 0.18]
      ];
      for (let i = 0; i < patchSpecs.length; i++) {
        const [px, py, pz, pw, ph, pd] = patchSpecs[i];
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(pw, ph, pd),
          i % 2 === 0 ? this.scaleDarkMat : this.scaleBrightMat
        );
        m.position.set(px, py, pz);
        scales.add(m);
      }
      this.armScaleGroups.push(scales);

      // Black spiked Bowser wrist cuff with white voxel studs
      const cuff = new THREE.Group();
      cuff.position.y = -0.9;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, 0.54), this.cuffMat);
      cuff.add(band);
      const studPos = [
        [-0.16, 0, 0.28], [0.16, 0, 0.28],
        [-0.16, 0, -0.28], [0.16, 0, -0.28],
        [0.28, 0, -0.14], [0.28, 0, 0.14],
        [-0.28, 0, -0.14], [-0.28, 0, 0.14]
      ];
      const studGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
      for (let s = 0; s < studPos.length; s++) {
        const st = new THREE.Mesh(studGeo, this.studMat);
        st.position.set(studPos[s][0], studPos[s][1], studPos[s][2]);
        cuff.add(st);
      }
      this.cuffGroups.push(cuff);

      // Blocky fist (tan-green mutated hand -> clean white Mario glove when cured!)
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.46), this.handMat);
      hand.position.y = -1.14;
      hand.castShadow = true;

      // Sharp voxel Bowser claws under fingers
      const claws = new THREE.Group();
      const clawGeo = new THREE.BoxGeometry(0.08, 0.18, 0.09);
      for (const cx of [-0.14, 0, 0.14]) {
        const cl = new THREE.Mesh(clawGeo, this.hornMat);
        cl.position.set(cx, -1.36, 0.14);
        cl.rotation.x = -0.35;
        claws.add(cl);
      }
      this.clawGroups.push(claws);

      arm.add(sleeve, forearm, scales, cuff, hand, claws);
      return arm;
    };
    this.armL = buildArm(-1);
    this.armR = buildArm(1);

    // Held spinning battle-axe (shown during axe_windup / axe_attack)
    this.handAxe = createBowsyAxeMesh3D();
    this.handAxe.position.set(0.08, -1.25, 0.48);
    this.handAxe.rotation.x = Math.PI * 0.42;
    this.handAxe.visible = false;
    this.armR.add(this.handAxe);

    this.bodyPivot.add(this.armL, this.armR);

    // 4. Voxel Head (Mario Face + Green Scaly Patches + Mustache + Fangs + Red M Cap + Horns)
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 1.32, 0.04);
    this.bodyPivot.add(this.headPivot);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.98, 1.02), this.skinMat);
    skull.position.set(0, 0.49, 0);
    skull.castShadow = true;

    // Brown Mario hair (back of head + classic sideburns)
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.62, 0.34), this.hairMat);
    hairBack.position.set(0, 0.56, -0.36);
    const burnL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.24), this.hairMat);
    burnL.position.set(-0.51, 0.56, 0.14);
    const burnR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.24), this.hairMat);
    burnR.position.set(0.51, 0.56, 0.14);

    // Mottled green Bowser scale patches on forehead, cheeks & chin (matching concept art)
    this.faceScales = new THREE.Group();
    const facePatchSpecs = [
      // Forehead patch between cap & brows
      [-0.18, 0.82, 0.515, 0.22, 0.14, 0.04],
      [0.06, 0.84, 0.515, 0.26, 0.14, 0.04],
      [0.24, 0.78, 0.515, 0.14, 0.12, 0.04],
      // Left cheek green spread
      [-0.4, 0.44, 0.515, 0.2, 0.28, 0.04],
      [-0.32, 0.22, 0.515, 0.24, 0.18, 0.04],
      [-0.535, 0.34, 0.24, 0.04, 0.28, 0.28],
      // Right cheek green spread
      [0.42, 0.36, 0.515, 0.18, 0.24, 0.04],
      [0.34, 0.18, 0.515, 0.2, 0.14, 0.04],
      [0.535, 0.3, 0.22, 0.04, 0.24, 0.24],
      // Chin tint
      [0, 0.08, 0.515, 0.34, 0.12, 0.04]
    ];
    for (let i = 0; i < facePatchSpecs.length; i++) {
      const [px, py, pz, pw, ph, pd] = facePatchSpecs[i];
      const patch = new THREE.Mesh(
        new THREE.BoxGeometry(pw, ph, pd),
        i % 2 === 0 ? this.scaleDarkMat : this.scaleBrightMat
      );
      patch.position.set(px, py, pz);
      this.faceScales.add(patch);
    }

    // Protruding blocky peach Mario nose
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.24), this.skinMat);
    nose.position.set(0, 0.42, 0.6);

    // Classic thick dark-brown stepped Mario mustache
    const stacheCenter = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.12), this.hairMat);
    stacheCenter.position.set(0, 0.28, 0.55);
    const stacheL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.12), this.hairMat);
    stacheL.position.set(-0.34, 0.34, 0.54);
    const stacheR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.12), this.hairMat);
    stacheR.position.set(0.34, 0.34, 0.54);

    // Fierce Bowsy Eyes (yellow glowing sclera + red pupils + angry furrowed brows)
    this.bowsyEyesGroup = new THREE.Group();
    const eyeScleraL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.05), this.eyeYellowMat);
    eyeScleraL.position.set(-0.24, 0.58, 0.51);
    const eyeIrisL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.07), this.eyeRedMat);
    eyeIrisL.position.set(-0.22, 0.58, 0.515);
    const eyeScleraR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.05), this.eyeYellowMat);
    eyeScleraR.position.set(0.24, 0.58, 0.51);
    const eyeIrisR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.07), this.eyeRedMat);
    eyeIrisR.position.set(0.22, 0.58, 0.515);
    const browL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.12), this.hairMat);
    browL.position.set(-0.24, 0.72, 0.54);
    browL.rotation.z = -0.38;
    const browR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.12), this.hairMat);
    browR.position.set(0.24, 0.72, 0.54);
    browR.rotation.z = 0.38;
    this.bowsyEyesGroup.add(eyeScleraL, eyeIrisL, eyeScleraR, eyeIrisR, browL, browR);

    // Friendly Normal Mario Eyes (shown after defeat cure!)
    this.marioEyesGroup = new THREE.Group();
    this.marioEyesGroup.visible = false;
    const mWhiteL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.05), this.eyeWhiteMat);
    mWhiteL.position.set(-0.23, 0.58, 0.51);
    const mBlueL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 0.07), this.eyeBlueMat);
    mBlueL.position.set(-0.22, 0.58, 0.515);
    const mWhiteR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.05), this.eyeWhiteMat);
    mWhiteR.position.set(0.23, 0.58, 0.51);
    const mBlueR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 0.07), this.eyeBlueMat);
    mBlueR.position.set(0.22, 0.58, 0.515);
    const mBrowL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), this.hairMat);
    mBrowL.position.set(-0.24, 0.74, 0.53);
    const mBrowR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), this.hairMat);
    mBrowR.position.set(0.24, 0.74, 0.53);
    this.marioEyesGroup.add(mWhiteL, mBlueL, mWhiteR, mBlueR, mBrowL, mBrowR);

    // Growling Fanged Mouth + Fireball Ember Core (Bowsy mode)
    this.mouthCavity = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), this.mouthDarkMat);
    this.mouthCavity.position.set(0, 0.17, 0.5);
    this.fangGroup = new THREE.Group();
    const fangL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.07), this.eyeWhiteMat);
    fangL.position.set(-0.12, 0.18, 0.53);
    const fangR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.07), this.eyeWhiteMat);
    fangR.position.set(0.12, 0.18, 0.53);
    this.fangGroup.add(fangL, fangR);

    this.mouthFire = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.24), this.fireGlowMat);
    this.mouthFire.position.set(0, 0.16, 0.58);
    this.mouthFire.visible = false;

    // Cheerful Normal Mario Smile (Cured mode!)
    this.marioSmile = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.07), this.eyeWhiteMat);
    this.marioSmile.position.set(0, 0.17, 0.52);
    this.marioSmile.visible = false;

    // Red Mario Cap with Front Brim + Crisp Pixel "M" Emblem
    const capCrown = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.44, 1.14), this.redCapMat);
    capCrown.position.set(0, 1.06, 0.02);
    capCrown.castShadow = true;
    const capTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 1.04), this.redCapMat);
    capTop.position.set(0, 1.32, 0.0);
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.14, 0.42), this.redCapMat);
    capBrim.position.set(0, 0.9, 0.68);
    capBrim.castShadow = true;
    const emblemPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), this.emblemMat);
    emblemPlane.position.set(0, 1.12, 0.6);

    // Dual Curved Ivory Bowser Horns Piercing the Sides of Mario's Cap!
    const buildHorn = (side) => {
      const hg = new THREE.Group();
      hg.position.set(side * 0.58, 1.12, 0.04);
      const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.22), this.hornBaseMat);
      const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.2), this.hornMat);
      seg1.position.set(side * 0.14, 0.08, 0);
      const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.18), this.hornMat);
      seg2.position.set(side * 0.26, 0.26, 0);
      const seg3 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.14), this.hornMat);
      seg3.position.set(side * 0.24, 0.48, 0);
      hg.add(tuft, seg1, seg2, seg3);
      return hg;
    };
    this.hornL = buildHorn(-1);
    this.hornR = buildHorn(1);

    this.headPivot.add(
      skull, hairBack, burnL, burnR, this.faceScales,
      nose, stacheCenter, stacheL, stacheR,
      this.bowsyEyesGroup, this.marioEyesGroup,
      this.mouthCavity, this.fangGroup, this.mouthFire, this.marioSmile,
      capCrown, capTop, capBrim, emblemPlane,
      this.hornL, this.hornR
    );

    // 5. Golden Purification Sparkle Stars (visible in cured Normal Mario mode!)
    this.starGroup = new THREE.Group();
    this.starGroup.visible = false;
    this.stars = [];
    const starGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    for (let s = 0; s < 6; s++) {
      const st = new THREE.Mesh(starGeo, this.starMat);
      this.starGroup.add(st);
      this.stars.push(st);
    }
    this.root.add(this.starGroup);

    // Hulking boss scale in mutated Bowsy Mario form
    this.root.scale.setScalar(1.18);
  }

  /** Toggles cleanly between mutated Bowsy Mario and purified cheerful Normal Mario! */
  setCuredMode(cured) {
    const on = Boolean(cured);
    this.isCured = on;
    this.shellGroup.visible = !on;
    this.tailGroup.visible = !on;
    this.faceScales.visible = !on;
    this.hornL.visible = !on;
    this.hornR.visible = !on;
    this.bowsyEyesGroup.visible = !on;
    this.marioEyesGroup.visible = on;
    this.fangGroup.visible = !on;
    this.mouthCavity.visible = !on;
    this.marioSmile.visible = on;
    this.starGroup.visible = on;
    if (on) {
      this.handAxe.visible = false;
      this.mouthFire.visible = false;
      this.handMat.color.setHex(0xf8fafc); // Crisp white Mario gloves!
      this.skinMat.color.setHex(0xf7c59f); // Healthy warm peach skin!
    } else {
      this.handMat.color.setHex(0xd9b977);
      this.skinMat.color.setHex(0xf0b37e);
    }
    for (let i = 0; i < this.armScaleGroups.length; i++) this.armScaleGroups[i].visible = !on;
    for (let i = 0; i < this.cuffGroups.length; i++) this.cuffGroups[i].visible = !on;
    for (let i = 0; i < this.clawGroups.length; i++) this.clawGroups[i].visible = !on;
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
    holdingAxe = false,
    mouthFireCharge = 0,
    stridePhase = null,
    flinchTimer = 0,
    isCured = false,
    transformProgress = 1
  } = {}) {
    if (isCured !== this.isCured) this.setCuredMode(isCured);

    // Purified Normal Mario happy celebration animation ("I am a Mario again!")
    if (this.isCured) {
      const p = Math.max(0, Math.min(1, transformProgress ?? 1));
      const scale = 1.18 - p * 0.34;
      this.root.scale.setScalar(scale);
      this.bodyPivot.position.y = 1.24;
      this.bodyPivot.rotation.set(0, 0, Math.sin(animTimer * 4.5) * 0.05);
      this.headPivot.rotation.set(-0.08, Math.sin(animTimer * 3.5) * 0.12, Math.sin(animTimer * 6) * 0.07);
      // Right hand raised high waving happily! Left hand on hip/cheering
      this.armR.rotation.set(-2.55, 0, -0.45 + Math.sin(animTimer * 10) * 0.42);
      this.armL.rotation.set(-0.35, 0, 0.38);
      this.legL.rotation.x = Math.sin(animTimer * 7) * 0.18;
      this.legR.rotation.x = -Math.sin(animTimer * 7) * 0.18;
      // Golden flash right during the first 0.55s curse-break morph
      const glow = p < 1 ? (1 - p) * 0.9 : 0;
      this.redShirtMat.emissive.setHex(glow > 0.02 ? 0xfde047 : 0x000000);
      this.redShirtMat.emissiveIntensity = glow;
      this.redCapMat.emissive.setHex(glow > 0.02 ? 0xfde047 : 0x000000);
      this.redCapMat.emissiveIntensity = glow;
      for (let s = 0; s < this.stars.length; s++) {
        const ang = animTimer * 2.8 + (s * Math.PI * 2) / 6;
        const rad = 1.05 + (1 - p) * 0.8;
        this.stars[s].position.set(
          Math.cos(ang) * rad,
          0.9 + ((animTimer * 0.9 + s / 6) % 1) * 2.6,
          Math.sin(ang) * rad
        );
        this.stars[s].rotation.set(animTimer * 4, animTimer * 3, 0);
      }
      return;
    }

    const phase = Math.max(0, Math.min(1, actionPhase || 0));
    const isStomp = actionKind === 'bowsy_stomp';
    const isAxe = actionKind === 'bowsy_axe';
    const isFire = actionKind === 'bowsy_fire';
    const isRoar = actionKind === 'bowsy_roar';

    // Respect rig_feel3d setRigFlash while the hit flash is active
    if (!hitFlash && !this._flashOn) {
      if (isHurt) {
        this.shellGreenMat.emissive.setHex(0xf97316);
        this.shellGreenMat.emissiveIntensity = 0.7;
        this.redShirtMat.emissive.setHex(0xfacc15);
        this.redShirtMat.emissiveIntensity = 0.45;
      } else if (isFrozen) {
        this.shellGreenMat.emissive.setHex(0x38bdf8);
        this.shellGreenMat.emissiveIntensity = 0.45;
        this.redShirtMat.emissive.setHex(0x38bdf8);
        this.redShirtMat.emissiveIntensity = 0.35;
      } else if (isAwakened) {
        const pulse = 0.25 + Math.sin(animTimer * 11) * 0.12;
        this.shellGreenMat.emissive.setHex(0xb91c1c);
        this.shellGreenMat.emissiveIntensity = pulse;
        this.redShirtMat.emissive.setHex(0xdc2626);
        this.redShirtMat.emissiveIntensity = pulse;
      } else {
        this.shellGreenMat.emissive.setHex(0x000000);
        this.shellGreenMat.emissiveIntensity = 0;
        this.redShirtMat.emissive.setHex(0x000000);
        this.redShirtMat.emissiveIntensity = 0;
      }
    }

    // Growling jaw scale & fiery mouth ember
    const jaw = Math.max(0.08, Math.min(1, jawOpen || 0.14));
    this.mouthCavity.scale.y = 0.65 + jaw * 1.35;
    this.mouthFire.visible = Boolean(mouthFireCharge > 0.08);
    if (this.mouthFire.visible) {
      const fs = 0.55 + Math.min(1, mouthFireCharge) * 0.95 + Math.sin(animTimer * 28) * 0.12;
      this.mouthFire.scale.setScalar(fs);
    }

    // Held axe visibility & windup spin glint
    this.handAxe.visible = Boolean(holdingAxe);

    // Tail wag
    this.tailGroup.rotation.y = Math.sin(animTimer * (isAwakened ? 7.5 : 4.2)) * 0.28;

    // Legs & heavy stomp swagger
    const sp = Number.isFinite(stridePhase) ? stridePhase : animTimer * 7.5;
    const isMoving = isGrounded && (pose === 'walk' || pose === 'run' || pose === 'zombie_walk');
    const stride = isMoving ? Math.sin(sp) * 0.58 : 0;
    const crouchDrop = Math.max(0, Math.min(1, coilCharge || 0)) * 0.32;
    const flinchLean = flinchTimer > 0 ? -0.18 : 0;

    this.root.scale.set(
      1.18 * (1 + crouchDrop * 0.35),
      1.18 * (1 - crouchDrop * 0.32),
      1.18 * (1 + crouchDrop * 0.2)
    );

    if (!isGrounded) {
      // Mid-air Mario/Bowser jump-stomp silhouette!
      this.legL.rotation.x = -0.68;
      this.legR.rotation.x = 0.45;
      this.bodyPivot.position.y = 1.24;
      this.bodyPivot.rotation.set(0.28, 0, 0);
      this.armL.rotation.set(-2.25, 0, 0.45);
      this.armR.rotation.set(-2.25, 0, -0.45);
      this.headPivot.rotation.set(0.18, 0, 0);
    } else if (isStomp) {
      this.legL.rotation.x = 0;
      this.legR.rotation.x = 0;
      this.bodyPivot.position.y = 1.24 - crouchDrop * 0.45;
      this.bodyPivot.rotation.set(0.32, 0, 0);
      this.armL.rotation.set(-0.6, 0, 0.55);
      this.armR.rotation.set(-0.6, 0, -0.55);
      this.headPivot.rotation.set(-0.15, 0, 0);
    } else if (isAxe) {
      this.legL.rotation.x = -0.2;
      this.legR.rotation.x = 0.2;
      this.bodyPivot.position.y = 1.24;
      const swing = holdingAxe ? -2.35 : (-2.35 + phase * 3.1);
      this.bodyPivot.rotation.set(0.08, holdingAxe ? -0.35 : 0.25, 0);
      this.armR.rotation.set(swing, 0, -0.25);
      this.armL.rotation.set(-0.45, 0, 0.35);
      this.headPivot.rotation.set(0, 0, 0);
    } else if (isFire || isRoar) {
      this.legL.rotation.x = -0.15;
      this.legR.rotation.x = 0.15;
      this.bodyPivot.position.y = 1.24;
      this.bodyPivot.rotation.set(isRoar ? -0.22 : 0.14, 0, 0);
      this.armL.rotation.set(-1.15, 0, 0.65);
      this.armR.rotation.set(-1.15, 0, -0.65);
      this.headPivot.rotation.set(isRoar ? -0.25 : 0.08, 0, Math.sin(animTimer * 18) * 0.06);
    } else {
      this.legL.rotation.x = stride;
      this.legR.rotation.x = -stride;
      const bob = isMoving ? Math.abs(Math.cos(sp)) * 0.1 : Math.sin(animTimer * 3.5) * 0.03;
      this.bodyPivot.position.y = 1.24 + bob;
      this.bodyPivot.rotation.set(0.14 + flinchLean, 0, isMoving ? Math.sin(sp) * 0.06 : 0);
      this.armL.rotation.set(-stride * 0.7 - 0.24, 0, 0.24);
      this.armR.rotation.set(stride * 0.7 - 0.24, 0, -0.24);
      this.headPivot.rotation.set(0.02, 0, Math.sin(animTimer * 2.8) * 0.04);
    }
  }
}



