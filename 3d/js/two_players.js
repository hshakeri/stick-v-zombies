// ============================================================================
// Two at one screen: what holds when a friend is there.
//
//   Co-op   whoever goes down lies there. A friend who stands beside them for a
//           moment helps them up; alone it takes longer. The stage is lost when
//           both are down. Upgrades and perks count for both.
//   Duel    best of three, with every move of the game. A row of hits gets
//           weaker and ends in a knockdown, so nobody is locked in a corner.
// ============================================================================
import { audio } from '../../js/engine/audio.js?v=12.5';
import { particles } from '../../js/engine/particles.js?v=12.5';
import { allies } from '../../js/entities/allies.js?v=12.5';
import { combat } from '../../js/systems/combat.js?v=12.5';
import { difficulty } from './difficulty.js?v=1.1';
import { markHitFlash } from './game_feel.js?v=4.7';

export const HELP_TIME = 1.4;      // s beside a friend to get them up
export const HELP_REACH = 84;
export const ALONE_TIME = 10;      // s until somebody gets up without help
export const HELPED_SHARE = 0.6;   // of their health
export const ALONE_SHARE = 0.35;
export const BOSS_FOR_TWO = 1.6;   // times the health of a boss with two against them
const PREY_TIME = 1.6;              // s an enemy stays after the same one
export const DUEL_SHARE = 0.24;    // of what the same blow does to a zombie
export const DUEL_ROW = [1, 0.9, 0.8, 0.65, 0.5, 0.4]; // every further hit of a row
export const DUEL_HOLD = 1.1;      // s before a round begins
/** In a duel the characters differ in how they move. Of their extra health and strength this much counts. */
export const DUEL_EDGE = 0.25;
const STAFF_SHARE = 0.8; // it reaches further
const NEXT_ROUND = 2.2;
const CORNERS = 320;
const IDLE = Object.freeze({ actions: Object.freeze({}), z: 0 });
/** What upgrades and perks change on a fighter; player 2 gets the same. */
const SHARED = ['lifesteal', 'jumpForce', 'throwBonus', 'reachBonus', 'counterHeal', 'awakenedDuration', 'grabCooldownMax', 'hookRange'];
const own = (v, otherwise) => (Number.isFinite(v) ? v : otherwise);

export class TwoPlayers {
  constructor(mega) {
    this.mega = mega;
    this.hold = 0;
  }

  get p2() { return this.mega.p2; }
  get coop() { return this.p2.active && this.p2.mode === 'coop'; }
  get duel() { return this.p2.active && this.p2.mode === 'versus'; }

  /** Everybody who plays, player 1 first. */
  heroes(player) { return this.p2.active ? [player, this.p2] : [player]; }
  /** Who this hero's blows are for. */
  targets(hero, player, enemies) {
    return this.duel ? [hero === this.p2 ? player : this.p2].filter((h) => h && !h.isDead) : enemies;
  }
  /** Whom the crowd goes for first: player 1, or player 2 while player 1 is down. */
  lead(player) { return this.coop && player?.isDead && !this.p2.isDead ? this.p2 : player; }
  /** Player 2 when they stand beside player 1, for everything that also goes for friends. */
  guest(player) { return this.coop && !this.p2.isDead && !player?.isDead ? this.p2 : null; }
  /** Whom this enemy is after: the nearer one, and the same one for a while. */
  prey(enemy, player) {
    const mate = this.guest(player);
    if (!mate) return this.lead(player);
    const now = this.mega.stageElapsed;
    const mine = enemy._prey;
    if ((mine !== player && mine !== mate) || mine.isDead || !(now < enemy._preyUntil) || now < enemy._preyUntil - PREY_TIME) {
      const far = (h) => Math.abs(h.x - enemy.x) + Math.abs(h.y - enemy.y) * 0.5 + Math.abs((h.z || 0) - (enemy.z || 0));
      enemy._prey = far(mate) < far(player) ? mate : player;
      enemy._preyUntil = now + PREY_TIME;
    }
    return enemy._prey;
  }
  /**
   * For one step of one enemy: the hero it is after in player 1's place, and the other among the
   * friends. Null when that changes nothing. Every boss goes for both this way, also those who
   * only ever knew one player.
   */
  aim(enemy, player, friends) {
    const mate = this.guest(player);
    if (!mate) return null;
    const hero = this.prey(enemy, player);
    const other = hero === mate ? player : mate;
    return { hero, other, hp: hero.hp, otherHp: other.hp, friends: hero === mate ? (friends || []).map((f) => (f === mate ? player : f)) : friends };
  }
  /** A boss who hits one of them hits both if they stand together. */
  echo(enemy, aim) {
    if (!aim || !enemy.isBoss) return;
    const { hero, other } = aim;
    const lost = aim.hp - hero.hp;
    if (lost <= 0 || other.isDead || other.hp < aim.otherHp || Math.abs(hero.x - other.x) > 78 || Math.abs(hero.y - other.y) > 70 || Math.abs((hero.z || 0) - (other.z || 0)) > 90) return;
    other.takeDamage(lost / difficulty().damage, Math.sign(other.x - enemy.x) || 1, 380);
  }
  /** Is this the end? One player: when they are down. Two: when both are. */
  lost(player) {
    const down = (h) => h.isDead && h.deathTimer <= 0;
    if (this.duel) return false;
    return down(player) && (!this.coop || down(this.p2));
  }
  /** In a duel they take turns at moving first, so that two blows at once are a fair draw. */
  get secondFirst() { return this.duel && (this.turn = !this.turn); }
  /** What a hero may do this frame: nothing before the bell or while dazed. */
  controls(hero, controls) {
    if (!this.duel) return controls;
    if (this.hold > 0 || hero.dazed > 0) return IDLE;
    for (let i = 1; i < 8; i++) if (controls.actions[`ally${i}`]) controls.actions[`ally${i}`] = false; // no calls for help
    return controls;
  }

