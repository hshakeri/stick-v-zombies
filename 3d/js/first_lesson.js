// ============================================================================
// The first lesson, the same in both editions: walk, jump, hit, roll.
//
// It belongs to the first visit to stage 1. Nobody comes in until the player has
// moved, then they come one at a time, and nobody is knocked out while they learn.
// The four can be done in any order; whoever knows them already is through before
// the card has said a word. The stage's own rule waits until the lesson is over.
//
// frame_pipeline.js steps it with the world. The card names what is on the device
// in hand, and the button it means lights up. css/lesson.css has the looks.
// ============================================================================
import { audio } from '../../js/engine/audio.js?v=12.4';
import { combat } from '../../js/systems/combat.js?v=12.4';
import { waves } from '../../js/systems/waves.js?v=12.4';
import { speech3d } from './speech3d.js?v=13.5';

export const LESSON_SETTING = 'firstLesson';
export const STEPS = Object.freeze(['walk', 'jump', 'hit', 'roll']);
export const CARD_AFTER = 2.6;    // s: the story has its say first
const WALK_FAR = 140;             // px on the floor count as walking
const PATIENCE = 5;               // s after walking until somebody comes in, jump or no jump
const LIFE_FLOOR = 0.4;           // of the health bar: it goes no lower during the lesson
const DONE_CARD = 1.8;            // s the last card stays

const TEXT = Object.freeze({
  walk: ['WALK', 'Nobody is here yet. Try your legs.'],
  jump: ['JUMP', 'Onto a platform, or over trouble.'],
  hit: ['HIT', 'Somebody is coming. Get close and strike.'],
  roll: ['ROLL', 'Nothing can touch you while you roll.'],
  done: ['THAT’S ALL!', 'The rest, you draw.']
});
/** What lights up while a step is on the card: touch buttons and the skills of the HUD. */
const LIT = Object.freeze({ walk: ['touch-stick', 'vbtn-left', 'vbtn-right'], jump: ['vbtn-jump'], hit: ['vbtn-attack', 'skill-punch'], roll: ['vbtn-roll', 'skill-roll'], done: [] });

export class FirstLesson {
  constructor() {
    this.on = false;
    this.shown = '';
  }

  /** Has this player never been through stage 1? */
  static due(save) {
    const data = save?.data;
    if (!data || save.getSetting?.(LESSON_SETTING, false)) return false;
    return !(data.best?.route?.[1]?.mask & 1) && !(data.highestStageCleared > 0) && !(data.checkpoint?.stage > 1);
  }

  /** Called with the briefing of stage 1. `names()` gives what to press, for the device in hand. */
  arm(save, names) {
    this.stop();
    if (!FirstLesson.due(save)) return false;
    this.save = save;
    this.names = names;
    this.on = true;
    this.time = 0;
    this.walked = 0;
    this.walkedAt = 0;
    this.x = this.z = null;
    this.total = 0;
    this.done = { walk: false, jump: false, hit: false, roll: false };
    this.left = 0; // s the last card has left
    return true;
  }

  stop() {
    this.on = false;
    this.left = 0;
    this.paint();
  }

  /** The lesson or its last card is up: the rule of the stage has not begun. */
  get busy() { return this.on || this.left > 0; }

  /** The step on the card. */
  get now() { return STEPS.find((s) => !this.done[s]) || 'done'; }

  step(dt, { player, zombies, stageManager, mega, creative }) {
    if (!this.on) {
      if (this.left > 0) {
        this.left -= dt;
        this.paint();
      }
      return;
    }
    if (stageManager?.currentStage !== 1 || creative || (mega && mega.mode !== 'campaign') || mega?.p2?.active) {
      this.stop();
      return;
    }
    if (!this.time) {
      this.total = waves.spawnQueue.length + zombies.length;
      this.kills = combat.totalKills;
    }
    this.player = player;
    this.time += dt;
    this.watch(player, zombies);
    // Nobody is knocked out here
    if (!player.isDead) player.hp = Math.max(player.hp, player.maxHp * LIFE_FLOOR);
    const beaten = combat.totalKills - this.kills;
    if (this.now === 'done' || beaten >= 2) {
      this.finish();
      return;
    }
    // They come one at a time, and the first only once the player is under way
    const underway = this.done.walk && (this.done.jump || this.time - this.walkedAt > PATIENCE);
    const allowed = this.done.hit && !zombies.length ? 2 : (underway || this.done.hit ? 1 : 0);
    if (this.total - waves.spawnQueue.length >= allowed) waves.spawnTimer = Math.max(waves.spawnTimer, 0.3);
    else waves.spawnTimer = Math.min(waves.spawnTimer, 0.3);
    this.paint();
  }

