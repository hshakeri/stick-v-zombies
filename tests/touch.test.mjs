// Phones and tablets (3d/js/touch_controls.js, device_habits.js, css/touch.css, sw.js): a stick
// and buttons for thumbs, sound that comes back, a screen that stays on, a game that needs no net.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { Camera } from '../js/engine/camera.js?v=12.2';
import { installCameraFeel2D } from '../3d/js/game_feel.js?v=4.4';
import { DEAD_ZONE, MOVE_SETTING, SIDE_SETTING, TOUCH_CHOICES, installTouchControls, nearestSpot, signSVG, squadFit, stickTo } from '../3d/js/touch_controls.js?v=1.0';
import { keepAwake, keepOnDevice, keepSoundAlive, wholeScreenWay } from '../3d/js/device_habits.js?v=1.0';
import { handsOf } from '../3d/js/two_players_ui.js?v=1.0';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const ways = (o) => Object.entries(o).filter(([, on]) => on).map(([k]) => k).sort().join('+');
const deg = (a, far = 1) => [Math.cos((a * Math.PI) / 180) * far, -Math.sin((a * Math.PI) / 180) * far];

test('The stick: eight ways in depth; in 2D walking goes first and up or down need a clear push', () => {
  const in3D = Array.from({ length: 8 }, (_, i) => ways(stickTo(...deg(i * 45), true)));
  assert.deepEqual(in3D, ['right', 'right+up', 'up', 'left+up', 'left', 'down+left', 'down', 'down+right']);
  assert.equal(ways(stickTo(...deg(20), false)), 'right', 'a thumb that walks is never quite level');
  assert.equal(ways(stickTo(...deg(-35), false)), 'right', 'walking on does not crouch');
  assert.equal(ways(stickTo(...deg(50), false)), 'right+up');
  assert.equal(ways(stickTo(...deg(-90), false)), 'down');
  assert.equal(ways(stickTo(...deg(0, DEAD_ZONE * 0.9), true)), '', 'a resting thumb does nothing');
});

test('The buttons: a near miss counts, a far one does not', () => {
  const spots = [{ name: 'attack', x: 0, y: 0, r: 30 }, { name: 'jump', x: 70, y: 0, r: 30 }];
  assert.equal(nearestSpot(4, 4, spots).name, 'attack');
  assert.equal(nearestSpot(0, 41, spots).name, 'attack');
  assert.equal(nearestSpot(38, 0, spots).name, 'jump', 'the nearer one between two');
  assert.equal(nearestSpot(0, 60, spots), null);
  assert.equal(nearestSpot(0, 41, spots, 0), null, 'gliding needs the button itself');
});

/** As much of a page as the controls touch. */
function page(size = { w: 852, h: 393 }) {
  const ids = {};
  class El extends EventTarget {
    constructor(id, box = [0, 0, 0, 0]) { super(); this.id = id; this.box = box; this.dataset = {}; this.kids = []; const on = new Set(); this.classList = { add: (c) => on.add(c), remove: (c) => on.delete(c), contains: (c) => on.has(c) }; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; if (id) ids[id] = this; }
    getBoundingClientRect() { const [left, top, width, height] = this.box; return { left, top, width, height, right: left + width, bottom: top + height }; }
    querySelector(q) { return this.map?.[q] || null; }
    removeAttribute() {} insertAdjacentHTML() {}
  }
  const root = new El('mobile-controls');
  const [zone, stick, knob, cluster] = ['', 'touch-stick', '', ''].map((id) => new El(id));
  stick.box = [16, 240, 130, 130];
  cluster.box = [590, 250, 246, 126];
  stick.map = { i: knob };
  root.map = { '.stick-zone': zone, '.stick': stick, '.action-pad': cluster };
  ['attack', 'weapon', 'grab', 'hook', 'super', 'roll', 'block', 'jump'].forEach((name, i) => new El(`vbtn-${name}`, [600 + i * 60, 300, 50, 50]));
  const html = new El('');
  const doc = Object.assign(new EventTarget(), { hidden: false, documentElement: html, getElementById: (id) => ids[id] || null });
  const win = Object.assign(new EventTarget(), { innerWidth: size.w, innerHeight: size.h, matchMedia: () => ({ matches: true }), requestAnimationFrame: (fn) => fn(), setTimeout: (fn) => fn() });
  const finger = (el, type, id, x, y) => el.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { changedTouches: [{ identifier: id, clientX: x, clientY: y }], touches: [] }));
  return { ids, root, zone, stick, cluster, html, doc, win, finger };
}

