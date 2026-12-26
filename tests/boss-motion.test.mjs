import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

// Ensure minimal headless DOM globals exist before importing 3D modules
if (typeof globalThis.document === 'undefined') {
  const stubCtx = () => ({
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    font: '10px monospace',
    textAlign: 'center',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    fillRect() {},
    strokeRect() {},
    clearRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    fill() {},
    stroke() {},
    fillText() {},
    strokeText() {},
    translate() {},
    scale() {},
    rotate() {},
    save() {},
    restore() {},
    createImageData: (w, h) => ({ data: new Uint8ClampedArray((w || 64) * (h || 64) * 4) }),
    putImageData() {},
    drawImage() {}
  });
  globalThis.document = {
    createElement: (tag) => ({
      tagName: String(tag).toUpperCase(),
      width: 256,
      height: 256,
      style: {},
      getContext: stubCtx
    }),
    getElementById: (id) => ({
      id,
      clientWidth: 1280,
      clientHeight: 720,
      width: 1280,
      height: 720,
      style: {},
      getContext: stubCtx
    })
  };
}
if (typeof globalThis.window === 'undefined') {
  globalThis.window = {
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener() {},
    removeEventListener() {}
  };
}

const THREE = await import('../3d/lib/three.module.min.js');
const {
  BOSS_WEIGHT_TURN_RATES,
  DARK_LORD_BLADE_WINDUP,
  ENDERMAN_GLITCH_CLEARANCE,
  ENDERMAN_STARE_DWELL,
  ENDERMAN_STARE_RANGE,
  clampGlitchStepTarget,
  dampVelocity,
  dampVx,
  installBossMotion,
  isPlayerLookingAt,
  pickBossAttack,
  stepBossFlinch,
  stridePulse,
  triggerBossFlinch
} = await import('../3d/js/boss_motion.js?v=2.2');
const { installGameFeel, BOSS_HIT_DEPTH } = await import('../3d/js/game_feel.js?v=2.8');
const { MutatedEndermanBoss, WardenBoss, CreakingBoss, EnderDragonBoss, MercenaryBoss } = await import('../3d/js/campaign3d.js?v=13.0');
const { HerobrineBoss, VictimBoss, HEROBRINE_BOLT_CAST, HEROBRINE_BOLT_RELEASE } = await import('../3d/js/secret_bosses.js?v=12.6');
const { speech3d } = await import('../3d/js/speech3d.js?v=11.8');
const { MutatedEndermanRig3D, WardenBossRig3D, CreakingBossRig3D, EnderDragonRig3D, CreeperLordRig3D, GiantCatRig3D } = await import('../3d/js/models3d.js?v=12.1');
const { facingYaw } = await import('../3d/js/rig_feel3d.js?v=1.1');
const { to3DX } = await import('../3d/js/arena3d.js?v=13.0');
const { Game3D } = await import('../3d/js/game3d.js?v=15.1');
const { install2DBossAndWeaponRenderers } = await import('../2d/bosses2d.js?v=12.5');
const { Zombie } = await import('../js/entities/zombies.js?v=10.7');
const { DarkLord } = await import('../js/entities/dark_lord.js?v=10.7');
const { KingOrange } = await import('../js/entities/king_orange.js?v=10.7');
const { H4C3R } = await import('../js/entities/h4c3r.js?v=10.7');
const { LuckyOrb } = await import('../js/entities/lucky_orb.js?v=10.7');
const { projectiles } = await import('../js/entities/projectiles.js?v=10.7');
const { waves } = await import('../js/systems/waves.js?v=10.7');

function withSeededRandom(seed, fn) {
  let state = seed >>> 0;
  const origRandom = Math.random;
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
  }
}

function createRecordingCtx() {
  const stateStack = [];
  let tx = 0;
  const rec = {
    saveCount: 0,
    restoreCount: 0,
    ellipseCalls: 0,
    nonZeroShadowBlur: 0,
    filterSets: 0,
    worldRects: []
  };
  const props = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    globalAlpha: 1,
    shadowColor: 'transparent',
    shadowBlur: 0,
    filter: 'none'
  };
  const ctx = new Proxy(props, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === 'save') {
        return () => {
          rec.saveCount++;
          stateStack.push({ tx, globalAlpha: target.globalAlpha, shadowBlur: target.shadowBlur });
        };
      }
      if (key === 'restore') {
        return () => {
          rec.restoreCount++;
          const prev = stateStack.pop();
          if (prev) {
            tx = prev.tx;
            target.globalAlpha = prev.globalAlpha;
            target.shadowBlur = prev.shadowBlur;
          }
        };
      }
      if (key === 'translate') {
        return (dx) => {
          if (stateStack.length <= 1) tx += dx;
        };
      }
      if (key === 'ellipse') {
        return () => {
          rec.ellipseCalls++;
        };
      }
      if (key === 'fillRect' || key === 'strokeRect') {
        return (x, y, w, h) => {
          if (stateStack.length <= 2 && tx === 0) {
            rec.worldRects.push({ op: key, x, y, w, h, alpha: target.globalAlpha });
          }
        };
      }
      if (key === 'createLinearGradient' || key === 'createRadialGradient') {
        return () => ({ addColorStop() {} });
      }
      if (key === 'measureText') return () => ({ width: 20 });
      return () => {};
    },
    set(target, key, value) {
      if (key === 'shadowBlur' && Number(value) > 0) rec.nonZeroShadowBlur++;
      if (key === 'filter' && value !== 'none') rec.filterSets++;
      target[key] = value;
      return true;
    }
  });
  return { ctx, rec };
}

function verifyDisposeHierarchyLocal(root, keepShared = true) {
  if (!root) return;
  root.traverse((child) => {
    if (child.geometry && (!keepShared || !child.geometry.isShared)) {
      child.geometry.dispose?.();
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!keepShared || !m.isShared) {
          if (m.map && (!keepShared || !m.map.isShared)) m.map.dispose?.();
          m.dispose?.();
        }
      }
    }
  });
}

// ============================================================================
// Milestone M0 Tests — Shared Motion Core
// ============================================================================

test('dampVx matches closed-form analytical exponential decay across 30/60/120 Hz', () => {
  assert.equal(dampVelocity, dampVx);
  const dts = [1 / 30, 1 / 60, 1 / 120];
  const rates = [3.5, 6.5, 11.0];
  const pairs = [
    [0, 240],
    [300, 0],
    [-180, 140],
    [125, -210]
  ];

  for (const dt of dts) {
    for (const rate of rates) {
      for (const [current, target] of pairs) {
        const expected = current + (target - current) * (1 - Math.exp(-rate * dt));
        const actual = dampVx(current, target, rate, dt);
        const denom = Math.max(1, Math.abs(expected));
        const relErr = Math.abs(actual - expected) / denom;
        assert.ok(relErr < 1e-6, `relErr=${relErr} for dt=${dt}, rate=${rate}, ${current}->${target}`);
      }
    }
  }

  const start = -120;
  const target = 260;
  const rate = 6.5;
  const analytical1s = start + (target - start) * (1 - Math.exp(-rate * 1.0));
  for (const [hz, dt] of [[30, 1 / 30], [60, 1 / 60], [120, 1 / 120]]) {
    let v = start;
    for (let i = 0; i < hz; i++) v = dampVx(v, target, rate, dt);
    assert.ok(Math.abs(v - analytical1s) < 1e-9, `1s convergence mismatch at ${hz} Hz: ${v} vs ${analytical1s}`);
  }

  assert.equal(dampVx(42, 100, 8, 0), 42);
  assert.equal(dampVx(42, 100, 8, -0.1), 42);

  for (let i = 0; i <= 32; i++) {
    const p = stridePulse(i * 0.25, 0.55, 1.15, 1.5);
    assert.ok(p >= 0.55 - 1e-12 && p <= 1.15 + 1e-12, `stridePulse out of bounds: ${p}`);
  }
});

test('pickBossAttack caps consecutive repeats at <= 2 over 1,000 seeded skewed calls and falls back cleanly', () => {
  const keys = ['primary', 'secondary', 'tertiary'];
  const skewedWeights = [0.98, 0.01, 0.01];
  const boss = {};

  withSeededRandom(0x2f6e2b1, () => {
    let prev = null;
    let run = 0;
    let maxRun = 0;
    const counts = { primary: 0, secondary: 0, tertiary: 0 };

    for (let i = 0; i < 1000; i++) {
      const picked = pickBossAttack(boss, skewedWeights, keys);
      assert.ok(keys.includes(picked), `unexpected attack key: ${picked}`);
      counts[picked]++;
      run = picked === prev ? run + 1 : 1;
      prev = picked;
      if (run > maxRun) maxRun = run;
    }

    assert.ok(maxRun <= 2, `maxRunLength must be <= 2, got ${maxRun}`);
    assert.ok(counts.secondary + counts.tertiary > 0, 'anti-repeat forced non-primary picks');
  });

  const soloBoss = {};
  const soloWeights = [1, 0, 0];
  withSeededRandom(0xabcdef01, () => {
    for (let i = 0; i < 6; i++) {
      assert.equal(pickBossAttack(soloBoss, soloWeights, keys), 'primary');
    }
  });

  const zeroBoss = {};
  assert.equal(pickBossAttack(zeroBoss, [0, 0, 0], keys), 'primary');
  assert.equal(pickBossAttack(zeroBoss, [0, 0, 0], keys), 'primary');
  assert.equal(pickBossAttack(zeroBoss, [0, 0, 0], keys), 'secondary');
});

test('clampGlitchStepTarget guarantees >= 130 px clearance and [-896, 896] bounds near walls', () => {
  assert.equal(ENDERMAN_GLITCH_CLEARANCE, 130);

  const midLeft = clampGlitchStepTarget(-200, 0, -40);
  assert.ok(Math.abs(midLeft - 0) >= 130 && midLeft >= -896 && midLeft <= 896);
  const midRight = clampGlitchStepTarget(200, 0, 40);
  assert.ok(Math.abs(midRight - 0) >= 130 && midRight >= -896 && midRight <= 896);
  const exactOverlap = clampGlitchStepTarget(100, 100, 100);
  assert.ok(Math.abs(exactOverlap - 100) >= 130 && exactOverlap >= -896 && exactOverlap <= 896);

  for (const desired of [-896, -860, -850, -800, -750]) {
    const res = clampGlitchStepTarget(-700, -850, desired);
    assert.ok(res >= -896 && res <= 896, `out of arena bounds: ${res}`);
    assert.ok(Math.abs(res - (-850)) >= 130, `clearance violated near left wall: ${res}`);
  }

  for (const desired of [896, 860, 850, 800, 750]) {
    const res = clampGlitchStepTarget(700, 850, desired);
    assert.ok(res >= -896 && res <= 896, `out of arena bounds: ${res}`);
    assert.ok(Math.abs(res - 850) >= 130, `clearance violated near right wall: ${res}`);
  }

  assert.equal(clampGlitchStepTarget(0, 0, -1500), -896);
  assert.equal(clampGlitchStepTarget(0, 0, 1500), 896);
});

test('triggerBossFlinch / stepBossFlinch gate heavy hits, prevent stunlock, protect active/statue states, and decay', () => {
  const boss = { state: 'idle', actionPhase: 'idle', isDead: false, stunTimer: 0 };

  assert.equal(triggerBossFlinch(boss, 1, 200, 25, false), false);
  assert.equal(boss.flinchTimer, undefined);

  assert.equal(triggerBossFlinch(boss, -1, 500, 30, false, { maxVx: 150 }), true);
  assert.ok(boss.flinchTimer > 0);
  assert.ok(boss._flinchCooldown > 0);
  assert.ok(boss.flinchVx < 0 && Math.abs(boss.flinchVx) <= 150);

  assert.equal(triggerBossFlinch(boss, 1, 600, 90, true), false);

  const initialVx = Math.abs(boss.flinchVx);
  let frameVx = 0;
  for (let i = 0; i < 8; i++) {
    frameVx = stepBossFlinch(boss, 1 / 60, 9);
  }
  assert.ok(Math.abs(frameVx) > 0 && Math.abs(frameVx) < initialVx, `expected smooth recoil decay, got ${frameVx}`);

  for (let i = 0; i < 90; i++) stepBossFlinch(boss, 1 / 60, 9);
  assert.equal(boss._flinchCooldown, 0);
  assert.equal(stepBossFlinch(boss, 1 / 60, 9), 0);

  assert.equal(triggerBossFlinch(boss, 1, 0, 60, false), true);
  assert.ok(boss.flinchVx > 0);

  const protectedStates = [
    { state: 'blink_swipe', actionPhase: 'active' },
    { state: 'phase_shift', actionPhase: 'idle' },
    { state: 'swoop_active', actionPhase: 'active' },
    { state: 'charge_active', actionPhase: 'active' },
    { state: 'leap', actionPhase: 'active' },
    { state: 'dash', actionPhase: 'active' },
    { state: 'packet_dash', actionPhase: 'active' },
    { state: 'idle', actionPhase: 'windup' },
    { state: 'idle', actionPhase: 'idle', actionKind: 'creaking_statue' },
    { state: 'walk', stunTimer: 0.5 },
    { state: 'idle', isDead: true }
  ];
  for (const patch of protectedStates) {
    const protectedBoss = { isDead: false, stunTimer: 0, ...patch };
    assert.equal(
      triggerBossFlinch(protectedBoss, 1, 900, 120, true),
      false,
      `expected protected state to reject flinch: ${JSON.stringify(patch)}`
    );
  }
});

test('isPlayerLookingAt handles facing, deadzone, dead player, and missing entities', () => {
  const boss = { x: 200 };
  assert.equal(isPlayerLookingAt(boss, { x: 100, facing: 1, isDead: false }), true);
  assert.equal(isPlayerLookingAt(boss, { x: 100, facing: -1, isDead: false }), false);
  assert.equal(isPlayerLookingAt(boss, { x: 300, facing: -1, isDead: false }), true);
  assert.equal(isPlayerLookingAt(boss, { x: 300, facing: 1, isDead: false }), false);

  assert.equal(isPlayerLookingAt(boss, { x: 196, facing: -1, isDead: false }), true);
  assert.equal(isPlayerLookingAt(boss, { x: 204, facing: 1, isDead: false }), true);

  assert.equal(isPlayerLookingAt(boss, { x: 100, facing: 1, isDead: true }), false);
  assert.equal(isPlayerLookingAt(null, { x: 100, facing: 1, isDead: false }), false);
  assert.equal(isPlayerLookingAt(boss, null), false);
});

test('installGameFeel and installBossMotion are idempotent and leave LuckyOrb untouched', () => {
  installGameFeel();
  const zombieUpdateAfterFirst = Zombie.prototype.update;
  const dlUpdateAfterFirst = DarkLord.prototype.update;
  const koUpdateAfterFirst = KingOrange.prototype.update;
  const h4UpdateAfterFirst = H4C3R.prototype.update;
  const luckyUpdateBefore = LuckyOrb.prototype.update;
  const luckyDrawBefore = LuckyOrb.prototype.draw;

  installGameFeel();
  installBossMotion({
    ZombieClass: Zombie,
    DarkLordClass: DarkLord,
    KingOrangeClass: KingOrange,
    H4C3RClass: H4C3R
  });
  installBossMotion();

  assert.equal(Object.hasOwn(Zombie.prototype, '_bossMotionInstalled'), true);
  assert.equal(Object.hasOwn(DarkLord.prototype, '_bossMotionInstalled'), true);
  assert.equal(Object.hasOwn(KingOrange.prototype, '_bossMotionInstalled'), true);
  assert.equal(Object.hasOwn(H4C3R.prototype, '_bossMotionInstalled'), true);

  assert.equal(Zombie.prototype.update, zombieUpdateAfterFirst);
  assert.equal(DarkLord.prototype.update, dlUpdateAfterFirst);
  assert.equal(KingOrange.prototype.update, koUpdateAfterFirst);
  assert.equal(H4C3R.prototype.update, h4UpdateAfterFirst);

  assert.equal(Object.hasOwn(LuckyOrb.prototype, '_bossMotionInstalled'), false);
  assert.equal(LuckyOrb.prototype._bossMotionInstalled, undefined);
  assert.equal(LuckyOrb.prototype.update, luckyUpdateBefore);
  assert.equal(LuckyOrb.prototype.draw, luckyDrawBefore);

  assert.ok(BOSS_WEIGHT_TURN_RATES.warden_boss > 0);
  assert.ok(BOSS_WEIGHT_TURN_RATES.default > 0);
});

// ============================================================================
// Milestone M1 Tests — MutatedEndermanBoss (Logic + 2D + 3D)
// ============================================================================

test('M1 [MutatedEnderman]: stalk velocity eases smoothly at 60 Hz, pulses stride, and respects deadzone & overhead hold', () => {
  const boss = new MutatedEndermanBoss(750, 0);
  boss.actionCooldown = 99;
  boss._glitchStepCooldown = 99;
  const player = { x: 0, y: 0, z: 0, isDead: false, facing: 1, takeDamage() {} };

  const DT = 1 / 60;
  let prevVx = boss.vx;
  let maxDeltaVx = 0;
  const speeds = [];

  for (let i = 0; i < 90; i++) {
    boss.update(DT, 0, player, [], null);
    const dv = Math.abs(boss.vx - prevVx);
    if (dv > maxDeltaVx) maxDeltaVx = dv;
    prevVx = boss.vx;
    if (i >= 30) speeds.push(Math.abs(boss.vx));
  }

  assert.ok(maxDeltaVx < 45, `stalk velocity must ease smoothly (max |Δv| = ${maxDeltaVx.toFixed(2)} px/s)`);
  const minSpd = Math.min(...speeds);
  const maxSpd = Math.max(...speeds);
  assert.ok(minSpd > 0 && maxSpd / minSpd > 1.25, `stridePulse must modulate speed (${minSpd.toFixed(1)}..${maxSpd.toFixed(1)})`);

  // FACING_DEADZONE (8 px): does not flip inside 8 px
  boss.x = 100;
  boss.facing = 1;
  player.x = 95;
  player.y = 0;
  boss.update(DT, 0, player, [], null);
  assert.equal(boss.facing, 1, 'must hold facing inside 8 px FACING_DEADZONE');

  player.x = 80;
  boss.update(DT, 0, player, [], null);
  assert.equal(boss.facing, -1, 'must face player outside FACING_DEADZONE');

  // Preserved overhead hold
  boss.state = 'idle';
  boss.facing = 1;
  boss.x = 100;
  boss.vx = 0;
  player.x = 92;
  player.y = -120;
  boss.update(DT, 0, player, [], null);
  assert.equal(boss.facing, 1, 'overhead hold must not flip facing');
  assert.ok(Math.abs(boss.vx) < 1, 'overhead hold must stand still');
});

