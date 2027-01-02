import { lastPage } from './last_page.js?v=1.0';
import { particles } from '../../js/engine/particles.js?v=12.2';
import { audio } from '../../js/engine/audio.js?v=12.2';
import { speech3d as speech } from './speech3d.js?v=13.3';
import { STORY_BEATS } from './story.js?v=2.2';
import { speakerKey } from './story_cast.js?v=2.2';
import { combat } from '../../js/systems/combat.js?v=12.2';
import { projectiles } from '../../js/entities/projectiles.js?v=12.2';
import { CAMPAIGN_BEATS } from '../../js/systems/stages.js?v=12.2';
import { layoutRoom } from './room_shapes.js?v=1.4';
import { WAVE_RECIPES } from '../../js/systems/waves.js?v=12.2';
import { paceEncounter } from './encounters.js?v=1.4';
import { easeToward, FACING_DEADZONE } from './crowd_motion.js?v=3.4';
import { bossDeathMessage } from './boss_registry.js?v=2.4';
import {
  dampVx,
  stridePulse,
  pickBossAttack,
  triggerBossFlinch,
  stepBossFlinch,
  isPlayerLookingAt,
  clampGlitchStepTarget,
  GLITCH_STEP_CLEARANCE,
  STARE_DWELL,
  STARE_RANGE,
  STARE_COOLDOWN
} from './boss_motion.js?v=3.8';

const LEFT = -960;
const RIGHT = 960;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
let activeWaveDirector = null;

function canHitPlayer(player) {
  return Boolean(
    player &&
    !player.isDead &&
    !player.isRolling &&
    !player.isAwakened &&
    (player.iFrames || 0) <= 0
  );
}

// ============================================================================
// 1. FOLDWING BOSS (Stage 19: The Back Cover)
// ============================================================================
const _FOLDWING_KEYS = ['swoop', 'breath'];
const _FOLDWING_WEIGHTS = [1, 1];

export class FoldwingBoss {
  constructor(x, y) {
    Object.assign(this, {
      x,
      y,
      z: 0,
      vx: 0,
      vy: 0,
      groundY: y,
      type: 'foldwing',
      name: 'FOLDWING',
      hookClass: 'anchor',
      speechOffsetY: -135,
      bannerOffsetY: -165,
      isBoss: true,
      isDead: false,
      isGrounded: false,
      isHurt: false,
      isAwakened: false,
      maxHp: 2500,
      hp: 2500,
      radius: 62,
      height: 145,
      color: '#d946ef',
      inkReward: 520,
      scoreReward: 9500,
      phase: 1,
      state: 'idle',
      stateTimer: 0,
      stateDuration: 0,
      actionCooldown: 0.95,
      actionKind: null,
      attackIndex: 0,
      attackHit: false,
      animTimer: 0,
      hurtTimer: 0,
      freezeTimer: 0,
      stunTimer: 0,
      facing: -1,
      rollStartX: x,
      rollTargetX: x,
      rollDirection: -1,
      dropResolved: false,
      hoverAltitude: 52,
      bankAngle: 0,
      pitchAngle: 0,
      perchBlend: 0,
      flinchTimer: 0,
      flinchVx: 0,
      _flinchCooldown: 0,
      _orbitPhase: 0,
      _swoopStartX: x,
      _swoopEndX: x,
      _swoopT: 0,
      _lastAttackKey: '',
      _attackRepeatCount: 0,
      camera: null
    });
    this.dropXs = new Float32Array(3);
    this.friendlyHits = new Set();
    this.friendlyTargets = [];
  }

  getActionRenderPhase() {
    if (!this.stateDuration || this.stateDuration <= 0) return 0;
    return clamp(1 - this.stateTimer / this.stateDuration, 0, 1);
  }

  update(dt, groundY, player, sketchBlocks, camera, platforms = [], enemies = [], friendlyTargets = []) {
    if (this.isDead) return;
    const safeDt = clamp(Number(dt) || 0, 0, 0.05);
    this.animTimer += safeDt;
    this.groundY = groundY;
    this.camera = camera || this.camera;
    this.friendlyTargets = friendlyTargets;

    if (this.phase === 1 && this.hp <= this.maxHp * 0.5) {
      this.phase = 2;
      this.isAwakened = true;
      this.state = 'phase_shift';
      this.stateDuration = this.stateTimer = 0.8;
      this.vx = 0;
      audio.playAwakening();
      camera?.addShake?.(0.5);
      particles.addShockwave(this.x, this.y - 75, 250, '#d946ef', 12);
      particles.addTextBanner(this.x, this.y - 140, 'TORN PAGES!', '#e879f9');
      speech.triggerNamedBanter('boss_foldwing_phase', { anchor: this });
    }

    this.hurtTimer = Math.max(0, this.hurtTimer - safeDt);
    this.isHurt = this.hurtTimer > 0;
    this.freezeTimer = Math.max(0, this.freezeTimer - safeDt);
    this.stunTimer = Math.max(0, this.stunTimer - safeDt);

    const stepDt = safeDt * (this.freezeTimer > 0 ? 0.7 : 1);
    if (this.stunTimer > 0 && this.state !== 'phase_shift') {
      this.vx = 0;
    } else {
      this.updateAI(stepDt, player, camera);
    }

    if (this.state !== 'swoop_active') {
      this.x += this.vx * stepDt;
    }
    this.y = groundY;
    this.x = clamp(this.x, LEFT, RIGHT);
  }

  _faceTarget(player) {
    const dx = player.x - this.x;
    if (Math.abs(dx) < 28 && (player.y || 0) < this.groundY - 40) return;
    if (Math.abs(dx) >= FACING_DEADZONE) this.facing = dx >= 0 ? 1 : -1;
  }

  updateAI(dt, player, camera) {
    const flinch = stepBossFlinch(this, dt, 9);

    if (!player || player.isDead) {
      this.vx = dampVx(this.vx, flinch, 3.5, dt);
      this.hoverAltitude = easeToward(Number.isFinite(this.hoverAltitude) ? this.hoverAltitude : 52, 52, 5.0, dt);
      this.perchBlend = easeToward(Number.isFinite(this.perchBlend) ? this.perchBlend : 0, 0, 5.0, dt);
      this.bankAngle = easeToward(Number.isFinite(this.bankAngle) ? this.bankAngle : 0, 0, 6.0, dt);
      this.pitchAngle = easeToward(Number.isFinite(this.pitchAngle) ? this.pitchAngle : 0, 0, 6.0, dt);
      return;
    }
    const dx = player.x - this.x;
    if (this.state === 'idle' || this.state === 'recovery') {
      this._faceTarget(player);
      this.actionKind = null;
    }

    let targetAlt = 52;
    let targetPitch = 0;
    let targetPerch = 0;

    switch (this.state) {
      case 'idle': {
        this.actionCooldown -= dt;
        this._orbitPhase += dt * 1.9;
        const adx = Math.abs(dx);
        let targetVx = 0;
        if (adx < 28 && (player.y || 0) < this.groundY - 40) {
          targetVx = 0;
        } else if (adx > 320) {
          targetVx = this.facing * 165;
        } else if (adx < 150) {
          targetVx = -this.facing * 105;
        } else {
          targetVx = Math.cos(this._orbitPhase * 0.8) * 65;
        }
        this.vx = dampVx(this.vx, targetVx + flinch, 3.5, dt);
        targetAlt = 52 + Math.sin(this._orbitPhase) * 14;
        targetPitch = clamp(-this.vx * 0.0005, -0.14, 0.14);

        if (this.actionCooldown <= 0) {
          if (adx < 220) {
            _FOLDWING_WEIGHTS[0] = 0.35; // swoop
            _FOLDWING_WEIGHTS[1] = 0.65; // breath
          } else {
            _FOLDWING_WEIGHTS[0] = 0.72; // swoop
            _FOLDWING_WEIGHTS[1] = 0.28; // breath
          }
          const moveKey = pickBossAttack(this, _FOLDWING_WEIGHTS, _FOLDWING_KEYS);
          this.attackIndex++;
          if (moveKey === 'breath') this.startInkBreath(player, camera);
          else this.startSwoop(player, camera);
        }
        break;
      }
      case 'phase_shift': {
        this.stateTimer -= dt;
        targetAlt = 78;
        targetPitch = -0.22;
        if (this.stateTimer <= 0) this.recover(0.55);
        break;
      }
      case 'swoop_windup': {
        this.stateTimer -= dt;
        this.actionKind = 'fold_swoop';
        const p = this.getActionRenderPhase();
        // Climb higher and cock back smoothly before diving
        const cockVx = -this.rollDirection * 80 * (1 - p);
        this.vx = dampVx(this.vx, cockVx, 5.5, dt);
        targetAlt = 108 + 30 * p;
        targetPitch = -0.35 * p;
        targetPerch = 0;
        if (this.stateTimer <= 0) {
          this.state = 'swoop_active';
          this.stateDuration = this.stateTimer = this.phase === 2 ? 0.48 : 0.58;
          this.rollStartX = this.x;
          this._swoopStartX = this.x;
          this._swoopEndX = this.rollTargetX;
          this._swoopT = 0;
          audio.playWhoosh();
          camera?.addShake?.(0.25);
        }
        break;
      }
      case 'swoop_active': {
        this.stateTimer -= dt;
        this.actionKind = 'fold_swoop';
        const progress = clamp(1 - this.stateTimer / this.stateDuration, 0, 1);
        this._swoopT = progress;
        const eased = 0.5 - 0.5 * Math.cos(progress * Math.PI);
        const prevX = this.x;
        this.x = this._swoopStartX + (this._swoopEndX - this._swoopStartX) * eased;
        this.vx = dt > 0 ? (this.x - prevX) / dt : 0;

        // Curved parabolic dive lowest near midpoint t = 0.5
        const diveDip = Math.sin(progress * Math.PI);
        const baseAlt = 128 + (78 - 128) * progress;
        targetAlt = baseAlt * (1 - diveDip * 0.86) + 10 * diveDip;
        targetPitch = Math.cos(progress * Math.PI) * 0.45;
        targetPerch = 0;

        if (!this.attackHit && canHitPlayer(player)) {
          if (Math.abs(player.x - this.x) < this.radius + (player.radius || 20) + 18 &&
              Math.abs(player.y - this.groundY) < 95) {
            this.attackHit = true;
            player._pendingDamageCause = 'The Second Coming was launched by Foldwing';
            player.takeDamage(this.phase === 2 ? 28 : 22, this.rollDirection, 540);
            particles.createHitSparks(player.x, player.y - 35, 10, '#e879f9');
          }
        }
        if (this.stateTimer <= 0) {
          particles.addShockwave(this.x, this.groundY - 20, 120, '#d946ef', 8);
          camera?.addShake?.(0.22);
          this.recover(this.phase === 2 ? 0.52 : 0.68);
        }
        break;
      }
      case 'breath_windup': {
        this.stateTimer -= dt;
        this.vx = dampVx(this.vx, 0, 5.5, dt);
        this.actionKind = 'fold_breath';
        targetAlt = 66;
        targetPitch = 0.18;
        if (this.stateTimer <= 0) {
          this.state = 'breath_active';
          this.stateDuration = this.stateTimer = 0.42;
          this.dropResolved = false;
        }
        break;
      }
      case 'breath_active': {
        this.stateTimer -= dt;
        this.vx = dampVx(this.vx, 0, 5.5, dt);
        this.actionKind = 'fold_breath';
        targetAlt = 62;
        targetPitch = 0.25;
        if (!this.dropResolved && this.stateTimer <= 0.18) {
          this.resolveInkBreath(player, camera);
        }
        if (this.stateTimer <= 0) {
          this.recover(this.phase === 2 ? 0.55 : 0.72);
        }
        break;
      }
      case 'recovery': {
        this.stateTimer -= dt;
        this.vx = dampVx(this.vx, flinch, 5.0, dt);
        targetAlt = 8;
        targetPitch = 0.05;
        targetPerch = 1.0;
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.actionCooldown = this.phase === 2 ? 0.35 : 0.52;
        }
        break;
      }
      default:
        this.state = 'idle';
    }

    const safeVx = Number.isFinite(this.vx) ? this.vx : 0;
    const targetBank = clamp(-safeVx / 320, -0.45, 0.45);
    this.bankAngle = easeToward(Number.isFinite(this.bankAngle) ? this.bankAngle : 0, targetBank, 8.0, dt);
    this.pitchAngle = easeToward(Number.isFinite(this.pitchAngle) ? this.pitchAngle : 0, targetPitch, 8.0, dt);
    this.hoverAltitude = easeToward(Number.isFinite(this.hoverAltitude) ? this.hoverAltitude : 52, targetAlt, 7.5, dt);
    this.perchBlend = easeToward(Number.isFinite(this.perchBlend) ? this.perchBlend : 0, targetPerch, 6.5, dt);
  }

  startSwoop(player, camera) {
    this.state = 'swoop_windup';
    this.actionKind = 'fold_swoop';
    this.stateDuration = this.stateTimer = this.phase === 2 ? 0.55 : 0.68;
    this.rollStartX = this.x;
    this._swoopStartX = this.x;
    this.rollDirection = player.x >= this.x ? 1 : -1;
    this.facing = this.rollDirection;
    this.rollTargetX = clamp(player.x + this.rollDirection * 280, LEFT + 60, RIGHT - 60);
    if (Math.abs(this.rollTargetX - this.x) < 280) {
      this.rollTargetX = clamp(player.x - this.rollDirection * 380, LEFT + 60, RIGHT - 60);
      this.rollDirection = Math.sign(this.rollTargetX - this.x) || 1;
      this.facing = this.rollDirection;
    }
    this._swoopEndX = this.rollTargetX;
    this._swoopT = 0;
    this.attackHit = false;
    speech.spawnBubble(this.x, this.y - 120, '*FWOOSH!*\nPAPER CUT!', 'foldwing:swoop', 1.2, {
      anchor: this,
      cooldownMs: 2500
    });
    camera?.addShake?.(0.15);
  }

  startInkBreath(player, camera) {
    this.state = 'breath_windup';
    this.actionKind = 'fold_breath';
    this.stateDuration = this.stateTimer = this.phase === 2 ? 0.64 : 0.76;
    const base = clamp(player.x, LEFT + 80, RIGHT - 80);
    this.dropXs[0] = base;
    this.dropXs[1] = clamp(base - 170, LEFT + 60, RIGHT - 60);
    this.dropXs[2] = clamp(base + 170, LEFT + 60, RIGHT - 60);
    this.dropResolved = false;
    audio.playDoomLaserCharge?.();
    speech.spawnBubble(this.x, this.y - 120, '*SHHHK...*\nBREATHE INK.', 'foldwing:breath', 1.25, {
      anchor: this,
      cooldownMs: 2500
    });
    camera?.addShake?.(0.18);
  }

  resolveInkBreath(player, camera) {
    this.dropResolved = true;
    const blastRadius = 72;
    for (let i = 0; i < this.dropXs.length; i++) {
      const bx = this.dropXs[i];
      particles.addShockwave(bx, this.groundY - 12, 95, '#d946ef', 8);
      particles.createHitSparks(bx, this.groundY - 24, 12, '#e879f9');
    }
    if (canHitPlayer(player) && Math.abs(player.y - this.groundY) < 75) {
      for (const bx of this.dropXs) {
        if (Math.abs(player.x - bx) < blastRadius + (player.radius || 20)) {
          player._pendingDamageCause = "The Second Coming was drowned in Foldwing's Ink";
          player.takeDamage(this.phase === 2 ? 26 : 20, player.x >= bx ? 1 : -1, 450);
          break;
        }
      }
    }
    audio.playBruteStomp?.();
    camera?.addShake?.(0.32);
  }

  recover(duration) {
    this.state = 'recovery';
    this.stateDuration = this.stateTimer = duration;
    this.actionKind = null;
    this.vx = 0;
  }

  applyFreeze(duration = 4) {
    if (this.isDead) return false;
    this.freezeTimer = Math.max(this.freezeTimer, Math.min(0.75, duration * 0.18));
    return true;
  }

  applyStun(duration = 3) {
    if (this.isDead) return false;
    this.stunTimer = Math.max(this.stunTimer, Math.min(0.45, duration * 0.15));
    return true;
  }

  takeDamage(amount, knockbackDir = 1, knockbackPower = 200, isCrit = false) {
    if (this.isDead || !Number.isFinite(amount) || amount <= 0) return 0;
    const applied = Math.min(this.hp, amount);
    this.hp -= applied;
    this.hurtTimer = 0.13;
    this.isHurt = true;
    const flinched = triggerBossFlinch(this, knockbackDir, knockbackPower, amount, isCrit, {
      maxVx: 140,
      interruptible: this.state === 'idle' || this.state === 'recovery'
    });
    if (flinched) {
      this.vx = this.flinchVx;
    } else if (this.state === 'idle' || this.state === 'recovery') {
      this.vx = knockbackDir * Math.min(85, Math.max(0, knockbackPower) * 0.18);
    }
    particles.addDamageText(this.x, this.y - 115, applied, isCrit, '#e879f9');
    particles.createHitSparks(this.x, this.y - 75, 6, '#d946ef');
    if (this.hp <= 0) this.die();
    return applied;
  }

  die() {
    if (this.isDead) return;
    this.isDead = true;
    this.hp = 0;
    this.vx = 0;
    this.state = 'defeated';
    combat.registerKill(this);
    audio.playBossVictoryFanfare?.();
    audio.playFinisherImpact?.();
    speech.triggerNamedBanter('boss_foldwing_defeat', { anchor: this });
    lastPage.fall(this.x, this.y - Math.max(75, Math.min(150, this.hoverAltitude || 0)), this.groundY, this.z || 0);
    this.camera?.addShake?.(0.78);
    this.camera?.addZoomPunch?.(0.08);
    particles.emitBossExplosion({
      x: this.x,
      y: this.y - 75,
      bodyY: this.y,
      groundY: this.groundY,
      color: '#d946ef',
      accent: '#f5d0fe',
      radius: 280,
      stickFigure: false,
      seed: 0x3d0e4d
    });
  }

  draw() {}
}