test('Thumbs on the glass: the stick starts where one lands and follows it; buttons press, glide and let go', () => {
  const p = page();
  const input = { touch: {} };
  const held = () => Object.entries(input.touch).filter(([k, on]) => on && !k.endsWith('Pressed')).map(([k]) => k).sort().join('+');
  const ui = installTouchControls({ input, doc: p.doc, win: p.win });
  assert.equal(installTouchControls({ input, doc: p.doc, win: p.win }), ui, 'once is enough');
  p.finger(p.zone, 'touchstart', 1, 150, 200);
  assert.equal(held(), '', 'landing is not walking');
  p.finger(p.zone, 'touchmove', 1, 200, 205);
  assert.equal(held(), 'right');
  p.finger(p.zone, 'touchmove', 1, 400, 205);
  p.finger(p.zone, 'touchmove', 1, 300, 205);
  assert.equal(held(), 'left', 'after a long way out, back is back at once');
  p.finger(p.cluster, 'touchstart', 2, 625, 325);
  assert.equal(held(), 'attack+left');
  assert.equal(input.touch.attackPressed, true);
  p.finger(p.cluster, 'touchmove', 2, 685, 325);
  assert.equal(held(), 'left+weapon', 'gliding on');
  p.finger(p.cluster, 'touchstart', 3, 1045, 325);
  p.finger(p.cluster, 'touchend', 2, 685, 325);
  assert.equal(held(), 'jump+left');
  p.doc.hidden = true;
  p.doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(held(), '', 'nothing stays pressed when the game goes away');
});

test('Thumbs: from the block button a thumb draws, so it does not glide', () => {
  const p = page();
  const input = { touch: {} };
  installTouchControls({ input, doc: p.doc, win: p.win });
  p.finger(p.cluster, 'touchstart', 1, 985, 325);
  p.finger(p.cluster, 'touchmove', 1, 925, 325);
  assert.ok(input.touch.block && !input.touch.roll);
});

test('The choices are kept, and nonsense in the save means the usual', () => {
  const p = page();
  const kept = { [MOVE_SETTING]: 'arrows', [SIDE_SETTING]: 'ceiling' };
  const save = { getSetting: (k, d) => kept[k] ?? d, setSetting: (k, v) => { kept[k] = v; } };
  const ui = installTouchControls({ input: { touch: {} }, save, doc: p.doc, win: p.win });
  assert.deepEqual([p.root.dataset.move, p.root.dataset.side], ['arrows', 'right']);
  ui.choose(SIDE_SETTING, 'left');
  assert.deepEqual([p.root.dataset.side, kept[SIDE_SETTING]], ['left', 'left']);
  const css = read('css/touch.css');
  for (const { options } of TOUCH_CHOICES) for (const [id] of options.slice(1)) if (id !== 'm' && id !== 'right') assert.ok(css.includes(`='${id}'`), id);
});

test('Upright and on tablets the floor stands above the thumbs; a phone held sideways keeps its height', () => {
  const view = { width: 393, height: 852 };
  const camera = new Camera({ clientWidth: view.width, clientHeight: view.height });
  installCameraFeel2D(camera);
  const hero = { x: 0, y: 0, vx: 0, vy: 0, facing: 1, isGrounded: true };
  const floorAt = () => { for (let i = 0; i < 200; i++) camera.update(1 / 60, hero, 0); return view.height / 2 - camera.y * camera.getEffectiveZoom(); };
  const p = page({ w: 393, h: 852 });
  p.cluster.box = [160, 620, 220, 180];
  const ui = installTouchControls({ input: { touch: {} }, camera, doc: p.doc, win: p.win });
  assert.ok(Math.abs(floorAt() - (620 - 22)) < 2, `${floorAt()}`);
  p.win.innerWidth = 852; p.win.innerHeight = 393;
  ui.layout();
  assert.equal(camera.floorRoom, 0);
  p.win.innerWidth = 1180; p.win.innerHeight = 820;
  p.cluster.box = [770, 580, 390, 200];
  p.stick.box = [16, 570, 215, 215];
  ui.layout();
  assert.equal(camera.floorRoom, 820 - 570 + 8, 'above the higher of the two');
});

test('The squad: between the thumbs where it fits, smaller where it just fits, else up under the score', () => {
  assert.deepEqual([700, 440, 400, 322, 300, 0].map(squadFit), ['wide', 'wide', 'small', 'small', 'top', 'top']);
  const fits = (slot, gap, pad) => 7 * slot + 6 * gap + 2 * pad;
  assert.ok(fits(50, 10, 12) <= 440 && fits(38, 6, 8) <= 322, 'the sizes in css/touch.css and css/phone.css');
});