test('M1 [MutatedEnderman]: glitch-step at far range sets afterimage, faces player, keeps >= 130 px clearance, and deals 0 contact damage', () => {
  const boss = new MutatedEndermanBoss(640, 0);
  boss.actionCooldown = 99;
  boss._glitchStepCooldown = 0;
  let dmgCalls = 0;
  const player = {
    x: 0,
    y: 0,
    z: 0,
    isDead: false,
    facing: 1,
    iFrames: 0,
    radius: 20,
    takeDamage() {
      dmgCalls++;
    }
  };

  boss.update(1 / 60, 0, player, [], null);
  assert.ok(boss.afterimageAlpha > 0, 'glitch-step must emit afterimage');
  assert.ok(Math.abs(boss.afterimageX - 640) < 1e-6, 'afterimageX records departure coordinate');
  assert.ok(boss.x < 640, 'glitch-step closes distance toward player');
  assert.equal(boss.facing, player.x >= boss.x ? 1 : -1, 'must face player on arrival');
  assert.ok(Math.abs(boss.x - player.x) >= 130, `arrival clearance must be >= 130 px (got ${Math.abs(boss.x - player.x)})`);
  assert.ok(boss.x >= -896 && boss.x <= 896, `arrival must stay in bounds (got ${boss.x})`);
  assert.equal(dmgCalls, 0, 'glitch-step arrival must deal zero contact damage');

  // Wall-adjacent player (-850) must still keep >= 130 px clearance inside [-896, 896]
  const wallBoss = new MutatedEndermanBoss(-100, 0);
  wallBoss.actionCooldown = 99;
  wallBoss._glitchStepCooldown = 0;
  const wallPlayer = { x: -850, y: 0, z: 0, isDead: false, facing: 1, iFrames: 0, takeDamage() { dmgCalls++; } };
  wallBoss.update(1 / 60, 0, wallPlayer, [], null);
  assert.ok(Math.abs(wallBoss.x - wallPlayer.x) >= 130, `wall arrival clearance < 130: ${wallBoss.x}`);
  assert.ok(wallBoss.x >= -896 && wallBoss.x <= 896, `wall arrival out of bounds: ${wallBoss.x}`);
  assert.equal(wallBoss.facing, wallPlayer.x >= wallBoss.x ? 1 : -1);
  assert.equal(dmgCalls, 0);
});

test('M1 [MutatedEnderman]: stare provocation requires >= 0.35 s dwell, charges stare without shortening wind-ups or emitting speech, and respects cooldown', () => {
  let speechCalls = 0;
  const origSpawnBubble = speech3d.spawnBubble;
  const origSpawnSpeech = speech3d.spawnSpeechBubble;
  const origTriggerBanter = speech3d.triggerBanter;
  const origShoutBoss = speech3d.shoutBoss;
  speech3d.spawnBubble = () => { speechCalls++; };
  speech3d.spawnSpeechBubble = () => { speechCalls++; };
  speech3d.triggerBanter = () => { speechCalls++; };
  speech3d.shoutBoss = () => { speechCalls++; };

  try {
    // 1. Short glance (< 0.35 s) must NOT spike stareCharge
    const glanceBoss = new MutatedEndermanBoss(250, 0);
    glanceBoss.actionCooldown = 3.0;
    glanceBoss._glitchStepCooldown = 99;
    const lookPlayer = { x: 0, y: 0, z: 0, isDead: false, facing: 1, takeDamage() {} };
    glanceBoss.update(1 / 60, 0, lookPlayer, [], null);
    assert.equal(glanceBoss.stareCharge, 0, 'single-frame glance must not trigger stareCharge');
    assert.ok(glanceBoss.stareDwell < ENDERMAN_STARE_DWELL);

    // 2. Sustained gaze (>= 0.35 s) within 340 px vs looking away
    const stareBoss = new MutatedEndermanBoss(250, 0);
    const awayBoss = new MutatedEndermanBoss(250, 0);
    stareBoss.actionCooldown = 3.0;
    awayBoss.actionCooldown = 3.0;
    stareBoss._glitchStepCooldown = 99;
    awayBoss._glitchStepCooldown = 99;
    const awayPlayer = { x: 0, y: 0, z: 0, isDead: false, facing: -1, takeDamage() {} };
    assert.ok(Math.abs(stareBoss.x - lookPlayer.x) <= ENDERMAN_STARE_RANGE);

    for (let i = 0; i < 35; i++) {
      stareBoss.update(0.02, 0, lookPlayer, [], null);
      awayBoss.update(0.02, 0, awayPlayer, [], null);
    }

    assert.ok(stareBoss.stareCharge > 0.3, `sustained gaze must build stareCharge (got ${stareBoss.stareCharge})`);
    assert.ok(stareBoss.glitchIntensity > 0.5, 'sustained gaze spikes glitchIntensity');
    assert.ok(stareBoss.jawOpen > 0.5, 'sustained gaze opens jaw');
    assert.ok(
      stareBoss.actionCooldown < awayBoss.actionCooldown - 0.1,
      `stare must accelerate idle actionCooldown (${stareBoss.actionCooldown.toFixed(3)} vs ${awayBoss.actionCooldown.toFixed(3)})`
    );
    assert.equal(speechCalls, 0, 'stare provocation must emit zero speech calls');

    // 3. Cooldown anti-stunlock: once stareCooldown is set, sustained gaze does not re-trigger immediately
    stareBoss.stareCooldown = 3.5;
    stareBoss.stareCharge = 0;
    stareBoss.actionCooldown = 3.0;
    for (let i = 0; i < 30; i++) {
      stareBoss.update(0.02, 0, lookPlayer, [], null);
    }
    assert.equal(stareBoss.stareCharge, 0, 'active stareCooldown must prevent immediate re-trigger');

    // 4. Wind-up durations are NEVER shortened even while player stares
    stareBoss.startVoidBlink(lookPlayer, null);
    assert.equal(stareBoss.stateDuration, 0.58);
    stareBoss.update(0.05, 0, lookPlayer, [], null);
    assert.ok(Math.abs(stareBoss.stateTimer - 0.53) < 1e-6, 'blink_windup timer must tick at 1x speed');

    stareBoss.startChunkSlam(lookPlayer, null);
    assert.equal(stareBoss.stateDuration, 0.64);
    stareBoss.update(0.05, 0, lookPlayer, [], null);
    assert.ok(Math.abs(stareBoss.stateTimer - 0.59) < 1e-6, 'chunk_windup timer must tick at 1x speed');

    stareBoss.startRiftScream(lookPlayer, null);
    assert.equal(stareBoss.stateDuration, 0.66);
    stareBoss.update(0.05, 0, lookPlayer, [], null);
    assert.ok(Math.abs(stareBoss.stateTimer - 0.61) < 1e-6, 'scream_windup timer must tick at 1x speed');
  } finally {
    speech3d.spawnBubble = origSpawnBubble;
    speech3d.spawnSpeechBubble = origSpawnSpeech;
    speech3d.triggerBanter = origTriggerBanter;
    speech3d.shoutBoss = origShoutBoss;
  }
});

test('M1 [MutatedEnderman]: range-aware anti-repeat attack choice and P1/P2 damage & wind-up fairness parity', () => {
  const sampleAtDistance = (dx) => {
    const boss = new MutatedEndermanBoss(dx, 0);
    const player = { x: 0, y: 0, z: 0, isDead: false, facing: 1, takeDamage() {} };
    const counts = { blink_windup: 0, chunk_windup: 0, scream_windup: 0 };
    let prev = null;
    let run = 0;
    let maxRun = 0;

    for (let i = 0; i < 60; i++) {
      boss.state = 'idle';
      boss.x = dx;
      boss.actionCooldown = 0;
      boss._glitchStepCooldown = 99;
      boss.updateAI(0.016, player, null);
      const st = boss.state;
      assert.ok(st in counts, `unexpected state selected: ${st}`);
      counts[st]++;
      run = st === prev ? run + 1 : 1;
      prev = st;
      if (run > maxRun) maxRun = run;
    }
    return { counts, maxRun };
  };

  withSeededRandom(0x5150c0de, () => {
    const close = sampleAtDistance(100);
    const far = sampleAtDistance(520);

    assert.ok(close.maxRun <= 2, `close range maxRun must be <= 2, got ${close.maxRun}`);
    assert.ok(far.maxRun <= 2, `far range maxRun must be <= 2, got ${far.maxRun}`);
    assert.ok(
      close.counts.scream_windup > close.counts.blink_windup,
      `close range should favor scream over blink (${JSON.stringify(close.counts)})`
    );
    assert.ok(
      far.counts.blink_windup > far.counts.scream_windup,
      `far range should favor blink over scream (${JSON.stringify(far.counts)})`
    );
    assert.ok(
      far.counts.blink_windup > close.counts.blink_windup,
      `blink frequency must increase with range (${far.counts.blink_windup} vs ${close.counts.blink_windup})`
    );
  });

  // Fairness parity: damage unchanged & wind-up >= baseline (and <= 0.62 for blink P1)
  const checkFairness = (phase, expected) => {
    const b = new MutatedEndermanBoss(120, 0);
    b.phase = phase;
    let lastDmg = 0;
    const p = {
      x: 120,
      y: 0,
      z: 0,
      isDead: false,
      facing: 1,
      iFrames: 0,
      radius: 20,
      isRolling: false,
      isAwakened: false,
      takeDamage(amt) { lastDmg = amt; }
    };

    b.startVoidBlink(p, null);
    assert.ok(b.stateDuration >= expected.blinkWindup, `P${phase} blink windup >= ${expected.blinkWindup}`);
    if (phase === 1) assert.ok(b.stateDuration <= 0.62, 'P1 blink windup <= 0.62 for 2d-updates test');
    b.state = 'blink_swipe';
    b.x = p.x;
    b.attackHit = false;
    lastDmg = 0;
    b.updateAI(0.016, p, null);
    assert.equal(lastDmg, expected.blinkDmg, `P${phase} blink damage`);

    b.startChunkSlam(p, null);
    assert.ok(b.stateDuration >= expected.chunkWindup, `P${phase} chunk windup >= ${expected.chunkWindup}`);
    lastDmg = 0;
    b.resolveChunkSlam(p, null);
    assert.equal(lastDmg, expected.chunkDmg, `P${phase} chunk damage`);

    b.startRiftScream(p, null);
    assert.ok(b.stateDuration >= expected.screamWindup, `P${phase} scream windup >= ${expected.screamWindup}`);
    lastDmg = 0;
    b.resolveRiftScream(p, null);
    assert.equal(lastDmg, expected.screamDmg, `P${phase} scream damage`);
  };

  checkFairness(1, { blinkWindup: 0.58, blinkDmg: 25, chunkWindup: 0.64, chunkDmg: 24, screamWindup: 0.66, screamDmg: 26 });
  checkFairness(2, { blinkWindup: 0.46, blinkDmg: 31, chunkWindup: 0.52, chunkDmg: 30, screamWindup: 0.54, screamDmg: 33 });
});

test('M1 [MutatedEnderman]: heavy-hit flinch displaces boss across 10 frames while light/active hits never interrupt', () => {
  const boss = new MutatedEndermanBoss(200, 0);
  boss.actionCooldown = 99;
  boss._glitchStepCooldown = 99;
  const player = { x: 90, y: 0, z: 0, isDead: false, facing: 1, takeDamage() {} };

  // Light hit does not trigger flinch
  boss.takeDamage(20, 1, 120, false);
  assert.equal(boss.flinchTimer, 0);

  // Heavy crit hit in idle produces > 6 px net knockback displacement across 10 frames
  const startX = boss.x;
  boss.takeDamage(80, 1, 520, true);
  assert.ok(boss.flinchTimer > 0 && boss.flinchVx > 0, 'heavy hit in idle triggers flinch');
  for (let i = 0; i < 10; i++) {
    boss.update(1 / 60, 0, player, [], null);
  }
  const displacement = (boss.x - startX) * 1;
  assert.ok(displacement > 6, `expected > 6 px flinch knockback across 10 frames (got ${displacement.toFixed(2)})`);

  // Protected active states are never interrupted by heavy hits
  boss.state = 'blink_swipe';
  boss._flinchCooldown = 0;
  boss.flinchTimer = 0;
  boss.takeDamage(120, 1, 700, true);
  assert.equal(boss.state, 'blink_swipe');
  assert.equal(boss.flinchTimer, 0);

  boss.state = 'phase_shift';
  boss._flinchCooldown = 0;
  boss.takeDamage(120, 1, 700, true);
  assert.equal(boss.state, 'phase_shift');
  assert.equal(boss.flinchTimer, 0);
});

test('M1 [MutatedEnderman 2D]: low-clutter arrival/chunk/afterimage tells draw cleanly without ellipses or save/restore leaks', () => {
  install2DBossAndWeaponRenderers();

  // 1. blink_windup arrival tell at rollTargetX (no ellipse)
  {
    const boss = new MutatedEndermanBoss(-200, 0);
    boss.startVoidBlink({ x: 300, y: 0, facing: -1 }, null);
    const { ctx, rec } = createRecordingCtx();
    boss.draw(ctx, false);
    assert.equal(rec.saveCount, rec.restoreCount, 'blink_windup save/restore must balance');
    assert.equal(rec.ellipseCalls, 0, 'blink_windup draw must not double-draw ellipses');
    assert.equal(rec.filterSets, 0);
    assert.equal(rec.nonZeroShadowBlur, 0);
    const nearTarget = rec.worldRects.filter((r) => Math.abs((r.x + r.w * 0.5) - boss.rollTargetX) < 12 && r.alpha <= 0.45);
    assert.ok(nearTarget.length >= 2, 'must draw low-alpha vertical arrival tell near rollTargetX');
  }

  // 2. chunk_windup vertical ticks at all 3 dropXs (no ellipse)
  {
    const boss = new MutatedEndermanBoss(-100, 0);
    boss.startChunkSlam({ x: 120, y: 0, facing: 1 }, null);
    const { ctx, rec } = createRecordingCtx();
    boss.draw(ctx, false);
    assert.equal(rec.saveCount, rec.restoreCount, 'chunk_windup save/restore must balance');
    assert.equal(rec.ellipseCalls, 0, 'chunk_windup draw must not double-draw ellipses');
    assert.equal(rec.filterSets, 0);
    assert.equal(rec.nonZeroShadowBlur, 0);
    for (let k = 0; k < 3; k++) {
      const targetX = boss.dropXs[k];
      const matches = rec.worldRects.filter((r) => Math.abs((r.x + r.w * 0.5) - targetX) < 12 && r.alpha <= 0.45);
      assert.ok(matches.length >= 1, `must draw chunk_windup tell at dropXs[${k}]=${targetX}`);
    }
  }

  // 3. afterimage silhouette when afterimageAlpha > 0.02
  {
    const boss = new MutatedEndermanBoss(120, 0);
    boss.afterimageX = -380;
    boss.afterimageY = 0;
    boss.afterimageAlpha = 0.75;
    const { ctx, rec } = createRecordingCtx();
    boss.draw(ctx, false);
    assert.equal(rec.saveCount, rec.restoreCount);
    const ghostRects = rec.worldRects.filter((r) => Math.abs((r.x + r.w * 0.5) - (-380)) < 16 && r.alpha <= 0.35);
    assert.ok(ghostRects.length >= 3, 'must draw low-alpha glitch-step afterimage at afterimageX');
  }

  // 4. save/restore balance & zero shadowBlur/filter across all states in crowded=true & crowded=false
  const states = ['idle', 'blink_windup', 'blink_swipe', 'chunk_windup', 'chunk_slam', 'scream_windup', 'scream_attack', 'phase_shift', 'recovery'];
  for (const crowded of [false, true]) {
    for (const st of states) {
      const boss = new MutatedEndermanBoss(0, 0);
      boss.phase = crowded ? 2 : 1;
      boss.state = st;
      boss.stateDuration = 0.6;
      boss.stateTimer = 0.3;
      boss.rollStartX = -150;
      boss.rollTargetX = 220;
      boss.dropXs[0] = 0;
      boss.dropXs[1] = -175;
      boss.dropXs[2] = 175;
      boss.afterimageAlpha = 0.5;
      boss.stareCharge = 0.7;
      boss.flinchTimer = 0.1;
      const { ctx, rec } = createRecordingCtx();
      boss.draw(ctx, crowded);
      assert.equal(rec.saveCount, rec.restoreCount, `unbalanced save/restore in state=${st}, crowded=${crowded}`);
      assert.equal(rec.filterSets, 0);
      assert.equal(rec.nonZeroShadowBlur, 0, `unexpected shadowBlur in state=${st}, crowded=${crowded}`);
    }
  }
});

