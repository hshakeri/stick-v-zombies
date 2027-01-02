// ============================================================================
// Player 2: the same fighter as player 1, with hands of their own. Every move,
// every weapon and every character works for both, because both are a Player.
//
// SecondInput reads player 2's keys or their controller into the same list of
// actions player 1's input has. Both editions step both fighters through the
// same function (stepHero in 2d/expansion2d.js and 3d/js/game3d.js).
// ============================================================================
import { Player } from '../../js/entities/player.js?v=12.3';

/** What each key does for player 2. Two of them for every move: number pad, or the keys beside the arrows. */
export const P2_KEYS = Object.freeze({
  attack: ['Numpad1', 'Slash'],
  weapon: ['Numpad2', 'Period'],
  roll: ['Numpad3', 'Comma'],
  grab: ['Numpad4', 'Semicolon'],
  hook: ['Numpad5', 'Quote'],
  block: ['Numpad6', 'BracketLeft'],
  super: ['Numpad9', 'Enter'],
  jump: ['Numpad0', 'ShiftRight'],
  swap: ['Numpad7', 'BracketRight']
});
export const P2_KEY_CODES = Object.freeze(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ...Object.values(P2_KEYS).flat()]);

const PAD_BUTTONS = [[0, 'jump'], [2, 'attack'], [3, 'weapon'], [1, 'roll'], [5, 'block'], [4, 'grab'], [6, 'hook'], [7, 'super']];
const MOVES = PAD_BUTTONS.map(([, name]) => name);
const NO_KEYS = Object.freeze({ keys: Object.freeze({}), pressed: Object.freeze({}) });
const padsNow = () => [...(globalThis.navigator?.getGamepads?.() || [])].filter(Boolean);

export class SecondInput {
  /** @param {object} own { keys, pressed }: the two lists the key handlers write to */
  constructor({ keys, pressed }) {
    this.keys = keys;
    this.pressed = pressed;
    this.device = 'auto'; // 'keys' and 'pad' when somebody chose
    this.pad = null;
    this.buttons = [];
    this.struck = new Set(); // controller buttons that went down since the last frame
    this.actions = {};
    this.clear();
  }

  clear() {
    for (const name of MOVES) this.actions[name] = this.actions[`${name}Pressed`] = false;
    Object.assign(this.actions, { left: false, right: false, up: false, down: false });
    this.struck.clear();
    this.buttons = [];
    this.fresh = true; // what is held from the menu counts once it was let go
  }

  /** The controller player 2 holds: the second one, or the only one while player 1 is on the keys. */
  static padOf(pads, device = 'auto') {
    return device === 'keys' ? null : pads[1] || pads[0] || null;
  }

  /** Once per frame, before the game reads any input. True when player 2 pressed Start. */
  poll() {
    const pad = this.pad = SecondInput.padOf(padsNow(), this.device);
    const now = pad ? pad.buttons.map((b) => Boolean(b?.pressed)) : [];
    const before = this.fresh ? now : this.buttons;
    this.fresh = false;
    this.buttons = now;
    for (const [i, name] of PAD_BUTTONS) if (this.buttons[i] && !before[i]) this.struck.add(name);
    return Boolean(this.buttons[9] && !before[9]);
  }

  /** The actions of this frame. In depth (3D) up and down walk, and jump is a key of its own. */
  read(depth = false) {
    const { actions: a, pad, buttons } = this;
    const { keys, pressed } = pad ? NO_KEYS : this; // whoever holds the controller leaves the keys to player 1
    const [x, y] = pad?.axes || [0, 0];
    a.left = Boolean(keys.ArrowLeft || x < -0.3 || buttons[14]);
    a.right = Boolean(keys.ArrowRight || x > 0.3 || buttons[15]);
    a.up = Boolean(keys.ArrowUp || y < -0.3 || buttons[12]);
    a.down = Boolean(keys.ArrowDown || y > (depth ? 0.3 : 0.6) || buttons[13]);
    a.swapPressed = P2_KEYS.swap.some((c) => pressed[c]);
    for (const [i, name] of PAD_BUTTONS) {
      const codes = P2_KEYS[name];
      a[name] = Boolean(buttons[i] || codes.some((c) => keys[c]));
      a[`${name}Pressed`] = this.struck.has(name) || codes.some((c) => pressed[c]);
    }
    if (!depth) {
      a.jump ||= Boolean(keys.ArrowUp);
      a.jumpPressed ||= Boolean(pressed.ArrowUp);
    }
    this.z = depth ? (a.down ? 1 : 0) - (a.up ? 1 : 0) : 0;
    return this;
  }

  endFrame() {
    for (const code in this.pressed) this.pressed[code] = false;
    this.struck.clear();
  }
}

/**
 * Lets player 1's input leave player 2's keys and controller alone, and polls player 2's
 * with it. In the menus everything works for everybody.
 */
export function shareInput(input, mega, playing) {
  const second = mega.p2Input;
  const active = () => mega.p2.active;
  if (input.sharedWith === second) return;
  input.sharedWith = second;
  input.pickPad = (pads) => {
    const all = [...(pads || [])].filter(Boolean);
    if (!active() || !playing()) return all[0];
    const theirs = SecondInput.padOf(all, second.device);
    return all.find((p) => p !== theirs);
  };
  // In a menu too: one controller beside a tablet is the friend's, also while the game is paused
  input.guestKey = (code) => active() && P2_KEY_CODES.includes(code);
  input.guestPad = (pad) => active() && Boolean(pad) && pad === SecondInput.padOf(padsNow(), second.device);
  const update = input.update.bind(input);
  input.update = () => {
    if (playing()) mega.isolateP1InputsForCoop(input);
    update();
    const start = active() && second.poll();
    if (!playing()) second.struck.clear(); // a press in a menu is for the menu
    if (!start || !playing()) return;
    // Through the menus' own door, which knows that the button is still held next frame
    if (input.menuPad) input.menuPad(second.pad);
    else input.actions.pause = true;
  };
}

export class SecondPlayer extends Player {
  constructor(characterId) {
    super(0, 0);
    this.isSecond = true;
    this.isTargetable = true; // zombies go for them too
    this.active = false;
    this.mode = 'coop';
    this.characterId = characterId;
  }
}
