// ============================================================================
// The 3D arena's desktop-app and Rocket Corp stage builders: the four apps of
// stages 28 to 31, the Rocket Corp exterior and facility, and their props.
//
// Split out of arena3d.js: these are Arena3DBuilder methods (they use `this`),
// written as an object that arena3d.js mixes onto the class prototype.
// ============================================================================
import * as THREE from '../lib/three.module.min.js';
import { getVoxelTexture } from './textures3d.js?v=11.9';
import { StickRig3D } from './models3d.js?v=13.4';
import { APPS, APP_INK, APP_PAPER } from './our_apps.js?v=1.5';
import {
  makeTextSignTexture
} from './arena3d_shared.js?v=3.0';

/** A material that glows a little in its own colour. */
function glow(color, strength) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength, roughness: 0.3 });
}
/** The outline of an eye, as a slab. */
function almond(halfWidth, halfHeight, depth) {
  const shape = new THREE.Shape();
  shape.moveTo(-halfWidth, 0);
  shape.quadraticCurveTo(-halfWidth * 0.55, halfHeight, 0, halfHeight);
  shape.quadraticCurveTo(halfWidth * 0.55, halfHeight, halfWidth, 0);
  shape.quadraticCurveTo(halfWidth * 0.55, -halfHeight, 0, -halfHeight);
  shape.quadraticCurveTo(-halfWidth * 0.55, -halfHeight, -halfWidth, 0);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 });
}