// ============================================================================
// 2. AVA SEASON 3 MERCENARIES (Stage 20: Rocket Corp HQ — Right Before H4C3R)
//    - Agent (Sunglasses + UI Toolbar Staff)
//    - Ballista (8-Bit Pixel Commando + Pixel Bazooka)
//    - Primal (Prehistoric Caveman + Stone Spear)
//    - Hazard (Caution-Sign Pictogram + High-Voltage Sign)
// ============================================================================
const MERCENARY_PROFILES = Object.freeze({
  mercenary_agent: {
    name: 'AGENT',
    color: '#1e293b',
    scale: 1.24,
    weaponType: 'toolbar_staff',
    maxHp: 1230,
    speed: 235,
    introLine: 'TARGET LOCATED.',
    attackLine: 'PAUSE. CONTAIN.',
    defeatLine: 'SIGNAL LOST...'
  },
  mercenary_ballista: {
    name: 'BALLISTA',
    color: '#e2e8f0',
    scale: 1.22,
    weaponType: 'pixel_bazooka',
    maxHp: 1140,
    speed: 215,
    introLine: '8-BIT LOCKED ON!',
    attackLine: 'PIXEL BARRAGE!',
    defeatLine: 'GAME OVER?!'
  },
  mercenary_primal: {
    name: 'PRIMAL',
    color: '#92400e',
    scale: 1.32,
    weaponType: 'stone_spear',
    maxHp: 1400,
    speed: 250,
    introLine: '*ROOOAAAR!*',
    attackLine: '*ROAR!*\nSPEAR!',
    defeatLine: '*GRRAAAH...*'
  },
  mercenary_hazard: {
    name: 'HAZARD',
    color: '#111827',
    scale: 1.22,
    weaponType: 'hazard_sign',
    maxHp: 1140,
    speed: 225,
    introLine: 'CAUTION: DANGER.',
    attackLine: 'DANGER: HIGH VOLTAGE.',
    defeatLine: 'NOTICE: OUT OF ORDER.'
  }
});

// The squad's health bar spans all four members.
const MERCENARY_SQUAD_MAX_HP = Object.values(MERCENARY_PROFILES).reduce((sum, p) => sum + p.maxHp, 0);

const _MERC_KEYS = ['lunge', 'ranged'];
const _MERC_WEIGHTS = [1, 1];

export class MercenaryBoss {
  constructor(x, y, type = 'mercenary_agent', index = 0) {
    const profile = MERCENARY_PROFILES[type] || MERCENARY_PROFILES.mercenary_agent;
    Object.assign(this, {
      x,
      y,
      z: (index - 1.5) * 42,
      vx: 0,
      vy: 0,
      groundY: y,
      type,
      name: `${profile.name} // ROCKET CORP`,
      shortName: profile.name,
      color: profile.color,
      scale: profile.scale,
      weaponType: profile.weaponType,
      hookClass: 'heavy',
      speechOffsetY: -96,
      bannerOffsetY: -130,
      isBoss: true,
      isMercenary: true,
      isDead: false,
      isGrounded: true,
      isHurt: false,
      isAwakened: false,
      maxHp: profile.maxHp,
      hp: profile.maxHp,
      speed: profile.speed,
      radius: 26,
      height: 86,
      inkReward: 160,
      scoreReward: 2600,
      pose: 'idle',
      state: 'idle',
      stateTimer: 0,
      stateDuration: 0,
      // Stagger initial attack cooldowns across the 4 mercenaries so attacks feel rhythmic and fair
      actionCooldown: 0.75 + index * 0.65,
      actionKind: null,
      attackIndex: index,
      attackHit: false,
      animTimer: index * 0.9,
      hurtTimer: 0,
      freezeTimer: 0,
      stunTimer: 0,
      facing: -1,
      leapStartX: x,
      leapTargetX: x,
      rollTargetX: x,
      flinchTimer: 0,
      flinchVx: 0,
      _flinchCooldown: 0,
      _stridePhase: index * 0.7,
      _recoilTimer: 0,
      _lastAttackKey: '',
      _attackRepeatCount: 0,
      profile,
      camera: null
    });
  }

  getActionRenderPhase() {
    if (!this.stateDuration || this.stateDuration <= 0) return 0;
    return clamp(1 - this.stateTimer / this.stateDuration, 0, 1);
  }

  update(dt, groundY, player, sketchBlocks, camera, platforms = [], enemies = []) {
    if (this.isDead) return;
    const safeDt = clamp(Number(dt) || 0, 0, 0.05);
    // Hazard animates in snappy 2-frame sign-pictogram steps!
    if (this.type === 'mercenary_hazard') {
      this._rawTimer = (this._rawTimer || 0) + safeDt;
      this.animTimer = Math.floor(this._rawTimer * 6) / 6;
    } else {
      this.animTimer += safeDt;
    }
    this.groundY = groundY;
    this.camera = camera || this.camera;

    this.hurtTimer = Math.max(0, this.hurtTimer - safeDt);
    this.isHurt = this.hurtTimer > 0;
    this.freezeTimer = Math.max(0, this.freezeTimer - safeDt);
    this.stunTimer = Math.max(0, this.stunTimer - safeDt);

    const stepDt = safeDt * (this.freezeTimer > 0 ? 0.65 : 1);
    if (this.stunTimer > 0) {
      this.vx = 0;
      this.pose = 'hurt';
    } else {
      const squad = (Array.isArray(enemies) && enemies.length > 0) ? enemies : activeWaveDirector?.zombies;
      this.updateAI(stepDt, player, camera, squad);
    }

    if (this.state !== 'lunge_active') {
      this.x += this.vx * stepDt;
      this.y = groundY;
    }
    this.x = clamp(this.x, LEFT, RIGHT);
  }

  _faceTarget(player) {
    const dx = player.x - this.x;
    if (Math.abs(dx) < 28 && (player.y || 0) < this.groundY - 40) return;
    if (Math.abs(dx) >= FACING_DEADZONE) this.facing = dx >= 0 ? 1 : -1;
  }

  updateAI(dt, player, camera, squad = null) {
    const flinch = stepBossFlinch(this, dt, 9);
    if (this._recoilTimer > 0) {
      this._recoilTimer = Math.max(0, this._recoilTimer - dt);
    }

    if (!player || player.isDead) {
      this.vx = dampVx(this.vx, flinch, 7.0, dt);
      this.pose = 'idle';
      return;
    }
    const dx = player.x - this.x;
    const absDx = Math.abs(dx);

    if (this.state === 'idle' || this.state === 'recovery') {
      this._faceTarget(player);
    }

    switch (this.state) {
      case 'idle': {
        this.actionCooldown -= dt;
        let targetVx = 0;
        let dampRate = 8.0;
        let moving = false;

        if (absDx < 28 && (player.y || 0) < this.groundY - 40) {
          targetVx = 0;
        } else if (this.type === 'mercenary_ballista') {
          dampRate = 5.0;
          this._stridePhase += dt * 2.5;
          if (absDx > 410) {
            targetVx = this.facing * this.speed * 0.85;
            moving = true;
          } else if (absDx < 335) {
            targetVx = -this.facing * this.speed * 0.72;
            moving = true;
          } else {
            const desiredDist = 372 + Math.sin(this._stridePhase) * 16;
            const err = desiredDist - absDx;
            targetVx = clamp(-this.facing * err * 1.4, -28, 28);
          }
        } else if (this.type === 'mercenary_hazard') {
          dampRate = 7.0;
          const qPhase = Math.floor((this._rawTimer || 0) * 6) * (Math.PI * 0.7);
          const gaitScale = stridePulse(qPhase, 0.45, 1.15, 1.0);
          let allySumDx = 0;
          let allyCount = 0;
          if (Array.isArray(squad)) {
            for (let i = 0; i < squad.length; i++) {
              const ally = squad[i];
              if (!ally || ally === this || ally.isDead) continue;
              if (ally.type === 'mercenary_primal' || ally.type === 'mercenary_agent') {
                allySumDx += (ally.x - player.x);
                allyCount++;
              }
            }
          }
          if (allyCount > 0 && Math.abs(allySumDx) > 10) {
            const desiredSide = allySumDx > 0 ? -1 : 1;
            const flankX = clamp(player.x + desiredSide * 285, LEFT + 64, RIGHT - 64);
            const flankDx = flankX - this.x;
            if (Math.abs(flankDx) > 20) {
              const speedScale = Math.abs(flankDx) > 200 ? 1.18 : 0.9;
              targetVx = Math.sign(flankDx) * this.speed * speedScale * gaitScale;
              moving = true;
            }
          } else if (absDx > 315) {
            targetVx = this.facing * this.speed * 0.9 * gaitScale;
            moving = true;
          } else if (absDx < 265) {
            targetVx = -this.facing * this.speed * 0.65 * gaitScale;
            moving = true;
          }
        } else if (this.type === 'mercenary_primal') {
          dampRate = 10.0;
          this._stridePhase += dt * 9.0;
          const burst = stridePulse(this._stridePhase, 0.5, 1.25, 1.5);
          if (absDx > 130) {
            targetVx = this.facing * this.speed * burst;
            moving = true;
          } else if (absDx < 65) {
            targetVx = -this.facing * this.speed * 0.55;
            moving = true;
          }
        } else {
          // mercenary_agent: mid-range [175, 225] tactical strafe + micro back-step
          dampRate = 8.5;
          this._stridePhase += dt * 4.5;
          if (absDx > 225) {
            targetVx = this.facing * this.speed * 0.92;
            moving = true;
          } else if (absDx < 175) {
            targetVx = -this.facing * this.speed * 0.72;
            moving = true;
          } else {
            const strafeTarget = 200 + Math.sin(this._stridePhase) * 18;
            const err = strafeTarget - absDx;
            targetVx = clamp(-this.facing * err * 2.2, -50, 50);
            moving = Math.abs(targetVx) > 20;
          }
        }

        this.vx = dampVx(this.vx, targetVx + flinch, dampRate, dt);
        if (moving || Math.abs(this.vx) > 35) {
          this.pose = 'run';
        } else {
          this.pose = this.type === 'mercenary_primal' ? 'crouch' : 'idle';
        }

        if (this.actionCooldown <= 0) {
          this.startSignatureAttack(player, camera);
        }
        break;
      }
      case 'lunge_windup': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.pose = this.type === 'mercenary_primal' ? 'crouch' : 'weapon_slash';
        this.actionKind = 'mercenary_lunge';
        if (this.stateTimer <= 0) {
          this.state = 'lunge_active';
          this.stateDuration = this.stateTimer = 0.36;
          this.leapStartX = this.x;
          audio.playWhoosh();
        }
        break;
      }
      case 'lunge_active': {
        this.stateTimer -= dt;
        const p = clamp(1 - this.stateTimer / this.stateDuration, 0, 1);
        this.x = this.leapStartX + (this.leapTargetX - this.leapStartX) * p;
        if (this.type === 'mercenary_primal') {
          this.y = this.groundY - Math.pow(Math.sin(p * Math.PI), 0.72) * 142;
          this.pose = p < 0.5 ? 'jump_rise' : 'attack_axe_kick';
        } else {
          this.y = this.groundY;
          this.pose = 'weapon_slash';
        }

        if (!this.attackHit && canHitPlayer(player)) {
          if (Math.abs(player.x - this.x) < 58 && Math.abs(player.y - this.y) < 75) {
            this.attackHit = true;
            const dmg = this.type === 'mercenary_primal' ? 26 : 22;
            player._pendingDamageCause = formatAttackerDeathMessage(this);
            player.takeDamage(dmg, this.facing, 420);
            particles.createHitSparks(player.x, player.y - 35, 8, '#ff6b00');
          }
        }

        if (this.stateTimer <= 0) {
          this.y = this.groundY;
          if (this.type === 'mercenary_primal') {
            particles.addShockwave(this.x, this.groundY - 8, 95, '#d97706', 7);
            camera?.addShake?.(0.2);
          }
          this.recover(0.65);
        }
        break;
      }
      case 'ranged_windup': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.pose = 'attack_cross';
        this.actionKind = 'mercenary_ranged';
        if (this.stateTimer <= 0) {
          this.fireSignatureRanged(player, camera);
          this.recover(0.75);
        }
        break;
      }
      case 'recovery': {
        this.stateTimer -= dt;
        this.vx = dampVx(this.vx, flinch, 7.5, dt);
        this.pose = 'idle';
        this.actionKind = null;
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.actionCooldown = 1.15 + (this.attackIndex % 3) * 0.25;
        }
        break;
      }
      default:
        this.state = 'idle';
    }
  }

  startSignatureAttack(player, camera) {
    this.attackIndex++;
    this.attackHit = false;
    this.facing = player.x >= this.x ? 1 : -1;

    speech.spawnBubble(this.x, this.y - 95, this.profile.attackLine, `${this.type}:atk`, 1.15, {
      anchor: this,
      cooldownMs: 3400
    });

    if (this.type === 'mercenary_ballista') {
      _MERC_WEIGHTS[0] = 0.22;
      _MERC_WEIGHTS[1] = 0.78;
    } else if (this.type === 'mercenary_hazard') {
      _MERC_WEIGHTS[0] = 0.35;
      _MERC_WEIGHTS[1] = 0.65;
    } else if (this.type === 'mercenary_primal') {
      _MERC_WEIGHTS[0] = 1;   // lunge: Primal is the melee brawler and had no ranged shot before
      _MERC_WEIGHTS[1] = 0;   // ranged
    } else {
      _MERC_WEIGHTS[0] = 0.50;
      _MERC_WEIGHTS[1] = 0.50;
    }
    const moveKey = pickBossAttack(this, _MERC_WEIGHTS, _MERC_KEYS);

    if (moveKey === 'ranged') {
      this.state = 'ranged_windup';
      this.stateDuration = this.stateTimer = 0.52;
      this.rollTargetX = clamp(player.x, LEFT + 60, RIGHT - 60);
    } else {
      this.state = 'lunge_windup';
      this.stateDuration = this.stateTimer = 0.54;
      this.leapStartX = this.x;
      this.leapTargetX = clamp(player.x + this.facing * 90, LEFT + 50, RIGHT - 50);
    }
  }

  fireSignatureRanged(player, camera) {
    if (this.type === 'mercenary_ballista') {
      // Ballista fires an 8-bit pixel projectile volley with heavy recoil pushback
      projectiles.spawnSpit?.(this.x + this.facing * 24, this.y - 44, player.x, player.y - 34);
      const lastProj = projectiles.projectiles?.[projectiles.projectiles.length - 1];
      if (lastProj) lastProj.deathCause = "The Second Coming was blown up by Ballista's 8-Bit Bazooka";
      this._recoilTimer = 0.25;
      this.vx = -this.facing * 145;
      particles.addShockwave(this.x + this.facing * 28, this.y - 44, 48, '#ef4444', 5);
      audio.playPunch?.('heavy');
    } else if (this.type === 'mercenary_hazard') {
      // Hazard triggers a high-voltage Caution ground burst at rollTargetX
      const hx = this.rollTargetX;
      particles.addShockwave(hx, this.groundY - 10, 88, '#facc15', 8);
      particles.createHitSparks(hx, this.groundY - 25, 10, '#facc15');
      if (canHitPlayer(player) && Math.abs(player.x - hx) < 76 && Math.abs(player.y - this.groundY) < 70) {
        player._pendingDamageCause = 'The Second Coming was electrocuted by Hazard';
        player.takeDamage(22, player.x >= hx ? 1 : -1, 380);
      }
      camera?.addShake?.(0.18);
    } else {
      // Agent fires a fast UI toolbar cursor bolt
      projectiles.spawnSpit?.(this.x + this.facing * 24, this.y - 46, player.x, player.y - 36);
      const lastProj = projectiles.projectiles?.[projectiles.projectiles.length - 1];
      if (lastProj) lastProj.deathCause = 'The Second Coming was paused & erased by Agent';
      particles.createHitSparks(this.x + this.facing * 24, this.y - 46, 6, '#38bdf8');
    }
  }

  recover(duration) {
    this.state = 'recovery';
    this.stateDuration = this.stateTimer = duration;
    if (this._recoilTimer <= 0) {
      this.vx = 0;
    }
  }

  applyFreeze(duration = 4) {
    if (this.isDead) return false;
    this.freezeTimer = Math.max(this.freezeTimer, Math.min(0.85, duration * 0.22));
    return true;
  }

  applyStun(duration = 3) {
    if (this.isDead) return false;
    this.stunTimer = Math.max(this.stunTimer, Math.min(0.55, duration * 0.18));
    return true;
  }

  takeDamage(amount, knockbackDir = 1, knockbackPower = 200, isCrit = false) {
    if (this.isDead || !Number.isFinite(amount) || amount <= 0) return 0;
    const applied = Math.min(this.hp, amount);
    this.hp -= applied;
    this.hurtTimer = 0.14;
    this.isHurt = true;
    const flinched = triggerBossFlinch(this, knockbackDir, knockbackPower, amount, isCrit, {
      maxVx: 135,
      interruptible: this.state === 'idle' || this.state === 'recovery'
    });
    if (flinched) {
      this.vx = this.flinchVx;
    } else if (this.state === 'idle' || this.state === 'recovery') {
      this.vx = knockbackDir * Math.min(130, Math.max(0, knockbackPower) * 0.25);
    }
    particles.addDamageText(this.x, this.y - 88, applied, isCrit, '#ff6b00');
    particles.createHitSparks(this.x, this.y - 48, 6, '#38bdf8');
    if (this.hp <= 0) this.die();
    return applied;
  }

  die() {
    if (this.isDead) return;
    this.isDead = true;
    this.hp = 0;
    this.vx = 0;
    this.state = 'defeated';
    combat.registerKill(this);
    audio.playFinisherImpact?.();
    const aliveMercs = (activeWaveDirector?.zombies || []).filter((z) => z.isMercenary && !z.isDead && z !== this);
    const who = speakerKey(this.type);
    speech.triggerNamedBanter(aliveMercs.length > 0 ? `merc_casualty_${who}` : `merc_squad_defeat${who === 'agent' ? '' : `_${who}`}`, { anchor: this });
    this.camera?.addShake?.(0.45);
    particles.emitBossExplosion({
      x: this.x,
      y: this.y - 48,
      bodyY: this.y,
      groundY: this.groundY,
      color: '#ff6b00',
      accent: '#38bdf8',
      radius: 175,
      stickFigure: true,
      seed: 0x7c04 + this.attackIndex
    });
  }

  draw() {}
}

// ============================================================================
// 3. THE LIGHT SLEEPER BOSS (Stage 21: Hushabye City)
// ============================================================================
const _SLEEPER_KEYS = ['sonic', 'slam', 'charge'];
const _SLEEPER_WEIGHTS = [1, 1, 1];

