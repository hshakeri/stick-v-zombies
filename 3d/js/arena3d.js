// ============================================================================
// The 3D arena: floors, the giant monitor, platforms, hazards, portals and the
// per-frame update. Theme builders and monitor backdrops are split into
// arena3d_themes_world.js, arena3d_themes_desktop.js and arena3d_backdrops.js;
// shared constants and helpers into arena3d_shared.js.
// ============================================================================
import * as THREE from '../lib/three.module.min.js';
import { getVoxelTexture, getThemeFloorTextureKey } from './textures3d.js?v=11.2';
import {
  StickRig3D,
  CreeperLordRig3D,
  GiantCatRig3D,
  LuckyOrbRig3D,
  EnderDragonRig3D,
  WardenBossRig3D,
  CreakingBossRig3D,
  MutatedEndermanRig3D,
  BowsyMarioRig3D
} from './models3d.js?v=11.6';
// getSiftTide gives the shared tide clock (index / next / blend). The arena lerps the
// tide fields by name itself rather than calling mixTideValue every frame: that
// helper's dynamic-key lookups box their doubles in V8 (~40-60 B/frame measured).
import { getSiftTide, SIFT_TIDES } from './stage_toy_fx.js?v=1.3';
import { laserWarmup } from './hazard_ai.js?v=1.6';
import { telegraphPalette } from './telegraph_palette.js?v=1.0';
import {
  EMPTY_MONITOR_BEAT,
  SIFT_TIDE_ARENA_FX,
  SIFT_TIDE_ARENA_FX_BY_INDEX,
  SIFT_FLOW_ICHOR_PULSE,
  SIFT_FLOW_ICHOR_GLOW,
  POOL_PHASE_WRAP,
  POOL_LOOK_LAVA,
  POOL_LOOK_ICHOR,
  TIDE_DT_MAX,
  WORLD_TO_3D,
  isFloatingIslandTheme,
  isOpenEdgeTheme,
  isLavaSeaTheme,
  to3DX,
  to3DY,
  to3DZ,
  disposeHierarchy,
  makeTextSignTexture
} from './arena3d_shared.js?v=1.3';
import { WORLD_THEME_BUILDERS } from './arena3d_themes_world.js?v=1.3';
import { DESKTOP_THEME_BUILDERS } from './arena3d_themes_desktop.js?v=1.3';
import { MONITOR_BACKDROPS } from './arena3d_backdrops.js?v=1.3';

export {
  WORLD_TO_3D,
  ARENA_HALF_X,
  ARENA_HALF_Z,
  ISLAND_FLOOR_BOUNDS,
  isFloatingIslandTheme,
  isOpenEdgeTheme,
  isLavaSeaTheme,
  to3DX,
  to3DY,
  to3DZ,
  disposeHierarchy
} from './arena3d_shared.js?v=1.3';

export class Arena3DBuilder {
  constructor(scene, stageManager) {
    this.scene = scene;
    this.stageManager = stageManager;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.platformMeshes = [];
    this.movingPlatformMeshes = [];
    this.laserMeshes = [];
    this.lavaHazardMeshes = [];
    this.lavaSeaMesh = null;
    this.lavaSeaMat = null;
    this._lavaTime = 0;
    this.floatingProps = [];
    this.exitPortalCore = null;
    this.exitPortalMat = null;
    this.exitSignMesh = null;
    this.trophyKeyGroup = null;
    this.floorGroup = null;
    this.groundHoles = [];
    this.currentTheme = 'desktop';
    this.currentFloorKey = 'desktop';
    this.currentSubTexKey = 'anvil_iron';

    // Giant 3D Desktop Monitor Backdrop
    this.monitorCanvas = document.createElement('canvas');
    this.monitorCanvas.width = 1024;
    this.monitorCanvas.height = 440;
    this.monitorCtx = this.monitorCanvas.getContext('2d');
    this.monitorTexture = new THREE.CanvasTexture(this.monitorCanvas);
    this.monitorTexture.colorSpace = THREE.SRGBColorSpace;
    this.lastMonitorRedraw = -1;
    this.lastMonitorStateKey = '';
    // Scalar monitor state, compared with === every frame so the redraw check never allocates.
    this._monTheme = undefined;
    this._monStage = undefined;
    this._monStageName = undefined;
    this._monObjective = undefined;
    this._monTrophy = undefined;
    this._monWhiteVoid = undefined;
    this._monBeat = undefined;
    this._monAct = undefined;
    this._monMission = undefined;
    this._monBoss = undefined;
    this._monClue = undefined;
    this._monKeyPieces = undefined;
    this._monTideIndex = -1;

    // Adaptive quality (Game3D calls applyQualityTier): 2+ hides Sift spores and backdrop shadows.
    this.qualityTier = 0;
    this.siftShadowCasters = [];
    // The Sift Tides: private scratch for getSiftTide plus accumulated phases (no jumps when rates change).
    // siftTideIndex is the current tide (index into SIFT_TIDES); the monitor footer follows it.
    this._siftTide = { index: 0, next: 1, blend: 0, tide: SIFT_TIDES[0], nextTide: SIFT_TIDES[1] };
    this.siftTideIndex = 0;
    this._siftSporeClock = 0;
    this._siftRiftPhase = 0;
    this._siftPortalFlash = 0;
    this.resetSiftTideFx();

    this.buildPersistentMonitor();
  }

  dispose() {
    disposeHierarchy(this.group, false);
    disposeHierarchy(this.monitorGroup, false);
    this.monitorTexture?.dispose?.();
    this.lavaSeaMesh = null;
    this.lavaSeaMat = null;
    this.floorGroup = null;
    this.groundHoles.length = 0;
    this.lavaHazardMeshes.length = 0;
  }