test('M1 [MutatedEnderman 3D]: syncTelegraphs3D renders 3 chunk rings, blink arrival beacon & idle ghost without leaks', () => {
  const game = Object.create(Game3D.prototype);
  game.dynamicGroup = new THREE.Group();
  game.telegraphMeshes = new Map();
  game.telegraphMeshPool = [];
  game._scratchEntitySet = new Set();
  game.enemyRigs = new Map();
  game.dyingEnemyRigs = [];
  game.allyRigs = new Map();
  game.turretMeshes = new Map();
  game.sketchBlockMeshes = new Map();
  game.anvilMeshes = new Map();
  game.projectileMeshes = new Map();
  game.hazardMeshes = new Map();
  game.inkMeshes = new Map();
  game.voxelParticles = [];
  game.voxelParticlePool = [];
  game.floorSplats3D = [];
  game.floorSplatPool = [];
  game.creativeBlocks = [];
  game.creativeBlockPool = [];
  game.qualityTier = 0;
  game.camera2D = { addShake() {}, isHitstopped() { return false; } };
  game.stageManager = { stageTime: 0.4 };

  const boss = new MutatedEndermanBoss(200, 0);
  const player = { x: 180, y: 0, z: 0, facing: 1 };
  const prevZombies = waves.zombies;
  waves.zombies = [boss];

  try {
    // 1. chunk_windup: primary ring at dropXs[0] + 2 extra rings at dropXs[1..2]
    boss.startChunkSlam(player, game.camera2D);
    game.syncTelegraphs3D();
    const primaryRing = game.telegraphMeshes.get(boss);
    const extraRings = game._extraTelegraphMeshes?.get(boss);
    assert.ok(primaryRing && primaryRing.visible, 'primary ring must be visible at dropXs[0]');
    assert.ok(Math.abs(primaryRing.position.x - to3DX(boss.dropXs[0])) < 1e-4);
    assert.equal(extraRings?.length, 2, 'chunk_windup must render 2 extra pooled rings for dropXs[1..2]');
    assert.ok(extraRings[0].visible && Math.abs(extraRings[0].position.x - to3DX(boss.dropXs[1])) < 1e-4);
    assert.ok(extraRings[1].visible && Math.abs(extraRings[1].position.x - to3DX(boss.dropXs[2])) < 1e-4);

    // 2. blink_windup: arrival beacon at rollTargetX
    boss.startVoidBlink(player, game.camera2D);
    game.syncTelegraphs3D();
    const beacon = game._arrivalBeacons?.get(boss);
    assert.ok(beacon && beacon.visible, 'blink_windup must render arrival beacon');
    assert.ok(Math.abs(beacon.position.x - to3DX(boss.rollTargetX)) < 1e-4);
    assert.equal(game._extraTelegraphMeshes.has(boss), false, 'extra chunk rings must recycle when leaving chunk_windup');

    // 3. idle glitch-step ghost (afterimageAlpha > 0.02)
    boss.state = 'idle';
    boss.afterimageX = -320;
    boss.afterimageY = 0;
    boss.afterimageAlpha = 0.65;
    game.syncTelegraphs3D();
    const ghost = game._afterimageGhosts?.get(boss);
    assert.ok(ghost && ghost.visible, 'idle glitch-step ghost must render when afterimageAlpha > 0.02');
    assert.ok(Math.abs(ghost.position.x - to3DX(-320)) < 1e-4);
    assert.equal(game._arrivalBeacons.has(boss), false, 'arrival beacon must recycle when leaving blink_windup');

    // 4. MutatedEndermanRig3D reacts to stareCharge & flinchTimer via syncEnemyRigs3D
    const rigIdle = new MutatedEndermanRig3D();
    rigIdle.update({ pose: 'idle', animTimer: boss.animTimer, jawOpen: 0, stareCharge: 0, flinchTimer: 0 });
    const closedJawY = rigIdle.lowerJaw.position.y;
    boss.stareCharge = 0.85;
    boss.flinchTimer = 0.14;
    game.syncEnemyRigs3D(1 / 60);
    const syncedRig = game.enemyRigs.get(boss);
    assert.ok(syncedRig instanceof MutatedEndermanRig3D);
    assert.ok(syncedRig.lowerJaw.position.y < closedJawY - 0.05, 'stareCharge must open 3D rig jaw');
    assert.ok(Number.isFinite(syncedRig.bodyPivot.rotation.x));

    // 5. 200 alternating syncTelegraphs3D calls + clearDynamic3DMeshes leak check
    for (let i = 0; i < 200; i++) {
      const m = i % 4;
      if (m === 0) boss.startChunkSlam(player, game.camera2D);
      else if (m === 1) boss.startVoidBlink(player, game.camera2D);
      else if (m === 2) {
        boss.state = 'idle';
        boss.afterimageAlpha = 0.6;
      } else {
        boss.state = 'idle';
        boss.afterimageAlpha = 0;
      }
      game.syncTelegraphs3D();
    }

    waves.zombies = [];
    game.syncTelegraphs3D();
    game.clearDynamic3DMeshes();

    assert.equal(game.telegraphMeshes.size, 0);
    assert.equal(game._extraTelegraphMeshes.size, 0);
    assert.equal(game._arrivalBeacons.size, 0);
    assert.equal(game._afterimageGhosts.size, 0);
    assert.ok(game.telegraphMeshPool.length <= 12);
    assert.ok(game._extraTelegraphPool.length <= 24);
    assert.ok(game._arrivalBeaconPool.length <= 8);
    assert.ok(game._afterimageGhostPool.length <= 8);

    verifyDisposeHierarchyLocal(game.dynamicGroup, true);
    verifyDisposeHierarchyLocal(rigIdle.root, false);
  } finally {
    waves.zombies = prevZombies;
  }
});

// ============================================================================
// Milestone M2 Tests — WardenBoss & CreakingBoss (Logic + 2D + 3D)
// ============================================================================

test('M2 [WardenBoss]: acoustic tracking, sniffing pause re-acquisition, smooth stalk, heavy flinch, and anti-repeat', () => {
  const DT = 1 / 60;

  // 1. Acoustic tracking & sniffing pause re-acquisition (no AFK soft-lock)
  const warden = new WardenBoss(300, 0);
  warden.actionCooldown = 99;
  warden._sniffCooldown = 0.45;
  const player = { x: -350, y: 0, z: 0, vx: -220, vy: 0, isGrounded: true, isAttacking: true, isDead: false, facing: 1, takeDamage() {} };

  for (let i = 0; i < 5; i++) warden.update(DT, 0, player, [], null);
  assert.equal(warden.lastNoiseX, -350, 'noisy sprint/attack updates lastNoiseX to x1');
  assert.ok(warden.vx < 0, 'warden tracks toward noise at x1');

  // Player silently moves to x2 and stands still
  player.x = 650;
  player.vx = 0;
  player.isAttacking = false;
  for (let i = 0; i < 10; i++) warden.update(DT, 0, player, [], null);
  assert.equal(warden.lastNoiseX, -350, 'silent player at x2 does not immediately overwrite lastNoiseX');

  // Step through sniffing cooldown + sniff pause -> vx eases toward 0 during sniff and re-acquires x2
  let sawSniff = false;
  let sniffMinSpeed = Infinity;
  for (let i = 0; i < 90; i++) {
    warden.update(DT, 0, player, [], null);
    if (warden.sniffing) {
      sawSniff = true;
      sniffMinSpeed = Math.min(sniffMinSpeed, Math.abs(warden.vx));
    }
  }
  assert.equal(sawSniff, true, 'warden must enter periodic sniffing pause');
  assert.ok(sniffMinSpeed < 25, `warden vx must ease toward 0 during sniffing (min ${sniffMinSpeed.toFixed(1)})`);
  assert.equal(warden.lastNoiseX, 650, 'sniffing must re-acquire silent player at x2');
  assert.equal(warden.facing, 1, 'warden turns toward re-acquired noise');

  // takeDamage snaps lastNoiseX to silent player
  player.x = -500;
  warden.takeDamage(20, 1, 100, false);
  assert.equal(warden.lastNoiseX, -500, 'taking damage alerts Warden to player position');

  // 2. Smooth heavy stalk (|Δvx| bounded) + heavy flinch displacement
  const w2 = new WardenBoss(600, 0);
  w2.actionCooldown = 99;
  w2._sniffCooldown = 99;
  const movePlayer = { x: 0, y: 0, z: 0, vx: 150, vy: 0, isGrounded: true, isDead: false, facing: 1 };
  let prevVx = w2.vx;
  let maxDv = 0;
  for (let i = 0; i < 60; i++) {
    w2.update(DT, 0, movePlayer, [], null);
    maxDv = Math.max(maxDv, Math.abs(w2.vx - prevVx));
    prevVx = w2.vx;
  }
  assert.ok(maxDv < 20, `warden heavy stalk must ease smoothly (max |Δv|=${maxDv.toFixed(2)} px/s)`);

  // Heavy flinch inside deadband where targetVx === 0
  const wf = new WardenBoss(400, 0);
  wf.actionCooldown = 99;
  wf._sniffCooldown = 99;
  wf._noiseInitialized = true;
  wf.lastNoiseX = 270;
  const silentP = { x: 270, y: 0, z: 0, vx: 0, vy: 0, isGrounded: true, isDead: false, facing: 1 };
  const startX = wf.x;
  wf.takeDamage(90, 1, 550, true);
  assert.ok(wf.flinchTimer > 0 && wf.flinchVx > 0);
  for (let i = 0; i < 10; i++) wf.update(DT, 0, silentP, [], null);
  assert.ok(wf.x - startX > 5, `heavy flinch must displace Warden across 10 frames (got ${(wf.x - startX).toFixed(2)})`);

  // Active charge protects against flinch
  wf.state = 'charge_active';
  wf._flinchCooldown = 0;
  wf.flinchTimer = 0;
  wf.takeDamage(120, 1, 700, true);
  assert.equal(wf.state, 'charge_active');
  assert.equal(wf.flinchTimer, 0);

  // 3. Opening 3 preserved + range-aware anti-repeat for attackIndex >= 3 + fairness parity
  const w3 = new WardenBoss(320, 0);
  const p3 = { x: 120, y: 0, z: 0, vx: 0, vy: 0, isGrounded: true, isDead: false, facing: 1, radius: 20, iFrames: 0, isRolling: false, isAwakened: false, takeDamage() {} };
  const expectedOpening = ['sonic_windup', 'slam_windup', 'charge_windup'];
  for (let idx = 0; idx < 3; idx++) {
    w3.state = 'idle';
    w3.actionCooldown = 0;
    w3.updateAI(0.016, p3, null);
    assert.equal(w3.state, expectedOpening[idx], `opening attack ${idx} must remain ${expectedOpening[idx]}`);
  }

  const sampleWarden = (dx) => {
    const wb = new WardenBoss(dx, 0);
    wb.attackIndex = 3;
    const pl = { x: 0, y: 0, z: 0, vx: 0, vy: 0, isGrounded: true, isDead: false, facing: 1 };
    const counts = { sonic_windup: 0, slam_windup: 0, charge_windup: 0 };
    let prev = null;
    let run = 0;
    let maxRun = 0;
    for (let i = 0; i < 60; i++) {
      wb.state = 'idle';
      wb.x = dx;
      wb.actionCooldown = 0;
      wb.updateAI(0.016, pl, null);
      const st = wb.state;
      assert.ok(st in counts);
      counts[st]++;
      run = st === prev ? run + 1 : 1;
      prev = st;
      if (run > maxRun) maxRun = run;
    }
    return { counts, maxRun };
  };

  withSeededRandom(0x11223344, () => {
    const close = sampleWarden(100);
    const far = sampleWarden(500);
    assert.ok(close.maxRun <= 2, `close maxRun <= 2, got ${close.maxRun}`);
    assert.ok(far.maxRun <= 2, `far maxRun <= 2, got ${far.maxRun}`);
    assert.ok(close.counts.slam_windup > close.counts.sonic_windup, `close favors slam (${JSON.stringify(close.counts)})`);
    assert.ok(far.counts.sonic_windup > far.counts.slam_windup, `far favors sonic (${JSON.stringify(far.counts)})`);
  });

  // Fairness parity (P1)
  let dmg = 0;
  p3.x = w3.x;
  p3.takeDamage = (amt) => { dmg = amt; };
  w3.phase = 1;
  w3.startSonicBoom(p3, null);
  assert.ok(w3.stateDuration >= 0.68);
  dmg = 0;
  w3.resolveSonicBoom(p3, null);
  assert.equal(dmg, 28);

  w3.startSeismicSlam(p3, null);
  assert.ok(w3.stateDuration >= 0.64);
  dmg = 0;
  w3.resolveSeismicSlam(p3, null);
  assert.equal(dmg, 24);

  w3.startCharge(p3, null);
  assert.ok(w3.stateDuration >= 0.58);
});

test('M2 [CreakingBoss]: statue freeze locks facing/vz/flinch, unobserved puppet ratchets with >= 250 burst, and anti-repeat', () => {
  // 1. Observed statue lock: vx === 0, vz === 0, facing locked across player side-cross, 0.65x armor, zero flinch
  const c = new CreakingBoss(300, 0);
  c.actionCooldown = 99;
  c.facing = -1;
  c.vx = 180;
  c.vz = 75;
  const player = { x: 100, y: 0, z: 0, facing: 1, isDead: false };

  c.update(0.02, 0, player, [], null);
  assert.equal(c.isObserved, true);
  assert.equal(c.actionKind, 'creaking_statue');
  assert.equal(c.vx, 0);
  assert.equal(c.vz, 0);
  assert.equal(c.facing, -1);

  // Player crosses to the right side while still facing Creaking -> statue facing MUST stay locked!
  player.x = 500;
  player.facing = -1;
  c.update(0.02, 0, player, [], null);
  assert.equal(c.isObserved, true);
  assert.equal(c.facing, -1, 'observed Creaking statue must keep facing locked');
  assert.equal(c.vx, 0);
  assert.equal(c.vz, 0);

  // 0.65x bark armor & zero flinch while observed
  assert.equal(c.takeDamage(100, 1, 500, false), 65);
  c.takeDamage(100, 1, 600, true);
  assert.equal(c.flinchTimer, 0, 'observed statue must never flinch');
  assert.equal(c.flinchVx, 0);

  // 2. Unobserved: first dt=0.05 step >= 250, 60 Hz ratchet variance > 1.5x, and unobserved flinch works
  const c2 = new CreakingBoss(850, 0);
  c2.actionCooldown = 99;
  const awayP = { x: 0, y: 0, z: 0, facing: -1, isDead: false };
  c2.update(0.05, 0, awayP, [], null);
  assert.ok(Math.abs(c2.vx) >= 250, `first unobserved 0.05s step must reach >= 250 px/s (got ${c2.vx})`);

  const speeds = [];
  for (let i = 0; i < 60; i++) {
    c2.update(1 / 60, 0, awayP, [], null);
    speeds.push(Math.abs(c2.vx));
  }
  const minSpd = Math.min(...speeds);
  const maxSpd = Math.max(...speeds);
  assert.ok(minSpd > 0 && maxSpd / minSpd > 1.5, `unobserved puppet ratchet must burst/hitch (${minSpd.toFixed(1)}..${maxSpd.toFixed(1)})`);

  // Unobserved heavy flinch inside [55, 95] deadband
  const cf = new CreakingBoss(75, 0);
  cf.actionCooldown = 99;
  cf._flinchCooldown = 0;
  const startX = cf.x;
  cf.takeDamage(90, 1, 550, true);
  assert.ok(cf.flinchTimer > 0 && cf.flinchVx > 0, 'unobserved Creaking must flinch on heavy hit');
  for (let i = 0; i < 10; i++) cf.update(1 / 60, 0, awayP, [], null);
  assert.ok(cf.x - startX > 5, `unobserved heavy flinch must displace Creaking (got ${(cf.x - startX).toFixed(2)})`);

  // 3. Opening 3 preserved + range-aware anti-repeat for attackIndex >= 3
  const c3 = new CreakingBoss(360, 0);
  const p3 = { x: 100, y: 0, z: 0, facing: 1, isDead: false };
  const opening = ['blink_windup', 'roots_windup', 'surge_windup'];
  for (let idx = 0; idx < 3; idx++) {
    c3.state = 'idle';
    c3.actionCooldown = 0;
    c3.updateAI(0.016, p3, null);
    assert.equal(c3.state, opening[idx], `opening attack ${idx} must remain ${opening[idx]}`);
  }

  const sampleCreaking = (dx) => {
    const cb = new CreakingBoss(dx, 0);
    cb.attackIndex = 3;
    const counts = { blink_windup: 0, roots_windup: 0, surge_windup: 0 };
    let prev = null;
    let run = 0;
    let maxRun = 0;
    for (let i = 0; i < 60; i++) {
      cb.state = 'idle';
      cb.x = dx;
      cb.actionCooldown = 0;
      cb.updateAI(0.016, { x: 0, y: 0, z: 0, facing: -1, isDead: false }, null);
      const st = cb.state;
      assert.ok(st in counts);
      counts[st]++;
      run = st === prev ? run + 1 : 1;
      prev = st;
      if (run > maxRun) maxRun = run;
    }
    return { counts, maxRun };
  };

  withSeededRandom(0x55667788, () => {
    const close = sampleCreaking(100);
    const far = sampleCreaking(450);
    assert.ok(close.maxRun <= 2);
    assert.ok(far.maxRun <= 2);
    assert.ok(close.counts.surge_windup > close.counts.blink_windup, `close favors surge (${JSON.stringify(close.counts)})`);
    assert.ok(far.counts.blink_windup > far.counts.surge_windup, `far favors blink (${JSON.stringify(far.counts)})`);
  });
});

