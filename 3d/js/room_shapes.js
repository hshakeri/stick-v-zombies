// ============================================================================
// Rooms with a shape of their own, about one per chapter:
//
//    4  two floors          13  three clouds with gaps      20  rising draughts
//    7  ledges over a tide  18  shelves that slide apart    24  a stone pyramid
//   32  three flights of stairs, and the exit at the top
//
// layout() is called by the stage loader (campaign3d.js) and changes the platforms
// of a stage. What a layout can use:
//   platform.deep    how far it reaches in depth in 3D (260 without it)
//   platform.solid   a block of stone: nobody walks through it, everybody steps up
//   platform.off     not there right now; platform.stairs: a rule draws them
//   sm.gaps          pieces of floor that are missing, in both editions
//   sm.walls         { left, right }: how far the room reaches right now
//   sm.draughts      [{ x, half, top }]: rising air
//   sm.exitDoor.y    a door upstairs
//   sm.climbs        enemies follow the player from floor to floor
//
// The rules of these stages (rule_book.js) move the parts. This file makes them hold:
// for the player, for enemies, and for what lies about.
// ============================================================================
import { Zombie } from '../../js/entities/zombies.js?v=12.5';
import { allies } from '../../js/entities/allies.js?v=12.5';
import { particles } from '../../js/engine/particles.js?v=12.5';

export const STEP_UP = 72;          // px: a step this high is taken in stride
export const LEVEL = 44;            // px: more than this apart is another floor
export const HEAVY = Object.freeze({ brute: 96, doorman: 96 }); // how high the heavy ones jump
export const REACH = 235;           // ...and everybody else
const ENEMY_G = 950;                // zombies.js
const PLAYER_G = 1300;              // player.js
export const DRAUGHT_SPEED = 430;   // px/s, upwards
export const GAP_FALL = 15;         // health lost between two clouds; off the edge of an island it is 40

const deck = (x, top, width, deep, title, appType, more = {}) => ({ x, y: top + 20, width, height: 20, title, appType, deep, ...more });
const gap = (x, width) => ({
  gap: true, x, y: 0, z: 0, width, height: 40, depth3d: 860, damage: 0, // as hazard_ai.js reads it: something to hop over
  minX: x - width / 2, maxX: x + width / 2, minZ: -430, maxZ: 430, cx: x, cz: 0
});