  // -------------------------------------------------------------------------
  // Co-op
  // -------------------------------------------------------------------------

  /** A new room: both on their feet. */
  enter(player, x, groundY) {
    const { p2 } = this;
    for (const h of [player, p2]) if (h) { h.downTime = h.help = 0; }
    if (!this.coop) return;
    if (player?.isDead) this.raise(player, 1);
    p2.resetStageCombat?.(true);
    Object.assign(p2, { x, y: groundY, z: player?.z || 0, vx: 0, vy: 0, isGrounded: true, facing: 1 });
    p2.beginDrawIn?.();
  }

  /** Player 2 is as strong as player 1 has become; the character makes the difference. */
  match(player) {
    const { p2 } = this;
    const hp = own(player._appliedCharHpBonus, 0);
    const speed = own(player._appliedCharSpeedBonus, 0);
    const maxHp = Math.max(60, player.maxHp - hp + own(p2._appliedCharHpBonus, 0));
    if (maxHp > p2.maxHp && !p2.isDead) p2.hp += maxHp - p2.maxHp;
    p2.maxHp = maxHp;
    p2.hp = Math.min(p2.hp, maxHp);
    p2.speed = player.speed - speed + own(p2._appliedCharSpeedBonus, 0);
    p2.damageMultiplier = (player.damageMultiplier / (player._appliedCharDmgMult || 1)) * (p2._appliedCharDmgMult || 1);
    p2.superGainRate = player.superGainRate - own(player._appliedCharSuperBonus, 0) + own(p2._appliedCharSuperBonus, 0);
    for (const key of SHARED) if (player[key] !== undefined) p2[key] = player[key];
  }

  raise(hero, share, beside = null) {
    hero.isDead = false;
    hero.deathTimer = hero.downTime = hero.help = 0;
    hero.hp = Math.max(1, Math.round(hero.maxHp * share));
    Object.assign(hero, { vx: 0, vy: 0, isHurt: false, hurtTimer: 0, iFrames: 1.6, pose: 'idle', activeMove: null, bufferedMove: null, squashX: 0.8, squashY: 1.25 });
    if (beside) Object.assign(hero, { x: beside.x - (beside.facing || 1) * 46, y: beside.y, z: beside.z || 0, isGrounded: beside.isGrounded, standingPlatform: null, _fallingHole2D: null, _fallingHole3D: null });
  }

