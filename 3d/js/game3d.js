import { CampaignRoute, showBriefing } from './route_ui.js?v=3.4';
import * as THREE from '../lib/three.module.min.js';
import { audio } from '../../js/engine/audio.js?v=12.4';
import { input } from '../../js/engine/input.js?v=12.4';
import { Camera } from '../../js/engine/camera.js?v=12.4';
import { particles } from '../../js/engine/particles.js?v=12.4';
import { Player } from '../../js/entities/player.js?v=12.4';
import { waves } from '../../js/systems/waves.js?v=12.4';
import { combat } from '../../js/systems/combat.js?v=12.4';
import { shop } from '../../js/systems/shop.js?v=12.4';
import { CAMPAIGN_BEATS, stages } from '../../js/systems/stages.js?v=12.4';
import { projectiles } from '../../js/entities/projectiles.js?v=12.4';
import { allies } from '../../js/entities/allies.js?v=12.4';
import { speech3d as speech } from './speech3d.js?v=13.5';
import { save } from '../../js/systems/save.js?v=12.4';

import {
  Arena3DBuilder,
  WORLD_TO_3D,
  ARENA_HALF_Z,
  to3DX,
  to3DY,
  to3DZ
} from './arena3d.js?v=14.9';
import { getStoryMonitor } from './story_monitors.js?v=2.2';
import { PLACE_LOOKS } from './place_looks.js?v=1.4';
import { installBackupCopy, spendBackupCopy, syncBackupHud } from './progression.js?v=3.0';
import {
  filterPlatformsForEntity,
  isEntityInsidePlatformXZ,
  resolveSweptVerticalCollision,
  checkPlatformStepOff,
  clampEnclosedWalls,
  isOpenEdgeTheme,
  isLavaSeaTheme,
  CREATIVE_BLOCK_SIZE_2D,
  GROUND_CRATER_MAX_Y_DIST,
  ISLAND_FLOOR_BOUNDS,
  VOID_FALL_THRESHOLD,
  isEntityOverIsland,
  checkLavaHazard,
  computeSafeGroundCraterBounds,
  mergeOrAppendGroundCrater,
  findContainingGroundHole,
  isPointInGroundHole,
  findSafeGroundPoint,
  isInHazardFootprint
} from './physics3d.js?v=11.3';
import {
  applyHazardAvoidance,
  applyHazardDepthAvoidance,
  getHazardBurnStyle,
  getHazardEdgeProximity
} from './hazard_ai.js?v=3.9';
import { drawLesson, lessonTarget, lessonText, loadAnswers } from './fight_questions.js?v=2.7';
import { drawInkLines, installArsenal, onWeaponSwing } from './arsenal.js?v=2.5';
import { bossActs } from './boss_acts.js?v=2.5';
import { GAP_FALL, installRoomShapes } from './room_shapes.js?v=1.6';
import { installStageRules, stageRules } from './stage_rules.js?v=2.4';
import { installDaily } from './daily_ui.js?v=2.4';
import { installModeEnds } from './mode_ends.js?v=1.3';
import { drawHelpRing, drawTag } from './two_players.js?v=1.2';
import { installTwoPlayers } from './two_players_ui.js?v=1.2';
import { shareInput } from './second_player.js?v=1.2';
import { outline } from './outline.js?v=2.4';
import { drawCopied, installNewFoes } from './new_foes.js?v=2.4';
import { drawFloor, drawSigns, drawWiped, drawWish } from './stage_rules_art.js?v=2.4';
import { StageRules3D } from './stage_rules3d.js?v=2.4';
import { forkTime, installForks } from './choices.js?v=2.5';
import { drawBossSign, drawDrops } from './boss_acts_art.js?v=2.5';
import { installPencil, installPencilTouch, pencil } from './pencil.js?v=2.6';
import { drawPencilFront } from './pencil_art.js?v=2.6';
import { Pencil3D } from './pencil3d.js?v=2.6';
import { noteBurn, withArena } from './world_play.js?v=2.7';
import {
  getCooldownLabel,
  getSiftTide,
  getToyCooldownFraction,
  getToyPressScale,
  getToyReadyGlow,
  TOY_READY_PULSE_TIME
} from './stage_toy_fx.js?v=3.5';
import { installMenuInput } from './menu_input.js?v=2.2';
import { installTouchDpadSlide } from './touch_dpad.js?v=1.1';
import { installDeviceHabits } from './device_habits.js?v=1.0';
import { PACKS } from './voice_lines.js?v=1.8';
import { dressPage, setIcon } from './page_icons.js?v=1.0';
import { installTouchControls } from './touch_controls.js?v=1.0';
import {
  StickRig3D,
  buildVoxelWeaponMesh,
  createTurretMesh3D,
  createViraBotMesh3D
} from './models3d.js?v=13.9';
import { catPose } from './cat_pose.js?v=1.4';
import { titanPose } from './titan_pose.js?v=1.1';
import { orbPose } from './orb_pose.js?v=1.1';
import { LuckyOrbRig3D } from './orb_rig3d.js?v=1.1';
import { DirectorKaboomRig3D, FoldwingRig3D, GiantCatRig3D, LightSleeperRig3D, LongErrorRig3D, NobodyRig3D, OldTockRig3D, TitanRig3D } from './cast_rigs3d.js?v=1.3';
import { getVoxelTexture } from './textures3d.js?v=12.1';
import { createCreatureRig, CreatureRig3D } from './creature_rigs.js?v=1.6';
import {
  extendCampaignFor3D,
  VILLAGE_BLOCKS,
  DESERT_PYRAMID_TRAP_BLOCKS,
  SPILLOVER_BLOCKS,
  THE_SIFT_SANCTUM_BLOCKS,
  formatAttackerDeathMessage,
  formatProjectileDeathMessage,
  resolvePlayerDeathCause
} from './campaign3d.js?v=14.8';
import {
  chefState,
  updateChefWorld,
  resetChefWorld
} from './chef_scorch.js?v=3.9';
import { ChefScorchRig3D, createCleaverMesh3D, createMeatballMesh3D } from './chef_rig3d.js?v=1.1';
import {
  installPurpleAllySystem,
  isKingOrangeWithPlayer
} from './purple_ally.js?v=13.8';
import {
  BOSS_WEAPON_CATALOG,
  PLAYABLE_CHARACTERS,
  getCharacterDef,
  BOSS_RUSH_ROSTER,
  ENDLESS_MUTATORS,
  ROGUELIKE_PERKS,
  TROPHY_MONUMENT_BOSSES,
  P2_KEY_CODES,
  computeStageRank,
  installSecretBossesOnWaves,
  MegaFeaturesController,
  mountMegaFeaturesUI,
  preserveCampaignSave
} from './gameplay_features.js?v=18.5';
import {
  HITSTOP_TIME_SCALE,
  installGameFeel,
  wrapMeleeFeedback,
  wrapDamageFeedback,
  filterTargetsByDepth,
  drawLaneMiss,
  isOutOfDepthLane,
  enforceWindupCap,
  isWindingUp,
  isHitFlashing,
  getWindupProgress,
  getHeavyActionRadius,
  applyLandingSquash,
  syncLowHpVignette,
  drawWindupAlert,
  markHitFlash
} from './game_feel.js?v=4.6';
import { CROWD_MAX_PUSH, WALK_EASE_RATE, easeToward } from './crowd_motion.js?v=3.6';
import { BOSS_WEIGHT_TURN_RATES } from './boss_motion.js?v=4.0';
import { resolveBossType, secretBossStage } from './boss_registry.js?v=2.5';
import { installMusicDirector } from './music_director.js?v=1.7';
import { installVoices } from './voice_fx.js?v=2.2';
import { loadSpeechFonts } from './speech_fonts.js?v=1.0';
import { createCast } from './story_cast.js?v=2.2';
import { createHudSpace } from './hud_space.js?v=1.2';
import { dressRig } from './characters3d.js?v=2.8';
import { FightTalk, nextLine } from './fight_talk.js?v=3.0';
import {
  drawImpactFlash,
  installCombatJuice,
  listenToMusic,
  mountVibrationToggle
} from './combat_juice.js?v=3.6';
import { PlayerSettings, installKeyRemap, keyLabel, mountSettingsPanel, mountStoryOffer } from './player_settings.js?v=1.8';
import { beginFrame, updateWorld } from './frame_pipeline.js?v=3.6';
import { drawFootwork, sweepPlayerLanding, updateFootwork } from './footwork.js?v=1.6';
import { drawStrikeArt } from './strike_art.js?v=1.0';
import { DoorMotif } from './door_motif.js?v=1.1';
import { lastPage } from './last_page.js?v=1.0';
import { PLACE_PALETTES, bursts, opens } from './place_tiles.js?v=1.4';
import { DOOR_LIES } from './doorman.js?v=1.1';
import { finale } from './finale.js?v=1.5';
import { dressVictory } from './ending.js?v=1.5';
import { guardPicture } from './lost_picture.js?v=1.0';
import { DoorSign } from './stage_logos.js?v=2.0';
import { installDebugOverlay } from './debug_overlay.js?v=1.0';
import { onTelegraphPaletteChange, telegraphPalette } from './telegraph_palette.js?v=1.1';
import { OcclusionFader } from './occlusion_fade.js?v=1.2';
import {
  DEATH_VOXELS,
  easeYaw,
  enemyCastsShadow,
  facingYaw,
  installHitTextDepth,
  makeDyingEntry,
  poseForDepthDrift,
  setRigFlash,
  setRigShadows,
  SHADOW_TIER_ALL,
  silence2DOnlyParticles,
  stepDyingEntry
} from './rig_feel3d.js?v=1.1';
import { QualityGovernor } from './quality.js?v=1.1';
import {
  ComboCam,
  installComboCamHooks,
  cancelComboCamOnSnap,
  wrapComboFinisher,
  wrapComboCamShield,
  getComboCamPose3D,
  getComboCamSubjectLift3D,
  comboCamInput3D,
  easeComboCamPose,
  createComboLetterbox,
  syncComboLetterbox,
  mountComboCamToggle
} from './combo_cam.js?v=3.7';

// Fighters within this many world units of a pool edge light up its warning cue.
const HAZARD_CUE_MARGIN = 90;
const OVERLAY_BANNER_FONT = "900 22px 'Bungee', Impact, sans-serif";
// Phones: long banners would run off a 375 px screen at 22 px.
const OVERLAY_BANNER_FONT_SMALL = "900 15px 'Bungee', Impact, sans-serif";
const TOY_LABEL_FONT = "900 13px 'Bungee', Impact, sans-serif";
const TROPHY_PROMPT_FALLBACK = '[E] REMATCH';

const CAMERA_MODES = ['CHASE_3D', 'ISOMETRIC_3D', 'SIDE_25D'];
const PAUSE_CAMERA_LABELS = Object.freeze({
  CHASE_3D: '3D Chase',
  ISOMETRIC_3D: 'Isometric',
  SIDE_25D: '2.5D Side'
});
function syncCameraButton(button, mode) {
  const view = PAUSE_CAMERA_LABELS[mode];
  button.textContent = 'Camera · ' + view;
  button.setAttribute('aria-label', button.textContent);
  button.setAttribute('data-view', view);
}
const CAMERA_LABELS = {
  CHASE_3D: '3D Chase Cam (Tab)',
  ISOMETRIC_3D: 'Isometric 3D (Tab)',
  SIDE_25D: '2.5D Side Cam (Tab)'
};

// Zero-allocation scratch structures for per-frame execution (F2.1)
const _scratchProj = new THREE.Vector3();
const _screenPoint = { x: 0, y: 0, zDepth: 0, visible: true, scale: 1.0 };
const _camLookTarget = new THREE.Vector3();
const _camDesiredPos = new THREE.Vector3();
const _camFinalPos = new THREE.Vector3();
const _camFinalLook = new THREE.Vector3();
const CAMERA_BASE_FOV = 48;
const SEEN_ASIDE = 5; // at least this far to each side of the hero (3D units)
const _comboOccluders = [];
const _occlusionTargets = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
// Inside the side walls (x ±29.4, 1.1 tall). The front is open: the follow camera
// itself sits well past the front rail, which is too low to block a camera at 0.6+.
const COMBO_CAM_BOUNDS_3D = Object.freeze({ minX: -28.2, maxX: 28.2, floorY: 0 });
const _holePlatformScratch = [];
// Lane probe and platform list handed to waves.update each frame (reused, never reallocated).
const _waveLaneProbe = { z: 0 };
const _waveLanePlatforms = [];
const DEFAULT_FOG_DENSITY = 0.016;
const SHADOW_FRUSTUM_HALF = 20;
const ALLY_TYPES = ['red', 'blue', 'yellow', 'green', 'cursor', 'chosen', 'purple', 'king'];

// ============================================================================
// Feature F2.2: Shared Static Geometries & Materials (flagged isShared = true)
// ============================================================================

// 1. Voxel Hit Bursts (Unit Cube: scaled via mesh.scale.setScalar(size))
export const SHARED_VOXEL_GEO = new THREE.BoxGeometry(1, 1, 1);
const VOXEL_CAP = 140;
const VOXEL_FRAME_BUDGET = 48;
SHARED_VOXEL_GEO.isShared = true;

// 2. Floor Splat Decals (Unit 1x0.04x1 Box Decal: scaled via mesh.scale.set(r, 1, r))
export const SHARED_SPLAT_GEO = new THREE.BoxGeometry(1, 0.04, 1);
SHARED_SPLAT_GEO.isShared = true;
export const SHARED_SPLAT_MAT = new THREE.MeshBasicMaterial({
  color: 0x991b1b,
  transparent: true,
  opacity: 0.7,
  depthWrite: false
});
SHARED_SPLAT_MAT.isShared = true;

// 3. Attack & Boss Telegraph Rings
export const SHARED_TELEGRAPH_GEO = new THREE.RingGeometry(0.4, 3.2, 28);
SHARED_TELEGRAPH_GEO.rotateX(-Math.PI / 2);
SHARED_TELEGRAPH_GEO.isShared = true;
export const SHARED_TELEGRAPH_MAT = new THREE.MeshBasicMaterial({
  color: 0xff2244,
  transparent: true,
  opacity: 0.48,
  side: THREE.DoubleSide,
  depthWrite: false
});
SHARED_TELEGRAPH_MAT.isShared = true;

export const SHARED_ARRIVAL_BEACON_GEO = new THREE.BoxGeometry(0.45, 4.8, 0.45);
SHARED_ARRIVAL_BEACON_GEO.translate(0, 2.4, 0);
SHARED_ARRIVAL_BEACON_GEO.isShared = true;
export const SHARED_ARRIVAL_BEACON_MAT = new THREE.MeshBasicMaterial({
  color: 0x22d3ee,
  transparent: true,
  opacity: 0.24,
  depthWrite: false
});
SHARED_ARRIVAL_BEACON_MAT.isShared = true;

export const SHARED_AFTERIMAGE_GHOST_GEO = new THREE.BoxGeometry(0.95, 4.6, 0.72);
SHARED_AFTERIMAGE_GHOST_GEO.translate(0, 2.3, 0);
SHARED_AFTERIMAGE_GHOST_GEO.isShared = true;
export const SHARED_AFTERIMAGE_GHOST_MAT = new THREE.MeshBasicMaterial({
  color: 0xe879f9,
  transparent: true,
  opacity: 0.24,
  depthWrite: false
});
SHARED_AFTERIMAGE_GHOST_MAT.isShared = true;

export const SHARED_TELEPORT_RING_MAT = new THREE.MeshBasicMaterial({
  color: 0xff0033,
  transparent: true,
  opacity: 0.28,
  side: THREE.DoubleSide,
  depthWrite: false
});
SHARED_TELEPORT_RING_MAT.isShared = true;

/** Colours the shared warning materials (floor rings, arrival beacons, ghosts) from the palette. */
export function applyTelegraphPalette3D(palette) {
  if (!palette) return;
  SHARED_TELEGRAPH_MAT.color.setHex(palette.ring3D);
  SHARED_TELEPORT_RING_MAT.color.setHex(palette.teleport3D);
  SHARED_ARRIVAL_BEACON_MAT.color.setHex(palette.beacon3D);
  SHARED_AFTERIMAGE_GHOST_MAT.color.setHex(palette.ghost3D);
}

const _boxCrushScratchXs = new Float32Array(3);

const _enemyRigUpdateScratch = {
  pose: 'idle',
  animTimer: 0,
  isGrounded: true,
  isHurt: false,
  hitFlash: false,
  isAwakened: false,
  isFrozen: false,
  actionKind: null,
  actionPhase: 0,
  blinkAlpha: 1,
  jawOpen: undefined,
  heldChunks: undefined,
  glitchIntensity: undefined,
  stareCharge: 0,
  sniffing: false,
  flinchTimer: 0,
  stridePhase: null,
  hoverAltitude: undefined,
  bankAngle: undefined,
  pitchAngle: undefined,
  perchBlend: undefined,
  hoverOffsetY: 0,
  swellScale: 0,
  coilCharge: 0,
  cat: null,
  dt: 0.016
};

// 4. Creative Mode Voxel Blocks (68 * WORLD_TO_3D = 2.0 units)
export const CREATIVE_BLOCK_SIZE = 68 * WORLD_TO_3D;
export const CREATIVE_BLOCK_GEO = new THREE.BoxGeometry(
  CREATIVE_BLOCK_SIZE,
  CREATIVE_BLOCK_SIZE,
  CREATIVE_BLOCK_SIZE
);
CREATIVE_BLOCK_GEO.isShared = true;

// 5. Projectiles & Props Shared Geometries
export const SHARED_SKETCH_BLOCK_GEO = new THREE.BoxGeometry(1, 1, 1);
SHARED_SKETCH_BLOCK_GEO.isShared = true;
const _sharedSketchMats = new Map();

export const SHARED_ANVIL_BASE_GEO = new THREE.BoxGeometry(1.8, 0.5, 1.4);
SHARED_ANVIL_BASE_GEO.isShared = true;
export const SHARED_ANVIL_NECK_GEO = new THREE.BoxGeometry(1.1, 0.6, 0.9);
SHARED_ANVIL_NECK_GEO.isShared = true;
export const SHARED_ANVIL_TOP_GEO = new THREE.BoxGeometry(2.2, 0.75, 1.5);
SHARED_ANVIL_TOP_GEO.isShared = true;
let _sharedAnvilMat = null;

export const SHARED_PROJECTILE_SPHERE_GEO = new THREE.SphereGeometry(0.36, 10, 10);
SHARED_PROJECTILE_SPHERE_GEO.isShared = true;

export const SHARED_HAZARD_CYLINDER_GEO = new THREE.CylinderGeometry(1, 1, 0.14, 16);
SHARED_HAZARD_CYLINDER_GEO.isShared = true;

export const SHARED_INK_DROP_GEO = new THREE.OctahedronGeometry(0.32, 0);
SHARED_INK_DROP_GEO.isShared = true;
export const SHARED_INK_DROP_MAT = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x00f5ff,
  emissiveIntensity: 0.9,
  roughness: 0.2
});
SHARED_INK_DROP_MAT.isShared = true;

/**
 * Recursively disposes geometries and materials in a Three.js hierarchy.
 * Respects .isShared and .userData.isShared flags when keepShared is true.
 * @param {THREE.Object3D} root
 * @param {boolean} [keepShared=true]
 */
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

// Squash-and-stretch from the entity's squashX/squashY on top of the rig's own base scale.
function applySquash3D(root, entity) {
  if (!root || !entity) return;
  const base = root.userData.baseScale ?? (root.userData.baseScale = root.scale.y || 1);
  const sx = Number.isFinite(entity.squashX) ? entity.squashX : 1;
  const sy = Number.isFinite(entity.squashY) ? entity.squashY : 1;
  root.scale.set(base * sx, base * sy, base * sx);
}

// Is the entity standing on (or just above) any platform in the list? A plain loop, so the
// per-enemy, per-frame check allocates no closure.
function isEntityOnAnyPlatform(entity, list) {
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const halfW = (p.width || 60) * 0.5;
    const pTop = p.y - (p.height || 60);
    if (entity.x >= p.x - halfW && entity.x <= p.x + halfW && entity.y >= pTop - 10 && entity.y <= pTop + 24) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Stage toys in 3D: built once per toy, then driven by the toy's scalar state
// (press, cooldown, ready pulse) without per-frame allocation.
// ---------------------------------------------------------------------------
const LOOT_COLORS_3D = Object.freeze({
  golden_pear: 0xfacc15,
  firework_rocket: 0xf43f5e,
  lucky_dice: 0xc084fc,
  glitch_bomb: 0x38bdf8
});
const TOY_ACCENT_3D = Object.freeze({
  app_pause_btn: 0xef4444,
  app_skip_btn: 0x8f63ff,
  app_sift_chime: 0x2dd4bf,
  app_present_btn: 0xfacc15
});
// Flat rings lying on the floor (rotated once at load); shared, so disposeHierarchy skips them.
const SHARED_TOY_RING_GEO = new THREE.RingGeometry(1.05, 1.3, 32);
SHARED_TOY_RING_GEO.rotateX(-Math.PI / 2);
SHARED_TOY_RING_GEO.isShared = true;
const SHARED_SHOCK_RING_GEO = new THREE.RingGeometry(0.93, 1.0, 40);
SHARED_SHOCK_RING_GEO.rotateX(-Math.PI / 2);
SHARED_SHOCK_RING_GEO.isShared = true;
const _toyColor = new THREE.Color();
const _tideColorA = new THREE.Color();
const _tideColorB = new THREE.Color();
const AMBIENT_BASE_HEX = 0xdbeafe;
const AMBIENT_BASE_INTENSITY = 0.85;
const HEMI_SKY_BASE_HEX = 0x93c5fd;
const HEMI_BASE_INTENSITY = 0.65;

function scaleHex(hex, k) {
  const r = Math.round(((hex >> 16) & 255) * k);
  const g = Math.round(((hex >> 8) & 255) * k);
  const b = Math.round((hex & 255) * k);
  return (r << 16) | (g << 8) | b;
}

/** '#rgb' / '#rrggbb' to a number; other CSS strings go through THREE.Color once. */
function cssColorToHex(css, fallback = 0xffffff) {
  if (typeof css !== 'string') return fallback;
  if (css.charCodeAt(0) === 35) {
    const hex = css.length === 4
      ? css[1] + css[1] + css[2] + css[2] + css[3] + css[3]
      : css.slice(1, 7);
    const n = parseInt(hex, 16);
    return Number.isFinite(n) ? n : fallback;
  }
  try {
    // setStyle keeps the previous colour (and only warns) on an unknown string,
    // so seed the fallback first instead of returning the last parsed colour.
    _toyColor.setHex(fallback);
    return _toyColor.setStyle(css.replace(/rgba\(([^,]+),([^,]+),([^,]+),[^)]+\)/, 'rgb($1,$2,$3)')).getHex();
  } catch (e) {
    return fallback;
  }
}

function buildStageToyMesh3D(toy) {
  if (toy.kind === 'slime_pad') {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x16a34a,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.85,
      roughness: 0.2
    });
    const depth = (toy.depth || 75) * WORLD_TO_3D;
    return new THREE.Mesh(new THREE.BoxGeometry(toy.width * WORLD_TO_3D, toy.height * WORLD_TO_3D, depth), mat);
  }
  if (toy.kind === 'wagon') {
    const group = new THREE.Group();
    const add = (geometry, color, x, y, z, parent = group) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    add(new THREE.BoxGeometry(1.9, 0.72, 1.2), 0xe2574c, 0, 0.78, 0);
    add(new THREE.BoxGeometry(2.1, 0.18, 1.4), 0xff8a7a, 0, 1.2, 0);
    const bar = add(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 8), 0x1a1c2e, 1.42, 1.12, 0);
    bar.rotation.z = -1.05;
    add(new THREE.SphereGeometry(0.14, 12, 10), 0xffd23e, 1.9, 1.38, 0);
    const wheels = [];
    for (const x of [-0.58, 0.58]) {
      const wheel = add(new THREE.CylinderGeometry(0.3, 0.3, 1.36, 18), 0xfff6dc, x, 0.3, 0);
      wheel.rotation.x = Math.PI / 2;
      // The spokes turn with the wheel so the roll reads (a plain cylinder looks still).
      add(new THREE.BoxGeometry(0.5, 1.4, 0.07), 0x1a1c2e, 0, 0, 0, wheel);
      wheels.push(wheel);
    }
    group.userData.wheels = wheels;
    return group;
  }
  const accent = TOY_ACCENT_3D[toy.kind] ?? 0xfacc15;
  const group = new THREE.Group();
  // A cream box with an ink foot, and one big button on it
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.94, 1.2),
    new THREE.MeshStandardMaterial({ color: 0xfff6dc, roughness: 0.6 })
  );
  base.position.y = 0.62;
  base.castShadow = true;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.2, 1.3), new THREE.MeshStandardMaterial({ color: 0x1a1c2e, roughness: 0.6 }));
  foot.position.y = 0.1;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.1, 26), foot.material);
  collar.position.y = 1.12;
  const beaconMat = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.4, roughness: 0.35 });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.76, 0.5, 26), beaconMat);
  beacon.castShadow = true;
  const ringMat = new THREE.MeshBasicMaterial({
    color: accent,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const ring = new THREE.Mesh(SHARED_TOY_RING_GEO, ringMat);
  ring.position.y = 0.05;
  ring.visible = false;
  group.add(base, foot, collar, beacon, ring);
  let bell = null;
  if (toy.kind === 'app_sift_chime') {
    // A hanging bell on the Tide Chime console that swings when it is rung.
    bell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.52, 0.8, 18, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        emissive: 0x2dd4bf,
        emissiveIntensity: 0.55,
        metalness: 0.5,
        roughness: 0.3,
        side: THREE.DoubleSide
      })
    );
    bell.position.y = 2.1;
    group.add(bell);
  }
  group.userData.beacon = beacon;
  group.userData.beaconMat = beaconMat;
  group.userData.ring = ring;
  group.userData.ringMat = ringMat;
  group.userData.bell = bell;
  group.userData.accent = accent;
  group.userData.dimAccent = scaleHex(accent, 0.32);
  group.userData.visualState = -1;
  return group;
}

/** A fighter's figure this frame; player 1 and player 2 alike. */
function syncHeroRig3D(game, rig, hero, dt) {
  const { root } = rig;
  const strike = game.comboCam?.strikePose?.(hero);
  const down = hero.isDead && hero.deathTimer <= 0 && game.mega?.team?.coop;
  root.position.set(to3DX(hero.x + (strike?.dx || 0)), to3DY(hero.y) + (down ? 0.3 : 0), to3DZ(hero.z || 0));
  root.rotation.y = hero.yaw ?? (hero.facing >= 0 ? Math.PI / 2 : -Math.PI / 2);
  const runs = !hero.isDead && hero.isGrounded !== false && Math.abs(hero.vz || 0) > 20 && Math.abs(hero.vx || 0) <= 20; // in depth only
  const pose = down ? 'idle' : hero.isPaperGliding ? 'paper_glide' : runs && (hero.pose === 'idle' || hero.pose === 'crouch') ? 'run' : hero.pose;
  const pitch = down ? -Math.PI / 2 : hero.isPaperGliding ? Math.max(-0.7, Math.min(0.7, (hero.pitchAngle || 0) * 0.72)) : 0;
  root.rotation.x += (pitch - root.rotation.x) * Math.min(1, dt * 16);
  applySquash3D(root, hero);
  // Post-hit invulnerability flicker (not during your own rolls).
  root.visible = Boolean(strike) || !hero.blinkOff;
  rig.update({
    pose: strike?.pose ?? pose,
    animTimer: hero.animTimer,
    stridePhase: hero.footwork?.phase,
    rollAngle: hero.rollAngle,
    isGrounded: hero.isGrounded !== false,
    isHurt: hero.isHurt && !down,
    hitFlash: isHitFlashing(hero),
    isAwakened: hero.isAwakened,
    weaponType: (!hero.isSecond && game.creativeMode && game.creativeWeaponOverride) ? game.creativeWeaponOverride : (hero.weaponType || 'pencil'),
    actionPhase: strike?.phase ?? (hero.moveProgress || (hero.diveKick ? Math.max(0, Math.min(1, 1 - (hero.diveKickTimer || 0.5) / 0.5)) : 0)),
    contactPhase: strike?.contactPhase ?? hero.contactPhase,
    wingSpread: hero.hasPaperWings ? hero.wingSpread : null,
    dt
  });
}

/** The line of the hook, and the beam of an awakened fighter. */
function syncHookAndBeam3D(hero, line3D, beam) {
  const x = to3DX(hero.x);
  const y = to3DY(hero.y);
  const z = to3DZ(hero.z || 0);
  const line = hero.hookVisualTimer > 0 ? hero.hookLines?.[0] : null;
  line3D.visible = Boolean(line);
  if (line) {
    const at = line.target && Number.isFinite(line.target.x) ? { x: line.target.x, y: line.target.y - (line.target.height || 50) * 0.45, z: line.target.z } : line;
    const points = line3D.geometry.attributes.position;
    points.setXYZ(0, x, y + 1.4, z);
    points.setXYZ(1, to3DX(at.x), Math.max(0.5, to3DY(at.y)), at.z !== undefined ? to3DZ(at.z) : z);
    points.needsUpdate = true;
  }
  beam.visible = Boolean(hero.isAwakened && hero.isFiringLaser && !hero.isDead);
  if (beam.visible) {
    beam.position.set(x, y + 1.5, z);
    beam.scale.x = hero.facing >= 0 ? 1 : -1;
  }
}

/**
 * Dispose meshes whose entity left `live`. The Map is only walked (one iterator) on the
 * rare frame something actually went stale, so the usual frame allocates nothing.
 */
function pruneStaleEntityMeshes(game, meshes, live) {
  let present = 0;
  for (let i = 0; i < live.length; i++) if (meshes.has(live[i])) present++;
  if (meshes.size <= present) return;
  const liveSet = game._scratchEntitySet;
  liveSet.clear();
  for (let i = 0; i < live.length; i++) liveSet.add(live[i]);
  for (const entity of meshes.keys()) {
    if (liveSet.has(entity)) continue;
    const stale = meshes.get(entity);
    game.dynamicGroup.remove(stale);
    disposeHierarchy(stale, true);
    meshes.delete(entity);
  }
}

function syncStageToyMesh3D(toy, mesh, time, reduced, videoPauseTimer) {
  const x3 = to3DX(toy.x);
  const z3 = to3DZ(toy.z || 0);
  if (toy.kind === 'slime_pad') {
    const h3 = toy.height * WORLD_TO_3D;
    let sq = Number.isFinite(toy.padSquash)
      ? toy.padSquash
      : (toy.bounceCooldown > 0 ? 0.15 : 0);
    if (!reduced && Math.abs(sq) < 0.01) sq = Math.sin(time * 5) * 0.03;
    sq = Math.max(-0.3, Math.min(0.45, sq));
    mesh.scale.set(1 + 0.5 * sq, 1 - sq, 1 + 0.5 * sq);
    // Anchored on the floor: the squashed pad sinks instead of floating.
    mesh.position.set(x3, h3 * (1 - sq) * 0.5, z3);
    return;
  }
  if (toy.kind === 'wagon') {
    mesh.position.set(x3, to3DY(toy.y), z3);
    const wheels = mesh.userData.wheels;
    const angle = toy.wheelAngle || 0;
    for (let i = 0; i < wheels.length; i++) wheels[i].rotation.y = -angle;
    return;
  }

  const ud = mesh.userData;
  // Press-in: squash down and spread out, anchored at the floor.
  const press = getToyPressScale(toy);
  const spread = 1 + (1 - press) * 0.45;
  mesh.scale.set(spread, press, spread);
  mesh.position.set(x3, to3DY(toy.y), z3);

  // The button goes in when it is pressed, and comes back as the cooldown runs out.
  const cd = toy.cooldown || 0;
  const fill = cd > 0 ? 0.12 + 0.88 * (1 - getToyCooldownFraction(toy)) : 1;
  ud.beacon.position.y = 1.06 + 0.32 * fill;

  // Colour only changes on a state flip: 0 ready, 1 cooling, 2 struck flash, 3 pause ending.
  let state = cd > 0 ? 1 : 0;
  if ((toy.flashTimer || 0) > 0) state = 2;
  if (toy.kind === 'app_pause_btn' && videoPauseTimer > 0 && videoPauseTimer <= 0.6 &&
      Math.floor(videoPauseTimer * 16) % 2 === 0) {
    state = 3;
  }
  if (state !== ud.visualState) {
    ud.visualState = state;
    const hex = state === 0 ? ud.accent : (state === 1 ? ud.dimAccent : 0xffffff);
    ud.beaconMat.color.setHex(hex);
    ud.beaconMat.emissive.setHex(hex);
  }

  // Floor ring: an expanding pulse when the toy becomes ready, then a soft breathing halo.
  const ring = ud.ring;
  const readyT = toy.readyTimer || 0;
  if (cd > 0) {
    ring.visible = false;
  } else if (readyT > 0 && !reduced) {
    const u = 1 - readyT / TOY_READY_PULSE_TIME;
    ring.visible = true;
    ring.scale.set(1 + 1.8 * u, 1, 1 + 1.8 * u);
    ud.ringMat.opacity = 0.7 * (1 - u);
  } else {
    ring.visible = true;
    ring.scale.set(1, 1, 1);
    ud.ringMat.opacity = reduced ? 0.25 : 0.12 + 0.22 * getToyReadyGlow(toy, time);
  }

  // The Tide Chime's bell swings for a moment after it is rung.
  if (ud.bell) {
    const max = toy.cooldownMax || 0;
    const elapsed = max > 0 && cd > 0 ? max - cd : 99;
    ud.bell.rotation.z = elapsed < 1.6 ? 0.38 * Math.sin(elapsed * 17) * Math.exp(-elapsed * 2.8) : 0;
  }
}

/** Slides "Present" wipe: a translucent wall sweeping along x across every depth lane. */
function syncSlideWipe3D(game) {
  const wipeX = game.mega?.slideWipeX;
  let wall = game.slideWipeMesh3D;
  if (wipeX === null || wipeX === undefined || !Number.isFinite(wipeX)) {
    if (wall) wall.visible = false;
    return;
  }
  if (!wall) {
    wall = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 12),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    wall.rotation.y = Math.PI / 2;
    wall.name = 'slideWipeWall3D';
    game.slideWipeMesh3D = wall;
    game.dynamicGroup.add(wall);
  }
  wall.visible = true;
  wall.position.set(to3DX(wipeX), 6, 0);
}

/** Closeness of a possible shockwave source to (sx, sy): x-led, with height counted less. */
function shockwaveSourceScore(e, sx, sy) {
  if (!e || e.isDead) return Infinity;
  const ey = Number.isFinite(e.y) ? e.y : sy;
  return Math.abs((e.x || 0) - sx) + Math.abs(ey - sy) * 0.35;
}

/**
 * Depth lane for a shockwave. particles.addShockwave only knows x/y, so a ring
 * takes the lane of whatever made it: the nearest of the hero, co-op P2, stage
 * toys, creative blocks and enemies (bosses slam where they stand). Run once per
 * shockwave and cached on it, so the scan is not per frame.
 */
