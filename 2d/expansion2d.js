// ============================================================================
// Stick vs Zombies — 2D Full Campaign, Creative Sandbox, Physics & Speech
// Expansion Module (2d/expansion2d.js)
//   - 34-Stage Campaign + 11-Boss Trophy Room (Stages 18–34: Drawing Vault,
//     The Back Cover, The Updraft, Hushabye City + The Light Sleeper, Thyme Garden + Old Tock,
//     Ice Caves, Desert Pyramid Interior, the Half-Drawn Village, The Spillover,
//     The Sift, Video Studio, Browser Cache, Music Player, Slide Deck,
//     Outside Rocket Corp, Rocket Corp HQ + Mercenaries, Zero-Day + H4C3R)
//   - Prominent Level Selector (Title Screen, Top HUD & Pause Menu)
//   - Full 2D Creative Sandbox Mode (God Mode, 2D Flight, Freeze AI, 8 Weapons,
//     30 Voxel Blocks w/ Destructible Firework Blasts, Boss & Zombie Spawner)
//   - Full Death-Cause Attribution Banner (Game Over Modal + On-Canvas Callout)
//   - Swept Vertical Platform Contact, Floating Island Void Plunge & Lava Burn
//   - Expressive 2D Comic Speech Bubbles & Team/Boss Banter (Zero Three.js!)
//   - Multi-Plane Depth-of-Field (Cached Blurred Far/Mid Planes, Aerial Haze,
//     Platform/Entity Contact Shadows & Fast Foreground Bokeh)
// ============================================================================

import { CampaignRoute, showBriefing } from '../3d/js/route_ui.js?v=3.3';
import { dressCreature2D } from './stage_creatures2d.js?v=1.1';
import { audio } from '../js/engine/audio.js?v=12.3';
import { input } from '../js/engine/input.js?v=12.3';
import { particles } from '../js/engine/particles.js?v=12.3';
import { Player } from '../js/entities/player.js?v=12.3';
import { waves } from '../js/systems/waves.js?v=12.3';
import { combat } from '../js/systems/combat.js?v=12.3';
import { shop } from '../js/systems/shop.js?v=12.3';
import { projectiles } from '../js/entities/projectiles.js?v=12.3';
import { allies } from '../js/entities/allies.js?v=12.3';
import { speech as speech2d } from '../js/engine/speech.js?v=12.3';
import { save } from '../js/systems/save.js?v=12.3';

import {
  VILLAGE_BLOCKS,
  DESERT_PYRAMID_TRAP_BLOCKS,
  SPILLOVER_BLOCKS,
  THE_SIFT_SANCTUM_BLOCKS,
  formatAttackerDeathMessage,
  formatProjectileDeathMessage,
  resolvePlayerDeathCause,
  extendCampaignFor3D
} from '../3d/js/campaign3d.js?v=14.7';
import {
  chefState,
  updateChefWorld,
  resetChefWorld
} from '../3d/js/chef_scorch.js?v=3.8';
import {
  ISLAND_FLOOR_BOUNDS,
  VOID_FALL_THRESHOLD,
  CREATIVE_BLOCK_SIZE_2D,
  GROUND_CRATER_MAX_Y_DIST,
  isOpenEdgeTheme,
  isLavaSeaTheme,
  resolveSweptVerticalCollision,
  checkPlatformStepOff,
  checkLavaHazard,
  computeSafeGroundCraterBounds,
  mergeOrAppendGroundCrater,
  findContainingGroundHole,
  isPointInGroundHole,
  findSafeGroundPoint
} from '../3d/js/physics3d.js?v=11.3';
import { speech3d } from '../3d/js/speech3d.js?v=13.4';
import {
  PURPLE_ALLY_CONFIG,
  installPurpleAllySystem,
  isKingOrangeWithPlayer
} from '../3d/js/purple_ally.js?v=13.7';
import {
  getCharacterDef,
  BOSS_WEAPON_CATALOG,
  PLAYABLE_CHARACTERS,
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
} from '../3d/js/gameplay_features.js?v=15.0';

import {
  CREATIVE_BLOCK_TYPES_2D,
  getBlockPalette2D,
  drawCreativeBlocks2D,
  drawSketchBlocksVoxel2D,
  drawExpandedStageBackground2D,
  drawBossFloorTelegraphs2D,
  drawLaserWarmups2D,
  drawLaserColorblind2D,
  drawCustomStagePlatforms2D,
  drawGroundCraters2D
} from './arenas2d.js?v=14.4';
import {
  install2DBossAndWeaponRenderers
} from './bosses2d.js?v=14.2';
import { drawChefShots2D, drawCuredChefs2D } from './chef2d.js?v=2.1';
import {
  installGameFeel,
  installCameraFeel2D,
  installZombieHitFlash2D,
  wrapMeleeFeedback,
  wrapDamageFeedback,
  enforceWindupCap,
  isWindingUp,
  getWindupProgress,
  applyLandingSquash,
  syncLowHpVignette,
  drawWindupAlert
} from '../3d/js/game_feel.js?v=4.5';
import { QualityGovernor, clampShadowBlur, releaseShadowBlur } from '../3d/js/quality.js?v=1.1';
import {
  ComboCam,
  installComboCamHooks,
  cancelComboCamOnSnap,
  wrapComboFinisher,
  wrapComboCamShield,
  beginComboCamFrame2D,
  endComboCamFrame2D,
  createComboLetterbox,
  syncComboLetterbox,
  mountComboCamToggle
} from '../3d/js/combo_cam.js?v=3.6';
import { depth2d, DEPTH_PARALLAX } from './depth2d.js?v=12.8';
import { bursts, isLooseFile, opens } from '../3d/js/place_tiles.js?v=1.4';
import { drawPlaceIcons2D, drawPlacePopups2D, isPlace } from './places2d.js?v=1.9';
import { drawStatues } from './statues2d.js?v=1.4';
import { finale } from '../3d/js/finale.js?v=1.4';
import { dressVictory } from '../3d/js/ending.js?v=1.4';
import { drawShapeBack, drawShapeWalls, drawTide } from './shapes2d.js?v=1.5';
import { drawStageFloor2D } from './floors2d.js?v=1.6';
import {
  applyHazardAvoidance,
  getHazardBurnStyle,
  getHazardEdgeProximity
} from '../3d/js/hazard_ai.js?v=3.8';
import { drawLesson, lessonTarget, lessonText, loadAnswers } from '../3d/js/fight_questions.js?v=2.6';
import { drawInkLines, onWeaponSwing } from '../3d/js/arsenal.js?v=2.4';
import { bossActs } from '../3d/js/boss_acts.js?v=2.4';
import { GAP_FALL, installRoomShapes } from '../3d/js/room_shapes.js?v=1.5';
import { installStageRules, stageRules } from '../3d/js/stage_rules.js?v=2.3';
import { installDaily } from '../3d/js/daily_ui.js?v=2.3';
import { installModeEnds } from '../3d/js/mode_ends.js?v=1.2';
import { drawSecond2D } from '../3d/js/two_players.js?v=1.1';
import { installTwoPlayers } from '../3d/js/two_players_ui.js?v=1.1';
import { shareInput } from '../3d/js/second_player.js?v=1.1';
import { outline } from '../3d/js/outline.js?v=2.3';
import { drawCopied, installNewFoes } from '../3d/js/new_foes.js?v=2.3';
import { drawFloor, drawProps, drawSigns, drawWiped, drawWish } from '../3d/js/stage_rules_art.js?v=2.3';
import { forkTime, installForks } from '../3d/js/choices.js?v=2.4';
import { drawBossSign, drawDrops } from '../3d/js/boss_acts_art.js?v=2.4';
import { installPencil, installPencilTouch, pencil } from '../3d/js/pencil.js?v=2.5';
import { drawPencilBack, drawPencilFront } from '../3d/js/pencil_art.js?v=2.5';
import { noteBurn, withArena } from '../3d/js/world_play.js?v=2.6';
import { installMenuInput } from '../3d/js/menu_input.js?v=2.1';
import { installTouchDpadSlide } from '../3d/js/touch_dpad.js?v=1.1';
import { installDeviceHabits } from '../3d/js/device_habits.js?v=1.0';
import { PACKS } from '../3d/js/voice_lines.js?v=1.8';
import { installTouchControls } from '../3d/js/touch_controls.js?v=1.0';
import { resolveBossType, secretBossStage } from '../3d/js/boss_registry.js?v=2.4';
import { installMusicDirector } from '../3d/js/music_director.js?v=1.7';
import { installVoices } from '../3d/js/voice_fx.js?v=2.2';
import { loadSpeechFonts } from '../3d/js/speech_fonts.js?v=1.0';
import { createCast } from '../3d/js/story_cast.js?v=2.2';
import { createHudSpace } from '../3d/js/hud_space.js?v=1.2';
import { dressCast2D, dressSquad2D } from './characters2d.js?v=2.7';
import { FightTalk } from '../3d/js/fight_talk.js?v=2.9';
import {
  drawImpactFlash,
  installCombatJuice,
  listenToMusic,
  mountVibrationToggle
} from '../3d/js/combat_juice.js?v=3.5';
import { installBackupCopy, spendBackupCopy, syncBackupHud } from '../3d/js/progression.js?v=2.9';
import { beginFrame, updateWorld } from '../3d/js/frame_pipeline.js?v=3.5';
import { drawFootwork, sweepPlayerLanding, updateFootwork } from '../3d/js/footwork.js?v=1.6';
import { drawStrikeArt } from '../3d/js/strike_art.js?v=1.0';
import { DoorMotif } from '../3d/js/door_motif.js?v=1.1';
import { installDoors2D } from './doors2d.js?v=1.0';
import { lastPage } from '../3d/js/last_page.js?v=1.0';
import { DoorSign, drawMural } from '../3d/js/stage_logos.js?v=1.9';
import { PlayerSettings, installKeyRemap, keyLabel, mountSettingsPanel, mountStoryOffer } from '../3d/js/player_settings.js?v=1.7';
import { installDebugOverlay } from '../3d/js/debug_overlay.js?v=1.0';
import { telegraphPalette } from '../3d/js/telegraph_palette.js?v=1.1';

// Rooms without the readout of the indoor stages in their floor.
const NO_READOUT_2D = new Set([
  'dark_core', 'drawing_vault', 'hushabye_city', 'thyme_garden', 'ice_caves', 'desert_pyramid', 'pencil_village', 'spillover',
  'the_sift', 'video_studio', 'browser_cache', 'music_player', 'slides', 'rocket_corp_exterior', 'rocket_corp'
]);

// Fighters within this many px of a pool edge light up its warning cue.
const HAZARD_CUE_MARGIN = 90;

export const STAGE_OPTIONS_2D = Object.freeze([
  { value: 1, label: '1: Main Desktop' },
  { value: 2, label: '2: Animation Timeline' },
  { value: 3, label: '3: Downloads & Malware Zone' },
  { value: 4, label: '4: Firewall Security Grid' },
  { value: 5, label: '5: 💀 BSOD — Titan Undead' },
  { value: 6, label: '6: Corrupted Recycle Bin' },
  { value: 7, label: '7: 🔥 Lava Core' },
  { value: 8, label: '8: Linux Terminal Purge' },
  { value: 9, label: '9: Virabot Nexus' },
  { value: 10, label: '10: 🌊 Showdown Lake — The Dark Lord' },
  { value: 11, label: '11: 👑 Command Realm — King Orange' },
  { value: 12, label: '12: Glitch Browser Tabs' },
  { value: 13, label: '13: ☁️ Cloud Cache Island' },
  { value: 14, label: '14: Root Gateway' },
  { value: 15, label: '15: 🎬 Film Set — Director Kaboom' },
  { value: 16, label: '16: 🐾 Cat Archive — Giant Cat' },
  { value: 17, label: '17: 🟡 Lucky Dimension — The Lucky Orb' },
  { value: 18, label: '18: 🗝️ The Drawing Vault' },
  { value: 19, label: '19: 🐉 The Back Cover — Foldwing' },
  { value: 20, label: '20: ☁️ The Updraft' },
  { value: 21, label: '21: 😴 Hushabye City — The Light Sleeper' },
  { value: 22, label: '22: 🕰️ Thyme Garden — Old Tock' },
  { value: 23, label: '23: 🧊 Ice Caves — Frozen Cavern' },
  { value: 24, label: '24: 🏜️ Desert Pyramid Interior — Temple Vault' },
  { value: 25, label: '25: 🏡 Half-Drawn Village' },
  { value: 26, label: '26: 🔢 The Spillover — The Long Error' },
  { value: 27, label: '27: ✨ The Sift — Fourth Dimension' },
  { value: 28, label: '28: 👁️ Video Studio' },
  { value: 29, label: '29: 🚪 Browser Cache' },
  { value: 30, label: '30: 🎧 Music Player' },
  { value: 31, label: '31: 📊 Slide Deck' },
  { value: 32, label: '32: 🏢 Outside Rocket Corp' },
  { value: 33, label: '33: 🕶️ Rocket Corp HQ — The Mercenaries' },
  { value: 34, label: '34: ⌁ Zero-Day Mainframe — H4C3R' },
  { value: 35, label: '35: 🏆 Trophy Room Epilogue (12 Bosses)' }
]);

