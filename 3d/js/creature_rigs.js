// Stage residents are articulated in gameplay units. +Z is the nose, +Y is up.
// One vertex-coloured mesh per moving part, even for the tiny face details.
// Repeated encounters share geometry. Only the flash material belongs to a rig.
import * as THREE from '../lib/three.module.min.js';
import { WORLD_TO_3D } from './physics3d.js?v=10.8';
import { creatureFor, creaturePose } from './stage_creatures.js?v=1.0';

const shapes = new Map();
const ball = new THREE.SphereGeometry(1, 10, 7);
const block = new THREE.BoxGeometry();
const drum = new THREE.CylinderGeometry(1, 1, 1, 12);
const gem = new THREE.OctahedronGeometry(1);
const INK = 0x12142f, MILK = 0xfffbe0;
const { sin, cos, PI } = Math;

// Bake translations and rotations into one indexed buffer on the first spawn.
// This keeps the wings and tails separately animatable without drawing one
// object per stripe, eye or highlight.
function bake(build) {
  const positions = [], normals = [], colours = [], indices = [];
  const v = new THREE.Vector3(), tint = new THREE.Color();
  const m = new THREE.Matrix4(), n = new THREE.Matrix3();
  function put(shape, colour, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
    m.scale(v.set(w, h, d));
    m.setPosition(x, y, z);
    n.getNormalMatrix(m);
    tint.setHex(colour);
    const offset = positions.length / 3;
    const { position, normal } = shape.attributes;
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(m);
      positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyNormalMatrix(n);
      normals.push(v.x, v.y, v.z);
      colours.push(tint.r, tint.g, tint.b);
    }
    if (shape.index) for (const index of shape.index.array) indices.push(offset + index);
    else for (let i = 0; i < position.count; i++) indices.push(offset + i);
  }
  // Eyes sit on either side of a rounded face, so both travel directions read.
  function eyes(x, y, z, size, colour = INK, rim = MILK) {
    for (const side of [-1, 1]) {
      put(ball, rim, side * x, y, z, size, size * 1.18, size);
      put(ball, colour, side * (x + size * .18), y, z + size * .38, size * .84, size, size * .84);
      put(ball, 0xffffff, side * (x + size * .72), y + size * .46, z + size * .87, size * .27, size * .27, size * .27);
    }
  }
  build(put, eyes);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geo.setIndex(indices);
  geo.isShared = true;
  return geo;
}

function twin(part, x, y, z, build) {
  const left = part(x, y, z, build), right = new THREE.Mesh(left.geometry, left.material);
  right.castShadow = true;
  right.scale.x = -1;
  right.position.set(-x, y, z);
  left.parent.add(right);
  return [left, right];
}

// Flipbook's three onion-skin drawings trail behind its head, then fold up
// like an accordion when it prepares to dash.
function flipbook(part) {
  const face = part(0, 0, 3, (put, eyes) => {
    put(ball, 0x20e4fa, 0, 0, 0, 13, 12, 14);
    put(ball, 0xcdfbff, 0, -5, 3, 11, 7.5, 11);
    put(gem, 0x68ffff, 0, 11, -5, 3, 7, 8, -.55);
    eyes(7.6, 3, 8.8, 4.8);
    put(ball, INK, 0, -2, 13, 3.5, 1.3, 1.5);
    for (const s of [-1, 1]) put(ball, 0x087ad6, 11 * s, -3, -4, 5, 2.5, 7, .35);
  });
  const pages = [0x3471ef, 0x21b6ea, 0x89ffff].map(colour => part(0, 0, 0, put => {
    put(block, colour, 0, 0, 0, 3.8, 15, 17);
    put(block, MILK, 0, 4.8, .4, 4, 2, 13.5);
    put(block, 0x285588, 0, -.5, -1.6, 4, 1.5, 8);
    put(block, 0x285588, 0, -4, -.6, 4, 1.5, 10);
  }));
  return (p, wave) => {
    face.rotation.x = -.12 + .34 * p.windup + .07 * wave;
    for (let i = 0; i < pages.length; i++) {
      const sheet = pages[i], lag = 3 - i;
      sheet.position.y = 2 + 4 * sin(p.cycle * .65 - lag * .72) * (1 - p.windup);
      sheet.position.z = -8 - lag * (7 - 4 * p.windup);
      sheet.rotation.x = .36 - .19 * lag - .18 * wave;
      sheet.rotation.y = .12 * lag;
    }
  };
}

