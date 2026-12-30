// ============================================================================
// What each character wears in 3D: the same gear as 2d/characters2d.js, built
// from small meshes on the rig's head, chest and hands.
//
// dressRig() puts it on. The rig then calls gear.pose() to let a hand talk
// along or play the character's habit, and gear.move() to swing cloth, flames
// and the mouth.
// ============================================================================
import * as THREE from '../lib/three.module.min.js';
import { habitAt, isDrawingFinished, isSpeaking, mouthOf } from './character_acts.js?v=1.9';

const HEAD = 0.34;
const TAU = Math.PI * 2;
const STREAMING = /run|dash|roll|jump|glide|attack|dive|slide/;
const lerp = (a, b, k) => a + (b - a) * k;

const paint = (color, glow = 0.25) => new THREE.MeshStandardMaterial({
  color, roughness: 0.5, metalness: 0.05, emissive: new THREE.Color(color).multiplyScalar(glow)
});
const light = (color) => new THREE.MeshBasicMaterial({ color });
const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
};
const box = (w, h, d, material, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z);
const tube = (r0, r1, h, material, x, y, z, sides = 12) => mesh(new THREE.CylinderGeometry(r0, r1, h, sides), material, x, y, z);
const ball = (r, material, x, y, z) => mesh(new THREE.SphereGeometry(r, 12, 10), material, x, y, z);
/** A flat ring around the head or the neck. */
const hoop = (r, thick, material, y = 0, z = 0) => {
  const m = mesh(new THREE.TorusGeometry(r, thick, 8, 24), material, 0, y, z);
  m.rotation.x = Math.PI / 2;
  return m;
};
/** A strip of cloth that hangs from `pivot` and swings around it. */
const strip = (w, length, material, x, y, z) => {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  pivot.add(box(w, length, 0.035, material, 0, -length / 2, 0));
  return pivot;
};