const LAYOUTS = {
  // A gantry over the furnaces. The step in the middle and the sliding bridge lead up.
  4(sm) {
    sm.platforms = [
      deck(-570, -205, 640, 430, 'Gantry_West', 'firewall'),
      deck(570, -205, 640, 430, 'Gantry_East', 'firewall'),
      deck(0, -104, 200, 260, 'Step', 'firewall')
    ];
    sm.movingPlatforms = [{ ...deck(0, -205, 170, 260, 'Crane_Bridge', 'firewall'), minX: -165, maxX: 165, speed: 95, dir: 1, axis: 'x' }];
    sm.climbs = true;
  },
  // Broad ledges in two rows. The tide reaches the floor, later the lower row.
  7(sm) {
    sm.platforms = [
      deck(-660, -140, 330, 360, 'Low_Ledge_West', 'lava_core'),
      deck(660, -140, 330, 360, 'Low_Ledge_East', 'lava_core'),
      deck(-300, -262, 300, 330, 'High_Ledge_West', 'lava_core'),
      deck(300, -262, 300, 330, 'High_Ledge_East', 'lava_core')
    ];
    sm.movingPlatforms = [{ ...deck(0, -140, 190, 260, 'Raft', 'lava_core'), minX: -330, maxX: 330, speed: 80, dir: 1, axis: 'x' }];
    sm.climbs = true;
  },
  13(sm) {
    sm.gaps = [gap(-345, 150), gap(345, 150)];
    sm.climbs = true;
  },
  // The wax waits behind the shelves. Without the rule (creative, the secret boss) the vault is open.
  18(sm) {
    sm.walls = { left: -990, right: 990, to: 990 }; // the rule closes them, and opens them again
    sm.lavaHazards = [-560, 560].map((x) => ({ ...sm.lavaHazards[0], x, width: 130 }));
  },
  20(sm) {
    sm.draughts = [{ x: -430, half: 66, top: -470 }, { x: 445, half: 66, top: -470 }];
    sm.climbs = true;
  },
  // Three steps of stone, as deep as the room.
  24(sm) {
    const stone = (y, width, title) => ({ x: 0, y, width, height: 64, title, appType: 'desert_pyramid', deep: 760, solid: true });
    sm.platforms = [
      stone(0, 1000, 'First_Step'), stone(-64, 640, 'Second_Step'), stone(-128, 300, 'Summit'),
      deck(-800, -185, 210, 260, 'Gallery_West', 'desert_pyramid'), deck(800, -185, 210, 260, 'Gallery_East', 'desert_pyramid')
    ];
    sm.movingPlatforms = [];
    sm.climbs = true;
  },
  // The ground, and two floors above it, too far apart to jump. The stairs change sides.
  32(sm) {
    sm.platforms = [
      deck(-190, -250, 1580, 560, 'First_Floor', 'rocket_ext'),
      deck(190, -500, 1580, 560, 'Second_Floor', 'rocket_ext'),
      deck(790, -125, 200, 300, 'Stairs_East', 'rocket_ext', { stairs: true }), // the rule rubs them out: each flag draws one back
      deck(-790, -375, 200, 300, 'Stairs_West', 'rocket_ext', { stairs: true })
    ];
    sm.movingPlatforms = [];
    sm.laserHazards = [];
    sm.exitDoor.y = -500;
    sm.climbs = true;
    sm.skyY = -860;
  },
  // The hall at the end: a gallery left and right of the picture.
  hall(sm) {
    sm.platforms = [deck(-590, -205, 500, 430, 'Gallery_West', 'trophy'), deck(610, -205, 500, 430, 'Gallery_East', 'trophy')];
  }
};
export const SHAPED_STAGES = Object.freeze(Object.keys(LAYOUTS).map(Number).filter(Boolean));

/** The stage loader calls this when a stage's own layout stands. */
export function layoutRoom(sm, stage) {
  sm.gaps = [];
  sm.walls = null;
  sm.draughts = [];
  sm.climbs = false;
  sm.skyY = null;
  if (sm.exitDoor) Object.assign(sm.exitDoor, { x: 950, y: 0, drawn: false });
  sm.playerLevel = 0;
  const plain = sm.bossVisit; // a boss that borrows the stage finds it as its fight was made
  sm.bossVisit = false;
  sm.visitor = plain === true;
  if (sm.isTrophyRoom) LAYOUTS.hall(sm);
  if (!plain && Object.hasOwn(LAYOUTS, stage)) LAYOUTS[stage](sm);
}

/** Not stone, nor a whole floor. */
export const canRubOut = (p) => !p.solid && !(p.width > 900);
/** The nearest floor to a spot over a gap. */
export function besideGap(sm, x) {
  for (const g of sm.gaps || []) if (x > g.minX - 40 && x < g.maxX + 40) return x < g.cx ? g.minX - 60 : g.maxX + 60;
  return x;
}
export const topOf = (p) => p.y - p.height;
const inDepth = (e, p) => !Number.isFinite(e.z) || Math.abs(e.z - (p.z3d || 0)) <= (p.deep || p.depth3d || 260) / 2 - 8;

/** The surface under a spot: the highest stone there, else the ground. */
export function stoneUnder(sm, x, groundY = 0) {
  let top = groundY;
  for (const p of sm.platforms) if (p.solid && Math.abs(x - p.x) < p.width / 2 && topOf(p) < top) top = topOf(p);
  return top;
}

// ---------------------------------------------------------------------------
// Enemies that change floors
// ---------------------------------------------------------------------------

