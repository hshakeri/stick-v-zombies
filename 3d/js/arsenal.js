// ============================================================================
// The weapons, in both editions. Every weapon has a job: something it does that
// no other does. Their numbers are set so that a stage takes about as long with
// any of them (tests/choices.test.mjs, scripts/balance-bench.mjs --weapons).
//
//   Pencil         leaves a line on the floor that keeps hurting
//   Staff          reaches furthest and sweeps the whole crowd
//   Eraser         wipes shots out of the air
//   Toolbar Staff  pauses whoever it hits
//   Bazooka        one rocket, then it reloads
//   Stone Spear    pins: what it hits stays where it is
//   Hazard Sign    the shock jumps on to the next one
//   Vira-Blades    quick cuts that charge the Awakening
// ============================================================================
import { audio } from '../../js/engine/audio.js?v=10.9';
import { particles } from '../../js/engine/particles.js?v=10.9';
import { weapons } from '../../js/entities/weapons.js?v=10.9';
import { projectiles } from '../../js/entities/projectiles.js?v=10.9';
import { combat } from '../../js/systems/combat.js?v=10.9';
import { bowsyMarioState } from './bowsy_mario.js?v=2.5';
import { hasPair, hasPerk } from './perk_state.js?v=1.0';

const arm = (name, job, note, damage, range, knockback, cooldown, more = {}) => Object.freeze({ name, job, note, damage, range, knockback, cooldown, slashArc: Math.PI, stun: 0, ...more });
export const ARSENAL = Object.freeze({
  pencil: arm('Animator Giant Pencil', 'line', 'Leaves a line that keeps hurting.', 32, 150, 380, 0.38),
  staff: arm('Fighting Stick Staff', 'sweep', 'Longest reach. Sweeps the whole crowd.', 36, 165, 480, 0.34),
  eraser: arm('Giant Eraser', 'wipe', 'Wipes shots out of the air.', 68, 140, 460, 0.5, { stun: 0.45 }),
  toolbar_staff: arm('UI Toolbar Staff', 'pause', 'Pauses whoever it hits.', 45, 175, 260, 0.36, { stun: 0.8 }),
  pixel_bazooka: arm('8-Bit Pixel Bazooka', 'rocket', 'One big rocket, then it reloads.', 25, 120, 420, 0.42, { reload: 1.25, rocket: 60 }),
  stone_spear: arm('Prehistoric Stone Spear', 'pin', 'Pins: what it hits stays in reach.', 42, 205, 40, 0.36, { stun: 0.35 }),
  hazard_sign: arm('High-Voltage Caution Sign', 'shock', 'The shock jumps to the next one.', 58, 155, 420, 0.38, { shock: 0.7 }),
  vira_blades: arm('Dual Vira-Blades', 'quick', 'Quick cuts that charge the Awakening.', 30, 150, 300, 0.24, { charge: 2.5 })
});

export const LINE_TIME = 1.8;   // s a line of the Pencil lasts
export const LINE_HALF = 74;    // px to each side
export const LINE_TICK = 0.3;
export const LINE_DAMAGE = 11;
const WIPE_TIME = 0.28;

/** What the weapons have left in the arena: { x, z, left, tick }. */
export const inkLines = [];
let wiping = null; // { left, player }
export const jobCounts = { wiped: 0, shocked: 0, lined: 0 };

/** Puts the table above in place of the core's three weapons. */
export function installArsenal() {
  if (weapons._arsenal) return false;
  weapons._arsenal = true;
  const fists = weapons.getWeaponStats.bind(weapons);
  weapons.getWeaponStats = (type, level = 1) => {
    const w = ARSENAL[type];
    return w ? { ...w, damage: w.damage * (weapons.pencilSharpness || 1), range: w.range + (type === 'staff' ? weapons.staffRadiusBonus || 0 : 0) } : fists(type, level);
  };
  return true;
}

export function resetArsenal() {
  inkLines.length = 0;
  wiping = null;
}

