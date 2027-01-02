// ============================================================================
// Bosses in three acts, the same in both editions.
//
//   Act one     the boss on its own: its moves, and the opening after each big one.
//   Act two     the arena joins in: things drop where the player stands. They
//               hit the boss just as hard, so it can be walked under them.
//   Act three   both at once, with shorter rests.
//
// Health stops at the end of an act, whatever hit it, so no burst skips one.
// After a big attack the boss is dizzy for a moment and takes more damage.
// At the end it is held at its last breath: any blow ends the fight, and the
// one that suits this boss earns extra ink.
//
// frame_pipeline.js steps this with the world and boss_acts_art.js draws it.
// The bosses' own code is untouched: this wraps the boss that is on stage.
// ============================================================================
import { audio, SOUNDS } from '../../js/engine/audio.js?v=12.1';
import { particles } from '../../js/engine/particles.js?v=12.1';
import { combat } from '../../js/systems/combat.js?v=12.1';
import { arenaCounts } from './world_play.js?v=2.4';
import { currentStrike } from './fight_questions.js?v=2.4';
import { hasPair, hasPerk } from './perk_state.js?v=1.0';
import { difficulty } from './difficulty.js?v=1.0';
import { speech3d } from './speech3d.js?v=13.2';
import { speakerKey } from './story_cast.js?v=2.2';

export const OPEN_BONUS = 1.6;              // damage taken while dizzy
export const OPEN_TIME = [1.7, 1.45, 1.2];  // s, by act
export const OPEN_REST = 3.2;               // s from the end of one opening to the next
export const BIG_ATTACK = 0.5;              // s an attack must have lasted to leave an opening
export const BREAK_TIME = 1.7;              // s between two acts
export const LAST_BREATH = 6;               // s before a beaten boss goes down by itself
export const STRIKE_WARNING = 1.05;         // s a drop is marked on the floor
export const STRIKE_RADIUS = 62;
export const STRIKE_DAMAGE = 14;
const STRIKE_FALL = 0.32;                   // s it can be seen falling
const STRIKE_HURTS_BOSS = 0.03;             // of its health
const LAST_REWARD = 60;
export const HEAT = [1, 1.05, 1.1];        // how hard a boss hits, by act

/**
 * hp       health in the campaign, as a multiple of what the boss class has (rush: in the other modes, 1 by default)
 * floors   where act two and act three begin
 * drop     what the arena drops (boss_acts_art.js draws it)
 * pattern  how it drops: chase (one after another at the player's feet), row
 *          (across the arena, with gaps), sweep (from one side to the other),
 *          pincer (from both sides inwards)
 * last     [move, words]: the blow that suits the end of this boss, and what it does
 */
const GUARDS = { hp: 3.1, squad: true, drop: 'pixel', pattern: 'chase', last: ['weapon', 'BREAK THE LOCK'] };
export const ACTS = Object.freeze({
  titan_boss: { hp: 4.1, floors: [0.5, 0.24], drop: 'rock', pattern: 'chase', last: ['uppercut', 'TOPPLE IT'] },
  dark_lord: { hp: 2.1, floors: [0.5, 0.24], drop: 'blade', pattern: 'row', last: ['weapon', 'CUT THE COPY'] },
  king_orange: { hp: 2.25, floors: [0.66, 0.33], drop: 'block', pattern: 'pincer', last: ['grab', 'TAKE THE STAFF'] },
  director_kaboom: { hp: 2.25, floors: [0.5, 0.24], drop: 'firework', pattern: 'chase', last: ['weapon', 'CUT THE FUSE'] },
  giant_cat: { hp: 3.4, floors: [0.5, 0.24], drop: 'yarn', pattern: 'sweep', last: ['grab', 'TUCK IT IN'] },
  lucky_orb: { hp: 2.7, floors: [0.5, 0.24], drop: 'dice', pattern: 'row', last: ['weapon', 'HIT IT HOME'] },
  foldwing: { hp: 2.3, floors: [0.5, 0.24], drop: 'crystal', pattern: 'pincer', last: ['uppercut', 'BRING IT DOWN'] },
  light_sleeper: { hp: 2.1, floors: [0.5, 0.24], drop: 'rock', pattern: 'sweep', last: ['grab', 'COVER ITS EARS'] },
  old_tock: { hp: 2.1, floors: [0.5, 0.24], drop: 'branch', pattern: 'chase', last: ['weapon', 'STOP THE CLOCK'] },
  long_error: { hp: 2.35, floors: [0.5, 0.24], drop: 'chunk', pattern: 'chase', last: ['grab', 'CLOSE THE WINDOW'] },
  h4c3r: { hp: 3.2, floors: [0.55, 0.27], drop: 'window', pattern: 'pincer', last: ['grab', 'TAKE BACK THE PENCIL'] },
  chef_scorch: { hp: 2.2, floors: [0.5, 0.24], drop: 'fire', pattern: 'chase', last: ['uppercut', 'PUT HIM OUT'] },
  nobody_boss: { hp: 2, rush: 1.15, floors: [0.5, 0.24], drop: 'chunk', pattern: 'pincer', last: ['weapon', 'LOG IT OUT'] },
  victim_boss: { hp: 2, floors: [0.5, 0.24], drop: 'window', pattern: 'row', last: ['weapon', 'SIGN IT YOURSELF'] },
  mercenary_agent: GUARDS, mercenary_ballista: GUARDS, mercenary_primal: GUARDS, mercenary_hazard: GUARDS
});