const busy = (z) => z.hurtTimer > 0 || z.stunTimer > 0 || z.windupTimer > 0 || z.hookPullTimer > 0 || z.crawlerDashTimer > 0 || z.leapActive
  || z.lungeTimer > 0 || z.lungeTell || z._lungeTell || (z.actionPhase && z.actionPhase !== 'idle');

/** The floor this enemy should jump to next: closer to the player's, and within its reach. */
function wayUp(z, sm, level, player) {
  let best = null;
  let least = Infinity;
  for (const list of [sm.platforms, sm.movingPlatforms]) {
    for (const p of list) {
      const top = topOf(p);
      const rise = z.y - top;
      if (p.solid || p.off || rise < 30 || rise > (HEAVY[z.type] || REACH) || top < level - 30 || !inDepth(z, p)) continue;
      const x = Math.max(p.x - p.width / 2 + 30, Math.min(p.x + p.width / 2 - 30, z.x));
      const far = Math.abs(x - z.x) + Math.abs(top - level) * 1.6 + Math.abs(x - player.x) * 0.35 + (p.axis ? 120 : 0);
      if (far < least) { least = far; best = p; }
    }
  }
  return best;
}

/** True at the end of the platform it stands on, on the way to the other side of a gap. */
function atEdge(z, sm) {
  for (const list of [sm.platforms, sm.movingPlatforms]) {
    for (const p of list) {
      if (p.off || p.solid || Math.abs(topOf(p) - z.y) > 3 || Math.abs(z.x - p.x) > p.width / 2 + 10) continue;
      return (z.x - p.x) * z.facing > p.width / 2 - 16;
    }
  }
  return false;
}

function hop(z, p) {
  const rise = z.y - topOf(p);
  z.vy = -Math.sqrt(2 * ENEMY_G * (rise + 26));
  z.isGrounded = false;
  z.pose = 'jump_rise';
  z._way.air = 1.6;
  z.squashX = 0.84;
  z.squashY = 1.2;
  particles.createDust(z.x, z.y, 4);
}

/** Moves an enemy between floors. True while it does: its own mind waits. */
export function changeFloor(z, dt, groundY, player, sketchBlocks, sm) {
  if (z.dropTimer > 0) z.dropTimer -= dt;
  const way = z._way;
  if (way?.air > 0) {
    if (z.hurtTimer > 0 || z.stunTimer > 0) { // hit in mid-jump: down again
      z._way = null;
      z._rest = 0.8;
      z.vy = Math.max(z.vy, -120);
      z.dropTimer = 0.35;
      return false;
    }
    way.air -= dt;
    z.animTimer += dt;
    z.pose = z.vy < 0 ? 'jump_rise' : 'jump_fall';
    z.vx = Math.max(-260, Math.min(260, (way.x - z.x) * 4));
    z.applyPhysics(dt, groundY, sketchBlocks);
    if (z.isGrounded || way.air <= 0) { z._way = null; z._rest = 0.25; }
    return true;
  }
  if (!z.isGrounded || busy(z) || !player || player.isDead) { z._way = null; return false; }
  if ((z._rest = (z._rest || 0) - dt) > 0) return false;
  const up = z.y - sm.playerLevel;
  if (Math.abs(up) <= LEVEL) { z._way = null; return false; }
  const dx = player.x - z.x;
  if (up > 0) {
    // A Smudge rather rubs out what somebody stands on (new_foes.js).
    if (z.type === 'smudge' && player.standingPlatform && canRubOut(player.standingPlatform)) return false;
    // Up steps of stone one simply walks.
    if (Math.abs(stoneUnder(sm, player.x, groundY) - sm.playerLevel) < 6 && sm.playerLevel < -LEVEL) return false;
    // Someone with a long arm stays where the shot is good.
    if (z.preferredDist > 90 && Math.abs(dx) < 560) return false;
    const p = way?.to && !way.to.off && z.y - topOf(way.to) > 30 ? way.to : wayUp(z, sm, sm.playerLevel, player);
    if (!p) return false;
    const x = Math.max(p.x - p.width / 2 + 30, Math.min(p.x + p.width / 2 - 30, z.x));
    z._way = way?.to === p ? way : { to: p, x, tell: 0.22 + (Math.abs(z.x * 7) % 30) / 100, air: 0 };
    z._way.x = x;
    z.facing = x > z.x || (x === z.x && dx >= 0) ? 1 : -1;
    z.animTimer += dt * 0.4;
    if (Math.abs(x - z.x) > 10 && !(Math.abs(x - z.x) < 200 && atEdge(z, sm))) {
      z.vx = z.facing * z.speed * (z.gaitScale || 1) * 1.15 * (z.freezeTimer > 0 ? 0.45 : 1);
      z.pose = 'run';
    } else {
      z.vx = 0;
      z.pose = 'crouch';
      if ((z._way.tell -= dt) <= 0) hop(z, p);
    }
    z.applyPhysics(dt, groundY, sketchBlocks);
    return true;
  }
  // The player is below: walk over, crouch, and drop through the floor beside them.
  if (Math.abs(dx) > 96 || z.y >= groundY - 4 || stoneUnder(sm, z.x, groundY) <= z.y + 2) { z._way = null; return false; }
  z._way = way?.down ? way : { down: true, tell: 0.3, air: 0 };
  z.vx = 0;
  z.pose = 'crouch';
  if ((z._way.tell -= dt) <= 0) {
    z.dropTimer = 0.3;
    z.vy = 60;
    z.isGrounded = false;
    z.standingPlatform = null;
    z._way.air = 1.2;
    z._way.x = z.x;
  }
  z.applyPhysics(dt, groundY, sketchBlocks);
  return true;
}