test('M2 [Warden & Creaking 2D/3D]: low-clutter 2D tells, 3-ring 3D telegraphs, and Creaking statue yaw & vz freeze', () => {
  install2DBossAndWeaponRenderers();

  // 1. 2D Warden draw: sniffing & slam_windup vertical ticks at all 3 dropXs (no ellipses)
  {
    const warden = new WardenBoss(0, 0);
    warden.sniffing = true;
    warden.sniffTimer = 0.4;
    const { ctx: sniffCtx, rec: sniffRec } = createRecordingCtx();
    warden.draw(sniffCtx, false);
    assert.equal(sniffRec.saveCount, sniffRec.restoreCount);
    assert.equal(sniffRec.filterSets, 0);
    assert.equal(sniffRec.nonZeroShadowBlur, 0);

    warden.sniffing = false;
    warden.startSeismicSlam({ x: 100, y: 0, facing: 1 }, null);
    const { ctx: slamCtx, rec: slamRec } = createRecordingCtx();
    warden.draw(slamCtx, false);
    assert.equal(slamRec.saveCount, slamRec.restoreCount);
    assert.equal(slamRec.ellipseCalls, 0, 'slam_windup draw must not double-draw ellipses');
    assert.equal(slamRec.nonZeroShadowBlur, 0);
    for (let k = 0; k < 3; k++) {
      const tx = warden.dropXs[k];
      const matches = slamRec.worldRects.filter((r) => Math.abs((r.x + r.w * 0.5) - tx) < 12 && r.alpha <= 0.45);
      assert.ok(matches.length >= 1, `Warden slam_windup must draw vertical tell at dropXs[${k}]=${tx}`);
    }

    for (const crowded of [false, true]) {
      for (const st of ['idle', 'sonic_windup', 'sonic_active', 'slam_windup', 'slam_active', 'charge_windup', 'charge_active', 'recovery']) {
        warden.phase = crowded ? 2 : 1;
        warden.state = st;
        warden.stateDuration = 0.6;
        warden.stateTimer = 0.3;
        const { ctx, rec } = createRecordingCtx();
        warden.draw(ctx, crowded);
        assert.equal(rec.saveCount, rec.restoreCount, `Warden save/restore mismatch in ${st}`);
        assert.equal(rec.filterSets, 0);
        if (crowded) assert.equal(rec.nonZeroShadowBlur, 0);
      }
    }
  }

  // 2. 2D Creaking draw: statue & roots_windup vertical ticks at all 3 dropXs (no ellipses)
  {
    const creaking = new CreakingBoss(0, 0);
    creaking.startRootSnare({ x: 120, y: 0, facing: 1 }, null);
    const { ctx: rootCtx, rec: rootRec } = createRecordingCtx();
    creaking.draw(rootCtx, false);
    assert.equal(rootRec.saveCount, rootRec.restoreCount);
    assert.equal(rootRec.ellipseCalls, 0, 'roots_windup draw must not double-draw ellipses');
    assert.equal(rootRec.nonZeroShadowBlur, 0);
    for (let k = 0; k < 3; k++) {
      const tx = creaking.dropXs[k];
      const matches = rootRec.worldRects.filter((r) => Math.abs((r.x + r.w * 0.5) - tx) < 12 && r.alpha <= 0.45);
      assert.ok(matches.length >= 1, `Creaking roots_windup must draw vertical tell at dropXs[${k}]=${tx}`);
    }

    for (const crowded of [false, true]) {
      for (const st of ['idle', 'blink_windup', 'blink_active', 'roots_windup', 'roots_active', 'surge_windup', 'surge_active', 'recovery']) {
        creaking.phase = crowded ? 2 : 1;
        creaking.state = st;
        creaking.isObserved = st === 'idle';
        creaking.actionKind = st === 'idle' ? 'creaking_statue' : creaking.actionKind;
        creaking.stateDuration = 0.6;
        creaking.stateTimer = 0.3;
        const { ctx, rec } = createRecordingCtx();
        creaking.draw(ctx, crowded);
        assert.equal(rec.saveCount, rec.restoreCount, `Creaking save/restore mismatch in ${st}`);
        assert.equal(rec.filterSets, 0);
        if (crowded) assert.equal(rec.nonZeroShadowBlur, 0);
      }
    }
  }

  // 3. 3D telegraphs (3 rings for slam_windup & roots_windup), rig states, and Creaking statue yaw & vz freeze
  const game = Object.create(Game3D.prototype);
  game.dynamicGroup = new THREE.Group();
  game.telegraphMeshes = new Map();
  game.telegraphMeshPool = [];
  game._scratchEntitySet = new Set();
  game.enemyRigs = new Map();
  game.dyingEnemyRigs = [];
  game.allyRigs = new Map();
  game.turretMeshes = new Map();
  game.sketchBlockMeshes = new Map();
  game.anvilMeshes = new Map();
  game.projectileMeshes = new Map();
  game.hazardMeshes = new Map();
  game.inkMeshes = new Map();
  game.voxelParticles = [];
  game.voxelParticlePool = [];
  game.floorSplats3D = [];
  game.floorSplatPool = [];
  game.creativeBlocks = [];
  game.creativeBlockPool = [];
  game.qualityTier = 0;
  game.groundY = 0;
  game.groundHoles = [];
  game.getAllActivePlatforms = () => [];
  game.isPointInGroundHole3D = () => false;
  game.camera2D = { addShake() {}, isHitstopped() { return false; } };
  game.stageManager = { theme: 'pale_garden', lavaHazards: [], stageTime: 0.4 };
  game.player = { x: 0, y: 0, z: 220 };

  const warden = new WardenBoss(300, 0);
  const creaking = new CreakingBoss(220, 0);
  const prevZombies = waves.zombies;
  waves.zombies = [warden, creaking];

  try {
    // 3 rings for slam_windup & roots_windup
    warden.startSeismicSlam({ x: 140, y: 0, facing: 1 }, game.camera2D);
    creaking.startRootSnare({ x: -140, y: 0, facing: -1 }, game.camera2D);
    game.syncTelegraphs3D();

    const wRing = game.telegraphMeshes.get(warden);
    const wExtra = game._extraTelegraphMeshes?.get(warden);
    assert.ok(wRing && wRing.visible && Math.abs(wRing.position.x - to3DX(warden.dropXs[0])) < 1e-4);
    assert.equal(wExtra?.length, 2, 'Warden slam_windup must render 3 total rings in 3D');
    assert.ok(wExtra[0].visible && Math.abs(wExtra[0].position.x - to3DX(warden.dropXs[1])) < 1e-4);
    assert.ok(wExtra[1].visible && Math.abs(wExtra[1].position.x - to3DX(warden.dropXs[2])) < 1e-4);

    const cRing = game.telegraphMeshes.get(creaking);
    const cExtra = game._extraTelegraphMeshes?.get(creaking);
    assert.ok(cRing && cRing.visible && Math.abs(cRing.position.x - to3DX(creaking.dropXs[0])) < 1e-4);
    assert.equal(cExtra?.length, 2, 'Creaking roots_windup must render 3 total rings in 3D');
    assert.ok(cExtra[0].visible && Math.abs(cExtra[0].position.x - to3DX(creaking.dropXs[1])) < 1e-4);
    assert.ok(cExtra[1].visible && Math.abs(cExtra[1].position.x - to3DX(creaking.dropXs[2])) < 1e-4);

    // Creaking statue yaw freeze in syncEnemyRigs3D & vz=0 freeze in updateEnemies3DMovement
    creaking.state = 'idle';
    creaking.isObserved = true;
    creaking.actionKind = 'creaking_statue';
    creaking.facing = -1;
    creaking.z = 0;
    creaking.vz = 90;
    game.syncEnemyRigs3D(1 / 60);
    const cRig = game.enemyRigs.get(creaking);
    assert.ok(cRig instanceof CreakingBossRig3D);
    const frozenYaw = facingYaw(-1);
    assert.equal(cRig._yaw, frozenYaw);

    creaking.facing = 1; // attempt facing change while still statue
    game.syncEnemyRigs3D(1 / 60);
    assert.equal(cRig._yaw, frozenYaw, 'Creaking statue 3D yaw must stay frozen');
    assert.equal(cRig.root.rotation.y, frozenYaw);

    game.updateEnemies3DMovement(1 / 60);
    assert.equal(creaking.vz, 0, 'Creaking statue vz must remain 0 in updateEnemies3DMovement');
    assert.equal(creaking.z, 0, 'Creaking statue z must remain frozen in updateEnemies3DMovement');

    // WardenBossRig3D sniffing head-tilt & CreakingBossRig3D unobserved flinch vs statue no-flinch
    const wRig = new WardenBossRig3D();
    wRig.update({ pose: 'idle', animTimer: 0.4, sniffing: false });
    const normalHeadX = wRig.headPivot.rotation.x;
    wRig.update({ pose: 'idle', animTimer: 0.4, sniffing: true });
    assert.ok(wRig.headPivot.rotation.x < normalHeadX - 0.1, 'Warden sniffing tilts 3D head upward');

    cRig.update({ pose: 'idle', animTimer: 0.4, actionKind: null, flinchTimer: 0 });
    const baseCreakX = cRig.bodyPivot.rotation.x;
    cRig.update({ pose: 'idle', animTimer: 0.4, actionKind: null, flinchTimer: 0.16 });
    assert.ok(cRig.bodyPivot.rotation.x < baseCreakX - 0.1, 'unobserved Creaking flinch leans 3D torso');
    cRig.update({ pose: 'idle', animTimer: 0.4, actionKind: 'creaking_statue', flinchTimer: 0.16 });
    assert.equal(cRig.legL.rotation.x, 0);
    assert.equal(cRig.headPivot.rotation.z, -0.26);

    waves.zombies = [];
    game.syncTelegraphs3D();
    game.clearDynamic3DMeshes();
    verifyDisposeHierarchyLocal(game.dynamicGroup, true);
    verifyDisposeHierarchyLocal(wRig.root, false);
  } finally {
    waves.zombies = prevZombies;
  }
});

// ============================================================================
// Milestone M3 Tests — EnderDragonBoss & MercenaryBoss Squad (Logic + 2D + 3D)
// ============================================================================

test('M3 [EnderDragonBoss]: swoop climb/curved-dive/perch, smooth bank/pitch, deadzone, flinch, anti-repeat, and fairness', () => {
  const DT = 1 / 60;
  const dragon = new EnderDragonBoss(400, 0);
  const player = { x: 0, y: 0, z: 0, isDead: false, facing: 1, radius: 20, iFrames: 0, isRolling: false, isAwakened: false, takeDamage() {} };

  // 1. swoop_windup climbs higher & cocks back
  const cruiseAlt = dragon.hoverAltitude;
  dragon.startSwoop(player, null);
  assert.ok(dragon.stateDuration >= 0.68, 'P1 swoop_windup >= 0.68 s');
  let sawCockBack = false;
  for (let i = 0; i < 38; i++) {
    dragon.update(DT, 0, player, [], null);
    if (dragon.state === 'swoop_windup' && Math.sign(dragon.vx) === -dragon.rollDirection && Math.abs(dragon.vx) > 5) {
      sawCockBack = true;
    }
  }
  assert.equal(sawCockBack, true, 'swoop_windup must cock back before diving');
  assert.ok(dragon.hoverAltitude > cruiseAlt + 35, `swoop_windup must climb higher (${dragon.hoverAltitude.toFixed(1)} vs ${cruiseAlt})`);

  // Step until swoop_active starts
  while (dragon.state === 'swoop_windup') dragon.update(DT, 0, player, [], null);
  assert.equal(dragon.state, 'swoop_active');

  // 2. swoop_active executes curved parabolic dive (min altitude near midpoint) with non-constant horizontal velocity
  const swoopAlts = [];
  const swoopXs = [];
  const swoopVxs = [];
  while (dragon.state === 'swoop_active') {
    dragon.update(DT, 0, player, [], null);
    if (dragon.state === 'swoop_active') {
      swoopAlts.push(dragon.hoverAltitude);
      swoopXs.push(dragon.x);
      swoopVxs.push(Math.abs(dragon.vx));
    }
    assert.ok(Number.isFinite(dragon.bankAngle) && Number.isFinite(dragon.pitchAngle));
  }
  assert.ok(swoopAlts.length >= 20);
  const minAlt = Math.min(...swoopAlts);
  const minIdx = swoopAlts.indexOf(minAlt);
  assert.ok(minIdx > 3 && minIdx < swoopAlts.length - 3, `lowest dive point must be near midpoint (idx=${minIdx}/${swoopAlts.length})`);
  assert.ok(minAlt < swoopAlts[0] - 25 && minAlt < swoopAlts[swoopAlts.length - 1] - 5, 'curved dive dips below endpoints');

  // Non-constant horizontal velocity (d^2x/dt^2 !== 0, beating linear lerp)
  const d2x = Math.abs((swoopXs[Math.floor(swoopXs.length * 0.5)] - swoopXs[Math.floor(swoopXs.length * 0.5) - 1])
    - (swoopXs[2] - swoopXs[1]));
  assert.ok(d2x > 0.25, `swoop_active must have non-linear horizontal acceleration (d2x=${d2x.toFixed(3)})`);
  assert.ok(Math.max(...swoopVxs) > Math.min(...swoopVxs) * 1.3);

  // 3. recovery settles into low perch
  assert.equal(dragon.state, 'recovery');
  for (let i = 0; i < 30; i++) dragon.update(DT, 0, player, [], null);
  assert.ok(dragon.perchBlend > 0.5, `recovery must settle into perch (perchBlend=${dragon.perchBlend.toFixed(2)})`);
  assert.ok(dragon.hoverAltitude < 25, `recovery perch lowers altitude (${dragon.hoverAltitude.toFixed(1)})`);

  // 4. FACING_DEADZONE & overhead hold
  dragon.state = 'idle';
  dragon.actionCooldown = 99;
  dragon.facing = 1;
  dragon.x = 100;
  player.x = 95;
  player.y = 0;
  dragon.update(DT, 0, player, [], null);
  assert.equal(dragon.facing, 1, 'holds facing inside 8 px deadzone');
  player.x = 92;
  player.y = -120;
  dragon.update(DT, 0, player, [], null);
  assert.equal(dragon.facing, 1, 'overhead hold preserves facing');

  // 5. Heavy-hit flinch recoil in recovery vs protection in swoop_active
  dragon.recover(0.8);
  dragon._flinchCooldown = 0;
  const flinchStartX = dragon.x;
  dragon.takeDamage(90, 1, 550, true);
  assert.ok(dragon.flinchTimer > 0 && dragon.flinchVx > 0);
  for (let i = 0; i < 10; i++) dragon.update(DT, 0, { x: 300, y: 0, isDead: false, facing: -1 }, [], null);
  assert.ok(dragon.x - flinchStartX > 6, `heavy flinch displaces Dragon in recovery (${(dragon.x - flinchStartX).toFixed(2)})`);

  dragon.state = 'swoop_active';
  dragon._flinchCooldown = 0;
  dragon.flinchTimer = 0;
  dragon.takeDamage(120, 1, 700, true);
  assert.equal(dragon.state, 'swoop_active');
  assert.equal(dragon.flinchTimer, 0);

  // 6. Range-aware anti-repeat (maxRun <= 2) + fairness parity (22/28, 20/26)
  const sampleDragon = (dx) => {
    const db = new EnderDragonBoss(dx, 0);
    const counts = { swoop_windup: 0, breath_windup: 0 };
    let prev = null;
    let run = 0;
    let maxRun = 0;
    for (let i = 0; i < 60; i++) {
      db.state = 'idle';
      db.x = dx;
      db.actionCooldown = 0;
      db.updateAI(0.016, { x: 0, y: 0, isDead: false, facing: 1 }, null);
      const st = db.state;
      assert.ok(st in counts);
      counts[st]++;
      run = st === prev ? run + 1 : 1;
      prev = st;
      if (run > maxRun) maxRun = run;
    }
    return { counts, maxRun };
  };

  withSeededRandom(0x99887766, () => {
    const close = sampleDragon(120);
    const far = sampleDragon(450);
    assert.ok(close.maxRun <= 2);
    assert.ok(far.maxRun <= 2);
    assert.ok(close.counts.breath_windup > close.counts.swoop_windup, `close favors breath (${JSON.stringify(close.counts)})`);
    assert.ok(far.counts.swoop_windup > far.counts.breath_windup, `far favors swoop (${JSON.stringify(far.counts)})`);
  });

  for (const [phase, exp] of [[1, { swoopDmg: 22, breathDmg: 20, swoopW: 0.68, breathW: 0.76 }], [2, { swoopDmg: 28, breathDmg: 26, swoopW: 0.55, breathW: 0.64 }]]) {
    const fd = new EnderDragonBoss(100, 0);
    fd.phase = phase;
    let lastDmg = 0;
    const fp = { x: 100, y: 0, isDead: false, facing: 1, radius: 20, iFrames: 0, isRolling: false, isAwakened: false, takeDamage(a) { lastDmg = a; } };
    fd.startSwoop(fp, null);
    assert.ok(fd.stateDuration >= exp.swoopW);
    fd.state = 'swoop_active';
    fd._swoopStartX = fp.x;
    fd._swoopEndX = fp.x;
    fd.stateDuration = fd.stateTimer = 0.5;
    fd.attackHit = false;
    lastDmg = 0;
    fd.updateAI(0.016, fp, null);
    assert.equal(lastDmg, exp.swoopDmg);

    fd.startDragonBreath(fp, null);
    assert.ok(fd.stateDuration >= exp.breathW);
    lastDmg = 0;
    fd.resolveDragonBreath(fp, null);
    assert.equal(lastDmg, exp.breathDmg);
  }
});