export const DESKTOP_THEME_BUILDERS = {
  // Stage 28, Lonelyvision: the only viewer, larger than life, and its awards.
  buildVideoStudioArena() {
    const a = APPS[28];
    const wall = new THREE.MeshStandardMaterial({ color: 0x3b3066, roughness: 0.5, metalness: 0.2 });
    const ink = new THREE.MeshStandardMaterial({ color: APP_INK, roughness: 0.6 });
    const paper = glow(APP_PAPER, 0.42);

    const eye = new THREE.Group();
    eye.position.set(0, 0, -10.8);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.85, 2.4), wall);
    plinth.position.y = 0.42;
    const ball = new THREE.Group();
    ball.position.y = 3.45;
    const rim = new THREE.Mesh(almond(4.55, 2.95, 0.9), ink);
    rim.position.z = -0.12;
    const white = new THREE.Mesh(almond(4.1, 2.5, 0.9), paper);
    ball.add(rim, white);
    const iris = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.72, 0.22, 28), ink);
    const color = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 0.3, 28), glow(a.main, 0.7));
    const pupil = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.38, 20), ink);
    const glint = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.46, 14), glow('#ffffff', 0.9));
    glint.position.set(0.42, 0, -0.42);
    iris.add(ring, color, pupil, glint);
    iris.rotation.x = Math.PI / 2;
    iris.position.z = 0.98;
    ball.add(iris);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 1.05),
      new THREE.MeshBasicMaterial({ map: makeTextSignTexture('VIEWERS: ONE', a.name.toUpperCase(), a.back, a.soft, APP_PAPER) })
    );
    sign.position.set(0, 6.85, 0.2);
    eye.add(plinth, ball, sign);
    this.lonelyEye = { root: eye, ball, iris };
    this.group.add(eye);

    // One award per milestone. There have been three, and the wall came with four hooks.
    for (let i = 0; i < 4; i++) {
      const h = i % 3 ? 7.4 : 6.2;
      const column = new THREE.Group();
      column.position.set([-23.5, -13.5, 13.5, 23.5][i], 0, -11.6);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.1, h, 1.8), wall);
      pillar.position.y = h * 0.5;
      pillar.castShadow = true;
      column.add(pillar);
      if (i < a.awards.length) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2, 0.35), glow(a.awards[i][0], 0.4));
        frame.position.set(0, h - 1.3, 0.9);
        const small = new THREE.Mesh(almond(0.95, 0.62, 0.1), paper);
        small.position.set(0, h - 1.3, 1.08);
        const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 16), glow(a.main, 0.6));
        dot.rotation.x = Math.PI / 2;
        dot.position.set(0, h - 1.3, 1.24);
        column.add(frame, small, dot);
      }
      this.group.add(column);
    }
  },

  // Stage 29, Ajar: the tab somebody left open, with music leaking out of the door.
  buildBrowserCacheArena() {
    const a = APPS[29];
    const slate = new THREE.MeshStandardMaterial({ color: 0x33487c, roughness: 0.5, metalness: 0.2 });
    const ink = new THREE.MeshStandardMaterial({ color: APP_INK, roughness: 0.6 });
    const paper = glow(a.soft, 0.3);
    const amber = glow(a.accents[2], 0.45);
    const wood = new THREE.MeshStandardMaterial({ color: APPS[31].wood, roughness: 0.6 });

    const tab = new THREE.Group();
    tab.position.set(0, 0, -11.2);
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.4, 6, 1), glow(a.main, 0.3));
    body.position.y = 3;
    body.castShadow = true;
    const ear = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 1), glow(a.main, 0.3));
    ear.position.set(-2.5, 6.4, 0);
    const page = new THREE.Mesh(new THREE.BoxGeometry(7.5, 5, 0.1), paper);
    page.position.set(0, 2.9, 0.53);
    const hole = new THREE.Mesh(new THREE.BoxGeometry(3, 4.5, 0.12), ink);
    hole.position.set(-0.9, 2.5, 0.56);
    const light = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.2, 0.14), glow('#ffe28c', 0.95));
    light.position.set(-0.9, 2.4, 0.57);
    const hinge = new THREE.Group();
    hinge.position.set(-2.35, 2.45, 0.68);
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.9, 4.4, 0.2), amber);
    door.position.x = 1.45;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), ink);
    knob.position.set(2.5, 0, 0.18);
    hinge.add(door, knob);
    hinge.rotation.y = -0.8;
    tab.add(body, ear, page, hole, light, hinge);
    const notes = [];
    for (let i = 0; i < 3; i++) {
      const note = new THREE.Group();
      const pink = glow(a.accents[1], 0.6);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), pink);
      head.scale.set(1.15, 0.85, 0.7);
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.25, 0.12), pink);
      stem.position.set(0.32, 0.6, 0);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.12), pink);
      flag.position.set(0.58, 1.14, 0);
      note.add(head, stem, flag);
      notes.push(note);
      tab.add(note);
    }
    this.ajarDoor = { root: tab, hinge, notes };
    this.group.add(tab);

    // No network: the hourglass got up and left, past a row of unplugged plugs.
    const glass = new THREE.Group();
    glass.position.set(-18.5, 0, -9.8);
    const bulb = new THREE.ConeGeometry(1.05, 1.5, 14);
    const upper = new THREE.Mesh(bulb, paper);
    upper.rotation.x = Math.PI;
    upper.position.y = 3.55;
    const lower = new THREE.Mesh(bulb, paper);
    lower.position.y = 2.15;
    const sand = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.5, 14), amber);
    sand.position.set(0, 1.68, 0.42);
    glass.add(upper, lower, sand);
    for (const y of [1.3, 4.4]) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.28, 18), wood);
      plate.position.y = y;
      glass.add(plate);
    }
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.35, 8), paper);
      leg.position.set(side * 0.55, 0.65, 0);
      leg.rotation.z = side * 0.42;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), ink);
      eye.position.set(0.25 + side * 0.2, 3.8, 0.82);
      glass.add(leg, eye);
    }
    glass.rotation.z = -0.12;
    this.group.add(glass);

    for (const x of [-11.5, 13.5, 20.5]) {
      const plug = new THREE.Group();
      plug.position.set(x, 0, -9.8);
      const block = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 0.9), glow('#8fa9e0', 0.2));
      block.position.y = 1.5;
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1, 8), slate);
      cable.position.y = 0.5;
      const lead = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.4, 8), slate);
      lead.rotation.z = Math.PI / 2;
      lead.position.set(1.2, 0.14, 0);
      plug.add(block, cable, lead);
      for (const side of [-1, 1]) {
        const pin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.7, 0.16), paper);
        pin.position.set(side * 0.36, 2.4, 0);
        plug.add(pin);
      }
      this.group.add(plug);
    }

    for (let i = 0; i < 4; i++) {
      const x = [-25.5, -8.5, 8.5, 25.5][i];
      const column = new THREE.Mesh(new THREE.BoxGeometry(2, 5.8, 1.6), slate);
      column.position.set(x, 2.9, -11.8);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.42, 1.75), glow(a.accents[i], 0.65));
      cap.position.set(x, 6, -11.8);
      this.group.add(column, cap);
    }
  },

  // Stage 30, Humdinger: an equalizer wall and a turntable.
  buildMusicPlayerArena() {
    const a = APPS[30];
    const dark = new THREE.MeshStandardMaterial({ color: 0x241743, roughness: 0.5, metalness: 0.3 });
    const violet = glow(a.main, 0.55);
    const gold = glow(a.peak, 0.6);

    this.equalizerBars = [];
    for (let i = 0; i < 12; i++) {
      const root = new THREE.Group();
      root.position.set(-22 + i * 4, 0.1, -11.6);
      const pedestal = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.4, 1.5), dark);
      pedestal.position.y = 0.2;
      const barMesh = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, 1.2), violet);
      barMesh.position.y = 0.9;
      const capMesh = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.28, 1.3), gold);
      capMesh.position.y = 1.65;
      root.add(pedestal, barMesh, capMesh);
      this.group.add(root);
      this.equalizerBars.push({ barMesh, capMesh, index: i });
    }

    const deck = new THREE.Group();
    deck.position.set(0, 0, -8.6);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 5.2), dark);
    plinth.position.y = 0.32;
    const record = new THREE.Group();
    record.position.set(0, 0.74, 0);
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(2.25, 2.25, 0.14, 28),
      new THREE.MeshStandardMaterial({ color: 0x1a1c2b, roughness: 0.22, metalness: 0.6 })
    );
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.17, 20), violet);
    const groove = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.19, 1.9), gold);
    groove.position.z = 0.95;
    record.add(disc, label, groove);
    deck.add(plinth, record);
    this.vinylDisc = record;
    this.group.add(deck);
  },

  // Stage 31, Wobbly Easel: a slide with one short leg, and a chart that ends in a tower.
  buildSlideDeckArena() {
    const a = APPS[31];
    const card = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.08 });
    const amber = glow(a.main, 0.38);
    const wood = new THREE.MeshStandardMaterial({ color: a.wood, roughness: 0.6 });
    const pin = glow(a.accents[1], 0.5);

    const easel = new THREE.Group();
    easel.position.set(-15.5, 0, -10.8);
    const board = new THREE.Mesh(new THREE.BoxGeometry(10.5, 5.6, 0.5), card);
    board.position.y = 4.4;
    board.castShadow = true;
    const header = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.85, 0.58), amber);
    header.position.y = 6.8;
    const tray = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.3, 1), wood);
    tray.position.set(0, 1.5, 0.2);
    easel.add(board, header, tray);
    for (const [x, tilt, length] of [[-3.6, -0.16, 8.2], [3.6, 0.16, 7.7], [0, 0, 8]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, length, 0.42), wood);
      leg.position.set(x, length / 2 - 0.1, x ? -0.5 : -1.3);
      leg.rotation.z = -tilt;
      easel.add(leg);
    }
    for (const x of [-4.85, 4.85]) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), pin);
      dot.position.set(x, 6.8, 0.36);
      easel.add(dot);
    }
    // The slide on it: the same chart, drawn small
    for (let i = 0; i < 4; i++) {
      const h = 1.1 + i * 0.62;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, h, 0.12), glow(a.accents[i], 0.3));
      bar.position.set(-2.7 + i * 1.8, 2.3 + h / 2, 0.28);
      easel.add(bar);
    }
    this.wobblyEasel = easel;
    this.group.add(easel);

    const chart = new THREE.Group();
    chart.position.set(14.5, 0, -10.8);
    const base = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.6, 2.4), card);
    base.position.y = 0.3;
    chart.add(base);
    const heights = [3.6, 5.2, 4.4, 6.4];
    this.slidesChartBars = [];
    for (let i = 0; i < 4; i++) {
      const paint = glow(a.accents[i], 0.28);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1, 1.6), paint);
      bar.scale.y = heights[i];
      bar.position.set(-4.2 + i * 2.8, 0.6 + heights[i] * 0.5, 0);
      bar.castShadow = true;
      chart.add(bar);
      let roof = null;
      if (i === 3) {
        roof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.7, 4), paint);
        roof.rotation.y = Math.PI / 4;
        roof.position.set(bar.position.x, 0.6 + heights[i] + 0.85, 0);
        chart.add(roof);
      }
      this.slidesChartBars.push({ bar, roof, baseH: heights[i], index: i });
    }
    this.group.add(chart);
  },

  buildRocketCorpExterior() {
    const wallMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture('rocket_corp_wall', 6, 8),
      roughness: 0.38,
      metalness: 0.48
    });
    const darkSteel = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.78,
      roughness: 0.26
    });
    const hazardMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture('rocket_corp_hazard', 6, 1),
      roughness: 0.4
    });
    const cyanGlow = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.85,
      roughness: 0.2
    });
    const orangeGlow = new THREE.MeshStandardMaterial({
      color: 0xff6b00,
      emissive: new THREE.Color(0xff6b00),
      emissiveIntensity: 0.85,
      roughness: 0.25
    });

    // 1. Centerpiece: Towering Monolithic Rocket Corp HQ Skyscraper Facade & Grand Main Lobby
    const towerGroup = new THREE.Group();
    towerGroup.name = 'rocketCorpExteriorTower';
    towerGroup.position.set(0, 0, -12.3);

    const mainTower = new THREE.Mesh(new THREE.BoxGeometry(15.2, 18.0, 3.2), wallMat);
    mainTower.position.y = 9.0;
    mainTower.castShadow = true;
    mainTower.receiveShadow = true;
    towerGroup.add(mainTower);

    // Side structural buttress wings & vertical cyan neon fins
    [-8.4, 8.4].forEach((wx) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 14.2, 2.6), darkSteel);
      wing.position.set(wx, 7.1, 0.2);
      const neonFin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 15.5, 0.3), cyanGlow);
      neonFin.position.set(wx > 0 ? wx - 1.15 : wx + 1.15, 7.8, 1.58);
      towerGroup.add(wing, neonFin);
    });

    // Illuminated Glass Curtain-Wall Office Window Tiers
    for (let floorIdx = 0; floorIdx < 5; floorIdx++) {
      const wy = 5.4 + floorIdx * 2.15;
      for (let colIdx = -2; colIdx <= 2; colIdx++) {
        if (floorIdx >= 3 && Math.abs(colIdx) <= 1) continue; // Leave room for giant Rocket Corp Emblem!
        const winPane = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 0.92, 0.14),
          (floorIdx + colIdx) % 3 === 0 ? orangeGlow : cyanGlow
        );
        winPane.position.set(colIdx * 2.65, wy, 1.64);
        towerGroup.add(winPane);
      }
    }

    // Giant Illuminated 3D Rocket Corp Emblem high on the HQ Tower Facade
    const hqEmblem = this.createRocketCorpEmblem3D(1.12);
    hqEmblem.position.set(0, 13.8, 1.72);
    towerGroup.add(hqEmblem);

    // Grand Ground-Floor Rocket Corp Lobby Canopy & Glowing Revolving Glass Doors
    const lobbyCanopy = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.65, 2.8), darkSteel);
    lobbyCanopy.position.set(0, 3.85, 2.1);
    const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.18, 2.9), orangeGlow);
    canopyTrim.position.set(0, 4.18, 2.1);
    const lobbyGlass = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 3.5, 0.28),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: new THREE.Color(0x0ea5e9),
        emissiveIntensity: 0.72,
        transparent: true,
        opacity: 0.85
      })
    );
    lobbyGlass.position.set(0, 1.75, 1.68);
    const lobbySignTex = makeTextSignTexture('ROCKET CORP HQ', 'MAIN LOBBY // AUTHORIZED ONLY', '#0f172a', '#ff6b00', '#ffffff');
    const lobbySign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 1.15),
      new THREE.MeshBasicMaterial({ map: lobbySignTex })
    );
    lobbySign.position.set(0, 4.85, 2.25);
    towerGroup.add(lobbyCanopy, canopyTrim, lobbyGlass, lobbySign);
    this.group.add(towerGroup);

    // 2. West Flank: Perimeter Security Gatehouse & Striped Boom Barrier
    const gatehouse = new THREE.Group();
    gatehouse.name = 'rocketCorpGatehouse';
    gatehouse.position.set(-20.2, 0, -9.8);
    const boothBody = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.8, 3.2), wallMat);
    boothBody.position.y = 1.9;
    boothBody.castShadow = true;
    const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.5, 3.6), darkSteel);
    boothRoof.position.y = 4.05;
    const boothWindow = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.3, 0.18), cyanGlow);
    boothWindow.position.set(0, 2.35, 1.62);
    const boomPost = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.65, 0.65), darkSteel);
    boomPost.position.set(3.2, 0.82, 1.2);
    const boomArm = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.24, 0.24), hazardMat);
    boomArm.position.set(5.4, 1.42, 1.2);
    boomArm.rotation.z = 0.14;
    const gateSignTex = makeTextSignTexture('CHECKPOINT 01', 'STOP // SCAN ID', '#0f172a', '#38bdf8', '#facc15');
    const gateSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.95),
      new THREE.MeshBasicMaterial({ map: gateSignTex })
    );
    gateSign.position.set(0, 4.85, 1.5);
    gatehouse.add(boothBody, boothRoof, boothWindow, boomPost, boomArm, gateSign);
    this.group.add(gatehouse);

    // 3. East Flank: Parked Rocket Corp Mercenary Armored Hover-Van + Patrol Hover-Bike
    const vanGroup = new THREE.Group();
    vanGroup.name = 'rocketCorpArmoredVan';
    vanGroup.position.set(19.6, 0, -9.4);
    const vanHull = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.5, 2.6), darkSteel);
    vanHull.position.y = 1.65;
    vanHull.castShadow = true;
    const vanCab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.9, 2.45), darkSteel);
    vanCab.position.set(-3.4, 1.35, 0);
    const vanWindshield = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.9, 2.1), cyanGlow);
    vanWindshield.position.set(-4.32, 1.65, 0);
    const vanStripe = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.28, 2.66), orangeGlow);
    vanStripe.position.set(-0.6, 1.55, 0);
    const skidFront = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.24, 14), cyanGlow);
    skidFront.position.set(-2.6, 0.32, 0);
    const skidRear = skidFront.clone();
    skidRear.position.set(1.8, 0.32, 0);
    vanGroup.add(vanHull, vanCab, vanWindshield, vanStripe, skidFront, skidRear);
    this.group.add(vanGroup);

    const patrolBike = this.createRocketCorpHoverBike3D(-1);
    patrolBike.position.set(13.2, 0, -8.5);
    this.group.add(patrolBike);

    // 4. Sweeping Volumetric Perimeter Security Searchlight Cones
    this.rocketExteriorSearchlights = [
      { x: -25.2, baseAngle: -0.28, speed: 1.15, phase: 0, color: 0x38bdf8 },
      { x: 25.2, baseAngle: 0.28, speed: 0.95, phase: 1.9, color: 0xff6b00 }
    ].map((spec) => {
      const rig = new THREE.Group();
      rig.name = 'rocketExteriorSearchlight';
      rig.position.set(spec.x, 0.4, -11.2);
      const basePod = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 0.8, 12), darkSteel);
      rig.add(basePod);

      const pivot = new THREE.Group();
      pivot.position.y = 0.5;
      const coneMat = new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 16.5, 16, 1, true), coneMat);
      cone.position.y = 8.25;
      cone.rotation.z = Math.PI;
      pivot.add(cone);
      pivot.rotation.z = spec.baseAngle;
      rig.add(pivot);
      this.group.add(rig);
      return { pivot, baseAngle: spec.baseAngle, speed: spec.speed, phase: spec.phase };
    });
  },

  createRocketCorpEmblem3D(scale = 1) {
    const emblem = new THREE.Group();
    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.3 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.2 });
    const orangeGlow = new THREE.MeshStandardMaterial({ color: 0xff6b00, emissive: 0xff6b00, emissiveIntensity: 0.75 });
    const cyanGlow = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.65 });

    // Circular backing disc & glowing ring
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.24, 24), darkSteel);
    disc.rotation.x = Math.PI / 2;
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.14, 10, 28), orangeGlow);
    outerRing.position.z = 0.08;
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.06, 8, 24), cyanGlow);
    innerRing.position.z = 0.1;

    // Sculpted 3D Rocket / Cursor Arrow (Rocket Corp Logo)
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.35, 12), whiteMat);
    fuselage.position.set(0, 0.05, 0.2);
    const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.75, 12), orangeGlow);
    noseCone.position.set(0, 1.05, 0.2);
    const windowPorthole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.15, 12), cyanGlow);
    windowPorthole.rotation.x = Math.PI / 2;
    windowPorthole.position.set(0, 0.22, 0.48);

    // Swept Delta Fins
    const finGeo = new THREE.BoxGeometry(0.48, 0.65, 0.14);
    const finL = new THREE.Mesh(finGeo, whiteMat);
    finL.position.set(-0.48, -0.35, 0.18);
    finL.rotation.z = 0.42;
    const finR = new THREE.Mesh(finGeo, whiteMat);
    finR.position.set(0.48, -0.35, 0.18);
    finR.rotation.z = -0.42;

    // Exhaust Thruster Flame
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.65, 10), orangeGlow);
    flame.rotation.z = Math.PI;
    flame.position.set(0, -0.92, 0.2);

    // "ROCKET CORP" Plaque below emblem
    const plaqueTex = makeTextSignTexture('ROCKET CORP', 'CONTAINMENT DIV.', '#0f172a', '#ff6b00', '#f8fafc');
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(3.5, 1.05),
      new THREE.MeshBasicMaterial({ map: plaqueTex })
    );
    plaque.position.set(0, -2.45, 0.15);

    emblem.add(disc, outerRing, innerRing, fuselage, noseCone, windowPorthole, finL, finR, flame, plaque);
    emblem.scale.setScalar(scale);
    return emblem;
  },

  createRocketCorpHoverBike3D(facing = 1) {
    const bike = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.45, roughness: 0.3 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xff6b00, emissive: 0xff6b00, emissiveIntensity: 0.65 });
    const cyanMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.85 });

    // Main hover chassis
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.48, 0.85), hullMat);
    body.position.y = 0.75;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.0, 4), hullMat);
    nose.rotation.z = -Math.PI / 2;
    nose.rotation.y = Math.PI / 4;
    nose.position.set(1.65, 0.78, 0);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.88), orangeMat);
    stripe.position.y = 0.82;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.25, 0.65), darkMat);
    seat.position.set(-0.35, 1.08, 0);
    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.45, 0.72),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
    );
    windshield.position.set(0.85, 1.15, 0);
    windshield.rotation.z = 0.45;
    const handlebars = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.15, 8), darkMat);
    handlebars.rotation.x = Math.PI / 2;
    handlebars.position.set(0.55, 1.22, 0);

    // Dual underside hover-pads
    const padGeo = new THREE.CylinderGeometry(0.48, 0.52, 0.16, 14);
    const padFront = new THREE.Mesh(padGeo, cyanMat);
    padFront.position.set(0.95, 0.38, 0);
    const padRear = new THREE.Mesh(padGeo, cyanMat);
    padRear.position.set(-0.95, 0.38, 0);
    const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.45, 10), orangeMat);
    thruster.rotation.z = Math.PI / 2;
    thruster.position.set(-1.45, 0.75, 0);

    bike.add(body, nose, stripe, seat, windshield, handlebars, padFront, padRear, thruster);
    bike.rotation.y = facing >= 0 ? 0.35 : Math.PI - 0.35;
    return bike;
  },

  makeRocketCorpFloorMedallionTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Transparent floor decal with industrial stencil frame
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(8, 8, 496, 240);
    ctx.strokeStyle = '#ff6b00';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, 488, 232);

    // Yellow hazard corner stripes
    ctx.fillStyle = '#facc15';
    ctx.fillRect(18, 18, 48, 8);
    ctx.fillRect(18, 18, 8, 48);
    ctx.fillRect(446, 18, 48, 8);
    ctx.fillRect(486, 18, 8, 48);
    ctx.fillRect(18, 230, 48, 8);
    ctx.fillRect(18, 190, 8, 48);
    ctx.fillRect(446, 230, 48, 8);
    ctx.fillRect(486, 190, 8, 48);

    // Center Rocket Corp Emblem Circle
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(256, 108, 64, 0, Math.PI * 2);
    ctx.stroke();

    // Upward Rocket Silhouette inside circle
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(256, 52);
    ctx.lineTo(276, 92);
    ctx.lineTo(272, 136);
    ctx.lineTo(292, 154);
    ctx.lineTo(268, 148);
    ctx.lineTo(256, 162);
    ctx.lineTo(244, 148);
    ctx.lineTo(220, 154);
    ctx.lineTo(240, 136);
    ctx.lineTo(236, 92);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ff6b00';
    ctx.beginPath();
    ctx.arc(256, 98, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ROCKET CORP // THE BOX', 256, 202);
    ctx.fillStyle = '#ff6b00';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('SECTOR 01 · ANOMALY CONTAINMENT & TESTING FLOOR', 256, 226);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  },

  buildRocketCorpFacility() {
    const wallMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture('rocket_corp_wall', 6, 4),
      roughness: 0.5,
      metalness: 0.35
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.75,
      roughness: 0.28
    });
    const hazardMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture('rocket_corp_hazard', 8, 1),
      roughness: 0.4
    });
    const orangeGlow = new THREE.MeshStandardMaterial({
      color: 0xff6b00,
      emissive: 0xff6b00,
      emissiveIntensity: 0.75
    });
    const cyanGlow = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.75
    });

    // 1. Giant Painted Rocket Corp Floor Medallion in Center of Arena
    const medallionMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(18.5, 9.2),
      new THREE.MeshBasicMaterial({
        map: this.makeRocketCorpFloorMedallionTexture(),
        transparent: true,
        depthWrite: false
      })
    );
    medallionMesh.rotation.x = -Math.PI / 2;
    medallionMesh.position.set(0, 0.03, 0.4);
    this.group.add(medallionMesh);

    // 2. Gridded "The Box" Facility Back Wall Wings & Angled Side Bulkheads
    const leftBackWall = new THREE.Mesh(new THREE.BoxGeometry(19, 12.5, 1.2), wallMat);
    leftBackWall.position.set(-21.2, 6.25, -12.6);
    const rightBackWall = leftBackWall.clone();
    rightBackWall.position.set(21.2, 6.25, -12.6);
    const leftBaseboard = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.65, 1.35), hazardMat);
    leftBaseboard.position.set(-21.2, 0.32, -12.6);
    const rightBaseboard = leftBaseboard.clone();
    rightBaseboard.position.set(21.2, 0.32, -12.6);
    this.group.add(leftBackWall, rightBackWall, leftBaseboard, rightBaseboard);

    // Side Containment Bulkhead Walls framing Left & Right edges of "The Box"
    const sideWallGeo = new THREE.BoxGeometry(1.2, 9.5, 16);
    const sideWallL = new THREE.Mesh(sideWallGeo, wallMat);
    sideWallL.position.set(-30.2, 4.75, -4.5);
    const sideWallR = new THREE.Mesh(sideWallGeo, wallMat);
    sideWallR.position.set(30.2, 4.75, -4.5);
    this.group.add(sideWallL, sideWallR);

    // 3. Heavy Steel I-Beam Facility Columns & Overhead Gantry Truss with Security Cameras
    const pillarXs = [-27.5, -17.5, -8.5, 8.5, 17.5, 27.5];
    pillarXs.forEach((px, idx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.35, 12.8, 1.45), steelMat);
      col.position.set(px, 6.4, -12.0);
      col.castShadow = true;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 11.2, 1.52), idx % 2 === 0 ? orangeGlow : cyanGlow);
      strip.position.set(px, 6.2, -12.0);
      this.group.add(col, strip);

      // Ceiling-mounted Rocket Corp Security Camera / Suppression Turret
      const camGroup = new THREE.Group();
      camGroup.position.set(px, 11.6, -10.9);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.5, 1.15), steelMat);
      housing.rotation.x = 0.42;
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.25, 10),
        new THREE.MeshBasicMaterial({ color: 0xff1744 })
      );
      lens.rotation.x = Math.PI / 2 + 0.42;
      lens.position.set(0, -0.18, 0.55);
      camGroup.add(housing, lens);
      this.group.add(camGroup);
    });

    const overheadGantry = new THREE.Mesh(new THREE.BoxGeometry(61, 0.95, 1.6), steelMat);
    overheadGantry.position.set(0, 12.6, -11.8);
    this.group.add(overheadGantry);

    // 4. Two Giant 3D Sculpted Rocket Corp Logos on Left & Right Facility Wings
    const logoLeft = this.createRocketCorpEmblem3D(1.35);
    logoLeft.position.set(-22.5, 7.6, -11.85);
    const logoRight = this.createRocketCorpEmblem3D(1.35);
    logoRight.position.set(22.5, 7.6, -11.85);
    this.group.add(logoLeft, logoRight);

    // 5. "The Box" Center Hard-Light Containment Chamber + Suppression Clamps
    const boxChamber = new THREE.Group();
    boxChamber.position.set(0, 0, -8.5);
    const base = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.5, 3.8), steelMat);
    base.position.y = 0.25;
    const baseHazard = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.22, 3.9), hazardMat);
    baseHazard.position.y = 0.52;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.55, 3.8), steelMat);
    roof.position.y = 4.35;
    const glassMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide
    });
    const glass = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.7, 3.2), glassMat);
    glass.position.y = 2.4;
    const wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(5.86, 3.76, 3.26)),
      new THREE.LineBasicMaterial({ color: 0xff6b00 })
    );
    wire.position.y = 2.4;

    // Restraint Clamp Rings inside "The Box" (used on The Chosen One in AvA Season 3)
    const clampRingL = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 8, 16), orangeGlow);
    clampRingL.position.set(-1.1, 2.2, 0);
    const clampRingR = clampRingL.clone();
    clampRingR.position.set(1.1, 2.2, 0);

    const boxSignTex = makeTextSignTexture('THE BOX // CELL 01', 'MAX SUPPRESSION ACTIVE', '#0f172a', '#ff6b00', '#38bdf8');
    const boxSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 1.05),
      new THREE.MeshBasicMaterial({ map: boxSignTex })
    );
    boxSign.position.set(0, 5.2, 1.6);

    boxChamber.add(base, baseHazard, roof, glass, wire, clampRingL, clampRingR, boxSign);
    this.group.add(boxChamber);

    // 6. Two Cylindrical Cyan Glass Stasis Tubes (Left: Gray Rocket Corp Clone, Right: Memory Scanner Rig)
    [-12.6, 12.6].forEach((tx, idx) => {
      const tubeGroup = new THREE.Group();
      tubeGroup.position.set(tx, 0, -9.6);
      const podBase = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 0.55, 18), steelMat);
      podBase.position.y = 0.28;
      const podCap = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.35, 0.55, 18), steelMat);
      podCap.position.y = 4.15;
      const podRing = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.09, 8, 20), idx === 0 ? cyanGlow : orangeGlow);
      podRing.rotation.x = Math.PI / 2;
      podRing.position.y = 0.58;
      const cylGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(1.18, 1.18, 3.4, 18),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.26 })
      );
      cylGlass.position.y = 2.25;
      tubeGroup.add(podBase, podCap, podRing, cylGlass);

      if (idx === 0) {
        // Rocket Corp Gray Clone Worker inside Left Stasis Tube
        const cloneWorker = new StickRig3D({ color: '#94a3b8', scale: 0.78 });
        cloneWorker.root.position.y = 0.65;
        tubeGroup.add(cloneWorker.root);
      } else {
        // Memory Scanner Helmet Rig inside Right Stasis Tube
        const helmet = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 0.55, 12), steelMat);
        helmet.position.y = 2.55;
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.2, 0.65), cyanGlow);
        visor.position.y = 2.45;
        tubeGroup.add(helmet, visor);
      }
      this.group.add(tubeGroup);
    });

    // 7. Wanted Posters & Target Displays on Facility Pillars
    const wantedLeftTex = makeTextSignTexture('WANTED: CHOSEN ONE', 'BOUNTY // MAX PRIORITY', '#1e293b', '#ff6b00', '#facc15');
    const wantedLeft = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1.25),
      new THREE.MeshBasicMaterial({ map: wantedLeftTex })
    );
    wantedLeft.position.set(-17.5, 4.2, -11.15);

    const wantedRightTex = makeTextSignTexture('TARGET: ORANGE', 'ANOMALY // PENCIL USER', '#1e293b', '#38bdf8', '#ffffff');
    const wantedRight = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1.25),
      new THREE.MeshBasicMaterial({ map: wantedRightTex })
    );
    wantedRight.position.set(17.5, 4.2, -11.15);
    this.group.add(wantedLeft, wantedRight);

    // 8. Two Rocket Corp Hover-Bikes parked on Left & Right Deck (from AvA Season 3 "Wanted")
    const bikeLeft = this.createRocketCorpHoverBike3D(1);
    bikeLeft.position.set(-22.5, 0, -8.6);
    const bikeRight = this.createRocketCorpHoverBike3D(-1);
    bikeRight.position.set(22.5, 0, -8.6);
    this.group.add(bikeLeft, bikeRight);
  },
};