  buildPersistentMonitor() {
    this.monitorGroup = new THREE.Group();
    this.monitorGroup.position.set(0, 10.2, -14.8);

    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.4,
      metalness: 0.5
    });
    this.monitorFrame = new THREE.Mesh(new THREE.BoxGeometry(66, 23.5, 1.2), bezelMat);
    this.monitorFrame.position.z = -0.7;

    this.standNeck = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 1.6), bezelMat);
    this.standNeck.position.set(0, -13.5, -1.0);

    const screenMat = new THREE.MeshBasicMaterial({ map: this.monitorTexture });
    this.screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(63.6, 21.4), screenMat);

    this.monitorGroup.add(this.monitorFrame, this.standNeck, this.screenMesh);
    this.scene.add(this.monitorGroup);
  }

  setGroundHoles(groundHoles = []) {
    this.groundHoles = Array.isArray(groundHoles) ? groundHoles.slice() : [];
    this.rebuildFloorMeshes();
  }

  rebuildFloorMeshes() {
    if (!this.floorGroup) return;
    disposeHierarchy(this.floorGroup, true);
    while (this.floorGroup.children.length > 0) {
      const child = this.floorGroup.children.pop();
      this.floorGroup.remove(child);
    }

    const floorW = 62;
    const floorD = 26;
    const subHalfX = (floorW - 1.5) * 0.5;
    const subHalfZ = (floorD - 1.5) * 0.5;
    const theme = this.currentTheme || 'desktop';
    const floorKey = this.currentFloorKey || getThemeFloorTextureKey(theme, false);
    const subTexKey = this.currentSubTexKey || 'anvil_iron';

    const holes3D = [];
    for (let i = 0; i < this.groundHoles.length; i++) {
      const h = this.groundHoles[i];
      if (!h) continue;
      const hx0 = Math.max(-floorW * 0.5 + 0.5, to3DX(h.minX));
      const hx1 = Math.min(floorW * 0.5 - 0.5, to3DX(h.maxX));
      const hz0 = Math.max(-floorD * 0.5 + 0.5, to3DZ(h.minZ));
      const hz1 = Math.min(floorD * 0.5 - 0.5, to3DZ(h.maxZ));
      if (hx1 - hx0 > 0.25 && hz1 - hz0 > 0.25) {
        holes3D.push({ hx0, hx1, hz0, hz1 });
      }
    }

    if (holes3D.length === 0) {
      const floorTex = getVoxelTexture(floorKey, 31, 13);
      this.floorMat = new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: theme === 'rocket_corp' ? 0.35 : 0.55,
        metalness: theme === 'rocket_corp' ? 0.22 : 0.1
      });
      const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(floorW, 1.5, floorD), this.floorMat);
      floorMesh.name = 'arenaFloorMesh';
      floorMesh.position.set(0, -0.75, 0);
      floorMesh.receiveShadow = true;
      this.floorGroup.add(floorMesh);

      const subTex = getVoxelTexture(subTexKey, 31, 2);
      const subMat = new THREE.MeshStandardMaterial({ map: subTex, roughness: 0.7 });
      const subLayer = new THREE.Mesh(new THREE.BoxGeometry(floorW - 1.5, 3.2, floorD - 1.5), subMat);
      subLayer.name = 'arenaSubFloorMesh';
      subLayer.position.set(0, -3.1, 0);
      this.floorGroup.add(subLayer);
      return;
    }

    const collectSplits = (minBound, maxBound, vals) => {
      const raw = [minBound, maxBound, ...vals].sort((a, b) => a - b);
      const out = [raw[0]];
      for (let i = 1; i < raw.length; i++) {
        if (raw[i] - out[out.length - 1] > 0.02) out.push(raw[i]);
      }
      out[out.length - 1] = maxBound;
      return out;
    };

    const xs = collectSplits(-floorW * 0.5, floorW * 0.5, holes3D.flatMap((h) => [h.hx0, h.hx1]));
    const zs = collectSplits(-floorD * 0.5, floorD * 0.5, holes3D.flatMap((h) => [h.hz0, h.hz1]));
    const isInHole = (mx, mz) => holes3D.some(
      (h) => mx > h.hx0 + 0.01 && mx < h.hx1 - 0.01 && mz > h.hz0 + 0.01 && mz < h.hz1 - 0.01
    );

    const subMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture(subTexKey, 16, 2),
      roughness: 0.7
    });

    // Slice intact floor & sub-floor into row-merged voxel box slabs leaving genuine 3D chasms!
    for (let iz = 0; iz < zs.length - 1; iz++) {
      const z0 = zs[iz];
      const z1 = zs[iz + 1];
      const d = z1 - z0;
      if (d <= 0.02) continue;
      const mz = (z0 + z1) * 0.5;

      let runStart = null;
      for (let ix = 0; ix < xs.length - 1; ix++) {
        const x0 = xs[ix];
        const x1 = xs[ix + 1];
        const intact = !isInHole((x0 + x1) * 0.5, mz);
        if (intact && runStart === null) {
          runStart = x0;
        }
        const isLast = ix === xs.length - 2;
        const nextIntact = !isLast && !isInHole((xs[ix + 1] + xs[ix + 2]) * 0.5, mz);
        if (runStart !== null && (!intact || !nextIntact)) {
          const rx0 = runStart;
          const rx1 = intact ? x1 : x0;
          const w = rx1 - rx0;
          if (w > 0.02) {
            const mx = (rx0 + rx1) * 0.5;
            const slabMat = new THREE.MeshStandardMaterial({
              map: getVoxelTexture(floorKey, Math.max(1, Math.round(w * 0.5)), Math.max(1, Math.round(d * 0.5))),
              roughness: theme === 'rocket_corp' ? 0.35 : 0.55,
              metalness: theme === 'rocket_corp' ? 0.22 : 0.1
            });
            this.floorMat = slabMat;
            const slabMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 1.5, d), slabMat);
            slabMesh.name = 'arenaFloorSlab';
            slabMesh.position.set(mx, -0.75, mz);
            slabMesh.receiveShadow = true;
            this.floorGroup.add(slabMesh);

            const sx0 = Math.max(-subHalfX, rx0);
            const sx1 = Math.min(subHalfX, rx1);
            const sz0 = Math.max(-subHalfZ, z0);
            const sz1 = Math.min(subHalfZ, z1);
            if (sx1 - sx0 > 0.05 && sz1 - sz0 > 0.05) {
              const subSlab = new THREE.Mesh(
                new THREE.BoxGeometry(sx1 - sx0, 3.2, sz1 - sz0),
                subMat
              );
              subSlab.name = 'arenaSubFloorSlab';
              subSlab.position.set((sx0 + sx1) * 0.5, -3.1, (sz0 + sz1) * 0.5);
              this.floorGroup.add(subSlab);
            }
          }
          runStart = null;
        }
      }
    }

    // Build 3D Voxel Crater Shaft Walls, Scorched Corner Rubble & Subterranean Abyss Bottom
    const isFloating = isFloatingIslandTheme(theme);
    const isLava = isLavaSeaTheme(theme);
    const shaftH = isFloating ? 4.7 : 6.4;
    const wallThick = 0.24;
    const shaftWallMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture(subTexKey, 3, 3),
      roughness: 0.78
    });
    const rubbleMat = new THREE.MeshStandardMaterial({
      color: theme === 'overworld'
        ? 0x57534e
        : (theme === 'ice_caves'
          ? 0x38bdf8
          : (theme === 'desert_pyramid'
            ? 0xc9a66b
            : (theme === 'far_lands'
              ? 0xa855f7
              : (theme === 'the_sift' ? 0xf472b6 : 0x1e293b)))),
      roughness: 0.85
    });
    const abyssMat = (!isFloating && !isLava)
      ? new THREE.MeshBasicMaterial({ color: 0x03050a })
      : null;

    for (let i = 0; i < holes3D.length; i++) {
      const h = holes3D[i];
      const hw = h.hx1 - h.hx0;
      const hd = h.hz1 - h.hz0;
      const hmx = (h.hx0 + h.hx1) * 0.5;
      const hmz = (h.hz0 + h.hz1) * 0.5;

      const northWall = new THREE.Mesh(new THREE.BoxGeometry(hw + wallThick * 2, shaftH, wallThick), shaftWallMat);
      northWall.name = 'craterShaftWall';
      northWall.position.set(hmx, -shaftH * 0.5, h.hz0 - wallThick * 0.5);
      const southWall = new THREE.Mesh(new THREE.BoxGeometry(hw + wallThick * 2, shaftH, wallThick), shaftWallMat);
      southWall.name = 'craterShaftWall';
      southWall.position.set(hmx, -shaftH * 0.5, h.hz1 + wallThick * 0.5);
      const westWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, shaftH, hd), shaftWallMat);
      westWall.name = 'craterShaftWall';
      westWall.position.set(h.hx0 - wallThick * 0.5, -shaftH * 0.5, hmz);
      const eastWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, shaftH, hd), shaftWallMat);
      eastWall.name = 'craterShaftWall';
      eastWall.position.set(h.hx1 + wallThick * 0.5, -shaftH * 0.5, hmz);
      this.floorGroup.add(northWall, southWall, westWall, eastWall);

      if (abyssMat) {
        const pitBottom = new THREE.Mesh(new THREE.BoxGeometry(hw + wallThick * 2, 0.25, hd + wallThick * 2), abyssMat);
        pitBottom.name = 'craterAbyssFloor';
        pitBottom.position.set(hmx, -shaftH, hmz);
        this.floorGroup.add(pitBottom);
      }

      const corners = [
        [h.hx0 - 0.16, h.hz0 - 0.16],
        [h.hx1 + 0.16, h.hz0 - 0.16],
        [h.hx0 - 0.16, h.hz1 + 0.16],
        [h.hx1 + 0.16, h.hz1 + 0.16]
      ];
      for (let c = 0; c < corners.length; c++) {
        const chunk = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.4), rubbleMat);
        chunk.name = 'craterRimRubble';
        chunk.position.set(corners[c][0], 0.08, corners[c][1]);
        this.floorGroup.add(chunk);
      }
    }
  }

  rebuildForStage(stageManager = this.stageManager, themeOverride = null) {
    disposeHierarchy(this.group, true);
    while (this.group.children.length > 0) {
      const child = this.group.children.pop();
      this.group.remove(child);
    }
    this.platformMeshes.length = 0;
    this.movingPlatformMeshes.length = 0;
    this.laserMeshes.length = 0;
    this.lavaHazardMeshes.length = 0;
    this.lavaSeaMesh = null;
    this.lavaSeaMat = null;
    this.floatingProps.length = 0;
    this.trophyKeyGroup = null;
    this.strongholdEndPortal = null;
    this.rocketExteriorSearchlights = [];
    this.ancientCityCenterPortal = null;
    this.paleGardenHeartShrine = null;
    this.iceCavesCrystalShrine = null;
    this.iceCavesFrostMotes = [];
    this.desertPyramidSunbeams = [];
    this.desertPyramidFlames = [];
    this.farLandsJitterChunks = [];
    this.farLandsCascades = [];
    this.farLandsBeacon = null;
    this.siftPortalShrine = null;
    this.siftBlubStack = [];
    this.siftTideSpores = [];
    this.siftIchorCascades = [];
    this.siftShadowCasters = [];
    this._siftSporeClock = 0;
    this._siftRiftPhase = 0;
    this._siftPortalFlash = 0;
    this.youtubePlayMonument = null;
    this.chromeLogoGroup = null;
    this.spotifyEqualizerBars = [];
    this.spotifyVinylDisc = null;
    this.slidesChartBars = [];
    this.overworldClouds = [];
    this.overworldWaterMesh = null;
    this.groundHoles = [];

    if (stageManager) this.stageManager = stageManager;
    const sm = stageManager || this.stageManager;
    const theme = themeOverride || sm?.theme || 'desktop';
    const floorKey = getThemeFloorTextureKey(theme, false);
    const floorW = 62;
    const floorD = 26;

    // Hide PC monitor stand neck when inside non-desktop biomes & Rocket Corp exteriors/facilities
    if (this.standNeck) {
      this.standNeck.visible = theme !== 'rocket_corp' &&
        theme !== 'rocket_corp_exterior' &&
        theme !== 'stronghold' &&
        theme !== 'ancient_city' &&
        theme !== 'pale_garden' &&
        theme !== 'ice_caves' &&
        theme !== 'desert_pyramid' &&
        theme !== 'far_lands' &&
        theme !== 'the_sift' &&
        theme !== 'overworld' &&
        theme !== 'dark_core';
    }

    // 1. Voxel Arena Floor + Sub-floor Strata (dynamically sliceable for TNT craters!)
    const subTexKey = theme === 'minecraft' || theme === 'the_end'
      ? 'obsidian'
      : (theme === 'stronghold' ? 'stone_bricks'
      : (theme === 'ice_caves' ? 'blue_ice'
      : (theme === 'desert_pyramid' ? 'chiseled_sandstone'
      : (theme === 'far_lands' ? 'glitch_bedrock'
      : (theme === 'the_sift' ? 'siftite_ore'
      : (theme === 'overworld' ? 'cobblestone'
      : (theme === 'ancient_city' || theme === 'dark_core' ? 'deepslate_tiles'
      : (theme === 'pale_garden' ? 'pale_oak_log'
      : (theme === 'aether' ? 'holystone'
      : (theme === 'rocket_corp' || theme === 'rocket_corp_exterior' ? 'rocket_corp_wall' : 'anvil_iron'))))))))));
    this.currentTheme = theme;
    this.currentFloorKey = floorKey;
    this.currentSubTexKey = subTexKey;
    this.floorGroup = new THREE.Group();
    this.floorGroup.name = 'arenaFloorGroup';
    this.group.add(this.floorGroup);
    this.rebuildFloorMeshes();

    // 1b. 3D Animated Lava Sea Mesh (Stage 7 Nether Core)
    if (theme === 'minecraft') {
      this.buildLavaSea();
    }

    // Glowing Arena Border Rails (or Industrial Yellow/Black Hazard Curbs in Rocket Corp!)
    // Border rails are omitted on open-edge stages (floating islands & Nether) to permit free passage and void falling
    const accentHex = this.getThemeAccentColor(theme);
    const isRocketCurb = theme === 'rocket_corp' || theme === 'rocket_corp_exterior';
    if (!isOpenEdgeTheme(theme)) {
      const railMat = isRocketCurb
        ? new THREE.MeshStandardMaterial({
            map: getVoxelTexture('rocket_corp_hazard', 24, 1),
            roughness: 0.4,
            metalness: 0.2
          })
        : new THREE.MeshStandardMaterial({
            color: accentHex,
            emissive: accentHex,
            emissiveIntensity: 0.55,
            roughness: 0.25
          });
      const sideRailMat = isRocketCurb
        ? new THREE.MeshStandardMaterial({
            map: getVoxelTexture('rocket_corp_hazard', 1, 10),
            roughness: 0.4,
            metalness: 0.2
          })
        : railMat;
      const railNorth = new THREE.Mesh(new THREE.BoxGeometry(floorW, 0.35, 0.45), railMat);
      railNorth.name = 'railNorth';
      railNorth.userData = { isRail: true, side: 'north' };
      railNorth.position.set(0, 0.18, -floorD / 2 + 0.25);
      const railSouth = railNorth.clone();
      railSouth.name = 'railSouth';
      railSouth.userData = { isRail: true, side: 'south' };
      railSouth.position.set(0, 0.18, floorD / 2 - 0.25);
      const wallX = to3DX(980) + 0.55;
      const railWest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, floorD), sideRailMat);
      railWest.name = 'railWest';
      railWest.userData = { isRail: true, side: 'west' };
      railWest.position.set(-wallX, 0.55, 0);
      const railEast = railWest.clone();
      railEast.name = 'railEast';
      railEast.userData = { isRail: true, side: 'east' };
      railEast.position.set(wallX, 0.55, 0);
      this.group.add(railNorth, railSouth, railWest, railEast);
    }

    // 2. Voxel Pillars / Minecraft Biome Props / Rocket Corp Facility Architecture
    this.buildBiomeColumns(theme, accentHex);

    // 3. Start Portal & Exit Portal (set slightly back in Z so the full player figure is always visible in front)
    const startLabel = sm.isTrophyRoom
      ? 'ENTRY'
      : (theme === 'rocket_corp' ? 'AIRLOCK IN'
      : (theme === 'rocket_corp_exterior' ? 'PLAZA GATE'
      : (theme === 'ice_caves' ? 'CAVE ENTRY'
      : (theme === 'desert_pyramid' ? 'TOMB ENTRY'
      : (theme === 'far_lands' ? 'WORLD EDGE'
      : (theme === 'the_sift' ? 'TIDES ENTRY' : 'START'))))));
    const exitLabel = sm.isTrophyRoom
      ? 'RESULTS'
      : (theme === 'rocket_corp' ? 'SECTOR EXIT'
      : (theme === 'rocket_corp_exterior' ? 'HQ LOBBY'
      : (theme === 'stronghold' ? 'END PORTAL'
      : (theme === 'ice_caves' ? 'PYRAMID GATE'
      : (theme === 'desert_pyramid' ? 'VILLAGE EXIT'
      : (theme === 'far_lands' ? 'SIFT PORTAL'
      : (theme === 'the_sift' ? 'APP RIFT' : 'EXIT')))))));
    this.buildPortal(to3DX(sm.entranceDoor.x), -2.2, false, startLabel);
    this.buildPortal(to3DX(sm.exitDoor.x), -2.2, true, exitLabel);

    // 4. Static Platforms (3D Voxel Slabs)
    sm.platforms.forEach((p, idx) => {
      const zOffset = this.getPlatformZ(idx, sm.platforms.length);
      p.z3d = zOffset;
      p.depth3d = 260;
      const mesh = this.createPlatformMesh(p, theme);
      mesh.position.set(to3DX(p.x), to3DY(p.y - p.height / 2), to3DZ(zOffset));
      this.group.add(mesh);
      this.platformMeshes.push({ data: p, mesh });
    });

    // 5. Moving Platforms
    sm.movingPlatforms.forEach((p) => {
      const zOffset = 0;
      p.z3d = zOffset;
      p.depth3d = 260;
      const mesh = this.createPlatformMesh(p, theme, true);
      mesh.position.set(to3DX(p.x), to3DY(p.y - p.height / 2), to3DZ(zOffset));
      this.group.add(mesh);
      this.movingPlatformMeshes.push({ data: p, mesh });
    });

    // 6. Laser Hazards
    sm.laserHazards.forEach((laser) => {
      const laserGroup = this.createLaserHazardMesh(laser);
      this.group.add(laserGroup.root);
      this.laserMeshes.push(laserGroup);
    });

    // 6b. Floor Lava Hazards (Stage 7 Nether Core or authored hazards)
    if (sm?.lavaHazards && Array.isArray(sm.lavaHazards)) {
      sm.lavaHazards.forEach((hazard) => {
        const lavaGroup = this.createLavaHazardMesh(hazard);
        this.group.add(lavaGroup.root);
        this.lavaHazardMeshes.push(lavaGroup);
      });
    }

    // 7. Error Popups (3D Monoliths)
    sm.errorPopups.forEach((pop, idx) => {
      const popMesh = this.createErrorPopupMesh(pop);
      popMesh.position.set(to3DX(pop.x), to3DY(pop.y), -7.5 + (idx % 2) * 2.5);
      this.group.add(popMesh);
      this.floatingProps.push(popMesh);
    });

    // 8. Desktop Icons or Trophy Room Statues
    if (sm.isTrophyRoom) {
      this.buildTrophyRoomMonuments(sm.desktopIcons);
    } else {
      sm.desktopIcons.forEach((icon, idx) => {
        const totem = this.createDesktopIconTotem(icon, accentHex);
        totem.position.set(to3DX(icon.x), to3DY(icon.y) * 0.65 + 1.2, -10.8 + (idx % 2) * 1.4);
        this.group.add(totem);
        this.floatingProps.push(totem);
      });
    }

    // Tide scalars for the new stage (neutral Flow values off The Sift), set before the
    // forced monitor redraw so its footer shows the current tide.
    if (theme === 'the_sift') this.syncSiftTideFx(typeof sm?.stageTime === 'number' ? sm.stageTime : 0);
    else this.resetSiftTideFx();

    this.redrawMonitorScreen(true);
    // The governor's tier outlives stage rebuilds: re-apply it to the fresh meshes.
    this.applyQualityTier(this.qualityTier || 0);
  }

  /**
   * Adaptive quality for the arena (Game3D.applyQualityTier forwards its tier here).
   * Tier 0-1: full detail. Tier 2+: The Sift's Tides spores are hidden (and their
   * update is skipped) and its backdrop shadow casters stop casting. Safe on any theme.
   */
  applyQualityTier(tier) {
    const t = Number.isFinite(tier) ? Math.max(0, Math.min(3, Math.floor(tier))) : 0;
    this.qualityTier = t;
    const full = t < 2;
    const spores = this.siftTideSpores;
    if (spores) {
      for (let i = 0; i < spores.length; i++) {
        if (spores[i] && spores[i].mesh) spores[i].mesh.visible = full;
      }
    }
    const casters = this.siftShadowCasters;
    if (casters) {
      for (let i = 0; i < casters.length; i++) {
        if (casters[i]) casters[i].castShadow = full;
      }
    }
    return t;
  }

  /**
   * Flash the Sift's Sonorous Portal (rift, ring and glow crystals), e.g. when the
   * Tide Chime rings. strength is 0..1; the flash decays over ~0.6 s in update().
   */
  pulseSiftPortal(strength = 1) {
    const s = Number.isFinite(strength) ? Math.max(0, Math.min(1, strength)) : 1;
    if (s > this._siftPortalFlash) this._siftPortalFlash = s;
  }

  getPlatformZ() {
    return 0;
  }

  getThemeAccentColor(theme) {
    return {
      desktop: 0x38bdf8,
      animate: 0xff7700,
      downloads: 0x2ecc71,
      firewall: 0xff3344,
      bsod: 0x60a5fa,
      recycle: 0x4db6ac,
      minecraft: 0xff682c,
      terminal: 0x4ade80,
      virabot: 0xf43f5e,
      dark_core: 0x38bdf8,
      command_realm: 0xffb340,
      browser_glitch: 0x38bdf8,
      cloud_cache: 0x7dd3fc,
      root_gateway: 0x22c55e,
      creeper_clan: 0xa3e635,
      lucky_orb: 0xfacc15,
      stronghold: 0x2dd4bf,
      the_end: 0xd946ef,
      aether: 0x38d9a9,
      ancient_city: 0x22d3ee,
      pale_garden: 0xf97316,
      ice_caves: 0x38bdf8,
      desert_pyramid: 0xf59e0b,
      overworld: 0x4ade80,
      far_lands: 0xe879f9,
      the_sift: 0x2dd4bf,
      youtube: 0xff0033,
      chrome: 0x4285f4,
      spotify: 0x1db954,
      slides: 0xfbbc04,
      rocket_corp_exterior: 0xff6b00,
      rocket_corp: 0xff6b00,
      zero_day: 0x00f5ff,
      trophy: 0xffd54a
    }[theme] || 0x38bdf8;
  }

  buildLavaSea() {
    const lavaGeo = new THREE.PlaneGeometry(140, 90);
    const lavaTex = getVoxelTexture('lava', 35, 22);
    this.lavaSeaMat = new THREE.MeshStandardMaterial({
      map: lavaTex,
      color: 0xff3300,
      emissive: new THREE.Color(0xff4400),
      emissiveIntensity: 0.8,
      roughness: 0.4,
      metalness: 0.1
    });
    this.lavaSeaMesh = new THREE.Mesh(lavaGeo, this.lavaSeaMat);
    this.lavaSeaMesh.name = 'lavaSeaMesh';
    this.lavaSeaMesh.rotation.x = -Math.PI / 2;
    this.lavaSeaMesh.position.set(0, -8.0, 0);
    this.lavaSeaMesh.receiveShadow = true;
    this.group.add(this.lavaSeaMesh);
  }

  createLavaHazardMesh(hazard) {
    const root = new THREE.Group();
    const x3d = to3DX(hazard.x);
    const y3d = 0.06;
    const z3d = to3DZ(hazard.z || 0);
    const w3d = (hazard.width || 160) * WORLD_TO_3D;
    const h3d = Math.max(0.12, (hazard.height || 10) * WORLD_TO_3D);
    const d3d = (hazard.depth3d || 220) * WORLD_TO_3D;

    const repX = Math.max(1, Math.round((hazard.width || 160) / 34));
    const repZ = Math.max(1, Math.round((hazard.depth3d || 220) / 34));
    const isIchor = hazard?.hazardKind === 'ichor' || this.currentTheme === 'the_sift';
    // The game loop writes hazard.cue (0..1) every frame; give it its resting value now so
    // update() never reads a pool without the field (a missing field there boxes a double).
    if (hazard && typeof hazard.cue !== 'number' && Object.isExtensible(hazard)) hazard.cue = 0;
    // Cached + isShared: every pool of this size shares it, so update() sets its scroll
    // from stage time (idempotent) rather than adding to it once per pool.
    const lavaTex = getVoxelTexture(isIchor ? 'sift_ichor' : 'lava', repX, repZ);
    const look = isIchor ? POOL_LOOK_ICHOR : POOL_LOOK_LAVA;

    // Ichor glows through its own texture (emissiveMap = the same shared map, so the
    // magenta liquid and teal veins light up instead of a flat coral wash) over a
    // muted lilac base that keeps the colours saturated under ACES tone mapping.
    const slabMat = isIchor
      ? new THREE.MeshStandardMaterial({
          map: lavaTex,
          emissiveMap: lavaTex,
          color: 0x8f7ca8,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: look.base,
          roughness: 0.22,
          metalness: 0.18
        })
      : new THREE.MeshStandardMaterial({
          map: lavaTex,
          color: 0xff3300,
          emissive: new THREE.Color(0xff4400),
          emissiveIntensity: look.base,
          roughness: 0.35,
          metalness: 0.1
        });

    const slabMesh = new THREE.Mesh(new THREE.BoxGeometry(w3d, h3d, d3d), slabMat);
    slabMesh.name = isIchor ? 'ichorHazardSlab' : 'lavaHazardSlab';
    slabMesh.position.set(x3d, y3d, z3d);
    slabMesh.receiveShadow = true;

    // Ichor: a dark Siftslate curb whose teal lip glows (brighter as a fighter nears).
    // Lava: the original obsidian curb; its orange emissive stays 0 until the cue rises.
    const curbMat = isIchor
      ? new THREE.MeshStandardMaterial({
          map: getVoxelTexture('siftite_ore', 1, 1),
          color: 0x5a4a6a,
          emissive: new THREE.Color(0x2dd4bf),
          emissiveIntensity: look.lipBase,
          roughness: 0.55
        })
      : new THREE.MeshStandardMaterial({
          map: getVoxelTexture('obsidian', 1, 1),
          emissive: new THREE.Color(0xff5a1f),
          emissiveIntensity: 0,
          roughness: 0.8
        });
    const curbMesh = new THREE.Mesh(new THREE.BoxGeometry(w3d + 0.35, h3d * 0.85, d3d + 0.35), curbMat);
    curbMesh.name = isIchor ? 'ichorHazardCurb' : 'lavaHazardCurb';
    curbMesh.position.set(x3d, y3d - 0.02, z3d);

    root.add(curbMesh, slabMesh);
    return {
      root,
      slabMesh,
      slabMat,
      curbMesh,
      curbMat,
      data: hazard,
      isIchor,
      // On The Sift the ichor pulse rate and glow follow the Tides (accumulated phase).
      tideDriven: isIchor && this.currentTheme === 'the_sift',
      baseEmissive: look.base,
      pulseRate: look.rate,
      pulsePhase: 0, // accumulated only when tideDriven
      slabCueGain: look.slabCue,
      lipBase: look.lipBase,
      lipCueGain: look.lipCue
    };
  }

  buildPortal(x3d, z3d, isExit, label) {
    const group = new THREE.Group();
    group.position.set(x3d, 0, z3d);

    const theme = this.stageManager?.theme;
    const isRocketCorp = theme === 'rocket_corp' || theme === 'rocket_corp_exterior';
    const isStronghold = theme === 'stronghold';
    const isAncientCity = theme === 'ancient_city';
    const isPaleGarden = theme === 'pale_garden';
    const isIceCaves = theme === 'ice_caves';
    const isDesertPyramid = theme === 'desert_pyramid';
    const isFarLands = theme === 'far_lands';
    const isTheSift = theme === 'the_sift';
    const isOverworld = theme === 'overworld';
    const frameMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture(
        isRocketCorp
          ? 'rocket_corp_wall'
          : (isStronghold ? 'stone_bricks'
          : (isAncientCity ? 'reinforced_deepslate'
          : (isPaleGarden ? 'pale_oak_log'
          : (isIceCaves ? 'blue_ice'
          : (isDesertPyramid ? 'chiseled_sandstone'
          : (isFarLands ? 'glitch_bedrock'
          : (isTheSift ? 'sift_wood'
          : (isOverworld ? 'oak_log' : 'obsidian')))))))),
        1,
        2
      ),
      roughness: isIceCaves ? 0.2 : 0.35,
      metalness: isRocketCorp ? 0.65 : 0.3
    });

    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.6, 0.7), frameMat);
    pillarL.position.set(-1.25, 1.8, 0);
    pillarL.castShadow = true;
    const pillarR = pillarL.clone();
    pillarR.position.set(1.25, 1.8, 0);
    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.7, 0.8),
      isRocketCorp
        ? new THREE.MeshStandardMaterial({ map: getVoxelTexture('rocket_corp_hazard', 4, 1), roughness: 0.4 })
        : frameMat
    );
    lintel.position.set(0, 3.75, 0);
    group.add(pillarL, pillarR, lintel);

    const coreColor = isExit ? 0xef4444 : 0x38bdf8;
    const coreMat = new THREE.MeshBasicMaterial({
      color: coreColor,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide
    });
    const coreMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3.2), coreMat);
    coreMesh.position.set(0, 1.75, 0);
    group.add(coreMesh);

    const signTex = makeTextSignTexture(
      label,
      theme === 'rocket_corp_exterior'
        ? 'OUTSIDE HQ'
        : (isRocketCorp ? 'ROCKET CORP'
        : (isStronghold ? 'STRONGHOLD'
        : (isAncientCity ? 'DEEP DARK'
        : (isPaleGarden ? 'PALE GARDEN'
        : (isIceCaves ? 'ICE CAVES'
        : (isDesertPyramid ? 'DESERT PYRAMID'
        : (isFarLands ? 'FAR LANDS'
        : (isTheSift ? 'THE SIFT'
        : (isOverworld ? 'OVERWORLD' : (isExit ? 'PORTAL' : 'SPAWN')))))))))),
      '#0f172a',
      isRocketCorp
        ? '#ff6b00'
        : (isStronghold ? '#2dd4bf'
        : (isAncientCity ? '#22d3ee'
        : (isPaleGarden ? '#fb923c'
        : (isIceCaves ? '#38bdf8'
        : (isDesertPyramid ? '#f59e0b'
        : (isFarLands ? '#e879f9'
        : (isTheSift ? '#2dd4bf'
        : (isOverworld ? '#4ade80' : (isExit ? '#10b981' : '#38bdf8')))))))))
    );
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 0.9),
      new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
    );
    signMesh.position.set(0, 4.7, 0);
    group.add(signMesh);

    if (isExit) {
      this.exitPortalCore = coreMesh;
      this.exitPortalMat = coreMat;
      this.exitSignMesh = signMesh;
    }

    this.group.add(group);
  }

  createPlatformMesh(p, theme, isMoving = false) {
    const w = p.width * WORLD_TO_3D;
    const h = (p.height || 60) * WORLD_TO_3D;
    const d = (p.depth3d || 170) * WORLD_TO_3D;

    const group = new THREE.Group();
    const texKey = theme === 'command_realm' ? 'gold_block'
      : (theme === 'minecraft' ? 'obsidian'
      : (theme === 'stronghold' ? 'stone_bricks'
      : (theme === 'ice_caves' ? (isMoving ? 'blue_ice' : 'packed_ice')
      : (theme === 'desert_pyramid' ? (isMoving ? 'chiseled_sandstone' : 'sandstone')
      : (theme === 'far_lands' ? (isMoving ? 'glitch_bedrock' : 'far_lands_stone')
      : (theme === 'the_sift' ? (isMoving ? 'sift_wood' : 'siftite_ore')
      : (theme === 'overworld' ? (isMoving ? 'cobblestone' : 'oak_planks')
      : (theme === 'the_end' ? 'purpur_block'
      : (theme === 'aether' ? 'holystone'
      : (theme === 'ancient_city' ? 'deepslate_tiles'
      : (theme === 'pale_garden' ? 'pale_oak_log'
      : (theme === 'youtube' ? 'youtube_floor'
      : (theme === 'chrome' ? 'chrome_floor'
      : (theme === 'spotify' ? 'spotify_floor'
      : (theme === 'slides' ? 'slides_floor'
      : (theme === 'rocket_corp' || theme === 'rocket_corp_exterior' ? 'rocket_corp_wall'
      : (theme === 'lucky_orb' ? 'lucky_block'
      : (theme === 'trophy' ? 'trophy_floor' : 'anvil_iron'))))))))))))))))));

    const bodyMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture(texKey, Math.max(2, Math.round(w / 2)), 2),
      roughness: theme === 'ice_caves' ? 0.22 : 0.45,
      metalness: 0.25
    });

    // Flush Platform Top Alignment (F1):
    // Highest vertex of platform mesh is at exactly +h / 2 = (p.height * WORLD_TO_3D) / 2.
    // Entity resting at to3DY(p.y - p.height) makes crisp, flush contact with zero sinking and zero hover gap.
    const barH = Math.min(0.18, h * 0.35);
    const slabH = Math.max(0.01, h - barH);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, slabH, d), bodyMat);
    slab.position.y = -barH / 2;
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);

    const isAppTheme = theme === 'youtube' || theme === 'chrome' || theme === 'spotify' || theme === 'slides';
    const accentHex = p.accent
      ? new THREE.Color(p.accent).getHex()
      : (isMoving && !isAppTheme ? 0x38bdf8 : this.getThemeAccentColor(theme));

    const headerMat = (theme === 'rocket_corp' || theme === 'rocket_corp_exterior') && !isMoving
      ? new THREE.MeshStandardMaterial({
          map: getVoxelTexture('rocket_corp_hazard', Math.max(4, Math.round(w)), 1),
          roughness: 0.35
        })
      : ((theme === 'overworld' || theme === 'far_lands') && !isMoving
        ? new THREE.MeshStandardMaterial({
            map: getVoxelTexture('grass_top', Math.max(2, Math.round(w / 2)), 2),
            roughness: 0.55
          })
        : (theme === 'ice_caves' && !isMoving
          ? new THREE.MeshStandardMaterial({
              map: getVoxelTexture('snow_block', Math.max(2, Math.round(w / 2)), 2),
              roughness: 0.72
            })
          : (theme === 'desert_pyramid' && !isMoving
            ? new THREE.MeshStandardMaterial({
                map: getVoxelTexture('terracotta_orange', Math.max(2, Math.round(w / 2)), 2),
                roughness: 0.6
              })
            : (theme === 'the_sift' && !isMoving
              ? new THREE.MeshStandardMaterial({
                  map: getVoxelTexture('sift_grass', Math.max(2, Math.round(w / 2)), 2),
                  roughness: 0.55
                })
              : new THREE.MeshStandardMaterial({
                  color: accentHex,
                  emissive: accentHex,
                  emissiveIntensity: 0.38
                })))));
    const headerBar = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.04, barH, d + 0.04),
      headerMat
    );
    headerBar.position.y = slabH / 2;
    headerBar.castShadow = true;
    headerBar.receiveShadow = true;
    group.add(headerBar);

    return group;
  }

  createLaserHazardMesh(laser) {
    const root = new THREE.Group();
    const x3d = to3DX(laser.x + laser.width / 2);
    const y3d = 0.48; // Low shin/knee-height laser beam across the arena floor
    const w3d = laser.width * WORLD_TO_3D;

    const emitterMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.3 });
    const emitterL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.55), emitterMat);
    emitterL.position.set(x3d - w3d / 2, 0.38, 0);
    const emitterR = emitterL.clone();
    emitterR.position.set(x3d + w3d / 2, 0.38, 0);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xff1744,
      transparent: true,
      opacity: 0.92
    });
    const beam = new THREE.Group();
    const coreCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, w3d, 10), beamMat);
    coreCyl.rotation.z = Math.PI / 2;
    coreCyl.position.set(x3d, y3d, 0);
    beam.add(coreCyl);

    // Low cross-depth hazard strip so 3D arena movement sees the active laser zone clearly
    const crossBeam = new THREE.Mesh(
      new THREE.BoxGeometry(w3d, 0.28, 12),
      new THREE.MeshBasicMaterial({
        color: 0xff1744,
        transparent: true,
        opacity: 0.25,
        depthWrite: false
      })
    );
    crossBeam.position.set(x3d, y3d, 0);

    root.add(emitterL, emitterR, beam, crossBeam);
    return { root, beam, crossBeam, beamMat, data: laser };
  }

  createErrorPopupMesh(pop) {
    const w = pop.width * WORLD_TO_3D;
    const h = pop.height * WORLD_TO_3D;
    const tex = makeTextSignTexture(pop.title, pop.msg, '#ece9d8', '#0055ea', '#111827');
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.45), mat);
    box.castShadow = true;
    return box;
  }

  createDesktopIconTotem(icon, accentHex) {
    const group = new THREE.Group();
    const tex = makeTextSignTexture(icon.icon || '▣', icon.label, '#0f172a', '#38bdf8', icon.color || '#ffffff');
    const cube = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.8, 0.5),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 })
    );
    group.add(cube);
    return group;
  }

  buildTrophyRoomMonuments(icons) {
    const pedestalMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture('gold_block', 1, 2),
      metalness: 0.5,
      roughness: 0.3
    });

    icons.forEach((item, idx) => {
      const pedGroup = new THREE.Group();
      const x3d = to3DX(item.x);
      const z3d = idx % 2 === 0 ? -5.8 : -3.8;
      pedGroup.position.set(x3d, 0, z3d);

      const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 2.4), pedestalMat);
      base.position.y = 0.7;
      base.castShadow = true;
      base.receiveShadow = true;
      pedGroup.add(base);

      const signTex = makeTextSignTexture(item.label, 'DEFEATED // ARCHIVED', '#071936', '#ffd54a', item.color || '#ffd54a');
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 0.85),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      plaque.position.set(0, 0.72, 1.22);
      pedGroup.add(plaque);

      // Miniature 3D Statue on top of each pedestal!
      const statue = this.createBossMiniature(item.label);
      statue.position.y = 1.42;
      pedGroup.add(statue);

      this.group.add(pedGroup);
    });

    // Center Spinning 3D Golden Restore Key Monument
    this.trophyKeyGroup = new THREE.Group();
    this.trophyKeyGroup.position.set(0, 11.2, -3.0);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd54a,
      emissive: 0xb45309,
      metalness: 0.8,
      roughness: 0.2
    });
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.24, 12, 24), goldMat);
    bow.position.x = -1.2;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 0.32), goldMat);
    shaft.position.x = 0.7;
    const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.65, 0.32), goldMat);
    tooth1.position.set(1.2, -0.4, 0);
    const tooth2 = tooth1.clone();
    tooth2.position.set(1.8, -0.4, 0);
    this.trophyKeyGroup.add(bow, shaft, tooth1, tooth2);
    this.group.add(this.trophyKeyGroup);
  }

  createBossMiniature(label) {
    if (label.includes('CREEPER')) {
      const rig = new CreeperLordRig3D();
      rig.root.scale.setScalar(0.5);
      return rig.root;
    }
    if (label.includes('CAT')) {
      const rig = new GiantCatRig3D();
      rig.root.scale.setScalar(0.5);
      return rig.root;
    }
    if (label.includes('ORB')) {
      const rig = new LuckyOrbRig3D();
      rig.root.scale.setScalar(0.55);
      return rig.root;
    }
    if (label.includes('TITAN')) {
      const rig = new StickRig3D({ color: '#1b5e20', scale: 0.72, isZombie: true, zombieType: 'titan_boss' });
      return rig.root;
    }
    if (label.includes('DARK')) {
      const rig = new StickRig3D({ color: '#ff1744', scale: 0.68, isHollowHead: true, weaponType: 'vira_blades' });
      return rig.root;
    }
    if (label.includes('DRAGON') || label.includes('END')) {
      const rig = new EnderDragonRig3D();
      rig.root.scale.setScalar(0.32);
      rig.flightGroup.position.y = 1.65;
      return rig.root;
    }
    if (label.includes('WARDEN')) {
      const rig = new WardenBossRig3D();
      rig.root.scale.setScalar(0.38);
      return rig.root;
    }
    if (label.includes('CREAKING') || label.includes('CREEKING')) {
      const rig = new CreakingBossRig3D();
      rig.root.scale.setScalar(0.42);
      return rig.root;
    }
    if (label.includes('ENDERMAN') || label.includes('MUTATED')) {
      const rig = new MutatedEndermanRig3D();
      rig.root.scale.setScalar(0.34);
      return rig.root;
    }
    if (label.includes('BOWSY') || label.includes('MARIO')) {
      const rig = new BowsyMarioRig3D();
      rig.root.scale.setScalar(0.45);
      return rig.root;
    }
    if (label.includes('MERCENAR') || label.includes('ROCKET')) {
      const rig = new StickRig3D({ color: '#1e293b', scale: 0.68, zombieType: 'mercenary_agent', weaponType: 'toolbar_staff' });
      return rig.root;
    }
    if (label.includes('KING')) {
      const rig = new StickRig3D({ color: '#ff8a00', scale: 0.68, hasCrown: true, weaponType: 'staff' });
      return rig.root;
    }
    const rig = new StickRig3D({ color: '#67e8f9', scale: 0.68, isHollowHead: true, zombieType: 'h4c3r' });
    return rig.root;
  }

  redrawMonitorScreen(force = false) {
    const sm = this.stageManager;
    const beat = sm.campaignBeat || EMPTY_MONITOR_BEAT;
    const clearedThrough = sm.currentStage - (sm.isObjectiveComplete ? 0 : 1);
    const keyPieces = sm.isTrophyRoom ? 3 : (clearedThrough < 5 ? 0 : (clearedThrough < 10 ? 1 : (clearedThrough < 11 ? 2 : 3)));
    const whiteVoid = sm.whiteVoidProgress > 0.5;
    // The Sift's tide index comes from syncSiftTideFx (run by update() before this call
    // and by rebuildForStage before its forced redraw), so the footer flips with the tide.
    const tideIndex = sm.theme === 'the_sift' ? this.siftTideIndex : -1;

    // Called every frame: compare cached scalars first (no allocation) and only
    // rebuild the debug key and repaint the canvas when something changed.
    if (!force &&
      this._monTheme === sm.theme &&
      this._monStage === sm.currentStage &&
      this._monStageName === sm.stageName &&
      this._monObjective === sm.isObjectiveComplete &&
      this._monTrophy === sm.isTrophyRoom &&
      this._monWhiteVoid === whiteVoid &&
      this._monBeat === beat &&
      this._monAct === beat.act &&
      this._monMission === beat.mission &&
      this._monBoss === beat.bossLabel &&
      this._monClue === beat.clue &&
      this._monKeyPieces === keyPieces &&
      this._monTideIndex === tideIndex) {
      return;
    }
    this._monTheme = sm.theme;
    this._monStage = sm.currentStage;
    this._monStageName = sm.stageName;
    this._monObjective = sm.isObjectiveComplete;
    this._monTrophy = sm.isTrophyRoom;
    this._monWhiteVoid = whiteVoid;
    this._monBeat = beat;
    this._monAct = beat.act;
    this._monMission = beat.mission;
    this._monBoss = beat.bossLabel;
    this._monClue = beat.clue;
    this._monKeyPieces = keyPieces;
    this._monTideIndex = tideIndex;
    this.lastMonitorStateKey = `${sm.theme}|${sm.currentStage}|${sm.stageName}|${sm.isObjectiveComplete}|${sm.isTrophyRoom}|${whiteVoid}|${beat.act || ''}|${beat.mission || ''}|${beat.bossLabel || ''}|${beat.clue || ''}|${keyPieces}|${tideIndex}`;
    this.lastMonitorRedraw = sm.stageTime;

    const ctx = this.monitorCtx;
    const w = this.monitorCanvas.width;
    const h = this.monitorCanvas.height;
    ctx.save();

    if (sm.whiteVoidProgress > 0.5) {
      ctx.fillStyle = '#f2efe8';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 26px monospace';
      ctx.fillText('untitled.fla — 100% — WHITE VOID OVERRIDE', 48, 72);
      ctx.fillStyle = '#00f5ff';
      ctx.fillRect(48, 100, w - 96, 6);
    } else if (sm.theme === 'stronghold') {
      this.drawStrongholdMonitorBackdrop(ctx, w, h, sm);
    } else if (sm.theme === 'rocket_corp_exterior') {
      this.drawRocketCorpExteriorBackdrop(ctx, w, h, sm);
    } else if (sm.theme === 'rocket_corp') {
      this.drawRocketCorpControlRoom(ctx, w, h, sm);
    } else if (sm.theme === 'ancient_city') {
      this.drawAncientCityCavernBackdrop(ctx, w, h, sm);
    } else if (sm.theme === 'pale_garden') {
      this.drawPaleGardenBackdrop(ctx, w, h, sm);
    } else if (sm.theme === 'ice_caves') {
      this.drawIceCavesMonitorBackdrop(ctx, w, h, sm);
    } else if (sm.theme === 'desert_pyramid') {
      this.drawDesertPyramidMonitorBackdrop(ctx, w, h, sm);
    } else if (sm.theme === 'far_lands') {
      this.drawFarLandsMonitorBackdrop(ctx, w, h, sm);
    } else if (sm.theme === 'the_sift') {
      this.drawTheSiftMonitorBackdrop(ctx, w, h, sm);
    } else if (sm.theme === 'overworld') {
      this.drawOverworldMonitorBackdrop(ctx, w, h, sm);
    } else if (sm.theme === 'dark_core') {
      this.drawAvA8LakeBackdrop(ctx, w, h, sm);
    } else if (sm.theme === 'youtube') {
      this.drawYouTubeMonitorBackdrop(ctx, w, h, sm);
    } else if (sm.theme === 'chrome') {
      this.drawChromeMonitorBackdrop(ctx, w, h, sm);
    } else if (sm.theme === 'spotify') {
      this.drawSpotifyMonitorBackdrop(ctx, w, h, sm);
    } else if (sm.theme === 'slides') {
      this.drawSlidesMonitorBackdrop(ctx, w, h, sm);
    } else {
      ctx.fillStyle = sm.theme === 'bsod' ? '#003999'
        : (sm.theme === 'dark_core' ? '#1a0008'
        : (sm.theme === 'the_end' ? '#120624'
        : (sm.theme === 'aether' ? '#0c3b5e'
        : (sm.theme === 'minecraft' ? '#291218'
        : (sm.theme === 'trophy' ? '#051b3b' : '#0b192c')))));
      ctx.fillRect(0, 0, w, h);

      // Subtle cyber grid
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.14)';
      ctx.lineWidth = 2;
      for (let x = 0; x < w; x += 64) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y < h; y += 64) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      const beat = sm.campaignBeat || {};
      ctx.fillStyle = '#67e8f9';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(`${beat.act || 'ACT I'} // STAGE ${sm.currentStage}: ${sm.stageName.toUpperCase()}`, 42, 54);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px monospace';
      ctx.fillText(`MISSION: ${beat.mission || sm.stageName}`, 42, 104);

      if (beat.bossLabel) {
        ctx.fillStyle = '#ffea00';
        ctx.font = 'bold 26px monospace';
        ctx.fillText(`⚠ BOSS DETECTED: ${beat.bossLabel}`, 42, 150);
      } else if (beat.clue) {
        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 24px monospace';
        ctx.fillText(`TRACE CLUE // ${beat.clue}`, 42, 150);
      }

      // Taskbar at bottom of monitor
      ctx.fillStyle = '#0b4989';
      ctx.fillRect(0, h - 52, w, 52);
      ctx.fillStyle = '#1682c4';
      ctx.fillRect(14, h - 44, 130, 36);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('🪟 START 3D', 26, h - 19);

      const clearedThrough = sm.currentStage - (sm.isObjectiveComplete ? 0 : 1);
      const keyPieces = sm.isTrophyRoom ? 3 : (clearedThrough < 5 ? 0 : (clearedThrough < 10 ? 1 : (clearedThrough < 11 ? 2 : 3)));
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffea00';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(`RESTORE.KEY: ${keyPieces}/3`, w - 28, h - 18);
    }

    ctx.restore();
    this.monitorTexture.needsUpdate = true;
  }

  /**
   * The Sift Tides, arena side: ichor pulse-rate and glow scales (relative to the
   * authored Flow look, so ichor keeps its 0.72 base during Flow), spore drift speed,
   * rift opacity/shimmer and the portal's teal/pink glow, all cross-faded with the
   * tide blend. Writes scalar fields only. Same lerp as mixTideValue, done on named
   * fields so nothing is boxed per frame.
   */
  syncSiftTideFx(stageT) {
    const tide = getSiftTide(stageT, this._siftTide);
    this.siftTideIndex = tide.index;
    const k = tide.blend > 0 ? (tide.blend < 1 ? tide.blend : 1) : 0;
    const tideA = tide.tide;
    const tideB = tide.nextTide;
    const pulse = tideA.ichorPulse + (tideB.ichorPulse - tideA.ichorPulse) * k;
    const glow = tideA.ichorGlow + (tideB.ichorGlow - tideA.ichorGlow) * k;
    this.tideIchorRateScale = pulse > 0 ? pulse / SIFT_FLOW_ICHOR_PULSE : 1.0;
    this.tideIchorGlowScale = glow > 0 ? glow / SIFT_FLOW_ICHOR_GLOW : 1.0;
    const fxA = SIFT_TIDE_ARENA_FX_BY_INDEX[tide.index] || SIFT_TIDE_ARENA_FX.flow;
    const fxB = SIFT_TIDE_ARENA_FX_BY_INDEX[tide.next] || SIFT_TIDE_ARENA_FX.flow;
    this.tideSporeSpeed = fxA.spore + (fxB.spore - fxA.spore) * k;
    this.tideRiftBase = fxA.rift + (fxB.rift - fxA.rift) * k;
    this.tideRiftRate = fxA.riftRate + (fxB.riftRate - fxA.riftRate) * k;
    this.tideTealGlow = fxA.teal + (fxB.teal - fxA.teal) * k;
    this.tidePinkGlow = fxA.pink + (fxB.pink - fxA.pink) * k;
  }

  /** Neutral (authored Flow) tide values for every theme other than The Sift. */
  resetSiftTideFx() {
    const flowFx = SIFT_TIDE_ARENA_FX.flow;
    this.tideIchorRateScale = 1.0;
    this.tideIchorGlowScale = 1.0;
    this.tideSporeSpeed = flowFx.spore;
    this.tideRiftBase = flowFx.rift;
    this.tideRiftRate = flowFx.riftRate;
    this.tideTealGlow = flowFx.teal;
    this.tidePinkGlow = flowFx.pink;
  }

  /**
   * The Sift's per-frame arena work: the Tides sync, the Sonorous Portal (ring, rift,
   * glow crystals, note blocks), the ichor cascades, the Blub stack and the Tides
   * spores (skipped at quality tier 2+). Called from update() on the_sift only.
   * Kept out of update() on purpose: V8 optimizes it on its own inlining budget, so
   * none of its doubles are boxed (measured 0 B/frame). Indexed loops, scalar math.
   */
  updateSiftArena(dt) {
    const sm = this.stageManager;
    const stageT = (sm && typeof sm.stageTime === 'number') ? sm.stageTime : (this._portalTime || 0);
    // Clamped step for the accumulated (rate-varying) phases, so a hitch never jumps them.
    const pdt = dt > 0 ? (dt < TIDE_DT_MAX ? dt : TIDE_DT_MAX) : 0;

    this.syncSiftTideFx(stageT);
    const ichorGlowScale = this.tideIchorGlowScale;
    const sporeSpeed = this.tideSporeSpeed;
    const riftBase = this.tideRiftBase;
    const riftRate = this.tideRiftRate;
    const tealGlow = this.tideTealGlow;
    const pinkGlow = this.tidePinkGlow;

    const shrine = this.siftPortalShrine;
    if (shrine) {
      if (this._siftPortalFlash > 0) {
        const decayed = this._siftPortalFlash - pdt * 1.6;
        this._siftPortalFlash = decayed > 0 ? decayed : 0;
      }
      const flash = this._siftPortalFlash;
      if (shrine.portalRing) {
        shrine.portalRing.rotation.z -= dt * (1.15 + flash * 2.5);
        shrine.portalRing.rotation.y = Math.sin(stageT * 1.4) * 0.32;
      }
      if (shrine.riftMat) {
        this._siftRiftPhase += pdt * riftRate;
        if (this._siftRiftPhase > POOL_PHASE_WRAP) this._siftRiftPhase -= POOL_PHASE_WRAP;
        const op = riftBase + Math.sin(this._siftRiftPhase) * 0.16 + flash * 0.25;
        shrine.riftMat.opacity = op < 0.05 ? 0.05 : (op > 0.95 ? 0.95 : op);
      }
      if (shrine.tealGlowMat) shrine.tealGlowMat.emissiveIntensity = tealGlow + flash * 0.8;
      if (shrine.pinkGlowMat) shrine.pinkGlowMat.emissiveIntensity = pinkGlow + flash * 0.9;
      const noteCubes = shrine.noteCubes;
      if (noteCubes) {
        for (let i = 0; i < noteCubes.length; i++) {
          const nc = noteCubes[i];
          nc.mesh.position.y = nc.baseY + Math.sin(stageT * 4.2 + nc.phase) * 0.34;
          nc.mesh.rotation.y += dt * 2.0;
        }
      }
    }
    const cascades = this.siftIchorCascades;
    for (let i = 0; i < cascades.length; i++) {
      const ic = cascades[i];
      const mat = ic.mat;
      if (!mat) continue;
      // Each cascade owns a cloned (unshared) texture, so incrementing is safe here.
      const tex = mat.map;
      if (tex && tex.offset) tex.offset.y = (tex.offset.y + dt * ic.speed) % 1;
      mat.emissiveIntensity = 0.72 * ichorGlowScale;
    }
    const blubs = this.siftBlubStack;
    for (let i = 0; i < blubs.length; i++) {
      const blub = blubs[i];
      blub.mesh.position.y = blub.baseY + Math.abs(Math.sin(stageT * 3.2 + blub.phase)) * 0.22;
    }
    const spores = this.siftTideSpores;
    if (spores.length > 0 && (this.qualityTier || 0) < 2) {
      // Tide-scaled drift on an accumulated clock (speed changes never jump the spores).
      this._siftSporeClock += pdt * sporeSpeed;
      const clock = this._siftSporeClock;
      const spin = pdt * 1.2 * sporeSpeed;
      for (let i = 0; i < spores.length; i++) {
        const spore = spores[i];
        spore.mesh.position.x = spore.baseX + Math.sin(clock * 1.1 + spore.phase) * 0.45;
        spore.mesh.position.y = spore.baseY + Math.cos(clock * 1.7 + spore.phase) * 0.38;
        spore.mesh.rotation.y += spin;
      }
    }
  }

  // Runs every frame: indexed loops and scalar math only (no allocation).
  update(dt) {
    const sm = this.stageManager;
    // One stage clock for every animation below (falls back to a private clock).
    let stageT;
    if (sm && typeof sm.stageTime === 'number') {
      stageT = sm.stageTime;
    } else {
      this._portalTime = (this._portalTime || 0) + (dt || 0);
      stageT = this._portalTime;
    }
    // Clamped step for the accumulated (rate-varying) phases, so a hitch never jumps them.
    const pdt = dt > 0 ? (dt < TIDE_DT_MAX ? dt : TIDE_DT_MAX) : 0;

    // The Sift: Tides sync + backdrop animation first, so the pools below read this
    // frame's tide scales. Off The Sift the scales stay neutral (set on rebuild).
    const isSift = this.currentTheme === 'the_sift';
    if (isSift) this.updateSiftArena(dt);
    const ichorRateScale = this.tideIchorRateScale;
    const ichorGlowScale = this.tideIchorGlowScale;

    // Sync moving platforms
    const movers = this.movingPlatformMeshes;
    for (let i = 0; i < movers.length; i++) {
      const item = movers[i];
      item.mesh.position.x = to3DX(item.data.x);
      item.mesh.position.y = to3DY(item.data.y - item.data.height / 2);
    }

    // Sync lasers: firing, charging up (laserWarmup: a blinking beam that brightens), or idle
    // (only a faint lane strip, like the 2D dashed line, so the danger zone always shows).
    const lasers = this.laserMeshes;
    const laserHex = telegraphPalette().laser3D;
    for (let i = 0; i < lasers.length; i++) {
      const l = lasers[i];
      const isActive = l.data.timer < l.data.activeDuration;
      const warm = isActive ? null : laserWarmup(l.data);
      const crossMat = l.crossBeam.material;
      if (l.beamMat.color.getHex() !== laserHex) {
        l.beamMat.color.setHex(laserHex);
        crossMat.color.setHex(laserHex);
      }
      l.crossBeam.visible = true;
      if (isActive) {
        l.beam.visible = true;
        l.beamMat.opacity = 0.92;
        crossMat.opacity = 0.25;
      } else if (warm !== null) {
        const blink = Math.sin(warm * Math.PI * 7) > 0 ? 1 : 0.35;
        l.beam.visible = true;
        l.beamMat.opacity = (0.2 + 0.55 * warm) * blink;
        crossMat.opacity = 0.06 + 0.16 * warm;
      } else {
        l.beam.visible = false;
        crossMat.opacity = 0.05;
      }
    }

    // Sync 3D Animated Lava Sea (Stage 7 Nether Core)
    if (this.lavaSeaMat && this.lavaSeaMesh) {
      const tex = this.lavaSeaMat.map;
      if (tex && tex.offset) {
        tex.offset.x = (tex.offset.x + dt * 0.05) % 1;
        tex.offset.y = (tex.offset.y + dt * 0.03) % 1;
      }
      this.lavaSeaMat.emissiveIntensity = 0.8 + Math.sin(stageT * 3.0) * 0.15;
    }

    // Sync Floor Lava / Ichor Hazard Pools
    const pools = this.lavaHazardMeshes;
    if (pools.length > 0) {
      // Same-size pools share one cached texture: derive the scroll from time so
      // it is idempotent (1x speed however many pools use it).
      const scrollX = (stageT * 0.08) % 1;
      const lipFlicker = 0.85 + Math.sin(stageT * 9.0) * 0.15;
      for (let i = 0; i < pools.length; i++) {
        const item = pools[i];
        const slabMat = item.slabMat;
        if (!slabMat) continue;
        const tex = slabMat.map;
        if (tex && tex.offset) tex.offset.x = scrollX;
        const rawCue = item.data ? item.data.cue : 0;
        const cue = rawCue > 0 ? (rawCue < 1 ? rawCue : 1) : 0;
        const base = item.baseEmissive !== undefined ? item.baseEmissive : 0.85;
        const rate = item.pulseRate || 4.0;
        let phase;
        let glow = 1;
        if (item.tideDriven && isSift) {
          phase = item.pulsePhase + pdt * rate * ichorRateScale;
          if (phase > POOL_PHASE_WRAP) phase -= POOL_PHASE_WRAP;
          item.pulsePhase = phase;
          glow = ichorGlowScale;
        } else {
          phase = stageT * rate;
        }
        slabMat.emissiveIntensity = (base + Math.sin(phase) * 0.15) * glow + cue * (item.slabCueGain || 0);
        if (item.curbMat && item.lipCueGain !== undefined) {
          item.curbMat.emissiveIntensity = (item.lipBase || 0) * glow + cue * item.lipCueGain * lipFlicker;
        }
      }
    }

    // Sync Exit Portal color & pulse
    if (this.exitPortalMat && this.exitPortalCore) {
      const isOpen = sm.exitDoor.isOpen;
      this.exitPortalMat.color.setHex(isOpen ? 0x10b981 : 0xef4444);
      this.exitPortalMat.opacity = isOpen ? 0.65 + Math.sin(stageT * 8) * 0.2 : 0.45;
      if (this.exitSignMesh) {
        this.exitSignMesh.position.y = 4.7 + (isOpen ? Math.sin(stageT * 6) * 0.22 : 0);
      }
    }

    // Pulse Stronghold End Portal Eyes of Ender & Starry Void Rift
    if (this.strongholdEndPortal) {
      if (this.strongholdEndPortal.eyeMat) {
        this.strongholdEndPortal.eyeMat.emissiveIntensity = 0.85 + Math.sin(stageT * 4.2) * 0.25;
      }
      if (this.strongholdEndPortal.riftMat) {
        this.strongholdEndPortal.riftMat.opacity = 0.86 + Math.sin(stageT * 3.4) * 0.1;
      }
    }

    // Sweep Outside Rocket Corp Perimeter Searchlights
    const searchlights = this.rocketExteriorSearchlights;
    if (searchlights && searchlights.length > 0) {
      for (let i = 0; i < searchlights.length; i++) {
        const beam = searchlights[i];
        if (beam.pivot) {
          beam.pivot.rotation.z = beam.baseAngle + Math.sin(stageT * beam.speed + beam.phase) * 0.34;
        }
      }
    }

    // Pulse Ancient City Center Portal soul veil
    if (this.ancientCityCenterPortal?.veilMat) {
      this.ancientCityCenterPortal.veilMat.opacity = 0.28 + Math.sin(stageT * 3.2) * 0.07;
    }

    // Pulse Pale Garden Creaking Heart Shrine & Resin Halo
    if (this.paleGardenHeartShrine) {
      if (this.paleGardenHeartShrine.heartMat) {
        this.paleGardenHeartShrine.heartMat.emissiveIntensity = 0.75 + Math.sin(stageT * 4.2) * 0.25;
      }
      if (this.paleGardenHeartShrine.resinRing) {
        this.paleGardenHeartShrine.resinRing.rotation.z = stageT * 0.9;
      }
    }

    // Pulse Ice Caves Blue Ice Crystal Spire & Drift Falling Frost Motes
    if (this.iceCavesCrystalShrine) {
      if (this.iceCavesCrystalShrine.crystalGlowMat) {
        this.iceCavesCrystalShrine.crystalGlowMat.emissiveIntensity = 0.78 + Math.sin(stageT * 3.6) * 0.24;
      }
      if (this.iceCavesCrystalShrine.coreSpire) {
        this.iceCavesCrystalShrine.coreSpire.rotation.y += dt * 0.65;
      }
    }
    const motes = this.iceCavesFrostMotes;
    if (motes && motes.length > 0) {
      for (let i = 0; i < motes.length; i++) {
        const mote = motes[i];
        mote.mesh.position.y -= dt * mote.speedY;
        mote.mesh.position.x = mote.baseX + Math.sin(stageT * 1.4 + mote.phase) * 0.65;
        if (mote.mesh.position.y < 0.6) {
          mote.mesh.position.y = 11.8;
        }
      }
    }

    // Shimmer Desert Pyramid Golden Sunbeams & Flicker Temple Torch/Brazier Flames
    const sunbeams = this.desertPyramidSunbeams;
    if (sunbeams && sunbeams.length > 0) {
      for (let i = 0; i < sunbeams.length; i++) {
        const beam = sunbeams[i];
        if (beam.mat) {
          beam.mat.opacity = beam.baseOpacity + Math.sin(stageT * 2.2 + beam.phase) * 0.045;
        }
      }
    }
    const flames = this.desertPyramidFlames;
    if (flames && flames.length > 0) {
      for (let i = 0; i < flames.length; i++) {
        const flame = flames[i];
        const s = 0.88 + Math.sin(stageT * 10.5 + flame.phase) * 0.18;
        flame.mesh.scale.set(1, s, 1);
        flame.mesh.position.y = flame.baseY + (s - 1) * 0.14;
      }
    }

    // Animate Far Lands Jittering Chunks, Flowing Cascades & Overflow Beacon
    const chunks = this.farLandsJitterChunks;
    if (chunks && chunks.length > 0) {
      const stepTick = Math.floor(stageT * 7);
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        // Subtle 32-bit floating-point coordinate stutter + vertical bob
        const jitterX = Math.sin(stepTick * 2.1 + chunk.phase) * 0.16;
        chunk.mesh.position.x = chunk.baseX + jitterX;
        chunk.mesh.position.y = chunk.baseY + Math.sin(stageT * 2.3 + chunk.phase) * 0.35;
      }
    }
    const farCascades = this.farLandsCascades;
    if (farCascades && farCascades.length > 0) {
      for (let i = 0; i < farCascades.length; i++) {
        const cas = farCascades[i];
        if (cas.mat?.map?.offset) {
          cas.mat.map.offset.y = (cas.mat.map.offset.y + dt * cas.speed) % 1;
        }
      }
    }
    if (this.farLandsBeacon) {
      if (this.farLandsBeacon.glitchRing) {
        this.farLandsBeacon.glitchRing.rotation.z += dt * 1.4;
        this.farLandsBeacon.glitchRing.rotation.y = Math.sin(stageT * 1.8) * 0.45;
      }
      if (this.farLandsBeacon.magentaGlowMat) {
        this.farLandsBeacon.magentaGlowMat.emissiveIntensity = 0.78 + Math.sin(stageT * 5.2) * 0.25;
      }
    }

    // Animate Overworld Clouds & Flowing River
    const clouds = this.overworldClouds;
    if (clouds && clouds.length > 0) {
      for (let i = 0; i < clouds.length; i++) {
        const cloud = clouds[i];
        cloud.mesh.position.x += dt * cloud.speed;
        if (cloud.mesh.position.x > 34) {
          cloud.mesh.position.x = -34;
        }
      }
    }
    if (this.overworldWaterMesh?.material?.map?.offset) {
      this.overworldWaterMesh.material.map.offset.x = (this.overworldWaterMesh.material.map.offset.x + dt * 0.09) % 1;
    }

    // Animate App Gauntlet 3D Props (YouTube, Chrome, Spotify, Slides)
    const appTime = stageT;
    if (this.youtubePlayMonument?.playPrism) {
      const pulse = 1 + Math.sin(appTime * 4.5) * 0.08;
      this.youtubePlayMonument.playPrism.scale.set(pulse, 1, pulse);
    }
    if (this.chromeLogoGroup) {
      this.chromeLogoGroup.rotation.z -= dt * 1.15;
    }
    if (this.spotifyVinylDisc) {
      this.spotifyVinylDisc.rotation.y += dt * 2.4;
    }
    if (this.spotifyEqualizerBars && this.spotifyEqualizerBars.length > 0) {
      for (let i = 0; i < this.spotifyEqualizerBars.length; i++) {
        const entry = this.spotifyEqualizerBars[i];
        const wave = 0.5 + 0.5 * Math.sin(appTime * 7.5 + entry.index * 0.72) * Math.cos(appTime * 3.1 + entry.index * 0.35);
        const h = 1.1 + wave * 5.2;
        entry.barMesh.scale.y = h;
        entry.barMesh.position.y = 0.4 + h * 0.5;
        entry.capMesh.position.y = 0.58 + h;
      }
    }
    if (this.slidesChartBars && this.slidesChartBars.length > 0) {
      for (let i = 0; i < this.slidesChartBars.length; i++) {
        const entry = this.slidesChartBars[i];
        const dynH = Math.max(1.2, entry.baseH + Math.sin(appTime * 2.8 + entry.index * 1.1) * 0.45);
        entry.bar.scale.y = dynH;
        entry.bar.position.y = 0.6 + dynH * 0.5;
      }
    }

    // Spin Trophy Key if in Trophy Room
    if (this.trophyKeyGroup) {
      this.trophyKeyGroup.rotation.y += dt * 1.8;
    }

    // Floating desktop icons gentle bob
    const props = this.floatingProps;
    for (let i = 0; i < props.length; i++) {
      props[i].position.y += Math.sin(stageT * 3 + i) * 0.004;
    }

    this.redrawMonitorScreen(false);
  }
}

// The theme builders and monitor backdrops live in their own modules; they are
// Arena3DBuilder methods, put back on the prototype the way class methods are
// (non-enumerable), so `this.buildStrongholdSanctum()` and friends work as before.
for (const methods of [WORLD_THEME_BUILDERS, DESKTOP_THEME_BUILDERS, MONITOR_BACKDROPS]) {
  for (const name of Object.keys(methods)) {
    Object.defineProperty(Arena3DBuilder.prototype, name, { value: methods[name], writable: true, configurable: true, enumerable: false });
  }
}
