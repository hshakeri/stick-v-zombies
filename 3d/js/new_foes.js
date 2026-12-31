// ============================================================================
// Two enemies for the second half, the same in both editions.
//
//   The Smudge    rubs out what is drawn: lines, walls, and the platform the
//                 player stands on. A line in its way is a present: it has to
//                 stop and wipe it, with its back open.
//   The Copycat   does the last thing the player did, and is ready for it. Any
//                 other move catches it.
//
// They stand on the core's walker and lunge like the others (fight_questions.js).
// ============================================================================
import { canRubOut } from './room_shapes.js?v=1.0';
import { audio } from '../../js/engine/audio.js?v=11.8';
import { particles } from '../../js/engine/particles.js?v=11.8';
import { combat } from '../../js/systems/combat.js?v=11.8';
import { Zombie } from '../../js/entities/zombies.js?v=11.8';
import { asks, currentStrike, isAttacking } from './fight_questions.js?v=2.1';
import { kindOf } from './choices.js?v=1.9';
import { PLAYER_MOVES } from './rule_book.js?v=1.8';
import { pencil } from './pencil.js?v=2.0';

/** hp, speed, damage, radius, height, colour, stroke, scale, ink, score */
export const NEW_FOES = Object.freeze({
  smudge: [84, 96, 14, 20, 58, '#9aa1b5', 6, 1.05, 16, 190],
  copycat: [66, 165, 14, 17, 56, '#7ddcff', 4, 1, 18, 210]
});
export const WIPE_TIME = 1.5;       // s a line keeps a Smudge busy
export const WIPE_WARNING = 1.1;    // s a platform trembles before it is gone
export const PLATFORM_GONE = 6;     // s until it is drawn again
export const COPY_DELAY = 0.45;     // s before a Copycat has the new move
export const COPY_GUARD = 0.12;     // share of the damage its own move still does to it
const SMELLS_INK = 460;             // px from which a Smudge goes for a line
const AT_IT = 74;

/** How a Copycat lunges with each move. */
const COPIES = Object.freeze({
  punch: { reach: 215, tell: 0.5, speed: 640, hit: 1.7, rest: 1.2, pose: 'attack_cross' },
  weapon: { reach: 300, tell: 0.55, speed: 820, hit: 2, rest: 1.4, pose: 'weapon_slash' },
  uppercut: { reach: 230, tell: 0.5, speed: 660, hit: 1.9, rest: 1.3, pose: 'attack_uppercut' },
  slide: { reach: 290, tell: 0.55, speed: 860, hit: 1.7, rest: 1.4, pose: 'attack_slide' },
  grab: { reach: 205, tell: 0.6, speed: 580, hit: 2.2, rest: 1.4, pose: 'attack_spin' },
  dive: { reach: 260, tell: 0.55, speed: 740, hit: 2, rest: 1.4, pose: 'dive_kick' },
  air: { reach: 240, tell: 0.5, speed: 700, hit: 1.8, rest: 1.3, pose: 'attack_kick' }
});
export const MOVE_ICONS = Object.freeze({ punch: '👊', weapon: '✏️', uppercut: '⬆️', slide: '💨', grab: '🤼', dive: '⬇️', air: '🌀' });

let last = 'punch'; // the kind of the player's last blow that landed

/** What a Copycat is ready for, or null. */
export const copied = (z) => (z?.type === 'copycat' && !z.isDead && !(z._blank > 0) ? z._copied || null : null);

asks.copycat = (z, hit) => { const has = copied(z); return Boolean(has) && kindOf(hit.move) !== has; };
asks.smudge = (z) => z._wiping > 0;

// ---------------------------------------------------------------------------
// The Smudge
// ---------------------------------------------------------------------------

/** The nearest drawn thing a Smudge can get at: { x, rub() } */
function drawingNear(z, blocks, reach) {
  let best = null;
  let bestD = reach;
  const offer = (x, y, what, rub) => {
    const d = Math.abs(x - z.x);
    if (d < bestD && Math.abs(y - z.y) < 150) { bestD = d; best = { x, what, rub }; }
  };
  for (const line of pencil.lines) {
    if (Number.isFinite(z.z) && Math.abs((line.z || 0) - z.z) > 130) continue;
    for (const p of line.pts) offer(p.x, p.y, line, () => pencil.rub(line));
  }
  for (const s of pencil.springs) offer(s.x, s.y, s, () => { s.life = 0; });
  for (const b of blocks || []) if (b.hp > 0) offer(b.x, b.y, b, () => { b.hp = 0; });
  return best;
}