export class LightSleeperBoss {
  constructor(x, y) {
    Object.assign(this, {
      x,
      y,
      z: 0,
      vx: 0,
      vy: 0,
      groundY: y,
      type: 'light_sleeper',
      name: 'THE LIGHT SLEEPER',
      hookClass: 'anchor',
      speechOffsetY: -182,
      bannerOffsetY: -212,
      isBoss: true,
      isDead: false,
      isGrounded: true,
      isHurt: false,
      isAwakened: false,
      maxHp: 2600,
      hp: 2600,
      radius: 54,
      height: 138,
      color: '#06b6d4',
      inkReward: 560,
      scoreReward: 10500,
      phase: 1,
      pose: 'idle',
      state: 'idle',
      stateTimer: 0,
      stateDuration: 0,
      actionCooldown: 0.9,
      actionKind: null,
      attackIndex: 0,
      attackHit: false,
      sonicResolved: false,
      dropResolved: false,
      animTimer: 0,
      hurtTimer: 0,
      freezeTimer: 0,
      stunTimer: 0,
      facing: -1,
      rollStartX: x,
      rollTargetX: x,
      rollDirection: -1,
      sniffing: false,
      sniffTimer: 0,
      _sniffCooldown: 4.5,
      _sniffRefreshed: false,
      lastNoiseX: x,
      _noiseInitialized: false,
      _targetPlayer: null,
      flinchTimer: 0,
      flinchVx: 0,
      _flinchCooldown: 0,
      _stridePhase: 0,
      _lastAttackKey: '',
      _attackRepeatCount: 0,
      camera: null
    });
    this.dropXs = new Float32Array(3);
    this.friendlyTargets = [];
  }

  getActionRenderPhase() {
    if (!this.stateDuration || this.stateDuration <= 0) return 0;
    return clamp(1 - this.stateTimer / this.stateDuration, 0, 1);
  }

  update(dt, groundY, player, sketchBlocks, camera, platforms = [], enemies = [], friendlyTargets = []) {
    if (this.isDead) return;
    const safeDt = clamp(Number(dt) || 0, 0, 0.05);
    this.animTimer += safeDt;
    this.groundY = groundY;
    this.camera = camera || this.camera;
    this.friendlyTargets = friendlyTargets;
    this._targetPlayer = player || null;

    if (this.phase === 1 && this.hp <= this.maxHp * 0.5) {
      this.phase = 2;
      this.isAwakened = true;
      this.state = 'phase_shift';
      this.stateDuration = this.stateTimer = 0.85;
      this.vx = 0;
      audio.playAwakening?.();
      camera?.addShake?.(0.6);
      particles.addShockwave(this.x, this.y - 68, 280, '#06b6d4', 12);
      particles.addTextBanner(this.x, this.y - 145, '🔊 WIDE AWAKE // VOLUME MAX! 🔊', '#22d3ee');
      speech.triggerNamedBanter('boss_light_sleeper_phase', { anchor: this });
    }

    this.hurtTimer = Math.max(0, this.hurtTimer - safeDt);
    this.isHurt = this.hurtTimer > 0;
    this.freezeTimer = Math.max(0, this.freezeTimer - safeDt);
    this.stunTimer = Math.max(0, this.stunTimer - safeDt);

    const stepDt = safeDt * (this.freezeTimer > 0 ? 0.68 : 1);
    if (this.stunTimer > 0 && this.state !== 'phase_shift') {
      this.vx = 0;
    } else {
      this.updateAI(stepDt, player, camera);
    }

    if (this.state !== 'charge_active') {
      this.x += this.vx * stepDt;
    }
    this.y = groundY;
    this.isGrounded = true;
    this.x = clamp(this.x, LEFT, RIGHT);
    this.pose = Math.abs(this.vx) > 15 || this.state === 'charge_active' ? 'zombie_walk' : 'idle';
  }

  _faceTargetX(targetX, playerY) {
    const dx = targetX - this.x;
    if (Math.abs(dx) < 28 && playerY < this.groundY - 40) return;
    if (Math.abs(dx) >= FACING_DEADZONE) this.facing = dx >= 0 ? 1 : -1;
  }

  updateAI(dt, player, camera) {
    const flinch = stepBossFlinch(this, dt, 9);

    if (!player || player.isDead) {
      this.sniffing = false;
      this.sniffTimer = 0;
      this.vx = dampVx(this.vx, flinch, 4.0, dt);
      return;
    }

    if (!this._noiseInitialized) {
      if (this.lastNoiseX === this.x) {
        this.lastNoiseX = player.x;
      }
      this._noiseInitialized = true;
    }

    const pVx = Math.abs(player.vx || 0);
    const pVy = player.vy || 0;
    const pAirborne = player.isGrounded === false || player.grounded === false || (player.y || 0) < this.groundY - 12 || pVy < -80;
    const pAttacking = Boolean(player.isAttacking) || (player.attackTimer || 0) > 0;
    if (pVx > 90 || pAirborne || pAttacking) {
      this.lastNoiseX = player.x;
    }

    const dx = player.x - this.x;
    if (this.state === 'recovery') {
      this._faceTargetX(player.x, player.y || 0);
      this.actionKind = null;
    }

    switch (this.state) {
      case 'idle': {
        this.actionKind = null;
        this.actionCooldown -= dt;

        if (this.sniffing) {
          this.sniffTimer -= dt;
          if (this.sniffTimer <= 0.32 && !this._sniffRefreshed) {
            this.lastNoiseX = player.x;
            this._sniffRefreshed = true;
          }
          if (this.sniffTimer <= 0) {
            this.sniffing = false;
            this.sniffTimer = 0;
            this.lastNoiseX = player.x;
            this._sniffCooldown = 4.5 + ((this.attackIndex % 3) * 0.45);
          }
        } else {
          this._sniffCooldown -= dt;
          if (this._sniffCooldown <= 0) {
            this.sniffing = true;
            this.sniffTimer = 0.65;
            this._sniffRefreshed = false;
          }
        }

        this._faceTargetX(this.lastNoiseX, player.y || 0);
        const noiseDx = this.lastNoiseX - this.x;
        const absNoiseDx = Math.abs(noiseDx);
        const stalkSpeed = this.phase === 2 ? 128 : 98;
        let targetVx = 0;
        if (!this.sniffing) {
          if (Math.abs(dx) < 28 && (player.y || 0) < this.groundY - 40) {
            targetVx = 0;
          } else if (absNoiseDx > 170) {
            this._stridePhase += dt * 5.2;
            targetVx = this.facing * stalkSpeed * stridePulse(this._stridePhase, 0.55, 1.15, 1.4);
          } else if (Math.abs(dx) < 85 && absNoiseDx < 120) {
            this._stridePhase += dt * 4.0;
            targetVx = -this.facing * 55;
          }
        }
        this.vx = dampVx(this.vx, targetVx + flinch, 4.0, dt);

        if (this.actionCooldown <= 0) {
          this.sniffing = false;
          this.sniffTimer = 0;
          let moveKey;
          if (this.attackIndex < 3) {
            moveKey = _SLEEPER_KEYS[this.attackIndex];
            this._lastAttackKey = moveKey;
            this._attackRepeatCount = 1;
          } else {
            const adx = Math.abs(dx);
            if (adx < 180) {
              _SLEEPER_WEIGHTS[0] = 0.15;
              _SLEEPER_WEIGHTS[1] = 0.60;
              _SLEEPER_WEIGHTS[2] = 0.25;
            } else if (adx <= 360) {
              _SLEEPER_WEIGHTS[0] = 0.40;
              _SLEEPER_WEIGHTS[1] = 0.25;
              _SLEEPER_WEIGHTS[2] = 0.35;
            } else {
              _SLEEPER_WEIGHTS[0] = 0.55;
              _SLEEPER_WEIGHTS[1] = 0.10;
              _SLEEPER_WEIGHTS[2] = 0.35;
            }
            moveKey = pickBossAttack(this, _SLEEPER_WEIGHTS, _SLEEPER_KEYS);
          }
          this.attackIndex++;
          if (moveKey === 'sonic') this.startSonicBoom(player, camera);
          else if (moveKey === 'slam') this.startSeismicSlam(player, camera);
          else this.startCharge(player, camera);
        }
        break;
      }
      case 'phase_shift': {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) this.recover(0.5);
        break;
      }
      case 'sonic_windup': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'sleeper_sonic';
        if (this.stateTimer <= 0) {
          this.state = 'sonic_active';
          this.stateDuration = this.stateTimer = 0.46;
          this.sonicResolved = false;
        }
        break;
      }
      case 'sonic_active': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'sleeper_sonic';
        if (!this.sonicResolved && this.stateTimer <= 0.28) {
          this.resolveSonicBoom(player, camera);
        }
        if (this.stateTimer <= 0) {
          this.recover(this.phase === 2 ? 0.48 : 0.66);
        }
        break;
      }
      case 'slam_windup': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'sleeper_slam';
        if (this.stateTimer <= 0) {
          this.state = 'slam_active';
          this.stateDuration = this.stateTimer = 0.4;
          this.dropResolved = false;
        }
        break;
      }
      case 'slam_active': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'sleeper_slam';
        if (!this.dropResolved && this.stateTimer <= 0.22) {
          this.resolveSeismicSlam(player, camera);
        }
        if (this.stateTimer <= 0) {
          this.recover(this.phase === 2 ? 0.5 : 0.68);
        }
        break;
      }
      case 'charge_windup': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'sleeper_charge';
        if (this.stateTimer <= 0) {
          this.state = 'charge_active';
          this.stateDuration = this.stateTimer = this.phase === 2 ? 0.44 : 0.54;
          this.rollStartX = this.x;
          audio.playBruteStomp?.();
          camera?.addShake?.(0.28);
        }
        break;
      }
      case 'charge_active': {
        this.stateTimer -= dt;
        this.actionKind = 'sleeper_charge';
        const progress = clamp(1 - this.stateTimer / this.stateDuration, 0, 1);
        const eased = progress * progress * (3 - 2 * progress);
        this.x = this.rollStartX + (this.rollTargetX - this.rollStartX) * eased;

        if (!this.attackHit && canHitPlayer(player)) {
          const inX = Math.abs(player.x - this.x) < this.radius + (player.radius || 20) + 18;
          const inY = Math.abs(player.y - this.groundY) < 95;
          const inZ = Math.abs((player.z || 0) - (this.z || 0)) <= 165;
          if (inX && inY && inZ) {
            this.attackHit = true;
            player._pendingDamageCause = 'The Second Coming was crushed by The Light Sleeper';
            player.takeDamage(this.phase === 2 ? 32 : 26, this.rollDirection, 580);
            particles.createHitSparks(player.x, player.y - 38, 12, '#22d3ee');
          }
        }
        if (this.stateTimer <= 0) {
          particles.addShockwave(this.x, this.groundY - 18, 135, '#06b6d4', 9);
          camera?.addShake?.(0.26);
          this.recover(this.phase === 2 ? 0.48 : 0.64);
        }
        break;
      }
      case 'recovery': {
        this.stateTimer -= dt;
        this.sniffing = false;
        this.sniffTimer = 0;
        this.vx = dampVx(this.vx, flinch, 6.0, dt);
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.actionCooldown = this.phase === 2 ? 0.36 : 0.55;
        }
        break;
      }
      default:
        this.state = 'idle';
    }
  }

  startSonicBoom(player, camera) {
    this.state = 'sonic_windup';
    this.actionKind = 'sleeper_sonic';
    this.stateDuration = this.stateTimer = this.phase === 2 ? 0.54 : 0.68;
    this.facing = player.x >= this.x ? 1 : -1;
    this.sonicResolved = false;
    audio.playDoomLaserCharge?.();
    speech.spawnBubble(this.x, this.y - 125, '*ROOOAR!*\nSONIC BOOM!', 'lightSleeper:sonic', 1.25, {
      anchor: this,
      cooldownMs: 2400
    });
    camera?.addShake?.(0.2);
  }

  resolveSonicBoom(player, camera) {
    this.sonicResolved = true;
    const beamRange = 760;
    for (let i = 1; i <= 4; i++) {
      const rx = clamp(this.x + this.facing * (i * 175), LEFT + 30, RIGHT - 30);
      particles.addShockwave(rx, this.groundY - 62, 85 + i * 16, '#22d3ee', 8);
      particles.createHitSparks(rx, this.groundY - 62, 8, '#67e8f9');
    }
    if (canHitPlayer(player)) {
      const relX = (player.x - this.x) * this.facing;
      const inX = relX >= -25 && relX <= beamRange;
      const inY = player.y >= this.groundY - 175 && player.y <= this.groundY + 45;
      const inZ = Math.abs((player.z || 0) - (this.z || 0)) <= 185;
      if (inX && inY && inZ) {
        player._pendingDamageCause = "The Second Coming was obliterated by The Light Sleeper's Sonic Boom";
        player.takeDamage(this.phase === 2 ? 34 : 28, this.facing, 620);
        particles.createHitSparks(player.x, player.y - 40, 14, '#67e8f9');
      }
    }
    audio.playFinisherImpact?.();
    camera?.addShake?.(0.42);
  }

  startSeismicSlam(player, camera) {
    this.state = 'slam_windup';
    this.actionKind = 'sleeper_slam';
    this.stateDuration = this.stateTimer = this.phase === 2 ? 0.52 : 0.64;
    const base = clamp(player.x, LEFT + 80, RIGHT - 80);
    this.dropXs[0] = base;
    this.dropXs[1] = clamp(base - 165, LEFT + 60, RIGHT - 60);
    this.dropXs[2] = clamp(base + 165, LEFT + 60, RIGHT - 60);
    this.dropResolved = false;
    speech.spawnBubble(this.x, this.y - 125, '*THUMP! THUMP!*\nSLAM!', 'lightSleeper:slam', 1.2, {
      anchor: this,
      cooldownMs: 2400
    });
    camera?.addShake?.(0.18);
  }

  resolveSeismicSlam(player, camera) {
    this.dropResolved = true;
    const blastRadius = 76;
    for (let i = 0; i < this.dropXs.length; i++) {
      const bx = this.dropXs[i];
      particles.addShockwave(bx, this.groundY - 14, 105, '#06b6d4', 9);
      particles.createHitSparks(bx, this.groundY - 26, 12, '#67e8f9');
    }
    if (canHitPlayer(player) && Math.abs(player.y - this.groundY) < 82) {
      const inZ = Math.abs((player.z || 0) - (this.z || 0)) <= 185;
      if (inZ) {
        for (const bx of this.dropXs) {
          if (Math.abs(player.x - bx) < blastRadius + (player.radius || 20)) {
            player._pendingDamageCause = "The Second Coming was flattened by The Light Sleeper's Pillow";
            player.takeDamage(this.phase === 2 ? 30 : 24, player.x >= bx ? 1 : -1, 480);
            break;
          }
        }
      }
    }
    audio.playBruteStomp?.();
    camera?.addShake?.(0.38);
  }

  startCharge(player, camera) {
    this.state = 'charge_windup';
    this.actionKind = 'sleeper_charge';
    this.stateDuration = this.stateTimer = this.phase === 2 ? 0.46 : 0.58;
    this.rollStartX = this.x;
    this.rollDirection = player.x >= this.x ? 1 : -1;
    this.facing = this.rollDirection;
    this.rollTargetX = clamp(player.x + this.rollDirection * 260, LEFT + 60, RIGHT - 60);
    if (Math.abs(this.rollTargetX - this.x) < 240) {
      this.rollTargetX = clamp(player.x - this.rollDirection * 360, LEFT + 60, RIGHT - 60);
      this.rollDirection = Math.sign(this.rollTargetX - this.x) || 1;
      this.facing = this.rollDirection;
    }
    this.attackHit = false;
    speech.spawnBubble(this.x, this.y - 125, '*SNRK...*\nI HEAR YOU.', 'lightSleeper:charge', 1.2, {
      anchor: this,
      cooldownMs: 2400
    });
    camera?.addShake?.(0.16);
  }

  recover(duration) {
    this.state = 'recovery';
    this.stateDuration = this.stateTimer = duration;
    this.actionKind = null;
    this.vx = 0;
  }

  applyFreeze(duration = 4) {
    if (this.isDead) return false;
    this.freezeTimer = Math.max(this.freezeTimer, Math.min(0.75, duration * 0.18));
    return true;
  }

  applyStun(duration = 3) {
    if (this.isDead) return false;
    this.stunTimer = Math.max(this.stunTimer, Math.min(0.45, duration * 0.15));
    return true;
  }

  takeDamage(amount, knockbackDir = 1, knockbackPower = 200, isCrit = false) {
    if (this.isDead || !Number.isFinite(amount) || amount <= 0) return 0;
    const applied = Math.max(1, Math.round(amount));
    this.hp = Math.max(0, this.hp - applied);
    this.hurtTimer = 0.14;
    this.isHurt = true;
    if (this._targetPlayer && Number.isFinite(this._targetPlayer.x)) {
      this.lastNoiseX = this._targetPlayer.x;
    }
    const flinched = triggerBossFlinch(this, knockbackDir, knockbackPower, amount, isCrit, {
      maxVx: 130,
      interruptible: this.state === 'idle' || this.state === 'recovery'
    });
    if (flinched) {
      this.vx = this.flinchVx;
    } else if (this.state !== 'charge_active' && this.state !== 'phase_shift') {
      this.vx += knockbackDir * Math.min(95, knockbackPower * 0.16);
    }
    particles.addDamageText(this.x, this.y - 125, applied, isCrit);
    particles.createHitSparks(this.x, this.y - 75, isCrit ? 12 : 7, '#22d3ee');
    audio.playPunch?.(isCrit ? 'heavy' : 'light');
    if (this.hp <= 0) this.die();
    return applied;
  }

  die() {
    if (this.isDead) return;
    this.isDead = true;
    this.hp = 0;
    this.vx = 0;
    this.state = 'defeated';
    combat.registerKill(this);
    audio.playFinisherImpact?.();
    speech.triggerNamedBanter('boss_light_sleeper_defeat', { anchor: this });
    this.camera?.addShake?.(0.75);
    particles.emitBossExplosion({
      x: this.x,
      y: this.y - 68,
      bodyY: this.y,
      groundY: this.groundY,
      color: '#06b6d4',
      accent: '#d6d3c4',
      radius: 225,
      stickFigure: false,
      seed: 0x9c20
    });
  }

  draw() {}
}

