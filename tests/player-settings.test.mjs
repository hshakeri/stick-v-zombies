// ============================================================================
// Player settings (3d/js/player_settings.js, 3d/js/telegraph_palette.js):
// volume, key remapping, the Settings panel and the colour-blind palette.
// ============================================================================
import { DIFFICULTY_SETTING, difficulty, setDifficulty } from '../3d/js/difficulty.js?v=1.0';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BASE_MUSIC_GAIN,
  BASE_SFX_GAIN,
  KEY_BINDINGS_SETTING,
  MUSIC_VOLUME_SETTING,
  PlayerSettings,
  REMAPPABLE_ACTIONS,
  installKeyRemap,
  isBindableKey,
  keyLabel,
  mountSettingsPanel, mountStoryOffer,
  organizeSettings
} from '../3d/js/player_settings.js?v=1.5';
import {
  TELEGRAPH_PALETTES,
  TELEGRAPH_PALETTE_SETTING,
  onTelegraphPaletteChange,
  setTelegraphPalette,
  telegraphPalette
} from '../3d/js/telegraph_palette.js?v=1.0';
import { drawBossFloorTelegraphs2D, drawLaserColorblind2D, drawLaserWarmups2D } from '../2d/arenas2d.js?v=13.3';
import { drawWindupAlert } from '../3d/js/game_feel.js?v=3.4';
import { createFightSim, runStageSmoke } from './support/fight-sim.mjs';

function fakeSave(settings = {}) {
  return {
    settings: { ...settings },
    getSetting(k, fallback) { return this.settings[k] ?? fallback; },
    setSetting(k, v) { this.settings[k] = v; }
  };
}

function fakeAudio({ started = true } = {}) {
  const param = () => ({ value: -1, setValueAtTime(v) { this.value = v; } });
  const a = {
    ctx: null,
    bgmGain: null,
    sfxGain: null,
    inits: 0,
    init() {
      this.inits++;
      this.ctx = { currentTime: 0 };
      this.bgmGain = { gain: param() };
      this.sfxGain = { gain: param() };
      this.bgmGain.gain.value = BASE_MUSIC_GAIN;
      this.sfxGain.gain.value = BASE_SFX_GAIN;
    }
  };
  if (started) a.init();
  return a;
}

/** Records the colour of every stroke, fill and text a drawing makes. */
function recordingCtx() {
  const ops = [];
  const state = { strokeStyle: '#000', fillStyle: '#000', lineWidth: 1, globalAlpha: 1 };
  const ctx = new Proxy(state, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'stroke') return () => ops.push({ op: 'stroke', color: t.strokeStyle, width: t.lineWidth });
      if (k === 'fill' || k === 'fillRect') return () => ops.push({ op: 'fill', color: t.fillStyle });
      if (k === 'fillText') return () => ops.push({ op: 'text', color: t.fillStyle });
      return () => {};
    },
    set(t, k, v) {
      t[k] = v;
      return true;
    }
  });
  return { ctx, ops };
}

test.afterEach(() => setTelegraphPalette('default'));

// ---------------------------------------------------------------------------
// Volume
// ---------------------------------------------------------------------------
test('Volume: music and effects scale their own buses and are remembered', () => {
  const save = fakeSave();
  const audio = fakeAudio();
  const s = new PlayerSettings({ save, audio });
  assert.equal(audio.bgmGain.gain.value, BASE_MUSIC_GAIN, 'full volume keeps the engine levels');
  s.setMusicVolume(0.4);
  s.setSfxVolume(0.5);
  assert.ok(Math.abs(audio.bgmGain.gain.value - BASE_MUSIC_GAIN * 0.4) < 1e-9);
  assert.ok(Math.abs(audio.sfxGain.gain.value - BASE_SFX_GAIN * 0.5) < 1e-9);
  s.setMusicVolume(7);
  assert.equal(s.musicVolume, 1, 'clamped to 0..1');
  s.setMusicVolume(0);
  assert.equal(audio.bgmGain.gain.value, 0, 'music can be silenced on its own');
  assert.equal(save.settings[MUSIC_VOLUME_SETTING], 0);

  // Next visit: the engine starts on the first click, and the saved levels follow it.
  const later = fakeAudio({ started: false });
  const s2 = new PlayerSettings({ save, audio: later });
  assert.equal(s2.musicVolume, 0);
  assert.equal(s2.sfxVolume, 0.5);
  later.init();
  assert.equal(later.bgmGain.gain.value, 0);
  assert.ok(Math.abs(later.sfxGain.gain.value - BASE_SFX_GAIN * 0.5) < 1e-9);
  assert.equal(later.inits, 1);
});

