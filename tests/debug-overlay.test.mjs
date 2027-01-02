// ============================================================================
// The optional debug overlay (3d/js/debug_overlay.js) and its Settings toggle.
// ============================================================================
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEBUG_OVERLAY_SETTING,
  DebugOverlay,
  FrameStats,
  addressWantsDebug,
  describeDevice,
  installDebugOverlay
} from '../3d/js/debug_overlay.js?v=1.0';
import { PlayerSettings, mountSettingsPanel } from '../3d/js/player_settings.js?v=1.7';

function fakeSave(settings = {}) {
  return { settings: { ...settings }, getSetting(k, f) { return this.settings[k] ?? f; }, setSetting(k, v) { this.settings[k] = v; } };
}

/** Just enough DOM for the overlay and the Settings panel. */
function fakeDoc() {
  const byId = new Map();
  const make = (tag) => {
    const classes = new Set();
    const node = {
      tagName: tag.toUpperCase(), children: [], attrs: {}, handlers: {}, style: {}, textContent: '', value: '', parent: null,
      set id(v) { this.attrs.id = v; byId.set(v, this); },
      get id() { return this.attrs.id || ''; },
      set className(v) { classes.clear(); for (const c of String(v).split(/\s+/).filter(Boolean)) classes.add(c); },
      get className() { return [...classes].join(' '); },
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c), toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) },
      setAttribute(k, v) { if (k === 'id') this.id = String(v); else this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k] ?? null; },
      append(...ns) { for (const n of ns) { const c = typeof n === 'string' ? { text: n } : n; c.parent = this; this.children.push(c); } },
      after(n) { (this.parent || doc.body).children.push(n); },
      before(n) { (this.parent || doc.body).children.push(n); },
      addEventListener(t, fn) { (this.handlers[t] ||= []).push(fn); },
      fire(t) { for (const fn of this.handlers[t] || []) fn({ stopPropagation() {} }); },
      focus() {}
    };
    return node;
  };
  const listeners = [];
  const doc = {
    body: make('body'), head: make('head'), createElement: make, getElementById: (id) => byId.get(id) || null,
    defaultView: { addEventListener: (type, fn) => listeners.push({ type, fn }) }, listeners
  };
  const pause = make('div');
  pause.id = 'pause-modal';
  const restart = make('button');
  restart.id = 'btn-restart-game';
  pause.append(restart);
  doc.body.append(pause);
  return doc;
}

const phone = {
  innerWidth: 390, innerHeight: 844, devicePixelRatio: 3,
  matchMedia: (q) => ({ matches: q.includes('coarse') }),
  performance: {},
  setTimeout: () => {}
};
const iphoneNav = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', maxTouchPoints: 5, hardwareConcurrency: 6 };

test('Debug: frame stats give fps, average, 95th percentile and worst over the last frames', () => {
  const s = new FrameStats(10);
  for (let i = 0; i < 9; i++) s.push(16);
  s.push(50);
  const r = s.summary();
  assert.equal(r.frames, 10);
  assert.ok(Math.abs(r.avgMs - 19.4) < 1e-6);
  assert.equal(r.worstMs, 50);
  assert.equal(r.p95Ms, 50);
  assert.ok(Math.abs(r.fps - 1000 / 19.4) < 1e-6);
  for (let i = 0; i < 10; i++) s.push(20);
  assert.equal(s.summary().worstMs, 20, 'old frames roll out of the window');
  s.push(NaN);
  s.push(-1);
  s.push(5000);
  assert.equal(s.summary().frames, 10, 'nonsense frame times are ignored');
});

test('Debug: ?debug or #debug in the address turns it on; other addresses do not', () => {
  for (const [search, hash, want] of [['?debug', '', true], ['?debug=1', '', true], ['?a=2&debug', '', true], ['', '#debug', true], ['?debugger=1', '', false], ['?debug=0', '', false], ['', '', false]]) {
    assert.equal(addressWantsDebug({ search, hash }), want, `${search}${hash}`);
  }
});