// ============================================================================
// 4. OLD TOCK BOSS (Stage 22: Thyme Garden, stops when you look)
// ============================================================================
const _TOCK_KEYS = ['blink', 'roots', 'surge'];
const _TOCK_WEIGHTS = [1, 1, 1];

export class OldTockBoss {
  constructor(x, y) {
    Object.assign(this, {
      x,
      y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      groundY: y,
      type: 'old_tock',
      name: 'OLD TOCK',
      hookClass: 'anchor',
      speechOffsetY: -200,
      bannerOffsetY: -226,
      isBoss: true,
      isDead: false,
      isGrounded: true,
      isHurt: false,
      isAwakened: false,
      isObserved: false,
      maxHp: 2700,
      hp: 2700,
      radius: 44,
      height: 136,
      color: '#f97316',
      inkReward: 600,
      scoreReward: 11500,
      phase: 1,
      pose: 'idle',
      state: 'idle',
      stateTimer: 0,
      stateDuration: 0,
      actionCooldown: 1.05,
      actionKind: null,
      attackIndex: 0,
      attackHit: false,
      surgeResolved: false,
      dropResolved: false,
      animTimer: 0,
      hurtTimer: 0,
      freezeTimer: 0,
      stunTimer: 0,
      facing: -1,
      rollStartX: x,
      rollTargetX: x,
      rollDirection: -1,
      flinchTimer: 0,
      flinchVx: 0,
      _flinchCooldown: 0,
      _ratchetTimer: 0,
      _inRatchetBurst: false,
      _lastAttackKey: '',
      _attackRepeatCount: 0,
      camera: null
    });
    this.dropXs = new Float32Array(3);
    this.friendlyTargets = [];
  }

  getActionRenderPhase() {
    if (!this.stateDuration || this.stateDuration <= 0) return 0;
    return clamp(1 - this.stateTimer / this.stateDuration, 0, 1);
  }

  checkPlayerGaze(player) {
    if (!player || player.isDead) return false;
    const dx = this.x - player.x;
    if (Math.abs(dx) < 12) return true;
    const playerFacing = Math.sign(player.facing || 1) || 1;
    return Math.sign(dx) === playerFacing;
  }

  update(dt, groundY, player, sketchBlocks, camera, platforms = [], enemies = [], friendlyTargets = []) {
    if (this.isDead) return;
    const safeDt = clamp(Number(dt) || 0, 0, 0.05);
    this.animTimer += safeDt;
    this.groundY = groundY;
    this.camera = camera || this.camera;
    this.friendlyTargets = friendlyTargets;

    if (this.phase === 1 && this.hp <= this.maxHp * 0.5) {
      this.phase = 2;
      this.isAwakened = true;
      this.isObserved = false;
      this.state = 'phase_shift';
      this.actionKind = 'tock_surge';
      this.stateDuration = this.stateTimer = 0.85;
      this.vx = 0;
      audio.playAwakening?.();
      camera?.addShake?.(0.58);
      particles.addShockwave(this.x, this.y - 68, 270, '#f97316', 12);
      particles.addTextBanner(this.x, this.y - 145, '🔶 OLD TOCK // OVERTIME! 🔶', '#fb923c');
      speech.triggerNamedBanter('boss_old_tock_phase', { anchor: this });
    }

    this.hurtTimer = Math.max(0, this.hurtTimer - safeDt);
    this.isHurt = this.hurtTimer > 0;
    this.freezeTimer = Math.max(0, this.freezeTimer - safeDt);
    this.stunTimer = Math.max(0, this.stunTimer - safeDt);

    const stepDt = safeDt * (this.freezeTimer > 0 ? 0.68 : 1);
    if (this.stunTimer > 0 && this.state !== 'phase_shift') {
      this.vx = 0;
    } else {
      this.updateAI(stepDt, player, camera);
    }

    if (this.state !== 'blink_active') {
      this.x += this.vx * stepDt;
    }
    this.y = groundY;
    this.isGrounded = true;
    this.x = clamp(this.x, LEFT, RIGHT);
    if (this.actionKind === 'tock_statue') {
      this.pose = 'idle';
    } else {
      this.pose = Math.abs(this.vx) > 15 || this.state === 'blink_active' ? 'zombie_walk' : 'idle';
    }
  }

  _faceTarget(player) {
    const dx = player.x - this.x;
    if (Math.abs(dx) < 28 && (player.y || 0) < this.groundY - 40) return;
    if (Math.abs(dx) >= FACING_DEADZONE) this.facing = dx >= 0 ? 1 : -1;
  }

  updateAI(dt, player, camera) {
    const flinch = stepBossFlinch(this, dt, 9);

    if (!player || player.isDead) {
      this.vx = dampVx(this.vx, flinch, 8.0, dt);
      this.isObserved = false;
      this._inRatchetBurst = false;
      return;
    }
    const dx = player.x - this.x;
    if (this.state === 'recovery') {
      this._faceTarget(player);
      this.actionKind = null;
      this.isObserved = false;
      this._inRatchetBurst = false;
    }

    switch (this.state) {
      case 'idle': {
        this.isObserved = this.checkPlayerGaze(player);

        if (this.isObserved) {
          // Gaze-Freeze ("Don't Blink"): freezes into a stopped clock when watched (facing locked)!
          this.vx = 0;
          this.vz = 0;
          this.flinchTimer = 0;
          this.flinchVx = 0;
          this._ratchetTimer = 0;
          this._inRatchetBurst = false;
          this.actionKind = 'tock_statue';
          this.actionCooldown -= dt * 0.75;
        } else {
          // Unobserved: stalks rapidly with jerky wooden puppet ratchet bursts!
          this._faceTarget(player);
          this.actionKind = null;
          this.actionCooldown -= dt * 1.15;
          const stalkSpeed = this.phase === 2 ? 320 : 255;
          const adx = Math.abs(dx);
          if (adx > 95) {
            const cycle = this._ratchetTimer % 0.32;
            const inBurst = cycle < 0.18;
            this._ratchetTimer += dt;
            if (inBurst) {
              const targetVx = this.facing * stalkSpeed * 1.15;
              if (!this._inRatchetBurst && flinch === 0) {
                this.vx = targetVx;
              } else {
                this.vx = dampVx(this.vx, targetVx + flinch, 18, dt);
              }
              this._inRatchetBurst = true;
            } else {
              this._inRatchetBurst = false;
              const targetVx = this.facing * stalkSpeed * 0.2;
              this.vx = dampVx(this.vx, targetVx + flinch, 18, dt);
            }
          } else if (adx < 55) {
            this._inRatchetBurst = false;
            this._ratchetTimer = 0;
            this.vx = dampVx(this.vx, -this.facing * 65 + flinch, 10, dt);
          } else {
            this._inRatchetBurst = false;
            this._ratchetTimer = 0;
            this.vx = dampVx(this.vx, flinch, 10, dt);
          }
        }

        if (this.actionCooldown <= 0) {
          this.isObserved = false;
          this._inRatchetBurst = false;
          let moveKey;
          if (this.attackIndex < 3) {
            moveKey = _TOCK_KEYS[this.attackIndex];
            this._lastAttackKey = moveKey;
            this._attackRepeatCount = 1;
          } else {
            const adx = Math.abs(dx);
            if (adx < 160) {
              _TOCK_WEIGHTS[0] = 0.15;
              _TOCK_WEIGHTS[1] = 0.25;
              _TOCK_WEIGHTS[2] = 0.60;
            } else if (adx <= 320) {
              _TOCK_WEIGHTS[0] = 0.35;
              _TOCK_WEIGHTS[1] = 0.45;
              _TOCK_WEIGHTS[2] = 0.20;
            } else {
              _TOCK_WEIGHTS[0] = 0.60;
              _TOCK_WEIGHTS[1] = 0.30;
              _TOCK_WEIGHTS[2] = 0.10;
            }
            moveKey = pickBossAttack(this, _TOCK_WEIGHTS, _TOCK_KEYS);
          }
          this.attackIndex++;
          if (moveKey === 'blink') this.startBlinkAmbush(player, camera);
          else if (moveKey === 'roots') this.startRootSnare(player, camera);
          else this.startHeartSurge(player, camera);
        }
        break;
      }
      case 'phase_shift': {
        this.stateTimer -= dt;
        this.actionKind = 'tock_surge';
        if (this.stateTimer <= 0) this.recover(0.5);
        break;
      }
      case 'blink_windup': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'tock_blink';
        if (this.stateTimer <= 0) {
          this.state = 'blink_active';
          this.stateDuration = this.stateTimer = this.phase === 2 ? 0.34 : 0.42;
          this.rollStartX = this.x;
          particles.createHitSparks(this.x, this.groundY - 68, 10, '#cbd5e1');
          particles.createHitSparks(this.x, this.groundY - 72, 8, '#f97316');
          audio.playBruteStomp?.();
          camera?.addShake?.(0.24);
        }
        break;
      }
      case 'blink_active': {
        this.stateTimer -= dt;
        this.actionKind = 'tock_blink';
        const progress = clamp(1 - this.stateTimer / this.stateDuration, 0, 1);
        const eased = progress * progress * (3 - 2 * progress);
        this.x = this.rollStartX + (this.rollTargetX - this.rollStartX) * eased;

        if (!this.attackHit && canHitPlayer(player)) {
          const inX = Math.abs(player.x - this.x) < this.radius + (player.radius || 20) + 22;
          const inY = Math.abs(player.y - this.groundY) < 95;
          const inZ = Math.abs((player.z || 0) - (this.z || 0)) <= 170;
          if (inX && inY && inZ) {
            this.attackHit = true;
            player._pendingDamageCause = 'The Second Coming blinked and was ambushed by Old Tock';
            player.takeDamage(this.phase === 2 ? 32 : 26, this.rollDirection, 540);
            particles.createHitSparks(player.x, player.y - 38, 12, '#f97316');
          }
        }
        if (this.stateTimer <= 0) {
          particles.addShockwave(this.x, this.groundY - 16, 125, '#f97316', 8);
          camera?.addShake?.(0.24);
          this.recover(this.phase === 2 ? 0.46 : 0.62);
        }
        break;
      }
      case 'roots_windup': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'tock_roots';
        if (this.stateTimer <= 0) {
          this.state = 'roots_active';
          this.stateDuration = this.stateTimer = 0.4;
          this.dropResolved = false;
        }
        break;
      }
      case 'roots_active': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'tock_roots';
        if (!this.dropResolved && this.stateTimer <= 0.22) {
          this.resolveRootSnare(player, camera);
        }
        if (this.stateTimer <= 0) {
          this.recover(this.phase === 2 ? 0.48 : 0.65);
        }
        break;
      }
      case 'surge_windup': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'tock_surge';
        if (this.stateTimer <= 0) {
          this.state = 'surge_active';
          this.stateDuration = this.stateTimer = 0.44;
          this.surgeResolved = false;
        }
        break;
      }
      case 'surge_active': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'tock_surge';
        if (!this.surgeResolved && this.stateTimer <= 0.26) {
          this.resolveHeartSurge(player, camera);
        }
        if (this.stateTimer <= 0) {
          this.recover(this.phase === 2 ? 0.5 : 0.68);
        }
        break;
      }
      case 'recovery': {
        this.stateTimer -= dt;
        this.vx = dampVx(this.vx, flinch, 8.0, dt);
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.actionCooldown = this.phase === 2 ? 0.42 : 0.64;
        }
        break;
      }
      default:
        this.state = 'idle';
    }
  }

  startBlinkAmbush(player, camera) {
    this.state = 'blink_windup';
    this.actionKind = 'tock_blink';
    this.stateDuration = this.stateTimer = this.phase === 2 ? 0.54 : 0.58;
    this.rollStartX = this.x;
    this.rollDirection = player.x >= this.x ? 1 : -1;
    this.facing = this.rollDirection;
    this.rollTargetX = clamp(player.x + this.rollDirection * 140, LEFT + 60, RIGHT - 60);
    if (Math.abs(this.rollTargetX - this.x) < 180) {
      this.rollTargetX = clamp(player.x - this.rollDirection * 260, LEFT + 60, RIGHT - 60);
      this.rollDirection = Math.sign(this.rollTargetX - this.x) || 1;
      this.facing = this.rollDirection;
    }
    this.attackHit = false;
    speech.spawnBubble(this.x, this.y - 126, '*TICK...*\nYOU BLINKED.', 'oldTock:blink', 1.2, {
      anchor: this,
      cooldownMs: 2400
    });
    camera?.addShake?.(0.16);
  }

  startRootSnare(player, camera) {
    this.state = 'roots_windup';
    this.actionKind = 'tock_roots';
    this.stateDuration = this.stateTimer = this.phase === 2 ? 0.5 : 0.62;
    const base = clamp(player.x, LEFT + 80, RIGHT - 80);
    this.dropXs[0] = base;
    this.dropXs[1] = clamp(base - 160, LEFT + 60, RIGHT - 60);
    this.dropXs[2] = clamp(base + 160, LEFT + 60, RIGHT - 60);
    this.dropResolved = false;
    speech.spawnBubble(this.x, this.y - 126, '*TOCK...*\nROOTS, HOLD!', 'oldTock:roots', 1.2, {
      anchor: this,
      cooldownMs: 2400
    });
    camera?.addShake?.(0.18);
  }

  resolveRootSnare(player, camera) {
    this.dropResolved = true;
    const blastRadius = 76;
    for (let i = 0; i < this.dropXs.length; i++) {
      const bx = this.dropXs[i];
      particles.addShockwave(bx, this.groundY - 14, 102, '#f97316', 9);
      particles.createHitSparks(bx, this.groundY - 26, 12, '#cbd5e1');
    }
    if (canHitPlayer(player) && Math.abs(player.y - this.groundY) < 82) {
      const inZ = Math.abs((player.z || 0) - (this.z || 0)) <= 185;
      if (inZ) {
        for (const bx of this.dropXs) {
          if (Math.abs(player.x - bx) < blastRadius + (player.radius || 20)) {
            player._pendingDamageCause = "The Second Coming was snared by Old Tock's roots";
            player.takeDamage(this.phase === 2 ? 30 : 24, player.x >= bx ? 1 : -1, 470);
            break;
          }
        }
      }
    }
    audio.playBruteStomp?.();
    camera?.addShake?.(0.36);
  }

  startHeartSurge(player, camera) {
    this.state = 'surge_windup';
    this.actionKind = 'tock_surge';
    this.stateDuration = this.stateTimer = this.phase === 2 ? 0.52 : 0.65;
    this.facing = player.x >= this.x ? 1 : -1;
    this.surgeResolved = false;
    audio.playDoomLaserCharge?.();
    speech.spawnBubble(this.x, this.y - 126, '*BONG!*\nHEARTWOOD, BURN!', 'oldTock:surge', 1.25, {
      anchor: this,
      cooldownMs: 2400
    });
    camera?.addShake?.(0.2);
  }

  resolveHeartSurge(player, camera) {
    this.surgeResolved = true;
    particles.addShockwave(this.x, this.groundY - 64, 155, '#f97316', 10);
    particles.addShockwave(0, this.groundY - 110, 120, '#fb923c', 7);
    particles.createHitSparks(this.x, this.groundY - 68, 12, '#fde047');

    projectiles.spawnSpit?.(this.x + this.facing * 26, this.y - 72, player.x, player.y - 36);
    const p1 = projectiles.projectiles?.[projectiles.projectiles.length - 1];
    if (p1) p1.deathCause = "The Second Coming was struck by Old Tock's Amber Bolt";
    if (this.phase === 2) {
      projectiles.spawnSpit?.(this.x + this.facing * 26, this.y - 96, player.x + this.facing * 90, player.y - 64);
      const p2 = projectiles.projectiles?.[projectiles.projectiles.length - 1];
      if (p2) p2.deathCause = "The Second Coming was struck by Old Tock's Amber Bolt";
    }

    if (canHitPlayer(player)) {
      const inX = Math.abs(player.x - this.x) < 145;
      const inY = Math.abs(player.y - this.groundY) < 95;
      const inZ = Math.abs((player.z || 0) - (this.z || 0)) <= 185;
      if (inX && inY && inZ) {
        player._pendingDamageCause = "The Second Coming was overwhelmed by Old Tock's Heart Surge";
        player.takeDamage(this.phase === 2 ? 31 : 25, this.facing, 520);
        particles.createHitSparks(player.x, player.y - 38, 12, '#f97316');
      }
    }
    audio.playFinisherImpact?.();
    camera?.addShake?.(0.38);
  }

  recover(duration) {
    this.state = 'recovery';
    this.stateDuration = this.stateTimer = duration;
    this.actionKind = null;
    this.isObserved = false;
    this.vx = 0;
  }

  applyFreeze(duration = 4) {
    if (this.isDead) return false;
    this.freezeTimer = Math.max(this.freezeTimer, Math.min(0.75, duration * 0.18));
    return true;
  }

  applyStun(duration = 3) {
    if (this.isDead) return false;
    this.stunTimer = Math.max(this.stunTimer, Math.min(0.45, duration * 0.15));
    return true;
  }

  takeDamage(amount, knockbackDir = 1, knockbackPower = 200, isCrit = false) {
    if (this.isDead || !Number.isFinite(amount) || amount <= 0) return 0;
    const barkScale = this.actionKind === 'tock_statue' && !isCrit ? 0.65 : 1;
    const applied = Math.max(1, Math.round(amount * barkScale));
    this.hp = Math.max(0, this.hp - applied);
    this.hurtTimer = 0.16;
    this.isHurt = true;
    const canFlinch = !this.isObserved && this.actionKind !== 'tock_statue';
    const flinched = canFlinch && triggerBossFlinch(this, knockbackDir, knockbackPower, amount, isCrit, {
      maxVx: 135,
      interruptible: this.state === 'idle' || this.state === 'recovery'
    });
    if (flinched) {
      this.vx = this.flinchVx;
    } else if (canFlinch && this.state !== 'blink_active' && this.state !== 'phase_shift') {
      this.vx += knockbackDir * Math.min(90, knockbackPower * 0.15);
    }
    particles.addDamageText(this.x, this.y - 126, applied, isCrit);
    particles.createHitSparks(this.x, this.y - 78, isCrit ? 12 : 7, '#f97316');
    audio.playPunch?.(isCrit ? 'heavy' : 'light');
    if (this.hp <= 0) this.die();
    return applied;
  }

  die() {
    if (this.isDead) return;
    this.isDead = true;
    this.hp = 0;
    this.vx = 0;
    this.isObserved = false;
    this.state = 'defeated';
    combat.registerKill(this);
    audio.playFinisherImpact?.();
    speech.triggerNamedBanter('boss_old_tock_defeat', { anchor: this });
    this.camera?.addShake?.(0.75);
    particles.emitBossExplosion({
      x: this.x,
      y: this.y - 68,
      bodyY: this.y,
      groundY: this.groundY,
      color: '#f97316',
      accent: '#cbd5e1',
      radius: 225,
      stickFigure: false,
      seed: 0xc2ea
    });
  }

  draw() {}
}

