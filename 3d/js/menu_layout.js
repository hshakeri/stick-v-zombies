// The two editions create their controls in different orders. Move the real
// buttons once, after initialization, so their game and save handlers stay put.
import { syncSecretMenus } from './trophies.js?v=1.3';
import { organizeSettings } from './player_settings.js?v=1.7';

const lineArt = {
  map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17 M15 5v17',
  games: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M17.5 14v7 M14 17.5h7',
  keys: 'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2z M6 9h.2 M10 9h.2 M14 9h.2 M18 9h.2 M6 12h.2 M10 12h.2 M14 12h.2 M18 12h.2 M8 15h8',
  settings: 'M3 6h5m4 0h9 M3 12h11m4 0h3 M3 18h3m4 0h11 M8 4v4h4V4z M14 10v4h4v-4z M6 16v4h4v-4z',
  fighter: 'M16.5 6a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0 M12 11v5l-5 6m5-6 5 6 M4 11l8 2 8-2',
  shop: 'M3 9h18l-2 12H5L3 9z M8 10V7a4 4 0 0 1 8 0v3',
  dial: 'M4 18a9 9 0 1 1 16 0 M12 14l4-5 M12 14h.2',
  flag: 'M5 22V3h14l-3 5 3 5H5',
  back: 'M11 5l-7 7 7 7 M4 12h16',
  play: 'M6 3l14 9-14 9z'
};

function icon(name) {
  return `<svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor"
    fill="${name === 'play' ? 'currentColor' : 'none'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${lineArt[name]}"/></svg>`;
}