test('Each button has a place, a size and a sign of its own, and none lies on another', () => {
  const css = read('css/touch.css');
  const names = ['jump', 'attack', 'roll', 'super', 'hook', 'weapon', 'grab', 'block'];
  const of = (text) => Object.fromEntries(names.map((name) => [name, Object.fromEntries([...(text.match(new RegExp(`\\[data-act='${name}'\\] \\{([^}]*)\\}`))?.[1] || '').matchAll(/--([xys]): ([\d.]+)/g)].map(([, k, v]) => [k, Number(v)]))]));
  const cut = css.indexOf('/* Around the thumb');
  const flat = of(css.slice(0, cut));
  const round = of(css.slice(cut));
  for (const name of names) round[name] = { ...flat[name], ...round[name] };
  for (const [which, set, wide, high] of [['flat', flat, 4.72, 2.42], ['round', round, 3.9, 3.44]]) {
    for (const a of names) {
      const { x, y, s } = set[a];
      assert.ok(x - s / 2 > -0.01 && y - s / 2 > -0.01 && x + s / 2 <= wide + 0.01 && y + s / 2 <= high + 0.01, `${which}: ${a} stays inside`);
      for (const b of names) if (a < b) assert.ok(Math.hypot(x - set[b].x, y - set[b].y) >= (s + set[b].s) / 2 - 0.02, `${which}: ${a} and ${b}`);
    }
    assert.ok(names.every((n) => set[n].s * 44 >= 38), 'no button under 38 px on the smallest phone');
  }
  assert.equal(new Set(names.map(signSVG)).size, names.length);
});

test('Both pages use the whole screen, load the same touch styles last and carry the home-screen marks', () => {
  for (const file of ['index.html', '3d/index.html']) {
    const html = read(file);
    assert.match(html, /name="viewport" content="[^"]*viewport-fit=cover/, file);
    assert.match(html, /apple-mobile-web-app-status-bar-style" content="black-translucent"/);
    const order = ['style.css', 'touch.css', 'phone.css'].map((f) => html.indexOf(f));
    assert.ok(order[0] > 0 && order[0] < order[1] && order[1] < order[2], file);
  }
});

test('Sound: quiet in the background, and back after a call', () => {
  const log = [];
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const win = new EventTarget();
  keepSoundAlive({ sleep: () => log.push('sleep'), wake: () => log.push('wake') }, doc, win);
  doc.hidden = true; doc.dispatchEvent(new Event('visibilitychange'));
  win.dispatchEvent(new Event('focus'));
  assert.deepEqual(log, ['sleep'], 'still away');
  doc.hidden = false; doc.dispatchEvent(new Event('visibilitychange'));
  win.dispatchEvent(new Event('touchend'));
  assert.deepEqual(log, ['sleep', 'wake', 'wake']);
});

test('Sound: the engine wakes from every state a phone leaves it in, and never while asleep', async () => {
  const { audio } = await import('../js/engine/audio.js?v=12.2');
  const before = audio.ctx;
  let resumed = 0;
  for (const [state, want] of [['suspended', 1], ['interrupted', 1], ['running', 0], ['closed', 0]]) {
    resumed = 0;
    audio.ctx = { state, resume() { resumed++; return Promise.reject(new Error('not yet')); }, suspend() { return Promise.resolve(); } };
    audio.resume();
    assert.equal(resumed, want, state);
  }
  audio.ctx = { state: 'suspended', resume() { resumed++; return Promise.resolve(); }, suspend() { return Promise.resolve(); } };
  resumed = 0;
  audio.sleep(); audio.resume();
  assert.equal(resumed, 0);
  audio.wake();
  assert.equal(resumed, 1);
  audio.ctx = before;
});

test('The screen stays on while somebody plays, and only then', async () => {
  let held = 0;
  const nav = { wakeLock: { request: async () => { held++; return { addEventListener() {}, release: async () => { held--; } }; } } };
  let playing = false;
  const doc = { hidden: false };
  const step = keepAwake(() => playing, nav, doc, null);
  await step(); assert.equal(held, 0);
  playing = true;
  await step(); await step(); assert.equal(held, 1, 'one is enough');
  doc.hidden = true; await step(); assert.equal(held, 0);
  doc.hidden = false; await step(); playing = false; await step(); assert.equal(held, 0);
  const without = keepAwake(() => true, {}, doc, null);
  await without(); // an older phone
});