  stepCoop(dt, player, { zombies = [], queue = 0, groundY = 0 }) {
    const { p2 } = this;
    this.match(player);
    for (const z of zombies) {
      if (!z?.isBoss || z._forTwo || !(z.maxHp > 0)) continue;
      z._forTwo = true;
      z.maxHp = Math.round(z.maxHp * BOSS_FOR_TWO);
      z.hp = Math.round(z.hp * BOSS_FOR_TWO);
    }
    const quiet = !queue && !zombies.some((z) => z && !z.isDead);
    for (const [hero, friend] of [[player, p2], [p2, player]]) {
      if (!hero.isDead || hero.deathTimer > 0) continue;
      const gone = hero.y > groundY + 60; // down a hole: nobody can reach them
      hero.downTime = (hero.downTime || 0) + dt * (gone ? 3 : 1);
      if (friend.isDead) continue;
      const near = !gone && Math.abs(hero.x - friend.x) < HELP_REACH && Math.abs(hero.y - friend.y) < 90 && Math.abs((hero.z || 0) - (friend.z || 0)) < 120;
      hero.help = Math.max(0, (hero.help || 0) + (near ? dt : -dt * 0.6));
      if (hero.help >= HELP_TIME) {
        this.raise(hero, HELPED_SHARE);
        audio.playUpgradeBuy?.();
        particles.addComicPopup(hero.x, hero.y - 74, 'THANKS!', '#4ade80', '#0f172a');
        particles.addShockwave(hero.x, hero.y - 28, 130, '#4ade80', 7);
        combat.noteMove?.('help');
      } else if (hero.downTime >= ALONE_TIME || (quiet && hero.downTime > 0.8)) {
        this.raise(hero, ALONE_SHARE, gone ? friend : null);
        particles.addComicPopup(hero.x, hero.y - 74, quiet ? 'UP AGAIN!' : 'NOT DONE YET!', '#c084fc', '#0f172a');
      }
    }
  }

  // -------------------------------------------------------------------------
  // Duel
  // -------------------------------------------------------------------------

  beginDuel(player, groundY = 0) {
    allies.reset?.(false, false, false); // the squad watches from outside
    for (const hero of [player, this.p2]) if (hero) this.arm(hero, hero === player ? this.p2 : player);
    this.round(player, groundY);
  }

  round(player, groundY = 0) {
    this.hold = DUEL_HOLD;
    [[player, -1], [this.p2, 1]].forEach(([h, side]) => {
      if (!h) return;
      const power = h.superMeter; // earned power is kept
      h.resetStageCombat?.(true);
      Object.assign(h, { superMeter: this.mega.versusRound > 1 ? power : 0, x: side * CORNERS, y: groundY, z: 0, vz: 0, vx: 0, vy: 0, facing: -side, isGrounded: true, hitRow: 0, rowLeft: 0, dazed: 0, dazeRest: 0, pull: null });
      h.hp = h.maxHp;
    });
    combat.combo = 0;
  }

  /** Makes a fighter somebody the other one can hit, hook and throw. */
  arm(hero, foe) {
    if (hero.duelFoe) { hero.duelFoe = foe; return; }
    hero.duelFoe = foe;
    hero._calmTakeDamage = hero.takeDamage;
    hero._calmMaxHp = hero.maxHp;
    hero.maxHp = Math.round(100 + own(hero._appliedCharHpBonus, 0) * DUEL_EDGE);
    hero.hookClass = 'pullable';
    hero.grabWord = 'GOT YOU!';
    hero.takeDamage = (amount, dir = 0, power = 300, crit = false) => this.blow(hero, amount, dir, power, crit);
    hero.applyHookPull = (from, seconds = 0.34, stop = 76) => { hero.pull = { from, left: seconds, stop }; return true; };
    hero.applyStun = hero.applyFreeze = (seconds) => this.daze(hero, seconds);
  }

  disarm(hero) {
    if (!hero?.duelFoe) return;
    hero.takeDamage = hero._calmTakeDamage;
    hero.maxHp = hero._calmMaxHp;
    for (const key of ['duelFoe', '_calmTakeDamage', '_calmMaxHp', 'hookClass', 'grabWord', 'applyHookPull', 'applyStun', 'applyFreeze', 'pull', 'dazed']) delete hero[key];
  }

  daze(hero, seconds) {
    if (hero.dazeRest > 0 || hero.isDead) return false;
    hero.dazed = Math.min(0.35, seconds);
    hero.dazeRest = 5;
    particles.addComicPopup(hero.x, hero.y - 78, 'DAZED!', '#facc15', '#0f172a');
    return true;
  }