// Each outfit adds its meshes and may return how they move:
// ({ t, wind, open, act, k }) => void.
const OUTFITS = {
  orange(rig) {
    const gold = isDrawingFinished();
    const wood = paint(gold ? 0xffd700 : 0xffc24a, gold ? 0.6 : 0.25);
    const pencil = new THREE.Group();
    pencil.add(tube(0.055, 0.055, 0.46, wood, 0, 0, 0, 6), tube(0, 0.055, 0.12, paint(0x3a2c1e, 0.1), 0, 0.29, 0, 6), tube(0.055, 0.055, 0.08, paint(0xff9fb0), 0, -0.27, 0, 6));
    pencil.position.set(0, 0.3, -0.24);
    pencil.rotation.x = Math.PI / 2 - 0.42;
    rig.headGroup.add(pencil);
  },
  red(rig) {
    const cloth = paint(0xffffff, 0.35);
    const band = hoop(HEAD + 0.015, 0.05, cloth, 0.1);
    band.rotation.x += 0.12;
    const tails = [strip(0.08, 0.5, cloth, 0.04, 0.12, -HEAD - 0.02), strip(0.08, 0.38, cloth, -0.04, 0.1, -HEAD - 0.02)];
    rig.headGroup.add(band, ...tails);
    rig.handL.add(ball(0.095, cloth));
    rig.handR.add(ball(0.095, cloth));
    return ({ t, wind }) => tails.forEach((tail, i) => {
      tail.rotation.x = 0.25 + wind * 1.2 + Math.sin(t * (6 + wind * 10) + i * 1.7) * (0.08 + wind * 0.16);
    });
  },
  blue(rig) {
    const felt = paint(0x2a3f9e, 0.35);
    const hat = new THREE.Group();
    const tip = tube(0, 0.15, 0.34, felt, 0, 0.5, -0.07);
    tip.rotation.x = -0.45;
    hat.add(tube(0.5, 0.5, 0.045, felt, 0, 0, 0, 20), tube(0.15, 0.3, 0.38, felt, 0, 0.2, 0), tip, tube(0.27, 0.31, 0.08, paint(0x7df0d0, 0.5), 0, 0.06, 0));
    hat.position.y = 0.22;
    hat.rotation.x = -0.08;
    const strap = box(0.05, 0.6, 0.05, paint(0x6b4526, 0.2), 0, 0, 0.01);
    strap.rotation.x = 0.2;
    const flask = new THREE.Group();
    flask.add(ball(0.11, new THREE.MeshStandardMaterial({ color: 0xff5fc4, emissive: 0xb01f7d, roughness: 0.1 }), 0, 0, 0), tube(0.035, 0.05, 0.12, paint(0xd9f6ff, 0.5), 0, 0.13, 0));
    rig.headGroup.add(hat);
    rig.chest.add(strap, flask);
    return ({ t, wind, act, k }) => {
      const sipping = act === 'sip' && k > 0.35;
      if (flask.parent !== (sipping ? rig.handR : rig.chest)) (sipping ? rig.handR : rig.chest).add(flask);
      if (sipping) flask.position.set(0, 0.06, 0);
      else flask.position.set(0, -0.36, -0.13);
      tip.rotation.x = -0.45 - wind * 0.3 + Math.sin(t * 2) * 0.05;
    };
  },
  yellow(rig) {
    const leather = paint(0x5a3a1a, 0.25);
    const goggles = new THREE.Group();
    goggles.add(hoop(HEAD + 0.01, 0.032, leather));
    for (const x of [-0.13, 0.13]) {
      const rim = tube(0.12, 0.12, 0.12, paint(0x2b2f45, 0.2), x, 0, 0.33);
      const glass = tube(0.09, 0.09, 0.13, paint(0x7fe6ff, 0.7), x, 0, 0.34);
      rim.rotation.x = glass.rotation.x = Math.PI / 2;
      goggles.add(rim, glass);
    }
    rig.headGroup.add(goggles);
    const lamp = ball(0.06, light(0xff4438), 0, -0.38, 0.09);
    const wrench = box(0.05, 0.28, 0.07, paint(0xb9c2d3, 0.2), 0, -0.46, -0.12);
    wrench.rotation.x = 0.3;
    rig.chest.add(hoop(0.085, 0.045, leather, -0.36), lamp, wrench);
    return ({ t, act, k }) => {
      goggles.position.y = 0.16 - (act === 'goggles' ? k * 0.14 : 0);
      goggles.rotation.x = -0.35 * (goggles.position.y / 0.16);
      lamp.material.color.setHex(Math.sin(t * 5) > 0 ? 0xff4438 : 0x7d1a1a);
    };
  },
  green(rig) {
    const dark = paint(0x2b2f45, 0.35);
    const bow = mesh(new THREE.TorusGeometry(HEAD + 0.05, 0.035, 8, 24, Math.PI), dark);
    const led = light(0x9dffbf);
    const bars = [];
    for (const side of [-1, 1]) {
      const cup = tube(0.15, 0.17, 0.1, dark, side * (HEAD + 0.01), 0, 0);
      cup.rotation.z = Math.PI / 2;
      const bar = box(0.03, 0.14, 0.04, led, side * (HEAD + 0.07), 0, 0);
      bars.push(bar);
      rig.headGroup.add(cup, bar);
    }
    rig.headGroup.add(bow);
    return ({ t }) => { for (const bar of bars) bar.scale.y = 0.7 + 0.6 * (0.5 + 0.5 * Math.cos(t * TAU)); };
  },
  purple(rig) {
    const wool = paint(0xffe3f4, 0.4);
    const scarf = new THREE.Group();
    const loose = strip(0.1, 0.5, wool, 0, 0, -0.1);
    scarf.add(hoop(0.1, 0.06, wool), loose);
    rig.chest.add(scarf);
    return ({ t, wind, neckY, neckZ }) => {
      scarf.position.set(0, neckY, neckZ);
      loose.rotation.x = 0.3 + wind * 1.15 + Math.sin(t * (4 + wind * 12)) * (0.06 + wind * 0.14);
    };
  },
  chosen(rig) {
    const flames = [0xff7a1f, 0xffd23e, 0xff7a1f, 0xffd23e, 0xff7a1f].map((color, i) => {
      const angle = (i - 2) * 0.42;
      const pivot = new THREE.Group();
      pivot.position.set(0, Math.cos(angle) * HEAD, Math.sin(angle) * HEAD);
      pivot.add(mesh(new THREE.ConeGeometry(0.09, 0.34, 6), light(color), 0, 0.17, 0));
      rig.headGroup.add(pivot);
      return pivot;
    });
    return ({ t, wind, open }) => flames.forEach((flame, i) => {
      flame.scale.y = (0.75 + 0.4 * Math.sin(t * (7 + i) + i * 2.1) + (i === 2 ? 0.35 : 0)) * (1 + wind * 0.35 + open * 0.5);
      flame.rotation.x = -wind * 0.7 + Math.sin(t * 5 + i) * 0.08;
    });
  },
  king(rig) {
    // The crown itself comes with the rig (hasCrown).
    const velvet = paint(0x9b1d3f, 0.3);
    const gold = paint(0xffd23e, 0.45);
    const cape = new THREE.Group();
    const upper = box(0.42, 0.5, 0.04, velvet, 0, -0.25, 0);
    const lower = new THREE.Group();
    lower.position.y = -0.5;
    lower.add(box(0.54, 0.46, 0.04, velvet, 0, -0.23, 0), box(0.56, 0.06, 0.05, gold, 0, -0.47, 0));
    cape.add(upper, lower);
    const clasp = ball(0.06, gold);
    rig.chest.add(cape, clasp);
    return ({ t, wind, neckY, neckZ }) => {
      cape.position.set(0, neckY, neckZ - 0.07);
      clasp.position.set(0, neckY - 0.03, neckZ + 0.07);
      cape.rotation.x = 0.16 + wind * 0.75 + Math.sin(t * (2 + wind * 8)) * (0.03 + wind * 0.08);
      lower.rotation.x = 0.08 + wind * 0.25 + Math.sin(t * (2 + wind * 8) - 0.8) * (0.05 + wind * 0.14);
    };
  },
  h4c3r(rig) {
    // The last line of the circle is Orange's.
    const line = mesh(new THREE.TorusGeometry(HEAD, 0.064, 10, 12, 0.95), paint(0xff7700, 0.6));
    line.rotation.set(0, -Math.PI / 2, 0.35);
    const lime = light(0x8cff00);
    for (const y of [0.045, -0.045]) {
      const wink = box(0.05, 0.035, 0.13, lime, 0, y, -0.06);
      wink.rotation.x = y > 0 ? 0.6 : -0.6;
      rig.headGroup.add(wink);
    }
    rig.headGroup.add(line, box(0.05, 0.035, 0.11, lime, 0, 0.03, 0.15));
  },
  h4c3r_boss(rig) {
    // A sketch someone walked away from: the guides are still there.
    const guide = new THREE.MeshBasicMaterial({ color: 0x89e0eb, transparent: true, opacity: 0.5, depthWrite: false });
    const frame = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const dash = mesh(new THREE.TorusGeometry(0.47, 0.012, 5, 6, 0.36), guide);
      dash.rotation.set(0, Math.PI / 2, 0);
      dash.rotateZ((i / 10) * TAU);
      frame.add(dash);
    }
    frame.add(box(0.015, 1.25, 0.015, guide), box(0.015, 0.015, 1.25, guide));
    rig.headGroup.add(frame);
    return ({ t }) => { frame.position.y = Math.sin(t * 9) * 0.012; };
  }
};
OUTFITS.king_orange = OUTFITS.king;
const MOUTH = { orange: 0xff7700, chosen: 0xff8a1f, h4c3r: 0x8cff00, h4c3r_boss: 0x8cff00 };
export const OUTFIT_IDS = Object.freeze(Object.keys(OUTFITS));

