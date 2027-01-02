// Big fights (several bosses plus a full pack): smooth crowd motion and a
// hit-feedback budget, shared by the 2D and 3D editions.
import assert from 'node:assert/strict';
import test from 'node:test';

// Deterministic AI rolls (glitch hops, crawler scuttle) so the simulations repeat exactly.
let seed = 0x2f6e2b1;
Math.random = () => {
  seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x297a2d39) >>> 0;
  return seed / 4294967296;
};

const { Zombie } = await import('../js/entities/zombies.js?v=12.2');
const { DarkLord } = await import('../js/entities/dark_lord.js?v=12.2');
const { Camera } = await import('../js/engine/camera.js?v=12.2');
const { audio } = await import('../js/engine/audio.js?v=12.2');
const crowd = await import('../3d/js/crowd_motion.js?v=3.4');
const budget = await import('../3d/js/hit_budget.js?v=1.0');
const feel = await import('../3d/js/game_feel.js?v=4.4');
const rigFeel = await import('../3d/js/rig_feel3d.js?v=1.1');

const {
  BOSS_SPREAD_SPEED,
  CROWD_MAX_PUSH,
  FACING_DEADZONE,
  computeCrowdPush,
  installCrowdMotion,
  installFacingDeadzone,
  spreadBosses
} = crowd;

feel.installEnemyFeel(Zombie, DarkLord);
installCrowdMotion(Zombie);
installFacingDeadzone(DarkLord.prototype);

const DT = 1 / 60;
const makePlayer = (x, y = 0, z = 0) => ({
  x, y, z, hp: 100, maxHp: 100, isDead: false, iFrames: 99, facing: 1, vx: 0, vy: 0,
  isGrounded: true, takeDamage() {}
});

function step(zombies, player, frames, onFrame = null) {
  for (let f = 0; f < frames; f++) {
    for (const z of zombies) z.update(DT, 0, player, [], null, [], zombies, []);
    onFrame?.(f);
  }
}

/** Direction changes of each enemy's per-frame displacement (moves under 0.05 px ignored). */
function countReversals(zombies, player, frames) {
  const last = zombies.map((z) => z.x);
  const lastDir = zombies.map(() => 0);
  const reversals = zombies.map(() => 0);
  step(zombies, player, frames, () => {
    zombies.forEach((z, i) => {
      const dx = z.x - last[i];
      last[i] = z.x;
      if (Math.abs(dx) < 0.05) return;
      const dir = Math.sign(dx);
      if (lastDir[i] && dir !== lastDir[i]) reversals[i]++;
      lastDir[i] = dir;
    });
  });
  return reversals;
}

test('Crowd shove fades in with depth instead of switching on at full strength', () => {
  const e = new Zombie(0, 0, 'walker', 1);
  const o = new Zombie(12, 0, 'walker', 1);
  const pushAt = (dz) => {
    o.z = dz;
    return computeCrowdPush(e, [e, o]);
  };
  const full = pushAt(0);
  assert.ok(full < 0, 'the walker on the left is shoved left');
  assert.equal(pushAt(30), full, 'same lane: full shove');
  // The old shove jumped from 0 to full when the other enemy crossed 60 depth units.
  const near = pushAt(59);
  const far = pushAt(61);
  assert.ok(Math.abs(near - far) < Math.abs(full) * 0.1, `no step at 60 depth (${near} vs ${far})`);
  assert.equal(pushAt(90), 0, 'a clearly different lane does not shove');
  o.z = 0;
  o.y = -60;
  assert.equal(computeCrowdPush(e, [e, o]), 0, 'an enemy well above does not shove');
});