  watch(player, zombies) {
    const z = player.z || 0;
    if (this.x !== null) {
      const far = Math.hypot(player.x - this.x, z - this.z);
      if (far < 60 && player.isGrounded && !player.isRolling) this.walked += far; // not a jump of the stage itself
    }
    this.x = player.x;
    this.z = z;
    if (this.walked > WALK_FAR && this.tick('walk')) this.walkedAt = this.time;
    if (!player.isGrounded && player.vy < -60) this.tick('jump');
    if (player.isRolling) this.tick('roll');
    if (combat.totalKills > this.kills || zombies.some((e) => e.hp < e.maxHp)) this.tick('hit');
  }

  tick(step) {
    if (this.done[step]) return false;
    this.done[step] = true;
    if (this.time > CARD_AFTER) audio.sound?.('RuleWin');
    return true;
  }

  /** The room opens, with a full bar of health. Skipping counts as knowing it. */
  finish(player = this.player) {
    const slow = this.time > CARD_AFTER;
    this.on = false;
    if (player && !player.isDead) player.hp = player.maxHp;
    this.save?.setSetting?.(LESSON_SETTING, true);
    waves.spawnTimer = Math.min(waves.spawnTimer, 0.6);
    this.left = slow ? DONE_CARD : 0;
    if (slow) speech3d.triggerNamedBanter('lesson_done');
    this.paint();
  }

  // -------------------------------------------------------------------------
  // The card, in the row under the stage name
  // -------------------------------------------------------------------------

  paint(doc = globalThis.document) {
    const step = this.on ? (this.time > CARD_AFTER ? this.now : '') : (this.left > 0 ? 'done' : '');
    const keys = step && step !== 'done' ? this.names?.()[step] || [] : [];
    const state = step ? `${step}|${keys.join('|')}|${STEPS.map((s) => +this.done[s]).join('')}` : '';
    if (state === this.shown) return;
    const row = doc?.querySelector?.('.hud-center');
    if (!row?.insertAdjacentHTML) return;
    this.shown = state;
    let card = doc.getElementById('first-lesson');
    if (!card) {
      if (!step) return;
      row.insertAdjacentHTML('beforeend', '<div id="first-lesson" role="status"><ol></ol><b></b><span class="keys"></span><small></small><button type="button">Skip</button></div>');
      card = doc.getElementById('first-lesson');
      if (!card?.querySelector) return;
      card.querySelector('button').addEventListener('click', (e) => {
        e.currentTarget.blur();
        if (this.on) this.finish();
      });
    }
    card.hidden = !step;
    for (const el of doc.querySelectorAll('.lesson-lit')) el.classList.remove('lesson-lit');
    if (!step) return;
    card.classList.toggle('done', step === 'done');
    card.querySelector('ol').innerHTML = STEPS.map((s) => `<li class="${this.done[s] || step === 'done' ? 'yes' : s === step ? 'now' : ''}"></li>`).join('');
    const [title, line] = TEXT[step];
    card.querySelector('b').textContent = title;
    card.querySelector('small').textContent = line;
    const box = card.querySelector('.keys');
    box.textContent = '';
    for (const key of keys) {
      const cap = doc.createElement('kbd');
      cap.textContent = key;
      box.appendChild(cap);
    }
    for (const id of LIT[step]) doc.getElementById(id)?.classList?.add('lesson-lit');
  }
}

export const firstLesson = new FirstLesson();
