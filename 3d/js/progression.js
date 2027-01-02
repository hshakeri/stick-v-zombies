// ============================================================================
// Campaign progression shared by the 2D and 3D editions:
//   1. Friends join the squad one at a time as the story reaches them.
//   2. The Backup Copy, a workshop item that keeps spare ink useful once the
//      upgrades are bought: it gets you back on your feet once.
// ============================================================================

import { particles } from '../../js/engine/particles.js?v=12.5';
import { audio } from '../../js/engine/audio.js?v=12.5';
import { speech3d } from './speech3d.js?v=13.6';
import { FRIEND_JOINS } from './story.js?v=2.2';

/** The first stage each friend can be called on. King Orange joins through his own fight. */
export const ALLY_ARRIVALS = Object.freeze(Object.fromEntries(Object.entries(FRIEND_JOINS).filter(([key]) => key !== 'king')));
const ALLY_KEYS = Object.keys(ALLY_ARRIVALS);
const ALLY_NAMES = Object.freeze({
  red: 'RED', blue: 'BLUE', yellow: 'YELLOW', green: 'GREEN',
  cursor: 'THE CURSOR', chosen: 'THE CHOSEN ONE', purple: 'PURPLE'
});
const LAST_STAGE = 34;
const WELCOME_DELAY = 1.7;       // after the stage title has had its moment
const LOCKED_HINT_GAP = 1.2;
const WALK_ON_HEIGHT = 420;
const LANDING_SPEED = 1100;
const LEAVE_TIME = 0.8;
/** Where everybody waits in the hall, in front of the picture. Orange goes in the middle, next to H4C3R. */
const PARTY = [['h4c3r', 66], ['blue', -62], ['red', -128], ['purple', 132], ['yellow', -194], ['chosen', 198], ['green', -260]];

/**
 * How far the squad has come: the furthest stage ever reached, so replaying an
 * early stage keeps everyone. Side modes and the sandbox get the whole squad.
 */
export function squadReach({ stage = 1, cleared = 0, mode = 'campaign', creative = false } = {}) {
  if (creative || mode !== 'campaign') return Infinity;
  return Math.max(stage | 0, (cleared | 0) + 1);
}

export class SquadArrivals {
  constructor(doc = typeof document === 'undefined' ? null : document) {
    this.doc = doc;
    this.key = '';
    this.welcome = '';
    this.welcomeTimer = 0;
    this.hintTimer = 0;
    this.reach = Infinity;
    this.guests = [];
    this.partyTimer = 0;
  }

  /** Once per frame. `state` as for squadReach. */
  update(dt, allies, player, state) {
    if (!allies?.unlocked) return;
    this.hookSummon(allies, player);
    this.reach = squadReach(state);
    for (let i = 0; i < ALLY_KEYS.length; i++) {
      allies.unlocked[ALLY_KEYS[i]] = this.reach >= ALLY_ARRIVALS[ALLY_KEYS[i]];
    }
    this.hintTimer = Math.max(0, this.hintTimer - dt);

    const key = `${state.stage}:${this.reach}`;
    this.moveGuests(dt, allies, player, state.groundY ?? player?.y ?? 0);
    if (state.trophyRoom) {
      this.welcomeTimer = 0;
      if (!this.partyTimer) {
        this.partyTimer = WELCOME_DELAY;
        if ((state.cleared | 0) >= LAST_STAGE) this.gather(allies, player, state.groundY ?? player.y);
      } else if (this.partyTimer > 0 && (this.partyTimer -= dt) <= 0) {
        this.partyTimer = -1;
        if ((state.cleared | 0) < LAST_STAGE) speech3d.triggerNamedBanter('trophy_visit'); // else: finale.js
      }
      return;
    }
    this.partyTimer = 0;
    if (key !== this.key) {
      this.key = key;
      this.guests.length = 0;
      this.paint();
      // Only the first visit to a friend's stage gets the introduction.
      this.welcome = this.reach === state.stage ? (Object.keys(FRIEND_JOINS).find((k) => FRIEND_JOINS[k] === state.stage) || '') : '';
      this.welcomeTimer = this.welcome ? WELCOME_DELAY : 0;
    }
    if (this.welcomeTimer > 0) {
      this.welcomeTimer -= dt;
      // On a boss stage the boss speaks first.
      if (this.welcomeTimer <= 0 && speech3d.inScene()) this.welcomeTimer = 0.4;
      if (this.welcomeTimer <= 0) this.greet(player, allies, state.groundY ?? player?.y ?? 0);
    }
  }

