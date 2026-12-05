// ============================================================================
// Touch d-pad sliding (shared by the 2D and 3D editions; no Three.js).
//
// The core binds touchstart / touchend to each virtual button separately, and a
// touch stays targeted at the element it started on, so a thumb sliding from ⬅
// onto ➡ kept "left" held until it lifted. This module listens on the whole
// .d-pad and follows each finger:
//   mode '2d': the direction button under the finger (document.elementFromPoint)
//              becomes the held direction. Over a gap, an empty cell or off the
//              pad, the last direction stays held (no flicker between buttons).
//              A thumb crossing ⬇ on its way from ⬅ to ➡ (or back) keeps its
//              walking direction: down (crouch, drop through a platform, ↓ moves)
//              only takes over after resting on ⬇ for DOWN_DWELL_MS or sliding
//              clearly downward onto it.
//   mode '3d': 8-way. Left/right and up/down (depth) come from the finger's
//              position relative to the d-pad centre, so one thumb resting across
//              two buttons (or on an empty top corner cell) moves diagonally.
//
// It coordinates with the core's per-button handlers (which run first, on the
// button itself): it takes over the direction the core set when the touch
// started, only ever clears directions it owns (a second finger holding a
// direction keeps it), sets <dir>Pressed only when a direction really turns on,
// and on touchend / touchcancel clears everything it set for that finger.
// Nothing is allocated per event: finger slots come from a fixed pool and the
// d-pad rectangle is cached (re-measured after a resize or orientation change).
// ============================================================================

export const DPAD_LEFT = 1;
export const DPAD_RIGHT = 2;
export const DPAD_UP = 4;
export const DPAD_DOWN = 8;

const DIRS = Object.freeze(['left', 'right', 'up', 'down']);
const PRESSED = Object.freeze(['leftPressed', 'rightPressed', 'upPressed', 'downPressed']);
const BITS = Object.freeze([DPAD_LEFT, DPAD_RIGHT, DPAD_UP, DPAD_DOWN]);
const BUTTON_IDS = Object.freeze(['vbtn-left', 'vbtn-right', 'vbtn-up', 'vbtn-down']);
const MAX_FINGERS = 6;

// 3D geometry (fractions of one d-pad cell; the pad is 3 columns x 2 rows:
// [ . ⬆ . ] over [ ⬅ ⬇ ➡ ]).
const CHORD_BAND = 0.18; // a thumb this close to a column boundary presses both sides
const DEAD_ZONE_MIN_PX = 6; // vertical dead zone around the centre line (keeps the last up/down)
const DEAD_ZONE_FRACTION = 0.12;
const HYSTERESIS_PX = 3; // a held direction lets go a few px later than it turned on

// 2D: a walking thumb must rest this long (ms) on ⬇, or slide this many px more
// down than across onto it, before down replaces left / right.
export const DOWN_DWELL_MS = 120;
const DOWN_SLIDE_PX = 6;

/**
 * 8-way d-pad mask for a finger at (x, y) in client pixels. rect is the d-pad's
 * client rectangle {left, top, width, height}; prev is the finger's current mask
 * (hysteresis and the dead zone keep it steady). Pure: no DOM access.
 * - Top row (above the centre line): up, everywhere, so the empty corner cells
 *   are up+left / up+right.
 * - Bottom row: down over the middle column; left / right over the side columns.
 * - Within CHORD_BAND of a column boundary both neighbours count (a thumb across
 *   ⬅ and ⬇ is down+left).
 * - Inside the dead zone around the centre line the last up/down is kept.
 */
