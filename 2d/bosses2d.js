// ============================================================================
// Stick vs Zombies — Pure 2D Canvas Boss & Weapon Renderers
//   - EnderDragonBoss (Stage 18: The End)
//   - WardenBoss      (Stage 20: Ancient City)
//   - CreakingBoss        (Stage 22: Pale Garden — Gaze-Freeze & Resin Heart-Tether)
//   - MutatedEndermanBoss (Stage 26: The Far Lands — AvM Ep. 38–39 Glitch Entity)
//   - BowsyMarioBoss      (Secret Boss: Mutated Bowser-Mario + Cured Normal Mario!)
//   - MercenaryBoss       (Stage 33: Rocket Corp — Agent, Ballista, Primal, Hazard)
//   - 8-Weapon Armory stats & 2D StickFigureRenderer weapon visuals
// ============================================================================

import { StickFigureRenderer } from '../js/entities/stickman.js?v=10.4';
import { weapons } from '../js/entities/weapons.js?v=10.4';
import {
  EnderDragonBoss,
  WardenBoss,
  CreakingBoss,
  MutatedEndermanBoss,
  MercenaryBoss
} from '../3d/js/campaign3d.js?v=12.6';
import {
  BowsyMarioBoss,
  bowsyMarioState
} from '../3d/js/bowsy_mario.js?v=1.8';

const EXTRA_WEAPON_STATS = Object.freeze({
  toolbar_staff: {
    name: 'UI Toolbar Staff (Agent)',
    damage: 46,
    range: 185,
    knockback: 580,
    slashArc: Math.PI * 1.15,
    cooldown: 0.3
  },
  pixel_bazooka: {
    name: '8-Bit Pixel Bazooka (Ballista)',
    damage: 58,
    range: 195,
    knockback: 680,
    slashArc: Math.PI * 0.9,
    cooldown: 0.38
  },
  stone_spear: {
    name: 'Prehistoric Stone Spear (Primal)',
    damage: 52,
    range: 190,
    knockback: 620,
    slashArc: Math.PI * 0.85,
    cooldown: 0.33
  },
  hazard_sign: {
    name: 'High-Voltage Caution Sign (Hazard)',
    damage: 50,
    range: 165,
    knockback: 640,
    slashArc: Math.PI,
    cooldown: 0.35
  },
  vira_blades: {
    name: 'Dual Vira-Blades (The Dark Lord)',
    damage: 64,
    range: 175,
    knockback: 640,
    slashArc: Math.PI * 1.35,
    cooldown: 0.26
  }
});

let installed2DBosses = false;