function tick(part) {
  const can = part(0, 0, -6, put => {
    put(drum, 0x6a92ae, 0, 0, 0, 15, 24, 15, PI / 2);
    for (const z of [-12, 12]) put(drum, 0xdaf6ff, 0, 0, z, 16.5, 3, 16.5, PI / 2);
    put(drum, INK, 0, 0, 13.5, 14, 1, 14, PI / 2);
    for (const s of [-1, 1]) {
      put(block, 0x173557, s * 14.5, 0, 0, 2, 16, 16);
      for (let i = 0; i < 3; i++) {
        const a = 2 * PI * i / 3;
        put(block, 0xb8fc3a, s * 16, 4 * cos(a), 4 * sin(a), 1, 3, 7, a);
      }
    }
  });
  const bug = part(0, -1, 12, (put, eyes) => {
    put(ball, 0xb3f32c, 0, 0, 1, 13, 11, 12);
    eyes(7.4, 3.5, 8.4, 4.7);
    for (const s of [-1, 1]) {
      put(block, INK, s * 7, 11, 5, 1.8, 12, 1.8, .55, 0, -s * .25);
      put(ball, 0xff7724, s * 8, 16, 8, 2.8, 2.8, 2.8);
    }
    put(block, INK, 0, -2, 12, 8, 2, 2);
  });
  const lid = part(0, 14, -13, put => {
    put(drum, 0x364c79, 0, 0, 11, 15, 4, 15);
    put(drum, 0xc4efff, 0, 1.8, 11, 14, 2, 14);
    put(block, 0x355d99, 0, 4, 11, 7, 5, 9);
  });
  const legs = twin(part, 9, -9, 0, put => {
    for (const z of [-10, 0, 10]) {
      put(block, 0x8ed424, 5, -3, z, 12, 4, 4, 0, 0, -.46);
      put(ball, INK, 10, -8, z, 3, 5, 3);
    }
  });
  return (p, wave) => {
    can.rotation.x = -.18 - .1 * p.windup;
    lid.rotation.x = -.21 - p.windup * (.48 + .2 * sin(p.time * 43));
    bug.position.z = 11 + 5 * p.windup;
    bug.rotation.z = .08 * wave;
    legs[0].rotation.x = wave * p.speed * .22;
    legs[1].rotation.x = -legs[0].rotation.x;
  };
}

function newt(part) {
  part(0, 0, 0, (put, eyes) => {
    put(ball, 0x323146, 0, -2, -5, 11, 9, 15);
    put(ball, 0xff5428, 0, -3, 7, 13, 7, 13);
    put(ball, 0x30283d, 0, 2, 7, 14, 9, 14);
    for (const z of [-14, -5, 4]) {
      put(gem, 0xff431a, 0, 9, z, 6, 10, 7, -.41);
      put(gem, 0xffb326, 0, 12, z - 1, 5.7, 6.7, 6, -.41);
    }
    eyes(9, 4, 15.5, 4.3, INK, 0xffce38);
    for (const s of [-1, 1]) {
      put(ball, 0xff9d3a, s * 3, 1, 20.5, 1.1, 1.3, 1);
      put(gem, 0xff6d24, 12 * s, 3, 0, 7, 3, 7, .14, -.35 * s, .6 * s);
      put(ball, 0xffd24f, 10.5 * s, 0, -6, 1.5, 2, 2);
    }
  });
  const tail = part(0, -2, -14, put => {
    put(ball, 0x393047, 0, 0, -7, 6, 5, 13);
    put(gem, 0xff5427, 0, 3, -16, 5, 6, 9, .43);
    put(gem, 0xffcc45, 0, 5, -17, 4.7, 4, 7, .44);
  });
  const feet = twin(part, 7, -5, 0, put => {
    for (const s of [-1, 1]) {
      put(ball, 0x2d2436, 4, -2, 9 * s, 5, 4, 5);
      put(ball, 0xff6f26, 7, -5, 9 * s + 2, 4.5, 2, 4.5);
    }
  });
  return (p, wave) => {
    tail.rotation.y = (.23 + .32 * p.speed) * wave;
    tail.rotation.x = .18 + p.windup * .64;
    feet[0].rotation.x = .24 * p.speed * wave;
    feet[1].rotation.x = -feet[0].rotation.x;
  };
}

