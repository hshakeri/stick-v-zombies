// ============================================================================
// Drawing as a move. On the pages where the pencil turns up (PAGES), holding the
// block button draws, in both editions:
//
//   tap                  the wall (or anvil) it always was
//   hold + a direction   a line: walk on it, and it stops shots; steep parts hold
//                        walkers back. Up, across and down again around enemies, or
//                        back to where it began, and they are stuck on the page.
//   hold + down          a spring under the feet
//
// The world slows down while the pencil moves. Lines cost lead: it comes back
// with every hit landed, and slowly by itself, so nobody is ever left without.
// A line only ever carries the player or lets them through: nothing drawn can
// shut the player in.
//
// The last page (34) keeps a door. H4C3R rubs it out; every phase won gives one
// side back, and the player draws the fourth. It comes to wherever the player
// stands, the way out waits for it, and a pencil left alone draws it by itself.
//
// frame_pipeline.js calls sense() before the player moves and step() with the
// world; world_play.js calls meet() for every enemy; carry() runs inside everyone's
// own physics (installPencil and installWorldPlay). pencil_art.js draws it.
// ============================================================================
import { signSVG } from './touch_controls.js?v=1.0';
import { audio, SOUNDS } from '../../js/engine/audio.js?v=12.4';
import { input } from '../../js/engine/input.js?v=12.4';
import { particles } from '../../js/engine/particles.js?v=12.4';
import { combat } from '../../js/systems/combat.js?v=12.4';
import { stopLunge } from './fight_questions.js?v=2.7';

/** The stages the pencil turns up on, and what each one teaches. */
export const PAGES = Object.freeze({ 3: ['wall', 'loop'], 7: ['bridge'], 18: ['spring'], 34: [] });
export const HOLD = 0.16;         // s the button is held before it draws
const STAND = 0.05;                // s of holding before the feet stop
export const SLOW = 0.25;         // the world's pace while the pencil moves
export const TIP_SPEED = 640;     // px/s, in real time
export const LINE_MAX = 820;      // px of line in a full pencil
export const LEAD = Object.freeze({ full: 100, spring: 28, least: 10, time: 14, hit: 7, rest: 5 });
export const LINE_LIFE = 9;
export const LINES_KEPT = 3;
export const TRAP_TIME = 2;
export const REACH_Z = 40;        // 3D: half the depth of a line
export const STEP_UP = 24;        // px a walker steps up onto a line
export const SPRING_SPEED = 1040;
export const SIDE_TIME = 0.6;     // s for a side of the door to draw itself back
export const LAST_LINE = 1.1;     // s of holding the button for the fourth side
export const PATIENCE = 8;        // s before the pencil starts on it alone
export const DOOR = Object.freeze({ half: 62, height: 172, lift: 20 });
export const EXIT_X = 950; // where the way out stands on every other page