// ============================================================================
// 4b. THE LONG ERROR BOSS (Stage 26: The Spillover)
//     Towering 4-armed frozen window born when the counter ran over.
//     Zero Three.js — shared by both 2D Canvas and 3D Voxel editions.
// ============================================================================
const _ERROR_KEYS = ['blink', 'chunks', 'scream'];
const _ERROR_WEIGHTS = [1, 1, 1];

export class LongErrorBoss {
  constructor(x, y) {
    Object.assign(this, {
      x,
      y,
      z: 0,
      vx: 0,
      vy: 0,
      groundY: y,
      type: 'long_error',
      name: 'THE LONG ERROR',
      hookClass: 'anchor',
      speechOffsetY: -202,
      bannerOffsetY: -232,
      isBoss: true,
      isDead: false,
      isGrounded: true,
      isHurt: false,
      isAwakened: false,
      maxHp: 3000,
      hp: 3000,
      radius: 44,
      height: 162,
      color: '#e879f9',
      inkReward: 650,
      scoreReward: 12500,
      phase: 1,
      pose: 'idle',
      state: 'idle',
      stateTimer: 0,
      stateDuration: 0,
      actionCooldown: 0.95,
      actionKind: null,
      attackIndex: 0,
      attackHit: false,
      dropResolved: false,
      screamResolved: false,
      jawOpen: 0,
      blinkAlpha: 1,
      glitchIntensity: 0.25,
      heldChunks: 3,
      pullRadius: 340,
      animTimer: 0,
      hurtTimer: 0,
      freezeTimer: 0,
      stunTimer: 0,
      facing: -1,
      rollStartX: x,
      rollTargetX: x,
      rollDirection: -1,
      afterimageX: x,
      afterimageY: y,
      afterimageAlpha: 0,
      stareDwell: 0,
      stareCharge: 0,
      stareCooldown: 0,
      flinchTimer: 0,
      flinchVx: 0,
      _flinchCooldown: 0,
      _glitchStepCooldown: 0,
      _stridePhase: 0,
      _lastAttackKey: '',
      _attackRepeatCount: 0,
      camera: null
    });
    this.dropXs = new Float32Array(3);
    this.friendlyTargets = [];
  }

  getActionRenderPhase() {
    if (!this.stateDuration || this.stateDuration <= 0) return 0;
    return clamp(1 - this.stateTimer / this.stateDuration, 0, 1);
  }

  update(dt, groundY, player, sketchBlocks, camera, platforms = [], enemies = [], friendlyTargets = []) {
    if (this.isDead) return;
    const safeDt = clamp(Number(dt) || 0, 0, 0.05);
    this.animTimer += safeDt;
    this.groundY = groundY;
    this.camera = camera || this.camera;
    this.friendlyTargets = friendlyTargets;

    if (this.phase === 1 && this.hp <= this.maxHp * 0.5) {
      this.phase = 2;
      this.isAwakened = true;
      this.state = 'phase_shift';
      this.actionKind = 'error_scream';
      this.stateDuration = this.stateTimer = 0.85;
      this.vx = 0;
      this.blinkAlpha = 1;
      this.jawOpen = 1;
      this.glitchIntensity = 1;
      this.heldChunks = 3;
      audio.playAwakening?.();
      camera?.addShake?.(0.62);
      particles.addShockwave(this.x, this.y - 84, 290, '#e879f9', 12);
      particles.addShockwave(this.x, this.y - 84, 210, '#22d3ee', 8);
      particles.addTextBanner(this.x, this.y - 178, '👾 THE LONG ERROR // GLITCH OVERDRIVE! 👾', '#f0abfc');
      speech.triggerNamedBanter('boss_long_error_phase', { anchor: this });
    }

    this.hurtTimer = Math.max(0, this.hurtTimer - safeDt);
    this.isHurt = this.hurtTimer > 0;
    this.freezeTimer = Math.max(0, this.freezeTimer - safeDt);
    this.stunTimer = Math.max(0, this.stunTimer - safeDt);

    const stepDt = safeDt * (this.freezeTimer > 0 ? 0.68 : 1);
    if (this.stunTimer > 0 && this.state !== 'phase_shift') {
      this.vx = 0;
      this.blinkAlpha = 1;
    } else {
      this.updateAI(stepDt, player, camera);
    }

    if (this.state !== 'blink_swipe') {
      this.x += this.vx * stepDt;
    }
    this.y = groundY;
    this.isGrounded = true;
    this.x = clamp(this.x, LEFT, RIGHT);

    // Smooth visual envelope for jaw, opacity, and glitch intensity
    const baseGlitch = this.phase === 2 ? 0.6 : 0.25;
    const stareGlitch = this.state === 'idle' && this.stareCharge > 0 ? Math.max(baseGlitch, 0.55 + 0.35 * this.stareCharge) : baseGlitch;
    const activeGlitch = this.isHurt
      ? 1.0
      : (this.state === 'phase_shift' || this.state === 'blink_windup' || this.state === 'scream_attack'
        ? 0.95
        : (this.state.includes('windup') || this.state === 'blink_swipe' || this.state === 'chunk_slam' ? 0.72 : stareGlitch));
    this.glitchIntensity = easeToward(this.glitchIntensity, activeGlitch, 12, safeDt);

    const idleJaw = this.state === 'idle' && this.stareCharge > 0
      ? Math.max(0.6, this.phase === 2 ? 0.28 : 0.08)
      : (this.phase === 2 ? 0.28 : 0.08);
    const targetJaw = this.state === 'scream_windup'
      ? 0.5 + 0.5 * this.getActionRenderPhase()
      : (this.state === 'scream_attack' || this.state === 'phase_shift'
        ? 1.0
        : (this.state === 'blink_swipe' ? 0.85 : (this.isHurt ? 0.55 : idleJaw)));
    this.jawOpen = easeToward(this.jawOpen, targetJaw, 16, safeDt);

    if (this.state !== 'blink_windup') {
      this.blinkAlpha = Math.min(1, this.blinkAlpha + safeDt * 10);
    }

    this.pose = Math.abs(this.vx) > 15 || this.state === 'blink_swipe' ? 'zombie_walk' : 'idle';
  }

  _faceTarget(player) {
    const dx = player.x - this.x;
    // Wait without flipping facing when the player hovers straight overhead
    if (Math.abs(dx) < 28 && player.y < this.groundY - 40) return;
    if (Math.abs(dx) >= FACING_DEADZONE) this.facing = dx >= 0 ? 1 : -1;
  }

  updateAI(dt, player, camera) {
    this.afterimageAlpha = Math.max(0, this.afterimageAlpha - dt * 2.8);
    if (this._glitchStepCooldown > 0) {
      this._glitchStepCooldown = Math.max(0, this._glitchStepCooldown - dt);
    }
    if (this.stareCooldown > 0) {
      this.stareCooldown = Math.max(0, this.stareCooldown - dt);
    }
    const flinch = stepBossFlinch(this, dt, 9);

    if (!player || player.isDead) {
      this.vx = dampVx(this.vx, flinch, 6.5, dt);
      this.stareDwell = Math.max(0, this.stareDwell - dt * 2.5);
      this.stareCharge = Math.max(0, this.stareCharge - dt * 2.5);
      this.blinkAlpha = 1;
      return;
    }
    let dx = player.x - this.x;
    if (this.state !== 'idle') {
      this.stareCharge = Math.max(0, this.stareCharge - dt * 2.5);
    }

    switch (this.state) {
      case 'idle': {
        this._faceTarget(player);
        this.actionKind = null;
        this.blinkAlpha = 1;
        if (this.heldChunks < 3) this.heldChunks = 3;

        let adx = Math.abs(dx);
        if (this._glitchStepCooldown <= 0 && (adx > 290 || adx > 540)) {
          const isFar = adx > 540;
          this.afterimageX = this.x;
          this.afterimageY = this.y;
          this.afterimageAlpha = 0.85;
          const dirToPlayer = dx > 0 ? 1 : (dx < 0 ? -1 : this.facing);
          const desiredX = player.x - dirToPlayer * (isFar ? 230 : 190);
          this.x = clampGlitchStepTarget(
            this.x,
            player.x,
            desiredX,
            GLITCH_STEP_CLEARANCE,
            LEFT + 64,
            RIGHT - 64
          );
          this.facing = player.x >= this.x ? 1 : -1;
          this.vx *= 0.25;
          this._glitchStepCooldown = isFar ? 1.8 : 2.6;
          dx = player.x - this.x;
          adx = Math.abs(dx);
        }

        const stalkSpeed = this.phase === 2 ? 255 : 195;
        let targetVx = 0;
        if (adx < 28 && player.y < this.groundY - 40) {
          targetVx = 0;
        } else if (adx > 190) {
          this._stridePhase += dt * 7.2;
          targetVx = this.facing * stalkSpeed * stridePulse(this._stridePhase, 0.55, 1.15, 1.3);
        } else if (adx < 88) {
          this._stridePhase += dt * 4.5;
          targetVx = -this.facing * 75;
        }
        this.vx = dampVx(this.vx, targetVx + flinch, 6.5, dt);

        this.actionCooldown -= dt;

        if (
          isPlayerLookingAt(this, player, FACING_DEADZONE)
          && adx <= STARE_RANGE
          && Math.abs((player.y || 0) - this.y) < 90
        ) {
          this.stareDwell += dt;
          if (this.stareDwell >= STARE_DWELL && this.stareCooldown <= 0) {
            this.stareCharge = Math.min(1, this.stareCharge + dt * 2.8);
            this.glitchIntensity = Math.max(this.glitchIntensity, 0.55);
            this.jawOpen = Math.max(this.jawOpen, 0.6);
            this.actionCooldown -= dt * 0.9;
            if (this.actionCooldown <= 0 || this.stareCharge >= 1) {
              this.stareCooldown = STARE_COOLDOWN;
            }
          } else {
            this.stareCharge = Math.max(0, this.stareCharge - dt * 2.0);
          }
        } else {
          this.stareDwell = Math.max(0, this.stareDwell - dt * 2.5);
          this.stareCharge = Math.max(0, this.stareCharge - dt * 2.5);
        }

        if (this.actionCooldown <= 0) {
          this.stareDwell = 0;
          if (adx < 180) {
            _ERROR_WEIGHTS[0] = 0.15;
            _ERROR_WEIGHTS[1] = 0.30;
            _ERROR_WEIGHTS[2] = 0.55;
          } else if (adx <= 340) {
            _ERROR_WEIGHTS[0] = 0.35;
            _ERROR_WEIGHTS[1] = 0.45;
            _ERROR_WEIGHTS[2] = 0.20;
          } else {
            _ERROR_WEIGHTS[0] = 0.65;
            _ERROR_WEIGHTS[1] = 0.25;
            _ERROR_WEIGHTS[2] = 0.10;
          }
          const moveKey = pickBossAttack(this, _ERROR_WEIGHTS, _ERROR_KEYS);
          this.attackIndex++;
          if (moveKey === 'blink') this.startVoidBlink(player, camera);
          else if (moveKey === 'chunks') this.startChunkSlam(player, camera);
          else this.startRiftScream(player, camera);
        }
        break;
      }
      case 'phase_shift': {
        this.stateTimer -= dt;
        this.actionKind = 'error_scream';
        this.vx = 0;
        if (this.stateTimer <= 0) this.recover(0.45);
        break;
      }
      case 'blink_windup': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'error_blink';
        const p = this.getActionRenderPhase();
        // Rapid phase-out flicker before blinking behind target
        this.blinkAlpha = Math.max(0.15, 1 - p * 0.85 + Math.sin(this.animTimer * 48) * 0.08);
        if (this.stateTimer <= 0) {
          // Depart burst at old position, warp directly to rollTargetX
          particles.createHitSparks(this.x, this.groundY - 90, 12, '#e879f9');
          particles.createHitSparks(this.x, this.groundY - 70, 8, '#22d3ee');
          this.rollStartX = this.x;
          this.x = this.rollTargetX;
          this.facing = player.x >= this.x ? 1 : -1;
          this.rollDirection = this.facing;
          this.blinkAlpha = 1;
          this.jawOpen = 0.88;
          this.state = 'blink_swipe';
          this.stateDuration = this.stateTimer = this.phase === 2 ? 0.32 : 0.38;
          this.attackHit = false;
          particles.addShockwave(this.x, this.groundY - 64, 130, '#e879f9', 8);
          particles.createHitSparks(this.x, this.groundY - 90, 14, '#22d3ee');
          audio.playBruteStomp?.();
          camera?.addShake?.(0.28);
        }
        break;
      }
      case 'blink_swipe': {
        this.stateTimer -= dt;
        this.actionKind = 'error_blink';
        this.vx = 0;
        this.blinkAlpha = 1;

        if (!this.attackHit && canHitPlayer(player)) {
          const inX = Math.abs(player.x - this.x) < this.radius + (player.radius || 20) + 56;
          const inY = Math.abs(player.y - this.groundY) < 110;
          const inZ = Math.abs((player.z || 0) - (this.z || 0)) <= 170;
          if (inX && inY && inZ) {
            this.attackHit = true;
            const knockDir = player.x >= this.x ? 1 : -1;
            player._pendingDamageCause = "The Second Coming was ambushed by The Long Error's Void Blink";
            player.takeDamage(this.phase === 2 ? 31 : 25, knockDir, 520);
            particles.createHitSparks(player.x, player.y - 42, 14, '#e879f9');
            particles.createHitSparks(player.x, player.y - 42, 8, '#22d3ee');
          }
        }
        if (this.stateTimer <= 0) {
          this.recover(this.phase === 2 ? 0.44 : 0.6);
        }
        break;
      }
      case 'chunk_windup': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'error_chunks';
        this._faceTarget(player);
        this.heldChunks = 3;
        if (this.stateTimer <= 0) {
          this.state = 'chunk_slam';
          this.stateDuration = this.stateTimer = 0.42;
          this.dropResolved = false;
        }
        break;
      }
      case 'chunk_slam': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'error_chunks';
        if (!this.dropResolved && this.stateTimer <= 0.24) {
          this.resolveChunkSlam(player, camera);
        }
        if (this.stateTimer <= 0) {
          this.recover(this.phase === 2 ? 0.48 : 0.64);
        }
        break;
      }
      case 'scream_windup': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'error_scream';
        this._faceTarget(player);
        // Gentle void snatch pull (homage to abducting Green in AvM 38) — rolling or jumping breaks free!
        if (canHitPlayer(player) && Math.abs(player.y - this.groundY) < 24) {
          const distX = Math.abs(player.x - this.x);
          const inZ = Math.abs((player.z || 0) - (this.z || 0)) <= 190;
          if (inZ && distX > 72 && distX <= this.pullRadius) {
            const pullSpeed = this.phase === 2 ? 120 : 85;
            const toward = Math.sign(this.x - player.x) || 1;
            player.x = clamp(player.x + toward * pullSpeed * dt, LEFT + 24, RIGHT - 24);
          }
        }
        if (this.stateTimer <= 0) {
          this.state = 'scream_attack';
          this.stateDuration = this.stateTimer = 0.46;
          this.screamResolved = false;
        }
        break;
      }
      case 'scream_attack': {
        this.stateTimer -= dt;
        this.vx = 0;
        this.actionKind = 'error_scream';
        if (!this.screamResolved && this.stateTimer <= 0.28) {
          this.resolveRiftScream(player, camera);
        }
        if (this.stateTimer <= 0) {
          this.recover(this.phase === 2 ? 0.52 : 0.68);
        }
        break;
      }
      case 'recovery': {
        this.stateTimer -= dt;
        this.vx = dampVx(this.vx, flinch, 8.0, dt);
        this.stareDwell = Math.max(0, this.stareDwell - dt * 2.5);
        this._faceTarget(player);
        this.actionKind = null;
        if (this.stateTimer <= 0) {
          this.heldChunks = 3;
          this.state = 'idle';
          this.actionCooldown = this.phase === 2 ? 0.38 : 0.58;
        }
        break;
      }
      default:
        this.state = 'idle';
    }
  }

  startVoidBlink(player, camera) {
    this.state = 'blink_windup';
    this.actionKind = 'error_blink';
    this.stateDuration = this.stateTimer = this.phase === 2 ? 0.54 : 0.58;
    this.rollStartX = this.x;
    const playerFacing = Math.sign(player.facing || 1) || 1;
    // Prefer blinking behind the player's back like a true ambush
    let targetX = clamp(player.x - playerFacing * 94, LEFT + 64, RIGHT - 64);
    if (Math.abs(targetX - player.x) < 52) {
      targetX = clamp(player.x + playerFacing * 96, LEFT + 64, RIGHT - 64);
    }
    this.rollTargetX = targetX;
    this.rollDirection = player.x >= targetX ? 1 : -1;
    this.facing = player.x >= this.x ? 1 : -1;
    this.attackHit = false;
    speech.spawnBubble(this.x, this.y - 154, '*ZZZT...*\nBEHIND YOU.', 'longError:blink', 1.2, {
      anchor: this,
      cooldownMs: 2500
    });
    camera?.addShake?.(0.16);
  }

  startChunkSlam(player, camera) {
    this.state = 'chunk_windup';
    this.actionKind = 'error_chunks';
    this.stateDuration = this.stateTimer = this.phase === 2 ? 0.52 : 0.64;
    const base = clamp(player.x, LEFT + 84, RIGHT - 84);
    this.dropXs[0] = base;
    this.dropXs[1] = clamp(base - 175, LEFT + 60, RIGHT - 60);
    this.dropXs[2] = clamp(base + 175, LEFT + 60, RIGHT - 60);
    this.dropResolved = false;
    this.heldChunks = 3;
    speech.spawnBubble(this.x, this.y - 154, '*KRRZT!*\nTAKE A CHUNK!', 'longError:chunks', 1.2, {
      anchor: this,
      cooldownMs: 2500
    });
    camera?.addShake?.(0.18);
  }

  resolveChunkSlam(player, camera) {
    this.dropResolved = true;
    this.heldChunks = 0;
    const blastRadius = 76;
    for (let i = 0; i < this.dropXs.length; i++) {
      const bx = this.dropXs[i];
      particles.addShockwave(bx, this.groundY - 14, 106, '#e879f9', 9);
      particles.addShockwave(bx, this.groundY - 12, 74, '#22d3ee', 5);
      particles.createHitSparks(bx, this.groundY - 30, 12, i % 2 === 0 ? '#e879f9' : '#22d3ee');
    }
    if (this.phase === 2) {
      projectiles.spawnSpit?.(this.x + this.facing * 32, this.y - 92, player.x, player.y - 34);
      const shard = projectiles.projectiles?.[projectiles.projectiles.length - 1];
      if (shard) shard.deathCause = "The Second Coming was shattered by The Long Error's Glitch Shard";
    }
    if (canHitPlayer(player) && Math.abs(player.y - this.groundY) < 88) {
      const inZ = Math.abs((player.z || 0) - (this.z || 0)) <= 185;
      if (inZ) {
        for (let i = 0; i < this.dropXs.length; i++) {
          const bx = this.dropXs[i];
          if (Math.abs(player.x - bx) < blastRadius + (player.radius || 20)) {
            player._pendingDamageCause = "The Second Coming was crushed by The Long Error's Chunk of Screen";
            player.takeDamage(this.phase === 2 ? 30 : 24, player.x >= bx ? 1 : -1, 490);
            break;
          }
        }
      }
    }
    audio.playBruteStomp?.();
    camera?.addShake?.(0.38);
  }

  startRiftScream(player, camera) {
    this.state = 'scream_windup';
    this.actionKind = 'error_scream';
    this.stateDuration = this.stateTimer = this.phase === 2 ? 0.54 : 0.66;
    this._faceTarget(player);
    this.screamResolved = false;
    audio.playDoomLaserCharge?.();
    speech.spawnBubble(this.x, this.y - 154, '*SHRRIEEK!*\nRIFT, OPEN!', 'longError:scream', 1.25, {
      anchor: this,
      cooldownMs: 2500
    });
    camera?.addShake?.(0.22);
  }

  resolveRiftScream(player, camera) {
    this.screamResolved = true;
    particles.addShockwave(this.x, this.groundY - 96, 225, '#e879f9', 11);
    particles.addShockwave(this.x, this.groundY - 96, 165, '#22d3ee', 8);
    particles.createHitSparks(this.x, this.groundY - 128, 16, '#f0abfc');

    projectiles.spawnSpit?.(this.x + this.facing * 28, this.y - 118, player.x, player.y - 36);
    const p1 = projectiles.projectiles?.[projectiles.projectiles.length - 1];
    if (p1) p1.deathCause = "The Second Coming was torn apart by The Long Error's Void Rift";
    if (this.phase === 2) {
      projectiles.spawnSpit?.(this.x + this.facing * 28, this.y - 140, player.x + this.facing * 110, player.y - 68);
      const p2 = projectiles.projectiles?.[projectiles.projectiles.length - 1];
      if (p2) p2.deathCause = "The Second Coming was torn apart by The Long Error's Void Rift";
    }

    if (canHitPlayer(player)) {
      const inX = Math.abs(player.x - this.x) < 220;
      const inY = Math.abs(player.y - this.groundY) < 120;
      const inZ = Math.abs((player.z || 0) - (this.z || 0)) <= 185;
      if (inX && inY && inZ) {
        const knockDir = player.x >= this.x ? 1 : -1;
        player._pendingDamageCause = "The Second Coming was consumed by The Long Error's Rift Scream";
        player.takeDamage(this.phase === 2 ? 33 : 26, knockDir, 600);
        particles.createHitSparks(player.x, player.y - 42, 14, '#22d3ee');
      }
    }
    audio.playFinisherImpact?.();
    camera?.addShake?.(0.44);
  }

  recover(duration) {
    this.state = 'recovery';
    this.stateDuration = this.stateTimer = duration;
    this.actionKind = null;
    this.blinkAlpha = 1;
    this.vx = 0;
  }

  applyFreeze(duration = 4) {
    if (this.isDead) return false;
    this.freezeTimer = Math.max(this.freezeTimer, Math.min(0.75, duration * 0.18));
    return true;
  }

  applyStun(duration = 3) {
    if (this.isDead) return false;
    this.stunTimer = Math.max(this.stunTimer, Math.min(0.45, duration * 0.15));
    return true;
  }

  takeDamage(amount, knockbackDir = 1, knockbackPower = 200, isCrit = false) {
    if (this.isDead || !Number.isFinite(amount) || amount <= 0) return 0;
    const applied = Math.max(1, Math.round(amount));
    this.hp = Math.max(0, this.hp - applied);
    this.hurtTimer = 0.16;
    this.isHurt = true;
    this.glitchIntensity = 1.0;
    const flinched = triggerBossFlinch(this, knockbackDir, knockbackPower, amount, isCrit, {
      maxVx: 145,
      interruptible: this.state === 'idle' || this.state === 'recovery'
    });
    if (flinched) {
      this.vx = this.flinchVx;
    } else if (this.state !== 'blink_swipe' && this.state !== 'phase_shift') {
      this.vx += knockbackDir * Math.min(85, knockbackPower * 0.14);
    }
    particles.addDamageText(this.x, this.y - 152, applied, isCrit);
    particles.createHitSparks(this.x, this.y - 96, isCrit ? 12 : 7, '#e879f9');
    if (isCrit) particles.createHitSparks(this.x, this.y - 102, 6, '#22d3ee');
    audio.playPunch?.(isCrit ? 'heavy' : 'light');
    if (this.hp <= 0) this.die();
    return applied;
  }

  die() {
    if (this.isDead) return;
    this.isDead = true;
    this.hp = 0;
    this.vx = 0;
    this.blinkAlpha = 1;
    this.state = 'defeated';
    combat.registerKill(this);
    audio.playFinisherImpact?.();
    speech.triggerNamedBanter('boss_long_error_defeat', { anchor: this });
    this.camera?.addShake?.(0.8);
    particles.emitBossExplosion({
      x: this.x,
      y: this.y - 84,
      bodyY: this.y,
      groundY: this.groundY,
      color: '#e879f9',
      accent: '#22d3ee',
      radius: 250,
      stickFigure: false,
      seed: 0x3839
    });
  }

  draw() {}
}

