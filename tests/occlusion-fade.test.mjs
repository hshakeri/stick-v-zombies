// ============================================================================
// 3D camera occlusion fade (3d/js/occlusion_fade.js, used by Game3D).
// Headless: real Three.js objects, a stand-in DOM and renderer for Game3D.
// ============================================================================
import test from 'node:test';
import assert from 'node:assert/strict';

import { installStubDom } from './support/stub-dom.mjs';

installStubDom();
const THREE = await import('../3d/lib/three.module.min.js');
const {
  OCCLUSION_FADE_ALPHA,
  OCCLUSION_HOLD,
  OCCLUSION_MAX_SPAN,
  OcclusionFader,
  segmentHitsBox
} = await import('../3d/js/occlusion_fade.js?v=1.1');
const { Game3D } = await import('../3d/js/game3d.js?v=15.8');
const { input } = await import('../js/engine/input.js?v=11.2');
const { to3DX, to3DY, to3DZ } = await import('../3d/js/arena3d.js?v=13.7');

const cam = { x: 0, y: 4, z: 12 };
const chestAndHead = [{ x: 0, y: 1.2, z: 0 }, { x: 0, y: 2.1, z: 0 }];

// Props live in a scene (the fader skips objects that have been removed from theirs).
const stage = new THREE.Scene();
function block(x, y, z, size = 2, material = new THREE.MeshStandardMaterial()) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), material);
  mesh.position.set(x, y, z);
  stage.add(mesh);
  return mesh;
}

function run(fader, seconds, targets = chestAndHead, dt = 1 / 60) {
  for (let t = 0; t < seconds - 1e-9; t += dt) fader.update(dt, cam, targets);
}

test('Occlusion: the segment test hits boxes in the way and misses boxes beside or behind', () => {
  const box = new THREE.Box3(new THREE.Vector3(-1, 0, 4), new THREE.Vector3(1, 3, 6));
  assert.equal(segmentHitsBox(0, 4, 12, 0, 1.2, 0, box), true, 'straight through');
  assert.equal(segmentHitsBox(3, 4, 12, 3, 1.2, 0, box), false, 'beside it');
  assert.equal(segmentHitsBox(0, 4, 12, 0, 1.2, 8, box), false, 'the target stops short of it');
  assert.equal(segmentHitsBox(0, 10, 12, 0, 10, 0, box), false, 'passes above');
  assert.equal(segmentHitsBox(0.95, 4, 12, 0.95, 1.2, 0, box, 0.1), false, 'a shrunk box lets an edge line pass');
});

test('Occlusion: a prop in the way fades to see-through on its own copy, then comes back', () => {
  const scene = new THREE.Scene();
  const shared = new THREE.MeshStandardMaterial({ color: 0x884422 });
  const wall = block(0, 1.5, 5, 2, shared);
  const twin = block(8, 1.5, 5, 2, shared); // shares the material, never in the way
  scene.add(wall, twin);
  const fader = new OcclusionFader();
  fader.setCandidates([wall, twin]);
  run(fader, 0.15);
  assert.equal(fader.fadedCount, 1);
  assert.notEqual(wall.material, shared, 'the faded prop wears a copy');
  assert.ok(Math.abs(wall.material.opacity - OCCLUSION_FADE_ALPHA) < 1e-6, 'faded within 0.15 s');
  assert.equal(wall.material.transparent, true);
  assert.equal(shared.opacity, 1, 'the shared material is untouched');
  assert.equal(shared.transparent, false);
  assert.equal(twin.material, shared, 'other users of the material are untouched');

  const copy = wall.material;
  let disposed = false;
  copy.addEventListener('dispose', () => { disposed = true; });
  const away = [{ x: 0, y: 1.2, z: 20 }, { x: 0, y: 2.1, z: 20 }]; // the player stepped in front
  run(fader, OCCLUSION_HOLD - 0.05, away);
  assert.equal(wall.material, copy, 'it stays faded for a short hold, so edges do not flicker');
  run(fader, 0.5, away);
  assert.equal(wall.material, shared, 'the original comes back once fully visible');
  assert.equal(disposed, true, 'and the copy is freed');
  assert.equal(fader.fadedCount, 0);
});

test('Occlusion: feet-only overlaps, huge single meshes and marked props never fade; big groups fade piece by piece', () => {
  const step = block(0, 0.3, 5, 0.6); // a low step only covers the feet
  const floor = new THREE.Mesh(new THREE.BoxGeometry(60, 0.5, 30), new THREE.MeshStandardMaterial());
  floor.position.set(0, 2, 5);
  stage.add(floor);
  const marked = block(0, 1.5, 4);
  marked.userData.noOcclusionFade = true;
  const wallRow = new THREE.Group();
  const near = block(0, 1.5, 6);
  const far = block(20, 1.5, 6);
  wallRow.add(block(-20, 1.5, 6), near, far);
  stage.add(wallRow);
  const fader = new OcclusionFader();
  fader.setCandidates([step, floor, marked, wallRow]);
  const objects = fader.candidates.map((c) => c.object);
  assert.ok(!objects.includes(floor), `a single mesh wider than ${OCCLUSION_MAX_SPAN} units is not a candidate`);
  assert.ok(!objects.includes(marked));
  assert.ok(!objects.includes(wallRow) && objects.includes(near) && objects.includes(far), 'an arena-long group offers its pieces');
  run(fader, 0.2);
  assert.equal(fader.states.has(step), false, 'feet-only overlap');
  assert.equal(fader.states.has(near), true, 'only the piece in front fades');
  assert.equal(fader.states.has(far), false);
});