Object.assign(SOUNDS, {
  BossOpen: [2, 0.5, 0.2, (s) => { [2, 5].forEach((n, i) => s.bell(n, 0.35, 0.5, i * 0.08)); s.noise('bandpass', [900, 2600], 0.16, 0.25, { a: 0.03 }); }],
  ActBreak: [2, 0.62, 0.5, (s) => {
    s.struck(62, [1, 1.6, 2.3], 0.5, 0.9);
    s.noise('lowpass', [1400, 160], 0.7, 0.7, { a: 0.02 });
    for (const n of [-7, -5, -3]) s.brass(s.note(n), 0.9, 0.26, 0.12);
  }],
  DropFall: [0, 0.4, 0.05, (s) => s.tone('triangle', [900, 260], 0.3, 0.4, { a: 0.05 })],
  DropLand: [1, 0.6, 0.05, (s) => { s.struck(96, [1, 2.1, 3.4], 0.16, 0.8); s.noise('lowpass', [2600, 300], 0.18, 0.7); }],
  LastBreath: [2, 0.55, 0.5, (s) => { [5, 4, 2, 0].forEach((n, i) => s.bell(n, 0.6, 0.4, i * 0.13)); }]
});

const NEUTRAL = /^(idle|walk|recovery|recover|defeated|phase_shift|teleport)$/;
/** Whether a boss is in the middle of an attack, warning included. */
function attacking(z) {
  if (typeof z.state === 'string' && z.state) return !NEUTRAL.test(z.state);
  if (typeof z.actionPhase === 'string' && z.actionPhase) return !/^(idle|recovery)$/.test(z.actionPhase);
  return z.windupTimer > 0;
}
const flat = (a, b) => Math.hypot(a.x - b.x, Number.isFinite(a.z) && Number.isFinite(b.z) ? a.z - b.z : 0);
const pick = (list, n) => list[n % list.length];

export class BossActs {
  constructor() {
    /** What a move is called on the player's keys; the editions put the key next to it. */
    this.moveName = (move) => ({ weapon: 'WEAPON', grab: 'GRAB', uppercut: '↑ + HIT' })[move];
    this.reset();
  }

  /** At the start of a stage. */
  reset() {
    this.strikes = [];   // { x, z, t, age, drop, landed }
    this.queue = [];     // drops still to be marked: { in, at(player) }
    this.next = 4;
    this.lead = null;    // the boss whose acts are on show
    this.clock = 0;
    this.stage = 0;
    this.told = { open: 0, lure: 0 };
    this.hitting = null; // the drop that is landing on the player right now
  }

  /** The act of the boss on stage (1 to 3), or 0 without one. */
  get act() { return this.lead ? this.lead._acts.act : 0; }

  step(dt, { player, zombies, stageManager, groundY = 0, camera, mega, creative = false }) {
    const clock = stageManager?.stageTime || 0;
    const stage = stageManager?.isTrophyRoom ? 0 : stageManager?.currentStage;
    if (stage !== this.stage || clock < this.clock) { this.reset(); this.stage = stage; }
    this.clock = clock;
    this.player = player;
    this.groundY = groundY;
    this.camera = camera;
    const bosses = (zombies || []).filter((z) => z && !z.isDead && !z.isCured && !z.isFriendly && ACTS[z.type]);
    this.lead = null;
    for (const z of bosses) {
      const a = z._acts || this.begin(z, creative || (mega && mega.mode !== 'campaign') ? ACTS[z.type].rush || 1 : ACTS[z.type].hp);
      if (ACTS[z.type].squad) a.act = bosses.length >= 4 || !a.met ? 1 : bosses.length > 1 ? 2 : 3;
      a.met ||= bosses.length >= 4;
      this.follow(z, a, dt);
      if (!this.lead || a.act > this.lead._acts.act) this.lead = z;
    }
    if (player) player._bossHeat = this.lead ? HEAT[this.act - 1] : 1; // read by game_feel.js wrapDamageFeedback
    this.stepDrops(dt, player, zombies);
  }

