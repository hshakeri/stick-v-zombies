// Every stage is a place of ours: the rooms of stages 1 to 17, 23, 24 and 27 to 34, The Drawing Vault, The Back Cover, The Updraft, Hushabye
// City, Thyme Garden, the Half-Drawn Village and The Spillover, and the building blocks.
// One pen draws them for both editions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCanvasMock, installStubDom } from './support/stub-dom.mjs';

installStubDom();
globalThis.Path2D ??= class { constructor(d) { this.d = d; } };
const THREE = await import('../3d/lib/three.module.min.js');
const { drawPlaceIcons2D, drawPlacePlatform2D, drawPlacePopups2D, drawPlaceRoom2D, isPlace, PLACE_CRATERS, placeMotes } = await import('../2d/places2d.js?v=2.1');
const { getDepthProfile2D } = await import('../2d/depth2d.js?v=13.0');
const { bursts, isLooseFile, isPlaceTile, opens, paintPlaceTile, PLACE_PALETTES } = await import('../3d/js/place_tiles.js?v=1.4');
const { STAR_GAP, placeLife } = await import('../3d/js/place_life.js?v=2.2');
const { PLACE_LOOKS } = await import('../3d/js/place_looks.js?v=1.4');
const { Arena3DBuilder } = await import('../3d/js/arena3d.js?v=15.0');
const { getStoryMonitor } = await import('../3d/js/story_monitors.js?v=2.3');
const { SPILLOVER_BLOCKS, extendCampaignFor3D } = await import('../3d/js/campaign3d.js?v=14.9');
const { village } = await import('../3d/js/place_props.js?v=1.4');
const { stageRules } = await import('../3d/js/stage_rules.js?v=2.5');
const { ROUTE } = await import('../3d/js/route.js?v=1.9');
const { waves } = await import('../js/systems/waves.js?v=12.5');
const { HOUSE_SIGNS } = await import('../3d/js/house_signs.js?v=1.0');
const { StageManager } = await import('../js/systems/stages.js?v=12.5');

const ROOMS = [[1, 'desktop'], [2, 'animate'], [3, 'downloads'], [4, 'firewall'], [5, 'bsod'], [6, 'recycle'], [7, 'lava_core'], [8, 'terminal'], [9, 'virabot'],
  [11, 'command_realm'], [12, 'browser_glitch'], [13, 'cloud_cache'], [14, 'root_gateway'], [15, 'film_set'], [16, 'cat_archive'], [17, 'lucky_orb']];
const LATE = [[10, 'dark_core'], [23, 'ice_caves'], [24, 'desert_pyramid'], [27, 'the_sift'], [28, 'video_studio'], [29, 'browser_cache'], [30, 'music_player'], [31, 'slides'], [32, 'rocket_corp_exterior'], [33, 'rocket_corp'], [34, 'zero_day']];
const PLACES = [[18, 'drawing_vault'], [19, 'back_cover'], [20, 'updraft'], [21, 'hushabye_city'], [22, 'thyme_garden'], [25, 'pencil_village'], [26, 'spillover']];

/** A canvas that counts: what it was asked to draw, and whether it was left as it was. */
function notebook() {
  const ctx = createCanvasMock();
  const seen = { ops: [], texts: [], depth: 0, low: 0 };
  const alphas = [];
  for (const op of ['fillRect', 'strokeRect', 'fill', 'stroke', 'drawImage']) ctx[op] = (...a) => seen.ops.push(`${op} ${ctx.fillStyle} ${ctx.strokeStyle} ${a.map((v) => v?.d ?? v).join()}`);
  ctx.fillText = (t) => seen.texts.push(String(t));
  ctx.save = () => { seen.depth++; alphas.push(ctx.globalAlpha); };
  ctx.restore = () => { seen.depth--; ctx.globalAlpha = alphas.pop() ?? 1; seen.low = Math.min(seen.low, seen.depth); };
  ctx.globalAlpha = 1;
  return { ctx, seen };
}
const stages = (theme, more = {}) => ({ theme, stageTime: 3.4, currentStage: 18, bounds: { minX: -1100, maxX: 1100, minY: -700 }, lavaHazards: [], entranceDoor: { x: -900 }, ...more });

