// ============================================================================
// The Sift (Stage 27) 3D arena: rendering, memory and performance.
// Covers Arena3DBuilder.update's per-frame allocation (S1/S2), the adaptive
// quality hook (S3/S4), the shared pool texture scroll and per-pool glow
// (S6/S7/A9), ichor readability and the hazard proximity cue, decor clear of
// the walkable depth (S12), the arena side of the Sift Tides, and GPU resource
// disposal across stage rebuilds.
// ============================================================================

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import v8 from 'node:v8';
import vm from 'node:vm';

// ----------------------------------------------------------------------------
// Headless DOM (canvas contexts are no-op proxies), as in tests/3d.test.mjs.
// ----------------------------------------------------------------------------
function createHeadlessCanvas2DContext() {
  const base = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    font: '10px monospace',
    textAlign: 'center',
    textBaseline: 'alphabetic',
    globalAlpha: 1.0,
    measureText: (str) => ({ width: str ? Math.max(12, String(str).length * 8) : 12 }),
    getLineDash: () => [],
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray((w || 64) * (h || 64) * 4) })
  };
  return new Proxy(base, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return () => {};
    },
    set(target, prop, value) {
      target[prop] = value;
      return true;
    }
  });
}

if (typeof globalThis.document === 'undefined') {
  globalThis.document = {
    createElement: (tag) => ({
      tagName: String(tag).toUpperCase(),
      width: tag === 'canvas' ? 256 : 64,
      height: tag === 'canvas' ? 256 : 64,
      style: {},
      getContext: () => createHeadlessCanvas2DContext()
    }),
    getElementById: (id) => ({
      id,
      clientWidth: 1280,
      clientHeight: 720,
      width: 1280,
      height: 720,
      style: {},
      getContext: () => createHeadlessCanvas2DContext()
    })
  };
}
if (typeof globalThis.window === 'undefined') {
  globalThis.window = {
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener: () => {},
    removeEventListener: () => {},
    requestAnimationFrame: (cb) => setTimeout(cb, 16)
  };
}

const THREE = await import('../3d/lib/three.module.min.js');
const { Arena3DBuilder, WORLD_TO_3D } = await import('../3d/js/arena3d.js?v=13.9');
const { extendCampaignFor3D } = await import('../3d/js/campaign3d.js?v=13.8');
const { PLAYER_CLAMP_Z } = await import('../3d/js/physics3d.js?v=11.2');
const { SIFT_TIDES, SIFT_TIDE_LENGTH, getSiftTide } = await import('../3d/js/stage_toy_fx.js?v=2.5');

// The arena is split across arena3d.js and its parts; read them as one source.
const ARENA_SRC = ['arena3d.js', 'arena3d_shared.js', 'arena3d_themes_world.js', 'arena3d_themes_desktop.js', 'arena3d_backdrops.js']
  .map((f) => readFileSync(new URL(`../3d/js/${f}`, import.meta.url), 'utf8')).join('\n');

// Fighters reach z = -PLAYER_CLAMP_Z / 34; decor below fighter height keeps its
// front face a quarter unit behind that.
const LANE_BACK_Z = -PLAYER_CLAMP_Z * WORLD_TO_3D;
const DECOR_FRONT_LIMIT_Z = LANE_BACK_Z - 0.25;
const FIGHTER_HEIGHT = 2.4;
const SIFT_DECOR_ROOTS = [
  'siftSingersMeadow',
  'siftCarapaceFossils',
  'siftIchorCascades',
  'siftSonorousPortal',
  'siftBlubCritter',
  'siftTideSpore'
];

function createArenaHarness() {
  const stageManager = {
    currentStage: 1,
    maxStage: 34,
    stageName: 'Main Desktop',
    theme: 'desktop',
    stageTime: 0,
    isObjectiveComplete: false,
    isWhiteVoid: false,
    isTrophyRoom: false,
    platforms: [],
    movingPlatforms: [],
    laserHazards: [],
    lavaHazards: [],
    errorPopups: [],
    desktopIcons: [],
    entranceDoor: { x: -930, y: 0 },
    exitDoor: { x: 890, y: 0, isOpen: false },
    loadStage: () => {},
    enterTrophyRoom: () => {},
    update: () => {},
    getAllSolidPlatforms() {
      return [...this.platforms, ...this.movingPlatforms];
    }
  };
  const waveDirector = {
    spawnQueue: [],
    zombies: [],
    bossZombie: null,
    usesAuthoredRecipe: false,
    generateWaveQueue: () => {},
    queueWaveRecipe: () => {},
    spawnZombie: () => {},
    update: () => {},
    getSafeSpawnX: () => 520
  };
  extendCampaignFor3D(stageManager, waveDirector);
  const scene = new THREE.Scene();
  const arena = new Arena3DBuilder(scene, stageManager);
  const load = (stage) => {
    stageManager.loadStage(stage);
    arena.rebuildForStage();
  };
  return { scene, stageManager: stageManager, arena, load };
}

