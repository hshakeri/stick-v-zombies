import { CARD_AFTER, firstLesson } from './first_lesson.js?v=1.6';
import { CHAPTERS, ROUTE, entry, totalStars, chapterCleared, recordClear, stars } from './route.js?v=1.8';
import { bestCounter, stageLog } from './choices.js?v=2.3';
import { StageRules } from './stage_rules.js?v=2.2';
import { outline } from './outline.js?v=2.2';
import { showStageCard } from './daily_ui.js?v=2.2';
import { chapterArt } from './route_art.js?v=1.0';
import { logoSVG, EPILOGUE_LOGO } from './stage_logos.js?v=1.8';
import { Encore, ENCORES } from './encore.js?v=1.1';
import { stageCreatureInfo } from './stage_creatures.js?v=1.1';
import { drawCreaturePortrait } from '../../2d/stage_creatures2d.js?v=1.1';
import { KEY_BINDINGS_SETTING, keyLabel } from './player_settings.js?v=1.7';

const pad = n => String(n).padStart(2, '0');
const seconds = ms => (ms / 1000).toFixed(2) + 's';
const number = value => Number.isFinite(value) ? value : 0;
const icons = mask => [1, 2, 4].map(bit => mask & bit ? '★' : '☆').join('');
const el = id => globalThis.document?.getElementById(id);