function guessShockwaveZ3D(game, sw) {
  if (Number.isFinite(sw.z)) return sw.z;
  const sx = sw.x || 0;
  const sy = sw.y || 0;
  let best = Infinity;
  let bestZ = 0;
  let e = game.player;
  let d = shockwaveSourceScore(e, sx, sy);
  if (d < best) { best = d; bestZ = e.z || 0; }
  e = game.mega?.p2;
  if (e?.active) {
    d = shockwaveSourceScore(e, sx, sy);
    if (d < best) { best = d; bestZ = e.z || 0; }
  }
  const toys = game.mega?.stageToys;
  for (let i = 0, n = toys ? toys.length : 0; i < n; i++) {
    d = shockwaveSourceScore(toys[i], sx, sy);
    if (d < best) { best = d; bestZ = toys[i].z || 0; }
  }
  const blocks = game.creativeBlocks;
  for (let i = 0, n = blocks ? blocks.length : 0; i < n; i++) {
    d = shockwaveSourceScore(blocks[i], sx, sy);
    if (d < best) { best = d; bestZ = blocks[i].z || 0; }
  }
  const foes = waves.zombies;
  for (let i = 0, n = foes ? foes.length : 0; i < n; i++) {
    d = shockwaveSourceScore(foes[i], sx, sy);
    if (d < best) { best = d; bestZ = foes[i].z || 0; }
  }
  return Number.isFinite(bestZ) ? bestZ : 0;
}

/**
 * Every 2D shockwave (toys, slams, explosions) as a flat expanding ring, so the 3D
 * edition shows the same impact rings. A small pool (particles caps shockwaves at 8),
 * shared geometry, colours parsed once per shockwave.
 */
function syncShockwaves3D(game) {
  const list = particles.shockwaves;
  const count = list ? list.length : 0;
  let pool = game.shockRings3D;
  if (!pool) {
    if (count === 0) return;
    pool = game.shockRings3D = [];
  }
  for (let i = 0; i < count; i++) {
    const sw = list[i];
    let ring = pool[i];
    if (!ring) {
      ring = new THREE.Mesh(
        SHARED_SHOCK_RING_GEO,
        new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
      );
      ring.name = 'shockRing3D';
      ring.userData.hex = -1;
      ring.renderOrder = 2;
      pool.push(ring);
      game.dynamicGroup.add(ring);
    }
    if (sw._hex3d === undefined) sw._hex3d = cssColorToHex(sw.color, 0xff7700);
    if (ring.userData.hex !== sw._hex3d) {
      ring.material.color.setHex(sw._hex3d);
      ring.userData.hex = sw._hex3d;
    }
    const r = Math.max(0.2, (sw.radius || 0) * WORLD_TO_3D);
    ring.scale.set(r, 1, r);
    if (sw._z3d === undefined) sw._z3d = guessShockwaveZ3D(game, sw);
    const nearFloor = (sw.y || 0) >= game.groundY - 90;
    ring.position.set(to3DX(sw.x || 0), nearFloor ? 0.07 : Math.max(0.07, to3DY(sw.y || 0)), to3DZ(sw._z3d));
    const life = sw.maxLife > 0 ? Math.max(0, sw.life / sw.maxLife) : 0;
    ring.material.opacity = (sw.maxAlpha ?? 0.9) * life;
    ring.visible = true;
  }
  for (let i = count; i < pool.length; i++) pool[i].visible = false;
}

function wrapEnemyUpdate3D(e, game) {
  if (!e || e._origUpdate3D) return;
  e._origUpdate3D = e.update;
  e.update = function(dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets) {
    const currentPlatforms = game.getAllActivePlatforms();
    // Each enemy keeps its own lane-filtered platform list (the core keeps a reference to it).
    const zFiltered = filterPlatformsForEntity(this, currentPlatforms, 0, this._zPlatScratch || (this._zPlatScratch = []));
    const prevY = this.y;
    const prevX = this.x;

    let effectiveGroundY = groundY;
    const isOpenStage = isOpenEdgeTheme(game.stageManager?.theme);
    const isFlyingBoss = this.type === 'foldwing' || Boolean(this.isFlying);

    if (!isFlyingBoss) {
      const isOnPlatform = isEntityOnAnyPlatform(this, zFiltered);
      const offIsland = isOpenStage && !isEntityOverIsland(this);
      const hole = !isOnPlatform
        ? (game.getContainingGroundHole3D?.(this.x, this.z || 0, 12) || (this.y > groundY + 18 ? this._fallingHole3D : null))
        : null;
      if (hole) this._fallingHole3D = hole;
      else if (this.y <= groundY + 18) this._fallingHole3D = null;

      if ((offIsland || hole) && !isOnPlatform) {
        effectiveGroundY = 99999;
      }
    }

    const prevAttacker = player ? player._activeAttacker : null;
    if (player) player._activeAttacker = this;
    const mate = game.mega?.team?.guest(game.player); // player 2, for the lanes and the cap on a blow
    if (mate) mate._activeAttacker = this;
    const wasWindingUp = isWindingUp(this);
    let res;
    try {
      const aim = game.mega?.team?.aim(this, game.player, friendlyTargets);
      res = this._origUpdate3D(dt, effectiveGroundY, aim ? aim.hero : player, sketchBlocks, camera, zFiltered, zombies, aim ? aim.friends : friendlyTargets);
      game.mega?.team?.echo(this, aim);
    } finally {
      if (player) player._activeAttacker = prevAttacker;
      if (mate) mate._activeAttacker = null;
    }
    enforceWindupCap(this, zombies || waves.zombies, wasWindingUp);
    // Walkers hop over or wait at Ichor / lava pools instead of strolling in.
    const pools = game.stageManager?.lavaHazards;
    if (pools && pools.length && effectiveGroundY !== 99999) applyHazardAvoidance(this, pools, prevX, dt);
    const gaps = game.stageManager?.gaps;
    if (gaps && gaps.length && effectiveGroundY !== 99999) applyHazardAvoidance(this, gaps, prevX, dt);
    if (effectiveGroundY === 99999 && this.y > prevY + 120) {
      const safeDt = Math.max(0, Number(dt) || 0.016);
      this.vy = (this.vy || 0) + 1200 * safeDt;
      this.y = prevY + this.vy * safeDt;
      this.isGrounded = false;
    }
    if (this._fallingHole3D && this.y > groundY + 18) {
      const fh = this._fallingHole3D;
      this.x = Math.max(fh.minX + 14, Math.min(fh.maxX - 14, this.x));
      this.z = Math.max(fh.minZ + 14, Math.min(fh.maxZ - 14, this.z || 0));
    } else if (this.y <= groundY + 18) {
      resolveSweptVerticalCollision(this, zFiltered, prevY, dt);
    }
    checkPlatformStepOff(this);
    return res;
  };

  if (typeof e.kaboomBlast === 'function') {
    const origKaboomBlast = e.kaboomBlast.bind(e);
    e.kaboomBlast = function(targets, cam, radius = 175) {
      if (game.player) {
        game.player._pendingDamageCause = formatAttackerDeathMessage(this, 'charged explosion');
      }
      game.blastBlocksInRadius3D?.(this.x, this.y - 30, this.z || 0, radius + 35);
      return origKaboomBlast(targets, cam, radius);
    };
  }

  if (typeof e.boomBurst === 'function') {
    const origBoomBurst = e.boomBurst.bind(e);
    e.boomBurst = function(targets, cam) {
      if (game.player) {
        game.player._pendingDamageCause = formatAttackerDeathMessage(this, 'self-destruct blast');
      }
      game.blastBlocksInRadius3D?.(this.x, this.y - 24, this.z || 0, 175);
      return origBoomBurst(targets, cam);
    };
  }
}

export class Game3D {
  constructor() {
    this.webglCanvas = document.getElementById('webglCanvas');
    this.overlayCanvas = document.getElementById('gameCanvas');
    this.ctx = this.overlayCanvas.getContext('2d');

    this.groundY = 0;
    this.camera2D = new Camera(this.overlayCanvas);
    // Before installGameFeel, so the hit budget wraps the juiced punch sound.
    this.juice = installCombatJuice({ audio, camera: this.camera2D, save });
    installGameFeel({ waves, camera: this.camera2D });
    this.musicDirector = installMusicDirector(audio);
    installVoices(audio);
    loadSpeechFonts();
    speech.cast = createCast({ allies, enemies: () => waves.zombies });
    speech.hud = createHudSpace({ canvas: this.overlayCanvas });
    listenToMusic(this.juice, this.musicDirector);
    installHitTextDepth(particles, () => this.player, () => waves.zombies);
    silence2DOnlyParticles(particles);
    this.qualityTier = 0;
    this.quality = new QualityGovernor({ maxTier: 3, onChange: (tier) => this.applyQualityTier(tier) });
    this.comboCam = new ComboCam({ getPlayer: () => this.player });
    this.doorMotif = new DoorMotif(this);
    this.doorSign = new DoorSign(this);
    this.fallenDoors = [];
    installComboCamHooks();
    cancelComboCamOnSnap(this.camera2D);
    this.comboLetterbox = createComboLetterbox(document);
    mountComboCamToggle(this.comboCam, save);
    mountVibrationToggle(this.juice, save);
    // Volume, key remapping and the attack-warning palette (pause menu > Settings).
    this.playerSettings = new PlayerSettings({ save, audio, input, edition: '3d' });
    input.depth3D = true;
    installMenuInput(this, input);
    installKeyRemap(this.playerSettings, typeof window !== 'undefined' ? window : null);
    // Optional debug overlay (?debug, F3, or Settings > Device): frame times, quality, renderer, device.
    this.debugOverlay = installDebugOverlay({
      edition: '3d',
      save,
      getInfo: () => {
        const info = this.renderer?.info;
        return {
          state: this.state,
          stage: this.stageManager?.currentStage,
          theme: this.stageManager?.theme,
          quality: { tier: this.qualityTier ?? 0, max: 3, pinned: particles.reducedEffects === true },
          enemies: waves.zombies.length,
          projectiles: projectiles.projectiles?.length ?? 0,
          particles: particles.particles?.length ?? 0,
          allies: allies.activeAllies?.length ?? 0,
          render: info ? { calls: info.render?.calls, triangles: info.render?.triangles, textures: info.memory?.textures, geometries: info.memory?.geometries } : null,
          canvas: this.renderer?.domElement ? { w: this.renderer.domElement.width, h: this.renderer.domElement.height, ratio: this.renderer.getPixelRatio?.() ?? 1 } : null
        };
      }
    });
    if (typeof document !== 'undefined') {
      mountSettingsPanel(this.playerSettings, document, { debugOverlay: this.debugOverlay });
      this.offerStory = mountStoryOffer(this.playerSettings, document);
    }
    loadAnswers(save);
    installPencil(Player);
    installArsenal();
    installPencilTouch();
    pencil.load(save);
    bossActs.moveName = (move) => (move === 'uppercut' ? '↑ + HIT' : `${move === 'grab' ? 'GRAB' : 'WEAPON'} (${keyLabel(this.playerSettings.keyFor(move)) || (move === 'grab' ? 'F' : 'K')})`);
    pencil.blockKey = () => keyLabel(this.playerSettings.keyFor('block')) || 'E';
    applyTelegraphPalette3D(telegraphPalette());
    onTelegraphPaletteChange(applyTelegraphPalette3D);
    // Touch players have no Tab key and the HUD camera button is hidden on coarse pointers,
    // so the pause menu carries a camera switch too.
    this.mountPauseCameraButton();
    if (typeof document !== 'undefined') {
      // A sliding thumb changes direction without lifting; in 3D one thumb can move diagonally.
      installTouchDpadSlide({ input, root: document, mode: '3d' });
      dressPage();
      this.touchControls = installTouchControls({ input, save, depth: true, camera: this.camera2D });
    }
    this.stageManager = stages;
    extendCampaignFor3D(this.stageManager, waves);
    installSecretBossesOnWaves(waves);
    installNewFoes(this.stageManager);
    installRoomShapes(this.stageManager, waves);
    installStageRules();
    installPurpleAllySystem(allies, input, null, speech, shop);
    this.mega = new MegaFeaturesController({ is3D: true });
    this.mega.installKillHook(() => this.groundY);
    this.megaUI = null;

    this.activeDamagePhase = null;
    this.lastDamageCause = '';
    this.lastDeathReason = '';

    this.player = this.decoratePlayer3D(new Player(this.stageManager.entranceDoor.x + 30, this.groundY));
    this.player.z = 0;
    this.player.vz = 0;
    this.player.yaw = Math.PI / 2;
    this.lastSafeIslandPos = { x: this.player.x, y: this.groundY, z: 0 };

    this.state = 'TITLE';
    this.lastTime = 0;
    this.hudSyncTimer = 0;
    this.hudCache = Object.create(null);
    this.hostileTargets = [];
    this.stageCheckpoint = null;
    this.weaponPickup = null;
    this.missionStripTimer = 0;

    this.cameraModeIndex = 0;
    this.keys3D = Object.create(null);

    // Creative Sandbox Mode State
    this.creativeMode = false;
    this.creativeGodMode = true;
    this.creativeFlyMode = false;
    this.creativeFreezeAI = false;
    this.creativeWeaponOverride = null;
    this.creativeBlocks = [];
    this.groundHoles = [];
    this._activeLavaHazards = [];
    this.lastSpaceTapTime = 0;

    this.initThreeScene();
    this.arena3D = new Arena3DBuilder(this.scene, this.stageManager);
    // Scenery between the camera and the player turns see-through; a rebuild first gets every
    // original material back, so the old arena is disposed with its own materials.
    this.occlusionFader = new OcclusionFader();
    const rebuildArena = this.arena3D.rebuildForStage.bind(this.arena3D);
    this.arena3D.rebuildForStage = (...args) => {
      this.occlusionFader.restoreAll();
      return rebuildArena(...args);
    };

    // Entity 3D Mesh Maps
    this.enemyRigs = new Map();
    this.dyingEnemyRigs = [];
    this.allyRigs = new Map();
    this.turretMeshes = new Map();
    this.sketchBlockMeshes = new Map();
    this.anvilMeshes = new Map();
    this.projectileMeshes = new Map();
    this.hazardMeshes = new Map();
    this.inkMeshes = new Map();
    this.telegraphMeshes = new Map();
    this._extraTelegraphMeshes = new Map();
    this._arrivalBeacons = new Map();
    this._afterimageGhosts = new Map();
    this._teleportRings = new Map();
    this.stageToyMeshes3D = new Map();
    this.lootDropMeshes3D = new Map();
    this.chefShotMeshes3D = new Map();
    this.curedChefRigs3D = new Map();
    this.p2Rig3D = null;
    this.p2RigCharId = null;
    // Zero-allocation persistent scratch structures (F2.1)
    this._scratchEntitySet = new Set();
    this._scratchAuxSet = new Set();
    this._scratchBeaconSet = new Set();
    this._scratchGhostSet = new Set();
    this._scratchTeleportSet = new Set();
    this._alignedPlatforms = [];
    this._allPlatforms = [];
    this.viewportWidth = typeof window !== 'undefined' ? (window.innerWidth || 1280) : 1280;
    this.viewportHeight = typeof window !== 'undefined' ? (window.innerHeight || 720) : 720;
    this.cameraAdapter = {
      zoom: 1,
      worldToScreen: (wx, wy, wz = 0) => this.projectWorldToOverlay(wx, wy, wz)
    };
    this.lastHudValues = Object.create(null);

    // Feature F2.2: Pools & Material Caches
    this.voxelParticles = [];
    this.voxelParticlePool = [];
    this.voxelMaterialCache = new Map();

    this.floorSplats3D = [];
    this.floorSplatPool = [];

    this.telegraphMeshPool = [];
    this._extraTelegraphPool = [];
    this._extraListPool = [];
    this._arrivalBeaconPool = [];
    this._afterimageGhostPool = [];
    this._teleportRingPool = [];
    this.creativeBlockPool = [];
    this.creativeMaterialCache = new Map();

    this.projectileMaterialCache = new Map();
    this.hazardMaterialCache = new Map();

    this.buildPlayer3D();
    this.buildSpecialEffectMeshes();
  }

  // Headless tests swap this for a stand-in; the game always draws with WebGL.
  static createRenderer(options) {
    return new THREE.WebGLRenderer(options);
  }

  initThreeScene() {
    // MSAA only on low-density screens; high-DPI screens already look smooth and pay 4x the fill.
    const nativeDpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    this.renderer = Game3D.createRenderer({
      canvas: this.webglCanvas,
      antialias: nativeDpr < 1.5,
      powerPreference: 'high-performance'
    });
    guardPicture(this, this.webglCanvas);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1324);
    this.scene.fog = new THREE.FogExp2(0x0b1324, DEFAULT_FOG_DENSITY);

    this.camera3D = new THREE.PerspectiveCamera(CAMERA_BASE_FOV, window.innerWidth / window.innerHeight, 0.5, 220);
    this.camera3D.position.set(0, 12, 26);