const arm = (a, side, upper, elbow, k) => {
  a[`uArm${side}`] = lerp(a[`uArm${side}`], upper, k);
  a[`elbow${side}`] = lerp(a[`elbow${side}`], elbow, k);
};

/** The same talking hand and habits as 2d/characters2d.js gesture(), as joint angles. */
export function gesture3D(a, id, pose, t, open, talk, armed) {
  if (pose !== 'idle') return;
  const free = armed ? 'L' : 'R';
  if (talk > 0.02) {
    a.headTilt += (0.05 + 0.1 * open) * talk;
    arm(a, free, 0.62, 1.35 + 0.45 * open, talk * 0.9);
  }
  const { act, u, k } = habitAt(id, t);
  const h = k * (1 - talk);
  if (!act || h <= 0) return;
  if (act === 'look') a.headTilt += Math.sin(u * TAU) * -0.2 * h;
  else if (act === 'jab') {
    const left = Math.max(0, Math.sin(u * TAU * 2));
    const right = Math.max(0, -Math.sin(u * TAU * 2));
    arm(a, 'L', 0.7 + left * 0.8, 1.6 - left * 1.5, h);
    arm(a, 'R', 0.7 + right * 0.8, 1.6 - right * 1.5, h);
  } else if (act === 'sip') {
    arm(a, free, 1.35, 1.75, h);
    a.headTilt -= 0.2 * h;
  } else if (act === 'goggles') arm(a, free, 1.75, 1.5, h * Math.abs(Math.cos(u * Math.PI)));
  else if (act === 'nod') a.headTilt += Math.max(0, Math.cos(t * TAU)) * 0.16 * h;
  else if (act === 'scarf') arm(a, free, 0.85, 2.1, h);
  else if (act === 'fold') {
    arm(a, 'L', 0.35, 1.7, h);
    arm(a, 'R', 0.2, 1.55, h);
  }
}