const BOSS_STAGES_2D = new Set([5, 10, 11, 15, 16, 17, 19, 21, 22, 26, 33, 34]);

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function ensure2DExpansionDOM() {
  if (typeof document === 'undefined') return;

  // 0. Title Quick-Jump Pills for Stage 10, Stage 18 (Drawing Vault), Ice Caves (23), Desert Pyramid (24), the Half-Drawn Village (25), The Spillover (26), The Sift (27), Apps (28..31) & Stage 32 (Outside Rocket Corp)
  const quickPills = document.querySelector('.quick-stage-pills');
  if (quickPills) {
    if (!quickPills.querySelector('[data-jump-stage="10"]')) {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'quick-stage-btn';
      pill.setAttribute('data-jump-stage', '10');
      pill.textContent = '🌊 10: Showdown Lake (Dark Lord)';
      quickPills.prepend(pill);
    }
    const anchor19 = quickPills.querySelector('[data-jump-stage="19"]');
    if (!quickPills.querySelector('[data-jump-stage="18"]')) {
      const pill18 = document.createElement('button');
      pill18.type = 'button';
      pill18.className = 'quick-stage-btn';
      pill18.setAttribute('data-jump-stage', '18');
      pill18.textContent = '🗝️ 18: Drawing Vault';
      if (anchor19) quickPills.insertBefore(pill18, anchor19);
      else quickPills.appendChild(pill18);
    }
    const anchor33 = quickPills.querySelector('[data-jump-stage="33"]') || quickPills.querySelector('[data-jump-stage="32"]');
    const extraPills = [
      { stage: '23', label: '🧊 23: Ice Caves' },
      { stage: '24', label: '🏜️ 24: Desert Pyramid' },
      { stage: '25', label: '🏡 25: Half-Drawn Village' },
      { stage: '26', label: '🔢 26: The Spillover (The Long Error)' },
      { stage: '27', label: '✨ 27: The Sift' },
      { stage: '28', label: '👁️ 28: Video Studio' },
      { stage: '29', label: '🚪 29: Browser Cache' },
      { stage: '30', label: '🎧 30: Music Player' },
      { stage: '31', label: '📊 31: Slide Deck' },
      { stage: '32', label: '🏢 32: Outside Rocket Corp' }
    ];
    for (const entry of extraPills) {
      if (!quickPills.querySelector(`[data-jump-stage="${entry.stage}"]`)) {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'quick-stage-btn';
        pill.setAttribute('data-jump-stage', entry.stage);
        pill.textContent = entry.label;
        if (anchor33) quickPills.insertBefore(pill, anchor33);
        else quickPills.appendChild(pill);
      }
    }
  }

  // 0b. Game Over Death Cause Banner inside #gameover-modal
  const goModalBox = document.querySelector('#gameover-modal .modal-box');
  if (goModalBox && !document.getElementById('gameover-death-reason')) {
    const banner = document.createElement('div');
    banner.id = 'gameover-death-reason';
    banner.className = 'gameover-death-banner';
    banner.innerHTML = '<span class="gameover-death-label">💀 HOW YOU DIED</span><span id="gameover-death-text" class="gameover-death-text">The Second Coming was defeated in battle</span>';
    const goCard = goModalBox.querySelector('.go-card');
    if (goCard) goModalBox.insertBefore(banner, goCard);
    else goModalBox.appendChild(banner);
  }

  // 0c. Purple Ally HUD Slot (Key 7) inside .hud-allies
  const hudAllies = document.querySelector('.hud-allies');
  if (hudAllies && !document.getElementById('ally-purple-slot')) {
    const slot = document.createElement('div');
    slot.className = 'ally-slot purple';
    slot.id = 'ally-purple-slot';
    slot.title = 'Purple: Paper Wings Swoop (7)';
    slot.innerHTML = '<div class="ally-badge purple">P</div><div class="skill-key">7</div><div class="ally-cd-overlay" id="ally-purple-status"></div>';
    hudAllies.appendChild(slot);
  }

  // 0d. Add Key 7 badge to Title Screen Controls Guide for Allies
  const controlsRows = document.querySelectorAll('.controls-row');
  for (const row of controlsRows) {
    if (row.textContent?.includes('Allies + Cursor')) {
      const keysSpan = row.querySelector('.control-keys');
      if (keysSpan && !keysSpan.textContent?.includes('7')) {
        const kbd = document.createElement('kbd');
        kbd.className = 'key-badge';
        kbd.textContent = '7';
        keysSpan.appendChild(kbd);
      }
      break;
    }
  }

  // 1. HUD Stage Selector inside .wave-badge
  const waveBadge = document.querySelector('.wave-badge');
  if (waveBadge && !document.getElementById('hud-stage-select')) {
    const sel = document.createElement('select');
    sel.id = 'hud-stage-select';
    sel.className = 'stage-select-box hud-stage-select';
    sel.setAttribute('aria-label', 'Jump to stage');
    sel.title = 'Jump to any Stage or Boss';
    waveBadge.appendChild(sel);
  }

  // 2. Pause Modal Stage Selector
  const pauseModalBox = document.querySelector('#pause-modal .modal-box > div:last-child');
  if (pauseModalBox && !document.getElementById('pause-stage-select')) {
    const row = document.createElement('div');
    row.className = 'pause-stage-row';
    const lbl = document.createElement('label');
    lbl.setAttribute('for', 'pause-stage-select');
    lbl.textContent = '🎯 JUMP TO STAGE / BOSS:';
    const sel = document.createElement('select');
    sel.id = 'pause-stage-select';
    sel.className = 'stage-select-box';
    sel.setAttribute('aria-label', 'Jump to stage from pause menu');
    row.appendChild(lbl);
    row.appendChild(sel);
    const resumeBtn = document.getElementById('btn-resume-game');
    if (resumeBtn && resumeBtn.nextSibling) {
      pauseModalBox.insertBefore(row, resumeBtn.nextSibling);
    } else {
      pauseModalBox.prepend(row);
    }
  }

  // 3. HUD Quick Button for Creative Mode
  const quickBtns = document.querySelector('.hud-quick-buttons');
  if (quickBtns && !document.getElementById('btn-creative-toggle')) {
    const btn = document.createElement('button');
    btn.id = 'btn-creative-toggle';
    btn.type = 'button';
    btn.className = 'hud-btn creative-hud-btn';
    btn.title = 'Toggle Creative Sandbox Mode (C)';
    btn.innerHTML = '<span class="hud-btn-icon" aria-hidden="true">🛠️</span><span class="hud-btn-label">Creative: OFF (C)</span>';
    quickBtns.prepend(btn);
  }

  // 4. Collapsible Creative Sandbox Dock inside #hud-overlay
  const hudOverlay = document.getElementById('hud-overlay');
  if (hudOverlay && !document.getElementById('creative-dock')) {
    const dock = document.createElement('div');
    dock.id = 'creative-dock';
    dock.className = 'creative-dock';
    dock.setAttribute('aria-label', 'Creative Sandbox Toolbar');
    dock.innerHTML = `
      <div class="creative-dock-header">
        <span class="creative-dock-title">🛠️ 2D CREATIVE SANDBOX</span>
        <button type="button" id="btn-creative-collapse" class="creative-collapse-btn" title="Minimize / Expand Sandbox Panel">▾</button>
      </div>
      <div id="creative-dock-body" class="creative-dock-body">
        <div class="creative-row creative-toggles-row">
          <button type="button" id="creative-god-btn" class="creative-chip active" title="Invincibility, Infinite Ink & Zero Cooldowns">🛡️ God: ON</button>
          <button type="button" id="creative-fly-btn" class="creative-chip" title="Toggle 2D Flight (W/Up/Space = Up, S/Down = Down, or Double-Tap Space)">✈️ Fly: OFF</button>
          <button type="button" id="creative-freeze-ai-btn" class="creative-chip" title="Freeze or unfreeze enemy AI">⏸️ AI: RUN</button>
        </div>
        <div class="creative-row">
          <label for="creative-weapon-select" class="creative-row-label">⚔️ WEAPON</label>
          <select id="creative-weapon-select" class="creative-select" aria-label="Equip 2D Weapon">
            <option value="pencil">✏️ Giant Pencil</option>
            <option value="staff">🟧 Command Staff (King Orange)</option>
            <option value="eraser">🧽 Giant Pink Eraser</option>
            <option value="toolbar_staff">🕶️ UI Toolbar Staff (Agent)</option>
            <option value="pixel_bazooka">🚀 8-Bit Bazooka (Ballista)</option>
            <option value="stone_spear">🦴 Stone Spear (Primal)</option>
            <option value="hazard_sign">⚠️ High-Voltage Sign (Hazard)</option>
            <option value="vira_blades">🗡️ Dual Vira-Blades (Dark Lord)</option>
          </select>
        </div>
        <div class="creative-row">
          <label for="creative-block-select" class="creative-row-label">🧱 BLOCK</label>
          <select id="creative-block-select" class="creative-select" aria-label="Select a block">
            <option value="button_box">🎛️ Button Box</option>
            <option value="ink_stone">🖋️ Ink Stone</option>
            <option value="gold_bars">🟨 Gold Bars</option>
            <option value="firework_box">🧨 Firework Box (Explosive!)</option>
            <option value="present">🎁 Present</option>
            <option value="doodle_lawn">🟩 Doodle Lawn (Village)</option>
            <option value="pebble_wall">🪨 Pebble Wall</option>
            <option value="vault_drawers">🗄️ Drawer Fronts (Drawing Vault)</option>
            <option value="ice_cube">🧊 Ice Cube (Ice Caves)</option>
            <option value="singing_ice">🎵 Singing Ice (Ice Caves)</option>
            <option value="sand_brick">🏜️ Sand Brick (Desert Pyramid)</option>
            <option value="sun_brick">🌞 Sun Brick (Pyramid)</option>
            <option value="clay_tile">🌼 Clay Tile (Pyramid)</option>
            <option value="window_pile">🗔 Window Pile (The Spillover)</option>
            <option value="blank_canvas">▦ Empty Canvas (The Spillover)</option>
            <option value="sift_grass">🌸 Sift Meadow (The Sift)</option>
            <option value="sift_wood">🤍 Sift Wood (The Sift)</option>
            <option value="siftite_ore">💎 Sift Crystals (The Sift)</option>
            <option value="crate">📦 Crate</option>
            <option value="drawing_desk">✏️ Drawing Desk</option>
            <option value="book_spine">📕 Book Spine (The Back Cover)</option>
            <option value="cardboard">☁️ Cardboard Cloud (The Updraft)</option>
            <option value="rocket_corp_wall">🚀 Rocket Panel</option>
            <option value="star_quilt">🌟 Star Quilt (Hushabye City)</option>
            <option value="slate_tiles">🧱 Slate Tiles</option>
            <option value="garden_turf">🌿 Garden Turf (Thyme Garden)</option>
            <option value="garden_beam">🪵 Garden Beam (Thyme Garden)</option>
            <option value="clock_heart">🧡 Clock Heart</option>
            <option value="sketch_block">✏️ Sketch Block</option>
            <option value="lava">🔥 Lava Block</option>
          </select>
          <button type="button" id="creative-place-block-btn" class="creative-action-btn" title="Place the block (Shortcut: V)">➕ [V]</button>
          <button type="button" id="creative-clear-blocks-btn" class="creative-action-btn secondary" title="Clear placed blocks">🗑️</button>
        </div>
        <div class="creative-row">
          <label for="creative-spawn-select" class="creative-row-label">👾 SPAWN</label>
          <select id="creative-spawn-select" class="creative-select" aria-label="Select Boss or Zombie to Spawn">
            <optgroup label="★ STORY BOSSES">
              <option value="old_tock">🕰️ Old Tock (Thyme Garden)</option>
              <option value="long_error">👾 The Long Error (The Spillover)</option>
              <option value="light_sleeper">😴 The Light Sleeper (Hushabye City)</option>
              <option value="foldwing">🐉 Foldwing</option>
              <option value="mercenary_squad">🕶️ All 4 Mercenaries Squad</option>
              <option value="mercenary_agent">🕶️ Agent (Rocket Corp)</option>
              <option value="mercenary_ballista">🚀 Ballista (Rocket Corp)</option>
              <option value="mercenary_primal">🦴 Primal (Rocket Corp)</option>
              <option value="mercenary_hazard">⚠️ Hazard (Rocket Corp)</option>
              <option value="h4c3r">💻 H4C3R (Zero-Day)</option>
              <option value="king_orange">👑 King Orange</option>
              <option value="dark_lord">😈 The Dark Lord</option>
              <option value="lucky_orb">🟡 The Lucky Orb</option>
              <option value="director_kaboom">🎬 Director Kaboom</option>
              <option value="giant_cat">🐱 Giant Cat</option>
              <option value="titan_boss">👹 Titan Undead</option>
            </optgroup>
            <optgroup label="🧟 ZOMBIES">
              <option value="walker">🧟 Basic Zombie</option>
              <option value="runner">🏃 Runner</option>
              <option value="brute">💪 Brute</option>
              <option value="shieldbearer">🛡️ Shieldbearer</option>
              <option value="crawler">🕷️ Crawler</option>
              <option value="boom_bug">💣 Boom-Bug</option>
              <option value="spitter">🧪 Acid Spitter</option>
              <option value="stalker">🔮 Blink Stalker</option>
              <option value="doorman">🚪 Doorman</option>
            </optgroup>
          </select>
          <button type="button" id="creative-spawn-btn" class="creative-action-btn spawn" title="Spawn selected Boss or Zombie (Shortcut: N)">⚡ [N]</button>
        </div>
        <div class="creative-row creative-actions-grid">
          <button type="button" id="creative-allies-btn" class="creative-action-btn" title="Summon Red, Blue, Yellow, Green, Cursor, TCO, Purple (Paper Wings) & Friendly King Orange!">🤝 All Allies</button>
          <button type="button" id="creative-nuke-btn" class="creative-action-btn danger" title="Obliterate all active enemies">💥 Nuke Enemies</button>
          <button type="button" id="creative-max-shop-btn" class="creative-action-btn" title="Max out all Shop upgrades">⬆️ Max Stats</button>
          <button type="button" id="creative-portal-btn" class="creative-action-btn" title="Unlock the Stage Exit Portal">🚪 Open Exit</button>
        </div>
      </div>
    `;
    const hudTop = hudOverlay.querySelector('.hud-top');
    if (hudTop && hudTop.nextSibling) {
      hudOverlay.insertBefore(dock, hudTop.nextSibling);
    } else {
      hudOverlay.appendChild(dock);
    }
  }
}

