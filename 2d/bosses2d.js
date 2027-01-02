// ============================================================================
// Stick vs Zombies — Pure 2D Canvas Boss & Weapon Renderers
//   - Foldwing, The Light Sleeper, Old Tock, The Long Error, Nobody, Director Kaboom
//     and the Giant Cat: what they do to the world is here, their figures are in cast2d.js
//   - ChefScorchBoss      (secret boss, drawn in chef2d.js)
//   - MercenaryBoss       (Stage 33: Rocket Corp — Agent, Ballista, Primal, Hazard)
//   - 2D StickFigureRenderer weapon visuals (their numbers: 3d/js/arsenal.js)
// ============================================================================

import { StickFigureRenderer } from '../js/entities/stickman.js?v=12.3';
import { installArsenal } from '../3d/js/arsenal.js?v=2.4';
import {
  FoldwingBoss,
  LightSleeperBoss,
  OldTockBoss,
  LongErrorBoss,
  MercenaryBoss
} from '../3d/js/campaign3d.js?v=14.7';
import {
  ChefScorchBoss
} from '../3d/js/chef_scorch.js?v=3.8';
import { catPose } from '../3d/js/cat_pose.js?v=1.3';
import { titanPose } from '../3d/js/titan_pose.js?v=1.0';
import { orbPose, paintPrize } from '../3d/js/orb_pose.js?v=1.0';
import { LuckyOrb } from '../js/entities/lucky_orb.js?v=12.3';
import { NobodyBoss } from '../3d/js/secret_bosses.js?v=14.3';
import { Zombie } from '../js/entities/zombies.js?v=12.3';
import { drawCat, drawFoldwing, drawKaboom, drawLongError, drawNobody, drawOrb, drawScreenChunk, drawSleeper, drawTitan, drawTock } from './cast2d.js?v=1.3';
import { drawChefScorch2D } from './chef2d.js?v=2.1';

function drawCatInWorld(z, ctx) {
  ctx.save();
  ctx.translate(z.x, z.y);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 2, z.actionPhase === 'dash' ? 104 : 80, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, z.isGrounded ? 0 : -5);
  ctx.scale(z.facing * z.squashX, z.squashY);
  drawCat(ctx, catPose(z));
  ctx.restore();
}