test('Crowd shove is capped and bosses neither give nor take it', () => {
  const e = new Zombie(0, 0, 'walker', 1);
  const pack = [e];
  for (let i = 0; i < 6; i++) pack.push(new Zombie(4 + i, 0, 'brute', 1));
  assert.equal(computeCrowdPush(e, pack), -CROWD_MAX_PUSH, 'six overlapping brutes still shove at most the cap');

  const titan = new Zombie(0, 0, 'titan_boss', 1);
  const brute = new Zombie(20, 0, 'brute', 1);
  assert.equal(computeCrowdPush(titan, [titan, brute]), 0, 'mobs do not shove a boss');
  assert.equal(computeCrowdPush(brute, [brute, titan]), 0, 'a boss does not shove mobs');
});

test('A Titan walking into a mob keeps walking instead of popping back every few frames', () => {
  const player = makePlayer(0);
  const titan = new Zombie(420, 0, 'titan_boss', 1);
  titan.attackCooldown = 99;
  titan.bossMoveCooldown = 99;
  const mob = new Zombie(360, 0, 'brute', 1);
  mob.stunTimer = 99; // stands still in the Titan's path
  const pack = [titan, mob];
  let lastX = titan.x;
  let pushedBack = 0;
  step(pack, player, 40, () => {
    if (titan.x - lastX > 0.01) pushedBack++;
    lastX = titan.x;
  });
  assert.equal(pushedBack, 0, 'the Titan never moves away from the player');
  assert.ok(titan.x < 420 - 20, `the Titan made progress (${titan.x.toFixed(1)})`);
});

test('Mobs packed at the edge of their reach settle instead of stepping back and forth', () => {
  const player = makePlayer(0);
  const pack = [
    new Zombie(64, 0, 'walker', 1),
    new Zombie(70, 0, 'walker', 1),
    new Zombie(82, 0, 'shieldbearer', 1),
    new Zombie(-66, 0, 'walker', 1),
    new Zombie(-72, 0, 'brute', 1)
  ];
  for (const z of pack) z.attackCooldown = 99; // in reach they only stand: any wobble is crowd jitter
  const reversals = countReversals(pack, player, 180);
  const total = reversals.reduce((a, b) => a + b, 0);
  assert.ok(total <= 4, `at most a couple of settles in 3 s (got ${reversals.join(', ')})`);
});

test('Walking speed eases in and out instead of snapping between full speed and a stop', () => {
  const player = makePlayer(0);
  const walker = new Zombie(300, 0, 'walker', 1);
  walker.attackCooldown = 99;
  step([walker], player, 1); // a fresh spawn starts at walking speed
  let maxJump = 0;
  let lastVx = walker.vx;
  step([walker], player, 200, () => {
    maxJump = Math.max(maxJump, Math.abs(walker.vx - lastVx));
    lastVx = walker.vx;
  });
  assert.ok(maxJump < walker.speed * 0.4, `per-frame speed change stays small (${maxJump.toFixed(1)} of ${walker.speed})`);
  assert.ok(walker.x < 60, 'the walker still reaches the player');
});

test('A runner that lands past the player closes in at a jog instead of sliding away at leap speed', () => {
  const player = makePlayer(0);
  const runner = new Zombie(-100, 0, 'runner', 1);
  runner.vx = -runner.speed * 1.5; // leap velocity left over after landing
  runner.isGrounded = true;
  runner.leapActive = false;
  runner.attackCooldown = 1.5;
  runner.pose = 'jump_rise';
  step([runner], player, 20);
  assert.ok(runner.x > -100, `the runner moved toward the player (${runner.x.toFixed(1)})`);
  assert.notEqual(runner.pose, 'jump_rise', 'a grounded runner does not keep its leap pose');
});

