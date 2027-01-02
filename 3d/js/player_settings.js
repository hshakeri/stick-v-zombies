// ============================================================================
// Player settings for both editions: music, sound-effect and voice volume, key
// remapping and the attack-warning palette, kept in the save file and edited
// from a Settings panel opened from the title or pause menu.
//
// - Volume scales the core SoundEngine's music and effects buses (bgmGain and
//   sfxGain, js/engine/audio.js). The engine builds them on the first click,
//   so the volumes are applied again right after audio.init().
// - Key remapping: a player picks a key for an action. A capture-phase
//   listener turns that key into the action's built-in key (Attack is J, Roll
//   is L, ...) before anything else sees it, so the core input, both
//   editions' input layers and every hotkey handler agree without knowing
//   about remapping. The usual keys keep working; a bound key does only its
//   new action. Gamepad and mouse buttons are not remapped.
// - Palette: see telegraph_palette.js.
// ============================================================================
import { TOUCH_CHOICES } from './touch_controls.js?v=1.0';
import { DIFFICULTIES, DIFFICULTY_SETTING, StoryOffer, difficulty, setDifficulty } from './difficulty.js?v=1.1';
import {
  TELEGRAPH_PALETTES,
  TELEGRAPH_PALETTE_SETTING,
  setTelegraphPalette,
  telegraphPalette
} from './telegraph_palette.js?v=1.1';

export const MUSIC_VOLUME_SETTING = 'musicVolume';
export const SFX_VOLUME_SETTING = 'sfxVolume';
export const VOICE_VOLUME_SETTING = 'voiceVolume';
export const KEY_BINDINGS_SETTING = 'keyBindings';

// The bus levels js/engine/audio.js init() sets; a volume of 1 keeps them.
export const BASE_MUSIC_GAIN = 0.7;
export const BASE_SFX_GAIN = 0.85;

/**
 * Actions a key can be bound to, the keys they already have, and the built-in
 * key a bound key presses for them (per edition where they differ: in 3D, W
 * and S walk in depth and the up action is W).
 */
export const REMAPPABLE_ACTIONS = Object.freeze([
  { id: 'left', label: 'Move left', usual: 'A, ←', key: 'KeyA' },
  { id: 'right', label: 'Move right', usual: 'D, →', key: 'KeyD' },
  { id: 'up', label: 'Up', label3D: 'Step back', usual: '↑', usual3D: 'W, ↑', key: { '2d': 'ArrowUp', '3d': 'KeyW' } },
  { id: 'down', label: 'Down', label3D: 'Step forward', usual: 'S, ↓', key: 'KeyS' },
  { id: 'jump', label: 'Jump', usual: 'Space, ↑', usual3D: 'Space', key: 'Space' },
  { id: 'attack', label: 'Attack', usual: 'J, Q, Z, left click', key: 'KeyJ' },
  { id: 'weapon', label: 'Weapon', usual: 'W, K, X, right click', usual3D: 'K, X, right click', key: 'KeyK' },
  { id: 'roll', label: 'Roll', usual: 'Shift, L', key: 'KeyL' },
  { id: 'block', label: 'Block', usual: 'E, V', key: 'KeyE' },
  { id: 'grab', label: 'Grab', usual: 'F, G', key: 'KeyF' },
  { id: 'hook', label: 'Hook', usual: 'H', key: 'KeyH' },
  { id: 'super', label: 'Super', usual: 'R', key: 'KeyR' }
]);
const ACTION_BY_ID = new Map(REMAPPABLE_ACTIONS.map((a) => [a.id, a]));

// Keys that stay what they are: Escape cancels and pauses, Tab moves focus
// (and switches the 3D camera), P pauses.
const RESERVED_KEYS = new Set(['Escape', 'Tab', 'KeyP', 'MetaLeft', 'MetaRight', 'ContextMenu']);

// event.key for each built-in key a bound key can press.
const EVENT_KEYS = {
  KeyA: 'a', KeyD: 'd', KeyS: 's', KeyW: 'w', ArrowUp: 'ArrowUp', Space: ' ',
  KeyJ: 'j', KeyK: 'k', KeyL: 'l', KeyE: 'e', KeyF: 'f', KeyH: 'h', KeyR: 'r'
};