/**
 * Dresses a StickRig3D as `id`. `entity` gives the object whose bubbles move the
 * mouth; friends without one are found by name.
 */
export function dressRig(rig, id, entity = null) {
  const outfit = OUTFITS[id];
  if (!rig || !outfit) return rig;
  const move = outfit(rig);
  const speaker = id === 'h4c3r_boss' ? 'h4c3r' : id;
  const mouth = new THREE.Group();
  const lips = new THREE.MeshBasicMaterial({ color: MOUTH[id] || 0x10131c });
  if (rig.isHollowHead) mouth.add(ball(0.085, lips, 0, -0.14, 0.13));
  else {
    // One on each cheek, because the camera watches from the side.
    for (const side of [-1, 1]) {
      const m = ball(0.085, lips, side * 0.235, -0.13, 0.2);
      m.scale.set(0.35, 1, 1);
      m.rotation.y = side * 0.85;
      mouth.add(m);
    }
  }
  mouth.visible = false;
  rig.headGroup.add(mouth);
  const s = { t: 0, wind: 0, open: 0, act: '', k: 0, neckY: 0, neckZ: 0 };
  let talk = 0;
  rig.gear = {
    id,
    pose(target, pose, t) {
      gesture3D(target, id, pose, t, s.open, talk, Boolean(rig.currentWeaponType));
    },
    move(pose, t, headAngle, turn, neckY, neckZ) {
      const of = entity?.() || null;
      s.t = t;
      s.neckY = neckY;
      s.neckZ = neckZ;
      s.open = mouthOf(speaker, of);
      talk += ((isSpeaking(speaker, of) ? 1 : 0) - talk) * 0.18;
      s.wind += ((STREAMING.test(pose) ? 1 : 0.08) - s.wind) * 0.16;
      const habit = pose === 'idle' ? habitAt(id, t) : null;
      s.act = habit?.act || '';
      s.k = habit ? habit.k * (1 - talk) : 0;
      rig.headGroup.rotation.set(headAngle, turn, 0, 'YXZ');
      mouth.visible = s.open > 0.05;
      if (mouth.visible) mouth.scale.y = 0.35 + s.open * 0.9;
      move?.(s);
    }
  };
  rig.gear.move('idle', 0, 0, 0, 0.28, 0);
  return rig;
}