// ---------------------------------------------------------------------------
// Key remapping
// ---------------------------------------------------------------------------
class FakeKeyEvent extends Event {
  constructor(type, init = {}) {
    super(type, init);
    this.code = init.code;
    this.key = init.key;
    this.repeat = Boolean(init.repeat);
  }
}

/** A window that relays like the browser does, plus a "game" listener recording what it hears. */
function remapHarness(settings) {
  const win = new EventTarget();
  installKeyRemap(settings, win, { EventCtor: FakeKeyEvent });
  const heard = [];
  win.addEventListener('keydown', (e) => heard.push(`down:${e.code}`));
  win.addEventListener('keyup', (e) => heard.push(`up:${e.code}`));
  const press = (code, type = 'keydown') => win.dispatchEvent(new FakeKeyEvent(type, { code, cancelable: true }));
  return { win, heard, press };
}

test('Keys: a bound key presses its action\'s built-in key and nothing else', () => {
  const save = fakeSave();
  let resets = 0;
  const s = new PlayerSettings({ save, input: { resetHeldInputs: () => resets++ } });
  const { heard, press } = remapHarness(s);
  assert.equal(s.bindKey('attack', 'KeyU'), true);
  assert.equal(resets, 1, 'held keys are let go when a binding changes');
  press('KeyU');
  press('KeyU', 'keyup');
  assert.deepEqual(heard, ['down:KeyJ', 'up:KeyJ'], 'U reaches the game as J (Attack)');
  heard.length = 0;
  press('KeyQ');
  assert.deepEqual(heard, ['down:KeyQ'], 'the usual keys keep working');
  assert.deepEqual(save.settings[KEY_BINDINGS_SETTING], { attack: 'KeyU' });

  // A key does one action: binding it again moves it.
  s.bindKey('jump', 'KeyU');
  assert.equal(s.keyFor('attack'), null);
  heard.length = 0;
  press('KeyU');
  assert.deepEqual(heard, ['down:Space']);

  // Swapping two built-in keys does not loop.
  s.bindKey('jump', 'KeyJ');
  s.bindKey('attack', 'Space');
  heard.length = 0;
  press('KeyJ');
  press('Space');
  assert.deepEqual(heard, ['down:Space', 'down:KeyJ']);

  s.resetKeys();
  heard.length = 0;
  press('KeyU');
  assert.deepEqual(heard, ['down:KeyU']);
});

test('Keys: Escape, Tab, P and function keys stay reserved; bad saved bindings are dropped', () => {
  for (const code of ['Escape', 'Tab', 'KeyP', 'F5', '', undefined]) assert.equal(isBindableKey(code), false, String(code));
  assert.equal(isBindableKey('KeyU'), true);
  const s = new PlayerSettings({ save: fakeSave({ [KEY_BINDINGS_SETTING]: { attack: 'KeyU', roll: 'Escape', fly: 'KeyO', grab: 'KeyU' } }) });
  assert.deepEqual(s.bindings, { attack: 'KeyU' }, 'reserved keys, unknown actions and duplicates are dropped');
  assert.equal(s.bindKey('roll', 'Escape'), false);
  assert.equal(s.bindKey('dance', 'KeyI'), false);
});