export function install2DBossAndWeaponRenderers() {
  if (installed2DBosses) return;
  installed2DBosses = true;

  // 1. Extend WeaponManager.getWeaponStats for Creative & Mercenary weapons
  const origGetWeaponStats = weapons.getWeaponStats.bind(weapons);
  weapons.getWeaponStats = (type, level = 1) => {
    if (EXTRA_WEAPON_STATS[type]) {
      const base = EXTRA_WEAPON_STATS[type];
      return {
        ...base,
        damage: base.damage * (type === 'toolbar_staff' ? 1 : (weapons.pencilSharpness || 1))
      };
    }
    return origGetWeaponStats(type, level);
  };

  // 2. Extend StickFigureRenderer.prototype.drawWeapon for Mercenary weapons
  const origDrawWeapon = StickFigureRenderer.prototype.drawWeapon;
  StickFigureRenderer.prototype.drawWeapon = function drawExpandedWeapon2D(ctx, handPos, weaponType, angle, isAwakened) {
    if (
      weaponType !== 'toolbar_staff' &&
      weaponType !== 'pixel_bazooka' &&
      weaponType !== 'stone_spear' &&
      weaponType !== 'hazard_sign'
    ) {
      return origDrawWeapon.call(this, ctx, handPos, weaponType, angle, isAwakened);
    }

    ctx.save();
    ctx.translate(handPos.x, handPos.y);
    ctx.rotate(angle);

    if (weaponType === 'toolbar_staff') {
      // Agent's Adobe UI Toolbar Staff
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.fillRect(-4, -76, 8, 136);
      ctx.strokeRect(-4, -76, 8, 136);
      // Floating glowing cyan UI Tool Icons at the tip
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-11, -96, 22, 20);
      ctx.fillStyle = '#020617';
      ctx.fillRect(-7, -92, 5, 12);
      ctx.fillRect(2, -92, 5, 12);
    } else if (weaponType === 'pixel_bazooka') {
      // Ballista's 8-Bit Stepped Pixel Bazooka
      ctx.fillStyle = '#334155';
      ctx.fillRect(-10, -68, 20, 74);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-12, -68, 24, 14);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-8, -42, 16, 8);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(6, -18, 10, 14);
    } else if (weaponType === 'stone_spear') {
      // Primal's Wooden Shaft + Chipped Flint Spearhead
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-3.5, -66, 7, 132);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-5, -68, 10, 7);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(-10, -68);
      ctx.lineTo(10, -68);
      ctx.lineTo(0, -98);
      ctx.closePath();
      ctx.fill();
    } else if (weaponType === 'hazard_sign') {
      // Hazard's High-Voltage Caution Triangle Signpost
      ctx.fillStyle = '#475569';
      ctx.fillRect(-3, -58, 6, 114);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -96);
      ctx.lineTo(22, -56);
      ctx.lineTo(-22, -56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.fillRect(-2, -80, 4, 12);
      ctx.fillRect(-2, -64, 4, 4);
    }

    ctx.restore();
  };

  // 3. EnderDragonBoss 2D Canvas Renderer
  EnderDragonBoss.prototype.draw = function drawEnderDragon2D(ctx, crowded = false) {
    if (this.isDead) return;
    const t = this.animTimer || 0;
    const isSwoop = this.state === 'swoop_active';
    const perch = Math.max(0, Math.min(1, this.perchBlend || 0));
    const flinch = this.flinchTimer > 0 ? Math.min(1, this.flinchTimer / 0.18) : 0;
    const dir = this.facing >= 0 ? 1 : -1;
    const flinchShiftX = flinch > 0 ? -dir * flinch * 5 : 0;
    const fallbackHover = isSwoop
      ? -36 - Math.sin(this.getActionRenderPhase() * Math.PI) * 24
      : (this.state === 'swoop_windup'
        ? -112 - this.getActionRenderPhase() * 24
        : -98 + Math.sin(t * 4.2) * 12 + perch * 54);
    const hoverOffset = Number.isFinite(this.hoverAltitude)
      ? -Math.max(18, this.hoverAltitude)
      : fallbackHover;
    const drawX = this.x + flinchShiftX;
    const drawY = this.y + hoverOffset;
    const wingFlap = Math.sin(t * (this.phase === 2 ? 12 : 8.5)) * 38;
    const bank = Number.isFinite(this.bankAngle) ? this.bankAngle : 0;
    const pitch = Number.isFinite(this.pitchAngle) ? this.pitchAngle : 0;
    const bodyTilt = Math.max(-0.45, Math.min(0.45, pitch * 0.7 + bank * 0.25 - flinch * 0.18));
    const gy = Number.isFinite(this.groundY) ? this.groundY : this.y;

    ctx.save();

    // Low-clutter breath_windup vertical ember/breath drop ticks above dropXs (no floor ellipses)
    if (this.state === 'breath_windup' && this.dropXs) {
      const p = this.getActionRenderPhase ? this.getActionRenderPhase() : 0.5;
      ctx.save();
      for (let k = 0; k < this.dropXs.length; k++) {
        const bx = this.dropXs[k];
        if (!Number.isFinite(bx)) continue;
        const dropY = gy - 148 + p * 108;
        ctx.globalAlpha = 0.18 + p * 0.15;
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(bx - 1.5, gy - 156, 3, 152);
        ctx.fillStyle = '#f0abfc';
        ctx.fillRect(bx - 9, dropY - 6, 2.5, 14);
        ctx.fillRect(bx + 6.5, dropY - 6, 2.5, 14);
        ctx.globalAlpha = 0.26 + p * 0.14;
        ctx.fillStyle = '#d946ef';
        ctx.fillRect(bx - 5, dropY - 5, 10, 10);
      }
      ctx.restore();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(15, 5, 28, 0.42)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.groundY - 2, 64, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(drawX, drawY);
    ctx.scale(dir, 1);
    if (bodyTilt !== 0) {
      ctx.rotate(bodyTilt);
    }

    if (this.phase === 2 && !crowded) {
      ctx.shadowColor = '#d946ef';
      ctx.shadowBlur = 22;
    }

    // Back Wing
    ctx.fillStyle = 'rgba(126, 34, 206, 0.52)';
    ctx.strokeStyle = '#4c1d95';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.lineTo(-58, -62 - wingFlap * 0.7);
    ctx.lineTo(-104, -22 - wingFlap * 0.5);
    ctx.lineTo(-42, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Articulated 4-Segment Whipping Tail + Purple Spine Plates
    for (let s = 1; s <= 4; s++) {
      const tx = -36 - s * 22;
      const ty = 4 + Math.sin(t * 6 - s * 0.7) * (4 + s * 2.5);
      ctx.fillStyle = this.isHurt ? '#ffffff' : '#18181b';
      ctx.fillRect(tx, ty - 7 + s, 20, 14 - s * 1.6);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(tx + 5, ty - 12 + s, 8, 5);
    }

    // Armored Obsidian Body
    ctx.fillStyle = this.isHurt ? '#ffffff' : '#0f0a19';
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 2.5;
    ctx.fillRect(-42, -18, 78, 34);
    ctx.strokeRect(-42, -18, 78, 34);
    for (let p = -30; p <= 18; p += 16) {
      ctx.fillStyle = '#d946ef';
      ctx.fillRect(p, -25, 10, 7);
    }

    // Front Bat Wing
    ctx.fillStyle = 'rgba(192, 132, 252, 0.55)';
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(4, -10);
    ctx.lineTo(-34, -74 + wingFlap);
    ctx.lineTo(-96, -34 + wingFlap * 0.8);
    ctx.lineTo(-24, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Neck & Snapping Dragon Head
    ctx.fillStyle = this.isHurt ? '#ffffff' : '#18181b';
    ctx.fillRect(28, -14, 24, 18);
    ctx.fillRect(46, -24, 34, 22);
    // Horns
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(48, -33, 12, 9);
    // Glowing Magenta Eyes
    ctx.fillStyle = '#f0abfc';
    ctx.fillRect(64, -18, 9, 5);

    // Lower Jaw (opens wide during Dragon's Breath)
    const jawDrop = (this.state === 'breath_windup' || this.state === 'breath_active') ? 12 : 3;
    ctx.fillStyle = '#27272a';
    ctx.fillRect(50, -2 + jawDrop * 0.6, 28, 9);

    if (this.state === 'breath_windup' || this.state === 'breath_active') {
      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(82, -2, 12 + Math.sin(t * 24) * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  };

  // 4. WardenBoss 2D Canvas Renderer (Stage 20: Ancient City)
  WardenBoss.prototype.draw = function drawWardenBoss2D(ctx, crowded = false) {
    if (this.isDead) return;
    const t = this.animTimer || 0;
    const dir = this.facing >= 0 ? 1 : -1;
    const isSniffing = Boolean(this.sniffing);
    const flinch = this.flinchTimer > 0 ? Math.min(1, this.flinchTimer / 0.18) : 0;
    const flinchShiftX = flinch > 0 ? -dir * flinch * 4 : 0;
    const walk = Math.abs(this.vx) > 10 || this.state === 'charge_active' ? Math.sin(t * 9) * 14 : 0;
    const heartPulse = 0.72 + Math.sin(t * (this.phase === 2 ? 12 : 6.5)) * 0.28;
    const gy = Number.isFinite(this.groundY) ? this.groundY : this.y;

    ctx.save();

    // Low-clutter slam_windup vertical fissure/shock preview ticks above dropXs (no floor ellipses)
    if (this.state === 'slam_windup' && this.dropXs) {
      const p = this.getActionRenderPhase ? this.getActionRenderPhase() : 0.5;
      ctx.save();
      ctx.lineWidth = 1.5;
      for (let k = 0; k < this.dropXs.length; k++) {
        const sx = this.dropXs[k];
        if (!Number.isFinite(sx)) continue;
        ctx.globalAlpha = 0.18 + p * 0.15;
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(sx - 2, gy - 124, 4, 120);
        ctx.fillRect(sx - 12, gy - 68, 2.5, 48);
        ctx.fillRect(sx + 9.5, gy - 54, 2.5, 36);
        ctx.globalAlpha = 0.24 + p * 0.14;
        ctx.strokeStyle = '#67e8f9';
        ctx.strokeRect(sx - 8, gy - 44 - p * 38, 16, 12);
      }
      ctx.restore();
    }

    // Sonic Boom Beam + 5 Concentric Cyan Rings in world space!
    if (this.state === 'sonic_active') {
      ctx.save();
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 10;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(this.x + dir * 24, this.y - 78);
      ctx.lineTo(this.x + dir * 740, this.y - 78);
      ctx.stroke();

      ctx.lineWidth = 4;
      for (let r = 1; r <= 5; r++) {
        const rx = this.x + dir * (r * 135);
        ctx.beginPath();
        ctx.ellipse(rx, this.y - 78, 14, 34 + r * 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.translate(this.x + flinchShiftX, this.y);
    ctx.scale(dir, 1);

    if ((this.phase === 2 || this.state === 'sonic_windup') && !crowded) {
      ctx.shadowColor = '#06b6d4';
      ctx.shadowBlur = 18;
    }

    // Thick Sculk Legs
    ctx.fillStyle = this.isHurt ? '#ffffff' : '#082635';
    ctx.strokeStyle = '#0e7490';
    ctx.lineWidth = 2.5;
    ctx.fillRect(-24 + walk * 0.6, -42, 20, 42);
    ctx.strokeRect(-24 + walk * 0.6, -42, 20, 42);
    ctx.fillRect(6 - walk * 0.6, -42, 20, 42);
    ctx.strokeRect(6 - walk * 0.6, -42, 20, 42);

    // Upper body with subtle flinch lean-back recoil
    ctx.save();
    if (flinch > 0) {
      ctx.translate(0, -42);
      ctx.rotate(-flinch * 0.14);
      ctx.translate(0, 42);
    }

    // Hulking Torso + Bone Ribcage + Pulsing Cyan Soul Heart
    ctx.fillStyle = this.isHurt ? '#ffffff' : '#061e2b';
    ctx.fillRect(-30, -102, 62, 62);
    ctx.strokeRect(-30, -102, 62, 62);

    // Pulsing Soul Heart Core
    ctx.fillStyle = `rgba(34, 211, 238, ${heartPulse})`;
    ctx.fillRect(-14, -88, 30, 32);
    ctx.fillStyle = '#cffafe';
    ctx.fillRect(-7, -80, 16, 16);

    // Bone-white Ribs framing the Soul Heart
    ctx.fillStyle = '#d6d3c4';
    for (let ry = -92; ry <= -62; ry += 14) {
      ctx.fillRect(-26, ry, 14, 6);
      ctx.fillRect(14, ry, 14, 6);
    }

    // Heavy Gorilla-Like Sculk Arms with Bone Knuckles
    const slamLift = this.state === 'slam_windup' ? -36 : (this.state === 'slam_active' ? 18 : 0);
    ctx.fillStyle = this.isHurt ? '#ffffff' : '#0b3142';
    ctx.fillRect(16 - walk * 0.5, -96 + slamLift, 20, 66);
    ctx.strokeRect(16 - walk * 0.5, -96 + slamLift, 20, 66);
    ctx.fillStyle = '#d6d3c4';
    ctx.fillRect(16 - walk * 0.5, -36 + slamLift, 20, 9);

    // Wide Blind Sculk Head + Roaring Mouth + Vibrating Cyan Sculk Tendrils (tilts upward when sniffing)
    ctx.save();
    if (isSniffing) {
      ctx.translate(2, -102);
      ctx.rotate(-0.18 + Math.sin(t * 14) * 0.06);
      ctx.translate(2, 100);
    }
    ctx.fillStyle = this.isHurt ? '#ffffff' : '#082635';
    ctx.fillRect(-26, -138, 56, 38);
    ctx.strokeRect(-26, -138, 56, 38);
    // Gaping mouth (no eyes!)
    const roarOpen = (this.state === 'sonic_windup' || this.state === 'sonic_active' || this.phase === 2) ? 16 : 9;
    ctx.fillStyle = '#02080d';
    ctx.fillRect(-6, -122, 28, roarOpen);
    ctx.fillStyle = '#d6d3c4';
    ctx.fillRect(-4, -122, 6, 4);
    ctx.fillRect(12, -122, 6, 4);

    // Vibrating Bioluminescent Sculk Tendril Ears (rapid frantic buzz while sniffing)
    const vib = isSniffing
      ? Math.sin(t * 58) * 9
      : Math.sin(t * 28) * (this.state === 'sonic_windup' || this.phase === 2 ? 6 : 2.5);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-24, -126);
    ctx.quadraticCurveTo(-48, -142 + vib, -54, -120 - vib);
    ctx.moveTo(28, -126);
    ctx.quadraticCurveTo(50, -144 - vib, 56, -122 + vib);
    ctx.stroke();
    ctx.restore(); // head

    ctx.restore(); // upper body
    ctx.restore();
  };

  // 5. CreakingBoss 2D Canvas Renderer (Stage 21: Pale Garden)
  CreakingBoss.prototype.draw = function drawCreakingBoss2D(ctx, crowded = false) {
    if (this.isDead) return;
    const isStatue = Boolean(this.isObserved || this.actionKind === 'creaking_statue');
    const rawT = this.animTimer || 0;
    // Quantized jerky wooden puppet steps when unobserved; frozen at 0 when watched!
    const puppetT = isStatue ? 0 : Math.floor(rawT * 9) / 9;
    const stride = isStatue ? 0 : (Math.abs(this.vx) > 12 || this.state === 'blink_active' ? Math.sin(puppetT * 12) * 16 : 0);
    const flinch = (!isStatue && this.flinchTimer > 0) ? Math.min(1, this.flinchTimer / 0.18) : 0;
    const dir = this.facing >= 0 ? 1 : -1;
    const flinchShiftX = flinch > 0 ? -dir * flinch * 4 : 0;
    const gy = Number.isFinite(this.groundY) ? this.groundY : this.y;

    ctx.save();

    // 0. Low-clutter roots_windup vertical root-spike crack ticks above dropXs (no floor ellipses)
    if (this.state === 'roots_windup' && this.dropXs) {
      const p = this.getActionRenderPhase ? this.getActionRenderPhase() : 0.5;
      ctx.save();
      for (let k = 0; k < this.dropXs.length; k++) {
        const rx = this.dropXs[k];
        if (!Number.isFinite(rx)) continue;
        ctx.globalAlpha = 0.18 + p * 0.15;
        ctx.fillStyle = '#f97316';
        ctx.fillRect(rx - 1.5, gy - 88, 3, 84);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(rx - 11, gy - 48, 2.5, 44);
        ctx.fillRect(rx + 8.5, gy - 40, 2.5, 36);
        ctx.globalAlpha = 0.25 + p * 0.13;
        ctx.fillStyle = '#f97316';
        ctx.fillRect(rx - 5, gy - 26 - p * 36, 10, 4);
      }
      ctx.restore();
    }

    // 1. Resin Heart-Tether Particle Stream to Center Pale Oak Shrine (0, groundY - 165)
    const showTether = this.isHurt || this.actionKind === 'creaking_surge' || this.state === 'phase_shift' || this.isAwakened;
    if (showTether) {
      const shrineX = 0;
      const shrineY = (this.groundY || 0) - 165;
      const chestX = this.x;
      const chestY = this.y - 78;

      ctx.save();
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.72)';
      ctx.lineWidth = this.actionKind === 'creaking_surge' ? 4.5 : 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(chestX, chestY);
      ctx.lineTo(shrineX, shrineY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Streaming Orange Resin Orbs along the tether
      for (let p = 0; p < 6; p++) {
        const u = ((rawT * 2.4 + p / 6) % 1);
        const px = chestX + (shrineX - chestX) * u;
        const py = chestY + (shrineY - chestY) * u + Math.sin(u * Math.PI * 2 + rawT * 8) * 5;
        ctx.fillStyle = p % 2 === 0 ? '#f97316' : '#fde047';
        ctx.fillRect(px - 4, py - 4, 8, 8);
      }
      ctx.restore();
    }

    // 2. Pale Root Snare Spikes erupting during roots_active
    if (this.state === 'roots_active' && this.dropXs) {
      ctx.save();
      for (let k = 0; k < this.dropXs.length; k++) {
        const rx = this.dropXs[k];
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rx - 22, this.groundY);
        ctx.lineTo(rx - 6, this.groundY - 62);
        ctx.lineTo(rx + 8, this.groundY - 46);
        ctx.lineTo(rx + 22, this.groundY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.translate(this.x + flinchShiftX, this.y);
    ctx.scale(dir, 1);

    if (this.phase === 2 && !crowded) {
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 16;
    }

    const barkBase = this.isHurt ? '#ffffff' : (isStatue ? '#94a3b8' : '#b8bec6');
    const barkDark = '#475569';

    // Asymmetrical Pale Oak Stilt Legs (left leg thin & knotted, right leg thicker & crooked)
    ctx.fillStyle = barkBase;
    ctx.strokeStyle = barkDark;
    ctx.lineWidth = 2.2;
    ctx.fillRect(-18 + stride, -54, 11, 54);
    ctx.strokeRect(-18 + stride, -54, 11, 54);
    ctx.fillRect(6 - stride, -58, 14, 58);
    ctx.strokeRect(6 - stride, -58, 14, 58);
    // Glowing orange resin sap seam on right leg
    ctx.fillStyle = '#f97316';
    ctx.fillRect(11 - stride, -40, 4, 18);

    // Crooked Wooden Puppet Trunk + Glowing Orange Resin Heart Core
    ctx.save();
    ctx.rotate(isStatue ? 0 : 0.09 - flinch * 0.18);
    ctx.fillStyle = barkBase;
    ctx.fillRect(-17, -104, 34, 50);
    ctx.strokeRect(-17, -104, 34, 50);

    // Vertical bark grain striations
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-10, -100, 3, 42);
    ctx.fillRect(7, -100, 3, 42);

    // Resin Heart Core in chest cavity
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(-7, -86, 15, 18);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-3, -81, 7, 8);

    // Asymmetrical Lanky Branch Arms (one long dragging claw, one high crooked branch)
    const slashSwing = isStatue ? 0 : (this.state === 'blink_active' ? -24 : stride * 0.7);
    ctx.fillStyle = barkBase;
    ctx.fillRect(14, -98 + slashSwing * 0.4, 11, 66);
    ctx.strokeRect(14, -98 + slashSwing * 0.4, 11, 66);
    ctx.fillRect(-26, -108 - slashSwing * 0.4, 10, 52);
    ctx.strokeRect(-26, -108 - slashSwing * 0.4, 10, 52);

    // Crooked 3-Prong Pale Oak Crown Head + 3 Vertically-Staggered Glowing Orange Eyes!
    ctx.save();
    ctx.translate(2, -124);
    ctx.rotate(isStatue ? -0.14 : -0.14 + Math.sin(puppetT * 7) * 0.06);
    ctx.fillStyle = barkBase;
    ctx.fillRect(-18, -22, 36, 40);
    ctx.strokeRect(-18, -22, 36, 40);

    // 3 Asymmetrical Crown Prongs
    ctx.fillRect(-18, -38, 9, 16);
    ctx.strokeRect(-18, -38, 9, 16);
    ctx.fillRect(-3, -46, 10, 24);
    ctx.strokeRect(-3, -46, 10, 24);
    ctx.fillRect(10, -34, 8, 12);
    ctx.strokeRect(10, -34, 8, 12);

    // 3 Signature Vertically-Staggered Glowing Orange Eyes!
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-10, -15.5, 8, 7);
    ctx.fillRect(4, -7.5, 8, 7);
    ctx.fillRect(-5, 2.5, 8, 7);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-7.5, -13.5, 3.5, 3.5);
    ctx.fillRect(6.5, -5.5, 3.5, 3.5);
    ctx.fillRect(-2.5, 4.5, 3.5, 3.5);
    ctx.restore();
    ctx.restore();

    // Gaze-Freeze Bark Statue Indicator
    if (isStatue) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('👁 FROZEN', 0, -172);
    }

    ctx.restore();
  };

  // 5b. MutatedEndermanBoss 2D Canvas Renderer (Stage 26: The Far Lands — AvM 38–39)
  MutatedEndermanBoss.prototype.draw = function drawMutatedEnderman2D(ctx, crowded = false) {
    if (this.isDead) return;
    const t = this.animTimer || 0;
    const dir = this.facing >= 0 ? 1 : -1;
    const stare = this.stareCharge > 0.02 ? Math.min(1, this.stareCharge) : 0;
    const flinch = this.flinchTimer > 0 ? Math.min(1, this.flinchTimer / 0.18) : 0;
    const jawShudder = stare > 0 ? Math.abs(Math.sin(t * 46)) * 0.28 * stare : 0;
    const jaw = Math.max(0, Math.min(1, (this.jawOpen || 0) + jawShudder));
    const glitch = Math.max(0, Math.min(1, this.glitchIntensity ?? (this.phase === 2 ? 0.6 : 0.25)));
    const alpha = Math.max(0.15, Math.min(1, Number.isFinite(this.blinkAlpha) ? this.blinkAlpha : 1));
    const snapT = Math.floor(t * (this.phase === 2 ? 16 : 10)) / (this.phase === 2 ? 16 : 10);
    const stareJitter = stare > 0 ? Math.sin(t * 64) * 2.6 * stare : 0;
    const jitterX = Math.sin(snapT * 73.1) * 4.5 * glitch + stareJitter;
    const flinchShiftX = flinch > 0 ? -dir * flinch * 5 : 0;
    const isMoving = Math.abs(this.vx) > 14 || this.state === 'blink_swipe';
    const stride = isMoving ? Math.sin(t * 9) * 18 : 0;
    const gy = Number.isFinite(this.groundY) ? this.groundY : this.y;

    ctx.save();

    // 0a. Glitch-step afterimage silhouette (world space, crisp & low-alpha, blur-free)
    if (this.afterimageAlpha > 0.02) {
      const afterAlpha = Math.min(1, this.afterimageAlpha);
      const ax = Number.isFinite(this.afterimageX) ? this.afterimageX : this.x;
      const ay = Number.isFinite(this.afterimageY) ? this.afterimageY : gy;
      ctx.save();
      ctx.globalAlpha = 0.32 * afterAlpha;
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(ax - 15, ay - 156, 30, 86);
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(ax - 11, ay - 148, 22, 74);
      ctx.fillStyle = '#1b142d';
      ctx.fillRect(ax - 12, ay - 76, 8, 76);
      ctx.fillRect(ax + 4, ay - 76, 8, 76);
      ctx.globalAlpha = 0.24 * afterAlpha;
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(ax - 22, ay - 126, 44, 4);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(ax - 20, ay - 94, 40, 3);
      ctx.restore();
    }

    // 0b. Low-clutter blink_windup vertical arrival silhouette / rift ticks at rollTargetX (no floor ellipse)
    const blinkTargetX = Number.isFinite(this.rollTargetX) ? this.rollTargetX : this.blinkTargetX;
    if (this.state === 'blink_windup' && Number.isFinite(blinkTargetX)) {
      const p = this.getActionRenderPhase ? this.getActionRenderPhase() : 0.5;
      ctx.save();
      ctx.globalAlpha = 0.16 + p * 0.16;
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(blinkTargetX - 2, gy - 166, 4, 164);
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(blinkTargetX - 12, gy - 144, 24, 52);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(blinkTargetX - 16, gy - 162, 32, 160);
      ctx.globalAlpha = 0.24 + p * 0.14;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(blinkTargetX - 9, gy - 150, 5, 3);
      ctx.fillRect(blinkTargetX + 4, gy - 150, 5, 3);
      ctx.restore();
    }

    // 0c. Low-clutter chunk_windup vertical falling-chunk shadow ticks above dropXs (no floor ellipses)
    if (this.state === 'chunk_windup' && this.dropXs) {
      const p = this.getActionRenderPhase ? this.getActionRenderPhase() : 0.5;
      ctx.save();
      ctx.lineWidth = 1.5;
      for (let k = 0; k < this.dropXs.length; k++) {
        const cx = this.dropXs[k];
        if (!Number.isFinite(cx)) continue;
        const primary = k % 2 === 0 ? '#e879f9' : '#22d3ee';
        const dropY = gy - 156 + p * 114;
        ctx.globalAlpha = 0.16 + p * 0.12;
        ctx.fillStyle = primary;
        ctx.fillRect(cx - 1.5, gy - 172, 3, 168);
        ctx.fillRect(cx - 16, dropY - 10, 3, 14);
        ctx.fillRect(cx + 13, dropY - 10, 3, 14);
        ctx.globalAlpha = 0.26 + p * 0.14;
        ctx.strokeStyle = primary;
        ctx.fillRect(cx - 8, dropY - 8, 16, 16);
        ctx.strokeRect(cx - 8, dropY - 8, 16, 16);
      }
      ctx.restore();
    }

    // 1. Blink Warp Afterimage Trail during blink_swipe
    if (this.state === 'blink_swipe' && Number.isFinite(this.rollStartX)) {
      ctx.save();
      const ghosts = 3;
      for (let g = 0; g < ghosts; g++) {
        const u = (g + 1) / (ghosts + 1);
        const gx = this.rollStartX + (this.x - this.rollStartX) * u;
        ctx.globalAlpha = 0.14 + u * 0.14;
        ctx.fillStyle = g % 2 === 0 ? '#e879f9' : '#22d3ee';
        ctx.fillRect(gx - 14, this.y - 154, 28, 152);
      }
      ctx.restore();
    }

    // 2. Slammed Corrupted Far Lands Voxel Chunks during chunk_slam
    if (this.state === 'chunk_slam' && this.dropXs) {
      ctx.save();
      for (let k = 0; k < this.dropXs.length; k++) {
        const cx = this.dropXs[k];
        ctx.fillStyle = k % 2 === 0 ? '#334155' : '#1e1b4b';
        ctx.strokeStyle = k % 2 === 0 ? '#e879f9' : '#22d3ee';
        ctx.lineWidth = 2.5;
        ctx.fillRect(cx - 24, gy - 48, 48, 48);
        ctx.strokeRect(cx - 24, gy - 48, 48, 48);
        // Missing-texture pixel glitch quadrant
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(cx - 20, gy - 44, 14, 14);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(cx + 4, gy - 20, 14, 12);
      }
      ctx.restore();
    }

    // 3. Concentric Void Rift Scream / Snatch Rings
    if (this.state === 'scream_windup' || this.state === 'scream_attack' || this.state === 'phase_shift') {
      ctx.save();
      const headY = this.y - 134;
      const isBurst = this.state === 'scream_attack' || this.state === 'phase_shift';
      for (let r = 0; r < 3; r++) {
        const prog = ((t * (isBurst ? 3.8 : 2.1) + r / 3) % 1);
        const rad = isBurst ? 28 + prog * 195 : 210 - prog * 170;
        ctx.globalAlpha = (1 - prog) * (isBurst ? 0.72 : 0.45);
        ctx.strokeStyle = r % 2 === 0 ? '#e879f9' : '#22d3ee';
        ctx.lineWidth = isBurst ? 4 : 2.5;
        ctx.beginPath();
        ctx.arc(this.x, headY, Math.max(8, rad), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.translate(this.x + jitterX + flinchShiftX, this.y);
    ctx.scale(dir, 1);
    ctx.globalAlpha = alpha;

    // Chromatic Far Lands Glitch Ghost Silhouette Offset (blur-free!)
    if (glitch > 0.35 && !this.isHurt) {
      const off = 4 + glitch * 4;
      ctx.fillStyle = 'rgba(34, 211, 238, 0.24)';
      ctx.fillRect(-16 - off, -156, 32, 82);
      ctx.fillStyle = 'rgba(232, 121, 249, 0.26)';
      ctx.fillRect(-16 + off, -152, 32, 82);
    }

    if (this.phase === 2 && !crowded) {
      ctx.shadowColor = '#e879f9';
      ctx.shadowBlur = 16;
    }

    const bodyFill = this.isHurt ? '#ffffff' : '#0b0816';
    const bodyMid = this.isHurt ? '#f5d0fe' : '#1b142d';
    const rimStroke = this.isHurt ? '#e879f9' : '#4c1d95';

    // 4. Extra-Tall Slender Fractured Enderman Stilt Legs (76px tall)
    ctx.fillStyle = bodyFill;
    ctx.strokeStyle = rimStroke;
    ctx.lineWidth = 2;
    // Left stilt leg
    ctx.fillRect(-15 + stride * 0.7, -76, 9, 76);
    ctx.strokeRect(-15 + stride * 0.7, -76, 9, 76);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(-16 + stride * 0.7, -42, 11, 5);
    // Right stilt leg
    ctx.fillStyle = bodyFill;
    ctx.fillRect(6 - stride * 0.7, -76, 9, 76);
    ctx.strokeRect(6 - stride * 0.7, -76, 9, 76);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(5 - stride * 0.7, -36, 11, 5);

    // 5. Back Outer Arm + Back Inner Arm (behind torso)
    const slashAng = this.state === 'blink_swipe'
      ? -1.2 + this.getActionRenderPhase() * 2.1
      : (this.state === 'chunk_windup' ? -2.2 : (this.state === 'scream_attack' ? -1.4 : 0));

    ctx.save();
    ctx.translate(-16, -124);
    ctx.rotate(-0.18 + slashAng * 0.65 - stride * 0.02);
    ctx.fillStyle = bodyMid;
    ctx.fillRect(-5, 0, 10, 92);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(-5, 42, 10, 5);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(-6, 90, 4, 14);
    ctx.fillRect(1, 90, 4, 16);
    ctx.restore();

    ctx.save();
    ctx.translate(-12, -102);
    ctx.rotate(-0.6 + Math.sin(snapT * 14) * 0.2 + slashAng * 0.35);
    ctx.fillStyle = bodyFill;
    ctx.fillRect(-3.5, 0, 7, 56);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(-3, 52, 6, 10);
    ctx.restore();

    // 6. Hunched Split Rib-Cage Torso + Glowing Void Core
    ctx.save();
    const baseTorsoRot = this.state === 'scream_attack' ? -0.14 : (this.state === 'blink_swipe' ? 0.16 : 0.08);
    ctx.rotate(baseTorsoRot - flinch * 0.22);
    // Spine & waist
    ctx.fillStyle = bodyFill;
    ctx.fillRect(-13, -128, 26, 54);
    ctx.strokeRect(-13, -128, 26, 54);
    // Broad jagged shoulders
    ctx.fillStyle = bodyMid;
    ctx.fillRect(-24, -134, 48, 18);
    ctx.strokeRect(-24, -134, 48, 18);
    // Shoulder corruption spikes
    ctx.fillStyle = bodyFill;
    ctx.fillRect(-26, -148, 8, 16);
    ctx.fillRect(18, -152, 9, 20);
    // Missing-texture Far Lands patch on shoulder
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(-18, -132, 7, 7);
    ctx.fillRect(-11, -125, 7, 7);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(10, -130, 8, 6);

    // Pulsing Void Glitch Core inside exposed ribs
    const coreH = 22 + Math.sin(t * (this.phase === 2 ? 15 : 7)) * 4;
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(-7, -112 - coreH * 0.25, 14, coreH);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-3, -108, 6, 12);
    // 3 rib shard bars framing core
    ctx.fillStyle = bodyMid;
    for (let r = 0; r < 3; r++) {
      const ry = -114 + r * 11;
      const spread = jaw * 3;
      ctx.fillRect(-18 - spread, ry, 10, 4);
      ctx.fillRect(8 + spread, ry, 10, 4);
    }

    // 7. Unhinging Screaming Enderman Head & Flashing Eyes
    ctx.save();
    ctx.translate(4, -148);
    const stareHeadRot = stare > 0 ? Math.sin(t * 52) * 0.09 * stare : 0;
    ctx.rotate(Math.sin(snapT * 9) * 0.1 * (0.4 + glitch) + stareHeadRot);
    const jawDrop = jaw * 16;

    // Bright screaming throat cavity when jaw splits open
    if (jaw > 0.12) {
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(-15, -6, 30, 8 + jawDrop);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-10, -3, 20, 3 + jawDrop * 0.72);
    }

    // Upper skull cranium
    ctx.fillStyle = bodyFill;
    ctx.fillRect(-18, -28 - jawDrop * 0.35, 36, 26);
    ctx.strokeRect(-18, -28 - jawDrop * 0.35, 36, 26);
    // Floating chromatic crown shards
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(-17, -38 - jawDrop * 0.35 + Math.sin(t * 7) * 2.5, 8, 8);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(9, -40 - jawDrop * 0.35 + Math.cos(t * 7.5) * 2.5, 7, 10);

    // Classic wide glowing magenta Enderman eyes + cyan chromatic echo + white pupils
    const ey = -17 - jawDrop * 0.35;
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(-11, ey - 2, 11, 5);
    ctx.fillRect(4, ey - 2, 11, 5);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(-13, ey, 12, 6);
    ctx.fillRect(2, ey, 12, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-9, ey + 1, 5, 4);
    ctx.fillRect(6, ey + 1, 5, 4);
    // Flickering 3rd Far Lands forehead glitch-eye
    if (Math.sin(t * 29) > (this.phase === 2 ? -0.45 : 0.15)) {
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(0, ey - 8, 7, 4);
    }

    // Separate hinged lower jaw + jagged pixel fangs
    ctx.fillStyle = bodyMid;
    ctx.fillRect(-16, 0 + jawDrop * 0.7, 32, 9);
    ctx.strokeRect(-16, 0 + jawDrop * 0.7, 32, 9);
    if (jaw > 0.18) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-11, -4 + jawDrop * 0.7, 4, 4);
      ctx.fillRect(-2, -4 + jawDrop * 0.7, 4, 4);
      ctx.fillRect(7, -4 + jawDrop * 0.7, 4, 4);
    }
    ctx.restore(); // head

    ctx.restore(); // torso

    // 8. Front Inner Arm + Front Massive Outer Claw Arm
    ctx.save();
    ctx.translate(12, -104);
    ctx.rotate(0.55 + Math.cos(snapT * 13) * 0.22 - slashAng * 0.45);
    ctx.fillStyle = bodyFill;
    ctx.fillRect(-3.5, 0, 7, 58);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(-3, 54, 6, 11);
    ctx.restore();

    ctx.save();
    ctx.translate(18, -126);
    ctx.rotate(0.16 - slashAng + stride * 0.02);
    ctx.fillStyle = bodyFill;
    ctx.strokeStyle = rimStroke;
    ctx.fillRect(-6, 0, 12, 98);
    ctx.strokeRect(-6, 0, 12, 98);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(-6, 46, 12, 6);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(-6, 86, 12, 5);
    // 3 razor claws
    ctx.fillStyle = bodyMid;
    ctx.fillRect(-7, 96, 4, 16);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(-1.5, 96, 4, 20);
    ctx.fillStyle = bodyMid;
    ctx.fillRect(4, 96, 4, 15);
    ctx.restore();

    // 9. Orbiting Corrupted Far Lands Glitch Chunks
    const chunks = Math.max(0, Math.min(3, this.heldChunks ?? 3));
    const liftChunks = this.state === 'chunk_windup';
    for (let c = 0; c < chunks; c++) {
      const ang = t * (liftChunks ? 5.6 : 2.1) + (c * Math.PI * 2) / 3;
      const ox = Math.cos(ang) * (liftChunks ? 54 : 46);
      const oy = (liftChunks ? -172 : -106) + Math.sin(ang) * (liftChunks ? 10 : 18);
      ctx.fillStyle = c % 2 === 0 ? '#475569' : '#1e1b4b';
      ctx.strokeStyle = c % 2 === 0 ? '#e879f9' : '#22d3ee';
      ctx.lineWidth = 1.8;
      ctx.fillRect(ox - 9, oy - 9, 18, 18);
      ctx.strokeRect(ox - 9, oy - 9, 18, 18);
      ctx.fillStyle = c % 2 === 0 ? '#e879f9' : '#22d3ee';
      ctx.fillRect(ox - 6, oy - 6, 6, 6);
    }

    // 10. Drifting Ender-Glitch Static Pixels
    for (let m = 0; m < 6; m++) {
      const u = (t * (0.9 + (m % 3) * 0.25) + m / 6) % 1;
      const mx = Math.sin(t * 2.5 + m * 1.3) * 38;
      const my = -14 - u * 158;
      ctx.fillStyle = m % 2 === 0 ? '#e879f9' : '#22d3ee';
      ctx.fillRect(mx - 2.5, my - 2.5, 5, 5);
    }

    ctx.restore();
  };

  // 6. MercenaryBoss 2D Canvas Renderer (Stage 22: Rocket Corp HQ)
  const agentRenderer = new StickFigureRenderer('#1e293b', 5.8, 1.22, false);
  const primalRenderer = new StickFigureRenderer('#92400e', 6.5, 1.28, false);
  primalRenderer.isHunched = true;
  const mercDrawState = {
    x: 0,
    y: 0,
    facing: 1,
    pose: 'idle',
    animTimer: 0,
    isGrounded: true,
    isHurt: false,
    isAwakened: false,
    weaponType: 'toolbar_staff',
    scale: 1.0,
    alpha: 1.0,
    leanAngle: 0
  };
  const hazardHandPos = { x: 18, y: -46 };

  MercenaryBoss.prototype.draw = function drawMercenaryBoss2D(ctx, crowded = false) {
    if (this.isDead) return;
    const dir = this.facing >= 0 ? 1 : -1;
    const t = this.animTimer || 0;
    const flinch = this.flinchTimer > 0 ? Math.min(1, this.flinchTimer / 0.18) : 0;
    const flinchShiftX = flinch > 0 ? -dir * flinch * 4 : 0;
    const gy = Number.isFinite(this.groundY) ? this.groundY : this.y;

    if (this.type === 'mercenary_ballista') {
      // BALLISTA: Pure 8-Bit Stepped Pixel-Art Stick Soldier!
      const step = Math.abs(this.vx) > 15 ? (Math.floor(t * 10) % 2 === 0 ? 10 : -10) : 0;
      const recoil = this._recoilTimer > 0 ? Math.min(1, this._recoilTimer / 0.22) : 0;
      const upperLean = -recoil * 0.16 - flinch * 0.16;
      ctx.save();
      ctx.translate(this.x + flinchShiftX - dir * recoil * 5, this.y);
      ctx.scale(dir, 1);

      const pxColor = this.isHurt ? '#ffffff' : '#e2e8f0';
      // Pixel Legs (stepped blocks)
      ctx.fillStyle = pxColor;
      ctx.fillRect(-12 + step, -26, 8, 26);
      ctx.fillRect(4 - step, -26, 8, 26);

      // Upper body with firing recoil & flinch lean-back
      ctx.save();
      if (upperLean !== 0) {
        ctx.translate(0, -26);
        ctx.rotate(upperLean);
        ctx.translate(0, 26);
      }
      // Pixel Torso
      ctx.fillRect(-8, -56, 16, 30);
      // Red 8-Bit Tactical Vest Accent
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-8, -50, 16, 10);
      // Square 8-Bit Pixel Head + Red Pixel Headband
      ctx.fillStyle = pxColor;
      ctx.fillRect(-13, -82, 26, 24);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-14, -76, 28, 6);
      ctx.fillRect(-22, -74, 8, 5);
      // Pixel Visor Eyes
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(2, -70, 8, 5);

      // 8-Bit Pixel Bazooka on Shoulder
      ctx.fillStyle = '#334155';
      ctx.fillRect(-18, -62, 54, 14);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(26, -64, 12, 18);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(6, -58, 10, 6);
      ctx.restore();

      ctx.restore();
      return;
    }

    if (this.type === 'mercenary_hazard') {
      // HAZARD: Flat Warning-Sign Pictogram Stickman (2-frame snappy pose + floating head & triangle torso)
      const snap = Math.floor((this._rawTimer || t) * 5) % 2;
      const legSpread = Math.abs(this.vx) > 15 ? (snap === 0 ? 15 : 5) : 10;
      ctx.save();

      // Subtle low-alpha vertical caution marker at target/front during ranged_windup ONLY (no floor ellipse)
      if (this.state === 'ranged_windup') {
        const p = this.getActionRenderPhase ? this.getActionRenderPhase() : 0.5;
        const targetX = Number.isFinite(this.rollTargetX) ? this.rollTargetX : (this.x + dir * 180);
        const frontX = this.x + dir * 30;
        ctx.save();
        ctx.globalAlpha = 0.2 + p * 0.14;
        ctx.fillStyle = '#facc15';
        ctx.fillRect(targetX - 1.5, gy - 116, 3, 112);
        ctx.fillRect(targetX - 12, gy - 68, 2, 34);
        ctx.fillRect(targetX + 10, gy - 68, 2, 34);
        ctx.fillRect(frontX - 1.5, gy - 82, 3, 36);
        ctx.restore();
      }

      ctx.translate(this.x + flinchShiftX, this.y);
      ctx.scale(dir, 1);

      ctx.strokeStyle = '#facc15';
      ctx.fillStyle = this.isHurt ? '#ffffff' : '#111827';
      ctx.lineWidth = 3;

      // Crisp Pictogram Legs (detached gap from torso like a wet-floor / high-voltage sign!)
      ctx.beginPath();
      ctx.moveTo(-5, -28);
      ctx.lineTo(-legSpread, -2);
      ctx.moveTo(5, -28);
      ctx.lineTo(legSpread, -2);
      ctx.lineWidth = 9;
      ctx.strokeStyle = '#facc15';
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.strokeStyle = this.isHurt ? '#ffffff' : '#111827';
      ctx.stroke();

      if (flinch > 0) {
        ctx.translate(0, -28);
        ctx.rotate(-flinch * 0.16);
        ctx.translate(0, 28);
      }

      // Pictogram Tapered Sign Torso
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-15, -60);
      ctx.lineTo(15, -60);
      ctx.lineTo(9, -31);
      ctx.lineTo(-9, -31);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Floating Detached Pictogram Circle Head
      ctx.beginPath();
      ctx.arc(0, -76, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pictogram Arm holding High-Voltage Caution Triangle Sign
      StickFigureRenderer.prototype.drawWeapon.call(
        agentRenderer,
        ctx,
        hazardHandPos,
        'hazard_sign',
        snap === 0 ? 0.55 : 0.85,
        false
      );

      ctx.restore();
      return;
    }

    if (this.type === 'mercenary_primal') {
      // PRIMAL: Muscular Hunched Hunter + Fur Pelt + Stone Spear (crouched predator forward lean + flinch recoil)
      const primalLean = flinch > 0
        ? -flinch * 0.16
        : (this.state === 'lunge_windup' ? 0.18 : (this.pose === 'crouch' || Math.abs(this.vx) > 15 ? 0.12 : 0.08));
      mercDrawState.x = this.x + flinchShiftX;
      mercDrawState.y = this.y;
      mercDrawState.facing = dir;
      mercDrawState.pose = this.pose || 'idle';
      mercDrawState.animTimer = t;
      mercDrawState.isGrounded = this.isGrounded;
      mercDrawState.isHurt = this.isHurt;
      mercDrawState.weaponType = 'stone_spear';
      mercDrawState.leanAngle = primalLean;
      primalRenderer.draw(ctx, mercDrawState);
      // Fur Pelt Sash & Bone Clasp overlay
      ctx.save();
      ctx.translate(this.x + flinchShiftX, this.y);
      ctx.rotate(primalLean * dir);
      ctx.scale(dir, 1);
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(-10, -54);
      ctx.lineTo(14, -48);
      ctx.lineTo(10, -24);
      ctx.lineTo(-12, -30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(2, -55, 8, 5);
      ctx.restore();
      return;
    }

    // AGENT: Dark Charcoal Stickman + Pitch-Black Wrap-Around Sunglasses + UI Toolbar Staff
    const agentLean = flinch > 0 ? -flinch * 0.16 : 0;
    mercDrawState.x = this.x + flinchShiftX;
    mercDrawState.y = this.y;
    mercDrawState.facing = dir;
    mercDrawState.pose = this.pose || 'idle';
    mercDrawState.animTimer = t;
    mercDrawState.isGrounded = this.isGrounded;
    mercDrawState.isHurt = this.isHurt;
    mercDrawState.weaponType = 'toolbar_staff';
    mercDrawState.leanAngle = agentLean;
    agentRenderer.draw(ctx, mercDrawState);

    ctx.save();
    ctx.translate(this.x + flinchShiftX, this.y);
    if (agentLean !== 0) {
      ctx.rotate(agentLean * dir);
    }
    ctx.scale(dir, 1);
    const bob = this.pose === 'run' ? Math.abs(Math.sin(t * 14)) * 3 : Math.sin(t * 5) * 2;
    ctx.fillStyle = '#020617';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.fillRect(-4, -81 + bob, 20, 7);
    ctx.strokeRect(-4, -81 + bob, 20, 7);
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(2, -80 + bob);
    ctx.lineTo(6, -75 + bob);
    ctx.stroke();
    ctx.restore();
  };

  // 7. BowsyMarioBoss 2D Canvas Renderer (Mutated Bowser-Mario Hybrid)
  BowsyMarioBoss.prototype.draw = function drawBowsyMario2D(ctx, crowded = false) {
    if (this.isDead) return;
    const t = this.animTimer || 0;
    const dir = this.facing >= 0 ? 1 : -1;
    const coil = Math.max(0, Math.min(1, this.coilCharge || 0));
    const jaw = Math.max(0.1, Math.min(1, this.jawOpen || 0.14));
    const isMoving = this.isGrounded !== false && Math.abs(this.vx) > 16;
    const sp = Number.isFinite(this.stridePhase) ? this.stridePhase : t * 7.5;
    const stride = isMoving ? Math.sin(sp) * 14 : 0;
    const bob = isMoving ? Math.abs(Math.cos(sp)) * 4 : Math.sin(t * 3.5) * 1.5;
    const scaleX = 1 + coil * 0.2;
    const scaleY = 1 - coil * 0.18;
    const flash = this.isHurt;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(dir * scaleX, scaleY);

    if (this.phase === 2 && !crowded) {
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 16;
    }

    const redCap = flash ? '#ffffff' : '#c81e1e';
    const redShirt = flash ? '#ffffff' : '#dc2626';
    const blueOver = flash ? '#dbeafe' : '#254f8c';
    const skin = flash ? '#ffffff' : '#f0b37e';
    const scaleDark = flash ? '#ffffff' : '#4d7c22';
    const scaleBright = flash ? '#fef08a' : '#76ad35';
    const shellGreen = flash ? '#ffffff' : '#3f7d20';
    const shellRim = flash ? '#ffffff' : '#ede6d1';
    const horn = flash ? '#ffffff' : '#f3e5ab';
    const hair = flash ? '#cbd5e1' : '#3b1d0c';
    const handMut = flash ? '#ffffff' : '#d9b977';

    // 1. Spiked Green & Yellow Bowser Tail behind overalls
    const tailWag = Math.sin(t * (this.phase === 2 ? 7.5 : 4.2)) * 5;
    ctx.fillStyle = shellGreen;
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, -46 - bob);
    ctx.lineTo(-56, -34 + tailWag - bob);
    ctx.lineTo(-64, -46 + tailWag - bob);
    ctx.lineTo(-22, -62 - bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-52, -40 + tailWag * 0.7 - bob, 26, 7);
    ctx.fillStyle = horn;
    ctx.fillRect(-42, -55 + tailWag * 0.4 - bob, 7, 11);
    ctx.fillRect(-56, -50 + tailWag * 0.8 - bob, 6, 9);

    // 2. Massive Green Spiked Bowser Shell with Thick White Rim
    ctx.save();
    ctx.translate(-22, -74 - bob);
    ctx.fillStyle = shellGreen;
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2.2;
    ctx.fillRect(-26, -30, 34, 58);
    ctx.strokeRect(-26, -30, 34, 58);
    // White-cream shell rim
    ctx.fillStyle = shellRim;
    ctx.fillRect(-2, -32, 12, 62);
    ctx.strokeRect(-2, -32, 12, 62);
    // 3 stepped ivory voxel shell spikes w/ orange base collars
    const spikeYs = [-20, -1, 18];
    for (let s = 0; s < spikeYs.length; s++) {
      const sy = spikeYs[s];
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-31, sy - 6, 6, 12);
      ctx.fillStyle = horn;
      ctx.fillRect(-43, sy - 4, 13, 8);
      ctx.fillRect(-50, sy - 2, 8, 4);
    }
    ctx.restore();

    // 3. Back Arm (red torn sleeve + green scaly forearm + spiked cuff + claws)
    const airRaise = this.isGrounded === false ? -2.0 : 0;
    ctx.save();
    ctx.translate(-14, -88 - bob);
    ctx.rotate(airRaise ? -2.1 : -stride * 0.04 + 0.25);
    ctx.fillStyle = redShirt;
    ctx.fillRect(-10, 0, 18, 16);
    ctx.fillStyle = scaleDark;
    ctx.fillRect(-9, 16, 16, 22);
    ctx.fillStyle = '#141418';
    ctx.fillRect(-11, 34, 20, 9);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(-8, 36, 4, 4);
    ctx.fillRect(1, 36, 4, 4);
    ctx.fillStyle = handMut;
    ctx.fillRect(-9, 43, 17, 13);
    ctx.restore();

    // 4. Sturdy Blue Overall Legs & Dark Brown Mario Boots (flush at y = 0)
    const legLiftL = this.isGrounded === false ? -10 : 0;
    const legLiftR = this.isGrounded === false ? -4 : 0;
    ctx.fillStyle = blueOver;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.fillRect(-18 + stride, -42 + legLiftL, 18, 28);
    ctx.strokeRect(-18 + stride, -42 + legLiftL, 18, 28);
    ctx.fillRect(2 - stride, -42 + legLiftR, 18, 28);
    ctx.strokeRect(2 - stride, -42 + legLiftR, 18, 28);
    // Boots
    ctx.fillStyle = flash ? '#e2e8f0' : '#4a2810';
    ctx.fillRect(-19 + stride, -15 + legLiftL, 24, 15);
    ctx.strokeRect(-19 + stride, -15 + legLiftL, 24, 15);
    ctx.fillRect(1 - stride, -15 + legLiftR, 24, 15);
    ctx.strokeRect(1 - stride, -15 + legLiftR, 24, 15);

    // 5. Torso: Red Mario Shirt + Blue Overalls w/ Two Gold Buttons
    ctx.fillStyle = redShirt;
    ctx.fillRect(-22, -94 - bob, 44, 52);
    ctx.strokeRect(-22, -94 - bob, 44, 52);
    ctx.fillStyle = blueOver;
    ctx.fillRect(-22, -56 - bob, 44, 16);
    ctx.fillRect(-15, -78 - bob, 32, 36);
    ctx.strokeRect(-15, -78 - bob, 32, 36);
    // Straps
    ctx.fillRect(-13, -94 - bob, 8, 20);
    ctx.fillRect(7, -94 - bob, 8, 20);
    // Shiny gold overall buttons
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-12, -77 - bob, 7, 7);
    ctx.fillRect(8, -77 - bob, 7, 7);

    // 6. Voxel Head: Peach Mario Face + Green Scaly Patches + Fierce Eyes + Mustache + Fangs
    ctx.save();
    ctx.translate(2, -118 - bob);
    // Face base
    ctx.fillStyle = skin;
    ctx.fillRect(-21, -20, 42, 40);
    ctx.strokeRect(-21, -20, 42, 40);
    // Brown hair back & sideburn
    ctx.fillStyle = hair;
    ctx.fillRect(-22, -20, 12, 26);
    ctx.fillRect(-13, -8, 6, 14);
    // Patchy mottled green Bowser scales on forehead, cheek & chin
    ctx.fillStyle = scaleDark;
    ctx.fillRect(-6, -19, 10, 8);
    ctx.fillRect(10, -19, 9, 7);
    ctx.fillRect(-12, 2, 11, 14);
    ctx.fillRect(14, 10, 7, 9);
    ctx.fillStyle = scaleBright;
    ctx.fillRect(2, -18, 9, 7);
    ctx.fillRect(-8, -4, 7, 10);
    ctx.fillRect(-4, 13, 18, 6);

    // Angry furrowed dark-brown brows + glowing yellow/red eyes
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-4, -9, 10, 8);
    ctx.fillRect(10, -9, 10, 8);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, -8, 5, 6);
    ctx.fillRect(13, -8, 5, 6);
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.moveTo(-6, -13);
    ctx.lineTo(7, -9);
    ctx.lineTo(7, -12);
    ctx.lineTo(-6, -16);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(21, -15);
    ctx.lineTo(9, -9);
    ctx.lineTo(9, -12);
    ctx.lineTo(21, -18);
    ctx.closePath();
    ctx.fill();

    // Chunky peach Mario nose
    ctx.fillStyle = skin;
    ctx.fillRect(9, -2, 18, 10);
    ctx.strokeRect(9, -2, 18, 10);

    // Open growling mouth + two sharp white Bowser fangs + fiery breath ember
    const mh = 5 + jaw * 9;
    ctx.fillStyle = '#1f0707';
    ctx.fillRect(0, 9, 19, mh);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, 9, 4, 6);
    ctx.fillRect(13, 9, 4, 6);
    if (this.mouthFireCharge > 0.08) {
      const fr = 6 + this.mouthFireCharge * 11;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(16, 12 + mh * 0.3, fr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(16, 12 + mh * 0.3, fr * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thick dark-brown Mario mustache
    ctx.fillStyle = hair;
    ctx.fillRect(-2, 5, 24, 6);
    ctx.fillRect(-5, 3, 6, 5);
    ctx.fillRect(19, 3, 5, 5);

    // Red Mario Cap + Visor Brim + White Emblem w/ Bold "M"
    ctx.fillStyle = redCap;
    ctx.fillRect(-24, -36, 48, 18);
    ctx.strokeRect(-24, -36, 48, 18);
    ctx.fillRect(-20, -42, 38, 7);
    // Front brim
    ctx.fillRect(-2, -23, 34, 7);
    ctx.strokeRect(-2, -23, 34, 7);
    // White circular emblem + "M"
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.arc(10, -29, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#991b1b';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M', 10, -28);

    // Dual Curved Ivory Bowser Horns Piercing Both Sides of the Red Cap!
    // Back horn
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-26, -34, 6, 10);
    ctx.fillStyle = horn;
    ctx.fillRect(-35, -36, 11, 8);
    ctx.fillRect(-39, -48, 9, 14);
    ctx.fillRect(-37, -56, 6, 10);
    // Front horn
    ctx.fillStyle = '#d97706';
    ctx.fillRect(20, -34, 6, 10);
    ctx.fillStyle = horn;
    ctx.fillRect(23, -36, 10, 8);
    ctx.fillRect(27, -48, 8, 14);
    ctx.fillRect(26, -55, 6, 9);
    ctx.restore(); // head

    // 7. Front Bulky Arm (Torn Red Sleeve + Scaly Forearm + Spiked Cuff + Claws + Optional Held Axe)
    const frontArmRot = this.isGrounded === false
      ? -2.2
      : (this.holdingAxe
        ? -2.35
        : (this.state === 'axe_attack'
          ? -2.0 + this.getActionRenderPhase() * 2.8
          : (this.state === 'fire_attack' || this.state === 'phase_shift' ? -1.1 : stride * 0.04 - 0.18)));
    ctx.save();
    ctx.translate(10, -88 - bob);
    ctx.rotate(frontArmRot);
    // Torn red sleeve
    ctx.fillStyle = redShirt;
    ctx.fillRect(-10, 0, 20, 17);
    ctx.strokeRect(-10, 0, 20, 17);
    // Green-mottled forearm
    ctx.fillStyle = skin;
    ctx.fillRect(-9, 17, 18, 22);
    ctx.fillStyle = scaleDark;
    ctx.fillRect(-9, 18, 10, 11);
    ctx.fillRect(0, 28, 9, 10);
    ctx.fillStyle = scaleBright;
    ctx.fillRect(-1, 20, 9, 8);
    ctx.fillRect(-8, 30, 8, 8);
    ctx.strokeRect(-9, 17, 18, 22);
    // Chunky black Bowser wrist cuff with white voxel studs
    ctx.fillStyle = '#141418';
    ctx.fillRect(-12, 35, 24, 10);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(-9, 38, 4, 4);
    ctx.fillRect(-2, 38, 4, 4);
    ctx.fillRect(5, 38, 4, 4);
    // Clawed mutated hand
    ctx.fillStyle = handMut;
    ctx.fillRect(-10, 45, 20, 14);
    ctx.strokeRect(-10, 45, 20, 14);
    ctx.fillStyle = horn;
    ctx.fillRect(-8, 58, 4, 7);
    ctx.fillRect(-1, 58, 4, 8);
    ctx.fillRect(6, 58, 4, 7);

    // Held gleaming double-bladed battle-axe during windup!
    if (this.holdingAxe) {
      ctx.save();
      ctx.translate(8, 52);
      ctx.rotate(0.6);
      drawVoxelAxe2D(ctx);
      ctx.restore();
    }
    ctx.restore(); // front arm

    ctx.restore(); // root
  };
}

function drawVoxelAxe2D(ctx) {
  // Handle + gold pommel
  ctx.fillStyle = '#5c3415';
  ctx.fillRect(-3.5, -26, 7, 50);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-5.5, 20, 11, 6);
  ctx.fillRect(-6, -16, 12, 8);
  // Double-bladed steel head w/ fiery gold edges
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.6;
  ctx.fillRect(-22, -22, 44, 18);
  ctx.fillRect(-26, -26, 8, 26);
  ctx.fillRect(18, -26, 8, 26);
  ctx.strokeRect(-26, -26, 8, 26);
  ctx.strokeRect(18, -26, 8, 26);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-27, -25, 3, 24);
  ctx.fillRect(24, -25, 3, 24);
}

