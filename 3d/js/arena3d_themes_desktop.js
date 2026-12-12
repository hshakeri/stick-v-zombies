// ============================================================================
// The 3D arena's desktop-app and Rocket Corp stage builders: Chrome, YouTube,
// Spotify, Slides, the Rocket Corp exterior and facility, and their props.
//
// Split out of arena3d.js: these are Arena3DBuilder methods (they use `this`),
// written as an object that arena3d.js mixes onto the class prototype.
// ============================================================================
import * as THREE from '../lib/three.module.min.js';
import { getVoxelTexture } from './textures3d.js?v=11.2';
import { StickRig3D } from './models3d.js?v=11.8';
import {
  makeTextSignTexture
} from './arena3d_shared.js?v=1.5';

export const DESKTOP_THEME_BUILDERS = {
  buildYouTubeStudioArena() {
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.42, metalness: 0.35 });
    const redGlow = new THREE.MeshStandardMaterial({
      color: 0xff0033,
      emissive: 0xff0033,
      emissiveIntensity: 0.72,
      roughness: 0.28
    });
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xf8fafc,
      emissiveIntensity: 0.35,
      roughness: 0.2
    });

    // 1. Center Monumental 3D YouTube Play Button Sculpture
    const monument = new THREE.Group();
    monument.position.set(0, 0, -10.8);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.85, 2.4), darkMat);
    plinth.position.y = 0.42;
    const playBlock = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.2, 1.15), redGlow);
    playBlock.position.y = 3.2;
    playBlock.castShadow = true;

    const triangleGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.42, 3);
    const playPrism = new THREE.Mesh(triangleGeo, whiteMat);
    playPrism.rotation.x = Math.PI / 2;
    playPrism.rotation.y = Math.PI / 2;
    playPrism.position.set(0.15, 3.2, 0.55);

    const subSignTex = makeTextSignTexture('SUBSCRIBE // 10M', 'YOUTUBE STUDIO ARENA', '#09090b', '#ff0033', '#ffffff');
    const subSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 1.05),
      new THREE.MeshBasicMaterial({ map: subSignTex })
    );
    subSign.position.set(0, 5.95, 0.2);

    monument.add(plinth, playBlock, playPrism, subSign);
    this.youtubePlayMonument = { root: monument, playPrism };
    this.group.add(monument);

    // 2. Creator Award Columns (Silver, Gold, Diamond Play Plaques)
    const awardSpecs = [
      { x: -23.5, col: 0xcbd5e1, h: 6.2 },
      { x: -13.5, col: 0xfacc15, h: 7.4 },
      { x: 13.5, col: 0x38bdf8, h: 7.4 },
      { x: 23.5, col: 0xff0033, h: 6.2 }
    ];
    for (let i = 0; i < awardSpecs.length; i++) {
      const sp = awardSpecs[i];
      const colGroup = new THREE.Group();
      colGroup.position.set(sp.x, 0, -11.6);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.1, sp.h, 1.8), darkMat);
      pillar.position.y = sp.h * 0.5;
      pillar.castShadow = true;
      const plaqueMat = new THREE.MeshStandardMaterial({
        color: sp.col,
        emissive: sp.col,
        emissiveIntensity: 0.45,
        metalness: 0.65,
        roughness: 0.22
      });
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 0.35), plaqueMat);
      plaque.position.set(0, sp.h - 1.2, 0.9);
      colGroup.add(pillar, plaque);
      this.group.add(colGroup);
    }
  },

  buildChromeBrowserArena() {
    const slateMat = new THREE.MeshStandardMaterial({ color: 0x292a2d, roughness: 0.45, metalness: 0.3 });
    const dinoMat = new THREE.MeshStandardMaterial({ color: 0xbdc1c6, roughness: 0.55 });
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.6 });
    const googleHex = [0x4285f4, 0xea4335, 0xfbbc05, 0x34a853];

    // 1. Center Spinning 4-Color Google Chrome Ring Sculpture
    const logoGroup = new THREE.Group();
    logoGroup.position.set(0, 4.6, -10.8);
    const outerArcs = [0xea4335, 0xfbbc05, 0x34a853];
    for (let s = 0; s < 3; s++) {
      const arcMat = new THREE.MeshStandardMaterial({
        color: outerArcs[s],
        emissive: outerArcs[s],
        emissiveIntensity: 0.45,
        roughness: 0.28
      });
      const arcMesh = new THREE.Mesh(
        new THREE.TorusGeometry(2.55, 0.52, 12, 24, (Math.PI * 2) / 3 - 0.08),
        arcMat
      );
      arcMesh.rotation.z = (s * Math.PI * 2) / 3;
      logoGroup.add(arcMesh);
    }
    const whiteRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.22, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
    );
    const blueCore = new THREE.Mesh(
      new THREE.SphereGeometry(1.22, 18, 18),
      new THREE.MeshStandardMaterial({ color: 0x4285f4, emissive: 0x4285f4, emissiveIntensity: 0.55, roughness: 0.25 })
    );
    logoGroup.add(whiteRing, blueCore);
    this.chromeLogoGroup = logoGroup;
    this.group.add(logoGroup);

    // 2. Iconic 3D Voxel Chrome Offline T-Rex Dino + Desert Cacti
    const dino = new THREE.Group();
    dino.position.set(-18.5, 0, -9.8);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.9), dinoMat);
    head.position.set(0.45, 2.75, 0);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.45, 0.85), dinoMat);
    torso.position.set(0, 1.55, 0);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.65), dinoMat);
    tail.position.set(-0.95, 1.65, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 0.45), dinoMat);
    arm.position.set(0.82, 1.85, 0);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.85, 0.38), dinoMat);
    legL.position.set(-0.28, 0.42, 0.18);
    const legR = legL.clone();
    legR.position.set(0.32, 0.42, -0.18);
    dino.add(head, torso, tail, arm, legL, legR);
    this.group.add(dino);

    for (const cx of [-11.5, 13.5, 20.5]) {
      const cactus = new THREE.Group();
      cactus.position.set(cx, 0, -9.8);
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.3, 0.48), cactusMat);
      stem.position.y = 1.15;
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.36, 0.36), cactusMat);
      armL.position.set(-0.5, 1.35, 0);
      const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.75, 0.36), cactusMat);
      tipL.position.set(-0.78, 1.72, 0);
      const armR = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.36, 0.36), cactusMat);
      armR.position.set(0.5, 1.1, 0);
      const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.75, 0.36), cactusMat);
      tipR.position.set(0.78, 1.48, 0);
      cactus.add(stem, armL, tipL, armR, tipR);
      this.group.add(cactus);
    }

    // 3. Four Google-Colored Browser Tab Pillars
    const tabXs = [-25.5, -8.5, 8.5, 25.5];
    for (let i = 0; i < 4; i++) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(2.0, 5.8, 1.6), slateMat);
      col.position.set(tabXs[i], 2.9, -11.8);
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 0.42, 1.75),
        new THREE.MeshStandardMaterial({ color: googleHex[i], emissive: googleHex[i], emissiveIntensity: 0.65 })
      );
      cap.position.set(tabXs[i], 6.0, -11.8);
      this.group.add(col, cap);
    }
  },

  buildSpotifyPlayerArena() {
    const matteDark = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.5, metalness: 0.3 });
    const greenGlow = new THREE.MeshStandardMaterial({
      color: 0x1db954,
      emissive: 0x1db954,
      emissiveIntensity: 0.78,
      roughness: 0.25
    });
    const peakGlow = new THREE.MeshStandardMaterial({
      color: 0x86efac,
      emissive: 0x4ade80,
      emissiveIntensity: 0.85,
      roughness: 0.2
    });

    // 1. Live Animated 12-Bar 3D Audio Spectrum Equalizer Wall
    this.spotifyEqualizerBars = [];
    for (let i = 0; i < 12; i++) {
      const bx = -22 + i * 4.0;
      const barRoot = new THREE.Group();
      barRoot.position.set(bx, 0.1, -11.6);
      const pedestal = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.4, 1.5), matteDark);
      pedestal.position.y = 0.2;
      const barMesh = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 1.2), greenGlow);
      barMesh.position.y = 0.9;
      const capMesh = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.28, 1.3), peakGlow);
      capMesh.position.y = 1.65;
      barRoot.add(pedestal, barMesh, capMesh);
      this.group.add(barRoot);
      this.spotifyEqualizerBars.push({ barMesh, capMesh, index: i });
    }

    // 2. Center Spinning 3D Vinyl Turntable Plinth
    const deck = new THREE.Group();
    deck.position.set(0, 0, -8.6);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 5.2), matteDark);
    plinth.position.y = 0.32;
    const vinylGroup = new THREE.Group();
    vinylGroup.position.set(0, 0.74, 0);
    const vinylDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(2.25, 2.25, 0.14, 28),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.22, metalness: 0.6 })
    );
    const vinylLabel = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.17, 20), greenGlow);
    const grooveMarker = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.19, 1.9), peakGlow);
    grooveMarker.position.z = 0.95;
    vinylGroup.add(vinylDisc, vinylLabel, grooveMarker);
    deck.add(plinth, vinylGroup);
    this.spotifyVinylDisc = vinylGroup;
    this.group.add(deck);
  },

  buildSlidesPresentationArena() {
    const whiteCardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.08 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbc04,
      emissive: 0xd97706,
      emissiveIntensity: 0.38,
      roughness: 0.3
    });
    const handleBlueMat = new THREE.MeshStandardMaterial({
      color: 0x4285f4,
      emissive: 0x4285f4,
      emissiveIntensity: 0.55
    });

    // 1. Left 3D Presentation Slide Easel with Free-Transform Handles (□)
    const easel = new THREE.Group();
    easel.position.set(-15.5, 0, -10.8);
    const board = new THREE.Mesh(new THREE.BoxGeometry(10.5, 6.2, 0.65), whiteCardMat);
    board.position.y = 3.8;
    board.castShadow = true;
    const header = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.85, 0.72), goldMat);
    header.position.y = 6.5;
    easel.add(board, header);

    for (const [hx, hy] of [[-5.25, 0.7], [5.25, 0.7], [-5.25, 6.9], [5.25, 6.9]]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.85), handleBlueMat);
      handle.position.set(hx, hy, 0);
      easel.add(handle);
    }
    this.group.add(easel);

    // 2. Right 3D Live Rising 4-Color Google Bar-Chart Monument
    const chartPlinth = new THREE.Group();
    chartPlinth.position.set(14.5, 0, -10.8);
    const base = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.6, 2.4), whiteCardMat);
    base.position.y = 0.3;
    chartPlinth.add(base);

    const chartColors = [0x4285f4, 0xea4335, 0xfbbc04, 0x34a853];
    const baseHeights = [3.6, 5.2, 4.4, 6.4];
    this.slidesChartBars = [];
    for (let i = 0; i < 4; i++) {
      const colMat = new THREE.MeshStandardMaterial({
        color: chartColors[i],
        emissive: chartColors[i],
        emissiveIntensity: 0.28,
        roughness: 0.32
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.0, 1.6), colMat);
      const bx = -4.2 + i * 2.8;
      bar.scale.y = baseHeights[i];
      bar.position.set(bx, 0.6 + baseHeights[i] * 0.5, 0);
      bar.castShadow = true;
      chartPlinth.add(bar);
      this.slidesChartBars.push({ bar, baseH: baseHeights[i], index: i });
    }
    this.group.add(chartPlinth);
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
