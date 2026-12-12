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
} from './models3d.js?v=11.4';
// getSiftTide gives the shared tide clock (index / next / blend). The arena lerps the
// tide fields by name itself rather than calling mixTideValue every frame: that
// helper's dynamic-key lookups box their doubles in V8 (~40-60 B/frame measured).
import { getSiftTide, SIFT_TIDES } from './stage_toy_fx.js?v=1.0';
import { laserWarmup } from './hazard_ai.js?v=1.3';
import { telegraphPalette } from './telegraph_palette.js?v=1.0';

// Shared fallback so redrawMonitorScreen never allocates an empty beat per frame.
const EMPTY_MONITOR_BEAT = Object.freeze({});

// The Sift Tides, arena side. Flow is the authored baseline (the values the
// arena had before the tides existed); the other tides shift the backdrop.
// spore = spore drift speed multiplier, rift = portal rift base opacity,
// riftRate = rift shimmer speed (rad/s), teal / pink = portal glow intensities.
const SIFT_TIDE_ARENA_FX = Object.freeze({
  flow: Object.freeze({ spore: 1.0, rift: 0.52, riftRate: 3.8, teal: 0.92, pink: 0.85 }),
  thrive: Object.freeze({ spore: 1.3, rift: 0.62, riftRate: 2.6, teal: 0.76, pink: 1.12 }),
  endure: Object.freeze({ spore: 0.6, rift: 0.4, riftRate: 5.4, teal: 0.6, pink: 0.66 })
});
// The same table indexed like SIFT_TIDES (built once at load), so the per-frame
// lookup is an array index, not a dynamic-key property read.
const SIFT_TIDE_ARENA_FX_BY_INDEX = Object.freeze(
  SIFT_TIDES.map((tide) => SIFT_TIDE_ARENA_FX[tide.id] || SIFT_TIDE_ARENA_FX.flow)
);
// Ichor pulse rate and glow are scaled relative to the Flow tide (the authored look).
const SIFT_FLOW_ICHOR_PULSE = SIFT_TIDES[0].ichorPulse > 0 ? SIFT_TIDES[0].ichorPulse : 1;
const SIFT_FLOW_ICHOR_GLOW = SIFT_TIDES[0].ichorGlow > 0 ? SIFT_TIDES[0].ichorGlow : 1;
const POOL_PHASE_WRAP = Math.PI * 2000; // keeps accumulated pulse phases small (a 2*pi multiple: no jump)

// Floor-pool looks. Ichor keeps its authored 0.72 base glow and slower pulse;
// lava keeps the original 0.85 + sin(4t) * 0.15 look. The cue gains apply the
// per-frame hazard proximity cue (hazard.cue, 0..1) set by the game loop.
const POOL_LOOK_LAVA = Object.freeze({ base: 0.85, rate: 4.0, slabCue: 0.25, lipBase: 0, lipCue: 0.8 });
const POOL_LOOK_ICHOR = Object.freeze({ base: 0.72, rate: 2.2, slabCue: 0.45, lipBase: 0.32, lipCue: 1.05 });

const TIDE_DT_MAX = 0.25; // clamp for accumulated animation phases (no jumps after a hitch)

export const WORLD_TO_3D = 1 / 34;
export const ARENA_HALF_X = 980;
export const ARENA_HALF_Z = 380;
export const ISLAND_FLOOR_BOUNDS = Object.freeze({ halfX: 980, halfZ: 380 });

export function isFloatingIslandTheme(theme) {
  return theme === 'the_end' || theme === 'aether' || theme === 'cloud_cache' || theme === 'lucky_orb';
}

export function isOpenEdgeTheme(theme) {
  return isFloatingIslandTheme(theme) || theme === 'minecraft';
}

export function isLavaSeaTheme(theme) {
  return theme === 'minecraft';
}

export function to3DX(x) {
  return x * WORLD_TO_3D;
}
export function to3DY(y) {
  return -y * WORLD_TO_3D;
}
export function to3DZ(z) {
  return (z || 0) * WORLD_TO_3D;
}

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