  blow(hero, amount, dir, power, crit) {
    if (this.over || hero.isDead || hero.isRolling || hero.iFrames > 0 || !(amount > 0)) return 0;
    const foe = hero.duelFoe;
    const row = hero.rowLeft > 0 ? hero.hitRow : 0;
    const beam = foe?.isFiringLaser && !foe.activeMove;
    const edge = own(foe?._appliedCharDmgMult, 1);
    const even = ((1 + (edge - 1) * DUEL_EDGE) / edge) * (foe?.weaponTimer > 0 && foe.weaponType === 'staff' ? STAFF_SHARE : 1);
    const dealt = Math.max(1, Math.round(amount * even * DUEL_SHARE * DUEL_ROW[Math.min(row, DUEL_ROW.length - 1)] * (beam ? 0.5 : 1) * (hero.isAwakened ? 0.5 : 1)));
    const grab = foe?.activeMove?.action === 'grab';
    const down = grab || (crit && power >= 560) || row + 1 >= DUEL_ROW.length;
    if (combat.striker !== foe) { combat.combo = 0; combat.striker = foe; } // a combo belongs to one of them
    hero.hp = Math.max(0, hero.hp - dealt);
    hero.hitRow = down ? 0 : row + 1;
    hero.rowLeft = 0.9;
    hero.iFrames = down ? 0.85 : 0.07;
    if (!hero.isAwakened || down) {
      Object.assign(hero, { isHurt: true, hurtTimer: down ? 0.4 : 0.24, activeMove: null, bufferedMove: null, attackTimer: 0, weaponTimer: 0, diveKick: false });
      if (dir) {
        hero.vx = dir * (grab ? 640 : Math.min(540, power * 0.6));
        hero.vy = down ? -330 : Math.min(hero.vy || 0, hero.isGrounded ? -70 : -130);
        if (down) hero.isGrounded = false;
      }
    }
    hero.addSuper?.(4);
    markHitFlash(hero);
    audio.playPlayerHurt?.();
    particles.addDamageText(hero.x, hero.y - 44, dealt, down, '#ffffff');
    particles.createHitSparks(hero.x, hero.y - 32, down ? 14 : 7, foe?.renderer?.color || '#ffcc33');
    if (hero.hp <= 0) hero.die();
    return dealt;
  }

  /** Before a hero moves: what a daze or somebody's hook does to them. */
  before(hero, dt) {
    if (!this.duel) return;
    if (hero.rowLeft > 0) hero.rowLeft -= dt;
    if (hero.dazed > 0) hero.dazed -= dt;
    if (hero.dazeRest > 0) hero.dazeRest -= dt;
    const { pull } = hero;
    if (!pull) return;
    pull.left -= dt;
    const gap = pull.from.x - hero.x;
    if (pull.left <= 0 || pull.from.isDead || hero.isRolling || hero.isDead || Math.abs(gap) <= pull.stop) { hero.pull = null; hero.vx *= 0.3; return; }
    hero.vx = Math.sign(gap) * 760;
    hero.isHurt = true;
    hero.hurtTimer = 0.1;
  }

  stepDuel(dt, player, { groundY = 0, camera = null }) {
    const { mega, p2 } = this;
    if (this.hold > 0) {
      this.hold -= dt;
      if (this.hold <= 0) particles.addComicPopup(0, groundY - 150, 'FIGHT!', '#facc15', '#0f172a');
      return;
    }
    if (mega.versusRoundResetTimer > 0) {
      mega.versusRoundResetTimer -= dt;
      if (mega.versusRoundResetTimer <= 0 && !mega.versusWinner) {
        mega.versusRound++;
        this.round(player, groundY);
        particles.addTextBanner(0, groundY - 110, `ROUND ${mega.versusRound}`, '#facc15');
      }
      return;
    }
    if (mega.versusWinner || !player || (player.hp > 0 && p2.hp > 0)) return;
    const both = player.hp <= 0 && p2.hp <= 0;
    for (const h of [player, p2]) if (h.hp <= 0 && !h.isDead) h.die();
    if (!both) mega[p2.hp <= 0 ? 'versusP1Wins' : 'versusP2Wins']++;
    const score = `${mega.versusP1Wins} : ${mega.versusP2Wins}`;
    camera?.addHitstop?.(0.09);
    camera?.addZoomPunch?.(0.09);
    audio.playFinisherImpact?.();
    if (mega.versusP1Wins >= 2 || mega.versusP2Wins >= 2) {
      mega.versusWinner = mega.versusP1Wins >= 2 ? 'P1' : 'P2';
      particles.addTextBanner(0, groundY - 150, `${mega.versusWinner} WINS THE DUEL!  ${score}`, '#facc15');
    } else {
      mega.versusRoundResetTimer = NEXT_ROUND;
      particles.addTextBanner(0, groundY - 130, both ? 'BOTH DOWN! ONCE MORE' : `${p2.hp <= 0 ? 'P1' : 'P2'} TAKES THE ROUND  ${score}`, p2.hp <= 0 ? '#ff9800' : '#c084fc');
      if (both) mega.versusRound--;
    }
  }