export function getDpadMask3D(x, y, rect, prev = 0) {
  const width = rect?.width || 0;
  const height = rect?.height || 0;
  if (!(width > 0) || !(height > 0) || !Number.isFinite(x) || !Number.isFinite(y)) return prev;
  const cellW = width / 3;
  const cellH = height / 2;
  const dx = x - (rect.left + width * 0.5);
  const dy = y - (rect.top + height * 0.5);
  const edge = cellW * 0.5;
  const band = cellW * CHORD_BAND;
  let mask = 0;

  // Horizontal: beyond the middle column (minus the chord band).
  const sideOn = edge - band;
  if (dx < -(sideOn - ((prev & DPAD_LEFT) ? HYSTERESIS_PX : 0))) mask |= DPAD_LEFT;
  else if (dx > sideOn - ((prev & DPAD_RIGHT) ? HYSTERESIS_PX : 0)) mask |= DPAD_RIGHT;

  // Vertical: above / below the centre line, with a dead zone that keeps the last value.
  const deadZone = Math.max(DEAD_ZONE_MIN_PX, cellH * DEAD_ZONE_FRACTION);
  const downReach = edge + band + ((prev & DPAD_DOWN) ? HYSTERESIS_PX : 0);
  if (dy < -deadZone) mask |= DPAD_UP;
  else if (dy > deadZone) {
    if (dx > -downReach && dx < downReach) mask |= DPAD_DOWN;
  } else if (prev & DPAD_UP) mask |= DPAD_UP;
  else if ((prev & DPAD_DOWN) && dx > -downReach && dx < downReach) mask |= DPAD_DOWN;
  return mask;
}

const NOOP = () => {};

/**
 * Lets a sliding thumb change the d-pad direction without lifting.
 * input: the core input manager (only input.touch is used).
 * root: the document (or an element whose ownerDocument has the d-pad).
 * mode: '2d' (one direction, the button under the finger) or '3d' (8-way).
 * Returns an uninstall function (idempotent installs return the same one).
 */