test('Keys: typing into a field or choosing a key in the panel is never remapped', () => {
  const s = new PlayerSettings({ save: fakeSave() });
  const { heard, win } = remapHarness(s);
  s.bindKey('attack', 'KeyU');
  s.capturing = 'roll';
  win.dispatchEvent(new FakeKeyEvent('keydown', { code: 'KeyU' }));
  assert.deepEqual(heard, ['down:KeyU'], 'the panel hears the real key while it waits for one');
  s.capturing = null;

  const relay = installKeyRemap(s, new EventTarget(), { EventCtor: FakeKeyEvent });
  for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) {
    let stopped = false;
    relay({ type: 'keydown', code: 'KeyU', target: { tagName }, stopImmediatePropagation: () => { stopped = true; } });
    assert.equal(stopped, false, `a key typed into a ${tagName} is left alone`);
  }
});

test('Keys: in 3D "up" steps back with W; in 2D it is the up arrow', () => {
  assert.equal(new PlayerSettings({ edition: '3d' }).builtInKey('up'), 'KeyW');
  assert.equal(new PlayerSettings({ edition: '2d' }).builtInKey('up'), 'ArrowUp');
  for (const a of REMAPPABLE_ACTIONS) {
    assert.ok(new PlayerSettings({ edition: '2d' }).builtInKey(a.id), a.id);
    assert.ok(new PlayerSettings({ edition: '3d' }).builtInKey(a.id), a.id);
  }
  assert.equal(keyLabel('KeyU'), 'U');
  assert.equal(keyLabel('ArrowLeft'), '←');
  assert.equal(keyLabel('ShiftRight'), 'Right Shift');
  assert.equal(keyLabel('Numpad4'), 'Num 4');
});

// ---------------------------------------------------------------------------
// The Settings panel
// ---------------------------------------------------------------------------
function fakeDoc() {
  const byId = new Map();
  const listeners = [];
  const make = (tag) => {
    const classes = new Set();
    const node = {
      tagName: tag.toUpperCase(),
      children: [],
      attrs: {},
      handlers: {},
      textContent: '',
      value: '',
      disabled: false,
      style: {},
      parent: null,
      get id() { return this.attrs.id || ''; },
      set className(v) { classes.clear(); for (const c of String(v).split(/\s+/).filter(Boolean)) classes.add(c); },
      get className() { return [...classes].join(' '); },
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        contains: (c) => classes.has(c),
        toggle: (c, on) => (on ? classes.add(c) : classes.delete(c))
      },
      setAttribute(k, v) {
        this.attrs[k] = String(v);
        if (k === 'id') byId.set(String(v), this);
      },
      getAttribute(k) { return this.attrs[k] ?? null; },
      append(...nodes) {
        for (const n of nodes) {
          const child = typeof n === 'string' ? { text: n } : n;
          if (child.parent) child.parent.children = child.parent.children.filter(c => c !== child);
          child.parent = this;
          this.children.push(child);
        }
      },
      after(n) { n.parent = this.parent; (this.parent?.children || doc.body.children).push(n); },
      before(n) { n.parent = this.parent; (this.parent?.children || doc.body.children).push(n); },
      addEventListener(type, fn) { (this.handlers[type] ||= []).push(fn); },
      fire(type) { for (const fn of this.handlers[type] || []) fn({ currentTarget: this }); },
      focus() { doc.activeElement = this; }
    };
    return node;
  };
  const doc = {
    body: make('body'),
    head: make('head'),
    createElement: make,
    getElementById: (id) => byId.get(id) || null,
    defaultView: { addEventListener: (type, fn, capture) => listeners.push({ type, fn, capture }) },
    listeners
  };
  const pause = make('div');
  pause.setAttribute('id', 'pause-modal');
  const restart = make('button');
  restart.setAttribute('id', 'btn-restart-game');
  restart.className = 'secondary-btn';
  pause.append(restart);
  doc.body.append(pause);
  return doc;
}

function findAll(node, pred, out = []) {
  if (pred(node)) out.push(node);
  for (const c of node.children || []) findAll(c, pred, out);
  return out;
}
const keyEvent = (code) => ({ code, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } });

