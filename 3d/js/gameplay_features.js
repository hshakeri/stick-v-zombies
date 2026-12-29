// ============================================================================
// Stick vs Zombies — Mega Gameplay Features Engine (Zero Three.js — 2D & 3D!)
//   1. Unlockable Boss Weapons & Hot-Swap Arsenal (Key T / HUD Chip)
//   2. Playable Stickman Character Select (8 Fighters w/ Unique Passives)
//   3. Boss Rush Mode (13 Bosses), Endless Horde Mode (Mutators) & Stage Ranks
//   4. Tag-Team Ally Combo Synergies (Purple+King, Blue+Yellow, Red+Green, TCO+Orange)
//   5. Interactive Stage Toys (Slime Pads, Minecart, Video Pause, Track Skip,
//      Slides Wipe & Interactive Trophy Room Rematch)
//   6. Combat Depth: Perfect Dodge ("FRAME PERFECT!"), Rare Loot Drops & 1-of-3 Perks
//   7. Secret Boss Integration (Nobody & Victim) + Local 2P Co-op & 1v1 Versus
// ============================================================================

import { StickFigureRenderer } from '../../js/entities/stickman.js?v=11.3';
import { particles } from '../../js/engine/particles.js?v=11.3';
import { audio } from '../../js/engine/audio.js?v=11.3';
import { combat } from '../../js/systems/combat.js?v=11.3';
import { save } from '../../js/systems/save.js?v=11.3';
import { projectiles } from '../../js/entities/projectiles.js?v=11.3';
import { speech3d } from './speech3d.js?v=12.4';
import { speakerKey } from './story_cast.js?v=1.7';
import { drawPurplePaperWings2D } from './purple_ally.js?v=12.7';
import { NobodyBoss, VictimBoss } from './secret_bosses.js?v=13.3';
import { ARSENAL } from './arsenal.js?v=1.4';
import { NEW_PERKS, offerPerks, partnerOf } from './choices.js?v=1.4';
import { hasPair, ownedPerks } from './perk_state.js?v=1.0';
import { ChefScorchBoss } from './chef_scorch.js?v=2.8';
import { getComboCam } from './combo_cam.js?v=2.6';
import { assignCreature } from './stage_creatures.js?v=1.1';
import { difficulty } from './difficulty.js?v=1.0';
import { isStriking, onPerfectDodge } from './fight_questions.js?v=1.6';
import { filterTargetsByDepth, isOutOfDepthLane } from './game_feel.js?v=3.5';
import { titleArt } from './title_art.js?v=1.0';
import { SquadArrivals } from './progression.js?v=1.9';
import {
  BOSS_RUSH_ROWS,
  TROPHY_MONUMENT_ROWS,
  BOSS_WEAPON_DROPS,
  SECRET_BOSSES,
  getBossRow,
  secretBossPillLabel
} from './boss_registry.js?v=1.4';
import {
  toySfx,
  playToyTriggerSfx,
  markToyPressed,
  tickToyFeel,
  getToyPressScale,
  getToyCooldownFraction,
  getCooldownLabel,
  getTideChimeRoot,
  kickToySpring,
  stepToySpring,
  TOY_READY_PULSE_TIME,
  TOY_FLASH_TIME,
  PAD_BOUNCE_KICK
} from './stage_toy_fx.js?v=2.4';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const ARENA_BOUND = 960;

// --- Stage toy tuning (see section 5 of MegaFeaturesController) -------------
const NO_TARGETS = Object.freeze([]);
const TWO_PI = Math.PI * 2;
export const TOY_PULSE_SPEED = 2080;       // px/s, matches the 520 px shockwave ring (520 / 0.25 s)
export const TOY_PULSE_MAX_R = 1100;       // the chime / skip pulse stops growing here
export const TOY_PULSE_FULL_R = 520;       // full damage inside this radius
export const TOY_PULSE_CRIT_R = 160;       // crit text only this close to the console
const TOY_PULSE_MIN_FALLOFF = 0.5;         // damage at TOY_PULSE_MAX_R
export const TOY_CONSOLE_DEPTH = 130;      // 3D: |dz| a console strike may come from (= PLAYER_HIT_DEPTH)
export const TOY_PAD_DEPTH_3D = 140;       // 3D: slime pad footprint depth (world units)
const TOY_PAD_DEPTH_2D = 140;              // 2D draws no depth; kept for parity, never gated
export const CART_HIT_DEPTH = 60;          // 3D: |dz| a rolling cart rams an enemy
export const CART_HIT_DEPTH_BOSS = 110;
const CART_KICK_DEPTH = 90;                // 3D: |dz| from which a fighter can kick the cart
const CART_KICK_SPEED = 640;
const CART_STOP_SPEED = 20;                // coast until |vx| falls below this
export const CART_CLACK_SPACING = 72;      // px of travel per rail "clack-clack"
const CART_WHEEL_RADIUS = 7;
const SLIDE_WIPE_SPEED = 1950;
const SLIDE_WIPE_PUNCH_GAP = 0.06;
export const VIDEO_PAUSE_WARN_TIME = 0.6;  // the Pause console blinks for the last 0.6 s
const VIDEO_PAUSE_THAW = 1.0;              // short post-pause slow (was a hidden 3.5 s)
const TOY_FACING_SLACK = 24;               // px behind the fighter that still counts as "facing"
const LOOT_ICONS_2D = Object.freeze({
  golden_apple: Object.freeze({ icon: '🍎', color: '#facc15' }),
  firework_rocket: Object.freeze({ icon: '🎆', color: '#f43f5e' }),
  lucky_dice: Object.freeze({ icon: '🎲', color: '#c084fc' }),
  glitch_bomb: Object.freeze({ icon: '⚡', color: '#38bdf8' })
});
const TOY_ACCENT_2D = Object.freeze({
  app_pause_btn: '#ef4444',
  app_skip_btn: '#8f63ff',
  app_sift_chime: '#2dd4bf',
  app_present_btn: '#facc15'
});

// ============================================================================
// 1. UNLOCKABLE BOSS WEAPONS & HOT-SWAP ARSENAL
// ============================================================================
export const BOSS_WEAPON_CATALOG = Object.freeze([
  { id: 'pencil', name: 'Giant Pencil', icon: '✏️', source: 'Starter', color: '#ff9800' },
  { id: 'vira_blades', name: 'Dual Vira-Blades', icon: '🗡️', source: 'The Dark Lord', color: '#ff1744' },
  { id: 'staff', name: 'Command Staff', icon: '🟧', source: 'King Orange', color: '#f97316' },
  { id: 'eraser', name: 'Giant Pink Eraser', icon: '🧽', source: 'Lucky Orb / Slides', color: '#f472b6' },
  { id: 'toolbar_staff', name: 'UI Toolbar Staff', icon: '🕶️', source: 'Agent (Mercenaries)', color: '#38bdf8' },
  { id: 'pixel_bazooka', name: '8-Bit Bazooka', icon: '🚀', source: 'Ballista (Mercenaries)', color: '#ef4444' },
  { id: 'stone_spear', name: 'Stone Spear', icon: '🦴', source: 'Primal (Mercenaries)', color: '#d97706' },
  { id: 'hazard_sign', name: 'High-Voltage Sign', icon: '⚠️', source: 'Hazard (Mercenaries)', color: '#facc15' }
]);

const BOSS_TO_WEAPONS = BOSS_WEAPON_DROPS;

// ============================================================================
// 2. PLAYABLE STICKMAN CHARACTER ROSTER
// ============================================================================
export const PLAYABLE_CHARACTERS = Object.freeze([
  {
    id: 'orange',
    name: 'Orange (TSC)',
    badge: '🟠',
    color: '#ff7700',
    isHollowHead: true,
    hasCrown: false,
    hasPaperWings: false,
    passive: 'Balanced Hero • +15% Awakening Charge',
    hpBonus: 0,
    speedBonus: 0,
    damageMult: 1.0,
    superGainBonus: 0.15,
    starterWeapon: 'pencil'
  },
  {
    id: 'purple',
    name: 'Purple (Paper Wings)',
    badge: '🟣',
    color: '#9333ea',
    isHollowHead: false,
    hasCrown: false,
    hasPaperWings: true,
    passive: 'Hold SPACE in mid-air to Glide with Paper Wings!',
    hpBonus: 0,
    speedBonus: 25,
    damageMult: 1.0,
    superGainBonus: 0,
    starterWeapon: 'pencil'
  },
  {
    id: 'chosen',
    name: 'The Chosen One',
    badge: '⚫',
    color: '#111111',
    isHollowHead: true,
    hasCrown: false,
    hasPaperWings: false,
    passive: 'Fire Dash Roll burns foes • High Speed',
    hpBonus: 10,
    speedBonus: 45,
    damageMult: 1.08,
    superGainBonus: 0.1,
    starterWeapon: 'pencil'
  },
  {
    id: 'red',
    name: 'Red (Brawler)',
    badge: '🔴',
    color: '#ff3344',
    isHollowHead: false,
    hasCrown: false,
    hasPaperWings: false,
    passive: '+25 HP • +18% Damage • Slam Shockwaves',
    hpBonus: 25,
    speedBonus: 0,
    damageMult: 1.18,
    superGainBonus: 0,
    starterWeapon: 'pencil'
  },
  {
    id: 'blue',
    name: 'Blue (Alchemist)',
    badge: '🔵',
    color: '#2299ff',
    isHollowHead: false,
    hasCrown: false,
    hasPaperWings: false,
    passive: 'Passive HP Regen • Chilling Frost Strikes',
    hpBonus: 15,
    speedBonus: 0,
    damageMult: 1.0,
    superGainBonus: 0,
    starterWeapon: 'pencil'
  },
  {
    id: 'yellow',
    name: 'Yellow (Engineer)',
    badge: '🟡',
    color: '#ffcc00',
    isHollowHead: false,
    hasCrown: false,
    hasPaperWings: false,
    passive: 'Faster Blocks/Anvils • Electric Zap Hits',
    hpBonus: 0,
    speedBonus: 15,
    damageMult: 1.05,
    superGainBonus: 0,
    starterWeapon: 'pencil'
  },
  {
    id: 'green',
    name: 'Green (Virtuoso)',
    badge: '🟢',
    color: '#33dd66',
    isHollowHead: false,
    hasCrown: false,
    hasPaperWings: false,
    passive: 'Fast Sprint • Sonic Stun Combo Finishers',
    hpBonus: 0,
    speedBonus: 40,
    damageMult: 1.02,
    superGainBonus: 0,
    starterWeapon: 'pencil'
  },
  {
    id: 'king',
    name: 'King Orange',
    badge: '👑',
    color: '#cc6600',
    isHollowHead: false,
    hasCrown: true,
    hasPaperWings: false,
    passive: '+30 HP • Starts with Command Staff!',
    hpBonus: 30,
    speedBonus: -10,
    damageMult: 1.12,
    superGainBonus: 0,
    starterWeapon: 'staff'
  }
]);

const BOSS_THREAT_STATE = /windup|telegraph|attack|charge|slam|dash|swipe|lunge|combo|pounce|leap/;

/** True while an enemy is winding up or swinging an attack (used by Perfect Dodge). */
export function isAttackThreat(z) {
  if (!z || z.isDead) return false;
  if (z.windupTimer > 0 || isStriking(z)) return true;
  if (z.actionPhase === 'windup' || z.actionPhase === 'active') return true;
  return typeof z.state === 'string' && BOSS_THREAT_STATE.test(z.state);
}

export function getCharacterDef(id) {
  return PLAYABLE_CHARACTERS.find((c) => c.id === id) || PLAYABLE_CHARACTERS[0];
}

// ============================================================================
// 3. BOSS RUSH ROSTER, ENDLESS MUTATORS & ROGUELIKE PERKS
// ============================================================================
export const BOSS_RUSH_ROSTER = BOSS_RUSH_ROWS;

export const ENDLESS_MUTATORS = Object.freeze([
  { id: 'standard', name: 'STANDARD HORDE', icon: '🧟', desc: 'Classic escalating zombie waves.' },
  { id: 'low_gravity', name: 'LOW GRAVITY', icon: '🌙', desc: 'Floaty moon jumps & huge air juggles!' },
  { id: 'turbo_horde', name: 'TURBO HORDE', icon: '⚡', desc: 'Enemies rush faster • +50% Bonus Score!' },
  { id: 'tnt_rain', name: 'TNT RAIN', icon: '🧨', desc: 'Explosive TNT drops into the arena!' },
  { id: 'heavy_squad', name: 'HEAVY BRIGADE', icon: '🛡️', desc: 'Armored Brutes, Shields & Wardens!' },
  { id: 'ink_jackpot', name: 'INK JACKPOT', icon: '✒️', desc: '2× Ink drops & extra rare power-ups!' }
]);

export const ENDLESS_ARENA_ROTATION = Object.freeze([1, 7, 10, 18, 20, 23, 24, 25, 26, 27, 28, 30, 32, 33]);

export const ROGUELIKE_PERKS = Object.freeze([
  { id: 'explosive_dive', icon: '💥', name: 'Explosive Dive Kick', desc: 'Dive kicks & heavy landings erupt in a fiery 110-damage shockwave!' },
  { id: 'chain_lightning', icon: '⚡', name: 'Chain-Lightning Strikes', desc: 'Weapon attacks arc lightning bolts to 2 nearby enemies (+38 dmg)!' },
  { id: 'tnt_grab', icon: '🧨', name: 'TNT Grab-Throws', desc: 'Grabbed zombies detonate in a massive blast hitting the whole crowd!' },
  { id: 'double_ally', icon: '🤝', name: 'Squad Overdrive', desc: 'Cuts ALL ally cooldowns by 35% & boosts summon shockwaves!' },
  { id: 'vampiric_combo', icon: '🩸', name: 'Vampiric Combos', desc: 'Every 5 combo hits restores +8 HP and +6% Awakening!' },
  { id: 'mega_awakening', icon: '🌟', name: 'Overclocked Awakening', desc: 'Awakening fills 35% faster and lasts +3.5 seconds longer!' },
  { id: 'slime_boots', icon: '🟩', name: 'Slime Bounce Boots', desc: '+110 Jump Force & bouncing landings shock nearby zombies!' },
  { id: 'golden_magnet', icon: '🧲', name: 'Jackpot Magnet', desc: 'Doubles rare Power-Up drop rate & awards +50% bonus Ink!' },
  ...NEW_PERKS
]);

/** The line under a perk about its other half: a promise, or the reason to take it now. */
function pairNote(id, owned) {
  const other = partnerOf(id);
  const perk = other && ROGUELIKE_PERKS.find((p) => p.id === other.id);
  if (!perk) return '';
  return `<div class="perk-pair${owned.has(other.id) ? ' ready' : ''}">${owned.has(other.id) ? '★ With your' : 'Pairs with'} ${perk.name}${owned.has(other.id) ? `: ${other.both}` : ''}</div>`;
}