test('M3 [MercenaryBoss Squad]: equilibrium spacing, Hazard 6 Hz flank, Ballista recoil, Primal leap/bursts, anti-repeat & fairness', () => {
  const DT = 1 / 60;
  const player = { x: 0, y: 0, z: 0, isDead: false, facing: 1, radius: 20, iFrames: 0, isRolling: false, isAwakened: false, takeDamage() {} };

  // 1. 180-frame equilibrium spacing from mid-range (dx=240, dx=280) and far (dx=450): dist(Ballista) > dist(Hazard) > dist(Agent) > dist(Primal)
  const roles = ['mercenary_ballista', 'mercenary_hazard', 'mercenary_agent', 'mercenary_primal'];
  for (const startX of [240, 280, 450]) {
    const mercs = roles.map((t, idx) => {
      const m = new MercenaryBoss(startX, 0, t, idx);
      m.actionCooldown = 99;
      return m;
    });
    const maxDvs = [0, 0, 0, 0];
    const prevVxs = [0, 0, 0, 0];
    for (let f = 0; f < 180; f++) {
      for (let i = 0; i < mercs.length; i++) {
        mercs[i].update(DT, 0, player, [], null, [], []);
        maxDvs[i] = Math.max(maxDvs[i], Math.abs(mercs[i].vx - prevVxs[i]));
        prevVxs[i] = mercs[i].vx;
      }
    }
    const [dBallista, dHazard, dAgent, dPrimal] = mercs.map((m) => Math.abs(m.x - player.x));
    assert.ok(dBallista > dHazard && dHazard > dAgent && dAgent > dPrimal,
      `startX=${startX}: expected Ballista(${dBallista.toFixed(1)}) > Hazard(${dHazard.toFixed(1)}) > Agent(${dAgent.toFixed(1)}) > Primal(${dPrimal.toFixed(1)})`);
    for (let i = 0; i < maxDvs.length; i++) {
      assert.ok(maxDvs[i] < 90, `velocity must ease smoothly for ${roles[i]} at startX=${startX} (max |Δv|=${maxDvs[i].toFixed(1)})`);
    }
  }

  // 2. Hazard 6 Hz quantized gait + flanks to opposite side of player from live Primal
  const primal = new MercenaryBoss(120, 0, 'mercenary_primal', 2);
  const hazard = new MercenaryBoss(100, 0, 'mercenary_hazard', 3);
  primal.actionCooldown = 99;
  hazard.actionCooldown = 99;
  const squad = [primal, hazard];
  const hazardAnimTimes = new Set();
  for (let f = 0; f < 120; f++) {
    hazard.update(DT, 0, player, [], null, [], squad);
    hazardAnimTimes.add(Number(hazard.animTimer.toFixed(4)));
  }
  assert.ok(hazardAnimTimes.size <= 14, `Hazard 6 Hz gait quantizes animTimer over 2s (${hazardAnimTimes.size} steps)`);
  assert.ok(hazard.x < -100, `Hazard must flank to opposite side of player from Primal (hazard.x=${hazard.x.toFixed(1)})`);

  // 3. Ballista firing recoil pushback
  const ballista = new MercenaryBoss(320, 0, 'mercenary_ballista', 1);
  ballista.facing = -1;
  ballista.fireSignatureRanged(player, null);
  assert.ok(ballista._recoilTimer > 0 && ballista.vx > 100, 'Ballista firing applies recoil pushback away from facing');
  const recoilStartX = ballista.x;
  ballista.recover(0.5);
  for (let f = 0; f < 12; f++) ballista.update(DT, 0, player, [], null, [], []);
  assert.ok(ballista.x > recoilStartX + 5, 'Ballista slides back on firing recoil');

  // 4. Primal predator bursts + hang-time leap arc
  const pRun = new MercenaryBoss(450, 0, 'mercenary_primal', 2);
  pRun.actionCooldown = 99;
  const pSpeeds = [];
  for (let f = 0; f < 45; f++) {
    pRun.update(DT, 0, player, [], null, [], []);
    pSpeeds.push(Math.abs(pRun.vx));
  }
  assert.ok(Math.max(...pSpeeds) / Math.min(...pSpeeds.slice(10)) > 1.3, 'Primal predator bursts modulate speed');
  pRun.state = 'lunge_windup';
  pRun.stateDuration = pRun.stateTimer = 0.02;
  pRun.leapStartX = pRun.x;
  pRun.leapTargetX = 50;
  for (let f = 0; f < 14; f++) pRun.update(DT, 0, player, [], null, [], []);
  assert.ok(pRun.y < -100, `Primal leap achieves hang-time arc (y=${pRun.y.toFixed(1)})`);

  // 5. Role-biased anti-repeat (maxRun <= 2) + heavy flinch + fairness parity
  withSeededRandom(0x33445566, () => {
    const sampleMerc = (type) => {
      const m = new MercenaryBoss(250, 0, type, 0);
      const counts = { lunge_windup: 0, ranged_windup: 0 };
      let prev = null;
      let run = 0;
      let maxRun = 0;
      for (let i = 0; i < 60; i++) {
        m.state = 'idle';
        m.startSignatureAttack(player, null);
        counts[m.state]++;
        run = m.state === prev ? run + 1 : 1;
        prev = m.state;
        if (run > maxRun) maxRun = run;
      }
      return { counts, maxRun };
    };
    const bStats = sampleMerc('mercenary_ballista');
    const pStats = sampleMerc('mercenary_primal');
    assert.ok(bStats.maxRun <= 2);
    assert.ok(bStats.counts.ranged_windup > bStats.counts.lunge_windup, 'Ballista favors ranged');
    assert.equal(pStats.counts.ranged_windup, 0, 'Primal stays a melee brawler (no ranged shot, as before)');
  });

  // Heavy flinch in recovery vs active lunge protection
  const fm = new MercenaryBoss(200, 0, 'mercenary_agent', 0);
  fm.recover(0.7);
  fm._flinchCooldown = 0;
  const fStart = fm.x;
  fm.takeDamage(80, 1, 500, true);
  assert.ok(fm.flinchTimer > 0 && fm.flinchVx > 0);
  for (let i = 0; i < 10; i++) fm.update(DT, 0, player, [], null, [], []);
  assert.ok(fm.x - fStart > 5);

  fm.state = 'lunge_active';
  fm._flinchCooldown = 0;
  fm.flinchTimer = 0;
  fm.takeDamage(120, 1, 700, true);
  assert.equal(fm.state, 'lunge_active');
  assert.equal(fm.flinchTimer, 0);

  // Damage (raised in the fight-sim balance pass): Primal lunge 26, Agent lunge 22, Hazard ranged 22; wind-ups >= 0.54 / 0.52
  let dmg = 0;
  const hitP = { x: 100, y: 0, z: 0, isDead: false, facing: 1, radius: 20, iFrames: 0, isRolling: false, isAwakened: false, takeDamage(a) { dmg = a; } };
  const pm = new MercenaryBoss(100, 0, 'mercenary_primal', 2);
  pm.state = 'lunge_active';
  pm.stateDuration = pm.stateTimer = 0.36;
  pm.leapStartX = pm.leapTargetX = 100;
  pm.attackHit = false;
  dmg = 0;
  pm.updateAI(0.01, hitP, null);
  assert.equal(dmg, 26);

  const am = new MercenaryBoss(100, 0, 'mercenary_agent', 0);
  am.state = 'lunge_active';
  am.stateDuration = am.stateTimer = 0.36;
  am.leapStartX = am.leapTargetX = 100;
  am.attackHit = false;
  dmg = 0;
  am.updateAI(0.05, hitP, null);
  assert.equal(dmg, 22);

  const hm = new MercenaryBoss(250, 0, 'mercenary_hazard', 3);
  hm.rollTargetX = 100;
  dmg = 0;
  hm.fireSignatureRanged(hitP, null);
  assert.equal(dmg, 22);
});

test('M3 [Dragon & Mercenary 2D/3D]: low-clutter 2D tells/draws, EnderDragonRig3D altitude/bank/pitch/perch, and 3-ring breath telegraphs', () => {
  install2DBossAndWeaponRenderers();

  // 1. EnderDragonBoss 2D draw: breath_windup vertical ticks at dropXs[0..2] (only 1 ground shadow ellipse) + states
  {
    const dragon = new EnderDragonBoss(0, 0);
    dragon.startDragonBreath({ x: 120, y: 0, facing: 1 }, null);
    const { ctx, rec } = createRecordingCtx();
    dragon.draw(ctx, false);
    assert.equal(rec.saveCount, rec.restoreCount);
    assert.equal(rec.ellipseCalls, 1, 'breath_windup draw must emit only its 1 ground shadow ellipse');
    assert.equal(rec.nonZeroShadowBlur, 0);
    assert.equal(rec.filterSets, 0);
    for (let k = 0; k < 3; k++) {
      const tx = dragon.dropXs[k];
      const matches = rec.worldRects.filter((r) => Math.abs((r.x + r.w * 0.5) - tx) < 12 && r.alpha <= 0.45);
      assert.ok(matches.length >= 1, `Dragon breath_windup must draw vertical tell at dropXs[${k}]=${tx}`);
    }

    for (const crowded of [false, true]) {
      for (const st of ['idle', 'swoop_windup', 'swoop_active', 'breath_windup', 'breath_active', 'recovery']) {
        dragon.phase = crowded ? 2 : 1;
        dragon.state = st;
        dragon.perchBlend = st === 'recovery' ? 0.9 : 0;
        dragon.bankAngle = 0.25;
        dragon.pitchAngle = -0.2;
        dragon.flinchTimer = 0.1;
        const { ctx: c2, rec: r2 } = createRecordingCtx();
        dragon.draw(c2, crowded);
        assert.equal(r2.saveCount, r2.restoreCount, `Dragon save/restore mismatch in ${st}`);
        assert.equal(r2.filterSets, 0);
        if (crowded) assert.equal(r2.nonZeroShadowBlur, 0);
      }
    }
  }

  // 2. MercenaryBoss 2D draw across all 4 roles including Hazard ranged_windup vertical caution marker
  {
    const hazard = new MercenaryBoss(0, 0, 'mercenary_hazard', 3);
    hazard.state = 'ranged_windup';
    hazard.stateDuration = 0.52;
    hazard.stateTimer = 0.25;
    hazard.rollTargetX = 210;
    const { ctx: hCtx, rec: hRec } = createRecordingCtx();
    hazard.draw(hCtx, false);
    assert.equal(hRec.saveCount, hRec.restoreCount);
    assert.equal(hRec.ellipseCalls, 0);
    assert.equal(hRec.nonZeroShadowBlur, 0);
    const hazardTicks = hRec.worldRects.filter((r) => Math.abs((r.x + r.w * 0.5) - 210) < 14 && r.alpha <= 0.4);
    assert.ok(hazardTicks.length >= 2, 'Hazard ranged_windup must draw subtle vertical caution ticks at rollTargetX');

    for (const role of ['mercenary_ballista', 'mercenary_hazard', 'mercenary_primal', 'mercenary_agent']) {
      const m = new MercenaryBoss(0, 0, role, 0);
      for (const st of ['idle', 'lunge_windup', 'lunge_active', 'ranged_windup', 'recovery']) {
        m.state = st;
        m.flinchTimer = 0.1;
        m._recoilTimer = 0.15;
        const { ctx, rec } = createRecordingCtx();
        m.draw(ctx, true);
        assert.equal(rec.saveCount, rec.restoreCount, `${role} save/restore mismatch in ${st}`);
        assert.equal(rec.ellipseCalls, 0);
        assert.equal(rec.nonZeroShadowBlur, 0);
        assert.equal(rec.filterSets, 0);
      }
    }
  }

  // 3. 3D EnderDragonRig3D + Game3D.syncEnemyRigs3D + Game3D.syncTelegraphs3D (3 breath rings)
  const game = Object.create(Game3D.prototype);
  game.dynamicGroup = new THREE.Group();
  game.telegraphMeshes = new Map();
  game.telegraphMeshPool = [];
  game._scratchEntitySet = new Set();
  game.enemyRigs = new Map();
  game.dyingEnemyRigs = [];
  game.allyRigs = new Map();
  game.turretMeshes = new Map();
  game.sketchBlockMeshes = new Map();
  game.anvilMeshes = new Map();
  game.projectileMeshes = new Map();
  game.hazardMeshes = new Map();
  game.inkMeshes = new Map();
  game.voxelParticles = [];
  game.voxelParticlePool = [];
  game.floorSplats3D = [];
  game.floorSplatPool = [];
  game.creativeBlocks = [];
  game.creativeBlockPool = [];
  game.qualityTier = 0;
  game.camera2D = { addShake() {}, isHitstopped() { return false; } };
  game.stageManager = { theme: 'the_end', stageTime: 0.4 };

  const dragon = new EnderDragonBoss(220, 0);
  const prevZombies = waves.zombies;
  waves.zombies = [dragon];

  try {
    dragon.startDragonBreath({ x: 80, y: 0, facing: 1 }, game.camera2D);
    game.syncTelegraphs3D();
    const dRing = game.telegraphMeshes.get(dragon);
    const dExtra = game._extraTelegraphMeshes?.get(dragon);
    assert.ok(dRing && dRing.visible && Math.abs(dRing.position.x - to3DX(dragon.dropXs[0])) < 1e-4);
    assert.equal(dExtra?.length, 2, 'Dragon breath_windup must render 3 total rings in 3D');
    assert.ok(dExtra[0].visible && Math.abs(dExtra[0].position.x - to3DX(dragon.dropXs[1])) < 1e-4);
    assert.ok(dExtra[1].visible && Math.abs(dExtra[1].position.x - to3DX(dragon.dropXs[2])) < 1e-4);

    // Forward hoverAltitude, bankAngle, pitchAngle, perchBlend via syncEnemyRigs3D
    dragon.hoverAltitude = 136;
    dragon.bankAngle = 0.35;
    dragon.pitchAngle = -0.32;
    dragon.perchBlend = 0;
    dragon.flinchTimer = 0.16;
    for (let i = 0; i < 15; i++) game.syncEnemyRigs3D(1 / 60);
    const dRig = game.enemyRigs.get(dragon);
    assert.ok(dRig instanceof EnderDragonRig3D);
    const highY = dRig.flightGroup.position.y;
    assert.ok(Math.abs(dRig.flightGroup.rotation.z - 0.35) < 0.05, 'bankAngle forwarded to EnderDragonRig3D');
    assert.ok(dRig.headPivot.rotation.x < -0.1, 'flinchTimer pitches Dragon head');

    dragon.hoverAltitude = 12;
    dragon.perchBlend = 0.95;
    dragon.flinchTimer = 0;
    for (let i = 0; i < 20; i++) game.syncEnemyRigs3D(1 / 60);
    assert.ok(dRig.flightGroup.position.y < highY - 1.2, 'perchBlend & low hoverAltitude lower 3D Dragon');

    waves.zombies = [];
    game.syncTelegraphs3D();
    game.clearDynamic3DMeshes();
    verifyDisposeHierarchyLocal(game.dynamicGroup, true);
  } finally {
    waves.zombies = prevZombies;
  }
});

// ============================================================================
// Milestone M4 Tests — Core Boss Wrappers & 3D Depth/Yaw/Hover Sync
// ============================================================================