/** Install before installStageRules: a rule may move an enemy first. */
export function installRoomShapes(stageManager, waves = null, ZombieClass = Zombie) {
  if (waves?.getSafeSpawnX && !waves._roomShapes) { // nobody comes in where there is no floor
    waves._roomShapes = true;
    const orig = waves.getSafeSpawnX.bind(waves);
    waves.getSafeSpawnX = (...args) => besideGap(stageManager, orig(...args));
  }
  const proto = ZombieClass?.prototype;
  if (!proto) return;
  proto._shapeStage = stageManager;
  if (Object.hasOwn(proto, '_roomShapes')) return;
  proto._roomShapes = true;
  const origUpdate = proto.update;
  proto.update = function updateInTheRoom(dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets) {
    const sm = this._shapeStage;
    if (sm?.climbs && !this.isBoss && !this.isDead && groundY < 9999) {
      this.platforms = platforms;
      this.sketchBlocks = sketchBlocks;
      if (changeFloor(this, dt, groundY, player, sketchBlocks, sm)) return undefined;
    }
    return origUpdate.call(this, dt, groundY, player, sketchBlocks, camera, platforms, zombies, friendlyTargets);
  };
  const origLand = proto.landOnPlatformCollection;
  proto.landOnPlatformCollection = function landUnlessDropping(platforms, previousY) {
    return this.dropTimer > 0 ? false : origLand.call(this, platforms, previousY);
  };
}

// ---------------------------------------------------------------------------
// What holds everybody
// ---------------------------------------------------------------------------

/** Stone is stone: out at the side one came from, and up the step if one keeps walking. A charge ends at it. */
export function holdOutside(e, sm, gravity) {
  const r = 12;
  for (const p of sm.platforms) {
    if (!p.solid) continue;
    const top = topOf(p);
    const half = p.width / 2 + r;
    if (e.y <= top + 6 || Math.abs(e.x - p.x) >= half) continue;
    const from = Number.isFinite(e._shapeX) && Math.abs(e._shapeX - p.x) >= half - 1 ? e._shapeX : e.x;
    const side = from < p.x ? -1 : 1;
    e.x = p.x + side * half;
    const inward = (e.vx || 0) * side < -10;
    if (e.crawlerDashTimer > 0 || e.lungeTimer > 0 || e.leapActive) { e.vx = 0; continue; }
    if (e.isGrounded && inward && e.y - top <= STEP_UP) {
      e.vy = -Math.sqrt(2 * gravity * (e.y - top + 14));
      e.isGrounded = false;
    }
  }
}