function drawTitanInWorld(z, ctx) {
  ctx.save();
  ctx.translate(z.x, z.y);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(4, 2, 74, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(z.facing * z.squashX * 0.92, z.squashY * 0.92);
  drawTitan(ctx, titanPose(z));
  ctx.restore();
}

let installed2DBosses = false;

export function install2DBossAndWeaponRenderers() {
  if (installed2DBosses) return;
  installed2DBosses = true;

  // 1. The weapons' numbers and jobs: 3d/js/arsenal.js
  installArsenal();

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
      // Agent's toolbar staff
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

  // 3. FoldwingBoss 2D Canvas Renderer
  FoldwingBoss.prototype.draw = function drawFoldwingInWorld(ctx, crowded = false) {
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

    drawFoldwing(ctx, {
      t,
      flap: Math.sin(t * (this.phase === 2 ? 12 : 8.5)) * (1 - perch * 0.55),
      breath: this.state === 'breath_windup' ? 0.35 + this.getActionRenderPhase() * 0.65 : (this.state === 'breath_active' ? 1 : 0),
      rage: this.phase === 2 && !crowded,
      hurt: this.isHurt
    });
    ctx.restore();
  };

  // 4. LightSleeperBoss 2D Canvas Renderer (Stage 21: Hushabye City)
  LightSleeperBoss.prototype.draw = function drawLightSleeperInWorld(ctx, crowded = false) {
    if (this.isDead) return;
    const t = this.animTimer || 0;
    const dir = this.facing >= 0 ? 1 : -1;
    const flinch = this.flinchTimer > 0 ? Math.min(1, this.flinchTimer / 0.18) : 0;
    const flinchShiftX = flinch > 0 ? -dir * flinch * 4 : 0;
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
    if (flinch > 0) ctx.rotate(-flinch * 0.08);
    const act = this.getActionRenderPhase ? this.getActionRenderPhase() : 0;
    drawSleeper(ctx, {
      t,
      walk: Math.abs(this.vx) > 10 || this.state === 'charge_active' ? t * 9 : 0,
      swing: this.state === 'slam_windup' ? Math.min(1, act * 1.6) : (this.state === 'slam_active' ? 1 - act * 2.4 : 0),
      sonic: this.state === 'sonic_windup' ? act * 0.7 : (this.state === 'sonic_active' ? 1 : 0),
      ears: this.sniffing ? 1 : 0,
      awake: this.phase === 2,
      hurt: this.isHurt
    });
    ctx.restore();
  };

  // 5. OldTockBoss 2D Canvas Renderer (Stage 22: Thyme Garden)
  OldTockBoss.prototype.draw = function drawOldTockInWorld(ctx, crowded = false) {
    if (this.isDead) return;
    const isStatue = Boolean(this.isObserved || this.actionKind === 'tock_statue');
    const rawT = this.animTimer || 0;
    // Quantized jerky wooden puppet steps when unobserved; frozen at 0 when watched!
    const puppetT = isStatue ? 0 : Math.floor(rawT * 9) / 9;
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

    // 1. The thread of sparks from Old Tock to the clock in the arch (0, groundY - 134)
    const showTether = this.isHurt || this.actionKind === 'tock_surge' || this.state === 'phase_shift' || this.isAwakened;
    if (showTether) {
      const shrineX = 0;
      const shrineY = (this.groundY || 0) - 134;
      const chestX = this.x;
      const chestY = this.y - 78;

      ctx.save();
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.72)';
      ctx.lineWidth = this.actionKind === 'tock_surge' ? 4.5 : 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(chestX, chestY);
      ctx.lineTo(shrineX, shrineY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Orange sparks along the tether
      for (let p = 0; p < 6; p++) {
        const u = ((rawT * 2.4 + p / 6) % 1);
        const px = chestX + (shrineX - chestX) * u;
        const py = chestY + (shrineY - chestY) * u + Math.sin(u * Math.PI * 2 + rawT * 8) * 5;
        ctx.fillStyle = p % 2 === 0 ? '#f97316' : '#fde047';
        ctx.fillRect(px - 4, py - 4, 8, 8);
      }
      ctx.restore();
    }

    // 2. Root Snare Spikes erupting during roots_active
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
    ctx.save();
    ctx.scale(dir, 1);
    if (flinch > 0) ctx.rotate(-flinch * 0.12);
    const act = this.getActionRenderPhase ? this.getActionRenderPhase() : 0;
    drawTock(ctx, {
      t: puppetT,
      walk: Math.abs(this.vx) > 12 || this.state === 'blink_active' ? puppetT * 12 : 0,
      still: isStatue,
      slash: this.state === 'blink_active' ? 1 : (this.state === 'blink_windup' ? act * 0.4 : 0),
      plunge: this.state === 'roots_windup' ? -act * 0.6 : (this.state === 'roots_active' ? 1 : 0),
      heat: this.state === 'surge_windup' ? act : (this.state === 'surge_active' ? 1 : 0),
      late: this.phase === 2,
      hurt: this.isHurt
    });
    ctx.restore();

    // Somebody is looking
    if (isStatue) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('👁 STOPPED', 0, -196);
    }

    ctx.restore();
  };

  // 5b. LongErrorBoss 2D Canvas Renderer (Stage 26: The Spillover)
  LongErrorBoss.prototype.draw = function drawLongErrorInWorld(ctx, crowded = false) {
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

    // 2. Slammed chunks of screen during chunk_slam
    if (this.state === 'chunk_slam' && this.dropXs) {
      ctx.save();
      for (let k = 0; k < this.dropXs.length; k++) {
        const cx = this.dropXs[k];
        drawScreenChunk(ctx, cx, gy - 24, 48, k % 2 ? 0.12 : -0.08);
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

    const act = this.getActionRenderPhase ? this.getActionRenderPhase() : 0;
    if (flinch > 0) ctx.rotate(-flinch * 0.1);
    drawLongError(ctx, {
      t,
      walk: Math.abs(this.vx) > 14 || this.state === 'blink_swipe' ? t * 9 : 0,
      jaw,
      glitch,
      reach: this.state === 'blink_swipe' ? -1 + act * 2 : (this.state === 'chunk_windup' ? -1 : (this.state === 'chunk_slam' ? 0.8 : (this.state === 'scream_attack' ? -0.6 : 0))),
      lift: this.state === 'chunk_windup',
      facing: dir,
      chunks: Math.max(0, Math.min(3, this.heldChunks ?? 3)),
      hurt: this.isHurt
    });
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

  // The Lucky Orb fights in the core (lucky_orb.js); this is its figure, and its prizes
  LuckyOrb.prototype.drawFigure = function drawLuckyOrb(ctx) {
    const p = orbPose(this);
    const high = Math.max(0, this.groundY - this.y);
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${0.28 - Math.min(0.16, high / 900)})`;
    ctx.beginPath();
    ctx.ellipse(this.x, this.groundY + 2, 56 - Math.min(20, high * 0.12), 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(this.x, this.y);
    ctx.scale(this.facing < 0 ? -1 : 1, 1);
    drawOrb(ctx, p);
    ctx.restore();
  };
  LuckyOrb.prototype.drawPrize = function drawCapsule(ctx, x, y, index) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(this.animTimer * 9 + index) * 0.5);
    paintPrize(ctx, index, 21);
    ctx.restore();
  };

  // 7. Nobody and Director Kaboom have their fights elsewhere (secret_bosses.js, zombies.js)
  NobodyBoss.prototype.figure = function figure(ctx) {
    const act = this.getActionRenderPhase();
    drawNobody(ctx, {
      t: this.animTimer || 0,
      cast: this.state === 'pillars_windup' || this.state === 'bolts_cast' ? 0.3 + act * 0.7 : (this.state === 'pillars_active' ? 1 : 0),
      sweep: this.state === 'blink_strike' ? act : 0,
      loud: this.phase === 2,
      hurt: this.isHurt
    });
  };
  Zombie.prototype.drawReplayBoss = function drawDirectorOrCat(ctx, isFrozen = false) {
    if (this.type === 'giant_cat') {
      drawCatInWorld(this, ctx);
      return;
    }
    if (this.type === 'titan_boss') {
      drawTitanInWorld(this, ctx);
      return;
    }
    const act = this.actionPhase ? this.getActionRenderPhase() || 0 : 0;
    const blast = this.actionKind === 'kaboom_blast' && this.actionPhase !== 'recovery';
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 58, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(0, this.isGrounded ? Math.sin(this.animTimer * 2.4) * 2 : -5);
    ctx.scale(this.facing * this.squashX * 1.22, this.squashY * 1.22);
    if (this.actionKind === 'kaboom_leap') ctx.rotate(act * 0.1);
    const t = this.animTimer;
    drawKaboom(ctx, {
      t,
      walk: Math.abs(this.vx) > 12 && this.isGrounded ? t * 8 : 0,
      fuse: blast ? act * 0.92 : 0,
      shout: act * 0.8,
      swell: Math.max(this.swellScale || 0, blast ? act : 0),
      take: this.phase === 2 || this.hp < this.maxHp * 0.5 ? 2 : 1,
      facing: this.facing,
      hurt: this.isHurt,
      cold: isFrozen
    });
    ctx.restore();
  };

  // 8. Chef Scorch, drawn in chef2d.js
  ChefScorchBoss.prototype.draw = function drawChefScorch(ctx, crowded = false) {
    drawChefScorch2D(ctx, this, crowded);
  };
}