/** Called when a weapon swing has begun, in both editions. */
export function onWeaponSwing(player) {
  const w = ARSENAL[player.weaponType];
  if (!w) return;
  const move = player.activeMove;
  if (move) move.stun = Math.max(move.stun || 0, w.stun);
  const front = player.x + player.facing * 74;
  if (w.job === 'line' || hasPerk('wet_ink')) {
    if (inkLines.length >= 8) inkLines.shift();
    inkLines.push({ x: front, y: player.y, z: player.z, left: LINE_TIME * (hasPerk('wet_ink') ? 1.8 : 1), tick: 0.18, power: player.damageMultiplier || 1 });
  }
  if (w.job === 'wipe') wiping = { left: WIPE_TIME, player };
  else if (w.job === 'rocket') {
    player.weaponTimer = Math.max(player.weaponTimer, w.reload);
    projectiles.spawnJavelin?.(player.x + player.facing * 42, player.y - 38, player.facing, Math.round(w.rocket * (player.damageMultiplier || 1)));
    particles.addShockwave(player.x + player.facing * 36, player.y - 38, 54, '#ef4444', 5);
  } else if (w.job === 'pause') particles.createHitSparks(player.x + player.facing * 56, player.y - 36, 7, '#38bdf8');
  else if (w.job === 'shock') particles.createHitSparks(front, player.y - 28, 6, '#facc15');
}

/** Called when a weapon has landed on something: `hit` is the list of who was there. */
export function onWeaponLanded(player, hit, zombies) {
  const w = ARSENAL[player.weaponType];
  if (!w || !hit.length) return;
  if (w.charge) player.addSuper?.(w.charge * hit.length);
  if (!w.shock) return;
  const last = hit.at(-1);
  const next = (zombies || []).filter((z) => z && !z.isDead && !hit.includes(z) && Math.abs(z.x - last.x) < 330)
    .sort((a, b) => Math.abs(a.x - last.x) - Math.abs(b.x - last.x)).slice(0, 2);
  for (const z of next) {
    z.takeDamage(w.damage * w.shock * (player.damageMultiplier || 1), Math.sign(z.x - last.x) || 1, 160);
    z.applyStun?.(0.5);
    particles.createHitSparks(z.x, z.y - 36, 9, '#facc15');
    jobCounts.shocked++;
  }
}

/** Steps what the weapons leave behind. */
export function stepArsenal(dt, zombies) {
  for (const l of inkLines) {
    l.left -= dt;
    l.tick -= dt;
    if (l.tick > 0) continue;
    l.tick = LINE_TICK;
    for (const z of zombies || []) {
      if (!z || z.isDead || z.isFriendly || Math.abs(z.x - l.x) > LINE_HALF + (z.radius || 18) * 0.5 || Math.abs(z.y - l.y) > 60) continue;
      if (Number.isFinite(l.z) && Number.isFinite(z.z) && Math.abs(l.z - z.z) > 60) continue;
      z.takeDamage(LINE_DAMAGE * l.power * (hasPair('wet_ink', 'chain_lightning') ? 1.5 : 1), 0, 0);
      particles.createHitSparks(z.x, z.y - 8, 2, '#ff9d2e');
      jobCounts.lined++;
    }
  }
  for (let i = inkLines.length - 1; i >= 0; i--) if (inkLines[i].left <= 0) inkLines.splice(i, 1);
  if (!wiping) return;
  wiping.left -= dt;
  const { player } = wiping;
  let n = 0;
  const near = (p) => Math.abs((p.x || 0) - (player.x + player.facing * 70)) < 125 && Math.abs((p.y || 0) - (player.y - 36)) < 95;
  for (const p of projectiles.projectiles || []) {
    if (!p?.isHostile || p.pendingRemoval || p.type === 'virabot' || p.type === 'doom_laser' || !near(p)) continue;
    p.pendingRemoval = true;
    n++;
  }
  for (const p of bowsyMarioState.projectiles) if (!p.isDead && near(p)) { p.isDead = true; n++; }
  for (const h of projectiles.hazards || []) if (h.duration > 0 && Math.abs(h.x - player.x) < 150) { h.duration = 0; n++; }
  if (n) {
    jobCounts.wiped += n;
    combat.noteMove?.('wipe');
    audio.sound?.('PageTear');
    particles.addComicPopup(player.x + player.facing * 70, player.y - 70, 'WIPED!', '#ff7ab0', '#ffffff');
  }
  if (wiping.left <= 0) wiping = null;
}

/** The Pencil's lines on the floor, for both editions. */
export function drawInkLines(ctx, { at = (x, y) => ({ x, y, scale: 1 }) } = {}) {
  for (const l of inkLines) {
    const alpha = Math.min(1, l.left / 0.4);
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [color, width] of [['#181937', 9], ['#ff9d2e', 5], ['#ffe3a8', 1.6]]) {
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const p = at(l.x - LINE_HALF + (LINE_HALF * 2 * i) / 8, l.y - 3 - (i % 2 ? 6 : 0), l.z || 0);
        if (i) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.restore();
  }
}