/** Rising air: the player rides it, enemies who are off their feet are helpless in it. */
function ride(e, d, dt, isPlayer) {
  if (Math.abs(e.x - d.x) > d.half || e.isGrounded || (isPlayer && e.diveKick) || (Number.isFinite(e.z) && Math.abs(e.z) > 170)) return false;
  const room = e.y - d.top;
  if (room < -30) return false;
  if (!isPlayer) {
    if ((e._dropped = (e._dropped || 0) - dt) > 0) return false;
    if (room < 60) { // once up there it falls all the way
      e._dropped = 1.8;
      e.vx = Math.sign(e.x - d.x || 1) * 90;
      return false;
    }
  }
  const want = room < 60 ? -40 : -DRAUGHT_SPEED * (isPlayer ? 1 : 0.86) - (isPlayer ? PLAYER_G : ENEMY_G) / 9; // against gravity
  e.vy += (want - e.vy) * Math.min(1, 9 * dt);
  if (isPlayer) {
    e.canDoubleJump = true;
    return true;
  }
  e.stunTimer = Math.max(e.stunTimer || 0, 0.12);
  e._lofted = true;
  return true;
}

/** Once a frame, after everybody has moved. */
export function stepRoom(dt, { player, zombies, stageManager: sm, groundY = 0, camera = null, creative = false, drops = null, friend = null }) {
  if (!sm || !player) return;
  if (player.isGrounded) sm.playerLevel = player.y;
  else if (player.y > sm.playerLevel + LEVEL) sm.playerLevel = player.y; // on the way down
  if (camera) {
    camera.minY = sm.skyY ?? -550;
    camera.lookDown = sm.climbs ? Math.min(150, -sm.playerLevel * 0.7) : 0; // upstairs one wants to see the floors below
  }
  const shaped = sm.climbs || sm.walls || sm.draughts?.length;
  if (!shaped || sm.isTrophyRoom) return;
  const flying = player.isCreativeFlight === true;
  const stone = sm.platforms.some((p) => p.solid);
  if (stone) {
    if (!flying) holdOutside(player, sm, PLAYER_G);
    if (friend) holdOutside(friend, sm, PLAYER_G);
    for (const z of zombies) if (z && !z.isDead && !z.isFlying) holdOutside(z, sm, ENEMY_G);
    for (const a of allies.activeAllies || []) if (a) a.y = Math.min(a.y, stoneUnder(sm, a.x, groundY));
    for (const d of drops || []) if (d && d.y > stoneUnder(sm, d.x, groundY)) d.y = stoneUnder(sm, d.x, groundY);
  }
  if (sm.walls && !creative) {
    const { walls } = sm;
    if (sm.isObjectiveComplete || sm.exitDoor?.isOpen) walls.to = 990; // the way out is never shut, however the fight ended
    const reach = walls.right + Math.sign(walls.to - walls.right) * Math.min(Math.abs(walls.to - walls.right), 150 * dt);
    walls.right = reach;
    walls.left = -reach;
    if (Math.abs(player.x) > reach + 90) { // it starts in the middle, not at a door behind the shelves
      player.x = Math.sign(player.x) * (reach - 40);
      camera?.snapTo?.(player);
    }
    if (reach < 960) for (const e of [player, friend, ...zombies]) if (e && !e.isDead) e.x = Math.max(walls.left + 22, Math.min(walls.right - 22, e.x));
  }
  for (const d of sm.draughts || []) {
    if (!flying) ride(player, d, dt, true);
    if (friend) ride(friend, d, dt, true);
    for (const z of zombies) if (z && !z.isDead && !z.isBoss && !z.isFlying) ride(z, d, dt, false);
  }
  player._shapeX = player.x;
  if (friend) friend._shapeX = friend.x;
  for (const z of zombies) if (z) z._shapeX = z.x;
}