// ============================================================================
// 5. 3D CAMPAIGN EXTENSION (18: Drawing Vault, 19: The Back Cover .. 23: Ice Caves, 24: Desert Pyramid Interior, 25: the Half-Drawn Village, 26: The Spillover, 27: The Sift .. 32: Outside Rocket Corp, 33: Rocket Corp, 34: H4C3R)
// ============================================================================
/** The story of all 34 stages comes from the script (story.js). The core's stages read it from here too. */
export const CAMPAIGN_BEATS_3D = STORY_BEATS;
Object.assign(CAMPAIGN_BEATS, STORY_BEATS);

export const VILLAGE_BLOCKS = Object.freeze([
  Object.freeze({ x: 272, y: 0, z: 0, texKey: 'pebble_wall', armedOnHit: false }),
  Object.freeze({ x: 272, y: -68, z: 0, texKey: 'crate', armedOnHit: false }),
  Object.freeze({ x: 340, y: 0, z: 0, texKey: 'firework_box', armedOnHit: true }),
  Object.freeze({ x: 408, y: 0, z: 0, texKey: 'doodle_lawn', armedOnHit: false }),
  Object.freeze({ x: 408, y: -68, z: 0, texKey: 'drawing_desk', armedOnHit: false })
]);

// Beside the steps, on the sand (room_shapes.js).
export const DESERT_PYRAMID_TRAP_BLOCKS = Object.freeze([
  Object.freeze({ x: 612, y: 0, z: 0, texKey: 'sand_brick', armedOnHit: false }),
  Object.freeze({ x: 612, y: -68, z: 0, texKey: 'sun_brick', armedOnHit: false }),
  Object.freeze({ x: 680, y: 0, z: 0, texKey: 'firework_box', armedOnHit: true }),
  Object.freeze({ x: 748, y: 0, z: 0, texKey: 'clay_tile', armedOnHit: false }),
  Object.freeze({ x: 748, y: -68, z: 0, texKey: 'gold_bars', armedOnHit: false })
]);

export const SPILLOVER_BLOCKS = Object.freeze([
  Object.freeze({ x: 272, y: 0, z: 0, texKey: 'folder', armedOnHit: false }),
  Object.freeze({ x: 272, y: -68, z: 0, texKey: 'unknown_file', armedOnHit: false }),
  Object.freeze({ x: 340, y: 0, z: 0, texKey: 'zip_bomb', armedOnHit: true }),
  Object.freeze({ x: 408, y: 0, z: 0, texKey: 'broken_image', armedOnHit: false }),
  Object.freeze({ x: 408, y: -68, z: 0, texKey: 'error_dialog', armedOnHit: true })
]);

export const THE_SIFT_SANCTUM_BLOCKS = Object.freeze([
  Object.freeze({ x: 170, y: 0, z: 0, texKey: 'sift_grass', armedOnHit: false }),
  Object.freeze({ x: 170, y: -68, z: 0, texKey: 'sift_wood', armedOnHit: false }),
  Object.freeze({ x: 238, y: 0, z: 0, texKey: 'firework_box', armedOnHit: true }),
  Object.freeze({ x: 306, y: 0, z: 0, texKey: 'siftite_ore', armedOnHit: false }),
  Object.freeze({ x: 306, y: -68, z: 0, texKey: 'present', armedOnHit: true })
]);

export function formatAttackerDeathMessage(attacker) {
  if (!attacker || typeof attacker !== 'object') {
    return 'The Second Coming was defeated in battle';
  }
  const type = String(attacker.type || '').toLowerCase();
  const action = String(attacker.actionKind || attacker.state || '').toLowerCase();
  const bossLine = bossDeathMessage(type, action);
  if (bossLine) return bossLine;
  switch (type) {
    case 'boom_bug':
      return 'The Second Coming was blown up by Boom-Bug';
    case 'brute':
      return 'The Second Coming was ground-slammed by Brute Zombie';
    case 'doorman':
      return 'The Second Coming was shown the door by a Doorman';
    case 'runner':
      return 'The Second Coming was blitzed by Runner Zombie';
    case 'crawler':
      return 'The Second Coming was ambushed by Crawler';
    case 'shieldbearer':
      return 'The Second Coming was bashed by Shieldbearer';
    case 'stalker':
      return 'The Second Coming was backstabbed by Glitch Stalker';
    case 'spitter':
      return 'The Second Coming was corroded by Acid Spitter';
    case 'walker':
      return 'The Second Coming was slain by Basic Zombie';
    default: {
      const label = attacker.name || (type ? type.replaceAll('_', ' ') : 'a hostile bug');
      return `The Second Coming was slain by ${label}`;
    }
  }
}

function formatSingleProjectileDeathMessage(p) {
  if (!p || typeof p !== 'object') return 'The Second Coming was shot down by hostile fire';
  if (p.deathCause) return String(p.deathCause);
  const pType = String(p.type || '').toLowerCase();
  if (pType === 'doom_laser') return "The Second Coming was vaporized by The Dark Lord's Doom Laser";
  if (pType === 'fold_breath') return "The Second Coming was drowned in Foldwing's Ink";
  if (pType === 'acid_pool') return 'The Second Coming melted in Acid Spitter venom';
  if (pType === 'acid_blob' || p.spawnsAcidPool) return 'The Second Coming was melted by an Acid Spitter glob';
  if (pType === 'virabot') return 'The Second Coming was corrupted by a ViraBot';
  if (pType === 'energy_orb' || pType === 'command_bolt') {
    return "The Second Coming was blasted by King Orange's Command Bolt";
  }
  return 'The Second Coming was shot down by hostile fire';
}

export function formatProjectileDeathMessage(projOrPlayer, projectilesMgr, stageTheme = 'desktop') {
  if (!projectilesMgr && projOrPlayer && typeof projOrPlayer === 'object' && ('type' in projOrPlayer || 'deathCause' in projOrPlayer || 'spawnsAcidPool' in projOrPlayer)) {
    return formatSingleProjectileDeathMessage(projOrPlayer);
  }
  const player = projOrPlayer;
  if (projectilesMgr) {
    const px = player?.x || 0;
    const py = (player?.y || 0) - 30;
    const activeProjs = projectilesMgr.projectiles || [];
    for (let i = 0; i < activeProjs.length; i++) {
      const p = activeProjs[i];
      if (!p) continue;
      if (p.type === 'doom_laser') {
        return "The Second Coming was vaporized by The Dark Lord's Doom Laser";
      }
      if (!p.isHostile) continue;
      if (Math.hypot((p.x || 0) - px, (p.y || 0) - py) <= (p.radius || 20) + 95) {
        return formatSingleProjectileDeathMessage(p);
      }
    }
    const hazards = projectilesMgr.hazards || [];
    for (let i = 0; i < hazards.length; i++) {
      const h = hazards[i];
      if (h && Math.abs((player?.x || 0) - (h.x || 0)) <= (h.radius || 60) + 30) {
        return 'The Second Coming melted in Acid Spitter venom';
      }
    }
  }
  return stageTheme === 'virabot' || stageTheme === 'dark_core'
    ? 'The Second Coming was corrupted by a ViraBot'
    : 'The Second Coming was shot down by hostile fire';
}

export function resolvePlayerDeathCause(player, fallbackOrOptions = '') {
  if (player?._pendingDamageCause) {
    const msg = String(player._pendingDamageCause);
    player._pendingDamageCause = null;
    return msg;
  }
  if (player?.lastDeathReason) {
    return String(player.lastDeathReason);
  }
  if (player?._activeAttacker) {
    return formatAttackerDeathMessage(player._activeAttacker);
  }
  if (typeof fallbackOrOptions === 'string') {
    if (player?.lastDamageCause) return String(player.lastDamageCause);
    if (fallbackOrOptions) return fallbackOrOptions;
    return 'The Second Coming was defeated in battle';
  }
  const {
    phase = null,
    stageTheme = 'desktop',
    projectilesMgr = null,
    wavesMgr = null
  } = fallbackOrOptions || {};
  if (phase === 'stage_hazards') {
    if (stageTheme === 'video_studio') {
      return 'The Second Coming was vaporized by a Skip-Ad Laser';
    }
    return 'The Second Coming was vaporized by a Security Laser';
  }
  if (phase === 'projectiles') {
    return formatProjectileDeathMessage(player, projectilesMgr, stageTheme);
  }
  if (wavesMgr?.zombies?.length) {
    let nearest = null;
    let bestDist = 360;
    const px = player?.x || 0;
    const py = player?.y || 0;
    for (let i = 0; i < wavesMgr.zombies.length; i++) {
      const z = wavesMgr.zombies[i];
      if (!z || z.isDead) continue;
      const d = Math.hypot((z.x || 0) - px, (z.y || 0) - py);
      if (d < bestDist) {
        bestDist = d;
        nearest = z;
      }
    }
    if (nearest) return formatAttackerDeathMessage(nearest);
    if (wavesMgr.bossZombie && !wavesMgr.bossZombie.isDead) {
      return formatAttackerDeathMessage(wavesMgr.bossZombie);
    }
  }
  if (player?.lastDamageCause) return String(player.lastDamageCause);
  return 'The Second Coming was defeated in battle';
}

/** A crowd in packs: one string per pack. */
function recipe(...packs) {
  const list = packs.map((names, i) => Object.freeze({ gap: 0.95 + (0.25 * i) / Math.max(1, packs.length - 1), enemies: Object.freeze(names.split(' ')) }));
  return Object.freeze({ total: list.reduce((n, p) => n + p.enemies.length, 0), bossHelpers: 0, packs: Object.freeze(list) });
}

/**
 * The crowds of the second half: four or five kinds that belong together and to
 * their stage. The Smudge comes in on 20 and the Copycat on 27 (new_foes.js).
 */
export const LATE_RECIPES = Object.freeze({
  // Out of the drawers: small and sly, and a porter for the big ones
  18: recipe('spitter stalker shieldbearer crawler', 'shieldbearer stalker spitter stalker', 'stalker shieldbearer spitter crawler', 'doorman shieldbearer stalker spitter'),
  // Kites: everything with a sail, and a shield is one
  20: recipe('smudge stalker shieldbearer spitter stalker', 'shieldbearer spitter stalker boom_bug shieldbearer', 'stalker shieldbearer smudge spitter boom_bug shieldbearer'),
  // Pins in a row, pups that skid into them, and something heavy to bowl with
  23: recipe('walker walker walker crawler', 'shieldbearer walker crawler walker', 'brute shieldbearer walker crawler', 'brute shieldbearer crawler shieldbearer'),
  // Diggers
  24: recipe('crawler walker crawler', 'boom_bug crawler walker', 'brute walker crawler', 'crawler boom_bug walker', 'walker boom_bug brute crawler'),
  // A siege: shields in front, blasters behind, a ram
  25: recipe('walker shieldbearer walker spitter', 'shieldbearer boom_bug walker spitter', 'brute walker boom_bug walker', 'brute shieldbearer spitter boom_bug'),
  // Echoes: what they do comes twice
  27: recipe('copycat crawler stalker spitter', 'spitter stalker copycat brute', 'copycat stalker crawler spitter', 'spitter brute copycat stalker copycat'),
  // Everybody wants to be in the video
  28: recipe('runner spitter shieldbearer runner', 'copycat runner spitter shieldbearer', 'shieldbearer runner copycat spitter', 'copycat spitter shieldbearer boom_bug'),
  // Tabs in pairs, somebody at the door, somebody who clears the history
  29: recipe('stalker crawler stalker crawler', 'smudge crawler smudge stalker', 'stalker shieldbearer crawler shieldbearer', 'doorman stalker crawler smudge'),
  // A dance floor
  30: recipe('walker walker runner walker', 'runner stalker walker boom_bug', 'stalker runner boom_bug walker', 'boom_bug stalker runner stalker'),
  // A company in formation, with a cleaner
  31: recipe('shieldbearer spitter shieldbearer spitter', 'brute shieldbearer smudge spitter', 'shieldbearer smudge spitter smudge', 'brute shieldbearer spitter smudge spitter'),
  // Guards: one heavy to a patrol
  32: recipe('brute runner shieldbearer runner', 'doorman copycat runner shieldbearer', 'brute runner shieldbearer copycat runner', 'doorman runner shieldbearer copycat runner')
});
const LATE_BOSSES = Object.freeze({
  19: ['foldwing'], 21: ['light_sleeper'], 22: ['old_tock'], 26: ['long_error'],
  33: ['mercenary_agent', 'mercenary_ballista', 'mercenary_primal', 'mercenary_hazard']
});