  /** A friend joins: they drop in beside Orange, say why they came, and leave until called. */
  greet(player, allies, groundY) {
    const type = this.welcome;
    this.welcome = '';
    if (!type || !player) return;
    if (type !== 'king') {
      this.slot(type)?.classList?.add('joined');
      const key = ALLY_KEYS.indexOf(type) + 1;
      particles.addTextBanner(player.x, player.y - 130, `${ALLY_NAMES[type]} JOINED! CALL ON ${key}`, '#ffe06b');
      audio.playUpgradeBuy?.();
    }
    if (type === 'purple') {
      // Purple's own landing opens the scene (purple_ally.js).
      const purple = this.bring(allies, type, player.x, groundY, player.facing);
      if (purple) purple.joining = true;
    } else {
      if (type !== 'king' && type !== 'cursor') {
        const guest = this.bring(allies, type, player.x + (player.facing || 1) * 78, groundY, -(player.facing || 1));
        if (guest) this.guests.push(guest);
      }
      speech3d.triggerNamedBanter(`join_${type}`);
    }
  }

  /** Puts a friend on the field without spending the player's call. */
  bring(allies, type, x, groundY, facing) {
    const cooldown = allies.cooldowns?.[type] || 0;
    if (allies.cooldowns) allies.cooldowns[type] = 0;
    const before = allies.activeAllies?.length ?? 0;
    allies.summonAlly(type, x, groundY, facing, []);
    if (allies.cooldowns) allies.cooldowns[type] = cooldown;
    const friend = allies.activeAllies?.length > before ? allies.activeAllies.at(-1) : null;
    if (friend && type !== 'purple') this.asGuest(friend, x, groundY);
    return friend;
  }

  /** A guest came to talk: enemies leave them alone and they leave the fighting to Orange. */
  asGuest(friend, x, groundY) {
    Object.assign(friend, { x, y: groundY - WALK_ON_HEIGHT, hasActed: true, timer: -1e4, life: 1e6, stay: 0, pose: 'jump_fall' });
    friend.takeDamage = () => false;
    Object.defineProperty(friend, 'isTargetable', { get: () => false, set() {} });
    return friend;
  }

  moveGuests(dt, allies, player, groundY) {
    for (let i = this.guests.length - 1; i >= 0; i--) {
      const guest = this.guests[i];
      if (!allies.activeAllies.includes(guest) || guest.retreating) { this.guests.splice(i, 1); continue; }
      if (guest.y < groundY) {
        guest.y = Math.min(groundY, guest.y + LANDING_SPEED * dt);
        if (guest.y >= groundY) particles.createDust?.(guest.x, groundY, 8);
        continue;
      }
      guest.stay += dt;
      guest.pose = guest.stay < 1.6 || guest.partying ? 'wave' : 'idle';
      if (player) guest.facing = player.x >= guest.x ? 1 : -1;
      if (!guest.partying && guest.stay > 0.6 && !speech3d.isTalking(guest.type)) {
        guest.life = LEAVE_TIME;
        allies.beginReturn(guest);
      }
    }
  }

  /** The epilogue: everyone made it home, and so did the sketch nobody had finished. */
  gather(allies, player, groundY) {
    PARTY.forEach(([type, x], i) => {
      const guest = type === 'h4c3r' ? { type, facing: -1, isAlly: true, isDead: false, retreating: false, isHurt: false, hurtTimer: 0, readyTimer: 0, radius: 18, height: 62 }
        : this.bring(allies, type, x, groundY, -1);
      if (!guest) return;
      if (type === 'h4c3r') allies.activeAllies.push(guest);
      this.asGuest(guest, x, groundY - i * 90);
      guest.partying = true;
      if (type === 'purple') Object.assign(guest, { y: groundY, flightPhase: 'landed', phaseTimer: 0, landedTargetDuration: 1e6, kingPresent: true, pose: 'wave' });
      this.guests.push(guest);
    });
  }