const clampVolume = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
};

/** True when a key code may be bound to an action. */
export function isBindableKey(code) {
  return typeof code === 'string' && code.length > 0 && !RESERVED_KEYS.has(code) && !/^F\d+$/.test(code);
}

/** A short name for a key code: 'KeyU' -> 'U', 'ArrowLeft' -> '←', 'ShiftLeft' -> 'Left Shift'. */
export function keyLabel(code) {
  if (!code) return '';
  const arrows = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };
  if (arrows[code]) return arrows[code];
  let m = /^Key([A-Z])$/.exec(code);
  if (m) return m[1];
  m = /^Digit(\d)$/.exec(code);
  if (m) return m[1];
  m = /^Numpad(.+)$/.exec(code);
  if (m) return `Num ${m[1]}`;
  m = /^(Shift|Control|Alt)(Left|Right)$/.exec(code);
  if (m) return `${m[2]} ${m[1] === 'Control' ? 'Ctrl' : m[1]}`;
  return code;
}

function setGain(audio, node, value) {
  if (!node?.gain) return;
  try {
    node.gain.setValueAtTime(value, audio.ctx.currentTime);
  } catch (e) {
    node.gain.value = value;
  }
}

export class PlayerSettings {
  /**
   * @param {object} opts { save (SaveSystem), audio (SoundEngine), input (InputManager), edition: '2d' | '3d' }
   */
  constructor({ save = null, audio = null, input = null, edition = '2d' } = {}) {
    this.save = save;
    this.audio = audio;
    this.input = input;
    this.edition = edition === '3d' ? '3d' : '2d';
    this.musicVolume = clampVolume(save?.getSetting?.(MUSIC_VOLUME_SETTING, 1));
    this.sfxVolume = clampVolume(save?.getSetting?.(SFX_VOLUME_SETTING, 1));
    this.voiceVolume = clampVolume(save?.getSetting?.(VOICE_VOLUME_SETTING, 1));
    this.bindings = {};
    const stored = save?.getSetting?.(KEY_BINDINGS_SETTING, null);
    if (stored && typeof stored === 'object') {
      for (const [action, code] of Object.entries(stored)) {
        if (ACTION_BY_ID.has(action) && isBindableKey(code) && !this.actionForKey(code)) this.bindings[action] = code;
      }
    }
    /** The action waiting for a key while the panel listens for one, else null. */
    this.capturing = null;
    setTelegraphPalette(save?.getSetting?.(TELEGRAPH_PALETTE_SETTING, 'default'));
    setDifficulty(save?.getSetting?.(DIFFICULTY_SETTING, 'normal'));
    this.hookAudio();
  }

  // --- Volume ---------------------------------------------------------------
  setMusicVolume(value) {
    this.musicVolume = clampVolume(value);
    this.save?.setSetting?.(MUSIC_VOLUME_SETTING, this.musicVolume);
    this.applyVolumes();
    return this.musicVolume;
  }

  setSfxVolume(value) {
    this.sfxVolume = clampVolume(value);
    this.save?.setSetting?.(SFX_VOLUME_SETTING, this.sfxVolume);
    this.applyVolumes();
    return this.sfxVolume;
  }

  setVoiceVolume(value) {
    this.voiceVolume = clampVolume(value);
    this.save?.setSetting?.(VOICE_VOLUME_SETTING, this.voiceVolume);
    this.applyVolumes();
    return this.voiceVolume;
  }

  /** Sets the music, effects and voice levels; false until the audio engine has started. */
  applyVolumes() {
    const a = this.audio;
    a?.voices?.setVolume(this.voiceVolume);
    if (!a?.ctx) return false;
    a.musicLevel = BASE_MUSIC_GAIN * this.musicVolume; // where the music returns after a pause
    setGain(a, a.bgmGain, a.musicLevel);
    setGain(a, a.sfxGain, BASE_SFX_GAIN * this.sfxVolume);
    return true;
  }