test('M4 [Titan, Creeper Lord, Giant Cat]: eased motion, stride/swell/coil signatures, flinch, anti-repeat & exact parity', () => {
  installGameFeel();
  const DT = 1 / 60;
  const makeP = (x = 0) => ({ x, y: 0, z: 0, isDead: false, facing: 1, hp: 200, maxHp: 200, iFrames: 0, isRolling: false, isAwakened: false, takeDamage(a) { this.hp -= a; } });

  // 1. Titan: weighty dampVx, stridePulse, flinch, anti-repeat, exact 0.75s / 32 dmg
  {
    const titan = new Zombie(600, 0, 'titan_boss', 1);
    titan.attackCooldown = 99;
    titan.bossMoveCooldown = 99;
    const player = makeP(0);
    let prevVx = titan.vx;
    let maxDv = 0;
    const speeds = [];
    for (let i = 0; i < 60; i++) {
      titan.update(DT, 0, player, [], null, [], [titan], []);
      maxDv = Math.max(maxDv, Math.abs(titan.vx - prevVx));
      prevVx = titan.vx;
      if (i >= 25) speeds.push(Math.abs(titan.vx));
    }
    assert.ok(maxDv < 25, `Titan velocity must ease smoothly (max |Δv|=${maxDv.toFixed(2)})`);
    assert.ok(Math.max(...speeds) / Math.min(...speeds) > 1.25, 'Titan stridePulse modulates speed');

    // Heavy flinch in idle inside <= 120 px where AI sets targetVx = 0
    const tf = new Zombie(100, 0, 'titan_boss', 1);
    tf.attackCooldown = 99;
    const fp = makeP(0);
    const startX = tf.x;
    tf.takeDamage(90, 1, 550, true);
    assert.ok(tf.flinchTimer > 0);
    for (let i = 0; i < 10; i++) tf.update(DT, 0, fp, [], null, [], [tf], []);
    assert.ok(tf.x - startX > 5, `Titan flinch must persist across 10 frames (Δx=${(tf.x - startX).toFixed(2)})`);

    // Range-aware anti-repeat
    withSeededRandom(0x10203040, () => {
      const sampleTitan = (dist) => {
        const tb = new Zombie(dist, 0, 'titan_boss', 1);
        const counts = { titan_smash: 0, titan_leap: 0 };
        let prev = null;
        let run = 0;
        let maxRun = 0;
        for (let i = 0; i < 60; i++) {
          tb.actionPhase = 'idle';
          tb.attackCooldown = 0;
          tb.isGrounded = true;
          tb.updateBossAI(0.016, dist, makeP(0), null);
          const k = tb.actionKind;
          assert.ok(k in counts);
          counts[k]++;
          run = k === prev ? run + 1 : 1;
          prev = k;
          if (run > maxRun) maxRun = run;
        }
        return { counts, maxRun };
      };
      const close = sampleTitan(100);
      const far = sampleTitan(360);
      assert.ok(far.maxRun <= 2);
      assert.equal(close.counts.titan_leap, 0, 'up close the Titan only smashes (0.75 s wind-up), never the 0.6 s leap');
      assert.ok(far.counts.titan_leap > far.counts.titan_smash);
    });

    // Exact titan_smash 0.75 s & 32 dmg
    const ts = new Zombie(0, 0, 'titan_boss', 1);
    const hpTarget = makeP(0);
    ts.beginHeavyAction('titan_smash');
    assert.equal(ts.actionDuration, 0.75);
    ts.updateHeavyAction(0.749, [hpTarget], { addShake() {} });
    assert.equal(hpTarget.hp, 200);
    ts.updateHeavyAction(0.002, [hpTarget], { addShake() {} });
    assert.equal(hpTarget.hp, 168);
  }

  // 2. Creeper Lord: creeping stalk slowing + swellScale pulsing, anti-repeat, exact 0.78s / 30 dmg, 3D rig
  {
    const clNear = new Zombie(210, 0, 'creeper_lord', 1);
    const clFar = new Zombie(500, 0, 'creeper_lord', 1);
    clNear.attackCooldown = 99;
    clFar.attackCooldown = 99;
    const player = makeP(0);
    const nearSpeeds = [];
    const farSpeeds = [];
    const swells = [];
    let maxDv = 0;
    let prevVx = clNear.vx;
    for (let i = 0; i < 40; i++) {
      clNear.update(DT, 0, player, [], null, [], [clNear], []);
      clFar.update(DT, 0, player, [], null, [], [clFar], []);
      maxDv = Math.max(maxDv, Math.abs(clNear.vx - prevVx));
      prevVx = clNear.vx;
      if (i >= 15) {
        nearSpeeds.push(Math.abs(clNear.vx));
        farSpeeds.push(Math.abs(clFar.vx));
        swells.push(clNear.swellScale);
      }
    }
    assert.ok(maxDv < 25);
    assert.ok(clNear.swellScale > 0.3 && Math.max(...swells) > Math.min(...swells), 'Creeper Lord swellScale pulses near blast range');
    assert.ok(Math.max(...nearSpeeds) < Math.max(...farSpeeds) * 0.9, 'Creeper Lord creeps slower near blast threshold');

    withSeededRandom(0x20304050, () => {
      const cb = new Zombie(190, 0, 'creeper_lord', 1);
      let prev = null;
      let run = 0;
      let maxRun = 0;
      for (let i = 0; i < 60; i++) {
        cb.actionPhase = 'idle';
        cb.attackCooldown = 0;
        cb.updateClanBossAI(190, player, null);
        run = cb.actionKind === prev ? run + 1 : 1;
        prev = cb.actionKind;
        if (run > maxRun) maxRun = run;
      }
      assert.ok(maxRun <= 2);
    });

    const cs = new Zombie(0, 0, 'creeper_lord', 1);
    const hpTarget = makeP(0);
    cs.beginHeavyAction('creeper_blast');
    assert.equal(cs.actionDuration, 0.78);
    cs.updateHeavyAction(0.779, [hpTarget], { addShake() {} });
    assert.equal(hpTarget.hp, 200);
    cs.updateHeavyAction(0.002, [hpTarget], { addShake() {} });
    assert.equal(hpTarget.hp, 170);

    const cRig = new CreeperLordRig3D();
    cRig.update({ animTimer: 0.5, swellScale: 0.85, flinchTimer: 0.14 });
    assert.ok(cRig.body.scale.x > 1.05, 'CreeperLordRig3D swells with swellScale');
    assert.ok(cRig.body.rotation.x < -0.1, 'CreeperLordRig3D recoils on flinchTimer');
    verifyDisposeHierarchyLocal(cRig.root, false);
  }

  // 3. Giant Cat: feline prowl + coilCharge pause, bouncy stride, anti-repeat, exact 0.58s / 32 dmg, 3D rig
  {
    const gc = new Zombie(360, 0, 'giant_cat', 1);
    gc.attackCooldown = 99;
    const player = makeP(0);
    let maxCoil = 0;
    let maxDv = 0;
    let prevVx = gc.vx;
    const speeds = [];
    for (let i = 0; i < 90; i++) {
      gc.update(DT, 0, player, [], null, [], [gc], []);
      maxDv = Math.max(maxDv, Math.abs(gc.vx - prevVx));
      prevVx = gc.vx;
      if (gc.coilCharge > maxCoil) maxCoil = gc.coilCharge;
      if (i >= 15) speeds.push(Math.abs(gc.vx));
    }
    assert.ok(maxDv < 45);
    assert.ok(maxCoil > 0.35, `Giant Cat builds coilCharge during prowl (max=${maxCoil.toFixed(2)})`);
    assert.ok(Math.min(...speeds) < Math.max(...speeds) * 0.5, 'Giant Cat slows during coil pause');

    withSeededRandom(0x30405060, () => {
      const gb = new Zombie(120, 0, 'giant_cat', 1);
      let prev = null;
      let run = 0;
      let maxRun = 0;
      for (let i = 0; i < 60; i++) {
        gb.actionPhase = 'idle';
        gb.attackCooldown = 0;
        gb.updateClanBossAI(120, player, null);
        run = gb.actionKind === prev ? run + 1 : 1;
        prev = gb.actionKind;
        if (run > maxRun) maxRun = run;
      }
      assert.ok(maxRun <= 2);
    });

    const gs = new Zombie(0, 0, 'giant_cat', 1);
    const hpTarget = makeP(0);
    gs.beginHeavyAction('cat_swipe');
    assert.equal(gs.actionDuration, 0.58);
    gs.updateHeavyAction(0.579, [hpTarget], { addShake() {} });
    assert.equal(hpTarget.hp, 200);
    gs.updateHeavyAction(0.002, [hpTarget], { addShake() {} });
    assert.equal(hpTarget.hp, 168);

    const gRig = new GiantCatRig3D();
    gRig.update({ animTimer: 0.4, coilCharge: 0, flinchTimer: 0 });
    const baseBodyY = gRig.body.position.y;
    gRig.update({ animTimer: 0.4, coilCharge: 0.9, flinchTimer: 0 });
    assert.ok(gRig.body.position.y < baseBodyY - 0.15, 'GiantCatRig3D crouches on coilCharge');
    gRig.update({ animTimer: 0.4, coilCharge: 0, flinchTimer: 0.14 });
    assert.ok(gRig.body.rotation.x < -0.1 && gRig.head.rotation.x < -0.15, 'GiantCatRig3D recoils on flinchTimer');
    verifyDisposeHierarchyLocal(gRig.root, false);
  }
});

test('M4 [DarkLord]: visual-only hover, grounded drawTelegraph, stun guard, dampVx, anti-repeat, 3D hover & teleport ring', () => {
  installGameFeel();
  const DT = 1 / 60;
  const lord = new DarkLord(300, 0);
  lord.actionCooldown = 99;
  const player = { x: 0, y: 0, z: 0, isDead: false, facing: 1, hp: 200, maxHp: 200, iFrames: 0, isRolling: false, isAwakened: false, takeDamage(a) { this.hp -= a; } };

  // 1. Visual-only hoverOffsetY < 0 while y === groundY strictly, plus eased walk velocity
  let prevVx = lord.vx;
  let maxDv = 0;
  for (let i = 0; i < 30; i++) {
    lord.update(DT, 0, player, [], null, [], [lord], []);
    assert.equal(lord.y, 0, 'DarkLord physics y must stay strictly grounded');
    maxDv = Math.max(maxDv, Math.abs(lord.vx - prevVx));
    prevVx = lord.vx;
  }
  assert.ok(lord.hoverOffsetY < -5, `DarkLord hoverOffsetY must lift visually (${lord.hoverOffsetY.toFixed(2)})`);
  assert.ok(maxDv < 25, `DarkLord walk velocity eases smoothly (max |Δv|=${maxDv.toFixed(2)})`);

  // 2. draw(recCtx) applies hover visually to renderer while drawTelegraph stays grounded (inside draw AND standalone)
  lord.state = 'blade_windup';
  lord.stateTimer = 0.15;
  const origRendererDraw = lord.renderer.draw;
  let renderedY = null;
  lord.renderer.draw = function spyDraw(ctx, state) {
    renderedY = state.y;
    return origRendererDraw.call(this, ctx, state);
  };
  try {
    const { ctx: drawCtx, rec: drawRec } = createRecordingCtx();
    lord.draw(drawCtx);
    assert.ok(renderedY < -5, `renderer.draw must receive visual hover y (${renderedY})`);
    assert.equal(lord.y, 0, 'lord.y must be restored after draw()');
    const bladeRectInside = drawRec.worldRects.find((r) => r.op === 'strokeRect' && r.w === 115 && r.h === 92);
    assert.ok(bladeRectInside && Math.abs(bladeRectInside.y - (-92)) < 1e-6, 'drawTelegraph inside draw() stays grounded');

    const { ctx: tpCtx, rec: tpRec } = createRecordingCtx();
    lord.drawTelegraph(tpCtx);
    const bladeRectStandalone = tpRec.worldRects.find((r) => r.op === 'strokeRect' && r.w === 115 && r.h === 92);
    assert.ok(bladeRectStandalone && Math.abs(bladeRectStandalone.y - (-92)) < 1e-6, 'standalone drawTelegraph stays grounded');
  } finally {
    lord.renderer.draw = origRendererDraw;
  }

  // 3. stunTimer > 0 keeps x === 0 & vx === 0
  const stunned = new DarkLord(0, 0);
  stunned.state = 'walk';
  stunned.stunTimer = 0.5;
  stunned.vx = 180;
  stunned.update(DT, 0, player, [], null, [], [stunned], []);
  assert.equal(stunned.x, 0);
  assert.equal(stunned.vx, 0);

  // 4. Range-aware anti-repeat chooseNextAttack + exact 0.22s blade_windup
  withSeededRandom(0x40506070, () => {
    for (const phase of [1, 2]) {
      const lb = new DarkLord(220, 0);
      lb.phase = phase;
      let prev = null;
      let run = 0;
      let maxRun = 0;
      for (let i = 0; i < 60; i++) {
        lb.state = 'idle';
        lb.chooseNextAttack(220, player);
        const key = lb.state === 'blade_windup' ? 'blade' : lb.state;
        run = key === prev ? run + 1 : 1;
        prev = key;
        if (run > maxRun) maxRun = run;
      }
      assert.ok(maxRun <= 2, `DarkLord P${phase} maxRun <= 2, got ${maxRun}`);
    }
  });

  const bl = new DarkLord(0, 0);
  bl.facing = 1;
  const hitP = { x: 40, y: 0, z: 0, isDead: false, facing: -1, hp: 200, maxHp: 200, iFrames: 0, isRolling: false, isAwakened: false, takeDamage(a) { this.hp -= a; } };
  // The first slash waits out the whole readable wind-up (0.22 s before the fight-sim pass).
  bl.startBladeCombo(hitP, { addZoomPunch() {}, addShake() {} });
  assert.ok(DARK_LORD_BLADE_WINDUP >= 0.35);
  bl.updateAI(DARK_LORD_BLADE_WINDUP - 0.001, 0, hitP, { addShake() {} }, []);
  assert.equal(hitP.hp, 200);
  bl.updateAI(0.002, 0, hitP, { addShake() {} }, []);
  assert.equal(hitP.hp, 174);

  // 5. 3D syncEnemyRigs3D hoverOffsetY & syncTelegraphs3D teleport ring
  const game = Object.create(Game3D.prototype);
  game.dynamicGroup = new THREE.Group();
  game.telegraphMeshes = new Map();
  game.telegraphMeshPool = [];
  game._scratchEntitySet = new Set();
  game.enemyRigs = new Map();
  game.dyingEnemyRigs = [];
  game.allyRigs = new Map();
  game.turretMeshes = new Map();
  game.sketchBlockMeshes = new Map();
  game.anvilMeshes = new Map();
  game.projectileMeshes = new Map();
  game.hazardMeshes = new Map();
  game.inkMeshes = new Map();
  game.voxelParticles = [];
  game.voxelParticlePool = [];
  game.floorSplats3D = [];
  game.floorSplatPool = [];
  game.creativeBlocks = [];
  game.creativeBlockPool = [];
  game.qualityTier = 0;
  game.camera2D = { addShake() {}, isHitstopped() { return false; } };
  game.stageManager = { theme: 'dark_core', stageTime: 0.4 };

  const prevZombies = waves.zombies;
  waves.zombies = [lord];
  try {
    lord.y = 0;
    lord.hoverOffsetY = -18;
    lord.state = 'teleport';
    lord.teleportTargetX = -220;
    game.syncEnemyRigs3D(DT);
    const dlRig = game.enemyRigs.get(lord);
    assert.ok(dlRig && dlRig.root.position.y > 0.25, '3D DarkLord rig lifts visually via hoverOffsetY');
    assert.equal(lord.y, 0, '3D sync keeps lord.y grounded');

    game.syncTelegraphs3D();
    const tpRing = game._teleportRings?.get(lord);
    assert.ok(tpRing && tpRing.visible && Math.abs(tpRing.position.x - to3DX(-220)) < 1e-4, '3D teleport ring renders at teleportTargetX');

    lord.state = 'idle';
    game.syncTelegraphs3D();
    assert.equal(game._teleportRings.has(lord), false);

    waves.zombies = [];
    game.syncTelegraphs3D();
    game.clearDynamic3DMeshes();
    assert.equal(game._teleportRings.size, 0);
    verifyDisposeHierarchyLocal(game.dynamicGroup, true);
  } finally {
    waves.zombies = prevZombies;
  }
});

test('M4 [KingOrange, H4C3R & LuckyOrb Untouched]: spacing, scan-drift, anti-repeat, flinch, commandXs 3D, LuckyOrb clean', () => {
  installGameFeel();
  const DT = 1 / 60;
  const player = { x: 0, y: 0, z: 0, isDead: false, facing: 1, hp: 200, maxHp: 200, iFrames: 0, isRolling: false, isAwakened: false, takeDamage() {} };

  // 1. KingOrange: poised ~230 px hold, low-rate dampVx, FACING_DEADZONE, flinch, anti-repeat, 3D commandXs
  const ko = new KingOrange(450, 0);
  ko.actionCooldown = 99;
  let koMaxDv = 0;
  let koPrevVx = ko.vx;
  for (let i = 0; i < 120; i++) {
    ko.update(DT, 0, player, [], null, [], [ko], []);
    koMaxDv = Math.max(koMaxDv, Math.abs(ko.vx - koPrevVx));
    koPrevVx = ko.vx;
  }
  assert.ok(koMaxDv < 20, `KingOrange eases smoothly (max |Δv|=${koMaxDv.toFixed(2)})`);
  assert.ok(Math.abs(ko.x) >= 190 && Math.abs(ko.x) <= 265, `KingOrange holds ~230 px band (x=${ko.x.toFixed(1)})`);

  // FACING_DEADZONE
  ko.x = 100;
  ko.facing = 1;
  ko.update(DT, 0, { ...player, x: 95 }, [], null, [], [ko], []);
  assert.equal(ko.facing, 1);

  // Heavy flinch in idle hold band
  const koFlinch = new KingOrange(230, 0);
  koFlinch.actionCooldown = 99;
  const koStart = koFlinch.x;
  koFlinch.takeDamage(80, 1, 500, true);
  assert.ok(koFlinch.flinchTimer > 0);
  for (let i = 0; i < 10; i++) koFlinch.update(DT, 0, player, [], null, [], [koFlinch], []);
  assert.ok(koFlinch.x - koStart > 5);

  withSeededRandom(0x50607080, () => {
    for (const phase of [1, 2, 3]) {
      const kb = new KingOrange(230, 0);
      kb.phase = phase;
      let prev = null;
      let run = 0;
      let maxRun = 0;
      for (let i = 0; i < 60; i++) {
        kb.state = 'idle';
        kb.chooseAttack(player);
        run = kb.state === prev ? run + 1 : 1;
        prev = kb.state;
        if (run > maxRun) maxRun = run;
      }
      assert.ok(maxRun <= 2, `KingOrange P${phase} maxRun <= 2, got ${maxRun}`);
    }
  });

  // 3D commandXs multi-ring telegraphs
  const game = Object.create(Game3D.prototype);
  game.dynamicGroup = new THREE.Group();
  game.telegraphMeshes = new Map();
  game.telegraphMeshPool = [];
  game._scratchEntitySet = new Set();
  game.enemyRigs = new Map();
  game.dyingEnemyRigs = [];
  game.allyRigs = new Map();
  game.turretMeshes = new Map();
  game.sketchBlockMeshes = new Map();
  game.anvilMeshes = new Map();
  game.projectileMeshes = new Map();
  game.hazardMeshes = new Map();
  game.inkMeshes = new Map();
  game.voxelParticles = [];
  game.voxelParticlePool = [];
  game.floorSplats3D = [];
  game.floorSplatPool = [];
  game.creativeBlocks = [];
  game.creativeBlockPool = [];
  game.stageManager = { stageTime: 0.4 };
  const prevZ = waves.zombies;
  waves.zombies = [ko];
  try {
    ko.state = 'command_windup';
    ko.commandXs = [100, 245];
    game.syncTelegraphs3D();
    const primary = game.telegraphMeshes.get(ko);
    const extras = game._extraTelegraphMeshes?.get(ko);
    assert.ok(primary && Math.abs(primary.position.x - to3DX(100)) < 1e-4);
    assert.equal(extras?.length, 1);
    assert.ok(extras[0].visible && Math.abs(extras[0].position.x - to3DX(245)) < 1e-4);
    waves.zombies = [];
    game.syncTelegraphs3D();
    game.clearDynamic3DMeshes();
    verifyDisposeHierarchyLocal(game.dynamicGroup, true);
  } finally {
    waves.zombies = prevZ;
  }

  // 2. H4C3R: digital scan-drift (stridePulse + dampVx), deadzone, 0 camera.focusOn in idle, P1/P2 anti-repeat, flinch
  const h = new H4C3R(520, 0);
  h.actionCooldown = 99;
  let focusCalls = 0;
  const camSpy = { focusOn() { focusCalls++; }, addShake() {}, addZoomPunch() {} };
  let hMaxDv = 0;
  let hPrevVx = h.vx;
  const hSpeeds = [];
  for (let i = 0; i < 60; i++) {
    h.update(DT, 0, player, [], camSpy, [], [h], []);
    hMaxDv = Math.max(hMaxDv, Math.abs(h.vx - hPrevVx));
    hPrevVx = h.vx;
    if (i >= 15) hSpeeds.push(Math.abs(h.vx));
  }
  assert.equal(focusCalls, 0, 'H4C3R idle must make 0 camera.focusOn calls');
  assert.ok(hMaxDv < 35);
  assert.ok(Math.max(...hSpeeds) / Math.min(...hSpeeds) > 1.25, 'H4C3R scan-drift pulses speed');

  const hFlinch = new H4C3R(220, 0);
  hFlinch.actionCooldown = 99;
  const hStart = hFlinch.x;
  hFlinch.takeDamage(80, 1, 500, true);
  for (let i = 0; i < 10; i++) hFlinch.update(DT, 0, player, [], camSpy, [], [hFlinch], []);
  assert.ok(hFlinch.x - hStart > 5);

  withSeededRandom(0x60708090, () => {
    for (const phase of [1, 2, 3]) {
      const hb = new H4C3R(260, 0);
      hb.phase = phase;
      let prev = null;
      let run = 0;
      let maxRun = 0;
      for (let i = 0; i < 60; i++) {
        hb.state = 'idle';
        hb.chooseNextAttack(player, camSpy);
        run = hb.state === prev ? run + 1 : 1;
        prev = hb.state;
        if (run > maxRun) maxRun = run;
      }
      assert.ok(maxRun <= 2, `H4C3R P${phase} maxRun <= 2, got ${maxRun}`);
    }
  });

  // 3. LuckyOrb untouched
  assert.equal(Object.hasOwn(LuckyOrb.prototype, '_bossMotionInstalled'), false);
  assert.equal(LuckyOrb.prototype._bossMotionInstalled, undefined);
  const orb = new LuckyOrb(200, 0);
  orb.startRoll({ x: 0, y: 0 });
  assert.equal(orb.state, 'roll_windup');
  assert.equal(orb.stateDuration, 0.68);
});

