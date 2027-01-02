// ============================================================================
// The controls under the thumbs, the same in both editions.
//
//   Left   a stick that starts wherever the thumb lands (or the arrows, for
//          those who chose them; touch_dpad.js steers those).
//   Right  eight buttons around the resting thumb, Hit and Jump the largest. A
//          thumb may miss by a little, and may glide from one to the next.
//
// css/touch.css sizes them for the device. The core still listens to each
// button (js/engine/input.js); this only adds the stick, the near misses and
// the gliding, and it writes to the same input.touch.
// ============================================================================
export const MOVE_SETTING = 'touchMove';   // 'stick' or 'arrows'
export const SIZE_SETTING = 'touchSize';   // 's', 'm' or 'l'
export const FADE_SETTING = 'touchFade';   // 'solid' or 'clear'
export const SIDE_SETTING = 'touchSide';   // 'right' or 'left': where the buttons are
export const TOUCH_CHOICES = Object.freeze([
  { key: MOVE_SETTING, label: 'Move with', options: [['stick', 'Stick'], ['arrows', 'Arrows']] },
  { key: SIZE_SETTING, label: 'Button size', options: [['s', 'Small'], ['m', 'Normal'], ['l', 'Large']] },
  { key: FADE_SETTING, label: 'Look', options: [['solid', 'Solid'], ['clear', 'See-through']] },
  { key: SIDE_SETTING, label: 'Buttons on the', options: [['left', 'Left'], ['right', 'Right']] }
]);
const DEFAULTS = { [MOVE_SETTING]: 'stick', [SIZE_SETTING]: 'm', [FADE_SETTING]: 'solid', [SIDE_SETTING]: 'right' };

const DIRS = ['left', 'right', 'up', 'down'];
const ACTIONS = ['attack', 'weapon', 'grab', 'hook', 'super', 'roll', 'block', 'jump'];
/** Share of the stick's reach before it does anything, and before up and down count while walking. */
export const DEAD_ZONE = 0.24;
const TILT_2D = 0.58;
/** A thumb this much further out than the edge of a button still means it. */
export const NEAR = 0.42;

/** Our own signs for the buttons, 24 units square. */
const SIGNS = {
  attack: '<path d="M6.5 11V8.2a1.6 1.6 0 0 1 3.2 0V11m0-3.6V6.6a1.6 1.6 0 0 1 3.2 0V11m0-3.8a1.6 1.6 0 0 1 3.2 0V11m0-2.6a1.5 1.5 0 0 1 3 0v5.4a6.2 6.2 0 0 1-6.2 6.2h-1.2A5.7 5.7 0 0 1 6 14.3v-.8a2 2 0 0 1 2-2h3.6a1.7 1.7 0 0 1 0 3.4H9.6"/>',
  weapon: '<path d="M4 20l1.1-4.8L16 4.3a1.9 1.9 0 0 1 2.7 0l1 1a1.9 1.9 0 0 1 0 2.7L8.8 18.9z M13.6 6.7l3.7 3.7 M5.4 15.4l3.2 3.2"/>',
  grab: '<path d="M8 13V6.4a1.5 1.5 0 0 1 3 0V11m0-.5V4.8a1.5 1.5 0 0 1 3 0V11m0-4.8a1.5 1.5 0 0 1 3 0V12m0-3.2a1.4 1.4 0 0 1 2.8 0V15a6.3 6.3 0 0 1-6.3 6.3c-2.3 0-3.9-.8-5.2-2.6l-3.1-4.4a1.5 1.5 0 0 1 2.4-1.8L8 14.4"/>',
  hook: '<circle cx="14" cy="4.6" r="1.9"/><path d="M14 6.6v8.2a4.6 4.6 0 0 1-9.2 0v-.6 M4.8 13.6L2.7 16.2 M4.8 13.6l2.8 2"/>',
  super: '<path fill="currentColor" d="M13.4 2.4L5.2 13.2h5.4L9.4 21.6l9-11.6h-5.8z"/>',
  roll: '<path d="M19 12.2a7 7 0 1 1-2.3-5.3 M17.4 2.6v4.6h-4.6"/><path d="M12 9.4v2.9l2 1.4"/>',
  block: '<path d="M3.2 6h17.6v12.4H3.2z M3.2 12.2h17.6 M9.4 6v6.2 M15 12.2v6.2"/>',
  draw: '<path d="M4 20l1.1-4.8L16 4.3a1.9 1.9 0 0 1 2.7 0l1 1a1.9 1.9 0 0 1 0 2.7L8.8 18.9z"/><path d="M12 20.6c2.2-1.6 3.6 1.2 5.6-.2 1-.7 1.8-.6 2.6 0"/>',
  jump: '<path fill="currentColor" d="M12 3l7.2 8h-4.4v5.6H9.2V11H4.8z"/><path d="M6.4 20.6h11.2"/>',
  up: '<path d="M6 14.5L12 8l6 6.5"/>', down: '<path d="M6 9.5L12 16l6-6.5"/>', left: '<path d="M14.5 6L8 12l6.5 6"/>', right: '<path d="M9.5 6L16 12l-6.5 6"/>',
  shop: '<path d="M2.6 4h2.6l2.4 11h10.6l2.2-7.6H6.2"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  pause: '<path d="M8.4 5v14 M15.6 5v14"/>'
};
export const signSVG = (name) => `<svg class="vbtn-sign" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${SIGNS[name]}</svg>`;