export const P2_KEY_CODES = Object.freeze([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
  'Numpad0', 'Numpad1', 'Numpad2', 'Numpad3',
  'Slash', 'Period', 'Comma'
]);

export const TROPHY_MONUMENT_BOSSES = TROPHY_MONUMENT_ROWS;

// Built once so the rematch prompt never allocates a string per frame.
// Index-parallel with TROPHY_MONUMENT_BOSSES.
export const TROPHY_REMATCH_PROMPTS = Object.freeze(
  TROPHY_MONUMENT_BOSSES.map((m) => '[E] REMATCH: ' + m.label.toUpperCase())
);

/** The precomputed rematch prompt for a monument (no allocation). */
export function getTrophyRematchPrompt(monument) {
  const i = TROPHY_MONUMENT_BOSSES.indexOf(monument);
  return i >= 0 ? TROPHY_REMATCH_PROMPTS[i] : '[E] REMATCH';
}

// Stage toy records. Every field the update/draw paths touch exists up front so
// the objects keep one shape (and nothing is added per frame).
function createSlimePadToy(id, x, y, depth) {
  return {
    id, kind: 'slime_pad', x, y, z: 0, width: 88, height: 22, depth,
    bounceCooldown: 0, bounceCooldownP2: 0, zBoingCooldown: 0,
    padSquash: 0, padSquashV: 0,
    pitch: x < 0 ? 0.94 : 1.06,
    pressTimer: 0, flashTimer: 0
  };
}

function createMinecartToy(x, y) {
  return {
    id: 'minecart', kind: 'minecart', x, y, z: 0, vx: 0, width: 66, height: 42,
    activeTimer: 0, kickId: 0, dir: 1, wheelAngle: 0, railDist: 0,
    pressTimer: 0, flashTimer: 0, readyTimer: 0, cooldownMax: 0, _lastMove: null
  };
}

function createAppConsoleToy(id, kind, y, width, label) {
  return {
    id, kind, x: 0, y, z: 0, width, height: 54, label,
    cooldown: 0, cooldownMax: 0, pressTimer: 0, flashTimer: 0, readyTimer: 0,
    pulseId: 0, pulseR: 0, pulseLive: false, pulseDamage: 0, pulseKnockback: 0, pulseStun: 0,
    _lastMove: null
  };
}

export function computeStageRank(elapsedSeconds = 30, damageTaken = 0, maxCombo = 0) {
  let score = 100;
  if (damageTaken > 0) score -= Math.min(55, damageTaken * 0.55);
  if (elapsedSeconds > 45) score -= Math.min(25, (elapsedSeconds - 45) * 0.45);
  score += Math.min(22, maxCombo * 1.1);
  if (score >= 92 && damageTaken <= 20) return { rank: 'S', title: 'ANIMATOR LEGEND!', color: '#facc15' };
  if (score >= 76) return { rank: 'A', title: 'FRAME MASTER!', color: '#38bdf8' };
  if (score >= 56) return { rank: 'B', title: 'SOLID REEL!', color: '#34d399' };
  return { rank: 'C', title: 'CLEARED!', color: '#cbd5e1' };
}

// Runs `enter` (a Trophy Room entry or its Results screen) without letting it
// persist a victory. Picking Stage 35 from a menu is a visit: only beating
// H4C3R may record the run, unlock modes, or clear the Continue checkpoint, so
// this restores exactly the fields core recordRun()/recordVictory() overwrite.
export function preserveCampaignSave(saveSystem, enter) {
  const data = saveSystem?.data;
  if (!data) return enter();
  const snapshot = {
    checkpoint: data.checkpoint ? JSON.parse(JSON.stringify(data.checkpoint)) : null,
    highestStageCleared: data.highestStageCleared,
    best: { score: data.best?.score, maxCombo: data.best?.maxCombo, kills: data.best?.kills },
    unlocks: { endless: data.unlocks?.endless, bossRush: data.unlocks?.bossRush }
  };
  try {
    return enter();
  } finally {
    const current = saveSystem.data;
    current.checkpoint = snapshot.checkpoint;
    current.highestStageCleared = snapshot.highestStageCleared;
    if (current.best) Object.assign(current.best, snapshot.best);
    if (current.unlocks) Object.assign(current.unlocks, snapshot.unlocks);
    saveSystem.write?.();
  }
}

// ============================================================================
// SECRET BOSS SPAWNER HOOK (Installs nobody_boss & victim_boss into waves)
// ============================================================================
// Secret boss classes by type; their names, intros and stages live in boss_registry.js.
const SECRET_BOSS_CLASSES = Object.freeze({
  nobody_boss: NobodyBoss,
  victim_boss: VictimBoss,
  chef_scorch: ChefScorchBoss
});

export function installSecretBossesOnWaves(waves, onCreature) {
  if (!waves || waves._secretBossesInstalled) return;
  waves._secretBossesInstalled = true;

  const origSpawnZombie = waves.spawnZombie.bind(waves);
  waves.spawnZombie = (type, player, groundY, camera) => {
    const BossClass = SECRET_BOSS_CLASSES[type];
    if (!BossClass) {
      const first = waves.zombies.length;
      const spawned = origSpawnZombie(type, player, groundY, camera);
      // The campaign route creates an Encore object even on the first
      // visit, and clears it on entry to a side mode or sandbox.
      if (player?.encore && player.encore.stage === waves.currentWave && !Number.isFinite(waves._creativeSpawnX)) {
        for (let i = first; i < waves.zombies.length; i++) {
          const z = waves.zombies[i];
          if (assignCreature(z, waves.currentWave)) onCreature?.(z);
        }
      }
      return spawned;
    }
    const row = getBossRow(type);
    const spawnX = Number.isFinite(waves._creativeSpawnX)
      ? waves._creativeSpawnX
      : clamp((player?.x || 0) + ((player?.x || 0) > 0 ? -360 : 360), -860, 860);
    const boss = new BossClass(spawnX, groundY);
    waves.zombies.push(boss);
    waves.bossZombie = boss;
    audio.playBossRoar?.();
    camera?.addShake?.(0.58);
    particles.addShockwave(boss.x, boss.y - 45, 220, boss.accentColor || '#ffffff', 12);
    particles.addTextBanner(
      boss.x,
      boss.y - 148,
      row.intro.banner,
      boss.accentColor || '#ffffff'
    );
    speech3d.triggerNamedBanter(`boss_${speakerKey(type)}_intro`, { anchor: boss });
    return boss;
  };
}

// ============================================================================
// MAIN MEGA FEATURES CONTROLLER (Instantiated once per 2D or 3D Game!)
// ============================================================================
export class MegaFeaturesController {
  constructor(options = {}) {
    this.is3D = Boolean(options.is3D);
    this.mode = 'campaign'; // 'campaign' | 'boss_rush' | 'endless' | 'versus' | 'daily'
    this.selectedCharacter = save.data?.selectedCharacter || 'orange';
    this.p2Character = save.data?.p2Character || 'purple';

    // 1. Unlockable Boss Weapons
    const savedWeapons = Array.isArray(save.data?.unlockedWeapons) ? save.data.unlockedWeapons : ['pencil'];
    this.unlockedWeapons = new Set(['pencil', ...savedWeapons]);

    // 2. Boss Rush & Endless & Rank state
    this.bossRushIndex = 0;
    this.bossRushTimer = 0;
    this.bossRushActive = false;
    this.bossRushComplete = false;
    this.endlessWave = 0;
    this.endlessMutator = ENDLESS_MUTATORS[0];
    this.endlessTntTimer = 4.0;
    this.stageElapsed = 0;
    this.stageRankAwardedFor = -1;
    this.lastStageRank = null;

    // 3. Tag-Team Synergy cooldowns
    this.synergyCooldowns = { purple_king: 0, blue_yellow: 0, red_green: 0, tco_orange: 0 };
    this.triggeredSynergies = [];

    // 4. Interactive Stage Toys
    this.stageToys = [];
    this.videoPauseTimer = 0;
    this.slideWipeX = null;
    this.slideWipeId = 0;
    this.nearbyTrophyBoss = null;
    this.nearbyTrophyPrompt = null;
    this._toySerial = 0;            // unique id source for cart kicks, pulses and wipes
    this._toyStageTime = 0;
    this._toyQuality2D = 0;
    this._slideWipePrev = -Infinity;
    this._slideWipePunchCd = 0;
    this._videoPauseToy = null;
    this._p2ToyStrikePrev = false;

    // 5. Combat Depth: Perfect Dodge, Loot Drops, Roguelike Perks
    this.lootDrops = [];
    this.activePerks = ownedPerks; // shared: the fight code asks perk_state.js
    ownedPerks.clear();
    this.perkPickerOpen = false;
    this.perkOfferings = [];
    this.pendingPerkBossRound = -1;
    this.prevComboForVamp = 0;
    this.squad = new SquadArrivals();
    this.prevRollState = false;
    this.prevDeadEnemies = new WeakSet();
    this.perfectDodgeCount = 0;
    this.goldenShieldTimer = 0;
    this.fireworkBoostTimer = 0;

    // 6. Player 2 (Local Co-op & 1v1 Versus)
    this.p2 = this.createP2State();
    this.p2Keys = Object.create(null);
    this.p2KeysPressed = Object.create(null);
    this.p2Renderer = new StickFigureRenderer('#9333ea', 5.4, 1.0, false);
    this.versusP1Wins = 0;
    this.versusP2Wins = 0;
    this.versusRound = 1;
    this.versusRoundResetTimer = 0;
    this.versusWinner = null;

    // Player 1 overlay renderer helper
  }

  createP2State() {
    const ch = getCharacterDef(this.p2Character);
    return {
      active: false,
      mode: 'coop',
      characterId: ch.id,
      x: -780,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: 100 + ch.hpBonus,
      maxHp: 100 + ch.hpBonus,
      pose: 'idle',
      animTimer: 0,
      attackTimer: 0,
      attackHit: false,
      weaponTimer: 0,
      rollTimer: 0,
      rollCooldown: 0,
      iFrames: 0,
      hurtTimer: 0,
      isHurt: false,
      isDead: false,
      respawnTimer: 0,
      isGrounded: true,
      canDoubleJump: true,
      isPaperGliding: false,
      wingSpread: 0.18,
      pitchAngle: 0,
      radius: 20,
      height: 64,
      weaponType: ch.starterWeapon || 'pencil'
    };
  }

  // --------------------------------------------------------------------------
  // 1. WEAPON ARSENAL METHODS
  // --------------------------------------------------------------------------
  getUnlockedWeaponList(isCreative = false) {
    if (isCreative) return BOSS_WEAPON_CATALOG.map((w) => w.id);
    const list = [];
    for (const w of BOSS_WEAPON_CATALOG) {
      if (this.unlockedWeapons.has(w.id)) list.push(w.id);
    }
    return list.length > 0 ? list : ['pencil'];
  }

  unlockWeapon(weaponId, announcePos = null) {
    const meta = BOSS_WEAPON_CATALOG.find((w) => w.id === weaponId);
    if (!meta) return false;
    const isNew = !this.unlockedWeapons.has(weaponId);
    this.unlockedWeapons.add(weaponId);
    if (save.data) {
      save.data.unlockedWeapons = [...this.unlockedWeapons];
      save.flush?.();
    }
    if (isNew && announcePos) {
      audio.playUpgradeBuy?.();
      particles.addTextBanner(
        announcePos.x || 0,
        (announcePos.y || 0) - 115,
        `🔓 WEAPON UNLOCKED: ${meta.icon} ${meta.name.toUpperCase()}! [PRESS T]`,
        meta.color
      );
    }
    return isNew;
  }

  unlockWeaponsForBoss(bossType, pos = null) {
    const grants = BOSS_TO_WEAPONS[bossType];
    if (!grants) return [];
    const unlockedNow = [];
    for (const wId of grants) {
      if (this.unlockWeapon(wId, pos)) unlockedNow.push(wId);
    }
    return unlockedNow;
  }

  cycleWeapon(player, isCreative = false, dir = 1) {
    if (!player) return 'pencil';
    const list = this.getUnlockedWeaponList(isCreative);
    if (list.length <= 1) {
      particles.addDamageText(player.x, player.y - 78, 'DEFEAT BOSSES TO UNLOCK WEAPONS!', false, '#fbbf24');
      return player.weaponType || 'pencil';
    }
    const idx = list.indexOf(player.weaponType);
    const nextIdx = (idx < 0 ? 0 : (idx + dir + list.length) % list.length);
    const nextId = list[nextIdx];
    player.weaponType = nextId;
    player.temporaryWeaponTimer = 0;
    const meta = BOSS_WEAPON_CATALOG.find((w) => w.id === nextId) || BOSS_WEAPON_CATALOG[0];
    audio.playMouseClick?.();
    particles.addDamageText(player.x, player.y - 96, `${meta.icon} ${meta.name.toUpperCase()}`, false, meta.color);
    if (ARSENAL[nextId]) particles.addDamageText(player.x, player.y - 72, ARSENAL[nextId].note.toUpperCase(), false, '#ffffff');
    return nextId;
  }

  // --------------------------------------------------------------------------
  // 2. PLAYABLE CHARACTER SELECT METHODS
  // --------------------------------------------------------------------------
  setCharacter(charId, player = null) {
    const def = getCharacterDef(charId);
    this.selectedCharacter = def.id;
    if (save.data) {
      save.data.selectedCharacter = def.id;
      save.flush?.();
    }
    if (player) this.applyCharacterToPlayer(player);
    return def;
  }

  applyCharacterToPlayer(player) {
    if (!player) return null;
    const def = getCharacterDef(this.selectedCharacter);
    player.characterId = def.id;
    player.hasCrown = def.hasCrown;
    player.hasPaperWings = def.hasPaperWings;
    player.isPaperGliding = false;
    player.wingSpread = 0.18;
    player.pitchAngle = 0;

    // Reset baseline from character bonuses cleanly once per player instance
    if (!player._charBaseRecorded) {
      player._charBaseRecorded = true;
      player._baseMaxHp = player.maxHp;
      player._baseSpeed = player.speed;
      player._baseDmgMult = player.damageMultiplier;
      player._baseSuperGain = player.superGainRate;
    }
    const prevBonusHp = player._appliedCharHpBonus || 0;
    player.maxHp = Math.max(60, player.maxHp - prevBonusHp + def.hpBonus);
    player.hp = Math.min(player.maxHp, player.hp + Math.max(0, def.hpBonus - prevBonusHp));
    player._appliedCharHpBonus = def.hpBonus;

    const prevBonusSpd = player._appliedCharSpeedBonus || 0;
    player.speed = player.speed - prevBonusSpd + def.speedBonus;
    player._appliedCharSpeedBonus = def.speedBonus;

    const prevDmgMult = player._appliedCharDmgMult || 1.0;
    player.damageMultiplier = (player.damageMultiplier / prevDmgMult) * def.damageMult;
    player._appliedCharDmgMult = def.damageMult;

    const prevSuperBonus = player._appliedCharSuperBonus || 0;
    player.superGainRate = player.superGainRate - prevSuperBonus + def.superGainBonus;
    player._appliedCharSuperBonus = def.superGainBonus;

    // Update 2D StickFigureRenderer appearance
    if (player.renderer) {
      player.renderer.color = def.color;
      player.renderer.isHollowHead = def.isHollowHead;
    }

    // King Orange unlocks & starts with the Command Staff!
    if (def.starterWeapon === 'staff') {
      this.unlockedWeapons.add('staff');
      if (player._charStarterApplied !== def.id || !player.weaponType || player.weaponType === 'pencil') {
        player.weaponType = 'staff';
      }
    } else if (player._charStarterApplied === 'king' && player.weaponType === 'staff' && !save.data?.unlockedWeapons?.includes('staff')) {
      player.weaponType = 'pencil';
    }
    player._charStarterApplied = def.id;
    return def;
  }