export function extendCampaignFor3D(stageManager, waveDirector) {
  if (stageManager._extendedFor3D) return;
  stageManager._extendedFor3D = true;

  const origLoadStage = stageManager.loadStage.bind(stageManager);
  const origEnterTrophy = stageManager.enterTrophyRoom ? stageManager.enterTrophyRoom.bind(stageManager) : () => {};
  const origGetBeat = stageManager.getCampaignBeat ? stageManager.getCampaignBeat.bind(stageManager) : (s) => CAMPAIGN_BEATS_3D[s] || {};

  stageManager.maxStage = 34;
  stageManager.lavaHazards = stageManager.currentStage === 7 ? [
    { x: -360, y: 0, z: 0, width: 160, height: 10, depth3d: 220, damage: 20 },
    { x: 360, y: 0, z: 0, width: 160, height: 10, depth3d: 220, damage: 20 }
  ] : [];

  const origBuildStage7 = stageManager.buildStage7LavaCore?.bind(stageManager);
  if (origBuildStage7) {
    stageManager.buildStage7LavaCore = () => {
      origBuildStage7();
      stageManager.lavaHazards = [
        { x: -360, y: 0, z: 0, width: 160, height: 10, depth3d: 220, damage: 20 },
        { x: 360, y: 0, z: 0, width: 160, height: 10, depth3d: 220, damage: 20 }
      ];
    };
  }

  stageManager.getCampaignBeat = (stageNum = stageManager.currentStage) => {
    const stage = Math.max(1, Math.min(34, Math.trunc(Number(stageNum)) || 1));
    return CAMPAIGN_BEATS_3D[stage] || origGetBeat(stage);
  };

  stageManager.loadStage = (stageNum) => {
    const numericStage = Number.isFinite(stageNum) ? Math.trunc(stageNum) : 1;
    const stage = Math.max(1, Math.min(34, numericStage));

    if (stage <= 17) {
      origLoadStage(stage);
      stageManager.maxStage = 34;
      stageManager.campaignBeat = CAMPAIGN_BEATS_3D[stage];
      if (stage === 7) {
        stageManager.lavaHazards = [
          { x: -360, y: 0, z: 0, width: 160, height: 10, depth3d: 220, damage: 20 },
          { x: 360, y: 0, z: 0, width: 160, height: 10, depth3d: 220, damage: 20 }
        ];
      } else {
        stageManager.lavaHazards = [];
      }
      if (stage === 10) {
        stageManager.stageName = 'Showdown Lake';
        if (stageManager.platforms?.[0]) stageManager.platforms[0].title = 'Waterfall_Cliff_Ledge';
        if (stageManager.platforms?.[1]) stageManager.platforms[1].title = 'Shack_Bluff_Overlook';
        if (stageManager.platforms?.[2]) stageManager.platforms[2].title = 'Showdown_Canyon_Crag';
        if (stageManager.movingPlatforms?.[0]) stageManager.movingPlatforms[0].title = 'Ruptured_Boulder_W';
        if (stageManager.movingPlatforms?.[1]) stageManager.movingPlatforms[1].title = 'Ruptured_Boulder_E';
      }
      return;
    }

    if (stage === 34) {
      // Stage 34 is Zero-Day Mainframe (H4C3R), built from original stage 18
      origLoadStage(18);
      stageManager.currentStage = 34;
      stageManager.maxStage = 34;
      stageManager.campaignBeat = CAMPAIGN_BEATS_3D[34];
      stageManager.lavaHazards = [];
      return;
    }

    // Reset common state via stage 1 then customize for Stages 18..33
    origLoadStage(1);
    stageManager.currentStage = stage;
    stageManager.maxStage = 34;
    stageManager.campaignBeat = CAMPAIGN_BEATS_3D[stage];
    stageManager.platforms = [];
    stageManager.movingPlatforms = [];
    stageManager.desktopIcons = [];
    stageManager.laserHazards = [];
    stageManager.lavaHazards = [];
    stageManager.errorPopups = [];

    if (stage === 18) {
      // STAGE 18: THE DRAWING VAULT (where lost drawings are filed away; the pool is sealing wax)
      stageManager.stageName = 'The Drawing Vault';
      stageManager.theme = 'drawing_vault';
      stageManager.platforms = [
        { x: -620, y: -165, width: 245, height: 22, title: 'Drawer_A_to_F', appType: 'drawing_vault' },
        { x: 0, y: -275, width: 310, height: 24, title: 'Last_Frames', appType: 'drawing_vault' },
        { x: 620, y: -165, width: 245, height: 22, title: 'Drawer_S_to_Z', appType: 'drawing_vault' }
      ];
      stageManager.movingPlatforms = [
        {
          x: 0,
          y: -150,
          width: 195,
          height: 20,
          title: 'Filing_Trolley',
          appType: 'drawing_vault',
          minX: -320,
          maxX: 320,
          speed: 125,
          dir: 1,
          axis: 'x'
        }
      ];
      stageManager.lavaHazards = [
        { x: 0, y: 0, z: 0, width: 165, height: 10, depth3d: 185, damage: 20, hazardKind: 'wax' }
      ];
      stageManager.desktopIcons = [
        { x: -800, y: -125, label: 'Twelve_Locks', icon: '🔒', color: '#ffc83d' },
        { x: -320, y: -340, label: 'Lost_Doodles', icon: '✏', color: '#ff9d5c' },
        { x: 320, y: -340, label: 'Caged_Eraser', icon: '⛓', color: '#ff9fb4' },
        { x: 800, y: -125, label: 'Round_Door', icon: '◎', color: '#e2b24a' }
      ];
    } else if (stage === 19) {
      // STAGE 19: THE BACK COVER (Foldwing)
      stageManager.stageName = 'The Back Cover';
      stageManager.theme = 'back_cover';
      stageManager.platforms = [
        { x: -620, y: -170, width: 240, height: 22, title: 'Volume_One', appType: 'lava_core' },
        { x: 0, y: -270, width: 300, height: 24, title: 'The_Last_Chapter', appType: 'lava_core' },
        { x: 620, y: -170, width: 240, height: 22, title: 'Volume_Two', appType: 'lava_core' }
      ];
      stageManager.desktopIcons = [
        { x: -780, y: -130, label: 'Thread_Spool', icon: '🧵', color: '#ff7f50' },
        { x: -280, y: -330, label: 'Bookmark', icon: '🔖', color: '#f0c65a' },
        { x: 280, y: -330, label: 'Library_Card', icon: '📇', color: '#5bc6ff' },
        { x: 780, y: -130, label: 'Last_Page', icon: '📄', color: '#7ee08a' }
      ];
    } else if (stage === 20) {
      // STAGE 20: THE UPDRAFT (a paper sky on strings)
      stageManager.stageName = 'The Updraft';
      stageManager.theme = 'updraft';
      stageManager.platforms = [
        { x: -640, y: -165, width: 240, height: 22, title: 'Paper_Cloud_W', appType: 'cloud' },
        { x: -210, y: -285, width: 230, height: 22, title: 'Kite_Deck_W', appType: 'cloud' },
        { x: 240, y: -285, width: 230, height: 22, title: 'Kite_Deck_E', appType: 'cloud' },
        { x: 650, y: -165, width: 240, height: 22, title: 'Paper_Cloud_E', appType: 'cloud' }
      ];
      stageManager.movingPlatforms = [
        {
          x: 0,
          y: -185,
          width: 210,
          height: 20,
          title: 'Sunday_Cloud',
          appType: 'cloud',
          minX: -320,
          maxX: 320,
          speed: 135,
          dir: 1,
          axis: 'x'
        }
      ];
      stageManager.desktopIcons = [
        { x: -800, y: -120, label: 'Paper_Sun', icon: '☀', color: '#ffc93c' },
        { x: -320, y: -360, label: 'Pinwheel', icon: '✣', color: '#ff7a59' },
        { x: 320, y: -360, label: 'Paper_Plane', icon: '✈', color: '#3fa7d6' },
        { x: 800, y: -120, label: 'Windsock', icon: '🎏', color: '#7dd3fc' }
      ];
    } else if (stage === 21) {
      // STAGE 21: HUSHABYE CITY (The Light Sleeper)
      stageManager.stageName = 'Hushabye City';
      stageManager.theme = 'hushabye_city';
      stageManager.platforms = [
        { x: -620, y: -170, width: 250, height: 22, title: 'Shelf_of_Dreams_W', appType: 'lava_core' },
        { x: 0, y: -285, width: 320, height: 24, title: 'Top_Bunk', appType: 'lava_core' },
        { x: 620, y: -170, width: 250, height: 22, title: 'Shelf_of_Dreams_E', appType: 'lava_core' }
      ];
      stageManager.movingPlatforms = [
        {
          x: 0,
          y: -165,
          width: 200,
          height: 20,
          title: 'Drifting_Pillow',
          appType: 'lava_core',
          minX: -290,
          maxX: 290,
          speed: 115,
          dir: 1,
          axis: 'x'
        }
      ];
      stageManager.desktopIcons = [
        { x: -800, y: -130, label: 'Alarm_Clock', icon: '⏰', color: '#22d3ee' },
        { x: -310, y: -340, label: 'Lullaby', icon: '♪', color: '#67e8f9' },
        { x: 310, y: -340, label: 'Earmuffs', icon: '🎧', color: '#e67a9b' },
        { x: 800, y: -130, label: 'Night_Light', icon: '💡', color: '#ffe2a0' }
      ];
    } else if (stage === 22) {
      // STAGE 22: THYME GARDEN (Old Tock)
      stageManager.stageName = 'Thyme Garden';
      stageManager.theme = 'thyme_garden';
      stageManager.platforms = [
        { x: -620, y: -170, width: 250, height: 22, title: 'Pergola_W', appType: 'lava_core' },
        { x: 0, y: -285, width: 320, height: 24, title: 'Clock_Arch', appType: 'lava_core' },
        { x: 620, y: -170, width: 250, height: 22, title: 'Pergola_E', appType: 'lava_core' }
      ];
      stageManager.movingPlatforms = [
        {
          x: 0,
          y: -165,
          width: 205,
          height: 20,
          title: 'Garden_Swing',
          appType: 'lava_core',
          minX: -295,
          maxX: 295,
          speed: 120,
          dir: 1,
          axis: 'x'
        }
      ];
      stageManager.desktopIcons = [
        { x: -800, y: -130, label: 'Clock_Heart', icon: '🧡', color: '#f97316' },
        { x: -310, y: -340, label: 'Dandelion_Clock', icon: '❋', color: '#fff2d0' },
        { x: 310, y: -340, label: 'Pocket_Watch', icon: '⌚', color: '#facc15' },
        { x: 800, y: -130, label: 'Wild_Thyme', icon: '🌿', color: '#c79be0' }
      ];
    } else if (stage === 23) {
      // STAGE 23: ICE CAVES (Subterranean Glacial Cavern, Ice Archways & Drifting Ice Floe!)
      stageManager.stageName = 'Ice Caves';
      stageManager.theme = 'ice_caves';
      stageManager.platforms = [
        { x: -620, y: -165, width: 245, height: 22, title: 'Glacier_Shelf_W', appType: 'ice_caves' },
        { x: 0, y: -275, width: 310, height: 24, title: 'Blue_Ice_Arch_Crown', appType: 'ice_caves' },
        { x: 620, y: -165, width: 245, height: 22, title: 'Frozen_Ledge_E', appType: 'ice_caves' }
      ];
      stageManager.movingPlatforms = [
        {
          x: 0,
          y: -155,
          width: 195,
          height: 20,
          title: 'Drifting_Ice_Floe',
          appType: 'ice_caves',
          minX: -320,
          maxX: 320,
          speed: 132,
          dir: 1,
          axis: 'x'
        }
      ];
      stageManager.desktopIcons = [
        { x: -800, y: -125, label: 'Blue_Ice_Core', icon: '🧊', color: '#38bdf8' },
        { x: -320, y: -340, label: 'Frost_Crystal', icon: '❄️', color: '#7dd3fc' },
        { x: 320, y: -340, label: 'Frozen_Lantern', icon: '💎', color: '#22d3ee' },
        { x: 800, y: -125, label: 'Icicle_Vault', icon: '🏔️', color: '#bae6fd' }
      ];
    } else if (stage === 24) {
      // STAGE 24: DESERT PYRAMID INTERIOR (Ancient sand-brick Temple, clay and blue tile Mosaic & Firework Vault!)
      stageManager.stageName = 'Desert Pyramid Interior';
      stageManager.theme = 'desert_pyramid';
      stageManager.platforms = [
        { x: -620, y: -165, width: 245, height: 22, title: 'Sand_Gallery_W', appType: 'desert_pyramid' },
        { x: 0, y: -280, width: 320, height: 24, title: 'Pharaoh_Sarcophagus_Dais', appType: 'desert_pyramid' },
        { x: 620, y: -165, width: 245, height: 22, title: 'Treasure_Vault_Ledge_E', appType: 'desert_pyramid' }
      ];
      stageManager.movingPlatforms = [
        {
          x: 0,
          y: -155,
          width: 195,
          height: 20,
          title: 'Sand_Counterweight',
          appType: 'desert_pyramid',
          minX: -320,
          maxX: 320,
          speed: 128,
          dir: 1,
          axis: 'x'
        }
      ];
      stageManager.desktopIcons = [
        { x: -800, y: -125, label: 'Hieroglyph_Seal', icon: '🏛️', color: '#f59e0b' },
        { x: -320, y: -340, label: 'Blue_Tile', icon: '🔷', color: '#3b82f6' },
        { x: 320, y: -340, label: 'Firework_Trap', icon: '🧨', color: '#ef4444' },
        { x: 800, y: -125, label: 'Pharaoh_Chest', icon: '💰', color: '#facc15' }
      ];
    } else if (stage === 25) {
      // STAGE 25: THE HALF-DRAWN VILLAGE (paint spreads as the houses are drawn back)
      stageManager.stageName = 'Half-Drawn Village';
      stageManager.theme = 'pencil_village';
      stageManager.platforms = [
        { x: -580, y: -160, width: 235, height: 22, title: 'Treehouse_W', appType: 'pencil_village' },
        { x: 0, y: -255, width: 295, height: 24, title: 'Workshop_Roof', appType: 'pencil_village' },
        { x: 580, y: -160, width: 235, height: 22, title: 'Treehouse_E', appType: 'pencil_village' }
      ];
      stageManager.movingPlatforms = [
        {
          x: -220,
          y: -135,
          width: 175,
          height: 20,
          title: 'Plank_on_Strings',
          appType: 'pencil_village',
          minX: -360,
          maxX: 360,
          speed: 132,
          dir: 1,
          axis: 'x'
        }
      ];
      stageManager.desktopIcons = [
        { x: -800, y: -125, label: 'Fresh_Paint', icon: '🎨', color: '#74c04f' },
        { x: -320, y: -340, label: 'Drawing_Desk', icon: '✏', color: '#ffb02e' },
        { x: 320, y: -340, label: 'Firework_Box', icon: '🧨', color: '#ff5a5f' },
        { x: 800, y: -125, label: 'Crayon', icon: '🖍', color: '#3fa7d6' }
      ];
    } else if (stage === 26) {
      // STAGE 26: THE SPILLOVER (the counter ran out of room; the Long Error)
      stageManager.stageName = 'The Spillover';
      stageManager.theme = 'spillover';
      stageManager.platforms = [
        { x: -630, y: -165, width: 245, height: 22, title: 'Not_Responding_1', appType: 'spillover' },
        { x: 0, y: -285, width: 315, height: 24, title: 'Not_Responding_2', appType: 'spillover' },
        { x: 630, y: -165, width: 245, height: 22, title: 'Not_Responding_3', appType: 'spillover' }
      ];
      stageManager.movingPlatforms = [
        {
          x: -240,
          y: -155,
          width: 175,
          height: 20,
          title: 'Stuck_Window_A',
          appType: 'spillover',
          minX: -410,
          maxX: 60,
          speed: 145,
          dir: 1,
          axis: 'x'
        },
        {
          x: 260,
          y: -205,
          width: 175,
          height: 20,
          title: 'Stuck_Window_B',
          appType: 'spillover',
          minY: -265,
          maxY: -120,
          speed: 118,
          dir: -1,
          axis: 'y'
        }
      ];
      stageManager.desktopIcons = [
        { x: -810, y: -125, label: 'X_9999999', icon: '🔢', color: '#e879f9' },
        { x: -330, y: -345, label: 'One_Too_Many', icon: '⚠️', color: '#22d3ee' },
        { x: 330, y: -345, label: 'Lost_Cursor', icon: '🖱', color: '#ffc95a' },
        { x: 810, y: -125, label: 'Edge_of_Screen', icon: '▦', color: '#c084fc' }
      ];
    } else if (stage === 27) {
      // STAGE 27: THE SIFT (The Surreal Fourth Dimension — Teal Tides Sky, Pink/Coral Singer's Meadow, White Trees & Glowing Ichor Pools!)
      stageManager.stageName = 'The Sift';
      stageManager.theme = 'the_sift';
      stageManager.platforms = [
        { x: -620, y: -165, width: 245, height: 22, title: 'Singers_Meadow_West', appType: 'the_sift' },
        { x: 0, y: -280, width: 320, height: 24, title: 'Sonorous_Portal_Arch', appType: 'the_sift' },
        { x: 620, y: -165, width: 245, height: 22, title: 'Carapace_Fossil_Ridge', appType: 'the_sift' }
      ];
      stageManager.movingPlatforms = [
        {
          x: 0,
          y: -155,
          width: 200,
          height: 20,
          title: 'Tides_Ichor_Ferry',
          appType: 'the_sift',
          minX: -320,
          maxX: 320,
          speed: 130,
          dir: 1,
          axis: 'x'
        }
      ];
      stageManager.lavaHazards = [
        { x: -500, y: 0, z: 0, width: 136, height: 10, depth3d: 185, damage: 18, hazardKind: 'ichor' },
        { x: 500, y: 0, z: 0, width: 136, height: 10, depth3d: 185, damage: 18, hazardKind: 'ichor' }
      ];
      stageManager.desktopIcons = [
        { x: -805, y: -125, label: 'Sonorous_Portal', icon: '🌀', color: '#2dd4bf' },
        { x: -325, y: -345, label: 'Siftite_Ore', icon: '💎', color: '#f472b6' },
        { x: 325, y: -345, label: 'Ichor_Tide', icon: '✨', color: '#fb923c' },
        { x: 805, y: -125, label: 'Blub_Grove', icon: '🫧', color: '#f9a8d4' }
      ];
    } else if (stage === 28) {
      // STAGE 28: VIDEO STUDIO (Lonelyvision, the video site with one viewer)
      stageManager.stageName = 'Video Studio';
      stageManager.theme = 'video_studio';
      stageManager.platforms = [
        { x: -640, y: -165, width: 250, height: 22, title: 'Watch_Next_01', appType: 'video_studio' },
        { x: 0, y: -275, width: 330, height: 24, title: 'Front_Row_Player', appType: 'video_studio' },
        { x: 640, y: -165, width: 250, height: 22, title: 'Please_Stay_Button', appType: 'video_studio' }
      ];
      stageManager.movingPlatforms = [
        {
          x: 0,
          y: -155,
          width: 215,
          height: 20,
          title: 'Timeline_Scrubber',
          appType: 'video_studio',
          minX: -340,
          maxX: 340,
          speed: 145,
          dir: 1,
          axis: 'x'
        }
      ];
      stageManager.laserHazards = [
        { x: -190, y: -36, width: 380, height: 10, timer: 0, cycleDuration: 3.4, activeDuration: 1.35, damage: 18 }
      ];
      stageManager.desktopIcons = [
        { x: -800, y: -125, label: 'Empty_Seat', icon: '🪑', color: '#ff3b5e' },
        { x: -320, y: -340, label: 'Viewer_No_1', icon: '👁', color: '#b9a5ff' },
        { x: 320, y: -340, label: 'Quiet_Chat', icon: '💬', color: '#f8fafc' },
        { x: 800, y: -125, label: 'Skip_In_5s', icon: '⏭', color: '#facc15' }
      ];
    } else if (stage === 29) {
      // STAGE 29: BROWSER CACHE (Ajar, the browser that never quite closes a tab)
      stageManager.stageName = 'Browser Cache';
      stageManager.theme = 'browser_cache';
      stageManager.platforms = [
        { x: -660, y: -160, width: 240, height: 22, title: 'Tab_01_Front_Door', appType: 'browser_cache', accent: '#4a86ff' },
        { x: -220, y: -275, width: 235, height: 22, title: 'Address_Bar', appType: 'browser_cache', accent: '#ff5d8f' },
        { x: 230, y: -275, width: 235, height: 22, title: 'Do_Not_Open_Tab', appType: 'browser_cache', accent: '#ffc24a' },
        { x: 660, y: -160, width: 240, height: 22, title: 'Engine_Room', appType: 'browser_cache', accent: '#9b7bff' }
      ];
      stageManager.movingPlatforms = [
        {
          x: 0,
          y: -165,
          width: 210,
          height: 20,
          title: 'Download_Bar_Chip',
          appType: 'browser_cache',
          accent: '#4a86ff',
          minX: -330,
          maxX: 330,
          speed: 150,
          dir: 1,
          axis: 'x'
        }
      ];
      stageManager.desktopIcons = [
        { x: -810, y: -125, label: 'Still_Waiting', icon: '⏳', color: '#dcebff' },
        { x: -330, y: -345, label: 'Bookmarks', icon: '★', color: '#ffc24a' },
        { x: 330, y: -345, label: 'Spare_Keys', icon: '🔑', color: '#9b7bff' },
        { x: 810, y: -125, label: 'One_More_Tab', icon: '🚪', color: '#4a86ff' }
      ];
    } else if (stage === 30) {
      // STAGE 30: MUSIC PLAYER (Humdinger: equalizer lifts and a turntable)
      stageManager.stageName = 'Music Player';
      stageManager.theme = 'music_player';
      stageManager.platforms = [
        { x: -640, y: -165, width: 245, height: 22, title: 'Stuck_In_Your_Head', appType: 'music_player' },
        { x: 0, y: -290, width: 320, height: 24, title: 'Now_Playing_Vinyl', appType: 'music_player' },
        { x: 640, y: -165, width: 245, height: 22, title: 'Bass_Boost_Mixer', appType: 'music_player' }
      ];
      stageManager.movingPlatforms = [
        {
          x: -290,
          y: -175,
          width: 175,
          height: 20,
          title: 'Equalizer_Bass_W',
          appType: 'music_player',
          minY: -265,
          maxY: -115,
          speed: 118,
          dir: -1,
          axis: 'y'
        },
        {
          x: 290,
          y: -215,
          width: 175,
          height: 20,
          title: 'Equalizer_Treble_E',
          appType: 'music_player',
          minY: -265,
          maxY: -115,
          speed: 126,
          dir: 1,
          axis: 'y'
        }
      ];
      stageManager.desktopIcons = [
        { x: -810, y: -125, label: 'Shuffle_Mode', icon: '🔀', color: '#8f63ff' },
        { x: -330, y: -350, label: 'Stick_Beats_FM', icon: '🎧', color: '#ffd166' },
        { x: 330, y: -350, label: 'Audio_Spectrum', icon: 'ılı', color: '#8f63ff' },
        { x: 810, y: -125, label: 'Loop_Track', icon: '🔁', color: '#d9ccff' }
      ];
    } else if (stage === 31) {
      // STAGE 31: SLIDE DECK (Wobbly Easel, where the last slide shows a tower)
      stageManager.stageName = 'Slide Deck';
      stageManager.theme = 'slides';
      stageManager.platforms = [
        { x: -650, y: -160, width: 245, height: 22, title: 'Slide_01_Title_Card', appType: 'slides' },
        { x: -220, y: -275, width: 235, height: 22, title: 'Bullet_Points_Box', appType: 'slides' },
        { x: 230, y: -275, width: 235, height: 22, title: 'Q4_Zombie_Chart', appType: 'slides' },
        { x: 650, y: -160, width: 245, height: 22, title: 'Speaker_Notes_Deck', appType: 'slides' }
      ];
      stageManager.movingPlatforms = [
        {
          x: 0,
          y: -165,
          width: 215,
          height: 20,
          title: 'Slide_Transition_Box',
          appType: 'slides',
          minX: -320,
          maxX: 320,
          speed: 140,
          dir: 1,
          axis: 'x'
        }
      ];
      stageManager.desktopIcons = [
        { x: -810, y: -125, label: 'Short_Leg', icon: '📐', color: '#c98a4a' },
        { x: -330, y: -345, label: 'Marker_Pen', icon: '🖍', color: '#ff5d8f' },
        { x: 330, y: -345, label: 'Shape_Insert', icon: '◇', color: '#4a86ff' },
        { x: 810, y: -125, label: 'Pointer_Stick', icon: '✦', color: '#9b7bff' }
      ];
    } else if (stage === 32) {
      // STAGE 32: OUTSIDE ROCKET CORP (Outernet Perimeter Plaza & Towering Rocket Corp HQ Exterior!)
      stageManager.stageName = 'Outside Rocket Corp';
      stageManager.theme = 'rocket_corp_exterior';
      stageManager.platforms = [
        { x: -630, y: -165, width: 245, height: 22, title: 'Security_Gatehouse_W', appType: 'rocket_ext' },
        { x: 0, y: -280, width: 320, height: 24, title: 'Rocket_Plaza_Overpass', appType: 'rocket_ext' },
        { x: 630, y: -165, width: 245, height: 22, title: 'Armored_Transport_Bay', appType: 'rocket_ext' }
      ];
      stageManager.movingPlatforms = [
        {
          x: 0,
          y: -160,
          width: 205,
          height: 20,
          title: 'Patrol_Hover_Drone',
          appType: 'rocket_ext',
          minX: -330,
          maxX: 330,
          speed: 142,
          dir: 1,
          axis: 'x'
        }
      ];
      stageManager.laserHazards = [
        { x: 180, y: -38, width: 300, height: 10, timer: 0, cycleDuration: 3.2, activeDuration: 1.4, damage: 20 }
      ];
      stageManager.desktopIcons = [
        { x: -810, y: -125, label: 'Checkpoint_01', icon: '🚧', color: '#facc15' },
        { x: -330, y: -345, label: 'Rocket_Tower', icon: '🏢', color: '#ff6b00' },
        { x: 330, y: -345, label: 'Searchlight', icon: '🔦', color: '#38bdf8' },
        { x: 810, y: -125, label: 'Mercenary_Van', icon: '🚐', color: '#94a3b8' }
      ];
    } else if (stage === 33) {
      // STAGE 33: ROCKET CORP HQ (Mercenaries Boss Squad: Agent, Ballista, Primal, Hazard)
      stageManager.stageName = 'Rocket Corp HQ';
      stageManager.theme = 'rocket_corp';
      stageManager.platforms = [
        { x: -620, y: -175, width: 250, height: 22, title: 'Containment_Box_01', appType: 'cmd' },
        { x: 0, y: -290, width: 320, height: 24, title: 'Rocket_Corp_Bridge', appType: 'cmd' },
        { x: 620, y: -175, width: 250, height: 22, title: 'Memory_Scanner.sys', appType: 'cmd' }
      ];
      stageManager.laserHazards = [
        { x: -180, y: -38, width: 360, height: 10, timer: 0, cycleDuration: 3.0, activeDuration: 1.5, damage: 22 }
      ];
      stageManager.desktopIcons = [
        { x: -820, y: -130, label: 'AGENT // UI', icon: '🕶', color: '#94a3b8' },
        { x: -340, y: -340, label: 'BALLISTA // 8BIT', icon: '🎮', color: '#f87171' },
        { x: 340, y: -340, label: 'PRIMAL // SPEAR', icon: '🦴', color: '#fbbf24' },
        { x: 820, y: -130, label: 'HAZARD // SIGN', icon: '⚠', color: '#facc15' }
      ];
    }
  };

  stageManager.enterTrophyRoom = () => {
    origEnterTrophy();
    stageManager.maxStage = 34;
    stageManager.currentStage = 34;
    stageManager.lavaHazards = [];
    stageManager.desktopIcons = []; // the statues stand in the room (room_gallery.js)
  };

  // About one stage per chapter has a room of its own shape (room_shapes.js).
  const loadLayout = stageManager.loadStage;
  stageManager.loadStage = (stageNum) => {
    loadLayout(stageNum);
    layoutRoom(stageManager, stageManager.currentStage);
  };
  const enterTrophies = stageManager.enterTrophyRoom;
  stageManager.enterTrophyRoom = () => {
    enterTrophies();
    layoutRoom(stageManager, 0);
  };

  // Extend WaveDirector for Stages 18..33
  activeWaveDirector = waveDirector;
  const origGenerateWaveQueue = waveDirector.generateWaveQueue.bind(waveDirector);
  const origSpawnZombie = waveDirector.spawnZombie.bind(waveDirector);
  const origWaveUpdate = waveDirector.update.bind(waveDirector);

  const enqueue = (wave) => {
    const stage = Math.max(1, Math.min(34, Math.trunc(Number(wave)) || 1));
    if (stage <= 17) origGenerateWaveQueue(stage);
    else if (stage === 34) waveDirector.queueWaveRecipe(WAVE_RECIPES[18]); // H4C3R
    else if (LATE_RECIPES[stage]) waveDirector.queueWaveRecipe(LATE_RECIPES[stage]);
    else {
      const cast = LATE_BOSSES[stage];
      waveDirector.usesAuthoredRecipe = true;
      cast.forEach((type, i) => waveDirector.spawnQueue.push({ type, delay: i === cast.length - 1 ? 1.1 : 0.25, packIndex: 0, bossHealthGate: null }));
    }
  };

  waveDirector.generateWaveQueue = (wave) => {
    enqueue(wave);
    paceEncounter(wave, waveDirector.spawnQueue);
  };

  waveDirector.spawnZombie = (type, player, groundY, camera = null) => {
    if (type === 'foldwing') {
      const spawnX = waveDirector.getSafeSpawnX(player);
      const boss = new FoldwingBoss(spawnX, groundY);
      waveDirector.zombies.push(boss);
      waveDirector.bossZombie = boss;
      audio.playBossRoar?.();
      camera?.addShake?.(0.85);
      particles.addShockwave(spawnX, groundY - 40, 260, '#d946ef', 12);
      particles.addTextBanner(spawnX, groundY - 125, '🐉 FOLDWING // THE BACK COVER 🐉', '#e879f9');
      speech.triggerNamedBanter('boss_foldwing_intro', { anchor: boss });
      return;
    }

    if (type === 'light_sleeper') {
      const spawnX = waveDirector.getSafeSpawnX(player);
      const boss = new LightSleeperBoss(spawnX, groundY);
      waveDirector.zombies.push(boss);
      waveDirector.bossZombie = boss;
      audio.playBossRoar?.();
      camera?.addShake?.(0.92);
      particles.addShockwave(spawnX, groundY - 35, 275, '#06b6d4', 12);
      particles.addTextBanner(spawnX, groundY - 130, '😴 THE LIGHT SLEEPER // HUSHABYE CITY 😴', '#22d3ee');
      speech.triggerNamedBanter('boss_light_sleeper_intro', { anchor: boss });
      return;
    }

    if (type === 'old_tock') {
      const spawnX = waveDirector.getSafeSpawnX(player);
      const boss = new OldTockBoss(spawnX, groundY);
      waveDirector.zombies.push(boss);
      waveDirector.bossZombie = boss;
      audio.playBossRoar?.();
      camera?.addShake?.(0.86);
      particles.addShockwave(spawnX, groundY - 35, 265, '#f97316', 12);
      particles.addTextBanner(spawnX, groundY - 130, '🕰 OLD TOCK // THYME GARDEN 🕰', '#fb923c');
      speech.triggerNamedBanter('boss_old_tock_intro', { anchor: boss });
      return;
    }

    if (type === 'long_error') {
      const spawnX = waveDirector.getSafeSpawnX(player);
      const boss = new LongErrorBoss(spawnX, groundY);
      waveDirector.zombies.push(boss);
      waveDirector.bossZombie = boss;
      audio.playBossRoar?.();
      camera?.addShake?.(0.94);
      particles.addShockwave(spawnX, groundY - 64, 290, '#e879f9', 12);
      particles.addShockwave(spawnX, groundY - 64, 200, '#22d3ee', 8);
      particles.addTextBanner(spawnX, groundY - 156, '👾 THE LONG ERROR // THE SPILLOVER 👾', '#f0abfc');
      speech.triggerNamedBanter('boss_long_error_intro', { anchor: boss });
      return;
    }

    if (type.startsWith('mercenary_')) {
      const mercOrder = ['mercenary_agent', 'mercenary_ballista', 'mercenary_primal', 'mercenary_hazard'];
      const idx = Math.max(0, mercOrder.indexOf(type));
      const offsets = [-520, -240, 260, 540];
      const spawnX = Number.isFinite(waveDirector._creativeSpawnX)
        ? waveDirector._creativeSpawnX
        : clamp(offsets[idx] || waveDirector.getSafeSpawnX(player), LEFT + 60, RIGHT - 60);
      const merc = new MercenaryBoss(spawnX, groundY, type, idx);
      waveDirector.zombies.push(merc);
      waveDirector.bossZombie = merc;
      audio.playBossRoar?.();
      camera?.addShake?.(0.45);
      particles.addShockwave(spawnX, groundY - 25, 160, '#ff6b00', 8);
      if (idx === 0) {
        particles.addTextBanner(0, groundY - 135, '▲ ROCKET CORP // THE MERCENARIES ▲', '#ff6b00');
      }
      // Once all four are in place they report in, each from where they stand.
      const placedByHand = Number.isFinite(waveDirector._creativeSpawnX);
      if (idx === 3 && !placedByHand) speech.triggerNamedBanter('merc_squad_rollcall');
      else if (placedByHand) {
        speech.spawnBubble(spawnX, groundY - 95, merc.profile.introLine, `${type}:intro`, 1.45, { anchor: merc, cooldownMs: 0 });
      }
      return;
    }

    origSpawnZombie(type, player, groundY, camera);
  };

  waveDirector.update = (dt, player, groundY, sketchBlocks, camera, onWaveComplete, platforms = [], friendlyTargets = []) => {
    origWaveUpdate(dt, player, groundY, sketchBlocks, camera, onWaveComplete, platforms, friendlyTargets);

    // If in Stage 26 (Rocket Corp Mercenaries), synthesize combined squad health on waveDirector.bossZombie.
    // One reused object and no per-frame arrays: this runs every frame of a 4-boss fight.
    const list = waveDirector.zombies;
    let alive = 0;
    let totalHp = 0;
    let lead = null;
    for (let i = 0; i < list.length; i++) {
      const z = list[i];
      if (!z || !z.isMercenary || z.isDead) continue;
      alive++;
      totalHp += z.hp;
      if (!lead) lead = z;
    }
    const squad = waveDirector._mercSquadBoss;
    if (alive > 0) {
      const proxy = squad || (waveDirector._mercSquadBoss = {});
      if (proxy._alive !== alive || proxy._lead !== lead) {
        const names = [];
        for (let i = 0; i < list.length; i++) {
          const z = list[i];
          if (z && z.isMercenary && !z.isDead) names.push(z.shortName);
        }
        proxy._squadName = `MERCENARIES (${alive}/4): ${names.join(' · ')}`;
        proxy._alive = alive;
        proxy._lead = lead;
      }
      Object.assign(proxy, lead); // lead has no _squad* / _alive / _lead keys, so they survive
      proxy.isDead = false;
      proxy.hp = totalHp;
      proxy.maxHp = MERCENARY_SQUAD_MAX_HP;
      proxy.name = proxy._squadName;
      waveDirector.bossZombie = proxy;
    } else if (squad && waveDirector.bossZombie === squad && !squad.isDead) {
      // The squad is down: the stand-in boss must not stay "alive" with its last HP.
      squad.isDead = true;
      squad.hp = 0;
      squad._alive = 0;
    }
  };
}