test('M4 [3D Boss Weighted Yaw, Z-Depth Easing & Core Byte Budget]: BOSS_WEIGHT_TURN_RATES, BOSS_HIT_DEPTH = 220, and the core byte budget', () => {
  assert.equal(BOSS_HIT_DEPTH, 220);

  const game = Object.create(Game3D.prototype);
  game.dynamicGroup = new THREE.Group();
  game.telegraphMeshes = new Map();
  game.telegraphMeshPool = [];
  game._scratchEntitySet = new Set();
  game.enemyRigs = new Map();
  game.dyingEnemyRigs = [];
  game.allyRigs = new Map();
  game.turretMeshes = new Map();
  game.sketchBlockMeshes = new Map();
  game.anvilMeshes = new Map();
  game.projectileMeshes = new Map();
  game.hazardMeshes = new Map();
  game.inkMeshes = new Map();
  game.voxelParticles = [];
  game.voxelParticlePool = [];
  game.floorSplats3D = [];
  game.floorSplatPool = [];
  game.creativeBlocks = [];
  game.creativeBlockPool = [];
  game.qualityTier = 0;
  game.groundY = 0;
  game.groundHoles = [];
  game.getAllActivePlatforms = () => [];
  game.isPointInGroundHole3D = () => false;
  game.camera2D = { addShake() {}, isHitstopped() { return false; } };
  game.stageManager = { theme: 'overworld', lavaHazards: [], stageTime: 0.4 };
  game.player = { x: 0, y: 0, z: 300 };

  const warden = new WardenBoss(100, 0);
  const lord = new DarkLord(100, 0);
  const creaking = new CreakingBoss(220, 0);
  warden.facing = -1;
  lord.facing = -1;
  warden.z = 0;
  warden.vz = 0;
  creaking.isObserved = true;
  creaking.actionKind = 'creaking_statue';
  creaking.facing = -1;
  creaking.z = 0;
  creaking.vz = 80;

  const prevZ = waves.zombies;
  waves.zombies = [warden, lord, creaking];
  try {
    game.syncEnemyRigs3D(1 / 60);
    const wRig = game.enemyRigs.get(warden);
    const dRig = game.enemyRigs.get(lord);
    const cRig = game.enemyRigs.get(creaking);
    const initYaw = facingYaw(-1);
    assert.equal(wRig._yaw, initYaw);
    assert.equal(dRig._yaw, initYaw);

    // Flip all three to +1; DarkLord (rate 15) must turn faster than Warden (rate 7.5), Creaking statue frozen
    warden.facing = 1;
    lord.facing = 1;
    creaking.facing = 1;
    game.syncEnemyRigs3D(1 / 60);
    const wStep = Math.abs(wRig._yaw - initYaw);
    const dStep = Math.abs(dRig._yaw - initYaw);
    assert.ok(dStep > wStep * 1.4, `DarkLord turn (${dStep.toFixed(4)}) must outpace Warden (${wStep.toFixed(4)})`);
    assert.equal(cRig._yaw, initYaw, 'Creaking statue yaw remains frozen');

    // Boss Z-depth easing (not instant snap) & Creaking statue vz = 0
    game.updateEnemies3DMovement(1 / 60);
    assert.ok(warden.vz > 0 && warden.vz < 50, `Warden vz must ease smoothly (got ${warden.vz.toFixed(2)})`);
    assert.equal(creaking.vz, 0);
    assert.equal(creaking.z, 0);

    waves.zombies = [];
    game.clearDynamic3DMeshes();
    verifyDisposeHierarchyLocal(game.dynamicGroup, true);
  } finally {
    waves.zombies = prevZ;
  }

  // Core byte budget check: index.html + css/style.css + all js/**/*.js stay under 500,000
  const walkJs = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (
    e.isDirectory() ? walkJs(join(dir, e.name)) : (e.name.endsWith('.js') ? [join(dir, e.name)] : [])
  ));
  const totalBytes = ['index.html', 'css/style.css', ...walkJs('js')].reduce((s, f) => s + statSync(f).size, 0);
  assert.ok(totalBytes < 500000, `core is ${totalBytes} bytes`);
});

// ============================================================================
// Milestone M5 Tests — Secret Bosses (HerobrineBoss & VictimBoss)
// ============================================================================

test('M5 [HerobrineBoss]: locked blinkTargetX, R2 glitch-step, stare pause, dampVx, no-snap flinch, anti-repeat, 2D arrival tell & fairness', () => {
  const DT = 1 / 60;
  const makeP = (x = 0) => ({ x, y: 0, z: 0, facing: 1, isDead: false, iFrames: 0, isRolling: false, isAwakened: false, takeDamage() {} });

  // 1. startBlinkStrike locks blinkTargetX on frame 1 even if player moves 200 px during windup
  const hb = new HerobrineBoss(-200, 0);
  const p = makeP(180);
  hb.startBlinkStrike(p, null);
  const lockedX = hb.blinkTargetX;
  assert.equal(lockedX, 104);

  // 2D draw during blink_windup emits arrival tell at blinkTargetX
  {
    const { ctx, rec } = createRecordingCtx();
    hb.draw(ctx, false);
    assert.equal(rec.saveCount, rec.restoreCount);
    assert.equal(rec.filterSets, 0);
    const arrivalRects = rec.worldRects.filter((r) => Math.abs((r.x + r.w * 0.5) - lockedX) < 4 && r.h <= 8);
    assert.ok(arrivalRects.length >= 1, 'Herobrine blink_windup draw emits arrival reticle at blinkTargetX');
  }

  p.x = 380; // move +200 px mid-windup
  while (hb.state === 'blink_windup') {
    hb.update(DT, 0, p, [], null);
  }
  assert.equal(hb.state, 'blink_strike');
  assert.ok(Math.abs(hb.x - lockedX) < 1e-6, `Herobrine must arrive at locked blinkTargetX (${lockedX}), got ${hb.x}`);

  // 2. Idle glitch-step R2 invariants (>= 130 px clearance, wall clamp, faces player, 0 contact dmg)
  let dmgCalls = 0;
  const stepP = { x: 0, y: 0, z: 0, facing: 1, isDead: false, iFrames: 0, takeDamage() { dmgCalls++; } };
  const gs = new HerobrineBoss(640, 0);
  gs.actionCooldown = 99;
  gs._stareCooldown = 99;
  gs._glitchStepCooldown = 0;
  gs.update(DT, 0, stepP, [], null);
  assert.ok(gs.afterimageAlpha > 0);
  assert.ok(Math.abs(gs.x - stepP.x) >= 130, `clearance >= 130, got ${Math.abs(gs.x - stepP.x)}`);
  assert.ok(gs.x >= -950 + 64 && gs.x <= 950 - 64);
  assert.equal(gs.facing, stepP.x >= gs.x ? 1 : -1);
  assert.equal(dmgCalls, 0);

  const wallGs = new HerobrineBoss(-100, 0);
  wallGs.actionCooldown = 99;
  wallGs._stareCooldown = 99;
  wallGs._glitchStepCooldown = 0;
  const wallP = { x: -850, y: 0, z: 0, facing: 1, isDead: false, iFrames: 0, takeDamage() { dmgCalls++; } };
  wallGs.update(DT, 0, wallP, [], null);
  assert.ok(Math.abs(wallGs.x - (-850)) >= 130);
  assert.ok(wallGs.x >= -950 + 64 && wallGs.x <= 950 - 64);
  assert.equal(wallGs.facing, wallP.x >= wallGs.x ? 1 : -1);
  assert.equal(dmgCalls, 0);

  // 3. Stare pause, dampVx drift, FACING_DEADZONE & overhead hold
  const st = new HerobrineBoss(200, 0);
  st.actionCooldown = 99;
  st._stareCooldown = 0;
  st._glitchStepCooldown = 99;
  st.vx = 140;
  st.update(DT, 0, makeP(0), [], null);
  assert.ok(st._starePauseTimer > 0, 'idle stare pause activates');

  const dr = new HerobrineBoss(600, 0);
  dr.actionCooldown = 99;
  dr._stareCooldown = 99;
  dr._glitchStepCooldown = 99;
  let maxDv = 0;
  let prevVx = dr.vx;
  for (let i = 0; i < 40; i++) {
    dr.update(DT, 0, makeP(0), [], null);
    maxDv = Math.max(maxDv, Math.abs(dr.vx - prevVx));
    prevVx = dr.vx;
  }
  assert.ok(maxDv < 35, `Herobrine drift eases smoothly (max |Δv|=${maxDv.toFixed(2)})`);

  dr.x = 100;
  dr.facing = 1;
  dr.update(DT, 0, { ...makeP(95), y: 0 }, [], null);
  assert.equal(dr.facing, 1, 'FACING_DEADZONE holds facing');
  dr.update(DT, 0, { ...makeP(92), y: -120 }, [], null);
  assert.equal(dr.facing, 1, 'overhead hold preserves facing');

  // 4. takeDamage: 0 direct x snap on hit frame, eased flinch over subsequent idle frames, active protection
  const hf = new HerobrineBoss(180, 0);
  hf.actionCooldown = 99;
  hf._stareCooldown = 99;
  hf._glitchStepCooldown = 99;
  hf.takeDamage(90, 1, 550, true);
  assert.equal(hf.x, 180, 'takeDamage must NOT directly snap Herobrine x');
  assert.ok(hf.flinchTimer > 0);
  for (let i = 0; i < 10; i++) hf.update(DT, 0, makeP(0), [], null);
  assert.ok(hf.x - 180 > 3.5, `flinch recoil moves smoothly over idle frames (Δx=${(hf.x - 180).toFixed(2)})`);

  hf.state = 'blink_strike';
  hf._flinchCooldown = 0;
  hf.flinchTimer = 0;
  hf.takeDamage(120, 1, 700, true);
  assert.equal(hf.state, 'blink_strike');
  assert.equal(hf.flinchTimer, 0);

  // 5. Range-aware anti-repeat & fairness parity (20/26, 19/25, 14/18)
  withSeededRandom(0x708090a0, () => {
    const sampleHero = (dx) => {
      const b = new HerobrineBoss(dx, 0);
      const counts = { blink_windup: 0, pillars_windup: 0, bolts_cast: 0 };
      let prev = null;
      let run = 0;
      let maxRun = 0;
      for (let i = 0; i < 60; i++) {
        b.state = 'idle';
        b.x = dx;
        b.actionCooldown = 0;
        b._stareCooldown = 99;
        b._glitchStepCooldown = 99;
        b.updateAI(0.016, makeP(0), null);
        counts[b.state]++;
        run = b.state === prev ? run + 1 : 1;
        prev = b.state;
        if (run > maxRun) maxRun = run;
      }
      return { counts, maxRun };
    };
    const close = sampleHero(120);
    const far = sampleHero(450);
    assert.ok(close.maxRun <= 2 && far.maxRun <= 2);
    assert.ok(close.counts.pillars_windup > close.counts.blink_windup);
    assert.ok(far.counts.blink_windup > far.counts.pillars_windup);
  });

  for (const [phase, exp] of [[1, { blinkW: 0.58, pilW: 0.78, blinkD: 20, pilD: 19, boltD: 14 }], [2, { blinkW: 0.45, pilW: 0.62, blinkD: 26, pilD: 25, boltD: 18 }]]) {
    const fb = new HerobrineBoss(100, 0);
    fb.phase = phase;
    let lastDmg = 0;
    const fp = { x: 100, y: 0, z: 0, facing: 1, isDead: false, iFrames: 0, isRolling: false, isAwakened: false, takeDamage(a) { lastDmg = a; } };
    fb.startBlinkStrike(fp, null);
    assert.ok(fb.stateDuration >= exp.blinkW);
    fb.state = 'blink_strike';
    fb.x = 100;
    fb.stateTimer = 0.22;
    fb.attackHit = false;
    lastDmg = 0;
    fb.updateAI(0.01, fp, null);
    assert.equal(lastDmg, exp.blinkD);

    fb.startLightningPillars(fp, null);
    assert.ok(fb.stateDuration >= exp.pilW);
    lastDmg = 0;
    fb.resolveLightningPillars(fp, null);
    assert.equal(lastDmg, exp.pilD);

    const origSpawnDart = projectiles.spawnViraDart;
    const dartDmgs = [];
    projectiles.spawnViraDart = (_x, _y, _vx, _vy, dmg) => dartDmgs.push(dmg);
    try {
      fb.startEnderBolts(fp, null);
      assert.ok(fb.stateDuration >= 0.45);
      // The bolts leave his hand no sooner than 0.3 s into the cast.
      const releaseAt = HEROBRINE_BOLT_CAST - HEROBRINE_BOLT_RELEASE;
      assert.ok(releaseAt >= 0.3);
      fb.updateAI(releaseAt - 0.01, fp, null);
      assert.equal(dartDmgs.length, 0, 'no bolts before the release point');
      fb.updateAI(0.02, fp, null);
      assert.ok(dartDmgs.length >= 3 && dartDmgs.every((d) => d === exp.boltD));
    } finally {
      projectiles.spawnViraDart = origSpawnDart;
    }
  }

  // 6. 2D draw save/restore balance across all states & crowded modes
  for (const crowded of [false, true]) {
    for (const st of ['idle', 'blink_windup', 'blink_strike', 'pillars_windup', 'pillars_active', 'bolts_cast', 'recovery', 'phase_shift']) {
      hb.state = st;
      hb.afterimageAlpha = 0.6;
      const { ctx, rec } = createRecordingCtx();
      hb.draw(ctx, crowded);
      assert.equal(rec.saveCount, rec.restoreCount, `Herobrine save/restore mismatch in ${st}`);
      assert.equal(rec.filterSets, 0);
    }
  }
});