  updateCharacterPassives(player, dt, input, zombies, camera, groundY) {
    if (!player || player.isDead) return;
    const def = getCharacterDef(this.selectedCharacter);

    // Purple: Hold SPACE in mid-air while descending to glide with Paper Wings!
    if (def.hasPaperWings) {
      const wantsGlide = !player.isGrounded && !player.isCreativeFlight && !player.diveKick && Boolean(input?.actions?.jump) && player.vy > 35;
      if (wantsGlide) {
        player.isPaperGliding = true;
        player.vy = Math.min(player.vy, 115);
        const dir = input.actions.right ? 1 : (input.actions.left ? -1 : (player.facing || 1));
        player.facing = dir;
        player.vx = clamp(player.vx + dir * 640 * dt, -520, 520);
        player.pose = 'paper_glide';
        player.wingSpread = Math.min(1.0, (player.wingSpread || 0.2) + dt * 7);
        player.pitchAngle = clamp(Math.atan2(player.vy, Math.max(90, Math.abs(player.vx))), -0.35, 0.45);
        if (Math.random() < 0.35) {
          particles.createHitSparks(player.x - player.facing * 18, player.y - 26, 1, '#e9d5ff');
        }
      } else {
        player.isPaperGliding = false;
        player.wingSpread = Math.max(0.18, (player.wingSpread || 0.18) - dt * 6);
        player.pitchAngle = (player.pitchAngle || 0) * Math.max(0, 1 - dt * 12);
      }
    }

    // Chosen One: Fire Dash burns enemies passed during Dodge Roll!
    if (def.id === 'chosen' && player.isRolling) {
      if (Math.random() < 0.5) particles.createHitSparks(player.x, player.y - 26, 2, '#f97316');
      player._fireDashTick = (player._fireDashTick || 0) - dt;
      if (player._fireDashTick <= 0) {
        player._fireDashTick = 0.12;
        for (const z of zombies || []) {
          if (!z || z.isDead) continue;
          if (Math.abs(z.x - player.x) < 62 && Math.abs(z.y - player.y) < 70) {
            z.takeDamage?.(24, player.facing, 320, false);
            particles.createHitSparks(z.x, z.y - 30, 5, '#ff5500');
          }
        }
      }
    }

    // Blue: Gentle Alchemist HP regen
    if (def.id === 'blue' && player.hp > 0 && player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + 2.5 * dt);
    }

    // Yellow: Faster Sketch Block/Anvil cooldown
    if (def.id === 'yellow' && player.blockCooldown > 2.2) {
      player.blockCooldown = 2.2;
    }

    // Firework Rocket boost timer
    if (this.fireworkBoostTimer > 0) {
      this.fireworkBoostTimer = Math.max(0, this.fireworkBoostTimer - dt);
      if (Math.random() < 0.5) particles.createHitSparks(player.x - player.facing * 14, player.y - 28, 2, '#f43f5e');
    }

    // Golden Apple Shield timer
    if (this.goldenShieldTimer > 0) {
      this.goldenShieldTimer = Math.max(0, this.goldenShieldTimer - dt);
      player.iFrames = Math.max(player.iFrames || 0, 0.15);
    }

    // Perk: Vampiric Combos (every 5th combo hit heals +8 HP)
    if (this.activePerks.has('vampiric_combo')) {
      const tier = Math.floor((combat.combo || 0) / 5);
      if (tier > this.prevComboForVamp) {
        this.prevComboForVamp = tier;
        player.heal?.(8);
        player.addSuper?.(6);
        particles.addDamageText(player.x, player.y - 54, '+8 HP 🩸', false, '#f43f5e');
      } else if (tier < this.prevComboForVamp) {
        this.prevComboForVamp = tier;
      }
    }