/**
 * Where a stick points: { left, right, up, down } for a thumb at (x, y) from its middle, as
 * shares of its reach. In depth (3D) eight ways; in 2D walking goes first, and up or down
 * join in when the thumb clearly means them.
 */
export function stickTo(x, y, depth, out = {}) {
  const far = Math.hypot(x, y);
  out.left = out.right = out.up = out.down = false;
  if (far < DEAD_ZONE) return out;
  const nx = x / far;
  const ny = y / far;
  const tilt = depth ? 0.38 : TILT_2D;
  out.left = nx < -0.38;
  out.right = nx > 0.38;
  out.up = ny < -tilt;
  out.down = ny > (depth ? tilt : 0.72);
  return out;
}

/** The button a thumb at (x, y) means: the one under it, or the nearest within reach. `spots`: [{ name, x, y, r }] */
export function nearestSpot(x, y, spots, near = NEAR) {
  let best = null;
  let least = Infinity;
  for (const s of spots) {
    if (!(s.r > 0)) continue;
    const out = Math.hypot(x - s.x, y - s.y) / s.r; // 1 at the edge
    if (out < least) { least = out; best = s; }
  }
  return least <= 1 + near ? best : null;
}

/** Seven friends between the thumbs: 'wide', 'small', or 'top' when there is no room for them there. */
export const squadFit = (room) => (room >= 440 ? 'wide' : room >= 322 ? 'small' : 'top');

const read = (save, key) => {
  const choice = TOUCH_CHOICES.find((c) => c.key === key);
  const value = save?.getSetting?.(key, DEFAULTS[key]);
  return choice.options.some(([id]) => id === value) ? value : DEFAULTS[key];
};

