// Menu navigation shared by both editions. The game still owns the actions:
// a controller activates the same buttons (and the same save rules) as a click.
import { organizeMenus } from './menu_layout.js?v=2.2';

const ENTRY = {
  'title-screen': 'btn-start-game',
  'pause-modal': 'btn-resume-game',
  'gameover-modal': 'btn-try-again',
  'victory-modal': 'btn-victory-replay',
  'settings-modal': 'settings-music',
  'shop-modal': 'btn-close-shop',
  'route-map': 'map-play',
  'two-players': 'two-start'
};
const RETURN = {
  'settings-modal': 'btn-settings',
  'route-map': 'route-button',
  'shop-modal': 'btn-pause-shop'
};

export function menuCommand(pad) {
  if (!pad) return null;
  const b = pad.buttons;
  if (b[9]?.pressed) return 'start';
  if (b[8]?.pressed) return 'shop';
  if (b[1]?.pressed) return 'back';
  if (b[0]?.pressed) return 'confirm';
  if (b[12]?.pressed || pad.axes[1] < -.5) return 'up';
  if (b[13]?.pressed || pad.axes[1] > .5) return 'down';
  if (b[14]?.pressed || pad.axes[0] < -.5) return 'left';
  if (b[15]?.pressed || pad.axes[0] > .5) return 'right';
  return null;
}

function controls(root) {
  return Array.from(root.querySelectorAll('button, select, input, a[href]'))
    .filter(el => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length);
}

function moveFocus(root, current, delta) {
  const items = controls(root);
  if (!items.length) return;
  const i = items.indexOf(current);
  const index = i < 0 && delta < 0 ? 0 : i;
  items[(index + delta + items.length) % items.length].focus();
}

