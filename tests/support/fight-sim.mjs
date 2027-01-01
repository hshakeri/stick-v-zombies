// ============================================================================
// Headless fight simulator (test-only). Runs the real 2D game loop with no DOM,
// no Three.js and no audio, and drives the player with a scripted bot.
//
// - runBossFight: loads one Boss Rush round (the boss alone on its own stage)
//   and lets a bot fight it. The player cannot die (every hit is recorded and
//   the HP topped back up), so one run measures both time-to-kill and the
//   damage a real player would take.
// - runStageSmoke: plays any stage for a few seconds and reports errors and
//   NaN positions.
// - runStageToClear: plays a stage until its exit opens.
//
// Two bots: 'brawler' walks in and mashes attack; 'dodger' is the careful
// player of careful-bot.mjs, which reads every telegraph on screen and walks,
// jumps or rolls out of the way.
//
// Every hit records its source and its warning time: how long the attacker had
// been visibly winding up or attacking, or how long a projectile had been in
// flight, before the damage landed. A hit with almost no warning is one a
// player could not react to.
//
// The 2D and 3D editions share these boss classes, so the numbers hold for both.
// ============================================================================
import { save } from '../../js/systems/save.js?v=11.9';
import { LESSON_SETTING } from '../../3d/js/first_lesson.js?v=1.3';
import { Game } from '../../js/main.js?v=11.9';
import { Camera } from '../../js/engine/camera.js?v=11.9';
import { input } from '../../js/engine/input.js?v=11.9';
import { particles } from '../../js/engine/particles.js?v=11.9';
import { speech as speech2d } from '../../js/engine/speech.js?v=11.9';
import { Player } from '../../js/entities/player.js?v=11.9';
import { arenaCounts, resetArenaCounts } from '../../3d/js/world_play.js?v=2.2';
import { resetAnswers } from '../../3d/js/fight_questions.js?v=2.2';
import { projectiles } from '../../js/entities/projectiles.js?v=11.9';
import { allies } from '../../js/entities/allies.js?v=11.9';
import { StageManager } from '../../js/systems/stages.js?v=11.9';
import { waves } from '../../js/systems/waves.js?v=11.9';
import { combat } from '../../js/systems/combat.js?v=11.9';
import { shop } from '../../js/systems/shop.js?v=11.9';
import { install2DExpansion } from '../../2d/expansion2d.js?v=15.4';
import { speech3d } from '../../3d/js/speech3d.js?v=13.0';
import { STRIKE_RADIUS, bossActs } from '../../3d/js/boss_acts.js?v=2.0';
import { stageRules } from '../../3d/js/stage_rules.js?v=1.9';
import { BOSS_RUSH_ROSTER, isAttackThreat } from '../../3d/js/gameplay_features.js?v=14.6';
import { BOSS_ENTITY_IDS } from '../../3d/js/boss_registry.js?v=1.6';
import { getComboCam } from '../../3d/js/combo_cam.js?v=3.2';
import { laserWarmup } from '../../3d/js/hazard_ai.js?v=3.4';
import { chefState } from '../../3d/js/chef_scorch.js?v=3.4';
import { ARENA_HALF_X, isInHazardFootprint, isOpenEdgeTheme } from '../../3d/js/physics3d.js?v=11.3';
import { CAREFUL_REACTION, choosePlan, platformsFrom, playerState, readThreats } from './careful-bot.mjs';
import { createCanvasMock, installStubDom } from './stub-dom.mjs';

export { BOSS_RUSH_ROSTER };

/** A hit landing less than this long after its tell is one nobody can react to. */
export const REACTION_TIME = 0.25;
const ENGAGE_GAP = 70;          // how close the bot walks before swinging
const ATTACK_INTERVAL = 0.14;    // a fast but human button-mash
const WEAPON_INTERVAL = 1.6;

// ---------------------------------------------------------------------------
// Seeded randomness, a clock that follows the fight and a muted console, all
// restored after each run. Speech cooldowns and hitstops read the clock: on the
// real one, a run depended on how busy the machine was.
// ---------------------------------------------------------------------------
let simClock = 1e6; // ms; only ever moves forward, so nothing lies in the future of the next run
export function withSeededRandom(seed, fn) {
  let state = seed >>> 0;
  const origRandom = Math.random;
  const origNow = performance.now;
  simClock += 60000;
  performance.now = () => simClock;
  Math.random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return fn();
  } finally {
    Math.random = origRandom;
    performance.now = origNow;
  }
}

function captureConsole(fn) {
  const errors = [];
  const orig = { error: console.error, warn: console.warn, log: console.log };
  console.error = (...args) => errors.push(args.map(formatArg).join(' '));
  console.warn = () => {};
  console.log = () => {};
  try {
    return { value: fn(), errors };
  } finally {
    Object.assign(console, orig);
  }
}

function formatArg(a) {
  if (a instanceof Error) return `${a.message}\n${(a.stack || '').split('\n').slice(1, 4).join('\n')}`;
  return typeof a === 'string' ? a : String(a);
}


export function resetGlobalSystems() {
  save.setSetting(LESSON_SETTING, true); // the players here know how to walk (first-minutes.test.mjs has the lesson)
  input.resetHeldInputs();
  clearInput();
  waves.stopWave();
  waves.zombies.length = 0;
  waves.spawnQueue.length = 0;
  waves.bossZombie = null;
  projectiles.reset();
  allies.reset(true, false, false);
  particles.reset();
  speech2d.reset();
  speech3d.reset();
  shop.reset();
  combat.resetRun(50);
  resetAnswers();
  resetArenaCounts();
}