  /** Takes charge of a boss that has just come on stage. */
  begin(z, hp) {
    const cfg = ACTS[z.type];
    const a = z._acts = { act: 1, busy: 0, open: 0, hold: 0, rest: 1, pause: 0, last: 0, met: false, turns: 0 };
    z.maxHp = Math.round(z.maxHp * hp);
    z.hp = Math.min(z.maxHp, Math.round(z.hp * hp));
    const { update, takeDamage } = z;
    const own = ['update', 'takeDamage'].map((k) => [k, Object.hasOwn(z, k) ? z[k] : null]);
    const self = this;
    /** The boss's own way to take a blow, and to fall. */
    a.strike = (n, dir = 1, power = 200) => takeDamage.call(z, n, dir, power);
    a.release = () => { for (const [k, fn] of own) { if (fn) z[k] = fn; else delete z[k]; } };
    z.update = function updateInActs(dt, groundY, ...rest) {
      if (a.hold <= 0 || this.isDead) return update.call(this, dt, groundY, ...rest);
      // Dizzy, between two acts, or beaten: it only sways where it stands.
      a.hold -= dt;
      this.animTimer = (this.animTimer || 0) + dt * 0.5;
      this.vx = 0;
      this.pose = a.last > 0 ? 'crouch' : 'hurt';
      this.hurtTimer = Math.max(0, (this.hurtTimer || 0) - dt);
      if (this.hurtTimer <= 0) this.isHurt = false;
      if (Number.isFinite(groundY) && this.y < groundY) this.y = Math.min(groundY, this.y + 620 * dt);
      return undefined;
    };
    z.takeDamage = function damageInActs(amount, ...rest) {
      if (this.isDead) return takeDamage.call(this, amount, ...rest);
      if (a.last > 0) return self.lastBlow(this, a, (n) => takeDamage.call(this, n, ...rest));
      if (a.pause > 0) {
        particles.createHitSparks(this.x, this.y - 40, 2, '#ffffff');
        return undefined;
      }
      // The blow is counted above the health bar's end, so it can never run past an act.
      const before = this.hp;
      const room = 1e6;
      this.hp = before + room;
      const result = takeDamage.call(this, a.open > 0 ? amount * OPEN_BONUS * (hasPerk('critic') ? (hasPair('long_opening', 'critic') ? 1.5 : 1.35) : 1) : amount, ...rest);
      const dealt = Math.max(0, before + room - this.hp);
      const floor = self.floorOf(this, a);
      this.hp = Math.max(floor, before - dealt);
      if (this.hp <= floor) self.endAct(this, a);
      return result;
    };
    // A guard of the squad only makes its stand when it is the last one.
    a.floors = cfg.floors ? cfg.floors.map((f) => Math.ceil(z.maxHp * f) - 1) : null;
    return a;
  }

  floorOf(z, a) {
    if (!a.floors) return a.act === 3 ? 1 : 0;
    return a.act < 3 ? a.floors[a.act - 1] : 1;
  }

  endAct(z, a) {
    const cfg = ACTS[z.type];
    if (!a.floors && a.act < 3) { // a guard falls, and the others go on
      this.fell(z, a, (n) => a.strike(n));
      return;
    }
    a.open = a.busy = 0;
    this.strikes.length = this.queue.length = 0;
    if (a.act === 3) {
      a.last = LAST_BREATH;
      a.hold = LAST_BREATH + 1;
      this.settle(z);
      audio.sound('LastBreath');
      this.camera?.addShake?.(0.3);
      return;
    }
    a.act++;
    a.pause = BREAK_TIME;
    a.hold = 0; // first its own code gets to change its phase; then follow() keeps it still
    a.rest = 1.5;
    this.next = BREAK_TIME + 0.6;
    this.settle(z);
    audio.sound('ActBreak');
    this.camera?.addShake?.(0.5);
    particles.addShockwave(z.x, z.y - 40, 260, '#ffd400', 12);
    particles.addTextBanner(z.x, z.y - 150, a.act === 2 ? 'ACT 2' : 'LAST ACT', '#ffd400');
    // Room to breathe: whoever stands on top of the boss is pushed off, unhurt.
    const p = this.player;
    if (p && Math.abs(p.x - z.x) < 170) p.vx = (p.x >= z.x ? 1 : -1) * 520;
    if (a.act === 3) speech3d.triggerNamedBanter(`boss_${speakerKey(z.type)}_last`, { anchor: z });
  }