    // Perk: Slime Bounce Boots landing shockwave
    if (this.activePerks.has('slime_boots') && player.isGrounded && !player._wasGroundedPerk && (player._peakAirVy || 0) > 420) {
      particles.addShockwave(player.x, groundY, 125, '#4ade80', 7);
      for (const z of zombies || []) {
        if (!z || z.isDead) continue;
        if (Math.abs(z.x - player.x) <= 135 && Math.abs(z.y - groundY) < 70) {
          z.takeDamage?.(35, z.x >= player.x ? 1 : -1, 440, false);
        }
      }
    }
    player._peakAirVy = player.isGrounded ? 0 : Math.max(player._peakAirVy || 0, player.vy || 0);
    player._wasGroundedPerk = player.isGrounded;
  }

  onPlayerMeleeOrWeaponHit(player, zombies, camera, isWeapon = false) {
    if (!player) return;
    const def = getCharacterDef(this.selectedCharacter);

    // Perfect Dodge Counter bonus! Only spent when someone is in reach, so a whiff keeps it.
    if (player.perfectCounterReady) {
      const candidates = this.is3D ? filterTargetsByDepth(zombies || NO_TARGETS, player) : zombies || NO_TARGETS;
      const nearby = candidates.filter((z) => z && !z.isDead && Math.abs(z.x - player.x) < 170);
      if (nearby.length > 0) {
        player.perfectCounterReady = false;
        for (const z of nearby.slice(0, 3)) {
          z.takeDamage?.(55 * (player.damageMultiplier || 1), player.facing, 560, true);
          particles.createHitSparks(z.x, z.y - 32, 10, '#00f5ff');
        }
        particles.addComicPopup(player.x + player.facing * 50, player.y - 68, 'COUNTER CRIT!', '#00f5ff', '#ffffff');
      }
    }

    // Blue passive: chill hit zombies
    if (def.id === 'blue') {
      for (const z of zombies || []) {
        if (!z || z.isDead) continue;
        if (Math.abs(z.x - player.x) < 145 && z.hurtTimer > 0) {
          z.applyFreeze?.(2.0);
        }
      }
    }

    // Yellow passive: electric zap spark
    if (def.id === 'yellow') {
      const target = (zombies || []).find((z) => z && !z.isDead && Math.abs(z.x - player.x) < 185);
      if (target) {
        target.takeDamage?.(14, player.facing, 180, false);
        particles.createHitSparks(target.x, target.y - 34, 5, '#facc15');
      }
    }

    // Green passive: combo finisher sonic pulse
    if (def.id === 'green' && player.comboStep === 5) {
      particles.addShockwave(player.x, player.y - 24, 180, '#33dd66', 8);
      for (const z of zombies || []) {
        if (!z || z.isDead) continue;
        if (Math.abs(z.x - player.x) < 190) z.applyStun?.(1.6);
      }
    }

    // Red passive OR Explosive Dive Kick perk
    if ((def.id === 'red' || this.activePerks.has('explosive_dive')) && player.diveKick) {
      particles.addShockwave(player.x, player.y - 12, 185, '#ff3344', 11);
      for (const z of zombies || []) {
        if (!z || z.isDead) continue;
        if (Math.abs(z.x - player.x) < 195) {
          z.takeDamage?.(this.activePerks.has('explosive_dive') ? 95 : 42, z.x >= player.x ? 1 : -1, 540, true);
        }
      }
      if (hasPair('explosive_dive', 'slime_boots')) player.vy = -520;
    }

    // Chain-Lightning Strikes perk
    if (isWeapon && this.activePerks.has('chain_lightning')) {
      const targets = (zombies || [])
        .filter((z) => z && !z.isDead && Math.abs(z.x - player.x) < 320)
        .sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x))
        .slice(0, 2);
      for (const z of targets) {
        z.takeDamage?.(38, z.x >= player.x ? 1 : -1, 220, true);
        particles.createHitSparks(z.x, z.y - 36, 8, '#38bdf8');
      }
    }

    // TNT Grab-Throws perk
    if (this.activePerks.has('tnt_grab') && player.activeMove?.action === 'grab') {
      particles.addShockwave(player.x + player.facing * 60, player.y - 24, 210, '#ef4444', 11);
      particles.addComicPopup(player.x + player.facing * 60, player.y - 68, 'TNT GRAB!', '#ef4444', '#fde047');
      for (const z of zombies || []) {
        if (!z || z.isDead) continue;
        if (Math.abs(z.x - (player.x + player.facing * 60)) < (hasPair('tnt_grab', 'return_policy') ? 300 : 210)) {
          z.takeDamage?.(85, z.x >= player.x ? 1 : -1, 560, true);
        }
      }
    }
  }

  drawPlayerCharacterOverlay2D(ctx, player) {
    if (!player || player.isDead) return;
    if (player.hasPaperWings) {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.scale((player.facing >= 0 ? 1 : -1), 1);
      drawPurplePaperWings2D(ctx, {
        pose: player.isPaperGliding ? 'paper_glide' : player.pose,
        wingSpread: player.wingSpread ?? 0.2,
        timer: player.animTimer || 0
      }, false);
      ctx.restore();
    }
    if (this.goldenShieldTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(player.x, player.y - 34, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // --------------------------------------------------------------------------
  // 4. TAG-TEAM ALLY COMBO SYNERGIES
  // --------------------------------------------------------------------------
  updateAllySynergies(dt, allies, player, zombies, camera, groundY) {
    const cds = this.synergyCooldowns;
    if (cds.purple_king > 0) cds.purple_king = Math.max(0, cds.purple_king - dt);
    if (cds.blue_yellow > 0) cds.blue_yellow = Math.max(0, cds.blue_yellow - dt);
    if (cds.red_green > 0) cds.red_green = Math.max(0, cds.red_green - dt);
    if (cds.tco_orange > 0) cds.tco_orange = Math.max(0, cds.tco_orange - dt);
    const active = allies?.activeAllies || NO_TARGETS;

    // 1. Purple + King Orange -> SKY COMMAND DIVE!
    const purple = findActiveAlly(active, 'purple');
    const king = findActiveAlly(active, 'king');
    if (purple && king && purple.hasActed && this.synergyCooldowns.purple_king <= 0) {
      this.synergyCooldowns.purple_king = 6.0;
      this.triggeredSynergies.push('purple_king');
      camera?.addShake?.(0.55);
      audio.playAwakening?.();
      particles.addShockwave(purple.x, groundY - 24, 300, '#f59e0b', 13);
      particles.addTextBanner(purple.x, groundY - 105, '⚡ TAG-TEAM: SKY COMMAND DIVE! ⚡', '#fde047');
      for (const z of zombies || []) {
        if (!z || z.isDead) continue;
        if (Math.abs(z.x - purple.x) <= 320) {
          z.takeDamage?.(90, purple.facing || 1, 680, true);
        }
      }
    }

    // 2. Blue + Yellow Turret -> FROST TURRET OVERCLOCK!
    const blue = findActiveAlly(active, 'blue');
    const turrets = allies?.turrets || [];
    if (blue && turrets.length > 0 && this.synergyCooldowns.blue_yellow <= 0) {
      this.synergyCooldowns.blue_yellow = 7.0;
      this.triggeredSynergies.push('blue_yellow');
      for (const t of turrets) {
        t.isFrostTurret = true;
        t.duration = Math.max(t.duration, 10.0);
        particles.addShockwave(t.x, t.y - 24, 150, '#38bdf8', 9);
      }
      particles.addTextBanner(blue.x, groundY - 96, '❄️ TAG-TEAM: FROST TURRET! ❄️', '#38bdf8');
      for (const z of zombies || []) {
        if (!z || z.isDead) continue;
        z.applyFreeze?.(4.5);
      }
    }

    // 3. Red + Green -> BASS METEOR DUNK!
    const red = findActiveAlly(active, 'red');
    const green = findActiveAlly(active, 'green');
    if (red && green && this.synergyCooldowns.red_green <= 0) {
      this.synergyCooldowns.red_green = 6.5;
      this.triggeredSynergies.push('red_green');
      camera?.addShake?.(0.65);
      audio.playFinisherImpact?.();
      particles.addShockwave(red.x, groundY - 18, 290, '#33dd66', 12);
      particles.addTextBanner(red.x, groundY - 102, '🎵 TAG-TEAM: BASS METEOR DUNK! 🎵', '#4ade80');
      for (const z of zombies || []) {
        if (!z || z.isDead) continue;
        if (Math.abs(z.x - red.x) <= 310) {
          z.takeDamage?.(85, z.x >= red.x ? 1 : -1, 740, true);
          if (!z.isBoss && typeof z.vy === 'number') z.vy = -420;
        }
      }
    }

    // 4. The Chosen One + Awakened Orange -> TWIN HOLLOW BEAM!
    const chosen = findActiveAlly(active, 'chosen');
    if (chosen && player?.isAwakened && this.synergyCooldowns.tco_orange <= 0) {
      this.synergyCooldowns.tco_orange = 7.5;
      this.triggeredSynergies.push('tco_orange');
      camera?.addShake?.(0.75);
      audio.playAwakening?.();
      particles.addShockwave(player.x + player.facing * 240, player.y - 36, 420, '#ff3344', 15);
      particles.addTextBanner(player.x, player.y - 115, '🔥 TAG-TEAM: TWIN HOLLOW BEAM! 🔥', '#ffea00');
      for (const z of zombies || []) {
        if (!z || z.isDead) continue;
        if ((z.x - player.x) * player.facing >= -60 && Math.abs(z.x - player.x) <= 680) {
          z.takeDamage?.(160, player.facing, 860, true);
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 5. INTERACTIVE STAGE TOYS & LIVE APP MECHANICS + TROPHY ROOM REMATCH
  // --------------------------------------------------------------------------
  // Toy fields read by the renderers (2D drawStageToys2D, 3D syncMega3DEntities):
  //   all:      x, y, z (3D lane, 0 in 2D), pressTimer, flashTimer
  //   consoles: cooldown, cooldownMax, readyTimer, pulseR / pulseLive (chime, skip)
  //   pads:     depth (world units), padSquash (0 rest, + squashed), padSquashV
  //   minecart: vx, dir (+-1, direction of travel), wheelAngle (rad), railDist
  //   mega:     slideWipeX (null when idle), videoPauseTimer, nearbyTrophyPrompt
  spawnStageToys(stageManager, groundY = 0) {
    this.stageToys.length = 0;
    this.stageToyUsed = false;
    this.videoPauseTimer = 0;
    this.slideWipeX = null;
    this._slideWipePrev = -Infinity;
    this._videoPauseToy = null;
    this.nearbyTrophyBoss = null;
    this.nearbyTrophyPrompt = null;
    if (!stageManager) return;

    const theme = stageManager.theme;
    const padDepth = this.is3D ? TOY_PAD_DEPTH_3D : TOY_PAD_DEPTH_2D;
    if (theme === 'overworld') {
      this.stageToys.push(
        createSlimePadToy('slime_l', -520, groundY, padDepth),
        createSlimePadToy('slime_r', 520, groundY, padDepth),
        createMinecartToy(-160, groundY)
      );
    } else if (theme === 'lucky_orb') {
      this.stageToys.push(
        createSlimePadToy('slime_lucky_l', -420, groundY, padDepth),
        createSlimePadToy('slime_lucky_r', 420, groundY, padDepth)
      );
    } else if (theme === 'the_sift') {
      // 100 wide so the 'TIDE CHIME' label clears the 3 px frame.
      this.stageToys.push(createAppConsoleToy('sift_chime', 'app_sift_chime', groundY, 100, '🎵 TIDE CHIME'));
    } else if (theme === 'video_studio') {
      this.stageToys.push(createAppConsoleToy('app_pause', 'app_pause_btn', groundY, 78, '⏸️ PAUSE'));
    } else if (theme === 'music_player') {
      this.stageToys.push(createAppConsoleToy('app_skip', 'app_skip_btn', groundY, 78, '⏭️ SKIP'));
    } else if (theme === 'slides') {
      this.stageToys.push(createAppConsoleToy('app_present', 'app_present_btn', groundY, 96, '▶ PRESENT'));
    }
  }

  nextToySerial() {
    this._toySerial += 1;
    return this._toySerial;
  }

  triggerStageToy(toy, actor, zombies, camera, groundY = 0) {
    if (!toy || (toy.cooldown || 0) > 0) return false;
    const list = zombies || NO_TARGETS;

    if (toy.kind === 'minecart') {
      const dir = (actor?.facing || 1) >= 0 ? 1 : -1;
      // A fresh kick id: every enemy can be rammed once per pass (re-armed at each wall bounce).
      toy.kickId = this.nextToySerial();
      toy.vx = dir * CART_KICK_SPEED;
      toy.dir = dir;
      toy.activeTimer = 2.4;
      if (this.is3D) toy.z = actor?.z || 0;
      markToyPressed(toy);
      this.stageToyUsed = true;
      playToyTriggerSfx('minecart');
      particles.addComicPopup(toy.x, toy.y - 54, 'CHOO CHOO!', '#facc15', '#111827');
      return true;
    }

    if (toy.kind === 'app_pause_btn') {
      toy.cooldown = 9.0;
      markToyPressed(toy);
      this.stageToyUsed = true;
      this.videoPauseTimer = 3.5;
      if (this.encore) this.encore.firstFrozen = null;
      this._videoPauseToy = toy;
      playToyTriggerSfx(toy.kind);
      camera?.addShake?.(0.28);
      particles.addTextBanner(toy.x, groundY - 120, '⏸️ VIDEO PAUSED!', '#ef4444');
      // The pause itself halts the wave director; this is only the brief thaw after it.
      for (let i = 0; i < list.length; i++) {
        const z = list[i];
        if (z && !z.isDead) z.applyFreeze?.(VIDEO_PAUSE_THAW);
      }
      return true;
    }

    if (toy.kind === 'app_skip_btn') {
      toy.cooldown = 8.0;
      markToyPressed(toy);
      this.stageToyUsed = true;
      this.startToyPulse(toy, 55, 680, 2.5);
      playToyTriggerSfx(toy.kind);
      camera?.addShake?.(0.5);
      particles.addShockwave(toy.x, groundY - 30, TOY_PULSE_FULL_R, '#22c55e', 14);
      this.addWideToyRing(toy.x, groundY - 30, '#4ade80');
      particles.addTextBanner(toy.x, groundY - 120, '⏭️ BASS DROP!', '#4ade80');
      return true;
    }

    if (toy.kind === 'app_sift_chime') {
      toy.cooldown = 8.0;
      markToyPressed(toy);
      this.stageToyUsed = true;
      this.startToyPulse(toy, 60, 640, 2.2);
      playToyTriggerSfx(toy.kind, getTideChimeRoot(this._toyStageTime));
      camera?.addShake?.(0.45);
      particles.addShockwave(toy.x, groundY - 34, TOY_PULSE_FULL_R, '#2dd4bf', 14);
      particles.addShockwave(toy.x, groundY - 34, 340, '#f472b6', 10);
      this.addWideToyRing(toy.x, groundY - 34, '#5eead4');
      particles.addTextBanner(toy.x, groundY - 120, '🎵 TIDE CHIME!', '#5eead4');
      return true;
    }

    if (toy.kind === 'app_present_btn') {
      toy.cooldown = 9.0;
      markToyPressed(toy);
      this.stageToyUsed = true;
      // Damage lands as the curtain passes each enemy (updateSlideWipe).
      this.slideWipeX = -960;
      this.slideWipeId = this.nextToySerial();
      this._slideWipePrev = -Infinity;
      this._slideWipePunchCd = 0;
      playToyTriggerSfx(toy.kind);
      camera?.addShake?.(0.45);
      particles.addTextBanner(toy.x, groundY - 120, '📊 SLIDE WIPE!', '#facc15');
      return true;
    }
    return false;
  }

  /** Arm an expanding chime / skip pulse; advanceToyPulse grows it and hits each enemy once. */
  startToyPulse(toy, damage, knockback, stun) {
    toy.pulseId = this.nextToySerial();
    toy.pulseR = 0;
    toy.pulseLive = true;
    toy.pulseDamage = damage;
    toy.pulseKnockback = knockback;
    toy.pulseStun = stun;
    if (this.encore) {
      this.encore.pulseId = toy.pulseId;
      this.encore.stun = stun;
    }
  }

  /** A faint wide ring that grows with the damage pulse, so the far edge of the hit is visible. */
  addWideToyRing(x, y, color) {
    particles.addShockwave(x, y, TOY_PULSE_MAX_R, color, 5);
    const rings = particles.shockwaves;
    const ring = rings && rings.length ? rings[rings.length - 1] : null;
    if (!ring) return;
    ring.growSpeed = TOY_PULSE_SPEED;
    ring.life = (TOY_PULSE_MAX_R - (ring.radius || 0)) / TOY_PULSE_SPEED;
    ring.maxLife = ring.life;
    ring.maxAlpha = 0.32;
  }

  advanceToyPulse(toy, dt, list) {
    toy.pulseR = Math.min(TOY_PULSE_MAX_R, (toy.pulseR || 0) + TOY_PULSE_SPEED * dt);
    const r = toy.pulseR;
    const id = toy.pulseId;
    for (let i = 0; i < list.length; i++) {
      const z = list[i];
      if (!z || z.isDead || z._toyPulse === id) continue;
      const dx = z.x - toy.x;
      let d;
      if (this.is3D) {
        const dz = (z.z || 0) - (toy.z || 0);
        d = Math.sqrt(dx * dx + dz * dz);
      } else {
        d = Math.abs(dx);
      }
      if (d > r) continue;
      z._toyPulse = id;
      const falloff = d <= TOY_PULSE_FULL_R
        ? 1
        : Math.max(TOY_PULSE_MIN_FALLOFF,
          1 - (1 - TOY_PULSE_MIN_FALLOFF) * (d - TOY_PULSE_FULL_R) / (TOY_PULSE_MAX_R - TOY_PULSE_FULL_R));
      // Near Skip the bat's headphones soften the shove, leaving it in
      // reach for a follow-up. Farther packs still get pushed back.
      const close = d <= TOY_PULSE_CRIT_R;
      const soften = close && z.stageCreature === 'bat' && toy.kind === 'app_skip_btn';
      z.takeDamage?.(Math.round(toy.pulseDamage * falloff), dx >= 0 ? 1 : -1, toy.pulseKnockback * (soften ? .2 : 1), close);
      z.applyStun?.(toy.pulseStun);
      if (this.encore) z.noteUntil = this.stageElapsed + toy.pulseStun;
    }
    if (r >= TOY_PULSE_MAX_R) toy.pulseLive = false;
  }

  /**
   * True once per real swing reaching contact: the rising edge of
   * actor.activeMove.hitApplied, tracked per toy. Anticipation frames and stale
   * attack timers never count. Any move that reaches contact does, the grab and
   * the EX javelin included (both run as normal moves in js/entities/player.js).
   */
  consumeToyStrike(toy, actor) {
    const move = actor ? actor.activeMove : null;
    if (!move) {
      toy._lastMove = null;
      return false;
    }
    if (!move.hitApplied || toy._lastMove === move) return false;
    toy._lastMove = move;
    return true;
  }

  /** In range, facing the toy, and (3D) in its depth lane. */
  isToyInReach(toy, actor, rangeX, rangeY, depth) {
    if (!actor) return false;
    const dx = toy.x - actor.x;
    if (Math.abs(dx) >= rangeX || Math.abs(toy.y - actor.y) >= rangeY) return false;
    if (dx * (actor.facing || 1) < -TOY_FACING_SLACK) return false;
    if (this.is3D && Math.abs((actor.z || 0) - (toy.z || 0)) > depth) return false;
    return true;
  }

  isOnSlimePad(toy, e, halfW, halfH, halfDepth) {
    if (Math.abs(e.x - toy.x) >= halfW || Math.abs(e.y - toy.y) >= halfH) return false;
    return !this.is3D || Math.abs((e.z || 0) - (toy.z || 0)) < halfDepth;
  }

  onToyReady(toy) {
    toySfx.toyReady(toy.kind, toy.kind === 'app_sift_chime' ? getTideChimeRoot(this._toyStageTime) : 0);
  }

  onVideoPauseEnded(groundY = 0) {
    const src = this._videoPauseToy;
    this._videoPauseToy = null;
    toySfx.videoResume();
    if (src) src.flashTimer = TOY_FLASH_TIME;
    particles.addComicPopup(src ? src.x : 0, (src ? src.y : groundY) - 62, 'PLAY ▶', '#ef4444', '#ffffff');
  }

  updateSlideWipe(dt, list) {
    const prev = this._slideWipePrev;
    this.slideWipeX += SLIDE_WIPE_SPEED * dt;
    const edge = this.slideWipeX;
    const id = this.slideWipeId;
    let hits = 0;
    for (let i = 0; i < list.length; i++) {
      const z = list[i];
      if (!z || z.isDead || z._slideWipeId === id) continue;
      // Hit as the curtain edge sweeps past (a small margin catches enemies drifting left).
      if (z.x > prev - TOY_FACING_SLACK && z.x <= edge) {
        z._slideWipeId = id;
        const hp = z.hp;
        z.takeDamage?.(75, 1, 780, true);
        if (z.hp < hp) this.encore?.toyContact(id);
        hits++;
      }
    }
    if (hits > 0 && this._slideWipePunchCd <= 0) {
      audio.playPunch?.('light');
      this._slideWipePunchCd = SLIDE_WIPE_PUNCH_GAP;
    }
    this._slideWipePrev = edge;
    if (edge > 1050) {
      this.slideWipeX = null;
      this._slideWipePrev = -Infinity;
    }
  }

  bounceOnSlimePad(toy, actor) {
    actor.vy = -780;
    actor.isGrounded = false;
    actor.canDoubleJump = true;
    kickToySpring(toy, PAD_BOUNCE_KICK);
    playToyTriggerSfx('slime_pad', toy.pitch || 1);
    particles.addComicPopup(toy.x, toy.y - 44, 'BOING!', '#4ade80', '#052e16');
    particles.createHitSparks(toy.x, toy.y - 12, 8, '#86efac');
  }

  updateSlimePad(toy, dt, p1, p2, list) {
    if (toy.bounceCooldown > 0) toy.bounceCooldown = Math.max(0, toy.bounceCooldown - dt);
    if (toy.bounceCooldownP2 > 0) toy.bounceCooldownP2 = Math.max(0, toy.bounceCooldownP2 - dt);
    if (toy.zBoingCooldown > 0) toy.zBoingCooldown = Math.max(0, toy.zBoingCooldown - dt);

    const halfW = toy.width * 0.56;
    const halfDepth = (toy.depth || TOY_PAD_DEPTH_3D) * 0.5;
    if (p1 && toy.bounceCooldown <= 0 && (p1.vy || 0) >= -30 && this.isOnSlimePad(toy, p1, halfW, 28, halfDepth)) {
      this.bounceOnSlimePad(toy, p1);
      toy.bounceCooldown = 0.25;
    }
    if (p2 && !(toy.bounceCooldownP2 > 0) && (p2.vy || 0) >= -30 && this.isOnSlimePad(toy, p2, halfW, 28, halfDepth)) {
      this.bounceOnSlimePad(toy, p2);
      toy.bounceCooldownP2 = 0.25;
    }

    // Bounce zombies too (quieter boing, throttled per pad).
    const zHalfW = toy.width * 0.5;
    let zombieBounced = false;
    for (let i = 0; i < list.length; i++) {
      const z = list[i];
      if (!z || z.isDead || z.isBoss) continue;
      if ((z.vy || 0) >= 0 && this.isOnSlimePad(toy, z, zHalfW, 24, halfDepth)) {
        z.vy = -620;
        z.isGrounded = false;
        zombieBounced = true;
      }
    }
    if (zombieBounced) {
      kickToySpring(toy, PAD_BOUNCE_KICK * 0.6);
      if (!(toy.zBoingCooldown > 0)) {
        toySfx.slimeBoing(toy.pitch || 1, true);
        toy.zBoingCooldown = 0.2;
      }
    }
    // Stepped after this frame's kicks so the squash shows on the bounce frame.
    stepToySpring(toy, dt);
  }

  updateMinecart(toy, dt, p1, p2, p2Strike, list, camera, groundY) {
    if (toy.activeTimer > 0) toy.activeTimer = Math.max(0, toy.activeTimer - dt);
    // Keep rolling while kicked or still above the stop speed, so it coasts to a halt.
    if (toy.activeTimer > 0 || Math.abs(toy.vx || 0) > CART_STOP_SPEED) {
      const speed = Math.abs(toy.vx);
      const step = toy.vx * dt;
      toy.x += step;
      toy.wheelAngle = ((toy.wheelAngle || 0) + step / CART_WHEEL_RADIUS) % TWO_PI;
      toy.railDist = (toy.railDist || 0) + Math.abs(step);
      if (toy.railDist >= CART_CLACK_SPACING) {
        toy.railDist %= CART_CLACK_SPACING;
        toySfx.railClack(speed / CART_KICK_SPEED);
      }
      if (toy.x > 780) {
        toy.x = 780;
        toy.vx = -Math.abs(toy.vx) * 0.85;
        this.onMinecartWall(toy, camera);
      } else if (toy.x < -780) {
        toy.x = -780;
        toy.vx = Math.abs(toy.vx) * 0.85;
        this.onMinecartWall(toy, camera);
      }
      toy.vx *= Math.pow(0.985, dt * 60);
      if (toy.activeTimer <= 0 && Math.abs(toy.vx) <= CART_STOP_SPEED) toy.vx = 0;
      if (toy.vx !== 0) toy.dir = toy.vx > 0 ? 1 : -1;
      if (Math.abs(toy.vx) > 90) this.ramWithMinecart(toy, list, camera);
    }

    // Kick it with a landed swing or a roll; walking, awakened sprinting and hurt knockback do not count.
    const p1Strike = this.consumeToyStrike(toy, p1);
    if (Math.abs(toy.vx || 0) < 180) {
      if (p1 && (p1Strike || p1.isRolling) && this.isToyInReach(toy, p1, 66, 56, CART_KICK_DEPTH)) {
        this.triggerStageToy(toy, p1, list, camera, groundY);
      } else if (p2 && (p2Strike || (p2.rollTimer || 0) > 0) && this.isToyInReach(toy, p2, 66, 56, CART_KICK_DEPTH)) {
        this.triggerStageToy(toy, p2, list, camera, groundY);
      }
    }
  }

  onMinecartWall(toy, camera) {
    toy.kickId = this.nextToySerial(); // the returning cart may ram each enemy once more
    if (Math.abs(toy.vx) > 90) {
      toySfx.wallClunk();
      camera?.addShake?.(0.2);
    }
  }

  ramWithMinecart(toy, list, camera) {
    const kickId = toy.kickId;
    const dir = toy.vx > 0 ? 1 : -1;
    let hits = 0;
    for (let i = 0; i < list.length; i++) {
      const z = list[i];
      if (!z || z.isDead || z._cartKick === kickId) continue;
      if (Math.abs(z.x - toy.x) >= 52 || Math.abs(z.y - toy.y) >= 62) continue;
      if (this.is3D && Math.abs((z.z || 0) - (toy.z || 0)) >= (z.isBoss ? CART_HIT_DEPTH_BOSS : CART_HIT_DEPTH)) continue;
      z._cartKick = kickId;
      const hp = z.hp;
      z.takeDamage?.(120, dir, 680, true);
      if (z.hp < hp) this.encore?.toyContact(kickId);
      particles.createHitSparks(z.x, z.y - 30, 8, '#facc15');
      hits++;
    }
    if (hits > 0) {
      toySfx.minecartHit();
      camera?.addShake?.(0.25);
    }
  }

  updateStageToys(dt, player, zombies, camera, stageManager, groundY, onTrophyRematch = null) {
    const list = zombies || NO_TARGETS;
    this._toyStageTime = stageManager?.stageTime || 0;
    this._toyQuality2D = (stageManager?.qualityTier2D | 0);
    if (this._slideWipePunchCd > 0) this._slideWipePunchCd = Math.max(0, this._slideWipePunchCd - dt);

    // Video Pause: count down, then one play cue on the frame it runs out.
    if (this.videoPauseTimer > 0) {
      this.videoPauseTimer = Math.max(0, this.videoPauseTimer - dt);
      if (this.videoPauseTimer <= 0) this.onVideoPauseEnded(groundY);
    }
    if (this.slideWipeX !== null) this.updateSlideWipe(dt, list);

    // Interactive Trophy Room Boss Rematch Detection
    if (stageManager?.isTrophyRoom && player) {
      let nearestIndex = -1;
      let bestDist = 85;
      for (let i = 0; i < TROPHY_MONUMENT_BOSSES.length; i++) {
        const d = Math.abs(player.x - TROPHY_MONUMENT_BOSSES[i].x);
        if (d < bestDist) {
          bestDist = d;
          nearestIndex = i;
        }
      }
      const nearest = nearestIndex >= 0 ? TROPHY_MONUMENT_BOSSES[nearestIndex] : null;
      this.nearbyTrophyBoss = nearest;
      this.nearbyTrophyPrompt = nearest ? TROPHY_REMATCH_PROMPTS[nearestIndex] : null;
      if (nearest && player._trophyRematchTriggered && typeof onTrophyRematch === 'function') {
        player._trophyRematchTriggered = false;
        onTrophyRematch(nearest);
      }
    } else {
      this.nearbyTrophyBoss = null;
      this.nearbyTrophyPrompt = null;
    }

    // Co-op P2 has no activeMove and its strikes land on the press frame, so the
    // rising edge of its attack/weapon timer is its contact.
    const p2 = this.p2;
    const p2Live = Boolean(p2 && p2.active && p2.mode === 'coop' && !p2.isDead);
    const p2Busy = p2Live && ((p2.attackTimer || 0) > 0 || (p2.weaponTimer || 0) > 0);
    const p2Strike = p2Busy && !this._p2ToyStrikePrev;
    this._p2ToyStrikePrev = p2Busy;
    const coopP2 = p2Live ? p2 : null;
    const p1 = player && !player.isDead ? player : null;

    const toys = this.stageToys;
    for (let i = 0; i < toys.length; i++) {
      const toy = toys[i];
      const prevCooldown = toy.cooldown || 0;
      if (prevCooldown > 0) toy.cooldown = Math.max(0, prevCooldown - dt);
      if (tickToyFeel(toy, dt, prevCooldown)) this.onToyReady(toy);

      if (toy.kind === 'slime_pad') {
        this.updateSlimePad(toy, dt, p1, coopP2, list);
      } else if (toy.kind === 'minecart') {
        this.updateMinecart(toy, dt, p1, coopP2, p2Strike, list, camera, groundY);
      } else if (toy.kind.startsWith('app_')) {
        if (toy.pulseLive) this.advanceToyPulse(toy, dt, list);
        // Fire on a real swing reaching contact, facing the console, in range (and lane in 3D).
        const p1Strike = this.consumeToyStrike(toy, p1);
        if ((toy.cooldown || 0) <= 0) {
          if (p1Strike && this.isToyInReach(toy, p1, 92, 88, TOY_CONSOLE_DEPTH)) {
            this.triggerStageToy(toy, p1, list, camera, groundY);
          } else if (p2Strike && this.isToyInReach(toy, coopP2, 92, 88, TOY_CONSOLE_DEPTH)) {
            this.triggerStageToy(toy, coopP2, list, camera, groundY);
          }
        }
      }
    }
  }

  // 2D drawing. Balanced save/restore, no per-frame allocation, no shadowBlur.
  // Purely decorative pulses are skipped under reducedEffects or 2D quality tier 2;
  // state colours, the cooldown bar and the countdown always draw.
  drawStageToys2D(ctx, stageTime = 0, groundY = 0) {
    const lowFx = Boolean(particles.reducedEffects) || this._toyQuality2D >= 2;

    // Slide Wipe Curtain
    if (this.slideWipeX !== null) {
      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.fillRect(this.slideWipeX - 180, groundY - 560, 180, 560);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(this.slideWipeX, groundY - 560);
      ctx.lineTo(this.slideWipeX, groundY);
      ctx.stroke();
      ctx.restore();
    }

    // Trophy Room Rematch Prompt
    if (this.nearbyTrophyBoss) {
      const m = this.nearbyTrophyBoss;
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.fillRect(m.x - 108, groundY - 178, 216, 30);
      ctx.strokeRect(m.x - 108, groundY - 178, 216, 30);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(this.nearbyTrophyPrompt || getTrophyRematchPrompt(m), m.x, groundY - 159);
      ctx.restore();
    }

    const toys = this.stageToys;
    for (let i = 0; i < toys.length; i++) {
      const toy = toys[i];
      ctx.save();
      if (toy.kind === 'slime_pad') this.drawSlimePad2D(ctx, toy, stageTime, lowFx);
      else if (toy.kind === 'minecart') this.drawMinecart2D(ctx, toy);
      else if (toy.kind.startsWith('app_')) this.drawAppConsole2D(ctx, toy, stageTime, lowFx);
      ctx.restore();
    }
  }

  drawSlimePad2D(ctx, toy, stageTime, lowFx) {
    // Damped spring squash, anchored at the ground; a slow idle wobble when effects allow.
    const sq = toy.padSquash || 0;
    const wob = lowFx ? 0 : Math.sin(stageTime * 5) * 0.03;
    ctx.translate(toy.x, toy.y);
    ctx.scale(1 + 0.5 * sq + wob, Math.max(0.25, 1 - sq - wob));
    ctx.fillStyle = 'rgba(74, 222, 128, 0.82)';
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 3;
    ctx.fillRect(-toy.width / 2, -toy.height, toy.width, toy.height);
    ctx.strokeRect(-toy.width / 2, -toy.height, toy.width, toy.height);
    ctx.fillStyle = 'rgba(187, 247, 208, 0.7)';
    ctx.fillRect(-toy.width * 0.3, -toy.height + 5, toy.width * 0.6, 6);
  }

  drawMinecart2D(ctx, toy) {
    const dir = toy.dir < 0 ? -1 : 1;
    ctx.translate(toy.x, toy.y);
    // The tub faces its direction of travel.
    ctx.scale(dir, 1);
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.fillRect(-30, -34, 60, 26);
    ctx.strokeRect(-30, -34, 60, 26);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-24, -28, 48, 12);
    // Front bumper and lamp (lit while it is rolling fast or was just kicked).
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(28, -22, 6, 10);
    ctx.fillStyle = ((toy.flashTimer || 0) > 0 || Math.abs(toy.vx || 0) > 90) ? '#fde047' : '#a16207';
    ctx.fillRect(25, -33, 5, 6);
    ctx.scale(dir, 1); // undo the flip (dir is +-1) so the wheels spin the right way round
    // Wheels
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-18, -6, 7, 0, TWO_PI);
    ctx.moveTo(25, -6);
    ctx.arc(18, -6, 7, 0, TWO_PI);
    ctx.fill();
    // Two spokes per wheel, turned by the distance rolled.
    const a = toy.wheelAngle || 0;
    const c = Math.cos(a) * 5.5;
    const s = Math.sin(a) * 5.5;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-18 + c, -6 + s);
    ctx.lineTo(-18 - c, -6 - s);
    ctx.moveTo(-18 - s, -6 + c);
    ctx.lineTo(-18 + s, -6 - c);
    ctx.moveTo(18 + c, -6 + s);
    ctx.lineTo(18 - c, -6 - s);
    ctx.moveTo(18 - s, -6 + c);
    ctx.lineTo(18 + s, -6 - c);
    ctx.stroke();
  }

  drawAppConsole2D(ctx, toy, stageTime, lowFx) {
    const w = toy.width;
    const h = toy.height;
    const ready = (toy.cooldown || 0) <= 0;
    const accent = TOY_ACCENT_2D[toy.kind] || '#facc15';
    ctx.translate(toy.x, toy.y);
    // Press-in squash, anchored at the ground.
    const press = getToyPressScale(toy);
    if (press !== 1) ctx.scale(1 + (1 - press) * 0.45, press);

    // Expanding ready ring for the moment the cooldown runs out.
    const readyT = toy.readyTimer || 0;
    if (ready && readyT > 0 && !lowFx) {
      const f = readyT / TOY_READY_PULSE_TIME;
      const grow = 14 * (1 - f);
      ctx.globalAlpha = f;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2 - grow, -h - grow, w + grow * 2, h + grow * 2);
      ctx.globalAlpha = 1;
    }

    // The Pause console blinks in the last 0.6 s of the pause.
    const pauseT = this.videoPauseTimer;
    const blinkOn = toy.kind === 'app_pause_btn' && pauseT > 0 && pauseT <= VIDEO_PAUSE_WARN_TIME &&
      Math.floor(pauseT * 16) % 2 === 0;

    ctx.fillStyle = ready ? '#0f172a' : '#1e293b';
    ctx.fillRect(-w / 2, -h, w, h);
    const flash = toy.flashTimer || 0;
    if (flash > 0) {
      ctx.globalAlpha = 0.6 * Math.min(1, flash / TOY_FLASH_TIME);
      ctx.fillStyle = accent;
      ctx.fillRect(-w / 2, -h, w, h);
      ctx.globalAlpha = 1;
    }
    if (blinkOn) {
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-w / 2, -h, w, h);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = blinkOn ? '#ffffff' : (ready ? accent : '#475569');
    ctx.lineWidth = ready && !lowFx ? 3 + 1.5 * (0.5 + 0.5 * Math.sin(stageTime * 6)) : 3;
    ctx.strokeRect(-w / 2, -h, w, h);

    // Cooldown fill bar: refills toward ready.
    if (!ready) {
      const fill = 1 - getToyCooldownFraction(toy);
      ctx.fillStyle = '#334155';
      ctx.fillRect(-w / 2 + 4, -9, w - 8, 4);
      ctx.fillStyle = accent;
      ctx.fillRect(-w / 2 + 4, -9, (w - 8) * fill, 4);
    }

    ctx.fillStyle = ready ? '#ffffff' : '#94a3b8';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(ready ? toy.label : getCooldownLabel(toy.cooldown), 0, -h / 2 + 4);
  }

  // --------------------------------------------------------------------------
  // 6. PERFECT DODGE, RARE LOOT DROPS & ROGUELIKE PERKS
  // --------------------------------------------------------------------------
  checkPerfectDodge(player, zombies, projManager, stageManager, camera, startX = player?.x) {
    if (!player || player.isDead) {
      this.prevRollState = false;
      return false;
    }
    const startedRoll = player.isRolling && !this.prevRollState;
    this.prevRollState = Boolean(player.isRolling);
    if (!startedRoll) return false;

    // A roll moves on its first frame. Judge the threat where the player tapped.
    let nearDanger = false;
    for (const p of projManager?.projectiles || []) {
      if (p && p.isHostile && Math.hypot((p.x || 0) - startX, (p.y || 0) - (player.y - 30)) < 155) {
        nearDanger = true;
        break;
      }
    }
    if (!nearDanger) {
      for (const z of zombies || []) {
        if (!z || z.isDead) continue;
        // Only a real incoming attack counts: rolling past an idle zombie is not a perfect dodge.
        if (this.is3D && isOutOfDepthLane(z, player)) continue;
        if (Math.hypot(z.x - startX, z.y - player.y) < 155 && isAttackThreat(z)) {
          nearDanger = true;
          break;
        }
      }
    }
    if (!nearDanger) {
      for (const l of stageManager?.laserHazards || []) {
        if (l && l.timer < l.activeDuration && Math.abs(startX - (l.x + l.width * 0.5)) < l.width * 0.5 + 80) {
          nearDanger = true;
          break;
        }
      }
    }

    if (!nearDanger) return false;

    this.perfectDodgeCount++;
    if (this.encore) this.encore.lastDodge = this.stageElapsed;
    player.perfectCounterReady = true;
    onPerfectDodge(player, zombies);
    player.addSuper?.(18);
    audio.playFlashStep?.();
    camera?.addHitstop?.(0.05);
    camera?.addZoomPunch?.(0.055);
    particles.addShockwave(player.x, player.y - 28, 120, '#00f5ff', 8);
    particles.addComicPopup(player.x, player.y - 72, 'FRAME PERFECT!', '#00f5ff', '#0f172a');
    return true;
  }

  spawnLootDrop(x, y, forceKind = null) {
    if (this.lootDrops.length >= 6) this.lootDrops.shift();
    const kinds = ['golden_apple', 'firework_rocket', 'lucky_dice', 'glitch_bomb'];
    const kind = forceKind || kinds[Math.floor(Math.random() * kinds.length)];
    this.lootDrops.push({
      kind,
      x: clamp(x, -900, 900),
      y: y - 24,
      vy: -160,
      life: 14.0,
      bobPhase: Math.random() * Math.PI * 2
    });
  }

  handleEnemyDefeated(z, groundY = 0) {
    if (!z || this.prevDeadEnemies.has(z)) return false;
    this.prevDeadEnemies.add(z);
    if (this.activePerks.has('golden_magnet') && Number.isFinite(z.inkReward)) {
      combat.ink += Math.round(z.inkReward * 0.5);
    }
    if (z.isBoss) {
      this.unlockWeaponsForBoss(z.type, z);
      this.spawnLootDrop(z.x - 36, groundY, 'golden_apple');
      this.spawnLootDrop(z.x + 36, groundY, 'lucky_dice');
    } else {
      const dropChance = (this.activePerks.has('golden_magnet') || this.endlessMutator?.id === 'ink_jackpot') ? 0.36 : 0.18;
      if (Math.random() < dropChance) {
        this.spawnLootDrop(z.x, groundY);
      }
    }
    return true;
  }

  installKillHook(getGroundY = () => 0) {
    combat._activeMegaController = this;
    combat._activeMegaGroundY = getGroundY;
    if (combat._megaKillHookInstalled) return;
    combat._megaKillHookInstalled = true;
    const origRegisterKill = combat.registerKill.bind(combat);
    combat.registerKill = (enemy) => {
      const res = origRegisterKill(enemy);
      const ctrl = combat._activeMegaController;
      if (ctrl && enemy) {
        const gY = typeof combat._activeMegaGroundY === 'function' ? combat._activeMegaGroundY() : 0;
        ctrl.handleEnemyDefeated(enemy, gY);
      }
      return res;
    };
  }

  updateLootDrops(dt, player, zombies, allies, groundY, camera) {
    // Check newly defeated enemies to trigger loot drops + Boss Weapon Unlocks
    const list = zombies || NO_TARGETS;
    for (let i = 0; i < list.length; i++) {
      const z = list[i];
      if (z && z.isDead) {
        this.handleEnemyDefeated(z, groundY);
      }
    }

    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const d = this.lootDrops[i];
      d.life -= dt;
      d.bobPhase += dt * 4.5;
      if (d.y < groundY - 20) {
        d.vy += 650 * dt;
        d.y = Math.min(groundY - 20, d.y + d.vy * dt);
      }
      if (d.life <= 0) {
        this.lootDrops.splice(i, 1);
        continue;
      }

      if (player && !player.isDead && Math.hypot(player.x - d.x, (player.y - 30) - d.y) < 58) {
        this.collectLootDrop(d, player, zombies, allies, camera, groundY);
        this.lootDrops.splice(i, 1);
      }
    }
  }

  collectLootDrop(drop, player, zombies, allies, camera, groundY) {
    audio.playUpgradeBuy?.();
    if (drop.kind === 'golden_apple') {
      player.heal?.(40);
      this.goldenShieldTimer = 3.5;
      particles.addTextBanner(player.x, player.y - 84, '🍎 GOLDEN APPLE! +40 HP + SHIELD', '#facc15');
    } else if (drop.kind === 'firework_rocket') {
      this.fireworkBoostTimer = 3.5;
      player.vx = (player.facing || 1) * 650;
      particles.addShockwave(player.x, player.y - 28, 220, '#f43f5e', 11);
      particles.addTextBanner(player.x, player.y - 84, '🎆 FIREWORK BOOST! 🎆', '#fb7185');
      for (const z of zombies || []) {
        if (z && !z.isDead && Math.abs(z.x - player.x) <= 230) {
          z.takeDamage?.(120, player.facing || 1, 680, true);
        }
      }
    } else if (drop.kind === 'lucky_dice') {
      const roll = Math.floor(Math.random() * 3);
      if (roll === 0) {
        combat.ink += 120;
        particles.addTextBanner(player.x, player.y - 84, '🎲 LUCKY DICE: +120 INK!', '#facc15');
      } else if (roll === 1) {
        player.superMeter = player.maxSuper;
        particles.addTextBanner(player.x, player.y - 84, '🎲 LUCKY DICE: FULL AWAKENING!', '#38bdf8');
      } else {
        const allyPick = ['red', 'purple', 'chosen'][Math.floor(Math.random() * 3)];
        if (allies?.cooldowns) allies.cooldowns[allyPick] = 0;
        allies?.summonAlly?.(allyPick, player.x, groundY, player.facing, zombies);
        particles.addTextBanner(player.x, player.y - 84, `🎲 LUCKY DICE: FREE ${allyPick.toUpperCase()}!`, '#c084fc');
      }
    } else if (drop.kind === 'glitch_bomb') {
      camera?.addShake?.(0.45);
      particles.addShockwave(drop.x, groundY - 24, 290, '#38bdf8', 12);
      particles.addTextBanner(drop.x, groundY - 88, '⚡ GLITCH BOMB DETONATED! ⚡', '#38bdf8');
      for (const z of zombies || []) {
        if (z && !z.isDead && Math.abs(z.x - drop.x) <= 300) {
          z.takeDamage?.(95, z.x >= drop.x ? 1 : -1, 520, true);
          z.applyStun?.(2.5);
        }
      }
    }
  }

  drawLootDrops2D(ctx) {
    const drops = this.lootDrops;
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      const meta = LOOT_ICONS_2D[d.kind] || LOOT_ICONS_2D.golden_apple;
      const bob = Math.sin(d.bobPhase) * 5;
      ctx.save();
      ctx.translate(d.x, d.y + bob);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(meta.icon, 0, 1);
      ctx.restore();
    }
  }

  rollPerkChoices(count = 3) {
    this.perkOfferings = offerPerks(ROGUELIKE_PERKS, this.activePerks, count);
    return this.perkOfferings;
  }

  applyPerk(perkId, player, allies) {
    const perk = ROGUELIKE_PERKS.find((p) => p.id === perkId);
    if (!perk) return false;
    this.activePerks.add(perkId);
    if (perkId === 'double_ally' && allies?.maxCooldowns) {
      for (const k of Object.keys(allies.maxCooldowns)) {
        allies.maxCooldowns[k] = Math.max(4, allies.maxCooldowns[k] * 0.65);
      }
    } else if (perkId === 'mega_awakening' && player) {
      player.superGainRate = (player.superGainRate || 1) + 0.35;
      player.awakenedDuration = (player.awakenedDuration || 8) + 3.5;
    } else if (perkId === 'slime_boots' && player) {
      player.jumpForce = (player.jumpForce || 580) + 110;
    }
    audio.playUpgradeBuy?.();
    if (player) {
      particles.addTextBanner(player.x, player.y - 96, `✨ PERK: ${perk.icon} ${perk.name.toUpperCase()}!`, '#facc15');
    }
    return true;
  }

  // --------------------------------------------------------------------------
  // 7. LOCAL 2-PLAYER CO-OP & 1V1 STICKMAN VERSUS
  // --------------------------------------------------------------------------
  startP2Mode(mode = 'coop', player1 = null, groundY = 0) {
    const ch = getCharacterDef(this.p2Character);
    this.p2 = this.createP2State();
    this.p2.active = true;
    this.p2.mode = mode;
    this.p2.x = mode === 'versus' ? 320 : clamp((player1?.x || -780) + 80, -900, 900);
    this.p2.y = groundY;
    this.p2.facing = mode === 'versus' ? -1 : 1;
    this.p2Renderer = new StickFigureRenderer(ch.color, 5.4, 1.0, ch.isHollowHead);
    if (mode === 'versus') {
      this.mode = 'versus';
      this.versusP1Wins = 0;
      this.versusP2Wins = 0;
      this.versusRound = 1;
      this.versusWinner = null;
      this.versusRoundResetTimer = 0;
      if (player1) {
        player1.x = -320;
        player1.y = groundY;
        player1.facing = 1;
        player1.hp = player1.maxHp;
        player1.isDead = false;
      }
    }
    return this.p2;
  }

  stopP2Mode() {
    this.p2.active = false;
    if (this.mode === 'versus') this.mode = 'campaign';
  }

  // Ends every per-run mode so nothing leaks into the next run: Boss Rush and
  // Endless progress, perks and the perk picker, the Endless mutator (which
  // otherwise doubles campaign loot), and P2 unless the caller keeps co-op.
  // Persistent unlocks, character picks and best times are left untouched.
  resetRunState({ keepP2 = false } = {}) {
    this.mode = 'campaign';
    this.bossRushActive = false;
    this.bossRushComplete = false;
    this.bossRushIndex = 0;
    this.bossRushTimer = 0;
    this.endlessWave = 0;
    this.endlessMutator = ENDLESS_MUTATORS[0];
    this.endlessTntTimer = 4.0;
    this.activePerks.clear();
    this.perkOfferings = [];
    this.perkPickerOpen = false;
    this.pendingPerkBossRound = -1;
    if (!keepP2) this.stopP2Mode();
    else if (this.p2.mode === 'versus') this.stopP2Mode();
  }

  handleP2KeyDown(code) {
    if (!this.p2Keys[code]) this.p2KeysPressed[code] = true;
    this.p2Keys[code] = true;
  }

  handleP2KeyUp(code) {
    this.p2Keys[code] = false;
  }

  endP2Frame() {
    const pressed = this.p2KeysPressed;
    for (const k in pressed) pressed[k] = false;
  }

  // Decouple Arrow keys from P1 when P2 is active so 2 players share 1 keyboard seamlessly!
  isolateP1InputsForCoop(input) {
    if (!this.p2.active || !input?.keys) return;
    input.actions.left = Boolean(input.keys.KeyA || input.touch?.left);
    input.actions.right = Boolean(input.keys.KeyD || input.touch?.right);
    input.actions.up = Boolean(input.touch?.up);
    input.actions.down = Boolean(input.keys.KeyS || input.touch?.down);
    input.actions.jump = Boolean(input.keys.Space || input.touch?.jump);
    input.actions.jumpPressed = Boolean(input.keysPressed?.Space || input.touch?.jumpPressed);
  }

  updateP2(dt, player1, zombies, groundY, platforms = [], camera = null) {
    const p2 = this.p2;
    if (!p2.active) return;

    p2.animTimer += dt;
    if (p2.iFrames > 0) p2.iFrames = Math.max(0, p2.iFrames - dt);
    if (p2.hurtTimer > 0) {
      p2.hurtTimer = Math.max(0, p2.hurtTimer - dt);
      if (p2.hurtTimer <= 0) p2.isHurt = false;
    }
    if (p2.rollCooldown > 0) p2.rollCooldown = Math.max(0, p2.rollCooldown - dt);
    if (p2.attackTimer > 0) p2.attackTimer = Math.max(0, p2.attackTimer - dt);
    if (p2.weaponTimer > 0) p2.weaponTimer = Math.max(0, p2.weaponTimer - dt);

    // Versus Round Reset Handling
    if (p2.mode === 'versus' && this.versusRoundResetTimer > 0) {
      this.versusRoundResetTimer -= dt;
      if (this.versusRoundResetTimer <= 0 && !this.versusWinner) {
        this.versusRound++;
        p2.x = 320; p2.y = groundY; p2.vx = 0; p2.vy = 0; p2.hp = p2.maxHp; p2.isDead = false; p2.facing = -1;
        if (player1) {
          player1.x = -320; player1.y = groundY; player1.vx = 0; player1.vy = 0;
          player1.hp = player1.maxHp; player1.isDead = false; player1.facing = 1;
        }
        particles.addTextBanner(0, groundY - 110, `⚔️ ROUND ${this.versusRound} — FIGHT! ⚔️`, '#facc15');
      }
      return;
    }

    // Co-op auto-revive if P2 is downed
    if (p2.isDead) {
      if (p2.mode === 'coop') {
        p2.respawnTimer -= dt;
        if (p2.respawnTimer <= 0) {
          p2.isDead = false;
          p2.hp = p2.maxHp;
          p2.x = clamp((player1?.x || 0) + 60, -880, 880);
          p2.y = groundY - 120;
          p2.iFrames = 1.5;
          particles.addTextBanner(p2.x, groundY - 90, '✨ PLAYER 2 REVIVED! ✨', '#c084fc');
        }
      }
      return;
    }

    const ch = getCharacterDef(p2.characterId);
    const left = Boolean(this.p2Keys.ArrowLeft);
    const right = Boolean(this.p2Keys.ArrowRight);
    const jumpPressed = Boolean(this.p2KeysPressed.ArrowUp || this.p2KeysPressed.Numpad0);
    const jumpHeld = Boolean(this.p2Keys.ArrowUp || this.p2Keys.Numpad0);
    const atkPressed = Boolean(this.p2KeysPressed.Numpad1 || this.p2KeysPressed.Slash);
    const wpnPressed = Boolean(this.p2KeysPressed.Numpad2 || this.p2KeysPressed.Period);
    const rollPressed = Boolean(this.p2KeysPressed.Numpad3 || this.p2KeysPressed.Comma);

    if (rollPressed && p2.rollCooldown <= 0) {
      p2.rollTimer = 0.28;
      p2.rollCooldown = 0.7;
      p2.iFrames = 0.32;
      audio.playDodge?.();
    }

    if (p2.rollTimer > 0) {
      p2.rollTimer = Math.max(0, p2.rollTimer - dt);
      p2.vx = p2.facing * 500;
      p2.pose = 'roll';
    } else {
      const moveDir = (right ? 1 : 0) - (left ? 1 : 0);
      const maxSpd = 360 + (ch.speedBonus || 0);
      if (moveDir !== 0) {
        p2.facing = moveDir;
        p2.vx = clamp(p2.vx + moveDir * 2200 * dt, -maxSpd, maxSpd);
      } else {
        p2.vx *= Math.pow(0.75, dt * 60);
        if (Math.abs(p2.vx) < 8) p2.vx = 0;
      }

      if (jumpPressed) {
        if (p2.isGrounded) {
          p2.vy = -590;
          p2.isGrounded = false;
          p2.canDoubleJump = true;
          audio.playJump?.();
        } else if (p2.canDoubleJump) {
          p2.vy = -540;
          p2.canDoubleJump = false;
          audio.playJump?.();
        }
      }

      // P2 Combat Attacks
      if ((atkPressed || wpnPressed) && p2.attackTimer <= 0 && p2.weaponTimer <= 0) {
        const isHeavy = wpnPressed;
        if (isHeavy) {
          p2.weaponTimer = 0.34;
          p2.pose = 'weapon_slash';
          audio.playSlash?.();
        } else {
          p2.attackTimer = 0.22;
          p2.pose = 'attack_cross';
          audio.playPunch?.('heavy');
        }
        const dmg = (isHeavy ? 42 : 26) * (ch.damageMult || 1);
        const reach = isHeavy ? 145 : 105;

        if (p2.mode === 'versus' && player1 && !player1.isDead) {
          if (Math.abs(player1.x - (p2.x + p2.facing * 45)) <= reach && Math.abs(player1.y - p2.y) <= 78) {
            player1._pendingDamageCause = 'Player 2 won the 1v1 Stickman Duel!';
            // A duel is even: the difficulty softens zombies, never a friend.
            player1.takeDamage(dmg / difficulty().damage, p2.facing, isHeavy ? 520 : 340);
            particles.createHitSparks(player1.x, player1.y - 32, 10, ch.color);
            camera?.addShake?.(0.24);
          }
        } else {
          for (const z of zombies || []) {
            if (!z || z.isDead) continue;
            if (Math.abs(z.x - (p2.x + p2.facing * 48)) <= reach && Math.abs(z.y - p2.y) <= 84) {
              z.takeDamage?.(dmg, p2.facing, isHeavy ? 580 : 380, isHeavy);
              combat.registerHit?.(dmg, isHeavy);
              particles.createHitSparks(z.x, z.y - 32, 8, ch.color);
            }
          }
        }
      }
    }

    // P2 Paper Wings Glide if Purple!
    if (ch.hasPaperWings && !p2.isGrounded && jumpHeld && p2.vy > 35) {
      p2.isPaperGliding = true;
      p2.vy = Math.min(p2.vy, 110);
      p2.wingSpread = Math.min(1.0, p2.wingSpread + dt * 7);
      p2.pose = 'paper_glide';
    } else {
      p2.isPaperGliding = false;
      p2.wingSpread = Math.max(0.18, p2.wingSpread - dt * 6);
    }

    // P2 Physics
    p2.vy += 1250 * dt;
    p2.x = clamp(p2.x + p2.vx * dt, -ARENA_BOUND, ARENA_BOUND);
    p2.y += p2.vy * dt;
    if (p2.y >= groundY) {
      p2.y = groundY;
      p2.vy = 0;
      p2.isGrounded = true;
      p2.canDoubleJump = true;
    } else {
      p2.isGrounded = false;
    }

    // Simple platform landing for P2
    if (p2.vy >= 0 && platforms) {
      for (let pi = 0; pi < platforms.length; pi++) {
        const plat = platforms[pi];
        const hw = (plat.width || 60) * 0.5;
        const pTop = plat.y - (plat.height || 20);
        if (p2.x >= plat.x - hw && p2.x <= plat.x + hw && p2.y >= pTop && p2.y <= pTop + 20) {
          p2.y = pTop;
          p2.vy = 0;
          p2.isGrounded = true;
          p2.canDoubleJump = true;
        }
      }
    }

    if (p2.rollTimer <= 0 && p2.attackTimer <= 0 && p2.weaponTimer <= 0 && !p2.isPaperGliding) {
      if (!p2.isGrounded) p2.pose = p2.vy < 0 ? 'jump_rise' : 'jump_fall';
      else p2.pose = Math.abs(p2.vx) > 25 ? 'run' : 'idle';
    }

    // In 1v1 Versus, check P1 attacks hitting P2!
    if (p2.mode === 'versus' && player1 && !player1.isDead && p2.iFrames <= 0) {
      if ((player1.attackTimer > 0 || player1.weaponTimer > 0) &&
          Math.abs(p2.x - (player1.x + player1.facing * 52)) < 115 &&
          Math.abs(p2.y - player1.y) < 82) {
        const p1Dmg = (player1.weaponTimer > 0 ? 34 : 20) * (player1.damageMultiplier || 1);
        this.damageP2(p1Dmg, player1.facing, 440);
        camera?.addShake?.(0.24);
      }
    }

    // In 1v1 Versus, check Round KO!
    if (p2.mode === 'versus' && !this.versusWinner) {
      if (p2.hp <= 0 || (player1 && player1.hp <= 0)) {
        if (p2.hp <= 0) {
          p2.isDead = true;
          this.versusP1Wins++;
          particles.addTextBanner(0, groundY - 120, `🏆 P1 WINS ROUND ${this.versusRound}! (${this.versusP1Wins}-${this.versusP2Wins})`, '#ff9800');
        } else {
          this.versusP2Wins++;
          particles.addTextBanner(0, groundY - 120, `🏆 P2 WINS ROUND ${this.versusRound}! (${this.versusP1Wins}-${this.versusP2Wins})`, '#c084fc');
        }
        if (this.versusP1Wins >= 2 || this.versusP2Wins >= 2) {
          this.versusWinner = this.versusP1Wins >= 2 ? 'P1' : 'P2';
          particles.addTextBanner(0, groundY - 165, `👑 ${this.versusWinner} WINS THE DUEL! 👑`, '#facc15');
        } else {
          this.versusRoundResetTimer = 2.0;
        }
      }
    }
  }

  damageP2(amount, kbDir = 1, kbPower = 300) {
    const p2 = this.p2;
    if (!p2.active || p2.isDead || p2.iFrames > 0) return false;
    p2.hp = Math.max(0, p2.hp - Math.round(amount));
    p2.isHurt = true;
    p2.hurtTimer = 0.22;
    p2.iFrames = 0.55;
    p2.vx = Math.sign(kbDir || 1) * kbPower;
    p2.vy = -180;
    audio.playPlayerHurt?.();
    particles.addDamageText(p2.x, p2.y - 48, Math.round(amount), false, '#c084fc');
    particles.createHitSparks(p2.x, p2.y - 32, 8, '#c084fc');
    if (p2.hp <= 0) {
      p2.isDead = true;
      p2.respawnTimer = 5.0;
    }
    return true;
  }

  drawP22D(ctx) {
    const p2 = this.p2;
    if (!p2.active || p2.isDead) return;
    const ch = getCharacterDef(p2.characterId);
    if (ch.hasPaperWings) {
      ctx.save();
      ctx.translate(p2.x, p2.y);
      ctx.scale(p2.facing >= 0 ? 1 : -1, 1);
      drawPurplePaperWings2D(ctx, { pose: p2.pose, wingSpread: p2.wingSpread, timer: p2.animTimer }, true);
      ctx.restore();
    }
    this.p2Renderer.draw(ctx, {
      x: p2.x,
      y: p2.y,
      facing: p2.facing,
      pose: p2.pose,
      animTimer: p2.animTimer,
      isGrounded: p2.isGrounded,
      isHurt: p2.isHurt,
      weaponType: p2.weaponTimer > 0 ? p2.weaponType : null
    });
    // Overhead P2 tag + mini HP bar
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(p2.x - 24, p2.y - 104, 48, 8);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(p2.x - 23, p2.y - 103, 46 * Math.max(0, p2.hp / p2.maxHp), 6);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('P2', p2.x, p2.y - 109);
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // BOSS RUSH & ENDLESS MODE LIFECYCLE HELPERS
  // --------------------------------------------------------------------------
  beginBossRush(jumpToStageFn, waves, player, groundY, camera) {
    this.mode = 'boss_rush';
    this.bossRushIndex = 0;
    this.bossRushTimer = 0;
    this.bossRushActive = true;
    this.bossRushComplete = false;
    this.activePerks.clear();
    this.loadBossRushRound(0, jumpToStageFn, waves, player, groundY, camera);
  }

  loadBossRushRound(index, jumpToStageFn, waves, playerOrGetter, groundY, camera) {
    const entry = BOSS_RUSH_ROSTER[index];
    if (!entry) return false;
    this.bossRushIndex = index;
    jumpToStageFn(entry.stage, { freshStart: index === 0, creative: false, suppressModeReset: true });
    const player = typeof playerOrGetter === 'function' ? playerOrGetter() : playerOrGetter;
    waves.spawnQueue.length = 0;
    waves.zombies.length = 0;
    waves.bossZombie = null;
    waves.isWaveActive = true;
    waves.isWaveClearing = false;
    if (entry.bossType === 'mercenary_squad') {
      for (const m of ['mercenary_agent', 'mercenary_ballista', 'mercenary_primal', 'mercenary_hazard']) {
        waves.spawnZombie(m, player, groundY, camera);
      }
    } else {
      waves.spawnZombie(entry.bossType, player, groundY, camera);
    }
    particles.addTextBanner(
      player?.x || 0,
      groundY - 125,
      `🔥 BOSS RUSH ${index + 1}/${BOSS_RUSH_ROSTER.length}: ${entry.label} 🔥`,
      '#f97316'
    );
    return true;
  }

  beginEndlessHorde(jumpToStageFn, waves, playerOrGetter, groundY, camera) {
    this.mode = 'endless';
    this.endlessWave = 1;
    this.endlessMutator = ENDLESS_MUTATORS[0];
    this.endlessTntTimer = 4.0;
    this.activePerks.clear();
    jumpToStageFn(ENDLESS_ARENA_ROTATION[0], { freshStart: true, creative: false, suppressModeReset: true });
    const player = typeof playerOrGetter === 'function' ? playerOrGetter() : playerOrGetter;
    this.populateEndlessWave(1, waves, player, groundY, camera);
  }

  populateEndlessWave(waveNum, waves, player, groundY, camera) {
    this.endlessWave = waveNum;
    const mutIdx = waveNum <= 1 ? 0 : ((Math.floor((waveNum - 1) / 2) % (ENDLESS_MUTATORS.length - 1)) + 1);
    this.endlessMutator = ENDLESS_MUTATORS[mutIdx];
    waves.spawnQueue.length = 0;
    waves.isWaveActive = true;
    waves.isWaveClearing = false;
    waves.spawnTimer = 0.15;

    const total = Math.min(26, 6 + waveNum * 2);
    const pool = this.endlessMutator.id === 'heavy_squad'
      ? ['brute', 'shieldbearer', 'warden', 'boom_bug']
      : ['walker', 'runner', 'spitter', 'crawler', 'brute', 'boom_bug', 'stalker'];
    for (let i = 0; i < total; i++) {
      waves.spawnQueue.push({
        type: pool[(i + waveNum) % pool.length],
        delay: i % 3 === 0 ? 0.75 : 0.28
      });
    }
    if (waveNum % 5 === 0) {
      const miniBosses = ['titan_boss', 'dark_lord', 'king_orange', 'nobody_boss', 'victim_boss'];
      waves.spawnQueue.push({
        type: miniBosses[(Math.floor(waveNum / 5) - 1) % miniBosses.length],
        delay: 1.0
      });
    }
    if (save.data?.best && waveNum > (save.data.best.endlessWave || 0)) {
      save.data.best.endlessWave = waveNum;
      save.data.unlocks.endless = true;
      save.flush?.();
    }
    particles.addTextBanner(
      player?.x || 0,
      groundY - 115,
      `♾️ ENDLESS WAVE ${waveNum} — ${this.endlessMutator.icon} ${this.endlessMutator.name}`,
      '#38bdf8'
    );
  }

  // A quiet jump arc when the fight has moved below an idle player. Never
  // point straight down at the lava, or steer someone already on the move.
  updateLedgeHint(dt, player, enemies, groundY) {
    this.ledgeTarget = null;
    if (!player?.isGrounded || player.isDead || player.isHurt || player.activeMove ||
        player.isRolling || player.y > groundY - 100 || Math.hypot(player.vx, player.vz || 0) > 20) {
      this.ledgeWait = 0;
      return;
    }
    let nearest = null, distance = Infinity;
    for (const z of enemies) {
      if (!z || z.isDead || z.hp <= 0) continue;
      if (z.y < player.y + 90) {
        this.ledgeWait = 0;
        return;
      }
      const dx = Math.abs(z.x - player.x);
      if (dx < distance) { nearest = z; distance = dx; }
    }
    this.ledgeWait = nearest && distance > 90 ? (this.ledgeWait || 0) + dt : 0;
    if (this.ledgeWait >= 1.4) this.ledgeTarget = nearest;
  }

  drawLedgeHint(ctx, camera, player) {
    const foe = this.ledgeTarget;
    if (!foe || foe.isDead || !player?.isGrounded || player.laneMiss) return;
    // Both projection adapters reuse the same temporary point.
    const { x, y, visible } = camera.worldToScreen(player.x, player.y, player.z || 0);
    const target = camera.worldToScreen(foe.x, foe.y, foe.z || 0);
    if (visible === false || Math.abs(target.x - x) < 45) return;
    ctx.save();
    ctx.translate(x, y - 9);
    ctx.scale(Math.sign(target.x - x), 1);
    ctx.beginPath();
    ctx.moveTo(13, -7);
    ctx.quadraticCurveTo(31, -41, 55, 1);
    ctx.lineTo(45, -2);
    ctx.moveTo(55, 1);
    ctx.lineTo(56, -10);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#21132b'; ctx.lineWidth = 6; ctx.stroke();
    ctx.strokeStyle = '#ffea87'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }

  updateGameModes(dt, stageManager, waves, player, groundY, camera, callbacks = {}) {
    this.stageElapsed += dt;
    if (callbacks.allies) {
      this.squad.update(dt, callbacks.allies, player, {
        stage: stageManager?.currentStage || 1,
        cleared: save.data?.highestStageCleared || 0,
        mode: this.mode,
        creative: Boolean(callbacks.creative),
        trophyRoom: Boolean(stageManager?.isTrophyRoom),
        groundY
      });
    }
    if (this.encore?.stage === 7) this.updateLedgeHint(dt, player, waves?.zombies || [], groundY);
    else if (this.ledgeWait) { this.ledgeWait = 0; this.ledgeTarget = null; }
    stageManager?.route?.track(combat.stageMaxCombo);

    // Stage Clear Rank Card in Campaign Mode
    if (this.mode === 'campaign' && stageManager?.exitDoor?.isOpen && !stageManager.isTrophyRoom &&
        this.stageRankAwardedFor !== stageManager.currentStage) {
      this.stageRankAwardedFor = stageManager.currentStage;
      const rankInfo = computeStageRank(
        this.stageElapsed,
        player?.stageDamageTaken || 0,
        combat.stageMaxCombo || 0
      );
      this.lastStageRank = rankInfo;
      if (stageManager.route) {
        stageManager.route.finish(stageManager.currentStage, rankInfo.rank, combat.stageMaxCombo);
      } else {
        save.recordStageRank(stageManager.currentStage, rankInfo.rank);
        particles.addTextBanner(player?.x || 0, groundY - 125,
          `STAGE ${stageManager.currentStage} CLEAR — RANK ${rankInfo.rank}!`, rankInfo.color);
      }
      callbacks.onStageRank?.(stageManager.currentStage, rankInfo);
      // Offer 1-of-3 Roguelike Perk after clearing a Boss Stage!
      const bossStages = new Set([5, 10, 11, 15, 16, 17, 19, 21, 22, 26, 33]);
      if (bossStages.has(stageManager.currentStage) && this.pendingPerkBossRound !== stageManager.currentStage) {
        this.pendingPerkBossRound = stageManager.currentStage;
        callbacks.onOfferPerks?.(this.rollPerkChoices(3));
      }
    }

    // Boss Rush progression (the next round waits for a running combo cam shot,
    // otherwise loading it would cut the boss-kill shot the frame it starts)
    const comboShotRunning = getComboCam()?.isActive === true;
    if (this.mode === 'boss_rush' && this.bossRushActive && !this.bossRushComplete) {
      this.bossRushTimer += dt;
      if (!comboShotRunning && waves.spawnQueue.length === 0 && allEnemiesDown(waves.zombies)) {
        if (this.bossRushIndex + 1 < BOSS_RUSH_ROSTER.length) {
          player?.heal?.(Math.round((player.maxHp || 100) * 0.5));
          combat.ink += 120;
          this.loadBossRushRound(this.bossRushIndex + 1, callbacks.jumpToStage, waves, player, groundY, camera);
        } else {
          this.bossRushComplete = true;
          this.bossRushActive = false;
          if (save.data) {
            save.data.unlocks.bossRush = true;
            const prevBest = save.data.best.bossRushTime || Infinity;
            if (this.bossRushTimer < prevBest) save.data.best.bossRushTime = Number(this.bossRushTimer.toFixed(2));
            save.flush?.();
          }
          particles.addTextBanner(
            player?.x || 0,
            groundY - 140,
            `🏆 BOSS RUSH CLEARED IN ${this.bossRushTimer.toFixed(1)}s! 🏆`,
            '#facc15'
          );
          callbacks.onBossRushComplete?.(this.bossRushTimer);
        }
      }
    }

    // Endless Horde progression & mutators
    if (this.mode === 'endless') {
      if (this.endlessMutator?.id === 'low_gravity' && player && !player.isGrounded && player.vy > 0) {
        player.vy -= 480 * dt;
      } else if (this.endlessMutator?.id === 'turbo_horde') {
        const horde = waves.zombies || NO_TARGETS;
        for (let i = 0; i < horde.length; i++) {
          const z = horde[i];
          if (z && !z.isDead) z.x = clamp(z.x + (z.vx || 0) * dt * 0.35, -ARENA_BOUND, ARENA_BOUND);
        }
      } else if (this.endlessMutator?.id === 'tnt_rain') {
        this.endlessTntTimer -= dt;
        if (this.endlessTntTimer <= 0) {
          this.endlessTntTimer = 4.2;
          callbacks.onSpawnRainTNT?.(clamp((player?.x || 0) + (Math.random() - 0.5) * 420, -820, 820));
        }
      }

      if (!comboShotRunning && waves.spawnQueue.length === 0 && allEnemiesDown(waves.zombies)) {
        const nextWave = this.endlessWave + 1;
        player?.heal?.(25);
        if (nextWave % 3 === 1 && callbacks.jumpToStage) {
          const nextStage = ENDLESS_ARENA_ROTATION[Math.floor((nextWave - 1) / 3) % ENDLESS_ARENA_ROTATION.length];
          callbacks.jumpToStage(nextStage, { freshStart: false, creative: false, suppressModeReset: true });
        }
        this.populateEndlessWave(nextWave, waves, player, groundY, camera);
        if (nextWave % 3 === 0) {
          callbacks.onOfferPerks?.(this.rollPerkChoices(3));
        }
      }
    }
  }
}

function allEnemiesDown(list) {
  if (!list) return true;
  for (let i = 0; i < list.length; i++) {
    const z = list[i];
    if (z && !z.isDead) return false;
  }
  return true;
}

function findActiveAlly(active, type) {
  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    if (a && a.type === type && !a.isDead && !a.retreating) return a;
  }
  return undefined;
}