function moth(part) {
  part(0, 0, 0, (put, eyes) => {
    put(ball, 0x7838bc, 0, -3, -6, 9, 9, 15, -.29);
    put(ball, 0xe2b3ff, 0, 1, 1, 13, 9, 10);
    put(ball, 0x492478, 0, 5, 7, 11, 11, 11);
    eyes(6.4, 6, 15, 4.5, 0x16decc, 0x251442);
    for (const s of [-1, 1]) {
      put(block, 0xffccfc, 6 * s, 16, 8, 1.6, 14, 1.6, .45, 0, -s * .55);
      put(ball, 0xff86d3, s * 9, 21, 11, 2.6, 2.6, 2.6);
      put(ball, 0x301f51, 5 * s, -9, 3, 2, 5, 2, -.35);
    }
  });
  const wings = twin(part, 5, 0, -3, put => {
    put(ball, 0xf475ed, 11, -5, -4, 12, 7, 3, 0, 0, -.2);
    put(block, 0x5f21ae, 12, 7, 0, 23, 19, 3);
    put(block, 0xbd6af4, 12, 7, 0, 20, 16, 3.6);
    put(block, 0xf7c2ff, 12, 13, 0, 20, 4.5, 4.1);
    put(block, 0xf7c2ff, 7, 16, 0, 10, 5, 4);
    for (const tilt of [-.78, .78]) put(block, 0x572187, 15, 5, 0, 3, 9, 4, 0, 0, tilt);
  });
  return (p, wave) => {
    const fold = .56 + .43 * wave + .55 * p.windup;
    wings[0].rotation.set(0, fold, p.windup * .32);
    wings[1].rotation.set(0, -fold, -p.windup * .32);
  };
}

function pup(part) {
  part(0, 0, 0, (put, eyes) => {
    put(ball, 0x80d4ff, 0, -2, -5, 12, 10, 18);
    put(ball, 0xe3f9ff, 0, 3, 7, 14, 12, 14);
    put(gem, 0x37b9ff, 0, 15, 4, 5, 6, 5, -.37);
    eyes(8.4, 5, 16, 3.5, INK, INK);
    for (const s of [-1, 1]) {
      put(ball, 0xff96ae, 11 * s, 1, 13, 2, 1.8, 3);
      put(ball, MILK, 3 * s, .5, 19, 5, 4, 4);
    }
    put(ball, INK, 0, 3, 22, 3.8, 2.5, 2);
  });
  const flippers = twin(part, 9, -4, 4, put => {
    put(gem, 0x419ee6, 6, 0, -7, 7, 6, 13, -.24, -.58);
    put(gem, 0x82f9ff, 7, 2, -7, 6, 5, 12, -.24, -.58);
  });
  const tail = part(0, -2, -18, put => {
    for (const s of [-1, 1]) put(gem, 0x66eeff, s * 6, 0, -6, 6, 4, 11, .15, s * -.63);
  });
  return (p, wave) => {
    tail.rotation.x = .55 + .23 * wave + .47 * p.windup;
    const reach = p.air ? .9 : p.windup * .65 - p.speed * .37 + .18 * wave;
    flippers[0].rotation.y = reach;
    flippers[1].rotation.y = -reach;
  };
}