const CLOSE_ENOUGH = 80;
const LEASH = 26;                 // px a thumb can lead the centre it steers from
const REST_Y = 20;                // a line starts this far above the floor: clear of lava, low enough to step on
const STEEP = 1.7;                // rise over run from which a line is a wall
const LEARNED_SETTING = 'pencilLearned';
const LAST_PAGE = 34;
// Torn corners of the page: over the lava, and higher than a jump.
const SCRAPS = { 7: [[-360, -34], [360, -34]], 18: [[-330, -440], [330, -440]] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const near = (e, z, reach) => !Number.isFinite(e.z) || !Number.isFinite(z) || Math.abs(e.z - z) <= reach;

Object.assign(SOUNDS, {
  Scratch: [0, 0.5, 0.055, (s, up) => {
    s.noise('bandpass', [2300 + 1100 * up, 3100 + 1300 * up], 0.06, 0.8, { a: 0.012, q: 1.6 });
    s.noise('highpass', 5200, 0.03, 0.12, { at: 0.01 });
  }],
  LineDone: [1, 0.55, 0.06, (s) => {
    s.struck(s.note(0), [1, 2.76, 5.4], 0.1, 0.6);
    s.noise('bandpass', 2400, 0.03, 0.4);
  }],
  PageTrap: [2, 0.5, 0.1, (s) => {
    s.noise('bandpass', [900, 3800], 0.1, 0.9, { a: 0.02, q: 0.9 });
    s.noise('lowpass', [2600, 500], 0.09, 0.9, { at: 0.09 });
    [0, 2, 5].forEach((n, i) => s.bell(n, 0.35, 0.36, 0.09 + i * 0.055));
  }],
  PageTear: [1, 0.7, 0.1, (s) => s.noise('bandpass', [3600, 900], 0.2, 0.8, { a: 0.03, q: 0.8, rough: 38 })],
  Boing: [2, 0.6, 0.08, (s) => {
    s.tone('triangle', [190, 560, 420, 760], 0.34, 0.7, { vib: [17, 90] });
    s.struck(330, [1, 2.76], 0.09, 0.4);
  }],
  Dry: [1, 0.5, 0.25, (s) => {
    for (const at of [0, 0.07]) s.struck(260, [1, 2.76], 0.04, 0.5, { at });
  }],
  DoorSide: [2, 0.48, 0.2, (s, n) => {
    s.noise('bandpass', [1500, 3400], 0.4, 0.4, { a: 0.1, q: 1.3 });
    s.bell(n * 2, 0.7, 0.45, 0.3);
    s.brass(s.note(n * 2 - 5), 0.4, 0.3, 0.3);
  }],
  // The whole tune, at last: five notes, and the chord they were looking for.
  LastLine: [2, 0.62, 0.5, (s) => {
    [0, 2, 3, 4, 5].forEach((n, i) => s.bell(n, 0.5, 0.42, i * 0.14));
    for (const n of [-5, -3, 0]) s.brass(s.note(n), 1.1, 0.24, 0.72);
    s.bell(10, 1.6, 0.3, 0.74);
  }]
});

/** The pencil belongs to the story: no side modes, no creative, no versus. */
function allowed(game) {
  const route = game?.route;
  return route?.active === true && !route.sideMode && !game.creativeMode && (route.mega?.mode ?? 'campaign') === 'campaign';
}

/** True when a point is inside a closed shape. */
export function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

function crossing(a, b, x, y, nx, ny) {
  const dx = nx - x;
  const dy = ny - y;
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const d = dx * ey - dy * ex;
  if (Math.abs(d) < 1e-6) return false;
  const t = ((a.x - x) * ey - (a.y - y) * ex) / d;
  const u = ((a.x - x) * dy - (a.y - y) * dx) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

/** The height of a line at x that someone with these feet can stand on, or null. */
export function footing(pts, x, prevY, y, onIt = false) {
  let best = null;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (x < Math.min(a.x, b.x) || x > Math.max(a.x, b.x)) continue;
    const run = Math.abs(b.x - a.x);
    if (Math.abs(b.y - a.y) > run * STEEP || run < 0.01) continue;
    const top = a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
    if (top < prevY - STEP_UP || top > y + (onIt ? STEP_UP : 0)) continue;
    if (best === null || top < best) best = top;
  }
  return best;
}

/** The steep stretches of a line, as walls { x, y (foot), width, height }. */
export function wallsOf(line, groundY) {
  const walls = [];
  let run = null;
  const close = () => {
    if (run && run.bottom - run.top >= 36) {
      walls.push({
        x: (run.left + run.right) / 2, y: run.bottom > groundY - STEP_UP ? groundY : run.bottom,
        width: Math.max(10, run.right - run.left), height: run.bottom - run.top, z: line.z, hp: 100, maxHp: 100, line
      });
    }
    run = null;
  };
  for (let i = 1; i < line.pts.length; i++) {
    const a = line.pts[i - 1];
    const b = line.pts[i];
    if (Math.abs(b.y - a.y) <= Math.abs(b.x - a.x) * STEEP) { close(); continue; }
    run ||= { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    run.left = Math.min(run.left, a.x, b.x);
    run.right = Math.max(run.right, a.x, b.x);
    run.top = Math.min(run.top, a.y, b.y);
    run.bottom = Math.max(run.bottom, a.y, b.y);
  }
  close();
  return walls;
}

export class Pencil {
  constructor() {
    this.learned = new Set();
    this.save = null;
    this.blockKey = () => 'E';  // what the block button is called on the player's device
    this.slide = { x: 0, y: 0 }; // a thumb sliding off the touch button
    this.begin(0);
  }

  /** Remembers across visits what the player has drawn already. */
  load(save) {
    this.save = save || null;
    const past = save?.getSetting?.(LEARNED_SETTING, null);
    this.learned = new Set(Array.isArray(past) ? past : []);
  }

  learn(what) {
    if (this.learned.has(what) || !(PAGES[this.stage] || []).includes(what)) return;
    this.learned.add(what);
    this.save?.setSetting?.(LEARNED_SETTING, [...this.learned]);
  }

  begin(stage) {
    this.stage = stage;
    this.on = false;
    this.clock = 0;
    this.lead = LEAD.full;
    this.pace = 1;
    this.hold = null;     // the button is down: { t, down }
    this.stroke = null;   // the line being drawn
    this.lines = [];
    this.walls = [];
    this.pages = [];      // closed shapes holding enemies
    this.springs = [];
    this.scraps = [];
    this.door = null;
    this.emptyFlash = 0;
    this.combo = combat.combo;
  }

  get drawing() { return this.stroke !== null; }
  /** How much slower the world runs right now. */
  get timeScale() { return this.pace; }

  // -------------------------------------------------------------------------
  // The button (before the player moves; dt is real time)
  // -------------------------------------------------------------------------

  sense(dt, { game, player, stageManager: sm, groundY = 0 }) {
    const stage = sm && !sm.isTrophyRoom && allowed(game) ? sm.currentStage : 0;
    const clock = sm?.stageTime || 0;
    if (stage !== this.stage || clock < this.clock) this.open(stage);
    this.clock = clock;
    this.groundY = groundY;
    this.on = stage in PAGES;
    if (sm) sm.exitNote = this.door && this.door.state !== 'open' ? '★ ONE LINE MISSING' : null;
    const out = sm?.exitDoor;
    if (out && this.door) { // on the last page there is no other way out than the one you draw
      out.x = this.door.x;
      out.drawn = true;
    } else if (out?.drawn) {
      out.x = EXIT_X;
      out.drawn = false;
    }
    if (!this.on || !player || player.isDead) {
      this.hold = this.stroke = null;
      this.pace = 1;
      return;
    }
    const a = input.actions;
    if (a.blockPressed && !this.hold) this.hold = { t: 0, down: a.down, jump: false };
    if (this.hold) this.press(dt, a, player, game);
    if (player._sprung) {
      if (player.vy < -150) a.jump = true; // a spring throws you all the way up
      else player._sprung = false;
    }
    const goal = this.stroke ? SLOW : 1;
    this.pace = Math.abs(goal - this.pace) < 0.01 ? goal : this.pace + (goal - this.pace) * Math.min(1, dt * 18);
  }

  open(stage) {
    this.begin(stage);
    this.scraps = (SCRAPS[stage] || []).map(([x, y]) => ({ x, y, z: 0, age: 0 }));
    if (stage === LAST_PAGE) this.door = { x: 0, sides: 3, rubbed: 0, grow: 1, last: 0, idle: 0, state: 'whole', t: 0 };
  }

  press(dt, a, player, game) {
    const h = this.hold;
    const dir = this.steer(a);
    const held = a.block === true;
    a.blockPressed = false;
    h.t += dt;
    if (h.drawn && !this.stroke) { // done: the rest of this press is only a finger still down
      a.down = false;
      if (held && game?.zInput > 0) game.zInput = 0; // 3D: down is a step towards the camera, off the slab
      if (!held) this.hold = null;
      return;
    }
    h.jump ||= a.jumpPressed === true;
    a.jump = a.jumpPressed = false; // up is for the pencil now
    if (this.door?.state === 'ask') { // the last line needs no aim
      if (!held) this.hold = null;
      return;
    }
    if (!this.stroke) {
      if (!held) {
        this.hold = null;
        a.blockPressed = true; // it was a tap after all
        a.down = a.down || h.down;
        a.jumpPressed = h.jump;
        return;
      }
      a.down = false; // a crouch would drop through the floor being drawn on
      if (h.t > STAND) {
        // Planted: the arrows aim the pencil, and nobody walks into the lava they mean to cross.
        a.left = a.right = false;
        if (game && 'zInput' in game) game.zInput = 0;
      }
      if (h.t < HOLD || (!dir.x && !dir.y)) return;
      h.drawn = true;
      if (dir.y > 0 && !dir.x) this.coil(player);
      else if (this.lead < LEAD.least) this.dry(player);
      else this.touchDown(dir, player);
      if (!this.stroke) return;
    }
    // A blow, a roll or an attack lifts the pencil; so does letting go.
    const cut = !held || (player.isHurt && !this.stroke.hurt) || a.rollPressed || a.attackPressed || a.weaponPressed
      || a.grabPressed || a.hookPressed || a.superPressed;
    if (!cut) this.move(dt, dir);
    a.left = a.right = a.up = a.down = a.jump = a.jumpPressed = false;
    if (game && 'zInput' in game) game.zInput = 0;
    if (this.stroke && (cut || this.lead <= 0)) this.finish();
  }

  /** Where the pencil is told to go: keys, d-pad, stick or a thumb sliding off the button. */
  steer(a) {
    let { x, y } = this.slide;
    if (!x && !y) {
      const pad = [...(globalThis.navigator?.getGamepads?.() || [])].find(Boolean)?.axes;
      if (pad && Math.hypot(pad[0], pad[1]) > 0.35) [x, y] = pad;
      else {
        x = (a.right ? 1 : 0) - (a.left ? 1 : 0);
        y = (a.down ? 1 : 0) - (a.up || a.jump ? 1 : 0);
      }
    }
    const len = Math.hypot(x, y);
    return len > 0 ? { x: Math.abs(x) < 0.34 * len ? 0 : x / len, y: Math.abs(y) < 0.34 * len ? 0 : y / len } : { x: 0, y: 0 };
  }

  dry(player) {
    this.emptyFlash = 0.6;
    audio.sound('Dry');
    particles.addComicPopup(player.x, player.y - 92, 'HIT TO SHARPEN!', '#ff7a1a', '#fff8d8');
  }

  // -------------------------------------------------------------------------
  // The line
  // -------------------------------------------------------------------------

  touchDown(dir, player) {
    const g = this.groundY;
    const standing = player.isGrounded;
    // A floor starts behind the heels, so the player is on it from the first moment; a
    // slope or a wall starts at the toes.
    const flat = dir.x && (!dir.y || !standing);
    const x = clamp(player.x + (flat ? -Math.sign(dir.x) * 26 : dir.x ? Math.sign(dir.x) * 14 : player.facing * 36), -1060, 1060);
    const y = Math.min(g - 2, standing ? player.y - REST_Y : player.y + 8);
    const start = { x, y };
    this.stroke = { pts: [start], tip: { x, y }, hx: dir.x, hy: dir.y, z: player.z, len: 0, low: y > g - 30, hurt: player.isHurt === true, top: y };
    player.vx *= 0.3;
  }

  move(dt, dir) {
    const s = this.stroke;
    this.lead -= LEAD.time * dt;
    if (!dir.x && !dir.y) return;
    const ease = Math.min(1, dt * 20);
    s.hx += (dir.x - s.hx) * ease;
    s.hy += (dir.y - s.hy) * ease;
    const x = clamp(s.tip.x + s.hx * TIP_SPEED * dt, -1060, 1060);
    const y = clamp(s.tip.y + s.hy * TIP_SPEED * dt, this.groundY - 520, this.groundY);
    const d = Math.hypot(x - s.tip.x, y - s.tip.y);
    if (d < 0.01) return;
    s.tip.x = x;
    s.tip.y = y;
    s.len += d;
    s.top = Math.min(s.top, y);
    this.lead -= d * LEAD.full / LINE_MAX;
    const last = s.pts[s.pts.length - 1];
    if (Math.hypot(x - last.x, y - last.y) >= 10) s.pts.push({ x, y });
    audio.sound('Scratch', clamp(-s.hy, 0, 1));
    const shape = this.closed(s);
    if (shape) this.finish(shape);
  }

  /**
   * The shape a stroke has just closed: with the ground, or with itself. `slack` is
   * how far from closed still counts, for a thumb that lifts a little early.
   */
  closed(s, slack = 0) {
    const start = s.pts[0];
    if (s.low && s.tip.y >= this.groundY - 5 - slack && start.y - s.top >= 50 + slack / 2 && Math.abs(s.tip.x - start.x) >= 60) {
      return [{ x: start.x, y: this.groundY }, ...s.pts, { x: s.tip.x, y: this.groundY }];
    }
    let arc = Math.hypot(s.tip.x - s.pts[s.pts.length - 1].x, s.tip.y - s.pts[s.pts.length - 1].y);
    for (let i = s.pts.length - 1; i > 0; i--) {
      arc += Math.hypot(s.pts[i].x - s.pts[i - 1].x, s.pts[i].y - s.pts[i - 1].y);
      if (arc >= 200 && Math.hypot(s.tip.x - s.pts[i - 1].x, s.tip.y - s.pts[i - 1].y) < 24 + slack / 2) return s.pts.slice(i - 1);
    }
    return null;
  }

  finish(shape = null) {
    const s = this.stroke;
    this.stroke = null;
    this.lead = Math.max(0, this.lead);
    s.pts.push({ x: s.tip.x, y: s.tip.y });
    shape ||= this.closed(s, CLOSE_ENOUGH);
    if (shape && this.trap(shape, s.z)) return;
    if (s.len < 36) {
      if (this.hold) this.hold.drawn = false; // too short to be a line: the same as a tap
      return;
    }
    const line = { pts: s.pts, z: s.z, age: 0, life: LINE_LIFE };
    this.lines.push(line);
    while (this.lines.length > LINES_KEPT) this.rub(this.lines[0]);
    this.walls.push(...wallsOf(line, this.groundY));
    audio.sound('LineDone');
  }

  rub(line) {
    this.lines = this.lines.filter((l) => l !== line);
    this.walls = this.walls.filter((w) => w.line !== line);
    for (let i = 0; i < line.pts.length; i += 6) particles.createDust(line.pts[i].x, line.pts[i].y, 1);
  }

  /** Whoever stands inside the shape is stuck on the page. False when nobody does. */
  trap(shape, z) {
    const caught = (this.crowd || []).filter((e) => e && !e.isDead && !e.isProjectileCombatant && near(e, z, 190) && this.holds(shape, e));
    if (!caught.length) return false;
    const xs = shape.map((p) => p.x);
    const ys = shape.map((p) => p.y);
    const page = { shape, z, left: TRAP_TIME, age: 0, minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
    this.pages.push(page);
    for (const e of caught) {
      stopLunge(e);
      e.applyStun?.(TRAP_TIME);
      if (e.isBoss) continue; // a boss tears out as soon as its short daze is over
      e._page = page;
      e.vx = 0;
      particles.createHitSparks(e.x, e.y - 30, 5, '#fff8d8');
    }
    const x = (page.minX + page.maxX) / 2;
    particles.addComicPopup(x, page.minY - 16, caught.length > 1 ? `ON THE PAGE ×${caught.length}!` : 'ON THE PAGE!', '#ff7a1a', '#fff8d8');
    audio.sound('PageTrap');
    combat.noteMove?.('page');
    this.learn('loop');
    return true;
  }

  holds(shape, e) {
    const mid = e.y - (e.height || 56) * 0.5;
    const r = (e.radius || 18) * 0.6;
    return inside(shape, e.x, mid) || (inside(shape, e.x - r, mid) && inside(shape, e.x - r, e.y - 12))
      || (inside(shape, e.x + r, mid) && inside(shape, e.x + r, e.y - 12));
  }

  /** The line a shot from (x, y) to (nx, ny) runs into, or null. */
  stops(x, y, nx, ny) {
    for (const line of this.lines) {
      for (let i = 1; i < line.pts.length; i++) if (crossing(line.pts[i - 1], line.pts[i], x, y, nx, ny)) return line;
    }
    return null;
  }

  // -------------------------------------------------------------------------
  // Feet on a line
  // -------------------------------------------------------------------------

  /** Stands someone on the line under their feet. `prevY` is where the feet were before they moved. */
  carry(e, prevY) {
    if (!this.lines.length || e.isDead || e.vy < 0 || e.dropTimer > 0 || e.dropThroughPlatforms) {
      if (e._line || e.vy < 0) e._fell = e.vy < 0 ? null : e._line; // down + jump lets go of a line until the next landing
      e._line = null;
      return false;
    }
    let on = null;
    let top = 0;
    for (const line of this.lines) {
      if (line === e._fell || !near(e, line.z, REACH_Z)) continue;
      const y = footing(line.pts, e.x, prevY, e.y, e._line === line);
      if (y !== null && (!on || y < top)) { on = line; top = y; }
    }
    e._line = on;
    if (on || e.isGrounded) e._fell = null;
    if (!on) return false;
    const speed = e.vy;
    const landed = !e.isGrounded;
    e.y = top;
    e.vy = 0;
    e.isGrounded = true;
    if (e.canDoubleJump === undefined) return true; // an enemy
    e.coyoteTimer = 0.12;
    e.canDoubleJump = true;
    e.isWallSliding = false;
    e.standingPlatform = null;
    if (e.diveKick) {
      e.diveKick = false;
      e.pose = 'idle';
      audio.playPunch('heavy');
      particles.addShockwave(e.x, top, 120, '#ffaa00', 8);
      e.applyGroundSlamDamage?.(e.currentZombies, 125, 42);
    } else if (landed && speed > 160) audio.playLand(speed);
    if (this.pools?.some((p) => Math.abs(p.x - e.x) < (p.width || 110) / 2 && near(e, p.z, (p.depth3d || 110) / 2))) this.learn('bridge');
    return true;
  }

  /** The nearest line below someone's feet, for the shadow that shows where they will land. */
  under(e) {
    let best = null;
    for (const line of this.lines) {
      const y = near(e, line.z, REACH_Z) ? footing(line.pts, e.x, e.y, Infinity) : null;
      if (y !== null && (best === null || y < best)) best = y;
    }
    return best;
  }

  /** What the drawing does to an enemy that has just moved. */
  meet(e, prevX, dt) {
    if (!this.on || e.isDead || e.isBoss) return;
    const page = e._page;
    if (page) {
      if (page.left > 0 && !(e.hookPullTimer > 0) && !(e.bombTimer > 0)) {
        const r = Math.min(14, (page.maxX - page.minX) / 4);
        e.x = clamp(e.x, page.minX + r, page.maxX - r);
        e.stunTimer = Math.max(e.stunTimer || 0, page.left);
        return;
      }
      e._page = null;
    }
    for (const w of this.walls) {
      if (w.hp <= 0 || !near(e, w.z, REACH_Z + 30) || e.y < w.y - w.height + 8 || e.y - (e.height || 56) > w.y) continue;
      const half = w.width / 2 + (e.radius || 18) * 0.7;
      const side = Math.sign(prevX - w.x) || 1;
      if ((e.x - w.x) * side >= half || (prevX - w.x) * side < half - 6) continue; // not walking into it
      e.x = w.x + side * half;
      e.vx = 0;
      w.hp -= 16 * dt;
    }
    for (const s of this.springs) {
      if (s.age < 0.25 || s.wait > 0 || s.uses <= 0 || e.isGrounded === false || Math.abs(e.x - s.x) > 28 || Math.abs(e.y - s.y) > 14 || !near(e, s.z, 50)) continue;
      stopLunge(e);
      e.applyStun?.(0.9);
      e._shoved = 0.9;
      e.vy = -760;
      e.isGrounded = false;
      this.bounce(s);
    }
  }

  // -------------------------------------------------------------------------
  // Springs
  // -------------------------------------------------------------------------

  coil(player) {
    if (this.lead < LEAD.spring) { this.dry(player); return; }
    this.lead -= LEAD.spring;
    const air = !player.isGrounded;
    const s = { x: player.x, y: air ? player.y + 4 : player.y, z: player.z, age: 0, life: 9, uses: air ? 1 : 4, wait: 0, press: 0 };
    this.springs.push(s);
    if (this.springs.length > 3) this.springs.shift();
    audio.sound('Scratch', 1);
    if (air) this.launch(player, s);
  }

  bounce(s) {
    s.uses--;
    s.wait = 0.3;
    s.press = 1;
    if (s.uses <= 0) s.life = Math.min(s.life, 0.35);
    audio.place = s.x;
    audio.sound('Boing');
    audio.place = null;
    particles.createDust(s.x, s.y, 6);
  }

  stepSprings(dt, player) {
    for (const s of this.springs) {
      s.age += dt;
      s.life -= dt;
      s.wait -= dt;
      s.press = Math.max(0, s.press - dt * 4);
      if (s.age < 0.1 || s.wait > 0 || s.uses <= 0 || !player || player.isDead || player.isCrouching || player.vy < -20) continue;
      if (Math.abs(player.x - s.x) > 30 || Math.abs(player.y - s.y) > 18 || !near(player, s.z, 50)) continue;
      this.launch(player, s);
    }
    this.springs = this.springs.filter((s) => s.life > 0);
  }

  launch(player, s) {
    player.y = Math.min(player.y, s.y) - 2;
    player.vy = -SPRING_SPEED;
    player.isGrounded = false;
    player.standingPlatform = null;
    player._line = null;
    player.canDoubleJump = true;
    player._sprung = true;
    player.squashX = 0.76;
    player.squashY = 1.3;
    this.bounce(s);
    this.learn('spring');
  }

  // -------------------------------------------------------------------------
  // The world's side of it (dt is world time)
  // -------------------------------------------------------------------------

  step(dt, { player, zombies, stageManager }) {
    if (!this.on) return;
    this.crowd = zombies;
    this.pools = stageManager?.lavaHazards;
    this.emptyFlash = Math.max(0, this.emptyFlash - dt);
    if (combat.combo > this.combo) this.lead += LEAD.hit * (combat.combo - this.combo);
    this.combo = combat.combo;
    this.lead = Math.min(LEAD.full, this.lead + (this.stroke ? 0 : LEAD.rest * dt));
    for (const line of this.lines) line.age += dt;
    for (const line of this.lines.filter((l) => l.age > l.life || this.walls.some((w) => w.line === l && w.hp <= 0))) this.rub(line);
    for (const p of this.pages) {
      p.age += dt;
      p.left -= dt;
      if (p.left > 0) continue;
      audio.sound('PageTear');
      for (let x = p.minX; x <= p.maxX; x += 40) particles.createDust(x, (p.minY + p.maxY) / 2, 2);
    }
    this.pages = this.pages.filter((p) => p.left > 0);
    this.stepSprings(dt, player);
    for (const s of this.scraps) {
      s.age += dt;
      if (!player || player.isDead || Math.abs(player.x - s.x) > 36 || Math.abs(player.y - 34 - s.y) > 52 || !near(player, s.z, 110)) continue;
      s.taken = true;
      this.lead = LEAD.full;
      player.addSuper?.(15);
      player.heal?.(12);
      audio.playInkPickup?.();
      audio.sound('KillPop', 5);
      particles.addComicPopup(s.x, s.y - 20, 'TORN PAGE! +12 HP', '#ff7a1a', '#fff8d8');
      particles.createHitSparks(s.x, s.y, 12, '#ffcf5d');
    }
    this.scraps = this.scraps.filter((s) => !s.taken);
    if (this.door) this.stepDoor(dt, player, zombies, stageManager);
  }

  // -------------------------------------------------------------------------
  // The last door
  // -------------------------------------------------------------------------

  stepDoor(dt, player, zombies, sm) {
    const d = this.door;
    d.t += dt;
    if (d.state === 'whole') {
      // Three strokes came from the key. H4C3R takes the eraser to them.
      if (d.t < 1.2) return;
      const left = Math.max(0, 3 - (d.t - 1.2) / 0.5);
      if (Math.ceil(left) < d.sides) audio.sound('PageTear');
      d.sides = Math.ceil(left);
      d.grow = d.sides ? left - d.sides + 1 : 1;
      if (d.sides === 0) d.state = 'fight';
      return;
    }
    const boss = zombies?.find((z) => z?.type === 'h4c3r' && !z.isDead);
    const cleared = sm?.isObjectiveComplete === true;
    if (d.state === 'fight') {
      const won = cleared ? 3 : boss ? Math.min(2, (boss.phase || 1) - 1) : d.sides;
      d.grow = Math.min(1, d.grow + dt / SIDE_TIME);
      if (d.sides < won && d.grow >= 1) {
        d.sides++;
        d.grow = 0;
        audio.sound('DoorSide', d.sides);
        particles.addComicPopup(d.x, this.groundY - DOOR.height - 50, ['ONE SIDE BACK!', 'TWO SIDES!', 'ONE LINE MISSING!'][d.sides - 1], '#ff7a1a', '#fff8d8');
      } else if (cleared && d.sides === 3 && d.grow >= 1) {
        d.state = 'ask';
        d.idle = 0;
      }
    }
    if (!cleared || !player || player.isDead) return;
    if (d.state !== 'open') sm.exitFocusTimer = Math.max(sm.exitFocusTimer, 1); // the way out waits for the line
    // It comes to the player, on the side with more room.
    const side = player.x > 0 ? -1 : 1;
    if (d.state !== 'open' && !this.hold) d.x += (clamp(player.x + side * 150, -880, 880) - d.x) * Math.min(1, dt * 3.5);
    if (d.state !== 'ask') return;
    d.idle += dt;
    const pushing = this.hold !== null;
    if (pushing) d.idle = Math.min(d.idle, PATIENCE - 4);
    const speed = pushing ? 1 : d.idle > PATIENCE ? 0.4 : 0;
    d.last = Math.min(1, d.last + dt * speed / LAST_LINE);
    if (speed) audio.sound('Scratch', d.last);
    if (d.last < 1) return;
    d.state = 'open';
    d.t = 0;
    sm.exitFocusTimer = 2.8;
    this.hold = null;
    audio.sound('LastLine');
    particles.addShockwave(d.x, this.groundY - DOOR.height / 2, 260, '#ffcf5d', 10);
    particles.createHitSparks(d.x, this.groundY - DOOR.height / 2, 26, '#fff8d8');
    particles.addComicPopup(d.x, this.groundY - DOOR.height - 56, 'THE DOOR HOME!', '#ff7a1a', '#fff8d8');
  }

  // -------------------------------------------------------------------------
  // Teaching
  // -------------------------------------------------------------------------

  /**
   * What to show the player next: { text, path } where path is the stroke to try,
   * or null. A page teaches one thing at a time, until it has been done once.
   */
  guide(player, zombies) {
    if (!this.on || !player || player.isDead || this.stroke) return null;
    const device = globalThis.document?.documentElement?.dataset?.inputDevice;
    const touch = device === 'touch';
    const key = device === 'gamepad' ? 'RB' : this.blockKey();
    const hold = (arrows) => (touch ? `HOLD DRAW AND SLIDE ${arrows}` : `HOLD ${key} + ${arrows}`);
    const d = this.door;
    if (d) return d.state === 'ask' ? { text: `HOLD ${touch ? 'DRAW' : key}: DRAW THE LAST LINE`, door: true } : null;
    const todo = PAGES[this.stage].filter((x) => !this.learned.has(x));
    if (!todo.length) return null;
    const g = this.groundY;
    if (todo.includes('wall') && zombies?.some((z) => !z.isDead && z.type === 'spitter' && Math.abs(z.x - player.x) < 620)) {
      return { text: `TAP ${touch ? 'DRAW' : key}: A WALL STOPS ACID` };
    }
    if (todo.includes('loop') && player.isGrounded) {
      for (const dir of [player.facing, -player.facing]) {
        const foes = (zombies || []).filter((z) => !z.isDead && !z.isBoss && z.isGrounded !== false && Math.abs(z.y - player.y) < 30
          && near(z, player.z, 190) && (z.x - player.x) * dir > 60 && (z.x - player.x) * dir < 330);
        if (foes.length < 2) continue;
        const far = Math.max(...foes.map((z) => (z.x - player.x) * dir)) + 50;
        const x = player.x + dir * 26;
        return { text: `${hold(dir > 0 ? '↑ → ↓' : '↑ ← ↓')}: DRAW AROUND THEM`,
          path: [{ x, y: g - REST_Y }, { x, y: g - 125 }, { x: player.x + dir * far, y: g - 125 }, { x: player.x + dir * far, y: g }] };
      }
    }
    if (todo.includes('bridge') && player.isGrounded) {
      for (const p of this.pools || []) {
        const half = (p.width || 110) / 2;
        const dir = p.x > player.x ? 1 : -1;
        const gap = Math.abs(p.x - player.x) - half;
        if (gap < 0 || gap > 190 || !near(player, p.z, (p.depth3d || 110) / 2 + 40)) continue;
        return { text: `${hold(dir > 0 ? '→' : '←')}: DRAW A BRIDGE`,
          path: [{ x: player.x + dir * 14, y: player.y - REST_Y }, { x: p.x + dir * (half + 40), y: player.y - REST_Y }] };
      }
    }
    if (todo.includes('spring') && player.isGrounded && this.clock > 1.5) return { text: `${hold('↓')}: DRAW A SPRING`, spring: true };
    return null;
  }
}

export const pencil = new Pencil();

/** Lets drawn lines hold up the player, inside the step that decides who is standing. */
export function installPencil(PlayerClass) {
  const proto = PlayerClass?.prototype;
  if (!proto || proto._pencil || typeof proto.applyPhysics !== 'function') return false;
  proto._pencil = true;
  const applyPhysics = proto.applyPhysics;
  proto.applyPhysics = function applyPhysicsOnLines(...args) {
    const prevY = this.y;
    applyPhysics.apply(this, args);
    pencil.carry(this, prevY);
  };
  return true;
}

/** Touch: a thumb that slides off the ✏ button steers the line, so one hand can draw. */
export function installPencilTouch(doc = globalThis.document) {
  const btn = doc?.getElementById?.('vbtn-block');
  if (!btn?.addEventListener || btn._pencilTouch) return false;
  btn._pencilTouch = true;
  let from = null;
  const lift = () => { from = null; pencil.slide.x = pencil.slide.y = 0; };
  btn.addEventListener('touchstart', (e) => {
    const t = e.targetTouches?.[0];
    if (t) from = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  btn.addEventListener('touchmove', (e) => {
    const t = e.targetTouches?.[0];
    if (!t || !from) return;
    e.preventDefault?.();
    const dx = t.clientX - from.x;
    const dy = t.clientY - from.y;
    const len = Math.hypot(dx, dy);
    if (len < 14) return;
    pencil.slide.x = dx / len;
    pencil.slide.y = dy / len;
    // The centre follows the thumb, so turning back takes a flick and not a long way home.
    if (len > LEASH) { from.x = t.clientX - (dx / len) * LEASH; from.y = t.clientY - (dy / len) * LEASH; }
  }, { passive: false });
  btn.addEventListener('touchend', lift);
  btn.addEventListener('touchcancel', lift);
  return true;
}

/** The pencil's bar on the block button, while the pencil is on this page. */
export function syncPencilHud(doc = globalThis.document) {
  if (!doc?.getElementById) return;
  const lead = pencil.on ? Math.round(pencil.lead / 4) * 4 : -1;
  const empty = pencil.emptyFlash > 0;
  if (lead === syncPencilHud.lead && empty === syncPencilHud.empty) return;
  const turned = (lead >= 0) !== (syncPencilHud.lead >= 0);
  syncPencilHud.lead = lead;
  syncPencilHud.empty = empty;
  for (const id of ['skill-block', 'vbtn-block']) {
    const el = doc.getElementById(id);
    if (!el?.classList) continue;
    el.classList.toggle('pencil-on', lead >= 0);
    el.classList.toggle('pencil-dry', empty);
    if (turned) {
      const icon = el.querySelector?.('.skill-icon');
      if (icon) icon.innerHTML = signSVG(lead >= 0 ? 'draw' : 'block');
      else el.setAttribute?.('data-label', lead >= 0 ? 'Draw' : 'Block'); // its two signs are in touch.css
    }
    el.style?.setProperty?.('--lead', `${Math.max(0, lead)}%`);
  }
}