test('Places: each room draws, signs itself and leaves the canvas as it was, wherever the camera is', () => {
  for (const [stage, theme] of [...ROOMS, ...LATE, ...PLACES]) {
    for (const [viewX0, viewX1] of [[-1500, -400], [-600, 600], [400, 1500], [undefined, undefined]]) {
      const { ctx, seen } = notebook();
      let skies = 0;
      const pools = theme === 'drawing_vault' || theme === 'lava_core' ? [{ x: 0, width: 165 }] : [];
      assert.equal(drawPlaceRoom2D(ctx, stages(theme, { viewX0, viewX1, lavaHazards: pools }), 0, (sky) => { skies++; assert.ok(Object.isFrozen(sky) || Array.isArray(sky)); }), true);
      assert.equal(skies, 1);
      assert.equal(seen.depth, 0, `${theme} balances save and restore`);
      assert.equal(seen.low, 0);
      assert.equal(ctx.globalAlpha > 0.99, true, `${theme} gives the alpha back`);
      assert.ok(seen.ops.length > 24, `${theme} at ${viewX0}: ${seen.ops.length} shapes`);
      assert.equal(HOUSE_SIGNS[theme].every((text) => seen.texts.includes(text)), !(viewX0 > -700), `${theme} has its sign by the door`);
    }
    if (LATE.some(([n]) => n === stage)) assert.ok(ROUTE[stage - 1].name);
    else if (stage < 18) {
      const sm = new StageManager();
      sm.loadStage(stage);
      assert.equal(sm.theme, theme, `stage ${stage}`);
    } else if (theme === 'pencil_village') assert.equal(ROUTE[stage - 1].name, 'Half-Drawn Village');
    else assert.equal(ROUTE[stage - 1].name.replace(/^The /, '').toLowerCase().replaceAll(' ', '_'), theme);
  }
  assert.equal(drawPlaceRoom2D(notebook().ctx, stages('nowhere'), 0, () => {}), false);
});

test('Places: every stage of the campaign is one', () => {
  const sm = new StageManager();
  const director = { spawnQueue: [], generateWaveQueue() {}, queueWaveRecipe() {}, spawnZombie() {}, update() {} };
  extendCampaignFor3D(sm, director);
  const themes = new Map([...ROOMS, ...LATE, ...PLACES]);
  for (let stage = 1; stage <= 34; stage++) {
    sm.loadStage(stage);
    assert.ok(isPlace(sm.theme) && PLACE_LOOKS[sm.theme], `stage ${stage}: ${sm.theme}`);
    assert.equal(sm.theme, themes.get(stage));
  }
});

test('Places: only what the camera sees is drawn', () => {
  for (const [, theme] of [...ROOMS, ...LATE, ...PLACES]) {
    const near = notebook();
    const all = notebook();
    drawPlaceRoom2D(near.ctx, stages(theme, { viewX0: -200, viewX1: 200 }), 0, () => {});
    drawPlaceRoom2D(all.ctx, stages(theme), 0, () => {});
    assert.ok(near.seen.ops.length < all.seen.ops.length * 0.75, `${theme}: ${near.seen.ops.length} of ${all.seen.ops.length}`);
  }
});