  /** The engine builds its buses on the first click: apply the volumes right after. */
  hookAudio() {
    const a = this.audio;
    if (!a || typeof a.init !== 'function') return;
    a._playerSettings = this;
    if (!a._volumeHooked) {
      const origInit = a.init.bind(a);
      a.init = (...args) => {
        const res = origInit(...args);
        a._playerSettings?.applyVolumes();
        return res;
      };
      a._volumeHooked = true;
    }
    this.applyVolumes();
  }

  // --- Attack-warning palette -----------------------------------------------
  get paletteId() {
    return telegraphPalette().id;
  }

  setPalette(id) {
    const palette = setTelegraphPalette(id);
    this.save?.setSetting?.(TELEGRAPH_PALETTE_SETTING, palette.id);
    return palette;
  }

  // --- Difficulty -----------------------------------------------------------
  chooseDifficulty(id) {
    const chosen = setDifficulty(id);
    this.save?.setSetting?.(DIFFICULTY_SETTING, chosen.id);
    return chosen;
  }

  // --- Keys -----------------------------------------------------------------
  keyFor(action) {
    return this.bindings[action] || null;
  }

  actionForKey(code) {
    for (const action in this.bindings) if (this.bindings[action] === code) return action;
    return null;
  }

  /** The built-in key a key bound to `action` presses in this edition. */
  builtInKey(action) {
    const def = ACTION_BY_ID.get(action);
    if (!def) return null;
    return typeof def.key === 'string' ? def.key : def.key[this.edition];
  }

  /** Binds `code` to `action` (taking it from any other action). False for reserved keys. */
  bindKey(action, code) {
    if (!ACTION_BY_ID.has(action) || !isBindableKey(code)) return false;
    for (const other in this.bindings) if (this.bindings[other] === code) delete this.bindings[other];
    this.bindings[action] = code;
    this.persistBindings();
    return true;
  }

  clearKey(action) {
    if (!(action in this.bindings)) return;
    delete this.bindings[action];
    this.persistBindings();
  }

  resetKeys() {
    this.bindings = {};
    this.persistBindings();
  }

  persistBindings() {
    this.save?.setSetting?.(KEY_BINDINGS_SETTING, { ...this.bindings });
    // A key held while its meaning changed would otherwise stay stuck down.
    this.input?.resetHeldInputs?.();
  }
}

/**
 * Turns bound keys into their actions' built-in keys before anyone else hears
 * them: a capture-phase listener on `target` (the window) stops the real
 * event and sends the built-in key in its place. Keys typed into form fields
 * and keys the settings panel is waiting for pass through untouched.
 */
export function installKeyRemap(settings, target = globalThis.window, { EventCtor = globalThis.KeyboardEvent } = {}) {
  if (!settings || !target?.addEventListener) return null;
  let relaying = false;
  const relay = (e) => {
    if (relaying || settings.capturing || !e?.code) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const action = settings.actionForKey(e.code);
    if (!action) return;
    const code = settings.builtInKey(action);
    if (!code || code === e.code || typeof EventCtor !== 'function') return;
    e.stopImmediatePropagation?.();
    e.preventDefault?.();
    const relayed = new EventCtor(e.type, {
      code,
      key: EVENT_KEYS[code] || code,
      bubbles: true,
      cancelable: true,
      repeat: Boolean(e.repeat)
    });
    const to = typeof e.target?.dispatchEvent === 'function' ? e.target : target;
    relaying = true;
    try {
      to.dispatchEvent(relayed);
    } finally {
      relaying = false;
    }
  };
  target.addEventListener('keydown', relay, true);
  target.addEventListener('keyup', relay, true);
  return relay;
}

// ---------------------------------------------------------------------------
// The Settings panel.
// ---------------------------------------------------------------------------
function el(doc, tag, props = {}, children = []) {
  const node = doc.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'text') node.textContent = v;
    else if (k === 'className') node.className = v;
    else if (k === 'style') node.style.cssText = v;
    else node.setAttribute(k, v);
  }
  for (const child of children) if (child) node.append(child);
  return node;
}