  /** Puts a boss down from whatever it was doing. */
  settle(z) {
    if (typeof z.state === 'string' && z.state !== 'phase_shift') {
      z.state = 'idle';
      z.stateTimer = 0;
    }
    if (typeof z.actionPhase === 'string') { z.actionPhase = 'idle'; z.actionTimer = 0; }
    z.windupTimer = 0;
    z.vx = 0;
    z.vy = 0;
  }

  /** One boss, one frame. */
  follow(z, a, dt) {
    if (a.floors && a.act < 3 && z.hp < a.floors[a.act - 1]) { // hurt by something that skips takeDamage
      z.hp = a.floors[a.act - 1];
      this.endAct(z, a);
    }
    a.pause = Math.max(0, a.pause - dt);
    if (a.pause > 0.3 && a.hold <= 0 && z.state !== 'phase_shift' && z.type !== 'h4c3r') { // H4C3R redraws the stage meanwhile
      this.settle(z);
      a.hold = a.pause - 0.25;
    }
    if (a.last > 0) {
      a.last -= dt;
      if (a.last <= 0) this.lastBlow(z, a, (n) => a.strike(n, 1, 100));
      return;
    }
    if (a.open > 0) {
      a.open -= dt;
      if (a.open <= 0) a.rest = OPEN_REST - a.act * 0.4;
      return;
    }
    a.rest -= dt;
    if (z.stunTimer > 0.3) z.stunTimer = 0.3; // no weapon holds a boss still on its own
    if (attacking(z)) a.busy += dt;
    else if (a.busy > 0) {
      const big = a.busy >= BIG_ATTACK;
      a.busy = 0;
      if (a.act === 3 && z.actionCooldown > 0) z.actionCooldown *= 0.6;
      if (big && a.rest <= 0 && a.pause <= 0) this.openUp(z, a, OPEN_TIME[a.act - 1], 'open');
    }
  }

  /** A boss is dizzy: hit it now. */
  openUp(z, a, seconds, why) {
    a.open = a.hold = Math.max(a.open, seconds * (hasPerk('long_opening') ? 1.4 : 1));
    a.busy = 0;
    this.settle(z);
    audio.sound('BossOpen');
    if (why === 'lure') {
      arenaCounts.lured = (arenaCounts.lured || 0) + 1;
      particles.addComicPopup(z.x, z.y - 120, 'OWN GOAL!', '#e0325a', '#fff8d8');
    }
    const told = this.told[why]++;
    // Orange says it the first time, and now and then after that.
    if (told % 4 === 0) speech3d.onCombatEvent('boss_open', { anchor: this.player, why });
  }

  /** The end: any blow will do, and the one that suits this boss pays. */
  lastBlow(z, a, strike) {
    const [move] = ACTS[z.type].last;
    const hit = currentStrike();
    // A shot lands without a swing of its own: whoever has just fired gets the credit.
    const blow = hit ? (this.player?.activeMove?.action === 'weapon' ? 'weapon' : hit.move) : this.player?.weaponTimer > 0 ? 'weapon' : '';
    a.last = a.hold = 0;
    const suits = blow === move;
    if (suits) {
      combat.addInk?.(LAST_REWARD);
      arenaCounts.endings = (arenaCounts.endings || 0) + 1;
      this.player?.addSuper?.(25);
      particles.addComicPopup(z.x, z.y - 130, `PERFECT ENDING! +${LAST_REWARD} INK`, '#ff7a1a', '#fff8d8');
      this.camera?.addZoomPunch?.(0.08);
    }
    return this.fell(z, a, strike);
  }

  /** Hands the boss back to its own code for the fall. */
  fell(z, a, strike) {
    a.release();
    z.hp = 1;
    const result = strike(Math.max(60, z.maxHp * 0.02));
    if (!z.isDead) { z.hp = 0; z.die?.(); }
    return result;
  }

  // -------------------------------------------------------------------------
  // The arena joins in
  // -------------------------------------------------------------------------

