// ============================================================================
// Good manners on phones and tablets, the same in both editions:
//
//   - no zooming by accident, and no menus on a long press
//   - silence in the background, and sound again after a call, a lock or a timer
//   - the screen stays awake during a fight, also with a controller in hand
//   - the whole screen: a button where the browser allows it, and a short guide to the
//     Home Screen on iPhones (no full screen) and iPads (a pull on the stick would end it)
//   - the game stays on the device and opens without a connection (sw.js)
// ============================================================================
const IDLE_BEFORE_VOICES = 15000; // ms after the start until the rest of the voices are fetched

export const onHomeScreen = (win = globalThis.window) => win?.navigator?.standalone === true
  || ['fullscreen', 'standalone', 'minimal-ui'].some((mode) => win?.matchMedia?.(`(display-mode: ${mode})`)?.matches === true);
export const isIPhone = (nav = globalThis.navigator) => /iPhone|iPod/.test(nav?.userAgent || '');
const isIOS = (nav = globalThis.navigator) => isIPhone(nav) || (/Mac/.test(nav?.platform || nav?.userAgent || '') && nav?.maxTouchPoints > 1);

/** 'on' (nothing to do), 'button' (the browser can), 'guide' (iPhone and iPad: by the Home Screen) or 'none'. */
export function wholeScreenWay(win = globalThis.window, doc = globalThis.document) {
  if (onHomeScreen(win)) return 'on';
  if (isIOS(win?.navigator)) return 'guide';
  return doc?.fullscreenEnabled || doc?.webkitFullscreenEnabled ? 'button' : 'none';
}
export function toggleWholeScreen(doc = globalThis.document) {
  const root = doc.documentElement;
  const on = doc.fullscreenElement || doc.webkitFullscreenElement;
  const go = on ? doc.exitFullscreen || doc.webkitExitFullscreen : root.requestFullscreen || root.webkitRequestFullscreen;
  const done = go?.call(on ? doc : root, on ? undefined : { navigationUI: 'hide' });
  done?.catch?.(() => {});
  return !on;
}

/** Quiet in the background; back with the first touch after whatever took the sound away. */
export function keepSoundAlive(audio, doc = globalThis.document, win = globalThis.window) {
  const wake = () => { if (!doc.hidden) audio.wake(); };
  doc.addEventListener('visibilitychange', () => (doc.hidden ? audio.sleep() : audio.wake()));
  win.addEventListener('pagehide', () => audio.sleep());
  win.addEventListener('pageshow', wake);
  win.addEventListener('focus', wake);
  // A browser lets sound start only inside one of these
  for (const type of ['touchend', 'pointerup', 'keydown', 'click']) win.addEventListener(type, wake, { capture: true, passive: true });
}

/** Holds a wake lock while `busy()` says that somebody plays. Returns its step, for tests. */
export function keepAwake(busy, nav = globalThis.navigator, doc = globalThis.document, every = globalThis.setInterval) {
  let lock = null;
  let asking = false;
  const step = async () => {
    const want = !doc.hidden && busy();
    if (want && !lock && !asking && nav?.wakeLock?.request) {
      asking = true;
      try {
        lock = await nav.wakeLock.request('screen');
        lock.addEventListener?.('release', () => { lock = null; });
      } catch { /* low battery, or no such thing here */ }
      asking = false;
    } else if (!want && lock) {
      const was = lock;
      lock = null;
      try { await was.release(); } catch { /* gone already */ }
    }
  };
  if (nav?.wakeLock) every?.(step, 2000);
  return step;
}

/** Nothing zooms, nothing pops up and nothing bounces while fingers are busy. */
export function calmGestures(doc = globalThis.document) {
  const stop = (e) => { if (e.cancelable !== false) e.preventDefault(); };
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) doc.addEventListener(type, stop, { passive: false }); // Safari's pinch
  doc.addEventListener('dblclick', (e) => { if (!e.target?.closest?.('input, select, textarea')) stop(e); }, { passive: false });
  doc.addEventListener('contextmenu', (e) => { if (e.target?.closest?.('#mobile-controls, canvas')) stop(e); });
}