test('M5 [VictimBoss & Secret Boss 3D Telegraphs]: pacing, clone back-step, no-snap flinch, anti-repeat, 2D draw & 3D multi-ring/beacon/box telegraphs', () => {
  const DT = 1 / 60;
  const makeP = (x = 0) => ({ x, y: 0, z: 0, facing: 1, isDead: false, iFrames: 0, isRolling: false, isAwakened: false, takeDamage() {} });

  // 1. Poised ~240 px pacing & smooth dampVx
  const vb = new VictimBoss(450, 0);
  vb.actionCooldown = 99;
  let maxDv = 0;
  let prevVx = vb.vx;
  for (let i = 0; i < 120; i++) {
    vb.update(DT, 0, makeP(0), [], null);
    maxDv = Math.max(maxDv, Math.abs(vb.vx - prevVx));
    prevVx = vb.vx;
  }
  assert.ok(maxDv < 30, `Victim pacing eases smoothly (max |Δv|=${maxDv.toFixed(2)})`);
  assert.ok(Math.abs(vb.x) >= 170 && Math.abs(vb.x) <= 290, `Victim holds ~240 px band (x=${vb.x.toFixed(1)})`);

  // 2. clone_cast tactical back-step + FACING_DEADZONE + overhead hold
  vb.facing = -1;
  vb.vx = 0;
  vb.startCloneSwarm(makeP(0), null);
  assert.equal(vb.stateDuration, 0.52);
  vb.updateAI(0.05, makeP(0), null);
  assert.ok(vb.vx > 0, `Victim clone_cast steps back opposite facing (-facing), got vx=${vb.vx.toFixed(1)}`);

  vb.state = 'idle';
  vb.x = 100;
  vb.facing = 1;
  vb.update(DT, 0, { ...makeP(95), y: 0 }, [], null);
  assert.equal(vb.facing, 1);
  vb.update(DT, 0, { ...makeP(92), y: -120 }, [], null);
  assert.equal(vb.facing, 1);

  // 3. takeDamage: 0 direct x snap on hit frame, eased flinch recoil over idle frames
  const vf = new VictimBoss(220, 0);
  vf.actionCooldown = 99;
  vf.takeDamage(90, 1, 550, true);
  assert.equal(vf.x, 220, 'takeDamage must NOT directly snap Victim x');
  assert.ok(vf.flinchTimer > 0);
  for (let i = 0; i < 10; i++) vf.update(DT, 0, makeP(0), [], null);
  assert.ok(vf.x - 220 > 3.5, `Victim flinch recoil moves smoothly (Δx=${(vf.x - 220).toFixed(2)})`);

  // 4. Range-aware anti-repeat + fairness parity + 2D draw balance
  withSeededRandom(0x8090a0b0, () => {
    const sampleVictim = (dx) => {
      const b = new VictimBoss(dx, 0);
      const counts = { clone_cast: 0, lasso_windup: 0, box_crush_windup: 0 };
      let prev = null;
      let run = 0;
      let maxRun = 0;
      for (let i = 0; i < 60; i++) {
        b.state = 'idle';
        b.x = dx;
        b.actionCooldown = 0;
        b.updateAI(0.016, makeP(0), null);
        counts[b.state]++;
        run = b.state === prev ? run + 1 : 1;
        prev = b.state;
        if (run > maxRun) maxRun = run;
      }
      return { counts, maxRun };
    };
    const close = sampleVictim(120);
    const far = sampleVictim(380);
    assert.ok(close.maxRun <= 2 && far.maxRun <= 2);
    assert.ok(close.counts.box_crush_windup > close.counts.lasso_windup);
    assert.ok(far.counts.lasso_windup > far.counts.box_crush_windup);
  });

  for (const [phase, exp] of [[1, { lassoW: 0.74, lassoD: 16, boxW: 0.72, boxD: 22 }], [2, { lassoW: 0.58, lassoD: 22, boxW: 0.58, boxD: 28 }]]) {
    const fv = new VictimBoss(100, 0);
    fv.phase = phase;
    let lastDmg = 0;
    const fp = { x: 100, y: 0, z: 0, facing: 1, isDead: false, iFrames: 0, isRolling: false, isAwakened: false, takeDamage(a) { lastDmg = a; } };
    fv.startPauseLasso(fp, null);
    assert.ok(fv.stateDuration >= exp.lassoW);
    fv.stateTimer = 0.01;
    lastDmg = 0;
    fv.updateAI(0.02, fp, null);
    assert.equal(lastDmg, exp.lassoD);

    fv.startBoxCrush(fp, null);
    assert.ok(fv.stateDuration >= exp.boxW);
    fv.state = 'box_crush_active';
    fv.stateDuration = 0.42;
    fv.stateTimer = 0.1;
    fv.attackHit = false;
    lastDmg = 0;
    fv.updateAI(0.02, fp, null);
    assert.equal(lastDmg, exp.boxD);
  }

  for (const crowded of [false, true]) {
    for (const st of ['idle', 'clone_cast', 'lasso_windup', 'lasso_snap', 'box_crush_windup', 'box_crush_active', 'recovery', 'phase_shift']) {
      vb.state = st;
      const { ctx, rec } = createRecordingCtx();
      vb.draw(ctx, crowded);
      assert.equal(rec.saveCount, rec.restoreCount, `Victim save/restore mismatch in ${st}`);
      assert.equal(rec.filterSets, 0);
      if (crowded) assert.equal(rec.nonZeroShadowBlur, 0);
    }
  }

  // 5. 3D Game3D.syncTelegraphs3D for Herobrine & Victim
  const game = Object.create(Game3D.prototype);
  game.dynamicGroup = new THREE.Group();
  game.telegraphMeshes = new Map();
  game.telegraphMeshPool = [];
  game._scratchEntitySet = new Set();
  game.enemyRigs = new Map();
  game.dyingEnemyRigs = [];
  game.allyRigs = new Map();
  game.turretMeshes = new Map();
  game.sketchBlockMeshes = new Map();
  game.anvilMeshes = new Map();
  game.projectileMeshes = new Map();
  game.hazardMeshes = new Map();
  game.inkMeshes = new Map();
  game.voxelParticles = [];
  game.voxelParticlePool = [];
  game.floorSplats3D = [];
  game.floorSplatPool = [];
  game.creativeBlocks = [];
  game.creativeBlockPool = [];
  game.stageManager = { stageTime: 0.4 };

  const hb3d = new HerobrineBoss(-200, 0);
  const vb3d = new VictimBoss(220, 0);
  const prevZ = waves.zombies;
  waves.zombies = [hb3d, vb3d];

  try {
    // Herobrine pillars_windup (3 rings) & Victim lasso_windup
    hb3d.startLightningPillars({ x: -80, y: 0, facing: 1 }, null);
    vb3d.startPauseLasso({ x: 140, y: 0, facing: -1 }, null);
    game.syncTelegraphs3D();

    const pRing = game.telegraphMeshes.get(hb3d);
    const pExtras = game._extraTelegraphMeshes?.get(hb3d);
    assert.ok(pRing && Math.abs(pRing.position.x - to3DX(hb3d.pillarXs[0])) < 1e-4);
    assert.equal(pExtras?.length, 2);
    assert.ok(pExtras[0].visible && Math.abs(pExtras[0].position.x - to3DX(hb3d.pillarXs[1])) < 1e-4);
    assert.ok(pExtras[1].visible && Math.abs(pExtras[1].position.x - to3DX(hb3d.pillarXs[2])) < 1e-4);

    const lRing = game.telegraphMeshes.get(vb3d);
    assert.ok(lRing && Math.abs(lRing.position.x - to3DX(vb3d.lassoTargetX)) < 1e-4);

    // Herobrine blink_windup (ring + arrival beacon at blinkTargetX) & Victim box_crush_windup (3 rings)
    hb3d.startBlinkStrike({ x: 40, y: 0, facing: 1 }, null);
    vb3d.startBoxCrush({ x: 220, y: 0, facing: -1 }, null);
    game.syncTelegraphs3D();

    const bRing = game.telegraphMeshes.get(hb3d);
    const bBeacon = game._arrivalBeacons?.get(hb3d);
    assert.ok(bRing && Math.abs(bRing.position.x - to3DX(hb3d.blinkTargetX)) < 1e-4);
    assert.ok(bBeacon && bBeacon.visible && Math.abs(bBeacon.position.x - to3DX(hb3d.blinkTargetX)) < 1e-4);

    const boxRing = game.telegraphMeshes.get(vb3d);
    const boxExtras = game._extraTelegraphMeshes?.get(vb3d);
    assert.ok(boxRing && Math.abs(boxRing.position.x - to3DX(vb3d.x)) < 1e-4);
    assert.equal(boxExtras?.length, 2);
    assert.ok(boxExtras[0].visible && Math.abs(boxExtras[0].position.x - to3DX(vb3d.x - 165)) < 1e-4);
    assert.ok(boxExtras[1].visible && Math.abs(boxExtras[1].position.x - to3DX(vb3d.x + 165)) < 1e-4);

    // Herobrine idle glitch-step ghost
    hb3d.state = 'idle';
    hb3d.afterimageX = -340;
    hb3d.afterimageY = 0;
    hb3d.afterimageAlpha = 0.65;
    game.syncTelegraphs3D();
    const hGhost = game._afterimageGhosts?.get(hb3d);
    assert.ok(hGhost && hGhost.visible && Math.abs(hGhost.position.x - to3DX(-340)) < 1e-4);

    waves.zombies = [];
    game.syncTelegraphs3D();
    game.clearDynamic3DMeshes();
    assert.equal(game.telegraphMeshes.size, 0);
    assert.equal(game._extraTelegraphMeshes.size, 0);
    assert.equal(game._arrivalBeacons.size, 0);
    assert.equal(game._afterimageGhosts.size, 0);
    verifyDisposeHierarchyLocal(game.dynamicGroup, true);
  } finally {
    waves.zombies = prevZ;
  }
});

test('M6 [Trajectory Separability]: bosses exhibit distinct quantitative signatures under identical scenario', () => {
  installBossMotion({ ZombieClass: Zombie, DarkLordClass: DarkLord, KingOrangeClass: KingOrange, H4C3RClass: H4C3R });
  const DT = 1 / 60;
  const makeP = (x, facing = 1, vx = 0) => ({
    x, y: 0, z: 0, vx, vy: 0, facing,
    isDead: false, groundY: 0, action: 'idle'
  });

  withSeededRandom(0x60606060, () => {
    // 1. MutatedEnderman: stride pulse variance > 1.25 at mid-range + far glitch-step afterimage
    const me = new MutatedEndermanBoss(320, 0);
    me.actionCooldown = 99;
    me._stareCooldown = 99;
    me._glitchStepCooldown = 99;
    const meV = [];
    for (let i = 0; i < 60; i++) {
      me.x = 320;
      me.update(DT, 0, makeP(0, -1), [], null);
      meV.push(Math.abs(me.vx));
    }
    const meRatio = Math.max(...meV.slice(15)) / Math.max(1, Math.min(...meV.slice(15)));
    assert.ok(meRatio > 1.25, `MutatedEnderman stride ratio=${meRatio.toFixed(2)}`);
    me.x = 640;
    me._glitchStepCooldown = 0;
    me.update(DT, 0, makeP(0, -1), [], null);
    assert.ok(me.afterimageAlpha > 0, 'MutatedEnderman triggers far glitch-step afterimage');

    // 2. Warden: acoustic tracking lags behind silent teleport until periodic sniffing pause
    const wd = new WardenBoss(320, 0);
    wd.actionCooldown = 99;
    wd.update(DT, 0, makeP(0, -1, 220), [], null);
    const heardNoise = wd.lastNoiseX;
    let sawSniff = false;
    for (let i = 0; i < 280; i++) {
      wd.update(DT, 0, makeP(620, -1, 0), [], null);
      if (wd.sniffing) sawSniff = true;
    }
    assert.ok(Math.abs(heardNoise) < 50, `Warden initially heard noise near 0, got ${heardNoise}`);
    assert.ok(sawSniff, 'Warden enters periodic sniffing pause');

    // 3. Creaking: statue freeze (vx===0, facing locked) when observed vs ratchet bursts when unobserved
    const cr = new CreakingBoss(320, 0);
    cr.actionCooldown = 99;
    cr.facing = -1;
    cr.update(DT, 0, makeP(420, -1), [], null); // player at 420 facing left looks at cr@320
    assert.equal(cr.vx, 0);
    assert.equal(cr.facing, -1, 'Creaking observed locks facing');
    const crBurstSpeeds = [];
    for (let i = 0; i < 60; i++) {
      cr.x = 320;
      cr.update(DT, 0, makeP(420, 1), [], null); // player looks away
      crBurstSpeeds.push(Math.abs(cr.vx));
    }
    const crRatio = Math.max(...crBurstSpeeds) / Math.max(1, Math.min(...crBurstSpeeds));
    assert.ok(crRatio > 1.5, `Creaking unobserved ratchet ratio=${crRatio.toFixed(2)}`);

    // 4. EnderDragon: non-zero hoverAltitude + recovery perchBlend > 0.5
    const ed = new EnderDragonBoss(320, 0);
    ed.startSwoop({ x: 0, y: 0, facing: 1 }, null);
    for (let i = 0; i < 25; i++) ed.update(DT, 0, makeP(0, 1), [], null);
    assert.ok(ed.hoverAltitude > 90, `EnderDragon swoop_windup altitude=${ed.hoverAltitude}`);
    ed.recover(0.8);
    for (let i = 0; i < 20; i++) ed.update(DT, 0, makeP(0, 1), [], null);
    assert.ok(ed.perchBlend > 0.5, `EnderDragon recovery perchBlend=${ed.perchBlend}`);

    // 5. Mercenary 4 roles from identical start (180 px): Ballista > Hazard > Agent > Primal
    const roles = ['mercenary_ballista', 'mercenary_hazard', 'mercenary_agent', 'mercenary_primal'];
    const mercs = roles.map((r) => {
      const m = new MercenaryBoss(180, 0, r);
      m.actionCooldown = 99;
      return m;
    });
    const player = makeP(0, 1);
    for (let i = 0; i < 180; i++) {
      for (const m of mercs) m.update(DT, 0, player, mercs, null);
    }
    const dBal = Math.abs(mercs[0].x - player.x);
    const dHaz = Math.abs(mercs[1].x - player.x);
    const dAge = Math.abs(mercs[2].x - player.x);
    const dPri = Math.abs(mercs[3].x - player.x);
    assert.ok(dBal > dHaz && dHaz > dAge && dAge > dPri, `Mercenary ordering Bal(${dBal.toFixed(0)}) > Haz(${dHaz.toFixed(0)}) > Age(${dAge.toFixed(0)}) > Pri(${dPri.toFixed(0)})`);

    // 6. DarkLord: visual hoverOffsetY < 0 while physics y === groundY
    const dl = new DarkLord(320, 0);
    dl.actionCooldown = 99;
    for (let i = 0; i < 20; i++) dl.update(DT, 0, player, [], null);
    assert.ok(dl.hoverOffsetY < 0, `DarkLord hoverOffsetY=${dl.hoverOffsetY}`);
    assert.equal(dl.y, dl.groundY, 'DarkLord y remains strictly grounded');

    // 7. KingOrange: poised mid-range hold (~230 px)
    const ko = new KingOrange(320, 0);
    ko.actionCooldown = 99;
    for (let i = 0; i < 180; i++) {
      ko.update(DT, 0, player, [], null);
      ko.applyPhysics(DT);
    }
    const koDist = Math.abs(ko.x - player.x);
    assert.ok(koDist >= 170 && koDist <= 280, `KingOrange poised hold=${koDist.toFixed(1)}`);

    // 8. HerobrineBoss: locks blinkTargetX on windup frame 1 & triggers idle glitch-step
    const hb = new HerobrineBoss(450, 0);
    hb._stareCooldown = 99;
    hb._starePauseTimer = 0;
    hb._glitchStepCooldown = 0;
    hb.actionCooldown = 99;
    hb.update(DT, 0, player, [], null);
    assert.ok(hb.afterimageAlpha > 0, 'Herobrine far idle glitch-step sets afterimageAlpha > 0');
    hb.startBlinkStrike({ x: 80, y: 0, facing: 1 }, null);
    const lockedTarget = hb.blinkTargetX;
    hb.update(DT, 0, { x: 350, y: 0, facing: -1 }, [], null);
    assert.equal(hb.blinkTargetX, lockedTarget, 'Herobrine blinkTargetX locked during windup');

    // 9. VictimBoss: poised ~240 px executive spacing
    const vb = new VictimBoss(380, 0);
    vb.actionCooldown = 99;
    for (let i = 0; i < 180; i++) vb.update(DT, 0, player, [], null);
    const vbDist = Math.abs(vb.x - player.x);
    assert.ok(vbDist >= 190 && vbDist <= 290, `Victim poised spacing=${vbDist.toFixed(1)}`);
  });
});

test('Fairness: new attack picks never add a faster or unseen option', () => {
  withSeededRandom(0x5eed1234, () => {
    // Giant Cat beyond 150 px always pounces (0.68 s); the 0.58 s swipe reaches 185 px.
    const cat = new Zombie(170, 0, 'giant_cat', 1);
    let swipes = 0;
    for (let i = 0; i < 200; i++) {
      cat.actionPhase = 'idle';
      cat.attackCooldown = 0;
      cat.isGrounded = true;
      cat.updateClanBossAI(170, { x: 0, y: 0, z: 0, isDead: false }, null, []);
      if (cat.actionKind === 'cat_swipe') swipes++;
    }
    assert.equal(swipes, 0, 'no swipe from 150-185 px');

    // Dark Lord phase 2 never teleports (the landing is ~100 px from the player).
    const dl = new DarkLord(400, 0);
    dl.phase = 2;
    let teleports = 0;
    for (let i = 0; i < 300; i++) {
      dl.state = 'idle';
      dl.chooseNextAttack(i % 2 ? 420 : 140, { x: 0, y: 0, z: 0, facing: 1, isDead: false });
      if (dl.state === 'teleport' || dl.state === 'teleport_out') teleports++;
    }
    assert.equal(teleports, 0, 'phase 2 has no teleport');
  });
});

test('Phase-change pause holds the Dark Lord still (no glide from eased velocity)', () => {
  withSeededRandom(0x0dd1ce, () => {
    const dl = new DarkLord(0, 0);
    const player = { x: 700, y: 0, z: 0, facing: -1, isDead: false, radius: 20, takeDamage() {} };
    // Walk toward the player until the eased velocity is up to speed.
    for (let i = 0; i < 40; i++) {
      dl.state = 'walk';
      dl.actionCooldown = 5;
      dl.update(1 / 60, 0, player, [], null, [], [], []);
    }
    assert.ok(Math.abs(dl._bossVx || 0) > 20, `precondition: walking (vx=${dl._bossVx})`);
    // Drop below half HP: the phase change pauses it for BOSS_PHASE_PAUSE (0.9 s).
    dl.hp = dl.maxHp * 0.4;
    dl.update(1 / 60, 0, player, [], null, [], [], []);
    assert.equal(dl.phase, 2);
    const x0 = dl.x;
    for (let i = 0; i < 30; i++) dl.update(1 / 60, 0, player, [], null, [], [], []);
    assert.ok(Math.abs(dl.x - x0) < 3, `held still during the pause (moved ${Math.abs(dl.x - x0).toFixed(1)} px)`);
  });
});
