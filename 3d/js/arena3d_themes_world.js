// ============================================================================
// The 3D arena's Minecraft-world stage builders: overworld, ice caves,
// Ancient City, Far Lands, desert pyramid, Stronghold, Pale Garden, The Sift,
// the AvA8 lake and the biome columns.
//
// Split out of arena3d.js: these are Arena3DBuilder methods (they use `this`),
// written as an object that arena3d.js mixes onto the class prototype.
// ============================================================================
import * as THREE from '../lib/three.module.min.js';
import { getVoxelTexture, getThemeFloorTextureKey } from './textures3d.js?v=11.3';
import {
  disposeHierarchy,
  makeTextSignTexture
} from './arena3d_shared.js?v=2.2';

export const WORLD_THEME_BUILDERS = {
  buildAncientCityRuins() {
    const deepslateTex = getVoxelTexture('deepslate_tiles', 4, 4);
    deepslateTex.isShared = true;
    const reinforcedTex = getVoxelTexture('reinforced_deepslate', 6, 2);
    reinforcedTex.isShared = true;
    const sculkTex = getVoxelTexture('sculk', 3, 3);
    sculkTex.isShared = true;

    const deepslateMat = new THREE.MeshStandardMaterial({
      map: deepslateTex,
      roughness: 0.65,
      metalness: 0.15
    });
    const reinforcedMat = new THREE.MeshStandardMaterial({
      map: reinforcedTex,
      roughness: 0.45,
      metalness: 0.25
    });
    const sculkPatchMat = new THREE.MeshStandardMaterial({
      map: sculkTex,
      emissive: new THREE.Color(0x0891b2),
      emissiveIntensity: 0.55,
      roughness: 0.5
    });
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3c4,
      roughness: 0.45
    });
    const soulCyanGlow = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: new THREE.Color(0x06b6d4),
      emissiveIntensity: 0.95,
      roughness: 0.2
    });

    // 1. Center Reinforced Deepslate Ancient City Portal Monument (Warden-head silhouette!)
    const portalMonument = new THREE.Group();
    portalMonument.name = 'ancientCityCenterPortal';
    portalMonument.position.set(0, 0, -11.4);

    // Stepped Deepslate Altar Dais
    const daisLower = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.75, 3.6), deepslateMat);
    daisLower.position.y = 0.38;
    const daisUpper = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.65, 2.8), deepslateMat);
    daisUpper.position.y = 1.05;
    portalMonument.add(daisLower, daisUpper);

    // Wide Rectangular Reinforced Deepslate Frame
    const frameBottom = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.15, 1.65), reinforcedMat);
    frameBottom.position.y = 1.95;
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.25, 1.65), reinforcedMat);
    frameTop.position.y = 9.35;
    const frameLeft = new THREE.Mesh(new THREE.BoxGeometry(1.45, 6.25, 1.65), reinforcedMat);
    frameLeft.position.set(-6.88, 5.65, 0);
    const frameRight = frameLeft.clone();
    frameRight.position.set(6.88, 5.65, 0);

    // Iconic Warden-Ear Stone Flanges atop the Center Portal Frame
    const earFlangeL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.55, 1.35), deepslateMat);
    earFlangeL.position.set(-7.6, 10.45, 0);
    earFlangeL.rotation.z = 0.24;
    const earTipL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 1.4), soulCyanGlow);
    earTipL.position.set(-8.55, 11.15, 0);
    const earFlangeR = earFlangeL.clone();
    earFlangeR.position.set(7.6, 10.45, 0);
    earFlangeR.rotation.z = -0.24;
    const earTipR = earTipL.clone();
    earTipR.position.set(8.55, 11.15, 0);

    // Shimmering Deep Dark Soul Veil inside the Giant Portal
    const veilMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide
    });
    const portalVeil = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 6.15), veilMat);
    portalVeil.position.set(0, 5.65, 0);
    const portalEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(12.3, 6.2, 0.4)),
      new THREE.LineBasicMaterial({ color: 0x22d3ee })
    );
    portalEdges.position.set(0, 5.65, 0);

    const plaqueTex = makeTextSignTexture('ANCIENT CITY // DEEP DARK', 'REINFORCED DEEPSLATE SANCTUM', '#06141f', '#22d3ee', '#67e8f9');
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 1.05),
      new THREE.MeshBasicMaterial({ map: plaqueTex })
    );
    plaque.position.set(0, 10.45, 0.9);

    portalMonument.add(
      frameBottom, frameTop, frameLeft, frameRight,
      earFlangeL, earTipL, earFlangeR, earTipR,
      portalVeil, portalEdges, plaque
    );
    this.ancientCityCenterPortal = { root: portalMonument, veilMat, earTipL, earTipR };
    this.group.add(portalMonument);

    // 2. Four Ruined Deepslate Watchtowers with Sculk Growth & Soul Fire Braziers
    const towerXs = [-25.5, -15.5, 15.5, 25.5];
    towerXs.forEach((tx, idx) => {
      const h = idx % 2 === 0 ? 9.4 : 8.2;
      const tower = new THREE.Group();
      tower.position.set(tx, 0, -11.6);

      const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.5, h, 2.5), deepslateMat);
      shaft.position.y = h / 2;
      shaft.castShadow = true;
      tower.add(shaft);

      const sculkWrap = new THREE.Mesh(new THREE.BoxGeometry(2.68, 2.2, 2.68), sculkPatchMat);
      sculkWrap.position.y = 1.1;
      tower.add(sculkWrap);

      // Soul Fire Brazier Basin & Cyan Flame atop each tower
      const basin = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.65, 2.9), reinforcedMat);
      basin.position.y = h + 0.32;
      const soulFlame = new THREE.Mesh(new THREE.ConeGeometry(0.88, 1.85, 5), soulCyanGlow);
      soulFlame.position.y = h + 1.45;
      tower.add(basin, soulFlame);
      this.floatingProps.push(soulFlame);

      this.group.add(tower);
    });

    // 3. Ruined Deepslate Bridges & Hanging Soul Lanterns between Outer & Inner Towers
    [-20.5, 20.5].forEach((bx) => {
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.85, 1.4), deepslateMat);
      bridge.position.set(bx, 7.6, -11.6);
      this.group.add(bridge);

      const lanternGroup = new THREE.Group();
      lanternGroup.position.set(bx, 5.85, -11.2);
      const chain = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.4, 0.14), deepslateMat);
      chain.position.y = 0.95;
      const lanternCap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.2, 0.76), deepslateMat);
      lanternCap.position.y = 0.28;
      const lanternCore = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.68, 0.58), soulCyanGlow);
      lanternCore.position.y = -0.15;
      lanternGroup.add(chain, lanternCap, lanternCore);
      this.group.add(lanternGroup);
      this.floatingProps.push(lanternGroup);
    });

    // 4. Sculk Shriekers & Waving Sculk Sensors along the Cavern Edge
    [-10.2, -4.6, 4.6, 10.2].forEach((sx, idx) => {
      const prop = new THREE.Group();
      prop.position.set(sx, 0, -8.8);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.68, 1.35), sculkPatchMat);
      base.position.y = 0.34;
      prop.add(base);

      if (idx % 2 === 0) {
        // Sculk Shrieker: 4 curved bone jaw-horns + glowing cyan soul ring
        for (const cx of [-0.46, 0.46]) {
          for (const cz of [-0.46, 0.46]) {
            const horn = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.24), boneMat);
            horn.position.set(cx, 0.92, cz);
            prop.add(horn);
          }
        }
        const soulRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.08, 8, 14), soulCyanGlow);
        soulRing.rotation.x = Math.PI / 2;
        soulRing.position.y = 0.78;
        prop.add(soulRing);
        this.floatingProps.push(soulRing);
      } else {
        // Sculk Sensor: 4 waving bioluminescent cyan tendrils
        const tendrilCluster = new THREE.Group();
        tendrilCluster.position.y = 0.68;
        for (const cx of [-0.38, 0.38]) {
          for (const cz of [-0.38, 0.38]) {
            const tendril = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.16), soulCyanGlow);
            tendril.position.set(cx, 0.28, cz);
            tendril.rotation.z = cx > 0 ? -0.25 : 0.25;
            tendrilCluster.add(tendril);
          }
        }
        prop.add(tendrilCluster);
        this.floatingProps.push(tendrilCluster);
      }
      this.group.add(prop);
    });
  },

  buildPaleGardenGrove() {
    const oakTex = getVoxelTexture('pale_oak_log', 1, 3);
    oakTex.isShared = true;
    const leavesTex = getVoxelTexture('pale_oak_leaves', 2, 2);
    leavesTex.isShared = true;
    const mossTex = getVoxelTexture('pale_moss', 2, 1);
    mossTex.isShared = true;
    const heartTex = getVoxelTexture('creaking_heart', 1, 1);
    heartTex.isShared = true;

    const oakMat = new THREE.MeshStandardMaterial({
      map: oakTex,
      roughness: 0.72,
      metalness: 0.08
    });
    const leavesMat = new THREE.MeshStandardMaterial({
      map: leavesTex,
      roughness: 0.78
    });
    const mossMat = new THREE.MeshStandardMaterial({
      map: mossTex,
      roughness: 0.85
    });
    const hangingMossMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.9
    });
    const resinGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: new THREE.Color(0xf97316),
      emissiveIntensity: 0.92,
      roughness: 0.25
    });
    const heartMat = new THREE.MeshStandardMaterial({
      map: heartTex,
      emissive: new THREE.Color(0xf97316),
      emissiveIntensity: 0.85,
      roughness: 0.35
    });

    // 1. Center Gnarled Ancient Pale Oak & Suspended Creaking Heart Shrine
    const shrine = new THREE.Group();
    shrine.name = 'paleGardenHeartShrine';
    shrine.position.set(0, 0, -11.4);

    // Moss-covered root mound
    const rootMound = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.75, 3.4), mossMat);
    rootMound.position.y = 0.38;
    const rootStep = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.62, 2.6), oakMat);
    rootStep.position.y = 0.98;
    shrine.add(rootMound, rootStep);

    // Twin gnarled Pale Oak trunks arching around the glowing Creaking Heart cavity
    const trunkL = new THREE.Mesh(new THREE.BoxGeometry(1.75, 7.6, 1.75), oakMat);
    trunkL.position.set(-2.65, 4.4, 0);
    trunkL.rotation.z = -0.14;
    const trunkR = new THREE.Mesh(new THREE.BoxGeometry(1.75, 7.6, 1.75), oakMat);
    trunkR.position.set(2.65, 4.4, 0);
    trunkR.rotation.z = 0.14;
    const boughArch = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.45, 1.85), oakMat);
    boughArch.position.set(0, 8.15, 0);

    // Wide Pale Oak Leaf Canopy & Hanging Pale Moss Drapes
    const mainCanopy = new THREE.Mesh(new THREE.BoxGeometry(13.6, 2.6, 3.8), leavesMat);
    mainCanopy.position.set(0, 9.85, 0);
    const upperCanopy = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.8, 3.0), leavesMat);
    upperCanopy.position.set(0, 11.55, 0);
    shrine.add(trunkL, trunkR, boughArch, mainCanopy, upperCanopy);

    for (const mx of [-5.2, -3.6, 3.6, 5.2]) {
      const mossStrand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.6, 0.22), hangingMossMat);
      mossStrand.position.set(mx, 7.35, 1.1);
      shrine.add(mossStrand);
      this.floatingProps.push(mossStrand);
    }

    // Glowing Resin Clump Bark Veins leading into the Creaking Heart
    for (const vx of [-1.85, 1.85]) {
      const vein = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 0.28), resinGlowMat);
      vein.position.set(vx, 4.85, 0.82);
      vein.rotation.z = vx < 0 ? -0.22 : 0.22;
      shrine.add(vein);
    }

    // Central Pulsing Creaking Heart Block & Resin Aura Ring
    const heartMesh = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.15, 2.15), heartMat);
    heartMesh.position.set(0, 5.15, 0.15);
    const resinRing = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.11, 8, 22), resinGlowMat);
    resinRing.position.set(0, 5.15, 0.2);

    const plaqueTex = makeTextSignTexture('PALE GARDEN // CREAKING HEART', "DON'T BLINK · SHATTER THE PUPPET", '#181b20', '#fb923c', '#f8fafc');
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(5.0, 1.05),
      new THREE.MeshBasicMaterial({ map: plaqueTex })
    );
    plaque.position.set(0, 10.25, 1.98);

    shrine.add(heartMesh, resinRing, plaque);
    this.paleGardenHeartShrine = { root: shrine, heartMesh, heartMat, resinRing };
    this.group.add(shrine);

    // 2. Six Haunted Twisted Pale Oak Trees with Hanging Moss Curtains
    const treeXs = [-25.5, -17.0, -9.2, 9.2, 17.0, 25.5];
    treeXs.forEach((tx, idx) => {
      const h = 7.4 + (idx % 3) * 1.35;
      const tree = new THREE.Group();
      tree.position.set(tx, 0, -11.8);

      const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.85, h, 1.85), oakMat);
      trunk.position.y = h / 2;
      trunk.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.05;
      trunk.castShadow = true;

      const mossBase = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.85, 2.35), mossMat);
      mossBase.position.y = 0.42;

      const crown = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.35, 3.6), leavesMat);
      crown.position.y = h + 0.95;

      const limbDir = tx < 0 ? 1 : -1;
      const limb = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 0.65), oakMat);
      limb.position.set(limbDir * 1.45, h - 1.1, 0.45);
      limb.rotation.z = limbDir * 0.22;

      const drape = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.15, 0.2), hangingMossMat);
      drape.position.set(limbDir * 2.15, h - 2.25, 0.45);
      this.floatingProps.push(drape);

      // Subtle orange resin sap knot on alternate Pale Oaks
      if (idx % 2 === 1) {
        const resinKnot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.24), resinGlowMat);
        resinKnot.position.set(0, h * 0.52, 0.92);
        tree.add(resinKnot);
      }

      tree.add(trunk, mossBase, crown, limb, drape);
      this.group.add(tree);
    });

    // 3. Open Eyeblossom Flower Clusters Glowing in the Pale Moss
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.8 });
    const petalMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.6 });
    [-12.8, -5.6, 5.6, 12.8].forEach((fx) => {
      const cluster = new THREE.Group();
      cluster.position.set(fx, 0, -8.7);
      const patch = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 1.3), mossMat);
      patch.position.y = 0.14;
      cluster.add(patch);

      for (const ox of [-0.38, 0.36]) {
        const stemH = ox < 0 ? 0.72 : 0.92;
        const stem = new THREE.Mesh(new THREE.BoxGeometry(0.12, stemH, 0.12), stemMat);
        stem.position.set(ox, stemH / 2 + 0.2, 0);
        const petals = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), petalMat);
        petals.position.set(ox, stemH + 0.24, 0);
        const eyePupil = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), resinGlowMat);
        eyePupil.position.set(ox, stemH + 0.32, 0.04);
        cluster.add(stem, petals, eyePupil);
      }
      this.group.add(cluster);
    });
  },

  buildAvA8ShowdownLake() {
    const slateTex = getVoxelTexture('deepslate_tiles', 4, 4);
    slateTex.isShared = true;
    const slateMat = new THREE.MeshStandardMaterial({ map: slateTex, roughness: 0.78 });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72 });
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.32,
      roughness: 0.18,
      metalness: 0.15,
      transparent: true,
      opacity: 0.86
    });
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.82 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
    const viraGlowMat = new THREE.MeshStandardMaterial({
      color: 0xff1744,
      emissive: 0xff1744,
      emissiveIntensity: 0.9,
      roughness: 0.25
    });

    // 1. Shimmering Outernet Lake Basin surrounding the rocky lakeshore arena
    const lakeSea = new THREE.Mesh(new THREE.PlaneGeometry(148, 96), waterMat);
    lakeSea.rotation.x = -Math.PI / 2;
    lakeSea.position.set(0, -1.15, 0);
    lakeSea.receiveShadow = true;
    this.group.add(lakeSea);

    // 2. Left High Waterfall Bluff + Cascading 3D Waterfall Curtain + Plunge Foam Pool
    const leftBluff = new THREE.Group();
    leftBluff.position.set(-14.5, 0, -11.4);
    const cliffBodyL = new THREE.Mesh(new THREE.BoxGeometry(16.5, 9.6, 3.6), slateMat);
    cliffBodyL.position.y = 4.8;
    const turfCapL = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.55, 3.8), grassMat);
    turfCapL.position.y = 9.75;
    const waterfallSheet = new THREE.Mesh(new THREE.BoxGeometry(3.2, 9.5, 0.55), waterMat);
    waterfallSheet.position.set(3.4, 4.75, 1.9);
    const waterfallCore = new THREE.Mesh(new THREE.BoxGeometry(1.7, 9.55, 0.62), foamMat);
    waterfallCore.position.set(3.4, 4.75, 1.95);
    const plungePoolFoam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 0.28, 16), foamMat);
    plungePoolFoam.position.set(3.4, 0.14, 2.2);
    // Scorched TCO vs. TDL impact crater fissure on left cliff
    const craterVein = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.28, 0.3), viraGlowMat);
    craterVein.rotation.z = -0.35;
    craterVein.position.set(-3.2, 4.6, 1.85);
    leftBluff.add(cliffBodyL, turfCapL, waterfallSheet, waterfallCore, plungePoolFoam, craterVein);
    this.group.add(leftBluff);

    // 3. Right Cliff Bluff + Wrecked Dark Lord Cabin Shack + Subterranean ViraBot Bunker
    const rightBluff = new THREE.Group();
    rightBluff.position.set(14.5, 0, -11.4);
    const cliffBodyR = new THREE.Mesh(new THREE.BoxGeometry(16.5, 8.6, 3.6), slateMat);
    cliffBodyR.position.y = 4.3;
    const turfCapR = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.55, 3.8), grassMat);
    turfCapR.position.y = 8.75;

    // Wrecked wooden shack perched on the right cliff bluff
    const shackWalls = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 2.6), woodMat);
    shackWalls.position.set(-0.6, 10.0, 0.1);
    const roofHalfL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35, 2.9), roofMat);
    roofHalfL.rotation.z = 0.42;
    roofHalfL.position.set(-1.65, 11.35, 0.1);
    const roofHalfR = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.35, 2.9), roofMat);
    roofHalfR.rotation.z = -0.48;
    roofHalfR.position.set(0.55, 11.2, 0.1);
    const shackMonitor = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 0.2), viraGlowMat);
    shackMonitor.position.set(0.3, 10.0, 1.35);

    // Subterranean ViraBot Canister Pods recessed into the cliff rock below the shack
    for (let c = -1; c <= 1; c++) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.9, 12), viraGlowMat);
      pod.position.set(-0.6 + c * 1.45, 3.4, 1.85);
      rightBluff.add(pod);
    }

    rightBluff.add(cliffBodyR, turfCapR, shackWalls, roofHalfL, roofHalfR, shackMonitor);
    this.group.add(rightBluff);
  },

  buildOverworldProps() {
    const grassBlockMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture('grass_block', 3, 2),
      roughness: 0.65
    });
    const grassTopMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture('grass_top', 3, 3),
      roughness: 0.65
    });
    const cobbleMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture('cobblestone', 3, 3),
      roughness: 0.72
    });
    const oakPlanksMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture('oak_planks', 3, 3),
      roughness: 0.58
    });
    const oakLogMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture('oak_log', 1, 3),
      roughness: 0.62
    });
    const birchLogMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.55
    });
    const birchBarkMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.8
    });
    const leavesMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture('oak_leaves', 3, 3),
      roughness: 0.65
    });
    const craftingMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture('crafting_table', 1, 1),
      roughness: 0.52
    });
    const furnaceGlowMat = new THREE.MeshStandardMaterial({
      color: 0xff7b00,
      emissive: new THREE.Color(0xff5500),
      emissiveIntensity: 0.95,
      roughness: 0.3
    });

    // 1. Sparkling Overworld River Strip across the Valley Backplane
    const waterTex = getVoxelTexture('water_still', 18, 2);
    const waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0x38bdf8,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.86,
      roughness: 0.18,
      metalness: 0.25
    });
    const riverMesh = new THREE.Mesh(new THREE.BoxGeometry(58, 0.18, 3.2), waterMat);
    riverMesh.name = 'overworldRiverMesh';
    riverMesh.position.set(0, 0.06, -8.6);
    this.group.add(riverMesh);
    this.overworldWaterMesh = riverMesh;

    // Lily pads & sugar cane along the riverbank
    const caneMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.5 });
    const lilyMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 });
    [-19.5, -9.2, 8.8, 18.4].forEach((rx, idx) => {
      const lily = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.85), lilyMat);
      lily.position.set(rx, 0.17, -8.4 + (idx % 2) * 0.7);
      this.group.add(lily);

      const caneH = 1.9 + (idx % 2) * 0.65;
      const cane = new THREE.Mesh(new THREE.BoxGeometry(0.36, caneH, 0.36), caneMat);
      cane.position.set(rx + 1.2, caneH / 2, -6.85);
      this.group.add(cane);
    });

    // 2. Center-Back 3D Cobblestone & Oak Planks Village Blacksmith Cottage
    const cottage = new THREE.Group();
    cottage.name = 'overworldVillageHouse';
    cottage.position.set(0, 0, -11.3);

    const foundation = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.1, 4.2), cobbleMat);
    foundation.position.y = 0.55;
    const cabinWalls = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.6, 3.6), oakPlanksMat);
    cabinWalls.position.y = 2.9;
    cabinWalls.castShadow = true;

    // Cobblestone corner posts & forge chimney
    [-4.6, 4.6].forEach((px) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.8, 3.8), oakLogMat);
      post.position.set(px, 2.95, 0);
      cottage.add(post);
    });
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(2.1, 6.4, 2.2), cobbleMat);
    chimney.position.set(3.4, 3.6, -0.3);
    const furnaceFront = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.25), furnaceGlowMat);
    furnaceFront.position.set(3.4, 1.95, 0.86);

    // Stepped Pitched Oak Planks Roof
    [
      { w: 11.2, y: 5.05, d: 4.4 },
      { w: 8.8, y: 5.75, d: 3.9 },
      { w: 6.2, y: 6.45, d: 3.4 },
      { w: 3.4, y: 7.1, d: 2.9 }
    ].forEach((step) => {
      const roofTier = new THREE.Mesh(new THREE.BoxGeometry(step.w, 0.72, step.d), oakPlanksMat);
      roofTier.position.y = step.y;
      roofTier.castShadow = true;
      cottage.add(roofTier);
    });

    // Oak Door, Glowing Windows & Outdoor Crafting Table Bench
    const doorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 2.4, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 })
    );
    doorMesh.position.set(-0.6, 2.25, 1.82);

    const winMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color(0xfacc15),
      emissiveIntensity: 0.7,
      roughness: 0.2
    });
    const winL = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.15, 0.2), winMat);
    winL.position.set(-2.8, 2.95, 1.82);
    const winR = winL.clone();
    winR.position.set(1.45, 2.95, 1.82);

    const craftingBench = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.25, 1.25), craftingMat);
    craftingBench.name = 'overworldCraftingBench';
    craftingBench.position.set(-3.1, 1.72, 2.35);
    craftingBench.castShadow = true;

    cottage.add(foundation, cabinWalls, chimney, furnaceFront, doorMesh, winL, winR, craftingBench);
    this.group.add(cottage);

    // 3. Stepped Grass-Block Extreme Hills Terraces on West & East Flanks
    [-23.5, 23.5].forEach((hx, sideIdx) => {
      const hillGroup = new THREE.Group();
      hillGroup.position.set(hx, 0, -11.4);
      const lowerHill = new THREE.Mesh(new THREE.BoxGeometry(9.2, 2.2, 4.2), grassBlockMat);
      lowerHill.position.y = 1.1;
      const lowerCap = new THREE.Mesh(new THREE.BoxGeometry(9.24, 0.14, 4.24), grassTopMat);
      lowerCap.position.y = 2.22;
      const upperHill = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.0, 3.2), grassBlockMat);
      upperHill.position.set(sideIdx === 0 ? -1.1 : 1.1, 3.2, -0.3);
      const upperCap = new THREE.Mesh(new THREE.BoxGeometry(5.84, 0.14, 3.24), grassTopMat);
      upperCap.position.set(sideIdx === 0 ? -1.1 : 1.1, 4.22, -0.3);
      hillGroup.add(lowerHill, lowerCap, upperHill, upperCap);
      this.group.add(hillGroup);
    });

    // 4. Voxel Oak & Birch Trees across the Meadow
    const treeSpecs = [
      { x: -25.2, y: 4.2, z: -11.5, h: 3.6, birch: false },
      { x: -14.4, y: 0, z: -10.8, h: 4.4, birch: false },
      { x: -8.2, y: 0, z: -11.6, h: 3.9, birch: true },
      { x: 8.6, y: 0, z: -11.5, h: 4.2, birch: true },
      { x: 14.8, y: 0, z: -10.6, h: 4.6, birch: false },
      { x: 24.8, y: 4.2, z: -11.5, h: 3.8, birch: true }
    ];
    treeSpecs.forEach((spec) => {
      const tree = new THREE.Group();
      tree.position.set(spec.x, spec.y, spec.z);
      const trunk = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, spec.h, 0.95),
        spec.birch ? birchLogMat : oakLogMat
      );
      trunk.position.y = spec.h / 2;
      trunk.castShadow = true;
      tree.add(trunk);

      if (spec.birch) {
        for (let b = 0; b < 3; b++) {
          const notch = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.18, 0.98), birchBarkMat);
          notch.position.y = 0.8 + b * 1.1;
          tree.add(notch);
        }
      }

      const canopyLower = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.6, 3.8), leavesMat);
      canopyLower.position.y = spec.h + 0.35;
      canopyLower.castShadow = true;
      const canopyMid = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.3, 2.9), leavesMat);
      canopyMid.position.y = spec.h + 1.55;
      const canopyTop = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.95, 1.7), leavesMat);
      canopyTop.position.y = spec.h + 2.45;
      tree.add(canopyLower, canopyMid, canopyTop);
      this.group.add(tree);
    });

    // 5. Drifting White 3D Voxel Clouds Overhead
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xe0f2fe),
      emissiveIntensity: 0.25,
      roughness: 0.4,
      transparent: true,
      opacity: 0.92
    });
    const cloudSeeds = [
      { x: -22, y: 11.8, z: -9.5, w: 6.4, d: 2.6, speed: 0.55 },
      { x: -6, y: 12.6, z: -10.8, w: 8.2, d: 3.1, speed: 0.42 },
      { x: 11, y: 11.4, z: -9.2, w: 5.8, d: 2.4, speed: 0.62 },
      { x: 24, y: 12.3, z: -10.5, w: 7.2, d: 2.8, speed: 0.48 }
    ];
    this.overworldClouds = cloudSeeds.map((seed) => {
      const cloudGroup = new THREE.Group();
      cloudGroup.name = 'overworldVoxelCloud';
      const mainSlab = new THREE.Mesh(new THREE.BoxGeometry(seed.w, 0.72, seed.d), cloudMat);
      const lobe = new THREE.Mesh(new THREE.BoxGeometry(seed.w * 0.58, 0.65, seed.d * 0.72), cloudMat);
      lobe.position.set(seed.w * 0.14, 0.38, 0.2);
      cloudGroup.add(mainSlab, lobe);
      cloudGroup.position.set(seed.x, seed.y, seed.z);
      this.group.add(cloudGroup);
      return { mesh: cloudGroup, speed: seed.speed };
    });
  },

  buildStrongholdSanctum() {
    const stoneBrickTex = getVoxelTexture('stone_bricks', 3, 5);
    stoneBrickTex.isShared = true;
    const stoneSlabTex = getVoxelTexture('stone_bricks', 4, 2);
    stoneSlabTex.isShared = true;
    const oakPlanksTex = getVoxelTexture('oak_planks', 2, 3);
    oakPlanksTex.isShared = true;
    const portalFrameTex = getVoxelTexture('end_portal_frame', 1, 1);
    portalFrameTex.isShared = true;
    const portalVoidTex = getVoxelTexture('end_portal', 3, 3);
    portalVoidTex.isShared = true;

    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneBrickTex, roughness: 0.72 });
    const daisMat = new THREE.MeshStandardMaterial({ map: stoneSlabTex, roughness: 0.68 });
    const oakMat = new THREE.MeshStandardMaterial({ map: oakPlanksTex, roughness: 0.6 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.28 });
    const torchFlameMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color(0xf97316),
      emissiveIntensity: 0.95
    });

    // 1. Subterranean Vaulted Stone-Brick Pillars, Arched Lintels & Wall Torches
    const pillarXs = [-25.5, -15.5, -6.8, 6.8, 15.5, 25.5];
    pillarXs.forEach((px, idx) => {
      const colH = 8.4;
      const col = new THREE.Mesh(new THREE.BoxGeometry(2.1, colH, 2.1), stoneMat);
      col.position.set(px, colH / 2, -11.8);
      col.castShadow = true;
      col.receiveShadow = true;
      const capital = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 2.5), daisMat);
      capital.position.set(px, colH + 0.25, -11.8);

      // Wall torch sconce on inner face
      const stick = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.72, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 })
      );
      stick.position.set(px, 4.1, -10.55);
      stick.rotation.x = 0.28;
      const flame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.26), torchFlameMat);
      flame.position.set(px, 4.48, -10.42);

      this.group.add(col, capital, stick, flame);
      if (idx < pillarXs.length - 1) {
        const nextX = pillarXs[idx + 1];
        const span = nextX - px;
        const archBeam = new THREE.Mesh(new THREE.BoxGeometry(span, 0.95, 1.5), daisMat);
        archBeam.position.set((px + nextX) * 0.5, colH + 0.65, -11.8);
        this.group.add(archBeam);
      }
    });

    // 2. West Wing: Stronghold Library Two-Tier Oak Bookshelves + Enchanted Lectern
    const libraryGroup = new THREE.Group();
    libraryGroup.name = 'strongholdLibraryWing';
    libraryGroup.position.set(-20.4, 0, -10.5);
    const bookColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xeab308, 0xa855f7];
    [-2.4, 0, 2.4].forEach((bx, bIdx) => {
      const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(2.1, 4.6, 1.2), oakMat);
      caseMesh.position.set(bx, 2.3, 0);
      caseMesh.castShadow = true;
      libraryGroup.add(caseMesh);
      for (let shelf = 0; shelf < 3; shelf++) {
        for (let tome = 0; tome < 4; tome++) {
          const spine = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.82, 0.16),
            new THREE.MeshStandardMaterial({
              color: bookColors[(bIdx + shelf + tome) % bookColors.length],
              roughness: 0.5
            })
          );
          spine.position.set(bx - 0.62 + tome * 0.42, 0.95 + shelf * 1.35, 0.58);
          libraryGroup.add(spine);
        }
      }
    });
    this.group.add(libraryGroup);

    // 3. East Wing: Stronghold Wrought-Iron Prison Cell & Barred Doorway
    const prisonGroup = new THREE.Group();
    prisonGroup.name = 'strongholdPrisonCell';
    prisonGroup.position.set(20.4, 0, -10.4);
    const cellHeader = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.75, 1.4), daisMat);
    cellHeader.position.y = 4.55;
    const cellBase = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.45, 1.4), daisMat);
    cellBase.position.y = 0.22;
    prisonGroup.add(cellHeader, cellBase);
    for (let barIdx = -6; barIdx <= 6; barIdx++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.2, 6), ironMat);
      bar.position.set(barIdx * 0.48, 2.3, 0.42);
      prisonGroup.add(bar);
    }
    [1.45, 2.95].forEach((railY) => {
      const crossRail = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.12, 0.16), ironMat);
      crossRail.position.set(0, railY, 0.42);
      prisonGroup.add(crossRail);
    });
    this.group.add(prisonGroup);

    // 4. Centerpiece: Raised Stone-Brick Dais & 12-Block End Portal Ring with Lit Eyes of Ender
    const portalSanctum = new THREE.Group();
    portalSanctum.name = 'strongholdEndPortalSanctum';
    portalSanctum.position.set(0, 0, -5.6);

    const lowerStep = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.48, 6.8), daisMat);
    lowerStep.position.y = 0.24;
    const upperStep = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.48, 5.6), daisMat);
    upperStep.position.y = 0.72;
    portalSanctum.add(lowerStep, upperStep);

    const frameMat = new THREE.MeshStandardMaterial({
      map: portalFrameTex,
      roughness: 0.42,
      metalness: 0.18
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: new THREE.Color(0x14b8a6),
      emissiveIntensity: 0.95,
      roughness: 0.2
    });
    const riftMat = new THREE.MeshBasicMaterial({
      map: portalVoidTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.94
    });

    // 12 End Portal Frame Blocks (3 North, 3 South, 3 West, 3 East) + 12 Glowing Eyes of Ender
    const ringCoords = [
      [-1.1, -2.0], [0, -2.0], [1.1, -2.0],
      [-1.1, 2.0], [0, 2.0], [1.1, 2.0],
      [-2.0, -1.1], [-2.0, 0], [-2.0, 1.1],
      [2.0, -1.1], [2.0, 0], [2.0, 1.1]
    ];
    ringCoords.forEach(([rx, rz]) => {
      const fBlock = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.76, 0.96), frameMat);
      fBlock.position.set(rx, 1.34, rz);
      fBlock.castShadow = true;
      const eyeBlock = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.46), eyeMat);
      eyeBlock.position.set(rx, 1.84, rz);
      portalSanctum.add(fBlock, eyeBlock);
    });

    // Starry End Void Rift Plane inside the 12-block portal ring
    const riftMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 3.15), riftMat);
    riftMesh.name = 'strongholdEndRift';
    riftMesh.rotation.x = -Math.PI / 2;
    riftMesh.position.set(0, 1.56, 0);
    portalSanctum.add(riftMesh);

    const signTex = makeTextSignTexture('END PORTAL // 12/12 EYES', 'STRONGHOLD SANCTUM', '#0f172a', '#2dd4bf', '#ccfbf1');
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 1.1),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signBoard.position.set(0, 3.25, -2.2);
    portalSanctum.add(signBoard);

    this.strongholdEndPortal = { group: portalSanctum, eyeMat, riftMat, riftMesh };
    this.group.add(portalSanctum);
  },

  buildIceCavesCavern() {
    const packedIceTex = getVoxelTexture('packed_ice', 2, 4);
    packedIceTex.isShared = true;
    const blueIceTex = getVoxelTexture('blue_ice', 2, 3);
    blueIceTex.isShared = true;
    const snowTex = getVoxelTexture('snow_block', 3, 1);
    snowTex.isShared = true;

    const packedIceMat = new THREE.MeshStandardMaterial({
      map: packedIceTex,
      roughness: 0.22,
      metalness: 0.14
    });
    const blueIceMat = new THREE.MeshStandardMaterial({
      map: blueIceTex,
      roughness: 0.16,
      metalness: 0.22,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.35
    });
    const crystalGlowMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.18,
      transparent: true,
      opacity: 0.9
    });
    const snowMat = new THREE.MeshStandardMaterial({
      map: snowTex,
      roughness: 0.82
    });
    const frostRockMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.78
    });

    // 1. Subterranean Ice Cavern Vault Columns, Overhead Rib Arches & Hanging Icicles/Stalactites
    const archesGroup = new THREE.Group();
    archesGroup.name = 'iceCavesCeilingArches';
    const pillarXs = [-25.5, -16.2, -7.4, 7.4, 16.2, 25.5];
    pillarXs.forEach((px, idx) => {
      const colH = idx === 2 || idx === 3 ? 9.8 : 8.6;
      const col = new THREE.Mesh(new THREE.BoxGeometry(2.2, colH, 2.2), packedIceMat);
      col.position.set(px, colH / 2, -11.9);
      col.castShadow = true;
      col.receiveShadow = true;
      const baseRock = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.1, 2.8), frostRockMat);
      baseRock.position.set(px, 0.55, -11.9);
      const snowCap = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.38, 2.7), snowMat);
      snowCap.position.set(px, 1.24, -11.9);
      archesGroup.add(col, baseRock, snowCap);

      if (idx < pillarXs.length - 1) {
        const nextX = pillarXs[idx + 1];
        const span = nextX - px;
        const midX = (px + nextX) * 0.5;
        const archY = Math.max(colH, 8.8) + 0.55;
        const archBeam = new THREE.Mesh(new THREE.BoxGeometry(span + 0.6, 1.15, 2.1), packedIceMat);
        archBeam.position.set(midX, archY, -11.9);
        archesGroup.add(archBeam);

        // Hanging stepped crystalline icicle stalactites descending from ceiling rib
        for (let s = -1; s <= 1; s++) {
          const sx = midX + s * (span * 0.26);
          const icicleLen = s === 0 ? 2.8 : 1.9;
          const icicle = new THREE.Mesh(
            new THREE.ConeGeometry(s === 0 ? 0.48 : 0.34, icicleLen, 4),
            s === 0 ? crystalGlowMat : blueIceMat
          );
          icicle.rotation.x = Math.PI;
          icicle.position.set(sx, archY - 0.55 - icicleLen * 0.5, -11.2 + (s === 0 ? 0.4 : 0));
          archesGroup.add(icicle);
        }
      }
    });
    this.group.add(archesGroup);

    // 2. Centerpiece: Giant Glowing Blue Ice Crystal Spire & Frozen Waterfall Shrine
    const crystalShrine = new THREE.Group();
    crystalShrine.name = 'iceCavesCrystalShrine';
    crystalShrine.position.set(0, 0, -10.2);

    const shrineBase = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.72, 4.4), packedIceMat);
    shrineBase.position.y = 0.36;
    const snowTrim = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.26, 4.8), snowMat);
    snowTrim.position.y = 0.76;
    crystalShrine.add(shrineBase, snowTrim);

    // Frozen waterfall ice columns cascading behind the crystal core
    [-2.4, -1.1, 1.1, 2.4].forEach((fx, fIdx) => {
      const fh = fIdx === 1 || fIdx === 2 ? 7.6 : 5.8;
      const fall = new THREE.Mesh(new THREE.BoxGeometry(1.15, fh, 1.0), fIdx % 2 === 0 ? packedIceMat : blueIceMat);
      fall.position.set(fx, fh * 0.5 + 0.6, -1.15);
      crystalShrine.add(fall);
    });

    // Central faceted glowing Blue Ice Crystal Spire
    const coreSpire = new THREE.Mesh(new THREE.OctahedronGeometry(1.85, 0), crystalGlowMat);
    coreSpire.scale.set(0.85, 2.4, 0.85);
    coreSpire.position.set(0, 4.5, 0.2);
    coreSpire.castShadow = true;
    const shardL = new THREE.Mesh(new THREE.ConeGeometry(0.68, 3.6, 5), blueIceMat);
    shardL.position.set(-1.95, 2.5, 0.45);
    shardL.rotation.z = 0.26;
    const shardR = new THREE.Mesh(new THREE.ConeGeometry(0.68, 3.6, 5), blueIceMat);
    shardR.position.set(1.95, 2.5, 0.45);
    shardR.rotation.z = -0.26;
    const signTex = makeTextSignTexture('ICE CAVES // Y = -18', 'BLUE ICE CAVERN', '#082038', '#38bdf8', '#e0f2fe');
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 1.05),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signBoard.position.set(0, 8.6, 0.4);
    crystalShrine.add(coreSpire, shardL, shardR, signBoard);

    this.iceCavesCrystalShrine = { group: crystalShrine, coreSpire, crystalGlowMat };
    this.group.add(crystalShrine);

    // 3. West Wing: Frozen Glacier Stalagmites & Snowdrifts
    const westGlacier = new THREE.Group();
    westGlacier.name = 'iceCavesWestGlacier';
    westGlacier.position.set(-20.4, 0, -9.8);
    const driftBase = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.15, 3.4), snowMat);
    driftBase.position.y = 0.58;
    const driftTop = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.75, 2.5), snowMat);
    driftTop.position.set(-0.6, 1.5, -0.2);
    westGlacier.add(driftBase, driftTop);
    [
      { x: -2.1, h: 4.8, r: 0.72, mat: packedIceMat },
      { x: -0.4, h: 6.2, r: 0.84, mat: blueIceMat },
      { x: 1.4, h: 4.1, r: 0.62, mat: crystalGlowMat },
      { x: 2.6, h: 3.1, r: 0.48, mat: packedIceMat }
    ].forEach((sp) => {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(sp.r, sp.h, 4), sp.mat);
      spire.position.set(sp.x, sp.h * 0.5 + 0.85, 0.1);
      spire.castShadow = true;
      westGlacier.add(spire);
    });
    this.group.add(westGlacier);

    // 4. East Wing: Frozen Ice Tunnel Arch & Encased Glowing Crystal Monolith
    const eastTunnel = new THREE.Group();
    eastTunnel.name = 'iceCavesEastTunnel';
    eastTunnel.position.set(20.4, 0, -9.8);
    const tunnelL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 2.4), packedIceMat);
    tunnelL.position.set(-2.4, 2.6, 0);
    const tunnelR = tunnelL.clone();
    tunnelR.position.set(2.4, 2.6, 0);
    const tunnelTop = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.35, 2.6), packedIceMat);
    tunnelTop.position.set(0, 5.65, 0);
    const encasedIce = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 3.3, 1.8),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: new THREE.Color(0x0284c7),
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.68,
        roughness: 0.12
      })
    );
    encasedIce.position.set(0, 1.65, 0.1);
    const encasedCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), crystalGlowMat);
    encasedCore.position.set(0, 1.85, 0.1);
    eastTunnel.add(tunnelL, tunnelR, tunnelTop, encasedIce, encasedCore);
    this.group.add(eastTunnel);

    // 5. Drifting 3D Crystalline Snow / Frost Motes across the Glacial Cavern
    const moteGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const moteMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85 });
    this.iceCavesFrostMotes = Array.from({ length: 16 }, (_, idx) => {
      const mote = new THREE.Mesh(moteGeo, moteMat);
      mote.name = 'iceCavesFrostMote';
      const baseX = -26 + idx * 3.45;
      const startY = 2.0 + ((idx * 3.7) % 10.0);
      const baseZ = -9.5 + ((idx % 4) * 3.2);
      mote.position.set(baseX, startY, baseZ);
      this.group.add(mote);
      return {
        mesh: mote,
        baseX,
        speedY: 0.85 + (idx % 4) * 0.26,
        phase: idx * 0.9
      };
    });
  },

  buildDesertPyramidInterior() {
    const sandstoneTex = getVoxelTexture('sandstone', 3, 4);
    sandstoneTex.isShared = true;
    const chiseledTex = getVoxelTexture('chiseled_sandstone', 2, 2);
    chiseledTex.isShared = true;
    const orangeTerrTex = getVoxelTexture('terracotta_orange', 2, 2);
    orangeTerrTex.isShared = true;
    const blueTerrTex = getVoxelTexture('terracotta_blue', 1, 1);
    blueTerrTex.isShared = true;
    const goldTex = getVoxelTexture('gold_block', 1, 1);
    goldTex.isShared = true;
    const oakTex = getVoxelTexture('oak_planks', 2, 1);
    oakTex.isShared = true;

    const sandstoneMat = new THREE.MeshStandardMaterial({ map: sandstoneTex, roughness: 0.78 });
    const chiseledMat = new THREE.MeshStandardMaterial({ map: chiseledTex, roughness: 0.7 });
    const orangeTerrMat = new THREE.MeshStandardMaterial({ map: orangeTerrTex, roughness: 0.65 });
    const blueTerrMat = new THREE.MeshStandardMaterial({ map: blueTerrTex, roughness: 0.58 });
    const goldMat = new THREE.MeshStandardMaterial({ map: goldTex, roughness: 0.3, metalness: 0.65 });
    const chestMat = new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.68 });
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color(0xf97316),
      emissiveIntensity: 1.0
    });

    // 1. Sloped Stepped Inner Pyramid Sandstone Vault Walls converging toward the central apex skylight
    const vaultGroup = new THREE.Group();
    vaultGroup.name = 'desertPyramidVaultWalls';
    for (let step = 0; step < 5; step++) {
      const y = 1.2 + step * 2.25;
      const inset = step * 3.1;
      const tierH = 2.3;
      const leftTier = new THREE.Mesh(new THREE.BoxGeometry(5.6, tierH, 2.2), sandstoneMat);
      leftTier.position.set(-26.5 + inset, y, -12.3);
      const rightTier = new THREE.Mesh(new THREE.BoxGeometry(5.6, tierH, 2.2), sandstoneMat);
      rightTier.position.set(26.5 - inset, y, -12.3);
      const trimL = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.32, 2.3), orangeTerrMat);
      trimL.position.set(-26.5 + inset, y + tierH * 0.42, -12.22);
      const trimR = trimL.clone();
      trimR.position.set(26.5 - inset, y + tierH * 0.42, -12.22);
      vaultGroup.add(leftTier, rightTier, trimL, trimR);
    }

    // 6 Monumental Interior Chiseled Sandstone Pillars with Orange Terracotta Bands & Wall Torches
    const pillarXs = [-23.5, -14.8, -6.6, 6.6, 14.8, 23.5];
    this.desertPyramidFlames = [];
    pillarXs.forEach((px, idx) => {
      const colH = Math.abs(px) < 10 ? 10.2 : (Math.abs(px) < 18 ? 8.4 : 6.6);
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.0, colH, 2.0), sandstoneMat);
      shaft.position.set(px, colH * 0.5, -11.4);
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.24, 1.05, 2.24), orangeTerrMat);
      band.position.set(px, 2.6, -11.4);
      const capital = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.1, 2.45), chiseledMat);
      capital.position.set(px, colH - 0.35, -11.4);

      const torchStick = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.72, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 })
      );
      torchStick.position.set(px, 4.1, -10.25);
      torchStick.rotation.x = 0.28;
      const flame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.28), flameMat);
      flame.position.set(px, 4.5, -10.12);
      this.desertPyramidFlames.push({ mesh: flame, baseY: 4.5, phase: idx * 1.15 });

      vaultGroup.add(shaft, band, capital, torchStick, flame);
    });
    this.group.add(vaultGroup);

    // 2. Centerpiece: Iconic Minecraft Desert Temple Orange & Blue Terracotta Mosaic + Pharaoh Altar + Sunbeams!
    const sanctum = new THREE.Group();
    sanctum.name = 'desertPyramidCenterSanctum';
    sanctum.position.set(0, 0, -5.8);

    // Floor-inlaid Orange Terracotta Diamond Cross + Iconic Center Blue Terracotta Trap Tile
    const crossNS = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 6.2), orangeTerrMat);
    crossNS.position.set(0, 0.06, 0);
    const crossEW = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.12, 1.5), orangeTerrMat);
    crossEW.position.set(0, 0.06, 0);
    const diamondRing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.1, 4.2), orangeTerrMat);
    diamondRing.rotation.y = Math.PI / 4;
    diamondRing.position.set(0, 0.05, 0);
    const blueCenterTile = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 1.55), blueTerrMat);
    blueCenterTile.name = 'desertPyramidBlueTerracottaTile';
    blueCenterTile.position.set(0, 0.08, 0);
    sanctum.add(crossNS, crossEW, diamondRing, blueCenterTile);

    // Carved Chiseled Sandstone Hieroglyphic Shrine behind the mosaic
    const altarBase = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.9, 2.4), sandstoneMat);
    altarBase.position.set(0, 0.45, -4.4);
    const altarCore = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.2, 1.9), chiseledMat);
    altarCore.position.set(0, 3.0, -4.4);
    altarCore.castShadow = true;
    const altarCap = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.72, 2.3), orangeTerrMat);
    altarCap.position.set(0, 5.42, -4.4);
    const goldSunDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.25, 16), goldMat);
    goldSunDisc.rotation.x = Math.PI / 2;
    goldSunDisc.position.set(0, 3.4, -3.38);

    const signTex = makeTextSignTexture('DESERT PYRAMID', 'MIND THE BLUE TILE!', '#2a1608', '#f59e0b', '#fef3c7');
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 1.05),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signBoard.position.set(0, 6.75, -3.8);
    sanctum.add(altarBase, altarCore, altarCap, goldSunDisc, signBoard);

    // Volumetric Golden Sunbeams streaming down from the Pyramid Apex Skylight
    this.desertPyramidSunbeams = [-1.6, 0, 1.6].map((bx, bIdx) => {
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: bIdx === 1 ? 0.18 : 0.12,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const beam = new THREE.Mesh(new THREE.ConeGeometry(bIdx === 1 ? 2.4 : 1.5, 13.5, 12, 1, true), beamMat);
      beam.name = 'desertPyramidSunbeam';
      beam.position.set(bx, 6.8, -0.4);
      beam.rotation.z = bx * 0.06;
      sanctum.add(beam);
      return { mesh: beam, mat: beamMat, baseOpacity: bIdx === 1 ? 0.18 : 0.12, phase: bIdx * 1.4 };
    });
    this.group.add(sanctum);

    // 3. West Wing: Desert Temple Treasure Vault (Gold Blocks, Chests & Spilling Sand Mounds)
    const treasureVault = new THREE.Group();
    treasureVault.name = 'desertPyramidTreasureVault';
    treasureVault.position.set(-19.2, 0, -9.2);
    const chestBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 1.4), chestMat);
    chestBody.position.set(-1.3, 0.68, 0.2);
    const chestLatch = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.16), goldMat);
    chestLatch.position.set(-1.3, 0.88, 0.94);
    const goldStack1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), goldMat);
    goldStack1.position.set(1.2, 0.7, 0);
    const goldStack2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), goldMat);
    goldStack2.position.set(2.55, 0.65, -0.2);
    const goldStackTop = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.25, 1.25), goldMat);
    goldStackTop.position.set(1.85, 1.98, -0.1);
    treasureVault.add(chestBody, chestLatch, goldStack1, goldStack2, goldStackTop);
    this.group.add(treasureVault);

    // 4. East Wing: Gilded Pharaoh Sarcophagus & Burning Temple Braziers
    const sarcophagus = new THREE.Group();
    sarcophagus.name = 'desertPyramidSarcophagus';
    sarcophagus.position.set(19.2, 0, -9.2);
    const tombBase = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.65, 2.8), sandstoneMat);
    tombBase.position.y = 0.32;
    const coffin = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.25, 1.85), chiseledMat);
    coffin.position.y = 1.25;
    const goldLid = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, 1.5), goldMat);
    goldLid.position.y = 2.0;
    sarcophagus.add(tombBase, coffin, goldLid);
    [-2.8, 2.8].forEach((bx, bIdx) => {
      const bowl = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.95), orangeTerrMat);
      bowl.position.set(bx, 0.58, 0.4);
      const bFlame = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.75, 5), flameMat);
      bFlame.position.set(bx, 1.52, 0.4);
      this.desertPyramidFlames.push({ mesh: bFlame, baseY: 1.52, phase: 4.5 + bIdx * 1.7 });
      sarcophagus.add(bowl, bFlame);
    });
    this.group.add(sarcophagus);
  },

  buildFarLandsWall() {
    const farStoneTex = getVoxelTexture('far_lands_stone', 2, 3);
    farStoneTex.isShared = true;
    const cobbleTex = getVoxelTexture('cobblestone', 2, 2);
    cobbleTex.isShared = true;
    const grassBlockTex = getVoxelTexture('grass_block', 2, 1);
    grassBlockTex.isShared = true;
    const bedrockTex = getVoxelTexture('glitch_bedrock', 2, 2);
    bedrockTex.isShared = true;
    const oakLogTex = getVoxelTexture('oak_log', 1, 2);
    oakLogTex.isShared = true;
    const oakLeavesTex = getVoxelTexture('oak_leaves', 2, 2);
    oakLeavesTex.isShared = true;

    const farStoneMat = new THREE.MeshStandardMaterial({ map: farStoneTex, roughness: 0.72 });
    const cobbleMat = new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.8 });
    const grassMat = new THREE.MeshStandardMaterial({ map: grassBlockTex, roughness: 0.65 });
    const bedrockMat = new THREE.MeshStandardMaterial({
      map: bedrockTex,
      roughness: 0.45,
      emissive: new THREE.Color(0x581c87),
      emissiveIntensity: 0.25
    });
    const logMat = new THREE.MeshStandardMaterial({ map: oakLogTex, roughness: 0.78 });
    const leafMat = new THREE.MeshStandardMaterial({ map: oakLeavesTex, roughness: 0.68 });
    const magentaGlowMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: new THREE.Color(0xd946ef),
      emissiveIntensity: 0.9,
      roughness: 0.2
    });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: new THREE.Color(0x06b6d4),
      emissiveIntensity: 0.9,
      roughness: 0.2
    });

    // 1. Towering Sheer Swiss-Cheese Far Lands Monolith Wall (perforated with authentic horizontal cave cavities!)
    const wallGroup = new THREE.Group();
    wallGroup.name = 'farLandsMonolithWall';

    const colXs = [-27.2, -21.8, -16.4, -11.0, -5.6, 5.6, 11.0, 16.4, 21.8, 27.2];
    colXs.forEach((cx, colIdx) => {
      // Build 3 stacked cliff tiers per column with deliberate Swiss-cheese horizontal tunnel gaps between them!
      const tiers = [
        { y: 2.1, h: 4.2, z: -12.6, w: 3.8, mat: colIdx % 2 === 0 ? farStoneMat : cobbleMat },
        { y: 7.4 + (colIdx % 3) * 0.45, h: 3.4, z: -12.2 + (colIdx % 2) * 0.6, w: 4.4, mat: farStoneMat },
        { y: 12.6 + ((colIdx + 1) % 3) * 0.5, h: 3.6, z: -12.5, w: 4.2, mat: colIdx % 3 === 0 ? bedrockMat : farStoneMat }
      ];
      tiers.forEach((tier, tIdx) => {
        const block = new THREE.Mesh(new THREE.BoxGeometry(tier.w, tier.h, 2.6), tier.mat);
        block.position.set(cx, tier.y, tier.z);
        block.castShadow = true;
        block.receiveShadow = true;
        wallGroup.add(block);
        // Horizontal Swiss-cheese overhang lintels connecting adjacent monolith pillars
        if (tIdx >= 1 && colIdx < colXs.length - 1 && (colIdx + tIdx) % 2 === 0) {
          const spanX = (cx + colXs[colIdx + 1]) * 0.5;
          const spanW = Math.abs(colXs[colIdx + 1] - cx) - 1.4;
          if (spanW > 1.0 && spanW < 8.0) {
            const bridge = new THREE.Mesh(new THREE.BoxGeometry(spanW, 1.35, 2.2), grassMat);
            bridge.position.set(spanX, tier.y + tier.h * 0.35, tier.z + 0.3);
            wallGroup.add(bridge);
          }
        }
      });

      // Uneven grass-block cliff crown cap + crooked oak tree perched on high Far Lands ledges
      const topY = 14.7 + ((colIdx + 1) % 3) * 0.5;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.95, 2.9), grassMat);
      cap.position.set(cx, topY, -12.4);
      wallGroup.add(cap);

      if (colIdx % 3 === 1) {
        const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.6, 0.75), logMat);
        trunk.position.set(cx, topY + 1.65, -12.2);
        const crown = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.8, 2.3), leafMat);
        crown.position.set(cx, topY + 3.25, -12.2);
        wallGroup.add(trunk, crown);
      }
    });
    this.group.add(wallGroup);

    // 2. Glitched Waterfall & Lavafall Ribbons Spilling Out of Swiss-Cheese Wall Cavities
    const cascadeGroup = new THREE.Group();
    cascadeGroup.name = 'farLandsCascades';
    this.farLandsCascades = [
      { x: -13.7, y: 6.2, h: 12.2, isLava: false },
      { x: 13.7, y: 6.6, h: 13.0, isLava: true },
      { x: -24.5, y: 5.4, h: 10.6, isLava: false },
      { x: 24.5, y: 5.2, h: 10.2, isLava: false }
    ].map((spec) => {
      const tex = getVoxelTexture(spec.isLava ? 'lava' : 'water_still', 1, 5).clone();
      tex.needsUpdate = true;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 5);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        color: spec.isLava ? 0xff5500 : 0x38bdf8,
        emissive: new THREE.Color(spec.isLava ? 0xff4500 : 0x0284c7),
        emissiveIntensity: spec.isLava ? 0.85 : 0.42,
        transparent: !spec.isLava,
        opacity: spec.isLava ? 1.0 : 0.84,
        roughness: 0.25
      });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.45, spec.h, 0.45), mat);
      strip.position.set(spec.x, spec.y, -10.8);
      cascadeGroup.add(strip);
      return { mesh: strip, mat, speed: spec.isLava ? 0.28 : 0.65 };
    });
    this.group.add(cascadeGroup);

    // 3. Centerpiece: Coordinate Overflow Boundary Monolith (X: 12,550,821 // Z: 12,550,821)
    const beaconGroup = new THREE.Group();
    beaconGroup.name = 'farLandsCoordBeacon';
    beaconGroup.position.set(0, 0, -10.4);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.0, 3.2), bedrockMat);
    plinth.position.y = 0.5;
    const monolith = new THREE.Mesh(new THREE.BoxGeometry(3.2, 8.2, 2.0), bedrockMat);
    monolith.position.y = 4.6;
    monolith.castShadow = true;
    const seamL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 7.6, 2.15), magentaGlowMat);
    seamL.position.set(-1.55, 4.6, 0);
    const seamR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 7.6, 2.15), cyanGlowMat);
    seamR.position.set(1.55, 4.6, 0);

    const glitchRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.16, 8, 24),
      magentaGlowMat
    );
    glitchRing.position.set(0, 6.2, 1.15);

    const signTex = makeTextSignTexture('X: 12,550,821', 'FAR LANDS OVERFLOW', '#120824', '#e879f9', '#67e8f9');
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 1.25),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signBoard.position.set(0, 9.5, 0.4);

    beaconGroup.add(plinth, monolith, seamL, seamR, glitchRing, signBoard);
    this.farLandsBeacon = { group: beaconGroup, glitchRing, magentaGlowMat, cyanGlowMat };
    this.group.add(beaconGroup);

    // 4. Detached Floating & Subtly Jittering Glitched Far Lands Chunk Cubes
    const chunkMats = [farStoneMat, grassMat, bedrockMat, cobbleMat];
    this.farLandsJitterChunks = Array.from({ length: 12 }, (_, idx) => {
      const sizeX = 1.25 + (idx % 3) * 0.55;
      const sizeY = 1.15 + ((idx + 1) % 3) * 0.45;
      const chunk = new THREE.Mesh(
        new THREE.BoxGeometry(sizeX, sizeY, 1.35),
        chunkMats[idx % chunkMats.length]
      );
      chunk.name = 'farLandsJitterChunk';
      const baseX = -24 + idx * 4.35;
      const baseY = 3.2 + ((idx * 2.9) % 8.4);
      const baseZ = -8.8 + (idx % 3) * 1.4;
      chunk.position.set(baseX, baseY, baseZ);
      this.group.add(chunk);
      return {
        mesh: chunk,
        baseX,
        baseY,
        baseZ,
        phase: idx * 1.37
      };
    });
  },

  buildTheSiftDimension() {
    const siftGrassTex = getVoxelTexture('sift_grass', 2, 2);
    siftGrassTex.isShared = true;
    const siftWoodTex = getVoxelTexture('sift_wood', 1, 3);
    siftWoodTex.isShared = true;
    const siftiteTex = getVoxelTexture('siftite_ore', 2, 2);
    siftiteTex.isShared = true;
    const deepslateTex = getVoxelTexture('reinforced_deepslate', 2, 2);
    deepslateTex.isShared = true;

    const grassMat = new THREE.MeshStandardMaterial({ map: siftGrassTex, roughness: 0.62 });
    const woodMat = new THREE.MeshStandardMaterial({ map: siftWoodTex, roughness: 0.58 });
    const siftiteMat = new THREE.MeshStandardMaterial({
      map: siftiteTex,
      roughness: 0.5,
      emissive: new THREE.Color(0x0f766e),
      emissiveIntensity: 0.24
    });
    const portalFrameMat = new THREE.MeshStandardMaterial({
      map: deepslateTex,
      roughness: 0.45,
      metalness: 0.25
    });
    const pinkCanopyMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: new THREE.Color(0xdb2777),
      emissiveIntensity: 0.24,
      roughness: 0.62
    });
    const coralCanopyMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: new THREE.Color(0xea580c),
      emissiveIntensity: 0.2,
      roughness: 0.62
    });
    const tealGlowMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: new THREE.Color(0x14b8a6),
      emissiveIntensity: 0.92,
      roughness: 0.2
    });
    const pinkGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: new THREE.Color(0xec4899),
      emissiveIntensity: 0.85,
      roughness: 0.22
    });
    const fossilMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.72,
      metalness: 0.08
    });
    const noteBlockMat = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      emissive: new THREE.Color(0x2dd4bf),
      emissiveIntensity: 0.32,
      roughness: 0.45
    });

    // Layout note: fighters reach z = -PLAYER_CLAMP_Z / 34 = -10.59, so everything below
    // fighter height (y < 2.4) keeps its front face behind z = -10.84. The hills sit far
    // enough back (fronts at -11.85 / -11.95, turf backs in front of the monitor at -14.8)
    // to leave a free-standing strip for the ribs, spires, Blubs and the portal dais.
    // Shadow casters are tracked in siftShadowCasters for applyQualityTier.
    const shadowCasters = this.siftShadowCasters;

    // 1. Singer's Meadow Terraced Pink/Coral Hills & Carapace Siftslate Ridges along the Horizon
    const meadowGroup = new THREE.Group();
    meadowGroup.name = 'siftSingersMeadow';
    const hills = [
      { x: -24.5, w: 9.5, h: 3.4, z: -13.25 },
      { x: -15.5, w: 8.6, h: 4.8, z: -13.15 },
      { x: 15.5, w: 8.6, h: 4.6, z: -13.15 },
      { x: 24.5, w: 9.5, h: 3.6, z: -13.25 }
    ];
    hills.forEach((hill) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(hill.w, hill.h, 2.6), siftiteMat);
      base.name = 'siftHillBase';
      base.position.set(hill.x, hill.h * 0.5, hill.z);
      base.receiveShadow = true;
      const turf = new THREE.Mesh(new THREE.BoxGeometry(hill.w + 0.35, 0.85, 2.9), grassMat);
      turf.name = 'siftHillTurf';
      turf.position.set(hill.x, hill.h + 0.35, hill.z);
      // The turf overhang drops a thin contact shadow on the hill face below it.
      turf.castShadow = true;
      shadowCasters.push(turf);
      meadowGroup.add(base, turf);
    });

    // 2. Giant White-Barked Sift Trees with Infrared Pink/Coral Canopies & Glowing Hanging Vines
    const treeSpecs = [
      { x: -25.8, baseY: 4.1, h: 6.4, z: -12.55, coral: false },
      { x: -17.4, baseY: 5.4, h: 7.4, z: -12.4, coral: true },
      { x: -9.8, baseY: 0, h: 8.6, z: -11.6, coral: false },
      { x: 9.8, baseY: 0, h: 8.4, z: -11.6, coral: true },
      { x: 17.6, baseY: 5.2, h: 7.2, z: -12.4, coral: false },
      { x: 25.8, baseY: 4.3, h: 6.2, z: -12.55, coral: true }
    ];
    treeSpecs.forEach((ts, idx) => {
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.05, ts.h, 1.05), woodMat);
      trunk.name = 'siftTreeTrunk';
      trunk.position.set(ts.x, ts.baseY + ts.h * 0.5, ts.z);
      // Only the two ground-level trunks cast onto a receiver (the floor); hill-top
      // trunks would only shadow the turf top, which receives no shadows.
      trunk.castShadow = ts.baseY === 0;
      if (trunk.castShadow) shadowCasters.push(trunk);
      const lowerCanopy = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 1.7, 3.4),
        ts.coral ? coralCanopyMat : pinkCanopyMat
      );
      lowerCanopy.position.set(ts.x, ts.baseY + ts.h + 0.7, ts.z);
      const upperCanopy = new THREE.Mesh(
        new THREE.BoxGeometry(2.9, 1.35, 2.5),
        ts.coral ? pinkCanopyMat : coralCanopyMat
      );
      upperCanopy.position.set(ts.x, ts.baseY + ts.h + 2.1, ts.z);
      // Glowing hanging vine lantern
      const vine = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 1.65, 0.24),
        idx % 2 === 0 ? tealGlowMat : pinkGlowMat
      );
      vine.position.set(ts.x + (idx % 2 === 0 ? 1.55 : -1.55), ts.baseY + ts.h - 0.8, ts.z + 0.75);
      meadowGroup.add(trunk, lowerCanopy, upperCanopy, vine);
    });

    // 3. Carapace Ancient Fossil Ribcage curving out of the right hillside + Charoite Crystal Spires
    const fossilGroup = new THREE.Group();
    fossilGroup.name = 'siftCarapaceFossils';
    // Ribs stand free in front of the right hill (front face -11.85), clear of the
    // ichor cascade at x 19.05+ and below the turf overhang (y < 4.5).
    for (let r = 0; r < 4; r++) {
      const rx = 12.3 + r * 1.95;
      const ribH = 3.2 + (r === 1 || r === 2 ? 1.1 : 0);
      const ribZ = -11.2 - (r % 2) * 0.25;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.55, ribH, 0.65), fossilMat);
      rib.name = 'siftCarapaceRib';
      rib.position.set(rx, ribH * 0.48, ribZ);
      rib.rotation.z = -0.26;
      const ribCap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.48, 0.6), fossilMat);
      ribCap.name = 'siftCarapaceRib';
      ribCap.position.set(rx - 0.6, ribH - 0.1, ribZ);
      fossilGroup.add(rib, ribCap);
    }
    // Flanking Charoite & Siftite Crystal Spires (in front of the hill faces, under the turf lip)
    [-21.5, -13.2, 21.4].forEach((sx, sIdx) => {
      const spireH = 3.6 + (sIdx % 2) * 1.4;
      const spire = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, spireH, 0.8),
        sIdx % 2 === 0 ? tealGlowMat : pinkGlowMat
      );
      spire.name = 'siftCrystalSpire';
      spire.position.set(sx, spireH * 0.5, -11.28);
      spire.rotation.z = sIdx === 0 ? 0.12 : -0.1;
      fossilGroup.add(spire);
    });
    meadowGroup.add(fossilGroup);
    this.group.add(meadowGroup);

    // 4. Glowing Ichor Waterfall Cascades spilling from Siftslate cliffs
    const ichorGroup = new THREE.Group();
    ichorGroup.name = 'siftIchorCascades';
    this.siftIchorCascades = [
      { x: -19.8, y: 2.8, h: 5.6 },
      { x: 19.8, y: 2.8, h: 5.6 }
    ].map((spec) => {
      const tex = getVoxelTexture('sift_ichor', 1, 4).clone();
      tex.needsUpdate = true;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 4);
      // Same luminous look as the floor pools: the (per-cascade, disposable) clone is
      // both map and emissiveMap, so disposeHierarchy frees it once through .map.
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        color: 0x8f7ca8,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.72,
        roughness: 0.22
      });
      // Pours from under the turf lip, flush in front of the hill faces (-11.85 / -11.95).
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.5, spec.h, 0.3), mat);
      strip.name = 'siftIchorCascade';
      strip.position.set(spec.x, spec.y, -11.65);
      ichorGroup.add(strip);
      return { mesh: strip, mat, speed: 0.45 };
    });
    this.group.add(ichorGroup);

    // 5. Centerpiece: Ancient Sonorous Portal Shrine + Tuned Musical Note Blocks
    // Set back so the dais and note blocks (front faces -10.9 / -10.89) stay behind
    // the walkable depth; the dais overhangs the floor's back edge like the hills do.
    const shrineGroup = new THREE.Group();
    shrineGroup.name = 'siftSonorousPortal';
    shrineGroup.position.set(0, 0, -12.6);

    const dais = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.9, 3.4), siftiteMat);
    dais.name = 'siftPortalDais';
    dais.position.y = 0.45;
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(1.35, 8.2, 1.5), portalFrameMat);
    pillarL.position.set(-3.3, 4.5, 0);
    pillarL.castShadow = true;
    const pillarR = pillarL.clone();
    pillarR.position.set(3.3, 4.5, 0);
    shadowCasters.push(pillarL, pillarR);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.45, 1.65), portalFrameMat);
    lintel.position.set(0, 8.9, 0);

    const riftMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide
    });
    const riftPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 7.2), riftMat);
    riftPlane.position.set(0, 4.6, 0);

    const portalRing = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.16, 8, 24), pinkGlowMat);
    portalRing.position.set(0, 4.7, 0.85);

    const noteCubes = [-3.9, -2.1, 2.1, 3.9].map((nx, nIdx) => {
      const nb = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.92), noteBlockMat);
      nb.name = 'siftNoteBlock';
      nb.position.set(nx, 1.36, 1.25);
      shrineGroup.add(nb);
      const note = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.38, 0.38),
        nIdx % 2 === 0 ? tealGlowMat : pinkGlowMat
      );
      note.position.set(nx, 2.55, 1.25);
      shrineGroup.add(note);
      return { mesh: note, baseY: 2.55, phase: nIdx * 1.4 };
    });

    const signTex = makeTextSignTexture('THE SIFT', 'SONOROUS PORTAL // TIDES', '#06262d', '#2dd4bf', '#f9a8d4');
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 1.25),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signBoard.position.set(0, 10.6, 0.4);

    shrineGroup.add(dais, pillarL, pillarR, lintel, riftPlane, portalRing, signBoard);
    this.siftPortalShrine = { group: shrineGroup, portalRing, riftMat, tealGlowMat, pinkGlowMat, noteCubes };
    this.group.add(shrineGroup);

    // 6. Stacked Bouncing Blub Critter Tower on Left Meadow + Floating Tides Spores
    const blubMat = new THREE.MeshStandardMaterial({
      color: 0xf9a8d4,
      emissive: new THREE.Color(0xf472b6),
      emissiveIntensity: 0.32,
      roughness: 0.38
    });
    const blubEyeMat = new THREE.MeshBasicMaterial({ color: 0x042f2e });
    this.siftBlubStack = [0, 1, 2].map((tier) => {
      const sz = 1.05 - tier * 0.16;
      const blub = new THREE.Group();
      blub.name = 'siftBlubCritter';
      const body = new THREE.Mesh(new THREE.BoxGeometry(sz, sz * 0.82, sz), blubMat);
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.08), blubEyeMat);
      eyeL.position.set(-sz * 0.22, sz * 0.06, sz * 0.51);
      const eyeR = eyeL.clone();
      eyeR.position.x = sz * 0.22;
      blub.add(body, eyeL, eyeR);
      const baseY = 0.45 + tier * 0.88;
      // Between the portal dais (x -4.4) and the west ground tree (x -9.8), behind the lane.
      blub.position.set(-7.0, baseY, -11.55);
      this.group.add(blub);
      return { mesh: blub, baseY, phase: tier * 0.85 };
    });

    // Spores drift over the lane but always above fighter height (lowest bob 2.46).
    this.siftTideSpores = Array.from({ length: 14 }, (_, idx) => {
      const spore = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.32, 0.32),
        idx % 3 === 0 ? tealGlowMat : (idx % 3 === 1 ? pinkGlowMat : coralCanopyMat)
      );
      spore.name = 'siftTideSpore';
      const baseX = -25 + idx * 3.85;
      const baseY = 3.0 + ((idx * 2.7) % 8.2);
      const baseZ = -9.4 + (idx % 3) * 1.4;
      spore.position.set(baseX, baseY, baseZ);
      this.group.add(spore);
      return { mesh: spore, baseX, baseY, phase: idx * 1.15 };
    });
  },

  buildBiomeColumns(theme, accentHex) {
    if (theme === 'stronghold') {
      this.buildStrongholdSanctum();
      return;
    }
    if (theme === 'ice_caves') {
      this.buildIceCavesCavern();
      return;
    }
    if (theme === 'desert_pyramid') {
      this.buildDesertPyramidInterior();
      return;
    }
    if (theme === 'far_lands') {
      this.buildFarLandsWall();
      return;
    }
    if (theme === 'the_sift') {
      this.buildTheSiftDimension();
      return;
    }
    if (theme === 'rocket_corp_exterior') {
      this.buildRocketCorpExterior();
      return;
    }
    if (theme === 'rocket_corp') {
      this.buildRocketCorpFacility();
      return;
    }
    if (theme === 'ancient_city') {
      this.buildAncientCityRuins();
      return;
    }
    if (theme === 'pale_garden') {
      this.buildPaleGardenGrove();
      return;
    }
    if (theme === 'overworld') {
      this.buildOverworldProps();
      return;
    }
    if (theme === 'dark_core') {
      this.buildAvA8ShowdownLake();
      return;
    }
    if (theme === 'video_studio') {
      this.buildVideoStudioArena();
      return;
    }
    if (theme === 'browser_cache') {
      this.buildBrowserCacheArena();
      return;
    }
    if (theme === 'music_player') {
      this.buildMusicPlayerArena();
      return;
    }
    if (theme === 'slides') {
      this.buildSlideDeckArena();
      return;
    }

    const texKey = theme === 'minecraft' || theme === 'the_end' ? 'obsidian'
      : (theme === 'command_realm' || theme === 'trophy' ? 'gold_block'
      : (theme === 'lucky_orb' ? 'lucky_block'
      : (theme === 'aether' ? 'holystone'
      : (theme === 'creeper_clan' ? this.currentFloorKey : getThemeFloorTextureKey(theme)))));
    const blockMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture(texKey, 1, 4),
      roughness: 0.55
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.45
    });

    const columnXs = [-26, -16, -6, 6, 16, 26];
    columnXs.forEach((cx, i) => {
      const h = theme === 'the_end' ? (5.5 + (i % 3) * 1.8) : (3.2 + (i % 3) * 1.4);
      const w = theme === 'the_end' ? 2.2 : 1.6;
      const col = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), blockMat);
      col.position.set(cx, h / 2, -12.0);
      col.castShadow = true;
      col.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.35, w + 0.2), capMat);
      cap.position.set(cx, h + 0.18, -12.0);
      this.group.add(col, cap);

      if (theme === 'the_end') {
        // Floating End Crystal atop each Obsidian Pillar
        const crystalGroup = new THREE.Group();
        crystalGroup.position.set(cx, h + 1.25, -12.0);
        const crystalCore = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.62, 0),
          new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xd946ef, emissiveIntensity: 0.9 })
        );
        const glassCage = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(1.1, 1.1, 1.1)),
          new THREE.LineBasicMaterial({ color: 0xf5d0fe })
        );
        crystalGroup.add(crystalCore, glassCage);
        this.group.add(crystalGroup);
        this.floatingProps.push(crystalGroup);
      } else if (theme === 'aether' && i % 2 === 0) {
        // Golden Oak Tree Crown atop Aether Sky Pillars
        const crown = new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 2.2, 2.8),
          new THREE.MeshStandardMaterial({ map: getVoxelTexture('gold_block', 2, 2), roughness: 0.5 })
        );
        crown.position.set(cx, h + 1.3, -12.0);
        this.group.add(crown);
      }
    });

    if (theme === 'the_end') {
      // Center End Portal Fountain & Dragon Egg Monument
      const fountain = new THREE.Group();
      fountain.position.set(0, 0, -6.8);
      const bedrockMat = new THREE.MeshStandardMaterial({ map: getVoxelTexture('anvil_iron', 2, 2), roughness: 0.8 });
      const portalMat = new THREE.MeshBasicMaterial({ map: getVoxelTexture('end_portal', 2, 2) });
      const rim = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.65, 4.4), bedrockMat);
      rim.position.y = 0.32;
      const pool = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.72, 3.4), portalMat);
      pool.position.y = 0.34;
      const centerPost = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.4, 1.1), bedrockMat);
      centerPost.position.y = 1.2;
      const dragonEgg = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.58, 1),
        new THREE.MeshStandardMaterial({ color: 0x1a0b2e, emissive: 0x9333ea, emissiveIntensity: 0.5, roughness: 0.3 })
      );
      dragonEgg.scale.set(0.85, 1.25, 0.85);
      dragonEgg.position.y = 2.85;
      fountain.add(rim, pool, centerPost, dragonEgg);
      this.group.add(fountain);
    } else if (theme === 'aether') {
      // Glowing Glowstone + Water Aether Portal in Back Center
      const aetherPortal = new THREE.Group();
      aetherPortal.position.set(0, 0, -9.2);
      const glowMat = new THREE.MeshStandardMaterial({
        map: getVoxelTexture('gold_block', 2, 3),
        emissive: 0xfacc15,
        emissiveIntensity: 0.55
      });
      const waterMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.4, 0.85), glowMat);
      pL.position.set(-1.5, 2.2, 0);
      const pR = pL.clone();
      pR.position.x = 1.5;
      const pTop = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.85, 0.85), glowMat);
      pTop.position.set(0, 4.4, 0);
      const pWater = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.8), waterMat);
      pWater.position.set(0, 2.2, 0);
      aetherPortal.add(pL, pR, pTop, pWater);
      this.group.add(aetherPortal);
    }
  },
};