test('Debug: the overlay shows frame times, quality, what is on screen and the device, and copies a report', () => {
  const doc = fakeDoc();
  const save = fakeSave();
  const overlay = new DebugOverlay({
    edition: '3d', save, doc, win: phone, nav: iphoneNav,
    getInfo: () => ({ state: 'PLAYING', stage: 21, theme: 'hushabye_city', quality: { tier: 1, max: 3 }, enemies: 4, projectiles: 2, particles: 120, allies: 1, render: { calls: 210, triangles: 51234, textures: 40, geometries: 300 }, canvas: { w: 1170, h: 2532, ratio: 2 } })
  });
  for (let i = 0; i < 60; i++) overlay.frame(16.7);
  assert.equal(overlay.root, null, 'nothing is added to the page while it is off');
  overlay.setEnabled(true);
  assert.equal(save.settings[DEBUG_OVERLAY_SETTING], true, 'remembered');
  assert.ok(overlay.root && doc.body.children.includes(overlay.root), 'mounted on the page');
  const text = overlay.lines().join('\n');
  assert.match(text, /3D · PLAYING · stage 21 \(hushabye_city\)/);
  assert.match(text, /fps 60 · frame 16\.7 ms avg/);
  assert.match(text, /quality tier 1\/3/);
  assert.match(text, /enemies 4 · shots 2 · particles 120 · allies 1/);
  assert.match(text, /draw calls 210 · triangles 51234/);
  assert.match(text, /iOS Safari · touch \(5 touch\) · 390×844 @3x · 6 cores/);
  assert.match(overlay.report(), /UA: Mozilla\/5\.0 \(iPhone/);
  overlay.setEnabled(false);
  assert.equal(overlay.root.style.display, 'none');
  assert.equal(save.settings[DEBUG_OVERLAY_SETTING], false);
  assert.equal(describeDevice(phone, iphoneNav).pointer, 'touch');
});

test('Debug: F3 toggles it, and a saved choice turns it on at start', () => {
  const doc = fakeDoc();
  const handlers = [];
  const win = { ...phone, location: { search: '', hash: '' }, addEventListener: (t, fn) => handlers.push(fn) };
  const overlay = installDebugOverlay({ edition: '2d', save: fakeSave(), doc, win, nav: iphoneNav });
  assert.equal(overlay.enabled, false);
  const f3 = { code: 'F3', repeat: false, preventDefault() {} };
  handlers[0](f3);
  assert.equal(overlay.enabled, true);
  handlers[0](f3);
  assert.equal(overlay.enabled, false);
  const remembered = installDebugOverlay({ edition: '2d', save: fakeSave({ [DEBUG_OVERLAY_SETTING]: true }), doc: fakeDoc(), win, nav: iphoneNav });
  assert.equal(remembered.enabled, true);
});

test('Debug: Settings > Device turns it on and off on touch devices with no F3', () => {
  const doc = fakeDoc();
  const overlay = new DebugOverlay({ edition: '2d', save: fakeSave(), doc, win: phone, nav: iphoneNav });
  const panel = mountSettingsPanel(new PlayerSettings({ save: fakeSave() }), doc, { debugOverlay: overlay });
  const btn = doc.getElementById('settings-debug-overlay');
  assert.ok(panel && btn);
  assert.equal(btn.textContent, '🛠️ Debug overlay: OFF');
  btn.fire('click');
  assert.equal(overlay.enabled, true);
  assert.equal(btn.textContent, '🛠️ Debug overlay: ON');
  assert.equal(btn.getAttribute('aria-pressed'), 'true');
});

test('Debug: a failing info callback never breaks the game, it shows as one line', () => {
  const overlay = new DebugOverlay({ edition: '2d', save: fakeSave(), doc: fakeDoc(), win: phone, nav: iphoneNav, getInfo: () => { throw new ReferenceError("Cannot access 'stageManager' before initialization"); } });
  assert.doesNotThrow(() => overlay.setEnabled(true), 'turning it on during start-up must not throw');
  assert.match(overlay.text.textContent, /game info unavailable: Cannot access 'stageManager'/);
});

test('Debug: on a phone it shrinks to two lines under the HUD and stays below the menus', () => {
  const doc = fakeDoc();
  doc.querySelector = (sel) => (sel === '.hud-top' ? { getBoundingClientRect: () => ({ bottom: 112 }) } : null);
  const getInfo = () => ({ state: 'PLAYING', stage: 3, quality: { tier: 2, max: 2 }, enemies: 9, projectiles: 4, particles: 80, render: { calls: 120 } });
  const onPhone = new DebugOverlay({ edition: '3d', save: fakeSave(), doc, win: { ...phone, innerWidth: 844, innerHeight: 390 }, nav: iphoneNav, getInfo });
  for (let i = 0; i < 30; i++) onPhone.frame(20);
  onPhone.setEnabled(true);
  const lines = onPhone.text.textContent.split('\n');
  assert.equal(lines.length, 2, 'two short lines');
  assert.match(lines[0], /^3D fps 50 · 20\.0 ms · p95 20\.0 · worst 20\.0 · tier 2\/2$/);
  assert.match(lines[1], /^enemies 9 · shots 4 · particles 80 · 120 draws$/);
  assert.equal(onPhone.root.style.top, '118px', 'just under the HUD bar, clear of the touch controls');
  assert.match(onPhone.root.style.cssText, /z-index:90/, 'under the menus (z-index 100)');
  assert.match(onPhone.report(), /iOS Safari/, 'Copy report still has everything');

  const onDesktop = new DebugOverlay({ edition: '3d', save: fakeSave(), doc: fakeDoc(), win: { ...phone, innerWidth: 1440, innerHeight: 900, matchMedia: () => ({ matches: false }) }, nav: iphoneNav, getInfo });
  onDesktop.setEnabled(true);
  assert.ok(onDesktop.text.textContent.split('\n').length >= 6, 'the full block on a big screen');
  assert.equal(onDesktop.root.style.bottom, '8px');
});