// ============================================================================
// SHARED UI MOUNTING (Character Select, Mode Buttons, Perk Picker & HUD Chip)
// ============================================================================
export function mountMegaFeaturesUI(controller, hooks = {}) {
  if (typeof document === 'undefined') return null;

  // 1. Main Menu Mode Buttons (Boss Rush, Endless Horde, 2P Co-op, 1v1 Versus)
  const titleActions = document.querySelector('#title-screen .title-actions');
  if (titleActions && !document.getElementById('btn-boss-rush')) {
    titleActions.insertAdjacentHTML?.('beforeend', titleArt);
    const modeButtons = [
      { id: 'btn-boss-rush', label: '🔥 BOSS RUSH (13 BOSSES)', cls: 'secondary-btn mega-mode-btn boss-rush-btn' },
      { id: 'btn-endless-mode', label: '♾️ ENDLESS HORDE', cls: 'secondary-btn mega-mode-btn endless-btn' },
      { id: 'btn-coop-2p', label: '👥 2P CO-OP', cls: 'secondary-btn mega-mode-btn coop-btn' },
      { id: 'btn-versus-1v1', label: '⚔️ 1V1 VERSUS', cls: 'secondary-btn mega-mode-btn versus-btn' }
    ];
    for (const mb of modeButtons) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = mb.id;
      btn.className = mb.cls;
      btn.textContent = mb.label;
      titleActions.appendChild(btn);
    }
  }

  // 2. Secret Boss Quick-Jump Pills inside .quick-stage-pills
  const quickPills = document.querySelector('.quick-stage-pills');
  if (quickPills && !quickPills.querySelector('[data-secret-boss]')) {
    for (const row of SECRET_BOSSES) {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `quick-stage-btn secret-boss-pill${row.pillClass ? ` ${row.pillClass}` : ''}`;
      pill.setAttribute('data-secret-boss', row.type);
      pill.textContent = secretBossPillLabel(row);
      quickPills.appendChild(pill);
    }
  }

  // 3. Playable Character Select Bar on Main Menu (inserted right above .level-selector-banner)
  const titleScreen = document.getElementById('title-screen');
  const levelBanner = document.querySelector('#title-screen .level-selector-banner');
  if (titleScreen && !document.getElementById('character-select-banner')) {
    const banner = document.createElement('div');
    banner.id = 'character-select-banner';
    banner.className = 'character-select-banner';
    const pillsHtml = PLAYABLE_CHARACTERS.map((c) => `
      <button type="button" class="char-pick-btn ${c.id === controller.selectedCharacter ? 'active' : ''}" data-char-id="${c.id}" title="${c.passive}" style="--char-color: ${c.color};">
        <span class="char-pick-dot" style="background:${c.isHollowHead ? 'transparent' : c.color}; border-color:${c.color};"></span>
        <span>${c.name}</span>
      </button>
    `).join('');
    const currentDef = getCharacterDef(controller.selectedCharacter);
    banner.innerHTML = `
      <div class="char-select-header">
        <span class="char-select-title">🎭 CHOOSE YOUR FIGHTER:</span>
        <span id="char-passive-desc" class="char-passive-desc">${currentDef.badge} ${currentDef.passive}</span>
      </div>
      <div class="char-pick-grid">${pillsHtml}</div>
    `;
    if (levelBanner) titleScreen.insertBefore(banner, levelBanner);
    else titleScreen.appendChild(banner);
  }

  // 4. Add Secret Bosses to Creative Spawn Dropdown if present
  const spawnSelect = document.getElementById('creative-spawn-select');
  if (spawnSelect && !spawnSelect.querySelector('option[value="nobody_boss"]')) {
    const firstOptgroup = spawnSelect.querySelector('optgroup') || spawnSelect;
    const optH = document.createElement('option');
    optH.value = 'nobody_boss';
    optH.textContent = '🎩 Nobody (Secret Boss)';
    const optV = document.createElement('option');
    optV.value = 'victim_boss';
    optV.textContent = '🕵️ Victim — Rocket Corp CEO (Secret Boss)';
    const optB = document.createElement('option');
    optB.value = 'chef_scorch';
    optB.textContent = '🍳🔥 Chef Scorch (Secret Boss)';
    firstOptgroup.prepend(optV);
    firstOptgroup.prepend(optH);
    if (!spawnSelect.querySelector('option[value="chef_scorch"]')) {
      firstOptgroup.prepend(optB);
    }
  }

  // 5. HUD Weapon Hot-Swap Chip (Key T) + Mode Status Pill inside .hud-skills / .hud-center
  const hudSkills = document.querySelector('.hud-skills');
  if (hudSkills && !document.getElementById('hud-weapon-chip')) {
    const chip = document.createElement('div');
    chip.id = 'hud-weapon-chip';
    chip.className = 'skill-slot ready weapon-swap-slot';
    chip.title = 'Cycle Unlocked Boss Weapons (Press T)';
    chip.innerHTML = '<div class="skill-icon" id="hud-weapon-icon">✏️</div><div class="skill-key">T</div>';
    hudSkills.appendChild(chip);
  }

  const hudCenter = document.querySelector('.hud-center');
  if (hudCenter && !document.getElementById('hud-mode-badge')) {
    const badge = document.createElement('div');
    badge.id = 'hud-mode-badge';
    badge.className = 'hud-mode-badge';
    badge.style.display = 'none';
    hudCenter.appendChild(badge);
  }

  // 6. Between-Boss 1-of-3 Roguelike Perk Picker Modal
  const container = document.getElementById('game-container') || document.body;
  if (container && !document.getElementById('perk-picker-modal')) {
    const modal = document.createElement('div');
    modal.id = 'perk-picker-modal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-box perk-modal-box">
        <div class="modal-title" style="color:#facc15;">✨ BOSS DEFEATED — CHOOSE A POWER PERK!</div>
        <p style="color:#cbd5e1;font-size:13px;margin:6px 0 14px;">Pick 1 upgrade for the rest of your run (or press 1 / 2 / 3):</p>
        <div id="perk-cards-grid" class="perk-cards-grid"></div>
      </div>
    `;
    container.appendChild(modal);
  }

  // Bind all event handlers cleanly
  const syncCharUI = (charId) => {
    const def = getCharacterDef(charId);
    document.querySelectorAll('.char-pick-btn').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-char-id') === def.id);
    });
    const desc = document.getElementById('char-passive-desc');
    if (desc) desc.textContent = `${def.badge} ${def.passive}`;
  };

  document.querySelectorAll('.char-pick-btn[data-char-id]').forEach((btn) => {
    if (btn._charBound) return;
    btn._charBound = true;
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-char-id');
      controller.setCharacter(id, hooks.getPlayer?.());
      syncCharUI(id);
      hooks.onCharacterChanged?.(id);
    });
  });

  const bindOnce = (id, fn) => {
    const el = document.getElementById(id);
    if (el && !el._megaBound) {
      el._megaBound = true;
      el.addEventListener('click', fn);
    }
  };

  bindOnce('btn-boss-rush', () => hooks.onStartBossRush?.());
  bindOnce('btn-endless-mode', () => hooks.onStartEndless?.());
  bindOnce('btn-coop-2p', () => hooks.onStartCoop?.());
  bindOnce('btn-versus-1v1', () => hooks.onStartVersus?.());
  bindOnce('hud-weapon-chip', () => hooks.onCycleWeapon?.());

  document.querySelectorAll('[data-secret-boss]').forEach((btn) => {
    if (btn._secretBound) return;
    btn._secretBound = true;
    btn.addEventListener('click', () => {
      hooks.onLaunchSecretBoss?.(btn.getAttribute('data-secret-boss'));
    });
  });

  const showPerkModal = (perks) => {
    const modal = document.getElementById('perk-picker-modal');
    const grid = document.getElementById('perk-cards-grid');
    if (!modal || !grid) return;
    controller.perkPickerOpen = true;
    grid.innerHTML = '';
    perks.forEach((p, i) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'perk-choice-card';
      card.innerHTML = `
        <div class="perk-choice-key">[${i + 1}]</div>
        <div class="perk-choice-icon">${p.icon}</div>
        <div class="perk-choice-name">${p.name}</div>
        <div class="perk-choice-desc">${p.desc}</div>
        ${pairNote(p.id, controller.activePerks)}
      `;
      card.addEventListener('click', () => {
        modal.classList.remove('active');
        controller.perkPickerOpen = false;
        hooks.onPickPerk?.(p.id);
      });
      grid.appendChild(card);
    });
    modal.classList.add('active');
  };

  const syncMegaHUD = (player, isCreative = false) => {
    const wIcon = document.getElementById('hud-weapon-icon');
    const wChip = document.getElementById('hud-weapon-chip');
    if (wIcon && player) {
      const meta = BOSS_WEAPON_CATALOG.find((w) => w.id === player.weaponType) || BOSS_WEAPON_CATALOG[0];
      if (wIcon.textContent !== meta.icon) wIcon.textContent = meta.icon;
      const unlockedCount = controller.getUnlockedWeaponList(isCreative).length;
      if (wChip) wChip.title = `Weapon: ${meta.name}. ${ARSENAL[meta.id]?.note || ''} (${unlockedCount}/8 Unlocked — Press T to Swap)`;
    }

    const modeBadge = document.getElementById('hud-mode-badge');
    if (modeBadge) {
      let text = '';
      if (controller.mode === 'boss_rush') {
        text = `🔥 BOSS RUSH ${controller.bossRushIndex + 1}/${BOSS_RUSH_ROSTER.length} • ⏱️ ${controller.bossRushTimer.toFixed(1)}s`;
      } else if (controller.mode === 'endless') {
        text = `♾️ ENDLESS WAVE ${controller.endlessWave} • ${controller.endlessMutator.icon} ${controller.endlessMutator.name}`;
      } else if (controller.mode === 'daily' && controller.daily?.run) {
        text = `📄 TODAY’S PAGE ${Math.min(5, controller.daily.run.at + 1)}/5 • ⏱️ ${((controller.daily.run.ms + (controller.daily.cleared ? 0 : controller.daily.clock * 1000)) / 1000).toFixed(1)}s`;
      } else if (controller.mode === 'versus') {
        text = `⚔️ 1V1 VERSUS • P1 ${controller.versusP1Wins} - ${controller.versusP2Wins} P2 (ROUND ${controller.versusRound})`;
      } else if (controller.p2.active) {
        text = `👥 2P CO-OP • P2 HP: ${Math.ceil(controller.p2.hp)}/${controller.p2.maxHp}`;
      }
      if (text) {
        modeBadge.style.display = '';
        if (modeBadge.textContent !== text) modeBadge.textContent = text;
      } else if (modeBadge.style.display !== 'none') {
        modeBadge.style.display = 'none';
      }
    }
  };

  return { showPerkModal, syncMegaHUD, syncCharUI };
}