test('Enemies under a raised player hold still and stop flipping their facing', () => {
  const player = makePlayer(0, -130);
  const walker = new Zombie(3, 0, 'walker', 1);
  const titan = new Zombie(-4, 0, 'titan_boss', 1);
  titan.attackCooldown = 99;
  titan.bossMoveCooldown = 99;
  const pack = [walker, titan];
  for (const z of pack) z.isGrounded = true;
  const flips = [0, 0];
  const facing = pack.map((z) => z.facing);
  const minX = pack.map((z) => z.x);
  const maxX = pack.map((z) => z.x);
  step(pack, player, 90, () => {
    pack.forEach((z, i) => {
      if (z.facing !== facing[i]) flips[i]++;
      facing[i] = z.facing;
      minX[i] = Math.min(minX[i], z.x);
      maxX[i] = Math.max(maxX[i], z.x);
    });
  });
  assert.deepEqual(flips, [0, 0], 'no facing flips under the player');
  assert.ok(Math.abs(walker.x) < FACING_DEADZONE, 'the walker waits under the player');
  const shuffle = pack.map((z, i) => +(maxX[i] - minX[i]).toFixed(2));
  assert.ok(shuffle.every((d) => d < 1), `and both stand still instead of shuffling (${shuffle.join(', ')} px)`);
  assert.equal(walker.pose, 'zombie_idle', 'waiting, not walking in place');

  const lord = new DarkLord(2, 0);
  lord.facing = -1;
  lord.state = 'walk';
  const prev = lord.facing;
  lord.update(DT, 0, makePlayer(4, -130), [], null, [], [lord], []);
  assert.equal(lord.facing, prev, 'the Dark Lord does not flip for a player straight above either');
});

test('The front mob is not shoved into or past the player by the crowd behind it', () => {
  const player = makePlayer(0);
  const front = new Zombie(30, 0, 'walker', 1);
  const behind = [new Zombie(46, 0, 'brute', 1), new Zombie(58, 0, 'brute', 1)];
  const pack = [front, ...behind];
  for (const z of pack) z.attackCooldown = 99;
  let minX = front.x;
  step(pack, player, 180, () => { minX = Math.min(minX, front.x); });
  assert.ok(minX > 12, `the front walker stays in front of the player (min x ${minX.toFixed(1)})`);
});

test('Hits do not stall a boss mid-leap, but still damp an ordinary knockback', () => {
  const titan = new Zombie(0, -100, 'titan_boss', 1);
  titan.actionPhase = 'active';
  titan.hurtTimer = 0.1;
  titan.vx = 900;
  titan.isGrounded = false;
  titan.applyPhysics(DT, 0, []);
  assert.equal(titan.vx, 900, 'leap speed is kept');
  assert.ok(Math.abs(titan.x - 15) < 1e-9, 'and the Titan travels the full step');

  const walker = new Zombie(0, 0, 'walker', 1);
  walker.hurtTimer = 0.1;
  walker.vx = 400;
  walker.applyPhysics(DT, 0, []);
  assert.ok(walker.vx < 400, 'knockback on an ordinary enemy still fades');
});

test('Overlapping bosses ease apart at a capped speed and leave fliers alone', () => {
  const a = new Zombie(0, 0, 'titan_boss', 1);
  const b = new Zombie(10, 0, 'director_kaboom', 1);
  const dragon = { x: 5, y: -200, isBoss: true, isFlying: true, radius: 60 };
  const list = [a, b, dragon];
  const before = b.x - a.x;
  assert.equal(spreadBosses(list, DT), 1, 'one pair eased');
  const moved = (b.x - a.x) - before;
  assert.ok(moved > 0 && moved <= BOSS_SPREAD_SPEED * DT * 2 + 1e-9, `eases, not pops (${moved.toFixed(2)} px)`);
  assert.equal(dragon.x, 5, 'a flying boss is not pushed');
  for (let i = 0; i < 240; i++) spreadBosses(list, DT);
  assert.ok(b.x - a.x >= a.radius + b.radius, 'they end up side by side');
  const settled = b.x - a.x;
  assert.equal(spreadBosses(list, DT), 0, 'no further pushing once apart');
  assert.equal(b.x - a.x, settled);
});

