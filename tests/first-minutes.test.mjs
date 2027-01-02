// The first minutes: the lesson of stage 1 (3d/js/first_lesson.js), the same warning on
// every screen, the title while the game is on its way (3d/js/boot.js), a lost 3D picture
// (3d/js/lost_picture.js), and what a link or a home screen shows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createFightSim, resetGlobalSystems } from './support/fight-sim.mjs';
import { Camera } from '../js/engine/camera.js?v=12.2';
import { waves } from '../js/systems/waves.js?v=12.2';
import { combat } from '../js/systems/combat.js?v=12.2';
import { CARD_AFTER, FirstLesson, LESSON_SETTING, STEPS, firstLesson } from '../3d/js/first_lesson.js?v=1.6';
import { lessonControls } from '../3d/js/route_ui.js?v=3.2';
import { stageRules } from '../3d/js/stage_rules.js?v=2.2';
import { guardPicture } from '../3d/js/lost_picture.js?v=1.0';

createFightSim({ dom: true });
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const DT = 1 / 60;

function newPlayer(more = {}) {
  const settings = {};
  return { data: { highestStageCleared: 0, checkpoint: null, best: {}, ...more }, settings, getSetting: (k, f) => settings[k] ?? f, setSetting: (k, v) => { settings[k] = v; } };
}
/** Stage 1 with six walkers on their way, and a player who does only what the test does. */
function stageOne(save = newPlayer()) {
  resetGlobalSystems();
  waves.startWave(1);
  const lesson = new FirstLesson();
  assert.equal(lesson.arm(save, () => ({ walk: ['A', 'D'], jump: ['Space'], hit: ['Q'], roll: ['Shift'] })), true);
  const player = { x: -900, y: 0, z: 0, vx: 0, vy: 0, hp: 100, maxHp: 100, isGrounded: true, isRolling: false, isDead: false };
  const sm = { currentStage: 1, stageTime: 0 };
  const here = [];
  const run = (seconds, each) => {
    for (let t = 0; t < seconds; t += DT) {
      sm.stageTime += DT;
      each?.();
      // what WaveDirector.update does with its queue
      waves.spawnTimer -= DT;
      if (waves.spawnTimer <= 0 && waves.spawnQueue.length) {
        waves.spawnQueue.shift();
        here.push({ hp: 50, maxHp: 50, x: 0 });
        waves.spawnTimer = 0.5;
      }
      lesson.step(DT, { player, zombies: here, stageManager: sm, mega: { mode: 'campaign' }, creative: false });
    }
  };
  const beat = () => { here.shift(); combat.totalKills++; };
  return { lesson, player, sm, here, run, beat, save };
}

test('First lesson: only for somebody who has never been through stage 1', () => {
  assert.equal(FirstLesson.due(newPlayer()), true);
  assert.equal(FirstLesson.due(newPlayer({ highestStageCleared: 1 })), false);
  assert.equal(FirstLesson.due(newPlayer({ checkpoint: { stage: 3 } })), false);
  assert.equal(FirstLesson.due(newPlayer({ best: { route: { 1: { mask: 1 } } } })), false);
  const known = newPlayer();
  known.setSetting(LESSON_SETTING, true);
  assert.equal(FirstLesson.due(known), false);
  assert.equal(FirstLesson.due(null), false);
});

test('First lesson: it waits for as long as it takes, and nobody comes in meanwhile', () => {
  const { lesson, here, run, player } = stageOne();
  run(60);
  assert.equal(lesson.now, 'walk');
  assert.equal(here.length, 0, 'a minute of nothing');
  assert.equal(waves.spawnQueue.length, 6);
  run(1.2, () => { player.x += 3; });
  assert.equal(lesson.now, 'jump');
  run(2);
  assert.equal(here.length, 0, 'time to find the jump');
  run(5);
  assert.equal(here.length, 1, 'then somebody comes all the same');
  run(20);
  assert.equal(here.length, 1, 'one at a time');
});

test('First lesson: nobody is knocked out while learning, and the room opens with full health', () => {
  const { lesson, here, run, player, beat, save } = stageOne();
  run(1.2, () => { player.x += 3; });
  run(0.2, () => { player.isGrounded = false; player.vy = -300; });
  player.isGrounded = true;
  run(1);
  assert.equal(here.length, 1);
  run(3, () => { player.hp -= 1; });
  assert.equal(player.hp, 40, 'a floor of health');
  here[0].hp = 30;
  run(0.1);
  assert.equal(lesson.now, 'roll');
  beat();
  run(1.5);
  assert.equal(here.length, 1, 'the next one, to roll through');
  run(0.05, () => { player.isRolling = true; });
  assert.equal(lesson.on, false);
  assert.equal(player.hp, 100);
  assert.equal(save.settings[LESSON_SETTING], true);
  assert.equal(lesson.busy, true, 'one last card');
  run(2);
  assert.equal(lesson.busy, false);
  run(3);
  assert.equal(waves.spawnQueue.length, 0, 'everybody else is let in');
});