/** Body of a class method (from its signature to the matching brace), skipping strings and comments. */
function extractMethodBody(src, signature) {
  const start = src.indexOf(signature);
  assert.ok(start >= 0, `arena3d.js must define ${signature}`);
  let i = src.indexOf('{', start + signature.length - 1);
  let depth = 0;
  for (; i < src.length; i++) {
    const ch = src[i];
    if (ch === '/' && src[i + 1] === '/') {
      i = src.indexOf('\n', i);
      continue;
    }
    if (ch === '/' && src[i + 1] === '*') {
      i = src.indexOf('*/', i) + 1;
      continue;
    }
    if (ch === '\'' || ch === '"' || ch === '`') {
      const q = ch;
      for (i++; i < src.length && src[i] !== q; i++) {
        if (src[i] === '\\') i++;
      }
      continue;
    }
    if (ch === '{') depth++;
    if (ch === '}') {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error(`unterminated method ${signature}`);
}

function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

/**
 * Largest world z of the part of a mesh below height h (triangles clipped at y = h),
 * or -Infinity when no part of it is below h. Exact for the mesh's real geometry,
 * unlike a world AABB of a rotated mesh.
 */
const _va = new THREE.Vector3();
const _vb = new THREE.Vector3();
const _vc = new THREE.Vector3();
function maxFrontZBelow(mesh, h) {
  const pos = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.getIndex();
  const count = index ? index.count : pos.count;
  const tri = [_va, _vb, _vc];
  let maxZ = -Infinity;
  for (let i = 0; i < count; i += 3) {
    for (let k = 0; k < 3; k++) {
      const vi = index ? index.getX(i + k) : i + k;
      tri[k].fromBufferAttribute(pos, vi).applyMatrix4(mesh.matrixWorld);
    }
    for (let k = 0; k < 3; k++) {
      const a = tri[k];
      const b = tri[(k + 1) % 3];
      if (a.y < h && a.z > maxZ) maxZ = a.z;
      if ((a.y < h) !== (b.y < h)) {
        const z = a.z + (b.z - a.z) * ((h - a.y) / (b.y - a.y));
        if (z > maxZ) maxZ = z;
      }
    }
  }
  return maxZ;
}

function sumMeshesUnder(arena, names, fn) {
  const roots = [];
  arena.group.traverse((o) => {
    if (names.includes(o.name)) roots.push(o);
  });
  for (const root of roots) {
    root.traverse((o) => {
      if (o.isMesh) fn(o, root);
    });
  }
  return roots.length;
}

// ----------------------------------------------------------------------------
// S1 / S2: no per-frame allocation in Arena3DBuilder.update on Stage 27
// ----------------------------------------------------------------------------

test('Sift 3D perf: update(), updateSiftArena(), syncSiftTideFx() and the monitor early-out use no allocating constructs', () => {
  const ALLOCATING = [
    [/for\s*\(\s*(?:const|let|var)\s+[^;)]*\s+of\s/, 'for...of'],
    [/\.(?:forEach|map|filter|find|some|every|reduce)\(/, 'array callback'],
    [/=>/, 'closure'],
    [/`/, 'template string'],
    [/new\s+THREE\./, 'new THREE.*'],
    [/Object\.(?:assign|keys|values|entries)\(/, 'Object.* copy'],
    [/[=(,]\s*\[/, 'array literal'],
    [/[=(,:]\s*\{\s*[\w'"]+\s*:/, 'object literal']
  ];
  // update() and every per-frame helper it calls on The Sift.
  const hot = [['update(dt) {', extractMethodBody(ARENA_SRC, '  update(dt) {')]];
  for (const helper of ['updateSiftArena(dt) {', 'syncSiftTideFx(stageT) {', 'resetSiftTideFx() {']) {
    if (ARENA_SRC.includes('  ' + helper)) hot.push([helper, extractMethodBody(ARENA_SRC, '  ' + helper)]);
  }
  for (const [name, body] of hot) {
    const code = stripComments(body);
    for (const [re, label] of ALLOCATING) {
      assert.doesNotMatch(code, re, `${name} runs every frame and must not use a ${label}`);
    }
  }
  assert.equal(hot.length, 4, 'the Sift per-frame helpers exist (updateSiftArena, syncSiftTideFx, resetSiftTideFx)');
  // Every per-frame Sift array (and the shared pool list) is walked with an indexed loop.
  assert.doesNotMatch(ARENA_SRC, /for\s*\(\s*const\s+\w+\s+of\s+this\.(?:sift\w+|lavaHazardMeshes|noteCubes)/,
    'Sift arrays and lavaHazardMeshes must use indexed loops');

  // redrawMonitorScreen(false) runs every frame: everything up to its unchanged-state
  // early return compares scalars and builds no string key.
  const redraw = stripComments(extractMethodBody(ARENA_SRC, '  redrawMonitorScreen(force = false) {'));
  const earlyOut = redraw.indexOf('return;');
  assert.ok(earlyOut > 0, 'redrawMonitorScreen must early-out when nothing changed');
  const beforeEarlyOut = redraw.slice(0, earlyOut);
  assert.doesNotMatch(beforeEarlyOut, /`/, 'the monitor state key must not be built before the early-out');
  assert.doesNotMatch(beforeEarlyOut, /\|\|\s*\{\s*\}/, 'the empty campaign beat fallback must be a shared constant');
  assert.doesNotMatch(beforeEarlyOut, /getSiftTide\(/, 'the per-frame monitor check reads the synced tide index');
});

test('Sift 3D perf: Arena3DBuilder.update allocates nothing measurable per frame on Stage 27 (heap probe)', (t) => {
  let gc = null;
  try {
    v8.setFlagsFromString('--expose-gc');
    gc = vm.runInNewContext('gc');
  } catch {
    gc = null;
  }
  if (typeof gc !== 'function') {
    t.skip('gc() is not exposable in this runtime');
    return;
  }
  const { arena, stageManager: sm, load } = createArenaHarness();
  const step = 1 / 60;
  const newSpace = () => {
    const spaces = v8.getHeapSpaceStatistics();
    for (let i = 0; i < spaces.length; i++) {
      if (spaces[i].space_name === 'new_space') return spaces[i].space_used_size;
    }
    return 0;
  };
  const noop = () => {};
  const tick = (fn, frames, t0) => {
    for (let i = 0; i < frames; i++) {
      sm.stageTime = t0 + i * step;
      fn(step);
    }
  };
  const runUpdate = (dt) => arena.update(dt);
  // Play a lava stage first (pool data of another shape reaches the same code), then
  // The Sift with a fighter near one pool so the hazard-cue path runs too.
  load(18);
  assert.ok(sm.lavaHazards.length > 0, 'Stage 18 has lava pools');
  tick(runUpdate, 3000, 0);
  load(27);
  assert.equal(sm.theme, 'the_sift');
  sm.lavaHazards[0].cue = 0.6;
  tick(runUpdate, 20000, 0);
  // Measure a window inside one tide that crosses its blend (16 s .. 21.8 s of Flow),
  // so no tide change (and thus no monitor repaint) falls inside it.
  const measure = (fn) => {
    let best = Infinity;
    for (let trial = 0; trial < 7; trial++) {
      const t0 = 3 * SIFT_TIDE_LENGTH * (40 + trial) + 16;
      tick(fn, 4, t0); // settle (a tide change repaints the monitor once, outside the window)
      gc();
      const before = newSpace();
      tick(fn, 340, t0 + 4 * step);
      const perFrame = (newSpace() - before) / 340;
      if (perFrame < best) best = perFrame;
    }
    return best;
  };
  tick(noop, 30000, 0);
  const harness = measure(noop);
  // Collecting Stage 18's leftovers deoptimizes code that referenced them (once per stage
  // change), so collect them fully first, then warm update() up until it is optimized.
  for (let i = 0; i < 4; i++) gc();
  tick(runUpdate, 30000, 0);
  const withUpdate = measure(runUpdate);
  const perFrame = withUpdate - harness;
  t.diagnostic(`Stage 27 update(): ${perFrame.toFixed(1)} B/frame over the harness (${harness.toFixed(1)} B/frame)`);
  // The old code allocated ~1.6 KB/frame here (template key + for...of + boxed doubles).
  assert.ok(perFrame < 48, `Stage 27 update() must not allocate per frame (measured ${perFrame.toFixed(1)} B/frame)`);
});

// ----------------------------------------------------------------------------
// S3 / S4: adaptive quality tier reaches the arena
// ----------------------------------------------------------------------------

test('Sift 3D quality: applyQualityTier(2) hides the Tides spores, freezes them and stops backdrop shadows; it survives a rebuild', () => {
  const { arena, stageManager: sm, load } = createArenaHarness();
  load(27);
  assert.equal(typeof arena.applyQualityTier, 'function', 'Arena3DBuilder must expose applyQualityTier(tier)');

  // S4: only the 4 turf slabs and the 2 ground-level trunks cast in the meadow.
  let meadowCasters = 0;
  arena.group.getObjectByName('siftSingersMeadow').traverse((o) => {
    if (o.isMesh && o.castShadow) meadowCasters++;
  });
  assert.equal(meadowCasters, 6, 'Singer\'s Meadow must cast from 4 turf slabs and the 2 ground trunks only');
  arena.group.getObjectByName('siftSingersMeadow').traverse((o) => {
    if (o.name === 'siftTreeTrunk' && o.castShadow) {
      assert.ok(o.position.y - o.geometry.parameters.height / 2 < 0.01, 'only ground-level trunks cast shadows');
    }
  });
  assert.ok(arena.siftShadowCasters.length >= 8, 'Sift backdrop casters are tracked (turf, ground trunks, portal pillars)');
  for (const caster of arena.siftShadowCasters) assert.equal(caster.castShadow, true);
  for (const spore of arena.siftTideSpores) assert.equal(spore.mesh.visible, true);

  assert.equal(arena.applyQualityTier(2), 2);
  assert.equal(arena.qualityTier, 2);
  for (const spore of arena.siftTideSpores) assert.equal(spore.mesh.visible, false, 'tier 2 hides every spore');
  for (const caster of arena.siftShadowCasters) assert.equal(caster.castShadow, false, 'tier 2 stops backdrop casters');
  const sporeX = arena.siftTideSpores.map((s) => s.mesh.position.x);
  sm.stageTime = 3.3;
  arena.update(0.25);
  assert.deepEqual(arena.siftTideSpores.map((s) => s.mesh.position.x), sporeX, 'hidden spores are not animated');

  // The tier outlives a stage rebuild (fresh meshes get it re-applied).
  load(28);
  assert.equal(arena.qualityTier, 2);
  load(27);
  assert.equal(arena.qualityTier, 2);
  assert.equal(arena.siftTideSpores.length, 14);
  for (const spore of arena.siftTideSpores) assert.equal(spore.mesh.visible, false, 'spores stay hidden after a rebuild');
  for (const caster of arena.siftShadowCasters) assert.equal(caster.castShadow, false, 'casters stay off after a rebuild');

  arena.applyQualityTier(0);
  for (const spore of arena.siftTideSpores) assert.equal(spore.mesh.visible, true);
  for (const caster of arena.siftShadowCasters) assert.equal(caster.castShadow, true);
  sm.stageTime = 4.1;
  arena.update(0.25);
  assert.notDeepEqual(arena.siftTideSpores.map((s) => s.mesh.position.x), sporeX, 'spores animate again at tier 0');

  // Clamped and a safe no-op off The Sift.
  load(18);
  assert.equal(arena.applyQualityTier(7), 3);
  assert.equal(arena.applyQualityTier(Number.NaN), 0);
  assert.equal(arena.siftTideSpores.length, 0);
  assert.equal(arena.siftShadowCasters.length, 0);
  assert.doesNotThrow(() => arena.update(1 / 60));
});

// ----------------------------------------------------------------------------
// S6 / S7 / A9: shared pool texture scroll and per-pool glow
// ----------------------------------------------------------------------------

test('Sift 3D pools: two identical pools scroll their shared cached texture at 1x, idempotently', () => {
  const { arena, stageManager: sm, load } = createArenaHarness();
  load(27);
  const pools = arena.lavaHazardMeshes;
  assert.equal(pools.length, 2);
  const tex = pools[0].slabMat.map;
  assert.equal(pools[1].slabMat.map, tex, 'same-size Sift pools share one cached texture');
  assert.equal(tex.isShared, true, 'the pool texture is cached and flagged isShared');

  sm.stageTime = 1;
  arena.update(0.1);
  assert.ok(Math.abs(tex.offset.x - 0.08) < 1e-9, `scroll is time-derived at 0.08/s (got ${tex.offset.x})`);
  arena.update(0.1);
  assert.ok(Math.abs(tex.offset.x - 0.08) < 1e-9, 'a second update at the same stage time does not scroll again');
  sm.stageTime = 2.5;
  arena.update(0.1);
  assert.ok(Math.abs(tex.offset.x - 0.2) < 1e-9, 'scroll follows stage time, not pool count');
});

test('Sift 3D pools: ichor keeps its own 0.72 base glow (not lava\'s), and lava keeps its original pulse', () => {
  const { arena, stageManager: sm, load } = createArenaHarness();
  load(27);
  const ichor = arena.lavaHazardMeshes[0];
  assert.equal(ichor.isIchor, true);
  assert.equal(ichor.baseEmissive, 0.72, 'ichor stores its authored base glow');
  assert.ok(ichor.pulseRate > 0 && ichor.pulseRate !== 4.0, 'ichor pulses at its own rate');
  // Flow tide (the authored look), no cue, pulse phase held still (dt = 0).
  sm.stageTime = 2;
  for (const pool of arena.lavaHazardMeshes) pool.data.cue = 0;
  arena.update(0);
  const flowGlow = ichor.slabMat.emissiveIntensity;
  assert.ok(flowGlow >= 0.72 - 0.15 - 1e-9 && flowGlow <= 0.72 + 0.15 + 1e-9,
    `ichor glow pulses around 0.72 during Flow (got ${flowGlow})`);

  // The wax of Stage 18 pulses like lava and is red.
  load(18);
  const wax = arena.lavaHazardMeshes[0];
  assert.equal(wax.isIchor, false);
  assert.equal(wax.slabMat.emissive.getHex(), 0xa01020);
  sm.stageTime = Math.PI / 8;
  arena.update(1 / 60);
  assert.ok(Math.abs(wax.slabMat.emissiveIntensity - 1.0) < 1e-6);

  // Lava keeps 0.85 + sin(4t) * 0.15 and its plain look.
  sm.lavaHazards = [{ x: 0, y: 0, z: 0, width: 165, height: 10, depth3d: 185, damage: 20 }];
  arena.rebuildForStage();
  const lava = arena.lavaHazardMeshes[0];
  assert.ok(lava, 'a pool that names no kind is lava');
  assert.equal(lava.isIchor, false);
  assert.equal(lava.slabMesh.name, 'lavaHazardSlab');
  assert.equal(lava.slabMat.color.getHex(), 0xff3300);
  assert.equal(lava.slabMat.emissive.getHex(), 0xff4400);
  assert.equal(lava.slabMat.emissiveMap, null, 'lava does not glow through an emissive map');
  sm.stageTime = Math.PI / 8; // sin(4t) peak
  arena.update(1 / 60);
  assert.ok(Math.abs(lava.slabMat.emissiveIntensity - 1.0) < 1e-6, 'lava peaks at 0.85 + 0.15');
  assert.equal(lava.curbMat.emissiveIntensity, 0, 'lava curb is unlit with no fighter near');
});

test('Sift 3D pools: ichor reads as a luminous hazard and brightens with the proximity cue (hazard.cue)', () => {
  const { arena, stageManager: sm, load } = createArenaHarness();
  load(27);
  const ichor = arena.lavaHazardMeshes[0];
  const slab = ichor.slabMat;
  const curb = ichor.curbMat;
  assert.equal(ichor.data, sm.lavaHazards[0], 'pool items keep the hazard object as .data');
  assert.equal(ichor.slabMesh.name, 'ichorHazardSlab');
  // The liquid glows through its own (shared, cached) texture: magenta liquid, teal veins.
  assert.equal(slab.emissiveMap, slab.map, 'ichor emissiveMap is its own shared map (no extra texture to dispose)');
  assert.equal(slab.emissive.getHex(), 0xffffff);
  const slabHsl = slab.color.getHSL({});
  assert.ok(slabHsl.l < 0.55, 'the ichor base colour is not a washed-out pastel');
  // A darker curb than the pink turf, with a teal emissive lip.
  assert.equal(curb.emissive.getHex(), 0x2dd4bf);
  assert.ok(curb.color.getHSL({}).l < 0.4, 'the ichor curb is darker than the floor');

  sm.stageTime = 5;
  ichor.data.cue = 0;
  arena.update(0);
  const slabRest = slab.emissiveIntensity;
  const lipRest = curb.emissiveIntensity;
  assert.ok(lipRest > 0.2, 'the teal lip glows even at rest');
  ichor.data.cue = 1;
  arena.update(0);
  assert.ok(slab.emissiveIntensity > slabRest + 0.3, 'the pool brightens as a fighter reaches its edge');
  assert.ok(curb.emissiveIntensity > lipRest + 0.5, 'the lip brightens as a fighter reaches its edge');
  ichor.data.cue = 0.5;
  arena.update(0);
  assert.ok(slab.emissiveIntensity > slabRest && slab.emissiveIntensity < slabRest + 0.45, 'the cue ramps, it does not snap');
  ichor.data.cue = 7; // out of range: clamped
  arena.update(0);
  const clamped = slab.emissiveIntensity;
  ichor.data.cue = 1;
  arena.update(0);
  assert.ok(Math.abs(clamped - slab.emissiveIntensity) < 1e-9, 'cue is clamped to 0..1');
  delete ichor.data.cue;
  arena.update(0);
  assert.ok(Math.abs(slab.emissiveIntensity - slabRest) < 1e-9, 'a missing cue reads as 0');
});

// ----------------------------------------------------------------------------
// S12: decor stays behind the walkable depth and clear of hills / monitor
// ----------------------------------------------------------------------------

test('Sift 3D layout: no Sift decor below fighter height has a front face inside the walkable depth', () => {
  const { arena, stageManager: sm, load } = createArenaHarness();
  load(27);
  const box = new THREE.Box3();
  const offenders = [];
  let roots = 0;
  // Check at rest and at the animated extremes (bobbing note blocks and Blubs, ring sway and spin).
  for (let i = 0; i < 24; i++) {
    sm.stageTime = i * 0.61;
    arena.update(1 / 7);
    arena.group.updateMatrixWorld(true);
    roots = sumMeshesUnder(arena, SIFT_DECOR_ROOTS, (mesh, root) => {
      const front = maxFrontZBelow(mesh, FIGHTER_HEIGHT);
      if (front > DECOR_FRONT_LIMIT_Z) {
        offenders.push(`${mesh.name || mesh.geometry.type} in ${root.name}: front z ${front.toFixed(2)} below y ${FIGHTER_HEIGHT}`);
      }
    });
  }
  assert.ok(roots >= 6, 'all Sift decor groups are present');
  assert.deepEqual([...new Set(offenders)], [], `decor clips into the lane (front must be <= ${DECOR_FRONT_LIMIT_Z.toFixed(2)})`);

  // Free-standing decor does not intersect the hills, and nothing pokes through the monitor.
  const hillBoxes = [];
  arena.group.traverse((o) => {
    if (o.name === 'siftHillBase') hillBoxes.push(new THREE.Box3().setFromObject(o));
  });
  assert.equal(hillBoxes.length, 4);
  const freeStanding = ['siftCarapaceRib', 'siftCrystalSpire', 'siftIchorCascade', 'siftPortalDais', 'siftNoteBlock'];
  arena.group.traverse((o) => {
    if (!o.isMesh || !freeStanding.includes(o.name)) return;
    box.setFromObject(o);
    for (const hill of hillBoxes) {
      assert.ok(!box.intersectsBox(hill), `${o.name} at x ${box.min.x.toFixed(2)}..${box.max.x.toFixed(2)} must not intersect a hill`);
    }
  });
  const blubBoxes = [];
  arena.group.traverse((o) => {
    if (o.name === 'siftBlubCritter') blubBoxes.push(new THREE.Box3().setFromObject(o));
  });
  for (const blubBox of blubBoxes) {
    arena.group.traverse((o) => {
      if (o.name === 'siftTreeTrunk' || o.name === 'siftPortalDais') {
        assert.ok(!blubBox.intersectsBox(new THREE.Box3().setFromObject(o)), `the Blub stack must not intersect ${o.name}`);
      }
    });
  }
  arena.monitorGroup.updateMatrixWorld(true);
  const screenZ = new THREE.Vector3();
  arena.screenMesh.getWorldPosition(screenZ);
  sumMeshesUnder(arena, SIFT_DECOR_ROOTS, (mesh) => {
    box.setFromObject(mesh);
    assert.ok(box.min.z > screenZ.z, `${mesh.name || '(mesh)'} must stay in front of the monitor screen`);
  });
});

// ----------------------------------------------------------------------------
// Tides (arena side)
// ----------------------------------------------------------------------------

test('Sift 3D tides: ichor pulse/glow, spore drift, rift and portal glow follow the tide without jumps', () => {
  const { arena, stageManager: sm, load } = createArenaHarness();
  load(27);
  const ichor = arena.lavaHazardMeshes[0];
  const shrine = arena.siftPortalShrine;
  const tideStart = (id) => SIFT_TIDES.findIndex((tide) => tide.id === id) * SIFT_TIDE_LENGTH;
  const sample = (t) => {
    sm.stageTime = t;
    arena.update(1 / 60);
    return {
      index: arena.siftTideIndex,
      spore: arena.tideSporeSpeed,
      riftBase: arena.tideRiftBase,
      glowScale: arena.tideIchorGlowScale,
      rateScale: arena.tideIchorRateScale,
      teal: shrine.tealGlowMat.emissiveIntensity,
      pink: shrine.pinkGlowMat.emissiveIntensity
    };
  };
  const flow = sample(tideStart('flow') + 2);
  assert.equal(flow.index, 0);
  assert.equal(flow.glowScale, 1, 'Flow keeps the authored ichor glow');
  assert.equal(flow.rateScale, 1);
  const endure = sample(tideStart('endure') + 2);
  assert.equal(SIFT_TIDES[endure.index].id, 'endure');
  assert.ok(endure.spore < flow.spore, 'spores drift slower during Endure');
  assert.ok(endure.glowScale > flow.glowScale, 'ichor glows hotter during Endure');
  assert.notEqual(endure.riftBase, flow.riftBase, 'rift opacity follows the tide');
  assert.notEqual(endure.teal, flow.teal, 'portal teal glow follows the tide');
  const thrive = sample(tideStart('thrive') + 2);
  assert.ok(thrive.pink > flow.pink, 'portal pink glow swells during Thrive');

  // Step through a full blend at 60 fps: nothing jumps (accumulated phases, smooth blend).
  load(27);
  const spore = arena.siftTideSpores[0].mesh;
  let prev = null;
  let maxSlab = 0;
  let maxSpore = 0;
  let maxRift = 0;
  const from = SIFT_TIDE_LENGTH - 6;
  for (let i = 0; i < 60 * 8; i++) {
    sm.stageTime = from + i / 60;
    arena.update(1 / 60);
    const cur = { slab: ichor.slabMat.emissiveIntensity, x: spore.position.x, rift: shrine.riftMat.opacity };
    if (prev) {
      maxSlab = Math.max(maxSlab, Math.abs(cur.slab - prev.slab));
      maxSpore = Math.max(maxSpore, Math.abs(cur.x - prev.x));
      maxRift = Math.max(maxRift, Math.abs(cur.rift - prev.rift));
    }
    prev = cur;
  }
  assert.ok(maxSlab < 0.03, `ichor glow changes smoothly across a tide change (max step ${maxSlab})`);
  assert.ok(maxSpore < 0.03, `spores drift smoothly across a tide change (max step ${maxSpore})`);
  assert.ok(maxRift < 0.03, `rift opacity changes smoothly across a tide change (max step ${maxRift})`);

  // A long hitch does not jump the accumulated phases.
  const before = arena._siftSporeClock;
  sm.stageTime += 9;
  arena.update(9);
  assert.ok(arena._siftSporeClock - before <= 0.25 * 1.5 + 1e-9, 'accumulated spore clock advances by a clamped step');

  // Off The Sift the arena tide values are neutral.
  load(18);
  assert.equal(arena.tideIchorGlowScale, 1);
  assert.equal(arena.tideIchorRateScale, 1);
});

test('Sift 3D tides: the monitor footer shows the current tide and repaints only when the tide changes', () => {
  const { arena, stageManager: sm, load } = createArenaHarness();
  load(27);
  const painted = [];
  arena.drawTheSiftMonitorBackdrop = function (ctx, w, h, stage) {
    painted.push(SIFT_TIDES[this._monTideIndex].name);
    return Arena3DBuilder.prototype.drawTheSiftMonitorBackdrop.call(this, ctx, w, h, stage);
  };
  const texts = [];
  const ctx = arena.monitorCtx;
  const realFillText = ctx.fillText;
  ctx.fillText = (text) => {
    texts.push(String(text));
  };
  try {
    sm.stageTime = 1;
    arena.redrawMonitorScreen(true);
    assert.equal(painted.length, 1);
    assert.ok(texts.some((s) => s.includes('TIDES CYCLE: FLOW')), 'Flow is shown during the Flow tide');
    painted.length = 0;
    for (let i = 0; i < 600; i++) {
      sm.stageTime = 1 + i / 60;
      arena.update(1 / 60);
    }
    assert.equal(painted.length, 0, 'no repaint while the tide (and everything else) is unchanged');
    texts.length = 0;
    let lastIndex = getSiftTide(sm.stageTime).index;
    for (let t = sm.stageTime; t < 3 * SIFT_TIDE_LENGTH + 2; t += 1 / 30) {
      sm.stageTime = t;
      arena.update(1 / 30);
      const index = getSiftTide(t).index;
      if (index !== lastIndex) lastIndex = index;
    }
    assert.deepEqual(painted, ['THRIVE', 'ENDURE', 'FLOW'], 'exactly one repaint per tide change');
    assert.ok(texts.some((s) => s.includes('TIDES CYCLE: THRIVE')));
    assert.ok(texts.some((s) => s.includes('TIDES CYCLE: ENDURE')));
    painted.length = 0;
    sm.isObjectiveComplete = true;
    arena.update(1 / 30);
    assert.equal(painted.length, 1, 'other monitor state changes still repaint');
  } finally {
    ctx.fillText = realFillText;
  }
});

// ----------------------------------------------------------------------------
// GPU resources: rebuilding 26 -> 27 -> 28 -> 27 does not grow
// ----------------------------------------------------------------------------

const TEXTURE_SLOTS = [
  'map', 'emissiveMap', 'alphaMap', 'aoMap', 'bumpMap', 'normalMap', 'displacementMap',
  'roughnessMap', 'metalnessMap', 'lightMap', 'envMap', 'specularMap', 'gradientMap'
];

test('Sift 3D memory: stage rebuilds 26 -> 27 -> 28 -> 27 dispose every per-stage geometry, material and texture', () => {
  const { scene, load } = createArenaHarness();
  const disposed = new Set();
  const watched = new WeakSet();
  const watch = (res) => {
    if (watched.has(res)) return;
    watched.add(res);
    res.addEventListener('dispose', () => disposed.add(res));
  };
  const snapshot = () => {
    const geos = new Set();
    const mats = new Set();
    const texs = new Set();
    const leakySlots = [];
    scene.traverse((o) => {
      if (o.geometry && !o.geometry.isShared && !o.geometry.userData?.isShared) geos.add(o.geometry);
      const list = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of list) {
        if (!m || m.isShared || m.userData?.isShared) continue;
        mats.add(m);
        for (const slot of TEXTURE_SLOTS) {
          const tex = m[slot];
          if (!tex || !tex.isTexture || tex.isShared) continue;
          texs.add(tex);
          // disposeHierarchy frees material.map only: any other unshared slot must be the map.
          if (slot !== 'map' && tex !== m.map) leakySlots.push(`${o.name || o.type}.${slot}`);
        }
      }
    });
    for (const r of geos) watch(r);
    for (const r of mats) watch(r);
    for (const r of texs) watch(r);
    return { geos, mats, texs, leakySlots };
  };
  const live = (set) => {
    let n = 0;
    for (const r of set) if (!disposed.has(r)) n++;
    return n;
  };

  load(26);
  const s26 = snapshot();
  load(27);
  const s27a = snapshot();
  assert.deepEqual(s27a.leakySlots, [], 'no undisposable texture slots on The Sift');
  for (const set of [s26.geos, s26.mats, s26.texs]) {
    for (const r of set) {
      if (!s27a.geos.has(r) && !s27a.mats.has(r) && !s27a.texs.has(r)) {
        assert.ok(disposed.has(r), `a Stage 26 ${r.type || 'resource'} survived the rebuild undisposed`);
      }
    }
  }
  load(28);
  const s28 = snapshot();
  assert.deepEqual(s28.leakySlots, []);
  let sift27Leftovers = 0;
  for (const set of [s27a.geos, s27a.mats, s27a.texs]) {
    for (const r of set) {
      if (!s28.geos.has(r) && !s28.mats.has(r) && !s28.texs.has(r) && !disposed.has(r)) sift27Leftovers++;
    }
  }
  assert.equal(sift27Leftovers, 0, 'leaving The Sift disposes every Sift geometry, material and texture');
  load(27);
  const s27b = snapshot();
  assert.equal(s27b.geos.size, s27a.geos.size, 'Sift geometry count is stable across rebuilds');
  assert.equal(s27b.mats.size, s27a.mats.size, 'Sift material count is stable across rebuilds');
  assert.equal(s27b.texs.size, s27a.texs.size, 'Sift texture count is stable across rebuilds');
  // Everything ever created that is no longer in the scene has been disposed.
  const everSeen = [s26, s27a, s28, s27b];
  let undisposed = 0;
  for (const snap of everSeen) {
    for (const set of [snap.geos, snap.mats, snap.texs]) {
      for (const r of set) {
        if (!s27b.geos.has(r) && !s27b.mats.has(r) && !s27b.texs.has(r) && !disposed.has(r)) undisposed++;
      }
    }
  }
  assert.equal(undisposed, 0, 'no orphaned GPU resources after 26 -> 27 -> 28 -> 27');
  assert.equal(live(s27b.geos) + live(s27b.mats) + live(s27b.texs),
    s27b.geos.size + s27b.mats.size + s27b.texs.size, 'the current stage resources are live');
});