test('The whole screen: a button where the browser can, a guide on iPhone and iPad, nothing on the Home Screen', () => {
  const phone = { navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }, matchMedia: () => ({ matches: false }) };
  assert.equal(wholeScreenWay(phone, {}), 'guide');
  const pad = { navigator: { platform: 'MacIntel', maxTouchPoints: 5, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605' }, matchMedia: phone.matchMedia };
  assert.equal(wholeScreenWay(pad, { webkitFullscreenEnabled: true }), 'guide', 'there a pull on the stick would end the full screen');
  const android = { navigator: { platform: 'Linux armv8l', maxTouchPoints: 5, userAgent: 'Mozilla/5.0 (Linux; Android 14)' }, matchMedia: phone.matchMedia };
  assert.equal(wholeScreenWay(android, { fullscreenEnabled: true }), 'button');
  assert.equal(wholeScreenWay({ ...pad, navigator: { ...pad.navigator, maxTouchPoints: 0 } }, { fullscreenEnabled: true }), 'button', 'a Mac');
  assert.equal(wholeScreenWay({ ...phone, navigator: { ...phone.navigator, standalone: true } }, {}), 'on');
  assert.equal(wholeScreenWay({ navigator: { userAgent: 'Windows' }, matchMedia: phone.matchMedia }, {}), 'none');
});

test('On the device: only where the game is served for good', () => {
  const win = (href) => ({ location: new URL(href), document: { readyState: 'loading' }, addEventListener() {} });
  const nav = { serviceWorker: {} };
  assert.equal(keepOnDevice({ win: win('https://example.github.io/stick-v-zombies/'), nav }), true);
  assert.equal(keepOnDevice({ win: win('http://localhost:8088/'), nav }), false, 'while developing, files change under the same address');
  assert.equal(keepOnDevice({ win: win('http://192.168.0.4:8088/'), nav }), false);
  assert.equal(keepOnDevice({ win: win('https://example.github.io/stick-v-zombies/'), nav: {} }), false);
});

// --- sw.js, in a room of its own ---------------------------------------------
// Made-up files: ONE and TWO keep scripts/bump-version.mjs from giving them real versions.
const ONE = '?v=' + '1.0';
const TWO = '?v=' + '1.1';
function worker(files) {
  const scope = 'https://game.test/stick/';
  const store = new Map();
  const net = { up: true, hits: [] };
  const key = (r) => (typeof r === 'string' ? r : r.url);
  const cache = {
    match: async (r) => store.get(key(r))?.clone(), put: async (r, res) => { store.set(key(r), res); },
    delete: async (r) => store.delete(key(r)), keys: async () => [...store.keys()].map((url) => ({ url }))
  };
  const on = {};
  const self = { registration: { scope }, skipWaiting() {}, clients: { claim: async () => {} }, addEventListener: (type, fn) => { on[type] = fn; } };
  const fetch = async (r) => {
    const url = key(r);
    net.hits.push(url);
    if (!net.up) throw new TypeError('no net');
    const body = files[url.slice(scope.length)];
    return new Response(body ?? '', { status: body === undefined ? 404 : 200 });
  };
  vm.runInNewContext(read('sw.js'), { self, caches: { open: async () => cache, keys: async () => ['stick-vs-zombies-0', 'other'], delete: async (n) => { net.gone = n; } }, fetch, URL, Response, Set, Promise, setTimeout, console });
  const wait = async (type, e = {}) => { let p; on[type]({ ...e, waitUntil: (x) => { p = x; } }); await p; };
  const ask = async (path, mode = 'no-cors', method = 'GET') => { let p = null; on.fetch({ request: { url: new URL(path, scope).href, mode, method, headers: new Headers() }, respondWith: (x) => { p = x; } }); return p && (await p); };
  return { net, store, wait, ask, scope, settle: () => new Promise((r) => setTimeout(r, 20)) };
}
const SITE = () => ({
  '': `<link rel="stylesheet" href="css/a.css${ONE}"><script type="module" src="js/first.js${ONE}"></script><link rel="modulepreload" href="js/b.js${ONE}"><a href="https://elsewhere.test/x.js">x</a>`,
  '3d/': `<link rel="stylesheet" href="../css/a.css${ONE}"><script type="module" src="js/third.js${ONE}"></script>`,
  [`css/a.css${ONE}`]: 'a', [`js/first.js${ONE}`]: 'old', [`js/b.js${ONE}`]: 'b', [`3d/js/third.js${ONE}`]: 'game', '3d/voice/ch1-9eebde5e.mp3': 'voice'
});

test('Without a connection: after one visit both editions open from the device', async () => {
  const w = worker(SITE());
  await w.wait('install');
  assert.equal(w.store.size, 6, [...w.store.keys()].join());
  await w.wait('activate');
  assert.equal(w.net.gone, 'stick-vs-zombies-0', 'an older store goes');
  w.net.up = false;
  assert.match(await (await w.ask('', 'navigate')).text(), /first\.js/);
  assert.match(await (await w.ask('3d/index.html?x=1', 'navigate')).text(), /third\.js/);
  assert.equal(await (await w.ask(`js/first.js${ONE}`)).text(), 'old');
  await assert.rejects(w.ask(`js/never-seen.js${ONE}`));
});

test('A new release is there on the next visit, and the old files go', async () => {
  const files = SITE();
  const w = worker(files);
  await w.wait('install');
  w.net.hits.length = 0;
  assert.equal(await (await w.ask(`js/first.js${ONE}`)).text(), 'old');
  assert.equal(w.net.hits.length, 0, 'what never changes is not asked for again');
  files[''] = files[''].replace(`first.js${ONE}`, `first.js${TWO}`);
  files[`js/first.js${TWO}`] = 'new';
  assert.ok((await (await w.ask('', 'navigate')).text()).includes(`first.js${TWO}`));
  await w.settle();
  assert.deepEqual([...w.store.keys()].filter((u) => u.includes('first.js')), [`${w.scope}js/first.js${TWO}`]);
  assert.equal(await (await w.ask(`js/first.js${TWO}`)).text(), 'new');
});

test('A release that breaks off halfway leaves the one before it whole', async () => {
  const files = SITE();
  const w = worker(files);
  await w.wait('install');
  files[''] = files[''].replace(`first.js${ONE}`, `first.js${TWO}`).replace(`b.js${ONE}`, `b.js${TWO}`);
  files[`js/b.js${TWO}`] = 'new b'; // first.js never arrives
  await w.ask('', 'navigate');
  await w.settle();
  w.net.up = false;
  assert.ok((await (await w.ask('', 'navigate')).text()).includes(`first.js${ONE}`));
  assert.equal(await (await w.ask(`js/first.js${ONE}`)).text(), 'old');
  assert.equal(await (await w.ask(`js/b.js${ONE}`)).text(), 'b');
});

test('A release seen in one edition is there for the other, and shared files stay as long as one of them needs them', async () => {
  const files = SITE();
  const w = worker(files);
  await w.wait('install');
  files[''] = files[''].replace(`a.css${ONE}`, `a.css${TWO}`);
  files[`css/a.css${TWO}`] = 'new a';
  const third = files['3d/'];
  delete files['3d/']; // the other page does not answer just now
  await w.ask('', 'navigate');
  await w.settle();
  assert.ok(w.store.has(`${w.scope}css/a.css${ONE}`) && w.store.has(`${w.scope}css/a.css${TWO}`), 'the stored 3D page still names the old one');
  files['3d/'] = third.replace(`a.css${ONE}`, `a.css${TWO}`);
  await w.ask('3d/', 'navigate');
  await w.settle();
  assert.ok(!w.store.has(`${w.scope}css/a.css${ONE}`), 'nobody needs it any more');
  w.net.up = false;
  assert.ok((await (await w.ask('3d/', 'navigate')).text()).includes(`a.css${TWO}`));
});

test('The voices come along when the page asks, and nothing of other sites is touched', async () => {
  const w = worker(SITE());
  await w.wait('install');
  let told = null;
  await w.wait('message', { data: { keep: [`${w.scope}3d/voice/ch1-9eebde5e.mp3`, 'https://elsewhere.test/a.mp3'] }, source: { postMessage: (m) => { told = m; } } });
  assert.ok(w.store.has(`${w.scope}3d/voice/ch1-9eebde5e.mp3`) && told.kept && ![...w.store.keys()].some((u) => u.includes('elsewhere')));
  assert.equal(await w.ask(`https://elsewhere.test/a.js${ONE}`), null);
  assert.equal(await w.ask(`js/first.js${ONE}`, 'no-cors', 'POST'), null);
});

test('The page for two talks about thumbs on a phone, and about keys everywhere else', () => {
  assert.deepEqual(handsOf(false, 'keys', '2d', true)[0], ['Move', ['stick']]);
  assert.match(JSON.stringify(handsOf(true, 'keys', '3d', true)), /controller/);
  assert.equal(handsOf(true, 'pad', '2d', true).length, 9);
});