test('Occlusion: a pooled mesh that gets a new material mid-fade keeps it; restoreAll puts originals back', () => {
  const original = new THREE.MeshStandardMaterial();
  const mesh = block(0, 1.5, 5, 2, original);
  const fader = new OcclusionFader();
  fader.setCandidates([mesh]);
  run(fader, 0.1);
  const pooledMaterial = new THREE.MeshStandardMaterial();
  mesh.material = pooledMaterial; // recycled into another block
  run(fader, 1, [{ x: 0, y: 1.2, z: 20 }]);
  assert.equal(mesh.material, pooledMaterial, 'a fade never overwrites a material it did not set');

  const other = block(0, 1.5, 5, 2, original);
  fader.setCandidates([other]);
  run(fader, 0.1);
  assert.notEqual(other.material, original);
  fader.restoreAll();
  assert.equal(other.material, original);
  assert.equal(fader.states.size, 0);
});

test('Occlusion: a moving prop is re-measured every frame', () => {
  const mover = block(10, 1.5, 5);
  const fader = new OcclusionFader();
  fader.setCandidates([mover], new Set([mover]));
  run(fader, 0.1);
  assert.equal(fader.fadedCount, 0);
  mover.position.x = 0; // slides into the way
  run(fader, 0.15);
  assert.equal(fader.fadedCount, 1);
});

// ---------------------------------------------------------------------------
// In the game
// ---------------------------------------------------------------------------
const stubRenderer = new Proxy({ shadowMap: {}, info: { render: {}, memory: {} }, getPixelRatio: () => 1 }, {
  get: (t, k) => (k in t ? t[k] : () => {}),
  set: (t, k, v) => {
    t[k] = v;
    return true;
  }
});
Game3D.createRenderer = () => stubRenderer;
const origError = console.error;
console.error = () => {};
const game = new Game3D();
console.error = origError;
input.init(game.overlayCanvas, game.camera2D);

function standAt(x, z, mode = 0) {
  game.cameraModeIndex = mode;
  game.player.x = x;
  game.player.y = 0;
  game.player.z = z;
  game.player.isGrounded = true;
  game.currentLookTarget = null;
  game.camSmoothPos = null;
  // Real frames: render() moves the camera, then fades what is in the way.
  for (let i = 0; i < 12; i++) game.render(1 / 60);
}

function playerHiddenBy() {
  const ray = new THREE.Raycaster();
  const target = new THREE.Vector3(to3DX(game.player.x), to3DY(game.player.y) + 1.2, to3DZ(game.player.z));
  const dir = target.clone().sub(game.camera3D.position);
  const dist = dir.length();
  ray.set(game.camera3D.position, dir.normalize());
  ray.far = dist - 0.2;
  game.scene.updateMatrixWorld(true);
  return ray.intersectObjects([game.arena3D.group, game.dynamicGroup], true)
    .filter((hit) => hit.object.isMesh && hit.object.visible && !(hit.object.material.transparent && hit.object.material.opacity < 0.5));
}

test('Occlusion in 3D: the Stronghold sanctum (the Chef Scorch fight) fades when the player walks behind it', () => {
  game.jumpToStage(18);
  standAt(0, -330, 2);
  const sanctum = game.arena3D.group.children.find((c) => c.name === 'strongholdEndPortalSanctum');
  assert.ok(sanctum, 'the sanctum exists');
  assert.ok(game.occlusionFader.states.has(sanctum), 'the sanctum is fading');
  assert.deepEqual(playerHiddenBy().map((h) => h.object.name), [], 'nothing solid hides the player');
});

test('Occlusion in 3D: platforms overhead fade in the isometric view, and blocks in the lane fade', () => {
  // From the high isometric camera, platforms cover the player in the back lane.
  game.jumpToStage(5);
  let faded = 0;
  for (let x = -900; x <= 900; x += 60) {
    standAt(x, -300, 1);
    if (game.occlusionFader.fadedCount > 0) faded++;
    assert.equal(playerHiddenBy().length, 0, `stage 5 isometric x=${x}: the player stays visible`);
  }
  assert.ok(faded > 0, 'some platform faded on the way across');

  game.jumpToStage(25);
  standAt(240, -120, 0);
  assert.equal(playerHiddenBy().length, 0, 'campaign blocks in front of the player fade');
});

test('Occlusion in 3D: changing stage gives every faded prop its material back before the arena is rebuilt', () => {
  game.jumpToStage(18);
  standAt(0, -330, 2);
  const sanctum = game.arena3D.group.children.find((c) => c.name === 'strongholdEndPortalSanctum');
  const swaps = game.occlusionFader.states.get(sanctum)?.swaps;
  assert.ok(swaps?.length > 0);
  const restored = [];
  game.jumpToStage(19);
  for (const { mesh, original } of swaps) restored.push(mesh.material === original);
  game.updateOcclusionFade(1 / 60); // the next frame picks up the new arena
  assert.ok(restored.every(Boolean), 'the old sanctum got its own materials back before it was disposed');
  assert.equal(game.occlusionFader.states.has(sanctum), false);
  assert.ok(!game.occlusionFader.candidates.some((c) => c.object === sanctum), 'the old arena is no longer watched');
});
