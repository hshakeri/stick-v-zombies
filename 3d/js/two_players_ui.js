// ============================================================================
// Two at one screen: the page that brings player 2 in (who plays whom, with
// which hands, where), and their panel in the corner. Both editions share it.
// ============================================================================
import { drawPortrait } from './bubble_art.js?v=1.7';
import { P2_KEYS, SecondInput } from './second_player.js?v=1.2';
import { keyLabel } from './player_settings.js?v=1.8';

const WORDS = { jump: 'Jump', attack: 'Hit', weapon: 'Slash', roll: 'Roll', grab: 'Grab', hook: 'Hook', block: 'Block', super: 'Power' };
const ORDER = ['jump', 'attack', 'weapon', 'roll', 'grab', 'hook', 'block', 'super'];
const SIGNS = { Slash: '/', Period: '.', Comma: ',', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', ShiftRight: 'Shift →', ShiftLeft: 'Shift', Space: 'Space', Enter: 'Enter' };
const PAD = { move: ['Stick'], jump: ['A'], attack: ['X'], weapon: ['Y'], roll: ['B'], grab: ['LB'], hook: ['LT'], block: ['RB'], super: ['RT'] };
const FIRST = {
  '2d': { move: ['A', 'D'], jump: ['Space'], attack: ['Q'], weapon: ['W'], roll: ['Shift'], grab: ['F'], hook: ['H'], block: ['E'], super: ['R'] },
  '3d': { move: ['W', 'A', 'S', 'D'], jump: ['Space'], attack: ['Q'], weapon: ['X'], roll: ['Shift'], grab: ['F'], hook: ['H'], block: ['E'], super: ['R'] }
};
const sign = (code) => SIGNS[code] || keyLabel(code);
/** Nobody has keys in front of them on a phone. */
const onTouch = () => globalThis.document?.documentElement?.dataset?.inputDevice === 'touch';

/** What to show for a fighter's hands: [[word, [key, ...]], ...]. */
export function handsOf(second, device, edition = '2d', touch = false) {
  if (touch && device === 'keys') return second ? [['Connect', ['a controller']], ['or', ['a keyboard']]] : [['Move', ['stick']], ['Fight', ['buttons']]];
  const own = device === 'pad' ? PAD : second
    ? { move: edition === '3d' ? ['↑', '←', '↓', '→'] : ['←', '→'], ...Object.fromEntries(ORDER.map((id) => [id, [...(id === 'jump' && edition === '2d' ? ['↑'] : []), ...P2_KEYS[id].slice().reverse().map(sign)]])) }
    : FIRST[edition];
  return [['Move', own.move], ...ORDER.map((id) => [WORDS[id], own[id]])];
}

export const DUEL_RULES = 'Best of three. Every move counts, and a long row of hits ends in a knockdown.';
export const COOP_RULES = 'Stand beside a friend who is down and they get up. You only lose when you are both down.';
/** Good rooms to fight each other in, for "Surprise us". */
export const DUEL_ROOMS = Object.freeze([1, 2, 3, 6, 9, 11, 12, 15, 17, 21, 22, 23, 25, 28, 29, 30, 31, 34]);

/**
 * own: { mega, characters, edition, stages(): [[value, label]], stageNow(), pick(id), start(mode, where) }
 *   `where` is a stage, or for two side by side 'rush' or 'endless'
 */
export function installTwoPlayers(own, doc = globalThis.document) {
  const { mega, characters, edition } = own;
  const panel = mountPanel(doc);
  const ui = { open, sync: () => syncPanel(doc, panel, mega) };
  let dialog = null;
  let mode = 'coop';
  let watch = 0;

  const pads = () => [...(globalThis.navigator?.getGamepads?.() || [])].filter(Boolean);
  const deviceOf = (second) => {
    const list = pads();
    if (second) return SecondInput.padOf(list, mega.p2Input.device) ? 'pad' : 'keys';
    const theirs = SecondInput.padOf(list, mega.p2Input.device);
    return list.some((p) => p !== theirs) ? 'pad' : 'keys';
  };

  function side(second) {
    return `<section class="two-side" data-side="${second ? 2 : 1}" aria-label="Player ${second ? 2 : 1}">
      <div class="two-who"><button type="button" data-turn="-1" aria-label="Player ${second ? 2 : 1}: previous fighter">◀</button><canvas width="184" height="184"></canvas>
      <div><span>Player ${second ? 2 : 1}</span><b></b><small></small></div><button type="button" data-turn="1" aria-label="Player ${second ? 2 : 1}: next fighter">▶</button></div>
      ${second ? '<div class="two-hands"><button type="button" data-device="keys">Keyboard</button><button type="button" data-device="pad">Controller</button></div>' : ''}
      <dl class="two-keys"></dl></section>`;
  }

  function open(which = 'coop') {
    if (!doc?.body?.insertAdjacentHTML) return own.start(which, null);
    mode = which;
    doc.getElementById('two-players')?.remove();
    doc.body.insertAdjacentHTML('beforeend', `<dialog id="two-players" aria-labelledby="two-title">
      <div class="two-head"><h2 id="two-title">Two players</h2><div class="two-tabs"><button type="button" data-mode="coop">Side by side</button><button type="button" data-mode="versus">Against each other</button></div></div>
      <div class="two-sides">${side(false)}${side(true)}</div>
      <div class="two-foot"><p></p><select aria-label="Where"></select><button type="button" class="two-close">Back</button><button type="button" class="two-start" id="two-start">Start</button></div></dialog>`);
    dialog = doc.getElementById('two-players');
    dialog.addEventListener('click', onClick);
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    paint();
    dialog.showModal();
    dialog.querySelector('.two-start').focus({ preventScroll: true });
    watch = setInterval(() => { if (dialog) hands(); }, 600); // a controller that is switched on now
    return dialog;
  }

  function close() {
    clearInterval(watch);
    dialog?.close();
    dialog?.remove();
    dialog = null;
  }

  function turn(second, by) {
    const at = characters.findIndex((c) => c.id === (second ? mega.p2Character : mega.selectedCharacter));
    const next = characters[(at + by + characters.length) % characters.length].id;
    if (second) mega.setP2Character(next);
    else own.pick(next);
  }

  function onClick(e) {
    const b = e.target.closest?.('button');
    if (!b) return;
    const { mode: to, turn: by, device } = b.dataset;
    if (to) { mode = to; dialog.querySelector('select').value = ''; }
    else if (by) turn(b.closest('.two-side').dataset.side === '2', Number(by));
    else if (device) mega.p2Input.device = device;
    else if (b.classList.contains('two-close')) return close();
    else if (b.classList.contains('two-start')) {
      const value = dialog.querySelector('select').value;
      const stage = value === 'any' ? DUEL_ROOMS[Math.floor(Math.random() * DUEL_ROOMS.length)] : Number(value) || value;
      close();
      return own.start(mode, stage);
    }
    paint();
  }

  function paint() {
    for (const b of dialog.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    dialog.querySelector('.two-foot p').textContent = mode === 'coop' ? COOP_RULES : DUEL_RULES;
    const select = dialog.querySelector('select');
    const was = select.value;
    select.replaceChildren(...[...(mode === 'versus' ? [['any', 'Surprise us']] : [['rush', 'Boss Rush'], ['endless', 'Endless']]), ...own.stages()].map(([value, label]) => {
      const o = doc.createElement('option');
      o.value = String(value);
      o.textContent = label;
      return o;
    }));
    select.value = [...select.options].some((o) => o.value === was) ? was : mode === 'coop' ? String(own.stageNow?.() || 1) : 'any';
    for (const second of [false, true]) {
      const box = dialog.querySelector(`[data-side="${second ? 2 : 1}"]`);
      const who = characters.find((c) => c.id === (second ? mega.p2Character : mega.selectedCharacter)) || characters[0];
      box.style.setProperty('--who', who.id === 'chosen' ? '#dce4ff' : who.color);
      box.querySelector('b').textContent = who.name.split(' (')[0];
      box.querySelector('small').textContent = who.passive;
      const c = box.querySelector('canvas').getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, 184, 184);
      c.fillStyle = '#f6f3ea';
      c.beginPath(); c.arc(92, 92, 86, 0, Math.PI * 2); c.fill();
      c.lineWidth = 8; c.strokeStyle = who.id === 'chosen' ? '#14172a' : who.color; c.stroke();
      drawPortrait(c, who.id, 92, 96, 62, who.color);
    }
    hands();
  }

  function hands() {
    const any = pads().length > 0;
    for (const second of [false, true]) {
      const device = deviceOf(second);
      const box = dialog.querySelector(`[data-side="${second ? 2 : 1}"]`);
      for (const b of box.querySelectorAll('[data-device]')) {
        b.setAttribute('aria-pressed', String(b.dataset.device === device));
        if (b.dataset.device === 'pad') { b.disabled = !any; b.textContent = any ? 'Controller' : 'Controller: none found'; }
      }
      const list = box.querySelector('dl');
      const touch = onTouch();
      if (list.dataset.for === device + touch) continue;
      list.dataset.for = device + touch;
      list.innerHTML = handsOf(second, device, edition, touch).map(([word, keys]) => `<div><dt>${word}</dt><dd>${keys.map((k) => `<kbd>${k}</kbd>`).join('')}</dd></div>`).join('');
    }
  }
  return ui;
}

// ---------------------------------------------------------------------------
// Player 2's panel
// ---------------------------------------------------------------------------

function mountPanel(doc) {
  const top = doc?.querySelector?.('.hud-top');
  if (!top?.insertAdjacentHTML || doc.getElementById('hud-p2')) return doc?.getElementById?.('hud-p2') || null;
  top.insertAdjacentHTML('beforeend', `<div id="hud-p2" class="hud-player-stats">
    <div class="player-identity"><div class="player-icon">2</div><div class="player-name"></div></div>
    <div class="bar-container"><div class="bar-label"><span>HP</span><span data-p2="hp"></span></div><div class="hp-bar-bg"><div class="hp-bar-fill"></div></div></div>
    <div class="bar-container"><div class="bar-label"><span>Awakening Power</span><span data-p2="power"></span></div><div class="super-bar-bg"><div class="super-bar-fill"></div></div></div>
    <div class="p2-rest" title="Grab, hook and block: ready when full"><i></i><i></i><i></i></div></div>`);
  return doc.getElementById('hud-p2');
}

function syncPanel(doc, panel, mega) {
  const { p2 } = mega;
  const root = doc.documentElement;
  const two = p2.active ? p2.mode : '';
  if (root?.dataset && (root.dataset.two || '') !== two) { if (two) root.dataset.two = two; else delete root.dataset.two; }
  const first = doc.querySelector('#hud-overlay .hud-player-stats:not(#hud-p2)');
  const put = (el, text) => { if (el && el.textContent !== text) el.textContent = text; };
  const one = mega.characterOf(null);
  put(first?.querySelector?.('.player-name'), one.id === 'orange' && !two ? 'The Second Coming' : one.name.split(' (')[0]);
  put(first?.querySelector?.('.player-icon'), two ? '1' : 'II');
  if (!two || !panel?.querySelector) return;
  const def = mega.characterOf(p2);
  put(panel.querySelector('.player-name'), def.name.split(' (')[0]);
  panel.style.setProperty('--p2', def.id === 'chosen' ? '#dce4ff' : def.color);
  panel.classList.toggle('down', p2.isDead);
  put(panel.querySelector('[data-p2="hp"]'), p2.isDead && p2.mode === 'coop' ? (p2.help > 0 ? 'Getting up' : 'Needs help!') : `${Math.ceil(p2.hp)} / ${p2.maxHp}`);
  panel.querySelector('.hp-bar-fill').style.width = `${Math.max(0, p2.hp / p2.maxHp) * 100}%`;
  const power = Math.min(100, (p2.superMeter / p2.maxSuper) * 100);
  put(panel.querySelector('[data-p2="power"]'), p2.isAwakened ? 'ACTIVE!' : power >= 100 ? 'READY' : `${Math.floor(power)}%`);
  const bar = panel.querySelector('.super-bar-fill');
  bar.style.width = `${p2.isAwakened ? 100 : power}%`;
  bar.classList.toggle('super-ready', power >= 100 || p2.isAwakened);
  const rest = [p2.grabCooldown / p2.grabCooldownMax, p2.hookCooldown / 4, p2.blockCooldown / 3.5];
  panel.querySelectorAll('.p2-rest i').forEach((el, i) => el.style.setProperty('--on', String(1 - Math.max(0, Math.min(1, rest[i] || 0)))));
}