test('Panel: the dial has its own pause button, turns at once, and is remembered', () => {
  const doc = fakeDoc();
  const save = fakeSave();
  const s = new PlayerSettings({ save, audio: fakeAudio(), input: { resetHeldInputs() {} } });
  const panel = mountSettingsPanel(s, doc);
  const dial = doc.getElementById('btn-difficulty');
  assert.equal(dial.textContent, 'Difficulty: Normal');
  dial.fire('click');
  assert.equal(panel.modal.classList.contains('active'), true);
  assert.equal(doc.getElementById('settings-difficulty').hidden, false, 'it opens on the dial');
  const button = (id) => findAll(panel.modal, (n) => n.attrs?.['data-difficulty'] === id)[0];
  assert.equal(doc.activeElement, button('normal'), 'with the current setting focused');
  button('hard').fire('click');
  assert.equal(difficulty().id, 'hard');
  assert.equal(save.settings[DIFFICULTY_SETTING], 'hard');
  assert.equal(dial.textContent, 'Difficulty: Hard');
  assert.deepEqual(['story', 'normal', 'hard'].map((id) => button(id).getAttribute('aria-pressed')), ['false', 'false', 'true']);
  setDifficulty('normal');
  new PlayerSettings({ save, audio: fakeAudio(), input: { resetHeldInputs() {} } });
  assert.equal(difficulty().id, 'hard', 'the next visit starts where this one stopped');
  setDifficulty('normal');
});

test('Defeat screen: Story is offered after three losses on a stage, and taking it retries the stage', () => {
  const doc = fakeDoc();
  const save = fakeSave();
  const row = doc.createElement('div');
  const retry = doc.createElement('button');
  retry.setAttribute('id', 'btn-try-again');
  let retries = 0;
  retry.click = () => { retries++; };
  retry.parentNode = row;
  row.append(retry);
  const s = new PlayerSettings({ save, audio: fakeAudio(), input: { resetHeldInputs() {} } });
  const panel = mountSettingsPanel(s, doc);
  const offer = mountStoryOffer(s, doc);
  const box = doc.getElementById('story-offer');
  assert.equal(box.hidden, true);
  assert.deepEqual([offer(7), offer(7), offer(7)], [false, false, true]);
  assert.equal(box.hidden, false);
  doc.getElementById('btn-story-offer').fire('click');
  assert.equal(difficulty().id, 'story');
  assert.equal(retries, 1);
  assert.equal(box.hidden, true);
  panel.button.fire('click');
  assert.equal(doc.getElementById('btn-difficulty').textContent, 'Difficulty: Story');
  setDifficulty('normal');
  assert.deepEqual([offer(7), offer(7), offer(7)], [false, false, false], 'once per stage');
  assert.equal(mountStoryOffer(s, { getElementById: () => null })(1), false, 'no defeat screen, no offer');
});

test('Panel: the pause menu opens Settings; it sets volume, palette and keys, and Escape backs out', () => {
  const doc = fakeDoc();
  const save = fakeSave();
  const audio = fakeAudio();
  let resets = 0;
  const s = new PlayerSettings({ save, audio, input: { resetHeldInputs: () => resets++ } });
  const panel = mountSettingsPanel(s, doc);
  assert.ok(panel, 'mounted');
  assert.equal(doc.getElementById('btn-settings').textContent, 'Settings');
  assert.equal(mountSettingsPanel(s, doc), panel, 'mounting twice reuses the panel');
  assert.ok(doc.listeners.some((l) => l.type === 'keydown' && l.capture === true), 'listens before the game does');

  panel.button.fire('click');
  assert.equal(panel.modal.classList.contains('active'), true);

  // Volume slider.
  const music = doc.getElementById('settings-music');
  music.value = '30';
  music.fire('input');
  assert.ok(Math.abs(audio.bgmGain.gain.value - BASE_MUSIC_GAIN * 0.3) < 1e-9);

  // Palette buttons.
  doc.getElementById('settings-tab-display').fire('click');
  const cbButton = findAll(panel.modal, (n) => n.attrs?.['data-palette'] === 'colorblind')[0];
  cbButton.fire('click');
  assert.equal(telegraphPalette().id, 'colorblind');
  assert.equal(save.settings[TELEGRAPH_PALETTE_SETTING], 'colorblind');
  assert.equal(cbButton.getAttribute('aria-pressed'), 'true');

  // Choose a key for Roll, then press U.
  doc.getElementById('settings-tab-controls').fire('click');
  const rollBtn = findAll(panel.modal, (n) => n.attrs?.['data-action'] === 'roll')[0];
  rollBtn.fire('click');
  assert.equal(s.capturing, 'roll');
  assert.equal(rollBtn.textContent, 'Press a key…');
  const u = keyEvent('KeyU');
  panel.onKey(u);
  assert.equal(u.stopped, true, 'the game never sees the key being chosen');
  assert.equal(s.keyFor('roll'), 'KeyU');
  assert.equal(rollBtn.textContent, 'U');

  // P cannot be chosen; Escape cancels the wait, then closes the panel.
  rollBtn.fire('click');
  panel.onKey(keyEvent('KeyP'));
  assert.equal(s.capturing, 'roll', 'still waiting after a reserved key');
  panel.onKey(keyEvent('Escape'));
  assert.equal(s.capturing, null);
  assert.equal(panel.modal.classList.contains('active'), true, 'the first Escape only cancels the wait');
  const esc = keyEvent('Escape');
  const before = resets;
  panel.onKey(esc);
  assert.equal(esc.stopped, true, 'Escape closes Settings instead of resuming the game');
  assert.equal(panel.modal.classList.contains('active'), false);
  assert.ok(resets > before, 'held keys are let go on close');
  assert.equal(doc.activeElement, panel.button);
});