export function install2DExpansion(game) {
  if (!game) return null;
  if (game._expansion2DInstalled) return game._expansion2D;
  game._expansion2DInstalled = true;

  install2DBossAndWeaponRenderers();
  // Before installGameFeel, so the hit budget wraps the juiced punch sound.
  const juice = installCombatJuice({ audio, camera: game.camera, save });
  installGameFeel({ waves, camera: game.camera });
  const musicDirector = installMusicDirector(audio);
  installVoices(audio);
  loadSpeechFonts();
  speech3d.cast = createCast({ allies, enemies: () => waves.zombies });
  speech3d.hud = createHudSpace({ canvas: game.canvas });
  listenToMusic(juice, musicDirector);
  installCameraFeel2D(game.camera);
  const comboCam = new ComboCam({ getPlayer: () => game.player });
  game.comboCam = comboCam;
  const doorMotif = new DoorMotif(game);
  const doorSign = new DoorSign(game);
  installComboCamHooks();
  cancelComboCamOnSnap(game.camera);
  const comboLetterbox = createComboLetterbox(globalThis.document);
  mountComboCamToggle(comboCam, save, globalThis.document);
  mountVibrationToggle(juice, save, globalThis.document);
  // Volume, key remapping and the attack-warning palette (pause menu > Settings).
  const playerSettings = new PlayerSettings({ save, audio, input, edition: '2d' });
  game.playerSettings = playerSettings;
  installMenuInput(game, input);
  installKeyRemap(playerSettings, globalThis.window);
  // Optional debug overlay (?debug, F3, or Settings > Device): frame times, quality, device.
  const debugOverlay = installDebugOverlay({
    edition: '2d',
    save,
    getInfo: () => ({
      // game.stageManager, not the local below: the overlay can ask before that line runs.
      state: game.state,
      stage: game.stageManager?.currentStage,
      theme: game.stageManager?.theme,
      quality: { tier: game.quality2D?.tier ?? 0, max: 2, pinned: particles.reducedEffects === true },
      enemies: waves.zombies.length,
      projectiles: projectiles.projectiles?.length ?? 0,
      particles: particles.particles?.length ?? 0,
      allies: allies.activeAllies?.length ?? 0,
      canvas: game.canvas
        ? { w: game.canvas.width, h: game.canvas.height, ratio: game.canvas.width / Math.max(1, game.canvas.clientWidth || game.canvas.width) }
        : null
    })
  });
  game.debugOverlay = debugOverlay;
  mountSettingsPanel(playerSettings, globalThis.document, { debugOverlay });
  const offerStory = mountStoryOffer(playerSettings);
  loadAnswers(save);
  installPencil(Player);
  installPencilTouch();
  pencil.load(save);
  bossActs.moveName = (move) => (move === 'uppercut' ? '↑ + HIT' : `${move === 'grab' ? 'GRAB' : 'WEAPON'} (${keyLabel(playerSettings.keyFor(move)) || (move === 'grab' ? 'F' : 'W')})`);
  pencil.blockKey = () => keyLabel(playerSettings.keyFor('block')) || 'E';
  // The core draws stage lasers red; the colour-blind palette draws them yellow with an outline.
  const origDrawLaserHazards = game.stageManager.drawLaserHazards?.bind(game.stageManager);
  if (origDrawLaserHazards) {
    game.stageManager.drawLaserHazards = (ctx) => {
      const pal = telegraphPalette();
      if (!pal.outline) return origDrawLaserHazards(ctx);
      for (const laser of game.stageManager.laserHazards || []) drawLaserColorblind2D(ctx, laser, pal);
    };
  }
  installZombieHitFlash2D();
  extendCampaignFor3D(game.stageManager, waves);
  installSecretBossesOnWaves(waves, z => dressCreature2D(z, comboCam));
  installNewFoes(game.stageManager);
  installRoomShapes(game.stageManager, waves);
  installStageRules();
  installPurpleAllySystem(allies, input, speech2d, speech3d, shop);
  dressSquad2D(allies);
  ensure2DExpansionDOM();
  const mega = new MegaFeaturesController({ is3D: false });
  mega.installKillHook(() => game.groundY);
  let megaUI = null;

  const stageManager = game.stageManager;

  // Sandbox & Physics State
  const sandbox = {
    enabled: false,
    godMode: true,
    flight: false,
    freezeAI: false,
    selectedWeapon: 'pencil',
    selectedBlock: 'button_box',
    selectedSpawn: 'old_tock',
    blocks: [],
    groundHoles: [],
    lastSpaceTapTime: 0,
    lastSafeIslandX: -650,
    activeDamagePhase: null,
    lastDamageCause: '',
    lastDeathReason: '',
    prevEnemyYs: new WeakMap()
  };

  function updateDeathBannerDOM(reason) {
    const finalText = reason || 'The Second Coming was defeated in battle';
    if (typeof document === 'undefined') return finalText;
    let banner = document.getElementById('gameover-death-reason');
    if (!banner) {
      ensure2DExpansionDOM();
      banner = document.getElementById('gameover-death-reason');
    }
    const textSpan = document.getElementById('gameover-death-text');
    if (textSpan) {
      textSpan.textContent = finalText;
    } else if (banner) {
      banner.textContent = `💀 HOW YOU DIED: ${finalText}`;
    }
    return finalText;
  }

  function inferCurrent2DDamageCause(player) {
    if (player?._pendingDamageCause) return player._pendingDamageCause;
    if (player?._activeAttacker) return formatAttackerDeathMessage(player._activeAttacker);

    if (sandbox.activeDamagePhase === 'stage_hazards') {
      return stageManager.theme === 'video_studio'
        ? 'The Second Coming was vaporized by a Skip-Ad Laser'
        : 'The Second Coming was vaporized by a Security Laser';
    }

    if (sandbox.activeDamagePhase === 'projectiles') {
      if (projectiles.isUpdatingProjectiles) {
        let bestProj = null;
        let bestDist = Infinity;
        const py = (player?.y || 0) - 30;
        for (const p of projectiles.projectiles || []) {
          if (!p) continue;
          if (p.type === 'doom_laser' && p.hitPlayer) {
            bestProj = p;
            break;
          }
          if (!p.isHostile) continue;
          const d = Math.hypot((p.x || 0) - (player?.x || 0), (p.y || 0) - py);
          if (d < bestDist) {
            bestDist = d;
            bestProj = p;
          }
        }
        if (bestProj) return formatProjectileDeathMessage(bestProj);
      }
      return formatProjectileDeathMessage({ type: 'acid_pool' });
    }

    if (sandbox.activeDamagePhase === 'enemies') {
      let closest = null;
      let bestDist = Infinity;
      for (const z of waves.zombies || []) {
        if (!z || z.isDead) continue;
        const d = Math.hypot(z.x - (player?.x || 0), z.y - (player?.y || 0));
        if (d < bestDist) {
          bestDist = d;
          closest = z;
        }
      }
      if (closest) return formatAttackerDeathMessage(closest);
    }

    return player?.lastDamageCause || sandbox.lastDamageCause || 'The Second Coming was defeated in battle';
  }

  // Zero-alloc 2D Camera Adapter for SpeechBubbleManager3D
  const projOut = { x: 0, y: 0, zDepth: 0, scale: 1, visible: true };
  const cameraAdapter2D = {
    getViewportSize: () => game.camera.getViewportSize(),
    worldToScreen: (wx, wy) => {
      const pt = game.camera.worldToScreen(wx, wy, false);
      const vp = game.camera.getViewportSize();
      projOut.x = pt.x;
      projOut.y = pt.y;
      projOut.zDepth = 0;
      projOut.scale = clamp(game.camera.getEffectiveZoom?.() || 1, 0.85, 1.18);
      projOut.visible = pt.x >= -200 && pt.x <= vp.width + 200 && pt.y >= -200 && pt.y <= vp.height + 200;
      return projOut;
    }
  };

  // --------------------------------------------------------------------------
  // Stage Manager Render & Solid-Platform Extensions
  // --------------------------------------------------------------------------
  let suppressCreativeBlocksInPlatformDraw = false;
  const origGetAllSolidPlatforms = stageManager.getAllSolidPlatforms.bind(stageManager);
  stageManager.getAllSolidPlatforms = () => {
    const list = origGetAllSolidPlatforms();
    if (!suppressCreativeBlocksInPlatformDraw) {
      for (let i = 0; i < sandbox.blocks.length; i++) {
        const b = sandbox.blocks[i];
        if (b && !b.broken && b.texKey !== 'lava') {
          list.push(b);
        }
      }
    }
    return list;
  };

  const origDrawPlatforms = stageManager.drawPlatforms.bind(stageManager);
  stageManager.drawPlatforms = (ctx) => {
    suppressCreativeBlocksInPlatformDraw = true;
    try {
      const stageOnlyPlatforms = origGetAllSolidPlatforms();
      depth2d.drawPlatformDepthShadows(ctx, stageOnlyPlatforms);
      if (!drawCustomStagePlatforms2D(stageManager, ctx, stageOnlyPlatforms)) {
        origDrawPlatforms(ctx);
      }
    } finally {
      suppressCreativeBlocksInPlatformDraw = false;
    }
  };

  const origDrawDesktopBackground = stageManager.drawDesktopBackground.bind(stageManager);
  // One depth-plane callback for the whole session (it reads the current frame's ctx and
  // groundY), so drawing the background allocates no closure per frame. The mid plane is
  // skipped from quality tier 1, like Effects: REDUCED.
  let depthPlaneCtx = null;
  let depthPlaneGroundY = 0;
  const renderDepthPlanes = () => {
    if (!depthPlaneCtx || (stageManager.whiteVoidProgress || 0) >= 0.85) return;
    depth2d.drawBackgroundDepthPlanes(
      depthPlaneCtx,
      stageManager,
      game.camera,
      depthPlaneGroundY,
      // Our own places fill the middle distance themselves
      particles.reducedEffects === true || qualityTier >= 1 || isPlace(stageManager.theme)
    );
    drawMural(depthPlaneCtx, stageManager, game.camera, depthPlaneGroundY);
  };
  stageManager.drawDesktopBackground = (ctx, groundY) => {
    depthPlaneCtx = ctx;
    depthPlaneGroundY = groundY;

    const halfView = game.camera.getViewportSize().width / 2 / (game.camera.getEffectiveZoom?.() || 1) + 80;
    stageManager.viewX0 = game.camera.x - halfView;
    stageManager.viewX1 = game.camera.x + halfView;
    stageManager.reducedMotion2D = particles.reducedEffects === true;
    stageManager.signInk = null; // a place puts paper under the mission
    const handledCustom = drawExpandedStageBackground2D(stageManager, ctx, groundY, renderDepthPlanes);
    if (handledCustom) {
      stageManager.drawCampaignSignal(ctx, stageManager.bounds.minX, stageManager.bounds.minY);
      return;
    }

    origDrawDesktopBackground(ctx, groundY);

    renderDepthPlanes();
  };

  const origDrawDesktopIcons = stageManager.drawDesktopIcons.bind(stageManager);
  installDoors2D(game, stageManager, particles);
  stageManager.drawDesktopIcons = (ctx) => {
    if (stageManager.isTrophyRoom) return; // statues stand there instead (statues2d.js)
    const camX = Number.isFinite(game.camera?.x) ? game.camera.x : 0;
    ctx.save();
    ctx.translate(camX * (1 - DEPTH_PARALLAX.ICONS), 0);
    ctx.globalAlpha = 0.86;
    if (!drawPlaceIcons2D(ctx, stageManager.theme, stageManager.desktopIcons)) origDrawDesktopIcons(ctx);
    ctx.restore();
  };

  const origDrawErrorPopups = stageManager.drawErrorPopups.bind(stageManager);
  stageManager.drawErrorPopups = (ctx) => {
    if (!stageManager.errorPopups?.length) return;
    const camX = Number.isFinite(game.camera?.x) ? game.camera.x : 0;
    ctx.save();
    ctx.translate(camX * 0.16, 0);
    ctx.globalAlpha = 0.9;
    if (!drawPlacePopups2D(ctx, stageManager.theme, stageManager.errorPopups)) origDrawErrorPopups(ctx);
    ctx.restore();
  };

  // The ground comes with the room. What is left is the readout of the indoor stages.
  stageManager.drawFloor = (ctx, groundY) => {
    if (NO_READOUT_2D.has(stageManager.theme) || isOpenEdgeTheme(stageManager.theme)) return;
    drawStageFloor2D(stageManager, ctx, groundY, stageManager.viewX0, stageManager.viewX1);
  };

  // --------------------------------------------------------------------------
  // Player Protection, Death-Cause Tracking & Special Creative Weapon Hooks
  // --------------------------------------------------------------------------
  function decoratePlayerInstance(player) {
    if (!player || player._decorated2DExpansion) return player;
    player._decorated2DExpansion = true;
    installBackupCopy(shop);
    installForks(shop, { save, between: () => sandbox.enabled || forkTime(stageManager) });
    syncBackupHud();

    const origDie = player.die.bind(player);
    player.die = () => {
      if (player.isDead || (!player.isSecond && mega.mode !== 'versus' && spendBackupCopy(player, waves.zombies))) return;
      const reason = resolvePlayerDeathCause(player, sandbox.lastDamageCause);
      player.lastDeathReason = reason;
      if (mega.p2.active) { // a friend can still help, and a duel has its own words
        player._pendingDamageCause = null;
        origDie();
        return;
      }
      sandbox.lastDeathReason = reason;
      player._pendingDamageCause = null;
      origDie();
      updateDeathBannerDOM(reason);
      particles.addTextBanner(player.x, player.y - 96, `💀 ${reason.toUpperCase()}`, '#fde047');
    };

    const origTakeDamage = player.takeDamage.bind(player);
    player.takeDamage = (amount, knockbackDir = 0, knockbackPower = 300) => {
      if (player.isGodMode || (sandbox.enabled && sandbox.godMode)) {
        player._pendingDamageCause = null;
        return;
      }
      if (!player.isDead && player.iFrames <= 0 && !player.isRolling && !player.isAwakened && amount > 0) {
        const cause = inferCurrent2DDamageCause(player);
        player.lastDamageCause = cause;
        sandbox.lastDamageCause = cause;
      }
      player._pendingDamageCause = null;
      origTakeDamage(amount, knockbackDir, knockbackPower);
    };

    const origExecuteWeaponAttack = player.executeWeaponAttack.bind(player);
    player.executeWeaponAttack = (zombies, camera) => {
      const started = origExecuteWeaponAttack(zombies, camera);
      if (!started) return false;
      onWeaponSwing(player);

      // Check Creative Block hits (light fireworks, crack present, pulse Clock Heart)
      triggerCreativeBlockStrike(player.x + player.facing * 68, player.y - 30, 95);
      mega.onPlayerMeleeOrWeaponHit(player, zombies, camera, true);
      return true;
    };

    const origExecuteLightCombo = player.executeLightCombo.bind(player);
    player.executeLightCombo = (zombies, camera) => {
      const started = origExecuteLightCombo(zombies, camera);
      if (started) {
        triggerCreativeBlockStrike(player.x + player.facing * 52, player.y - 30, 78);
        mega.onPlayerMeleeOrWeaponHit(player, zombies, camera, false);
      }
      return started;
    };

    if (typeof player.resolveGrabContact === 'function') {
      const origResolveGrab = player.resolveGrabContact.bind(player);
      player.resolveGrabContact = (target, camera) => {
        const res = origResolveGrab(target, camera);
        mega.onPlayerMeleeOrWeaponHit(player, waves.zombies, camera, false);
        return res;
      };
    }

    mega.applyCharacterToPlayer(player);
    wrapMeleeFeedback(player, { audio, onBlow: (...blow) => stageRules.blow(...blow) });
    wrapDamageFeedback(player, () => game.camera);
    wrapComboCamShield(player);
    wrapComboFinisher(player);

    if (sandbox.enabled) {
      player.isGodMode = sandbox.godMode;
      player.isCreativeFlight = sandbox.flight;
      if (sandbox.selectedWeapon) {
        player.weaponType = sandbox.selectedWeapon;
        player.temporaryWeaponTimer = 0;
      }
    }
    return player;
  }

  decoratePlayerInstance(game.player);
  mega.onSecondJoins = decoratePlayerInstance; // before a duel gives both their own rules for blows

  // --------------------------------------------------------------------------
  // Creative Voxel Block Builder Actions (Place, Clear, Fireworks, Lucky)
  // --------------------------------------------------------------------------
  function detachEntitiesStandingOn(targetPlatform) {
    if (!targetPlatform) return;
    if (game.player?.standingPlatform === targetPlatform) {
      game.player.standingPlatform = null;
      game.player.isGrounded = false;
    }
    for (const z of waves.zombies || []) {
      if (z && z.standingPlatform === targetPlatform) {
        z.standingPlatform = null;
        z.isGrounded = false;
      }
    }
  }

  function placeCreativeBlock(texKey, options = null) {
    let requestedKey = texKey;
    const sel = typeof document !== 'undefined' ? document.getElementById('creative-block-select') : null;
    if (!requestedKey && sel?.value) {
      sandbox.selectedBlock = sel.value;
    }
    requestedKey = requestedKey || sandbox.selectedBlock;
    const validKey = CREATIVE_BLOCK_TYPES_2D.includes(requestedKey) || isLooseFile(requestedKey) ? requestedKey : 'button_box';
    if (!options?.silent) {
      sandbox.selectedBlock = validKey;
      if (sel && sel.value !== validKey) {
        sel.value = validKey;
      }
    }
    const player = game.player;
    const grid = CREATIVE_BLOCK_SIZE_2D; // 68
    const snappedX = Number.isFinite(options?.x)
      ? clamp(options.x, -952, 952)
      : clamp(Math.round(((player?.x || 0) + (player?.facing || 1) * 84) / grid) * grid, -952, 952);

    // Stack neatly on top of existing blocks in the same column
    let baseBottomY = Number.isFinite(options?.y)
      ? options.y
      : (player && player.y < game.groundY - 10 ? Math.round(player.y / grid) * grid : game.groundY);
    if (!Number.isFinite(options?.y)) {
      for (let i = 0; i < sandbox.blocks.length; i++) {
        const existing = sandbox.blocks[i];
        if (!existing || existing.broken) continue;
        if (Math.abs(existing.x - snappedX) < grid * 0.6 && existing.y - existing.height <= baseBottomY) {
          baseBottomY = Math.min(baseBottomY, existing.y - existing.height);
        }
      }
    }
    baseBottomY = Math.max(-544, baseBottomY);

    const block = {
      x: snappedX,
      y: baseBottomY,
      z: 0,
      width: grid,
      height: grid,
      depth3d: grid,
      texKey: validKey,
      title: validKey.toUpperCase(),
      appType: 'creative',
      damage: validKey === 'lava' ? 20 : 0,
      fuseTimer: bursts(validKey) && !options?.armedOnHit ? 2.2 : undefined,
      broken: false
    };
    if (sandbox.blocks.length >= 64) {
      sandbox.blocks.shift();
    }
    sandbox.blocks.push(block);
    if (!options?.silent) {
      audio.playBlockPlace?.();
      particles.createDust(block.x, block.y - grid * 0.5, 6);
      particles.addDamageText(block.x, block.y - grid - 10, validKey.replaceAll('_', ' ').toUpperCase(), false, '#34d399');
    }
    return block;
  }

  function spawnStageVoxelProps() {
    sandbox.groundHoles.push(...(stageManager.gaps || []));
    const specs = stageManager.theme === 'pencil_village'
      ? VILLAGE_BLOCKS
      : (stageManager.theme === 'desert_pyramid'
        ? DESERT_PYRAMID_TRAP_BLOCKS
        : (stageManager.theme === 'spillover'
          ? SPILLOVER_BLOCKS
          : (stageManager.theme === 'the_sift' ? THE_SIFT_SANCTUM_BLOCKS : null)));
    if (!specs) return;
    for (let i = 0; i < specs.length; i++) {
      const spec = specs[i];
      placeCreativeBlock(spec.texKey, {
        x: spec.x,
        y: game.groundY + (spec.y || 0),
        armedOnHit: Boolean(spec.armedOnHit),
        silent: true
      });
    }
  }

  function clearCreativeBlocks() {
    sandbox.blocks.length = 0;
    sandbox.groundHoles.length = 0;
    if (game.player) {
      game.player._fallingHole2D = null;
      if (game.player.standingPlatform?.appType === 'creative') {
        game.player.standingPlatform = null;
        game.player.isGrounded = false;
      }
    }
  }

  function isOverGroundHole2D(x, margin = 12) {
    if (stageManager.isTrophyRoom || sandbox.groundHoles.length === 0) return false;
    return isPointInGroundHole(x, 0, sandbox.groundHoles, margin, true);
  }

  function carveGroundCrater2D(cx, cy, options = {}) {
    if (stageManager.isTrophyRoom) return null;
    if (cy < game.groundY - GROUND_CRATER_MAX_Y_DIST || cy > game.groundY + 120) return null;

    const crater = computeSafeGroundCraterBounds(cx, 0, {
      entranceX: stageManager.entranceDoor?.x ?? -900,
      exitX: stageManager.exitDoor?.x ?? 900,
      ...options
    });
    if (!crater) return null;

    const merged = mergeOrAppendGroundCrater(sandbox.groundHoles, crater, true);

    // Immediately drop grounded entities whose floor support was just blown open!
    if (game.player && !game.player.standingPlatform && isOverGroundHole2D(game.player.x)) {
      game.player.isGrounded = false;
    }
    for (let i = 0; i < waves.zombies.length; i++) {
      const z = waves.zombies[i];
      if (z && !z.isDead && !z.standingPlatform && !z.isFlying && z.type !== 'foldwing' && isOverGroundHole2D(z.x)) {
        z.isGrounded = false;
      }
    }

    particles.createHitSparks(merged.cx, game.groundY - 4, 14, '#a16207');
    particles.createDust(merged.cx, game.groundY, 12);
    return merged;
  }

  // Stamp voxel texKey onto E-key SketchBlocks so they render crisp 16x16 pixel art
  projectiles._afterSpawnSketchBlock2D = (block, type) => {
    if (!block) return;
    if (sandbox.enabled) {
      const sel = typeof document !== 'undefined' ? document.getElementById('creative-block-select') : null;
      const picked = sel?.value || sandbox.selectedBlock;
      block.texKey = CREATIVE_BLOCK_TYPES_2D.includes(picked) ? picked : 'button_box';
    } else {
      block.texKey = type === 'ink_stone' ? 'ink_stone' : 'sketch_block';
    }
  };
  if (!projectiles._wrappedSpawnSketchBlock2D) {
    projectiles._wrappedSpawnSketchBlock2D = true;
    const origSpawnSketchBlock = projectiles.spawnSketchBlock.bind(projectiles);
    projectiles.spawnSketchBlock = (x, y, type = 'ink_stone') => {
      const res = origSpawnSketchBlock(x, y, type);
      const newest = projectiles.sketchBlocks[projectiles.sketchBlocks.length - 1];
      projectiles._afterSpawnSketchBlock2D?.(newest, type);
      return res;
    };
  }

  function blastBlocksInRadius2D(cx, cy, radius = 240, sourceBlock = null) {
    let destroyedCount = 0;

    // 1. Destroy nearby Creative / World Voxel Blocks (and chain-light fireworks / crack presents!)
    for (let i = 0; i < sandbox.blocks.length; i++) {
      const other = sandbox.blocks[i];
      if (!other || other.broken || other === sourceBlock) continue;
      const otherCenterY = other.y - (other.height || 68) * 0.5;
      const dist = Math.hypot(other.x - cx, otherCenterY - cy);
      if (dist > radius) continue;

      if (bursts(other.texKey)) {
        other.isIgnited = true;
        other.fuseTimer = Math.min(other.fuseTimer ?? 99, 0.25);
        particles.createHitSparks(other.x, otherCenterY, 6, '#f87171');
      } else if (opens(other.texKey)) {
        detachEntitiesStandingOn(other);
        openPresent(other);
        destroyedCount++;
      } else {
        other.broken = true;
        detachEntitiesStandingOn(other);
        const pal = getBlockPalette2D(other.texKey);
        particles.createHitSparks(other.x, otherCenterY, 10, pal.base);
        particles.createHitSparks(other.x, otherCenterY, 4, pal.light);
        particles.createDust(other.x, otherCenterY, 5);
        destroyedCount++;
      }
    }

    // Prune non-source broken blocks immediately so getAllSolidPlatforms & render update right away
    for (let i = sandbox.blocks.length - 1; i >= 0; i--) {
      const b = sandbox.blocks[i];
      if (b && b.broken && b !== sourceBlock) {
        sandbox.blocks.splice(i, 1);
      }
    }

    // 2. Also blow up nearby [E] SketchBlocks so ALL placed blocks in blast radius shatter!
    const sBlocks = projectiles.sketchBlocks || [];
    for (let i = sBlocks.length - 1; i >= 0; i--) {
      const sb = sBlocks[i];
      if (!sb) continue;
      const sbCenterY = sb.y - (sb.height || 60) * 0.5;
      if (Math.hypot(sb.x - cx, sbCenterY - cy) <= radius) {
        detachEntitiesStandingOn(sb);
        const pal = getBlockPalette2D(sb.texKey || 'ink_stone');
        particles.createHitSparks(sb.x, sbCenterY, 10, pal.base);
        particles.createDust(sb.x, sbCenterY, 5);
        sBlocks.splice(i, 1);
        destroyedCount++;
      }
    }

    return destroyedCount;
  }

  function burstBlock(block) {
    if (!block || block.broken) return;
    block.broken = true;
    detachEntitiesStandingOn(block);

    const centerY = block.y - (block.height || 68) * 0.5;
    audio.playFinisherImpact?.();
    game.camera?.addShake?.(0.72);
    particles.addShockwave(block.x, centerY, 240, '#ef4444', 12);
    particles.createHitSparks(block.x, centerY, 22, '#facc15');
    particles.createDust(block.x, centerY, 10);
    particles.addComicPopup(block.x, block.y - 68, 'KA-BOOM!', '#ef4444', '#fde047');

    // Blow up the blocks around it and light the firework boxes next to it
    blastBlocksInRadius2D(block.x, centerY, 240, block);

    // Carve a destructible crater into the arena ground if fireworks go off near floor level!
    carveGroundCrater2D(block.x, centerY);

    // Damage enemies in blast radius
    for (const z of waves.zombies) {
      if (!z || z.isDead) continue;
      const dist = Math.hypot(z.x - block.x, z.y - block.y);
      if (dist <= 240) {
        const dir = z.x >= block.x ? 1 : -1;
        withArena('firework', () => z.takeDamage?.(220, dir, 720, true));
      }
    }

    // Damage player if caught in blast while God Mode is OFF
    const player = game.player;
    if (player && !player.isDead && !player.isGodMode && !(sandbox.enabled && sandbox.godMode)) {
      const pDist = Math.hypot(player.x - block.x, (player.y - 30) - centerY);
      if (pDist <= 195) {
        const dir = player.x >= block.x ? 1 : -1;
        player._pendingDamageCause = 'The Second Coming was blown up by a firework box';
        sandbox.lastDamageCause = 'The Second Coming was blown up by a firework box';
        player.takeDamage(42, dir, 580);
      }
    }
  }

  function openPresent(block) {
    if (!block || block.broken) return;
    block.broken = true;
    detachEntitiesStandingOn(block);
    audio.playUpgradeBuy?.();
    particles.addShockwave(block.x, block.y - 34, 130, '#facc15', 8);
    particles.createHitSparks(block.x, block.y - 34, 14, '#fde047');

    const roll = Math.floor(Math.abs(block.x + stageManager.stageTime * 10)) % 3;
    if (roll === 0) {
      combat.ink += 250;
      particles.addTextBanner(block.x, block.y - 78, '★ LUCKY JACKPOT: +250 INK! ★', '#fde047');
    } else if (roll === 1) {
      game.player.superMeter = game.player.maxSuper;
      particles.addTextBanner(block.x, block.y - 78, '⚡ LUCKY SURGE: FULL AWAKENING! ⚡', '#38bdf8');
    } else {
      game.player.heal(60);
      for (const z of waves.zombies) {
        if (z && !z.isDead && Math.hypot(z.x - block.x, z.y - block.y) <= 220) {
          z.takeDamage?.(120, z.x >= block.x ? 1 : -1, 560, true);
        }
      }
      particles.addTextBanner(block.x, block.y - 78, '🍀 LUCKY NOVA +60 HP! 🍀', '#34d399');
    }
  }

  function triggerCreativeBlockStrike(hitX, hitY, radius = 85) {
    for (let i = 0; i < sandbox.blocks.length; i++) {
      const b = sandbox.blocks[i];
      if (!b || b.broken) continue;
      const centerY = b.y - b.height * 0.5;
      if (Math.hypot(b.x - hitX, centerY - hitY) <= radius) {
        if (bursts(b.texKey)) {
          b.isIgnited = true;
          b.fuseTimer = Math.min(b.fuseTimer ?? 99, 0.65);
          particles.addDamageText(b.x, b.y - b.height - 12, '🧨 FUSE LIT!', false, '#f87171');
        } else if (opens(b.texKey)) {
          openPresent(b);
        } else if (b.texKey === 'clock_heart') {
          particles.addShockwave(b.x, centerY, 155, '#f97316', 9);
          particles.createHitSparks(b.x, centerY, 12, '#fde047');
          for (const z of waves.zombies) {
            if (z && !z.isDead && Math.hypot(z.x - b.x, z.y - b.y) <= 175) {
              z.takeDamage?.(85, z.x >= b.x ? 1 : -1, 460, true);
            }
          }
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // Creative Sandbox Actions (Spawner, Allies, Nuke, Max Stats, Exit, Toggle)
  // --------------------------------------------------------------------------
  function computeCreativeSpawnX(baseDist = 205, extraOffset = 0) {
    const px = Number.isFinite(game.player?.x) ? game.player.x : 0;
    let dir = (game.player?.facing || 1) >= 0 ? 1 : -1;
    if (px + dir * (baseDist + extraOffset) > 870) dir = -1;
    else if (px + dir * (baseDist + extraOffset) < -870) dir = 1;
    return clamp(px + dir * (baseDist + extraOffset), -870, 870);
  }

  function spawnCreativeEntity(type) {
    let requested = type;
    if (!requested && typeof document !== 'undefined') {
      const sel = document.getElementById('creative-spawn-select');
      if (sel?.value) sandbox.selectedSpawn = sel.value;
    }
    requested = requested || sandbox.selectedSpawn || 'old_tock';
    const normalized = requested === 'basic'
      ? 'walker'
      : (requested === 'necromancer' ? 'stalker' : resolveBossType(requested));
    sandbox.selectedSpawn = normalized;

    waves.isWaveActive = true;
    waves.isWaveClearing = false;

    // Keep Creative arena silky-smooth if dozens of mobs are spawned back-to-back
    while (waves.zombies.length >= 28) {
      const idx = waves.zombies.findIndex((z) => z && !z.isBoss);
      waves.zombies.splice(idx >= 0 ? idx : 0, 1);
    }

    const origGetSafeSpawnX = waves.getSafeSpawnX.bind(waves);

    if (normalized === 'mercenary_squad') {
      const mercs = ['mercenary_agent', 'mercenary_ballista', 'mercenary_primal', 'mercenary_hazard'];
      const beforeLen = waves.zombies.length;
      for (let i = 0; i < mercs.length; i++) {
        const targetX = computeCreativeSpawnX(155, i * 68);
        try {
          waves.getSafeSpawnX = () => targetX;
          waves._creativeSpawnX = targetX;
          waves.spawnZombie(mercs[i], game.player, game.groundY, game.camera);
        } finally {
          waves.getSafeSpawnX = origGetSafeSpawnX;
          waves._creativeSpawnX = undefined;
        }
        const spawnedMerc = waves.zombies[waves.zombies.length - 1];
        if (spawnedMerc) {
          spawnedMerc.x = targetX;
          spawnedMerc.facing = targetX >= (game.player?.x || 0) ? -1 : 1;
        }
      }
      const lead = waves.zombies[beforeLen];
      if (lead) {
        particles.addDamageText(lead.x, lead.y - 96, '⚡ SPAWNED: MERCENARY SQUAD', false, '#facc15');
      }
      return waves.zombies.slice(beforeLen);
    }

    const stagger = ((sandbox.spawnSerial = ((sandbox.spawnSerial || 0) + 1) % 4)) * 42;
    const targetX = computeCreativeSpawnX(205, stagger);
    try {
      waves.getSafeSpawnX = () => targetX;
      waves._creativeSpawnX = targetX;
      waves.spawnZombie(normalized, game.player, game.groundY, game.camera);
    } finally {
      waves.getSafeSpawnX = origGetSafeSpawnX;
      waves._creativeSpawnX = undefined;
    }

    const spawned = waves.zombies[waves.zombies.length - 1] || null;
    if (spawned) {
      spawned.x = targetX;
      spawned.facing = targetX >= (game.player?.x || 0) ? -1 : 1;
      const label = (spawned.name || normalized.replaceAll('_', ' ')).toUpperCase();
      particles.addDamageText(
        spawned.x,
        spawned.y - (spawned.height || 64) - 18,
        `⚡ SPAWNED: ${label}`,
        false,
        '#facc15'
      );
    }
    return spawned;
  }

  function summonAllAllies() {
    allies.unlocked.king = true;
    allies.unlocked.purple = true;
    for (const k of Object.keys(allies.cooldowns)) {
      allies.cooldowns[k] = 0;
      allies.recoveryStates[k] = false;
    }
    const roster = ['red', 'blue', 'yellow', 'green', 'cursor', 'chosen', 'king', 'purple'];
    roster.forEach((allyType, idx) => {
      const offsetX = clamp(game.player.x + (idx - 3.5) * 52, -900, 900);
      allies.summonAlly(allyType, offsetX, game.groundY, game.player.facing, waves.zombies);
    });
    speech3d.spawnSpeechBubble('orange', 'STICK SQUAD ASSEMBLE!', {
      style: 'comic',
      priority: 4,
      mood: '★',
      anchor: game.player,
      bypassCooldown: true
    });
  }

  function nukeAllEnemies() {
    waves.spawnQueue.length = 0;
    for (let i = waves.zombies.length - 1; i >= 0; i--) {
      const z = waves.zombies[i];
      if (!z || z.isDead) continue;
      if (typeof z.die === 'function') z.die(true);
      else z.isDead = true;
    }
    waves.zombies.length = 0;
    waves.bossZombie = null;
    game.camera?.addShake?.(0.75);
    particles.addShockwave(game.player.x, game.player.y - 36, 360, '#ff3344', 14);
    particles.addTextBanner(game.player.x, game.player.y - 95, '💥 SANDBOX NUKE CLEARED ARENA! 💥', '#ffea00');
  }

  function maxAllStats() {
    for (const upgrade of shop.upgrades) {
      while (upgrade.level < upgrade.maxLevel) {
        upgrade.level++;
        upgrade.apply(game.player);
      }
    }
    game.player.hp = game.player.maxHp;
    game.player.superMeter = game.player.maxSuper;
    combat.ink = Math.max(combat.ink, 9999);
    audio.playUpgradeBuy?.();
    particles.addTextBanner(game.player.x, game.player.y - 90, '⬆️ ALL STATS MAXED! ⬆️', '#34d399');
  }

  function unlockStageExit() {
    game.route?.stop();
    waves.spawnQueue.length = 0;
    stageManager.isObjectiveComplete = true;
    stageManager.exitDoor.isOpen = true;
    audio.playDoorUnlock?.();
    particles.addShockwave(stageManager.exitDoor.x, stageManager.exitDoor.y - 45, 130, '#10b981', 8);
    particles.addTextBanner(stageManager.exitDoor.x, stageManager.exitDoor.y - 115, '🚪 EXIT UNLOCKED! 🚪', '#34d399');
  }

  function equipCreativeWeapon(weaponType) {
    sandbox.selectedWeapon = weaponType;
    if (game.player) {
      game.player.weaponType = weaponType;
      game.player.temporaryWeaponTimer = 0;
      particles.addDamageText(
        game.player.x,
        game.player.y - 78,
        `EQUIPPED: ${weaponType.replaceAll('_', ' ').toUpperCase()}`,
        false,
        '#38bdf8'
      );
    }
    if (typeof document !== 'undefined') {
      const sel = document.getElementById('creative-weapon-select');
      if (sel && sel.value !== weaponType) sel.value = weaponType;
    }
  }

  function syncCreativeUI() {
    if (typeof document === 'undefined') return;
    const dock = document.getElementById('creative-dock');
    const hudBtn = document.getElementById('btn-creative-toggle');
    const godBtn = document.getElementById('creative-god-btn');
    const flyBtn = document.getElementById('creative-fly-btn');
    const aiBtn = document.getElementById('creative-freeze-ai-btn');

    if (dock) dock.classList.toggle('active', sandbox.enabled);
    if (hudBtn) {
      hudBtn.classList.toggle('active', sandbox.enabled);
      const lbl = hudBtn.querySelector('.hud-btn-label');
      if (lbl) lbl.textContent = sandbox.enabled ? 'Creative: ON (C)' : 'Creative: OFF (C)';
    }
    if (godBtn) {
      godBtn.classList.toggle('active', sandbox.godMode);
      godBtn.textContent = sandbox.godMode ? '🛡️ God: ON' : '🛡️ God: OFF';
    }
    if (flyBtn) {
      flyBtn.classList.toggle('active', sandbox.flight);
      flyBtn.textContent = sandbox.flight ? '✈️ Fly: ON' : '✈️ Fly: OFF';
    }
    if (aiBtn) {
      aiBtn.classList.toggle('active', sandbox.freezeAI);
      aiBtn.textContent = sandbox.freezeAI ? '⏸️ AI: FROZEN' : '⏸️ AI: RUN';
    }
  }

  function setCreativeMode(enabled) {
    if (enabled) game.route?.enterSideMode();
    sandbox.enabled = Boolean(enabled);
    if (!sandbox.enabled) {
      sandbox.flight = false;
      sandbox.freezeAI = false;
      if (game.player) {
        game.player.isGodMode = false;
        game.player.isCreativeFlight = false;
      }
    } else if (game.player) {
      game.player.isGodMode = sandbox.godMode;
      game.player.isCreativeFlight = sandbox.flight;
      if (sandbox.godMode) {
        game.player.hp = game.player.maxHp;
        game.player.superMeter = game.player.maxSuper;
        combat.ink = Math.max(combat.ink, 9999);
      }
      speech3d.spawnSpeechBubble('orange', 'CREATIVE SANDBOX ONLINE!', {
        style: 'comic',
        priority: 4,
        mood: '★',
        anchor: game.player,
        bypassCooldown: true
      });
    }
    syncCreativeUI();
    return sandbox.enabled;
  }

  // --------------------------------------------------------------------------
  // Level Selector Sync & Stage Jump
  // --------------------------------------------------------------------------
  function syncStageSelectors() {
    if (typeof document === 'undefined') return;
    const currentVal = String(stageManager.isTrophyRoom ? 35 : stageManager.currentStage);
    for (const id of ['title-stage-select', 'hud-stage-select', 'pause-stage-select']) {
      const sel = document.getElementById(id);
      if (!sel) continue;
      if (sel.options.length !== STAGE_OPTIONS_2D.length) {
        sel.innerHTML = '';
        for (const opt of STAGE_OPTIONS_2D) {
          const el = document.createElement('option');
          el.value = String(opt.value);
          el.textContent = opt.label;
          sel.appendChild(el);
        }
      }
      sel.value = currentVal;
    }
  }

  const fightTalk = new FightTalk();
  function resetMegaStageState(suppressModeReset = false) {
    fightTalk.reset();
    if (!suppressModeReset) {
      mega.mode = 'campaign';
      mega.bossRushActive = false;
      if (mega.p2.mode === 'versus') mega.stopP2Mode();
    }
    resetChefWorld();
    mega.stageElapsed = 0;
    mega.stageRankAwardedFor = -1;
    game.route?.begin(sandbox.enabled);
    doorMotif.begin();
    mega.lootDrops.length = 0;
    mega.spawnStageToys(stageManager, game.groundY);
    if (game.player) mega.applyCharacterToPlayer(game.player);
    mega.team.enter(game.player, clamp((stageManager.entranceDoor?.x ?? -900) + 75, -900, 900), game.groundY);
  }

  function launchSecretBoss(bossType) {
    const targetStage = secretBossStage(bossType);
    jumpToStage(targetStage, { freshStart: game.state === 'TITLE', creative: false, secretBoss: true });
    waves.spawnQueue.length = 0;
    waves.zombies.length = 0;
    waves.bossZombie = null;
    waves.isWaveActive = true;
    waves.isWaveClearing = false;
    game.route?.stop();
    stageRules.sitOut(stageManager);
    waves.spawnZombie(bossType, game.player, game.groundY, game.camera);
    syncStageSelectors();
  }

  // Picking Stage 35 from a menu is a visit, not a victory: it must not record
  // the run, unlock modes, or wipe the Continue checkpoint. Results from a
  // visited room are kept out of the save too (see completeGame below).
  function visitTrophyRoom({ freshStart = false } = {}) {
    if (stageManager.isTrophyRoom && !freshStart) return;
    const prevCheckpoint = game.stageCheckpoint;
    preserveCampaignSave(save, () => {
      if (freshStart) game.startGame({ creative: sandbox.enabled });
      stageManager.isTrophyRoom = false;
      game.enterTrophyRoom();
    });
    game.stageCheckpoint = prevCheckpoint;
    game.trophyVisitOnly = true;
    game.showMissionStrip(34);
    game.syncContinueButton();
  }

  function jumpToStage(stageValue, options = {}) {
    const requested = Number(stageValue);
    if (!Number.isFinite(requested)) return;
    if (options.secretBoss || options.suppressModeReset) game.route?.enterSideMode();
    stageManager.bossVisit = Boolean(options.secretBoss || options.bossVisit);
    if (typeof window !== 'undefined') audio.init?.();

    if (options.creative !== undefined) {
      sandbox.enabled = Boolean(options.creative);
    }

    clearCreativeBlocks();

    if (requested === 35) {
      visitTrophyRoom({ freshStart: game.state === 'TITLE' || Boolean(options.freshStart) });
      resetMegaStageState(Boolean(options.suppressModeReset));
      setCreativeMode(sandbox.enabled);
      syncStageSelectors();
      return;
    }

    const targetStage = clamp(Math.trunc(requested), 1, 34);
    if (game.state === 'TITLE' || options.freshStart) {
      game.startGame({ stage: targetStage, creative: sandbox.enabled, secretBoss: options.secretBoss, suppressModeReset: Boolean(options.suppressModeReset) });
    } else {
      game.advanceStage(targetStage, { suppressModeReset: Boolean(options.suppressModeReset) });
    }
    syncStageSelectors();
  }

  // --------------------------------------------------------------------------
  // Wrap Game Lifecycle Methods (startGame, retryStage, advanceStage, etc.)
  // --------------------------------------------------------------------------
  const origPrepareWeaponPickup = game.prepareWeaponPickup.bind(game);
  game.prepareWeaponPickup = (stage) => {
    origPrepareWeaponPickup(stage === 25 ? 7 : (stage === 31 ? 12 : stage));
  };

  game.showMissionStrip = (stage, prefix = '') => showBriefing(game, stage, prefix);

  game.startGame = (options = {}) => {
    game.route?.newRun(options);
    const checkpoint = options.fromCheckpoint ? save.data.checkpoint : null;
    const requestedStage = Number.isFinite(Number(options.stage)) ? Math.trunc(Number(options.stage)) : null;

    if (requestedStage === 35) {
      visitTrophyRoom({ freshStart: true });
      if (options.creative) setCreativeMode(true);
      syncStageSelectors();
      return;
    }

    const stage = requestedStage
      ? clamp(requestedStage, 1, 34)
      : (checkpoint && checkpoint.stage >= 1 && checkpoint.stage <= 34 ? checkpoint.stage : 1);

    clearCreativeBlocks();
    sandbox.lastDamageCause = '';
    sandbox.lastDeathReason = '';
    // A new run drops last run's perks/mutators; Boss Rush & Endless pass
    // suppressModeReset because they set up their own run state first.
    if (!options.suppressModeReset) mega.resetRunState({ keepP2: true });

    game.hideAllModals();
    game.state = 'PLAYING';
    audio.setBGMDucked?.(false);
    game.reportedLayerErrors.clear();
    input.resetHeldInputs();
    projectiles.reset();
    allies.reset(true, false, stage > 11);
    particles.reset();
    speech2d.reset();
    shop.reset();
    combat.resetRun(checkpoint ? checkpoint.ink ?? 50 : 50);

    stageManager.loadStage(stage);
    spawnStageVoxelProps();
    game.player = decoratePlayerInstance(new Player(stageManager.entranceDoor.x + 30, game.groundY));
    game.player.isGrounded = true;
    sandbox.lastSafeIslandX = clamp(game.player.x, -860, 860);

    if (checkpoint && !requestedStage) {
      combat.score = checkpoint.score | 0;
      combat.totalKills = checkpoint.totalKills | 0;
      combat.maxCombo = checkpoint.maxCombo | 0;
      for (const savedUpgrade of checkpoint.upgrades || []) {
        const upgrade = shop.upgrades.find((entry) => entry.id === savedUpgrade.id);
        if (!upgrade) continue;
        const targetLevel = clamp(savedUpgrade.level | 0, 0, upgrade.maxLevel);
        while (upgrade.level < targetLevel) {
          upgrade.level++;
          upgrade.apply(game.player);
        }
      }
      game.player.hp = game.player.maxHp;
    }

    // Only an explicit creative request starts a sandbox run; Play Now,
    // Continue, Restart and Victory Replay always start a normal run.
    setCreativeMode(options.creative === true);

    game.player.beginDrawIn?.();
    game.camera.snapTo(game.player);
    waves.startWave(stage);
    game.prepareWeaponPickup(stage);
    game.captureStageCheckpoint();
    game.showMissionStrip(stage, checkpoint && !requestedStage ? 'CONTINUE' : '');
    resetMegaStageState(Boolean(options.suppressModeReset));
    syncStageSelectors();
  };

  const origRetryStage = game.retryStage.bind(game);
  game.retryStage = () => {
    clearCreativeBlocks();
    sandbox.lastDamageCause = '';
    sandbox.lastDeathReason = '';
    origRetryStage();
    spawnStageVoxelProps();
    decoratePlayerInstance(game.player);
    if (game.player) {
      game.player.lastDamageCause = '';
      game.player.lastDeathReason = '';
      game.player._pendingDamageCause = null;
    }
    if (sandbox.enabled) {
      game.player.weaponType = sandbox.selectedWeapon;
      game.player.isGodMode = sandbox.godMode;
      game.player.isCreativeFlight = sandbox.flight;
    }
    resetMegaStageState(mega.mode === 'boss_rush' || mega.mode === 'endless' || mega.mode === 'daily');
    syncStageSelectors();
  };

  game.advanceStage = (nextStage, options = {}) => {
    const clampedNext = clamp(Math.trunc(Number(nextStage) || 1), 1, 34);
    clearCreativeBlocks();
    sandbox.lastDamageCause = '';
    sandbox.lastDeathReason = '';
    game.hideAllModals();
    game.state = 'PLAYING';
    audio.setBGMDucked?.(false);
    stageManager.loadStage(clampedNext);
    spawnStageVoxelProps();
    projectiles.reset();
    allies.reset(false, true, clampedNext > 11);
    particles.reset();
    speech2d.reset();
    combat.clearArena();

    decoratePlayerInstance(game.player);
    game.player.lastDamageCause = '';
    game.player.lastDeathReason = '';
    game.player._pendingDamageCause = null;
    game.player.x = stageManager.entranceDoor.x + 30;
    game.player.y = game.groundY;
    game.player.vx = 0;
    game.player.vy = 0;
    game.player.pose = 'idle';
    game.player.attackTimer = 0;
    game.player.weaponTimer = 0;
    game.player.activeMove = null;
    game.player.bufferedMove = null;
    game.player.isRolling = false;
    game.player.rollTimer = 0;
    game.player.diveKick = false;
    game.player.isGrounded = true;
    game.player.airJuggleTarget = null;
    game.player.cancelHook?.(true);
    game.player.squashX = 1.0;
    game.player.squashY = 1.0;
    if (game.player.isAwakened) game.player.deactivateAwakening?.();
    game.player.temporaryWeaponTimer = 0;
    const prevWeapon = game.player.weaponType;
    game.player.weaponType = sandbox.enabled
      ? sandbox.selectedWeapon
      : (mega.unlockedWeapons.has(prevWeapon) ? prevWeapon : 'pencil');
    game.player.stageDamageTaken = 0;
    sandbox.lastSafeIslandX = clamp(game.player.x, -860, 860);

    const isBossCheckpoint = BOSS_STAGES_2D.has(clampedNext);
    const baselineHeal = game.player.maxHp * 0.18;
    const bossSafetyHeal = Math.max(0, game.player.maxHp * 0.75 - game.player.hp);
    game.player.heal(isBossCheckpoint ? Math.max(baselineHeal, bossSafetyHeal) : baselineHeal);

    game.player.beginDrawIn?.();
    game.camera.snapTo(game.player);
    waves.startWave(clampedNext);
    game.reportedLayerErrors.clear();
    game.prepareWeaponPickup(clampedNext);
    game.captureStageCheckpoint();
    game.showMissionStrip(clampedNext);
    particles.addTextBanner(
      game.player.x,
      game.player.y - 70,
      `★ STAGE ${clampedNext}: ${stageManager.stageName} ★`,
      '#ffea00'
    );
    if (isBossCheckpoint) {
      particles.addDamageText(game.player.x, game.player.y - 120, 'BOSS CHECKPOINT: HP READY', false, '#34d399');
    }
    resetMegaStageState(Boolean(options?.suppressModeReset));
    syncStageSelectors();
  };

  const origEnterTrophyRoom = game.enterTrophyRoom.bind(game);
  game.enterTrophyRoom = () => {
    game.trophyVisitOnly = false;
    clearCreativeBlocks();
    origEnterTrophyRoom();
    decoratePlayerInstance(game.player);
    resetMegaStageState(false);
    game.showMissionStrip(34, 'EPILOGUE');
    syncStageSelectors();
  };

  const origCompleteGame = game.completeGame.bind(game);
  game.completeGame = () => {
    if (game.trophyVisitOnly) {
      const prevCheckpoint = game.stageCheckpoint;
      preserveCampaignSave(save, origCompleteGame);
      game.stageCheckpoint = prevCheckpoint;
      game.syncContinueButton();
    } else origCompleteGame();
    dressVictory();
  };

  // Returning to the menu ends the run: Creative, co-op/versus P2, perks and
  // Endless mutators must not carry into the next Play Now or Continue.
  const origPauseGame = game.pauseGame.bind(game);
  game.pauseGame = () => {
    game.route?.pause(combat.stageMaxCombo);
    origPauseGame();
  };
  const origShowTitleScreen = game.showTitleScreen.bind(game);
  game.showTitleScreen = () => {
    game.route?.stop();
    game.route?.newRun();
    setCreativeMode(false);
    mega.resetRunState();
    origShowTitleScreen();
  };

  const origGameOver = game.gameOver.bind(game);
  game.gameOver = () => {
    const deathReason = sandbox.lastDeathReason ||
      game.player?.lastDeathReason ||
      resolvePlayerDeathCause(game.player, sandbox.lastDamageCause);
    updateDeathBannerDOM(deathReason);
    origGameOver();
    if (mega.mode === 'campaign' && !sandbox.enabled) offerStory(stageManager.currentStage);
  };

  // Fix HUD boss label & sync Purple ally slot cooldown in 2D HUD
  let vignetteEl;
  const origSyncHUD = game.syncHUD.bind(game);
  game.syncHUD = () => {
    origSyncHUD();
    const bossLabel = game.getHudElement('boss-name-label');
    if (bossLabel && waves.bossZombie && !waves.bossZombie.isDead && waves.bossZombie.name) {
      bossLabel.innerText = waves.bossZombie.name;
    }
    const purpleSlot = game.getHudElement('ally-purple-slot');
    if (purpleSlot) {
      const cd = allies.cooldowns.purple || 0;
      const recovering = allies.recoveryStates?.purple === true;
      purpleSlot.style.opacity = cd > 0 ? '0.5' : '1.0';
      purpleSlot.style.filter = cd > 0 ? 'grayscale(0.6)' : 'none';
      purpleSlot.classList.toggle('recovering', recovering && cd > 0);
      const status = game.getHudElement('ally-purple-status');
      if (status) {
        status.innerText = cd > 0 ? `${recovering ? '↻' : ''}${Math.ceil(cd)}` : '';
        status.style.opacity = cd > 0 ? '1' : '0';
      }
    }
    megaUI?.syncMegaHUD(game.player, sandbox.enabled);
    if (vignetteEl === undefined) vignetteEl = globalThis.document?.querySelector?.('.screen-vignette') || null;
    syncLowHpVignette(vignetteEl, game.player);
  };

  function wrapEnemyFor2D(z) {
    if (!z || z._wrapped2DEnemyHooks) return;
    z._wrapped2DEnemyHooks = true;

    if (typeof z.update === 'function') {
      const origZUpdate = z.update.bind(z);
      // Explicit parameters (Zombie.update takes 8) so the per-frame call allocates no rest array.
      z.update = (zDt, zGroundY, a3, a4, a5, a6, a7, a8) => {
        const p = game.player;
        const prevAttacker = p ? p._activeAttacker : null;
        if (p) p._activeAttacker = z;
        const mate = mega.team.guest(game.player); // player 2, for the cap on a blow
        if (mate) mate._activeAttacker = z;
        const prevZY = z.y;
        const prevZX = z.x;
        const wasWindingUp = isWindingUp(z);
        try {
          const isFlyingEnemy = Boolean(z.isFlying) || z.type === 'foldwing';
          const hole = !isFlyingEnemy && !z.standingPlatform && !stageManager.isTrophyRoom
            ? (findContainingGroundHole(z.x, 0, sandbox.groundHoles, 12, true) || (z.y > zGroundY + 18 ? z._fallingHole2D : null))
            : null;
          const offIsland = isOpenEdgeTheme(stageManager.theme) &&
            !isFlyingEnemy &&
            Math.abs(z.x) > ISLAND_FLOOR_BOUNDS.halfX;
          const offFloor = Boolean(offIsland || hole);
          if (hole) z._fallingHole2D = hole;
          else if (z.y <= zGroundY + 18) z._fallingHole2D = null;

          const aim = mega.team.aim(z, game.player, a8);
          const res = origZUpdate(zDt, offFloor ? 99999 : zGroundY, aim ? aim.hero : a3, a4, a5, a6, a7, aim ? aim.friends : a8);
          mega.team.echo(z, aim);
          // Walkers hop over or wait at Ichor / lava pools instead of strolling in.
          const pools = stageManager.lavaHazards;
          if (pools && pools.length && !offFloor) applyHazardAvoidance(z, pools, prevZX, zDt);
          if (stageManager.gaps?.length && !offFloor) applyHazardAvoidance(z, stageManager.gaps, prevZX, zDt);

          if (offFloor && z.y > prevZY + 120) {
            const safeDt = Math.max(0, Number(zDt) || 0.016);
            z.vy = (z.vy || 0) + 1200 * safeDt;
            z.y = prevZY + z.vy * safeDt;
            z.isGrounded = false;
          }
          if (z._fallingHole2D && z.y > zGroundY + 18) {
            z.x = clamp(z.x, z._fallingHole2D.minX + 14, z._fallingHole2D.maxX - 14);
          }
          enforceWindupCap(z, waves.zombies, wasWindingUp);
          return res;
        } finally {
          if (p) p._activeAttacker = prevAttacker;
          if (mate) mate._activeAttacker = null;
        }
      };
    }

    if (typeof z.kaboomBlast === 'function') {
      const origKaboomBlast = z.kaboomBlast.bind(z);
      z.kaboomBlast = (targets, cam, radius = 175) => {
        if (game.player) {
          game.player._pendingDamageCause = formatAttackerDeathMessage(z, 'charged explosion');
        }
        blastBlocksInRadius2D(z.x, z.y - 30, radius + 35);
        return origKaboomBlast(targets, cam, radius);
      };
    }

    if (typeof z.boomBurst === 'function') {
      const origBoomBurst = z.boomBurst.bind(z);
      z.boomBurst = (targets, cam) => {
        if (game.player) {
          game.player._pendingDamageCause = formatAttackerDeathMessage(z, 'self-destruct blast');
        }
        blastBlocksInRadius2D(z.x, z.y - 24, 165);
        return origBoomBurst(targets, cam);
      };
    }
  }

  // --------------------------------------------------------------------------
  // Enhanced 2D Update Loop (Creative, Swept CCD, Void Plunge, Lava, Speech3D)
  // --------------------------------------------------------------------------
  // The frame steps both editions share live in frame_pipeline.js; this edition runs
  // its own player and enemy physics between beginFrame and updateWorld.
  const frame = { game, camera: game.camera, comboCam, musicDirector, juice, mega, stageManager, groundY: game.groundY, player: null };
  const frameErrors = new Set();
  const setDamagePhase = (name) => { sandbox.activeDamagePhase = name; };
  game.update = (dt) => {
    frame.player = game.player;
    frame.groundY = game.groundY;
    const simDt = beginFrame(frame, dt);

    const player = decoratePlayerInstance(game.player);
    const theme = stageManager.theme;
    const openEdge = isOpenEdgeTheme(theme);
    const activeLavaHazards = stageManager.lavaHazards || [];

    // 1. Creative Sandbox Per-Frame Perks & Flight
    if (sandbox.enabled) {
      player.isGodMode = sandbox.godMode;
      player.isCreativeFlight = sandbox.flight;
      if (sandbox.godMode) {
        player.hp = player.maxHp;
        player.superMeter = player.maxSuper;
        combat.ink = Math.max(combat.ink, 9999);
        player.rollCooldown = 0;
        player.grabCooldown = 0;
        player.hookCooldown = 0;
        player.blockCooldown = 0;
        for (const k of Object.keys(allies.cooldowns)) {
          allies.cooldowns[k] = 0;
          allies.recoveryStates[k] = false;
        }
      }
    }

    // 2. Fuse Countdown (+ Lava Auto-Ignition & Heavy-Attack Ignition)
    for (let i = sandbox.blocks.length - 1; i >= 0; i--) {
      const b = sandbox.blocks[i];
      if (!b || b.broken) {
        sandbox.blocks.splice(i, 1);
        continue;
      }
      if (bursts(b.texKey) && b.fuseTimer === undefined) {
        const bCenterY = b.y - b.height * 0.5;
        let nearHeat = false;
        for (let h = 0; h < activeLavaHazards.length; h++) {
          const lh = activeLavaHazards[h];
          if (Math.abs(b.x - lh.x) <= (lh.width || 110) * 0.5 + 48 && Math.abs(b.y - lh.y) <= 78) {
            nearHeat = true;
            break;
          }
        }
        if (!nearHeat) {
          for (let j = 0; j < sandbox.blocks.length; j++) {
            const other = sandbox.blocks[j];
            if (other && !other.broken && other.texKey === 'lava' && Math.hypot(other.x - b.x, other.y - b.y) <= 105) {
              nearHeat = true;
              break;
            }
          }
        }
        if (nearHeat) {
          b.fuseTimer = 0.55;
          particles.addDamageText(b.x, b.y - b.height - 12, '🔥 LAVA LIT THE FUSE!', false, '#fb923c');
        } else if (player && !player.isDead && player.attackTimer > 0) {
          const hitX = player.x + (player.facing || 1) * 58;
          const hitY = player.y - 30;
          if (Math.hypot(b.x - hitX, bCenterY - hitY) <= 92) {
            b.fuseTimer = 0.65;
            particles.addDamageText(b.x, b.y - b.height - 12, '🧨 FUSE LIT!', false, '#f87171');
          }
        }
      }
      if (b.fuseTimer !== undefined) {
        b.fuseTimer -= simDt;
        if (b.fuseTimer <= 0) {
          burstBlock(b);
          const idx = sandbox.blocks.indexOf(b);
          if (idx >= 0) sandbox.blocks.splice(idx, 1);
        }
      }
    }

    const currentPlatforms = stageManager.getAllSolidPlatforms();
    const crowd = game.collectHostileTargets();
    const { team } = mega;
    // One sizzle per frame across the heroes and every enemy burn.
    let sizzledThisFrame = false;

    // Player 1 and player 2 go through the same steps, each with their own controls.
    const stepHero = (player, input, hostileTargets) => {
    const safe = player.isSecond ? player : sandbox;
    const flying = sandbox.enabled && sandbox.flight && !player.isSecond;
    team.before(player, simDt);
    // 3. Player Step-Off, Open-Edge + ground-crater Void Grounding & Swept Vertical CCD
    const prevPlayerX = player.x;
    const prevPlayerY = player.y;
    checkPlatformStepOff(player);

    const playerOffIsland = openEdge && Math.abs(player.x) > ISLAND_FLOOR_BOUNDS.halfX;
    const activePlayerHole = !stageManager.isTrophyRoom && !player.standingPlatform
      ? (findContainingGroundHole(player.x, 0, sandbox.groundHoles, 12, true) || (player.y > game.groundY + 18 ? player._fallingHole2D : null))
      : null;
    if (activePlayerHole) player._fallingHole2D = activePlayerHole;
    else if (player.y <= game.groundY + 18) player._fallingHole2D = null;

    const playerOffFloor = playerOffIsland || Boolean(activePlayerHole);
    const effectivePlayerGroundY = playerOffFloor ? 99999 : game.groundY;

    const wasGrounded = player.isGrounded;
    const prevVy = player.vy;
    try {
      player.update(
        simDt,
        team.controls(player, input),
        effectivePlayerGroundY,
        projectiles.sketchBlocks,
        hostileTargets,
        game.camera,
        currentPlatforms
      );
      if (input.actions.swapPressed && !player.isDead) mega.cycleWeapon(player, false);
      if (input.actions.ally7 && !player.isDead && !player.isRolling) {
        allies.summonAlly('purple', player.x, game.groundY, player.facing, hostileTargets);
      }
      mega.checkPerfectDodge(player, hostileTargets, projectiles, stageManager, game.camera, prevPlayerX);
      mega.updateCharacterPassives(player, simDt, input, hostileTargets, game.camera, game.groundY);
    } catch (e) {
      console.error('Player update error:', e);
    }

    // 2D Creative Flight Override
    if (flying && !player.isDead) {
      let flyY = 0;
      if (input.actions.up || input.actions.jump) flyY -= 1;
      if (input.actions.down) flyY += 1;
      if (flyY !== 0) {
        player.vy = flyY * 390;
        player.y = prevPlayerY + player.vy * simDt;
      } else {
        player.vy *= 0.82;
        player.y = prevPlayerY + player.vy * simDt;
      }
      player.y = clamp(player.y, stageManager.bounds.minY + 70, playerOffFloor ? 140 : game.groundY);
      player.isGrounded = !playerOffFloor && player.y >= game.groundY - 1;
      player.canDoubleJump = true;
      player._fallingHole2D = null;
      if (Math.random() < 0.35) {
        particles.createHitSparks(player.x, player.y - 4, 1, '#38bdf8');
      }
    } else {
      if (player._fallingHole2D && player.y > game.groundY + 18) {
        player.x = clamp(player.x, player._fallingHole2D.minX + 14, player._fallingHole2D.maxX - 14);
        player.isWallSliding = false;
      }
      if (prevPlayerY <= game.groundY + 18) {
        // Swept Vertical Collision against all platforms + Creative blocks + Sketch blocks
        const allPlayerSurfaces = projectiles.sketchBlocks?.length
          ? currentPlatforms.concat(projectiles.sketchBlocks)
          : currentPlatforms;
        sweepPlayerLanding(player, allPlayerSurfaces, prevPlayerY, simDt, wasGrounded, audio);
      }
      if (applyLandingSquash(player, wasGrounded, prevVy) && player.y < game.groundY - 2) {
        particles.createDust(player.x, player.y, 4);
      }
    }

    updateFootwork(player, simDt, {
      dx: player.x - prevPlayerX, wasGrounded, prevVy, theme, audio,
      flying, reduced: juice.visualsReduced
    });

    // Prevent fake desktop wall-sliding out in empty air on open-edge islands
    if (openEdge && Math.abs(player.x) > ISLAND_FLOOR_BOUNDS.halfX) {
      player.isWallSliding = false;
    }

    // Record safe respawn spot whenever Orange is safely grounded on solid intact floor
    if (!playerOffFloor && player.isGrounded && !player.standingPlatform && Math.abs(player.x) <= ISLAND_FLOOR_BOUNDS.halfX - 40) {
      safe.lastSafeIslandX = clamp(player.x, -860, 860);
    }

    // Resolve Player Void / Lava Sea / crater Plunge
    if ((playerOffFloor || player.y > game.groundY + 40) && player.y >= VOID_FALL_THRESHOLD && !flying && !player.isDead) {
      const inLavaSea = isLavaSeaTheme(theme);
      const plungeCause = inLavaSea
        ? 'The Second Coming tried to swim in lava'
        : 'The Second Coming fell out of the world';
      particles.addShockwave(player.x, game.groundY + 40, 120, inLavaSea ? '#f97316' : '#a855f7', 9);
      particles.addComicPopup(
        clamp(player.x, -920, 920),
        game.groundY - 50,
        inLavaSea ? 'LAVA PLUNGE!' : 'VOID FALL!',
        inLavaSea ? '#ea580c' : '#9333ea',
        '#ffffff'
      );

      if (!player.isGodMode) {
        player._pendingDamageCause = plungeCause;
        player.lastDamageCause = plungeCause;
        sandbox.lastDamageCause = plungeCause;
        const fall = player._fallingHole2D?.gap ? GAP_FALL : 40;
        player.hp = Math.max(0, player.hp - fall);
        player.stageDamageTaken += fall;
        audio.playPlayerHurt?.();
      }

      if (player.hp <= 0 && !player.isGodMode) {
        player.die();
      }
      if (!player.isDead) {
        const safePt = findSafeGroundPoint(safe.lastSafeIslandX ?? 0, 0, sandbox.groundHoles, {
          ignoreZ: true,
          entranceX: stageManager.entranceDoor?.x ?? -900,
          exitX: stageManager.exitDoor?.x ?? 900
        });
        player._pendingDamageCause = null;
        player._fallingHole2D = null;
        player.x = safePt.x;
        player.y = game.groundY;
        player.vx = 0;
        player.vy = 0;
        player.isGrounded = true;
        player.canDoubleJump = true;
        player.standingPlatform = null;
        player.iFrames = 1.1;
        particles.createDust(player.x, player.y, 10);
      }
    }

    // 4. Stage Floor Lava / Ichor Hazard Pools & Creative Lava Blocks vs Player
    for (let i = 0; i < activeLavaHazards.length && !player.isDead; i++) {
      const lh = activeLavaHazards[i];
      const hpBeforeBurn = player.hp;
      if (checkLavaHazard(player, lh, simDt)) {
        // Count the HP actually lost (a 20-point burn at 6 HP costs 6).
        player.stageDamageTaken = (player.stageDamageTaken || 0) + Math.max(0, hpBeforeBurn - player.hp);
        if (!sizzledThisFrame) {
          sizzledThisFrame = true;
          audio.playAcidSizzle?.();
        }
        const burn = getHazardBurnStyle(lh, stageManager.theme);
        const lavaCause = burn.cause;
        player._pendingDamageCause = lavaCause;
        player.lastDamageCause = lavaCause;
        sandbox.lastDamageCause = lavaCause;
        player.iFrames = 0.75; // Normalize 2D iFrames in seconds!
        player.isHurt = true;
        player.hurtTimer = 0.22;
        audio.playPlayerHurt?.();
        particles.createHitSparks(player.x, player.y - 16, 12, burn.sparkColor);
        particles.addComicPopup(
          player.x,
          player.y - 54,
          `${burn.popupLabel} -${lh?.damage ?? 20}`,
          burn.popupColor,
          burn.popupOutline
        );
        if (player.hp <= 0) player.die();
        else player._pendingDamageCause = null;
      }
    }
    for (let i = 0; i < sandbox.blocks.length && !player.isDead; i++) {
      const b = sandbox.blocks[i];
      if (b && !b.broken && b.texKey === 'lava') {
        const hpBeforeBlockBurn = player.hp;
        if (checkLavaHazard(player, b, simDt)) {
          player.stageDamageTaken = (player.stageDamageTaken || 0) + Math.max(0, hpBeforeBlockBurn - player.hp);
          if (!sizzledThisFrame) {
            sizzledThisFrame = true;
            audio.playAcidSizzle?.();
          }
          const lavaBlockCause = 'The Second Coming stepped onto a molten Lava Block';
          player._pendingDamageCause = lavaBlockCause;
          player.lastDamageCause = lavaBlockCause;
          sandbox.lastDamageCause = lavaBlockCause;
          player.iFrames = 0.75;
          player.isHurt = true;
          player.hurtTimer = 0.22;
          audio.playPlayerHurt?.();
          particles.createHitSparks(player.x, player.y - 16, 12, '#f97316');
          particles.addComicPopup(player.x, player.y - 54, 'LAVA! -20', '#ea580c', '#fde047');
          if (player.hp <= 0) player.die();
          else player._pendingDamageCause = null;
        }
      }
    }
    };

    // Suppress KeyV -> SketchBlock double-spawn when Creative Mode is active ([V] places Creative voxel blocks)
    if (sandbox.enabled && (input.keys?.['KeyV'] || input.keysPressed?.['KeyV'])) {
      input.keys['KeyV'] = false;
      input.keysPressed['KeyV'] = false;
      if (!input.keys?.['KeyE'] && !input.keysPressed?.['KeyE'] && !input.touch?.block && !input.touch?.blockPressed) {
        input.actions.block = false;
        input.actions.blockPressed = false;
      }
    }

    const hostileTargets = team.targets(player, player, crowd);
    const stepFirst = () => { projectiles.hand = player; stepHero(player, input, hostileTargets); };
    const stepSecond = () => {
      const second = projectiles.hand = decoratePlayerInstance(mega.p2);
      stepHero(second, mega.p2Input.read(), team.targets(second, player, crowd));
    };
    if (!mega.p2.active) stepFirst();
    else for (const step of team.secondFirst ? [stepSecond, stepFirst] : [stepFirst, stepSecond]) step();
    projectiles.hand = null;
    // Each pool's edge cue (0..1) brightens as a hero walks up to it; arenas2d draws it.
    for (const lh of activeLavaHazards) {
      if (lh) lh.cue = Math.max(0, ...team.heroes(player).map((h) => (h && !h.isDead ? getHazardEdgeProximity(h, lh, HAZARD_CUE_MARGIN) : 0)));
    }

    if (team.lost(player)) {
      game.gameOver();
      return;
    }

    // 5. Enemy Waves Update (with Freeze AI, Video Pause Freeze, Attacker Death Tracking, Void Fall & Lava Burn)
    try {
      if (!sandbox.freezeAI && mega.videoPauseTimer <= 0) {
        for (let i = 0; i < waves.zombies.length; i++) {
          const z = waves.zombies[i];
          if (z && !z.isDead) {
            sandbox.prevEnemyYs.set(z, z.y);
            wrapEnemyFor2D(z);
          }
        }

        sandbox.activeDamagePhase = 'enemies';
        try {
          waves.update(
            simDt,
            team.lead(player),
            game.groundY,
            projectiles.sketchBlocks,
            game.camera,
            () => {},
            currentPlatforms,
            allies.getCombatTargets?.() || []
          );
        } finally {
          sandbox.activeDamagePhase = null;
        }

        updateChefWorld(
          simDt,
          game.groundY,
          team.lead(player),
          game.camera,
          team.guest(player) ? [mega.p2] : null
        );

        // Post-step Enemy Swept Platform Contact, Void/Crater Elimination & Lava Burn.
        // Hazard and void kills stay in the list marked dead; the next waves.update removes them,
        // so a boss still gets its death focus and the last kill still gets the wave-clear hitstop.
        for (let i = waves.zombies.length - 1; i >= 0; i--) {
          const z = waves.zombies[i];
          if (!z || z.isDead) continue;
          // Burn cooldowns tick once per enemy per frame, however many pools and lava blocks it touches.
          let hazardDt = simDt;

          const prevZY = sandbox.prevEnemyYs.get(z);
          const zOffIsland = openEdge && Math.abs(z.x) > ISLAND_FLOOR_BOUNDS.halfX;
          const zInHole = Boolean(z._fallingHole2D) || isOverGroundHole2D(z.x);
          if (!zOffIsland && !zInHole && z.y <= game.groundY + 18) {
            resolveSweptVerticalCollision(z, currentPlatforms, prevZY, simDt);
          } else if (z.y >= VOID_FALL_THRESHOLD && z.type !== 'foldwing' && !z.isFlying) {
            particles.addShockwave(clamp(z.x, -990, 990), game.groundY + 35, 85, '#38bdf8', 6);
            particles.addComicPopup(clamp(z.x, -960, 960), game.groundY - 35, 'VOID KO!', '#38bdf8', '#ffffff');
            if (typeof z.die === 'function') withArena('fall', () => z.die(true));
            else {
              z.isDead = true;
              combat.registerKill(z);
            }
            continue;
          }

          // Enemy Lava / Ichor Burn
          for (let h = 0; h < activeLavaHazards.length; h++) {
            const lh = activeLavaHazards[h];
            const burned = checkLavaHazard(z, lh, hazardDt);
            hazardDt = 0;
            if (burned) {
              const style = getHazardBurnStyle(lh, theme);
              particles.createHitSparks(z.x, z.y - 20, 8, style.sparkColor);
              particles.addDamageText(z.x, z.y - 50, noteBurn(z, lh.damage !== undefined ? lh.damage : 20), false, style.textColor);
              if (!sizzledThisFrame) {
                sizzledThisFrame = true;
                audio.playAcidSizzle?.();
              }
              if (z.hp <= 0) {
                if (typeof z.die === 'function') z.die(true);
                else z.isDead = true;
                break;
              }
            }
          }
          if (z.isDead) continue;
          for (let bIdx = 0; bIdx < sandbox.blocks.length; bIdx++) {
            const b = sandbox.blocks[bIdx];
            if (!b || b.broken || b.texKey !== 'lava') continue;
            const burned = checkLavaHazard(z, b, hazardDt);
            hazardDt = 0;
            if (burned) {
              particles.createHitSparks(z.x, z.y - 20, 8, '#f97316');
              particles.addDamageText(z.x, z.y - 50, noteBurn(z, b.damage !== undefined ? b.damage : 20), false, '#fb923c');
              if (!sizzledThisFrame) {
                sizzledThisFrame = true;
                audio.playAcidSizzle?.();
              }
              if (z.hp <= 0) {
                if (typeof z.die === 'function') z.die(true);
                else z.isDead = true;
                break;
              }
            }
          }
        }
      } else {
        // When AI is frozen, still prune enemies killed by the player
        for (let i = waves.zombies.length - 1; i >= 0; i--) {
          if (waves.zombies[i]?.isDead) waves.zombies.splice(i, 1);
        }
      }
    } catch (e) {
      console.error('Waves update error:', e);
    }

    updateWorld(frame, simDt, {
      hostileTargets: team.duel ? team.heroes(player) : hostileTargets,
      creative: sandbox.enabled,
      setPhase: setDamagePhase,
      seen: frameErrors,
      onStageExit: (nextStage) => {
        stageManager.resolveStageExit(
          nextStage,
          () => {
            if (stageManager.isTrophyRoom) game.completeGame();
            else if (game.route?.sideMode) visitTrophyRoom();
            else game.enterTrophyRoom();
          },
          (st) => game.advanceStage(st)
        );
      },
      // Player shots light fireworks and crack presents on the way.
      beforeProjectiles: () => {
        const pList = projectiles.projectiles || [];
        for (let i = 0; i < pList.length; i++) {
          const p = pList[i];
          if (p && !p.isHostile && !p.pendingRemoval) triggerCreativeBlockStrike(p.x, p.y, (p.radius || 14) + 38);
        }
      },
      onMonument: (monument) => (monument.secret ? launchSecretBoss(monument.bossType) : jumpToStage(monument.stage, { freshStart: false })),
      jumpToStage,
      onOfferPerks: (perks) => megaUI?.showPerkModal(perks),
      onFireworkRain: (x) => placeCreativeBlock('firework_box', { x, y: game.groundY - 260, silent: true })
    });

    try {
      // speech2d.update forwards to speech3d.update, so one call ages bubbles once per frame.
      speech3d.playerRef = player;
      speech3d.observeFight(waves.zombies);
      speech3d.update(simDt);
      if (mega.mode !== 'versus') fightTalk.update(simDt, { player, enemies: waves.zombies, stages: game.stageManager, combo: combat.combo, allies });
    } catch (e) {
      console.error('Speech update error:', e);
    }

    game.updateWeaponPickup();
  };

  // --------------------------------------------------------------------------
  // Enhanced 2D Render Loop (Creative Blocks, Boss Telegraphs & Comic Speech)
  // --------------------------------------------------------------------------
  // Adaptive quality: tier 1 drops canvas glow (shadowBlur), uses the crowded draw path and
  // fewer particles; tier 2 also renders fewer backing pixels. Effects: REDUCED pins tier 2.
  let qualityTier = 0;
  let lastRenderAt = 0;
  const baseRenderPixelRatio = game.camera.getRenderPixelRatio.bind(game.camera);
  game.camera.getRenderPixelRatio = (dpr, maxBackingPixels) => {
    const ratio = baseRenderPixelRatio(dpr, maxBackingPixels);
    return qualityTier >= 2 ? Math.max(0.75, ratio * 0.75) : ratio;
  };
  const applyQualityTier2D = (tier) => {
    const before = qualityTier;
    qualityTier = tier;
    if (tier >= 1) {
      clampShadowBlur(game.ctx);
      particles.setLoadProfile?.('low');
    } else {
      releaseShadowBlur(game.ctx);
      particles.setLoadProfile?.('auto');
      particles.configureForCanvas?.(game.canvas);
    }
    if ((before >= 2) !== (tier >= 2) && typeof Event === 'function') {
      globalThis.window?.dispatchEvent?.(new Event('resize'));
    }
  };
  const quality = new QualityGovernor({ maxTier: 2, onChange: applyQualityTier2D });
  game.quality2D = quality;

  game.render = () => {
    const frameNow = globalThis.performance?.now?.() ?? 0;
    if (game.state === 'PLAYING') {
      quality.setPinnedLow(particles.reducedEffects === true);
      if (lastRenderAt > 0) {
        quality.sample(frameNow - lastRenderAt);
        debugOverlay.frame(frameNow - lastRenderAt);
      }
      lastRenderAt = frameNow;
    } else {
      lastRenderAt = 0;
    }
    try {
      if (game.hudSyncTimer >= 0.05 || game.lastStaticRender === 0 || game.state !== 'PLAYING') {
        game.syncHUD();
        game.hudSyncTimer %= 0.05;
      }
    } catch (error) {
      const signature = `HUD sync:${error?.message || String(error)}`;
      if (!game.reportedErrors.has(signature)) {
        game.reportedErrors.add(signature);
        console.error('HUD sync error:', error);
      }
    }

    const ctx = game.ctx;
    const width = game.canvas.clientWidth || globalThis.window?.innerWidth || 1280;
    const height = game.canvas.clientHeight || globalThis.window?.innerHeight || 720;
    const voidBlend = stageManager.whiteVoidProgress || 0;
    if (voidBlend > 0) {
      const mix = (a, b) => Math.round(a + (b - a) * voidBlend);
      ctx.fillStyle = `rgb(${mix(30, 242)}, ${mix(33, 239)}, ${mix(45, 232)})`;
    } else {
      ctx.fillStyle = '#1e212d';
    }
    ctx.fillRect(0, 0, width, height);

    let guide = null;
    game.camera.apply(ctx);
    // Arena painters thin decoration by the governor's tier (steady, unlike the crowded flag).
    stageManager.qualityTier2D = qualityTier;
    try {
      const crowded = waves.zombies.length >= 8 || qualityTier >= 1;
      game.renderLayer('background', (layerCtx) => stageManager.draw(layerCtx, game.groundY, crowded));
      if (sandbox.groundHoles.length > 0 && !stageManager.isTrophyRoom) {
        game.renderLayer('ground-craters', (layerCtx) => drawGroundCraters2D(
          layerCtx,
          sandbox.groundHoles,
          game.groundY,
          stageManager.theme,
          stageManager.stageTime
        ));
      }
      game.renderLayer('room-shape', (layerCtx) => {
        drawShapeBack(layerCtx, stageManager, stageManager.stageTime, game.groundY, { reduced: particles.reducedEffects === true });
        drawShapeWalls(layerCtx, stageManager, game.groundY);
      });
      if (stageManager.isTrophyRoom) game.renderLayer('statues', (layerCtx) => drawStatues(layerCtx, stageManager.stageTime, game.groundY, { x0: stageManager.viewX0, x1: stageManager.viewX1, near: mega.nearbyTrophyBoss }));
      game.renderLayer('creative-blocks', (layerCtx) => {
        depth2d.drawPlatformDepthShadows(layerCtx, sandbox.blocks);
        drawCreativeBlocks2D(layerCtx, sandbox.blocks, stageManager.stageTime);
      });
      game.renderLayer('stage-toys', (layerCtx) => mega.drawStageToys2D(layerCtx, stageManager.stageTime, game.groundY));
      game.renderLayer('boss-telegraphs', (layerCtx) => drawBossFloorTelegraphs2D(layerCtx, waves.zombies, game.groundY, stageManager.stageTime));
      game.renderLayer('laser-warmups', (layerCtx) => drawLaserWarmups2D(layerCtx, stageManager.laserHazards));
      game.renderLayer('projectiles', (layerCtx) => {
        const savedSketchBlocks = projectiles.sketchBlocks;
        if (savedSketchBlocks?.length) {
          depth2d.drawPlatformDepthShadows(layerCtx, savedSketchBlocks);
          drawSketchBlocksVoxel2D(layerCtx, savedSketchBlocks, stageManager.stageTime);
          projectiles.sketchBlocks = [];
          try {
            projectiles.draw(layerCtx, crowded);
          } finally {
            projectiles.sketchBlocks = savedSketchBlocks;
          }
        } else {
          projectiles.draw(layerCtx, crowded);
        }
        drawChefShots2D(layerCtx, crowded);
      });
      game.renderLayer('rule-floor', (layerCtx) => {
        drawFloor(layerCtx, stageManager.stageTime, { reduced: particles.reducedEffects === true });
        drawWiped(layerCtx, stageManager, stageManager.stageTime);
        drawProps(layerCtx, stageManager.stageTime, { reduced: particles.reducedEffects === true });
      });
      game.renderLayer('pencil', (layerCtx) => drawPencilBack(layerCtx, stageManager.stageTime, particles.reducedEffects === true));
      game.renderLayer('ink', (layerCtx) => combat.draw(layerCtx));
      game.renderLayer('depth-shadows', (layerCtx) => depth2d.drawEntityContactShadows(
        layerCtx,
        game.player,
        allies.activeAllies,
        waves.zombies,
        stageManager.getAllSolidPlatforms(),
        game.groundY,
        isOpenEdgeTheme(stageManager.theme)
      ));
      dressCast2D({ player: game.player, mega, enemies: waves.zombies });
      game.renderLayer('enemies', (layerCtx) => {
        waves.draw(layerCtx);
        if (chefState.curedChefs.length > 0) drawCuredChefs2D(layerCtx, crowded);
      });
      game.renderLayer('windup-alerts', (layerCtx) => {
        const list = waves.zombies;
        for (let i = 0; i < list.length; i++) {
          const z = list[i];
          if (isWindingUp(z)) drawWindupAlert(layerCtx, z.x, z.y - (z.height || 60) - 24, getWindupProgress(z) ?? 0);
        }
        // Virabots aiming a dart (installVirabotAim)
        const shots = projectiles.projectiles;
        for (let i = 0; i < shots.length; i++) {
          const p = shots[i];
          if (p.type === 'virabot' && isWindingUp(p)) drawWindupAlert(layerCtx, p.x, p.y - (p.height || 30) - 14, getWindupProgress(p) ?? 0, 0.8);
        }
      });
      game.renderLayer('weapon-pickup', (layerCtx) => game.drawWeaponPickup(layerCtx));
      game.renderLayer('loot-drops', (layerCtx) => mega.drawLootDrops2D(layerCtx));
      game.renderLayer('allies', (layerCtx) => allies.draw(layerCtx, crowded));
      const playerDrawn = game.renderLayer('player', (layerCtx) => {
        drawFootwork(layerCtx, game.player);
        game.player.draw(layerCtx, comboCam.strikePose(game.player));
        mega.drawPlayerCharacterOverlay2D(layerCtx, game.player);
      });
      if (!playerDrawn) game.renderLayer('player-fallback', (layerCtx) => game.drawFallbackPlayer(layerCtx));
      if (mega.p2.active) game.renderLayer('player2', (layerCtx) => drawSecond2D(layerCtx, mega, game.player, { wings: (c, p2) => mega.drawPlayerCharacterOverlay2D(c, p2) }));
      game.renderLayer('outline', (layerCtx) => outline.draw(layerCtx, stageManager.stageTime, { reduced: particles.reducedEffects === true }));
      game.renderLayer('tide', (layerCtx) => drawTide(layerCtx, stageManager, stageManager.stageTime, { x0: stageManager.viewX0, x1: stageManager.viewX1, reduced: particles.reducedEffects === true }));
      game.renderLayer('effects', (layerCtx) => {
        drawStrikeArt(layerCtx, comboCam.impact);
        particles.draw(layerCtx, comboCam.blend);
      });
      guide = mega.mode === 'campaign' && !(comboCam.blend > 0.05) && !lessonTarget(waves.zombies, game.player)
        ? pencil.guide(game.player, waves.zombies) : null;
      game.renderLayer('ink-lines', (layerCtx) => drawInkLines(layerCtx));
      game.renderLayer('rule-signs', (layerCtx) => {
        drawSigns(layerCtx, stageManager.stageTime, { reduced: particles.reducedEffects === true });
        drawCopied(layerCtx, waves.zombies);
      });
      game.renderLayer('boss-drops', (layerCtx) => drawDrops(layerCtx, stageManager.stageTime, { reduced: particles.reducedEffects === true }));
      game.renderLayer('pencil-tip', (layerCtx) => drawPencilFront(layerCtx, stageManager.stageTime, guide, game.player,
        { reduced: particles.reducedEffects === true }));
      game.renderLayer('foreground-depth', (layerCtx) => depth2d.drawForegroundBokeh(
        layerCtx,
        stageManager,
        game.camera,
        game.groundY,
        particles.reducedEffects === true
      ));
    } finally {
      game.camera.restore(ctx);
    }
    game.renderLayer('impact-flash', (layerCtx) => drawImpactFlash(layerCtx, juice, width, height));

    // Edge arrows sit out the combo cam's zoomed beat, as in 3D (they would pop in for 1 s
    // as enemies leave the tighter frame).
    if (!((comboCam.blend || 0) > 0.05)) {
      game.renderLayer('enemy-guides', (layerCtx) => waves.drawScreenIndicators?.(layerCtx, game.camera, width, height));
      if (mega.ledgeTarget) game.renderLayer('ledge-hint', ctx => mega.drawLedgeHint(ctx, cameraAdapter2D, game.player));
      if (mega.encore?.pulseId) game.renderLayer('echo-notes', layerCtx =>
        mega.encore.drawNotes(layerCtx, cameraAdapter2D, width, height, waves.zombies, comboCam.reducedMotion));
      game.renderLayer('door-sign', (layerCtx) => doorSign.draw(layerCtx, cameraAdapter2D, 0, height));
      game.renderLayer('last-page', (layerCtx) => lastPage.draw(layerCtx, cameraAdapter2D, stageManager, comboCam.reducedMotion, mega.perkPickerOpen));
      game.renderLayer('door-sketch', (layerCtx) => doorMotif.draw(layerCtx, cameraAdapter2D, width, height));
      game.renderLayer('stage-guide', (layerCtx) => stageManager.drawScreenGuide?.(layerCtx, game.camera, width, height));
      const wish = stageRules.wish();
      if (wish) game.renderLayer('rule-wish', (layerCtx) => drawWish(layerCtx, game.camera.worldToScreen(wish.x, game.groundY).x, width, height, stageManager.stageTime));
    }
    game.renderLayer('flash', (layerCtx) => finale.drawFlash(layerCtx, width, height, particles.reducedEffects === true));
    if (comboCam.blend < 0.05) {
      game.renderLayer('speech', (layerCtx) => speech3d.draw(layerCtx, cameraAdapter2D, width, height));
      // The answer to an enemy the player has not beaten its own way yet.
      const pupil = mega.mode === 'campaign' ? lessonTarget(waves.zombies, game.player) : null;
      if (pupil) game.renderLayer('lesson', (layerCtx) => {
        const at = game.camera.worldToScreen(pupil.x, pupil.y - (pupil.height || 60) - 24);
        drawLesson(layerCtx, at.x, at.y - 24, lessonText(pupil), 1, width, speech3d.hud?.(width, height));
      });
      const dizzy = comboCam.blend > 0.05 ? null : bossActs.prompt()?.boss;
      if (dizzy) game.renderLayer('boss-sign', (layerCtx) => drawBossSign(layerCtx,
        game.camera.worldToScreen(dizzy.x, dizzy.y - Math.max(120, (dizzy.height || 70) * 1.7)),
        game.camera.worldToScreen(dizzy.x, game.groundY), stageManager.stageTime,
        { width, hud: speech3d.hud?.(width, height), reduced: particles.reducedEffects === true }));
      // What to draw here, when no enemy has a lesson of its own on show.
      if (guide) game.renderLayer('pencil-lesson', (layerCtx) => {
        const at = guide.door
          ? game.camera.worldToScreen(pencil.door.x, game.groundY + 24)
          : game.camera.worldToScreen(game.player.x, game.player.y - 104);
        drawLesson(layerCtx, at.x, at.y, guide.text, guide.door ? 1.45 : 1.1, width, speech3d.hud?.(width, height));
      });
    }
  };

  // Combo cam: the whole frame (world and screen-space guides alike) is drawn
  // from the cinematic camera; gameplay keeps reading the follow camera.
  const renderScene2D = game.render;
  game.render = () => {
    if (game.state !== 'PLAYING') comboCam.cancel();
    syncComboLetterbox(comboLetterbox, comboCam);
    const framed = beginComboCamFrame2D(game.camera, comboCam);
    try {
      renderScene2D();
    } finally {
      if (framed) endComboCamFrame2D(game.camera);
    }
  };

  // --------------------------------------------------------------------------
  // Bind DOM Controls & Keyboard Shortcuts (C, V, N, Double-Tap Space)
  // --------------------------------------------------------------------------
  if (typeof document !== 'undefined') {
    // A sliding thumb changes the d-pad direction without lifting.
    installTouchDpadSlide({ input, root: document, mode: '2d' });
    game.touchControls = installTouchControls({ input, save, camera: game.camera });
    // Two at one screen: from their page (two_players_ui.js), and again for a rematch
    let twoUI = null;
    let twoStage = 1;
    const startTwo = (mode, stage) => {
      audio.init?.();
      twoStage = stage || twoStage;
      const duel = mode === 'versus';
      mega.stopP2Mode();
      if (twoStage === 'rush' || twoStage === 'endless') {
        mega[twoStage === 'rush' ? 'beginBossRush' : 'beginEndlessHorde'](jumpToStage, waves, () => game.player, game.groundY, game.camera);
        mega.startP2Mode('coop', game.player, game.groundY);
        return;
      }
      jumpToStage(twoStage, { freshStart: true, creative: false, suppressModeReset: duel });
      if (duel) {
        waves.spawnQueue.length = 0;
        waves.zombies.length = 0;
        waves.bossZombie = null;
        waves.isWaveActive = false;
        game.route?.stop();
      }
      mega.startP2Mode(mode, game.player, game.groundY);
      if (duel) particles.addTextBanner(0, game.groundY - 115, 'ROUND 1', '#facc15');
    };
    megaUI = mountMegaFeaturesUI(mega, {
      getPlayer: () => game.player,
      onCharacterChanged: () => {
        if (game.player) mega.applyCharacterToPlayer(game.player);
      },
      onStartBossRush: () => {
        audio.init?.();
        mega.stopP2Mode();
        mega.beginBossRush(jumpToStage, waves, () => game.player, game.groundY, game.camera);
      },
      onStartEndless: () => {
        audio.init?.();
        mega.stopP2Mode();
        mega.beginEndlessHorde(jumpToStage, waves, () => game.player, game.groundY, game.camera);
      },
      two: () => twoUI,
      onLaunchSecretBoss: (bossType) => {
        audio.init?.();
        launchSecretBoss(bossType);
      },
      onCycleWeapon: () => {
        if (game.state === 'PLAYING') mega.cycleWeapon(game.player, sandbox.enabled);
      },
      onPickPerk: (perkId) => {
        mega.applyPerk(perkId, game.player, allies);
      }
    });
    shareInput(input, mega, () => game.state === 'PLAYING');
    twoUI = installTwoPlayers({
      mega, characters: PLAYABLE_CHARACTERS, edition: '2d',
      stages: () => STAGE_OPTIONS_2D.filter((o) => o.value <= 34).map((o) => [o.value, o.label]),
      stageNow: () => Number(document.getElementById('title-stage-select')?.value),
      pick: (id) => document.querySelector(`.char-pick-btn[data-char-id="${id}"]`)?.click(),
      start: startTwo
    });
    const again = (id) => () => (mega.p2.active ? startTwo('coop') : document.getElementById(id)?.click()); // with whoever was there
    installDeviceHabits({ game, audio, voices: Object.values(PACKS).map((name) => new URL(`../3d/voice/${name}`, import.meta.url).href) });
    installModeEnds({
      game, mega, save, charOf: getCharacterDef, jump: jumpToStage, camera: () => game.camera,
      again: { rush: again('btn-boss-rush'), endless: again('btn-endless-mode'), versus: () => startTwo('versus', twoStage) }
    });
    installDaily({
      game, mega, save, allies,
      start: (stage) => { audio.init?.(); jumpToStage(stage, { freshStart: true, creative: false, suppressModeReset: true }); },
      go: (stage) => jumpToStage(stage, { creative: false, suppressModeReset: true })
    });
    game.route = new CampaignRoute(game, mega, save, musicDirector, (stage, resume) => {
      audio.init();
      game.startGame(resume ? { fromCheckpoint: true } : { stage, fromMap: true });
    });
    stageManager.route = game.route;
    syncStageSelectors();
    syncCreativeUI();

    const titleSelect = document.getElementById('title-stage-select');
    const btnStart = document.getElementById('btn-start-game');
    if (btnStart && titleSelect) {
      // Capture click on Play Now so if the user chose a stage in the Title Selector, it launches that stage!
      btnStart.addEventListener('click', (ev) => {
        const chosen = Number(titleSelect.value) || 1;
        if (chosen > 1) {
          ev.stopImmediatePropagation();
          audio.init?.();
          jumpToStage(chosen, { freshStart: true, creative: false });
        }
      }, true);
    }

    const btnStartCreative = document.getElementById('btn-start-creative');
    if (btnStartCreative) {
      btnStartCreative.addEventListener('click', () => {
        audio.init?.();
        const chosen = Number(document.getElementById('title-stage-select')?.value) || 1;
        jumpToStage(chosen, { freshStart: true, creative: true });
      });
    }

    for (const id of ['title-stage-select', 'hud-stage-select', 'pause-stage-select']) {
      const sel = document.getElementById(id);
      if (sel) {
        sel.addEventListener('change', () => {
          const val = Number(sel.value);
          sel.blur?.();
          if (!Number.isFinite(val)) return;
          if (id === 'title-stage-select' && game.state === 'TITLE') {
            jumpToStage(val, { freshStart: true });
          } else {
            jumpToStage(val);
          }
        });
      }
    }

    document.querySelectorAll('.quick-stage-btn[data-jump-stage]').forEach((pill) => {
      pill.addEventListener('click', () => {
        const val = Number(pill.getAttribute('data-jump-stage'));
        if (Number.isFinite(val)) jumpToStage(val, { freshStart: game.state === 'TITLE' });
      });
    });

    const hudCreativeBtn = document.getElementById('btn-creative-toggle');
    if (hudCreativeBtn) {
      hudCreativeBtn.addEventListener('click', () => {
        setCreativeMode(!sandbox.enabled);
      });
    }

    const collapseBtn = document.getElementById('btn-creative-collapse');
    if (collapseBtn) {
      collapseBtn.addEventListener('click', () => {
        const dock = document.getElementById('creative-dock');
        if (!dock) return;
        const collapsed = dock.classList.toggle('collapsed');
        collapseBtn.textContent = collapsed ? '▸' : '▾';
      });
    }

    document.getElementById('creative-god-btn')?.addEventListener('click', () => {
      sandbox.godMode = !sandbox.godMode;
      if (game.player) game.player.isGodMode = sandbox.godMode;
      syncCreativeUI();
    });

    document.getElementById('creative-fly-btn')?.addEventListener('click', () => {
      sandbox.flight = !sandbox.flight;
      if (game.player) game.player.isCreativeFlight = sandbox.flight;
      syncCreativeUI();
    });

    document.getElementById('creative-freeze-ai-btn')?.addEventListener('click', () => {
      sandbox.freezeAI = !sandbox.freezeAI;
      syncCreativeUI();
    });

    document.getElementById('creative-weapon-select')?.addEventListener('change', (e) => {
      equipCreativeWeapon(e.target.value);
      e.target?.blur?.();
    });

    const blockSelectEl = document.getElementById('creative-block-select');
    blockSelectEl?.addEventListener('change', (e) => {
      sandbox.selectedBlock = e.target.value;
      e.target?.blur?.();
    });
    blockSelectEl?.addEventListener('input', (e) => {
      sandbox.selectedBlock = e.target.value;
    });

    document.getElementById('creative-place-block-btn')?.addEventListener('click', (e) => {
      e.currentTarget?.blur?.();
      const sel = document.getElementById('creative-block-select');
      if (sel?.value) sandbox.selectedBlock = sel.value;
      placeCreativeBlock(sandbox.selectedBlock);
    });

    document.getElementById('creative-clear-blocks-btn')?.addEventListener('click', (e) => {
      e.currentTarget?.blur?.();
      clearCreativeBlocks();
    });

    document.getElementById('creative-spawn-select')?.addEventListener('change', (e) => {
      sandbox.selectedSpawn = e.target.value;
      e.target?.blur?.();
    });

    document.getElementById('creative-spawn-btn')?.addEventListener('click', (e) => {
      e.currentTarget?.blur?.();
      const sel = document.getElementById('creative-spawn-select');
      if (sel?.value) sandbox.selectedSpawn = sel.value;
      spawnCreativeEntity(sandbox.selectedSpawn);
    });

    document.getElementById('creative-allies-btn')?.addEventListener('click', () => summonAllAllies());
    document.getElementById('ally-purple-slot')?.addEventListener('click', () => {
      if (game.state === 'PLAYING') {
        allies.summonAlly('purple', game.player.x, game.groundY, game.player.facing, waves.zombies);
      }
    });
    document.getElementById('creative-nuke-btn')?.addEventListener('click', () => nukeAllEnemies());
    document.getElementById('creative-max-shop-btn')?.addEventListener('click', () => maxAllStats());
    document.getElementById('creative-portal-btn')?.addEventListener('click', () => unlockStageExit());

    game.canvas?.addEventListener?.('mousedown', () => {
      if (document.activeElement?.tagName === 'SELECT') {
        document.activeElement.blur?.();
      }
    });
  }

  function handleCreativeKeyDown(e) {
    if (!e || e.repeat) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (game.state !== 'PLAYING') return;

    // 1. Roguelike Perk Picker Shortcuts (1 / 2 / 3)
    if (mega.perkPickerOpen && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3')) {
      const idx = e.code === 'Digit1' ? 0 : (e.code === 'Digit2' ? 1 : 2);
      const picked = mega.perkOfferings?.[idx];
      if (picked) {
        e.preventDefault?.();
        if (input.keys) input.keys[e.code] = false;
        if (input.keysPressed) input.keysPressed[e.code] = false;
        mega.perkPickerOpen = false;
        if (typeof document !== 'undefined') {
          document.getElementById('perk-picker-modal')?.classList.remove('active');
        }
        mega.applyPerk(picked.id, game.player, allies);
      }
      return;
    }

    // 2. Local Player 2 Keys (Arrows + Numpad / Slash / Period / Comma)
    if (mega.p2OnKeys && P2_KEY_CODES.includes(e.code)) {
      e.preventDefault?.();
      mega.handleP2KeyDown(e.code);
      return;
    }

    // 3. Boss Weapon Hot-Swap (Key T)
    if (e.code === 'KeyT') {
      if (tag === 'SELECT') { e.preventDefault?.(); e.target?.blur?.(); }
      mega.cycleWeapon(game.player, sandbox.enabled);
      return;
    }

    // 4. Interactive Trophy Room Boss Rematch (Key E)
    if (e.code === 'KeyE' && stageManager.isTrophyRoom && mega.nearbyTrophyBoss) {
      e.preventDefault?.();
      if (game.player) game.player._trophyRematchTriggered = true;
      return;
    }

    if (e.code === 'KeyC') {
      if (tag === 'SELECT') {
        e.preventDefault?.();
        e.target?.blur?.();
      }
      if (input.keys) input.keys['KeyC'] = false;
      if (input.keysPressed) input.keysPressed['KeyC'] = false;
      if (!input.keys?.['ShiftLeft'] && !input.keys?.['ShiftRight'] && !input.keys?.['KeyL'] && !input.touch?.roll) {
        input.actions.roll = false;
        input.actions.rollPressed = false;
      }
      setCreativeMode(!sandbox.enabled);
    } else if (sandbox.enabled && e.code === 'KeyV') {
      if (tag === 'SELECT') {
        e.preventDefault?.();
        e.target?.blur?.();
      }
      if (input.keys) input.keys['KeyV'] = false;
      if (input.keysPressed) input.keysPressed['KeyV'] = false;
      if (!input.keys?.['KeyE'] && !input.keysPressed?.['KeyE'] && !input.touch?.block && !input.touch?.blockPressed) {
        input.actions.block = false;
        input.actions.blockPressed = false;
      }
      const sel = typeof document !== 'undefined' ? document.getElementById('creative-block-select') : null;
      if (sel?.value) sandbox.selectedBlock = sel.value;
      placeCreativeBlock(sandbox.selectedBlock);
    } else if (sandbox.enabled && e.code === 'KeyN') {
      if (tag === 'SELECT') {
        e.preventDefault?.();
        e.target?.blur?.();
      }
      const sel = typeof document !== 'undefined' ? document.getElementById('creative-spawn-select') : null;
      if (sel?.value) sandbox.selectedSpawn = sel.value;
      spawnCreativeEntity(sandbox.selectedSpawn);
    } else if (sandbox.enabled && e.code === 'Space') {
      if (tag === 'SELECT') {
        e.preventDefault?.();
        e.target?.blur?.();
      }
      const now = performance.now();
      if (now - sandbox.lastSpaceTapTime < 280) {
        sandbox.flight = !sandbox.flight;
        if (game.player) game.player.isCreativeFlight = sandbox.flight;
        syncCreativeUI();
        sandbox.lastSpaceTapTime = 0;
      } else {
        sandbox.lastSpaceTapTime = now;
      }
    }
  }

  function handleCreativeKeyUp(e) {
    if (!e) return;
    if (P2_KEY_CODES.includes(e.code)) {
      mega.handleP2KeyUp(e.code);
    }
  }

  if (typeof window !== 'undefined') {
    window._2dCreativeKeyHandler = handleCreativeKeyDown;
    window._2dCreativeKeyUpHandler = handleCreativeKeyUp;
    if (!window._bound2DCreativeKeys) {
      window._bound2DCreativeKeys = true;
      window.addEventListener('keydown', (e) => window._2dCreativeKeyHandler?.(e));
      window.addEventListener('keyup', (e) => window._2dCreativeKeyUpHandler?.(e));
    }
  }

  const controller = {
    sandbox,
    mega,
    megaUI,
    speech3d,
    depth2d,
    cameraAdapter2D,
    setCreativeMode,
    equipCreativeWeapon,
    placeCreativeBlock,
    clearCreativeBlocks,
    burstBlock,
    blastBlocksInRadius2D,
    carveGroundCrater2D,
    isOverGroundHole2D,
    spawnStageVoxelProps,
    openPresent,
    spawnCreativeEntity,
    summonAllAllies,
    nukeAllEnemies,
    maxAllStats,
    unlockStageExit,
    jumpToStage,
    launchSecretBoss,
    syncStageSelectors,
    updateDeathBannerDOM,
    getLastDeathReason: () => sandbox.lastDeathReason || game.player?.lastDeathReason || '',
    handleCreativeKeyDown,
    handleCreativeKeyUp,
    PURPLE_ALLY_CONFIG,
    BOSS_WEAPON_CATALOG,
    PLAYABLE_CHARACTERS,
    BOSS_RUSH_ROSTER,
    ENDLESS_MUTATORS,
    ROGUELIKE_PERKS,
    TROPHY_MONUMENT_BOSSES,
    computeStageRank,
    isKingOrangeWithPlayer: () => isKingOrangeWithPlayer(allies)
  };

  game._expansion2D = controller;
  return controller;
}

if (typeof window !== 'undefined') {
  if (window.__stickGame) {
    install2DExpansion(window.__stickGame);
  } else if (typeof document !== 'undefined' && document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => {
      if (window.__stickGame) install2DExpansion(window.__stickGame);
    });
  }
}