  hookSummon(allies, player) {
    this.player = player;
    if (allies._arrivalsHooked) return;
    allies._arrivalsHooked = true;
    const summon = allies.summonAlly;
    const arrivals = this;
    allies.summonAlly = function summonIfJoined(type, ...rest) {
      if (allies.unlocked[type] === false && ALLY_ARRIVALS[type]) {
        arrivals.explain(type);
        return false;
      }
      // Called while still saying hello: straight to work.
      const here = arrivals.guests.findIndex((g) => g.type === type && !g.partying);
      if (here >= 0) allies.activeAllies.splice(allies.activeAllies.indexOf(arrivals.guests.splice(here, 1)[0]), 1);
      return summon.call(this, type, ...rest);
    };
  }

  explain(type) {
    if (this.hintTimer > 0 || !this.player) return;
    this.hintTimer = LOCKED_HINT_GAP;
    particles.addDamageText(this.player.x, this.player.y - 72, `${ALLY_NAMES[type]} JOINS ON STAGE ${ALLY_ARRIVALS[type]}`, false, '#ffb347');
  }

  slot(type) {
    return this.doc?.getElementById?.(`ally-${type}-slot`) || null;
  }

  paint() {
    for (let i = 0; i < ALLY_KEYS.length; i++) {
      const type = ALLY_KEYS[i];
      const slot = this.slot(type);
      if (!slot?.classList) continue;
      const locked = this.reach < ALLY_ARRIVALS[type];
      slot.classList.toggle('locked', locked);
      slot.classList.remove('joined');
      if (!slot.dataset) continue;
      slot.dataset.joins = `ST ${ALLY_ARRIVALS[type]}`;
      slot.dataset.about ??= slot.title || '';
      slot.title = locked ? `${ALLY_NAMES[type]} joins on stage ${ALLY_ARRIVALS[type]}` : slot.dataset.about;
    }
  }
}

// --- Backup Copy --------------------------------------------------------------
export const BACKUP_COPY_ID = 'backup_copy';
const BACKUP_IFRAMES = 2;
const BACKUP_BLAST_RADIUS = 280;
const BACKUP_MAX_LEVEL = 98;
let copy = null; // the workshop item, once installed

/**
 * Adds the Backup Copy to the workshop. One can be held at a time, and each costs more.
 * Buying and using both add a level, so an odd level means one is held. Saves
 * store the level, and loading one brings back exactly what the player had.
 */
export function installBackupCopy(shop) {
  if (!Array.isArray(shop?.upgrades) || shop.upgrades.some((u) => u.id === BACKUP_COPY_ID)) return;
  copy = {
    id: BACKUP_COPY_ID,
    name: 'Backup Copy',
    icon: 'disk',
    desc: 'Get back up once with half your health. Hold one at a time.',
    level: 0,
    get held() { return this.level % 2 === 1; },
    // Sold out while one is held, so the shop shows it as full.
    get maxLevel() { return this.held ? this.level : BACKUP_MAX_LEVEL; },
    get status() { return this.held ? 'One held' : 'None held'; },
    baseCost: 220,
    costMultiplier: 1.105, // two levels per copy: each one costs about 22% more
    apply: () => syncBackupHud()
  };
  shop.upgrades.push(copy);
}

/** Show on the health bar whether a copy is held. */
export function syncBackupHud(doc = typeof document === 'undefined' ? null : document) {
  doc?.getElementById?.('hud-hp-text')?.classList?.toggle('has-backup', Boolean(copy?.held));
}

/** Called in place of a death. True when a held copy put the player back on their feet. */
export function spendBackupCopy(player, enemies = []) {
  if (!copy?.held || !player || player.isDead) return false;
  copy.level++;
  syncBackupHud();
  player.hp = Math.ceil(player.maxHp * 0.5);
  player.isHurt = false;
  player.hurtTimer = 0;
  player.iFrames = Math.max(player.iFrames || 0, BACKUP_IFRAMES);
  for (const enemy of enemies || []) {
    if (!enemy || enemy.isDead || Math.abs(enemy.x - player.x) > BACKUP_BLAST_RADIUS) continue;
    enemy.vx = (enemy.x >= player.x ? 1 : -1) * (enemy.isBoss ? 220 : 620);
    if (!enemy.isBoss) enemy.stunTimer = Math.max(enemy.stunTimer || 0, 0.9);
  }
  particles.addShockwave(player.x, player.y - 34, BACKUP_BLAST_RADIUS, '#8ee9ff', 12);
  particles.addTextBanner(player.x, player.y - 110, 'BACKUP RESTORED!', '#8ee9ff');
  audio.playUpgradeBuy?.();
  return true;
}