test('Settings group existing toggles, show one section at a time and return to the opening screen', () => {
  const doc = fakeDoc();
  const get = doc.getElementById;
  const attach = (id) => {
    const btn = doc.createElement('button');
    btn.setAttribute('id', id);
    get('pause-modal').append(btn);
    return btn;
  };
  const title = attach('title-options');
  let clicks = 0;
  const toggles = new Map([
    ['btn-pause-audio', 'sound'],
    ['btn-effects-toggle', 'display'],
    ['btn-splatter-toggle', 'display'],
    ['btn-pause-camera-mode', 'display'],
    ['btn-combo-cam-toggle', 'display'],
    ['btn-vibration-toggle', 'device']
  ]);
  for (const id of toggles.keys()) attach(id).addEventListener('click', () => clicks++);
  const settings = new PlayerSettings({ edition: '3d', audio: { enabled: false } });
  const panel = mountSettingsPanel(settings, doc);
  organizeSettings(doc);
  for (const [id, section] of toggles) {
    const btn = get(id);
    assert.equal(btn.parent.id, section + '-options');
    btn.fire('click');
  }
  assert.equal(clicks, toggles.size, 'reorganizing the controls keeps every original listener');
  const only = selected => {
    for (const id of ['difficulty', 'sound', 'display', 'controls', 'device']) {
      assert.equal(get('settings-' + id).hidden, id !== selected);
      assert.equal(get('settings-tab-' + id).getAttribute('aria-pressed'), String(id === selected));
    }
  };
  title.fire('click');
  only('sound');
  assert.equal(doc.activeElement, get('settings-music'));
  assert.equal(get('btn-pause-audio').getAttribute('aria-pressed'), 'false');
  get('settings-tab-controls').fire('click');
  only('controls');
  const up = findAll(panel.modal, n => n.attrs?.['data-action'] === 'up')[0];
  assert.match(up.getAttribute('aria-label'), /Step back/);
  up.fire('click');
  assert.equal(settings.capturing, 'up');
  get('settings-tab-device').fire('click');
  only('device');
  assert.equal(settings.capturing, null);
  panel.onKey(keyEvent('Escape'));
  assert.equal(doc.activeElement, title);
  panel.button.fire('click');
  only('sound');
  get('settings-done').fire('click');
  assert.equal(doc.activeElement, panel.button);
});

