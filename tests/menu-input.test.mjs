import test from 'node:test';
import assert from 'node:assert/strict';
import { input } from '../js/engine/input.js?v=12.2';
import { installMenuInput, menuCommand } from '../3d/js/menu_input.js?v=2.0';

const pad = (...pressed) => ({
  axes: [0, 0],
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) }))
});

test('Standard pad gives confirm, back, Start, Select and directional menu commands', () => {
  for (const [index, expected] of [[0, 'confirm'], [1, 'back'], [8, 'shop'], [9, 'start'],
    [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']]) {
    assert.equal(menuCommand(pad(index)), expected);
  }
  assert.equal(menuCommand(pad(2)), null);
  assert.equal(menuCommand(null), null);
  assert.equal(menuCommand({ ...pad(), axes: [0.2, -0.25] }), null);
  assert.equal(menuCommand({ ...pad(), axes: [0, 0.75] }), 'down');
  assert.equal(menuCommand({ ...pad(), axes: [0, -0.75] }), 'up');
});

test('Depth stick is symmetric in 3D, 2D retains the firmer crouch threshold', () => {
  const gp = pad();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [null, gp] } });
  try {
    for (const [depth, axis, up, down] of [
      [true, -.5, true, false], [true, .5, false, true], [true, .25, false, false],
      [false, .5, false, false], [false, .7, false, true]
    ]) {
      input.depth3D = depth;
      gp.axes[1] = axis;
      input.update();
      assert.deepEqual([input.actions.up, input.actions.down], [up, down]);
    }
  } finally {
    input.depth3D = false;
    input.resetHeldInputs();
    if (previous) Object.defineProperty(globalThis, 'navigator', previous);
    else delete globalThis.navigator;
  }
});

test('Headless games do not install browser listeners', () => {
  assert.equal(installMenuInput({}, {}, null), undefined);
});

// A small browser stand-in lets these tests exercise the same event boundary
// as a frame: keydown reaches the window, then the overlay class changes.
function menuFixture(saved = false) {
  const win = Object.assign(new EventTarget(), {
    queueMicrotask: fn => fn(),
    performance: { now: () => 0 },
    MutationObserver: class { constructor(sync) { win.sync = sync; win.watched = []; } observe(node, what) { win.watched.push([node, what]); } }
  });
  const elements = {};
  let active;
  const doc = {
    defaultView: win, documentElement: { dataset: {} },
    getElementById: id => elements[id] || null,
    querySelector: selector => selector === '.modal-overlay.active' ? active : null,
    querySelectorAll: () => []
  };
  const menu = (id, ...ids) => {
    const items = ids.map(name => elements[name] = {
      id: name, tabIndex: 0, getClientRects: () => [{}],
      focus() { doc.activeElement = this; },
      blur() { doc.activeElement = null; }
    });
    return { id, contains: item => items.includes(item), querySelectorAll: () => items };
  };
  const title = menu('title-screen', saved ? 'btn-continue-game' : 'btn-start-game', 'title-options', 'title-modes', 'other');
  const pause = menu('pause-modal', 'btn-resume-game', 'btn-settings');
  const settings = menu('settings-modal', 'settings-music', 'settings-done');
  const show = screen => { active = screen; win.sync(); };
  const game = {
    state: 'TITLE',
    resumeGame() { game.state = 'PLAYING'; show(null); },
    pauseGame() { game.state = 'PAUSED'; show(pause); }
  };
  const modes = menu('modes-page', 'modes-page-back', 'btn-versus-1v1');
  modes.dataset = { returnFocus: 'title-modes' };
  modes.classList = {
    contains: cls => cls === 'menu-page',
    remove: cls => { if (cls === 'active') show(title); }
  };
  elements['title-modes'].click = () => show(modes);
  elements['title-options'].click = () => {
    settings.dataset = { returnFocus: 'title-options' };
    elements['settings-done'].click = () => show(title);
    show(settings);
  };
  elements[saved ? 'btn-continue-game' : 'btn-start-game'].click = game.resumeGame;
  elements['btn-settings'].click = () => show(settings);
  elements['settings-done'].click = game.pauseGame;
  const input = { resetHeldInputs() {}, win };
  active = title;
  installMenuInput(game, input, doc);
  const key = (code, shiftKey = false) =>
    win.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code, shiftKey }));
  const press = index => { input.menuPad(pad(index)); input.menuPad(pad()); };
  return { input, game, key, press, show, menu, root: doc.documentElement, watched: win.watched, focus: () => doc.activeElement?.id };
}