export function installMenuInput(game, input, doc = globalThis.document) {
  const win = doc?.defaultView;
  if (!win?.MutationObserver || input.menuPad) return;
  const by = id => doc.getElementById(id);
  const guestKey = code => Boolean(input.guestKey?.(code)); // 3d/js/second_player.js knows whose is whose
  const isGuestPad = pad => Boolean(input.guestPad?.(pad));
  let active = null;
  let preview = null;
  let priorCommand = null;
  let repeatAt = 0;
  let waitForRelease = false;
  let refreshTitle;

  const campaignButton = () => by('btn-continue-game')?.getClientRects().length
    ? by('btn-continue-game') : by('btn-start-game');

  function cancelPreview() {
    if (preview) preview.select.selectedIndex = preview.index;
    preview = null;
  }

  let thumbs = false; // player 1 plays on the glass, and the friend has the menu just now
  /** `guest`: this came from player 2, whose keys or controller never take player 1's buttons off the glass. */
  function device(type, guest = false) {
    if (input.lastDevice === type) return;
    if (guest && input.lastDevice === 'touch') {
      if (!active) return;
      thumbs = true;
    } else thumbs = false;
    cancelPreview();
    input.lastDevice = type;
    doc.documentElement.dataset.inputDevice = type;
  }

  device(win.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keyboard');
  win.addEventListener('pointerdown', e => {
    cancelPreview();
    device(e.pointerType === 'touch' ? 'touch' : 'keyboard');
  }, true);

  function sync() {
    const next = doc.querySelector('dialog[open]') || doc.querySelector('#settings-modal.active')
      || doc.querySelector('.menu-page.active')
      || doc.querySelector('.modal-overlay.active');
    if (active === next) return;
    const previous = active;
    active = next;
    preview = null;
    // Clear held attacks and movement even when a button opens a menu mid-frame.
    input.resetHeldInputs();
    game.clearDepthInput?.();
    if (!next) {
      if (previous?.contains(doc.activeElement)) doc.activeElement.blur();
      if (thumbs) device('touch');
      return;
    }
    if (next.id === 'title-screen') refreshTitle?.();
    const restore = by(previous?.dataset?.returnFocus || RETURN[previous?.id]);
    const preferred = next.contains(restore) ? restore :
      next.id === 'settings-modal' && next.contains(doc.activeElement) ? doc.activeElement : // it opened on that section
      next.id === 'title-screen' ? campaignButton() :
      next.id === 'fighters-page' ? next.querySelector('.char-pick-btn.active') : by(ENTRY[next.id]);
    const target = preferred && !preferred.disabled && preferred.getClientRects().length
      ? preferred : controls(next)[0];
    target?.focus();
  }

  // These overlays, including Settings and the native campaign map, are
  // mounted during initialization. Observe their state, not frame-by-frame HUD changes.
  win.queueMicrotask(() => {
    refreshTitle = organizeMenus(doc);
    const observer = new win.MutationObserver(sync);
    for (const menu of doc.querySelectorAll('.modal-overlay, dialog')) {
      observer.observe(menu, { attributes: true, attributeFilter: ['class', 'open'] });
    }
    observer.observe(doc.body, { childList: true }); // windows that are made when they are needed: results, two players
    // A purchase rebuilds the cards. Keep the same item selected while
    // affordable, otherwise focus the exit so a repeat cannot buy another item.
    by('upgrades-container')?.addEventListener('click', e => {
      const id = e.target.closest('button')?.id;
      if (!id || active?.id !== 'shop-modal') return;
      const item = by(id);
      (item && !item.disabled ? item : by('btn-resume-from-shop'))?.focus();
    });
    sync();
  });

  function back() {
    if (active?.classList?.contains('menu-page')) {
      active.classList.remove('active');
      return;
    }
    switch (active?.id) {
      case 'route-map': active.close(); break;
      case 'two-players': active.querySelector('.two-close').click(); break;
      case 'home-guide': active.querySelector('button').click(); break;
      case 'results-card': active.querySelector('.card-actions button:last-child').click(); break;
      case 'settings-modal': by('settings-done').click(); break;
      case 'shop-modal': game.closeShop(); break;
      case 'pause-modal': game.resumeGame(); break;
      case 'gameover-modal': by('btn-menu-from-gameover').click(); break;
      case 'victory-modal': by('btn-victory-menu').click(); break;
    }
  }

  // Capture before key remapping and movement. Keep native Space/Enter
  // activation, range keys and select controls intact in the foreground menu.
  win.addEventListener('keydown', e => {
    device('keyboard', guestKey(e.code));
    if (!active || game.playerSettings?.capturing || e.ctrlKey || e.metaKey || e.code === 'F3') return;
    e.stopImmediatePropagation();
    if (active.id === 'controls-page' && (e.code === 'ArrowDown' || e.code === 'ArrowUp')) {
      e.preventDefault();
      navigate(e.code === 'ArrowDown' ? 'down' : 'up');
    } else if (e.code === 'Tab') {
      e.preventDefault();
      cancelPreview();
      moveFocus(active, doc.activeElement, e.shiftKey ? -1 : 1);
    } else if (e.target.tagName === 'SELECT' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
      e.preventDefault();
      navigate(e.code === 'ArrowLeft' ? 'left' : 'right');
    } else if (preview && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      if (!e.repeat) navigate('confirm');
    } else if (e.code === 'Escape' || (e.code === 'KeyP' && active.id === 'pause-modal')
        || (e.code === 'KeyB' && active.id === 'shop-modal')) {
      e.preventDefault();
      if (!e.repeat) navigate('back');
    } else if (active.id === 'perk-picker-modal' && /^Digit[123]$/.test(e.code)) {
      if (!e.repeat) controls(active)[Number(e.code.at(-1)) - 1]?.click();
    } else if (e.repeat && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
    }
  }, true);

  function navigate(command) {
    const current = doc.activeElement;
    if (!active) {
      if (game.state === 'PLAYING') {
        if (command === 'start') game.pauseGame();
        if (command === 'shop') game.openShop();
      }
      return;
    }
    // Horizontal input previews a stage. Only Confirm should start it.
    if (command === 'back' && preview) return cancelPreview();
    if (command === 'confirm') preview = null;
    else if (command !== 'left' && command !== 'right') cancelPreview();
    if (command === 'back' || (command === 'shop' && active.id === 'shop-modal')) {
      back();
    } else if (command === 'start') {
      if (active.id === 'pause-modal' || active.id === 'shop-modal') back();
      else if (active.id === 'title-screen') campaignButton().click();
    } else if (command === 'confirm') {
      if (!active.contains(current)) return;
      if (current.tagName === 'SELECT') current.dispatchEvent(new win.Event('change', { bubbles: true }));
      else current.click();
    } else if (command !== 'shop') {
      const forward = command === 'right' || command === 'down';
      const horizontal = command === 'left' || command === 'right';
      if (active.id === 'controls-page' && !horizontal) {
        const body = active.querySelector('.menu-body');
        const old = body.scrollTop;
        body.scrollTop += (forward ? 1 : -1) * body.clientHeight * .72;
        if (body.scrollTop === old) moveFocus(active, current, forward ? 1 : -1);
      } else if (horizontal && current.type === 'range') {
        if (forward) current.stepUp();
        else current.stepDown();
        current.dispatchEvent(new win.Event('input', { bubbles: true }));
      } else if (horizontal && current.tagName === 'SELECT') {
        preview ??= { select: current, index: current.selectedIndex };
        const n = current.options.length;
        current.selectedIndex = (current.selectedIndex + (forward ? 1 : -1) + n) % n;
      } else {
        moveFocus(active, current, forward ? 1 : -1);
      }
    }
  }

  input.menuPad = (pad, guest = isGuestPad(pad)) => {
    const command = menuCommand(pad);
    const now = win.performance.now();
    const repeated = command && command === priorCommand;
    if (pad && (command || Math.abs(pad.axes[0]) > .3 || Math.abs(pad.axes[1]) > .3 ||
        pad.buttons.some(b => b.pressed))) device('gamepad', guest);
    priorCommand = command;
    if (!command) waitForRelease = false;
    if (command && (!repeated || (active && now >= repeatAt))) {
      const direction = ['left', 'right', 'up', 'down'].includes(command);
      repeatAt = direction ? now + (repeated ? 125 : 380) : Infinity;
      if (active && !direction) waitForRelease = true;
      navigate(command);
    }
    // Confirm/Back can also be Jump/Roll. Do not deliver the menu press to
    // the fighter during the first few frames after a transition.
    return !!active || waitForRelease || command === 'start' || command === 'shop';
  };
}