export function installTouchControls({ input, save = null, depth = false, pencil = null, camera = null, doc = globalThis.document, win = globalThis.window } = {}) {
  const root = doc?.getElementById?.('mobile-controls');
  const { touch } = input || {};
  if (!root?.insertAdjacentHTML || !touch) return null;
  if (root._touchControls) return root._touchControls;
  const by = (id) => doc.getElementById(id);
  const cluster = root.querySelector('.action-pad');
  const buttons = new Map(ACTIONS.map((name) => [name, by(`vbtn-${name}`)]));

  // --- Dress them ----------------------------------------------------------
  for (const [name, b] of buttons) {
    if (!b) continue;
    b.removeAttribute('style');
    b.innerHTML = signSVG(name) + (name === 'block' ? signSVG('draw') : '');
    b.dataset.act = name;
  }
  for (const dir of DIRS) { const b = by(`vbtn-${dir}`); if (b) { b.removeAttribute('style'); b.innerHTML = signSVG(dir); } }
  for (const name of ['shop', 'pause']) { const b = by(`btn-touch-${name}`); if (b) b.innerHTML = signSVG(name); }
  root.insertAdjacentHTML('afterbegin', '<div class="stick-zone" aria-hidden="true"><div class="stick" id="touch-stick"><i></i></div></div>');
  const zone = root.querySelector('.stick-zone');
  const stick = root.querySelector('.stick');
  const knob = stick.querySelector('i');

  // --- The stick -----------------------------------------------------------
  const held = { id: null, x: 0, y: 0, reach: 1 };
  const way = {};
  const point = (now) => {
    for (const d of DIRS) {
      if (now[d] && !touch[d]) touch[`${d}Pressed`] = true;
      touch[d] = Boolean(now[d]);
    }
  };
  const letGo = () => {
    held.id = null;
    point({});
    stick.classList.remove('held');
    stick.style.transform = knob.style.transform = '';
  };
  const lean = (t) => {
    let dx = t.clientX - held.x;
    let dy = t.clientY - held.y;
    const far = Math.hypot(dx, dy);
    // The middle follows a thumb that wanders off, so turning round is always one small move away.
    if (far > held.reach * 1.25) {
      const over = far - held.reach * 1.25;
      held.x += (dx / far) * over;
      held.y += (dy / far) * over;
      dx = t.clientX - held.x;
      dy = t.clientY - held.y;
      place();
    }
    const k = Math.min(1, held.reach / Math.max(1, Math.hypot(dx, dy)));
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    point(stickTo(dx / held.reach, dy / held.reach, depth, way));
  };
  const home = { x: 0, y: 0 };
  function place() { stick.style.transform = `translate(${held.x - home.x}px, ${held.y - home.y}px)`; }
  zone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (held.id !== null && [...e.touches].some((t) => t.identifier === held.id)) return;
    const t = e.changedTouches[0];
    stick.style.transform = '';
    const box = stick.getBoundingClientRect();
    home.x = box.left + box.width / 2;
    home.y = box.top + box.height / 2;
    Object.assign(held, { id: t.identifier, x: t.clientX, y: t.clientY, reach: box.width * 0.42 });
    stick.classList.add('held');
    place();
    lean(t);
  }, { passive: false });
  zone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === held.id) lean(t);
  }, { passive: false });
  for (const type of ['touchend', 'touchcancel']) zone.addEventListener(type, (e) => { for (const t of e.changedTouches) if (t.identifier === held.id) letGo(); });

  // --- The buttons ---------------------------------------------------------
  const thumbs = new Map(); // finger -> the button it is on
  let spots = [];
  const measure = () => {
    spots = [];
    for (const [name, b] of buttons) {
      const r = b?.getBoundingClientRect?.();
      if (r?.width) spots.push({ name, b, x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 });
    }
  };
  const press = (id, name) => {
    const was = thumbs.get(id);
    if (was === name) return;
    thumbs.set(id, name);
    if (was && ![...thumbs.values()].includes(was)) { touch[was] = false; buttons.get(was)?.classList.remove('held'); }
    if (!name) return;
    if (!touch[name]) touch[`${name}Pressed`] = true;
    touch[name] = true;
    buttons.get(name)?.classList.add('held');
  };
  const lift = (id) => {
    press(id, null);
    thumbs.delete(id);
    for (const name of thumbs.values()) if (name) touch[name] = true; // the core lets go of the button the thumb began on
  };
  cluster?.addEventListener('touchstart', (e) => {
    e.preventDefault();
    measure();
    for (const t of e.changedTouches) press(t.identifier, nearestSpot(t.clientX, t.clientY, spots)?.name || null);
  }, { passive: false });
  cluster?.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (!thumbs.has(t.identifier)) continue;
      const on = thumbs.get(t.identifier);
      if (on === 'block') continue; // from there a thumb draws (pencil.js)
      const to = nearestSpot(t.clientX, t.clientY, spots, 0)?.name;
      if (to && to !== 'block') press(t.identifier, to);
    }
  }, { passive: false });
  for (const type of ['touchend', 'touchcancel']) cluster?.addEventListener(type, (e) => { for (const t of e.changedTouches) lift(t.identifier); });

  const releaseAll = () => {
    letGo();
    for (const id of [...thumbs.keys()]) lift(id);
  };
  win?.addEventListener?.('blur', releaseAll);
  doc.addEventListener?.('visibilitychange', () => { if (doc.hidden) releaseAll(); });

  // --- Where everything ends up ---------------------------------------------
  /** How many pixels at the bottom belong to the thumbs. 0 on a phone held sideways: the fight needs the height. */
  const room = () => {
    const h = win.innerHeight;
    const upright = h > win.innerWidth;
    if (!(upright || h >= 600) || !win.matchMedia?.('(pointer: coarse)').matches) return 0;
    let top = h;
    for (const el of upright ? [cluster, by('ally-red-slot')?.parentElement] : [cluster, held.id === null ? stick : null]) {
      const r = el?.getBoundingClientRect?.();
      if (r?.height && r.top > h * 0.4) top = Math.min(top, r.top);
    }
    return top < h ? h - top + (upright ? 22 : 8) : 0;
  };
  const layout = () => {
    measure();
    const box = cluster?.getBoundingClientRect?.();
    if (box?.height) { // the squad stands over the thumbs, or between them
      const set = (name, px) => doc.documentElement.style.setProperty(name, `${Math.round(px)}px`);
      const own = (held.id === null && stick.getBoundingClientRect().width ? stick : by('vbtn-right')?.parentElement)?.getBoundingClientRect?.();
      const [a, b] = own?.width && own.left > box.left ? [box, own] : [own, box];
      set('--squad-up', win.innerHeight - box.top + 12);
      if (a?.width && b?.width) {
        set('--squad-l', a.right + 8);
        set('--squad-r', win.innerWidth - b.left + 8);
        doc.documentElement.dataset.squad = squadFit(b.left - a.right - 16);
      }
    }
    if (camera) camera.floorRoom = room();
  };
  const ui = {
    settings: () => Object.fromEntries(TOUCH_CHOICES.map(({ key }) => [key, read(save, key)])),
    apply() {
      const s = ui.settings();
      Object.assign(root.dataset, { move: s[MOVE_SETTING], size: s[SIZE_SETTING], look: s[FADE_SETTING], side: s[SIDE_SETTING] });
      releaseAll();
      layout();
    },
    choose(key, value) {
      save?.setSetting?.(key, value);
      ui.apply();
    },
    layout, releaseAll
  };
  root._touchControls = ui;
  const later = () => win.requestAnimationFrame?.(layout);
  win?.addEventListener?.('resize', later);
  win?.addEventListener?.('orientationchange', () => { releaseAll(); win.setTimeout(layout, 350); }); // Safari reports the new size late
  if (win?.ResizeObserver) { // the squad's bar grows with the squad
    const seen = new win.ResizeObserver(later);
    for (const el of [cluster, by('ally-red-slot')?.parentElement]) if (el) seen.observe(el);
  }
  if (win?.MutationObserver) new win.MutationObserver(later).observe(doc.documentElement, { attributes: true, attributeFilter: ['data-input-device', 'data-two'] });
  ui.apply();
  return ui;
}
