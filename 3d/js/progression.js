// ============================================================================
// Campaign progression shared by the 2D and 3D editions:
//   1. Friends join the squad one at a time as the story reaches them.
//   2. The Backup Copy, a workshop item that keeps spare ink useful once the
//      upgrades are bought: it gets you back on your feet once.
// ============================================================================

import { particles } from '../../js/engine/particles.js?v=10.5';
import { audio } from '../../js/engine/audio.js?v=10.5';

/** The first stage each friend can be called on. King Orange joins after his own fight. */
export const ALLY_ARRIVALS = Object.freeze({
  red: 2, blue: 4, yellow: 6, green: 8, cursor: 10, chosen: 11, purple: 13
});
const ALLY_KEYS = Object.keys(ALLY_ARRIVALS);
const ALLY_NAMES = Object.freeze({
  red: 'RED', blue: 'BLUE', yellow: 'YELLOW', green: 'GREEN',
  cursor: 'THE CURSOR', chosen: 'THE CHOSEN ONE', purple: 'PURPLE'
});
const WELCOME_DELAY = 1.7;       // after the stage title has had its moment
const LOCKED_HINT_GAP = 1.2;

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
    if (key !== this.key) {
      this.key = key;
      this.paint();
      // Only the first visit to a friend's stage gets the introduction.
      this.welcome = this.reach === state.stage ? (ALLY_KEYS.find((k) => ALLY_ARRIVALS[k] === state.stage) || '') : '';
      this.welcomeTimer = this.welcome ? WELCOME_DELAY : 0;
    }
    if (this.welcomeTimer > 0) {
      this.welcomeTimer -= dt;
      if (this.welcomeTimer <= 0) this.greet(player);
    }
  }

  greet(player) {
    const type = this.welcome;
    this.welcome = '';
    if (!type || !player) return;
    const slot = this.slot(type);
    slot?.classList?.add('joined');
    const key = ALLY_KEYS.indexOf(type) + 1;
    particles.addTextBanner(player.x, player.y - 130, `${ALLY_NAMES[type]} JOINED! CALL ON ${key}`, '#ffe06b');
    audio.playUpgradeBuy?.();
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
    icon: '💾',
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