function bat(part) {
  const mint = 0x5fffc1;
  part(0, 0, 0, (put, eyes) => {
    put(ball, 0x392878, 0, -3, -4, 11, 12, 13);
    put(ball, 0x4d34aa, 0, 1, 5, 15, 15, 14);
    put(ball, 0x211c53, 0, -1, 11, 13, 10, 10);
    for (const s of [-1, 1]) {
      put(gem, 0x6449e7, 9 * s, 12, 6, 7, 12, 6, .1, 0, -s * .24);
      put(gem, 0xff74c2, 9 * s, 14, 9, 4.8, 7, 4, .1, 0, -s * .24);
      put(gem, MILK, 4 * s, -5, 20, 2.2, 4.2, 2);
      put(ball, 0x5442cc, 5 * s, -13, -4, 3, 4, 4);
    }
    eyes(6.7, 1, 17.8, 4.1, INK, 0xffd54b);
    put(block, mint, 0, 16, 1, 26, 3, 5);
  });
  const speakers = twin(part, 15, 3, 2, put => {
    put(block, mint, -1, 8, 0, 3, 12, 5, 0, 0, .23);
    put(drum, mint, 1, 0, 0, 9, 6, 9, 0, 0, PI / 2);
    put(drum, 0x25153f, 4.1, 0, 0, 7, 2, 7, 0, 0, PI / 2);
    put(drum, mint, 5, 0, 0, 4, 1.5, 4, 0, 0, PI / 2);
  });
  const wings = twin(part, 7, 1, -9, put => {
    const contour = new THREE.Shape();
    contour.moveTo(0, -6);
    contour.lineTo(12, 12); contour.lineTo(29, 16);
    contour.quadraticCurveTo(24, 9, 28, 0);
    contour.quadraticCurveTo(20, 3, 18, -7);
    contour.quadraticCurveTo(9, -3, 6, -12);
    contour.closePath();
    const wing = new THREE.ExtrudeGeometry(contour, { bevelEnabled: false, depth: 2, curveSegments: 4 });
    put(wing, 0x925ae8, 0, 0, -1, 1, 1, 1);
    put(block, 0x4b329c, 20, 13, 0, 18, 3, 3, 0, 0, .22);
    put(block, 0x4b329c, 14, 3, 0, 2, 18, 3, 0, 0, .32);
  });
  return (p, wave) => {
    const beat = 1 + .11 * wave + p.windup * .22;
    const lift = .39 * wave - .18;
    speakers[0].scale.set(1, beat, beat);
    speakers[1].scale.set(-1, beat, beat);
    const fold = .57 + p.windup * .58;
    wings[0].rotation.set(0, fold, lift);
    wings[1].rotation.set(0, -fold, -lift);
  };
}

// Rest height above the floor and the amount the face turns toward the lens.
const residents = {
  flipbook: [flipbook, 15, .28], tick: [tick, 22, .28], newt: [newt, 13, .24],
  moth: [moth, 21, .69], pup: [pup, 12, .39], bat: [bat, 21, .72]
};

export function createCreatureRig(z) {
  const kind = creatureFor(z);
  return kind ? new CreatureRig3D(kind) : null;
}

export class CreatureRig3D {
  constructor(kind) {
    this.kind = kind;
    this.root = new THREE.Group();
    this.root.scale.setScalar(WORLD_TO_3D);
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.pose = {};
    const [model, height, angle] = residents[kind];
    this.height = height;
    this.angle = angle;
    this.flies = kind === 'moth' || kind === 'bat';
    let index = 0;
    this.animate = model((x, y, z, build) => {
      const id = kind + index++;
      if (!shapes.has(id)) shapes.set(id, bake(build));
      const mesh = new THREE.Mesh(shapes.get(id), this.material);
      mesh.castShadow = true;
      mesh.position.set(x, y, z);
      this.body.add(mesh);
      return mesh;
    });
  }

  update(enemy, reduced) {
    const p = creaturePose(enemy, reduced, this.pose);
    const wave = p.stunned || reduced ? 0 : sin(p.cycle);
    const body = this.body;
    body.position.y = this.height + (this.flies ? wave * 3 : .9 * p.speed * Math.abs(wave));
    body.rotation.y = -this.angle * sin(this.root.rotation.y);
    body.rotation.x = p.hurt ? -.36 : p.stunned ? .25 : .13 * p.windup - (p.air ? .15 : 0);
    body.scale.set(1 + .1 * p.windup, 1 - .22 * p.windup, 1);
    if (!this._flashOn) {
      const frozen = enemy.freezeTimer > 0;
      this.material.emissive.setHex(frozen ? 0x0cacff : p.stunned ? 0x8594ff : 0xff451b);
      this.material.emissiveIntensity = frozen ? .4 : p.stunned ? .22 : p.charging ? .05 + .2 * p.windup : 0;
    }
    this.animate(p, wave);
  }
}