test('First lesson: any order, no card for somebody who knows, and two knock-outs are proof enough', () => {
  const quick = stageOne();
  quick.run(0.9, () => { quick.player.x += 4; quick.player.isGrounded = false; quick.player.vy = -200; quick.player.isRolling = true; });
  quick.player.isGrounded = true; quick.player.isRolling = false;
  quick.run(0.7, () => { quick.player.x += 4; });
  quick.run(0.5);
  quick.here[0].hp = 1;
  quick.run(0.05);
  assert.equal(quick.lesson.on, false);
  assert.ok(quick.lesson.time < CARD_AFTER && !quick.lesson.busy, 'through before the card has said a word');
  const fighter = stageOne();
  fighter.run(1.2, () => { fighter.player.x += 3; });
  fighter.run(7);
  fighter.beat();
  fighter.run(1);
  fighter.beat();
  fighter.run(0.1);
  assert.equal(fighter.lesson.on, false, 'they never rolled, and they can fight');
});

test('First lesson: another stage, the sandbox or a second player ends it without learning anything', () => {
  for (const change of [{ stageManager: { currentStage: 2 } }, { creative: true }, { mega: { mode: 'boss_rush' } }, { mega: { mode: 'campaign', p2: { active: true } } }]) {
    const { lesson, player, save, sm } = stageOne();
    lesson.step(DT, { player, zombies: [], stageManager: sm, mega: { mode: 'campaign' }, creative: false, ...change });
    assert.equal(lesson.on, false);
    assert.equal(save.settings[LESSON_SETTING], undefined);
  }
  assert.equal(firstLesson.on, false);
});

test('First lesson: the card names what is on the device in hand', () => {
  const settings = (lastDevice, own = {}) => ({ input: { lastDevice }, keyFor: (a) => own[a], actionForKey: (code) => Object.keys(own).find((a) => own[a] === code) });
  assert.deepEqual(lessonControls(settings('keyboard'), false).walk, ['A', 'D']);
  assert.deepEqual(lessonControls(settings('keyboard'), true).walk, ['W', 'A', 'S', 'D']);
  assert.deepEqual(lessonControls(settings('touch'), false).jump, ['Jump']);
  assert.deepEqual(lessonControls(settings('touch'), false).walk, ['Stick']);
  const arrows = { ...settings('touch'), save: { getSetting: (key, usual) => (key === 'touchMove' ? 'arrows' : usual) } };
  assert.deepEqual(lessonControls(arrows, false).walk, ['⬅', '➡'], 'with the arrows switched on');
  assert.deepEqual(lessonControls(settings('gamepad'), true).walk, ['Left stick']);
  assert.deepEqual(lessonControls(settings('keyboard', { attack: 'KeyP' }), false).hit, ['P'], 'their own key');
  for (const device of ['keyboard', 'touch', 'gamepad']) for (const step of STEPS) assert.ok(lessonControls(settings(device), false)[step].length);
});

test('The rule of stage 1 begins when the lesson is over, and is still said out loud', () => {
  resetGlobalSystems();
  waves.startWave(1);
  waves.spawnQueue.length = 4;
  stageRules.reset();
  stageRules.watch({ stageManager: { currentStage: 1, stageTime: 40 }, mega: { mode: 'campaign' } });
  assert.equal(stageRules.total, 4, 'it counts who is left');
  assert.equal(stageRules.since, 40);
  stageRules.reset();
});

test('Every screen: the first enemies start equally far away', () => {
  const far = (width, height) => {
    resetGlobalSystems();
    const camera = new Camera({ clientWidth: width, clientHeight: height });
    const player = { x: -900, y: 0, facing: 1 };
    camera.snapTo(player);
    waves.spawnSerial = 0;
    return waves.getSafeSpawnX(player, camera) - player.x;
  };
  const desktop = far(1280, 720);
  assert.ok(desktop > 1000);
  for (const [w, h] of [[667, 375], [740, 360], [844, 390], [932, 430], [390, 844], [1024, 768]]) assert.ok(Math.abs(far(w, h) - desktop) < 45, `${w} x ${h}: ${far(w, h).toFixed(0)} against ${desktop.toFixed(0)}`);
});

test('Phones see more of the room, desktops see what they always saw', () => {
  const zoom = (width, height) => {
    const camera = new Camera({ clientWidth: width, clientHeight: height });
    camera.snapTo({ x: 0, y: 0 });
    for (let i = 0; i < 240; i++) camera.update(DT, { x: 0, y: 0, vx: 0, vy: 0, isGrounded: true }, 0);
    return camera.getEffectiveZoom();
  };
  assert.equal(zoom(1280, 720).toFixed(3), '1.000');
  assert.equal(zoom(1060, 700).toFixed(3), '1.000');
  assert.ok(844 / zoom(844, 390) > 1040);
  assert.ok(667 / zoom(667, 375) > 900);
  assert.ok(95 * zoom(667, 375) > 64, 'and Orange is still easy to see');
});

