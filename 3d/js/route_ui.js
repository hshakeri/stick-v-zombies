import { CHAPTERS, ROUTE, entry, totalStars, chapterCleared, recordClear, stars } from './route.js?v=1.0';
import { chapterArt } from './route_art.js?v=1.0';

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
      </section><section class="map-main">
        <nav id="map-steps" aria-label="Stages in chapter"></nav>
        <div id="map-detail" aria-live="polite">
          <h3 id="map-stage"></h3><p id="map-story"></p>
          <ul id="map-goals"></ul><p id="map-best"></p>
        </div>
        <button id="map-play"></button>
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
    el('map-chapter').textContent = 'Chapter ' + pad(scene.chapter);
    el('map-name').textContent = c.name;
    let clears = 0;
    const steps = [];
    for (let s = c.start; s <= c.end; s++) {
      const mask = entry(data, s).mask || 0;
      if (mask & 1) clears++;
      steps.push(`<button data-stage="${s}" aria-label="Stage ${s}, ${ROUTE[s - 1].name}, ${stars(mask)} stars"
        aria-pressed="${s === stage}">${pad(s)}<small>${[1,2,4].map(bit => mask & bit ? '★' : '<i>☆</i>').join('')}</small></button>`);
    }
    el('map-steps').innerHTML = steps.join('');
    el('map-progress').textContent = clears + ' / ' + steps.length + ' stages cleared';
    ink.disabled = !complete;
    ink.textContent = complete ? (equipped ? '✓ ' + c.ink + ' ink  ·  Reset' : 'Equip ' + c.ink + ' ink') :
      'Clear chapter for ' + c.ink + ' ink';
    el('map-stage').textContent = scene.name;
    el('map-story').textContent = scene.story;
    el('map-goals').innerHTML = ['Clear the stage', ...scene.goals.map(g => g.label)].map((name, i) =>
      `<li class="${earned & (1 << i) ? 'got' : ''}"><b>${earned & (1 << i) ? '★' : '☆'}</b> ${name}</li>`).join('');
    el('map-best').textContent = best.ms ? 'Best  ·  ' + seconds(number(best.ms)) + '   /   ' +
      number(best.combo) + ' hit combo   /   Rank ' + data.best.stageRanks[stage] : 'Keep your stars across attempts.';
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
    } else if (target.id === 'map-close') dialog.close();
  });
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

function strip(game, chapter, heading, title, line, hint, duration) {
  const bar = el('mission-strip');
  if (!bar) return;
  bar.style?.setProperty?.('--ink', chapter.color);
  for (const [id, text] of [['act', heading], ['text', title], ['clue', line], ['lesson', hint]]) {
    const node = el('mission-' + id);
    if (node) node.textContent = text;
  }
  bar.classList.add('active');
  game.missionStripTimer = duration;
  game.missionStripGrace = Math.min(2.4, duration);
}

export function showBriefing(game, stage, prefix, is3D = false) {
  const manager = game.stageManager;
  if (game.route?.sideMode && !manager.isTrophyRoom) return;
  const scene = ROUTE[stage - 1];
  if (!scene) return;
  const chapter = CHAPTERS[scene.chapter - 1];
  const beat = manager.campaignBeat || {};
  if (manager.isTrophyRoom) {
    strip(game, chapter, 'Epilogue', 'The last frame', game.trophyVisitOnly ?
      'A gallery of old rivals.' : 'The door opens. In the last frame, everyone walks home.',
      'Visit a monument for a rematch or walk to Results.', 5);
    return;
  }
  const heading = (prefix ? prefix + '  ·  ' : '') + pad(scene.chapter) + ' / ' + chapter.name;
  const controls = is3D ? 'WASD moves · Space jumps · Q strikes · Shift rolls' : 'Move · Jump · Q strikes · Shift rolls';
  strip(game, chapter, heading, beat.mission || scene.name, prefix === 'RETRY' ? scene.tip : scene.story,
    stage === 1 && prefix !== 'RETRY' ? controls : '☆ ' + scene.goals.map(g => g.label).join('   ·   ☆ '), 4.5);
}

export class CampaignRoute {
  constructor(game, mega, save, music, start) {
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
    this.music?.setStage?.(this.scene.stage);
    const ink = this.save.data.settings.trailInk;
    if (this.game.player) this.game.player.trailInk = chapterCleared(this.save.data, ink) ? CHAPTERS[ink - 1].color : null;
    if (this.deathHint) this.deathHint.textContent = this.scene.tip;
  }

  // Acknowledge an action while it is fresh. Time and damage only count at
  // the door. No stars are banked until all the enemies are down.
  track(combo) {
    if (!this.active || this.cleared || this.notified === 3 || !this.toast?.animate) return;
    for (let i = 0; i < 2; i++) {
      if (this.notified & (1 << i)) continue;
      const goal = this.scene.goals[i];
      let value;
      switch (goal.type) {
        case 'combo': value = combo; break;
        case 'toy': value = this.mega.stageToyUsed ? 1 : 0; break;
        case 'dodge': value = this.mega.perfectDodgeCount - this.startDodges; break;
        default: this.notified |= 1 << i; continue;
      }
      if (value < goal.target) continue;
      this.notified |= 1 << i;
      this.toast.textContent = '★  ' + goal.label + '  ✓';
      this.toastEffect?.cancel();
      this.toastEffect = this.toast.animate([{ opacity: 1 }, { opacity: 1, offset: 0.76 }, { opacity: 0 }], 1650);
    }
  }

  stats(combo) {
    return {
      combo, time: this.mega.stageElapsed, damage: this.game.player?.stageDamageTaken || 0,
      dodge: this.mega.perfectDodgeCount - this.startDodges, toy: this.mega.stageToyUsed ? 1 : 0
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
    panel.textContent = this.scene.tip + '\n' + details.join('     ');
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
    const result = recordClear(this.save, scene, this.finalStats, rank);
    this.map.refresh?.();
    const chapter = CHAPTERS[scene.chapter - 1];
    const next = ROUTE[stage];
    const title = result.unlocked ? chapter.ink + ' ink unlocked!' :
      (result.faster ? 'New best!' : game.stageManager.campaignBeat?.clearText || 'Stage clear!');
    const summary = icons(result.mask) + '   Rank ' + rank + '   ·   ' + seconds(result.ms) +
      (result.added ? '   ·   +' + stars(result.added) + ' ★' : '');
    const line = next ? 'Next  /  ' + next.name : 'Your drawing is safe. Take the door home.';
    strip(game, chapter, 'Stage ' + pad(stage) + ' clear', title, summary, line, 4.5);
    const perk = el('route-perk');
    if (perk) {
      perk.textContent = title + '    ' + summary;
      perk.hidden = false;
    }
  }
}