/** True while it is busy rubbing something out, or on its way to it. */
function smudgeAtWork(z, dt, groundY, blocks, platforms) {
  if (z.hurtTimer > 0 || z.stunTimer > 0 || z.freezeTimer > 0 || z.hookPullTimer > 0 || isAttacking(z) || z.lungeOpen > 0) {
    z._wiping = 0;
    return false;
  }
  const near = drawingNear(z, blocks, SMELLS_INK);
  if (!near) { z._wiping = 0; return false; }
  z.platforms = platforms;
  z.sketchBlocks = blocks;
  z.animTimer += dt;
  const gap = near.x - z.x;
  z.facing = gap >= 0 ? 1 : -1;
  if (Math.abs(gap) > AT_IT) {
    z._wiping = 0;
    z.vx = z.facing * z.speed * 1.5;
    z.pose = 'zombie_walk';
  } else {
    z.vx = 0;
    z._wiping = (z._wiping || 0) + dt;
    z.pose = Math.sin(z.animTimer * 16) > 0 ? 'attack_jab' : 'attack_cross';
    if (Math.random() < dt * 14) particles.createDust(near.x, z.y - 20, 1, -z.facing);
    if (z._wiping >= WIPE_TIME) {
      z._wiping = 0;
      near.rub();
      audio.sound('RuleBad');
      particles.addComicPopup(near.x, z.y - 60, 'RUBBED OUT!', '#9aa1b5', '#ffffff');
    }
  }
  z.applyPhysics(dt, groundY, blocks);
  return true;
}

/** Somebody up on a platform over a Smudge does not stay there for long. */
function stepPlatforms(dt, player, zombies, sm) {
  const all = [...(sm.platforms || []), ...(sm.movingPlatforms || [])];
  for (const p of all) {
    if (p._gone > 0 && (p._gone -= dt) <= 0) particles.addShockwave(p.x, p.y - (p.height || 20), 90, '#ffffff', 4);
    if (p._shaky > 0) p._shaky -= dt;
  }
  if (!player || player.isDead || !player.isGrounded || player.y > -70) return;
  const under = all.find((p) => !(p._gone > 0) && canRubOut(p) && Math.abs(player.x - p.x) < (p.width || 60) / 2 + 12 && Math.abs(player.y - (p.y - (p.height || 20))) < 14);
  if (!under) return;
  const z = zombies.find((o) => o.type === 'smudge' && !o.isDead && !(o.stunTimer > 0) && !(o.hurtTimer > 0) && !isAttacking(o)
    && Math.abs(o.x - under.x) < (under.width || 60) / 2 + 90 && o.y > player.y + 40);
  if (!z) { under._rubbed = 0; return; }
  under._rubbed = (under._rubbed || 0) + dt;
  under._shaky = 0.1;
  z._reachUp = 0.1;
  if (under._rubbed < WIPE_WARNING) return;
  under._rubbed = 0;
  under._gone = PLATFORM_GONE;
  audio.sound('RuleBad');
  particles.addComicPopup(under.x, under.y - 50, 'PLATFORM ERASED!', '#9aa1b5', '#ffffff');
}

/** The platforms that are rubbed out for now. */
export const isGone = (p) => p?._gone > 0;

// ---------------------------------------------------------------------------
// The Copycat
// ---------------------------------------------------------------------------

function stepCopycat(z, dt) {
  if (z._blank > 0) z._blank -= dt;
  if (z._copied !== last || !z._copied) {
    z._learning = (z._learning || 0) + dt;
    if (z._learning >= COPY_DELAY && !isAttacking(z)) {
      z._copied = last;
      z._learning = 0;
      z._shown = 0.5;
    }
  } else z._learning = 0;
  if (z._shown > 0) z._shown -= dt;
  z._lunge = COPIES[z._copied] || COPIES.punch;
}

/** Every frame, with the world. */
export function stepFoes(dt, { player, zombies, stageManager }) {
  if (stageManager && zombies) stepPlatforms(dt, player, zombies, stageManager);
}

// ---------------------------------------------------------------------------
// Looks (2D; the 3D props are in models3d.js)
// ---------------------------------------------------------------------------