/** Draws Bowsy Mario's spinning thrown battle-axes & bouncing fireballs in 2D. */
export function drawBowsyMarioProjectiles2D(ctx, crowded = false) {
  const list = bowsyMarioState.projectiles;
  if (!list || list.length === 0) return;

  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (!p || p.isDead) continue;

    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.kind === 'bowsy_axe') {
      ctx.rotate(p.angle || 0);
      drawVoxelAxe2D(ctx);
    } else {
      const sq = p.squashTimer > 0 ? (p.squashTimer / 0.14) * 0.28 : 0;
      ctx.scale(1 + sq, 1 - sq);
      ctx.rotate(p.angle || 0);
      if (!crowded) {
        ctx.shadowColor = '#f97316';
        ctx.shadowBlur = 12;
      }
      // Blazing bouncing fireball
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-13, -13, 26, 26);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -4, 8, 8);
    }
    ctx.restore();
  }
}

/** Draws cured, cheerful normal Mario waving & hopping after Bowsy Mario is defeated! */
export function drawCuredMarios2D(ctx, crowded = false) {
  const list = bowsyMarioState.curedMarios;
  if (!list || list.length === 0) return;

  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (!m || m.isDead) continue;
    const p = Math.max(0, Math.min(1, m.transformProgress ?? 1));
    const scale = 1.0 - p * 0.16;
    const dir = m.facing >= 0 ? 1 : -1;
    const wave = Math.sin(m.wavePhase || 0) * 0.42;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, m.alpha ?? 1));

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(m.x, (m.groundY || m.y) - 2, 26 * scale, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expanding golden purification sparkle burst during first 0.58s
    if (p < 1) {
      ctx.save();
      ctx.globalAlpha *= (1 - p) * 0.8;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(m.x, m.y - 54, 24 + p * 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.translate(m.x, m.y);
    ctx.scale(dir * scale, scale);
    if (!crowded) {
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = p < 1 ? 20 : 8;
    }

    // Floating golden celebration stars
    for (let s = 0; s < 5; s++) {
      const ang = (m.age || 0) * 3.1 + (s * Math.PI * 2) / 5;
      const sx = Math.cos(ang) * (36 + (1 - p) * 24);
      const sy = -62 - ((m.age * 38 + s * 18) % 66);
      ctx.fillStyle = s % 2 === 0 ? '#fde047' : '#ffffff';
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
    }

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    // Boots & blue overall legs
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(-14, -34, 13, 22);
    ctx.strokeRect(-14, -34, 13, 22);
    ctx.fillRect(2, -34, 13, 22);
    ctx.strokeRect(2, -34, 13, 22);
    ctx.fillStyle = '#5c3415';
    ctx.fillRect(-15, -13, 18, 13);
    ctx.strokeRect(-15, -13, 18, 13);
    ctx.fillRect(1, -13, 18, 13);
    ctx.strokeRect(1, -13, 18, 13);

    // Clean red Mario shirt + bright blue overalls + gold buttons
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-17, -74, 34, 42);
    ctx.strokeRect(-17, -74, 34, 42);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(-17, -44, 34, 12);
    ctx.fillRect(-12, -62, 25, 28);
    ctx.strokeRect(-12, -62, 25, 28);
    ctx.fillRect(-10, -74, 6, 15);
    ctx.fillRect(5, -74, 6, 15);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-9, -60, 5, 5);
    ctx.fillRect(6, -60, 5, 5);

    // Left resting arm + crisp white Mario glove
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-24, -70, 9, 22);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-26, -50, 12, 11);
    ctx.strokeRect(-26, -50, 12, 11);

    // Right waving arm raised high with white Mario glove!
    ctx.save();
    ctx.translate(15, -68);
    ctx.rotate(-2.45 + wave);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-5, 0, 10, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-7, 22, 14, 13);
    ctx.strokeRect(-7, 22, 14, 13);
    ctx.restore();

    // Clean cheerful Normal Mario head (NO horns, NO green scales, NO fangs!)
    ctx.save();
    ctx.translate(1, -93);
    ctx.fillStyle = '#f7c59f';
    ctx.fillRect(-16, -16, 32, 32);
    ctx.strokeRect(-16, -16, 32, 32);
    // Hair & sideburn
    ctx.fillStyle = '#4a2511';
    ctx.fillRect(-17, -16, 9, 20);
    ctx.fillRect(-9, -6, 4, 10);
    // Bright friendly blue Mario eyes!
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1, -8, 7, 8);
    ctx.fillRect(8, -8, 7, 8);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(2, -7, 4, 6);
    ctx.fillRect(10, -7, 4, 6);
    // Peach Mario nose
    ctx.fillStyle = '#f7c59f';
    ctx.fillRect(7, -1, 13, 8);
    ctx.strokeRect(7, -1, 13, 8);
    // Mustache & big happy smile!
    ctx.fillStyle = '#4a2511';
    ctx.fillRect(0, 5, 18, 4.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, 10, 11, 4);
    // Clean red Mario "M" cap
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-18, -28, 36, 13);
    ctx.strokeRect(-18, -28, 36, 13);
    ctx.fillRect(-1, -18, 25, 5.5);
    ctx.strokeRect(-1, -18, 25, 5.5);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(8, -22, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M', 8, -21.5);
    ctx.restore(); // head

    ctx.restore();
  }
}