function makeTextSignTexture(title, subtitle = '', bg = '#1e293b', border = '#38bdf8', textCol = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 90);
  ctx.fillStyle = border;
  ctx.fillRect(0, 0, 256, 22);
  ctx.fillStyle = '#ff5f56';
  ctx.fillRect(210, 6, 10, 10);
  ctx.fillStyle = '#ffbd2e';
  ctx.fillRect(224, 6, 10, 10);
  ctx.fillStyle = '#27c93f';
  ctx.fillRect(238, 6, 10, 10);
  ctx.fillStyle = textCol;
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(title).slice(0, 22), 128, 54);
  if (subtitle) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(String(subtitle).slice(0, 26), 128, 78);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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
  }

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
  }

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
  }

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
  }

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
  }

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
  }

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
  }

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
  }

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
  }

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
  }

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
  }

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
  }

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
  }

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
  }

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
    if (theme === 'youtube') {
      this.buildYouTubeStudioArena();
      return;
    }
    if (theme === 'chrome') {
      this.buildChromeBrowserArena();
      return;
    }
    if (theme === 'spotify') {
      this.buildSpotifyPlayerArena();
      return;
    }
    if (theme === 'slides') {
      this.buildSlidesPresentationArena();
      return;
    }

    const texKey = theme === 'minecraft' || theme === 'the_end' ? 'obsidian'
      : (theme === 'command_realm' || theme === 'trophy' ? 'gold_block'
      : (theme === 'lucky_orb' ? 'lucky_block'
      : (theme === 'aether' ? 'holystone'
      : (theme === 'creeper_clan' ? 'creeper_moss' : getThemeFloorTextureKey(theme)))));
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
  }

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
  }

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
  }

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
  }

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

  drawAncientCityCavernBackdrop(ctx, w, h, sm) {
    // 1. Abyssal Deep Dark Cavern Sky & Sculk Mist
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#02070c');
      grad.addColorStop(0.6, '#051520');
      grad.addColorStop(1, '#082433');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#04121c';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Jagged Deepslate Cavern Stalactites along ceiling
    ctx.fillStyle = '#0e1722';
    for (let sx = 0; sx < w; sx += 58) {
      const dropH = 42 + ((sx * 37) % 75);
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 29, dropH);
      ctx.lineTo(sx + 58, 0);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Bioluminescent Sculk Stars & Veins across Cavern Wall
    const starCols = ['#06b6d4', '#22d3ee', '#67e8f9', '#0e7490'];
    for (let i = 0; i < 68; i++) {
      ctx.fillStyle = starCols[i % starCols.length];
      const px = (i * 157 + 23) % (w - 20) + 10;
      const py = 55 + ((i * 97 + 19) % (h - 140));
      ctx.fillRect(px, py, i % 3 === 0 ? 4 : 2, i % 3 === 0 ? 4 : 2);
    }

    // 4. Distant Ruined Deepslate City Silhouettes & Soul Fire Beacons
    const towers = [90, 220, 760, 890];
    towers.forEach((tx, idx) => {
      const tw = 68;
      const th = idx % 2 === 0 ? 195 : 155;
      ctx.fillStyle = '#111824';
      ctx.fillRect(tx, h - 68 - th, tw, th);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx + 14, h - 68 - th + 24, tw - 28, 36);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.fillRect(tx + 16, h - 68 - th + 26, tw - 32, 32);
    });

    // 5. Center Deep Dark Vibration & Warden Heartbeat Telemetry Header
    ctx.textAlign = 'center';
    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('ACT VI // MINECRAFT DEEP DARK — ANCIENT CITY SANCTUM', w / 2, 74);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ THE WARDEN SILENCED — PORTAL OPEN' : '⚠ SCULK SHRIEKER TRIGGERED: THE WARDEN',
      w / 2,
      122
    );

    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('VIBRATION RESONANCE: CRITICAL  •  BEWARE SONIC BOOM & SEISMIC SLAM', w / 2, 162);

    // 6. Reinforced Deepslate Footer Bar
    ctx.fillStyle = '#07131d';
    ctx.fillRect(0, h - 62, w, 62);
    ctx.fillStyle = '#d6d3c4';
    ctx.fillRect(0, h - 62, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🔊 DEEP DARK // Y = -51  •  SCULK CATALYST ACTIVE', 32, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#22d3ee';
    ctx.fillText(sm.isObjectiveComplete ? 'HEARTBEAT: SILENT' : 'HEARTBEAT: 180 BPM', w - 32, h - 22);
  }

  drawPaleGardenBackdrop(ctx, w, h, sm) {
    // 1. Haunted Monochrome Grey-Ash Forest Mist Gradient
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#14171c');
      grad.addColorStop(0.55, '#1f242c');
      grad.addColorStop(1, '#2a303a');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#1d2229';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Pale Hanging Moss Curtains draping from canopy ceiling
    ctx.fillStyle = '#8b949b';
    for (let mx = 18; mx < w; mx += 44) {
      const mossLen = 58 + ((mx * 31) % 95);
      ctx.fillRect(mx, 0, 8, mossLen);
      ctx.fillStyle = '#b4bcc2';
      ctx.fillRect(mx + 2, 0, 3, Math.max(18, mossLen - 22));
      ctx.fillStyle = '#8b949b';
    }

    // 3. Silhouette Pale Oak Trunks in the Fog
    const trunks = [74, 198, 336, 684, 816, 932];
    trunks.forEach((tx, idx) => {
      const tw = idx % 2 === 0 ? 48 : 38;
      ctx.fillStyle = '#363b42';
      ctx.fillRect(tx, 34, tw, h - 96);
      ctx.fillStyle = '#535962';
      ctx.fillRect(tx + 8, 34, 8, h - 96);
      // Glowing Resin Heart scars on inner trunks
      if (idx === 2 || idx === 3) {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(tx + 14, 195, 16, 26);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(tx + 18, 202, 8, 12);
      }
    });

    // 4. Glowing Orange Open Eyeblossoms & Unblinking Eyes in the Undergrowth
    for (let i = 0; i < 28; i++) {
      const ex = 36 + ((i * 139) % (w - 72));
      const ey = h - 135 + ((i * 47) % 58);
      ctx.fillStyle = i % 2 === 0 ? '#f97316' : '#fb923c';
      ctx.fillRect(ex, ey, 6, 6);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ex + 2, ey + 2, 2, 2);
    }

    // 5. Pale Garden Header & Gaze-Freeze Telemetry
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('ACT VI // MINECRAFT PALE GARDEN — CREAKING HEART GROVE', w / 2, 74);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ CREAKING HEART SHATTERED — PORTAL OPEN' : '⚠ DON\'T BLINK — THE CREAKING STALKS WHEN UNSEEN',
      w / 2,
      122
    );

    ctx.fillStyle = '#fb923c';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('GAZE-FREEZE ACTIVE: FACE IT TO LOCK  •  WATCH FOR ROOT SNARE & RESIN SURGE', w / 2, 162);

    // 6. Pale Moss & Resin Footer Bar
    ctx.fillStyle = '#16191f';
    ctx.fillRect(0, h - 62, w, 62);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, h - 62, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🪵 PALE GARDEN // EYEBLOSSOMS OPEN  •  RESIN HEART ACTIVE', 32, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fb923c';
    ctx.fillText(sm.isObjectiveComplete ? 'HEART TETHER: SEVERED' : 'HEART TETHER: LINKED', w - 32, h - 22);
  }

  drawAvA8LakeBackdrop(ctx, w, h, sm) {
    // 1. Outernet Daylight-to-Mist Sky Gradient
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#082f49');
      grad.addColorStop(0.45, '#0284c7');
      grad.addColorStop(0.76, '#7dd3fc');
      grad.addColorStop(1, '#0369a1');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#0284c7';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Crimson ViraBot Launch Spire piercing the Outernet clouds on the right
    ctx.fillStyle = 'rgba(255, 23, 68, 0.25)';
    ctx.fillRect(w * 0.7 - 36, 0, 72, h);
    ctx.fillStyle = 'rgba(255, 59, 92, 0.52)';
    ctx.fillRect(w * 0.7 - 10, 0, 20, h);

    // 3. Distant Outernet Canyon Peaks & Waterfall Cove Silhouette
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(0, h - 120);
    ctx.lineTo(0, h - 320);
    ctx.lineTo(w * 0.34, h - 340);
    ctx.lineTo(w * 0.44, h - 120);
    ctx.moveTo(w * 0.56, h - 120);
    ctx.lineTo(w * 0.64, h - 310);
    ctx.lineTo(w, h - 330);
    ctx.lineTo(w, h - 120);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(0, h - 332, w * 0.34, 12);
    ctx.fillRect(w * 0.64, h - 320, w * 0.36, 12);

    // Distant Plunging Waterfall + Shimmering Lake Band
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(w * 0.28 - 22, h - 328, 44, 212);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, h - 122, w, 64);

    // 4. Showdown Header
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('ACT II // OUTERNET COVE — THE SHOWDOWN LAKE (AVA 8)', w / 2, 70);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ THE DARK LORD DEFEATED — PORTAL OPEN' : '⚠ THE DARK LORD // VIRABOT LAUNCH DETECTED',
      w / 2,
      118
    );

    // 5. Lakeshore Status Footer
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, h - 58, w, 58);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, h - 58, w, 4);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🌊 OUTERNET LAKE // WATERFALL CLIFF & WRECKED SHACK', 32, h - 21);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff4d6d';
    ctx.fillText(sm.isObjectiveComplete ? 'VIRABOTS: NEUTRALIZED' : 'VIRABOT CANISTERS: ARMED', w - 32, h - 21);
  }

  drawYouTubeMonitorBackdrop(ctx, w, h, sm) {
    // 1. Dark Mode YouTube Chrome
    ctx.fillStyle = '#0f0f0f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#181818';
    ctx.fillRect(0, 0, w, 58);

    // YouTube Red Logo Pill + Title + Search Bar
    ctx.fillStyle = '#ff0033';
    ctx.fillRect(28, 13, 52, 32);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(48, 20);
    ctx.lineTo(48, 38);
    ctx.lineTo(66, 29);
    ctx.closePath();
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('YouTube Studio', 90, 37);

    ctx.fillStyle = '#121212';
    ctx.fillRect(320, 12, 420, 34);
    ctx.strokeStyle = '#303030';
    ctx.lineWidth = 2;
    ctx.strokeRect(320, 12, 420, 34);
    ctx.fillStyle = '#aaaaaa';
    ctx.font = '16px monospace';
    ctx.fillText('🔍 stickman vs zombies — live stream', 336, 35);

    // 2. Central 16:9 Video Frame + Up Next Sidebar
    ctx.fillStyle = '#050505';
    ctx.fillRect(28, 72, 668, 292);
    ctx.strokeStyle = '#272727';
    ctx.strokeRect(28, 72, 668, 292);

    // Red Progress Bar & Playhead
    ctx.fillStyle = '#3f3f3f';
    ctx.fillRect(42, 344, 640, 6);
    ctx.fillStyle = '#ff0033';
    ctx.fillRect(42, 344, sm.isObjectiveComplete ? 640 : 410, 6);
    ctx.beginPath();
    ctx.arc(42 + (sm.isObjectiveComplete ? 640 : 410), 347, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff0033';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('● LIVE PREMIERE // 1080p60 HD', 362, 138);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ STREAM STABILIZED — PORTAL OPEN' : '▶ STICKMAN VS VIRAL UPLOAD HORDE',
      362,
      192
    );
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('WATCH OUT FOR SKIP-AD LASER & BUFFERING SCRUBBER!', 362, 236);

    // Up Next Sidebar Cards
    const cards = [
      { title: 'Animation vs. YouTube', views: '48M views', col: '#ff0033' },
      { title: 'Orange Combo Guide', views: '12M views', col: '#f97316' },
      { title: 'Next App: Chrome ➔', views: 'Autoplay ON', col: '#38bdf8' }
    ];
    cards.forEach((c, idx) => {
      const cy = 72 + idx * 98;
      ctx.fillStyle = '#1f1f1f';
      ctx.fillRect(714, cy, 282, 86);
      ctx.fillStyle = c.col;
      ctx.fillRect(722, cy + 10, 88, 66);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(c.title, 820, cy + 36);
      ctx.fillStyle = '#aaaaaa';
      ctx.font = '13px monospace';
      ctx.fillText(c.views, 820, cy + 58);
    });

    // 3. Subscribe & Like Bar Footer
    ctx.fillStyle = '#181818';
    ctx.fillRect(0, h - 60, w, 60);
    ctx.fillStyle = '#ff0033';
    ctx.fillRect(28, h - 46, 178, 34);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('🔔 SUBSCRIBED 10M', 117, h - 23);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('👍 998K  •  AUTOPLAY: CHROME.EXE', w - 28, h - 23);
  }

  drawChromeMonitorBackdrop(ctx, w, h, sm) {
    // 1. Chrome Tab Strip + Omnibox Toolbar
    ctx.fillStyle = '#202124';
    ctx.fillRect(0, 0, w, 46);
    const tabs = [
      { label: '🔵 New Tab', col: '#4285f4', active: true },
      { label: '🔴 YouTube', col: '#ea4335', active: false },
      { label: '🟡 Extensions', col: '#fbbc05', active: false },
      { label: '🟢 Downloads', col: '#34a853', active: false }
    ];
    tabs.forEach((t, idx) => {
      const tx = 18 + idx * 212;
      ctx.fillStyle = t.active ? '#35363a' : '#292a2d';
      ctx.fillRect(tx, 8, 202, 38);
      ctx.fillStyle = t.col;
      ctx.fillRect(tx, 8, 202, 4);
      ctx.fillStyle = '#e8eaed';
      ctx.textAlign = 'left';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(t.label, tx + 14, 33);
    });

    ctx.fillStyle = '#35363a';
    ctx.fillRect(0, 46, w, 48);
    ctx.fillStyle = '#202124';
    ctx.fillRect(126, 54, w - 210, 32);
    ctx.fillStyle = '#9aa0a6';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('←  →  ↻', 24, 77);
    ctx.fillStyle = '#8ab4f8';
    ctx.font = '16px monospace';
    ctx.fillText('🔒 https://chrome.google.com/stick-vs-zombies/arena', 144, 76);

    // 2. Browser Viewport + 4-Color Google Emblem + Offline Dino Horizon
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(0, 94, w, h - 144);

    const gColors = ['#4285f4', '#ea4335', '#fbbc05', '#34a853'];
    gColors.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(w / 2, 178, 44, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2);
      ctx.stroke();
    });
    ctx.fillStyle = '#4285f4';
    ctx.beginPath();
    ctx.arc(w / 2, 178, 19, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#202124';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ ALL ROGUE TABS CLOSED — PORTAL OPEN' : '🌐 GOOGLE CHROME // MULTI-TAB SANDBOX',
      w / 2,
      264
    );
    ctx.fillStyle = '#5f6368';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('ERR_ZOMBIE_OVERFLOW  •  DINO RUNNER ACTIVE  •  RIDE THE DOWNLOAD BAR', w / 2, 298);

    // Pixel Desert Ground Line + T-Rex Silhouette
    ctx.fillStyle = '#535353';
    ctx.fillRect(60, h - 78, w - 120, 3);
    ctx.fillRect(140, h - 110, 22, 32);
    ctx.fillRect(148, h - 122, 24, 16);
    ctx.fillRect(830, h - 106, 12, 28);
    ctx.fillRect(862, h - 114, 14, 36);

    // 3. Chrome Downloads Shelf Footer
    ctx.fillStyle = '#202124';
    ctx.fillRect(0, h - 50, w, 50);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8ab4f8';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('⬇ spotify_setup.exe — Complete', 28, h - 19);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#34a853';
    ctx.fillText('SANDBOX: PROTECTED', w - 28, h - 19);
  }

  drawSpotifyMonitorBackdrop(ctx, w, h, sm) {
    // 1. Matte Black & Electric Green Spotify Desktop App
    ctx.fillStyle = '#121212';
    ctx.fillRect(0, 0, w, h);

    // Left Library Sidebar
    ctx.fillStyle = '#090909';
    ctx.fillRect(0, 0, 236, h - 68);
    ctx.fillStyle = '#1db954';
    ctx.beginPath();
    ctx.arc(42, 38, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Spotify', 70, 46);

    const playlists = ['🏠 Home', '🔍 Search', '📚 Your Library', '🔥 Stickman Beats', '⚡ Boss Fight Mix', '🎧 AvM Lo-Fi'];
    playlists.forEach((pl, idx) => {
      ctx.fillStyle = idx === 3 ? '#1db954' : '#b3b3b3';
      ctx.font = idx === 3 ? 'bold 16px sans-serif' : '15px sans-serif';
      ctx.fillText(pl, 24, 96 + idx * 38);
    });

    // 2. Main Playlist Header + 20-Bar Green Spectrum Equalizer
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(236, 0, 236, 220) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#1db954');
      grad.addColorStop(1, '#121212');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#15803d';
    }
    ctx.fillRect(236, 0, w - 236, 178);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('VERIFIED PLAYLIST • 27 TRACKS', 268, 46);
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ TRACK CLEARED — PORTAL OPEN' : '🎧 STICKMAN BASS DROP MIX',
      268,
      94
    );
    ctx.fillStyle = '#dcfce7';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('RIDE THE GREEN EQUALIZER LIFTS  •  DROP THE BEAT ON ZOMBIES', 268, 132);

    // Spectrum Visualizer Bars
    for (let i = 0; i < 20; i++) {
      const bx = 268 + i * 36;
      const bh = 36 + ((i * 43 + 19) % 130);
      ctx.fillStyle = i % 3 === 0 ? '#4ade80' : '#1db954';
      ctx.fillRect(bx, h - 84 - bh, 24, bh);
    }

    // 3. Bottom Now-Playing Transport Bar
    ctx.fillStyle = '#181818';
    ctx.fillRect(0, h - 68, w, 68);
    ctx.fillStyle = '#1db954';
    ctx.fillRect(0, h - 68, w, 3);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('♫ Orange Stickman — Bassline Brawl (140 BPM)', 28, h - 34);
    ctx.fillStyle = '#1db954';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('⏮   ⏸   ⏭   🔀   🔁', 28, h - 12);
    ctx.textAlign = 'right';
    ctx.fillText('🔊 100%  •  NEXT: GOOGLE SLIDES', w - 28, h - 24);
  }

  drawSlidesMonitorBackdrop(ctx, w, h, sm) {
    // 1. Google Slides Gold Header & Workspace Toolbar
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fbbc04';
    ctx.fillRect(0, 0, w, 52);

    ctx.fillStyle = '#202124';
    ctx.textAlign = 'left';
    ctx.font = 'bold 23px sans-serif';
    ctx.fillText('📊 Stickman_vs_Zombies_Q4_Deck.slides', 24, 34);

    // Slideshow Button Pill
    ctx.fillStyle = '#202124';
    ctx.fillRect(w - 208, 10, 182, 32);
    ctx.fillStyle = '#fbbc04';
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('▶ SLIDESHOW', w - 117, 32);

    // Secondary Editor Ribbon
    ctx.fillStyle = '#edf2fa';
    ctx.fillRect(0, 52, w, 34);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#444746';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('File  Edit  View  Insert  Slide  Arrange  Tools   |   B  I  U  ⊞  🎨  Transition: Slide', 24, 74);

    // 2. Left Filmstrip Thumbnails
    ctx.fillStyle = '#e8eaed';
    ctx.fillRect(0, 86, 178, h - 86);
    for (let i = 0; i < 4; i++) {
      const ty = 100 + i * 82;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(26, ty, 132, 68);
      ctx.strokeStyle = i === 1 ? '#fbbc04' : '#bdc1c6';
      ctx.lineWidth = i === 1 ? 4 : 2;
      ctx.strokeRect(26, ty, 132, 68);
      ctx.fillStyle = '#3c4043';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(`${i + 1}`, 10, ty + 38);
    }

    // 3. Central 16:9 Presentation Canvas with Selection Handles & 4-Color Chart
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(212, 104, 774, 314);
    ctx.strokeStyle = '#dadce0';
    ctx.lineWidth = 3;
    ctx.strokeRect(212, 104, 774, 314);

    // Blue Free-Transform Title Box
    ctx.strokeStyle = '#1a73e8';
    ctx.lineWidth = 2;
    ctx.strokeRect(244, 124, 710, 74);
    [244, 599, 954].forEach((hx) => {
      [124, 198].forEach((hy) => {
        ctx.fillStyle = '#1a73e8';
        ctx.fillRect(hx - 4, hy - 4, 8, 8);
      });
    });

    ctx.textAlign = 'left';
    ctx.fillStyle = '#202124';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ PRESENTATION COMPLETE — PORTAL OPEN' : 'SLIDE 02: HOW TO ERASE ZOMBIES',
      264,
      170
    );

    const bullets = [
      '• Grab the Giant Pink Eraser pickup!',
      '• Jump across Text Boxes & Chart Bars',
      '• Next Stop: Outside Rocket Corp HQ'
    ];
    bullets.forEach((b, idx) => {
      ctx.fillStyle = '#3c4043';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(b, 256, 242 + idx * 42);
    });

    // 4-Color Bar Chart on Right Side of Slide
    const chartCols = ['#4285f4', '#ea4335', '#fbbc04', '#34a853'];
    const chartHeights = [88, 128, 104, 162];
    chartCols.forEach((col, idx) => {
      const bx = 742 + idx * 52;
      const bh = chartHeights[idx];
      ctx.fillStyle = col;
      ctx.fillRect(bx, 392 - bh, 36, bh);
    });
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

  drawRocketCorpControlRoom(ctx, w, h, sm) {
    // 1. Control Room Interior Wall (Gridded "The Box" Slate Acoustic Panels)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // 2. Left Panel: Rocket Corp Corporate Identity & Security Alert
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(26, 22, 300, 325);
    ctx.strokeStyle = '#ff6b00';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 22, 300, 325);

    // Rocket Corp Circle + Rocket Emblem
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(176, 108, 52, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(176, 62);
    ctx.lineTo(192, 95);
    ctx.lineTo(188, 132);
    ctx.lineTo(206, 146);
    ctx.lineTo(186, 142);
    ctx.lineTo(176, 154);
    ctx.lineTo(166, 142);
    ctx.lineTo(146, 146);
    ctx.lineTo(164, 132);
    ctx.lineTo(160, 95);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ff6b00';
    ctx.beginPath();
    ctx.arc(176, 98, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('ROCKET CORP', 176, 192);
    ctx.fillStyle = '#ff6b00';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('SECTOR 01 // THE BOX', 176, 214);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('▸ CEO: VICTIM [ONLINE]', 44, 250);
    ctx.fillText('▸ SQUAD: MERCENARIES', 44, 274);
    ctx.fillStyle = '#facc15';
    ctx.fillText('▸ AGENT  · BALLISTA', 44, 300);
    ctx.fillText('▸ PRIMAL · HAZARD', 44, 322);

    // 3. Center Observation Window: Victim (Gray Hollow-Head CEO in Suit & Tie) Watching!
    ctx.fillStyle = '#0b1322';
    ctx.fillRect(346, 22, 332, 325);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.strokeRect(346, 22, 332, 325);

    // Subtle cyan observation glass reflection
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.beginPath();
    ctx.moveTo(350, 26);
    ctx.lineTo(440, 26);
    ctx.lineTo(380, 342);
    ctx.lineTo(350, 342);
    ctx.closePath();
    ctx.fill();

    // Two Gray Rocket Corp Clone Technicians on left/right of Victim
    [412, 612].forEach((cx) => {
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, 178, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, 194);
      ctx.lineTo(cx, 268);
      ctx.moveTo(cx, 206);
      ctx.lineTo(cx - 22, 242);
      ctx.moveTo(cx, 206);
      ctx.lineTo(cx + 22, 242);
      ctx.stroke();
    });

    // Victim (Center — Gray Hollow-Head Stick Figure `#94a3b8` + White Collar + Red/Black Tie)
    const vx = 512;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(vx, 146, 24, 0, Math.PI * 2);
    ctx.stroke();
    // Victim's torso & clasped-behind-back executive stance
    ctx.beginPath();
    ctx.moveTo(vx, 170);
    ctx.lineTo(vx, 272);
    ctx.moveTo(vx, 182);
    ctx.lineTo(vx - 26, 228);
    ctx.lineTo(vx - 10, 252);
    ctx.moveTo(vx, 182);
    ctx.lineTo(vx + 26, 228);
    ctx.lineTo(vx + 10, 252);
    ctx.stroke();
    // Executive Tie
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(vx, 174);
    ctx.lineTo(vx + 6, 218);
    ctx.lineTo(vx, 228);
    ctx.lineTo(vx - 6, 218);
    ctx.closePath();
    ctx.fill();

    // Control Room Desk in front of Victim
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(350, 268, 324, 75);
    ctx.fillStyle = '#ff6b00';
    ctx.fillRect(350, 268, 324, 5);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('OBSERVATION DECK // DIRECTOR: VICTIM', vx, 302);
    ctx.fillStyle = '#ffea00';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`STATUS: ${sm.isObjectiveComplete ? 'CONTAINMENT BREACHED!' : 'OBSERVING SUBJECTS'}`, vx, 326);

    // 4. Right Panel: "THE BOX" Live Parameter Sliders & Toolbar Controls
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(698, 22, 300, 325);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(698, 22, 300, 325);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 19px monospace';
    ctx.fillText('⚙ THE BOX // CONTROLS', 718, 54);

    const sliders = [
      { label: 'STRENGTH', pct: 0.85, col: '#ff6b00' },
      { label: 'SPEED   ', pct: 0.92, col: '#38bdf8' },
      { label: 'DEFENSE ', pct: 0.78, col: '#22c55e' },
      { label: 'SUPPRESS', pct: 0.68, col: '#facc15' }
    ];
    sliders.forEach((s, idx) => {
      const sy = 88 + idx * 44;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(s.label, 718, sy);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(802, sy - 13, 168, 16);
      ctx.fillStyle = s.col;
      ctx.fillRect(802, sy - 13, Math.round(168 * s.pct), 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(802 + Math.round(168 * s.pct) - 5, sy - 16, 10, 22);
    });

    // Iconic AvA Toolbar Buttons (Pause, Slow-Mo, Box Seal, Memory Scanner)
    const tools = ['|| PAUSE', '⏪ 0.25x', '⛶ BOX', '🔍 MEM'];
    tools.forEach((t, idx) => {
      const bx = 716 + (idx % 2) * 136;
      const by = 258 + Math.floor(idx / 2) * 38;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx, by, 124, 30);
      ctx.strokeStyle = idx === 0 ? '#ff6b00' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, 124, 30);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(t, bx + 16, by + 20);
    });

    // 5. Bottom Facility Caution Footer Bar (No Windows Taskbar!)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, h - 68, w, 68);
    ctx.fillStyle = '#facc15';
    for (let sx = 0; sx < w; sx += 48) {
      ctx.fillRect(sx, h - 68, 24, 8);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ROCKET CORP HQ // CONTAINMENT CHAMBER 01 ("THE BOX")', 28, h - 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff6b00';
    ctx.fillText('SECURITY LEVEL: MAXIMUM', w - 28, h - 24);
  }

  drawOverworldMonitorBackdrop(ctx, w, h, sm) {
    // 1. Bright Minecraft Overworld Daylight Sky Gradient
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#1d4ed8');
      grad.addColorStop(0.42, '#38bdf8');
      grad.addColorStop(0.78, '#bae6fd');
      grad.addColorStop(1, '#dcfce7');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#38bdf8';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Classic Square Pixel Minecraft Sun & Glow Halo
    const sunX = w - 165;
    const sunY = 48;
    ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
    ctx.fillRect(sunX - 18, sunY - 18, 108, 108);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(sunX, sunY, 72, 72);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sunX + 12, sunY + 12, 48, 48);

    // 3. Pixel-Art Voxel Clouds Drifting Across Sky
    const t = Number(sm?.stageTime) || 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    [
      { x: 60, y: 62, cw: 148, ch: 26 },
      { x: 350, y: 88, cw: 192, ch: 30 },
      { x: 660, y: 54, cw: 136, ch: 24 }
    ].forEach((c, idx) => {
      const cx = ((c.x + t * (16 + idx * 4)) % (w + 220)) - 110;
      ctx.fillRect(cx, c.y, c.cw, c.ch);
      ctx.fillRect(cx + 28, c.y - 16, c.cw * 0.56, 18);
    });

    // 4. Distant Voxel Extreme Hills & Snow-Capped Mountain Ridge
    const hills = [
      { x: 0, w: 220, top: 228 },
      { x: 190, w: 240, top: 184 },
      { x: 400, w: 260, top: 214 },
      { x: 630, w: 230, top: 174 },
      { x: 830, w: 220, top: 220 }
    ];
    hills.forEach((m) => {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(m.x, m.top, m.w, h - m.top);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(m.x, m.top, m.w, 18);
      if (m.top < 195) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(m.x + 28, m.top - 14, m.w - 56, 18);
      }
      ctx.fillStyle = '#784c2a';
      ctx.fillRect(m.x, m.top + 18, m.w, 26);
    });

    // 5. Rolling Foreground Grass Meadow & Sparkling River Band
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(0, h - 148, w, 86);
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(0, h - 122, w, 60);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(260, h - 136, 504, 34);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(284, h - 130, 120, 6);
    ctx.fillRect(540, h - 122, 160, 6);

    // 6. Overworld Campaign Banner & TNT / Outpost Telemetry
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(w / 2 - 430, 18, 860, 134);
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 430, 18, 860, 134);

    ctx.fillStyle = '#86efac';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('ACT VI // STAGE 25: MINECRAFT OVERWORLD — SUNLIT PLAINS & VILLAGE', w / 2, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ OVERWORLD SECURED — PORTAL OPEN' : '⛏ DEFEND THE VILLAGE & IGNITE TNT TO BLAST BLOCKS!',
      w / 2,
      96
    );

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('STRIKE TNT OR PRESS [B] TO PLACE GRASS, COBBLESTONE, OAK PLANKS, CRAFTING TABLE & TNT', w / 2, 132);

    // 7. Overworld Hotbar-Style Footer Bar
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, h - 62, w, 62);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(0, h - 62, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('⛏ MINECRAFT OVERWORLD // DAYLIGHT BIOME  •  TNT BLOCK BLASTING ACTIVE', 28, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#86efac';
    ctx.fillText(sm.isObjectiveComplete ? 'VILLAGE STATUS: SAFE' : 'HOSTILE RAID: ACTIVE', w - 28, h - 22);
  }

  drawIceCavesMonitorBackdrop(ctx, w, h, sm) {
    // 1. Subterranean Glacial Cavern Gradient
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#041224');
      grad.addColorStop(0.5, '#0b2b4a');
      grad.addColorStop(1, '#164e63');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#0b2b4a';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Hanging Crystalline Ice Stalactites & Glacial Ceiling Fissures
    const icicles = [
      { x: 64, w: 72, len: 168 },
      { x: 186, w: 54, len: 130 },
      { x: 312, w: 86, len: 185 },
      { x: 632, w: 84, len: 180 },
      { x: 778, w: 58, len: 138 },
      { x: 900, w: 76, len: 172 }
    ];
    icicles.forEach((ic, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#38bdf8' : '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(ic.x - ic.w * 0.5, 0);
      ctx.lineTo(ic.x + ic.w * 0.5, 0);
      ctx.lineTo(ic.x, ic.len);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.beginPath();
      ctx.moveTo(ic.x - ic.w * 0.2, 0);
      ctx.lineTo(ic.x + ic.w * 0.08, 0);
      ctx.lineTo(ic.x, ic.len * 0.85);
      ctx.closePath();
      ctx.fill();
    });

    // 3. Distant Glowing Blue Ice Crystal Clusters & Snowdrifts
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, h - 142, w, 82);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(0, h - 142, w, 16);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(0, h - 142, w, 6);
    for (let c = 0; c < 6; c++) {
      const cx = 100 + c * 165;
      const ch = 78 + (c % 3) * 38;
      ctx.fillStyle = c % 2 === 0 ? '#2563eb' : '#0284c7';
      ctx.beginPath();
      ctx.moveTo(cx - 28, h - 142);
      ctx.lineTo(cx, h - 142 - ch);
      ctx.lineTo(cx + 28, h - 142);
      ctx.closePath();
      ctx.fill();
    }

    // 4. Ice Caves Telemetry Banner
    ctx.textAlign = 'center';
    ctx.fillStyle = '#082038';
    ctx.fillRect(w / 2 - 440, 18, 880, 130);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 440, 18, 880, 130);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('ACT VI // STAGE 23: ICE CAVES — SUBTERRANEAN GLACIAL CAVERN', w / 2, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ ICE CAVES CLEARED — PYRAMID TUNNEL OPEN!' : '🧊 SURVIVE THE FROZEN ICE CAVES!',
      w / 2,
      94
    );

    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('PACKED ICE & BLUE ICE CRYSTALS  •  RIDE DRIFTING ICE FLOE  •  NEXT: DESERT PYRAMID', w / 2, 128);

    // 5. Glacial Footer Bar
    ctx.fillStyle = '#0c1f35';
    ctx.fillRect(0, h - 60, w, 60);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, h - 60, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🧊 ICE CAVES // SUB-ZERO BIOME  •  PACKED & BLUE ICE VAULT', 28, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(sm.isObjectiveComplete ? 'CAVERN EXIT: OPEN' : 'FROST AMBUSH: ACTIVE', w - 28, h - 22);
  }

  drawDesertPyramidMonitorBackdrop(ctx, w, h, sm) {
    // 1. Warm Torchlit Sandstone Interior Backdrop
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#1c1006');
      grad.addColorStop(0.55, '#42260f');
      grad.addColorStop(1, '#78481d');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#42260f';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Sloped Stepped Inner Pyramid Sandstone Masonry Silhouette
    for (let step = 0; step < 5; step++) {
      const sy = h - 120 - step * 68;
      const bw = 210 - step * 28;
      ctx.fillStyle = step % 2 === 0 ? '#a1743d' : '#8a5f2d';
      ctx.fillRect(0, sy, bw, 68);
      ctx.fillRect(w - bw, sy, bw, 68);
      ctx.fillStyle = '#c25925';
      ctx.fillRect(0, sy, bw, 8);
      ctx.fillRect(w - bw, sy, bw, 8);
    }

    // 3. Golden Desert Sunbeams Streaming Down from the Pyramid Apex Skylight
    ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 58, 0);
    ctx.lineTo(w / 2 + 58, 0);
    ctx.lineTo(w / 2 + 210, h - 60);
    ctx.lineTo(w / 2 - 210, h - 60);
    ctx.closePath();
    ctx.fill();

    // 4. Iconic Orange & Blue Terracotta Temple Mosaic Emblem in Center
    ctx.fillStyle = '#c25925';
    ctx.fillRect(w / 2 - 86, h - 208, 172, 128);
    ctx.strokeStyle = '#f5e6bf';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 86, h - 208, 172, 128);
    ctx.fillStyle = '#3b528c';
    ctx.fillRect(w / 2 - 28, h - 172, 56, 56);

    // 5. Desert Pyramid Telemetry Banner
    ctx.textAlign = 'center';
    ctx.fillStyle = '#241407';
    ctx.fillRect(w / 2 - 446, 18, 892, 130);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 446, 18, 892, 130);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('ACT VI // STAGE 24: DESERT PYRAMID INTERIOR — ANCIENT TEMPLE VAULT', w / 2, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ PYRAMID VAULT CLEARED — VILLAGE AHEAD!' : '🏜️ RAID THE DESERT PYRAMID & WATCH THE TNT TRAP!',
      w / 2,
      94
    );

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('CHISELED SANDSTONE & TERRACOTTA SEAL  •  STRIKE VAULT TNT  •  NEXT: OVERWORLD VILLAGE', w / 2, 128);

    // 6. Sandstone & Terracotta Footer Bar
    ctx.fillStyle = '#2a1709';
    ctx.fillRect(0, h - 60, w, 60);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, h - 60, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🏜️ DESERT PYRAMID // INNER SANCTUM  •  TNT TREASURE TRAP ACTIVE', 28, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(sm.isObjectiveComplete ? 'TOMB SEAL: BROKEN' : 'TEMPLE GUARDIANS: ACTIVE', w - 28, h - 22);
  }

  drawFarLandsMonitorBackdrop(ctx, w, h, sm) {
    // 1. Surreal World-Edge Glitch Twilight Sky
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.45, '#2e1065');
      grad.addColorStop(0.75, '#0c4a6e');
      grad.addColorStop(1, '#1e293b');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#2e1065';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Iconic Towering Swiss-Cheese Far Lands Cliff Wall Silhouette with Hollow Cave Cavities
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 152, w, h - 212);
    ctx.fillStyle = '#22c55e';
    for (let gx = 0; gx < w; gx += 64) {
      const gh = 14 + ((gx / 64) % 3) * 6;
      ctx.fillRect(gx, 148 - (gh - 14), 56, gh);
    }
    // Dark horizontal Swiss-cheese tunnel cutouts
    ctx.fillStyle = '#090d16';
    for (let row = 0; row < 4; row++) {
      const cy = 184 + row * 68;
      for (let col = 0; col < 7; col++) {
        if ((row + col) % 2 === 0) {
          const cx = 36 + col * 144 + ((row * 37) % 42);
          ctx.fillRect(cx, cy, 88, 36);
        }
      }
    }
    // Cascading Waterfall & Lavafall strips
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(190, 184, 24, h - 244);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(w - 226, 200, 24, h - 260);
    // Floating-point coordinate glitch scanlines
    ctx.fillStyle = 'rgba(232, 121, 249, 0.22)';
    for (let gy = 166; gy < h - 80; gy += 54) {
      ctx.fillRect(0, gy, w, 3);
    }

    // 3. Far Lands Coordinate Overflow Telemetry Banner
    ctx.textAlign = 'center';
    ctx.fillStyle = '#120824';
    ctx.fillRect(w / 2 - 446, 18, 892, 130);
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 446, 18, 892, 130);

    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('ACT VI // STAGE 26: THE FAR LANDS — X: 12,550,821 OVERFLOW', w / 2, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ WORLD EDGE BREACHED — SIFT PORTAL OPEN!' : '🌀 SURVIVE THE GLITCHED FAR LANDS MONOLITHS!',
      w / 2,
      94
    );

    ctx.fillStyle = '#f0abfc';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('NOISE GENERATOR OVERFLOW  •  JITTERING CHUNKS & SWISS-CHEESE CLIFFS  •  NEXT: THE SIFT', w / 2, 128);

    // 4. Corrupted Bedrock Footer Bar
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, h - 60, w, 60);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(0, h - 60, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f5d0fe';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🌀 THE FAR LANDS // X = 12,550,821  •  CHUNK PRECISION LOSS', 28, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#67e8f9';
    ctx.fillText(sm.isObjectiveComplete ? 'WORLD BOUNDARY: BROKEN' : 'GLITCH SWARM: ACTIVE', w - 28, h - 22);
  }

  drawTheSiftMonitorBackdrop(ctx, w, h, sm) {
    // 1. Surreal Teal-Turquoise Tides Sky Gradient
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#041f27');
      grad.addColorStop(0.45, '#0d4f5c');
      grad.addColorStop(0.78, '#136f75');
      grad.addColorStop(1, '#2a1d35');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#0d4f5c';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Singer's Meadow Pink/Coral Hills & White-Barked Sift Tree Silhouettes
    ctx.fillStyle = '#2e2438';
    ctx.fillRect(0, h - 190, w, 130);
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(0, h - 200, w, 18);
    ctx.fillStyle = '#fb923c';
    for (let hx = 0; hx < w; hx += 120) {
      ctx.fillRect(hx + 18, h - 200, 56, 12);
    }
    // White Sift Trees with Pink/Coral Canopies
    for (const tx of [120, 290, w - 290, w - 120]) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(tx - 10, h - 320, 20, 125);
      ctx.fillStyle = tx % 20 === 0 ? '#f472b6' : '#fb923c';
      ctx.fillRect(tx - 54, h - 365, 108, 48);
      ctx.fillStyle = '#f9a8d4';
      ctx.fillRect(tx - 34, h - 392, 68, 30);
    }

    // 3. The Sift Telemetry Banner
    ctx.textAlign = 'center';
    ctx.fillStyle = '#06262d';
    ctx.fillRect(w / 2 - 446, 18, 892, 130);
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 446, 18, 892, 130);

    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('ACT VI // STAGE 27: THE SIFT — FOURTH DIMENSION', w / 2, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ THE SIFT CONQUERED — APP RIFT OPEN!' : '✨ TRAVERSE SINGER\'S MEADOW & GLOWING ICHOR!',
      w / 2,
      94
    );

    ctx.fillStyle = '#f9a8d4';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('SONOROUS NOTE BLOCK PORTAL  •  WHITE SIFT TREES & ICHOR POOLS  •  NEXT: YOUTUBE', w / 2, 128);

    // 4. Siftslate Footer Bar
    ctx.fillStyle = '#1b1326';
    ctx.fillRect(0, h - 60, w, 60);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(0, h - 60, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 20px monospace';
    // Repainted only when the tide index changes (it is part of the monitor state).
    const tideName = SIFT_TIDES[this._monTideIndex]?.name || SIFT_TIDES[0].name;
    ctx.fillText('✨ THE SIFT // TIDES CYCLE: ' + tideName + '  •  SIFTITE & CHAROITE VEINS', 28, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f9a8d4';
    ctx.fillText(sm.isObjectiveComplete ? 'TIDES HARMONIZED' : 'FOURTH DIMENSION: ACTIVE', w - 28, h - 22);
  }

  drawStrongholdMonitorBackdrop(ctx, w, h, sm) {
    // 1. Subterranean Cracked & Mossy Stone-Brick Vault Wall
    ctx.fillStyle = '#1e2229';
    ctx.fillRect(0, 0, w, h);

    for (let row = 0; row < 8; row++) {
      const by = row * 56;
      const offset = (row % 2) * 48;
      for (let bx = -offset; bx < w; bx += 96) {
        const idx = Math.abs(Math.floor(bx / 48) + row * 7);
        ctx.fillStyle = idx % 7 === 0 ? '#2b3a26' : (idx % 3 === 0 ? '#2d333c' : '#252a32');
        ctx.fillRect(bx + 2, by + 2, 92, 52);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
        ctx.fillRect(bx + 2, by + 2, 92, 5);
      }
    }

    // 2. Arched Subterranean Corridors (Library Left, End Sanctum Center, Prison Right)
    [160, w / 2, w - 160].forEach((ax, idx) => {
      const aw = idx === 1 ? 320 : 210;
      ctx.fillStyle = '#090d14';
      ctx.fillRect(ax - aw / 2, 168, aw, h - 228);
      ctx.strokeStyle = idx === 1 ? '#2dd4bf' : '#64748b';
      ctx.lineWidth = 4;
      ctx.strokeRect(ax - aw / 2, 168, aw, h - 228);
    });

    // Iron bars across right corridor + bookshelf rows in left corridor
    for (let bx = w - 248; bx <= w - 72; bx += 22) {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(bx, 172, 4, h - 236);
    }
    for (let sy = 188; sy < h - 84; sy += 38) {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(68, sy, 184, 8);
      for (let tx = 76; tx < 242; tx += 18) {
        ctx.fillStyle = tx % 36 === 0 ? '#ef4444' : (tx % 24 === 0 ? '#3b82f6' : '#22c55e');
        ctx.fillRect(tx, sy - 20, 12, 20);
      }
    }

    // Center End Portal Starry Rift & 12 Lit Eyes of Ender Indicator
    ctx.fillStyle = '#040711';
    ctx.fillRect(w / 2 - 128, 196, 256, 148);
    for (let s = 0; s < 28; s++) {
      ctx.fillStyle = s % 2 === 0 ? '#5eead4' : '#c084fc';
      ctx.fillRect(w / 2 - 116 + ((s * 43) % 228), 206 + ((s * 29) % 126), 4, 4);
    }
    for (let e = 0; e < 12; e++) {
      const ex = w / 2 - 132 + e * 24;
      ctx.fillStyle = '#14b8a6';
      ctx.fillRect(ex, 354, 16, 12);
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(ex + 6, 356, 4, 8);
    }

    // 3. Stronghold Sanctum Telemetry Banner
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(w / 2 - 440, 18, 880, 132);
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 440, 18, 880, 132);

    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('ACT V // STAGE 18: THE STRONGHOLD — END PORTAL SANCTUM', w / 2, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ END PORTAL IGNITED — ENTER THE END!' : '🏰 CLEAR THE STRONGHOLD GUARDIANS TO REACH THE END!',
      w / 2,
      96
    );

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('12/12 EYES OF ENDER SOCKETED  •  LEAP CENTRAL LAVA POOL  •  NEXT: THE END', w / 2, 132);

    // 4. Mossy Stone-Brick Footer Bar
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, h - 60, w, 60);
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(0, h - 60, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ccfbf1';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🏰 STRONGHOLD // Y = -34  •  LIBRARY & PORTAL VAULT', 28, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#5eead4';
    ctx.fillText(sm.isObjectiveComplete ? 'END RIFT: OPEN' : 'PORTAL LOCK: GUARDED', w - 28, h - 22);
  }

  drawRocketCorpExteriorBackdrop(ctx, w, h, sm) {
    // 1. Outernet Industrial Dusk / Twilight Sky Gradient (Outside Rocket Corp HQ)
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#090d1a');
      grad.addColorStop(0.45, '#172542');
      grad.addColorStop(0.76, '#334155');
      grad.addColorStop(1, '#7c2d12');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#172542';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Sweeping Perimeter Security Searchlight Beams in the Dusk Sky
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.beginPath();
    ctx.moveTo(140, h - 68);
    ctx.lineTo(310, 0);
    ctx.lineTo(430, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 107, 0, 0.14)';
    ctx.beginPath();
    ctx.moveTo(w - 140, h - 68);
    ctx.lineTo(w - 430, 0);
    ctx.lineTo(w - 310, 0);
    ctx.closePath();
    ctx.fill();

    // 3. Distant Outernet Industrial Cityscape & Monolithic Rocket Corp HQ Silhouette
    const skyline = [
      { x: 24, bw: 92, bh: 156 },
      { x: 132, bw: 112, bh: 198 },
      { x: 262, bw: 96, bh: 148 },
      { x: w - 358, bw: 96, bh: 154 },
      { x: w - 244, bw: 114, bh: 204 },
      { x: w - 116, bw: 92, bh: 162 }
    ];
    skyline.forEach((b, idx) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(b.x, h - 64 - b.bh, b.bw, b.bh);
      ctx.fillStyle = idx % 2 === 0 ? '#38bdf8' : '#ff6b00';
      for (let wy = h - 48 - b.bh; wy < h - 82; wy += 24) {
        ctx.fillRect(b.x + 14, wy, b.bw - 28, 6);
      }
    });

    // Center Rocket Corp HQ Monolith Silhouette
    ctx.fillStyle = '#0b1324';
    ctx.fillRect(w / 2 - 134, 138, 268, h - 202);
    ctx.strokeStyle = '#ff6b00';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 134, 138, 268, h - 202);
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(w / 2, 224, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(w / 2, 190);
    ctx.lineTo(w / 2 + 16, 224);
    ctx.lineTo(w / 2 + 12, 252);
    ctx.lineTo(w / 2 - 12, 252);
    ctx.lineTo(w / 2 - 16, 224);
    ctx.closePath();
    ctx.fill();

    // 4. Exterior Perimeter Alert Banner
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(w / 2 - 448, 16, 896, 118);
    ctx.strokeStyle = '#ff6b00';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 448, 16, 896, 118);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('ACT VIII // STAGE 31: OUTSIDE ROCKET CORP — PERIMETER PLAZA', w / 2, 50);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ MAIN LOBBY BREACHED — ENTER ROCKET CORP HQ!' : '🏢 BREACH THE ROCKET CORP EXTERIOR SECURITY GATE!',
      w / 2,
      90
    );

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('LEAP PERIMETER LASER GATE  •  RIDE PATROL DRONE  •  NEXT: ROCKET CORP HQ', w / 2, 120);

    // 5. Security Asphalt & Caution Curb Footer
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, h - 64, w, 64);
    ctx.fillStyle = '#facc15';
    for (let sx = 0; sx < w; sx += 48) {
      ctx.fillRect(sx, h - 64, 24, 7);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🏢 ROCKET CORP // EXTERIOR SECURITY CHECKPOINT & HOVER-VAN BAY', 28, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff6b00';
    ctx.fillText(sm.isObjectiveComplete ? 'BLAST DOORS: UNLOCKED' : 'PERIMETER LOCKDOWN: ACTIVE', w - 28, h - 22);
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