test('Refused attackers do not flash an attack pose or play the whoosh, and retry out of step', () => {
  const player = makePlayer(0);
  const busy = [new Zombie(40, 0, 'walker', 1), new Zombie(-40, 0, 'walker', 1)];
  busy[0].windupTimer = 0.3;
  busy[1].windupTimer = 0.3;
  const brute = new Zombie(70, 0, 'brute', 1);
  const pack = [...busy, brute];
  let whooshes = 0;
  const origWhoosh = audio.playWhoosh;
  audio.playWhoosh = () => { whooshes++; };
  try {
    brute.update(DT, 0, player, [], null, [], pack, []);
  } finally {
    audio.playWhoosh = origWhoosh;
  }
  assert.equal(brute.actionPhase, 'idle', 'the over-the-cap slam never starts');
  assert.ok(!String(brute.pose).startsWith('attack'), `no one-frame attack pose (${brute.pose})`);
  assert.ok(brute.attackCooldown >= feel.WINDUP_OVERFLOW_DELAY, 'it waits before trying again');
  assert.equal(whooshes, 0, 'and no whoosh for a slam that never happens');

  const delays = new Set();
  for (let i = 0; i < 5; i++) delays.add(feel.windupRetryDelay({ _crowdId: i + 1 }).toFixed(2));
  assert.ok(delays.size > 1, 'refused attackers do not all retry on the same frame');
});

test('The Dark Lord no longer glides across the floor after a hit during his energy waves', () => {
  const lord = new DarkLord(0, 0);
  lord.isGrounded = true;
  lord.state = 'energy_waves';
  lord.vx = 260;
  for (let i = 0; i < 30; i++) lord.applyPhysics(DT, 0, []);
  assert.ok(lord.x < 80, `slides at most a short way (${lord.x.toFixed(1)} px, was ~130)`);
});

test('A combat sound plays once per short window however many enemies are hit', () => {
  let now = 1000;
  const played = [];
  const audio = {
    playZombieDeath() { played.push('death'); },
    playPunch() { played.push('punch'); },
    playSpeechChirp() { played.push('chirp'); }
  };
  budget.installSoundBudget(audio, () => now);
  for (let i = 0; i < 9; i++) audio.playZombieDeath();
  audio.playPunch();
  audio.playSpeechChirp();
  audio.playSpeechChirp();
  assert.deepEqual(played, ['death', 'punch', 'chirp', 'chirp'], 'nine deaths in one frame are one sound; speech is untouched');
  now += budget.SAME_SOUND_WINDOW_MS + 1;
  audio.playZombieDeath();
  assert.equal(played.filter((p) => p === 'death').length, 2, 'the next kill a moment later plays again');
});

test('Hit effects have a per-frame budget that keeps crits, big rings and boss banners', () => {
  const calls = { text: 0, crit: 0, ring: 0 };
  const particles = {
    damageTexts: [],
    maxDamageTexts: 4,
    update() {},
    addDamageText(x, y, amount, isCrit) {
      if (this.damageTexts.length >= this.maxDamageTexts) this.damageTexts.shift();
      this.damageTexts.push({ text: String(amount) });
      if (isCrit) calls.crit++;
      else calls.text++;
    },
    addShockwave() { calls.ring++; }
  };
  budget.installEffectBudget(particles);
  const limit = budget.EFFECT_FRAME_BUDGET.addDamageText;
  for (let i = 0; i < 20; i++) particles.addDamageText(0, 0, 5, false);
  assert.equal(calls.text, limit, 'plain numbers stop at the budget');
  for (let i = 0; i < 5; i++) particles.addDamageText(0, 0, 50, true);
  assert.equal(calls.crit, budget.CRIT_TEXT_EXTRA, 'a couple of crits still show');
  for (let i = 0; i < 10; i++) particles.addShockwave(0, 0, 120);
  particles.addShockwave(0, 0, 240);
  assert.equal(calls.ring, budget.EFFECT_FRAME_BUDGET.addShockwave + 1, 'a boss-sized ring is never dropped');
  particles.update(DT);
  particles.addDamageText(0, 0, 5, false);
  assert.equal(calls.text, limit + 1, 'the budget refills every frame');

  particles.damageTexts = [{ isBanner: true, text: 'TITAN ENRAGED!' }, { text: '1' }, { text: '2' }, { text: '3' }];
  particles.update(DT);
  particles.addDamageText(0, 0, 9, false);
  assert.equal(particles.damageTexts[0].text, 'TITAN ENRAGED!', 'a banner survives a full list');
  assert.equal(particles.damageTexts.length, 4);
});