export function organizeMenus(doc) {
  const by = id => doc.getElementById(id);
  const title = by('title-screen');
  const actions = title?.querySelector('.title-actions');
  const pause = by('pause-modal');
  const start = by('btn-start-game');
  const resume = by('btn-resume-game');
  if (!actions || !resume || by('title-options')) return;

  const make = (className, tag = 'div') => {
    const node = doc.createElement(tag);
    node.className = className;
    return node;
  };
  const label = (node, symbol, text, cls) => {
    node.className = cls;
    node.innerHTML = icon(symbol) + '<span>' + text + '</span>';
    return node;
  };
  function button(id, symbol, text, cls = 'menu-tile') {
    const node = make(cls, 'button');
    node.id = id;
    node.type = 'button';
    return label(node, symbol, text, cls);
  }
  function page(id, heading, trigger) {
    const panel = make('modal-overlay menu-page');
    panel.id = id;
    panel.dataset.returnFocus = trigger.id;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', id + '-heading');
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', id);
    const box = make('menu-paper');
    const header = make('page-heading', 'header');
    const back = button(id + '-back', 'back', 'Back', 'menu-back');
    const name = make('', 'h2');
    name.textContent = heading;
    name.id = id + '-heading';
    header.append(back, name);
    const body = make('menu-body');
    box.append(header, body);
    panel.append(box);
    title.parentElement.append(panel);
    trigger.addEventListener('click', () => {
      body.scrollTop = 0;
      panel.classList.add('active');
    });
    const close = () => panel.classList.remove('active');
    back.addEventListener('click', close);
    panel.addEventListener('click', e => { if (e.target === panel) close(); });
    return body;
  }

  const modes = button('title-modes', 'games', 'More modes');
  const fighter = button('title-fighter', 'fighter', 'Fighter');
  const options = button('title-options', 'settings', 'Settings', 'menu-link');
  const help = label(by('btn-how-to-play'), 'keys', 'Controls', 'menu-link');
  const continueBtn = by('btn-continue-game');
  const route = by('route-button');
  const stars = by('route-total');
  label(route, 'map', 'Campaign map', 'menu-tile');
  route.append(stars);
  continueBtn.className = 'menu-play';
  const tools = make('menu-tools');
  tools.append(help, options);
  const edition = make('edition-switch', 'nav');
  edition.setAttribute('aria-label', 'Game edition');
  const link = actions.querySelector('a[href]');
  const is3D = !!by('btn-camera-mode');
  link.className = is3D ? 'edition-link' : 'edition-link btn-3d-link';
  link.textContent = is3D ? '2D' : '3D';
  link.setAttribute('aria-label', 'Switch to ' + link.textContent);
  const current = make('current', 'span');
  current.textContent = is3D ? '3D' : '2D';
  current.setAttribute('aria-current', 'page');
  if (is3D) edition.append(link, current);
  else edition.append(current, link);
  actions.prepend(...[start, continueBtn, route, by('daily-button'), fighter, modes, tools, edition].filter(Boolean));

  const roster = by('character-select-banner');
  const fighters = page('fighters-page', 'Choose a fighter', fighter);
  fighters.append(roster);
  const updateFighter = () => {
    const selected = roster.querySelector('.char-pick-btn.active');
    if (!selected) return;
    const name = selected.lastElementChild.textContent.split(' (')[0];
    fighter.querySelector('span').textContent = name;
    fighter.setAttribute('aria-label', 'Change fighter, currently ' + name);
    fighter.title = 'Choose a fighter';
    fighter.style.setProperty('--fighter', selected.dataset.charId === 'chosen' ? '#dce4ff' : selected.style.getPropertyValue('--char-color'));
    for (const b of roster.querySelectorAll('.char-pick-btn')) b.setAttribute('aria-pressed', String(b === selected));
  };
  roster.addEventListener('click', updateFighter);
  updateFighter();

  const alt = page('modes-page', 'More modes', modes);
  const choices = make('mode-choices');
  const pick = (id, name, hint) => {
    const node = by(id);
    node.className = 'mode-choice';
    node.innerHTML = '<b>' + name + '</b><small>' + hint + '</small>';
    choices.append(node);
  };
  pick('btn-boss-rush', 'Boss rush', 'Fight the bosses in a row');
  pick('btn-endless-mode', 'Endless', 'Survive wave after wave');
  pick('btn-coop-2p', 'Co-op', 'Two players, side by side');
  pick('btn-versus-1v1', 'Versus', 'Two players, best of three');
  pick('btn-start-creative', 'Creative', 'Build your own arena');
  const select = by('title-stage-select');
  const level = make('mode-choice', 'label');
  level.htmlFor = select.id;
  level.innerHTML = '<b>Stage select</b>';
  level.append(select);
  choices.append(level);
  const bosses = make('secret-fights');
  bosses.innerHTML = '<h3>Secret bosses</h3>';
  for (const btn of title.querySelectorAll('[data-secret-boss]')) {
    btn.className = 'menu-small';
    btn.textContent = btn.textContent.split('SECRET: ').at(-1);
    bosses.append(btn);
  }
  // The selector already contains every regular shortcut, including the epilogue.
  title.querySelector('.level-selector-banner').remove();
  const archive = make('menu-tools');
  for (const [id, name] of [['btn-view-code', 'Source code']]) {
    const btn = by(id);
    if (!btn) continue;
    btn.className = 'menu-link';
    btn.textContent = name;
    archive.append(btn);
  }
  alt.append(choices, bosses);
  if (archive.children.length) alt.append(archive); // the 3D page has no link to the source
  syncSecretMenus(doc);

  const guide = page('controls-page', 'Controls', help);
  const card = title.querySelector('.controls-guide-card');
  card.querySelector('h4')?.remove();
  card.querySelector('.controls-intro')?.remove();
  const devices = make('guide-devices');
  const bindings = make('guide-bindings', 'dl');
  const hints = {
    keyboard: [],
    touch: [
      ['Move', 'The stick goes where your thumb lands'], ['Double jump', 'Tap Jump twice'], ...(is3D ? [] : [['Drop through', 'Pull down and tap Jump']]), ['Combo', 'Tap Hit repeatedly'],
      ['Uppercut', 'Push up and tap Hit'], ['Dive kick', 'In the air, pull down and tap Hit'],
      ['Slide kick', 'Tap Hit mid-roll'], ['Use weapon', 'Slash'], ['Summon an ally', 'Tap their circle']
    ],
    gamepad: [
      ['Move', 'Left stick or D-pad'], ['Jump', 'Bottom button'], ['Attack', 'Left button'],
      ['Use weapon', 'Top button'], ['Roll', 'Right button'], ['Grab / Block', 'LB / RB'],
      ['Hook / Super', 'LT / RT'], ['Upgrades / Pause', 'Select / Start']
    ]
  };
  function showGuide(id) {
    for (const btn of devices.children) btn.setAttribute('aria-pressed', String(btn.dataset.device === id));
    card.hidden = id !== 'keyboard';
    bindings.hidden = !card.hidden;
    bindings.replaceChildren();
    for (const [action, input] of hints[id]) {
      const term = doc.createElement('dt');
      const desc = doc.createElement('dd');
      term.textContent = action;
      desc.textContent = input;
      bindings.append(term, desc);
    }
    guide.scrollTop = 0;
  }
  for (const device of Object.keys(hints)) {
    const btn = make('menu-small', 'button');
    btn.type = 'button';
    btn.dataset.device = device;
    btn.textContent = device === 'gamepad' ? 'Controller' : device === 'touch' ? 'Touch' : 'Keyboard';
    btn.addEventListener('click', () => showGuide(device));
    devices.append(btn);
  }
  guide.before(devices);
  guide.append(card, bindings);
  help.addEventListener('click', () => showGuide(doc.documentElement.dataset.inputDevice || 'keyboard'));

  const change = button('stage-options', 'flag', 'Stage options');
  const stagePage = page('stage-page', 'Stage options', change);
  const jump = by('pause-stage-select');
  const stageRow = jump.parentElement;
  const stageLabel = make('jump-label', 'label');
  stageLabel.htmlFor = jump.id;
  stageLabel.textContent = 'Jump to stage';
  const creative = by('btn-pause-creative') || by('btn-creative-toggle');
  creative.className = 'creative-option';
  const restart = by('btn-restart-game');
  restart.textContent = 'Restart campaign';
  stagePage.append(stageLabel, jump, creative, restart);
  stageRow.remove();
  const pauseActions = resume.parentElement;
  pauseActions.className = 'pause-actions';
  pauseActions.removeAttribute('style');
  const heading = pause.querySelector('.modal-title');
  heading.textContent = 'Paused';
  heading.removeAttribute('style');
  const shop = label(by('btn-pause-shop'), 'shop', 'Upgrades', 'menu-tile');
  const settings = label(by('btn-settings'), 'settings', 'Settings', 'menu-tile');
  const dial = by('btn-difficulty');
  label(dial, 'dial', dial.textContent, 'menu-tile');
  const quit = by('btn-pause-menu');
  quit.textContent = 'Main menu';
  quit.className = 'menu-link';
  label(resume, 'play', 'Resume', 'menu-play');
  pauseActions.append(resume, shop, settings, dial, change, quit);
  organizeSettings(doc);
  title.classList.add('menu-ready');
  pause.classList.add('menu-ready');

  // Preserve the checkpoint as the default action. Starting over is explicit
  // and the title picker must not retain the last visited stage behind Play.
  let hasSave;
  return () => {
    select.value = '1';
    const saved = continueBtn.style.display !== 'none';
    if (hasSave === saved) return;
    hasSave = saved;
    if (saved) {
      start.className = 'mode-choice';
      start.innerHTML = '<b>New campaign</b><small>Start from stage 1</small>';
      alt.prepend(start);
    } else {
      label(start, 'play', 'Play campaign', 'menu-play');
      actions.prepend(start);
    }
  };
}