const LOOKS = {
  smudge(c, z) {
    const t = z.animTimer;
    c.fillStyle = 'rgba(120, 126, 148, 0.55)';
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.ellipse(-20 + i * 9 + Math.sin(t * 3 + i) * 3, -6 - (i % 3) * 5, 13, 6, 0.2 * Math.sin(t + i), 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = '#5c6176';
    c.lineWidth = 3;
    for (const [y, w] of [[-44, 15], [-36, 19], [-28, 13]]) { c.beginPath(); c.moveTo(-w / 2, y + Math.sin(t * 5 + y) * 1.5); c.lineTo(w, y - 2); c.stroke(); }
    c.save();
    c.translate(22, -30 + (z._wiping > 0 ? Math.sin(t * 26) * 7 : 0));
    c.rotate(z._reachUp > 0 ? -1.2 : 0.35);
    c.fillStyle = '#ff9cb8';
    c.strokeStyle = '#3a2430';
    c.lineWidth = 2.5;
    c.beginPath(); c.rect(-7, -11, 14, 22); c.fill(); c.stroke();
    c.fillStyle = '#4a86ff';
    c.fillRect(-5.8, -10, 11.6, 9);
    c.restore();
  },
  copycat(c, z) {
    c.strokeStyle = 'rgba(230, 250, 255, 0.9)';
    c.setLineDash?.([4, 5]);
    c.lineDashOffset = -z.animTimer * 14;
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(1, -31, 21, 36, 0, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash?.([]);
  }
};

/** The move a Copycat is holding, over its head. `at` as for the other signs. */
export function drawCopied(ctx, zombies, at = (x, y) => ({ x, y, scale: 1 })) {
  for (const z of zombies || []) {
    const has = copied(z);
    if (!has) continue;
    const p = at(z.x, z.y - z.height - 20, z.z || 0);
    if (p.visible === false) continue;
    const k = (p.scale || 1) * (1 + 0.35 * Math.max(0, z._shown || 0));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(k, k);
    ctx.fillStyle = 'rgba(12, 32, 48, 0.88)';
    ctx.strokeStyle = '#7ddcff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-16, -15, 32, 28, 8);
    else ctx.rect(-16, -15, 32, 28);
    ctx.fill();
    ctx.stroke();
    ctx.font = "17px 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(MOVE_ICONS[has], 0, 0);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------

/** Install after installGameFeel. */
export function installNewFoes(stageManager = null, ZombieClass = Zombie) {
  const proto = ZombieClass?.prototype;
  if (stageManager && !stageManager._wipes) {
    stageManager._wipes = true;
    const solid = stageManager.getAllSolidPlatforms;
    stageManager.getAllSolidPlatforms = function withoutTheWiped() {
      const list = solid.call(this);
      if (!list.some(isGone)) return list;
      let n = 0;
      for (const p of list) if (!isGone(p)) list[n++] = p;
      list.length = n;
      return list;
    };
  }
  if (!proto || Object.hasOwn(proto, '_newFoes')) return false;
  proto._newFoes = true;

  const origStats = proto.initStats;
  proto.initStats = function initNewStats(type, wave) {
    const own = NEW_FOES[type];
    origStats.call(this, own ? 'walker' : type, wave);
    if (!own) return;
    // The walker's growth by stage, on this enemy's own numbers.
    const base = { hp: 45, speed: 110, damage: 12 };
    this.maxHp = this.hp = Math.round(this.maxHp * own[0] / base.hp);
    this.speed = Math.round(this.speed * own[1] / base.speed);
    this.damage = Math.round(this.damage * own[2] / base.damage);
    [, , , this.radius, this.height, this.color, this.strokeWidth, this.scale, this.inkReward, this.scoreReward] = own;
    this.officeTie = false;
  };

  const origUpdate = proto.update;
  proto.update = function updateNewFoes(dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets) {
    if (!this.isDead && NEW_FOES[this.type] && dt > 0) {
      if (this._reachUp > 0) this._reachUp -= dt;
      if (this.type === 'copycat') stepCopycat(this, dt);
      else if (smudgeAtWork(this, dt, groundY, sketchBlocks, platforms)) return undefined;
    }
    return origUpdate.call(this, dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets);
  };

  const origDamage = proto.takeDamage;
  proto.takeDamage = function takeDamageCopied(amount, dir = 1, power = 380, crit = false, ...rest) {
    const has = copied(this);
    const hit = has && currentStrike();
    if (hit && !(this.stunTimer > 0)) {
      if (kindOf(hit.move) === has) {
        this._block = globalThis.performance?.now?.() ?? 0;
        audio.sound('PropHit');
        particles.addComicPopup(this.x, this.y - this.height - 34, 'COPIED!', '#7ddcff', '#ffffff');
        return origDamage.call(this, amount * COPY_GUARD, dir, power * 0.15, false, ...rest);
      }
      const res = origDamage.call(this, amount, dir, power, crit, ...rest);
      this._blank = 2; // it has to look again
      this._copied = null;
      return res;
    }
    return origDamage.call(this, amount, dir, power, crit, ...rest);
  };

  const origLook = proto.drawTypeSilhouette;
  proto.drawTypeSilhouette = function drawNewFoes(ctx, quiet) {
    const look = LOOKS[this.type];
    if (!look) return origLook.call(this, ctx, quiet);
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.facing, 1);
    ctx.lineCap = ctx.lineJoin = 'round';
    look(ctx, this);
    ctx.restore();
    return undefined;
  };

  const origNote = combat.noteMove;
  combat.noteMove = function noteMoveToCopy(move) {
    const kind = move && kindOf(move);
    if (PLAYER_MOVES[kind]) last = kind;
    return origNote.call(this, move);
  };
  return true;
}

export function resetFoes() { last = 'punch'; }