test('Shake from many kills in one frame grows less than linearly; one big shake still lands', () => {
  const camera = {
    trauma: 0,
    addShake(a) { this.trauma = Math.min(1, this.trauma + a); },
    update() {}
  };
  budget.installShakeBudget(camera);
  for (let i = 0; i < 8; i++) camera.addShake(0.15);
  assert.ok(camera.trauma < 0.6, `eight kills do not max the shake (${camera.trauma.toFixed(2)})`);
  assert.ok(camera.trauma >= budget.FRAME_SHAKE_FULL, 'but it still clearly shakes');
  camera.update();
  camera.trauma = 0;
  camera.addShake(0.8);
  assert.equal(camera.trauma, 0.8, 'a boss roar lands in full');
});

test('Hitstop: a jab no longer blocks the finisher, and boss whiffs no longer freeze the fight', () => {
  const cam = feel.allowHeavierHitstop(new Camera({ width: 1280, height: 720, clientWidth: 1280, clientHeight: 720 }));
  cam.addHitstop(0.012);
  assert.equal(cam.hitstopCooldown, 0, 'a stop too short to show does not start the cooldown');
  cam.addHitstop(0.05);
  assert.ok(cam.isHitstopped(), 'the finisher right after the jab freezes');
  cam.update(0.07, null, 0);
  assert.ok(!cam.isHitstopped() && cam.hitstopCooldown > 0);
  cam.addHitstop(0.05);
  assert.ok(!cam.isHitstopped(), 'an equal stop inside the cooldown is still refused');

  const cam2 = feel.allowHeavierHitstop(new Camera({ width: 1280, height: 720, clientWidth: 1280, clientHeight: 720 }));
  cam2.addHitstop(0.025);
  cam2.update(0.04, null, 0);
  cam2.addHitstop(0.05);
  assert.ok(cam2.isHitstopped(), 'a heavier stop lands inside the cooldown left by a lighter one');

  // Enemy phase: a boss slam that misses asks for a stop; one that connects keeps it.
  const cam3 = feel.allowHeavierHitstop(new Camera({ width: 1280, height: 720, clientWidth: 1280, clientHeight: 720 }));
  const player = feel.wrapDamageFeedback({ hp: 100, takeDamage(n) { this.hp -= n; } }, () => cam3);
  const slammer = { isDead: false, isBoss: true, x: 200, update(dt, p) { cam3.addHitstop(0.05); if (this.hits) p.takeDamage(10); } };
  const waves = feel.installWaveBreather({
    zombies: [slammer], spawnQueue: [], isWaveActive: true,
    update(dt, p) { for (const z of this.zombies) z.update(dt, p); }
  });
  waves.update(DT, player, 0, [], cam3);
  assert.ok(!cam3.isHitstopped(), 'a whiffed slam does not freeze the world');
  slammer.hits = true;
  waves.update(DT, player, 0, [], cam3);
  assert.ok(cam3.isHitstopped(), 'a slam that connects freezes');
  assert.ok(cam3.hitstopTimer >= 0.05 - 1e-9, 'with the stop the boss asked for');
});

