// ============================================================================
// The 3D arena: floors, the giant monitor, platforms, hazards, portals and the
// per-frame update. What stands in each room is in places3d.js, what hangs on its wall
// in story_monitors.js; shared constants and helpers are in arena3d_shared.js.
// ============================================================================
import * as THREE from '../lib/three.module.min.js';
import { getVoxelTexture, getThemeFloorTextureKey } from './textures3d.js?v=12.1';
import {
  StickRig3D,
  LuckyOrbRig3D
} from './models3d.js?v=13.6';
import { DirectorKaboomRig3D, FoldwingRig3D, GiantCatRig3D, LightSleeperRig3D, LongErrorRig3D, NobodyRig3D, OldTockRig3D } from './cast_rigs3d.js?v=1.1';
import { ChefScorchRig3D } from './chef_rig3d.js?v=1.1';
// getSiftTide gives the shared tide clock (index / next / blend). The arena lerps the
// tide fields by name itself rather than calling mixTideValue every frame: that
// helper's dynamic-key lookups box their doubles in V8 (~40-60 B/frame measured).
import { getSiftTide, SIFT_TIDES } from './stage_toy_fx.js?v=3.2';
import { laserWarmup } from './hazard_ai.js?v=3.5';
import { telegraphPalette } from './telegraph_palette.js?v=1.1';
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
} from './arena3d_shared.js?v=3.2';
import { PLACE_BUILDERS } from './places3d.js?v=1.7';
import { buildStatues } from './gallery3d.js?v=1.2';
import { RoomShapes3D } from './room_shapes3d.js?v=1.3';
import { PLACE_LOOKS } from './place_looks.js?v=1.4';
import { placeLife } from './place_life.js?v=1.8';
import { drawStoryMonitor, getStoryMonitor } from './story_monitors.js?v=1.9';
import { drawWallBand } from './stage_logos.js?v=1.8';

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
} from './arena3d_shared.js?v=3.2';