/**
 * Adds a "Settings" button to the pause menu and the panel it opens. Returns
 * { button, modal, open, close, refresh } or null when the page has no pause
 * menu. With a debugOverlay (debug_overlay.js) it also gets a Device section
 * that turns the overlay on and off (phones have no F3 key).
 */
export function mountSettingsPanel(settings, doc = globalThis.document, { debugOverlay = null } = {}) {
  const touchUi = () => doc.getElementById('mobile-controls')?._touchControls || null;
  if (!settings || !doc?.getElementById || !doc.createElement) return null;
  if (doc.getElementById('btn-settings')) return doc._settingsPanel || null;
  const pauseModal = doc.getElementById('pause-modal');
  const anchor = doc.getElementById('btn-restart-game') || doc.getElementById('btn-effects-toggle');
  if (!pauseModal?.after || !anchor) return null;

  const button = el(doc, 'button', { id: 'btn-settings', type: 'button', className: anchor.className || 'secondary-btn', text: 'Settings', 'aria-haspopup': 'dialog' });
  button.setAttribute('title', 'Music, sound and voice volume, controls and attack-warning colours');
  if (anchor.id === 'btn-restart-game' && anchor.before) anchor.before(button);
  else anchor.after(button);

  // Volume sliders.
  const slider = (id, label, get, set) => {
    const out = el(doc, 'output', { for: id });
    const input = el(doc, 'input', { id, type: 'range', min: '0', max: '100', step: '5' });
    const sync = () => {
      input.value = String(Math.round(get() * 100));
      out.textContent = input.value + '%';
      input.style.setProperty?.('--volume', out.textContent);
    };
    input.addEventListener('input', () => {
      set(Number(input.value) / 100);
      sync();
    });
    return { row: el(doc, 'div', { className: 'settings-row' }, [el(doc, 'label', { for: id, text: label }), input, out]), input, sync };
  };
  const music = slider('settings-music', 'Music', () => settings.musicVolume, (v) => settings.setMusicVolume(v));
  const sfx = slider('settings-sfx', 'Sound effects', () => settings.sfxVolume, (v) => settings.setSfxVolume(v));
  sfx.input.addEventListener('change', () => settings.audio?.playJump?.());
  const voices = slider('settings-voices', 'Voices', () => settings.voiceVolume, (v) => settings.setVoiceVolume(v));
  voices.input.addEventListener('change', () => settings.audio?.voices?.sample());

  // Difficulty: its own button in the pause menu, so it is two presses away mid-fight.
  const dialBtn = el(doc, 'button', { id: 'btn-difficulty', type: 'button', className: anchor.className || 'secondary-btn', 'aria-haspopup': 'dialog' });
  button.before?.(dialBtn);
  const dialNote = el(doc, 'div', { className: 'settings-note', role: 'status', 'aria-live': 'polite' });
  const dialButtons = Object.values(DIFFICULTIES).map((d) => {
    const b = el(doc, 'button', { type: 'button', className: 'secondary-btn', 'data-difficulty': d.id, text: d.label });
    b.addEventListener('click', () => {
      settings.chooseDifficulty(d.id);
      refresh();
    });
    return b;
  });

  // Attack-warning palette.
  const paletteButtons = Object.values(TELEGRAPH_PALETTES).map((p) => {
    const swatches = [p.ring('light_sleeper'), p.laser, p.accent].map((color) => {
      const s = el(doc, 'span', { className: 'settings-swatch', 'aria-hidden': 'true' });
      s.style.background = color;
      if (p.outline) s.style.borderColor = p.outline;
      return s;
    });
    const b = el(doc, 'button', { type: 'button', className: 'secondary-btn', 'data-palette': p.id }, [
      ...swatches, el(doc, 'span', { className: 'settings-palette-label', text: p.label })
    ]);
    b.addEventListener('click', () => {
      settings.setPalette(p.id);
      refresh();
    });
    return b;
  });

  // Key bindings.
  const is3D = settings.edition === '3d';
  const labelFor = action => (is3D && action.label3D) || action.label;
  const keyRows = REMAPPABLE_ACTIONS.map((action) => {
    const label = labelFor(action);
    const name = el(doc, 'span', {}, [label, el(doc, 'small', { text: (is3D && action.usual3D) || action.usual })]);
    const keyBtn = el(doc, 'button', { type: 'button', className: 'secondary-btn settings-key', 'data-action': action.id });
    const clearBtn = el(doc, 'button', { type: 'button', className: 'secondary-btn settings-clear', 'aria-label': `Clear the key for ${label}`, text: '✕' });
    keyBtn.addEventListener('click', () => {
      settings.capturing = settings.capturing === action.id ? null : action.id;
      refresh();
    });
    clearBtn.addEventListener('click', () => {
      settings.clearKey(action.id);
      settings.capturing = null;
      refresh();
      keyBtn.focus?.();
    });
    return { action, label, name, keyBtn, clearBtn };
  });
  const keyGrid = el(doc, 'div', { className: 'settings-keys' });
  for (const r of keyRows) keyGrid.append(r.name, r.keyBtn, r.clearBtn);
  const status = el(doc, 'div', { className: 'settings-note', role: 'status', 'aria-live': 'polite' });
  const resetBtn = el(doc, 'button', { type: 'button', className: 'secondary-btn', text: 'Reset keys' });
  resetBtn.addEventListener('click', () => {
    settings.resetKeys();
    settings.capturing = null;
    status.textContent = 'Keys reset.';
    refresh();
  });

  // Device: the debug overlay (frame rate, frame times, device details, Copy report).
  const toggleDebug = () => {
    debugOverlay.toggle();
    refresh();
  };
  let debugBtn = null;
  if (debugOverlay) {
    debugBtn = el(doc, 'button', { type: 'button', className: 'secondary-btn', id: 'settings-debug-overlay' });
    debugBtn.addEventListener('click', toggleDebug);
  }

  // Each section has its own scroll area. Even when editing the last key on a
  // short screen, the section buttons and Done remain in the same place.
  const tabs = el(doc, 'div', { className: 'settings-tabs', role: 'group', 'aria-label': 'Settings sections' });
  const sections = [];
  const addSection = (id, label, children) => {
    const tab = el(doc, 'button', { id: 'settings-tab-' + id, type: 'button', text: label, 'aria-controls': 'settings-' + id });
    const panel = el(doc, 'div', { id: 'settings-' + id, className: 'settings-pane', role: 'group', 'aria-labelledby': tab.id }, children);
    tab.addEventListener('click', () => selectSection(id));
    tabs.append(tab);
    sections.push({ id, tab, panel });
  };
  const slot = (id) => el(doc, 'div', { id, className: 'settings-options' });
  const note = (text) => el(doc, 'div', { className: 'settings-note', text });
  addSection('difficulty', 'Difficulty', [
    el(doc, 'div', { className: 'settings-choice settings-dial' }, dialButtons), dialNote,
    note('Change it any time. Stars, story and endings are the same on every setting.')
  ]);
  addSection('sound', 'Sound', [slot('sound-options'), music.row, sfx.row, voices.row]);
  addSection('display', 'Display', [
    slot('display-options'),
    el(doc, 'div', { className: 'settings-head', text: 'Attack warnings' }),
    el(doc, 'div', { className: 'settings-choice' }, paletteButtons),
    note('Colour-blind safe uses yellow for danger and blue for landing spots.')
  ]);
  // On a touch screen the same page is about thumbs.
  const touchRows = TOUCH_CHOICES.map(({ key, label, options }) => {
    const buttons = options.map(([id, text]) => {
      const b = el(doc, 'button', { type: 'button', className: 'secondary-btn', 'data-touch': `${key}:${id}`, text });
      b.addEventListener('click', () => { touchUi()?.choose(key, id); refresh(); });
      return b;
    });
    return { key, buttons, row: el(doc, 'div', { className: 'settings-touch-row' }, [el(doc, 'span', { text: label }), el(doc, 'div', { className: 'settings-choice' }, buttons)]) };
  });
  addSection('controls', 'Controls', [
    el(doc, 'div', { className: 'settings-touch' }, [...touchRows.map((r) => r.row), note('The stick starts wherever your thumb lands. A thumb can glide from one button to the next.')]),
    el(doc, 'div', { className: 'settings-keyboard' }, [note('Choose an action, then press a key. Escape cancels.'), keyGrid, status, resetBtn])
  ]);
  addSection('device', 'Device', [
    slot('device-options'), debugBtn,
    debugBtn && note('The debug overlay shows frame rate and device details. Press F3 to toggle it during play.')
  ]);
  function selectSection(id) {
    settings.capturing = null;
    status.textContent = '';
    for (const section of sections) {
      section.tab.setAttribute('aria-pressed', String(id === section.id));
      section.panel.hidden = id !== section.id;
      if (!section.panel.hidden) section.panel.scrollTop = 0;
    }
    refresh();
  }

  const done = el(doc, 'button', { type: 'button', id: 'settings-done', text: 'Done' });
  const box = el(doc, 'div', { className: 'modal-box settings-box' }, [
    el(doc, 'div', { className: 'settings-top' }, [
      el(doc, 'div', { className: 'modal-title', id: 'settings-title', text: 'Settings' }), done
    ]),
    tabs, ...sections.map(s => s.panel)
  ]);
  const modal = el(doc, 'div', { id: 'settings-modal', className: 'modal-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'settings-title' }, [box]);
  pauseModal.after(modal);

  function refresh() {
    const thumbs = touchUi()?.settings() || {};
    for (const { key, buttons } of touchRows) for (const b of buttons) b.setAttribute('aria-pressed', String(b.getAttribute('data-touch') === `${key}:${thumbs[key]}`));
    music.sync();
    sfx.sync();
    voices.sync();
    for (const b of dialButtons) b.setAttribute('aria-pressed', String(b.getAttribute('data-difficulty') === difficulty().id));
    dialNote.textContent = difficulty().note;
    (dialBtn.querySelector?.('span') || dialBtn).textContent = `Difficulty: ${difficulty().label}`;
    for (const b of paletteButtons) b.setAttribute('aria-pressed', String(b.getAttribute('data-palette') === settings.paletteId));
    for (const r of keyRows) {
      const listening = settings.capturing === r.action.id;
      const code = settings.keyFor(r.action.id);
      r.keyBtn.textContent = listening ? 'Press a key…' : (code ? keyLabel(code) : 'Set key');
      r.keyBtn.classList.toggle('listening', listening);
      r.keyBtn.setAttribute('aria-label', listening
        ? `Press a key for ${r.label}, or Escape to cancel`
        : `${r.label}: ${code ? keyLabel(code) : 'no extra key'}. Change`);
      r.clearBtn.disabled = !code;
    }
    if (debugBtn) {
      debugBtn.textContent = `🛠️ Debug overlay: ${debugOverlay.enabled ? 'ON' : 'OFF'}`;
      debugBtn.setAttribute('aria-pressed', String(Boolean(debugOverlay.enabled)));
    }
  }

  const isOpen = () => modal.classList.contains('active');
  function open(event, section = 'sound') {
    const trigger = event?.currentTarget || button;
    modal.setAttribute('data-return-focus', trigger.id);
    // The HUD may have changed mute without using this panel.
    if (settings.audio) doc.getElementById('btn-pause-audio')?.setAttribute('aria-pressed', String(settings.audio.enabled !== false));
    selectSection(section);
    modal.classList.add('active');
    const first = section === 'difficulty' ? dialButtons.find((b) => b.getAttribute('aria-pressed') === 'true') : music.input;
    first?.focus?.({ preventScroll: true });
  }
  function close() {
    settings.capturing = null;
    modal.classList.remove('active');
    settings.input?.resetHeldInputs?.();
    doc.getElementById(modal.getAttribute('data-return-focus'))?.focus?.();
  }
  button.addEventListener('click', (e) => open(e));
  dialBtn.addEventListener('click', (e) => open(e, 'difficulty'));
  done.addEventListener('click', close);

  // While the panel is open: the next key goes to the action waiting for one,
  // Escape closes the panel (or cancels the wait) instead of resuming the game,
  // and P does not unpause behind it.
  const onKey = (e) => {
    if (!isOpen()) return;
    if (settings.capturing) {
      e.preventDefault?.();
      e.stopImmediatePropagation?.();
      if (e.code === 'Escape') {
        settings.capturing = null;
        status.textContent = '';
      } else if (isBindableKey(e.code)) {
        const label = labelFor(ACTION_BY_ID.get(settings.capturing));
        const taken = settings.actionForKey(e.code);
        settings.bindKey(settings.capturing, e.code);
        status.textContent = `${keyLabel(e.code)} now does ${label}${taken && taken !== settings.capturing ? ` (it no longer does ${labelFor(ACTION_BY_ID.get(taken))})` : ''}.`;
        settings.capturing = null;
      } else {
        status.textContent = `${keyLabel(e.code)} can't be used: it pauses or moves focus.`;
      }
      refresh();
      return;
    }
    if (e.code === 'Escape') {
      e.preventDefault?.();
      e.stopImmediatePropagation?.();
      close();
    } else if (debugBtn && e.code === 'F3') {
      // The global F3 handler otherwise changes the overlay behind a stale switch.
      e.preventDefault?.();
      e.stopImmediatePropagation?.();
      if (!e.repeat) toggleDebug();
    } else if (e.code === 'KeyP') {
      e.stopImmediatePropagation?.();
    }
  };
  const win = doc.defaultView || globalThis.window;
  win?.addEventListener?.('keydown', onKey, true);

  selectSection('sound');
  const api = { button, modal, open, close, refresh, onKey };
  doc._settingsPanel = api;
  return api;
}

/**
 * Offers Story on the defeat screen: after a few losses on one stage, once per
 * stage. Returns shown(stage), which the editions call after a campaign loss.
 */
export function mountStoryOffer(settings, doc = globalThis.document) {
  const retry = doc?.getElementById?.('btn-try-again');
  if (!settings || !retry || !doc.createElement) return () => false;
  const offers = new StoryOffer(settings.save);
  const row = retry.parentNode;
  const accept = el(doc, 'button', { type: 'button', id: 'btn-story-offer', className: 'secondary-btn', text: 'Retry in Story' });
  const box = el(doc, 'div', { id: 'story-offer', className: 'story-offer' }, [
    el(doc, 'p', { text: 'Story sends one attacker at a time, and hits land half as hard. Same stars, same story.' }),
    accept
  ]);
  box.hidden = true;
  row?.after?.(box);
  accept.addEventListener('click', () => {
    settings.chooseDifficulty('story');
    doc._settingsPanel?.refresh?.();
    box.hidden = true;
    retry.click?.();
  });
  return (stage) => {
    box.hidden = !offers.lost(stage);
    return !box.hidden;
  };
}

// Both editions install their own camera, effects and audio handlers. Move
// those buttons after startup so each option still uses its original handler.
export function organizeSettings(doc = globalThis.document) {
  const panel = doc?._settingsPanel;
  if (!panel) return;
  const title = doc.getElementById('title-options');
  title?.setAttribute('aria-haspopup', 'dialog');
  title?.addEventListener('click', (e) => panel.open(e));
  const move = (id, slot, name) => {
    const button = doc.getElementById(id);
    if (!button) return;
    if (name) {
      button.setAttribute('aria-label', name);
      button.setAttribute('data-setting', name);
    }
    doc.getElementById(slot).append(button);
  };
  move('btn-pause-audio', 'sound-options', 'Game audio');
  move('btn-pause-camera-mode', 'display-options');
  move('btn-combo-cam-toggle', 'display-options', 'Combo camera');
  move('btn-effects-toggle', 'display-options', 'Reduced effects');
  move('btn-splatter-toggle', 'display-options', 'Comic splatter');
  move('btn-vibration-toggle', 'device-options', 'Vibration');
  move('settings-debug-overlay', 'device-options', 'Debug overlay');
}