test('A boss that dies while another fights on gets no camera swing to its body', () => {
  const focus = [];
  const camera = { focusOn(x) { focus.push(x); return true; } };
  const dead = { isBoss: true, isDead: true, x: 300 };
  const alive = { isBoss: true, isDead: false, x: -200 };
  const waves = { zombies: [dead, alive], spawnQueue: [], update(dt, p, g, s, cam) { cam.focusOn(dead.x, 0, 0.8, 1.06); } };
  feel.guardBossDeathFocus(camera, waves);
  feel.installWaveBreather(waves);
  waves.update(DT, makePlayer(0), 0, [], camera);
  assert.deepEqual(focus, [], 'no swing while a boss is still alive');
  alive.isDead = true;
  waves.update(DT, makePlayer(0), 0, [], camera);
  assert.deepEqual(focus, [300], 'the last boss still gets its death focus');
  camera.focusOn(50, 0);
  assert.deepEqual(focus, [300, 50], 'other focus cues are untouched');
});

test('Shake from an enemy blow fades with its distance from the player', () => {
  assert.equal(feel.enemyShakeFactor({ x: 100 }, { x: 0 }), 1);
  assert.equal(feel.enemyShakeFactor({ x: 2000 }, { x: 0 }), feel.ENEMY_SHAKE_MIN);
  const mid = feel.enemyShakeFactor({ x: 610 }, { x: 0 });
  assert.ok(mid > feel.ENEMY_SHAKE_MIN && mid < 1);
  assert.ok(feel.enemyShakeFactor({ x: 0, z: 400 }, { x: 0, z: 0 }) === 1, 'depth counts half');
});