    // Lighting
    this.ambientLight = new THREE.AmbientLight(AMBIENT_BASE_HEX, AMBIENT_BASE_INTENSITY);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(HEMI_SKY_BASE_HEX, 0x1e293b, HEMI_BASE_INTENSITY);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffffff, 1.45);
    this.dirLight.position.set(14, 28, 18);
    this.dirLight.castShadow = true;
    // The shadow frustum follows the player (see sync3DScene), so a 1024 map
    // stays as sharp near the action as the old 2048 map over the whole arena.
    this.dirLight.shadow.mapSize.width = 1024;
    this.dirLight.shadow.mapSize.height = 1024;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 90;
    const d = SHADOW_FRUSTUM_HALF;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.playerLight = new THREE.PointLight(0xff8800, 1.2, 14);
    this.scene.add(this.playerLight);

    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.dynamicGroup);
    this.pencil3D = new Pencil3D(this.scene);
    this.rules3D = new StageRules3D(this.scene);
  }

  buildPlayer3D() {
    const def = getCharacterDef(this.mega?.selectedCharacter || 'orange');
    this.playerRig = new StickRig3D({
      color: def.color,
      scale: def.id === 'king' ? 1.15 : 1.05,
      isHollowHead: def.isHollowHead,
      hasCrown: def.hasCrown,
      hasPaperWings: def.hasPaperWings,
      weaponType: this.player?.weaponType || def.starterWeapon || 'pencil'
    });
    dressRig(this.playerRig, def.id, () => this.player);
    this.playerRig.root.rotation.order = 'YXZ';
    this.scene.add(this.playerRig.root);

    // 3D Shadow Blob under player for crisp platforming depth reading
    const shadowGeo = new THREE.CircleGeometry(0.65, 16);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    this.playerShadowBlob = new THREE.Mesh(shadowGeo, shadowMat);
    this.playerShadowBlob.rotation.x = -Math.PI / 2;
    this.scene.add(this.playerShadowBlob);
  }

  rebuildPlayerRig3D() {
    if (this.playerRig?.root) {
      this.scene.remove(this.playerRig.root);
      disposeHierarchy(this.playerRig.root, true);
    }
    const def = getCharacterDef(this.mega?.selectedCharacter || 'orange');
    this.playerRig = new StickRig3D({
      color: def.color,
      scale: def.id === 'king' ? 1.15 : 1.05,
      isHollowHead: def.isHollowHead,
      hasCrown: def.hasCrown,
      hasPaperWings: def.hasPaperWings,
      weaponType: (this.creativeMode && this.creativeWeaponOverride)
        ? this.creativeWeaponOverride
        : (this.player?.weaponType || def.starterWeapon || 'pencil')
    });
    dressRig(this.playerRig, def.id, () => this.player);
    this.playerRig.root.rotation.order = 'YXZ';
    this.scene.add(this.playerRig.root);
    if (this.playerLight?.color) {
      this.playerLight.color.set(def.color);
    }
    return this.playerRig;
  }

  buildSpecialEffectMeshes() {
    // 1. Vector Hook Tether Line 3D
    const hookGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 1)
    ]);
    const hookMat = new THREE.LineBasicMaterial({ color: 0x00f5ff, linewidth: 3 });
    this.hookLine3D = new THREE.Line(hookGeo, hookMat);
    this.hookLine3D.visible = false;
    this.scene.add(this.hookLine3D);

    // 2. Awakening Kamehameha Laser Beam 3D
    this.awakeningBeamGroup = new THREE.Group();
    const coreGeo = new THREE.CylinderGeometry(0.45, 0.45, 36, 12);
    coreGeo.rotateZ(-Math.PI / 2);
    coreGeo.translate(18, 0, 0);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const outerGeo = new THREE.CylinderGeometry(0.95, 0.95, 36, 12);
    outerGeo.rotateZ(-Math.PI / 2);
    outerGeo.translate(18, 0, 0);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xffea00,
      transparent: true,
      opacity: 0.48
    });
    this.awakeningBeamGroup.add(new THREE.Mesh(coreGeo, coreMat), new THREE.Mesh(outerGeo, outerMat));
    this.awakeningBeamGroup.visible = false;
    this.scene.add(this.awakeningBeamGroup);

    // 3. Dark Lord Doom Laser 3D
    this.darkLordLaserGroup = new THREE.Group();
    const dlCore = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: 0xffdde5 }));
    const dlOuter = new THREE.Mesh(outerGeo, new THREE.MeshBasicMaterial({
      color: 0xff0033,
      transparent: true,
      opacity: 0.58
    }));
    this.darkLordLaserGroup.add(dlCore, dlOuter);
    this.darkLordLaserGroup.visible = false;
    this.scene.add(this.darkLordLaserGroup);

    // 4. H4C3R Bracket Wall & Terminal Beam 3D
    this.h4c3rWallGroup = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x00f5ff,
      emissive: 0x00b8d4,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.65
    });
    this.h4c3rWallL = new THREE.Mesh(new THREE.BoxGeometry(10, 4.5, 16), wallMat);
    this.h4c3rWallR = new THREE.Mesh(new THREE.BoxGeometry(10, 4.5, 16), wallMat);
    this.h4c3rWallGroup.add(this.h4c3rWallL, this.h4c3rWallR);
    this.h4c3rWallGroup.visible = false;
    this.scene.add(this.h4c3rWallGroup);

    // 5. Weapon Pickup 3D Mesh
    this.pickupGroup3D = new THREE.Group();
    this.pickupRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.08, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    this.pickupRing.rotation.x = Math.PI / 2;
    this.pickupGroup3D.add(this.pickupRing);
    this.pickupGroup3D.visible = false;
    this.scene.add(this.pickupGroup3D);

    // 6. Animator Cursor 3D
    this.cursorGroup3D = new THREE.Group();
    const pointerCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.4, 4),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x00f5ff, emissiveIntensity: 0.45 })
    );
    pointerCone.rotation.z = Math.PI * 0.75;
    this.cursorSelectBox = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(2.4, 2.8, 2.4)),
      new THREE.LineBasicMaterial({ color: 0x00f5ff })
    );
    this.cursorGroup3D.add(pointerCone, this.cursorSelectBox);
    this.cursorGroup3D.visible = false;
    this.scene.add(this.cursorGroup3D);
  }

  init() {
    this.setupResize();
    input.init(this.overlayCanvas, this.camera2D);
    this.setup3DExtraInputs();
    this.applySavedSettings();
    this.bindUIEvents();
    this.populateStageSelector();
    this.syncContinueButton();
    this.arena3D.rebuildForStage();
    this.spawnStageVoxelProps3D();
    document.fonts?.load?.('900 18px Bungee').then?.(() => this.arena3D.redrawMonitorScreen(true)).catch?.(() => {}); // the name on the wall
    requestAnimationFrame((t) => {
      this.lastTime = t;
      this.gameLoop(t);
    });
  }

  clearDepthInput() {
    this.keys3D = Object.create(null);
    this.zInput = 0;
    if (this.mega?.p2?.active) {
      for (const code of P2_KEY_CODES) this.mega.handleP2KeyUp(code);
      this.mega.endP2Frame();
    }
  }

  setup3DExtraInputs() {
    window.addEventListener('blur', () => this.clearDepthInput());
    window.addEventListener('keydown', (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (this.state !== 'PLAYING' || (e.repeat && !this.keys3D[e.code])) return;
      this.keys3D[e.code] = true;
      if ((e.code === 'Tab' || e.code === 'KeyM') && !e.repeat) {
        e.preventDefault();
        if (tag === 'SELECT') e.target?.blur?.();
        this.cycleCameraMode();
      }
      if (this.state === 'PLAYING' && !e.repeat) {
        if (this.mega?.perkPickerOpen && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3')) {
          const idx = e.code === 'Digit1' ? 0 : (e.code === 'Digit2' ? 1 : 2);
          const picked = this.mega.perkOfferings?.[idx];
          if (picked) {
            e.preventDefault();
            if (input.keys) input.keys[e.code] = false;
            if (input.keysPressed) input.keysPressed[e.code] = false;
            this.mega.perkPickerOpen = false;
            document.getElementById('perk-picker-modal')?.classList.remove('active');
            this.mega.applyPerk(picked.id, this.player, allies);
          }
          return;
        }
        if (this.mega?.p2OnKeys && P2_KEY_CODES.includes(e.code)) {
          e.preventDefault();
          this.mega.handleP2KeyDown(e.code);
          return;
        }
        if (e.code === 'KeyT') {
          if (tag === 'SELECT') { e.preventDefault(); e.target?.blur?.(); }
          const nextW = this.mega?.cycleWeapon(this.player, this.creativeMode);
          if (this.creativeMode && nextW) this.creativeWeaponOverride = nextW;
          return;
        }
        if (e.code === 'KeyE' && this.stageManager?.isTrophyRoom && this.mega?.nearbyTrophyBoss) {
          e.preventDefault();
          if (this.player) this.player._trophyRematchTriggered = true;
          return;
        }
        if (e.code === 'KeyC') {
          if (tag === 'SELECT') { e.preventDefault(); e.target?.blur?.(); }
          if (input.keys) input.keys['KeyC'] = false;
          if (input.keysPressed) input.keysPressed['KeyC'] = false;
          if (!input.keys?.['ShiftLeft'] && !input.keys?.['ShiftRight'] && !input.keys?.['KeyL'] && !input.touch?.roll) {
            input.actions.roll = false;
            input.actions.rollPressed = false;
          }
          this.toggleCreativeMode();
        } else if (this.creativeMode && e.code === 'KeyV') {
          if (tag === 'SELECT') { e.preventDefault(); e.target?.blur?.(); }
          if (input.keys) input.keys['KeyV'] = false;
          if (input.keysPressed) input.keysPressed['KeyV'] = false;
          if (!input.keys?.['KeyE'] && !input.keysPressed?.['KeyE'] && !input.touch?.block && !input.touch?.blockPressed) {
            input.actions.block = false;
            input.actions.blockPressed = false;
          }
          this.placeCreativeBlock();
        } else if (this.creativeMode && e.code === 'KeyN') {
          if (tag === 'SELECT') { e.preventDefault(); e.target?.blur?.(); }
          this.spawnCreativeEntity();
        } else if (this.creativeMode && e.code === 'KeyG') {
          if (tag === 'SELECT') { e.preventDefault(); e.target?.blur?.(); }
          if (input.keys) input.keys['KeyG'] = false;
          if (input.keysPressed) input.keysPressed['KeyG'] = false;
          if (!input.keys?.['KeyF'] && !input.touch?.grab) {
            input.actions.grab = false;
            input.actions.grabPressed = false;
          }
          this.toggleCreativeGod();
        } else if (this.creativeMode && e.code === 'Space') {
          if (tag === 'SELECT') { e.preventDefault(); e.target?.blur?.(); }
          const now = performance.now();
          if (now - this.lastSpaceTapTime < 320) {
            this.toggleCreativeFly();
          }
          this.lastSpaceTapTime = now;
        }
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys3D[e.code] = false;
      if (P2_KEY_CODES.includes(e.code)) {
        this.mega?.handleP2KeyUp(e.code);
      }
    });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  cycleCameraMode() {
    this.cameraModeIndex = (this.cameraModeIndex + 1) % CAMERA_MODES.length;
    const mode = CAMERA_MODES[this.cameraModeIndex];
    const btn = document.getElementById('btn-camera-mode');
    if (btn) {
      const label = btn.querySelector('.hud-btn-label');
      if (label) label.textContent = CAMERA_LABELS[mode];
      else btn.textContent = CAMERA_LABELS[mode];
    }
    if (this.pauseCameraBtn) syncCameraButton(this.pauseCameraBtn, mode);
  }

  mountPauseCameraButton() {
    if (typeof document === 'undefined' || !document.getElementById || !document.createElement) return null;
    if (document.getElementById('btn-pause-camera-mode')) return null;
    const anchor = document.getElementById('btn-combo-cam-toggle') || document.getElementById('btn-effects-toggle');
    if (!anchor?.after) return null;
    const btn = document.createElement('button');
    btn.id = 'btn-pause-camera-mode';
    btn.type = 'button';
    btn.className = anchor.className || 'secondary-btn';
    btn.title = 'Switch between the 3D chase, isometric and 2.5D side cameras (Tab)';
    btn.setAttribute('data-setting', 'Camera');
    syncCameraButton(btn, CAMERA_MODES[this.cameraModeIndex || 0]);
    anchor.after(btn);
    btn.addEventListener('click', () => this.cycleCameraMode());
    this.pauseCameraBtn = btn;
    return btn;
  }

  updateDeathBannerDOM(reason) {
    const finalText = reason || 'The Second Coming was defeated in battle';
    if (typeof document === 'undefined') return finalText;
    const textSpan = document.getElementById('gameover-death-text');
    if (textSpan) {
      textSpan.textContent = finalText;
    } else {
      const banner = document.getElementById('gameover-death-reason');
      if (banner) banner.textContent = `HOW YOU DIED: ${finalText}`;
    }
    return finalText;
  }

  inferCurrent3DDamageCause(player) {
    if (player?._pendingDamageCause) return player._pendingDamageCause;
    if (player?._activeAttacker) return formatAttackerDeathMessage(player._activeAttacker);

    if (this.activeDamagePhase === 'stage_hazards') {
      return this.stageManager?.theme === 'video_studio'
        ? 'The Second Coming was vaporized by a Skip-Ad Laser'
        : 'The Second Coming was vaporized by a Security Laser';
    }

    if (this.activeDamagePhase === 'projectiles') {
      if (projectiles.isUpdatingProjectiles) {
        let bestProj = null;
        let bestDist = Infinity;
        const py = (player?.y || 0) - 30;
        const pz = player?.z || 0;
        for (const p of projectiles.projectiles || []) {
          if (!p) continue;
          if (p.type === 'doom_laser' && p.hitPlayer) {
            bestProj = p;
            break;
          }
          if (!p.isHostile) continue;
          const d = Math.hypot((p.x || 0) - (player?.x || 0), (p.y || 0) - py, ((p.z || 0) - pz) * 0.5);
          if (d < bestDist) {
            bestDist = d;
            bestProj = p;
          }
        }
        if (bestProj) return formatProjectileDeathMessage(bestProj);
      }
      return formatProjectileDeathMessage({ type: 'acid_pool' });
    }

    if (this.activeDamagePhase === 'enemies') {
      let closest = null;
      let bestDist = Infinity;
      for (const z of waves.zombies || []) {
        if (!z || z.isDead) continue;
        const d = Math.hypot(z.x - (player?.x || 0), z.y - (player?.y || 0), ((z.z || 0) - (player?.z || 0)) * 0.5);
        if (d < bestDist) {
          bestDist = d;
          closest = z;
        }
      }
      if (closest) return formatAttackerDeathMessage(closest);
    }

    return player?.lastDamageCause || this.lastDamageCause || 'The Second Coming was defeated in battle';
  }

  decoratePlayer3D(player) {
    if (!player || player._decorated3D) return player;
    player._decorated3D = true;
    player.solidFloors = true; // down is a direction here: slabs are left over their edges
    installBackupCopy(shop);
    installForks(shop, { save, between: () => this.isCreativeMode === true || this.creativeMode === true || forkTime(this.stageManager) });
    syncBackupHud();

    const origDie = player.die.bind(player);
    player.die = () => {
      if (player.isDead || (!player.isSecond && this.mega?.mode !== 'versus' && spendBackupCopy(player, waves.zombies))) return;
      if (this.mega?.p2?.active) { // a friend can still help, and a duel has its own words
        player._pendingDamageCause = null;
        player.lastDeathReason = this.lastDeathReason = resolvePlayerDeathCause(player, this.lastDamageCause);
        origDie();
        return;
      }
      const reason = resolvePlayerDeathCause(player, this.lastDamageCause);
      player.lastDeathReason = reason;
      this.lastDeathReason = reason;
      player._pendingDamageCause = null;
      origDie();
      this.updateDeathBannerDOM(reason);
      particles.addTextBanner?.(player.x, player.y - 96, `${reason.toUpperCase()}`, '#fde047');
    };

    const origTakeDamage = player.takeDamage.bind(player);
    player.takeDamage = (amount, knockbackDir = 0, knockbackPower = 300) => {
      if (player.isGodMode || (this.creativeMode && this.creativeGodMode)) {
        player._pendingDamageCause = null;
        return;
      }
      // Ordinary enemies in another depth lane swing at air instead of landing hits.
      if (this.activeDamagePhase === 'enemies' && isOutOfDepthLane(player._activeAttacker, player)) {
        player._pendingDamageCause = null;
        return;
      }
      if (!player.isDead && (player.iFrames || 0) <= 0 && !player.isRolling && !player.isAwakened && amount > 0) {
        const cause = this.inferCurrent3DDamageCause(player);
        player.lastDamageCause = cause;
        this.lastDamageCause = cause;
      }
      player._pendingDamageCause = null;
      origTakeDamage(amount, knockbackDir, knockbackPower);
    };

    if (typeof player.executeWeaponAttack === 'function') {
      const origExecWeapon = player.executeWeaponAttack.bind(player);
      player.executeWeaponAttack = (zombies, camera) => {
        const started = origExecWeapon(zombies, camera);
        if (started) {
          onWeaponSwing(player);
          this.triggerCreativeBlockStrike3D(player.x + player.facing * 68, player.y - 30, player.z || 0, 105);
          this.mega?.onPlayerMeleeOrWeaponHit(player, zombies, camera, true);
        }
        return started;
      };
    }

    if (typeof player.executeLightCombo === 'function') {
      const origExecCombo = player.executeLightCombo.bind(player);
      player.executeLightCombo = (zombies, camera) => {
        const started = origExecCombo(zombies, camera);
        if (started) {
          this.triggerCreativeBlockStrike3D(player.x + player.facing * 52, player.y - 30, player.z || 0, 88);
          this.mega?.onPlayerMeleeOrWeaponHit(player, zombies, camera, false);
        }
        return started;
      };
    }

    if (typeof player.resolveGrabContact === 'function') {
      const origResolveGrab = player.resolveGrabContact.bind(player);
      player.resolveGrabContact = (target, camera) => {
        const res = origResolveGrab(target, camera);
        this.mega?.onPlayerMeleeOrWeaponHit(player, waves.zombies, camera, false);
        return res;
      };
    }

    if (typeof player.handleMovement === 'function') {
      const origHandleMovement = player.handleMovement.bind(player);
      player.handleMovement = (...args) => {
        const res = origHandleMovement(...args);
        // S/Down walks toward the camera in 3D; it must not crouch.
        if (this.zInput) player.isCrouching = false;
        return res;
      };
    }

    this.mega?.applyCharacterToPlayer(player);
    wrapMeleeFeedback(player, { audio, filterTargets: filterTargetsByDepth, onBlow: (...blow) => stageRules.blow(...blow) });
    wrapDamageFeedback(player, () => this.camera2D);
    wrapComboCamShield(player);
    wrapComboFinisher(player);

    return player;
  }

  /** Two at one screen: from their page (two_players_ui.js), and again for a rematch. */
  startTwo(mode, stage = null) {
    audio.init();
    this.twoStage = stage || this.twoStage || 1;
    const duel = mode === 'versus';
    this.mega.stopP2Mode();
    if (this.twoStage === 'rush' || this.twoStage === 'endless') {
      this.mega[this.twoStage === 'rush' ? 'beginBossRush' : 'beginEndlessHorde']((st, opts) => this.jumpToStage(st, opts), waves, () => this.player, this.groundY, this.camera2D);
      this.mega.startP2Mode('coop', this.player, this.groundY);
      return;
    }
    this.startGame({ stage: this.twoStage, suppressModeReset: duel });
    if (duel) {
      this.route?.enterSideMode();
      waves.spawnQueue.length = 0;
      waves.zombies.length = 0;
      waves.bossZombie = null;
      waves.isWaveActive = false;
      this.route?.stop();
    }
    this.mega.startP2Mode(mode, this.player, this.groundY);
    if (duel) particles.addTextBanner(0, this.groundY - 115, 'ROUND 1', '#facc15');
  }

  populateStageSelector() {
    const stageNames = [
      '1: Main Desktop',
      '2: Animation Timeline',
      '3: Downloads Zone',
      '4: Firewall Grid',
      '5: BSOD (Titan Boss)',
      '6: Recycle Bin',
      '7: Lava Core',
      '8: Terminal Matrix',
      '9: ViraBot Nexus',
      '10: Showdown Lake (Dark Lord)',
      '11: Command Throne (King Orange)',
      '12: Glitch Browser',
      '13: Cloud Cache',
      '14: Root Gateway',
      '15: Director Kaboom Replay',
      '16: Giant Cat Replay',
      '17: Lucky Dimension (Lucky Orb)',
      '18: The Drawing Vault',
      '19: The Back Cover (Foldwing)',
      '20: The Updraft',
      '21: Hushabye City (The Light Sleeper)',
      '22: Thyme Garden (Old Tock)',
      '23: Ice Caves (Glacial Cavern)',
      '24: Desert Pyramid Interior',
      '25: Half-Drawn Village',
      '26: The Spillover (The Long Error)',
      '27: The Sift (Fourth Dimension)',
      '28: Video Studio',
      '29: Browser Cache',
      '30: Music Player',
      '31: Slide Deck',
      '32: Outside Rocket Corp',
      '33: Rocket Corp (The Mercenaries)',
      '34: Zero-Day (H4C3R)',
      '35: Trophy Room Epilogue'
    ];
    const selectorIds = ['stage-select-dropdown', 'title-stage-select', 'pause-stage-select'];
    selectorIds.forEach((id) => {
      const select = document.getElementById(id);
      if (!select) return;
      select.innerHTML = '';
      stageNames.forEach((label, idx) => {
        const opt = document.createElement('option');
        opt.value = String(idx + 1);
        opt.textContent = `Stage ${label}`;
        select.appendChild(opt);
      });
      select.addEventListener('change', () => {
        const val = Number(select.value);
        audio.init();
        if (val === 35) {
          this.visitTrophyRoom({ freshStart: this.state === 'TITLE' });
        } else if (val >= 1 && val <= 34) {
          this.jumpToStage(val);
        }
        select.blur();
      });
    });

    document.querySelectorAll('[data-jump-stage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const stg = Number(btn.getAttribute('data-jump-stage'));
        if (stg === 35) {
          audio.init();
          this.visitTrophyRoom({ freshStart: this.state === 'TITLE' });
        } else if (stg >= 1 && stg <= 34) {
          audio.init();
          this.jumpToStage(stg);
        }
      });
    });
  }

  syncStageSelectors(val) {
    for (const id of ['stage-select-dropdown', 'title-stage-select', 'pause-stage-select']) {
      const el = document.getElementById(id);
      if (el) el.value = String(val);
    }
  }

  resetMegaStageState(suppressModeReset = false) {
    if (!this.mega) return;
    if (!suppressModeReset) {
      this.mega.mode = 'campaign';
      this.mega.bossRushActive = false;
      if (this.mega.p2.mode === 'versus') this.mega.stopP2Mode();
    }
    this.mega.stageElapsed = 0;
    this.mega.stageRankAwardedFor = -1;
    this.route?.begin(this.creativeMode);
    if (this.player) this.player.laneMiss = null;
    this.doorMotif?.begin();
    this.mega.lootDrops.length = 0;
    resetChefWorld();
    this.mega.spawnStageToys(this.stageManager, this.groundY);
    if (this.player) this.mega.applyCharacterToPlayer(this.player);
    this.mega.team.enter(this.player, Math.max(-900, Math.min(900, (this.stageManager.entranceDoor?.x ?? -900) + 75)), this.groundY);
  }

  launchSecretBoss(bossType) {
    const targetStage = secretBossStage(bossType);
    this.jumpToStage(targetStage, { secretBoss: true });
    waves.spawnQueue.length = 0;
    waves.zombies.length = 0;
    waves.bossZombie = null;
    waves.isWaveActive = true;
    waves.isWaveClearing = false;
    this.route?.stop();
    stageRules.sitOut(this.stageManager);
    waves.spawnZombie(bossType, this.player, this.groundY, this.camera2D);
    const spawned = waves.zombies[waves.zombies.length - 1];
    if (spawned) {
      spawned.z = 0;
      wrapEnemyUpdate3D(spawned, this);
    }
    this.syncStageSelectors(targetStage);
    return spawned;
  }

  jumpToStage(stageNum, options = {}) {
    this.stageManager.bossVisit = Boolean(options.secretBoss || options.bossVisit);
    if (options.secretBoss || options.suppressModeReset || this.creativeMode) this.route?.enterSideMode();
    else if (this.state === 'TITLE') return this.startGame({ stage: stageNum });
    this.hideAllModals();
    this.state = 'PLAYING';
    this.lastDamageCause = '';
    this.lastDeathReason = '';
    audio.setBGMDucked?.(false);
    input.resetHeldInputs();
    projectiles.reset();
    allies.reset(false, false, stageNum > 11);
    particles.reset();
    speech.reset();
    combat.clearArena();
    this.clearDynamic3DMeshes();

    this.stageManager.loadStage(stageNum);
    this.arena3D.rebuildForStage();
    this.spawnStageVoxelProps3D();

    this.decoratePlayer3D(this.player);
    this.player.resetStageCombat?.(true);
    this.player.lastDamageCause = '';
    this.player.lastDeathReason = '';
    this.player._pendingDamageCause = null;
    this.player.hp = this.player.maxHp;
    this.player.x = this.stageManager.entranceDoor.x + 30;
    this.player.y = this.groundY;
    this.player.z = 0;
    this.player.vz = 0;
    this.player._fallingHole3D = null;
    this.lastSafeIslandPos = { x: this.player.x, y: this.groundY, z: 0 };
    this.player.isGrounded = true;
    const prevWeapon = this.player.weaponType;
    this.player.weaponType = this.mega?.unlockedWeapons.has(prevWeapon) ? prevWeapon : 'pencil';
    this.player.temporaryWeaponTimer = 0;
    this.resetMegaStageState(Boolean(options?.suppressModeReset));
    this.player.beginDrawIn?.();

    this.camera2D.snapTo(this.player);
    waves.startWave(stageNum);
    this.prepareWeaponPickup(stageNum);
    this.captureStageCheckpoint();
    this.showMissionStrip(stageNum, this.creativeMode ? 'CREATIVE SANDBOX' : 'STAGE JUMP');
    this.syncStageSelectors(stageNum);
    this.syncCreativeUI();
  }

  // WebGL backing store: native DPR up to ~3.5 MP (crisp on 1080p, far cheaper on retina/4K),
  // never below 1x; adaptive quality tier 1+ pins it to 1x.
  getWebGLPixelRatio(width = window.innerWidth, height = window.innerHeight) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const budget = Math.sqrt(3.5e6 / Math.max(1, width * height));
    const ratio = Math.max(Math.min(1, dpr), Math.min(dpr, budget));
    return (this.qualityTier || 0) >= 1 ? Math.min(1, ratio) : ratio;
  }

  // Adaptive quality tiers: 1 = 1x pixel ratio, 2 = 512 shadow map, 3 = no shadow map.
  applyQualityTier(tier) {
    this.qualityTier = tier;
    // The arena thins its own decoration (Sift spores, backdrop shadow casters) from tier 2.
    this.arena3D?.applyQualityTier?.(tier);
    if (!this.renderer) return;
    const width = this.viewportWidth || window.innerWidth;
    const height = this.viewportHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.getWebGLPixelRatio(width, height));
    const shadow = this.dirLight?.shadow;
    if (shadow) {
      const size = tier >= 2 ? 512 : 1024;
      if (shadow.mapSize.width !== size) {
        shadow.mapSize.set(size, size);
        shadow.map?.dispose?.();
        shadow.map = null;
      }
      // The light keeps casting: flipping dirLight.castShadow recompiles every lit
      // shader (a long hitch, exactly when the governor is trying to save time).
      // Characters drop their shadow casters instead (see setRigShadows).
    }
    const playerShadows = tier < SHADOW_TIER_ALL;
    if (this.playerRig) setRigShadows(this.playerRig, playerShadows);
  }

  setupResize() {
    const resize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);

      this.viewportWidth = width;
      this.viewportHeight = height;

      this.renderer.setPixelRatio(this.getWebGLPixelRatio(width, height));
      this.renderer.setSize(width, height);
      this.camera3D.aspect = width / Math.max(1, height);
      this.camera3D.updateProjectionMatrix();

      this.overlayCanvas.width = Math.max(1, Math.floor(width * dpr));
      this.overlayCanvas.height = Math.max(1, Math.floor(height * dpr));
      this.overlayCanvas.style.width = `${width}px`;
      this.overlayCanvas.style.height = `${height}px`;
      this.ctx.resetTransform?.();
      this.ctx.scale(dpr, dpr);

      // 3D draws its own voxel particles; the 2D spark list is never shown here, so keep it empty.
      particles.lowParticleBudget = 0;
      particles.setLoadProfile?.('low');
      this.camera2D.invalidateViewport?.();
      this.camera2D.clampToArena();
    };
    window.addEventListener('resize', resize);
    resize();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'PLAYING') this.pauseGame();
      this.lastTime = performance.now();
    });
  }

  applySavedSettings() {
    shop.onPurchase = () => this.captureStageCheckpoint();
    particles.setSplatterEnabled?.(save.getSetting('splatter', true));
    const prefersReducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    const reducedEffects = save.getSetting('reducedEffects', prefersReducedMotion) === true;
    particles.setReducedEffects?.(reducedEffects);
    this.camera2D.motionScale = reducedEffects ? 0.28 : 1;
    audio.setEnabled?.(save.getSetting('audio', true));
    const btnAudio = document.getElementById('btn-audio-toggle');
    if (btnAudio) {
      const enabled = audio.enabled !== false;
      const icon = btnAudio.querySelector('.hud-btn-icon');
      const label = btnAudio.querySelector('.hud-btn-label');
      setIcon(icon, enabled ? 'speaker' : 'muted');
      if (label) label.textContent = enabled ? 'Audio: ON' : 'Audio: OFF';
    }
  }

  syncContinueButton() {
    const btnContinue = document.getElementById('btn-continue-game');
    if (!btnContinue) return;
    const checkpoint = save.data.checkpoint;
    const canContinue = Boolean(checkpoint && checkpoint.stage > 1);
    btnContinue.style.display = canContinue ? '' : 'none';
    if (canContinue) btnContinue.textContent = `↻ CONTINUE — STAGE ${checkpoint.stage}`;
  }

  bindUIEvents() {
    const btnStart = document.getElementById('btn-start-game');
    if (btnStart) {
      btnStart.addEventListener('click', () => {
        audio.init();
        const selectedStage = parseInt(document.getElementById('title-stage-select')?.value, 10);
        if (selectedStage === 35) {
          this.visitTrophyRoom({ freshStart: true });
        } else if (selectedStage && selectedStage > 1) {
          this.jumpToStage(selectedStage);
        } else {
          this.startGame();
        }
      });
    }
    const btnStartCreative = document.getElementById('btn-start-creative');
    if (btnStartCreative) {
      btnStartCreative.addEventListener('click', () => {
        audio.init();
        const selectedStage = parseInt(document.getElementById('title-stage-select')?.value, 10) || 1;
        this.creativeMode = true;
        this.creativeGodMode = true;
        if (selectedStage === 35) {
          this.visitTrophyRoom({ freshStart: true });
        } else {
          this.jumpToStage(selectedStage);
        }
        this.syncCreativeUI();
        particles.addTextBanner(this.player.x, this.player.y - 95, 'CREATIVE SANDBOX MODE ON', '#34d399');
      });
    }
    const btnCreativeToggle = document.getElementById('btn-creative-toggle');
    if (btnCreativeToggle) {
      btnCreativeToggle.addEventListener('click', () => {
        this.toggleCreativeMode();
        btnCreativeToggle.blur();
      });
    }
    const btnPauseCreative = document.getElementById('btn-pause-creative');
    if (btnPauseCreative) {
      btnPauseCreative.addEventListener('click', () => {
        this.toggleCreativeMode();
      });
    }
    const btnCreativeCollapse = document.getElementById('btn-creative-collapse');
    if (btnCreativeCollapse) {
      btnCreativeCollapse.addEventListener('click', () => {
        const dock = document.getElementById('creative-dock');
        if (dock) {
          const collapsed = dock.classList.toggle('collapsed');
          btnCreativeCollapse.textContent = collapsed ? '▸' : '▾';
        }
      });
    }
    const btnCreativeGod = document.getElementById('creative-god-btn');
    if (btnCreativeGod) {
      btnCreativeGod.addEventListener('click', () => {
        this.toggleCreativeGod();
      });
    }
    const btnCreativeFly = document.getElementById('creative-fly-btn');
    if (btnCreativeFly) {
      btnCreativeFly.addEventListener('click', () => {
        this.toggleCreativeFly();
      });
    }
    const btnCreativeFreezeAI = document.getElementById('creative-freeze-ai-btn');
    if (btnCreativeFreezeAI) {
      btnCreativeFreezeAI.addEventListener('click', () => {
        this.creativeFreezeAI = !this.creativeFreezeAI;
        this.syncCreativeUI();
      });
    }
    const selCreativeWeapon = document.getElementById('creative-weapon-select');
    if (selCreativeWeapon) {
      selCreativeWeapon.addEventListener('change', () => {
        this.equipCreativeWeapon(selCreativeWeapon.value);
        selCreativeWeapon.blur();
      });
    }
    const selCreativeBlock = document.getElementById('creative-block-select');
    if (selCreativeBlock) {
      selCreativeBlock.addEventListener('change', () => selCreativeBlock.blur());
    }
    const selCreativeSpawn = document.getElementById('creative-spawn-select');
    if (selCreativeSpawn) {
      selCreativeSpawn.addEventListener('change', () => selCreativeSpawn.blur());
    }
    const btnPlaceBlock = document.getElementById('creative-place-block-btn');
    if (btnPlaceBlock) btnPlaceBlock.addEventListener('click', () => { btnPlaceBlock.blur(); this.placeCreativeBlock(); });
    const btnClearBlocks = document.getElementById('creative-clear-blocks-btn');
    if (btnClearBlocks) btnClearBlocks.addEventListener('click', () => { btnClearBlocks.blur(); this.clearCreativeBlocks(); });
    const btnSpawnEntity = document.getElementById('creative-spawn-btn');
    if (btnSpawnEntity) btnSpawnEntity.addEventListener('click', () => { btnSpawnEntity.blur(); this.spawnCreativeEntity(); });
    const btnAllAllies = document.getElementById('creative-allies-btn');
    if (btnAllAllies) btnAllAllies.addEventListener('click', () => this.summonAllCreativeAllies());
    const btnNuke = document.getElementById('creative-nuke-btn');
    if (btnNuke) btnNuke.addEventListener('click', () => this.nukeCreativeEnemies());
    const btnMaxShop = document.getElementById('creative-max-shop-btn');
    if (btnMaxShop) btnMaxShop.addEventListener('click', () => this.maxCreativeUpgrades());
    const btnOpenPortal = document.getElementById('creative-portal-btn');
    if (btnOpenPortal) {
      btnOpenPortal.addEventListener('click', () => {
        this.route?.stop();
        this.stageManager.isObjectiveComplete = true;
        this.stageManager.exitDoor.isOpen = true;
        waves.spawnQueue.length = 0;
        particles.addTextBanner(this.player.x, this.player.y - 85, 'EXIT PORTAL UNLOCKED!', '#34d399');
      });
    }

    const btnContinue = document.getElementById('btn-continue-game');
    if (btnContinue) {
      btnContinue.addEventListener('click', () => {
        audio.init();
        this.startGame({ fromCheckpoint: true });
      });
    }
    const btnCameraMode = document.getElementById('btn-camera-mode');
    if (btnCameraMode) {
      btnCameraMode.addEventListener('click', () => this.cycleCameraMode());
    }
    const btnTryAgain = document.getElementById('btn-try-again');
    if (btnTryAgain) btnTryAgain.addEventListener('click', () => this.retryStage());
    const btnRestartCampaign = document.getElementById('btn-restart-campaign');
    if (btnRestartCampaign) btnRestartCampaign.addEventListener('click', () => this.restartGame());
    const btnMenuFromGameOver = document.getElementById('btn-menu-from-gameover');
    if (btnMenuFromGameOver) btnMenuFromGameOver.addEventListener('click', () => this.showTitleScreen());
    const btnVictoryReplay = document.getElementById('btn-victory-replay');
    if (btnVictoryReplay) btnVictoryReplay.addEventListener('click', () => this.startGame());
    const btnVictoryMenu = document.getElementById('btn-victory-menu');
    if (btnVictoryMenu) btnVictoryMenu.addEventListener('click', () => this.showTitleScreen());

    const btnOpenShop = document.getElementById('btn-open-shop');
    if (btnOpenShop) btnOpenShop.addEventListener('click', () => {
      if (this.state === 'PLAYING') this.openShop();
    });
    const btnTouchShop = document.getElementById('btn-touch-shop');
    if (btnTouchShop) btnTouchShop.addEventListener('click', () => {
      if (this.state === 'PLAYING') this.openShop();
    });
    const btnCloseShop = document.getElementById('btn-close-shop');
    const btnResumeFromShop = document.getElementById('btn-resume-from-shop');
    if (btnCloseShop) btnCloseShop.addEventListener('click', () => this.closeShop());
    if (btnResumeFromShop) btnResumeFromShop.addEventListener('click', () => this.closeShop(true));

    const btnPause = document.getElementById('btn-pause');
    if (btnPause) {
      btnPause.addEventListener('click', () => {
        if (this.state === 'PLAYING') this.pauseGame();
        else if (this.state === 'PAUSED') this.resumeGame();
      });
    }
    const btnTouchPause = document.getElementById('btn-touch-pause');
    if (btnTouchPause) {
      btnTouchPause.addEventListener('click', () => {
        if (this.state === 'PLAYING') this.pauseGame();
      });
    }
    const btnResumeGame = document.getElementById('btn-resume-game');
    if (btnResumeGame) btnResumeGame.addEventListener('click', () => this.resumeGame());
    const btnRestartGame = document.getElementById('btn-restart-game');
    if (btnRestartGame) btnRestartGame.addEventListener('click', () => this.restartGame());
    const btnPauseShop = document.getElementById('btn-pause-shop');
    if (btnPauseShop) btnPauseShop.addEventListener('click', () => this.openShop());
    const btnPauseMenu = document.getElementById('btn-pause-menu');
    if (btnPauseMenu) btnPauseMenu.addEventListener('click', () => this.showTitleScreen());

    const btnPauseAudio = document.getElementById('btn-pause-audio');
    if (btnPauseAudio) {
      const syncPauseAudioLabel = (enabled) => {
        btnPauseAudio.textContent = enabled ? 'Audio: ON' : 'Audio: OFF';
        btnPauseAudio.setAttribute('aria-pressed', String(enabled));
      };
      syncPauseAudioLabel(audio.enabled !== false);
      btnPauseAudio.addEventListener('click', () => {
        audio.init();
        const enabled = audio.toggleAudio();
        syncPauseAudioLabel(enabled);
        save.setSetting('audio', enabled);
        this.applySavedSettings();
      });
    }
    const btnEffectsToggle = document.getElementById('btn-effects-toggle');
    if (btnEffectsToggle) {
      const syncEffectsLabel = (reduced) => {
        btnEffectsToggle.textContent = reduced ? 'Effects: REDUCED' : 'Effects: FULL';
        btnEffectsToggle.setAttribute('aria-pressed', String(reduced));
      };
      syncEffectsLabel(particles.reducedEffects === true);
      btnEffectsToggle.addEventListener('click', () => {
        const reduced = particles.setReducedEffects?.(particles.reducedEffects !== true) ?? false;
        this.camera2D.motionScale = reduced ? 0.28 : 1;
        syncEffectsLabel(reduced);
        save.setSetting('reducedEffects', reduced);
      });
    }
    const btnSplatterToggle = document.getElementById('btn-splatter-toggle');
    if (btnSplatterToggle) {
      const syncSplatterLabel = (enabled) => {
        btnSplatterToggle.textContent = `Comic Splatter: ${enabled ? 'ON' : 'OFF'}`;
        btnSplatterToggle.setAttribute('aria-pressed', String(enabled));
      };
      syncSplatterLabel(particles.splatterEnabled !== false);
      btnSplatterToggle.addEventListener('click', () => {
        const enabled = particles.setSplatterEnabled?.(particles.splatterEnabled === false) ?? true;
        syncSplatterLabel(enabled);
        save.setSetting('splatter', enabled);
      });
    }
    const btnAudio = document.getElementById('btn-audio-toggle');
    if (btnAudio) {
      btnAudio.addEventListener('click', () => {
        audio.init();
        const enabled = audio.toggleAudio();
        const icon = btnAudio.querySelector('.hud-btn-icon');
        const label = btnAudio.querySelector('.hud-btn-label');
        setIcon(icon, enabled ? 'speaker' : 'muted');
        if (label) label.textContent = enabled ? 'Audio: ON' : 'Audio: OFF';
        save.setSetting('audio', enabled);
      });
    }

    const bindAllyClick = (id, type) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('click', () => {
          if (this.state === 'PLAYING') {
            allies.summonAlly(type, this.player.x, this.groundY, this.player.facing, waves.zombies);
          }
        });
      }
    };
    bindAllyClick('ally-red-slot', 'red');
    bindAllyClick('ally-blue-slot', 'blue');
    bindAllyClick('ally-yellow-slot', 'yellow');
    bindAllyClick('ally-green-slot', 'green');
    bindAllyClick('ally-cursor-slot', 'cursor');
    bindAllyClick('ally-chosen-slot', 'chosen');
    bindAllyClick('ally-purple-slot', 'purple');

    this.megaUI = mountMegaFeaturesUI(this.mega, {
      getPlayer: () => this.player,
      onCharacterChanged: () => {
        if (this.player) this.mega.applyCharacterToPlayer(this.player);
        this.rebuildPlayerRig3D();
      },
      onStartBossRush: () => {
        audio.init();
        this.mega.stopP2Mode();
        this.mega.beginBossRush((st, opts) => this.jumpToStage(st, opts), waves, () => this.player, this.groundY, this.camera2D);
      },
      onStartEndless: () => {
        audio.init();
        this.mega.stopP2Mode();
        this.mega.beginEndlessHorde((st, opts) => this.jumpToStage(st, opts), waves, () => this.player, this.groundY, this.camera2D);
      },
      two: () => this.twoUI,
      onLaunchSecretBoss: (bossType) => {
        audio.init();
        this.launchSecretBoss(bossType);
      },
      onCycleWeapon: () => {
        if (this.state === 'PLAYING') {
          const nextW = this.mega.cycleWeapon(this.player, this.creativeMode);
          if (this.creativeMode && nextW) this.creativeWeaponOverride = nextW;
        }
      },
      onPickPerk: (perkId) => {
        this.mega.applyPerk(perkId, this.player, allies);
      }
    });
    this.mega.onSecondJoins = (p2) => this.decoratePlayer3D(p2); // before a duel gives both their own rules for blows
    this.twoUI = installTwoPlayers({
      mega: this.mega, characters: PLAYABLE_CHARACTERS, edition: '3d',
      stages: () => [...(document.getElementById('title-stage-select')?.options || [])].filter((o) => Number(o.value) <= 34).map((o) => [o.value, o.textContent]),
      stageNow: () => Number(document.getElementById('title-stage-select')?.value),
      pick: (id) => document.querySelector(`.char-pick-btn[data-char-id="${id}"]`)?.click(),
      start: (mode, stage) => this.startTwo(mode, stage)
    });
    shareInput(input, this.mega, () => this.state === 'PLAYING');
    const again = (id) => () => (this.mega.p2.active ? this.startTwo('coop') : document.getElementById(id)?.click()); // with whoever was there
    installDeviceHabits({ game: this, audio, voices: Object.values(PACKS).map((name) => new URL(`../voice/${name}`, import.meta.url).href) });
    installModeEnds({
      game: this, mega: this.mega, save, charOf: getCharacterDef, camera: () => this.camera2D,
      jump: (st, opts) => this.jumpToStage(st, opts),
      again: { rush: again('btn-boss-rush'), endless: again('btn-endless-mode'), versus: () => this.startTwo('versus') }
    });
    installDaily({
      game: this, mega: this.mega, save, allies,
      start: (stage) => { audio.init(); this.startGame({ stage, creative: false, suppressModeReset: true }); this.route?.enterSideMode(); },
      go: (stage) => this.jumpToStage(stage, { suppressModeReset: true })
    });
    this.route = new CampaignRoute(this, this.mega, save, this.musicDirector, (stage, resume) => {
      audio.init();
      this.startGame(resume ? { fromCheckpoint: true } : { stage, fromMap: true });
    });
    this.stageManager.route = this.route;
  }

  toggleCreativeMode(forceState) {
    this.creativeMode = typeof forceState === 'boolean' ? forceState : !this.creativeMode;
    if (this.creativeMode) {
      this.route?.enterSideMode();
      this.creativeGodMode = true;
      combat.ink = Math.max(combat.ink, 99999);
      this.player.hp = this.player.maxHp;
      this.player.superMeter = this.player.maxSuper;
      particles.addTextBanner(this.player.x, this.player.y - 95, 'CREATIVE SANDBOX MODE ON', '#34d399');
    } else {
      this.creativeFlyMode = false;
      this.creativeFreezeAI = false;
      this.creativeWeaponOverride = null;
      this.player.weaponType = 'pencil';
      this.player.temporaryWeaponTimer = 0;
      particles.addTextBanner(this.player.x, this.player.y - 95, 'SURVIVAL CAMPAIGN MODE', '#ffaa00');
    }
    this.syncCreativeUI();
  }

  // Quietly leaves Creative (no banner), for menu returns and new runs.
  clearCreativeMode() {
    if (!this.creativeMode) return;
    this.creativeMode = false;
    this.creativeFlyMode = false;
    this.creativeFreezeAI = false;
    this.creativeWeaponOverride = null;
    if (this.player) {
      this.player.isGodMode = false;
      this.player.temporaryWeaponTimer = 0;
    }
    this.syncCreativeUI();
  }

  syncCreativeUI() {
    const dock = document.getElementById('creative-dock');
    if (dock) dock.classList.toggle('active', this.creativeMode);

    const hudBtn = document.getElementById('btn-creative-toggle');
    if (hudBtn) {
      hudBtn.classList.toggle('active', this.creativeMode);
      const label = hudBtn.querySelector('.hud-btn-label');
      if (label) label.textContent = `Creative: ${this.creativeMode ? 'ON' : 'OFF'} (C)`;
    }

    const pauseBtn = document.getElementById('btn-pause-creative');
    if (pauseBtn) {
      pauseBtn.textContent = `Creative Mode: ${this.creativeMode ? 'ON' : 'OFF'}`;
      pauseBtn.setAttribute('aria-pressed', String(this.creativeMode));
    }

    const godBtn = document.getElementById('creative-god-btn');
    if (godBtn) {
      godBtn.classList.toggle('active', this.creativeGodMode);
      godBtn.textContent = `God: ${this.creativeGodMode ? 'ON' : 'OFF'}`;
    }

    const flyBtn = document.getElementById('creative-fly-btn');
    if (flyBtn) {
      flyBtn.classList.toggle('active', this.creativeFlyMode);
      flyBtn.textContent = `Fly: ${this.creativeFlyMode ? 'ON' : 'OFF'}`;
    }

    const freezeBtn = document.getElementById('creative-freeze-ai-btn');
    if (freezeBtn) {
      freezeBtn.classList.toggle('active', this.creativeFreezeAI);
      freezeBtn.textContent = this.creativeFreezeAI ? 'AI: FROZEN' : 'AI: RUN';
    }
  }

  toggleCreativeFly(forceState) {
    if (!this.creativeMode) return;
    this.creativeFlyMode = typeof forceState === 'boolean' ? forceState : !this.creativeFlyMode;
    this.syncCreativeUI();
    particles.addTextBanner(
      this.player.x,
      this.player.y - 85,
      this.creativeFlyMode ? '3D FLIGHT ENABLED' : 'FLIGHT DISABLED',
      '#38bdf8'
    );
    speech.onCreativeAction?.('flight', { enabled: this.creativeFlyMode, anchor: this.player });
  }

  toggleCreativeGod(forceState) {
    if (!this.creativeMode) return;
    this.creativeGodMode = typeof forceState === 'boolean' ? forceState : !this.creativeGodMode;
    this.syncCreativeUI();
    particles.addTextBanner(
      this.player.x,
      this.player.y - 85,
      this.creativeGodMode ? 'GOD MODE: ON' : 'GOD MODE: OFF',
      this.creativeGodMode ? '#f59e0b' : '#94a3b8'
    );
    speech.onCreativeAction?.('god_mode', { enabled: this.creativeGodMode, anchor: this.player });
  }

  getBlockBurstColor3D(texKey) {
    return PLACE_PALETTES[texKey]?.accent || '#38bdf8';
  }

  recycleCreativeBlockMesh(cb) {
    if (!cb?.mesh) return;
    cb.mesh.visible = false;
    cb.mesh.scale.set(1, 1, 1);
    if (cb.texKey !== 'lava' && cb.texKey !== 'star_quilt' && cb.texKey !== 'clock_heart' && cb.texKey !== 'siftite_ore') {
      cb.mesh.material?.emissive?.setHex?.(0x000000);
      if (cb.mesh.material) cb.mesh.material.emissiveIntensity = 0;
    }
    if (this.creativeBlockPool.length < 64) {
      this.creativeBlockPool.push(cb.mesh);
    } else {
      this.dynamicGroup.remove(cb.mesh);
      disposeHierarchy(cb.mesh, true);
    }
    cb.mesh = null;
  }

  detachEntitiesStandingOn3D(targetPlatform) {
    if (!targetPlatform) return;
    if (this.player?.standingPlatform === targetPlatform) {
      this.player.standingPlatform = null;
      this.player.isGrounded = false;
    }
    for (const z of waves.zombies || []) {
      if (z && z.standingPlatform === targetPlatform) {
        z.standingPlatform = null;
        z.isGrounded = false;
      }
    }
  }

  placeCreativeBlock(explicitTexKey = null, options = null) {
    if (this.state !== 'PLAYING' && !options?.allowWhenIdle) return null;
    if (this.creativeBlocks.length >= 64) {
      const oldest = this.creativeBlocks.shift();
      this.detachEntitiesStandingOn3D(oldest);
      this.recycleCreativeBlockMesh(oldest);
    }

    const blockSelect = this.getHudElement('creative-block-select');
    const texKey = explicitTexKey || blockSelect?.value || 'button_box';
    const isLava = texKey === 'lava';
    const isQuilt = texKey === 'star_quilt';
    const isClockHeart = texKey === 'clock_heart';
    const isSiftite = texKey === 'siftite_ore';
    const blockW = 68;
    const blockH = 68;
    const bx = Number.isFinite(options?.x)
      ? Math.max(-952, Math.min(952, options.x))
      : Math.max(-920, Math.min(920, this.player.x + this.player.facing * 76));
    const bz = Number.isFinite(options?.z) ? options.z : (this.player.z || 0);

    // Stack on top if another creative block is already placed at this X/Z spot
    let by = Number.isFinite(options?.y) ? options.y : this.player.y;
    if (!Number.isFinite(options?.y)) {
      for (const cb of this.creativeBlocks) {
        if (!cb || cb.broken) continue;
        if (Math.abs(cb.x - bx) < 48 && Math.abs(cb.z - bz) < 48) {
          by = Math.min(by, cb.y - cb.height);
        }
      }
    }

    let mat = this.creativeMaterialCache.get(texKey);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        map: getVoxelTexture(texKey),
        roughness: isLava ? 0.25 : (isQuilt ? 0.65 : (isClockHeart ? 0.72 : 0.4)),
        metalness: texKey === 'gold_bars' ? 0.55 : 0.15,
        emissive: isLava
          ? new THREE.Color(0xff4400)
          : (isQuilt
            ? new THREE.Color(0x06b6d4)
            : (isClockHeart
              ? new THREE.Color(0xf97316)
              : (isSiftite ? new THREE.Color(0x14b8a6) : new THREE.Color(0x000000)))),
        emissiveIntensity: isLava ? 0.8 : (isQuilt ? 0.35 : (isClockHeart ? 0.55 : (isSiftite ? 0.32 : 0)))
      });
      mat.isShared = true;
      this.creativeMaterialCache.set(texKey, mat);
    }
    if (isLava) {
      mat.emissive?.setHex?.(0xff4400);
      mat.emissiveIntensity = 0.8;
    } else if (isQuilt) {
      mat.emissive?.setHex?.(0x06b6d4);
      mat.emissiveIntensity = 0.35;
    } else if (isClockHeart) {
      mat.emissive?.setHex?.(0xf97316);
      mat.emissiveIntensity = 0.55;
    } else if (isSiftite) {
      mat.emissive?.setHex?.(0x14b8a6);
      mat.emissiveIntensity = 0.32;
    }

    let mesh;
    if (this.creativeBlockPool.length > 0) {
      mesh = this.creativeBlockPool.pop();
      mesh.material = mat;
      mesh.scale.setScalar(1);
    } else {
      mesh = new THREE.Mesh(CREATIVE_BLOCK_GEO, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    if (!mesh.parent) this.dynamicGroup.add(mesh);
    mesh.visible = true;
    mesh.position.set(to3DX(bx), to3DY(by - blockH / 2), to3DZ(bz));

    const fuseTimer = bursts(texKey)
      ? (options?.armedOnHit ? null : 2.2)
      : (opens(texKey) ? (options?.armedOnHit ? null : 1.1) : null);

    const blockRecord = {
      x: bx,
      y: by,
      z: bz,
      z3d: bz,
      width: blockW,
      height: blockH,
      depth3d: 68,
      texKey,
      isLava,
      damage: isLava ? 20 : 0,
      mesh,
      broken: false,
      fuseTimer
    };
    this.creativeBlocks.push(blockRecord);

    if (!options?.silent) {
      const burstColor = this.getBlockBurstColor3D(texKey);
      this.spawnVoxelBurst(bx, by - blockH / 2, bz, burstColor, isLava ? 8 : 6);
      if (bursts(texKey)) {
        speech.onCreativeAction?.('firework_place', { anchor: blockRecord });
      } else if (opens(texKey)) {
        speech.onCreativeAction?.('present', { anchor: blockRecord });
      } else if (isLava) {
        particles.addTextBanner(bx, by - 80, 'LAVA HAZARD PLACED', '#ff5500');
        speech.onCreativeAction?.('lava_block', { anchor: blockRecord });
      }
    }
    return blockRecord;
  }

  spawnStageVoxelProps3D() {
    if (this.stageManager?.gaps?.length) {
      this.groundHoles.push(...this.stageManager.gaps);
      this.arena3D?.setGroundHoles?.(this.groundHoles);
    }
    const theme = this.stageManager?.theme;
    const specs = theme === 'pencil_village'
      ? VILLAGE_BLOCKS
      : (theme === 'desert_pyramid'
        ? DESERT_PYRAMID_TRAP_BLOCKS
        : (theme === 'spillover'
          ? SPILLOVER_BLOCKS
          : (theme === 'the_sift' ? THE_SIFT_SANCTUM_BLOCKS : null)));
    if (!specs) return;
    for (let i = 0; i < specs.length; i++) {
      const spec = specs[i];
      this.placeCreativeBlock(spec.texKey, {
        x: spec.x,
        y: this.groundY + (spec.y || 0),
        z: spec.z || 0,
        armedOnHit: Boolean(spec.armedOnHit),
        silent: true,
        allowWhenIdle: true
      });
    }
  }

  clearGroundHoles3D() {
    if (!this.groundHoles) this.groundHoles = [];
    const hadHoles = this.groundHoles.length > 0;
    this.groundHoles.length = 0;
    if (this.player) this.player._fallingHole3D = null;
    if (hadHoles) {
      this.arena3D?.setGroundHoles?.([]);
    }
  }

  getContainingGroundHole3D(x, z = 0, margin = 12) {
    if (this.stageManager?.isTrophyRoom || !this.groundHoles || this.groundHoles.length === 0) {
      return null;
    }
    return findContainingGroundHole(x, z, this.groundHoles, margin, false);
  }

  isPointInGroundHole3D(x, z = 0, margin = 12) {
    return this.getContainingGroundHole3D(x, z, margin) !== null;
  }

  carveGroundCrater3D(cx, cy, cz = 0, options = {}) {
    if (this.stageManager?.isTrophyRoom) return null;
    if (cy < this.groundY - GROUND_CRATER_MAX_Y_DIST || cy > this.groundY + 120) return null;
    if (!this.groundHoles) this.groundHoles = [];

    const crater = computeSafeGroundCraterBounds(cx, cz, {
      entranceX: this.stageManager?.entranceDoor?.x ?? -900,
      exitX: this.stageManager?.exitDoor?.x ?? 900,
      ...options
    });
    if (!crater) return null;

    const merged = mergeOrAppendGroundCrater(this.groundHoles, crater, false);
    this.arena3D?.setGroundHoles?.(this.groundHoles);

    if (this.player && !this.player.standingPlatform && this.isPointInGroundHole3D(this.player.x, this.player.z || 0)) {
      this.player.isGrounded = false;
    }
    for (let i = 0; i < waves.zombies.length; i++) {
      const e = waves.zombies[i];
      if (e && !e.isDead && !e.standingPlatform && !e.isFlying && e.type !== 'foldwing') {
        if (this.isPointInGroundHole3D(e.x, e.z || 0)) {
          e.isGrounded = false;
        }
      }
    }

    this.spawnVoxelBurst(merged.cx, this.groundY - 8, merged.cz, '#78716c', 12);
    return merged;
  }

  clearCreativeBlocks() {
    for (const cb of this.creativeBlocks) {
      this.detachEntitiesStandingOn3D(cb);
      this.recycleCreativeBlockMesh(cb);
    }
    this.creativeBlocks.length = 0;
    this.clearGroundHoles3D();
    particles.addTextBanner(this.player.x, this.player.y - 80, 'BLOCKS CLEARED', '#94a3b8');
  }

  openPresent3D(cb) {
    if (!cb || cb.broken) return;
    cb.broken = true;
    this.detachEntitiesStandingOn3D(cb);
    this.recycleCreativeBlockMesh(cb);
    combat.ink += 250;
    this.player.heal?.(60);
    this.spawnVoxelBurst(cb.x, cb.y - 34, cb.z || 0, '#facc15', 16);
    particles.addShockwave(cb.x, cb.y - 30, 180, '#facc15', 8);
    particles.addTextBanner(cb.x, cb.y - 75, '★ LUCKY PRIZE! +250 INK ★', '#facc15');
    speech.onCreativeAction?.('present_open', { anchor: cb, x: cb.x, y: cb.y - 34, z: cb.z || 0 });
  }

  blastBlocksInRadius3D(cx, cy, cz = 0, radius = 245, sourceBlock = null) {
    let destroyedCount = 0;

    // 1. Shatter nearby Creative / World 3D Voxel Blocks (+ chain-light fireworks & crack presents!)
    for (let i = 0; i < this.creativeBlocks.length; i++) {
      const other = this.creativeBlocks[i];
      if (!other || other.broken || other === sourceBlock) continue;
      const otherCenterY = other.y - (other.height || 68) * 0.5;
      const dist = Math.hypot(other.x - cx, otherCenterY - cy, (other.z || 0) - cz);
      if (dist > radius) continue;

      if (bursts(other.texKey)) {
        other.isIgnited = true;
        other.fuseTimer = Math.min(other.fuseTimer ?? 99, 0.16);
      } else if (opens(other.texKey)) {
        this.openPresent3D(other);
        destroyedCount++;
      } else {
        other.broken = true;
        this.detachEntitiesStandingOn3D(other);
        this.recycleCreativeBlockMesh(other);
        this.spawnVoxelBurst(other.x, otherCenterY, other.z || 0, this.getBlockBurstColor3D(other.texKey), 10);
        destroyedCount++;
      }
    }

    for (let i = this.creativeBlocks.length - 1; i >= 0; i--) {
      const b = this.creativeBlocks[i];
      if (b && b.broken && b !== sourceBlock) {
        this.creativeBlocks.splice(i, 1);
      }
    }

    // 2. Also shatter nearby [E] SketchBlocks and dispose their 3D meshes cleanly!
    const sketchBlocks = projectiles.sketchBlocks || [];
    for (let i = sketchBlocks.length - 1; i >= 0; i--) {
      const sb = sketchBlocks[i];
      if (!sb) continue;
      const sbCenterY = sb.y - (sb.height || 65) * 0.5;
      const sbZ = sb.z || 0;
      if (Math.hypot(sb.x - cx, sbCenterY - cy, sbZ - cz) <= radius) {
        this.detachEntitiesStandingOn3D(sb);
        const sbMesh = this.sketchBlockMeshes.get(sb);
        if (sbMesh) {
          this.dynamicGroup.remove(sbMesh);
          disposeHierarchy(sbMesh, true);
          this.sketchBlockMeshes.delete(sb);
        }
        this.spawnVoxelBurst(sb.x, sbCenterY, sbZ, this.getBlockBurstColor3D(sb.texKey || 'ink_stone'), 10);
        sketchBlocks.splice(i, 1);
        destroyedCount++;
      }
    }

    return destroyedCount;
  }

  burstCreativeBlock(cb) {
    if (!cb || cb.broken) return;
    cb.broken = true;
    this.detachEntitiesStandingOn3D(cb);
    this.recycleCreativeBlockMesh(cb);

    const centerY = cb.y - (cb.height || 68) * 0.5;
    const cz = cb.z || 0;

    audio.playFinisherImpact?.();
    this.camera2D?.addShake?.(0.68);
    particles.emitBossExplosion({
      x: cb.x,
      y: centerY,
      bodyY: cb.y,
      groundY: this.groundY,
      color: '#ef4444',
      accent: '#facc15',
      radius: 220,
      stickFigure: false,
      seed: Math.abs(Math.round(cb.x + cz)) + 101
    });
    this.spawnVoxelBurst(cb.x, centerY, cz, '#ef4444', 22);

    // Blow up the blocks around it and light the firework boxes next to it
    this.blastBlocksInRadius3D(cb.x, centerY, cz, 245, cb);

    // Carve a genuine 3D voxel crater through the arena floor if it went off near groundY
    this.carveGroundCrater3D(cb.x, centerY, cz);

    for (const enemy of waves.zombies) {
      if (!enemy || enemy.isDead) continue;
      const dist = Math.hypot(enemy.x - cb.x, (enemy.z || 0) - cz);
      if (dist <= 280) {
        const dir = enemy.x >= cb.x ? 1 : -1;
        withArena('firework', () => enemy.takeDamage?.(280, dir, 520, true));
      }
    }

    const player = this.player;
    if (player && !player.isDead && !player.isGodMode && !(this.creativeMode && this.creativeGodMode)) {
      const pDist = Math.hypot(player.x - cb.x, (player.y - 30) - centerY, (player.z || 0) - cz);
      if (pDist <= 195) {
        const dir = player.x >= cb.x ? 1 : -1;
        player._pendingDamageCause = 'The Second Coming was blown up by a firework box';
        this.lastDamageCause = 'The Second Coming was blown up by a firework box';
        player.takeDamage(42, dir, 560);
      }
    }

    speech.onCreativeAction?.('firework_detonate', { anchor: cb, x: cb.x, y: centerY, z: cz });
  }

  triggerCreativeBlockStrike3D(hitX, hitY, hitZ = 0, radius = 98) {
    for (let i = this.creativeBlocks.length - 1; i >= 0; i--) {
      const b = this.creativeBlocks[i];
      if (!b || b.broken) continue;
      const centerY = b.y - (b.height || 68) * 0.5;
      if (Math.hypot(b.x - hitX, centerY - hitY, ((b.z || 0) - hitZ) * 0.65) <= radius) {
        if (bursts(b.texKey)) {
          b.isIgnited = true;
          b.fuseTimer = Math.min(b.fuseTimer ?? 99, 0.65);
          particles.addDamageText?.(b.x, b.y - (b.height || 68) - 12, 'FUSE LIT!', false, '#f87171');
        } else if (opens(b.texKey)) {
          this.openPresent3D(b);
          this.creativeBlocks.splice(i, 1);
        } else if (b.texKey === 'clock_heart') {
          particles.addShockwave?.(b.x, centerY, 155, '#f97316', 9);
          this.spawnVoxelBurst(b.x, centerY, b.z || 0, '#f97316', 10);
          for (const z of waves.zombies || []) {
            if (z && !z.isDead && Math.hypot(z.x - b.x, (z.z || 0) - (b.z || 0)) <= 185) {
              z.takeDamage?.(85, z.x >= b.x ? 1 : -1, 460, true);
            }
          }
        }
      }
    }
  }

  updateCreativeBlocks(dt) {
    const lavaMat = this.creativeMaterialCache.get('lava');
    if (lavaMat) {
      lavaMat.emissiveIntensity = 0.75 + 0.25 * Math.sin((this.stageManager?.stageTime || 0) * 3.5);
    }
    const heartMat = this.creativeMaterialCache.get('clock_heart');
    if (heartMat) {
      heartMat.emissiveIntensity = 0.5 + 0.25 * Math.sin((this.stageManager?.stageTime || 0) * 4.2);
    }

    const stageLavaHazards = this.stageManager?.lavaHazards || [];
    const p = this.player;

    for (let i = this.creativeBlocks.length - 1; i >= 0; i--) {
      const cb = this.creativeBlocks[i];
      if (!cb || cb.broken) {
        this.creativeBlocks.splice(i, 1);
        continue;
      }

      // Pairwise 2: Lava proximity or player heavy-attack strike ignites / accelerates fireworks
      if (bursts(cb.texKey) && (cb.fuseTimer === null || cb.fuseTimer === undefined || cb.fuseTimer > 0.5)) {
        let nearLava = false;
        for (let j = 0; j < this.creativeBlocks.length; j++) {
          const other = this.creativeBlocks[j];
          if (other && !other.broken && (other.texKey === 'lava' || other.isLava) &&
              Math.hypot(other.x - cb.x, (other.z || 0) - (cb.z || 0)) < 96) {
            nearLava = true;
            break;
          }
        }
        if (!nearLava) {
          for (let h = 0; h < stageLavaHazards.length; h++) {
            const sh = stageLavaHazards[h];
            if (sh && Math.abs(cb.x - sh.x) <= (sh.width || 160) * 0.5 + 48 && Math.abs((cb.z || 0) - (sh.z || 0)) <= 120) {
              nearLava = true;
              break;
            }
          }
        }
        if (nearLava) {
          cb.isIgnited = true;
          cb.fuseTimer = 0.5;
        } else if ((cb.fuseTimer === null || cb.fuseTimer === undefined) && p && !p.isDead && p.attackTimer > 0) {
          const hitX = p.x + (p.facing || 1) * 58;
          const hitY = p.y - 30;
          const centerY = cb.y - (cb.height || 68) * 0.5;
          if (Math.hypot(cb.x - hitX, centerY - hitY, ((cb.z || 0) - (p.z || 0)) * 0.65) <= 96) {
            cb.isIgnited = true;
            cb.fuseTimer = 0.65;
            particles.addDamageText?.(cb.x, cb.y - (cb.height || 68) - 12, 'FUSE LIT!', false, '#f87171');
          }
        }
      }

      if (cb.fuseTimer === null || cb.fuseTimer === undefined) continue;
      cb.fuseTimer -= dt;

      if (bursts(cb.texKey) && cb.mesh) {
        const flash = Math.sin(cb.fuseTimer * 24) > 0;
        cb.mesh.scale.setScalar(1 + Math.max(0, (2.2 - cb.fuseTimer) * 0.08));
        cb.mesh.material.emissive?.setHex(flash ? 0xff2222 : 0x000000);
        cb.mesh.material.emissiveIntensity = flash ? 0.75 : 0;
      }

      if (cb.fuseTimer <= 0) {
        if (bursts(cb.texKey)) {
          this.burstCreativeBlock(cb);
          const idx = this.creativeBlocks.indexOf(cb);
          if (idx >= 0) this.creativeBlocks.splice(idx, 1);
        } else if (opens(cb.texKey)) {
          this.openPresent3D(cb);
          const idx = this.creativeBlocks.indexOf(cb);
          if (idx >= 0) this.creativeBlocks.splice(idx, 1);
        }
      }
    }
  }

  equipCreativeWeapon(w) {
    if (!w) return;
    this.creativeWeaponOverride = w;
    if (w === 'staff' || w === 'eraser' || w === 'pencil') {
      this.player.weaponType = w;
    } else {
      this.player.weaponType = 'staff';
    }
    this.player.temporaryWeaponTimer = w === 'pencil' ? 0 : 999999;
    particles.addTextBanner(this.player.x, this.player.y - 80, `EQUIPPED: ${w.toUpperCase()}`, '#ffea00');
    speech.onCreativeAction?.('weapon_switch', { weapon: w, anchor: this.player });
  }

  spawnCreativeEntity(explicitType) {
    if (this.state !== 'PLAYING') return null;
    const rawType = explicitType || this.getHudElement('creative-spawn-select')?.value || 'old_tock';
    const type = rawType === 'basic'
      ? 'walker'
      : (rawType === 'necromancer' ? 'stalker' : resolveBossType(rawType));

    waves.isWaveActive = true;
    waves.isWaveClearing = false;

    while (waves.zombies.length >= 28) {
      const idx = waves.zombies.findIndex((z) => z && !z.isBoss);
      waves.zombies.splice(idx >= 0 ? idx : 0, 1);
    }

    const px = Number.isFinite(this.player?.x) ? this.player.x : 0;
    const pz = Number.isFinite(this.player?.z) ? this.player.z : 0;
    const computeSpawnX = (baseDist, extraOffset = 0) => {
      let dir = (this.player?.facing || 1) >= 0 ? 1 : -1;
      if (px + dir * (baseDist + extraOffset) > 870) dir = -1;
      else if (px + dir * (baseDist + extraOffset) < -870) dir = 1;
      return Math.max(-870, Math.min(870, px + dir * (baseDist + extraOffset)));
    };

    const origGetSafeSpawnX = waves.getSafeSpawnX.bind(waves);

    if (type === 'mercenary_squad') {
      const mercs = ['mercenary_agent', 'mercenary_ballista', 'mercenary_primal', 'mercenary_hazard'];
      const beforeLen = waves.zombies.length;
      for (let i = 0; i < mercs.length; i++) {
        const targetX = computeSpawnX(155, i * 68);
        try {
          waves.getSafeSpawnX = () => targetX;
          waves._creativeSpawnX = targetX;
          waves.spawnZombie(mercs[i], this.player, this.groundY, this.camera2D);
        } finally {
          waves.getSafeSpawnX = origGetSafeSpawnX;
          waves._creativeSpawnX = undefined;
        }
        const merc = waves.zombies[waves.zombies.length - 1];
        if (merc) {
          merc.x = targetX;
          merc.z = Math.max(-260, Math.min(260, pz + (i - 1.5) * 42));
          merc.facing = targetX >= px ? -1 : 1;
          wrapEnemyUpdate3D(merc, this);
        }
      }
      particles.addDamageText?.(computeSpawnX(185, 0), this.groundY - 96, 'SPAWNED: MERCENARY SQUAD', false, '#facc15');
      speech.onCreativeAction?.('spawn_entity', { entity: 'mercenary_squad', anchor: this.player });
      return waves.zombies.slice(beforeLen);
    }

    const serial = (this._creativeSpawnSerial = ((this._creativeSpawnSerial || 0) + 1) % 4);
    const targetX = computeSpawnX(205, serial * 42);
    try {
      waves.getSafeSpawnX = () => targetX;
      waves._creativeSpawnX = targetX;
      waves.spawnZombie(type, this.player, this.groundY, this.camera2D);
    } finally {
      waves.getSafeSpawnX = origGetSafeSpawnX;
      waves._creativeSpawnX = undefined;
    }

    const spawned = waves.zombies[waves.zombies.length - 1] || null;
    if (spawned) {
      spawned.x = targetX;
      spawned.z = Math.max(-260, Math.min(260, pz + ((serial % 3) - 1) * 28));
      spawned.facing = targetX >= px ? -1 : 1;
      wrapEnemyUpdate3D(spawned, this);
      const label = (spawned.name || type.replaceAll('_', ' ')).toUpperCase();
      particles.addDamageText?.(
        spawned.x,
        spawned.y - (spawned.height || 64) - 18,
        `SPAWNED: ${label}`,
        false,
        '#facc15'
      );
    }
    speech.onCreativeAction?.('spawn_entity', { entity: type, anchor: this.player });
    return spawned;
  }

  summonAllCreativeAllies() {
    if (this.state !== 'PLAYING') return;
    if (allies.cooldowns) {
      for (let i = 0; i < ALLY_TYPES.length; i++) {
        const k = ALLY_TYPES[i];
        allies.cooldowns[k] = 0;
        if (allies.recoveryStates) allies.recoveryStates[k] = false;
      }
    }
    allies.unlockKingAlly?.(this.player.x - this.player.facing * 70, this.groundY, this.player.facing);
    const types = ['red', 'blue', 'yellow', 'green', 'cursor', 'chosen', 'purple'];
    types.forEach((t, idx) => {
      allies.cooldowns[t] = 0;
      allies.summonAlly(t, this.player.x + (idx - 3) * 45, this.groundY, this.player.facing, waves.zombies);
    });
    particles.addTextBanner(this.player.x, this.player.y - 95, '★ ALL STICK ALLIES DEPLOYED! ★', '#ffea00');
    speech.onCreativeAction?.('summon_allies', { anchor: this.player });
    speech.triggerNamedBanter?.('team_allies_assemble');
  }

  deployCreativeAllies() {
    return this.summonAllCreativeAllies();
  }

  nukeCreativeEnemies() {
    if (this.state !== 'PLAYING') return;
    let count = 0;
    for (const enemy of [...waves.zombies]) {
      if (!enemy || enemy.isDead) continue;
      count++;
      this.spawnVoxelBurst(enemy.x, enemy.y - 40, enemy.z || 0, enemy.color || '#ff6b00', 14);
      enemy.takeDamage?.(99999, this.player.facing, 600, true);
    }
    this.camera2D?.addShake?.(1.0);
    particles.addTextBanner(this.player.x, this.player.y - 95, `NUKED ${count} ENEMIES!`, '#ff3344');
    speech.onCreativeAction?.('nuke_enemies', { anchor: this.player });
  }

  maxCreativeUpgrades() {
    combat.ink = Math.max(combat.ink, 99999);
    for (const upgrade of shop.upgrades || []) {
      while (upgrade.level < upgrade.maxLevel) {
        upgrade.level++;
        upgrade.apply(this.player);
      }
    }
    this.player.hp = this.player.maxHp;
    this.player.superMeter = this.player.maxSuper;
    particles.addTextBanner(this.player.x, this.player.y - 95, 'ALL STATS & UPGRADES MAXED!', '#38bdf8');
  }

  triggerCreativeWeaponEffect(hostileTargets) {
    const w = (this.creativeMode && this.creativeWeaponOverride) ? this.creativeWeaponOverride : this.player?.weaponType;
    if (!w || w === 'pencil' || w === 'staff' || w === 'eraser') return;

    const px = this.player.x + this.player.facing * 65;
    const py = this.player.y - 42;
    const pz = this.player.z || 0;

    if (w === 'pixel_bazooka') {
      // Ballista's 8-Bit Pixel Rocket Barrage
      for (const vy of [-55, 0, 55]) {
        projectiles.spawnViralDart?.(px, py, this.player.facing * 560, vy, 65, '#ef4444');
      }
      this.spawnVoxelBurst(px, py, pz, '#ef4444', 10);
    } else if (w === 'toolbar_staff' || w === 'hazard_sign' || w === 'vira_blades' || w === 'stone_spear') {
      const col = w === 'toolbar_staff' ? '#38bdf8' : (w === 'hazard_sign' ? '#facc15' : (w === 'vira_blades' ? '#ff0033' : '#fbbf24'));
      particles.addShockwave(px, py, 190, col, 8);
      this.spawnVoxelBurst(px, py, pz, col, 12);
      for (const t of hostileTargets) {
        if (!t || t.isDead) continue;
        const dist = Math.hypot(t.x - px, (t.z || 0) - pz);
        if (dist <= 220) {
          t.takeDamage?.(75, this.player.facing, 380, true);
          if (w === 'toolbar_staff') t.applyFreeze?.(2.5);
          if (w === 'hazard_sign') t.applyStun?.(2.0);
        }
      }
    }
  }

  clearDynamic3DMeshes() {
    this.fallenDoors = [];
    // 1. Recycle active voxel particles into pool (cap 140)
    for (let i = 0; i < this.voxelParticles.length; i++) {
      const p = this.voxelParticles[i];
      p.mesh.visible = false;
      if (this.voxelParticlePool.length < 140) {
        this.voxelParticlePool.push(p);
      }
    }
    this.voxelParticles.length = 0;

    // 2. Recycle active floor splats into pool (cap 36)
    for (let i = 0; i < this.floorSplats3D.length; i++) {
      const s = this.floorSplats3D[i];
      s.mesh.visible = false;
      if (this.floorSplatPool.length < 36) {
        this.floorSplatPool.push(s);
      }
    }
    this.floorSplats3D.length = 0;

    // 3. Recycle active telegraph rings into pool (cap 12) & auxiliary telegraph/ghost pools
    for (const mesh of this.telegraphMeshes.values()) {
      mesh.visible = false;
      if (this.telegraphMeshPool.length < 12) {
        this.telegraphMeshPool.push(mesh);
      }
    }
    this.telegraphMeshes.clear();

    if (this._extraTelegraphMeshes) {
      const extraPool = this._extraTelegraphPool || (this._extraTelegraphPool = []);
      const extraListPool = this._extraListPool || (this._extraListPool = []);
      for (const list of this._extraTelegraphMeshes.values()) {
        for (let i = 0; i < list.length; i++) {
          const em = list[i];
          em.visible = false;
          if (extraPool.length < 24) extraPool.push(em);
        }
        list.length = 0;
        extraListPool.push(list);
      }
      this._extraTelegraphMeshes.clear();
    }

    if (this._arrivalBeacons) {
      const beaconPool = this._arrivalBeaconPool || (this._arrivalBeaconPool = []);
      for (const beacon of this._arrivalBeacons.values()) {
        beacon.visible = false;
        if (beaconPool.length < 8) beaconPool.push(beacon);
      }
      this._arrivalBeacons.clear();
    }

    if (this._afterimageGhosts) {
      const ghostPool = this._afterimageGhostPool || (this._afterimageGhostPool = []);
      for (const ghost of this._afterimageGhosts.values()) {
        ghost.visible = false;
        if (ghostPool.length < 8) ghostPool.push(ghost);
      }
      this._afterimageGhosts.clear();
    }

    if (this._teleportRings) {
      const tpPool = this._teleportRingPool || (this._teleportRingPool = []);
      for (const ring of this._teleportRings.values()) {
        ring.visible = false;
        if (tpPool.length < 8) tpPool.push(ring);
      }
      this._teleportRings.clear();
    }

    // 4. Recycle active creative blocks into pool (cap 64)
    for (let i = 0; i < this.creativeBlocks.length; i++) {
      const cb = this.creativeBlocks[i];
      if (cb.mesh) {
        cb.mesh.visible = false;
        cb.mesh.scale.set(1, 1, 1);
        if (cb.texKey !== 'lava' && cb.texKey !== 'star_quilt' && cb.texKey !== 'clock_heart') {
          cb.mesh.material?.emissive?.setHex?.(0x000000);
          if (cb.mesh.material) cb.mesh.material.emissiveIntensity = 0;
        }
        if (this.creativeBlockPool.length < 64) {
          this.creativeBlockPool.push(cb.mesh);
        } else {
          this.dynamicGroup.remove(cb.mesh);
          disposeHierarchy(cb.mesh, true);
        }
      }
    }
    this.creativeBlocks.length = 0;

    // 5. Dispose unpooled dynamic meshes & clear dynamicGroup
    disposeHierarchy(this.dynamicGroup, true);
    while (this.dynamicGroup.children.length > 0) {
      this.dynamicGroup.remove(this.dynamicGroup.children[0]);
    }

    this.enemyRigs.clear();
    this.dyingEnemyRigs.length = 0;
    this.allyRigs.clear();
    this.turretMeshes.clear();
    this.sketchBlockMeshes.clear();
    this.anvilMeshes.clear();
    this.projectileMeshes.clear();
    this.hazardMeshes.clear();
    this.inkMeshes.clear();
    this.stageToyMeshes3D?.clear();
    this.lootDropMeshes3D?.clear();
    this.chefShotMeshes3D?.clear();
    this.curedChefRigs3D?.clear();
    // Pooled shockwave rings and the slide-wipe wall lived in dynamicGroup: rebuild lazily.
    this.shockRings3D = null;
    this.slideWipeMesh3D = null;
    this.p2Rig3D = null;
    this.p2RigCharId = null;
    if (this.groundHoles) this.groundHoles.length = 0;
    if (this.player) this.player._fallingHole3D = null;
    this.currentLookTarget = null;
    this.lastHudValues = Object.create(null);
  }

  resetCombatSpeechState() {
    (this.fightTalk ||= new FightTalk()).reset();
  }

  startGame(options = {}) {
    this.route?.newRun(options);
    const checkpoint = options.fromCheckpoint ? save.data.checkpoint : null;
    const stage = checkpoint ? Math.max(1, Math.min(34, checkpoint.stage | 0)) :
      (Number.isInteger(options.stage) && options.stage >= 1 && options.stage <= 34 ? options.stage : 1);
    // A new run drops last run's perks/mutators and only stays in Creative
    // when explicitly asked (Creative start); Continue/Restart are normal runs.
    if (!options.suppressModeReset) this.mega?.resetRunState({ keepP2: true });
    if (options.creative !== true) this.clearCreativeMode();
    this.hideAllModals();
    this.state = 'PLAYING';
    this.lastDamageCause = '';
    this.lastDeathReason = '';
    audio.setBGMDucked?.(false);
    input.resetHeldInputs();
    projectiles.reset();
    allies.reset(true, false, stage > 11);
    particles.reset();
    speech.reset();
    this.resetCombatSpeechState();
    shop.reset();
    combat.resetRun(checkpoint ? checkpoint.ink ?? 50 : 50);
    this.clearDynamic3DMeshes();

    this.stageManager.loadStage(stage);
    this.arena3D.rebuildForStage();
    this.spawnStageVoxelProps3D();

    this.player = this.decoratePlayer3D(new Player(this.stageManager.entranceDoor.x + 30, this.groundY));
    this.player.z = 0;
    this.player.vz = 0;
    this.player.yaw = Math.PI / 2;
    this.player.isGrounded = true;
    this.lastSafeIslandPos = { x: this.player.x, y: this.groundY, z: 0 };

    if (checkpoint) {
      combat.score = checkpoint.score | 0;
      combat.totalKills = checkpoint.totalKills | 0;
      combat.maxCombo = checkpoint.maxCombo | 0;
      for (const savedUpgrade of checkpoint.upgrades || []) {
        const upgrade = shop.upgrades.find((entry) => entry.id === savedUpgrade.id);
        if (!upgrade) continue;
        const targetLevel = Math.max(0, Math.min(upgrade.maxLevel, savedUpgrade.level | 0));
        while (upgrade.level < targetLevel) {
          upgrade.level++;
          upgrade.apply(this.player);
        }
      }
      this.player.hp = this.player.maxHp;
    }

    this.player.beginDrawIn?.();
    this.resetMegaStageState(Boolean(options?.suppressModeReset));
    this.camera2D.snapTo(this.player);
    waves.startWave(stage);
    this.prepareWeaponPickup(stage);
    this.captureStageCheckpoint();
    this.showMissionStrip(stage, checkpoint ? 'CONTINUE' : '');

    this.syncStageSelectors(stage);
  }

  restartGame() {
    this.hideAllModals();
    this.startGame();
  }

  retryStage() {
    const stage = this.stageManager.currentStage;
    this.hideAllModals();
    this.state = 'PLAYING';
    this.lastDamageCause = '';
    this.lastDeathReason = '';
    audio.setBGMDucked?.(false);
    input.resetHeldInputs();
    projectiles.reset();
    allies.reset(false, false, stage > 11);
    particles.reset();
    speech.reset();
    this.resetCombatSpeechState();
    combat.clearArena();
    this.clearDynamic3DMeshes();

    if (this.stageCheckpoint && this.stageCheckpoint.stage === stage) {
      combat.ink = this.stageCheckpoint.ink ?? combat.ink;
      combat.score = this.stageCheckpoint.score ?? combat.score;
      combat.totalKills = this.stageCheckpoint.totalKills ?? combat.totalKills;
    }

    this.stageManager.loadStage(stage);
    this.arena3D.rebuildForStage();
    this.spawnStageVoxelProps3D();

    this.decoratePlayer3D(this.player);
    this.player.resetStageCombat?.(true);
    this.player.lastDamageCause = '';
    this.player.lastDeathReason = '';
    this.player._pendingDamageCause = null;
    this.player.hp = this.player.maxHp;
    this.player.x = this.stageManager.entranceDoor.x + 30;
    this.player.y = this.groundY;
    this.player.z = 0;
    this.player.vz = 0;
    this.lastSafeIslandPos = { x: this.player.x, y: this.groundY, z: 0 };
    this.player.isGrounded = true;
    this.player.weaponType = 'pencil';
    this.player.temporaryWeaponTimer = 0;
    this.resetMegaStageState(this.mega?.mode === 'boss_rush' || this.mega?.mode === 'endless' || this.mega?.mode === 'daily');
    this.player.beginDrawIn?.();

    this.camera2D.snapTo(this.player);
    this.prepareWeaponPickup(stage);
    this.captureStageCheckpoint();
    this.showMissionStrip(stage, 'RETRY');
    waves.startWave(stage);
  }

  advanceStage(nextStage) {
    this.hideAllModals();
    this.state = 'PLAYING';
    this.lastDamageCause = '';
    this.lastDeathReason = '';
    audio.setBGMDucked?.(false);
    this.stageManager.loadStage(nextStage);
    projectiles.reset();
    allies.reset(false, true, nextStage > 11);
    particles.reset();
    speech.reset();
    this.resetCombatSpeechState();
    combat.clearArena();
    this.clearDynamic3DMeshes();
    this.arena3D.rebuildForStage();
    this.spawnStageVoxelProps3D();

    this.decoratePlayer3D(this.player);
    this.player.lastDamageCause = '';
    this.player.lastDeathReason = '';
    this.player._pendingDamageCause = null;
    this.player.x = this.stageManager.entranceDoor.x + 30;
    this.player.y = this.groundY;
    this.player.z = 0;
    this.lastSafeIslandPos = { x: this.player.x, y: this.groundY, z: 0 };
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.pose = 'idle';
    this.player.attackTimer = 0;
    this.player.weaponTimer = 0;
    this.player.activeMove = null;
    this.player.bufferedMove = null;
    this.player.isRolling = false;
    this.player.rollTimer = 0;
    this.player.diveKick = false;
    this.player.isGrounded = true;
    this.player.airJuggleTarget = null;
    this.player.cancelHook?.(true);
    if (this.player.isAwakened) this.player.deactivateAwakening?.();
    this.player.temporaryWeaponTimer = 0;
    const prevWeapon = this.player.weaponType;
    this.player.weaponType = this.mega?.unlockedWeapons.has(prevWeapon) ? prevWeapon : 'pencil';
    this.player.stageDamageTaken = 0;

    const isBossCheckpoint = [5, 10, 11, 15, 16, 17, 19, 21, 22, 26, 33, 34].includes(nextStage);
    const baselineHeal = this.player.maxHp * 0.18;
    const bossSafetyHeal = Math.max(0, this.player.maxHp * 0.75 - this.player.hp);
    this.player.heal(isBossCheckpoint ? Math.max(baselineHeal, bossSafetyHeal) : baselineHeal);
    this.resetMegaStageState(false);
    this.player.beginDrawIn?.();

    this.camera2D.snapTo(this.player);
    waves.startWave(nextStage);
    this.prepareWeaponPickup(nextStage);
    this.captureStageCheckpoint();
    this.showMissionStrip(nextStage);

    this.syncStageSelectors(nextStage);
  }

  enterTrophyRoom() {
    if (this.stageManager.isTrophyRoom) return;
    this.trophyVisitOnly = false;
    this.hideAllModals();
    this.state = 'PLAYING';
    input.resetHeldInputs();
    waves.stopWave();
    projectiles.reset();
    allies.reset(false, false, true);
    particles.reset();
    speech.reset();
    this.resetCombatSpeechState();
    combat.clearArena();
    this.clearDynamic3DMeshes();

    this.stageManager.enterTrophyRoom();
    this.arena3D.rebuildForStage();

    this.player.resetStageCombat?.(true);
    this.player.x = this.stageManager.entranceDoor.x + 60;
    this.player.y = this.groundY;
    this.player.z = 0;
    this.lastSafeIslandPos = { x: this.player.x, y: this.groundY, z: 0 };
    this.player.vz = 0;
    this.player.isGrounded = true;
    this.player.weaponType = 'pencil';
    this.player.temporaryWeaponTimer = 0;
    this.resetMegaStageState(false);
    this.player.beginDrawIn?.();
    this.weaponPickup = null;

    save.recordRun(combat.score, combat.maxCombo, combat.totalKills);
    save.recordVictory();
    this.stageCheckpoint = null;
    this.syncContinueButton();
    audio.setIntensity(0.12);
    audio.setBGMDucked?.(false);
    this.showMissionStrip(34, 'EPILOGUE');
    particles.addTextBanner(this.player.x + 90, this.player.y - 90, '★ 3D TROPHY ROOM UNLOCKED! ★', '#ffd54a');
    this.syncStageSelectors(35);
  }

  // Picking Stage 35 from a menu is a visit, not a victory: it must not record
  // the run, unlock modes, or wipe the Continue checkpoint.
  visitTrophyRoom({ freshStart = false } = {}) {
    if (this.stageManager.isTrophyRoom && !freshStart) return;
    const prevCheckpoint = this.stageCheckpoint;
    preserveCampaignSave(save, () => {
      if (freshStart) this.startGame({ creative: this.creativeMode });
      this.enterTrophyRoom();
    });
    this.stageCheckpoint = prevCheckpoint;
    this.trophyVisitOnly = true;
    this.showMissionStrip?.(34);
    this.syncContinueButton();
  }

  completeGame() {
    if (this.trophyVisitOnly) {
      const prevCheckpoint = this.stageCheckpoint;
      preserveCampaignSave(save, () => this.recordCompletedGame());
      this.stageCheckpoint = prevCheckpoint;
      this.syncContinueButton();
      return;
    }
    this.recordCompletedGame();
  }

  recordCompletedGame() {
    this.state = 'VICTORY';
    audio.setIntensity(0);
    audio.setBGMDucked?.(true);
    projectiles.reset();
    allies.reset(false);
    this.player.cancelHook?.(true);
    save.recordRun(combat.score, combat.maxCombo, combat.totalKills);
    save.recordVictory();
    this.syncContinueButton();
    const score = document.getElementById('victory-score');
    const kills = document.getElementById('victory-kills');
    const combo = document.getElementById('victory-combo');
    if (score) score.innerText = combat.score;
    if (kills) kills.innerText = combat.totalKills;
    if (combo) combo.innerText = `${combat.maxCombo} HITS`;
    this.showModal('victory-modal');
    dressVictory();
  }

  captureStageCheckpoint() {
    if (this.stageManager.isTrophyRoom) return;
    this.stageCheckpoint = Object.freeze({
      stage: this.stageManager.currentStage,
      ink: combat.ink,
      score: combat.score,
      totalKills: combat.totalKills,
      maxCombo: combat.maxCombo,
      upgrades: Object.freeze(shop.upgrades.map((u) => Object.freeze({ id: u.id, level: u.level }))),
      player: Object.freeze({
        maxHp: this.player.maxHp,
        damageMultiplier: this.player.damageMultiplier,
        speed: this.player.speed,
        jumpForce: this.player.jumpForce,
        lifesteal: this.player.lifesteal,
        superGainRate: this.player.superGainRate
      })
    });
    if (!this.route?.protects(this.stageCheckpoint.stage)) save.setCheckpoint(this.stageCheckpoint);
    this.syncContinueButton();
  }

  prepareWeaponPickup(stage) {
    const type = (stage === 7 || stage === 25) ? 'staff' : ((stage === 12 || stage === 31) ? 'eraser' : null);
    this.weaponPickup = type ? {
      type,
      x: Math.max(-720, this.stageManager.entranceDoor.x + 250),
      y: this.groundY - 28,
      z: 0,
      collected: false
    } : null;

    // Rebuild 3D pickup mesh
    while (this.pickupGroup3D.children.length > 1) {
      this.pickupGroup3D.remove(this.pickupGroup3D.children[1]);
    }
    if (this.weaponPickup) {
      const weaponMesh = buildVoxelWeaponMesh(type);
      weaponMesh.scale.setScalar(0.95);
      weaponMesh.rotation.z = 0.6;
      this.pickupGroup3D.add(weaponMesh);
      this.pickupGroup3D.visible = true;
    } else {
      this.pickupGroup3D.visible = false;
    }
  }

  updateWeaponPickup() {
    const pickup = this.weaponPickup;
    if (!pickup || pickup.collected || this.player.isDead) {
      this.pickupGroup3D.visible = false;
      return;
    }
    this.pickupGroup3D.visible = true;
    const bob = Math.sin(this.stageManager.stageTime * 4.5) * 0.25;
    this.pickupGroup3D.position.set(to3DX(pickup.x), 1.1 + bob, to3DZ(pickup.z || 0));
    this.pickupGroup3D.rotation.y += 0.04;

    const dz = (this.player.z || 0) - (pickup.z || 0);
    if (Math.hypot(this.player.x - pickup.x, (this.player.y - 28) - pickup.y, dz * 0.5) <= 75) {
      pickup.collected = this.player.equipTemporaryWeapon?.(pickup.type, 18) !== false;
      this.pickupGroup3D.visible = false;
    }
  }

  showMissionStrip(stage, prefix = '') {
    showBriefing(this, stage, prefix, true);
  }

  updateMissionStrip(dt) {
    if (this.missionStripTimer <= 0) return;
    this.missionStripTimer = Math.max(0, this.missionStripTimer - dt);
    this.missionStripGrace = Math.max(0, (this.missionStripGrace ?? 0) - dt);
    if (this.missionStripTimer === 0) this.getHudElement('mission-strip')?.classList.remove('active');
  }

  showTitleScreen() {
    this.route?.stop();
    this.route?.newRun();
    // Returning to the menu ends the run: Creative, co-op/versus P2, perks and
    // Endless mutators must not carry into the next Start or Continue.
    this.clearCreativeMode();
    this.mega?.resetRunState();
    this.hideAllModals();
    this.state = 'TITLE';
    input.resetHeldInputs();
    audio.setIntensity(0);
    audio.setBGMDucked?.(true);
    this.showModal('title-screen');
  }

  pauseGame() {
    this.route?.pause(combat.stageMaxCombo);
    this.state = 'PAUSED';
    audio.setBGMDucked?.(true);
    this.showModal('pause-modal');
  }

  resumeGame() {
    this.hideModal('pause-modal');
    this.state = 'PLAYING';
    audio.setBGMDucked?.(false);
    window.focus();
  }

  openShop() {
    this.shopFromPause = this.state === 'PAUSED';
    if (this.shopFromPause) this.hideModal('pause-modal');
    this.state = 'SHOP';
    shop.renderShopUI(this.player);
    this.showModal('shop-modal');
  }

  closeShop(resume = false) {
    this.hideModal('shop-modal');
    if (this.shopFromPause && !resume) this.pauseGame();
    else this.resumeGame();
  }

  gameOver() {
    this.state = 'GAMEOVER';
    audio.setIntensity(0);
    audio.setBGMDucked?.(true);
    save.recordRun(combat.score, combat.maxCombo, combat.totalKills);
    const deathReason = this.lastDeathReason
      || this.player?.lastDeathReason
      || resolvePlayerDeathCause(this.player, this.lastDamageCause);
    this.updateDeathBannerDOM(deathReason);
    const elWave = document.getElementById('gameover-wave');
    const elScore = document.getElementById('gameover-score');
    const elKills = document.getElementById('gameover-kills');
    const elCombo = document.getElementById('gameover-combo');
    const elBest = document.getElementById('gameover-best');
    if (elWave) elWave.innerText = `STAGE ${this.stageManager.currentStage}`;
    if (elScore) elScore.innerText = combat.score;
    if (elKills) elKills.innerText = combat.totalKills;
    if (elCombo) elCombo.innerText = `${combat.maxCombo} HITS`;
    if (elBest) elBest.innerText = save.data.best.score;
    this.showModal('gameover-modal');
    if (this.mega?.mode === 'campaign' && !this.creativeMode) this.offerStory?.(this.stageManager.currentStage);
  }

  showModal(id) {
    document.getElementById(id)?.classList.add('active');
  }
  hideModal(id) {
    document.getElementById(id)?.classList.remove('active');
  }
  hideAllModals() {
    document.querySelectorAll('.modal-overlay').forEach((m) => m.classList.remove('active'));
  }

  collectHostileTargets() {
    const output = this.hostileTargets;
    output.length = 0;
    for (const enemy of waves.zombies) {
      if (enemy && !enemy.isDead) output.push(enemy);
    }
    projectiles.collectHostileTargets?.(output);
    return output;
  }

  gameLoop(timestamp) {
    const frameMs = timestamp - this.lastTime;
    const dt = Math.min(frameMs / 1000, 0.1) || 0.016;
    this.lastTime = timestamp;
    if (this.state === 'PLAYING' && this.quality) {
      this.quality.setPinnedLow(particles.reducedEffects === true);
      this.quality.sample(frameMs);
      this.debugOverlay?.frame(frameMs);
    }
    try {
      input.update();
      if (this.state === 'PLAYING') {
        const p2On = Boolean(this.mega?.p2OnKeys);
        // input.update() already merged gamepad buttons/sticks into these actions; keep those
        // sources while remapping the keyboard (W/S walk in depth here, Space jumps).
        const padUp = input.actions.up && !input.keys.ArrowUp;
        const padDown = input.actions.down && !input.keys.ArrowDown && !input.keys.KeyS;
        const padJump = input.actions.jump && !input.keys.ArrowUp;
        const padJumpPressed = input.actions.jumpPressed && !input.keysPressed.ArrowUp;
        const padWeapon = input.actions.weapon && !input.keys.KeyW;
        const padWeaponPressed = input.actions.weaponPressed && !input.keysPressed.KeyW;
        const upHeld = Boolean(this.keys3D.KeyW || (!p2On && this.keys3D.ArrowUp) || input.touch?.up || padUp);
        const downHeld = Boolean(this.keys3D.KeyS || (!p2On && this.keys3D.ArrowDown) || input.touch?.down || padDown);
        this.zInput = (downHeld ? 1 : 0) - (upHeld ? 1 : 0);

        // Spacebar or touch jump triggers vertical Jump; W/S/Up/Down move in 3D Z-axis
        input.actions.jump = Boolean(input.keys.Space || input.touch?.jump || padJump);
        input.actions.jumpPressed = Boolean(input.keysPressed.Space || input.touch?.jumpPressed || padJumpPressed);

        // Up/Down modifiers for Rising Dragon (W+Q / Up+Q) & Dive Kick / EX Javelin (S+K / Down+Q)
        input.actions.up = upHeld;
        input.actions.down = downHeld;

        // K, X, Right-Click, or touch weapon button triggers Giant Pencil Slash (so W walks in 3D Z!)
        input.actions.weapon = Boolean(input.keys.KeyK || input.keys.KeyX || input.mouse.rightDown || input.touch?.weapon || padWeapon);
        input.actions.weaponPressed = Boolean(input.keysPressed.KeyK || input.keysPressed.KeyX || input.mouse.rightPressed || input.touch?.weaponPressed || padWeaponPressed);
      }

      if (input.actions.shop) {
        if (this.state === 'PLAYING') this.openShop();
        else if (this.state === 'SHOP') this.closeShop();
      }
      if (input.actions.pause) {
        if (this.state === 'PLAYING') this.pauseGame();
        else if (this.state === 'PAUSED') this.resumeGame();
      }
      if (this.state === 'PLAYING') {
        this.update(dt);
      }
      // Menus, pause and the shop show a still scene: redraw it ~8 times a second, not 60+.
      if (this.state === 'PLAYING' || !(timestamp - (this.lastStaticRender || 0) < 120)) {
        this.render(dt);
        this.lastStaticRender = timestamp;
      }
    } catch (err) {
      console.error('3D GameLoop error:', err);
    } finally {
      input.endFrame();
    }
    requestAnimationFrame((t) => this.gameLoop(t));
  }

  /** Creative flight belongs to player 1. */
  get flying() { return this.creativeMode && this.creativeFlyMode && !this.player.isSecond; }

  /** Runs one of the hero steps for player 2: they see the other hero, their lane and their own safe ground. */
  asHero(hero, z, step) {
    const { player, zInput, lastSafeIslandPos } = this;
    this.player = hero;
    this.zInput = z;
    this.lastSafeIslandPos = hero.safeSpot || lastSafeIslandPos;
    try {
      return step();
    } finally {
      hero.safeSpot = this.lastSafeIslandPos;
      Object.assign(this, { player, zInput, lastSafeIslandPos });
    }
  }

  /** Everything one fighter does in a frame, from the floor under them to the fall into the void. */
  stepHero3D(simDt, controls, hostileTargets, allPlatforms) {
    this.mega?.team?.before(this.player, simDt);
    // Filter platforms by 3D Z-proximity (including custom Creative Voxel Blocks!) so the hero lands on 3D slabs
    const zAlignedPlatforms = filterPlatformsForEntity(this.player, allPlatforms, 0);

    // Feature 6: Dynamic Void Falling Physics
    // On open-edge stages (floating islands / Lava Core), determine whether the player is over
    // the island floor footprint. If stepping off into the void, supply effectiveGroundY = 99999
    // so 2D gravity naturally plunges the 3D rig below 0 into the void.
    const isOpenStage = isOpenEdgeTheme(this.stageManager?.theme);
    let isPlayerOverFloor = true;
    if (isOpenStage) {
      const isInsideX = Math.abs(this.player.x) <= ISLAND_FLOOR_BOUNDS.halfX;
      const isInsideZ = Math.abs(this.player.z || 0) <= ISLAND_FLOOR_BOUNDS.halfZ;
      isPlayerOverFloor = isInsideX && isInsideZ;
    }

    const activePlayerHole = !this.stageManager?.isTrophyRoom && !this.player.standingPlatform
      ? (this.getContainingGroundHole3D(this.player.x, this.player.z || 0, 12)
        || (this.player.y > this.groundY + 18 ? this.player._fallingHole3D : null))
      : null;
    if (activePlayerHole && !(this.flying)) {
      this.player._fallingHole3D = activePlayerHole;
      isPlayerOverFloor = false;
    } else if (this.player.y <= this.groundY + 18 || (this.flying)) {
      this.player._fallingHole3D = null;
    }

    // Track safe interior coordinates when grounded on solid floor (away from craters & island edges)
    if (
      isPlayerOverFloor &&
      this.player.isGrounded &&
      !this.player.isDead &&
      Math.abs(this.player.y - this.groundY) < 4 &&
      !this.player.standingPlatform &&
      !this.isPointInGroundHole3D(this.player.x, this.player.z || 0, -24)
    ) {
      const safeMarginX = 80;
      const safeMarginZ = 60;
      if (
        Math.abs(this.player.x) <= ISLAND_FLOOR_BOUNDS.halfX - safeMarginX &&
        Math.abs(this.player.z || 0) <= ISLAND_FLOOR_BOUNDS.halfZ - safeMarginZ
      ) {
        this.lastSafeIslandPos = { x: this.player.x, y: this.groundY, z: this.player.z || 0 };
      }
    }

    const effectiveGroundY = isPlayerOverFloor ? this.groundY : 99999;
    const prevPlayerX = this.player.x;
    const prevPlayerZ = this.player.z || 0;
    const prevPlayerY = this.player.y;
    const wasGrounded = this.player.isGrounded;
    const prevVy = this.player.vy;
    this.player.update(simDt, this.mega?.team?.controls(this.player, controls) || controls, effectiveGroundY, projectiles.sketchBlocks, hostileTargets, this.camera2D, zAlignedPlatforms);
    if (controls.actions.swapPressed && !this.player.isDead) this.mega?.cycleWeapon(this.player, false);
    if (controls.actions.ally7 && !this.player.isDead && !this.player.isRolling) {
      allies.summonAlly('purple', this.player.x, this.groundY, this.player.facing, hostileTargets);
    }
    this.mega?.checkPerfectDodge(this.player, hostileTargets, projectiles, this.stageManager, this.camera2D, prevPlayerX);
    this.mega?.updateCharacterPassives(this.player, simDt, controls, hostileTargets, this.camera2D, this.groundY);

    // Continuous Collision Detection (CCD) & Vertical Tunneling Prevention (F3)
    if (prevPlayerY <= this.groundY + 18) {
      sweepPlayerLanding(this.player, zAlignedPlatforms, prevPlayerY, simDt, wasGrounded, audio);
    }
    checkPlatformStepOff(this.player);
    applyLandingSquash(this.player, wasGrounded, prevVy);

    if (this.creativeMode && this.creativeGodMode && !this.player.isSecond) {
      this.player.hp = this.player.maxHp;
      this.player.isDead = false;
    }

    // Update Player 3D Z-axis movement & Creative 3D Flight
    this.updatePlayer3DMovement(simDt, hostileTargets, controls);
    if (this.player._fallingHole3D && this.player.y > this.groundY + 18 && !(this.flying)) {
      const fh = this.player._fallingHole3D;
      const minX = fh.minX + 14;
      const maxX = fh.maxX - 14;
      if (minX <= maxX) this.player.x = Math.max(minX, Math.min(maxX, this.player.x));
      const minZ = fh.minZ + 14;
      const maxZ = fh.maxZ - 14;
      if (minZ <= maxZ) this.player.z = Math.max(minZ, Math.min(maxZ, this.player.z || 0));
    }
    checkPlatformStepOff(this.player);
    updateFootwork(this.player, simDt, {
      dx: this.player.x - prevPlayerX, dz: (this.player.z || 0) - prevPlayerZ, zInput: this.zInput,
      wasGrounded, prevVy, theme: this.stageManager?.theme, audio,
      flying: this.flying, reduced: this.juice?.visualsReduced
    });

    // Features 7 & 8: Void Fall Damage, Death & Safe Respawn
    this.checkPlayerVoidFall();
  }

  getAllActivePlatforms() {
    const solidPlats = this.stageManager?.getAllSolidPlatforms() || [];
    if (!this.creativeBlocks || this.creativeBlocks.length === 0) return solidPlats;
    this._allPlatforms.length = 0;
    for (let i = 0; i < solidPlats.length; i++) this._allPlatforms.push(solidPlats[i]);
    for (let i = 0; i < this.creativeBlocks.length; i++) {
      const cb = this.creativeBlocks[i];
      if (cb && !cb.broken) this._allPlatforms.push(cb);
    }
    return this._allPlatforms;
  }

  update(dt) {
    this.decoratePlayer3D(this.player);
    // The frame steps both editions share live in frame_pipeline.js; this edition runs
    // its own player and enemy physics (depth lanes, voids) between beginFrame and updateWorld.
    const frame = this._frame || (this._frame = { game: this });
    frame.camera = this.camera2D;
    frame.comboCam = this.comboCam || null;
    frame.musicDirector = this.musicDirector;
    frame.juice = this.juice;
    frame.mega = this.mega || null;
    frame.stageManager = this.stageManager;
    frame.groundY = this.groundY;
    frame.player = this.player;
    const simDt = beginFrame(frame, dt);

    // Creative Mode God Mode: Infinite HP, Infinite Ink, Full Super, Zero Cooldowns
    if (this.creativeMode && this.creativeGodMode) {
      this.player.hp = this.player.maxHp;
      this.player.isDead = false;
      this.player.superMeter = this.player.maxSuper;
      this.player.rollCooldown = 0;
      this.player.blockCooldown = 0;
      this.player.hookCooldown = 0;
      this.player.grabCooldown = 0;
      combat.ink = Math.max(combat.ink, 99999);
      if (allies.cooldowns) {
        for (let i = 0; i < ALLY_TYPES.length; i++) {
          const k = ALLY_TYPES[i];
          allies.cooldowns[k] = 0;
          if (allies.recoveryStates) allies.recoveryStates[k] = false;
        }
      }
      if (this.creativeWeaponOverride && this.creativeWeaponOverride !== 'pencil') {
        this.player.temporaryWeaponTimer = 999999;
      }
    }

    const allPlatforms = this.getAllActivePlatforms();
    const crowd = this.collectHostileTargets();
    if (input.actions.weaponPressed) {
      this.triggerCreativeWeaponEffect(crowd);
    }
    if (this.creativeMode && (input.keys?.['KeyV'] || input.keysPressed?.['KeyV'])) {
      input.keys['KeyV'] = false;
      input.keysPressed['KeyV'] = false;
      if (!input.keys?.['KeyE'] && !input.keysPressed?.['KeyE'] && !input.touch?.block && !input.touch?.blockPressed) {
        input.actions.block = false;
        input.actions.blockPressed = false;
      }
    }

    // Player 1 and player 2 go through the same steps, each with their own controls.
    const player1 = this.player;
    const team = this.mega?.team || null;
    const hostileTargets = team ? team.targets(player1, player1, crowd) : crowd;
    const stepFirst = () => {
      projectiles.hand = player1;
      this.stepHero3D(simDt, input, hostileTargets, allPlatforms);
    };
    const stepSecond = () => {
      const { p2, p2Input } = this.mega;
      projectiles.hand = this.decoratePlayer3D(p2);
      const controls = p2Input.read(true);
      this.asHero(p2, team.controls(p2, controls).z, () => this.stepHero3D(simDt, controls, team.targets(p2, player1, crowd), allPlatforms));
    };
    if (!this.mega?.p2?.active) stepFirst();
    else for (const step of team.secondFirst ? [stepSecond, stepFirst] : [stepFirst, stepSecond]) step();
    projectiles.hand = null;
    this.updateCreativeBlocks(simDt);

    if (team ? team.lost(player1) : player1.isDead && player1.deathTimer <= 0) {
      this.gameOver();
      return;
    }

    if (!(this.creativeMode && this.creativeFreezeAI) && (this.mega?.videoPauseTimer || 0) <= 0) {
      // Ensure each enemy in the wave only lands on platforms matching their Z lane,
      // prevent high-speed vertical tunneling via CCD (F2, F3), and fall into void when off island (F9).
      const enemies = waves.zombies;
      const game = this;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.z === undefined) {
          e.z = (((i * 137 + Math.round(Math.abs(e.x))) % 520) - 260);
        }
        wrapEnemyUpdate3D(e, game);
      }

      // Hook spawnZombie once so any zombie spawned mid-wave also receives Z-lane platform filtering
      if (!waves._spawn3DHooked) {
        const origSpawn = waves.spawnZombie.bind(waves);
        waves.spawnZombie = function(type, player, groundY, camera) {
          const res = origSpawn(type, player, groundY, camera);
          const newlySpawned = waves.zombies[waves.zombies.length - 1];
          if (newlySpawned) {
            if (newlySpawned.z === undefined) {
              newlySpawned.z = (((waves.zombies.length * 137 + Math.round(Math.abs(newlySpawned.x))) % 520) - 260);
            }
            wrapEnemyUpdate3D(newlySpawned, game);
          }
          return res;
        };
        waves._spawn3DHooked = true;
      }

      // Also pass Z-filtered platforms to waves.update based on active enemy / player lane
      const waveTargetZ = waves.bossZombie?.z !== undefined
        ? waves.bossZombie.z
        : (enemies.length > 0 ? (enemies[0]?.z || 0) : (this.player.z || 0));
      _waveLaneProbe.z = waveTargetZ;
      const waveAlignedPlatforms = filterPlatformsForEntity(_waveLaneProbe, allPlatforms, 0, _waveLanePlatforms);

      this.activeDamagePhase = 'enemies';
      try {
        waves.update(
          simDt,
          team?.lead(this.player) || this.player,
          this.groundY,
          projectiles.sketchBlocks,
          this.camera2D,
          () => {},
          waveAlignedPlatforms,
          allies.getCombatTargets?.() || []
        );
      } finally {
        this.activeDamagePhase = null;
      }

      // Update Enemy & Boss 3D Z-positions and separation
      this.updateEnemies3DMovement(simDt);
      updateChefWorld(
        simDt,
        this.groundY,
        team?.lead(this.player) || this.player,
        this.camera2D,
        team?.guest(this.player) ? [this.mega.p2] : null
      );
    } else {
      // Even when AI is frozen, remove any enemies killed by the player
      for (let i = waves.zombies.length - 1; i >= 0; i--) {
        if (waves.zombies[i].isDead) waves.zombies.splice(i, 1);
      }
      if (chefState.curedChefs.length > 0) {
        updateChefWorld(simDt, this.groundY, this.player, this.camera2D);
      }
    }

    updateWorld(frame, simDt, {
      hostileTargets: team?.duel ? team.heroes(player1) : hostileTargets,
      creative: Boolean(this.creativeMode),
      setPhase: (name) => { this.activeDamagePhase = name; },
      seen: this._frameErrors || (this._frameErrors = new Set()),
      onStageExit: (nextStage) => {
        this.stageManager.resolveStageExit(
          nextStage,
          () => {
            if (this.stageManager.isTrophyRoom) this.completeGame();
            else if (this.route?.sideMode) this.visitTrophyRoom();
            else this.enterTrophyRoom();
          },
          (stage) => this.advanceStage(stage)
        );
      },
      // Player projectiles (EX Javelins, Command Staff bolts, Iron Anvils) light fireworks & crack presents!
      beforeProjectiles: () => {
        if (this.creativeBlocks.length === 0 || !Array.isArray(projectiles.projectiles)) return;
        for (const pr of projectiles.projectiles) {
          if (!pr || pr.isHostile || pr.pendingRemoval || pr.isDead) continue;
          this.triggerCreativeBlockStrike3D(pr.x, pr.y, pr.z ?? (this.player.z || 0), (pr.radius || 14) + 42);
        }
      },
      onMonument: (monument) => (monument.secret ? this.launchSecretBoss(monument.bossType) : this.jumpToStage(monument.stage)),
      jumpToStage: (st, opts) => this.jumpToStage(st, opts),
      onOfferPerks: (perks) => this.megaUI?.showPerkModal(perks),
      onFireworkRain: (x) => this.placeCreativeBlock('firework_box', { x, y: this.groundY - 260, z: 0, silent: true, allowWhenIdle: true })
    });
    speech.observeFight(waves.zombies);
    speech.update(simDt, this.player);
    if (this.mega?.mode !== 'versus') this.fightTalk?.update(simDt, { player: this.player, enemies: waves.zombies, stages: this.stageManager, combo: combat.combo, allies });
    this.updateWeaponPickup();

    // Update 3D Arena, 3D Laser Contact Damage & Voxel Particles
    this.arena3D.update(simDt);
    this.check3DLaserDamage();
    if (this.mega?.p2?.active) this.asHero(this.mega.p2, 0, () => this.check3DLaserDamage());
    this.check3DLavaHazards(simDt);
    this.updateVoxelParticles(simDt);
  }

  check3DLaserDamage() {
    if (this.creativeMode && this.creativeGodMode) return;
    const p = this.player;
    if (!p || p.isDead || (p.iFrames || 0) > 0 || p.isRolling || p.isAwakened) return;

    // 1. Stage Laser Hazards (active low red beams at ground level)
    for (const laser of this.stageManager.laserHazards || []) {
      const isActive = laser.timer < laser.activeDuration;
      if (!isActive) continue;
      const inX = p.x >= laser.x - 22 && p.x <= laser.x + laser.width + 22;
      const inZ = Math.abs(p.z || 0) <= 210;
      const inY = p.y >= (laser.y ?? -38) - 26 && p.y <= (laser.y ?? -38) + 46; // from the floor the beam lies over
      if (inX && inZ && inY) {
        audio.playLaserZap();
        const knockDir = p.x < laser.x + laser.width * 0.5 ? -1 : 1;
        p._pendingDamageCause = this.stageManager?.theme === 'video_studio'
          ? 'The Second Coming was vaporized by a Skip-Ad Laser'
          : 'The Second Coming was vaporized by a Security Laser';
        p.takeDamage(laser.damage || 20, knockDir, 350);
        particles.createHitSparks(p.x, p.y - 24, 10, '#ff2244');
        this.spawnVoxelBurst(p.x, p.y - 24, p.z || 0, '#ff1744', 12);
        return;
      }
    }

    // 2. Dark Lord Doom Laser in 3D
    const doomLaser = (projectiles.projectiles || []).find((pr) => pr.type === 'doom_laser' && !pr.pendingRemoval);
    if (doomLaser) {
      const inBeamX = doomLaser.facing > 0
        ? (p.x >= doomLaser.x && p.x <= doomLaser.x + 1800)
        : (p.x <= doomLaser.x && p.x >= doomLaser.x - 1800);
      const inBeamY = Math.abs((p.y - 35) - doomLaser.y) < (doomLaser.beamWidth || 32) + 25;
      const bossZ = waves.bossZombie?.z || 0;
      const inBeamZ = Math.abs((p.z || 0) - bossZ) <= 140;
      if (inBeamX && inBeamY && inBeamZ) {
        p._pendingDamageCause = formatProjectileDeathMessage(doomLaser);
        p.takeDamage(doomLaser.damage || 45, doomLaser.facing, 450);
        particles.createHitSparks(p.x, doomLaser.y, 8, '#ff0033');
        this.spawnVoxelBurst(p.x, p.y - 35, p.z || 0, '#ff0033', 14);
      }
    }
  }

  check3DLavaHazards(dt = 0.016) {
    // Polymorphic signature support: check3DLavaHazards(entity, hazard, dt)
    if (dt && typeof dt === 'object') {
      return checkLavaHazard(dt, arguments[1], arguments[2] !== undefined ? arguments[2] : 0.016);
    }

    const safeDt = Math.max(0, typeof dt === 'number' ? dt : 0.016);
    if (!this._activeLavaHazards) this._activeLavaHazards = [];
    const hazards = this._activeLavaHazards;
    hazards.length = 0;

    // 1. Stage Floor Lava Hazard Pools & Channels (e.g. Stage 7 Lava Core)
    const stageHazards = this.stageManager?.lavaHazards;
    if (stageHazards && Array.isArray(stageHazards)) {
      for (let i = 0; i < stageHazards.length; i++) {
        const sh = stageHazards[i];
        if (sh) hazards.push(sh);
      }
    }

    // 2. Placed Creative Mode Lava Blocks
    const cBlocks = this.creativeBlocks;
    if (cBlocks && Array.isArray(cBlocks)) {
      for (let i = 0; i < cBlocks.length; i++) {
        const cb = cBlocks[i];
        if (cb && !cb.broken && (cb.texKey === 'lava' || cb.isLava)) {
          hazards.push(cb);
        }
      }
    }

    // Pool edge cue (0..1): the arena brightens a pool's lip as the hero walks up to it.
    if (stageHazards) {
      const heroes = (this.mega?.team?.heroes(this.player) || [this.player]).filter((h) => h && !h.isDead);
      for (let i = 0; i < stageHazards.length; i++) {
        const sh = stageHazards[i];
        if (!sh) continue;
        sh.cue = Math.max(0, ...heroes.map((h) => getHazardEdgeProximity(h, sh, HAZARD_CUE_MARGIN, h.z || 0)));
      }
    }
    // One sizzle per frame across the hero and every enemy burn.
    let sizzledThisFrame = false;

    // 3. Player Lava Hazard Check & Burn Recoil
    for (const p of this.mega?.team?.heroes(this.player) || [this.player]) {
      if (!p || p.isDead) continue;
      p.isGodMode = Boolean(this.creativeMode && this.creativeGodMode);

      if (!p.isGodMode && !p.isRolling && (p.iFrames || 0) <= 0 && hazards.length > 0) {
        const pz = p.z !== undefined ? p.z : 0;
        for (let i = 0; i < hazards.length; i++) {
          const h = hazards[i];
          // One footprint shared with 2D: the burn band ends just above the visible liquid.
          if (isInHazardFootprint(p, h, pz)) {
            const dmg = h.damage !== undefined ? h.damage : 20;
            const burn = getHazardBurnStyle(h, this.stageManager?.theme);
            const lavaCause = burn.cause;
            p._pendingDamageCause = lavaCause;
            p.lastDamageCause = lavaCause;
            this.lastDamageCause = lavaCause;
            const hpBeforeBurn = p.hp || 100;
            p.hp = Math.max(0, hpBeforeBurn - dmg);
            // Count the HP actually lost (a 20-point burn at 6 HP costs 6).
            p.stageDamageTaken = (p.stageDamageTaken || 0) + (hpBeforeBurn - p.hp);
            p.vy = -340;
            p.isGrounded = false;
            p.standingPlatform = null;
            p.iFrames = 0.75; // seconds, matches 2D lava burn
            p.isHurt = true;
            p.hurtTimer = 0.25;

            if (!sizzledThisFrame) {
              sizzledThisFrame = true;
              audio.playAcidSizzle?.();
            }
            audio.playPlayerHurt?.();
            const burnColor = burn.burstColor;
            particles.addDamageText?.(p.x, p.y - 40, dmg, false, burnColor);
            particles.createHitSparks?.(p.x, p.y - 20, 8, burn.sparkColor);
            this.spawnVoxelBurst(p.x, p.y - 10, pz, burnColor, 12);

            if (p.hp <= 0 && typeof p.die === 'function') {
              p.die();
            } else {
              p._pendingDamageCause = null;
            }
            break;
          }
        }
      }
    }

    // 4. Enemy Waves Lava Hazard Check & Burn Recoil. Frozen enemies (Creative Freeze AI,
    // Pause on stage 28) are not physics-stepped, so they would sit in the band and burn: skip
    // them like 2D does.
    const enemies = waves?.zombies;
    const enemiesFrozen = Boolean(this.creativeMode && this.creativeFreezeAI) || (this.mega?.videoPauseTimer || 0) > 0;
    if (enemies && Array.isArray(enemies) && !enemiesFrozen) {
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e || e.isDead || e.pendingRemoval) continue;

        // Decrement tick cooldown timers if active
        if (e.lavaTickCooldown > 0) {
          e.lavaTickCooldown = Math.max(0, e.lavaTickCooldown - safeDt);
        }
        if (e.lavaBurnCooldown > 0) {
          e.lavaBurnCooldown = Math.max(0, e.lavaBurnCooldown - safeDt);
        }

        // Skip damage application if in cooldown or god mode
        if ((e.lavaTickCooldown || 0) > 0 || (e.lavaBurnCooldown || 0) > 0 || e.isGodMode) {
          continue;
        }

        if (hazards.length === 0) continue;

        const ez = e.z !== undefined ? e.z : (e.z3d || 0);

        for (let j = 0; j < hazards.length; j++) {
          const h = hazards[j];
          if (isInHazardFootprint(e, h, ez)) {
            let dmg = h.damage !== undefined ? h.damage : 20;
            e.hp = Math.max(0, (e.hp || 100) - dmg);
            dmg = noteBurn(e, dmg);
            e.vy = -260;
            e.isGrounded = false;
            e.standingPlatform = null;
            e.lavaTickCooldown = 0.45;
            e.lavaBurnCooldown = 0.45;

            const style = getHazardBurnStyle(h, this.stageManager?.theme);
            if (!sizzledThisFrame) {
              sizzledThisFrame = true;
              audio.playAcidSizzle?.();
            }
            particles.addDamageText?.(e.x, e.y - 30, dmg, false, style.textColor);
            particles.createHitSparks?.(e.x, e.y - 20, 6, style.sparkColor);
            this.spawnVoxelBurst(e.x, e.y - 10, ez, style.burstColor, 12);
            // The burn already burst; keep the hp-drop detector from bursting a second time.
            e.lastHp3D = e.hp;

            if (e.hp <= 0) {
              // die() sets isDead itself, registers the kill (score, ink, boss shot) and
              // plays the death sound; setting isDead first made every die() return early.
              if (typeof e.die === 'function') {
                e.die(1, 0);
              } else {
                e.isDead = true;
                combat.registerKill(e);
                audio.playZombieDeath?.();
              }
              e.isDead = true;
              this.spawnVoxelBurst(e.x, e.y, ez, e.color || '#4ade80', 16);
            }
            break;
          }
        }
      }
    }
  }

  updatePlayer3DMovement(dt, hostileTargets, controls = input) {
    if (this.player.z === undefined) this.player.z = 0;
    if (this.player.vz === undefined) this.player.vz = 0;

    // Creative Mode 3D Flight (Space = Ascend, Z / Ctrl = Descend, Hover in Mid-Air)
    if (this.flying && !this.player.isDead) {
      const flyUp = Boolean(this.keys3D.Space || input.touch?.jump);
      const flyDown = Boolean(this.keys3D.KeyZ || this.keys3D.ControlLeft || this.keys3D.ControlRight);
      const flyDir = (flyDown ? 1 : 0) - (flyUp ? 1 : 0);
      this.player.vy = flyDir * 390;
      const isOpenStage = isOpenEdgeTheme(this.stageManager?.theme);
      const lowerY = (isOpenStage || this.isPointInGroundHole3D(this.player.x, this.player.z || 0, 0)) ? 220 : this.groundY;
      this.player.y = Math.max(-520, Math.min(lowerY, this.player.y + this.player.vy * dt));
      this.player.isGrounded = true;
    }

    // Depth movement accelerates like X movement, and diagonals are no faster than straight runs.
    const zDir = this.player.isDead ? 0 : (this.zInput || 0);
    const movingX = Boolean(controls.actions.left || controls.actions.right) && !this.player.isRolling;
    const zSpeed = this.player.speed * (this.player.isRolling ? 1.35 : 0.78) * (movingX ? 0.72 : 1);
    const zStep = (this.player.isGrounded === false ? 1500 : 2600) * dt;
    const zDelta = zDir * zSpeed - (this.player.vz || 0);
    this.player.vz = (this.player.vz || 0) + Math.max(-zStep, Math.min(zStep, zDelta));

    // Maintain 'run' pose during pure Z-axis movement without 1-frame flickering to 'idle' or 'crouch'
    if (!this.player.isDead && this.player.isGrounded && Math.abs(this.player.vz) > 20 && Math.abs(this.player.vx || 0) <= 20) {
      if (this.player.pose === 'idle' || this.player.pose === 'crouch') {
        this.player.pose = 'run';
        this.player.isCrouching = false;
      }
    }

    // Target Z-assist during attacks so 3D combos snap smoothly into the nearest enemy's Z lane!
    if (this.player.pose?.startsWith('attack') || this.player.pose === 'weapon_slash' || this.player.pose === 'dive_kick') {
      let nearest = null;
      let bestDist = 260;
      const facing = this.player.facing >= 0 ? 1 : -1;
      for (const t of hostileTargets) {
        if (!t || t.isDead) continue;
        if ((t.x - this.player.x) * facing < -30) continue;
        const d = Math.hypot(t.x - this.player.x, (t.z || 0) - this.player.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = t;
        }
      }
      if (nearest && nearest.z !== undefined) {
        this.player.z += (nearest.z - this.player.z) * Math.min(1, dt * 10);
      }
    }

    const isEnclosed = !isOpenEdgeTheme(this.stageManager?.theme);
    this.player.z = this.player.z + this.player.vz * dt;
    if (isEnclosed) {
      clampEnclosedWalls(this.player, true);
    }

    // Smooth 3D Yaw Rotation
    const targetYaw = this.player.facing >= 0 ? Math.PI / 2 : -Math.PI / 2;
    const zTilt = (this.player.vz / Math.max(1, this.player.speed)) * 0.24 * (this.player.facing >= 0 ? 1 : -1);
    const desiredYaw = targetYaw - zTilt;
    this.player.yaw = (this.player.yaw ?? desiredYaw) + (desiredYaw - (this.player.yaw ?? desiredYaw)) * Math.min(1, dt * 28);
  }

  updateEnemies3DMovement(dt) {
    const enemies = waves.zombies;
    const isOpenStage = isOpenEdgeTheme(this.stageManager?.theme);
    const isEnclosed = !isOpenStage;
    const hasGroundHoles = Boolean(this.groundHoles && this.groundHoles.length > 0);
    const allPlatforms = this.getAllActivePlatforms();
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.isDead) {
        enemies.splice(i, 1);
        continue;
      }
      if (e.z === undefined) {
        // Deterministic spread in Z so hordes fill the 3D arena
        e.z = (((i * 137 + Math.round(Math.abs(e.x))) % 520) - 260);
      }
      if (e.lastHp3D === undefined) e.lastHp3D = e.hp;
      if (e.hp < e.lastHp3D) {
        // Every enemy class flashes on a hit (only Zombie and the Dark Lord marked it themselves).
        markHitFlash(e);
        // In close-up, thin chips fly out along the strike instead of
        // covering the point of contact with a cluster of full-size cubes.
        const hit = this.comboCam?.impact;
        const contact = hit?.target === e && hit.age < 0.1 ? hit : null;
        this.spawnVoxelBurst(e.x, e.y - (e.height || 60) * 0.5, e.z, e.color || '#4ade80', e.hp <= 0 ? 18 : 7, contact);
        if (e.hp <= 0) e._deathBurst3D = true;
        e.lastHp3D = e.hp;
      }

      // Steer enemy Z toward player Z
      const prey = this.mega?.team?.prey(e, this.player) || this.player;
      const targetZ = prey.z || 0;
      const dz = targetZ - e.z;
      const zRate = e.isBoss ? 110 : 95;
      let vz = Math.max(-zRate, Math.min(zRate, dz * 1.8));
      const isTockStatue = e.type === 'old_tock' && (e.isObserved || e.actionKind === 'tock_statue');
      if (isTockStatue) {
        vz = 0;
        e.vz = 0;
      } else if (e.lungeTimer > 0) {
        vz = 0; // a lunge is a straight line: sidestepping it in depth is an answer too
      } else if (e.isBoss) {
        const turnRate = BOSS_WEIGHT_TURN_RATES[e.type] || BOSS_WEIGHT_TURN_RATES.default;
        vz = easeToward(e.vz || 0, vz, turnRate * 0.7, dt);
        e.vz = vz;
      }

      // Boid separation in X/Z among ordinary zombies
      if (!e.isBoss) {
        let sepVz = 0;
        for (let j = 0; j < enemies.length; j++) {
          if (i === j) continue;
          const other = enemies[j];
          const dx = e.x - other.x;
          const oz = e.z - (other.z || 0);
          const distSq = dx * dx + oz * oz;
          if (distSq < 3600 && distSq > 1) {
            const dist = Math.sqrt(distSq);
            sepVz += (oz / dist) * 65 * (1 - dist / 60) * 1.6; // softer push at the edge, no jitter
          }
        }
        // A packed crowd adds up many pushes: cap it, then ease the lane change so
        // mobs drift between lanes instead of twitching.
        vz += Math.max(-CROWD_MAX_PUSH, Math.min(CROWD_MAX_PUSH, sepVz));
        if (!(e.hurtTimer > 0) && e.isGrounded !== false) vz = easeToward(e._walkVz, vz, WALK_EASE_RATE, dt);
        e._walkVz = vz;
      }

      const prevEnemyZ = e.z;
      e.z = e.z + vz * dt;
      // A grounded walker's depth step never carries it into an Ichor / lava pool.
      if (this.stageManager?.lavaHazards?.length) applyHazardDepthAvoidance(e, this.stageManager.lavaHazards, prevEnemyZ, dt);
      if (isEnclosed) {
        clampEnclosedWalls(e, true);
      }
      if (e._fallingHole3D && e.y > this.groundY + 18) {
        const fh = e._fallingHole3D;
        const minX = fh.minX + 14;
        const maxX = fh.maxX - 14;
        if (minX <= maxX) e.x = Math.max(minX, Math.min(maxX, e.x));
        const minZ = fh.minZ + 14;
        const maxZ = fh.maxZ - 14;
        if (minZ <= maxZ) e.z = Math.max(minZ, Math.min(maxZ, e.z || 0));
      }
      checkPlatformStepOff(e);

      // Feature 9: Non-Flying Enemy Void & crater Elimination
      if (isOpenStage || hasGroundHoles) {
        const isFlyingBoss = e.type === 'foldwing' || Boolean(e.isFlying);
        if (!isFlyingBoss) {
          const offIsland = isOpenStage && !isEntityOverIsland(e);
          const inGroundHole = Boolean(e._fallingHole3D) || this.isPointInGroundHole3D(e.x, e.z || 0, 12);
          const zPlatforms = filterPlatformsForEntity(e, allPlatforms, 0, _holePlatformScratch);
          const isOnPlatform = isEntityOnAnyPlatform(e, zPlatforms);

          if ((offIsland || inGroundHole) && !isOnPlatform) {
            e.isGrounded = false;
            if (e.y >= VOID_FALL_THRESHOLD) {
              e.hp = 0;
              e.isDead = true;
              e.pendingRemoval = true;
              combat.registerKill(e);
              particles.addDamageText?.(e.x, this.groundY - 24, 'VOID KO!', true, '#38bdf8');
              this.spawnVoxelBurst(e.x, e.y, e.z || 0, e.color || '#4ade80', 16);
              e._deathBurst3D = true;
              audio.playZombieDeath?.();
              // Left in the list (dead): the next waves.update removes it, which also gives a
              // boss its death focus and the last kill its wave-clear hitstop.
            }
          }
        }
      }
    }
  }

  checkPlayerVoidFall() {
    const isOpenStage = isOpenEdgeTheme(this.stageManager?.theme);
    const hasGroundHoles = Boolean(this.groundHoles && this.groundHoles.length > 0);
    if (!isOpenStage && !hasGroundHoles) return;

    if (this.player.y >= VOID_FALL_THRESHOLD) {
      if (this.creativeMode && this.creativeGodMode) {
        if (!this.creativeFlyMode) {
          this.respawnPlayerOnIsland();
        }
        return;
      }

      if (this.creativeMode && this.creativeFlyMode) {
        if (this.player.y > 600) {
          this.respawnPlayerOnIsland();
        }
        return;
      }

      if (this.player.isDead) return;

      const voidDamage = this.player._fallingHole3D?.gap ? GAP_FALL : 40;
      const isLavaSea = isLavaSeaTheme(this.stageManager?.theme);
      const voidCause = isLavaSea
        ? 'The Second Coming tried to swim in lava'
        : 'The Second Coming fell out of the world';
      this.player._pendingDamageCause = voidCause;
      this.player.lastDamageCause = voidCause;
      this.lastDamageCause = voidCause;
      this.player.hp = Math.max(0, this.player.hp - voidDamage);
      this.player.stageDamageTaken = (this.player.stageDamageTaken || 0) + voidDamage;
      audio.playPlayerHurt?.();
      particles.addTextBanner?.(
        this.player.x,
        this.groundY - 80,
        isLavaSea ? `LAVA PLUNGE! -${voidDamage} HP` : `VOID FALL! -${voidDamage} HP`,
        '#ff3344'
      );
      this.spawnVoxelBurst(this.player.x, this.groundY, this.player.z || 0, isLavaSea ? '#ff6600' : '#ff3344', 16);

      if (this.player.hp <= 0) {
        this.player._fallingHole3D = null;
        if (!this.player._decorated3D) {
          this.player.lastDeathReason = voidCause;
          this.lastDeathReason = voidCause;
        }
        this.player.die();
      }
      if (!this.player.isDead) {
        this.player._pendingDamageCause = null;
        this.respawnPlayerOnIsland();
      }
    }
  }

  respawnPlayerOnIsland() {
    const bounds = ISLAND_FLOOR_BOUNDS;
    const safeMarginX = 100;
    const safeMarginZ = 80;
    let targetX = this.lastSafeIslandPos ? this.lastSafeIslandPos.x : (this.stageManager?.entranceDoor ? this.stageManager.entranceDoor.x + 40 : 0);
    let targetZ = this.lastSafeIslandPos ? (this.lastSafeIslandPos.z || 0) : 0;

    targetX = Math.max(-(bounds.halfX - safeMarginX), Math.min(bounds.halfX - safeMarginX, targetX));
    targetZ = Math.max(-(bounds.halfZ - safeMarginZ), Math.min(bounds.halfZ - safeMarginZ, targetZ));

    if (this.groundHoles && this.groundHoles.length > 0) {
      const safePt = findSafeGroundPoint(targetX, targetZ, this.groundHoles, {
        ignoreZ: false,
        entranceX: this.stageManager?.entranceDoor?.x ?? -900,
        exitX: this.stageManager?.exitDoor?.x ?? 900
      });
      targetX = safePt.x;
      targetZ = safePt.z;
    }

    this.player.x = targetX;
    this.player.y = this.groundY;
    this.player.z = targetZ;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.isGrounded = true;
    this.player.standingPlatform = null;
    this.player._fallingHole3D = null;
    this.player.iFrames = 1.6;
    this.player.isHurt = false;
    this.player.pose = 'idle';

    audio.playUpgradeBuy?.();
    particles.addShockwave?.(this.player.x, this.groundY - 15, 110, '#38bdf8', 8);
    particles.createDust?.(this.player.x, this.groundY, 14);
    speech.spawnSpeechBubble?.('orange', nextLine('fall'), {
      anchor: this.player,
      style: 'comic',
      mood: '💧',
      priority: 3,
      bypassCooldown: true
    });
  }

  spawnVoxelBurst(x, y, z, hexColor = '#ff7700', count = 8, contact = null) {
    // A crowd hit spawns many bursts in one frame: past the frame budget each gets a few cubes.
    const want = (this._voxelFrameSpawned || 0) >= VOXEL_FRAME_BUDGET ? Math.min(count, 3) : count;
    // When full, recycle the oldest (nearly faded) cubes instead of dropping the newest burst,
    // so a boss hit or the player's own hurt burst always shows.
    let over = this.voxelParticles.length + want - VOXEL_CAP;
    while (over-- > 0 && this.voxelParticles.length > 0) {
      const old = this.voxelParticles.shift();
      old.mesh.visible = false;
      this.voxelParticlePool.push(old);
    }
    const toSpawn = Math.min(want, VOXEL_CAP - this.voxelParticles.length);
    if (toSpawn <= 0) return;
    this._voxelFrameSpawned = (this._voxelFrameSpawned || 0) + toSpawn;

    let mat = this.voxelMaterialCache.get(hexColor);
    if (!mat) {
      const color = new THREE.Color(hexColor);
      mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.35,
        roughness: 0.4
      });
      mat.isShared = true;
      this.voxelMaterialCache.set(hexColor, mat);
    }

    const x3 = to3DX(x);
    const y3 = Math.max(0.3, to3DY(y));
    const z3 = to3DZ(z);

    for (let i = 0; i < toSpawn; i++) {
      const size = 0.14 + Math.random() * 0.18;
      let p;
      if (this.voxelParticlePool.length > 0) {
        p = this.voxelParticlePool.pop();
      } else {
        const cube = new THREE.Mesh(SHARED_VOXEL_GEO, mat);
        p = { mesh: cube, vx: 0, vy: 0, vz: 0, life: 0 };
      }
      p.mesh.material = mat;
      if (contact) p.mesh.scale.set(size * 0.35, size * 0.62, size * 0.27);
      else p.mesh.scale.setScalar(size);
      p.mesh.position.set(x3, y3, z3);
      p.mesh.rotation.set(0, 0, 0);
      if (!p.mesh.parent) this.dynamicGroup.add(p.mesh);
      p.mesh.visible = true;

      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 6.5;
      p.vx = Math.cos(angle) * speed;
      p.vy = 3.0 + Math.random() * 6.5;
      p.vz = Math.sin(angle) * speed;
      p.life = 0.55 + Math.random() * 0.35;
      if (contact) {
        p.vx += contact.facing * 3.6;
        p.vy -= contact.air ? 10 : 1.5;
        p.life *= 0.55;
        p.mesh.rotation.z = angle;
      }
      this.voxelParticles.push(p);
    }

    // Optional 3D floor splatter stamp if splatter enabled
    if (particles.splatterEnabled !== false) {
      this.spawnFloorSplat3D(x3, z3);
    }
  }

  spawnFloorSplat3D(x3, z3) {
    if (particles.splatterEnabled === false) return;
    const r = 0.35 + Math.random() * 0.45;
    let sRecord;

    if (this.floorSplats3D.length >= 36) {
      // FIFO recycling: recycle oldest splat
      sRecord = this.floorSplats3D.shift();
    } else if (this.floorSplatPool.length > 0) {
      sRecord = this.floorSplatPool.pop();
    } else {
      const splat = new THREE.Mesh(SHARED_SPLAT_GEO, SHARED_SPLAT_MAT);
      sRecord = { mesh: splat, life: 5.5 };
    }

    if (!sRecord.mesh.parent) this.dynamicGroup.add(sRecord.mesh);
    sRecord.mesh.visible = true;
    sRecord.mesh.scale.set(r, 1, r);
    sRecord.mesh.position.set(
      x3 + (Math.random() - 0.5) * 0.8,
      0.03,
      z3 + (Math.random() - 0.5) * 0.8
    );
    sRecord.life = 5.5;
    this.floorSplats3D.push(sRecord);
  }

  updateVoxelParticles(dt) {
    this._voxelFrameSpawned = 0;
    for (let i = this.voxelParticles.length - 1; i >= 0; i--) {
      const p = this.voxelParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        if (this.voxelParticlePool.length < 140) {
          this.voxelParticlePool.push(p);
        } else {
          this.dynamicGroup.remove(p.mesh);
        }
        this.voxelParticles.splice(i, 1);
        continue;
      }
      p.vy -= 18 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.1, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += 6 * dt;
      p.mesh.rotation.y += 5 * dt;
    }

    for (let i = this.floorSplats3D.length - 1; i >= 0; i--) {
      const s = this.floorSplats3D[i];
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.visible = false;
        if (this.floorSplatPool.length < 36) {
          this.floorSplatPool.push(s);
        } else {
          this.dynamicGroup.remove(s.mesh);
        }
        this.floorSplats3D.splice(i, 1);
      }
    }
  }

  /**
   * The Sift's Tides (Flow -> Thrive -> Endure): sky, fog and fill light drift with the tide.
   * Uniform-only changes with module scratch colours, so the cost is the same at every tier.
   */
  applySiftTideAtmosphere3D() {
    const tide = getSiftTide(this.stageManager.stageTime || 0);
    _tideColorA.setHex(tide.tide.fogHex);
    _tideColorB.setHex(tide.nextTide.fogHex);
    this.scene.background.lerpColors(_tideColorA, _tideColorB, tide.blend);
    this.scene.fog.color.copy(this.scene.background);
    // Mixed inline: a keyed helper call here measurably allocated every frame.
    const light = tide.tide.light + (tide.nextTide.light - tide.tide.light) * tide.blend;
    // Darker tides thicken the fog a little so the glowing Ichor and portal carry the scene.
    this.scene.fog.density = PLACE_LOOKS.the_sift.fog * (1 + (1 - light) * 1.5);
    if (this.ambientLight && this.hemiLight) {
      _tideColorA.setHex(tide.tide.tintHex);
      _tideColorB.setHex(tide.nextTide.tintHex);
      _tideColorA.lerp(_tideColorB, tide.blend);
      this.ambientLight.intensity = AMBIENT_BASE_INTENSITY * light;
      this.hemiLight.color.setHex(HEMI_SKY_BASE_HEX).lerp(_tideColorA, 0.3);
      this.hemiLight.intensity = HEMI_BASE_INTENSITY * light;
      this._tideLit = true;
    }
  }

  resetTideLighting3D() {
    this._tideLit = false;
    if (this.ambientLight) {
      this.ambientLight.color.setHex(AMBIENT_BASE_HEX);
      this.ambientLight.intensity = AMBIENT_BASE_INTENSITY;
    }
    if (this.hemiLight) {
      this.hemiLight.color.setHex(HEMI_SKY_BASE_HEX);
      this.hemiLight.intensity = HEMI_BASE_INTENSITY;
    }
  }

  /**
   * Enemy and boss models: build on first sight, follow position, turn smoothly,
   * flash on hits, collapse when killed, and drop shadow casters at low quality.
   */
  syncEnemyRigs3D(dt) {
    const activeEnemies = this._scratchEntitySet;
    activeEnemies.clear();
    const zombies = waves.zombies;
    for (let i = 0; i < zombies.length; i++) activeEnemies.add(zombies[i]);
    for (const [enemy, rig] of this.enemyRigs.entries()) {
      if (!activeEnemies.has(enemy) || enemy.isDead) {
        this.enemyRigs.delete(enemy);
        if (enemy.isDead && enemy.type === 'chef_scorch') {
          // Chef Scorch turns straight back into the cook: no body on the floor
          if (!enemy._deathBurst3D) {
            enemy._deathBurst3D = true;
            this.spawnVoxelBurst(enemy.x, enemy.y - 68, enemy.z || 0, '#facc15', DEATH_VOXELS);
            this.spawnVoxelBurst(enemy.x, enemy.y - 68, enemy.z || 0, '#4ade80', Math.floor(DEATH_VOXELS * 0.6));
          }
          this.dynamicGroup.remove(rig.root);
          disposeHierarchy(rig.root, true);
        } else if (enemy.isDead && !enemy.isFlying && enemy.type !== 'foldwing') {
          // A kill used to delete the model on the spot with no effect: burst and collapse instead.
          if (!enemy._deathBurst3D) {
            enemy._deathBurst3D = true;
            this.spawnVoxelBurst(enemy.x, enemy.y - (enemy.height || 60) * 0.5, enemy.z || 0, enemy.color || '#4ade80', DEATH_VOXELS);
          }
          setRigFlash(rig, false);
          this.dyingEnemyRigs.push(makeDyingEntry(rig, enemy));
        } else {
          this.dynamicGroup.remove(rig.root);
          disposeHierarchy(rig.root, true);
        }
      }
    }
    // The collapse runs on world time, so it holds during hitstop and slows under the combo cam.
    const dyingDt = dt * (this.camera2D?.isHitstopped?.() ? HITSTOP_TIME_SCALE : 1) * (this.comboCam?.timeScale ?? 1);
    for (let i = this.dyingEnemyRigs.length - 1; i >= 0; i--) {
      const entry = this.dyingEnemyRigs[i];
      if (stepDyingEntry(entry, dyingDt)) {
        this.dynamicGroup.remove(entry.rig.root);
        disposeHierarchy(entry.rig.root, true);
        this.dyingEnemyRigs.splice(i, 1);
      }
    }
    const tier = this.qualityTier || 0;
    for (let i = 0; i < zombies.length; i++) {
      const enemy = zombies[i];
      if (enemy.isDead) continue;
      let rig = this.enemyRigs.get(enemy);
      if (!rig) {
        rig = this.createEnemyRig3D(enemy);
        this.dynamicGroup.add(rig.root);
        this.enemyRigs.set(enemy, rig);
      }
      setRigShadows(rig, enemyCastsShadow(enemy, tier));
      const ex = to3DX(enemy.x);
      const hoverY = enemy.type === 'dark_lord' && Number.isFinite(enemy.hoverOffsetY) ? enemy.hoverOffsetY : 0;
      const ey = to3DY(enemy.y + hoverY);
      const ez = to3DZ(enemy.z || 0);
      rig.root.position.set(ex, ey, ez);
      // Turn through a short pivot instead of mirroring in one frame; Old Tock keeps his while watched.
      const isTockStatue = enemy.type === 'old_tock' && (enemy.isObserved || enemy.actionKind === 'tock_statue');
      if (!Number.isFinite(rig._yaw)) {
        rig._yaw = facingYaw(enemy.facing);
      } else if (!isTockStatue) {
        const turnRate = enemy.isBoss ? (BOSS_WEIGHT_TURN_RATES[enemy.type] || BOSS_WEIGHT_TURN_RATES.default) : undefined;
        rig._yaw = easeYaw(rig._yaw, facingYaw(enemy.facing), dt, turnRate);
      }
      rig.root.rotation.y = rig._yaw;
      applySquash3D(rig.root, enemy);
      const flashing = isHitFlashing(enemy);
      if (!(rig instanceof StickRig3D)) setRigFlash(rig, flashing);
      if (rig instanceof CreatureRig3D) {
        rig.update(enemy, this.comboCam?.reducedMotion);
        continue;
      }
      _enemyRigUpdateScratch.pose = poseForDepthDrift(enemy);
      _enemyRigUpdateScratch.animTimer = enemy.animTimer || 0;
      _enemyRigUpdateScratch.isGrounded = enemy.isGrounded !== false;
      _enemyRigUpdateScratch.isHurt = enemy.isHurt;
      _enemyRigUpdateScratch.hitFlash = flashing;
      _enemyRigUpdateScratch.isAwakened = enemy.isAwakened;
      _enemyRigUpdateScratch.isFrozen = (enemy.freezeTimer || 0) > 0;
      _enemyRigUpdateScratch.actionKind = enemy.actionKind;
      _enemyRigUpdateScratch.actionPhase = enemy.getActionRenderPhase?.() || 0;
      _enemyRigUpdateScratch.blinkAlpha = enemy.blinkAlpha;
      _enemyRigUpdateScratch.jawOpen = enemy.jawOpen;
      _enemyRigUpdateScratch.heldChunks = enemy.heldChunks;
      _enemyRigUpdateScratch.glitchIntensity = enemy.glitchIntensity;
      _enemyRigUpdateScratch.stareCharge = enemy.stareCharge || 0;
      _enemyRigUpdateScratch.sniffing = Boolean(enemy.sniffing);
      _enemyRigUpdateScratch.flinchTimer = enemy.flinchTimer || 0;
      _enemyRigUpdateScratch.stridePhase = Number.isFinite(enemy.stridePhase)
        ? enemy.stridePhase
        : (Number.isFinite(enemy._stridePhase) ? enemy._stridePhase : null);
      _enemyRigUpdateScratch.hoverAltitude = enemy.hoverAltitude;
      _enemyRigUpdateScratch.bankAngle = enemy.bankAngle;
      _enemyRigUpdateScratch.pitchAngle = enemy.pitchAngle;
      _enemyRigUpdateScratch.perchBlend = enemy.perchBlend;
      _enemyRigUpdateScratch.hoverOffsetY = enemy.hoverOffsetY || 0;
      _enemyRigUpdateScratch.swellScale = enemy.swellScale || 0;
      _enemyRigUpdateScratch.coilCharge = enemy.coilCharge || 0;
      _enemyRigUpdateScratch.cat = enemy.type === 'giant_cat' ? catPose(enemy) : null;
      _enemyRigUpdateScratch.titan = enemy.type === 'titan_boss' ? titanPose(enemy) : null;
      _enemyRigUpdateScratch.orb = enemy.type === 'lucky_orb' ? orbPose(enemy) : null;
      _enemyRigUpdateScratch.holdingCleaver = Boolean(enemy.holdingCleaver);
      _enemyRigUpdateScratch.mouthFireCharge = enemy.mouthFireCharge || 0;
      _enemyRigUpdateScratch.isCured = Boolean(enemy.isCured);
      _enemyRigUpdateScratch.dt = dt;
      if (rig.shield) {
        if (enemy._door && !rig.fallen) this.layDoorDown(enemy, rig);
        rig.shield.visible = enemy.hasShield !== false; // broken shields are gone
      }
      rig.update(_enemyRigUpdateScratch);
    }
  }

  /** A door that came off falls where he stood, and lies there for a while. */
  layDoorDown(enemy, rig) {
    rig.fallen = true;
    const door = rig.shield.clone();
    door.visible = true;
    door.position.set(to3DX(enemy._door.x), 1, to3DZ(enemy.z || 0));
    door.scale.setScalar(1.35);
    door.rotation.y = (enemy._door.facing * Math.PI) / 2;
    this.dynamicGroup.add(door);
    this.fallenDoors.push({ door, facing: enemy._door.facing, age: 0 });
  }

  stepFallenDoors(dt) {
    for (let i = this.fallenDoors.length - 1; i >= 0; i--) {
      const f = this.fallenDoors[i];
      f.age += dt;
      const fall = Math.min(1, f.age / 0.28);
      f.door.rotation.set(0, (f.facing * Math.PI) / 2, 0);
      f.door.rotateX(fall * fall * 1.52);
      f.door.position.y = 1.36 - fall * fall * 1.27;
      const left = DOOR_LIES - f.age;
      if (left < 0.4) f.door.scale.setScalar(Math.max(0.01, 1.35 * (left / 0.4)));
      if (left <= 0) {
        this.dynamicGroup.remove(f.door);
        disposeHierarchy(f.door, true);
        this.fallenDoors.splice(i, 1);
      }
    }
  }

  sync3DScene(dt) {
    if (this.fallenDoors?.length) this.stepFallenDoors(dt);
    // 1. Background & White Void blend
    const voidBlend = this.stageManager.whiteVoidProgress || 0;
    if (voidBlend > 0.2) {
      this.scene.background.setHex(0xf2efe8);
      this.scene.fog.color.setHex(0xf2efe8);
      this.scene.fog.density = 0.008;
    } else {
      const theme = this.stageManager.theme;
      if (theme === 'the_sift') {
        this.applySiftTideAtmosphere3D();
      } else {
        const bgHex = theme === 'trophy' ? 0x041838 : getStoryMonitor(theme)?.air || 0x0b1528;
        this.scene.background.setHex(bgHex);
        this.scene.fog.color.setHex(bgHex);
        this.scene.fog.density = PLACE_LOOKS[theme]?.fog ?? DEFAULT_FOG_DENSITY;
      }
    }
    if (this._tideLit && (this.stageManager.theme !== 'the_sift' || voidBlend > 0.2)) this.resetTideLighting3D();

    // 2. Sync Player 3D Rig
    const px = to3DX(this.player.x);
    const py = to3DY(this.player.y);
    const pz = to3DZ(this.player.z || 0);
    if (this.dirLight?.target) {
      this.dirLight.target.position.set(px, 0, pz);
      this.dirLight.position.set(px + 14, 28, pz + 18);
    }
    syncHeroRig3D(this, this.playerRig, this.player, dt);

    const isEnclosedStage = !isOpenEdgeTheme(this.stageManager?.theme);
    const inGroundHole = !this.player.standingPlatform
      && (Boolean(this.player._fallingHole3D) || this.isPointInGroundHole3D(this.player.x, this.player.z || 0, 0));
    const isOverFloor = (isEnclosedStage || isEntityOverIsland(this.player)) && !inGroundHole;
    this.syncPlayerShadow(isOverFloor);
    this.playerLight.position.set(px, py + 2.5, pz + 1.2);
    this.playerLight.intensity = this.player.isAwakened ? 3.2 : 1.1;
    // Let the existing warm key light catch the other fighter and the floor.
    const hit = this.comboCam?.impact;
    if (hit && hit.age < 0.24) {
      const glow = (1 - hit.age / 0.24) ** 2;
      const light = this.playerLight.position;
      light.x += (to3DX(hit.x) - light.x) * glow;
      light.y += (to3DY(hit.y) - light.y) * glow;
      light.z += (to3DZ(hit.z) - pz) * glow;
      this.playerLight.intensity += (hit.strong ? 8 : 3) * glow;
    }

    // 3. The hook's line and the awakened beam
    syncHookAndBeam3D(this.player, this.hookLine3D, this.awakeningBeamGroup);

    // 5. Sync Enemies & Bosses in 3D
    this.syncEnemyRigs3D(dt);

    // 6. Sync Boss Special Beams / Walls (Dark Lord Laser & H4C3R Walls)
    const doomLaserProj = (projectiles.projectiles || []).find((p) => p.type === 'doom_laser' && !p.pendingRemoval);
    if (doomLaserProj) {
      this.darkLordLaserGroup.visible = true;
      this.darkLordLaserGroup.position.set(to3DX(doomLaserProj.x), Math.max(0.8, to3DY(doomLaserProj.y)), to3DZ(waves.bossZombie?.z || 0));
      this.darkLordLaserGroup.scale.x = doomLaserProj.facing >= 0 ? 1 : -1;
    } else {
      this.darkLordLaserGroup.visible = false;
    }

    const boss = waves.bossZombie;
    if (boss && !boss.isDead && boss.type === 'h4c3r' && (boss.state === 'bracket_telegraph' || boss.state === 'bracket_clamp')) {
      this.h4c3rWallGroup.visible = true;
      const gapX = to3DX(boss.safeGapX || 0);
      const gapHalf = (boss.safeGapHalf || 145) * WORLD_TO_3D;
      this.h4c3rWallL.position.set(gapX - gapHalf - 5.5, 2.25, 0);
      this.h4c3rWallR.position.set(gapX + gapHalf + 5.5, 2.25, 0);
    } else {
      this.h4c3rWallGroup.visible = false;
    }

    // 7. Sync Boss & Heavy Telegraph Rings on 3D Arena Floor
    this.syncTelegraphs3D();

    // 8. Sync Allies, Turrets, and Animator Cursor
    this.syncAllies3D(dt);

    // 9. Sync Sketch Blocks, Anvils, Projectiles, Hazards, and Ink Drops
    this.syncProjectilesAndProps3D();
    this.pencil3D.sync(this.stageManager.stageTime || 0, particles.reducedEffects === true);
    this.rules3D.sync(this.stageManager.stageTime || 0, particles.reducedEffects === true);

    // 9b. Sync 3D Player 2 Rig, Stage Toys & Rare Power-Up Loot Drops
    this.syncMega3DEntities(dt);

    // 9c. Chef Scorch's cleavers and meatballs, and the cured cook
    this.syncChefExtras3D(dt);

    // 10. Update 3D Camera
    this.updateCamera3D(dt);
    this.updateOcclusionFade(dt);
  }

  /** Fades the props, blocks and stage toys that hide the player from the camera (occlusion_fade.js). */
  updateOcclusionFade(dt) {
    const fader = this.occlusionFader;
    const arena = this.arena3D;
    if (!fader || !arena?.group || !this.player || !this.camera3D) return;
    const kids = arena.group.children;
    const blocks = this.creativeBlocks || [];
    const toys = this.stageToyMeshes3D;
    const sig = this._occlusionSig || (this._occlusionSig = { n: -1, first: -1, last: -1, blocks: -1, lastBlock: -1, toys: -1 });
    const first = kids.length ? kids[0].id : 0;
    const last = kids.length ? kids[kids.length - 1].id : 0;
    const lastBlock = blocks.length ? (blocks[blocks.length - 1]?.mesh?.id || 0) : 0;
    const toyCount = toys ? toys.size : 0;
    if (sig.n !== kids.length || sig.first !== first || sig.last !== last
      || sig.blocks !== blocks.length || sig.lastBlock !== lastBlock || sig.toys !== toyCount) {
      sig.n = kids.length;
      sig.first = first;
      sig.last = last;
      sig.blocks = blocks.length;
      sig.lastBlock = lastBlock;
      sig.toys = toyCount;
      const list = [];
      const moving = new Set();
      for (let i = 0; i < kids.length; i++) if (kids[i] !== arena.floorGroup) list.push(kids[i]);
      for (let i = 0; i < blocks.length; i++) if (blocks[i]?.mesh) list.push(blocks[i].mesh);
      if (toys) {
        for (const mesh of toys.values()) {
          list.push(mesh);
          moving.add(mesh);
        }
      }
      for (const mp of arena.movingPlatformMeshes || []) if (mp?.mesh) moving.add(mp.mesh);
      for (const prop of arena.floatingProps || []) moving.add(prop);
      fader.setCandidates(list, moving);
    }
    const px = to3DX(this.player.x);
    const py = to3DY(this.player.y);
    const pz = to3DZ(this.player.z || 0);
    _occlusionTargets[0].x = px;
    _occlusionTargets[0].y = py + 1.2; // chest
    _occlusionTargets[0].z = pz;
    _occlusionTargets[1].x = px;
    _occlusionTargets[1].y = py + 2.1; // head
    _occlusionTargets[1].z = pz;
    fader.update(dt, this.camera3D.position, _occlusionTargets);
  }

  syncMega3DEntities(dt = 0.016) {
    if (!this.mega) return;

    // 1. Player 2 3D StickRig3D (Co-op & 1v1 Versus)
    const p2 = this.mega.p2;
    if (p2?.active) {
      if (!this.p2Rig3D || this.p2RigCharId !== p2.characterId) {
        if (this.p2Rig3D?.root) {
          this.dynamicGroup.remove(this.p2Rig3D.root);
          disposeHierarchy(this.p2Rig3D.root, true);
        }
        const ch = getCharacterDef(p2.characterId);
        this.p2Rig3D = new StickRig3D({
          color: ch.color,
          scale: ch.id === 'king' ? 1.15 : 1.05,
          isHollowHead: ch.isHollowHead,
          hasCrown: ch.hasCrown,
          hasPaperWings: ch.hasPaperWings,
          weaponType: p2.weaponType || ch.starterWeapon || 'pencil'
        });
        dressRig(this.p2Rig3D, ch.id, () => this.mega.p2);
        this.p2Rig3D.root.rotation.order = 'YXZ';
        this.p2RigCharId = p2.characterId;
        this.dynamicGroup.add(this.p2Rig3D.root);
      }
      syncHeroRig3D(this, this.p2Rig3D, p2, dt);
      if (this.hookLine3D && !this.p2Extras) {
        // The same line, beam and shadow as player 1's
        const hook = this.hookLine3D.clone();
        hook.geometry = this.hookLine3D.geometry.clone();
        this.p2Extras = { hook, beam: this.awakeningBeamGroup.clone(), blob: this.playerShadowBlob.clone() };
        this.p2Extras.blob.material = this.playerShadowBlob.material.clone();
        for (const part of Object.values(this.p2Extras)) this.scene.add(part);
      }
      if (this.p2Extras) {
        syncHookAndBeam3D(p2, this.p2Extras.hook, this.p2Extras.beam);
        const hole = Boolean(p2._fallingHole3D) || this.isPointInGroundHole3D(p2.x, p2.z || 0, 0);
        this.syncPlayerShadow((!isOpenEdgeTheme(this.stageManager?.theme) || isEntityOverIsland(p2)) && !hole, p2, this.p2Extras.blob);
      }
    } else if (this.p2Rig3D) {
      this.dynamicGroup.remove(this.p2Rig3D.root);
      disposeHierarchy(this.p2Rig3D.root, true);
      this.p2Rig3D = null;
      this.p2RigCharId = null;
      for (const part of Object.values(this.p2Extras || {})) part.visible = false;
    }

    // 2. Interactive 3D Stage Toys (Slime Pads, Wagon, App Pause/Skip/Present/Chime Consoles).
    // Meshes are built once per toy; each frame only positions, scales and (on state flips)
    // colours change, so this allocates nothing.
    const toys = this.mega.stageToys || [];
    pruneStaleEntityMeshes(this, this.stageToyMeshes3D, toys);
    const toyTime = this.stageManager?.stageTime || 0;
    const toyReduced = particles.reducedEffects === true;
    for (let i = 0; i < toys.length; i++) {
      const toy = toys[i];
      let mesh = this.stageToyMeshes3D.get(toy);
      if (!mesh) {
        mesh = buildStageToyMesh3D(toy);
        this.dynamicGroup.add(mesh);
        this.stageToyMeshes3D.set(toy, mesh);
      }
      syncStageToyMesh3D(toy, mesh, toyTime, toyReduced, this.mega.videoPauseTimer || 0);
      // Ringing the Tide Chime makes the Sonorous Portal answer (rising edge of the press).
      const press = toy.pressTimer || 0;
      if (toy.kind === 'app_sift_chime' && press > (mesh.userData.prevPress || 0) + 0.01) {
        this.arena3D?.pulseSiftPortal?.(1);
      }
      mesh.userData.prevPress = press;
    }
    syncSlideWipe3D(this);
    syncShockwaves3D(this);

    // 3. 3D Rare Loot Drops (Golden Pear, Firework Rocket, Lucky Dice, Glitch Bomb)
    const drops = this.mega.lootDrops || [];
    pruneStaleEntityMeshes(this, this.lootDropMeshes3D, drops);
    const lootColors = LOOT_COLORS_3D;
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      let mesh = this.lootDropMeshes3D.get(d);
      if (!mesh) {
        const col = lootColors[d.kind] || 0xfacc15;
        const geo = d.kind === 'lucky_dice' ? new THREE.BoxGeometry(0.68, 0.68, 0.68) : new THREE.OctahedronGeometry(0.48, 0);
        const mat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.75,
          roughness: 0.25,
          metalness: 0.3
        });
        mesh = new THREE.Mesh(geo, mat);
        this.dynamicGroup.add(mesh);
        this.lootDropMeshes3D.set(d, mesh);
      }
      const bob = Math.sin(d.bobPhase || 0) * 0.2;
      mesh.position.set(to3DX(d.x), Math.max(0.55, to3DY(d.y)) + bob, to3DZ(this.player?.z || 0));
      mesh.rotation.y += dt * 2.8;
    }
  }

  syncChefExtras3D(dt = 0.016) {
    if (!this.chefShotMeshes3D) this.chefShotMeshes3D = new Map();
    if (!this.curedChefRigs3D) this.curedChefRigs3D = new Map();
    const activeSet = this._scratchEntitySet || (this._scratchEntitySet = new Set());

    // 1. Cleavers and meatballs
    activeSet.clear();
    const projList = chefState.projectiles;
    for (let i = 0; i < projList.length; i++) activeSet.add(projList[i]);
    for (const [p, mesh] of this.chefShotMeshes3D.entries()) {
      if (!activeSet.has(p) || p.isDead) {
        this.dynamicGroup.remove(mesh);
        disposeHierarchy(mesh, true);
        this.chefShotMeshes3D.delete(p);
      }
    }
    for (let i = 0; i < projList.length; i++) {
      const p = projList[i];
      if (!p || p.isDead) continue;
      let mesh = this.chefShotMeshes3D.get(p);
      if (!mesh) {
        mesh = p.kind === 'chef_cleaver' ? createCleaverMesh3D() : createMeatballMesh3D();
        this.dynamicGroup.add(mesh);
        this.chefShotMeshes3D.set(p, mesh);
      }
      mesh.position.set(to3DX(p.x), Math.max(0.18, to3DY(p.y)), to3DZ(p.z || 0));
      if (p.kind === 'chef_cleaver') {
        mesh.rotation.z = -(p.angle || 0);
      } else {
        mesh.rotation.set(p.angle || 0, (p.angle || 0) * 0.7, 0);
        const sq = p.squashTimer > 0 ? (p.squashTimer / 0.14) * 0.3 : 0;
        mesh.scale.set(1 + sq, 1 - sq, 1 + sq);
      }
    }

    // 2. The cured cook
    activeSet.clear();
    const curedList = chefState.curedChefs;
    for (let i = 0; i < curedList.length; i++) activeSet.add(curedList[i]);
    for (const [m, rig] of this.curedChefRigs3D.entries()) {
      if (!activeSet.has(m) || m.isDead) {
        this.dynamicGroup.remove(rig.root);
        disposeHierarchy(rig.root, true);
        this.curedChefRigs3D.delete(m);
      }
    }
    for (let i = 0; i < curedList.length; i++) {
      const m = curedList[i];
      if (!m || m.isDead) continue;
      let rig = this.curedChefRigs3D.get(m);
      if (!rig) {
        rig = new ChefScorchRig3D();
        rig.setCuredMode(true);
        this.dynamicGroup.add(rig.root);
        this.curedChefRigs3D.set(m, rig);
      }
      rig.root.position.set(to3DX(m.x), Math.max(0, to3DY(m.y)), to3DZ(m.z || 0));
      rig.root.rotation.y = m.facing >= 0 ? Math.PI * 0.25 : -Math.PI * 0.25;
      rig.update({
        animTimer: m.age || 0,
        isCured: true,
        transformProgress: m.transformProgress,
        dt
      });
    }
  }

  createEnemyRig3D(enemy) {
    const resident = createCreatureRig(enemy);
    if (resident) return resident;
    if (enemy.type === 'chef_scorch') return new ChefScorchRig3D();
    if (enemy.type === 'long_error') return new LongErrorRig3D();
    if (enemy.type === 'old_tock') return new OldTockRig3D();
    if (enemy.type === 'light_sleeper') return new LightSleeperRig3D();
    if (enemy.type === 'foldwing') return new FoldwingRig3D();
    if (enemy.type === 'director_kaboom') return new DirectorKaboomRig3D();
    if (enemy.type === 'giant_cat') return new GiantCatRig3D();
    if (enemy.type === 'titan_boss') return new TitanRig3D();
    if (enemy.type === 'lucky_orb') return new LuckyOrbRig3D();
    if (enemy.isMercenary) {
      return new StickRig3D({
        color: enemy.color || '#1e293b',
        scale: enemy.scale || 1.24,
        isHollowHead: false,
        isZombie: false,
        isHunched: enemy.type === 'mercenary_primal',
        zombieType: enemy.type,
        weaponType: enemy.weaponType
      });
    }
    if (enemy.type === 'dark_lord') {
      return new StickRig3D({
        color: '#ff1744',
        scale: 1.32,
        isHollowHead: true,
        weaponType: 'vira_blades'
      });
    }
    if (enemy.type === 'king_orange') {
      return dressRig(new StickRig3D({
        color: '#cc6600',
        scale: 1.32,
        hasCrown: true,
        weaponType: 'staff'
      }), 'king_orange', () => enemy);
    }
    if (enemy.type === 'h4c3r') {
      return dressRig(new StickRig3D({
        color: '#89939c',
        scale: 1.34,
        isHollowHead: true,
        zombieType: 'h4c3r'
      }), 'h4c3r_boss', () => enemy);
    }
    if (enemy.type === 'nobody_boss') return new NobodyRig3D();
    if (enemy.type === 'victim_boss') {
      return new StickRig3D({
        color: '#94a3b8',
        scale: 1.24,
        isHollowHead: true,
        isZombie: false,
        zombieType: 'victim_boss'
      });
    }
    return new StickRig3D({
      color: enemy.color || '#2e7d32',
      scale: (enemy.scale || 1.0) * 0.98,
      isZombie: true,
      isHunched: true,
      officeTie: enemy.officeTie,
      zombieType: enemy.type
    });
  }

  syncTelegraphs3D() {
    const activeSources = this._scratchEntitySet;
    activeSources.clear();
    const extraMeshes = this._extraTelegraphMeshes || (this._extraTelegraphMeshes = new Map());
    const extraPool = this._extraTelegraphPool || (this._extraTelegraphPool = []);
    const extraListPool = this._extraListPool || (this._extraListPool = []);
    const arrivalBeacons = this._arrivalBeacons || (this._arrivalBeacons = new Map());
    const arrivalBeaconPool = this._arrivalBeaconPool || (this._arrivalBeaconPool = []);
    const afterimageGhosts = this._afterimageGhosts || (this._afterimageGhosts = new Map());
    const afterimageGhostPool = this._afterimageGhostPool || (this._afterimageGhostPool = []);
    const teleportRings = this._teleportRings || (this._teleportRings = new Map());
    const teleportRingPool = this._teleportRingPool || (this._teleportRingPool = []);
    const auxActiveSet = this._scratchAuxSet || (this._scratchAuxSet = new Set());
    const beaconActiveSet = this._scratchBeaconSet || (this._scratchBeaconSet = new Set());
    const ghostActiveSet = this._scratchGhostSet || (this._scratchGhostSet = new Set());
    const teleportActiveSet = this._scratchTeleportSet || (this._scratchTeleportSet = new Set());
    auxActiveSet.clear();
    beaconActiveSet.clear();
    ghostActiveSet.clear();
    teleportActiveSet.clear();

    const zombies = waves.zombies;
    const stageTime = this.stageManager?.stageTime || 0;

    for (let i = 0; i < zombies.length; i++) {
      const z = zombies[i];
      if (z.isDead) continue;

      // Sync idle/active glitch-step ghost before the telegraph skip so idle step ghosts render cleanly
      if (z.afterimageAlpha > 0.02) {
        ghostActiveSet.add(z);
        let ghost = afterimageGhosts.get(z);
        if (!ghost) {
          if (afterimageGhostPool.length > 0) {
            ghost = afterimageGhostPool.pop();
          } else {
            ghost = new THREE.Mesh(SHARED_AFTERIMAGE_GHOST_GEO, SHARED_AFTERIMAGE_GHOST_MAT);
          }
          if (!ghost.parent) this.dynamicGroup.add(ghost);
          ghost.visible = true;
          afterimageGhosts.set(z, ghost);
        }
        const ax = Number.isFinite(z.afterimageX) ? z.afterimageX : z.x;
        const ay = Number.isFinite(z.afterimageY) ? z.afterimageY : (z.y || 0);
        const alphaNorm = Math.min(1, z.afterimageAlpha);
        ghost.position.set(to3DX(ax), to3DY(ay), to3DZ(z.z || 0));
        ghost.scale.set(0.85 + 0.15 * alphaNorm, 0.75 + 0.25 * alphaNorm, 0.85 + 0.15 * alphaNorm);
      }

      // Dark Lord teleport destination ring (low-alpha) before telegraph skip
      if (z.type === 'dark_lord' && z.state === 'teleport' && Number.isFinite(z.teleportTargetX)) {
        teleportActiveSet.add(z);
        let tpRing = teleportRings.get(z);
        if (!tpRing) {
          if (teleportRingPool.length > 0) {
            tpRing = teleportRingPool.pop();
          } else {
            tpRing = new THREE.Mesh(SHARED_TELEGRAPH_GEO, SHARED_TELEPORT_RING_MAT);
          }
          if (!tpRing.parent) this.dynamicGroup.add(tpRing);
          tpRing.visible = true;
          teleportRings.set(z, tpRing);
        }
        tpRing.position.set(to3DX(z.teleportTargetX), 0.08, to3DZ(z.z || 0));
        tpRing.scale.setScalar(1.05 + Math.sin(stageTime * 16) * 0.12);
      }

      const isHeavyWindup = z.actionPhase === 'windup' && z.actionDuration > 0;
      const isBossTelegraph = z.isBoss && (
        z.state?.includes('windup') ||
        z.state?.includes('telegraph') ||
        z.state === 'command_windup' ||
        z.state === 'drop_windup' ||
        (z.type === 'chef_scorch' && z.state === 'stomp_leap')
      );
      if (!isHeavyWindup && !isBossTelegraph) continue;
      activeSources.add(z);

      let mesh = this.telegraphMeshes.get(z);
      if (!mesh) {
        if (this.telegraphMeshes.size >= 12) continue; // Strict cap of 12 active rings
        if (this.telegraphMeshPool.length > 0) {
          mesh = this.telegraphMeshPool.pop();
        } else {
          mesh = new THREE.Mesh(SHARED_TELEGRAPH_GEO, SHARED_TELEGRAPH_MAT);
        }
        if (!mesh.parent) this.dynamicGroup.add(mesh);
        mesh.visible = true;
        this.telegraphMeshes.set(z, mesh);
      }

      const isMultiDropState = z.dropXs !== undefined && (
        z.state === 'slam_windup' ||
        z.state === 'breath_windup' ||
        z.state === 'roots_windup' ||
        z.state === 'chunk_windup'
      );
      const isCommandWindup = z.state === 'command_windup' && z.commandXs !== undefined && z.commandXs.length > 0;
      const isPillarsWindup = z.state === 'pillars_windup' && z.pillarXs !== undefined && z.pillarXs.length > 0;
      const isBoxCrushWindup = z.type === 'victim_boss' && z.state === 'box_crush_windup';
      if (isBoxCrushWindup) {
        _boxCrushScratchXs[0] = z.x;
        _boxCrushScratchXs[1] = z.x - 165;
        _boxCrushScratchXs[2] = z.x + 165;
      }
      const multiXs = isMultiDropState
        ? z.dropXs
        : (isCommandWindup
          ? z.commandXs
          : (isPillarsWindup ? z.pillarXs : (isBoxCrushWindup ? _boxCrushScratchXs : null)));
      const blinkOrRollX = z.state === 'blink_windup'
        ? (Number.isFinite(z.rollTargetX) ? z.rollTargetX : (Number.isFinite(z.blinkTargetX) ? z.blinkTargetX : z.x))
        : z.rollTargetX;
      const tx = z.leapTargetX !== undefined && (z.actionKind?.includes('leap') || z.actionKind === 'cat_pounce' || z.actionKind === 'mercenary_lunge' || z.actionKind === 'chef_stomp')
        ? z.leapTargetX
        : (z.state === 'lasso_windup' && Number.isFinite(z.lassoTargetX)
          ? z.lassoTargetX
          : ((z.rollTargetX !== undefined || (z.state === 'blink_windup' && Number.isFinite(z.blinkTargetX))) &&
              (z.state === 'roll_windup' || z.state === 'swoop_windup' || z.state === 'ranged_windup' || z.state === 'charge_windup' || z.state === 'blink_windup')
            ? blinkOrRollX
            : (multiXs ? multiXs[0] : z.x)));
      const z3 = to3DZ(z.z || 0);
      mesh.position.set(to3DX(tx), 0.08, z3);

      let ringScale;
      if (isHeavyWindup) {
        // Match the real hit radius (ring outer radius is ~109 world units) and grow as the hit nears.
        const progress = getWindupProgress(z) ?? 0;
        ringScale = (getHeavyActionRadius(z) / 109) * (0.6 + 0.4 * progress);
      } else {
        ringScale = 1.45 * (0.85 + Math.sin(stageTime * 14) * 0.15);
      }
      mesh.scale.setScalar(ringScale);

      // Extra pooled rings for multi-spot windups (dropXs[1..2], commandXs[1..], pillarXs[1..2], box_crush_windup)
      if (multiXs && multiXs.length > 1) {
        auxActiveSet.add(z);
        let extraList = extraMeshes.get(z);
        if (!extraList) {
          extraList = extraListPool.length > 0 ? extraListPool.pop() : [];
          extraMeshes.set(z, extraList);
        }
        const neededExtra = multiXs.length - 1;
        while (extraList.length < neededExtra) {
          let em;
          if (extraPool.length > 0) {
            em = extraPool.pop();
          } else {
            em = new THREE.Mesh(SHARED_TELEGRAPH_GEO, SHARED_TELEGRAPH_MAT);
          }
          if (!em.parent) this.dynamicGroup.add(em);
          em.visible = true;
          extraList.push(em);
        }
        while (extraList.length > neededExtra) {
          const em = extraList.pop();
          em.visible = false;
          if (extraPool.length < 24) {
            extraPool.push(em);
          } else {
            this.dynamicGroup.remove(em);
            disposeHierarchy(em, true);
          }
        }
        for (let j = 0; j < neededExtra; j++) {
          const em = extraList[j];
          const dxVal = multiXs[j + 1];
          if (!Number.isFinite(dxVal)) {
            em.visible = false;
            continue;
          }
          em.visible = true;
          em.position.set(to3DX(dxVal), 0.08, z3);
          em.scale.setScalar(ringScale);
        }
      }

      // Thin low-alpha vertical arrival beacon during LongErrorBoss / NobodyBoss blink_windup ONLY
      if ((z.type === 'long_error' || z.type === 'nobody_boss') && z.state === 'blink_windup') {
        const arrivalX = Number.isFinite(z.rollTargetX) ? z.rollTargetX : z.blinkTargetX;
        if (Number.isFinite(arrivalX)) {
          beaconActiveSet.add(z);
          let beacon = arrivalBeacons.get(z);
          if (!beacon) {
            if (arrivalBeaconPool.length > 0) {
              beacon = arrivalBeaconPool.pop();
            } else {
              beacon = new THREE.Mesh(SHARED_ARRIVAL_BEACON_GEO, SHARED_ARRIVAL_BEACON_MAT);
            }
            if (!beacon.parent) this.dynamicGroup.add(beacon);
            beacon.visible = true;
            arrivalBeacons.set(z, beacon);
          }
          beacon.position.set(to3DX(arrivalX), 0, z3);
          const p = z.getActionRenderPhase?.() || 0;
          beacon.scale.set(1.0 - p * 0.25, 0.85 + p * 0.2, 1.0 - p * 0.25);
        }
      }
    }

    for (const [src, mesh] of this.telegraphMeshes.entries()) {
      if (!activeSources.has(src)) {
        mesh.visible = false;
        if (this.telegraphMeshPool.length < 12) {
          this.telegraphMeshPool.push(mesh);
        } else {
          this.dynamicGroup.remove(mesh);
          disposeHierarchy(mesh, true);
        }
        this.telegraphMeshes.delete(src);
      }
    }

    for (const [src, list] of extraMeshes.entries()) {
      if (!auxActiveSet.has(src)) {
        for (let j = 0; j < list.length; j++) {
          const em = list[j];
          em.visible = false;
          if (extraPool.length < 24) {
            extraPool.push(em);
          } else {
            this.dynamicGroup.remove(em);
            disposeHierarchy(em, true);
          }
        }
        list.length = 0;
        extraListPool.push(list);
        extraMeshes.delete(src);
      }
    }

    for (const [src, beacon] of arrivalBeacons.entries()) {
      if (!beaconActiveSet.has(src)) {
        beacon.visible = false;
        if (arrivalBeaconPool.length < 8) {
          arrivalBeaconPool.push(beacon);
        } else {
          this.dynamicGroup.remove(beacon);
          disposeHierarchy(beacon, true);
        }
        arrivalBeacons.delete(src);
      }
    }

    for (const [src, ghost] of afterimageGhosts.entries()) {
      if (!ghostActiveSet.has(src)) {
        ghost.visible = false;
        if (afterimageGhostPool.length < 8) {
          afterimageGhostPool.push(ghost);
        } else {
          this.dynamicGroup.remove(ghost);
          disposeHierarchy(ghost, true);
        }
        afterimageGhosts.delete(src);
      }
    }

    for (const [src, tpRing] of teleportRings.entries()) {
      if (!teleportActiveSet.has(src)) {
        tpRing.visible = false;
        if (teleportRingPool.length < 8) {
          teleportRingPool.push(tpRing);
        } else {
          this.dynamicGroup.remove(tpRing);
          disposeHierarchy(tpRing, true);
        }
        teleportRings.delete(src);
      }
    }
  }

  syncAllies3D(dt = 0.016) {
    const activeSet = this._scratchEntitySet;
    activeSet.clear();
    const activeAllies = allies.activeAllies || [];
    for (let i = 0; i < activeAllies.length; i++) activeSet.add(activeAllies[i]);
    for (const [ally, rig] of this.allyRigs.entries()) {
      if (!activeSet.has(ally)) {
        this.dynamicGroup.remove(rig.root);
        disposeHierarchy(rig.root, true);
        this.allyRigs.delete(ally);
      }
    }
    const allyColors = {
      red: '#ff3344',
      blue: '#2299ff',
      yellow: '#ffcc00',
      green: '#33dd66',
      chosen: '#0a0a0a',
      purple: '#9333ea',
      king: '#cc6600', // as in 2D and in his portrait: darker than Orange
      h4c3r: '#22b8c9'
    };
    for (const ally of activeAllies) {
      let rig = this.allyRigs.get(ally);
      if (!rig) {
        rig = new StickRig3D({
          color: allyColors[ally.type] || '#ff3344',
          scale: ally.type === 'king' ? 1.18 : (ally.type === 'chosen' ? 1.08 : 1.02),
          isHollowHead: ally.type === 'chosen' || ally.type === 'h4c3r',
          hasCrown: ally.type === 'king',
          hasPaperWings: ally.type === 'purple',
          weaponType: ally.type === 'king' ? 'staff' : null
        });
        dressRig(rig, ally.type);
        rig.root.rotation.order = 'YXZ';
        this.dynamicGroup.add(rig.root);
        this.allyRigs.set(ally, rig);
      }
      const allyZ = (this.player.z || 0) - (ally.type === 'purple' ? 28 : 45);
      rig.root.position.set(to3DX(ally.x), to3DY(ally.y), to3DZ(allyZ));
      rig.root.rotation.y = ally.facing >= 0 ? Math.PI / 2 : -Math.PI / 2;
      const targetPitch = ally.type === 'purple' && ally.pose === 'paper_glide'
        ? Math.max(-0.8, Math.min(0.8, (ally.pitchAngle || 0) * 0.72))
        : 0;
      rig.root.rotation.x += (targetPitch - rig.root.rotation.x) * Math.min(1, dt * 16);
      rig.update({
        pose: ally.pose || 'idle',
        animTimer: ally.timer || 0,
        isHurt: ally.isHurt,
        isAwakened: false,
        wingSpread: ally.type === 'purple' ? ally.wingSpread : null,
        dt
      });
      if (ally.type === 'purple' && ally.pose === 'paper_glide' && Math.random() < 0.35) {
        this.spawnVoxelBurst(ally.x - ally.facing * 20, ally.y - 28, allyZ, '#d8b4fe', 1);
      }
    }

    // Yellow Turrets
    const turretSet = this._scratchEntitySet;
    turretSet.clear();
    const turrets = allies.turrets || [];
    for (let i = 0; i < turrets.length; i++) turretSet.add(turrets[i]);
    for (const [t, mesh] of this.turretMeshes.entries()) {
      if (!turretSet.has(t) || t.isDead) {
        this.dynamicGroup.remove(mesh);
        disposeHierarchy(mesh, true);
        this.turretMeshes.delete(t);
      }
    }
    for (const t of turrets) {
      if (t.isDead) continue;
      let mesh = this.turretMeshes.get(t);
      if (!mesh) {
        mesh = createTurretMesh3D();
        this.dynamicGroup.add(mesh);
        this.turretMeshes.set(t, mesh);
      }
      mesh.position.set(to3DX(t.x), to3DY(t.y), to3DZ(this.player.z || 0));
    }

    // Animator Cursor
    if (allies.activeCursors.length > 0) {
      const c = allies.activeCursors[0];
      this.cursorGroup3D.visible = true;
      const cz = c.targetZombie?.z || 0;
      this.cursorGroup3D.position.set(to3DX(c.x), to3DY(c.y), to3DZ(cz));
      this.cursorSelectBox.visible = Boolean(c.isSelecting);
    } else {
      this.cursorGroup3D.visible = false;
    }
  }

  syncProjectilesAndProps3D() {
    // 1. Sketch Blocks
    const sketchBlocks = projectiles.sketchBlocks || [];
    const blockSet = this._scratchEntitySet;
    blockSet.clear();
    for (let i = 0; i < sketchBlocks.length; i++) blockSet.add(sketchBlocks[i]);
    for (const [b, mesh] of this.sketchBlockMeshes.entries()) {
      if (!blockSet.has(b)) {
        this.dynamicGroup.remove(mesh);
        disposeHierarchy(mesh, true);
        this.sketchBlockMeshes.delete(b);
      }
    }
    for (let i = 0; i < sketchBlocks.length; i++) {
      const b = sketchBlocks[i];
      if (b.z === undefined) b.z = this.player.z || 0;
      let mesh = this.sketchBlockMeshes.get(b);
      if (!mesh) {
        const w = (b.width || 65) * WORLD_TO_3D;
        const h = (b.height || 65) * WORLD_TO_3D;
        const skTexKey = b.texKey || (
          this.creativeMode
            ? (this.getHudElement('creative-block-select')?.value || 'button_box')
            : (b.type === 'ink_stone' ? 'ink_stone' : 'sketch_block')
        );
        b.texKey = skTexKey;
        let skMat = _sharedSketchMats.get(skTexKey);
        if (!skMat) {
          skMat = new THREE.MeshStandardMaterial({
            map: getVoxelTexture(skTexKey),
            roughness: skTexKey === 'lava' ? 0.25 : 0.4,
            metalness: skTexKey === 'gold_bars' ? 0.55 : 0.15
          });
          skMat.isShared = true;
          _sharedSketchMats.set(skTexKey, skMat);
        }
        mesh = new THREE.Mesh(SHARED_SKETCH_BLOCK_GEO, skMat);
        mesh.scale.set(w, h, w);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.dynamicGroup.add(mesh);
        this.sketchBlockMeshes.set(b, mesh);
      }
      mesh.position.set(to3DX(b.x), to3DY(b.y - (b.height || 65) / 2), to3DZ(b.z));
    }

    // 2. Projectiles (Anvils, ViraBots, Pencils, Javelins, Thrown Zombies, Acid, Notes)
    const allProjs = projectiles.projectiles || [];
    const projSet = this._scratchEntitySet;
    projSet.clear();
    for (let i = 0; i < allProjs.length; i++) projSet.add(allProjs[i]);
    for (const [p, mesh] of this.projectileMeshes.entries()) {
      if (!projSet.has(p) || p.isDead || p.pendingRemoval) {
        this.dynamicGroup.remove(mesh);
        disposeHierarchy(mesh, true);
        this.projectileMeshes.delete(p);
      }
    }
    for (let i = 0; i < allProjs.length; i++) {
      const p = allProjs[i];
      if (p.isDead || p.pendingRemoval || p.type === 'doom_laser') continue;
      if (p.z === undefined) p.z = this.player.z || 0;
      let mesh = this.projectileMeshes.get(p);
      if (!mesh) {
        if (p.type === 'anvil') {
          if (!_sharedAnvilMat) {
            _sharedAnvilMat = new THREE.MeshStandardMaterial({
              map: getVoxelTexture('anvil_iron'),
              metalness: 0.7,
              roughness: 0.3
            });
            _sharedAnvilMat.isShared = true;
          }
          mesh = new THREE.Group();
          const base = new THREE.Mesh(SHARED_ANVIL_BASE_GEO, _sharedAnvilMat);
          base.position.y = 0.25;
          const neck = new THREE.Mesh(SHARED_ANVIL_NECK_GEO, _sharedAnvilMat);
          neck.position.y = 0.8;
          const top = new THREE.Mesh(SHARED_ANVIL_TOP_GEO, _sharedAnvilMat);
          top.position.y = 1.45;
          mesh.add(base, neck, top);
        } else if (p.type === 'virabot') {
          mesh = createViraBotMesh3D();
        } else if (p.type === 'pencil' || p.type === 'javelin' || p.type === 'ex_javelin') {
          mesh = buildVoxelWeaponMesh('pencil');
          mesh.rotation.z = -Math.PI / 2;
          if (p.type !== 'pencil') mesh.scale.setScalar(1.45);
        } else if (p.type === 'thrown_zombie') {
          const rig = new StickRig3D({ color: '#2e7d32', scale: 0.9, isZombie: true });
          mesh = rig.root;
        } else {
          const colorKey = typeof p.color === 'string' ? p.color : (typeof p.color === 'number' ? `#${p.color.toString(16).padStart(6, '0')}` : '#76ff03');
          let mat = this.projectileMaterialCache.get(colorKey);
          if (!mat) {
            mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(colorKey) });
            mat.isShared = true;
            this.projectileMaterialCache.set(colorKey, mat);
          }
          mesh = new THREE.Mesh(SHARED_PROJECTILE_SPHERE_GEO, mat);
        }
        this.dynamicGroup.add(mesh);
        this.projectileMeshes.set(p, mesh);
      }
      mesh.position.set(to3DX(p.x), Math.max(0.05, to3DY(p.y)), to3DZ(p.z));
      if (p.type === 'thrown_zombie') {
        mesh.rotation.z += 0.25;
      }
    }

    // 3. Floor Acid Hazards & Command Pillars
    const hazList = projectiles.hazards || [];
    const hazSet = this._scratchEntitySet;
    hazSet.clear();
    for (let i = 0; i < hazList.length; i++) hazSet.add(hazList[i]);
    for (const [h, mesh] of this.hazardMeshes.entries()) {
      if (!hazSet.has(h) || h.pendingRemoval) {
        this.dynamicGroup.remove(mesh);
        disposeHierarchy(mesh, true);
        this.hazardMeshes.delete(h);
      }
    }
    for (let i = 0; i < hazList.length; i++) {
      const h = hazList[i];
      if (h.pendingRemoval) continue;
      if (h.z === undefined) h.z = this.player.z || 0;
      let mesh = this.hazardMeshes.get(h);
      if (!mesh) {
        const r = Math.max(0.9, (h.radius || 45) * WORLD_TO_3D);
        const colorKey = typeof h.color === 'string' ? h.color : (typeof h.color === 'number' ? `#${h.color.toString(16).padStart(6, '0')}` : '#76ff03');
        let mat = this.hazardMaterialCache.get(colorKey);
        if (!mat) {
          mat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(colorKey),
            transparent: true,
            opacity: 0.65
          });
          mat.isShared = true;
          this.hazardMaterialCache.set(colorKey, mat);
        }
        mesh = new THREE.Mesh(SHARED_HAZARD_CYLINDER_GEO, mat);
        mesh.scale.set(r, 1, r);
        this.dynamicGroup.add(mesh);
        this.hazardMeshes.set(h, mesh);
      }
      mesh.position.set(to3DX(h.x), 0.08, to3DZ(h.z));
    }

    // 4. Collectible Ink Drops (3D Glowing Cubes/Crystals)
    const inkList = combat.inkDrops || [];
    const inkSet = this._scratchEntitySet;
    inkSet.clear();
    for (let i = 0; i < inkList.length; i++) inkSet.add(inkList[i]);
    for (const [orb, mesh] of this.inkMeshes.entries()) {
      if (!inkSet.has(orb)) {
        this.dynamicGroup.remove(mesh);
        disposeHierarchy(mesh, true);
        this.inkMeshes.delete(orb);
      }
    }
    for (let i = 0; i < inkList.length; i++) {
      const orb = inkList[i];
      if (orb.z === undefined) orb.z = (this.player.z || 0) * 0.6;
      let mesh = this.inkMeshes.get(orb);
      if (!mesh) {
        mesh = new THREE.Mesh(SHARED_INK_DROP_GEO, SHARED_INK_DROP_MAT);
        this.dynamicGroup.add(mesh);
        this.inkMeshes.set(orb, mesh);
      }
      mesh.position.set(to3DX(orb.x), Math.max(0.4, to3DY(orb.y)), to3DZ(orb.z));
      mesh.rotation.y += 0.08;
    }
  }

  updateCamera3D(dt) {
    const mode = CAMERA_MODES[this.cameraModeIndex];
    const px = to3DX(this.player.x);
    const py = to3DY(this.player.y);
    const pz = to3DZ(this.player.z || 0);

    const shakeX = (this.camera2D.shakeOffsetX || 0) * 0.018;
    const shakeY = (this.camera2D.shakeOffsetY || 0) * 0.018;

    // Hit zoom-punch pulls the camera in a touch (the 2D camera already does this).
    const zoomPunch = Math.max(-0.1, Math.min(0.1, this.camera2D.zoomPunch || 0));
    const motion = this.comboCam;
    const stride = motion?.stride || 0;
    const depth = motion?.depth || 0;
    const speed = motion?.speed || 0;
    const punch = motion?.punch || 0;
    let camDistZ = (mode === 'ISOMETRIC_3D' ? 17.5 : (mode === 'SIDE_25D' ? 15.5 : 14.8)) *
      (1 - zoomPunch * 1.5 + speed * 0.075 - punch * 0.065);
    const halfFovRad = (CAMERA_BASE_FOV * Math.PI) / 360;
    // Two players, one screen: stand between them, and step back until both are in it.
    const mate = this.mega?.p2?.active ? this.mega.p2 : null;
    const mateX = mate ? to3DX(mate.x) : px;
    if (mate) camDistZ = Math.max(camDistZ, (Math.abs(mateX - px) * 0.5 + 3.4) / (Math.tan(halfFovRad) * (this.camera3D.aspect || 1.6)));
    camDistZ = Math.max(camDistZ, SEEN_ASIDE / (Math.tan(halfFovRad) * (this.camera3D.aspect || 1.6))); // upright screens
    const halfHeight = camDistZ * Math.tan(halfFovRad);
    const halfWidth = halfHeight * (this.camera3D.aspect || 1.6);

    // Keep player always in the center horizontally, unless right next to the left/right walls (±28.82),
    // while guaranteeing the full figure + weapon stays well inside the viewport.
    const arenaMaxX = to3DX(980); // 28.8235
    const maxWallOffset = Math.min(3.6, Math.max(1.2, halfWidth - 2.4));
    const wallStopX = arenaMaxX - maxWallOffset;
    // A small lead in the facing direction shows more of what is ahead.
    const leadX = (this.player.facing >= 0 ? 1 : -1) * 0.6 + stride * 0.92;
    const camX = Math.max(-wallStopX, Math.min(wallStopX, mate ? (px + mateX) * 0.5 : px + leadX));

    // Frame vertically at the stick figure's midpoint (py + 1.15) so the full figure
    // from feet (py + 0) to head (py + 2.4) is always centered and completely visible.
    const centerY = (mate ? (py + to3DY(mate.y)) * 0.5 : py) + 1.15;

    _camLookTarget.set(camX, centerY, pz + depth * 0.94);
    if (punch) {
      const hit = motion.impact;
      _camLookTarget.x += (to3DX(hit.x) - camX) * 0.22 * punch;
      _camLookTarget.z += (to3DZ(hit.z) - pz) * 0.22 * punch;
    }

    if (mode === 'ISOMETRIC_3D') {
      _camDesiredPos.set(camX, centerY + 7.2, pz + camDistZ);
    } else if (mode === 'SIDE_25D') {
      _camDesiredPos.set(camX, centerY + 1.1, pz + camDistZ);
    } else {
      // CHASE_3D (Default 3D Arena Brawler Camera)
      _camDesiredPos.set(camX - stride * 0.95, centerY + 2.8 + speed * 0.55 - punch * 0.48, pz + camDistZ);
    }

    // Frame-rate-independent smoothing; vertical follow is softer mid-air so jumps don't bob the view.
    const kx = 1 - Math.exp(-12 * dt);
    const kz = 1 - Math.exp(-16 * dt);
    const ky = 1 - Math.exp(-(this.player.isGrounded === false ? 6 : 16) * dt);
    if (!this.currentLookTarget) {
      this.currentLookTarget = _camLookTarget.clone();
      this.camSmoothPos = _camDesiredPos.clone();
    } else {
      if (!this.camSmoothPos) this.camSmoothPos = _camDesiredPos.clone();
      this.camSmoothPos.x += (_camDesiredPos.x - this.camSmoothPos.x) * kx;
      this.camSmoothPos.y += (_camDesiredPos.y - this.camSmoothPos.y) * ky;
      this.camSmoothPos.z += (_camDesiredPos.z - this.camSmoothPos.z) * kz;
      this.currentLookTarget.x += (_camLookTarget.x - this.currentLookTarget.x) * kx;
      this.currentLookTarget.y += (_camLookTarget.y - this.currentLookTarget.y) * ky;
      this.currentLookTarget.z += (_camLookTarget.z - this.currentLookTarget.z) * kz;
    }
    // Combo cam: blend toward a low shot beside the fighters. The follow camera keeps
    // running underneath, so the swing back lands exactly where it would have been.
    _camFinalPos.copy(this.camSmoothPos);
    _camFinalLook.copy(this.currentLookTarget);
    let fov = CAMERA_BASE_FOV;
    const comboBlend = this.comboCam?.blend || 0;
    if (comboBlend > 0) {
      const shot = this.comboCam.shot;
      const hero = shot.player || this.player;
      const foe = shot.target || null; // a defeated enemy's rig is gone, but its last position still frames the shot
      // One reusable input object, refilled each frame (no per-frame literal).
      const camInput = comboCamInput3D;
      camInput.px = to3DX(hero.x + (shot.strike?.dx || 0));
      camInput.py = to3DY(hero.y);
      camInput.pz = to3DZ(hero.z || 0);
      camInput.tx = foe ? to3DX(foe.x) : null;
      camInput.ty = foe ? to3DY(foe.y) : null;
      camInput.tz = foe ? to3DZ(foe.z || 0) : null;
      camInput.th = foe?.height ? to3DX(foe.height) : null; // world units to 3D (same scale on every axis)
      camInput.aspect = this.camera3D.aspect;
      const pose = getComboCamPose3D(this.comboCam, camInput, COMBO_CAM_BOUNDS_3D);
      // Rise over any platform or stage toy between the low camera and whoever the shot frames.
      pose.y += getComboCamSubjectLift3D(pose, camInput, this.collectComboCamOccluders());
      // Glide between framings (a target leaving range, a lift) instead of cutting.
      const eased = easeComboCamPose(shot, pose, dt);
      pose.x = eased.x;
      pose.y = eased.y;
      pose.z = eased.z;
      pose.lookX = eased.lookX;
      pose.lookY = eased.lookY;
      pose.lookZ = eased.lookZ;
      pose.fov = eased.fov;
      _camFinalPos.x += (pose.x - _camFinalPos.x) * comboBlend;
      _camFinalPos.y += (pose.y - _camFinalPos.y) * comboBlend;
      _camFinalPos.z += (pose.z - _camFinalPos.z) * comboBlend;
      _camFinalLook.x += (pose.lookX - _camFinalLook.x) * comboBlend;
      _camFinalLook.y += (pose.lookY - _camFinalLook.y) * comboBlend;
      _camFinalLook.z += (pose.lookZ - _camFinalLook.z) * comboBlend;
      fov += (pose.fov - fov) * comboBlend;
    }
    if (Math.abs(this.camera3D.fov - fov) > 0.01) {
      this.camera3D.fov = fov;
      this.camera3D.updateProjectionMatrix();
    }
    // Shake rides on top of the smoothed camera so smoothing never swallows it.
    this.camera3D.position.set(_camFinalPos.x + shakeX, _camFinalPos.y + shakeY, _camFinalPos.z);
    _camLookTarget.set(_camFinalLook.x + shakeX, _camFinalLook.y + shakeY, _camFinalLook.z);
    this.camera3D.lookAt(_camLookTarget);
  }

  /** Platform and block boxes (3D units) that could hide the player from the combo cam. */
  collectComboCamOccluders() {
    const out = _comboOccluders;
    let n = 0;
    const platforms = this.getAllActivePlatforms?.() || [];
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (!p || p.broken || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      const box = out[n] || (out[n] = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 });
      const halfW = (p.width || 0) * 0.5;
      const halfD = (p.depth3d !== undefined ? p.depth3d : (p.isCreativeBlock ? 68 : 170)) * 0.5;
      const z = Number.isFinite(p.z3d) ? p.z3d : (p.z || 0);
      box.minX = to3DX(p.x - halfW);
      box.maxX = to3DX(p.x + halfW);
      box.minY = to3DY(p.y) - 0.3; // slab underside (and a little trim below it)
      box.maxY = to3DY(p.y - (p.height || 20));
      box.minZ = to3DZ(z - halfD);
      box.maxZ = to3DZ(z + halfD);
      n++;
    }
    // Stage toys stand in the fighters' lane (the Tide Chime sits at centre stage), so the
    // low shot rises over them too.
    const toys = this.mega?.stageToys;
    if (toys) {
      for (let i = 0; i < toys.length; i++) {
        const toy = toys[i];
        if (!toy || !Number.isFinite(toy.x)) continue;
        const box = out[n] || (out[n] = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 });
        const cx = to3DX(toy.x);
        const cz = to3DZ(toy.z || 0);
        let halfX = 1.1;
        let height = toy.kind === 'app_sift_chime' ? 2.6 : 1.5;
        let halfZ = 0.65;
        if (toy.kind === 'slime_pad') {
          halfX = (toy.width || 88) * WORLD_TO_3D * 0.5;
          height = (toy.height || 22) * WORLD_TO_3D;
          halfZ = (toy.depth || 75) * WORLD_TO_3D * 0.5;
        } else if (toy.kind === 'wagon') {
          halfX = 0.95;
          height = 1.05;
        }
        const baseY = to3DY(toy.y || 0);
        box.minX = cx - halfX;
        box.maxX = cx + halfX;
        box.minY = baseY;
        box.maxY = baseY + height;
        box.minZ = cz - halfZ;
        box.maxZ = cz + halfZ;
        n++;
      }
    }
    out.length = n;
    return out;
  }

  syncPlayerShadow(overFloor, p = this.player, blob = this.playerShadowBlob) {
    blob.visible = false;
    if (p.isDead || p.y > this.groundY + 2) return;

    // Reuse the existing disc. Even over a hole, a platform beneath the feet
    // can catch the jump. A platform in another depth lane cannot.
    let surface = overFloor ? this.groundY : Infinity;
    const platforms = this.getAllActivePlatforms();
    const blocks = projectiles.sketchBlocks;
    for (let i = 0; i < platforms.length + blocks.length; i++) {
      const b = i < platforms.length ? platforms[i] : blocks[i - platforms.length];
      if (!b || b.broken) continue;
      const top = b.y - (b.height || 60);
      if (top < p.y - 1 || top >= surface) continue;
      if (isEntityInsidePlatformXZ(p.x, p.z || 0, 0, 0, b)) surface = top;
    }
    const line = pencil.under(p);
    if (line !== null && line < surface) surface = line;
    if (!Number.isFinite(surface)) return;
    const lift = Math.min(1, Math.max(0, surface - p.y) / 260);
    blob.visible = true;
    blob.position.set(to3DX(p.x + (this.comboCam?.shot?.strike?.dx || 0)), to3DY(surface) + 0.04, to3DZ(p.z || 0));
    blob.scale.setScalar(1 - 0.45 * lift);
    blob.material.opacity = 0.42 - 0.25 * lift;
  }

  projectWorldToOverlay(wx, wy, wz = 0, target = _screenPoint) {
    const x3d = to3DX(wx);
    const y3d = to3DY(wy);
    const z3d = to3DZ(wz);
    _scratchProj.set(x3d, y3d, z3d);

    let dist = 16.0;
    let visible = true;
    if (this.camera3D) {
      dist = this.camera3D.position.distanceTo(_scratchProj);
      _scratchProj.project(this.camera3D);
      // Behind-camera frustum culling: In Three.js NDC, z > 1.0 or z < -1.0
      if (_scratchProj.z > 1.0 || _scratchProj.z < -1.0) {
        visible = false;
      }
    }

    const width = this.viewportWidth || (this.overlayCanvas ? this.overlayCanvas.clientWidth : 0) || (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const height = this.viewportHeight || (this.overlayCanvas ? this.overlayCanvas.clientHeight : 0) || (typeof window !== 'undefined' ? window.innerHeight : 720);
    target.x = (_scratchProj.x * 0.5 + 0.5) * width;
    target.y = (-_scratchProj.y * 0.5 + 0.5) * height;
    target.zDepth = _scratchProj.z;
    target.visible = visible;
    target.scale = Math.max(0.65, Math.min(1.35, 16.0 / (dist || 16.0)));
    return target;
  }

  render(dt = 0.016) {
    if (this.hudSyncTimer >= 0.05 || this.state !== 'PLAYING') {
      this.syncHUD();
      this.hudSyncTimer %= 0.05;
    }

    if (this.state !== 'PLAYING') this.comboCam?.cancel();
    syncComboLetterbox(this.comboLetterbox, this.comboCam);

    // 1. Render 3D WebGL Scene
    this.sync3DScene(dt);
    this.renderer.render(this.scene, this.camera3D);

    // 2. Render 2D Comic Overlay (Speech Bubbles, Floating Damage Text, Indicators)
    const ctx = this.ctx;
    const width = this.viewportWidth || (this.overlayCanvas ? this.overlayCanvas.clientWidth : 0) || (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const height = this.viewportHeight || (this.overlayCanvas ? this.overlayCanvas.clientHeight : 0) || (typeof window !== 'undefined' ? window.innerHeight : 720);
    ctx.clearRect(0, 0, width, height);

    const cameraAdapter = this.cameraAdapter;
    drawImpactFlash(ctx, this.juice, width, height);
    drawFootwork(ctx, this.player, this);
    drawStrikeArt(ctx, this.comboCam?.impact, this);

    // Draw floating damage numbers, text banners, & comic KABOOM popups projected in 3D
    ctx.save();
    // "!" over ordinary enemies winding up an attack, so threats read at a glance in a crowd.
    const alertZombies = waves.zombies;
    for (let i = 0; i < alertZombies.length; i++) {
      const z = alertZombies[i];
      if (!isWindingUp(z)) continue;
      const screen = this.projectWorldToOverlay(z.x, z.y - (z.height || 60) - 26, z.z || 0);
      if (screen.visible === false) continue;
      drawWindupAlert(ctx, screen.x, screen.y, getWindupProgress(z) ?? 0, Math.max(0.7, Math.min(1.4, screen.scale || 1)));
    }
    // Virabots aiming a dart (installVirabotAim)
    const alertShots = projectiles.projectiles;
    for (let i = 0; i < alertShots.length; i++) {
      const p = alertShots[i];
      if (p.type !== 'virabot' || !isWindingUp(p)) continue;
      const screen = this.projectWorldToOverlay(p.x, p.y - (p.height || 30) - 16, p.z || 0);
      if (screen.visible === false) continue;
      drawWindupAlert(ctx, screen.x, screen.y, getWindupProgress(p) ?? 0, 0.8 * Math.max(0.7, Math.min(1.4, screen.scale || 1)));
    }
    // Hit numbers and popups carry the lane of whoever they were spawned on
    // (installHitTextDepth); banners have none, so they use the player's lane under the combo cam.
    const overlayTextZ = (this.comboCam?.blend || 0) > 0 ? (this.player?.z || 0) : 0;
    const damageTexts = particles.damageTexts;
    if (damageTexts) {
      for (let i = 0; i < damageTexts.length; i++) {
        const ft = damageTexts[i];
        if (ft.isBanner && this.comboCam?.blend > 0.05) continue;
        const screen = this.projectWorldToOverlay(ft.x, ft.y, Number.isFinite(ft.z) ? ft.z : overlayTextZ);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / (ft.maxLife || 1)));
        ctx.font = ft.isBanner
          ? (width < 480 ? OVERLAY_BANNER_FONT_SMALL : OVERLAY_BANNER_FONT)
          : (ft.isCrit ? "900 18px 'Bungee', Impact, sans-serif" : "bold 15px 'Trebuchet MS', sans-serif");
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 4;
        ctx.fillStyle = ft.color || '#ffffff';
        // Banners slide in from the screen edge; maxWidth squeezes one wider than the screen.
        if (ft.isBanner) {
          const half = Math.min(width / 2, ctx.measureText(ft.text).width / 2 + 8);
          const bannerX = Math.max(half, Math.min(width - half, screen.x));
          ctx.strokeText(ft.text, bannerX, screen.y, width - 16);
          ctx.fillText(ft.text, bannerX, screen.y, width - 16);
        } else {
          ctx.strokeText(ft.text, screen.x, screen.y);
          ctx.fillText(ft.text, screen.x, screen.y);
        }
        ctx.restore();
      }
    }
    const comicPopups = particles.comicPopups;
    if (comicPopups && !(this.comboCam?.blend > 0.05)) {
      for (let i = 0; i < comicPopups.length; i++) {
        const pop = comicPopups[i];
        const screen = this.projectWorldToOverlay(pop.x, pop.y, Number.isFinite(pop.z) ? pop.z : overlayTextZ);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, pop.life / (pop.maxLife || 0.7)));
        ctx.font = "900 28px 'Bungee', Impact, sans-serif";
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 5;
        ctx.fillStyle = pop.color || '#ffea00';
        ctx.strokeText(pop.text || 'KABOOM!', screen.x, screen.y);
        ctx.fillText(pop.text || 'KABOOM!', screen.x, screen.y);
        ctx.restore();
      }
    }
    ctx.restore();

    // Stage toy consoles: their name while ready, a countdown while cooling (cached strings).
    const overlayToys = this.mega?.stageToys;
    if (overlayToys && overlayToys.length && !((this.comboCam?.blend || 0) > 0.05)) {
      ctx.save();
      ctx.font = TOY_LABEL_FONT;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#020617';
      for (let i = 0; i < overlayToys.length; i++) {
        const toy = overlayToys[i];
        if (!toy || !toy.label || !toy.kind || !toy.kind.startsWith('app_')) continue;
        const scr = this.projectWorldToOverlay(toy.x, (toy.y || 0) - 112, toy.z || 0);
        if (!scr.visible) continue;
        const cooling = (toy.cooldown || 0) > 0;
        const text = cooling ? getCooldownLabel(toy.cooldown) : toy.label;
        ctx.fillStyle = cooling ? '#94a3b8' : '#f8fafc';
        ctx.strokeText(text, scr.x, scr.y);
        ctx.fillText(text, scr.x, scr.y);
      }
      ctx.restore();
    }

    // Trophy Room Rematch Prompt & Player 2 Overhead Tag in 3D Overlay
    if (this.mega?.nearbyTrophyBoss) {
      const m = this.mega.nearbyTrophyBoss;
      const scr = this.projectWorldToOverlay(m.x, this.groundY + m.y - 145, 0);
      if (scr.visible) {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        const wide = (this.mega.nearbyTrophyPrompt || TROPHY_PROMPT_FALLBACK).length * 7.3 + 26;
        ctx.fillRect(scr.x - wide / 2, scr.y - 16, wide, 30);
        ctx.strokeRect(scr.x - wide / 2, scr.y - 16, wide, 30);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(this.mega.nearbyTrophyPrompt || TROPHY_PROMPT_FALLBACK, scr.x, scr.y + 3);
        ctx.restore();
      }
    }
    if (this.mega?.p2?.active) {
      this.mega.team.heroes(this.player).forEach((hero, at) => {
        const down = hero.isDead && hero.deathTimer <= 0;
        if (hero.isDead && (!down || !this.mega.team.coop)) return;
        const scr = this.projectWorldToOverlay(hero.x, hero.y - (down ? 58 : 98), hero.z || 0);
        if (!scr.visible) return;
        if (down) drawHelpRing(ctx, hero, scr.x, scr.y);
        else drawTag(ctx, `P${at + 1}`, hero.renderer.color, scr.x, scr.y, hero.hp / hero.maxHp);
      });
    }

    // Edge arrows assume the usual front view, so they sit out the combo cam swing.
    if (!((this.comboCam?.blend || 0) > 0.05)) {
      waves.drawScreenIndicators?.(ctx, cameraAdapter, width, height);
      drawLaneMiss(ctx, this.player, cameraAdapter, this.comboCam?.reducedMotion);
      if (this.mega?.ledgeTarget) this.mega.drawLedgeHint(ctx, cameraAdapter, this.player);
      this.mega?.encore?.drawNotes(ctx, cameraAdapter, width, height, waves.zombies, this.comboCam?.reducedMotion);
      const portalZ = this.arena3D?.exitDoor3D?.group.position.z / WORLD_TO_3D;
      this.doorSign?.draw(ctx, cameraAdapter, portalZ || 0, height);
      lastPage.draw(ctx, cameraAdapter, this.stageManager, this.comboCam?.reducedMotion, this.mega?.perkPickerOpen);
      this.doorMotif?.draw(ctx, cameraAdapter, width, height);
      this.stageManager.drawScreenGuide?.(ctx, cameraAdapter, width, height);
    }
    finale.drawFlash(ctx, width, height, particles.reducedEffects === true);
    if (!(this.comboCam?.blend > 0.05)) speech.draw(ctx, this.cameraAdapter, width, height, this.camera3D);
    // The answer to an enemy the player has not beaten its own way yet.
    const calm = this.mega?.mode === 'campaign' && !(this.comboCam?.blend > 0.05);
    const pupil = calm ? lessonTarget(waves.zombies, this.player) : null;
    // What to draw here, when no enemy has a lesson of its own on show.
    const guide = calm && !pupil ? pencil.guide(this.player, waves.zombies) : null;
    const still = particles.reducedEffects === true;
    const at = (x, y, z) => this.projectWorldToOverlay(x, y, z || 0, {});
    const now = this.stageManager.stageTime || 0;
    drawFloor(ctx, now, { at, reduced: still });
    drawWiped(ctx, this.stageManager, now, { at });
    outline.draw(ctx, now, { at, reduced: still });
    drawSigns(ctx, now, { at, reduced: still });
    drawCopied(ctx, waves.zombies, at);
    const wish = !(this.comboCam?.blend > 0.05) && stageRules.wish();
    if (wish) drawWish(ctx, at(wish.x, this.groundY, 0).x, width, height, now);
    drawInkLines(ctx, { at });
    drawDrops(ctx, this.stageManager.stageTime || 0, { reduced: still, at: (x, y, z) => this.projectWorldToOverlay(x, y, z || 0, {}) });
    const dizzy = this.comboCam?.blend > 0.05 ? null : bossActs.prompt()?.boss;
    if (dizzy) {
      drawBossSign(ctx, this.projectWorldToOverlay(dizzy.x, dizzy.y - Math.max(120, (dizzy.height || 70) * 1.7), dizzy.z || 0, {}),
        this.projectWorldToOverlay(dizzy.x, bossActs.groundY, dizzy.z || 0, {}), this.stageManager.stageTime || 0, { width, hud: speech.hud?.(width, height), reduced: still });
    }
    drawPencilFront(ctx, this.stageManager.stageTime || 0, guide, this.player, {
      solid: true, reduced: particles.reducedEffects === true,
      at: (x, y, z) => this.projectWorldToOverlay(x, y, z || 0, {})
    });
    if (guide) {
      const screen = guide.door ? this.projectWorldToOverlay(pencil.door.x, pencil.groundY, -110)
        : this.projectWorldToOverlay(this.player.x, this.player.y - 104, this.player.z || 0);
      if (screen.visible !== false) drawLesson(ctx, screen.x, screen.y + (guide.door ? 40 : 0), guide.text, guide.door ? 1.45 : 1.1, width, speech.hud?.(width, height));
    }
    if (pupil) {
      const screen = this.projectWorldToOverlay(pupil.x, pupil.y - (pupil.height || 60) - 26, pupil.z || 0);
      const scale = Math.max(0.85, Math.min(1.3, screen.scale || 1));
      if (screen.visible !== false) drawLesson(ctx, screen.x, screen.y - 24 * scale, lessonText(pupil), scale, width, speech.hud?.(width, height));
    }
  }

  getHudElement(id) {
    if (!(id in this.hudCache)) this.hudCache[id] = document.getElementById(id);
    return this.hudCache[id];
  }

  syncHUD() {
    if (this._vignetteEl === undefined) this._vignetteEl = globalThis.document?.querySelector?.('.screen-vignette') || null;
    syncLowHpVignette(this._vignetteEl, this.player);
    // 1. Player HP
    const hpFill = this.getHudElement('hud-hp-fill');
    const hpText = this.getHudElement('hud-hp-text');
    if (hpFill && hpText) {
      const pct = Math.max(0, (this.player.hp / this.player.maxHp) * 100);
      const hpPctStr = `${pct.toFixed(1)}%`;
      const hpTextStr = `${Math.ceil(this.player.hp)} / ${this.player.maxHp}`;
      if (this.lastHudValues.hpPct !== hpPctStr) {
        hpFill.style.width = hpPctStr;
        this.lastHudValues.hpPct = hpPctStr;
      }
      if (this.lastHudValues.hpText !== hpTextStr) {
        hpText.textContent = hpTextStr;
        this.lastHudValues.hpText = hpTextStr;
      }
    }

    // 2. Player Super Meter & Awakening Status
    const superFill = this.getHudElement('hud-super-fill');
    const superText = this.getHudElement('hud-super-text');
    const superSlot = this.getHudElement('skill-super');
    if (superFill && superText) {
      const pct = Math.min(100, (this.player.superMeter / this.player.maxSuper) * 100);
      const superPctStr = `${pct.toFixed(1)}%`;
      const superTextStr = this.player.isAwakened ? 'ACTIVE!' : `${Math.floor(pct)}%`;
      const isSuperReady = pct >= 100 || this.player.isAwakened;

      if (this.lastHudValues.superPct !== superPctStr) {
        superFill.style.width = superPctStr;
        this.lastHudValues.superPct = superPctStr;
      }
      if (this.lastHudValues.superText !== superTextStr) {
        superText.textContent = superTextStr;
        this.lastHudValues.superText = superTextStr;
      }
      if (this.lastHudValues.superReady !== isSuperReady) {
        superFill.classList.toggle('super-ready', isSuperReady);
        if (superSlot) superSlot.classList.toggle('ready', isSuperReady);
        this.lastHudValues.superReady = isSuperReady;
      }
    }

    // 3. Stage & Wave / Objective Status
    const waveNum = this.getHudElement('hud-wave-number');
    const zombieCount = this.getHudElement('hud-zombies-count');
    if (waveNum) {
      const waveStr = this.stageManager.isTrophyRoom
        ? 'EPILOGUE - 3D TROPHY ROOM'
        : `${this.stageManager.currentStage} - ${this.stageManager.stageName}`;
      const stageName = this.getHudElement('hud-stage-name');
      if (this.lastHudValues.waveStr !== waveStr) {
        const cut = waveStr.indexOf(' - ');
        waveNum.textContent = waveStr.slice(0, cut);
        if (stageName) stageName.textContent = waveStr.slice(cut);
        this.lastHudValues.waveStr = waveStr;
      }
      // Phones held sideways hide the name once it has been read (route.css).
      stageName?.classList?.toggle('read', this.stageManager.stageTime > 3);
    }
    if (zombieCount) {
      const isDoorOpen = this.stageManager.exitDoor.isOpen;
      const isTrophy = this.stageManager.isTrophyRoom;
      const aliveZombies = waves.getAliveCount();
      const note = this.stageManager.exitNote || '';
      const zombieKey = `${isDoorOpen}:${isTrophy}:${aliveZombies}:${note}`;
      if (this.lastHudValues.zombieKey !== zombieKey) {
        if (isDoorOpen) {
          zombieCount.innerHTML = `<span style="color: #34d399;">${isTrophy ? '★ EXPLORE ➔ RESULTS' : note || '★ PORTAL OPEN ➔ ENTER EXIT'}</span>`;
        } else {
          zombieCount.textContent = `Zombies: ${aliveZombies}`;
        }
        this.lastHudValues.zombieKey = zombieKey;
      }
    }

    // 4. Boss Health Bar & Label
    const bossBox = this.getHudElement('boss-health-box');
    const bossFill = this.getHudElement('boss-hp-fill');
    const bossLabel = this.getHudElement('boss-name-label');
    if (bossBox && bossFill) {
      const boss = waves.bossZombie;
      const hasActiveBoss = Boolean(boss && !boss.isDead);
      if (hasActiveBoss) {
        if (this.lastHudValues.bossVisible !== true) {
          bossBox.style.display = 'flex';
          this.lastHudValues.bossVisible = true;
        }
        const bossType = boss.type;
        const bossClassName = `boss-health-container ${bossType.replaceAll('_', '-')}-boss`;
        if (this.lastHudValues.bossClassName !== bossClassName) {
          bossBox.className = bossClassName;
          this.lastHudValues.bossClassName = bossClassName;
        }
        if (bossLabel) {
          const labelText = boss.name?.startsWith('MERCENARIES')
            ? boss.name
            : (this.stageManager.campaignBeat?.bossLabel || boss.name || bossType.toUpperCase());
          if (this.lastHudValues.bossLabel !== labelText) {
            bossLabel.textContent = labelText;
            this.lastHudValues.bossLabel = labelText;
          }
        }
        const bossPct = Math.max(0, (boss.hp / boss.maxHp) * 100);
        const bossPctStr = `${bossPct.toFixed(1)}%`;
        if (this.lastHudValues.bossPct !== bossPctStr) {
          bossFill.style.width = bossPctStr;
          this.lastHudValues.bossPct = bossPctStr;
        }
      } else {
        if (this.lastHudValues.bossVisible !== false) {
          bossBox.style.display = 'none';
          this.lastHudValues.bossVisible = false;
          this.lastHudValues.bossClassName = null;
          this.lastHudValues.bossLabel = null;
          this.lastHudValues.bossPct = null;
        }
      }
    }

    // 5. Score & Ink Counter
    const hudScore = this.getHudElement('hud-score');
    const hudInk = this.getHudElement('hud-ink');
    if (hudScore && this.lastHudValues.score !== combat.score) {
      hudScore.textContent = combat.score;
      this.lastHudValues.score = combat.score;
    }
    if (hudInk && this.lastHudValues.ink !== combat.ink) {
      hudInk.textContent = combat.ink;
      this.lastHudValues.ink = combat.ink;
    }

    // 6. Combo Rank & Timer Bar
    const comboContainer = this.getHudElement('hud-combo');
    const comboHits = this.getHudElement('combo-hit-count');
    const comboTitle = this.getHudElement('combo-rank-title');
    const comboBar = this.getHudElement('combo-timer-fill');
    if (comboContainer) {
      const isComboActive = combat.combo >= 2;
      if (isComboActive) {
        if (!this.lastHudValues.comboActive) {
          comboContainer.classList.add('active');
          this.lastHudValues.comboActive = true;
        }
        const hitsText = `${combat.combo} HITS`;
        if (comboHits && this.lastHudValues.comboHits !== hitsText) {
          comboHits.textContent = hitsText;
          this.lastHudValues.comboHits = hitsText;
        }
        const rankInfo = combat.getRankTitle();
        const rankText = `${rankInfo.rank} · ${rankInfo.title}`;
        if (comboTitle && this.lastHudValues.comboTitle !== rankText) {
          comboTitle.textContent = rankText;
          this.lastHudValues.comboTitle = rankText;
        }
        if (comboBar) {
          const pct = Math.max(0, Math.min(100, (combat.comboTimer / combat.comboDuration) * 100));
          const barWidth = `${pct.toFixed(1)}%`;
          if (this.lastHudValues.comboBarWidth !== barWidth) {
            comboBar.style.width = barWidth;
            this.lastHudValues.comboBarWidth = barWidth;
          }
        }
      } else if (this.lastHudValues.comboActive !== false) {
        comboContainer.classList.remove('active');
        this.lastHudValues.comboActive = false;
        this.lastHudValues.comboHits = null;
        this.lastHudValues.comboTitle = null;
        this.lastHudValues.comboBarWidth = null;
      }
    }

    // 7. Ally Summon Slot Cooldowns
    const syncAlly = (id, type, statusId) => {
      const el = this.getHudElement(id);
      if (!el) return;
      const cd = allies.cooldowns[type] || 0;
      const recovering = allies.recoveryStates?.[type] === true;
      const cdCeil = Math.ceil(cd);
      const allyKey = `${cd > 0}:${recovering}:${cdCeil}`;

      if (this.lastHudValues[`ally_${type}`] !== allyKey) {
        const isCooling = cd > 0;
        el.style.opacity = isCooling ? '0.5' : '1.0';
        el.style.filter = isCooling ? 'grayscale(0.6)' : 'none';
        el.classList.toggle('recovering', recovering && isCooling);

        const status = this.getHudElement(statusId);
        if (status) {
          status.textContent = isCooling ? `${recovering ? '↻' : ''}${cdCeil}` : '';
          status.style.opacity = isCooling ? '1' : '0';
        }
        this.lastHudValues[`ally_${type}`] = allyKey;
      }
    };
    syncAlly('ally-red-slot', 'red', 'ally-red-status');
    syncAlly('ally-blue-slot', 'blue', 'ally-blue-status');
    syncAlly('ally-yellow-slot', 'yellow', 'ally-yellow-status');
    syncAlly('ally-green-slot', 'green', 'ally-green-status');
    syncAlly('ally-cursor-slot', 'cursor', 'ally-cursor-status');
    syncAlly('ally-chosen-slot', 'chosen', 'ally-chosen-status');
    syncAlly('ally-purple-slot', 'purple', 'ally-purple-status');

    // 8. Combat Skill Cooldowns
    const syncSkillCooldown = (slotId, overlayId, remaining) => {
      const remainingCeil = Math.max(1, Math.ceil(remaining));
      const coolingDown = remaining > 0;
      const skillKey = `${coolingDown}:${coolingDown ? remainingCeil : 0}`;

      if (this.lastHudValues[`skill_${slotId}`] !== skillKey) {
        const slot = this.getHudElement(slotId);
        const overlay = this.getHudElement(overlayId);
        if (slot) {
          slot.classList.toggle('cooldown', coolingDown);
          slot.classList.toggle('ready', !coolingDown);
        }
        if (overlay) {
          overlay.style.opacity = coolingDown ? '1' : '0';
          overlay.textContent = coolingDown ? remainingCeil : '';
        }
        this.lastHudValues[`skill_${slotId}`] = skillKey;
      }
    };
    syncSkillCooldown('skill-roll', 'cd-roll-overlay', this.player.rollCooldown);
    syncSkillCooldown('skill-block', 'cd-block-overlay', this.player.blockCooldown);
    syncSkillCooldown('skill-hook', 'cd-hook-overlay', this.player.hookCooldown);
    syncSkillCooldown('skill-grab', 'cd-grab-overlay', this.player.grabCooldown);
    this.megaUI?.syncMegaHUD(this.player, this.creativeMode);
  }
}

if (typeof document !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    if (window.__no3D) return; // boot.js has offered the 2D edition
    const game3d = new Game3D();
    window.__stickGame3D = game3d;
    game3d.init();
  });
}