// Native dialog keeps focus on the map. Nothing on this screen changes the
// running checkpoint until the player explicitly starts a stage.
function mountMap(save, start) {
  const button = el('route-button');
  if (!button || !globalThis.document?.body?.insertAdjacentHTML) return {};
  document.body.insertAdjacentHTML('beforeend', `
    <dialog id="route-map" aria-labelledby="map-heading">
      <header><h2 id="map-heading">Campaign map</h2>
        <span id="map-total"></span><button id="map-close" aria-label="Close map">✕</button></header>
      <nav id="map-chapters" aria-label="Chapters"></nav>
      <div class="map-body"><section class="map-side">
        <div id="map-art"></div><div id="map-chapter"></div>
        <h3 id="map-name"></h3><p id="map-progress"></p>
        <button id="map-ink"></button>
        <div id="map-resident" hidden><canvas width="144" height="108" aria-hidden="true"></canvas>
          <div><b></b><p></p></div></div>
      </section><section class="map-main">
        <nav id="map-steps" aria-label="Stages in chapter"></nav>
        <div id="map-detail" aria-live="polite">
          <div class="map-title"><span id="map-logo"></span><h3 id="map-stage"></h3></div><p id="map-story"></p>
          <p id="map-rule" hidden></p><ul id="map-goals"></ul><p id="map-encore" hidden></p><p id="map-best"></p>
        </div>
        <label id="map-race" hidden><input type="checkbox"> Race the outline of my best run</label>
        <div class="map-go"><button id="map-play"></button><button id="map-card" hidden>Results card</button></div>
      </section></div>
    </dialog>`);
  const dialog = el('route-map');
  const { data } = save;
  const ink = el('map-ink');
  let selected;
  function refresh() {
    const count = totalStars(data);
    el('map-total').textContent = '★ ' + count + ' / ' + ROUTE.length * 3;
    el('route-total').textContent = count + ' / ' + ROUTE.length * 3 + ' ★';
  }
  function choose(stage) {
    selected = stage;
    const scene = ROUTE[stage - 1];
    const c = CHAPTERS[scene.chapter - 1];
    const best = entry(data, stage);
    const earned = best.mask || 0;
    const complete = chapterCleared(data, scene.chapter);
    const equipped = data.settings.trailInk === scene.chapter;
    dialog.style.setProperty('--ink', c.color);
    el('map-chapters').innerHTML = CHAPTERS.map((item, i) =>
      `<button data-chapter="${i + 1}" aria-label="Chapter ${i + 1}, ${item.name}" aria-pressed="${i + 1 === scene.chapter}"
        style="--color:${item.color}" title="${item.name}">${pad(i + 1)}${chapterCleared(data, i + 1) ? ' ✓' : ''}</button>`
    ).join('');
    el('map-art').innerHTML = chapterArt(scene.chapter);
    const resident = stageCreatureInfo(stage);
    const card = el('map-resident');
    card.hidden = !resident;
    if (resident) {
      card.querySelector('b').textContent = resident.name;
      card.querySelector('p').textContent = resident.tip;
      drawCreaturePortrait(card.querySelector('canvas').getContext('2d'), stage);
    }
    el('map-chapter').textContent = 'Chapter ' + pad(scene.chapter);
    el('map-name').textContent = c.name;
    let clears = 0;
    const steps = [];
    for (let s = c.start; s <= c.end; s++) {
      const mask = entry(data, s).mask || 0;
      if (mask & 1) clears++;
      const encore = entry(data, s).encore;
      steps.push(`<button data-stage="${s}" aria-label="Stage ${s}, ${ROUTE[s - 1].name}, ${stars(mask)} stars${encore ? ', encore complete' : ''}"
        aria-pressed="${s === stage}">${logoSVG(s)}<b>${pad(s)}${encore ? ' ◆' : ''}</b><small>${[1,2,4].map(bit => mask & bit ? '★' : '<i>☆</i>').join('')}</small></button>`);
    }
    el('map-steps').innerHTML = steps.join('');
    el('map-progress').textContent = clears + ' / ' + steps.length + ' stages cleared';
    ink.disabled = !complete;
    ink.textContent = complete ? (equipped ? '✓ ' + c.ink + ' ink  ·  Reset' : 'Equip ' + c.ink + ' ink') :
      'Clear chapter for ' + c.ink + ' ink';
    el('map-stage').textContent = scene.name;
    el('map-logo').innerHTML = logoSVG(stage);
    el('map-story').textContent = scene.story;
    const rule = StageRules.ruleOf(stage);
    el('map-rule').hidden = !rule;
    if (rule) el('map-rule').innerHTML = `<b>${rule.name}</b> ${rule.brief}`;
    const extra = el('map-encore');
    extra.hidden = !(earned & 1);
    extra.textContent = (best.encore ? '◆ Encore complete' : '◇ Encore') + ' · ' + ENCORES[stage][0];
    el('map-goals').innerHTML = ['Clear the stage', ...scene.goals.map(g => g.label)].map((name, i) =>
      `<li class="${earned & (1 << i) ? 'got' : ''}"><b>${earned & (1 << i) ? '★' : '☆'}</b> ${name}</li>`).join('');
    const rank = data.best.stageRanks?.[stage];
    el('map-best').textContent = best.ms ? 'Best  ·  ' + seconds(number(best.ms)) + '   /   ' +
      number(best.combo) + ' hit combo' + (rank ? '   /   Rank ' + rank : '') : 'Keep your stars across attempts.';
    el('map-card').hidden = !(earned & 1 && best.ms);
    el('map-race').hidden = !outline.best(stage);
    el('map-race').querySelector('input').checked = data.settings.raceOutline !== false;
    const resume = data.checkpoint?.stage === stage;
    el('map-play').textContent = (resume ? 'Continue' : earned ? 'Replay' : 'Play') + ' stage ' + pad(stage) + '   ▶';
    el('map-play').title = data.checkpoint?.stage > stage ? 'Keeps your later checkpoint' : '';
  }
  dialog.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) return;
    const { chapter, stage } = target.dataset;
    if (chapter || stage) {
      const c = CHAPTERS[Number(chapter) - 1];
      const next = c ? ROUTE.find(r => r.chapter === +chapter && !entry(data, r.stage).mask)?.stage || c.start : +stage;
      choose(next);
      el(chapter ? 'map-chapters' : 'map-steps').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
    } else if (target === ink) {
      const ch = ROUTE[selected - 1].chapter;
      if (!chapterCleared(data, ch)) return;
      save.setSetting('trailInk', data.settings.trailInk === ch ? 0 : ch);
      choose(selected);
    } else if (target.id === 'map-play') {
      dialog.close();
      start(selected, data.checkpoint?.stage === selected);
    } else if (target.id === 'map-card') showStageCard(save, selected);
    else if (target.id === 'map-close') dialog.close();
  });
  el('map-race').addEventListener('change', (event) => save.setSetting('raceOutline', event.target.checked));
  button.addEventListener('click', () => {
    refresh();
    const checkpoint = data.checkpoint?.stage;
    choose(Number.isInteger(checkpoint) && ROUTE[checkpoint - 1] ? checkpoint :
      ROUTE.find(r => !entry(data, r.stage).mask)?.stage || ROUTE.find(r => entry(data, r.stage).mask !== 7)?.stage || 1);
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  refresh();
  return { refresh };
}

function positionBriefing() {
  const row = globalThis.document?.querySelector?.('.hud-center');
  const bar = el('mission-strip');
  if (!row || !bar || !globalThis.ResizeObserver) return;
  // Long stage names wrap and the boss meter can appear after the briefing.
  // Respond to row size changes instead of measuring during the frame loop.
  const observer = new ResizeObserver(() => {
    // The briefing and the star-goal toast both sit below this row.
    bar.parentElement.style.setProperty('--below-wave', Math.ceil(row.getBoundingClientRect().bottom) + 'px');
  });
  observer.observe(row);
}

function labelTouchControls() {
  // Keep the existing icons, titles, hit areas and touch listeners.
  const labels = { attack: 'Hit', weapon: 'Slash', grab: 'Grab', hook: 'Hook',
    super: 'Super', roll: 'Roll', block: 'Block', jump: 'Jump' };
  for (const [id, label] of Object.entries(labels)) {
    const button = el('vbtn-' + id);
    button?.setAttribute?.('data-label', label);
    if (!button?.hasAttribute?.('aria-label')) button?.setAttribute?.('aria-label', label);
  }
  for (const dir of ['left', 'right', 'up', 'down']) {
    el('vbtn-' + dir)?.setAttribute?.('aria-label', 'Move ' + dir);
  }
}

/** What to press to walk, jump, hit and roll, on the device in hand: lists of labels. */
export function lessonControls(settings, is3D) {
  const device = settings?.input?.lastDevice;
  const stick = settings?.save?.getSetting?.('touchMove', 'stick') !== 'arrows';
  if (device === 'touch') return { device, walk: stick ? ['Stick'] : ['⬅', '➡'], jump: ['Jump'], hit: ['Hit'], roll: ['Roll'] };
  // Standard face button positions travel across controller brands.
  if (device === 'gamepad') return { device, walk: ['Left stick'], jump: ['Bottom button'], hit: ['Left button'], roll: ['Right button'] };
  // Binding a key takes it away from its original action. Only advertise
  // a built-in alternative if no other action has claimed it.
  const key = (action, ...defaults) => keyLabel(settings?.keyFor(action) ||
    defaults.find(code => !settings?.actionForKey(code)));
  const left = key('left', 'KeyA', 'ArrowLeft');
  const right = key('right', 'KeyD', 'ArrowRight');
  const walk = is3D ? [key('up', 'KeyW', 'ArrowUp'), left, key('down', 'KeyS', 'ArrowDown'), right] : [left, right];
  const bothShifts = !settings?.actionForKey('ShiftLeft') && !settings?.actionForKey('ShiftRight');
  return {
    device,
    walk: walk.filter(Boolean),
    jump: [key('jump', 'Space') || (!is3D && key('up', 'ArrowUp'))].filter(Boolean),
    hit: [key('attack', 'KeyQ', 'KeyJ', 'KeyZ') || 'Left click'],
    roll: [bothShifts ? key('roll') || 'Shift' : key('roll', 'ShiftLeft', 'ShiftRight', 'KeyL')].filter(Boolean)
  };
}

/** The same in one line, for a player who starts stage 1 over. */
function openingLesson(settings, is3D) {
  const { device, walk, jump, hit, roll } = lessonControls(settings, is3D);
  if (device === 'touch') return `${walk.length > 1 ? 'Arrows move' : 'The stick moves'} · Tap Hit, Jump or Roll`;
  if (device === 'gamepad') return 'Stick moves · Face buttons — bottom jumps, left hits, right rolls';
  const move = walk.join(is3D && walk.length === 4 && walk.every(k => k.length === 1) ? '' : '/');
  return [move && move + ' moves', jump[0] && jump[0] + ' jumps', hit[0] + ' strikes', roll[0] && roll[0] + ' rolls']
    .filter(Boolean).join(' · ');
}

/** The mark of a stage beside a line of the HUD. */
function mark(host, id, stage) {
  if (!host?.insertAdjacentHTML) return;
  if (!el(id)) host.insertAdjacentHTML('afterbegin', `<span id="${id}"></span>`);
  const slot = el(id);
  if (slot && slot.dataset?.stage !== String(stage)) {
    slot.innerHTML = logoSVG(stage);
    if (slot.dataset) slot.dataset.stage = stage;
  }
}

function strip(game, chapter, heading, title, line, hint, duration, stage) {
  const bar = el('mission-strip');
  if (!bar) return;
  mark(bar, 'mission-logo', stage);
  bar.style?.setProperty?.('--ink', chapter.color);
  for (const [id, text] of [['act', heading], ['text', title], ['clue', line], ['lesson', hint]]) {
    const node = el('mission-' + id);
    if (node) node.textContent = text;
  }
  bar.classList.add('active');
  game.missionStripTimer = duration;
  game.missionStripGrace = Math.min(2.4, duration);
}

/** The strip for a page of the day (daily_ui.js). */
export function showStrip(game, { stage, heading, title, line, hint }) {
  strip(game, CHAPTERS[ROUTE[stage - 1].chapter - 1], heading, title, line, hint, 4.5, stage);
}

export function showBriefing(game, stage, prefix, is3D = false) {
  const manager = game.stageManager;
  if (game.route) game.route.opening = null;
  if (game.route?.sideMode && !manager.isTrophyRoom) return;
  const scene = ROUTE[stage - 1];
  if (!scene) return;
  const chapter = CHAPTERS[scene.chapter - 1];
  const beat = manager.campaignBeat || {};
  if (manager.isTrophyRoom) {
    strip(game, chapter, 'Epilogue', 'The last frame', game.trophyVisitOnly ?
      'A gallery of old rivals.' : 'The door opens. In the last frame, everyone walks home.',
      'Visit a monument for a rematch or walk to Results.', 5, EPILOGUE_LOGO);
    return;
  }
  const heading = (prefix ? prefix + '  ·  ' : '') + pad(scene.chapter) + ' / ' + chapter.name;
  const opening = stage === 1 && prefix !== 'RETRY';
  const settings = game.playerSettings;
  // The first visit has a lesson of its own (first_lesson.js): the strip only tells the story.
  const lesson = stage === 1 && firstLesson.arm(settings?.save || game.route?.save, () => lessonControls(settings, is3D));
  if (opening && game.route && !lesson) {
    game.route.opening = { is3D, device: settings?.input?.lastDevice, bindings: settings?.save?.getSetting(KEY_BINDINGS_SETTING), moves: settings?.save?.getSetting('touchMove') };
  }
  strip(game, chapter, heading, beat.mission || scene.name, prefix === 'RETRY' ? scene.tip : game.route?.encoreLabel || scene.story,
    lesson ? '' : opening ? openingLesson(settings, is3D) : '☆ ' + scene.goals.map(g => g.label).join('   ·   ☆ '), lesson ? CARD_AFTER : 4.5, stage);
}

export class CampaignRoute {
  constructor(game, mega, save, music, start) {
    positionBriefing();
    labelTouchControls();
    this.game = game;
    this.mega = mega;
    this.save = save;
    this.music = music;
    this.map = mountMap(save, start);
    this.active = false;
    this.deathHint = globalThis.document?.querySelector?.('#gameover-modal .modal-box > p');
    this.defaultHint = this.deathHint?.textContent;
    el('mission-strip')?.insertAdjacentHTML?.('afterend', '<div id="route-toast" role="status"></div>');
    this.toast = el('route-toast');
    globalThis.document?.querySelector?.('#pause-modal .modal-title')?.insertAdjacentHTML?.(
      'afterend', '<div id="route-pause" hidden></div>');
    globalThis.document?.querySelector?.('#perk-picker-modal .modal-title')?.insertAdjacentHTML?.(
      'afterend', '<div id="route-perk" hidden></div>');
  }

  // Replaying an earlier map entry keeps the later Continue save, including
  // its upgrades. The in-memory retry checkpoint still belongs to this stage.
  newRun(options = {}) {
    const prior = this.save.data.checkpoint?.stage;
    this.protectThrough = options.fromMap && prior > options.stage ? prior : 0;
    this.sideMode = Boolean(options.creative || options.suppressModeReset || options.secretBoss);
  }

  // A creative toggle can grant upgrades that outlast the toggle. Keep this
  // attempt separate through retries, jumps and purchases until a fresh run.
  enterSideMode() {
    this.sideMode = true;
    this.stop();
    el('mission-strip')?.classList?.remove('active');
  }

  protects(stage) {
    if (this.sideMode || stage <= this.protectThrough) return true;
    this.protectThrough = 0;
    return false;
  }

  stop() {
    this.active = false;
    outline.reset();
    this.endEncore();
    this.chapterName = '';
    this.toastEffect?.cancel();
    this.music?.setStage?.(0);
    if (this.deathHint) this.deathHint.textContent = this.defaultHint;
    for (const id of ['route-pause', 'route-perk']) {
      const element = el(id);
      if (element) element.hidden = true;
    }
  }

  begin(creative) {
    this.stop();
    this.mega.perkPickerOpen = false;
    const manager = this.game.stageManager;
    mark(globalThis.document?.querySelector?.('.wave-badge'), 'hud-stage-logo', manager.isTrophyRoom ? EPILOGUE_LOGO : manager.currentStage);
    if (manager.isTrophyRoom) {
      this.music?.setStage?.(35);
      return;
    }
    this.scene = ROUTE[manager.currentStage - 1];
    if (creative || this.mega.mode !== 'campaign') this.sideMode = true;
    if (!this.scene || this.sideMode) return;
    this.active = true;
    this.cleared = false;
    this.finalStats = null;
    this.chapterName = CHAPTERS[this.scene.chapter - 1].name;
    this.notified = 0;
    this.startDodges = this.mega.perfectDodgeCount;
    const stage = this.scene.stage;
    const replay = !!(entry(this.save.data, stage).mask & 1);
    this.encore = this.mega.encore = new Encore(stage, this.mega, replay);
    if (this.game.player) this.game.player.encore = this.encore;
    this.music?.setStage?.(this.scene.stage);
    outline.begin(stage, replay && this.save.data.settings.raceOutline !== false);
    const ink = this.save.data.settings.trailInk;
    if (this.game.player) this.game.player.trailInk = chapterCleared(this.save.data, ink) ? CHAPTERS[ink - 1].color : null;
    if (this.deathHint) this.deathHint.textContent = this.scene.tip;
  }

  // In 2D the briefing can precede begin(), so use the incoming stage here.
  get encoreLabel() {
    const stage = this.game.stageManager.currentStage;
    const best = entry(this.save.data, stage);
    return (best.mask & 1) && !best.encore && ENCORES[stage] ? '◇ Encore · ' + ENCORES[stage][0] : '';
  }

  endEncore() {
    if (this.game.player) this.game.player.encore = null;
    this.mega.encore = this.encore = null;
  }

  announce(text) {
    if (!this.toast?.animate) return;
    this.toast.textContent = text;
    this.toastEffect?.cancel();
    this.toastEffect = this.toast.animate([{ opacity: 1 }, { opacity: 1, offset: 0.76 }, { opacity: 0 }], 1650);
  }

  // Acknowledge an action while it is fresh. Time and damage only count at
  // the door. No stars are banked until all the enemies are down.
  track(combo) {
    // A player can switch devices or remap in Pause while the lesson is up.
    // Refresh only the controls line, leaving the briefing timer alone.
    if (this.opening && this.game.missionStripTimer > 0) {
      const settings = this.game.playerSettings;
      const device = settings?.input?.lastDevice;
      const bindings = settings?.save?.getSetting(KEY_BINDINGS_SETTING);
      const moves = settings?.save?.getSetting('touchMove'); // stick or arrows
      if (this.opening.device !== device || this.opening.bindings !== bindings || this.opening.moves !== moves) {
        Object.assign(this.opening, { device, bindings, moves });
        const lesson = el('mission-lesson');
        if (lesson) lesson.textContent = openingLesson(settings, this.opening.is3D);
      }
    }
    if (!this.active || this.cleared) return;
    const run = this.encore;
    let announcement = '';
    if (run?.done && !run.answered) {
      run.answered = true;
      this.music?.answer?.();
      if (run.replay) announcement = '◆ Encore!  ·  Clear to keep it';
      else if (run.stage === 30 || run.stage === 27) announcement = '♫  Echo caught!';
      if (announcement) this.announce(announcement);
    }
    if (this.notified === 3 || !this.toast?.animate) return;
    for (let i = 0; i < 2; i++) {
      if (this.notified & (1 << i)) continue;
      const goal = this.scene.goals[i];
      if (goal.type === 'time' || goal.type === 'damage') { this.notified |= 1 << i; continue; } // known at the end
      if (!(this.stats(combo)[goal.type] >= goal.target)) continue;
      this.notified |= 1 << i;
      if (!announcement) this.announce('★  ' + goal.label + '  ✓');
    }
  }

  stats(combo) {
    return {
      combo, time: this.mega.stageElapsed, damage: this.game.player?.stageDamageTaken || 0,
      dodge: this.mega.perfectDodgeCount - this.startDodges, toy: this.mega.stageToyUsed ? 1 : 0,
      ...stageLog.stats, counter: bestCounter(stageLog.kinds)
    };
  }

  pause(combo) {
    const panel = el('route-pause');
    if (!panel || !this.active) return;
    const stats = this.finalStats || this.stats(combo);
    const details = this.scene.goals.map(goal => {
      const value = stats[goal.type];
      const limit = goal.type === 'time' || goal.type === 'damage';
      const earned = limit ? value <= goal.target && this.cleared : value >= goal.target;
      const mark = earned ? '★' : limit && value > goal.target ? '×' : '☆';
      return mark + ' ' + goal.label + (goal.type === 'toy' ? '' : ' (' +
        (goal.type === 'time' ? Math.ceil(value) + 's' : value) + ')');
    });
    const extra = this.encore?.replay ? (this.encore.done ? '◆ ' : '◇ ') + this.encore.label : '';
    panel.textContent = [StageRules.ruleOf(this.scene.stage)?.brief, this.scene.tip, details.join('     '), extra].filter(Boolean).join('\n');
    panel.hidden = false;
  }

  finish(stage, rank, combo) {
    const { game, scene } = this;
    const manager = game.stageManager;
    if (!this.active || this.cleared || this.mega.mode !== 'campaign' || stage !== scene.stage ||
        !manager.isObjectiveComplete || manager.isTrophyRoom || game.player?.isDead) return;
    this.cleared = true;
    this.toastEffect?.cancel();
    this.finalStats = this.stats(combo);
    const completed = this.encore?.done && this.encore.replay;
    if (completed) this.finalStats.encore = true;
    this.endEncore();
    const result = recordClear(this.save, scene, this.finalStats, rank);
    outline.finish(stage, result.ms);
    this.map.refresh?.();
    const chapter = CHAPTERS[scene.chapter - 1];
    const next = ROUTE[stage];
    const title = result.unlocked ? chapter.ink + ' ink unlocked!' :
      (result.faster ? 'New best!' : game.stageManager.campaignBeat?.clearText || 'Stage clear!');
    const summary = icons(result.mask) + '   Rank ' + rank + '   ·   ' + seconds(result.ms) +
      (result.added ? '   ·   +' + stars(result.added) + ' ★' : '');
    const line = completed ? '◆ Encore complete  ·  ' + ENCORES[stage][0] :
      next ? 'Next  /  ' + next.name : 'Your drawing is safe. One side of the door is missing: draw it.';
    strip(game, chapter, 'Stage ' + pad(stage) + ' clear', title, summary, line, 4.5, stage + 1);
    const perk = el('route-perk');
    if (perk) {
      perk.textContent = title + '    ' + summary;
      perk.hidden = false;
    }
  }
}