  stepDrops(dt, player, zombies) {
    const z = this.lead;
    const a = z?._acts;
    if (a && a.act > 1 && a.pause <= 0 && a.last <= 0 && player && !player.isDead) {
      this.next -= dt;
      if (this.next <= 0 && !attacking(z)) { // never on top of an attack that has begun; one may begin on top of it
        this.next = (a.act === 2 ? 5.4 : 4.4) / Math.sqrt(difficulty().attackers / 2);
        this.plan(ACTS[z.type].pattern, player, z);
      }
    }
    // Act two shows the arena's part on its own: the boss waits for the drops. Act three does not.
    if (a?.act === 2 && (this.queue.length || this.strikes.some((s) => !s.landed)) && !attacking(z) && 'actionCooldown' in z) z.actionCooldown = Math.max(z.actionCooldown, 0.2);
    for (const q of this.queue) q.in -= dt;
    for (const q of this.queue.filter((x) => x.in <= 0)) {
      const x = Math.max(-1000, Math.min(1000, q.at(this.player)));
      this.strikes.push({ x, z: player?.z, age: 0, t: Math.max(0.7, STRIKE_WARNING * Math.min(1.2, difficulty().tell)), drop: ACTS[z?.type]?.drop || 'rock', landed: 0 });
    }
    this.queue = this.queue.filter((x) => x.in > 0);
    for (const s of this.strikes) {
      const before = s.t;
      s.age += dt;
      s.t -= dt;
      if (before > STRIKE_FALL && s.t <= STRIKE_FALL) audio.sound('DropFall');
      if (s.landed) s.landed += dt;
      else if (s.t <= 0) this.land(s, player, zombies);
    }
    this.strikes = this.strikes.filter((s) => s.landed < 0.5);
  }

  plan(pattern, player, boss) {
    const later = (when, at) => this.queue.push({ in: when, at });
    const home = player.x;
    const turn = boss._acts.turns++;
    if (pattern === 'chase') for (let i = 0; i < 3; i++) later(i * 0.55, (p) => p.x + (p.vx || 0) * 0.25);
    else if (pattern === 'row') for (let i = -3; i <= 3; i++) later(0, () => home + i * 260); // room for two between the rings
    else if (pattern === 'sweep') {
      const dir = turn % 2 ? -1 : 1;
      for (let i = -3; i <= 3; i++) later((i + 3) * 0.2, () => home + dir * i * 175);
    } else for (const [n, d] of [[0, 380], [1, 215], [2, 0]]) for (const side of d ? [-1, 1] : [1]) later(n * 0.45, (p) => (d ? home + side * d : p.x));
  }

  land(s, player, zombies) {
    s.landed = 1e-6;
    audio.place = s.x;
    audio.sound('DropLand');
    audio.place = null;
    particles.createDust(s.x, this.groundY, 8);
    this.camera?.addShake?.(0.14);
    for (const hero of [player, this.friend]) if (hero && !hero.isDead && flat(hero, s) < STRIKE_RADIUS + 12) {
      this.hitting = s;
      hero._pendingDamageCause = 'The Second Coming was flattened by the scenery';
      hero.takeDamage(STRIKE_DAMAGE, hero.x >= s.x ? 1 : -1, 260);
      hero._pendingDamageCause = null;
      this.hitting = null;
    }
    for (const z of zombies || []) {
      if (!z || z.isDead || z.isFriendly || flat(z, s) >= STRIKE_RADIUS + (z.radius || 18)) continue;
      const a = z._acts;
      if (!a) { z.takeDamage(45, z.x >= s.x ? 1 : -1, 240); continue; }
      if (a.pause > 0 || a.last > 0) continue;
      z.takeDamage(Math.round(z.maxHp * STRIKE_HURTS_BOSS), z.x >= s.x ? 1 : -1, 0);
      if (!z.isDead && a.pause <= 0 && a.last <= 0 && a.open <= 0) this.openUp(z, a, OPEN_TIME[a.act - 1], 'lure');
    }
  }

  /** The words over a boss: what to do about it now. */
  prompt() {
    const z = this.lead;
    const a = z?._acts;
    if (!a || z.isDead) return null;
    if (a.last > 0) {
      const [move, words] = ACTS[z.type].last;
      const touch = globalThis.document?.documentElement?.dataset?.inputDevice === 'touch';
      return { boss: z, text: `${touch ? { weapon: 'SLASH', grab: 'GRAB', uppercut: '↑ + HIT' }[move] : this.moveName(move)}: ${words}`, last: true };
    }
    return a.open > 0 ? { boss: z, text: 'OPEN!', last: false } : null;
  }
}

export const bossActs = new BossActs();
