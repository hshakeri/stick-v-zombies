// ============================================================================
// What gets said during a fight, the same in both editions: Orange's opening
// line, combo and slam calls, running low on health, the stage-clear line and
// the odd word from the horde. The lines are in story.js.
// ============================================================================
import { audio } from '../../js/engine/audio.js?v=11.1';
import { speech3d } from './speech3d.js?v=12.2';
import { FRIEND_JOINS, QUIPS, STORY_BEATS } from './story.js?v=1.5';

const LOW_HP = 0.25;
const RECOVERED_HP = 0.28;
const LOW_HP_GAP = 15;
const HORDE_GAP = 14;
const OPENING_WAIT = 9;
const LAST_STAGE = 34;
const FAREWELL_TIME = 12;
const JOIN_STAGES = new Set(Object.values(FRIEND_JOINS));
const turns = new Map();

/** The next line of a list, so that none repeats before the others have had their turn. */
export function nextLine(name, lines = QUIPS[name]) {
  const turn = turns.get(name) || 0;
  turns.set(name, turn + 1);
  return lines[turn % lines.length];
}

export class FightTalk {
  constructor() {
    this.reset();
  }

  /** At the start of a stage, and on a retry. */
  reset() {
    this.opened = false;
    this.waited = 0;
    this.comboTier = 0;
    this.slammed = false;
    this.wasLow = false;
    this.lowGap = 0;
    this.hordeTimer = 0;
    this.cleared = false;
    this.farewell = 0;
    this.voicesFor = null;
  }

  /** @param {object} scene { player, enemies, stages, combo, allies } */
  update(dt, { player, enemies = [], stages, combo = 0, allies }) {
    if (!player) return;
    // The recordings for this stage and the next. Asked for again until the sound is on.
    if (stages && this.voicesFor !== stages.currentStage && audio.voices?.enter(stages.currentStage)) this.voicesFor = stages.currentStage;
    const say = (event, detail) => speech3d.onCombatEvent(event, { anchor: player, ...detail });
    if (!this.opened) {
      this.opened = true;
      this.waited += dt;
      // Where a boss or a new friend opens the stage, theirs are the first words.
      const stage = stages?.currentStage || 1;
      if (!stages?.isTrophyRoom && !STORY_BEATS[stage]?.bossLabel && !JOIN_STAGES.has(stage)) {
        // Orange's first words wait until the mission card has been read.
        this.opened = Boolean(say('stage_start', { stage })) || stage > 1 || this.waited > OPENING_WAIT;
      }
    }

    const tier = combo >= 30 ? 30 : (combo >= 20 ? 20 : (combo >= 10 ? 10 : 0));
    // Thirty hits is a moment of its own; smaller streaks keep quiet while a scene plays.
    if (tier > this.comboTier && (tier === 30 || !speech3d.inScene())) say('combo', { hits: tier, text: nextLine(`combo${tier}`) });
    this.comboTier = tier && Math.max(tier, this.comboTier);

    const slam = player.activeMove?.action === 'grab' && player.activeMove.hitApplied;
    if (slam && !this.slammed) say('grab', { text: nextLine('slam') });
    this.slammed = Boolean(slam);

    this.lowGap = Math.max(0, this.lowGap - dt);
    const health = player.maxHp > 0 ? player.hp / player.maxHp : 1;
    if (health >= RECOVERED_HP) this.wasLow = false;
    else if (health < LOW_HP && player.hp > 0 && !player.isDead && !player.isGodMode && !this.wasLow && !this.lowGap) {
      this.wasLow = true;
      this.lowGap = LOW_HP_GAP;
      // Blue is only asked for once Blue is part of the squad and can answer.
      const blueReady = allies?.unlocked?.blue && !(allies.cooldowns?.blue > 0);
      say('low_hp', { text: nextLine(blueReady ? 'lowHealthBlue' : 'lowHealth') });
    }

    if (stages?.isObjectiveComplete && !stages.isTrophyRoom && !this.cleared) {
      this.cleared = true;
      say('stage_clear', { stage: stages.currentStage });
    }

    // The last door waits for the last conversation.
    if (this.cleared && stages.currentStage === LAST_STAGE && this.farewell < FAREWELL_TIME && speech3d.inScene()) {
      this.farewell += dt;
      stages.exitFocusTimer = Math.max(stages.exitFocusTimer, 0.2);
    }

    this.hordeTimer += dt;
    if (this.hordeTimer < HORDE_GAP) return;
    this.hordeTimer = 0;
    let first = null;
    for (const enemy of enemies) {
      if (enemy.isDead || enemy.isBoss || enemy.isMercenary) continue;
      if (first) { speech3d.triggerRandomZombieRetort({ anchor: first }); return; }
      first = enemy;
    }
  }
}