test('Places: platforms, craters, distance and wall screens exist for all of them', () => {
  for (const [stage, theme] of [...ROOMS, ...LATE, ...PLACES]) {
    const walled = !PLACES.some(([n]) => n === stage);
    assert.ok(isPlace(theme));
    for (const axis of [undefined, 'x']) {
      const { ctx, seen } = notebook();
      assert.equal(drawPlacePlatform2D(ctx, theme, { x: 0, y: -100, width: 200, height: 22, axis }, -122, 2), true);
      assert.equal(seen.depth, 0);
      assert.ok(seen.ops.length >= 3);
    }
    assert.ok(PLACE_CRATERS[theme].lipCol);
    if (walled) assert.match(placeMotes(theme), /^#[0-9a-f]{6}$/, 'its walls hide the distance; the motes take its light');
    else assert.notEqual(getDepthProfile2D(theme), getDepthProfile2D('nowhere'));
    const { ctx, seen } = notebook();
    getStoryMonitor(theme).paint(ctx, 1024, 440);
    assert.equal(seen.depth, 0, `${theme}: the wall leaves the canvas as it was`);
    assert.ok(seen.ops.length > (walled ? 3 : 30), `${theme}: ${seen.ops.length} shapes on the wall`); // the rooms stamp whole sheets
  }
});

test('Places: cards and windows on the wall are ink on paper, and the cards stay clear of the doors', () => {
  const sm = new StageManager();
  for (const [stage, theme] of ROOMS) {
    sm.loadStage(stage);
    const { ctx, seen } = notebook();
    const boxes = [];
    ctx.drawImage = (card, ...box) => boxes.push(box); // each card is painted once, then stamped
    assert.equal(drawPlaceIcons2D(ctx, theme, sm.desktopIcons), true);
    assert.equal(boxes.length, sm.desktopIcons.length);
    for (const [x, y, w, h] of boxes) if (Math.abs(x + w / 2) > 760) assert.ok(y + h < -190, `stage ${stage}: a card hangs in the door`);
    assert.equal(drawPlacePopups2D(ctx, theme, sm.errorPopups), true);
    assert.equal(seen.depth, 0);
  }
  assert.equal(drawPlaceIcons2D(notebook().ctx, 'nowhere', []), false);
  assert.equal(drawPlacePopups2D(notebook().ctx, 'nowhere', []), false);
});

test('Place tiles: every tile covers its square and none looks like another', () => {
  const kinds = new Set([...Object.keys(PLACE_PALETTES), ...Object.values(PLACE_LOOKS).flatMap((l) => [l.floor, l.sub, l.platform, l.moving, l.door])]);
  const drawn = new Map();
  for (const kind of kinds) {
    assert.ok(isPlaceTile(kind), kind);
    const { ctx, seen } = notebook();
    assert.equal(paintPlaceTile(ctx, kind, 0, 0, 64), true);
    assert.equal(seen.depth, 0);
    assert.match(seen.ops[0], /^fillRect .* 0,0,64,64$|^fillRect .* 0,0,(16,16|32,32|64,16)$/, `${kind} starts with its ground`);
    assert.ok(seen.ops.length + seen.texts.length >= 5, `${kind}: ${seen.ops.length} shapes`);
    const look = seen.ops.join('|');
    assert.equal(drawn.has(look), false, `${kind} looks like ${drawn.get(look)}`);
    drawn.set(look, kind);
  }
  assert.equal(paintPlaceTile(notebook().ctx, 'anvil_iron'), false);
  // Creative mode offers drawn blocks only, and each one wears its own colours
  const page = readFileSync(new URL('../3d/index.html', import.meta.url), 'utf8');
  const offered = [...page.slice(page.indexOf('creative-block-select')).split('</select>')[0].matchAll(/value="(\w+)"/g)].map((m) => m[1]);
  assert.ok(offered.length >= 21);
  for (const kind of offered) assert.ok(PLACE_PALETTES[kind] && isPlaceTile(kind), kind);
});

test('The Spillover: the loose files take the blows the old blocks took', () => {
  assert.ok(SPILLOVER_BLOCKS.every((b) => isLooseFile(b.texKey)));
  assert.deepEqual(SPILLOVER_BLOCKS.filter((b) => b.armedOnHit).map((b) => b.texKey), ['zip_bomb', 'error_dialog']);
  assert.ok(bursts('firework_box') && bursts('zip_bomb') && !bursts('folder'));
  assert.ok(opens('present') && opens('error_dialog') && !opens('zip_bomb'));
});

test('The Drawing Vault: the locks open as the room empties, and the last one with the goal', () => {
  const was = [waves.zombies, waves.spawnQueue];
  try {
    waves.zombies = [];
    waves.spawnQueue = Array.from({ length: 16 }, () => ({}));
    const sm = stages('drawing_vault', { stageTime: 0 });
    placeLife.reset(18);
    const seen = [];
    for (let left = 16; left >= 0; left--) {
      waves.spawnQueue.length = left;
      sm.stageTime += 0.1;
      placeLife.step(0.1, sm, null);
      seen.push(placeLife.locks);
    }
    assert.equal(seen[0], 0);
    assert.ok(seen.every((n, i) => i === 0 || n >= seen[i - 1]), 'a lock never closes again');
    assert.equal(seen.at(-1), 11, 'one stays shut until the goal is met');
    sm.isObjectiveComplete = true;
    placeLife.step(0.1, sm, null);
    assert.equal(placeLife.locks, 12);
    placeLife.step(0.1, { ...sm, stageTime: 0, isObjectiveComplete: false }, null);
    assert.equal(placeLife.locks, 0, 'a fresh try starts with all of them shut');
  } finally {
    [waves.zombies, waves.spawnQueue] = was;
    placeLife.reset();
  }
});

test('The Updraft: the pinwheels follow the tailwind', () => {
  const was = [stageRules.rule, stageRules.s];
  try {
    const sm = stages('updraft', { currentStage: 20, stageTime: 0 });
    const run = (s) => {
      stageRules.rule = {};
      stageRules.s = s;
      const from = placeLife.spin;
      for (let i = 0; i < 60; i++) { sm.stageTime += 1 / 60; placeLife.step(1 / 60, sm, null); }
      return placeLife.spin - from;
    };
    placeLife.reset(20);
    const calm = run({ state: 'calm' });
    const right = run({ state: 'blow', dir: 1 });
    const left = run({ state: 'blow', dir: -1 }) + run({ state: 'blow', dir: -1 });
    assert.ok(calm > 0 && right > calm * 3, `${calm} ${right}`);
    assert.ok(left < 0, 'and turn round with it');
  } finally {
    [stageRules.rule, stageRules.s] = was;
    placeLife.reset();
  }
});

test('Hushabye City: a noise lights the nearest star, and it goes out again', () => {
  const sm = stages('hushabye_city', { currentStage: 21, stageTime: 0 });
  placeLife.reset(21);
  const step = (player) => { sm.stageTime += 1 / 60; placeLife.step(1 / 60, sm, player); };
  step({ x: STAR_GAP * 2 + 20, vx: 0, isGrounded: true, pose: 'idle' });
  assert.equal(placeLife.star(2), 0, 'standing still is quiet');
  step({ x: STAR_GAP * 2 + 20, vx: 240, isGrounded: true, pose: 'run' });
  const steps = placeLife.star(2);
  step({ x: STAR_GAP * 2 + 20, vx: 0, pose: 'attack_jab' });
  assert.ok(steps > 0 && placeLife.star(2) > steps, 'a blow is louder than steps');
  assert.equal(placeLife.star(1), 0);
  for (let i = 0; i < 90; i++) step(null);
  assert.equal(placeLife.star(2), 0);
  assert.equal(placeLife.star(99), 0, 'there are no stars out there');
  placeLife.reset();
});

test('Half-Drawn Village: the paint follows the houses, and covers everything at the end', () => {
  const was = [stageRules.rule, stageRules.goal];
  try {
    const sm = stages('pencil_village', { currentStage: 25, stageTime: 0 });
    placeLife.reset(25);
    const run = (goal) => {
      stageRules.rule = {};
      stageRules.goal = goal;
      for (let i = 0; i < 300; i++) { sm.stageTime += 1 / 60; placeLife.step(1 / 60, sm, null); }
      return village.edge;
    };
    const [torn, half, nearly] = [run(0.3), run(0.6), run(1)];
    assert.ok(torn < half - 300 && half < nearly - 300, `${torn} ${half} ${nearly}`);
    assert.ok(torn > -760 && nearly < 1300, 'there is always some of both while the fight is on');
    const shapes = () => {
      const { ctx, seen } = notebook();
      drawPlaceRoom2D(ctx, sm, 0, () => {});
      return seen.ops.filter((o) => o.startsWith('fillRect #fffaf0')).length; // the sheet of paper
    };
    assert.equal(shapes(), 1);
    sm.isObjectiveComplete = true;
    assert.ok(run(1) > 1300, 'past the end of the stage');
    assert.equal(shapes(), 0, 'no paper is left');
  } finally {
    [stageRules.rule, stageRules.goal] = was;
    placeLife.reset();
  }
});

test('Places in 3D: nothing below head height stands where the fighters go, and a new stage clears it all', () => {
  const stageManager = {
    currentStage: 1, maxStage: 34, stageName: '', theme: 'desktop', stageTime: 0, isObjectiveComplete: false, isTrophyRoom: false,
    platforms: [], movingPlatforms: [], laserHazards: [], lavaHazards: [], errorPopups: [], desktopIcons: [],
    entranceDoor: { x: -930, y: 0 }, exitDoor: { x: 890, y: 0, isOpen: false },
    loadStage() {}, enterTrophyRoom() {}, update() {}, getAllSolidPlatforms() { return [...this.platforms, ...this.movingPlatforms]; }
  };
  const director = { spawnQueue: [], zombies: [], generateWaveQueue() {}, queueWaveRecipe() {}, spawnZombie() {}, update() {}, getSafeSpawnX: () => 520 };
  extendCampaignFor3D(stageManager, director);
  const scene = new THREE.Scene();
  const arena = new Arena3DBuilder(scene, stageManager);
  const box = new THREE.Box3();
  for (const [stage, theme] of [...ROOMS, ...LATE, ...PLACES]) {
    if (stage < 18 || stage === 34) Object.assign(stageManager, { currentStage: stage, theme });
    else stageManager.loadStage(stage);
    assert.equal(stageManager.theme, theme);
    const empty = new THREE.Group();
    const props = arena.group;
    arena.group = empty;
    assert.equal(arena.buildPlace(theme), true);
    arena.group = props;
    empty.updateMatrixWorld(true);
    let count = 0;
    empty.traverse((m) => {
      if (!m.isMesh) return;
      count++;
      if (m.name === 'fallingZero' || (m.material.transparent && m.material.opacity < 0.6)) return; // light and digits, not things
      box.setFromObject(m);
      if (box.max.y < 0.05) return; // lies flat on the floor
      const atTheEdge = Math.min(Math.abs(box.min.x), Math.abs(box.max.x)) > 27.5; // flags and ribbons mark where the ground stops
      if (box.min.y < 2.4 && box.max.y > 0 && !atTheEdge) assert.ok(box.max.z <= -10.6, `${theme}: something reaches z ${box.max.z.toFixed(2)} at height ${box.min.y.toFixed(2)}`);
    });
    assert.ok(count > (PLACES.some(([n]) => n === stage) ? 25 : 12) && count < 420, // most of a room is fused into a few
      `${theme}: ${count} meshes`);
    for (let i = 0; i < 40; i++) { stageManager.stageTime = i * 0.37; arena.stepPlace(0.05, stageManager.stageTime); }
    empty.traverse((o) => assert.ok(Number.isFinite(o.position.x + o.position.y + o.rotation.z + o.scale.y), `${theme} keeps its numbers`));
  }
  assert.equal(arena.buildPlace('nowhere'), false);
  stageManager.loadStage(23);
  arena.rebuildForStage();
  const ice = arena.place;
  stageManager.loadStage(24);
  arena.rebuildForStage();
  assert.ok(ice.notes && !arena.place.notes, 'the next room knows nothing of the last');
});