// ---------------------------------------------------------------------------
// Colour-blind palette
// ---------------------------------------------------------------------------
test('Palette: the colour-blind set uses yellow and sky blue, never red, and is remembered', () => {
  const cb = TELEGRAPH_PALETTES.colorblind;
  const colours = [cb.ring('warden_boss'), cb.ring('ender_dragon'), cb.ring('anything'), cb.laser, cb.alertLate, cb.accent, cb.stompRing, cb.caution];
  for (const c of colours) assert.ok(['#ffd400', '#56b4e9'].includes(c), c);
  assert.ok(cb.outline, 'it outlines every zone');
  assert.equal(TELEGRAPH_PALETTES.default.outline, null);

  const seen = [];
  const off = onTelegraphPaletteChange((p) => seen.push(p.id));
  const s = new PlayerSettings({ save: fakeSave({ [TELEGRAPH_PALETTE_SETTING]: 'colorblind' }) });
  assert.equal(s.paletteId, 'colorblind', 'loads from the save');
  setTelegraphPalette('nonsense');
  assert.equal(telegraphPalette().id, 'default', 'unknown ids fall back to default');
  off();
  assert.deepEqual(seen, ['colorblind', 'default']);
});

test('Palette 2D: floor rings, lanes, lasers and the "!" switch colours and gain an outline', () => {
  const warden = { type: 'warden_boss', x: 0, y: 0, state: 'slam_windup', dropXs: [0, -165, 165] };
  const enderman = { type: 'mutated_enderman', x: 0, y: 0, state: 'blink_windup', rollTargetX: 200, facing: 1 };
  const laser = { x: -100, y: -38, width: 200, height: 10, timer: 2.5, cycleDuration: 2.8, activeDuration: 1.2 };

  const draw = () => {
    const { ctx, ops } = recordingCtx();
    drawBossFloorTelegraphs2D(ctx, [warden, enderman], 0, 0);
    drawLaserWarmups2D(ctx, [laser]);
    drawWindupAlert(ctx, 0, 0, 0.9);
    return ops;
  };
  const before = draw();
  const strokes = (ops) => new Set(ops.filter((o) => o.op === 'stroke').map((o) => o.color));
  assert.ok(strokes(before).has('#22d3ee'), 'the Warden rings are cyan by default');
  assert.ok(strokes(before).has('#e879f9'));
  assert.ok(strokes(before).has('#ff2244'), 'the laser charges red');
  assert.ok(!strokes(before).has('#101014'), 'no outline by default');
  assert.equal(before.find((o) => o.op === 'text').color, '#ff2d55', 'the late "!" is red');

  setTelegraphPalette('colorblind');
  const after = draw();
  assert.deepEqual([...strokes(after)].sort(), ['#101014', '#56b4e9', '#ffd400'], 'only yellow, sky blue and the outline');
  const outline = after.findIndex((o) => o.op === 'stroke' && o.color === '#101014');
  assert.ok(after[outline + 1].op === 'stroke' && after[outline + 1].width < after[outline].width, 'the outline sits under a thinner colour stroke');
  assert.equal(after.find((o) => o.op === 'text').color, '#56b4e9', 'the late "!" turns sky blue');

  const { ctx, ops } = recordingCtx();
  drawLaserColorblind2D(ctx, { ...laser, timer: 0.1 });
  assert.deepEqual(ops.slice(0, 2).map((o) => o.color), ['#101014', '#ffd400'], 'a firing laser is yellow over a dark band');
});

test('Palette 2D: in the real game a firing laser is drawn yellow, and red again by default', () => {
  const sim = createFightSim({ dom: true });
  runStageSmoke(sim, 4, { seconds: 0.1, render: false });
  const sm = sim.game.stageManager;
  assert.ok(sm.laserHazards.length > 0, 'stage 4 has lasers');
  for (const l of sm.laserHazards) l.timer = 0.1; // firing
  const fills = () => {
    const { ctx, ops } = recordingCtx();
    sm.drawLaserHazards(ctx);
    return new Set(ops.filter((o) => o.op === 'fill').map((o) => o.color));
  };
  assert.ok(fills().has('#ff2244'));
  setTelegraphPalette('colorblind');
  const cb = fills();
  assert.ok(cb.has('#ffd400') && !cb.has('#ff2244'));
  assert.ok(sim.game.playerSettings, 'the 2D game carries its settings');
});