/** What is written over the doors, where it is not START and EXIT. */
const DOOR_SIGNS = Object.freeze({
  drawing_vault: ['START', 'ROUND DOOR'],
  ice_caves: ['CAVE ENTRY', 'PYRAMID GATE'],
  desert_pyramid: ['TOMB ENTRY', 'VILLAGE EXIT'],
  spillover: ['SCREEN EDGE', 'BEACH EXIT'],
  the_sift: ['TIDES ENTRY', 'APP RIFT'],
  rocket_corp_exterior: ['PLAZA GATE', 'HQ LOBBY'],
  rocket_corp: ['AIRLOCK IN', 'SECTOR EXIT']
});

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
    this._monPainted = -1;

    // Adaptive quality (Game3D calls applyQualityTier): 2+ hides Sift spores and backdrop shadows.
    this.qualityTier = 0;
    // The Sift Tides: private scratch for getSiftTide plus accumulated phases (no jumps when rates change).
    // siftTideIndex is the current tide (index into SIFT_TIDES); the monitor footer follows it.
    this._siftTide = { index: 0, next: 1, blend: 0, tide: SIFT_TIDES[0], nextTide: SIFT_TIDES[1] };
    this.siftTideIndex = 0;
    this._siftSporeClock = 0;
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
        holes3D.push({ hx0, hx1, hz0, hz1, gap: h.gap === true });
      }
    }

    if (holes3D.length === 0) {
      const floorTex = getVoxelTexture(floorKey, 31, 13);
      this.floorMat = new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.55,
        metalness: 0.1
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
              roughness: 0.55,
              metalness: 0.1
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
      color: PLACE_LOOKS[theme]?.rubble ?? 0x1e293b,
      roughness: 0.85
    });
    const abyssMat = (!isFloating && !isLava)
      ? new THREE.MeshBasicMaterial({ color: 0x03050a })
      : null;

    for (let i = 0; i < holes3D.length; i++) {
      const h = holes3D[i];
      if (h.gap) continue; // this floor never was there: no shaft, no rubble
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
    this.place = null;
    this.siftTideSpores = [];
    this._siftPortalFlash = 0;
    this.groundHoles = [];

    if (stageManager) this.stageManager = stageManager;
    const sm = stageManager || this.stageManager;
    const theme = themeOverride || sm?.theme || 'desktop';
    const floorKey = getThemeFloorTextureKey(theme, false);
    const look = PLACE_LOOKS[theme];
    const floorW = 62;
    const floorD = 26;

    // The wall frame belongs to the stage's own world.
    this.monitorFrame?.material?.color?.setHex(getStoryMonitor(theme)?.frame ?? 0x0f172a);

    if (this.standNeck) this.standNeck.visible = !look;

    // 1. Voxel Arena Floor + Sub-floor Strata (dynamically sliceable for craters)
    const subTexKey = look ? look.sub : 'anvil_iron';
    this.currentTheme = theme;
    this.currentFloorKey = floorKey;
    this.currentSubTexKey = subTexKey;
    this.floorGroup = new THREE.Group();
    this.floorGroup.name = 'arenaFloorGroup';
    this.group.add(this.floorGroup);
    this.rebuildFloorMeshes();

    // 1b. 3D Animated Lava Sea Mesh (Stage 7 Lava Core)
    if (theme === 'lava_core') {
      this.buildLavaSea();
    }

    // Glowing Arena Border Rails
    // Border rails are omitted on open-edge stages (floating islands & Lava Core) to permit free passage and void falling
    const accentHex = this.getThemeAccentColor(theme);
    if (!isOpenEdgeTheme(theme)) {
      const railMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 0.55,
        roughness: 0.25
      });
      const railNorth = new THREE.Mesh(new THREE.BoxGeometry(floorW, 0.35, 0.45), railMat);
      railNorth.name = 'railNorth';
      railNorth.userData = { isRail: true, side: 'north' };
      railNorth.position.set(0, 0.18, -floorD / 2 + 0.25);
      const railSouth = railNorth.clone();
      railSouth.name = 'railSouth';
      railSouth.userData = { isRail: true, side: 'south' };
      railSouth.position.set(0, 0.18, floorD / 2 - 0.25);
      const wallX = to3DX(980) + 0.55;
      const railWest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, floorD), railMat);
      railWest.name = 'railWest';
      railWest.userData = { isRail: true, side: 'west' };
      railWest.position.set(-wallX, 0.55, 0);
      const railEast = railWest.clone();
      railEast.name = 'railEast';
      railEast.userData = { isRail: true, side: 'east' };
      railEast.position.set(wallX, 0.55, 0);
      this.group.add(railNorth, railSouth, railWest, railEast);
    }

    // 2. What stands in the room (places3d.js)
    this.buildPlace(theme);

    // 3. Start Portal & Exit Portal (set slightly back in Z so the full player figure is always visible in front)
    const [startLabel, exitLabel] = sm.isTrophyRoom ? ['ENTRY', 'RESULTS'] : DOOR_SIGNS[theme] || ['START', 'EXIT'];
    this.buildPortal(to3DX(sm.entranceDoor.x), -2.2, false, startLabel);
    this.buildPortal(to3DX(sm.exitDoor.x), -2.2, true, exitLabel, to3DY(sm.exitDoor.y || 0));

    // 4. Static Platforms (3D Voxel Slabs)
    sm.platforms.forEach((p, idx) => {
      const zOffset = this.getPlatformZ(idx, sm.platforms.length);
      p.z3d = zOffset;
      p.depth3d = p.deep || 260;
      const mesh = this.createPlatformMesh(p, theme);
      mesh.position.set(to3DX(p.x), to3DY(p.y - p.height / 2), to3DZ(zOffset));
      this.group.add(mesh);
      this.platformMeshes.push({ data: p, mesh });
    });

    // 5. Moving Platforms
    sm.movingPlatforms.forEach((p) => {
      const zOffset = 0;
      p.z3d = zOffset;
      p.depth3d = p.deep || 260;
      const mesh = this.createPlatformMesh(p, theme, true);
      mesh.position.set(to3DX(p.x), to3DY(p.y - p.height / 2), to3DZ(zOffset));
      this.group.add(mesh);
      this.movingPlatformMeshes.push({ data: p, mesh });
    });

    this.roomShape = new RoomShapes3D(this.group, sm); // what else gives a room its shape

    // 6. Laser Hazards
    sm.laserHazards.forEach((laser) => {
      const laserGroup = this.createLaserHazardMesh(laser);
      this.group.add(laserGroup.root);
      this.laserMeshes.push(laserGroup);
    });

    // 6b. Floor Lava Hazards (Stage 7 Lava Core or authored hazards)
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
      buildStatues(this.group, (label) => this.createBossMiniature(label));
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
   * Tier 0-1: full detail. Tier 2+: the notes over The Sift are hidden, and their
   * update is skipped. Safe on any theme.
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
    return t;
  }

  /**
   * Rings the bell of The Sift, e.g. when somebody hits the Tide Chime. strength is
   * 0..1; it dies away over ~0.6 s in update().
   */
  pulseSiftPortal(strength = 1) {
    const s = Number.isFinite(strength) ? Math.max(0, Math.min(1, strength)) : 1;
    if (s > this._siftPortalFlash) this._siftPortalFlash = s;
  }

  getPlatformZ() {
    return 0;
  }

  getThemeAccentColor(theme) {
    return PLACE_LOOKS[theme]?.accent ?? 0x38bdf8;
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
    const isWax = hazard?.hazardKind === 'wax';
    const lavaTex = getVoxelTexture(isIchor ? 'sift_ichor' : (isWax ? 'hot_wax' : 'lava'), isWax ? 2 : repX, isWax ? 2 : repZ);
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
          color: isWax ? 0xffb0a8 : 0xff3300,
          emissive: new THREE.Color(isWax ? 0xa01020 : 0xff4400),
          emissiveIntensity: look.base,
          roughness: 0.35,
          metalness: 0.1
        });

    const slabMesh = new THREE.Mesh(new THREE.BoxGeometry(w3d, h3d, d3d), slabMat);
    slabMesh.name = isIchor ? 'ichorHazardSlab' : 'lavaHazardSlab';
    slabMesh.position.set(x3d, y3d, z3d);
    slabMesh.receiveShadow = true;

    // Ichor: a dark Siftslate curb whose teal lip glows (brighter as a fighter nears).
    // Lava: the original ink_stone curb; its orange emissive stays 0 until the cue rises.
    const curbMat = isIchor
      ? new THREE.MeshStandardMaterial({
          map: getVoxelTexture('siftite_ore', 1, 1),
          color: 0x5a4a6a,
          emissive: new THREE.Color(0x2dd4bf),
          emissiveIntensity: look.lipBase,
          roughness: 0.55
        })
      : new THREE.MeshStandardMaterial({
          map: getVoxelTexture(isWax ? 'vault_floor' : 'ink_stone', 1, 1),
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

  buildPortal(x3d, z3d, isExit, label, y3d = 0) {
    const group = new THREE.Group();
    group.position.set(x3d, y3d, z3d);

    const theme = this.stageManager?.theme;
    const look = PLACE_LOOKS[theme];
    const frameMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture(look ? look.door : 'ink_stone', 1, 2),
      roughness: 0.35,
      metalness: 0.3
    });

    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.6, 0.7), frameMat);
    pillarL.position.set(-1.25, 1.8, 0);
    pillarL.castShadow = true;
    const pillarR = pillarL.clone();
    pillarR.position.set(1.25, 1.8, 0);
    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.7, 0.8),
      frameMat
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
      look ? String(this.stageManager.stageName).toUpperCase() : (isExit ? 'PORTAL' : 'SPAWN'),
      '#0f172a',
      look ? look.title : (isExit ? '#10b981' : '#38bdf8')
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
    const look = PLACE_LOOKS[theme];
    const paved = p.solid || (p.deep > 500 && theme === 'rocket_corp_exterior'); // a floor of its own: tiles on top
    const texKey = look ? (isMoving ? look.moving : paved ? look.sub : look.platform) : 'anvil_iron';

    const bodyMat = new THREE.MeshStandardMaterial({
      map: getVoxelTexture(texKey, Math.max(2, Math.round(w / 2)), 2),
      roughness: paved ? 0.8 : 0.45,
      metalness: paved ? 0 : 0.25
    });
    if (paved) { // one walks under these: their undersides keep some light
      bodyMat.emissiveMap = bodyMat.map;
      bodyMat.emissive.setHex(0xffffff);
      bodyMat.emissiveIntensity = 0.2;
    }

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

    const accentHex = p.accent
      ? new THREE.Color(p.accent).getHex()
      : (look ? (isMoving ? look.movingTop : look.top) : 0x38bdf8);
    const headerMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: look ? 0.1 : 0.38
    });
    const headerBar = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.04, barH, d + 0.04),
      paved ? [headerMat, headerMat, new THREE.MeshStandardMaterial({
        map: getVoxelTexture(getThemeFloorTextureKey(theme, false), Math.round(w / 2), Math.round(d / 2)),
        emissive: p.solid ? 0x4a3816 : 0x101c30,
        roughness: 0.7
      }), headerMat, headerMat, headerMat] : headerMat
    );
    headerBar.position.y = slabH / 2;
    headerBar.castShadow = true;
    headerBar.receiveShadow = true;
    group.add(headerBar);
    if (look && !paved) this.dressPlatform(group, p, theme, d);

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
    const tex = PLACE_LOOKS[this.currentTheme]
      ? makeTextSignTexture(pop.title, pop.msg, '#fffaf0', '#e2574c', '#1a1c2e')
      : makeTextSignTexture(pop.title, pop.msg, '#ece9d8', '#0055ea', '#111827');
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.45), mat);
    box.castShadow = true;
    return box;
  }

  createDesktopIconTotem(icon, accentHex) {
    const group = new THREE.Group();
    if (this.buildPlaceCard(group, icon)) return group;
    const tex = makeTextSignTexture(icon.icon || '▣', icon.label, '#0f172a', '#38bdf8', icon.color || '#ffffff');
    const cube = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.8, 0.5),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 })
    );
    group.add(cube);
    return group;
  }

  /** The small model of a boss for the hall at the end, in a pose. */
  createBossMiniature(label) {
    const has = (word) => label.includes(word);
    const stand = (rig, scale, state = {}, turn = 0) => {
      const holder = new THREE.Group(); // a rig may set its own scale and turn
      holder.add(rig.root);
      holder.scale.setScalar(scale);
      rig.update?.({ pose: 'idle', timer: 0.4, animTimer: 0.4, dt: 0.016, facing: 1, isGrounded: true, ...state });
      rig.root.rotation.y += turn;
      return holder;
    };
    const stick = (scale, look) => {
      const { scale: own = 1, ...rest } = look;
      return stand(new StickRig3D({ ...rest, scale: own }), scale, { weaponType: look.weaponType }, Math.PI / 2);
    };
    if (has('KABOOM')) return stand(new DirectorKaboomRig3D(), 0.5);
    if (has('CAT')) return stand(new GiantCatRig3D(), 0.5);
    if (has('ORB')) return stand(new LuckyOrbRig3D(), 0.55);
    if (has('FOLDWING')) return stand(new FoldwingRig3D(), 0.34);
    if (has('SLEEPER')) return stand(new LightSleeperRig3D(), 0.38);
    if (has('TOCK')) return stand(new OldTockRig3D(), 0.42);
    if (has('LONG ERROR')) return stand(new LongErrorRig3D(), 0.34);
    if (has('CHEF')) return stand(new ChefScorchRig3D(), 0.45);
    if (has('NOBODY')) return stand(new NobodyRig3D(), 0.62);
    if (has('VICTIM')) return stick(0.72, { color: '#94a3b8', isHollowHead: true, zombieType: 'victim_boss' });
    if (has('TITAN')) return stick(0.66, { color: '#1b5e20', scale: 1, isZombie: true, zombieType: 'titan_boss' });
    if (has('DARK')) return stick(0.68, { color: '#ff1744', isHollowHead: true, weaponType: 'vira_blades' });
    if (has('MERCENAR')) return stick(0.68, { color: '#1e293b', zombieType: 'mercenary_agent', weaponType: 'toolbar_staff' });
    if (has('KING')) return stick(0.68, { color: '#ff8a00', hasCrown: true, weaponType: 'staff' });
    return stick(0.68, { color: '#67e8f9', isHollowHead: true, zombieType: 'h4c3r' });
  }

  redrawMonitorScreen(force = false) {
    const sm = this.stageManager;
    const beat = sm.campaignBeat || EMPTY_MONITOR_BEAT;
    const clearedThrough = sm.currentStage - (sm.isObjectiveComplete ? 0 : 1);
    const keyPieces = sm.isTrophyRoom ? 3 : (clearedThrough < 5 ? 0 : (clearedThrough < 10 ? 1 : (clearedThrough < 11 ? 2 : 3)));
    const whiteVoid = sm.whiteVoidProgress > 0.5;
    // In the village the wall follows the paint.
    const painted = sm.theme === 'pencil_village' ? Math.round(placeLife.paint * 12) : -1;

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
      this._monPainted === painted) {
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
    this._monPainted = painted;
    this.lastMonitorStateKey = `${sm.theme}|${sm.currentStage}|${sm.stageName}|${sm.isObjectiveComplete}|${sm.isTrophyRoom}|${whiteVoid}|${beat.act || ''}|${beat.mission || ''}|${beat.bossLabel || ''}|${beat.clue || ''}|${keyPieces}|${painted}`;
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
    } else {
      drawStoryMonitor(ctx, w, h, sm, keyPieces);
    }
    if (!whiteVoid && !sm.isTrophyRoom) drawWallBand(ctx, w, h, sm.currentStage, PLACE_LOOKS[sm.theme]?.skirt);

    ctx.restore();
    this.monitorTexture.needsUpdate = true;
  }

  /**
   * The Sift Tides, arena side: ichor pulse-rate and glow scales (relative to the Flow
   * look, so ichor keeps its 0.72 base during Flow), how fast the notes drift and how
   * much the bell glows, cross-faded with the tide blend. Writes scalar fields only.
   * Same lerp as mixTideValue, done on named fields so nothing is boxed per frame.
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
    this.tideTealGlow = fxA.teal + (fxB.teal - fxA.teal) * k;
  }

  /** Neutral (authored Flow) tide values for every theme other than The Sift. */
  resetSiftTideFx() {
    const flowFx = SIFT_TIDE_ARENA_FX.flow;
    this.tideIchorRateScale = 1.0;
    this.tideIchorGlowScale = 1.0;
    this.tideSporeSpeed = flowFx.spore;
    this.tideTealGlow = flowFx.teal;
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

    // The Sift: the tides first, so the pools and the room below read this
    // frame's tide scales. Off The Sift the scales stay neutral (set on rebuild).
    const isSift = this.currentTheme === 'the_sift';
    if (isSift) {
      this.syncSiftTideFx(stageT);
      if (this._siftPortalFlash > 0) this._siftPortalFlash = Math.max(0, this._siftPortalFlash - pdt * 1.6);
    }
    const ichorRateScale = this.tideIchorRateScale;
    const ichorGlowScale = this.tideIchorGlowScale;

    // Sync moving platforms
    const movers = this.movingPlatformMeshes;
    for (let i = 0; i < movers.length; i++) {
      const item = movers[i];
      item.mesh.position.x = to3DX(item.data.x);
      item.mesh.position.y = to3DY(item.data.y - item.data.height / 2);
      item.mesh.visible = !(item.data._gone > 0);
    }
    // Platforms a Smudge has rubbed out (new_foes.js).
    const slabs = this.platformMeshes;
    for (let i = 0; i < slabs.length; i++) slabs[i].mesh.visible = !(slabs[i].data._gone > 0 || slabs[i].data.off);

    // Sync lasers: firing, charging up (laserWarmup: a blinking beam that brightens), or idle
    // (only a faint lane strip, like the 2D dashed line, so the danger zone always shows).
    const lasers = this.laserMeshes;
    const laserHex = telegraphPalette().laser3D;
    for (let i = 0; i < lasers.length; i++) {
      const l = lasers[i];
      if (l.x0 === undefined) { l.x0 = l.data.x; l.y0 = l.data.y < -100 ? -38 : l.data.y; } // built for a beam on the ground
      l.root.position.x = (l.data.x - l.x0) * WORLD_TO_3D; // some stages move their beams (rule_book.js)
      l.root.position.y = to3DY(l.data.y - l.y0);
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

    // Sync 3D Animated Lava Sea (Stage 7 Lava Core)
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

    this.stepPlace(dt, stageT);
    this.roomShape?.step(sm, stageT);

    // Floating desktop icons gentle bob
    const props = this.floatingProps;
    for (let i = 0; i < props.length; i++) {
      props[i].position.y += Math.sin(stageT * 3 + i) * 0.004;
    }

    this.redrawMonitorScreen(false);
  }
}

// The scenery lives in its own module; its functions are Arena3DBuilder methods, put on
// the prototype the way class methods are (non-enumerable).
for (const methods of [PLACE_BUILDERS]) {
  for (const name of Object.keys(methods)) {
    Object.defineProperty(Arena3DBuilder.prototype, name, { value: methods[name], writable: true, configurable: true, enumerable: false });
  }
}