  /** The round is decided: nothing hurts any more. */
  get over() { return this.hold > 0 || this.mega.versusRoundResetTimer > 0 || Boolean(this.mega.versusWinner); }
}

/** Player 2 as the 2D edition shows them: the fighter, a tag, and how far a friend is with helping. */
export function drawSecond2D(ctx, mega, player, { wings } = {}) {
  const { p2, team } = mega;
  if (!p2.active) return;
  for (const hero of team.heroes(player)) if (hero?.isDead && hero.deathTimer <= 0 && team.coop) drawDown(ctx, hero, hero.x, hero.y);
  if (p2.isDead && p2.deathTimer <= 0) return;
  p2.draw(ctx);
  wings?.(ctx, p2);
  for (const [hero, name] of [[player, 'P1'], [p2, 'P2']]) if (hero && !hero.isDead) drawTag(ctx, name, hero.renderer.color, hero.x, hero.y - 92, hero.hp / hero.maxHp);
}

/** A colour for letters on dark and on light; the darkest fighter gets a pale one. */
export const tagColor = (color) => (/^#[0-3]/.test(color || '') ? '#dce4ff' : color || '#ffffff');

/** Above a head: who it is, and their health. */
export function drawTag(ctx, name, color, x, y, share) {
  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#14172a';
  ctx.fillStyle = '#14172a';
  ctx.fillRect(x - 25, y, 50, 8);
  ctx.fillStyle = share > 0.35 ? '#53efa6' : '#ff5d6c';
  ctx.fillRect(x - 23, y + 2, 46 * Math.max(0, Math.min(1, share)), 4);
  ctx.font = "800 13px 'Bungee', Impact, sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.strokeText(name, x, y - 4);
  ctx.fillStyle = tagColor(color);
  ctx.fillText(name, x, y - 4);
  ctx.restore();
}

/** Somebody who is down: flat on the floor, with a ring that fills while a friend helps. */
export function drawDown(ctx, hero, x, y) {
  const t = hero.downTime || 0;
  if (hero.renderer) {
    ctx.save();
    ctx.translate(x - 24, y - 5);
    ctx.rotate(Math.PI / 2);
    hero.renderer.draw(ctx, { x: 0, y: 0, facing: 1, pose: 'idle', animTimer: 0.3, isGrounded: true, isHurt: false, isAwakened: false, suppressGlow: true, alpha: 0.9 });
    ctx.restore();
  }
  drawHelpRing(ctx, hero, x, y - 46, t);
}

export function drawHelpRing(ctx, hero, x, y, t = hero.downTime || 0) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, 21, 0, Math.PI * 2);
  ctx.fillStyle = '#fff6dc';
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#14172a';
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#8d93a6';
  ctx.stroke();
  const share = Math.max((hero.help || 0) / HELP_TIME, t / ALONE_TIME);
  ctx.beginPath();
  ctx.arc(x, y, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, share));
  ctx.strokeStyle = hero.help > 0 ? '#53efa6' : '#c084fc';
  ctx.stroke();
  // Two arms that reach down
  ctx.font = "800 11px 'Bungee', Impact, sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#14172a';
  ctx.fillText(hero.help > 0 ? 'UP!' : 'HELP', x, y + 1);
  ctx.restore();
}