test('Windows that are made later, for two players and for results, answer to a controller as well', () => {
  const { watched, show, menu, press, focus } = menuFixture();
  assert.ok(watched.some(([, what]) => what.childList), 'the page is watched for new windows');
  let closed = 0;
  const two = menu('two-players', 'back', 'two-start');
  two.querySelector = (selector) => (selector === '.two-close' ? { click() { closed++; } } : null);
  show(two);
  assert.equal(focus(), 'two-start');
  press(1);
  assert.equal(closed, 1, 'B goes back');
});

test('the title restores focus after Settings or More modes and Start uses Continue', () => {
  const { press, focus, game, key } = menuFixture(true);
  assert.equal(focus(), 'btn-continue-game');
  press(13); press(0);
  assert.equal(focus(), 'settings-music');
  press(1);
  assert.equal(focus(), 'title-options');
  press(13); press(0);
  assert.equal(focus(), 'modes-page-back');
  key('Escape');
  assert.equal(focus(), 'title-modes');
  assert.equal(game.state, 'TITLE');
  press(9);
  assert.equal(game.state, 'PLAYING');
});

test('Tab stays on the foreground panel and Back restores the Settings button', () => {
  const { input, key, press, focus, game } = menuFixture();
  assert.equal(focus(), 'btn-start-game');
  assert.equal(key('Tab', true), false);
  assert.equal(focus(), 'other');
  key('Tab');
  assert.equal(focus(), 'btn-start-game');
  press(9);
  press(9);
  assert.equal(focus(), 'btn-resume-game');
  press(13);
  press(0);
  assert.equal(focus(), 'settings-music');
  assert.equal(input.lastDevice, 'gamepad');
  key('Tab', true);
  assert.equal(focus(), 'settings-done');
  key('Escape');
  assert.equal(input.lastDevice, 'keyboard');
  assert.equal(game.state, 'PAUSED');
  assert.equal(focus(), 'btn-settings');
  press(1);
  assert.equal(game.state, 'PLAYING');
});

test('Two at one tablet: what the friend holds does not take the buttons off the glass, what player 1 picks up does', () => {
  const { input, game, key, show, root } = menuFixture();
  const finger = () => input.win.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'touch' }));
  const theirs = (index) => { input.menuPad(pad(index), true); input.menuPad(pad(), true); };
  const now = () => `${game.state} ${root.dataset.inputDevice}`;
  show(null);
  game.state = 'PLAYING';
  finger();
  key('ArrowLeft');
  assert.equal(now(), 'PLAYING keyboard', 'alone, the last device counts');
  input.guestKey = (code) => code.startsWith('Arrow');
  finger();
  key('ArrowLeft');
  theirs(0);
  assert.equal(now(), 'PLAYING touch');
  theirs(9);
  assert.equal(now(), 'PAUSED touch', 'their Start pauses');
  theirs(13);
  assert.equal(now(), 'PAUSED gamepad', 'in the menu they see where they are');
  theirs(9);
  assert.equal(now(), 'PLAYING touch', 'and then the buttons are back');
  key('KeyA');
  assert.equal(now(), 'PLAYING keyboard', 'a key of player 1');
});

test('Held confirm never jumps into play and held Start only pauses once', () => {
  const { input, game } = menuFixture();
  assert.equal(input.menuPad(pad(0)), true);
  assert.equal(game.state, 'PLAYING');
  assert.equal(input.menuPad(pad(0)), true);
  input.menuPad(pad());
  assert.equal(input.menuPad(pad(0)), false, 'new Jump press belongs to play');
  input.menuPad(pad(9));
  input.menuPad(pad(9));
  assert.equal(game.state, 'PAUSED');
  input.menuPad(pad());
  input.menuPad(pad(9));
  assert.equal(game.state, 'PLAYING');
});