/**
 * One headless 2D game with the expansion installed (the full shipping update
 * loop). With dom: true a stand-in document lets the HUD code run as well.
 */
export function createFightSim({ dom = false } = {}) {
  if (dom) installStubDom();
  const game = Object.create(Game.prototype);
  game.canvas = { width: 1280, height: 720, clientWidth: 1280, clientHeight: 720 };
  game.ctx = createCanvasMock();
  game.state = 'TITLE';
  game.groundY = 0;
  game.camera = new Camera(game.canvas);
  game.stageManager = new StageManager();
  game.player = new Player(game.stageManager.entranceDoor.x + 30, game.groundY);
  game.hudSyncTimer = 0;
  game.lastStaticRender = 1;
  game.hudCache = {};
  game.reportedErrors = new Set();
  game.reportedLayerErrors = new Set();
  game.hostileTargets = [];
  game.missionStripTimer = 0;
  game.missionStripGrace = 0;
  game.weaponPickup = null;
  game.stageCheckpoint = null;
  game.hideAllModals = () => {};
  game.showModal = () => {};
  game.syncContinueButton = () => {};
  const controller = install2DExpansion(game);
  return { game, controller };
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------
const HELD = ['left', 'right', 'up', 'down', 'jump', 'attack', 'weapon', 'roll', 'block', 'grab', 'hook', 'super'];

function clearInput() {
  for (const k of HELD) {
    input.actions[k] = false;
    input.actions[`${k}Pressed`] = false;
  }
}

function endFrameInput() {
  for (const k of HELD) input.actions[`${k}Pressed`] = false;
}

// ---------------------------------------------------------------------------
// What the player can see. Bosses move between named states: idle/walk/recovery
// are neutral, everything else is part of an attack the player can watch. An
// attack's tell starts when the enemy leaves a neutral state or enters a new
// wind-up/telegraph state, and lasts through the strike that follows it.
// ---------------------------------------------------------------------------
const NEUTRAL_STATE = /^(idle|walk|recovery|recover|defeated)$/;
const NEUTRAL_PHASE = /^(idle|recovery)$/;
const TELL_START = /windup|telegraph/;

/** The attack stage an enemy is visibly in, or null while it is neutral. */
export function attackStage(z) {
  if (!z || z.isDead) return null;
  if (typeof z.state === 'string' && z.state) {
    if (!NEUTRAL_STATE.test(z.state)) return z.state;
    return isAttackThreat(z) ? (z.windupTimer > 0 ? 'windup' : 'threat') : null;
  }
  if (typeof z.actionPhase === 'string' && z.actionPhase) {
    if (!NEUTRAL_PHASE.test(z.actionPhase)) return `${z.actionKind || 'move'}_${z.actionPhase}`;
  }
  if (isAttackThreat(z)) return z.windupTimer > 0 ? 'windup' : 'threat';
  return null;
}

/** True while an enemy shows a tell or swings: the moments a player reads to dodge. */
export function isShowingTell(z) {
  return attackStage(z) !== null;
}

function attackLabel(z) {
  if (!z) return 'unknown';
  const stage = attackStage(z);
  return `${z.type || z.constructor?.name || 'enemy'}:${stage || (typeof z.state === 'string' && z.state !== 'idle' ? z.state : 'contact')}`;
}

function isBossEntity(z) {
  return Boolean(z && (z.isBoss || BOSS_ENTITY_IDS.has(String(z.type || '').toLowerCase())));
}

function hostileProjectiles() {
  const out = [];
  for (const p of projectiles.projectiles || []) if (p && p.isHostile && !p.pendingRemoval) out.push(p);
  for (const h of projectiles.hazards || []) if (h && !h.pendingRemoval) out.push(h);
  for (const b of chefState.projectiles || []) if (b && !b.dead && !b.isDead) out.push(b);
  for (const z of waves.zombies) {
    // Bodies a boss sends out on its own, like Victim's wireframe clones.
    if (z && Array.isArray(z.clones)) for (const c of z.clones) if (c && c.life > 0) out.push(c);
  }
  return out;
}

// One run at a time: the projectile hooks below read it.
let activeRun = null;
let projectileHooksInstalled = false;

/** Enemies plus Virabots, which live in the projectile list but aim like enemies. */
function attackers() {
  const out = waves.zombies.slice();
  for (const p of projectiles.projectiles || []) if (p && p.type === 'virabot' && !p.isDead) out.push(p);
  return out;
}

/** The aiming Virabot a dart left from, if any. */
function launchingVirabot(run, p) {
  for (const bot of projectiles.projectiles || []) {
    if (bot?.type !== 'virabot' || bot === p || !run.tells.has(bot)) continue;
    if (Math.abs(bot.x - (p.x || 0)) < 40 && Math.abs(bot.y - (p.y || 0)) < 60) return bot;
  }
  return null;
}

function tagProjectile(p) {
  const run = activeRun;
  if (!run || !p || run.flights.has(p)) return;
  const caster = run.game.player?._activeAttacker || launchingVirabot(run, p);
  const seq = caster ? run.tells.get(caster) : null;
  run.flights.set(p, {
    born: seq ? seq.start : run.clock.t + run.clock.dt,
    caster: caster ? (seq ? `${caster.type || 'enemy'}:${seq.stage}` : attackLabel(caster)) : null,
    fromBoss: isBossEntity(caster)
  });
}

function installProjectileHooks() {
  if (projectileHooksInstalled) return;
  projectileHooksInstalled = true;
  const origAdd = projectiles.addProjectile.bind(projectiles);
  projectiles.addProjectile = (p) => {
    const ok = origAdd(p);
    if (ok && p?.isHostile) tagProjectile(p);
    return ok;
  };
  const origPool = projectiles.addAcidPool.bind(projectiles);
  projectiles.addAcidPool = (pool) => {
    origPool(pool);
    tagProjectile(pool);
  };
}

// ---------------------------------------------------------------------------
// Bots. 'brawler' walks in and attacks. 'dodger' is the careful player of
// careful-bot.mjs: it fights the same way but reads every telegraph, shot,
// laser and hole on screen and walks, jumps or rolls out of what would hit it.
// ---------------------------------------------------------------------------
function pickTarget(player, preferBoss) {
  let best = null;
  let bestScore = Infinity;
  for (const z of waves.zombies) {
    if (!z || z.isDead || z.isCured || z.isFriendly || z._away) continue;
    const d = Math.abs(z.x - player.x) + Math.abs((z.y || 0) - player.y) * 0.5;
    const score = preferBoss && isBossEntity(z) ? d * 0.35 : d;
    if (score < bestScore) {
      bestScore = score;
      best = z;
    }
  }
  return best;
}

/** Everything the careful player can see this frame, for careful-bot.mjs. */
function threatContext(run, player) {
  const { game, controller } = run;
  const groundY = game.groundY || 0;
  const theme = game.stageManager?.theme;
  return {
    groundY,
    playerX: player.x,
    zombies: waves.zombies,
    shots: (projectiles.projectiles || []).filter((p) => p && p.isHostile),
    chefShots: chefState.projectiles || [],
    pools: projectiles.hazards || [],
    lasers: game.stageManager?.laserHazards || [],
    holes: controller.sandbox?.groundHoles || [],
    lava: game.stageManager?.lavaHazards || [],
    drops: bossActs.strikes,
    dropRadius: STRIKE_RADIUS + 12,
    zones: stageRules.zones.filter((z) => z.level < 40), // from what fills the room one climbs away (followRule)
    eraser: stageRules.stage === 32 && stageRules.s.front !== null ? { key: stageRules.s.flag, x: stageRules.s.front, dir: stageRules.s.dir } : null,
    inLava: (hazard, x, h) => isInHazardFootprint({ x, y: groundY - h, z: player.z || 0 }, hazard),
    openEdgeHalfX: isOpenEdgeTheme(theme) ? ARENA_HALF_X : null,
    hasTell: (z) => run.tells.has(z),
    windupLeft: windupRemaining
  };
}

/**
 * Threats that have been on screen for a reaction time. A shot or a clone
 * counts from its caster's tell (run.flights), so a volley read from the
 * wind-up stays read once the shots fly.
 */
function visibleThreats(run, threats) {
  const now = run.clock.t;
  const seen = (run.seenThreats ||= new WeakMap());
  return threats.filter((th) => {
    let byLabel = seen.get(th.key);
    if (!byLabel) seen.set(th.key, (byLabel = new Map()));
    let rec = byLabel.get(th.label);
    if (!rec || now - rec.last > 0.15) {
      const flight = run.flights.get(th.key);
      rec = { first: flight ? Math.min(now, flight.born) : now, last: now };
      byLabel.set(th.label, rec);
    }
    rec.last = now;
    return now - rec.first >= CAREFUL_REACTION - 1e-9;
  });
}

/** The stage's hazards as { x, half } spans: beams, pools and unlit fireworks. */
export function hazardSpans(run) {
  const sm = run.game.stageManager;
  const out = [];
  for (const l of sm.laserHazards || []) out.push({ kind: 'laser', x: l.x + l.width / 2, half: l.width / 2 });
  for (const h of sm.lavaHazards || []) out.push({ kind: 'lava', x: h.x, half: h.width / 2 });
  for (const b of run.controller.sandbox?.blocks || []) if (b?.texKey === 'firework_box' && !b.broken) out.push({ kind: 'firework', x: b.x, half: 34 });
  return out;
}

function makeBot(kind, run) {
  return {
    kind,
    attackTimer: 0,
    weaponTimer: WEAPON_INTERVAL,
    dodges: 0,
    jumpHeld: false,
    lastChoice: null,
    lastThreats: [],
    step(dt, player) {
      clearInput();
      this.attackTimer -= dt;
      this.weaponTimer -= dt;
      const target = pickTarget(player, true);
      if (this.kind === 'dodger' && this.careful(player, target)) return;
      if (this.kind === 'lurer' && this.lure(player, dt)) return;
      if (this.followRule(player, target)) return;
      // An attack pressed mid-roll turns the roll into a slide; the careful player lets it finish.
      if (target) this.fight(player, target, { swing: !(this.kind === 'dodger' && player.isRolling) });
    },
    /** Where the stage's rule wants the player: at once when it says so, otherwise when nobody is close. */
    followRule(player, target) {
      const wish = stageRules.wish();
      if (!wish || (this.kind === 'brawler' && target)) return false; // a masher reads no rules while there is somebody to hit
      const near = target && Math.abs((target.y || 0) - player.y) < 110 ? Math.abs(target.x - player.x) : Infinity;
      if (near < (wish.now ? 150 : 420)) return false;
      const dx = wish.x - player.x;
      if (Number.isFinite(wish.y) && wish.y < player.y - 30 && Math.abs(dx) < (wish.leap || 100)) this.climb(player);
      if (wish.down && player.isGrounded) { // through the floor
        input.actions.down = input.actions.jump = input.actions.jumpPressed = true;
        return true;
      }
      if (Math.abs(dx) > (wish.hit ? 70 : 24)) input.actions[dx > 0 ? 'right' : 'left'] = true;
      else if (!wish.hit) return !target || wish.now === true;
      else if (dx * player.facing < 0) input.actions[dx > 0 ? 'right' : 'left'] = true;
      else if (this.attackTimer <= 0) {
        input.actions.attack = input.actions.attackPressed = true;
        this.attackTimer = ATTACK_INTERVAL;
      }
      return true;
    },
    /** Up to the next floor: a jump, and another one at its peak. */
    climb(player) {
      if (player.isGrounded || (player.vy > -120 && player.canDoubleJump)) input.actions.jumpPressed = true;
      input.actions.jump = true;
    },
    fight(player, target, { swing = true } = {}) {
      const dx = target.x - player.x;
      const dist = Math.abs(dx);
      const reach = ENGAGE_GAP + (target.width || 60) * 0.35;
      const level = !run.game.stageManager?.climbs || Math.abs((target.y || 0) - player.y) < 80; // on the same floor
      if (player.isAwakened && swing && level && dist > 40 && dist < 700) { // the beam reaches: stand and tap it
        if ((dx > 0 ? 1 : -1) !== player.facing) input.actions[dx > 0 ? 'right' : 'left'] = true;
        if (this.attackTimer <= 0) {
          input.actions.attack = input.actions.attackPressed = true;
          this.attackTimer = ATTACK_INTERVAL;
        }
        return;
      }
      if (dist > reach || (dx > 0 ? 1 : -1) !== player.facing) {
        input.actions[dx > 0 ? 'right' : 'left'] = true;
        // Nobody walks into a gap between two clouds with open eyes.
        const ahead = (x) => (run.game.stageManager?.gaps || []).some((g) => x > g.minX - 6 && x < g.maxX + 6);
        if (ahead(player.x + Math.sign(dx) * 44) || (!player.isGrounded && ahead(player.x))) this.climb(player);
      }
      const above = player.y - (target.y || 0);
      const floors = run.game.stageManager?.climbs === true;
      if (above > 110 && dist < 220 && (player.isGrounded || floors)) this.climb(player);
      // Right above it on a platform: walk off the end and drop, instead of standing there.
      const onPlatform = player.isGrounded && player.y < (run.game.groundY || 0) - 20; // not on the rim of a hole it fell into
      if (floors && above < -110 && dist < 90 && onPlatform && !player.standingPlatform?.solid) { // down + jump: through the floor
        input.actions.down = input.actions.jump = input.actions.jumpPressed = true;
        return;
      }
      if (!this.stepOff && above < -110 && dist < 60 && onPlatform) this.stepOff = { y: player.y, dir: player.x > 0 ? 1 : -1 };
      if (this.stepOff) {
        if (player.y > this.stepOff.y + 20) this.stepOff = null;
        else {
          input.actions.left = this.stepOff.dir < 0;
          input.actions.right = this.stepOff.dir > 0;
          return;
        }
      }
      if (!swing) return;
      if (this.kind === 'armed') { // nothing but the weapon in hand
        if (dist < 210 && player.weaponTimer <= 0) input.actions.weapon = input.actions.weaponPressed = true;
        return;
      }
      if (dist < reach + 40 && this.attackTimer <= 0) {
        input.actions.attack = true;
        input.actions.attackPressed = true;
        this.attackTimer = ATTACK_INTERVAL;
      }
      // In the air a weapon is a dive: not while something waits below.
      if (dist < 420 && this.weaponTimer <= 0 && !(this.kind === 'dodger' && !player.isGrounded && this.lastThreats.length)) {
        input.actions.weapon = true;
        input.actions.weaponPressed = true;
        this.weaponTimer = WEAPON_INTERVAL;
      }
    },
    /**
     * Uses the arena: holds the far end of a beam or a pool, so that whoever comes
     * for it has to cross, and hits fireworks once a crowd is on it.
     * Returns false when there is nothing to use.
     */
    lure(player, dt) {
      const spans = hazardSpans(run);
      const live = waves.zombies.filter((z) => z && !z.isDead && !isBossEntity(z));
      if (!spans.length || !live.length) return false;
      const by = (list, x) => list.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
      const firework = spans.find((s) => s.kind === 'firework');
      const crowd = firework ? live.filter((z) => Math.abs(z.x - firework.x) < 200).length : 0;
      const span = firework && (crowd >= 2 || spans.length === 1) ? firework : by(spans.filter((s) => s !== firework), player.x);
      const target = by(live, player.x);
      const dx = target.x - player.x;
      const go = (x, slack = 14) => {
        if (Math.abs(x - player.x) > slack) input.actions[x > player.x ? 'right' : 'left'] = true;
        return Math.abs(x - player.x) <= slack;
      };
      const swing = () => {
        if (dx * player.facing < 0) input.actions[dx > 0 ? 'right' : 'left'] = true;
        else if (this.attackTimer <= 0) {
          input.actions.attack = true;
          input.actions.attackPressed = true;
          this.attackTimer = ATTACK_INTERVAL;
        }
      };
      if (span.kind !== 'firework') {
        // Just past its end, on the side the target is not on: a lunge has to cross it.
        // Whoever will not come across (a spitter) gets fetched.
        const side = target.x >= span.x ? -1 : 1;
        this.waited = Math.abs(dx) < 150 ? 0 : (this.waited || 0) + dt;
        if (this.waited > 2.5) {
          this.fetching = 2.5;
          this.waited = 0;
        }
        if (this.fetching > 0) {
          this.fetching -= dt;
          this.fight(player, target);
          return true;
        }
        if (this.edge?.span.x !== span.x || Math.abs(target.x - span.x) > span.half + 60) this.edge = { span, side };
        // Walk to the spot and turn there; on the way only what is already in front gets hit.
        const there = go(span.x + this.edge.side * (span.half + (span.kind === 'laser' ? 34 : 60)));
        if (there ? Math.abs(dx) < 150 : Math.abs(dx) < 90 && dx * player.facing > 0) swing();
        return true;
      }
      if (crowd < 2) {
        this.fight(player, target);
        return true;
      }
      if (go(span.x - Math.sign(span.x - player.x || 1) * 60)) {
        input.actions[span.x > player.x ? 'right' : 'left'] = true;
        if (this.attackTimer <= 0) {
          input.actions.attack = true;
          input.actions.attackPressed = true;
          this.attackTimer = ATTACK_INTERVAL;
        }
      }
      return true;
    },
    /** Plans around what it can see; returns false when nothing threatens it. */
    careful(player, target) {
      // A jump is held to its peak, so it is not cut short.
      if (this.jumpHeld && player.vy < 0 && !player.isGrounded) input.actions.jump = true;
      else this.jumpHeld = false;
      const threats = visibleThreats(run, readThreats(threatContext(run, player)));
      this.lastThreats = threats; // for diagnosis (onFrame)
      if (!threats.length) {
        this.lastChoice = null;
        return false;
      }
      const groundY = run.game.groundY || 0;
      const reach = target ? ENGAGE_GAP + (target.width || 60) * 0.35 : 0;
      const platforms = platformsFrom(run.game.stageManager?.getAllSolidPlatforms?.(), groundY);
      const choice = choosePlan(playerState(player, groundY), threats, { targetX: target ? target.x : player.x, reach, platforms });
      this.lastChoice = choice;
      const press = (dir) => {
        if (dir) input.actions[dir > 0 ? 'right' : 'left'] = true;
      };
      switch (choice.kind) {
        case 'fight':
          if (!this.followRule(player, target) && target) this.fight(player, target, { swing: !choice.evadeSoon && !player.isRolling });
          break;
        case 'walk':
          press(choice.dir);
          break;
        case 'jump':
          press(choice.dir);
          input.actions.jump = true;
          input.actions.jumpPressed = true;
          this.jumpHeld = true;
          this.dodges++;
          break;
        case 'roll':
          press(choice.dir);
          input.actions.roll = true;
          input.actions.rollPressed = true;
          this.dodges++;
          break;
        default:
          break;
      }
      return true;
    }
  };
}

/** Seconds left in an enemy's wind-up, or null when it is not winding up. */
function windupRemaining(z) {
  if (z.actionPhase === 'windup' && Number.isFinite(z.actionTimer)) return z.actionTimer;
  if (typeof z.state === 'string' && TELL_START.test(z.state) && Number.isFinite(z.stateTimer)) return z.stateTimer;
  if (z.windupTimer > 0) return z.windupTimer;
  return null;
}

// ---------------------------------------------------------------------------
// Hit recording. The player never dies: the wrapper measures the damage, then
// restores HP so low-HP behaviour never kicks in and one run covers the fight.
// ---------------------------------------------------------------------------
function installHitRecorder(run) {
  const { game, controller } = run;
  const player = game.player;
  if (player._fightSimRun) {
    player._fightSimRun = run;
    return;
  }
  player._fightSimRun = run;
  const orig = player.takeDamage.bind(player);
  player.takeDamage = function recordHit(amount, dir, power) {
    const r = this._fightSimRun;
    this.hp = this.maxHp;
    const res = orig(amount, dir, power);
    const dealt = this.maxHp - this.hp;
    if (dealt > 0 && r) {
      const phase = controller.sandbox.activeDamagePhase || 'other';
      const attacker = this._activeAttacker;
      const hitTime = r.clock.t + r.clock.dt;
      let source;
      let warning;
      let fromBoss = false;
      const sub = attacker && phase === 'enemies' ? nearestOwned(attacker, this) : null;
      if (sub) {
        const f = r.flights.get(sub);
        source = `${attacker.type || 'enemy'}:clone`;
        warning = f ? hitTime - f.born : 0;
        fromBoss = isBossEntity(attacker);
      } else if (attacker && phase === 'enemies') {
        source = attackLabel(attacker);
        const seq = r.tells.get(attacker);
        warning = seq ? hitTime - seq.start : 0;
        fromBoss = isBossEntity(attacker);
      } else if (stageRules.hitting) {
        source = `rule:${stageRules.hitting.kind}`;
        warning = stageRules.hitting.age;
      } else if (bossActs.hitting) {
        source = `drop:${bossActs.hitting.drop}`;
        warning = bossActs.hitting.age;
      } else if (phase === 'projectiles' || phase === 'enemies' || (phase === 'other' && nearestProjectile(this, 140))) {
        // Shots, including the chef's meatballs, which update outside the enemy pass.
        const p = nearestProjectile(this, Infinity, dir) || nearestProjectile(this);
        const f = p ? r.flights.get(p) : null;
        source = `projectile:${p?.type || p?.kind || (p && Number.isFinite(p.duration) && p.radius ? 'acid_pool' : '?')}${f?.caster ? ` (${f.caster})` : ''}`;
        warning = f ? hitTime - f.born : 0;
        fromBoss = Boolean(f?.fromBoss);
      } else if (phase === 'stage_hazards' && laserOver(this, r)) {
        // A stage laser: warned from when it started charging (or firing, if it never charged).
        const laser = laserOver(this, r);
        source = `hazard:laser`;
        const since = r.lasers.get(laser);
        warning = since === undefined ? 0 : hitTime - since;
      } else {
        const cause = String(this._pendingDamageCause || this.lastDamageCause || '').replace(/^The Second Coming (was )?/, '');
        source = phase === 'stage_hazards' ? `hazard${cause ? `:${cause}` : ''}` : `other${cause ? `:${cause}` : ''}`;
        warning = Infinity;
      }
      const hit = { t: hitTime, damage: dealt, source, warning, fromBoss };
      // Unattributed hits keep where they came from, for diagnosis.
      if (source.endsWith('?') || source.startsWith('other')) {
        hit.stack = (new Error().stack || '').split('\n').slice(2, 7).map((l) => l.trim().replace(/\(.*\/([^/?]+)\?v=[\d.]+:(\d+):\d+\)/, '($1:$2)')).join(' < ');
      }
      r.hits.push(hit);
    }
    this.isDead = false;
    this.deathTimer = 0;
    this.hp = this.maxHp;
    return res;
  };
}

/** The stage laser whose lane the player is standing in, if any (stages.js hit test). */
function laserOver(player, run) {
  const lasers = run.game.stageManager?.laserHazards || [];
  const over = lasers.filter((laser) => player.x >= laser.x - 22 && player.x <= laser.x + laser.width + 22);
  return over.find((laser) => laser.timer < laser.activeDuration) || over[0] || null; // moving beams can cross
}

/** A body the attacker sent out (a clone) touching the player, if any. */
function nearestOwned(attacker, player) {
  if (!Array.isArray(attacker.clones)) return null;
  let best = null;
  let bestD = 60;
  for (const c of attacker.clones) {
    const d = Math.abs((c.x || 0) - player.x);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

function nearestProjectile(player, maxDist = Infinity, dir = undefined) {
  let best = null;
  let bestD = maxDist;
  for (const p of hostileProjectiles()) {
    // A pool burns with no direction; a shot always has one. Two blobs can land on one frame.
    if (dir !== undefined && (Number.isFinite(p.duration) && !Number.isFinite(p.vx)) !== (dir === 0)) continue;
    if (dir === 0 && p.tickTimer > 0) continue; // not this pool: it is not due
    const d = Math.hypot((p.x || 0) - player.x, (p.y || 0) - (player.y - 30));
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * After each frame: start, continue or end every enemy's tell, and tag new
 * projectiles. A tell is remembered for TELL_MEMORY after it ends, so a dash,
 * leap or spit launched on the next update still counts its crouch.
 */
export const TELL_MEMORY = 0.1;
function trackTells(run) {
  const now = run.clock.t;
  // Stage lasers show they are dangerous while charging up or firing.
  for (const laser of run.game.stageManager?.laserHazards || []) {
    const showing = laserWarmup(laser) !== null || laser.timer < laser.activeDuration;
    if (!showing) run.lasers.delete(laser);
    else if (!run.lasers.has(laser)) run.lasers.set(laser, now);
  }
  for (const z of attackers()) {
    if (!z) continue;
    const stage = attackStage(z);
    const seq = run.tells.get(z);
    if (!stage) {
      if (seq && seq.endedAt === undefined) seq.endedAt = now;
      if (seq && now - seq.endedAt > TELL_MEMORY) run.tells.delete(z);
      continue;
    }
    if (!seq || (seq.endedAt !== undefined && now - seq.endedAt > TELL_MEMORY)) {
      run.tells.set(z, { start: now, stage });
    } else {
      if (seq.endedAt !== undefined) seq.endedAt = undefined; // picked up straight after its tell
      else if (stage !== seq.stage && TELL_START.test(stage) && !TELL_START.test(seq.stage)) seq.start = now;
      seq.stage = stage;
    }
  }
  for (const p of hostileProjectiles()) {
    if (run.flights.has(p)) continue;
    // Shots the manager hooks missed inherit the nearest attacking enemy's tell.
    let born = now;
    let caster = null;
    let fromBoss = false;
    let bestD = 420;
    for (const z of waves.zombies) {
      const seq = z && run.tells.get(z);
      if (!seq) continue;
      const d = Math.abs(z.x - (p.x || 0));
      if (d < bestD) {
        bestD = d;
        born = Math.min(now, seq.start);
        caster = attackLabel(z);
        fromBoss = isBossEntity(z);
      }
    }
    run.flights.set(p, { born, caster, fromBoss });
  }
}

function hasNaN(obj) {
  return !Number.isFinite(obj?.x) || !Number.isFinite(obj?.y);
}

// ---------------------------------------------------------------------------
// Runs
// ---------------------------------------------------------------------------
/**
 * Clears what one fight leaves behind that the stage reset keeps (camera shake
 * and hitstop cooldown, the combo camera's cooldown, a Golden Shield, the stage
 * toy clock), so a seed plays the same whatever ran before it.
 */
function resetCarryOver(sim) {
  const { game, controller } = sim;
  game.camera.clearTransient?.();
  game.camera.shakePhase = 0;
  game.camera._lastHitstop = 0;
  const cam = getComboCam?.();
  if (cam) {
    cam.cancel?.();
    cam.cooldown = 0;
  }
  controller.mega.goldenShieldTimer = 0;
  controller.mega.fireworkBoostTimer = 0; // the last kill's boost would carry into the next fight
  controller.mega._toyStageTime = 0;
}

function beginRun(sim, dt) {
  installProjectileHooks();
  resetCarryOver(sim);
  const run = {
    game: sim.game,
    controller: sim.controller,
    clock: { t: 0, dt },
    tells: new WeakMap(),
    flights: new WeakMap(),
    lasers: new Map(),
    hits: []
  };
  activeRun = run;
  installHitRecorder(run);
  return run;
}

function stepFrame(run, brain, dt) {
  brain.step(dt, run.game.player);
  run.game.update(dt);
  simClock += dt * 1000;
  endFrameInput();
  absorbDirectDamage(run);
  run.clock.t += dt;
  trackTells(run);
}

/**
 * Some damage skips takeDamage (a void or lava plunge takes 40 HP straight off).
 * Record it like any other hit and put the HP back, so the bot never dies.
 */
function absorbDirectDamage(run) {
  const p = run.game.player;
  if (!p || !(p.hp < p.maxHp)) return;
  const cause = String(p.lastDamageCause || run.controller.sandbox.lastDamageCause || '').replace(/^The Second Coming (was )?/, '');
  run.hits.push({ t: run.clock.t + run.clock.dt, damage: p.maxHp - p.hp, source: `hazard${cause ? `:${cause}` : ''}`, warning: Infinity, fromBoss: false });
  p.hp = p.maxHp;
  p.isDead = false;
}

/**
 * Fights one Boss Rush round with a bot. onFrame(run, bot) runs after every
 * frame (for diagnosis).
 * @returns {{round, bossType, label, bot, seed, killed, ttk, damageTaken, hits, dodges, errors, nanFrames}}
 */
export function runBossFight(sim, { round, bot = 'brawler', seed = 1, dt = 1 / 30, maxTime = 150, onFrame = null } = {}) {
  const entry = BOSS_RUSH_ROSTER[round - 1];
  if (!entry) throw new Error(`No Boss Rush round ${round}`);
  const { game, controller } = sim;
  const { value, errors } = captureConsole(() => withSeededRandom(seed * 7919 + round, () => {
    resetGlobalSystems();
    game.state = 'TITLE';
    controller.mega.mode = 'boss_rush';
    controller.mega.loadBossRushRound(round - 1, controller.jumpToStage, waves, () => game.player, game.groundY, game.camera);
    controller.mega.bossRushActive = false; // one round only: never load the next one

    const run = beginRun(sim, dt);
    const brain = makeBot(bot, run);
    const bosses = new Set(waves.zombies.filter(isBossEntity));
    let nanFrames = 0;
    let killedAt = null;
    try {
      while (run.clock.t < maxTime) {
        stepFrame(run, brain, dt);
        onFrame?.(run, brain);
        for (const z of waves.zombies) if (isBossEntity(z)) bosses.add(z);
        if (hasNaN(game.player) || waves.zombies.some(hasNaN)) nanFrames++;
        let alive = false;
        for (const z of bosses) if (!z.isDead && z.hp > 0 && waves.zombies.includes(z)) alive = true;
        if (bosses.size && !alive) {
          killedAt = run.clock.t;
          break;
        }
      }
    } finally {
      activeRun = null;
      clearInput();
    }
    return { killed: killedAt !== null, ttk: killedAt, hits: run.hits, dodges: brain.dodges, nanFrames };
  }));
  const damageTaken = value.hits.reduce((s, h) => s + h.damage, 0);
  return { round, bossType: entry.bossType, label: entry.label, bot, seed, ...value, damageTaken, errors };
}

/** Plays one stage for a few simulated seconds with the brawler and reports problems. */
export function runStageSmoke(sim, stage, { seconds = 6, dt = 1 / 30, seed = 1, render = true } = {}) {
  const { game, controller } = sim;
  const { value, errors } = captureConsole(() => withSeededRandom(seed * 104729 + stage, () => {
    resetGlobalSystems();
    game.state = 'TITLE';
    game.reportedErrors.clear();
    game.reportedLayerErrors.clear();
    controller.mega.mode = 'campaign';
    controller.jumpToStage(stage, { freshStart: true, creative: false });
    const run = beginRun(sim, dt);
    const brain = makeBot('brawler', run);
    let nanFrames = 0;
    let frames = 0;
    let maxEnemies = 0;
    try {
      while (run.clock.t < seconds) {
        stepFrame(run, brain, dt);
        frames++;
        if (render && frames % 15 === 0) game.render();
        if (waves.zombies.length > maxEnemies) maxEnemies = waves.zombies.length;
        if (hasNaN(game.player) || waves.zombies.some(hasNaN) || (projectiles.projectiles || []).some(hasNaN)) nanFrames++;
      }
    } finally {
      activeRun = null;
      clearInput();
    }
    return {
      frames,
      nanFrames,
      maxEnemies,
      hits: run.hits,
      state: game.state,
      theme: game.stageManager.theme,
      stageNumber: game.stageManager.currentStage,
      reported: [...game.reportedErrors, ...game.reportedLayerErrors]
    };
  }));
  return { stage, ...value, errors };
}

/**
 * Plays one stage until its exit opens (every wave cleared), up to maxTime, with
 * a bot. Damage is what a real player would have taken (the bot cannot die).
 * onStart(run, bot) runs before the first frame, onFrame(run, bot) after each.
 * @returns {{stage, bot, seed, cleared, time, damage, hits, errors}}
 */
export function runStageToClear(sim, stage, { bot = 'brawler', seed = 1, dt = 1 / 30, maxTime = 240, onStart = null, onFrame = null } = {}) {
  const { game, controller } = sim;
  const { value, errors } = captureConsole(() => withSeededRandom(seed * 104729 + stage * 31, () => {
    resetGlobalSystems();
    game.state = 'TITLE';
    controller.mega.mode = 'campaign';
    controller.jumpToStage(stage, { freshStart: true, creative: false });
    const run = beginRun(sim, dt);
    const brain = makeBot(bot, run);
    let clearedAt = null;
    onStart?.(run, brain);
    try {
      while (run.clock.t < maxTime) {
        stepFrame(run, brain, dt);
        onFrame?.(run, brain);
        if (game.stageManager.exitDoor?.isOpen === true) {
          clearedAt = run.clock.t;
          break;
        }
      }
    } finally {
      activeRun = null;
      clearInput();
    }
    return { cleared: clearedAt !== null, time: clearedAt ?? maxTime, hits: run.hits, kills: combat.totalKills, arena: { ...arenaCounts } };
  }));
  const damage = value.hits.reduce((sum, h) => sum + h.damage, 0);
  return { stage, bot, seed, ...value, damage, errors };
}

/** Median of a numeric list (NaN for an empty one). */
/**
 * Drives the real player through one careful-bot plan ({ move(t, x), evade })
 * on an empty stage and records where it goes, so tests can hold the bot's
 * movement model (careful-bot.mjs simulatePlan) to the real thing.
 * @returns {Array<{t, x, h, inv}>} one entry per frame, after the frame
 */
export function tracePlayerPlan(sim, plan, { stage = 1, x = 0, seconds = 0.8, dt = 1 / 30 } = {}) {
  const { game, controller } = sim;
  const { value } = captureConsole(() => withSeededRandom(1, () => {
    resetGlobalSystems();
    game.state = 'TITLE';
    controller.mega.mode = 'campaign';
    controller.jumpToStage(stage, { freshStart: true, creative: false });
    const run = beginRun(sim, dt);
    const player = game.player;
    player.x = x;
    player.y = game.groundY;
    player.vx = 0;
    player.vy = 0;
    player.isGrounded = true;
    player.facing = 1;
    player.iFrames = 0;
    player.rollCooldown = 0;
    const evadeFrame = plan.evade ? Math.round(plan.evade.at / dt) : -1;
    let frame = 0;
    let holdJump = false;
    const driver = {
      step(stepDt, p) {
        clearInput();
        waves.zombies.length = 0;
        let move = plan.move(frame * dt, p.x);
        if (plan.evade && frame >= evadeFrame) move = plan.evade.dir;
        if (move) input.actions[move > 0 ? 'right' : 'left'] = true;
        if (frame === evadeFrame && plan.evade.kind === 'roll') {
          input.actions.roll = true;
          input.actions.rollPressed = true;
        } else if (frame === evadeFrame && plan.evade.kind === 'jump') {
          input.actions.jump = true;
          input.actions.jumpPressed = true;
          holdJump = true;
        } else if (holdJump && p.vy < 0) {
          input.actions.jump = true;
        }
        frame++;
      }
    };
    const out = [];
    try {
      while (run.clock.t < seconds - 1e-9) {
        stepFrame(run, driver, dt);
        out.push({ t: run.clock.t, x: player.x, h: game.groundY - player.y, inv: player.isRolling || player.iFrames > 0 });
      }
    } finally {
      activeRun = null;
      clearInput();
    }
    return out;
  }));
  return value;
}

export function median(xs) {
  const s = xs.filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return NaN;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Boss hits a player could not have reacted to (warning shorter than REACTION_TIME). */
export function unreadableHits(result, { bossOnly = true } = {}) {
  return result.hits.filter((h) => h.warning < REACTION_TIME && (!bossOnly || h.fromBoss));
}