// ---------------------------------------------------------------------------
// Before the game is there, and when its picture goes
// ---------------------------------------------------------------------------

function bootPage({ needs3D = false, webgl = true, ready = false } = {}) {
  const made = [];
  const node = () => ({ className: '', innerHTML: '', kids: {}, links: [], querySelector(q) { return (this.kids[q] ??= {}); }, appendChild(a) { this.links.push(a); } });
  const note = node();
  const timers = [];
  const listeners = {};
  const window = { addEventListener: (t, f) => { listeners[t] = f; } };
  const document = {
    currentScript: { hasAttribute: () => needs3D },
    getElementById: () => note,
    querySelector: () => (ready ? {} : null),
    createElement: (tag) => {
      made.push(tag);
      return tag === 'canvas' ? { getContext: () => (webgl ? { getExtension: () => null } : null) } : {};
    }
  };
  vm.runInNewContext(read('3d/js/boot.js'), { window, document, location: { href: 'here' }, setTimeout: (f, ms) => timers.push([f, ms]) });
  return { note, window, timers, listeners };
}

test('Boot: a device without 3D is offered the 2D edition instead of a title without buttons', () => {
  const { note, window } = bootPage({ needs3D: true, webgl: false });
  assert.equal(window.__no3D, true);
  assert.match(note.kids.b.textContent, /No 3D/);
  assert.deepEqual(note.links.map((a) => a.href), ['../index.html', 'here']);
  assert.match(read('3d/js/game3d.js'), /if \(window\.__no3D\) return;/);
  assert.equal(bootPage({ needs3D: true }).window.__no3D, undefined);
  assert.equal(bootPage({ webgl: false }).window.__no3D, undefined, '2D does not ask');
});

test('Boot: a missing file or a long wait is said, and only until the menu is there', () => {
  const missing = bootPage();
  missing.listeners.error({ target: { tagName: 'SCRIPT' } });
  assert.match(missing.note.kids.b.textContent, /did not arrive/);
  const slow = bootPage();
  assert.ok(slow.timers[0][1] >= 10000);
  slow.timers[0][0]();
  assert.equal(slow.note.links.length, 1);
  const fine = bootPage({ ready: true });
  fine.timers[0][0]();
  fine.listeners.error({ target: { tagName: 'SCRIPT' } });
  assert.equal(fine.note.className, '');
});

test('A lost 3D picture stops the fight until it is back', () => {
  const listeners = {};
  const parts = {};
  const note = { setAttribute() {}, querySelector: (q) => (parts[q] ??= {}) };
  const doc = { createElement: () => note, getElementById: () => ({ appendChild() {} }) };
  const game = { state: 'PLAYING', pauseGame() { this.state = 'PAUSED'; } };
  guardPicture(game, { addEventListener: (t, f) => { listeners[t] = f; } }, doc);
  let held = false;
  listeners.webglcontextlost({ preventDefault: () => { held = true; } });
  assert.ok(held, 'or the browser never gives it back');
  assert.equal(game.state, 'PAUSED');
  assert.equal(note.hidden, false);
  listeners.webglcontextrestored();
  assert.equal(note.hidden, true);
  assert.equal(game.state, 'PAUSED', 'the player decides when it goes on');
});

test('Links and home screens: both pages describe themselves, and every picture exists', () => {
  for (const [page, up] of [['index.html', ''], ['3d/index.html', '../']]) {
    const html = read(page);
    for (const tag of ['name="description"', 'property="og:title"', 'property="og:image"', 'name="twitter:card"', 'rel="manifest"', 'rel="apple-touch-icon"', 'rel="icon"']) assert.equal(html.split(tag).length, 2, `${page}: ${tag}`);
    for (const [, href] of html.matchAll(/<link rel="(?:manifest|icon|apple-touch-icon)" href="([^"]+)"/g)) {
      assert.ok(href.startsWith(up) && existsSync(new URL(`../${href.slice(up.length)}`, import.meta.url)), href);
    }
    assert.ok(html.indexOf('boot.js') < html.indexOf('<script type="module"'), 'the sign comes first');
  }
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.deepEqual(manifest.icons.map((i) => existsSync(new URL(`../${i.src}`, import.meta.url))), [true, true, true, true]);
  assert.ok(manifest.icons.some((i) => i.purpose === 'maskable') && manifest.icons.some((i) => i.sizes === '512x512'));
  const png = readFileSync(new URL('../icons/share.png', import.meta.url));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  assert.ok(png.length < 300_000);
});