function guide(doc) {
  doc.getElementById('home-guide')?.remove();
  doc.body.insertAdjacentHTML('beforeend', `<dialog id="home-guide" aria-labelledby="home-title">
    <h2 id="home-title">The whole screen</h2><p>On ${isIPhone(doc.defaultView?.navigator) ? 'an iPhone' : 'an iPad'} that works from the Home Screen. It also opens without a connection there.</p>
    <ol><li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M7 10H5v11h14V10h-2"/></svg><span>Tap <b>Share</b> in the browser’s bar</span></li>
    <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4zM12 8v8M8 12h8"/></svg><span>Choose <b>Add to Home Screen</b></span></li>
    <li><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="6" r="3.4"/><path d="M12 9.5v6M12 15.5l-3.5 5M12 15.5l3.5 5M6.5 12h11"/></svg><span>Play from the new icon</span></li></ol>
    <small>The icon starts with a progress of its own.</small>
    <button type="button" id="home-done">Got it</button></dialog>`);
  const box = doc.getElementById('home-guide');
  const close = () => { box.close(); box.remove(); };
  doc.getElementById('home-done').addEventListener('click', close);
  box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  box.showModal();
}

/** The button on the title screen. It is there only where it does something. */
function offerWholeScreen(doc, win) {
  const tools = doc.querySelector('#title-screen .menu-tools');
  if (!tools?.insertAdjacentHTML || doc.getElementById('whole-screen')) return;
  const way = wholeScreenWay(win, doc);
  if ((way !== 'button' && way !== 'guide') || !win.matchMedia?.('(pointer: coarse)').matches) return;
  tools.insertAdjacentHTML('beforeend', '<button type="button" id="whole-screen" class="menu-link"><svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg><span>Full screen</span></button>');
  const button = doc.getElementById('whole-screen');
  button.addEventListener('click', () => (way === 'guide' ? guide(doc) : toggleWholeScreen(doc)));
  const name = () => { button.querySelector('span').textContent = doc.fullscreenElement || doc.webkitFullscreenElement ? 'Leave full screen' : 'Full screen'; };
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(type, name);
}

/** Puts the game on the device. Only where it is served for good: while developing, files change under the same address. */
export function keepOnDevice({ voices = [], win = globalThis.window, nav = globalThis.navigator, onReady = null } = {}) {
  if (!win?.location || !nav) return false;
  const { protocol, hostname, search } = win.location;
  const local = /^(localhost|127\.|\[::1\])/.test(hostname);
  if (!nav.serviceWorker || (protocol !== 'https:' || local) && !/[?&]offline=1/.test(search)) return false;
  const go = async () => {
    try {
      await nav.serviceWorker.register(new URL('../../sw.js', import.meta.url), { scope: new URL('../../', import.meta.url).pathname, updateViaCache: 'none' });
      const reg = await nav.serviceWorker.ready;
      nav.serviceWorker.addEventListener('message', (e) => { if (e.data?.kept) onReady?.(); });
      if (!nav.connection?.saveData) win.setTimeout(() => reg.active?.postMessage({ keep: voices }), IDLE_BEFORE_VOICES);
    } catch { /* private windows have none */ }
  };
  if (win.document.readyState === 'complete') go(); else win.addEventListener('load', go, { once: true });
  return true;
}

/** Everything at once, after the menus are built. */
export function installDeviceHabits({ game, audio, voices = [], doc = globalThis.document, win = globalThis.window } = {}) {
  if (!doc?.addEventListener || !win?.addEventListener || doc._deviceHabits) return false;
  doc._deviceHabits = true;
  calmGestures(doc);
  keepSoundAlive(audio, doc, win);
  keepAwake(() => game.state === 'PLAYING', win.navigator, doc, (fn, ms) => win.setInterval(fn, ms));
  win.queueMicrotask?.(() => win.setTimeout(() => offerWholeScreen(doc, win), 0)); // the menus arrange themselves first
  const slot = () => doc.getElementById('sound-options');
  if (isIOS(win.navigator)) slot()?.insertAdjacentHTML?.('afterend', '<div class="settings-note">No sound? The mute switch and Silent mode quieten the game too.</div>');
  keepOnDevice({ voices, win, nav: win.navigator, onReady: () => {
    const device = doc.getElementById('device-options');
    if (device && !doc.getElementById('offline-ready')) device.insertAdjacentHTML('afterend', '<div class="settings-note" id="offline-ready">The whole game is on this device. It opens without a connection.</div>');
  } });
  return true;
}