// ---------------------------------------------------------------------------
// 3D model feel (headless: duck-typed rigs and materials)
// ---------------------------------------------------------------------------
const makeMat = (hex, intensity = 1) => ({
  emissive: { v: hex, getHex() { return this.v; }, setHex(h) { this.v = h; } },
  emissiveIntensity: intensity
});
const makeRoot = (meshes) => ({
  scale: { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
  rotation: { y: 0, z: 0 },
  traverse(fn) { fn(this); for (const m of meshes) fn(m); }
});

test('3D enemies turn through a short pivot instead of mirroring in one frame', () => {
  const right = rigFeel.facingYaw(1);
  const left = rigFeel.facingYaw(-1);
  let yaw = rigFeel.easeYaw(undefined, right, DT);
  assert.equal(yaw, right, 'a new model starts facing the right way');
  yaw = rigFeel.easeYaw(yaw, left, DT);
  assert.ok(yaw < right && yaw > left, 'one frame later it is part-way round');
  let frames = 1;
  while (yaw !== left && frames < 120) {
    yaw = rigFeel.easeYaw(yaw, left, DT);
    frames++;
  }
  assert.equal(yaw, left, 'it finishes the turn');
  assert.ok(frames > 6 && frames < 40, `in a fraction of a second (${frames} frames)`);
});

test('3D enemies drifting between lanes walk instead of gliding with planted feet', () => {
  assert.equal(rigFeel.poseForDepthDrift({ pose: 'zombie_idle', _walkVz: 60, vx: 0 }), 'zombie_walk');
  assert.equal(rigFeel.poseForDepthDrift({ pose: 'zombie_idle', _walkVz: 5, vx: 0 }), 'zombie_idle');
  assert.equal(rigFeel.poseForDepthDrift({ pose: 'attack_jab', _walkVz: 60, vx: 0 }), 'attack_jab', 'attacks keep their pose');
});

test('Block-built bosses flash on a hit and return to their own glow', () => {
  const ruby = makeMat(0x991b1b, 0.8);
  const robe = makeMat(0x000000, 1);
  const shared = Object.assign(makeMat(0x123456), { isShared: true });
  const rig = { root: makeRoot([{ material: ruby }, { material: [robe, ruby] }, { material: shared }, { material: { color: 1 } }]) };
  assert.equal(rigFeel.setRigFlash(rig, true), true);
  assert.equal(ruby.emissive.v, rigFeel.HIT_FLASH_TINT);
  assert.equal(robe.emissiveIntensity, rigFeel.HIT_FLASH_INTENSITY);
  assert.equal(shared.emissive.v, 0x123456, 'shared materials are never flashed');
  assert.equal(rigFeel.setRigFlash(rig, true), false, 'no work while it stays lit');
  rigFeel.setRigFlash(rig, false);
  assert.equal(ruby.emissive.v, 0x991b1b);
  assert.equal(ruby.emissiveIntensity, 0.8);
});

test('A hit flash keeps the model readable instead of turning it into a white block', () => {
  const colored = (hex, map = null) => ({ color: { getHex: () => hex }, map });
  assert.equal(rigFeel.hitFlashColor(colored(0xffffff, {})), rigFeel.HIT_FLASH_TINT, 'textured bodies glow warm');
  const orange = rigFeel.hitFlashColor(colored(0xff8a00));
  const [r, g, b] = [orange >> 16, (orange >> 8) & 255, orange & 255];
  assert.ok(r > g && g > b, 'King Orange is still orange mid-hit');
  assert.ok(g > 0x8a && b > 0, 'and visibly brighter');
  assert.ok(rigFeel.HIT_FLASH_INTENSITY <= 0.65, 'the texture must survive the added light');
});

test('Quality tiers drop character shadow casters, never the light', () => {
  const meshes = [{ isMesh: true, castShadow: true }, { isMesh: true, castShadow: false }, { isMesh: true, castShadow: true }];
  const rig = { root: makeRoot(meshes) };
  assert.equal(rigFeel.enemyCastsShadow({ isBoss: false }, 0), true);
  assert.equal(rigFeel.enemyCastsShadow({ isBoss: false }, rigFeel.SHADOW_TIER_MOBS), false);
  assert.equal(rigFeel.enemyCastsShadow({ isBoss: true }, rigFeel.SHADOW_TIER_MOBS), true);
  assert.equal(rigFeel.enemyCastsShadow({ isBoss: true }, rigFeel.SHADOW_TIER_ALL), false);
  rigFeel.setRigShadows(rig, false);
  assert.deepEqual(meshes.map((m) => m.castShadow), [false, false, false]);
  rigFeel.setRigShadows(rig, true);
  assert.deepEqual(meshes.map((m) => m.castShadow), [true, false, true], 'only the original casters come back');
});

test('A killed 3D enemy collapses over a moment instead of vanishing', () => {
  const rig = { root: makeRoot([]) };
  const entry = rigFeel.makeDyingEntry(rig, { facing: 1 });
  assert.equal(rigFeel.stepDyingEntry(entry, rigFeel.DYING_SECONDS / 2), false);
  assert.ok(rig.root.scale.y < 1 && rig.root.scale.y > 0.05, 'half-way down');
  assert.ok(rig.root.rotation.z !== 0, 'and tipping over');
  assert.equal(rigFeel.stepDyingEntry(entry, rigFeel.DYING_SECONDS), true, 'then it is removed');
  const boss = rigFeel.makeDyingEntry({ root: makeRoot([]) }, { isBoss: true });
  assert.equal(boss.duration, rigFeel.BOSS_DYING_SECONDS);
});

test('3D damage numbers take the lane of the enemy they were spawned on, killing blow included', () => {
  const player = { x: 0, y: 0, z: 0 };
  const zombies = [{ x: 400, y: 0, z: -180 }, { x: 900, y: 0, z: 120, isDead: true }];
  assert.equal(rigFeel.guessHitTextZ(player, zombies, 405, -60), -180);
  assert.equal(rigFeel.guessHitTextZ(player, zombies, 895, -70), 120, 'a dead enemy still owns its last number');
  assert.equal(rigFeel.guessHitTextZ(player, zombies, 5, -40), 0);

  const particles = {
    damageTexts: [],
    comicPopups: [],
    addDamageText(x, y) { this.damageTexts.push({ x, y }); },
    addComicPopup(x, y) { this.comicPopups.push({ x, y }); }
  };
  rigFeel.installHitTextDepth(particles, () => player, () => zombies);
  particles.addDamageText(402, -50, 12);
  particles.addComicPopup(898, -80, 'POW!');
  assert.equal(particles.damageTexts[0].z, -180);
  assert.equal(particles.comicPopups[0].z, 120);
});

test('3D never builds the 2D-only particles it cannot show', () => {
  let built = 0;
  const particles = { createHitSparks() { built++; }, addDamageText() { built++; } };
  rigFeel.silence2DOnlyParticles(particles);
  particles.createHitSparks(0, 0, 14);
  assert.equal(built, 0, 'sparks are skipped');
  particles.addDamageText(0, 0, 5);
  assert.equal(built, 1, 'damage numbers (drawn in 3D) still work');
});

test('2D stick figures no longer re-roll their line boil every frame they move', async () => {
  const { StickFigureRenderer } = await import('../js/entities/stickman.js?v=12.2');
  const recordPath = (x) => {
    const calls = [];
    const ctx = new Proxy({}, {
      get(target, key) {
        if (key in target) return target[key];
        if (['moveTo', 'lineTo', 'quadraticCurveTo', 'arc', 'ellipse'].includes(key)) {
          return (...args) => calls.push(`${key}(${args.map((a) => (typeof a === 'number' ? a.toFixed(3) : a)).join(',')})`);
        }
        if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => ({ addColorStop() {} });
        if (key === 'measureText') return () => ({ width: 10 });
        return () => {};
      },
      set(target, key, value) { target[key] = value; return true; }
    });
    const renderer = new StickFigureRenderer('#2e7d32', 5, 1, false);
    renderer.isZombie = true;
    renderer.draw(ctx, { x, y: 0, facing: 1, pose: 'zombie_walk', animTimer: 1.234, isGrounded: true, isHurt: false });
    return calls.join(' ');
  };
  const a = recordPath(200);
  assert.ok(a.length > 0, 'the figure draws');
  // A walker moves ~2 px a frame and a crowd shove less: the pose must not shimmer.
  assert.equal(recordPath(200.4), a, 'a sub-pixel move keeps the same boil');
  assert.equal(recordPath(202), a, 'so does a normal walking step');
});

test('Office walkers keep their tie and short step in both editions without changing attack poses', async (t) => {
  const { Game3D } = await import('../3d/js/game3d.js?v=16.8');
  const roll = t.mock.method(Math, 'random', () => 0.1);
  const office = new Zombie(100, 0, 'walker');
  const runner = new Zombie(100, 0, 'runner');
  roll.mock.mockImplementation(() => 0.8);
  const plain = new Zombie(100, 0, 'walker');
  roll.mock.restore();

  const dress = (enemy) => Game3D.prototype.createEnemyRig3D(enemy);
  const rig = dress(office);
  const other = dress(plain);
  assert.ok(rig.officeTie && office.renderer.officeTie);
  assert.ok(!runner.renderer.officeTie && !dress(runner).officeTie);
  assert.ok(!plain.renderer.officeTie && !other.officeTie);
  const tie = rig.officeTie;
  const at = (animTimer) => {
    rig.update({ pose: 'zombie_walk', animTimer });
    assert.equal(rig.officeTie, tie, 'reuse the same mesh');
    return tie.rotation.x;
  };
  assert.notEqual(at(0.2), at(0.7), 'the loose end swings with the stride');

  const bones = (z, pose) => z.renderer.computePoseBones(pose, 0.2, true, false);
  const angles = (r, pose) => r.computeNaturalPoseAngles(pose, 0.2, true, false);
  assert.ok(Math.abs(bones(office, 'zombie_walk').footR.x) < Math.abs(bones(plain, 'zombie_walk').footR.x));
  assert.ok(Math.abs(angles(rig, 'zombie_walk').thighR) < Math.abs(angles(other, 'zombie_walk').thighR));
  assert.deepEqual(bones(office, 'attack_jab'), bones(plain, 'attack_jab'));
  assert.deepEqual(angles(rig, 'attack_jab'), angles(other, 'attack_jab'));
});