export function installTouchDpadSlide({ input, root = globalThis.document, mode = '2d', win = globalThis.window } = {}) {
  const touch = input?.touch;
  const doc = root?.ownerDocument || root;
  if (!touch || !doc || typeof doc.querySelector !== 'function') return NOOP;
  const pad = root.querySelector?.('.d-pad') || doc.querySelector('.d-pad');
  if (!pad || typeof pad.addEventListener !== 'function') return NOOP;
  if (pad._touchDpadSlide) return pad._touchDpadSlide;
  const eightWay = mode === '3d';

  const buttons = [null, null, null, null];
  for (let i = 0; i < 4; i++) buttons[i] = doc.getElementById?.(BUTTON_IDS[i]) || pad.querySelector?.(`#${BUTTON_IDS[i]}`) || null;

  // Fixed pool of finger slots (identifier -> directions this module set for it).
  const slots = [];
  for (let i = 0; i < MAX_FINGERS; i++) {
    slots.push({ active: false, id: 0, mask: 0, pending: 0, pendingAt: 0, pendingX: 0, pendingY: 0 });
  }
  const timerHost = typeof win?.setTimeout === 'function' ? win : globalThis;
  const clock = win?.performance?.now ? win.performance : globalThis.performance;
  const now = () => (clock?.now ? clock.now() : Date.now());
  let dwellTimer = null;
  const rect = { left: 0, top: 0, width: 0, height: 0 };
  let rectDirty = true;

  const bitOf = (el) => {
    for (let depth = 0; el && depth < 2; depth++, el = el.parentElement) {
      for (let i = 0; i < 4; i++) if (buttons[i] && el === buttons[i]) return BITS[i];
    }
    return 0;
  };
  const inPad = (el) => Boolean(el) && (el === pad || (typeof pad.contains === 'function' && pad.contains(el)));
  const findSlot = (id) => {
    for (let i = 0; i < MAX_FINGERS; i++) if (slots[i].active && slots[i].id === id) return slots[i];
    return null;
  };
  const claimSlot = (id) => {
    for (let i = 0; i < MAX_FINGERS; i++) {
      const s = slots[i];
      if (!s.active) {
        s.active = true;
        s.id = id;
        s.mask = 0;
        s.pending = 0;
        return s;
      }
    }
    return null;
  };
  const ownedByOthers = (slot, bit) => {
    for (let i = 0; i < MAX_FINGERS; i++) {
      const s = slots[i];
      if (s !== slot && s.active && (s.mask & bit)) return true;
    }
    return false;
  };
  // Move one finger from its current directions to `want`.
  const apply = (slot, want) => {
    const prev = slot.mask;
    if (prev === want) return;
    for (let i = 0; i < 4; i++) {
      const bit = BITS[i];
      if ((prev & bit) && !(want & bit) && !ownedByOthers(slot, bit)) touch[DIRS[i]] = false;
    }
    for (let i = 0; i < 4; i++) {
      const bit = BITS[i];
      if ((want & bit) && !(prev & bit)) {
        if (!touch[DIRS[i]]) touch[PRESSED[i]] = true; // a real change: one press edge
        touch[DIRS[i]] = true;
      }
    }
    slot.mask = want;
  };
  // The core's touchend clears the button a touch started on, even when another
  // finger has since slid onto it: put back whatever the live fingers still hold.
  const reassert = () => {
    for (let s = 0; s < MAX_FINGERS; s++) {
      const slot = slots[s];
      if (!slot.active || !slot.mask) continue;
      for (let i = 0; i < 4; i++) if (slot.mask & BITS[i]) touch[DIRS[i]] = true;
    }
  };
  // At touchstart: re-measure when a resize marked the cache stale, or when the
  // finger lands outside the cached rect (the pad moved). During a slide only a
  // stale cache is re-measured, so a thumb off the pad costs no DOM reads.
  const measure = (x, y, onlyIfDirty) => {
    if (!rectDirty && rect.width > 0) {
      if (onlyIfDirty) return;
      if (x >= rect.left && x <= rect.left + rect.width && y >= rect.top && y <= rect.top + rect.height) return;
    }
    const r = pad.getBoundingClientRect?.();
    if (!r) return;
    rect.left = r.left;
    rect.top = r.top;
    rect.width = r.width;
    rect.height = r.height;
    rectDirty = !(r.width > 0);
  };
  // A finger resting on ⬇ with a walking direction still held: once DOWN_DWELL_MS
  // has passed, down takes over (one shared timer, no per-event closures).
  const commitDwell = () => {
    dwellTimer = null;
    const t = now();
    let wait = Infinity;
    for (let i = 0; i < MAX_FINGERS; i++) {
      const slot = slots[i];
      if (!slot.active || !slot.pending) continue;
      const left = DOWN_DWELL_MS - (t - slot.pendingAt);
      if (left <= 1) {
        const bit = slot.pending;
        slot.pending = 0;
        apply(slot, bit);
      } else if (left < wait) wait = left;
    }
    if (wait < Infinity) dwellTimer = timerHost.setTimeout(commitDwell, wait);
  };
  const wanted = (slot, x, y) => {
    if (eightWay) {
      measure(x, y, true);
      return getDpadMask3D(x, y, rect, slot.mask);
    }
    const bit = bitOf(typeof doc.elementFromPoint === 'function' ? doc.elementFromPoint(x, y) : null);
    if (!bit) return slot.mask; // gaps, empty cells and off-pad keep the last direction
    if (bit === DPAD_DOWN && (slot.mask & (DPAD_LEFT | DPAD_RIGHT))) {
      if (!slot.pending) {
        slot.pending = DPAD_DOWN;
        slot.pendingAt = now();
        slot.pendingX = x;
        slot.pendingY = y;
        if (dwellTimer === null) dwellTimer = timerHost.setTimeout(commitDwell, DOWN_DWELL_MS);
        return slot.mask;
      }
      const downBy = y - slot.pendingY;
      const across = x > slot.pendingX ? x - slot.pendingX : slot.pendingX - x;
      if (downBy >= DOWN_SLIDE_PX && downBy > across) {
        slot.pending = 0;
        return DPAD_DOWN;
      }
      return slot.mask;
    }
    slot.pending = 0;
    return bit;
  };

  const releaseAll = () => {
    for (let i = 0; i < MAX_FINGERS; i++) {
      const slot = slots[i];
      slot.pending = 0;
      if (!slot.active) continue;
      apply(slot, 0);
      slot.active = false;
    }
  };
  // A finger whose touchend never arrived (element hidden mid-touch, a system
  // gesture) must not hold its direction forever: drop slots that are no longer
  // in the event's list of live touches.
  const prune = (live) => {
    const count = live?.length;
    if (!Number.isFinite(count)) return;
    let dropped = false;
    for (let s = 0; s < MAX_FINGERS; s++) {
      const slot = slots[s];
      if (!slot.active) continue;
      let alive = false;
      for (let i = 0; i < count; i++) {
        if (live[i] && live[i].identifier === slot.id) {
          alive = true;
          break;
        }
      }
      if (!alive) {
        apply(slot, 0);
        slot.active = false;
        slot.pending = 0;
        dropped = true;
      }
    }
    if (dropped) reassert();
  };

  const onStart = (e) => {
    prune(e.touches);
    const list = e.changedTouches;
    const n = list?.length || 0;
    let handled = false;
    for (let i = 0; i < n; i++) {
      const t = list[i];
      if (!t || findSlot(t.identifier) || !inPad(t.target)) continue;
      const slot = claimSlot(t.identifier);
      if (!slot) continue;
      handled = true;
      // The core's handler on the button already set this direction: own it, so it
      // is cleared when the finger slides away.
      const startBit = bitOf(t.target);
      slot.mask = startBit;
      if (startBit) touch[DIRS[BITS.indexOf(startBit)]] = true;
      if (eightWay) {
        measure(t.clientX, t.clientY, false);
        const want = getDpadMask3D(t.clientX, t.clientY, rect, startBit);
        apply(slot, want || startBit);
      }
    }
    if (handled && e.cancelable && typeof e.preventDefault === 'function') e.preventDefault();
  };
  const onMove = (e) => {
    if (e.cancelable && typeof e.preventDefault === 'function') e.preventDefault();
    const list = e.changedTouches;
    const n = list?.length || 0;
    for (let i = 0; i < n; i++) {
      const t = list[i];
      const slot = t ? findSlot(t.identifier) : null;
      if (!slot) continue;
      apply(slot, wanted(slot, t.clientX, t.clientY));
    }
  };
  const onEnd = (e) => {
    const list = e.changedTouches;
    const n = list?.length || 0;
    let released = false;
    for (let i = 0; i < n; i++) {
      const t = list[i];
      const slot = t ? findSlot(t.identifier) : null;
      if (!slot) continue;
      apply(slot, 0);
      slot.active = false;
      slot.pending = 0;
      released = true;
    }
    if (released) reassert();
  };
  const onResize = () => {
    rectDirty = true;
  };
  // The core clears every touch flag on window blur; forget the fingers too, so a
  // later slide sets its direction again instead of assuming it is still held.
  const onBlur = () => {
    for (let i = 0; i < MAX_FINGERS; i++) {
      slots[i].active = false;
      slots[i].pending = 0;
    }
  };

  const opts = { passive: false };
  pad.addEventListener('touchstart', onStart, opts);
  pad.addEventListener('touchmove', onMove, opts);
  pad.addEventListener('touchend', onEnd, opts);
  pad.addEventListener('touchcancel', onEnd, opts);
  win?.addEventListener?.('resize', onResize);
  win?.addEventListener?.('orientationchange', onResize);
  win?.addEventListener?.('blur', onBlur);

  const uninstall = () => {
    if (pad._touchDpadSlide !== uninstall) return;
    pad._touchDpadSlide = null;
    pad.removeEventListener?.('touchstart', onStart, opts);
    pad.removeEventListener?.('touchmove', onMove, opts);
    pad.removeEventListener?.('touchend', onEnd, opts);
    pad.removeEventListener?.('touchcancel', onEnd, opts);
    win?.removeEventListener?.('resize', onResize);
    win?.removeEventListener?.('orientationchange', onResize);
    win?.removeEventListener?.('blur', onBlur);
    if (dwellTimer !== null) {
      timerHost.clearTimeout?.(dwellTimer);
      dwellTimer = null;
    }
    releaseAll();
  };
  pad._touchDpadSlide = uninstall;
  return uninstall;
}
