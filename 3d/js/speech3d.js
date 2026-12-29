// ============================================================================
// Who says what, when and where: the speech bubbles of both editions.
//
//   - the script (story.js) becomes timed conversations, typed at each
//     speaker's own pace and shown long enough to read;
//   - a line comes from its speaker: from the character on the field, or as a
//     call-in at the edge of the screen from a friend who is elsewhere;
//   - during a fight only big moments and spaced-out warnings speak;
//   - bubbles stay on screen, off the player and clear of each other.
//
// How a bubble looks is in bubble_art.js, how it sounds in voice_fx.js.
// ============================================================================

import {
  speech as speech2d,
  SpeechBubbleManager,
  MAX_SPEECH_BUBBLES,
  BOSS_SPEECH_EVENTS,
  SPEECH_CORPUS
} from '../../js/engine/speech.js?v=11.0';
import { audio } from '../../js/engine/audio.js?v=11.0';
import { BOSS_SPEAKER_BADGES, BOSS_ENTITY_IDS, bossSpeakerColor, bossSpeechPriority, bossVoice } from './boss_registry.js?v=1.2';
import { QUIPS, SCENES, STORY_BEATS } from './story.js?v=1.4';
import { isFriend, onHeroSide, speakerKey } from './story_cast.js?v=1.4';
import { VOICES, clipFor, mouthAt, planSpeech, typedAt, voiceIdFor } from './voice_fx.js?v=1.4';
import {
  CALL_IN_PAD, FILL_STEPS, TAG_OVERHANG, bubbleSize, bubbleTheme, drawCallIn, drawFrame, drawMoodIcon,
  drawTag, drawWords, layoutLines, portraitFor, tagLabel, tagWidth
} from './bubble_art.js?v=1.1';

const to3DX = (x) => x / 34;
const to3DY = (y) => -y / 34;
const to3DZ = (z) => z / 34;

const briefingActive = () => globalThis.document?.getElementById?.('mission-strip')?.classList?.contains?.('active');

export const MAX_ACTIVE_BUBBLES_3D = 3;
export const MAX_SPEECH_CHARS_3D = 24;
export const MAX_SPEECH_LINES_3D = 2;
export const CAMERA_REF_DISTANCE = 35.0;
// Bubbles drift slowly upward while they are shown; their lifetime is unchanged.
export const BUBBLE_RISE_SPEED = 12; // screen px per second
export const COMIC_BUBBLE_FILL = 'rgba(255, 255, 255, 0.82)';

// Vapour fade-in / fade-out tuning
export const FADE_IN_SECONDS = 0.15;
export const VAPOR_SECONDS = 0.7;
export const VAPOR_DURATION_SHARE = 0.35; // the vapour never takes more than this share of a bubble's life
export const VAPOR_EXTRA_RISE_PX = 24; // extra px lifted over the vapour window (within 18-28 px)
export const VAPOR_SCALE_GROW = 0.06; // 1.0 -> 1.06 scale-up as the bubble thins

// Combat transparency tuning
export const OVERLAP_PLAYER_ALPHA = 0.35;
export const OVERLAP_BOSS_ALPHA = 0.5;
export const OVERLAP_TEXT_LEGIBILITY_BOOST = 0.2; // keeps text more legible than frame when overlapping
export const COMBAT_FRAME_FILL_ALPHA = 0.62;
export const COMBAT_FRAME_STROKE_ALPHA = 0.82;
export const COMBAT_TEXT_MIN_ALPHA = 0.9;
export const COMBAT_INTENSITY_BOSS_DEFAULT = 0.5;
export const COMIC_BUBBLE_COMBAT_FILL = 'rgba(255, 255, 255, 0.62)';
export const ALPHA_EASE_RATE = 10; // exponential ease rate (1/s)
export const PLAYER_BODY_HEIGHT = 100; // world units above player y
export const PLAYER_BODY_HALF_WIDTH = 28; // world units half-width
export const BOSS_BODY_HEIGHT = 130; // fallback world height for boss anchors without height
export const BOSS_BODY_HALF_WIDTH = 44; // fallback world half-width for boss anchors without radius

// Placement & overlap-resolution tuning
export const VIEWPORT_MARGIN_PX = 8;
export const BUBBLE_OVERLAP_GAP_PX = 6;
export const READABLE_MIN_SCALE = 0.82;
export const SCENE_MIN_SCALE = 0.96;
export const SPOT_HOLD_PX = 60; // how much better a new spot beside the HUD must be before a bubble moves to it
export const BESIDE_SPEAKER_PX = 26;
const NO_HUD = Object.freeze([]);
export const LAYOUT_EASE_RATE = 16; // exponential ease rate (1/s) for smoothed layoutX/layoutY

// Spam control & busy-fight cap tuning
export const DEFAULT_SPEAKER_COOLDOWN_MS = 300;
export const SPEAKER_COOLDOWN_PRUNE_SIZE = 192; // speakers with one-off keys (e.g. timestamped) must not grow the map forever
export const BUSY_FIGHT_INTENSITY = 0.75;
export const BUSY_FIGHT_MAX_BUBBLES = 2;
export const BUSY_FIGHT_REJECT_PRIORITY = 1;
export const BUSY_FIGHT_MOBS = 6; // a boss plus this many ordinary enemies counts as a busy fight

// Mid-fight talk. Boss warnings and big moments speak; chatter waits for a quiet spell.
export const FIGHT_MAX_BUBBLES = 2;
export const FIGHT_WARNING_GAP_MS = 3000; // between any fight line and the next boss warning
export const FIGHT_REPEAT_MS = 12000; // before a boss repeats the same warning
export const FIGHT_CHATTER_GAP_MS = 9000; // between fight lines before a quip may join in

// Reading time: a line stays until it is typed, plus this.
export const READ_BASE_SECONDS = 0.85;
export const READ_SECONDS_PER_CHAR = 0.03;
const REPLY_GAP_SECONDS = 0.45; // between the end of one line and the start of its answer

function rectsOverlap(l1, r1, t1, b1, l2, r2, t2, b2) {
  return l1 < r2 && r1 > l2 && t1 < b2 && b1 > t2;
}

function slotsOverlap(cx, cy, s, p, gap) {
  const g = gap - 0.01;
  return (
    cx - s.halfW < p.solvedX + p.halfW + g &&
    cx + s.halfW + g > p.solvedX - p.halfW &&
    cy - s.topExt < p.solvedY + p.botExt + g &&
    cy + s.botExt + g > p.solvedY - p.topExt
  );
}

function createLayoutSlot() {
  return {
    bubble: null,
    anchor: null,
    rawX: 0,
    rawY: 0,
    riseY: 0,
    vaporRiseY: 0,
    desiredX: 0,
    desiredY: 0,
    solvedX: 0,
    solvedY: 0,
    halfW: 50,
    topExt: 30,
    botExt: 21,
    tailDownPad: 16,
    tailUpExtra: 0,
    minX: 58,
    maxX: 1222,
    minY: 38,
    maxY: 675,
    scale: 1,
    priority: 1,
    id: 0
  };
}

function createBodyBox() {
  return { left: 0, right: 0, top: 0, bottom: 0, cx: 0, entity: null, valid: false };
}

function createBubbleRecord() {
  return {
    id: 0,
    speaker: null,
    speakerId: '',
    speakerType: '',
    key: '',
    text: '',
    lines: null,
    plan: null,
    theme: null,
    portrait: '',
    callIn: false,
    spotX: null,
    dockSide: -1,
    totalDisplayChars: 0,
    style: 'comic',
    badge: null,
    badgeLabel: '',
    badgeWidth: 0,
    mood: null,
    width: 100,
    height: 42,
    priority: 1,
    duration: 2.5,
    life: 2.5,
    maxLife: 2.5,
    elapsed: 0,
    sound: false,
    springProgress: 0,
    springScale: 0,
    springVelocity: 0,
    trauma: 0,
    typewriterChars: 0,
    revealedChars: 0,
    visible: true,
    screenX: 0,
    screenY: 0,
    layoutX: 0,
    layoutY: 0,
    layoutInitialized: false,
    _lastRiseY: 0,
    _lastFadeElapsed: -1,
    _pendingDrawDt: 0,
    alpha: 1,
    alphaTarget: 1,
    fadeAlpha: 0,
    frameAlpha: 0,
    frameFillAlpha: 0,
    textAlpha: 0,
    vaporProgress: 0,
    vaporScale: 1,
    vaporRiseY: 0,
    tailOffsetX: 0,
    tailTipShiftX: 0,
    tailAbove: false,
    depthScale: 1,
    hoverTimer: 0,
    seed: 0,
    anchor: null,
    anchorOffsetX: 0,
    anchorOffsetY: -44,
    anchorOffsetZ: 0,
    x: 0,
    y: 0,
    z: 0
  };
}

export function wrapSpeechText3D(text, maxChars = MAX_SPEECH_CHARS_3D, maxLines = MAX_SPEECH_LINES_3D) {
  if (!text || typeof text !== 'string') return [];
  const clean = text.trim();
  if (!clean) return [];

  const paragraphs = clean.split(/\r?\n/);
  const lines = [];
  let truncated = false;

  for (let p = 0; p < paragraphs.length; p++) {
    const para = paragraphs[p];
    const rawWords = para.split(/\s+/).filter(Boolean);
    const words = [];
    for (const w of rawWords) {
      if (w.length <= maxChars) {
        words.push(w);
      } else {
        for (let i = 0; i < w.length; i += maxChars) {
          words.push(w.slice(i, i + maxChars));
        }
      }
    }

    let line = '';
    for (let wIdx = 0; wIdx < words.length; wIdx++) {
      const word = words[wIdx];
      const candidate = line ? (line + ' ' + word) : word;
      if (line && candidate.length > maxChars) {
        lines.push(line);
        line = word;
        if (lines.length >= maxLines) {
          truncated = true;
          break;
        }
      } else {
        line = candidate;
      }
    }
    if (line) {
      if (lines.length < maxLines) {
        lines.push(line);
      } else {
        truncated = true;
      }
    }
    if (lines.length >= maxLines) {
      if (p < paragraphs.length - 1) truncated = true;
      break;
    }
  }

  if (lines.length > maxLines) {
    truncated = true;
    lines.length = maxLines;
  }

  if (truncated && lines.length > 0) {
    const lastIdx = lines.length - 1;
    let last = lines[lastIdx];
    if (last.length >= maxChars) {
      last = last.slice(0, maxChars - 1).trimEnd();
    }
    lines[lastIdx] = last + '…';
  }

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].length > maxChars) {
      lines[i] = lines[i].slice(0, maxChars - 1) + '…';
    }
  }

  return lines;
}

export const BUBBLE_STYLES = Object.freeze(['comic', 'shout', 'cyber', 'pixel']);
export const MOOD_INDICATORS = Object.freeze(['!', '⚡', '💧', '💀', '★', '?', '🎵']);

export const SPEAKER_BADGES = Object.freeze({
  orange: '🟠 ORANGE',
  player: '🟠 ORANGE',
  playerAttack: '🟠 ORANGE',
  playerHurt: '🟠 ORANGE',
  playerAwakened: '🟠 ORANGE',
  red: '🔴 RED',
  'ally-red': '🔴 RED',
  blue: '🔵 BLUE',
  'ally-blue': '🔵 BLUE',
  yellow: '🟡 YELLOW',
  'ally-yellow': '🟡 YELLOW',
  green: '🟢 GREEN',
  'ally-green': '🟢 GREEN',
  cursor: '🖱️ CURSOR',
  'ally-cursor': '🖱️ CURSOR',
  chosen: '⭐ CHOSEN',
  'ally-chosen': '⭐ CHOSEN',
  purple: '🟣 PURPLE',
  'ally-purple': '🟣 PURPLE',
  king: '👑 KING',
  'ally-king': '👑 KING',
  ...BOSS_SPEAKER_BADGES,
  virabot: '👾 VIRABOT',
  zombie: '🧟 ZOMBIE',
  zombieGroan: '🧟 ZOMBIE'
});

// Bubble trim and name tag colour. Bosses use the colour of their registry row.
const SPEAKER_COLORS = Object.freeze({
  orange: '#ff8a00',
  red: '#ff3344', blue: '#2299ff', yellow: '#ffcc00', green: '#33dd66', cursor: '#7c8aa5', chosen: '#5b6172',
  purple: '#a855f7', king: '#e0a100', virabot: '#ff2368', zombie: '#6cc24a'
});

const speakerColorCache = new Map();
/** Speaker colour as { trim, ink }: the ink is what reads on a name tag of that colour. */
export function getSpeakerColors(speakerId, speakerType = '') {
  const cacheKey = `${speakerId}|${speakerType}`;
  let colors = speakerColorCache.get(cacheKey);
  if (colors) return colors;
  const lookup = (id) => {
    if (!id) return null;
    const key = speakerKey(id);
    return bossSpeakerColor(id) || bossSpeakerColor(key) || bossSpeakerColor(`${key}_boss`) || SPEAKER_COLORS[key] || null;
  };
  const trim = lookup(speakerId) || lookup(speakerType) || SPEAKER_COLORS.orange;
  colors = Object.freeze({ trim, ink: bubbleTheme(trim, true).onTrim });
  if (speakerColorCache.size > 200) speakerColorCache.clear();
  speakerColorCache.set(cacheKey, colors);
  return colors;
}

/** How long a line stays up so that it can be read after it has been typed. */
export const readingTime = (plan, chars) => plan.end + READ_BASE_SECONDS + chars * READ_SECONDS_PER_CHAR;

function planLine(text, style, speaker, mood) {
  const lines = layoutLines(text, style, (t, max) => wrapSpeechText3D(t, MAX_SPEECH_CHARS_3D, max), MAX_SPEECH_LINES_3D);
  const voice = voiceIdFor(speaker, mood);
  return { lines, plan: planSpeech(lines, VOICES[voice], clipFor(voice, text)) };
}

// Which bubble a speaker talks in, the same in both editions.
function styleOf(speaker, mood) {
  const key = speakerKey(speaker);
  if (key === 'cursor' || key === 'virabot' || key === 'h4c3r') return 'cyber';
  if (onHeroSide(key) || key === 'zombie') return 'comic';
  // A beaten boss, and the captive king, talk instead of shouting.
  return bossVoice(speaker) || (mood === '⚡' ? 'shout' : 'comic');
}

// [scenes, priority of the lead's lines, priority of the answers]
const SCENE_PRIORITIES = [
  [/^boss_/, 5, 4], [/^(join_|epilogue|trophy_|merc_squad_defeat|rule_|foe_)/, 4, 4], [/^merc_/, 3, 3],
  [/^team_allies/, 3, 3], [/^team_/, 2, 2], [/^zombie_/, 1, 2]
];

/**
 * A scene of the script as a timed conversation: each answer starts when the
 * line before it has been said, and a third line waits until the first can go.
 */
function buildChain(key, scene) {
  const [, lead, answer] = SCENE_PRIORITIES.find(([re]) => re.test(key));
  let delay = 0;
  let firstDone = 0;
  return Object.freeze(scene.map(([speaker, mood, line], i) => {
    const texts = Object.freeze([].concat(line));
    const style = styleOf(speaker, mood);
    let said = 0;
    let duration = 0;
    for (const text of texts) {
      const { plan } = planLine(text, style, speaker, mood);
      said = Math.max(said, plan.end);
      duration = Math.max(duration, readingTime(plan, text.length));
    }
    if (i === 2) delay = Math.max(delay, firstDone);
    const beat = Object.freeze({
      speaker, text: texts[0], texts, delay,
      options: Object.freeze({
        style, badge: SPEAKER_BADGES[speaker], mood, duration,
        priority: i === 0 ? lead : answer,
        // The result card says it better once it is up. H4C3R's farewell always plays to the end.
        ...(/^boss_.*_defeat$/.test(key) && key !== 'boss_h4c3r_defeat' && i > 0 ? { stageSummary: true } : {})
      })
    });
    if (i === 0) firstDone = duration;
    delay += said + REPLY_GAP_SECONDS;
    return beat;
  }));
}

/** Every scene of the script (story.js), timed and dressed for its speakers. */
export const BANTER_CHAINS = Object.freeze(Object.fromEntries(
  Object.entries(SCENES).map(([key, scene]) => [key, buildChain(key, scene)])
));
const ZOMBIE_RETORTS = Object.keys(SCENES).filter((key) => key.startsWith('zombie_retort_'));

// A bubble starts over its speaker's head, so it never covers who is talking; over a plain point it sits just above.
function overheadOffset(anchor, key, bubbleHeight) {
  if (Number.isFinite(anchor?.speechOffsetY)) return anchor.speechOffsetY;
  if (key === 'cursor' && anchor) return -46 - bubbleHeight / 2;
  if (!anchor?.type && !anchor?.pose) return -44;
  // Stick figures are drawn taller than their hit box.
  return -Math.max(92 * (anchor.scale || 1), anchor.height || 0) - 20 - bubbleHeight / 2;
}

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

export class SpeechBubbleManager3D extends SpeechBubbleManager {
  constructor(options = {}) {
    const clock = typeof options === 'function' ? options : (options?.clock || (() => globalThis.performance?.now?.() ?? 0));
    super(clock);
    const opts = typeof options === 'object' && options !== null ? options : {};
    this.maxActiveBubbles = opts.maxActiveBubbles || MAX_ACTIVE_BUBBLES_3D;
    this.maxBubbles = this.maxActiveBubbles;
    this.maxBanterQueue = opts.maxBanterQueue || 4;
    this.refDistance = opts.refDistance || CAMERA_REF_DISTANCE;
    this.activeBubbles = [];
    this.banterQueue = [];
    this.bubblePool = [];
    this.maxBubblePool = opts.maxBubblePool || 8;
    this.speakerCooldowns = new Map();
    this.cooldownExpiries = new Map();
    this._bossLineCooldowns = new WeakMap();
    this.cooldownWindow = DEFAULT_SPEAKER_COOLDOWN_MS / 1000; // 300ms cooldown per speaker
    this.nextId = 1;
    this.soundTriggered = [];
    this._scratchPos = null;
    this._camDir = null;
    this._toPoint = null;
    this._scratchScreen = { x: 0, y: 0, zDepth: 0, scale: 1, visible: true };
    this._scratchBoxA = { x: 0, y: 0, zDepth: 0, scale: 1, visible: true };
    this._scratchBoxB = { x: 0, y: 0, zDepth: 0, scale: 1, visible: true };
    this._playerBox = createBodyBox();
    this._bossBoxes = [];
    for (let i = 0; i < 8; i++) this._bossBoxes.push(createBodyBox());
    this._knownBosses = [];
    this.bossRefs = null;
    this.combatIntensity = null; // null = auto-derive from active boss anchors
    this.fightSize = 0; // living enemies, from observeFight
    this.bossFight = false;
    this._lastFightLineAt = -Infinity;
    this._fightLines = new Map(); // boss warning -> when it was last said
    const initialSlots = Math.max(8, this.maxActiveBubbles);
    this._spotXs = [];
    this._layoutSlots = [];
    this._layoutOrder = [];
    for (let i = 0; i < initialSlots; i++) {
      this._layoutSlots.push(createLayoutSlot());
      this._layoutOrder.push(null);
    }
    this._evictScratch = [];
    this.playerRef = null;
    /** Where the characters are ({ joined, find }, see story_cast.js); null: every speaker counts as present. */
    this.cast = null;
    /** The HUD panels on show ((width, height) => rects, see hud_space.js); null: nothing covers the canvas. */
    this.hud = null;
    this._hudRects = NO_HUD;
    this._teamTalkAt = new Map(); // friend -> when they last called out
    this._heardAt = new Map(); // scene with variants -> its place in the order they were heard
    this._heardCount = 0;
    this._turns = new Map(); // scene line -> how often it was said, for lines with variants
  }

  _now() {
    if (typeof this.clock === 'function') {
      const t = this.clock();
      if (Number.isFinite(t)) return t;
    }
    return globalThis.performance?.now?.() ?? Date.now();
  }

  setCombatIntensity(value) {
    if (value === null || value === undefined) {
      this.combatIntensity = null;
      return;
    }
    const n = Number(value);
    if (Number.isFinite(n)) {
      this.combatIntensity = clamp(n, 0, 1);
    }
  }

  /** Drops cooldown entries that can no longer block anything (older than any window). */
  _pruneSpeakerCooldowns(now) {
    for (const [key, at] of this.speakerCooldowns) {
      const expiry = this.cooldownExpiries.get(key);
      if (now - at > 10000 && !(expiry !== undefined && now < expiry)) {
        this.speakerCooldowns.delete(key);
        this.cooldownExpiries.delete(key);
      }
    }
  }

  /**
   * Fed once per frame by both games with the live enemy list: thins bubble frames in boss fights
   * and switches to the busy-fight rules (2 bubbles, no low-priority chatter) when 2+ bosses, or a
   * boss and a crowd, are up.
   */
  observeFight(enemies) {
    this.bossRefs = Array.isArray(enemies) ? enemies : null;
    let bosses = 0;
    let mobs = 0;
    const n = this.bossRefs ? enemies.length : 0;
    for (let i = 0; i < n; i++) {
      const e = enemies[i];
      if (!e || e.isDead || e.pendingRemoval) continue;
      if (e.isBoss) bosses++;
      else mobs++;
    }
    this.fightSize = bosses + mobs;
    this.bossFight = bosses > 0;
    this.combatIntensity = (bosses >= 2 || (bosses >= 1 && mobs >= BUSY_FIGHT_MOBS))
      ? BUSY_FIGHT_INTENSITY
      : (bosses >= 1 ? COMBAT_INTENSITY_BOSS_DEFAULT : 0);
    return this.combatIntensity;
  }

  /**
   * What a line is worth while enemies are up: 'moment' (boss intro, phase and defeat, low health,
   * full power), 'warning' (a boss naming its next attack) or 'chatter' (everything else).
   */
  _fightLineKind(speakerId, priority, options, anchor) {
    if (options.fightLine) return options.fightLine;
    const event = /:(intro|phase|defeat|default)$/.exec(options.repeatKey || '')?.[1];
    if (event) return event === 'default' ? 'chatter' : 'moment';
    if (anchor?.isBoss || bossSpeechPriority(speakerId)) {
      return options.eventKey || options.repeatKey || options.cooldownMs > 0 ? 'warning' : 'moment';
    }
    return priority >= 3 ? 'moment' : 'chatter';
  }

  /** Whether a mid-fight line may be shown now. Records nothing. */
  _fightLineAllowed(kind, text, now) {
    if (kind === 'moment') return true;
    const quiet = now - this._lastFightLineAt;
    if (kind === 'warning') {
      return quiet >= FIGHT_WARNING_GAP_MS && now - (this._fightLines.get(text) ?? -Infinity) >= FIGHT_REPEAT_MS;
    }
    return !this.bossFight && this.activeBubbles.length === 0 && quiet >= FIGHT_CHATTER_GAP_MS;
  }

  setBossRefs(bosses) {
    this.bossRefs = Array.isArray(bosses) ? bosses : null;
  }

  _isLiveBoss(entity) {
    return Boolean(
      entity &&
      typeof entity === 'object' &&
      entity.isBoss &&
      !entity.isDead &&
      !entity.pendingRemoval &&
      !(Number.isFinite(entity.hp) && entity.hp <= 0)
    );
  }

  _deriveCombatIntensity() {
    let firstBoss = null;
    const active = this.activeBubbles;
    for (let i = 0; i < active.length; i++) {
      const a = active[i]?.anchor;
      if (this._isLiveBoss(a)) {
        if (!firstBoss) firstBoss = a;
        else if (a !== firstBoss) return BUSY_FIGHT_INTENSITY;
      }
    }
    const known = this._knownBosses;
    for (let i = 0; i < known.length; i++) {
      const a = known[i];
      if (this._isLiveBoss(a)) {
        if (!firstBoss) firstBoss = a;
        else if (a !== firstBoss) return BUSY_FIGHT_INTENSITY;
      }
    }
    const refs = this.bossRefs;
    if (refs) {
      for (let i = 0; i < refs.length; i++) {
        const a = refs[i];
        if (this._isLiveBoss(a)) {
          if (!firstBoss) firstBoss = a;
          else if (a !== firstBoss) return BUSY_FIGHT_INTENSITY;
        }
      }
    }
    if (firstBoss) return COMBAT_INTENSITY_BOSS_DEFAULT;
    return 0;
  }

  getCombatIntensity() {
    if (this.combatIntensity !== null) return this.combatIntensity;
    return this._deriveCombatIntensity();
  }

  _trackBossAnchor(anchor) {
    if (!this._isLiveBoss(anchor)) return;
    const list = this._knownBosses;
    for (let i = 0; i < list.length; i++) {
      if (list[i] === anchor) return;
    }
    if (list.length < 8) {
      list.push(anchor);
    }
  }

  _syncBubbleFade(bubble) {
    const duration = Number.isFinite(bubble.duration) && bubble.duration > 0 ? bubble.duration : 0.001;
    const elapsed = clamp(Number.isFinite(bubble.elapsed) ? bubble.elapsed : 0, 0, duration);
    const remaining = Math.max(0, duration - elapsed);

    const fadeInWindow = Math.min(FADE_IN_SECONDS, duration * 0.25);
    // Short barks get a shorter vapour so they are not half-faded before the text is typed.
    const vaporWindow = Math.min(VAPOR_SECONDS, duration * VAPOR_DURATION_SHARE, Math.max(0, duration - fadeInWindow));

    let fadeInAlpha = 1;
    if (fadeInWindow > 0 && elapsed < fadeInWindow) {
      const ft = elapsed / fadeInWindow;
      const invF = 1 - ft;
      fadeInAlpha = 1 - invF * invF;
    }

    let vaporT = 0;
    let vaporAlpha = 1;
    if (vaporWindow > 0 && remaining < vaporWindow) {
      vaporT = clamp(1 - remaining / vaporWindow, 0, 1);
      const invV = 1 - vaporT;
      // Smooth ease-out curve to 0 (C1 continuous at 0 and 1, strictly monotonic)
      vaporAlpha = invV * invV * (1 + 2 * vaporT);
    }

    bubble.vaporProgress = vaporT;
    bubble.fadeAlpha = fadeInAlpha * vaporAlpha;
    bubble.vaporScale = 1 + VAPOR_SCALE_GROW * vaporT;
    bubble.vaporRiseY = VAPOR_EXTRA_RISE_PX * vaporT * vaporT;
    bubble._lastFadeElapsed = bubble.elapsed;
  }

  _recycleBubble(bubble) {
    if (!bubble || typeof bubble !== 'object') return;
    if (bubble.plan && bubble.elapsed < bubble.plan.end) audio.voices?.hush(bubble.id);
    bubble.plan = null;
    bubble.theme = null;
    if (this.bubblePool.length >= this.maxBubblePool) return;
    bubble.speaker = null;
    bubble.anchor = null;
    bubble.lines = null;
    bubble.text = '';
    bubble.badge = null;
    bubble.badgeLabel = '';
    bubble.mood = null;
    bubble.visible = false;
    bubble.layoutInitialized = false;
    bubble._lastRiseY = 0;
    bubble._pendingDrawDt = 0;
    bubble.alpha = 1;
    bubble.alphaTarget = 1;
    bubble.fadeAlpha = 1;
    bubble.frameAlpha = 1;
    bubble.frameFillAlpha = 0.82;
    bubble.textAlpha = 1;
    bubble.vaporProgress = 0;
    bubble.vaporScale = 1;
    bubble.vaporRiseY = 0;
    bubble.tailOffsetX = 0;
    bubble.tailTipShiftX = 0;
    bubble.tailAbove = false;
    this.bubblePool.push(bubble);
  }

  dismissBubble(bubbleOrId) {
    if (!bubbleOrId) return false;
    const idx = this.activeBubbles.findIndex(b => b === bubbleOrId || b.id === bubbleOrId);
    if (idx !== -1) {
      const removed = this.activeBubbles.splice(idx, 1)[0];
      this._recycleBubble(removed);
      return true;
    }
    return false;
  }

  get bubbles() {
    return this.activeBubbles;
  }

  set bubbles(val) {
    this.activeBubbles = val;
  }

  resolveStyle(speakerType, options = {}) {
    if (options.style && BUBBLE_STYLES.includes(options.style)) return options.style;
    const s = String(speakerType || '').toLowerCase();
    const key = speakerKey(speakerType);
    const voice = bossVoice(s) || bossVoice(key) || bossVoice(`${key}_boss`);
    if (voice) return voice;
    if (onHeroSide(key) && key !== 'cursor') return 'comic';
    if (key === 'virabot' || key === 'terminal' || key === 'cursor') return 'cyber';
    if (s.includes('victim')) return 'pixel';
    if (s.includes('dragon') || s.includes('warden') || s.includes('creaking') || s.includes('creeking') ||
        s.includes('titan') || s.includes('dark_lord') || s.includes('darklord') ||
        s.includes('cat') || s.includes('creeper') || s.includes('orb') || s.includes('boss') ||
        s.includes('roar') || s.includes('shout') || s.includes('boom') || s.includes('nuke') ||
        s.includes('slam') || s.includes('clutch')) {
      return 'shout';
    }
    if (s.includes('pixel') || s.includes('minecraft') || s.includes('block') ||
        s.includes('agent') || s.includes('ballista') || s.includes('primal') || s.includes('hazard')) {
      return 'pixel';
    }
    return 'comic';
  }

  resolveBadge(speakerType) {
    return this._getSpeakerBadge(speakerType);
  }

  _getSpeakerBadge(speakerId) {
    const key = speakerKey(speakerId);
    return SPEAKER_BADGES[speakerId] || SPEAKER_BADGES[key] || SPEAKER_BADGES[`${key}_boss`] || String(speakerId).toUpperCase();
  }

  _getSpeakerPriority(speakerId) {
    const s = String(speakerId || '').replace(/^ally-/, '').replace(/^mercenary_/, '');
    if (s === 'campaign') return 5;
    const bossPriority = bossSpeechPriority(s);
    if (bossPriority) return bossPriority;
    if (s === 'orange_awakened' || s === 'playerAwakened') return 3;
    if (['red', 'blue', 'yellow', 'green', 'purple', 'cursor', 'chosen', 'king', 'virabot'].includes(s)) return 2;
    return 1;
  }

  resolveMood(speakerType, text = '', options = {}) {
    if (options.mood && MOOD_INDICATORS.includes(options.mood)) return options.mood;
    const str = String(text).toUpperCase();
    if (str.includes('DEFEAT') || str.includes('DEATH') || str.includes('DELETE') || str.includes('KABOOM') || str.includes('NUKE')) return '💀';
    if (str.includes('CRIT') || str.includes('SHOCK') || str.includes('LIGHTNING') || str.includes('BONK') || str.includes('COMBO') || str.includes('SLAM')) return '⚡';
    if (speakerType === 'playerHurt' || speakerType?.includes?.('Hurt') || str.includes('OW') || str.includes('CLUTCH') || str.includes('NAP')) return '💧';
    if (str.includes('FULL') || str.includes('LIMIT') || str.includes('CHOSEN') || str.includes('STAR') || str.includes('STAGE COMPLETE') || str.includes('HOUSE')) return '★';
    if (str.includes('?') || str.includes('HUH') || str.includes('WHAT') || str.includes('LUCKY')) return '?';
    if (speakerType === 'ally-green' || str.includes('BEAT') || str.includes('BASS') || str.includes('ENCORE') || str.includes('SONG')) return '🎵';
    if (str.includes('!') || str.includes('ROAR') || str.includes('BOOM') || str.includes('SWOOP') || str.includes('READY')) return '!';
    return null;
  }

  _getSpeakerPosition(speaker) {
    if (speaker && typeof speaker === 'object') {
      return {
        x: Number.isFinite(speaker.x) ? speaker.x : 0,
        y: Number.isFinite(speaker.y) ? speaker.y : 0,
        z: Number.isFinite(speaker.z) ? speaker.z : (Number.isFinite(speaker.z3d) ? speaker.z3d * 34 : 0)
      };
    }
    if (typeof speaker === 'string' && (speaker === 'orange' || speaker === 'player' || speaker.startsWith('player')) && this.playerRef) {
      return {
        x: Number.isFinite(this.playerRef.x) ? this.playerRef.x : 0,
        y: (Number.isFinite(this.playerRef.y) ? this.playerRef.y : 0) - 30,
        z: Number.isFinite(this.playerRef.z) ? this.playerRef.z : (Number.isFinite(this.playerRef.z3d) ? this.playerRef.z3d * 34 : 0)
      };
    }
    return { x: 0, y: 0, z: 0 };
  }

  /**
   * Finds the speaker of a line. Returns their entity, 'call-in' for a friend who is not on the
   * field, null when no cast is installed, or undefined when the speaker is not in this scene.
   */
  _locate(speakerId, options) {
    const key = speakerKey(speakerId);
    if (!this.cast || key === 'orange') return null;
    const found = this.cast.find(key);
    if (found) return found;
    if (isFriend(key)) return 'call-in';
    return SPEAKER_BADGES[speakerId] && !Number.isFinite(options.x) ? undefined : null;
  }

  spawnSpeechBubble(speaker, text, options = {}) {
    // A queued victory line can arrive after the result strip has appeared.
    // Check at delivery so the boss still gets its final line.
    if (options.stageSummary && briefingActive()) return null;
    const now = this._now();
    if (!text || typeof text !== 'string' || !text.trim()) {
      return null;
    }
    const cleanText = text.trim();
    const speakerId = typeof speaker === 'string'
      ? speaker
      : (speaker?.id || speaker?.name || speaker?.type || options.speakerType || 'speaker');
    const priority = options.priority ?? this._getSpeakerPriority(speakerId);
    let anchorObj = (typeof speaker === 'object' && speaker !== null) ? speaker : (options.anchor || null);
    let callIn = false;
    if (!anchorObj) {
      const found = this._locate(speakerId, options);
      if (found === undefined) return null; // nobody here to say it
      if (found === 'call-in') callIn = true;
      else anchorObj = found;
    }

    // Busy-fight chatter gate (intensity >= 0.75 rejects priority <= 1 chatter)
    const intensity = this.getCombatIntensity();
    const isBusyFight = intensity >= BUSY_FIGHT_INTENSITY;
    if (isBusyFight && priority <= BUSY_FIGHT_REJECT_PRIORITY) {
      return null;
    }

    // Cooldown keyed like the core speech contract (js/engine/speech.js): speakerKey, then speakerType.
    // repeatKey only names a line variant there, so it is not a cooldown key.
    const hasExplicitCooldown = options.cooldownMs !== undefined && options.cooldownMs !== null && Number.isFinite(options.cooldownMs);
    const cooldownMs = hasExplicitCooldown ? Math.max(0, options.cooldownMs) : this.cooldownWindow * 1000;
    const cooldownKey = options.speakerKey || options.speakerType || speakerId;
    const bypassCooldown = Boolean(options.bypassCooldown) || (hasExplicitCooldown && cooldownMs <= 0);
    const isBossAnchor = Boolean(anchorObj && typeof anchorObj === 'object' && anchorObj.isBoss);
    const trackBossLine = isBossAnchor && hasExplicitCooldown && cooldownMs > 0;

    if (!bypassCooldown) {
      const lastSpoken = this.speakerCooldowns.get(cooldownKey);
      if (lastSpoken !== undefined && now >= lastSpoken) {
        if (now - lastSpoken < cooldownMs) {
          return null;
        }
        if (!hasExplicitCooldown) {
          const prevExpiry = this.cooldownExpiries.get(cooldownKey);
          if (prevExpiry !== undefined && now < prevExpiry) {
            return null;
          }
        }
      }
      if (isBossAnchor) {
        const lineMap = this._bossLineCooldowns.get(anchorObj);
        const entry = lineMap?.get(cleanText);
        if (entry && this.speakerCooldowns.has(entry.key) && now >= entry.at) {
          if (hasExplicitCooldown ? (now - entry.at < cooldownMs) : (now < entry.expiry)) {
            return null;
          }
        }
      }
    }

    const inFight = this.fightSize > 0;
    const fightKind = inFight ? this._fightLineKind(speakerId, priority, options, anchorObj) : null;
    if (inFight && !this._fightLineAllowed(fightKind, cleanText, now)) return null;

    // Active bubble cap (<= 3 normally, <= 2 during any fight) and priority preemption check FIRST
    const effectiveMax = isBusyFight || inFight
      ? Math.min(this.maxActiveBubbles, BUSY_FIGHT_MAX_BUBBLES, FIGHT_MAX_BUBBLES)
      : this.maxActiveBubbles;
    const evictScratch = this._evictScratch;
    evictScratch.length = 0;

    if (effectiveMax <= 0) {
      return null;
    }
    if (this.activeBubbles.length >= effectiveMax) {
      const neededEvictions = this.activeBubbles.length - (effectiveMax - 1);
      let evictableCount = 0;
      for (let i = 0; i < this.activeBubbles.length; i++) {
        if (this.activeBubbles[i].priority <= priority) {
          evictableCount++;
        }
      }
      if (evictableCount < neededEvictions) {
        return null; // Reject early: 0 pool pop, 0 allocations, 0 sound chirp, 0 cooldown update
      }
      for (let e = 0; e < neededEvictions; e++) {
        let minIdx = 0;
        let minPriority = this.activeBubbles[0].priority;
        for (let i = 1; i < this.activeBubbles.length; i++) {
          if (this.activeBubbles[i].priority < minPriority) {
            minPriority = this.activeBubbles[i].priority;
            minIdx = i;
          }
        }
        evictScratch.push(this.activeBubbles.splice(minIdx, 1)[0]);
      }
    }

    if (inFight) {
      this._lastFightLineAt = now;
      if (fightKind === 'warning') {
        if (this._fightLines.size > 64) this._fightLines.clear();
        this._fightLines.set(cleanText, now);
      }
    }

    // Admission confirmed: record cooldown. A bypassed line (cooldownMs 0, banter) records nothing,
    // so a phase shout does not mute the speaker's next ordinary line.
    if (!bypassCooldown) {
      if (this.speakerCooldowns.size > SPEAKER_COOLDOWN_PRUNE_SIZE) this._pruneSpeakerCooldowns(now);
      this.speakerCooldowns.set(cooldownKey, now);
      if (hasExplicitCooldown && cooldownMs > 0) {
        this.cooldownExpiries.set(cooldownKey, now + cooldownMs);
      } else {
        this.cooldownExpiries.delete(cooldownKey);
      }
    }
    if (trackBossLine) {
      let lineMap = this._bossLineCooldowns.get(anchorObj);
      if (!lineMap) {
        lineMap = new Map();
        this._bossLineCooldowns.set(anchorObj, lineMap);
      }
      lineMap.set(cleanText, { at: now, expiry: now + cooldownMs, key: cooldownKey });
    }

    const style = options.style || this.resolveStyle(options.speakerType || speakerId, options) || 'comic';
    const who = options.speakerType || speakerId;
    const key = speakerKey(who);
    const moodIndicator = options.mood || null;
    const { lines, plan } = planLine(cleanText, style, who, moodIndicator);
    let totalDisplayChars = 0;
    for (const line of lines) totalDisplayChars += line.text.length;

    const portrait = portraitFor(key);
    const rawBadge = options.badge || (who === 'speaker' ? '' : this._getSpeakerBadge(who));
    const badgeLabel = tagLabel(rawBadge);
    const badgeW = tagWidth(badgeLabel, Boolean(portrait) && !callIn);
    const size = bubbleSize(style, lines, badgeW, Boolean(moodIndicator));

    // Pop from pool (if pool > 0); fixed-shape record avoids V8 dictionary-mode HeapNumber boxing
    const bubble = (this.bubblePool.length > 0) ? this.bubblePool.pop() : createBubbleRecord();

    // Recycle evicted bubble(s) into pool now
    for (let e = 0; e < evictScratch.length; e++) {
      this._recycleBubble(evictScratch[e]);
    }
    evictScratch.length = 0;

    bubble.id = this.nextId++;
    bubble.speaker = speaker;
    bubble.speakerId = speakerId;
    bubble.speakerType = options.speakerType || speakerId;
    bubble.key = key;
    bubble.text = cleanText;
    bubble.lines = lines;
    bubble.plan = plan;
    bubble.theme = bubbleTheme(getSpeakerColors(speakerId, options.speakerType).trim, onHeroSide(key));
    bubble.portrait = portrait;
    bubble.callIn = callIn;
    // A call-in sits behind the player, away from the action.
    bubble.spotX = null;
    bubble.dockSide = (this.playerRef?.facing ?? 1) > 0 ? -1 : 1;
    bubble.totalDisplayChars = totalDisplayChars;
    bubble.style = style;
    bubble.badge = rawBadge;
    bubble.badgeLabel = badgeLabel;
    bubble.badgeWidth = badgeW;
    bubble.mood = moodIndicator;
    bubble.width = size.width;
    bubble.height = size.height;
    bubble.priority = priority;
    bubble.duration = options.duration || Math.max(2.5, readingTime(plan, cleanText.length));
    bubble.life = bubble.duration;
    bubble.maxLife = bubble.duration;
    bubble.elapsed = 0;
    bubble.sound = !!options.sound;
    bubble.springProgress = 0;
    bubble.springScale = 0;
    bubble.springVelocity = 0;
    bubble.trauma = options.trauma !== undefined ? options.trauma : ((style === 'shout') ? 0.8 : 0);
    bubble.typewriterChars = 0;
    bubble.revealedChars = 0;
    bubble.visible = true;
    bubble.screenX = 0;
    bubble.screenY = 0;
    bubble.layoutX = 0;
    bubble.layoutY = 0;
    bubble.layoutInitialized = false;
    bubble._lastRiseY = 0;
    bubble._pendingDrawDt = 0;
    bubble.alpha = 1;
    bubble.alphaTarget = 1;
    bubble.frameAlpha = 0;
    bubble.frameFillAlpha = 0;
    bubble.textAlpha = 0;
    bubble.tailOffsetX = 0;
    bubble.tailTipShiftX = 0;
    bubble.tailAbove = false;
    bubble.depthScale = 1;
    bubble.hoverTimer = Math.random() * Math.PI * 2;
    bubble.seed = Math.floor(Math.random() * 100000);
    bubble.anchor = anchorObj;
    bubble.anchorOffsetX = Number.isFinite(options.anchorOffsetX) ? options.anchorOffsetX : 0;
    bubble.anchorOffsetY = Number.isFinite(options.anchorOffsetY)
      ? options.anchorOffsetY
      : overheadOffset(anchorObj, key, size.height);
    bubble.anchorOffsetZ = Number.isFinite(options.anchorOffsetZ) ? options.anchorOffsetZ : 0;
    bubble.x = (typeof speaker === 'object' && Number.isFinite(speaker?.x)) ? speaker.x : (Number.isFinite(options.x) ? options.x : 0);
    bubble.y = (typeof speaker === 'object' && Number.isFinite(speaker?.y)) ? speaker.y : (Number.isFinite(options.y) ? options.y : 0);
    bubble.z = (typeof speaker === 'object' && Number.isFinite(speaker?.z))
      ? speaker.z
      : (Number.isFinite(options.z) ? options.z : (typeof speaker === 'object' && Number.isFinite(speaker?.z3d) ? speaker.z3d * 34 : 0));

    this._syncBubbleFade(bubble);
    this._trackBossAnchor(anchorObj);

    // Dispatch sound only for admitted bubble
    if (bubble.sound) {
      this.soundTriggered.push({ id: bubble.id, speaker: speakerId, text: cleanText });
    }
    if (options.sound !== false) {
      const px = this.playerRef?.x ?? 0;
      audio.playSpeechChirp?.({
        id: bubble.id, voice: voiceIdFor(who, moodIndicator), plan, priority, callIn,
        pan: callIn ? bubble.dockSide * 0.45 : clamp((bubble.x - px) / 900, -0.7, 0.7)
      });
    }

    this.activeBubbles.push(bubble);
    return bubble;
  }

  spawnBubble(x, y, text, speakerType = 'playerAttack', duration = 1.45, options = {}) {
    // The core announces a cleared stage with one friend's line; the script has the answer to it.
    if (options.speakerKey?.endsWith(':campaign')) return this.tellClear(text, speakerType);
    const z = options.z !== undefined ? options.z : (options.anchor?.z ?? 0);
    // A friend is where they are, or calls in: the coordinates are only the core's guess.
    const guess = !options.anchor && this.cast && isFriend(speakerKey(speakerType));
    const speaker = guess ? speakerType : (options.anchor || { x, y, z, id: speakerType });
    const bubble = this.spawnSpeechBubble(speaker, text, {
      ...options,
      speakerType,
      duration,
      z
    });
    if (!bubble) return false;
    bubble.duration = bubble.life = bubble.maxLife = Math.max(duration, bubble.plan.end + 0.6);
    return true;
  }

  /** A stage is clear: a friend says what they found and Orange answers, after any boss's last words. */
  tellClear(text, friend) {
    const beat = Object.values(STORY_BEATS).find((b) => b.allyReaction.line === text);
    let delay = 0;
    for (const item of this.banterQueue) delay = Math.max(delay, item.timer + item.said + REPLY_GAP_SECONDS);
    if (!delay) {
      for (const b of this.activeBubbles) if (b.priority >= 5) delay = Math.max(delay, b.plan.end - b.elapsed + REPLY_GAP_SECONDS);
    }
    const lines = [{ speaker: speakerKey(friend), text, delay }];
    if (beat?.reply) {
      lines.push({ speaker: 'orange', text: beat.reply, delay: delay + planLine(text, 'comic', friend, null).plan.end + REPLY_GAP_SECONDS });
    }
    return this.triggerBanter(lines, { priority: 4 }) > 0;
  }

  triggerBanter(dialogueChain, options = {}) {
    if (!Array.isArray(dialogueChain) || dialogueChain.length === 0) return 0;
    let added = 0;

    // Optional preemption of lower-priority pending chatter when high-priority banter arrives
    const chainPriority = options.priority ?? (dialogueChain[0]?.priority ?? dialogueChain[0]?.options?.priority ?? 0);
    if (options.preemptQueue || chainPriority >= 4) {
      // Important lines are not kept waiting by chatter.
      this.banterQueue = this.banterQueue.filter(item => (item.options?.priority ?? 1) >= 4);
    }

    for (let i = 0; i < dialogueChain.length; i++) {
      const item = dialogueChain[i];
      if (!item || !item.text || typeof item.text !== 'string') continue;

      if (this.banterQueue.length >= this.maxBanterQueue) {
        if (options.evictFifo) {
          this.banterQueue.shift();
        } else {
          break;
        }
      }

      // Merge flat properties and nested options
      const itemOpts = item.options || {};
      const beatPriority = item.priority ?? itemOpts.priority ?? options.priority ?? this._getSpeakerPriority(item.speaker);
      const beatStyle = item.style || itemOpts.style || options.style || this.resolveStyle(item.speaker, itemOpts);
      const beatBadge = item.badge || itemOpts.badge || this._getSpeakerBadge(item.speaker);
      const beatMood = item.mood || itemOpts.mood || this.resolveMood(item.speaker, item.text, itemOpts);

      const resolvedOptions = {
        ...itemOpts,
        style: beatStyle,
        badge: beatBadge,
        mood: beatMood,
        priority: beatPriority,
        duration: item.duration || itemOpts.duration,
        sound: item.sound !== undefined ? item.sound : itemOpts.sound,
        trauma: item.trauma !== undefined ? item.trauma : itemOpts.trauma,
        anchor: item.anchor || itemOpts.anchor || null,
        anchorOffsetX: item.anchorOffsetX ?? itemOpts.anchorOffsetX ?? 0,
        anchorOffsetY: item.anchorOffsetY ?? itemOpts.anchorOffsetY,
        anchorOffsetZ: item.anchorOffsetZ ?? itemOpts.anchorOffsetZ ?? 0,
        x: item.x ?? itemOpts.x,
        y: item.y ?? itemOpts.y,
        z: item.z ?? itemOpts.z,
        // Authored scenes are moments unless the caller says otherwise.
        fightLine: itemOpts.fightLine || options.fightLine || 'moment',
        bypassCooldown: true
      };

      const delay = Number.isFinite(item.delay) ? item.delay : 0;
      const { plan } = planLine(item.text, beatStyle, item.speaker, beatMood);
      if (resolvedOptions.sound !== false) audio.voices?.warm(plan);
      this.banterQueue.push({
        id: this.nextId++,
        speaker: item.speaker,
        text: item.text,
        delay: delay,
        timer: delay,
        scene: options.scene || '',
        said: plan.end,
        options: resolvedOptions
      });
      added++;
    }
    return added;
  }

  /** The next variant of a scene's line, in turn. */
  _sayNext(chainKey, i, beat) {
    if (beat.texts.length < 2) return beat.text;
    const id = `${chainKey}:${i}`;
    const n = this._turns.get(id) || 0;
    this._turns.set(id, n + 1);
    return beat.texts[n % beat.texts.length];
  }

  /** True when every friend who starts or answers this scene has joined the campaign. */
  _hasJoined(speaker) {
    const key = speakerKey(speaker);
    return !this.cast || !isFriend(key) || this.cast.joined(key);
  }

  triggerNamedBanter(chainKey, options = {}) {
    let chain = BANTER_CHAINS[chainKey];
    if (!chain || !this._hasJoined(chain[0].speaker)) return 0;
    if (this.fightSize > 0 && !options.fightLine) {
      // A boss calling its attack speaks alone; Orange and the friends answer intros, phases and defeats.
      const kind = !/^(boss_|merc_|join_|epilogue|rule_|foe_)/.test(chainKey) ? 'chatter'
        : (/^(join_|epilogue|merc_squad_|rule_|foe_)|_(intro|phase|defeat|root)$|_(casualty|vs)_/.test(chainKey) ? 'moment' : 'warning');
      if (kind !== 'moment' && !this._fightLineAllowed(kind, chain[0].text, this._now())) return 0;
      if (kind === 'warning') chain = chain.slice(0, 1);
      options = { ...options, fightLine: kind };
    }
    const isHero = (beat) => beat.speaker === 'orange' || beat.speaker === 'player';
    const lead = chain.find((beat) => !isHero(beat))?.speaker;
    const beats = [];
    chain.forEach((beat, i) => {
      if (!this._hasJoined(beat.speaker)) return;
      // The anchor is where the scene's lead stands. Everyone else speaks from their own place.
      const here = options.anchor && (lead ? (this.cast ? beat.speaker === lead : !isHero(beat)) : i === 0);
      beats.push({
        ...beat,
        text: this._sayNext(chainKey, i, beat),
        options: {
          ...beat.options,
          ...(here ? { anchor: options.anchor } : {}),
          ...(options.priority !== undefined ? { priority: options.priority } : {})
        }
      });
    });
    // A boss who changes phase or falls is done with the conversation before it.
    const boss = chainKey.match(/^boss_.*_/)?.[0];
    if (boss) this.banterQueue = this.banterQueue.filter((item) => !item.scene.startsWith(boss));
    return this.triggerBanter(beats, { ...options, scene: chainKey });
  }

  triggerSquadBanter(squadMembers = ['agent', 'ballista', 'primal', 'hazard'], options = {}) {
    return this.triggerNamedBanter('merc_squad_rollcall', options);
  }

  triggerTeamBanter(allyType, context = 'summon', options = {}) {
    const keyMap = {
      red: ['team_orange_red_1', 'team_orange_red_2', 'team_orange_red_3'],
      blue: ['team_orange_blue_1', 'team_orange_blue_2', 'team_orange_blue_clutch'],
      yellow: ['team_orange_yellow_1', 'team_orange_yellow_2', 'team_orange_yellow_3'],
      green: ['team_orange_green_1', 'team_orange_green_2', 'team_orange_green_3'],
      cursor: ['team_orange_cursor_1', 'team_orange_cursor_2', 'team_orange_cursor_3'],
      chosen: ['team_orange_chosen_1', 'team_orange_chosen_2', 'team_orange_chosen_3'],
      chosen_one: ['team_orange_chosen_1', 'team_orange_chosen_2', 'team_orange_chosen_3'],
      purple: ['team_orange_purple_1', 'team_orange_purple_2'],
      king: ['team_orange_king_1', 'team_orange_king_2', 'team_orange_king_3'],
      king_orange: ['team_orange_king_1', 'team_orange_king_2', 'team_orange_king_3']
    };
    const normalized = String(allyType || '')
      .toLowerCase()
      .replace(/^ally[-_]/, '')
      .replace(/-/g, '_')
      .trim();
    const candidates = keyMap[normalized];
    if (!candidates || candidates.length === 0) return 0;
    const hurt = this.playerRef?.maxHp > 0 && this.playerRef.hp < this.playerRef.maxHp * 0.5;
    const fitting = candidates.filter((c) => c.endsWith('_clutch') === hurt);
    const pool = fitting.length > 0 ? fitting : candidates;
    return this.triggerNamedBanter(this._freshest(pool), options);
  }

  triggerBossTrashTalk(bossName, eventName = 'intro', options = {}) {
    const rawBoss = String(bossName || '')
      .replace(/^boss[_-]/i, '')
      .replace(/([A-Z])/g, '_$1')
      .toLowerCase()
      .replace(/[-\s]+/g, '_')
      .replace(/__+/g, '_')
      .replace(/^_+|_+$/g, '')
      .replace(/^the_/, '')
      .replace(/_boss$/, '');
    const normalizedBoss = rawBoss === 'creeking' ? 'creaking' : rawBoss;
    const normalizedEvent = String(eventName || 'intro')
      .toLowerCase()
      .replace(/[-\s]+/g, '_')
      .replace(/^_+|_+$/g, '');
    let candidateKey = `boss_${normalizedBoss}_${normalizedEvent}`;
    if (!BANTER_CHAINS[candidateKey] && normalizedEvent === 'default') {
      const fallbackKey = `boss_${normalizedBoss}_intro`;
      if (BANTER_CHAINS[fallbackKey]) candidateKey = fallbackKey;
    }
    if (BANTER_CHAINS[candidateKey]) {
      return this.triggerNamedBanter(candidateKey, options);
    }
    return 0;
  }

  triggerRandomZombieRetort(options = {}) {
    if (this.getCombatIntensity() >= BUSY_FIGHT_INTENSITY && (options.priority ?? 1) <= BUSY_FIGHT_REJECT_PRIORITY) {
      return 0;
    }
    // Orange answers, or a friend who is on the field.
    const keys = ZOMBIE_RETORTS.filter((key) => {
      const friend = speakerKey(BANTER_CHAINS[key][1].speaker);
      return !this.cast || friend === 'orange' || this.cast.find(friend);
    });
    return keys.length > 0 ? this.triggerNamedBanter(this._freshest(keys), options) : 0;
  }

  /** One of the scenes heard longest ago, so everything is heard once before anything repeats. */
  _freshest(keys) {
    const heard = this._heardAt;
    const age = (key) => heard.get(key) ?? 0;
    const oldest = Math.min(...keys.map(age));
    const fresh = keys.filter((key) => age(key) === oldest);
    const pick = fresh[Math.floor(Math.random() * fresh.length)];
    heard.set(pick, ++this._heardCount);
    return pick;
  }

  triggerZombieComedy(anchor = null, options = {}) {
    const opts = anchor ? { ...options, anchor } : options;
    return this.triggerRandomZombieRetort(opts);
  }

  shout(x, y, category = 'playerAttack', subKey = null, duration = 1.45, options = {}) {
    if (category === 'zombieGroan') {
      const anchor = options.anchor || { x, y };
      const added = this.triggerZombieComedy(anchor, options);
      if (added > 0) return true;
    }
    // F3.1: Intercept player attack shout during grab finisher execution
    if (category === 'playerAttack' && this.playerRef?.activeMove?.action === 'grab') {
      const bubble = this.onCombatEvent('grab', { anchor: options.anchor || this.playerRef });
      if (bubble) return true;
    }
    // A friend's call and Orange's answer. The king fights all the time, so he speaks up less often.
    if (category === 'allies' && this._hasJoined(subKey)) {
      const now = this._now();
      if (this.banterQueue.length > 0 || this.inScene() || now - (this._teamTalkAt.get(subKey) ?? -Infinity) < (subKey === 'king' ? 24000 : 6000)) return false;
      if (this.triggerTeamBanter(subKey, 'summon', options) > 0) {
        this._teamTalkAt.set(subKey, now);
        return true;
      }
    }
    return super.shout(x, y, category, subKey, duration, options);
  }

  shoutBoss(x, y, bossName, eventName = 'default', duration = 1.6, options = {}) {
    const rawBoss = String(bossName || '')
      .replace(/^boss[_-]/i, '')
      .replace(/([A-Z])/g, '_$1')
      .toLowerCase()
      .replace(/[-\s]+/g, '_')
      .replace(/__+/g, '_')
      .replace(/^_+|_+$/g, '')
      .replace(/^the_/, '')
      .replace(/_boss$/, '');
    const normalizedBoss = rawBoss === 'creeking' ? 'creaking' : rawBoss;
    const normalizedEvent = String(eventName || 'default')
      .toLowerCase()
      .replace(/[-\s]+/g, '_')
      .replace(/^_+|_+$/g, '');
    if (this.fightSize > 0 && normalizedEvent === 'default') return false;
    let chainKey = `boss_${normalizedBoss}_${normalizedEvent}`;
    if (!BANTER_CHAINS[chainKey] && normalizedEvent === 'default') {
      const fallbackKey = `boss_${normalizedBoss}_intro`;
      if (BANTER_CHAINS[fallbackKey]) chainKey = fallbackKey;
    }
    if (BANTER_CHAINS[chainKey]) {
      const hasExplicitCooldown = options.cooldownMs !== undefined && options.cooldownMs !== null && Number.isFinite(options.cooldownMs);
      const bypassCooldown = Boolean(options.bypassCooldown) || (hasExplicitCooldown && options.cooldownMs <= 0);
      const checkCooldown = hasExplicitCooldown && options.cooldownMs > 0 && !bypassCooldown;
      const cdKey = !bypassCooldown ? (options.repeatKey || options.speakerKey || `${bossName}:${eventName}`) : null;
      const now = !bypassCooldown ? this._now() : 0;
      if (!bypassCooldown) {
        const last = this.speakerCooldowns.get(cdKey);
        if (last !== undefined && now >= last) {
          if (checkCooldown && now - last < options.cooldownMs) {
            return false;
          }
          if (!hasExplicitCooldown) {
            const prevExpiry = this.cooldownExpiries.get(cdKey);
            if (prevExpiry !== undefined && now < prevExpiry) {
              return false;
            }
          }
        }
      }
      const added = this.triggerNamedBanter(chainKey, {
        anchor: options.anchor || { x, y },
        priority: options.priority ?? 5
      });
      if (added > 0) {
        if (checkCooldown) {
          this.speakerCooldowns.set(cdKey, now);
          this.cooldownExpiries.set(cdKey, now + options.cooldownMs);
        }
        return true;
      }
    }
    return super.shoutBoss(x, y, bossName, eventName, duration, options);
  }

  update(dt = 0.016, player = null) {
    if (!Number.isFinite(dt)) dt = 0.016;
    if (dt < 0) dt = 0.004;
    if (player) this.playerRef = player;

    // 1. Advance banter queue timers
    for (let i = 0; i < this.banterQueue.length; i++) {
      this.banterQueue[i].timer -= dt;
    }

    // 2. Spawn ready banter items in strict forward FIFO monotonic order
    let bIdx = 0;
    while (bIdx < this.banterQueue.length) {
      const item = this.banterQueue[bIdx];
      if (item.timer <= 0) {
        // Zero-allocation reuse of prepared options object
        item.options.bypassCooldown = true;
        this.spawnSpeechBubble(item.speaker, item.text, item.options);
        this.banterQueue.splice(bIdx, 1);
      } else {
        bIdx++;
      }
    }

    // 3. Prune dead or removed tracked bosses without allocating
    for (let i = this._knownBosses.length - 1; i >= 0; i--) {
      if (!this._isLiveBoss(this._knownBosses[i])) {
        const last = this._knownBosses.length - 1;
        this._knownBosses[i] = this._knownBosses[last];
        this._knownBosses.pop();
      }
    }

    // 4. Advance active bubble lifetimes and micro-animations
    for (let i = this.activeBubbles.length - 1; i >= 0; i--) {
      const b = this.activeBubbles[i];
      b.elapsed += dt;
      b.life = Math.max(0, b.duration - b.elapsed);
      if (b.elapsed >= b.duration) {
        const lastIdx = this.activeBubbles.length - 1;
        for (let k = i; k < lastIdx; k++) {
          this.activeBubbles[k] = this.activeBubbles[k + 1];
        }
        this.activeBubbles.pop();
        this._recycleBubble(b);
        continue;
      }

      b._pendingDrawDt = (b._pendingDrawDt || 0) + dt;

      // A. Damped spring pop-in (transitions from 0 to 1 with spring overshoot)
      b.springProgress = Math.min(1, b.elapsed / 0.25);
      const t = b.springProgress;
      b.springScale = t >= 1 ? 1 : Math.max(0, 1 - Math.exp(-6 * t) * Math.cos(12 * t));

      // B. Trauma shake decay
      if (b.trauma > 0) {
        b.trauma = Math.max(0, b.trauma - dt * 1.5);
      }

      // C. The words appear as the speaker says them
      const typed = typedAt(b.plan, b.elapsed);
      b.typewriterChars = typed >= b.totalDisplayChars ? Math.max(b.text.length, typed) : typed;
      b.revealedChars = b.typewriterChars;
      if (b.anchor?.retreating) this._leaveBehind(b);

      // D. Fade-in & vapour fade-out curve (alpha, extra rise, subtle scale-up)
      this._syncBubbleFade(b);
    }
  }

  /** A friend flies off after helping. What they said stays where they said it. */
  _leaveBehind(b) {
    b.x = b.anchor.x;
    b.y = b.anchor.y;
    b.z = b.anchor.z ?? 0;
    b.anchor = null;
  }

  /** How far a character's mouth is open right now (0..1), for the drawing of both editions. */
  mouthOpen(key, entity = null) {
    for (const b of this.activeBubbles) {
      if (!b.callIn && b.plan && (entity ? b.anchor === entity : b.key === key)) return mouthAt(b.plan, b.elapsed);
    }
    return 0;
  }

  /** Whether a character is speaking or still has a line coming in the current scene. */
  isTalking(key) {
    return this.activeBubbles.some((b) => b.key === key) || this.banterQueue.some((b) => speakerKey(b.speaker) === key);
  }

  /** Whether a scene is being played: a boss intro, a friend arriving, the end of a fight. */
  inScene() {
    return this.activeBubbles.some((b) => b.priority >= 4) || this.banterQueue.some((b) => b.options.priority >= 4);
  }

  /** World point a bubble points at. */
  _worldAnchor(b) {
    const out = this._scratchAnchor ||= { anchor: null, x: 0, y: 0, z: 0 };
    const hero = typeof b.speaker === 'string' && (b.speaker === 'orange' || b.speaker.startsWith('player'));
    const anchor = b.anchor || (hero ? this.playerRef : null);
    out.anchor = anchor;
    out.x = (Number.isFinite(anchor?.x) ? anchor.x : (Number.isFinite(b.x) ? b.x : 0)) + (b.anchorOffsetX || 0);
    out.y = (Number.isFinite(anchor?.y) ? anchor.y : (Number.isFinite(b.y) ? b.y : 0)) + (b.anchorOffsetY !== undefined ? b.anchorOffsetY : (anchor?.speechOffsetY ?? -44));
    out.z = (Number.isFinite(anchor?.z) ? anchor.z : (Number.isFinite(anchor?.z3d) ? anchor.z3d * 34 : (Number.isFinite(b.z) ? b.z : 0))) + (b.anchorOffsetZ || 0);
    return out;
  }

  getScreenAnchor(bubble, cameraAdapter) {
    if (!bubble) return this._scratchScreen;
    const { x, y, z } = this._worldAnchor(bubble);
    if (cameraAdapter?.worldToScreen) return cameraAdapter.worldToScreen(x, y, z);
    this._scratchScreen.x = x;
    this._scratchScreen.y = y;
    this._scratchScreen.zDepth = 16.0;
    this._scratchScreen.visible = true;
    this._scratchScreen.scale = 1.0;
    return this._scratchScreen;
  }

  projectBubble(wx, wy, wz, cameraAdapter, width = 1280, height = 720, camera3D = null, target = null) {
    const out = target || { x: 0, y: 0, zDepth: 0, scale: 1, visible: true };
    out.visible = true;

    const safeWx = Number.isFinite(wx) ? wx : 0;
    const safeWy = Number.isFinite(wy) ? wy : 0;
    const safeWz = Number.isFinite(wz) ? wz : 0;

    if (cameraAdapter?.worldToScreen) {
      const proj = cameraAdapter.worldToScreen(safeWx, safeWy, safeWz);
      out.x = Number.isFinite(proj?.x) ? proj.x : 0;
      out.y = Number.isFinite(proj?.y) ? proj.y : 0;
      out.zDepth = Number.isFinite(proj?.zDepth) ? proj.zDepth : 0;
      if (proj?.visible !== undefined) out.visible = Boolean(proj.visible);
      if (Number.isFinite(proj?.scale)) {
        out.scale = proj.scale;
      } else {
        const dist = Math.max(0.1, Math.abs(out.zDepth || 16));
        out.scale = Math.max(0.65, Math.min(1.35, this.refDistance / dist));
      }
      out.scale = Number.isFinite(out.scale) ? out.scale : 1.0;
      return out;
    } else if (camera3D) {
      if (!this._scratchPos && camera3D.position?.clone) {
        this._scratchPos = camera3D.position.clone();
        this._camDir = camera3D.position.clone();
        this._toPoint = camera3D.position.clone();
      }
      this._scratchPos.set(to3DX(safeWx), to3DY(safeWy), to3DZ(safeWz));
      const camDist = this._scratchPos.distanceTo(camera3D.position);

      camera3D.getWorldDirection(this._camDir);
      this._toPoint.subVectors(this._scratchPos, camera3D.position);
      if (this._camDir.dot(this._toPoint) <= 0) {
        out.visible = false;
      }

      this._scratchPos.project(camera3D);
      if (this._scratchPos.z > 1.0 || this._scratchPos.z < -1.0) {
        out.visible = false;
      }

      out.x = (this._scratchPos.x * 0.5 + 0.5) * width;
      out.y = (-this._scratchPos.y * 0.5 + 0.5) * height;
      out.zDepth = this._scratchPos.z;

      // Inverse distance depth scaling: clamp(refDist / dist, 0.65, 1.35)
      out.scale = Math.max(0.65, Math.min(1.35, this.refDistance / Math.max(0.1, camDist)));
      out.x = Number.isFinite(out.x) ? out.x : width / 2;
      out.y = Number.isFinite(out.y) ? out.y : height / 2;
      out.zDepth = Number.isFinite(out.zDepth) ? out.zDepth : 0;
      out.scale = Number.isFinite(out.scale) ? out.scale : 1.0;
      return out;
    }

    const dist = Math.sqrt(safeWx * safeWx + safeWy * safeWy + (safeWz + 35) * (safeWz + 35));
    out.scale = Math.max(0.65, Math.min(1.35, this.refDistance / Math.max(1, dist * 0.05)));
    out.scale = Number.isFinite(out.scale) ? out.scale : 1.0;
    out.x = Number.isFinite(out.x) ? out.x : width / 2;
    out.y = Number.isFinite(out.y) ? out.y : height / 2;
    return out;
  }

  _projectEntityBodyBox(entity, minHeight, minHalfWidth, cameraAdapter, vpWidth, vpHeight, camera3D, outBox, enforceMinHeight = false) {
    outBox.valid = false;
    outBox.entity = null;
    if (!entity || typeof entity !== 'object') return false;
    if (!cameraAdapter?.worldToScreen && !camera3D) return false;
    if (entity.isDead || entity.pendingRemoval || (Number.isFinite(entity.hp) && entity.hp <= 0)) return false;

    const ex = Number.isFinite(entity.x) ? entity.x : 0;
    const ey = Number.isFinite(entity.y) ? entity.y : 0;
    const ez = Number.isFinite(entity.z) ? entity.z : (Number.isFinite(entity.z3d) ? entity.z3d * 34 : 0);
    const rawH = Number.isFinite(entity.height) && entity.height > 0 ? entity.height : minHeight;
    const bodyH = enforceMinHeight ? Math.max(minHeight, rawH) : rawH;
    const rawHalfW = Number.isFinite(entity.radius) && entity.radius > 0
      ? entity.radius
      : (Number.isFinite(entity.width) && entity.width > 0 ? entity.width * 0.5 : minHalfWidth);
    const halfWorldW = enforceMinHeight ? Math.max(minHalfWidth, rawHalfW) : rawHalfW;

    const feet = this.projectBubble(ex, ey, ez, cameraAdapter, vpWidth, vpHeight, camera3D, this._scratchBoxA);
    const head = this.projectBubble(ex, ey - bodyH, ez, cameraAdapter, vpWidth, vpHeight, camera3D, this._scratchBoxB);
    if (!feet.visible && !head.visible) return false;

    const feetScale = Number.isFinite(feet.scale) && feet.scale > 0 ? feet.scale : 1;
    const headScale = Number.isFinite(head.scale) && head.scale > 0 ? head.scale : 1;
    const hasPerspectiveInversion =
      feet.y <= head.y ||
      Math.abs(feet.x - head.x) > vpWidth;

    let top;
    let bottom;
    let cx;
    let scale;
    if (feet.visible && head.visible) {
      if (feet.y <= head.y) return false;
      top = head.y;
      bottom = feet.y;
      cx = (feet.x + head.x) * 0.5;
      scale = feetScale;
    } else if (head.visible) {
      const feetUntrusted = hasPerspectiveInversion || feet.zDepth > 1.0 || feet.zDepth < -1.0;
      top = head.y;
      bottom = feetUntrusted ? (head.y + bodyH * headScale) : feet.y;
      cx = feetUntrusted ? head.x : (feet.x + head.x) * 0.5;
      scale = headScale;
    } else {
      const headUntrusted = hasPerspectiveInversion || head.zDepth > 1.0 || head.zDepth < -1.0;
      bottom = feet.y;
      top = headUntrusted ? (feet.y - bodyH * feetScale) : head.y;
      cx = headUntrusted ? feet.x : (feet.x + head.x) * 0.5;
      scale = feetScale;
    }

    if (!Number.isFinite(top) || !Number.isFinite(bottom) || !Number.isFinite(cx) || bottom <= top) return false;
    top = Math.max(-vpHeight, top);
    bottom = Math.min(vpHeight * 2, bottom);
    if (bottom <= top) return false;

    const screenHalfW = Math.max(18, halfWorldW * scale);
    const left = cx - screenHalfW;
    const right = cx + screenHalfW;
    if (right < 0 || left > vpWidth || bottom < 0 || top > vpHeight) return false;

    outBox.left = left;
    outBox.right = right;
    outBox.top = top;
    outBox.bottom = bottom;
    outBox.cx = cx;
    outBox.entity = entity;
    outBox.valid = true;
    return true;
  }

  _addBossBox(entity, count, cameraAdapter, vpWidth, vpHeight, camera3D) {
    if (!this._isLiveBoss(entity)) return count;
    const boxes = this._bossBoxes;
    for (let i = 0; i < count; i++) {
      if (boxes[i].entity === entity) return count;
    }
    if (count >= boxes.length) {
      boxes.push(createBodyBox());
    }
    // Tall bosses (Creeper Lord ~235, Enderman ~162) protect their whole body, not a fixed box.
    const bodyH = Number.isFinite(entity.height) ? clamp(entity.height, 90, 260) : BOSS_BODY_HEIGHT;
    const halfW = Number.isFinite(entity.radius) ? clamp(entity.radius, 28, 90) : BOSS_BODY_HALF_WIDTH;
    if (this._projectEntityBodyBox(entity, bodyH, halfW, cameraAdapter, vpWidth, vpHeight, camera3D, boxes[count], false)) {
      return count + 1;
    }
    return count;
  }

  _collectBossBoxes(cameraAdapter, vpWidth, vpHeight, camera3D) {
    let count = 0;
    const active = this.activeBubbles;
    for (let i = 0; i < active.length; i++) {
      const a = active[i].anchor;
      if (a && a.isBoss) {
        count = this._addBossBox(a, count, cameraAdapter, vpWidth, vpHeight, camera3D);
      }
    }
    const known = this._knownBosses;
    for (let i = 0; i < known.length; i++) {
      count = this._addBossBox(known[i], count, cameraAdapter, vpWidth, vpHeight, camera3D);
    }
    const refs = this.bossRefs;
    if (refs) {
      for (let i = 0; i < refs.length; i++) {
        count = this._addBossBox(refs[i], count, cameraAdapter, vpWidth, vpHeight, camera3D);
      }
    }
    return count;
  }

  _slotOverlapArea(cx, cy, s, placedCount) {
    const order = this._layoutOrder;
    const gap = BUBBLE_OVERLAP_GAP_PX;
    const l1 = cx - s.halfW;
    const r1 = cx + s.halfW;
    const t1 = cy - s.topExt;
    const b1 = cy + s.botExt;
    let total = 0;
    for (let j = 0; j < placedCount; j++) {
      const p = order[j];
      const ox = Math.min(r1, p.solvedX + p.halfW) - Math.max(l1, p.solvedX - p.halfW) + gap;
      if (ox <= 0.01) continue;
      const oy = Math.min(b1, p.solvedY + p.botExt) - Math.max(t1, p.solvedY - p.topExt) + gap;
      if (oy <= 0.01) continue;
      total += ox * oy;
    }
    return total;
  }

  _hasSlotOverlap(cx, cy, s, placedCount) {
    const order = this._layoutOrder;
    const gap = BUBBLE_OVERLAP_GAP_PX;
    if (this._isUnderHud(s, cx, cy)) return true;
    for (let j = 0; j < placedCount; j++) {
      if (slotsOverlap(cx, cy, s, order[j], gap)) {
        return true;
      }
    }
    return false;
  }

  _isUnderHud(s, x, y) {
    for (const r of this._hudRects) {
      if (rectsOverlap(x - s.halfW, x + s.halfW, y - s.topExt, y + s.botExt, r.left, r.right, r.top, r.bottom)) return true;
    }
    return false;
  }

  /**
   * Finds the spot nearest to where the bubble wants to be that no HUD panel covers:
   * straight down or up from a panel, or beside it. Moves the bubble's own limits
   * there, so the steps after this one stay clear of the HUD as well.
   */
  _clearHud(s, vpWidth, vpHeight) {
    const rects = this._hudRects;
    const b = s.bubble;
    const callIn = b.callIn;
    const gap = BUBBLE_OVERLAP_GAP_PX;
    const pb = this._playerBox;
    const speakerIsPlayer = s.anchor === this.playerRef;
    const xs = this._spotXs;
    xs.length = 0;
    const homeX = this._clampCoord(s.desiredX, s.minX, s.maxX, vpWidth * 0.5);
    xs.push(homeX);
    if (callIn) {
      if (!b.layoutInitialized) xs.push(vpWidth - homeX); // the other side of the screen
    } else {
      const y = this._clampCoord(s.desiredY, s.minY, s.maxY, vpHeight * 0.5);
      if (this._isUnderHud(s, homeX, y)) {
        // On a phone there may be no room above the speaker: beside them, then, or beside a panel.
        const beside = s.halfW + BESIDE_SPEAKER_PX;
        xs.push(s.rawX + beside, s.rawX - beside);
        for (const r of rects) xs.push(r.right + gap + s.halfW, r.left - gap - s.halfW);
      }
    }
    let best = Infinity;
    let pick = homeX;
    let pickMin = s.minY;
    let pickMax = s.maxY;
    for (const x of xs) {
      if (x !== homeX && (x < s.minX || x > s.maxX)) continue;
      let minY = s.minY;
      let maxY = s.maxY;
      for (const r of rects) {
        if (r.right + gap <= x - s.halfW || r.left - gap >= x + s.halfW) continue;
        if ((r.top + r.bottom) * 0.5 < vpHeight * 0.5) minY = Math.max(minY, r.bottom + gap + s.topExt);
        else maxY = Math.min(maxY, r.top - gap - s.botExt - s.tailDownPad);
      }
      if (minY > maxY) continue;
      const y = clamp(s.desiredY, minY, maxY);
      let cost = Math.abs(x - s.desiredX) + Math.abs(y - s.desiredY);
      // Going down must not hide the face that is speaking.
      if (!callIn && Math.abs(x - s.rawX) < s.halfW + 16) cost += Math.max(0, y + s.botExt - s.rawY) * 3;
      if (pb.valid && !speakerIsPlayer && rectsOverlap(x - s.halfW, x + s.halfW, y - s.topExt, y + s.botExt, pb.left, pb.right, pb.top, pb.bottom)) cost += callIn ? 2000 : 240;
      if (x === b.spotX) cost -= SPOT_HOLD_PX; // stay unless another spot is clearly better
      if (cost < best) { best = cost; pick = x; pickMin = minY; pickMax = maxY; }
    }
    if (best === Infinity) return homeX;
    b.spotX = pick;
    s.minY = pickMin;
    s.maxY = pickMax;
    if (callIn && Math.abs(pick - homeX) > 1) {
      b.dockSide = -b.dockSide;
      s.desiredX = pick;
      s.rawX = b.screenX = b.dockSide < 0 ? 0 : vpWidth;
    }
    return pick;
  }

  _clampCoord(val, min, max, fallbackCenter) {
    return min <= max ? clamp(val, min, max) : fallbackCenter;
  }

  _resolveSlotLayout(slotIndex, vpWidth, vpHeight) {
    const order = this._layoutOrder;
    const s = order[slotIndex];
    const gap = BUBBLE_OVERLAP_GAP_PX;
    const pb = this._playerBox;
    const centerXFallback = vpWidth * 0.5;
    const centerYFallback = vpHeight * 0.5;

    let sx = this._clearHud(s, vpWidth, vpHeight);
    let sy = this._clampCoord(s.desiredY, s.minY, s.maxY, centerYFallback);

    // Avoid covering the player's body box by pushing above the player's head box,
    // preserving upward linear + vapour rise when the anchor itself sits inside the body.
    if (pb.valid && !s.bubble.callIn) {
      const clampedRawY = this._clampCoord(s.rawY, s.minY, s.maxY, centerYFallback);
      if (rectsOverlap(sx - s.halfW, sx + s.halfW, clampedRawY - s.topExt, clampedRawY + s.botExt, pb.left, pb.right, pb.top, pb.bottom)) {
        const liftedY = this._clampCoord(pb.top - gap - s.botExt - s.riseY, s.minY, s.maxY, centerYFallback);
        if (liftedY < sy) sy = liftedY;
      } else if (rectsOverlap(sx - s.halfW, sx + s.halfW, sy - s.topExt, sy + s.botExt, pb.left, pb.right, pb.top, pb.bottom)) {
        const liftedY = this._clampCoord(pb.top - gap - s.botExt - s.vaporRiseY, s.minY, s.maxY, centerYFallback);
        if (liftedY < sy) sy = liftedY;
      }
    }

    if (slotIndex > 0 && this._hasSlotOverlap(sx, sy, s, slotIndex)) {
      // 1. Prefer pushing the lower-priority bubble UP with a ~6px gap (re-checking after player head jump)
      let upY = sy;
      for (let pass = 0; pass <= slotIndex + 1; pass++) {
        let moved = false;
        for (let j = 0; j < slotIndex; j++) {
          const p = order[j];
          if (slotsOverlap(sx, upY, s, p, gap)) {
            const candidate = p.solvedY - p.topExt - gap - s.botExt;
            if (candidate < upY) { upY = candidate; moved = true; }
          }
        }
        if (pb.valid && upY >= s.minY && rectsOverlap(sx - s.halfW, sx + s.halfW, upY - s.topExt, upY + s.botExt, pb.left, pb.right, pb.top, pb.bottom)) {
          const aboveHeadY = pb.top - gap - s.botExt;
          if (aboveHeadY < upY) { upY = aboveHeadY; moved = true; }
        }
        if (!moved) break;
      }

      if (upY >= s.minY && !this._hasSlotOverlap(sx, upY, s, slotIndex)) {
        // Allow a stacked lower-priority bubble entering vapour to drift off the top of the stack
        if (s.vaporRiseY > 0) {
          const vaporUpY = Math.max(s.minY, upY - s.vaporRiseY);
          const hitsPlayer = pb.valid && rectsOverlap(sx - s.halfW, sx + s.halfW, vaporUpY - s.topExt, vaporUpY + s.botExt, pb.left, pb.right, pb.top, pb.bottom);
          if (!hitsPlayer && !this._hasSlotOverlap(sx, vaporUpY, s, slotIndex)) {
            upY = vaporUpY;
          }
        }
        sy = upY;
      } else {
        // 2. Pushing up would leave the screen: try pushing sideways (right & left)
        let foundSide = false;
        let bestX = sx;
        let bestY = sy;
        let bestHitsPlayer = true;
        let bestDist = Infinity;

        for (let row = 0; row < 2; row++) {
          const candY = row === 0 ? sy : this._clampCoord(s.minY, s.minY, s.maxY, centerYFallback);
          if (row === 1 && Math.abs(candY - sy) < 0.5) continue;

          for (let d = 0; d < 2; d++) {
            const dir = d === 0 ? 1 : -1;
            let candX = sx;
            for (let pass = 0; pass <= slotIndex; pass++) {
              let moved = false;
              for (let j = 0; j < slotIndex; j++) {
                const p = order[j];
                if (slotsOverlap(candX, candY, s, p, gap)) {
                  const nextX = dir > 0
                    ? (p.solvedX + p.halfW + gap + s.halfW)
                    : (p.solvedX - p.halfW - gap - s.halfW);
                  if ((dir > 0 && nextX > candX) || (dir < 0 && nextX < candX)) {
                    candX = nextX;
                    moved = true;
                  }
                }
              }
              if (!moved) break;
            }

            if (candX >= s.minX && candX <= s.maxX && !this._hasSlotOverlap(candX, candY, s, slotIndex)) {
              const hitsPlayer = pb.valid && rectsOverlap(candX - s.halfW, candX + s.halfW, candY - s.topExt, candY + s.botExt, pb.left, pb.right, pb.top, pb.bottom);
              const dist = Math.abs(candX - s.desiredX) + Math.abs(candY - sy);
              if (!foundSide || (bestHitsPlayer && !hitsPlayer) || (bestHitsPlayer === hitsPlayer && dist < bestDist)) {
                foundSide = true;
                bestX = candX;
                bestY = candY;
                bestHitsPlayer = hitsPlayer;
                bestDist = dist;
              }
            }
          }
          if (foundSide && !bestHitsPlayer) break;
        }

        if (foundSide) {
          sx = bestX;
          sy = bestY;
        } else {
          // 3. Narrow viewport fallback: try pushing down, else pick minimum-overlap clamped spot
          let downY = sy;
          for (let pass = 0; pass <= slotIndex; pass++) {
            let moved = false;
            for (let j = 0; j < slotIndex; j++) {
              const p = order[j];
              if (slotsOverlap(sx, downY, s, p, gap)) {
                const candidate = p.solvedY + p.botExt + gap + s.topExt;
                if (candidate > downY) { downY = candidate; moved = true; }
              }
            }
            if (!moved) break;
          }

          if (downY <= s.maxY && !this._hasSlotOverlap(sx, downY, s, slotIndex)) {
            sy = downY;
          } else {
            const clampedUp = this._clampCoord(upY, s.minY, s.maxY, centerYFallback);
            const clampedDown = this._clampCoord(downY, s.minY, s.maxY, centerYFallback);
            const leftX = this._clampCoord(s.minX, s.minX, s.maxX, centerXFallback);
            const rightX = this._clampCoord(s.maxX, s.minX, s.maxX, centerXFallback);

            let minArea = this._slotOverlapArea(sx, sy, s, slotIndex);
            let pickX = sx;
            let pickY = sy;

            const aUp = this._slotOverlapArea(sx, clampedUp, s, slotIndex);
            if (aUp < minArea) { minArea = aUp; pickX = sx; pickY = clampedUp; }
            const aLeft = this._slotOverlapArea(leftX, sy, s, slotIndex);
            if (aLeft < minArea) { minArea = aLeft; pickX = leftX; pickY = sy; }
            const aRight = this._slotOverlapArea(rightX, sy, s, slotIndex);
            if (aRight < minArea) { minArea = aRight; pickX = rightX; pickY = sy; }
            const aDown = this._slotOverlapArea(sx, clampedDown, s, slotIndex);
            if (aDown < minArea) { minArea = aDown; pickX = sx; pickY = clampedDown; }

            sx = pickX;
            sy = pickY;
          }
        }
      }
    }

    s.solvedX = this._clampCoord(sx, s.minX, s.maxX, centerXFallback);
    s.solvedY = this._clampCoord(sy, s.minY, s.maxY, centerYFallback);
  }

  draw(ctx, cameraAdapter = null, width = 1280, height = 720, camera3D = null) {
    if (!ctx || this.activeBubbles.length === 0) return;
    const vpWidth = width || cameraAdapter?.getViewportSize?.()?.width || ctx.canvas?.clientWidth || ctx.canvas?.width || 1280;
    const vpHeight = height || cameraAdapter?.getViewportSize?.()?.height || ctx.canvas?.clientHeight || ctx.canvas?.height || 720;
    const count = this.activeBubbles.length;
    this._hudRects = this.hud?.(vpWidth, vpHeight) || NO_HUD;

    // Grow pre-allocated scratch arrays only if maxActiveBubbles was expanded past initial capacity
    while (this._layoutSlots.length < count) {
      this._layoutSlots.push(createLayoutSlot());
      this._layoutOrder.push(null);
    }

    // Project player and live boss body boxes for placement & combat transparency
    this._projectEntityBodyBox(
      this.playerRef,
      PLAYER_BODY_HEIGHT,
      PLAYER_BODY_HALF_WIDTH,
      cameraAdapter,
      vpWidth,
      vpHeight,
      camera3D,
      this._playerBox,
      true
    );
    const bossBoxCount = this._collectBossBoxes(cameraAdapter, vpWidth, vpHeight, camera3D);

    // 1. Project every active bubble and collect visible layout slots
    let visibleCount = 0;
    const slots = this._layoutSlots;
    const order = this._layoutOrder;
    for (let i = 0; i < count; i++) {
      const b = this.activeBubbles[i];
      if (b._lastFadeElapsed !== b.elapsed) {
        this._syncBubbleFade(b);
      }
      const at = this._worldAnchor(b);
      const anchor = at.anchor;
      const screen = this.projectBubble(at.x, at.y, at.z, cameraAdapter, vpWidth, vpHeight, camera3D, this._scratchScreen);
      b.screenX = Number.isFinite(screen.x) ? screen.x : 0;
      b.screenY = Number.isFinite(screen.y) ? screen.y : 0;
      // Far away is smaller, but never too small to read, and a scene is read at full size.
      b.depthScale = Math.max(b.priority >= 4 ? SCENE_MIN_SCALE : READABLE_MIN_SCALE, Number.isFinite(screen.scale) ? screen.scale : 1.0);
      b.visible = Boolean(screen.visible);

      // A friend behind the 3D camera is heard as a call-in too.
      // One who is just dropping in from above speaks for themselves.
      const landing = !camera3D && b.screenY < 0 && b.screenX > 0 && b.screenX < vpWidth;
      if (landing) b.visible = true;
      if (!b.visible && this.cast && b.portrait && anchor !== this.playerRef) b.callIn = true;
      if (b.callIn) {
        b.visible = true;
        const bubbleW = (b.width || 100) + CALL_IN_PAD;
        b.depthScale = clamp((vpWidth * 0.46) / bubbleW, 0.7, 1);
        b.screenX = b.dockSide < 0 ? 0 : vpWidth;
        b.screenY = vpHeight * (vpHeight < 480 ? 0.5 : 0.4);
      }

      if (!b.visible) {
        b._pendingDrawDt = 0;
        b.layoutInitialized = false;
        continue;
      }

      const baseRiseY = b.callIn ? 0 : (Number.isFinite(b.elapsed) ? b.elapsed : 0) * BUBBLE_RISE_SPEED;
      const vaporRiseY = Number.isFinite(b.vaporRiseY) && !b.callIn ? b.vaporRiseY : 0;
      const riseY = baseRiseY + vaporRiseY;
      const layoutScale = b.depthScale > 0 ? b.depthScale : 1.0;
      const bw = b.width || 100;
      const bh = b.height || 42;
      const isShout = b.style === 'shout';
      const halfW = (bw * 0.5 + (isShout ? 8 : 2) + (b.callIn ? CALL_IN_PAD * 0.5 : 0)) * layoutScale;
      const topPad = Math.max(b.mood ? 13 : 0, b.badgeLabel ? TAG_OVERHANG : 0, isShout ? 8 : 2);
      const botPad = isShout ? 8 : 2;
      const topExt = (bh * 0.5 + topPad) * layoutScale;
      const botExt = (bh * 0.5 + botPad) * layoutScale;
      const tailDownLen = b.callIn ? 0 : isShout ? 24 : (b.style === 'cyber' ? 22 : (b.style === 'pixel' ? 12 : 16));
      const tailUpLen = isShout ? 30 : (b.style === 'cyber' ? 22 : (b.style === 'pixel' ? 12 : 14));
      const tailDownPad = tailDownLen * layoutScale;
      const tailUpExtra = Math.max(0, tailUpLen - topPad) * layoutScale;

      const slot = slots[visibleCount];
      slot.bubble = b;
      slot.anchor = anchor;
      slot.rawX = b.screenX;
      slot.rawY = b.screenY;
      slot.riseY = riseY;
      slot.vaporRiseY = vaporRiseY;
      slot.desiredX = b.callIn ? b.screenX - b.dockSide * (VIEWPORT_MARGIN_PX + halfW) : b.screenX;
      slot.desiredY = b.screenY - riseY;
      slot.solvedX = slot.desiredX;
      slot.solvedY = slot.desiredY;
      slot.halfW = halfW;
      slot.topExt = topExt;
      slot.botExt = botExt;
      slot.tailDownPad = tailDownPad;
      slot.tailUpExtra = tailUpExtra;
      const topTailAbove = !b.callIn && b.screenY < VIEWPORT_MARGIN_PX + topExt - bh * 0.5 * layoutScale - 4;
      slot.minX = VIEWPORT_MARGIN_PX + halfW;
      slot.maxX = vpWidth - VIEWPORT_MARGIN_PX - halfW;
      slot.minY = VIEWPORT_MARGIN_PX + topExt + (topTailAbove ? tailUpExtra : 0);
      slot.maxY = vpHeight - VIEWPORT_MARGIN_PX - botExt - tailDownPad;
      slot.scale = layoutScale;
      slot.priority = Number.isFinite(b.priority) ? b.priority : 1;
      slot.id = b.id || 0;
      order[visibleCount] = slot;
      visibleCount++;
    }

    if (visibleCount === 0) {
      this._playerBox.entity = null;
      for (let k = 0; k < bossBoxCount; k++) this._bossBoxes[k].entity = null;
      return;
    }

    // 2. In-place insertion sort: highest priority first (ties: newer bubble first)
    for (let i = 1; i < visibleCount; i++) {
      const cur = order[i];
      let j = i - 1;
      while (j >= 0 && (order[j].priority < cur.priority || (order[j].priority === cur.priority && order[j].id < cur.id))) {
        order[j + 1] = order[j];
        j--;
      }
      order[j + 1] = cur;
    }

    // 3. Allocation-free layout pass (viewport clamp, player avoidance, bubble de-overlap)
    const centerXFallback = vpWidth * 0.5;
    const centerYFallback = vpHeight * 0.5;
    const pb = this._playerBox;
    for (let i = 0; i < visibleCount; i++) {
      this._resolveSlotLayout(i, vpWidth, vpHeight);
      const s = order[i];
      const b = s.bubble;
      const dt = b._pendingDrawDt > 0 ? b._pendingDrawDt : 0;

      // Only the layout nudge (solved minus desired) is eased; the speaker's live position and the
      // rise are added every frame, so a bubble never trails a moving speaker or a panning camera.
      const targetOffX = s.solvedX - s.desiredX;
      const targetOffY = s.solvedY - s.desiredY;
      if (!b.layoutInitialized) {
        b.layoutOffX = targetOffX;
        b.layoutOffY = targetOffY;
        b.layoutInitialized = true;
      } else if (dt > 0) {
        const lEase = 1 - Math.exp(-LAYOUT_EASE_RATE * dt);
        b.layoutOffX += (targetOffX - b.layoutOffX) * lEase;
        b.layoutOffY += (targetOffY - b.layoutOffY) * lEase;
      }
      b.layoutX = s.desiredX + b.layoutOffX;
      b.layoutY = s.desiredY + b.layoutOffY;
      b.layoutX = this._clampCoord(b.layoutX, s.minX, s.maxX, centerXFallback);
      b.layoutY = this._clampCoord(b.layoutY, s.minY, s.maxY, centerYFallback);

      // 4. Per-bubble combat transparency target & smooth easing
      const bLeft = b.layoutX - s.halfW;
      const bRight = b.layoutX + s.halfW;
      const bTop = b.layoutY - s.topExt;
      const bBot = b.layoutY + s.botExt;
      let targetAlpha = 1.0;

      if (pb.valid && rectsOverlap(bLeft, bRight, bTop, bBot, pb.left, pb.right, pb.top, pb.bottom)) {
        targetAlpha = Math.min(targetAlpha, OVERLAP_PLAYER_ALPHA);
      }
      for (let k = 0; k < bossBoxCount; k++) {
        const bb = this._bossBoxes[k];
        if (bb.entity === b.anchor || bb.entity === b.speaker || bb.entity === s.anchor) continue;
        if (rectsOverlap(bLeft, bRight, bTop, bBot, bb.left, bb.right, bb.top, bb.bottom)) {
          targetAlpha = Math.min(targetAlpha, OVERLAP_BOSS_ALPHA);
        }
      }

      b.alphaTarget = targetAlpha;
      if (!Number.isFinite(b.alpha)) b.alpha = 1.0;
      if (dt > 0) {
        const aEase = 1 - Math.exp(-ALPHA_EASE_RATE * dt);
        b.alpha += (b.alphaTarget - b.alpha) * aEase;
      }
      b._pendingDrawDt = 0;
    }

    // 5. Render lower-priority bubbles first so higher-priority shouts paint on top
    const intensity = this.getCombatIntensity();
    const bossBlend = COMBAT_INTENSITY_BOSS_DEFAULT > 0
      ? clamp(intensity / COMBAT_INTENSITY_BOSS_DEFAULT, 0, 1)
      : (intensity > 0 ? 1 : 0);
    const fillStep = Math.round(bossBlend * FILL_STEPS);
    const fillFrac = fillStep / FILL_STEPS;
    const strokeCombatScale = 1 - (1 - COMBAT_FRAME_STROKE_ALPHA) * bossBlend;
    const textCombatScale = clamp(1 - (1 - COMBAT_TEXT_MIN_ALPHA) * intensity, COMBAT_TEXT_MIN_ALPHA, 1);
    const prevGlobalAlpha = Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1;

    for (let i = visibleCount - 1; i >= 0; i--) {
      const s = order[i];
      const b = s.bubble;

      ctx.save?.();

      // Apply trauma shake jitter
      let jitterX = 0;
      let jitterY = 0;
      if (b.trauma > 0) {
        const shakeMag = b.trauma * b.trauma * (b.style === 'shout' ? 8.0 : 4.5);
        const t = (b.elapsed || 0) * 45;
        jitterX = (Math.sin(t * 1.3) + Math.cos(t * 0.9)) * shakeMag * 0.5;
        jitterY = (Math.cos(t * 1.5) + Math.sin(t * 1.1)) * shakeMag * 0.5;
      }

      // Subtle comic hover float (gently damps out during vapour lift-off)
      const hoverAmp = 2.2 * (1 - (Number.isFinite(b.vaporProgress) ? b.vaporProgress : 0));
      const hoverY = Math.sin((b.elapsed || 0) * 3.2 + (b.id || 0)) * hoverAmp;

      const scaleA = Number.isFinite(b.springScale) ? b.springScale : 1.0;
      const scaleB = Number.isFinite(b.depthScale) ? b.depthScale : 1.0;
      const scaleC = Number.isFinite(b.vaporScale) ? b.vaporScale : 1.0;
      const rawTotalScale = scaleA * scaleB * scaleC;
      const totalScale = Number.isFinite(rawTotalScale) ? rawTotalScale : 1.0;

      const rawPosX = b.layoutX + (Number.isFinite(jitterX) ? jitterX : 0);
      const rawPosY = b.layoutY + (Number.isFinite(jitterY) ? jitterY : 0) + (Number.isFinite(hoverY) ? hoverY : 0);
      const growFactor = scaleC > 1 ? scaleC : 1;
      const renderMinX = VIEWPORT_MARGIN_PX + s.halfW * growFactor;
      const renderMaxX = vpWidth - VIEWPORT_MARGIN_PX - s.halfW * growFactor;
      const baseRenderMinY = VIEWPORT_MARGIN_PX + s.topExt * growFactor;
      const renderMaxY = vpHeight - VIEWPORT_MARGIN_PX - (s.botExt + s.tailDownPad) * growFactor;
      const posX = this._clampCoord(rawPosX, renderMinX, renderMaxX, centerXFallback);
      let posY = this._clampCoord(rawPosY, baseRenderMinY, renderMaxY, centerYFallback);

      // Keep pointer tail angled toward the speaker when clamped or shifted sideways
      const bw = b.width || 100;
      const bh = b.height || 42;
      const tailAbove = !b.callIn && s.rawY < posY - bh * 0.5 * s.scale - 4;
      if (tailAbove && s.tailUpExtra > 0) {
        const tailRenderMinY = baseRenderMinY + s.tailUpExtra * growFactor;
        posY = this._clampCoord(posY, tailRenderMinY, vpHeight - VIEWPORT_MARGIN_PX - s.botExt * growFactor, centerYFallback);
      }
      const invScale = s.scale > 0.01 ? (1 / s.scale) : 1;
      const localSpeakerDx = (s.rawX - posX) * invScale;
      const maxTailBase = Math.max(0, bw * 0.5 - 16);
      const tailBase = clamp(localSpeakerDx, -maxTailBase, maxTailBase);
      b.tailOffsetX = tailBase;
      b.tailTipShiftX = clamp(localSpeakerDx - tailBase, -12, 12);
      b.tailAbove = tailAbove;

      // Multiply ctx.globalAlpha (frame fades more than text so text stays legible)
      const lifeAlpha = clamp(Number.isFinite(b.fadeAlpha) ? b.fadeAlpha : 1, 0, 1);
      const overlapAlpha = clamp(Number.isFinite(b.alpha) ? b.alpha : 1, 0, 1);
      const textOverlapAlpha = overlapAlpha + (1 - overlapAlpha) * OVERLAP_TEXT_LEGIBILITY_BOOST;
      const frameAlpha = lifeAlpha * overlapAlpha;
      const strokeAlpha = frameAlpha * strokeCombatScale;
      const textAlpha = lifeAlpha * textOverlapAlpha * textCombatScale;
      const baseStyleFill = b.style === 'cyber' ? 0.95 : ((b.style === 'shout' || b.style === 'pixel') ? 1.0 : 0.82);
      const styleFillAlpha = baseStyleFill + (COMBAT_FRAME_FILL_ALPHA - baseStyleFill) * fillFrac;
      b.frameAlpha = frameAlpha;
      b.frameFillAlpha = styleFillAlpha * frameAlpha;
      b.textAlpha = textAlpha;

      const frameGlobal = prevGlobalAlpha * frameAlpha;
      const strokeGlobal = prevGlobalAlpha * strokeAlpha;
      const textGlobal = prevGlobalAlpha * textAlpha;

      ctx.globalAlpha = frameGlobal;
      ctx.translate?.(posX, posY);
      ctx.scale?.(totalScale, totalScale);

      if (b.callIn) ctx.translate?.(-b.dockSide * CALL_IN_PAD * 0.5, 0);
      const open = mouthAt(b.plan, b.elapsed);
      drawFrame(ctx, b, b.theme, fillStep, frameGlobal, strokeGlobal);
      if (b.callIn) drawCallIn(ctx, b, b.theme, frameGlobal, open);
      drawTag(ctx, b, b.theme, frameGlobal, textGlobal, open);
      if (b.mood) drawMoodIcon(ctx, b, frameGlobal, textGlobal, open);

      // The words keep a higher opacity than the frame, and are always drawn last.
      ctx.globalAlpha = textGlobal;
      drawWords(ctx, b, b.theme);

      ctx.globalAlpha = prevGlobalAlpha;
      ctx.restore?.();
    }

    // Clear transient entity references from scratch slots
    this._playerBox.entity = null;
    for (let k = 0; k < bossBoxCount; k++) this._bossBoxes[k].entity = null;
    for (let i = 0; i < visibleCount; i++) {
      slots[i].bubble = null;
      slots[i].anchor = null;
      order[i] = null;
    }
  }

  onCombatEvent(eventType, detail = {}) {
    const payload = (detail && typeof detail === 'object') ? detail : {};
    const anchor = payload.anchor || this.playerRef;
    switch (eventType) {
      case 'combo': {
        const hits = payload.hits || 0;
        if (hits >= 30) {
          const text = payload.text || '30 COMBO! GODLIKE!';
          return this.spawnSpeechBubble('orange', text, {
            style: 'shout',
            mood: '⚡',
            priority: payload.priority ?? 3,
            trauma: payload.trauma ?? 0.75,
            anchor
          });
        } else if (hits >= 20) {
          const text = payload.text || '20 COMBO! UNSTOPPABLE!';
          return this.spawnSpeechBubble('orange', text, {
            style: 'comic',
            mood: '!',
            fightLine: 'chatter',
            priority: payload.priority ?? 2,
            anchor
          });
        } else if (hits >= 10) {
          const text = payload.text || '10 HITS! COMBO STREAK!';
          return this.spawnSpeechBubble('orange', text, {
            style: 'comic',
            mood: '⚡',
            priority: payload.priority ?? 1,
            anchor
          });
        }
        break;
      }
      case 'grab': {
        const grabTexts = ['SLAM DUNK!', 'SEISMIC SLAM!', 'KNOCKOUT SLAM!'];
        const text = payload.text || grabTexts[0];
        return this.spawnSpeechBubble('orange', text, {
          fightLine: 'chatter',
          style: 'shout',
          mood: '⚡',
          priority: payload.priority ?? 3,
          trauma: payload.trauma ?? 0.85,
          anchor
        });
      }
      case 'boss_open': {
        const lines = payload.why === 'lure' ? QUIPS.bossLure : QUIPS.bossOpen;
        const turn = this._turns.get(payload.why) || 0;
        this._turns.set(payload.why, turn + 1);
        return this.spawnSpeechBubble('orange', lines[turn % lines.length], { style: 'shout', mood: '!', fightLine: 'moment', priority: 3, anchor });
      }
      case 'low_hp': {
        const text = payload.text || 'CLUTCH TIME!\nNOT GIVING UP!';
        return this.spawnSpeechBubble('orange', text, {
          style: 'shout',
          mood: '💧',
          priority: payload.priority ?? 3,
          trauma: payload.trauma ?? 0.7,
          anchor
        });
      }
      case 'stage_clear': {
        if (this.banterQueue.length > 0) return null; // the story already has something to say
        const text = payload.text || 'STAGE COMPLETE!';
        return this.spawnSpeechBubble('orange', text, {
          stageSummary: !payload.text,
          style: 'comic',
          mood: '★',
          priority: payload.priority ?? 3,
          anchor
        });
      }
      case 'stage_start': {
        const stageNum = payload.stage || 1;
        // The stage number is already in the HUD. Keep Orange's unique opening
        // quip wherever the screen has enough room below the lesson.
        if (!payload.text && briefingActive() && (stageNum > 1 ||
            globalThis.matchMedia?.('(max-height: 720px), (max-width: 1099px) and (max-height: 840px)')?.matches)) return null;
        const text = payload.text || (stageNum === 1 ? QUIPS.opening[0] : QUIPS.next[stageNum % QUIPS.next.length]);
        return this.spawnSpeechBubble('orange', text, {
          style: 'comic',
          mood: '!',
          priority: payload.priority ?? 2,
          anchor
        });
      }
    }
    return null;
  }

  onCreativeAction(actionType, detail = {}) {
    const payload = (detail && typeof detail === 'object') ? detail : {};
    const speaker = payload.speaker || 'orange';
    const anchor = payload.anchor || null;
    const bubbleOpts = { anchor, x: payload.x, y: payload.y, z: payload.z };

    switch (actionType) {
      case 'flight': {
        const isEnabled = payload.enabled !== false;
        const text = isEnabled ? 'FLIGHT MODE: ON!\nGRAVITY: OFF!' : 'FLIGHT MODE: OFF!\nBACK TO EARTH!';
        return this.spawnSpeechBubble(speaker, text, {
          ...bubbleOpts,
          style: payload.style || 'cyber',
          mood: payload.mood || (isEnabled ? '★' : '⚡'),
          priority: payload.priority ?? 3,
          duration: 2.0
        });
      }
      case 'god_mode': {
        const isGod = payload.enabled !== false;
        const text = isGod ? 'GOD MODE: ON!\nINVINCIBLE!' : 'GOD MODE: OFF!\nMORTAL AGAIN!';
        return this.spawnSpeechBubble(speaker, text, {
          ...bubbleOpts,
          style: payload.style || (isGod ? 'shout' : 'comic'),
          mood: payload.mood || (isGod ? '⚡' : '💧'),
          priority: payload.priority ?? 3,
          duration: 2.0
        });
      }
      case 'tnt_place': {
        return this.spawnSpeechBubble(speaker, 'TNT PLACED!\nDON\'T STAND NEAR!', {
          ...bubbleOpts,
          style: payload.style || 'pixel',
          mood: payload.mood || '!',
          priority: payload.priority ?? 2,
          duration: 2.0
        });
      }
      case 'tnt_detonate': {
        return this.spawnSpeechBubble(speaker, 'KABOOM! BOOM!\nCHAIN REACTION!', {
          ...bubbleOpts,
          style: 'shout',
          mood: '💀',
          trauma: payload.trauma ?? 0.9,
          priority: payload.priority ?? 3,
          duration: 2.2
        });
      }
      case 'lucky_open':
      case 'lucky_block_open': {
        return this.spawnSpeechBubble(speaker, 'JACKPOT!\nWHAT\'S INSIDE?', {
          ...bubbleOpts,
          style: payload.style || 'comic',
          mood: payload.mood || '★',
          priority: payload.priority ?? 3,
          duration: 2.0
        });
      }
      case 'lucky_block': {
        if (payload.open || payload.opened) {
          return this.spawnSpeechBubble(speaker, 'JACKPOT!\nWHAT\'S INSIDE?', {
            ...bubbleOpts,
            style: payload.style || 'comic',
            mood: payload.mood || '★',
            priority: payload.priority ?? 3,
            duration: 2.0
          });
        }
        return this.spawnSpeechBubble(speaker, 'FEELING LUCKY?\nMYSTERY BOX!', {
          ...bubbleOpts,
          style: payload.style || 'pixel',
          mood: payload.mood || '?',
          priority: payload.priority ?? 2,
          duration: 2.0
        });
      }
      case 'weapon_switch': {
        const w = String(payload.weapon || 'weapon').toLowerCase();
        const WEAPON_CONFIGS = {
          // 8 Prompt Weapons (distinct styles: comic, cyber, shout)
          fists: { text: 'BARE FISTS!\nHAND TO HAND!', style: 'comic', mood: '!', priority: 2, trauma: 0 },
          sword: { text: 'DIAMOND SWORD!\nSLICE!', style: 'comic', mood: '★', priority: 2, trauma: 0 },
          bow: { text: 'VOXEL BOW!\nSNIPER SHOT!', style: 'comic', mood: '★', priority: 2, trauma: 0 },
          pistol: { text: 'CYBER PISTOL!\nLOCK & LOAD!', style: 'cyber', mood: '⚡', priority: 2, trauma: 0 },
          shotgun: { text: 'BOOMSTICK SHOTGUN!\nSPREAD!', style: 'shout', mood: '💀', priority: 3, trauma: 0.8 },
          minigun: { text: 'MINIGUN ROTATING!\nBRRRRT!', style: 'shout', mood: '⚡', priority: 3, trauma: 1.0 },
          rocket: { text: 'ROCKET LAUNCHER!\nFIRE!', style: 'shout', mood: '💀', priority: 3, trauma: 0.9 },
          laser: { text: 'ION LASER!\n1.21 GW!', style: 'cyber', mood: '⚡', priority: 2, trauma: 0 },

          // Creative Dock Weapons & Katana
          pencil: { text: 'GIANT PENCIL!\nSKETCH DOOM!', style: 'comic', mood: '★', priority: 2, trauma: 0 },
          staff: { text: 'COMMAND STAFF!\nOVERPOWERED!', style: 'shout', mood: '⚡', priority: 3, trauma: 0.8 },
          eraser: { text: 'PINK ERASER!\nRUBBED OUT!', style: 'comic', mood: '💧', priority: 2, trauma: 0 },
          toolbar_staff: { text: 'TOOLBAR STAFF!\nAGENT HACK!', style: 'cyber', mood: '⚡', priority: 3, trauma: 0 },
          pixel_bazooka: { text: 'PIXEL BAZOOKA!\nBARRAGE!', style: 'shout', mood: '💀', priority: 3, trauma: 0.9 },
          stone_spear: { text: 'STONE SPEAR!\nPRIMAL HUNT!', style: 'comic', mood: '!', priority: 2, trauma: 0 },
          hazard_sign: { text: 'HAZARD SIGN!\nHIGH VOLTAGE!', style: 'cyber', mood: '⚡', priority: 2, trauma: 0 },
          vira_blades: { text: 'DUAL VIRA-BLADES!\nDARK!', style: 'shout', mood: '💀', priority: 3, trauma: 0.8 },
          katana: { text: 'DIAMOND KATANA!\nDRAWN!', style: 'comic', mood: '⚡', priority: 2, trauma: 0 }
        };

        const cfg = WEAPON_CONFIGS[w] || {
          text: `EQUIPPED: ${w.toUpperCase()}!`,
          style: 'comic',
          mood: '⚡',
          priority: 2,
          trauma: 0
        };

        return this.spawnSpeechBubble(speaker, cfg.text, {
          ...bubbleOpts,
          style: cfg.style,
          mood: cfg.mood,
          priority: cfg.priority,
          trauma: cfg.trauma,
          duration: 1.6
        });
      }
      case 'spawn_entity': {
        const ent = String(payload.entity || 'enemy').toLowerCase();
        const isBoss = ent === 'boss' || BOSS_ENTITY_IDS.has(ent) || ent.includes('boss') || ent.includes('lord') || ent.includes('dragon') || ent.includes('titan') || ent.includes('mercenary') || ent.includes('h4c3r') || ent.includes('king');

        const ALLY_SET = new Set(['red', 'blue', 'yellow', 'green', 'purple', 'cursor', 'chosen', 'chosen_one', 'king', 'ally']);
        const isAlly = ALLY_SET.has(ent) || ent.startsWith('ally');

        if (isBoss) {
          return this.spawnSpeechBubble(speaker, '[BOSS SUMMONED!]', {
            ...bubbleOpts,
            style: 'shout',
            mood: '💀',
            priority: payload.priority ?? 4,
            trauma: payload.trauma ?? 0.8,
            duration: 1.8
          });
        } else if (isAlly) {
          return this.spawnSpeechBubble(speaker, 'ALLY ARRIVED! READY!', {
            ...bubbleOpts,
            style: 'comic',
            mood: '★',
            priority: payload.priority ?? 3,
            duration: 1.6
          });
        } else {
          return this.spawnSpeechBubble(speaker, `SPAWNED: ${String(payload.entity || 'ENEMY').toUpperCase()}!`, {
            ...bubbleOpts,
            style: 'pixel',
            mood: '!',
            priority: payload.priority ?? 2,
            duration: 1.5
          });
        }
      }
      case 'summon_allies': {
        return this.spawnSpeechBubble(speaker, 'ALLIES ASSEMBLE!\nFULL SQUAD!', {
          ...bubbleOpts,
          style: 'comic',
          mood: '★',
          priority: payload.priority ?? 4,
          duration: 1.8
        });
      }
      case 'nuke_enemies': {
        return this.spawnSpeechBubble(speaker, '[TACTICAL NUKE INCOMING!]', {
          ...bubbleOpts,
          style: 'shout',
          mood: '💀',
          priority: payload.priority ?? 4,
          trauma: payload.trauma ?? 1.0,
          duration: 2.0
        });
      }
    }
    return actionType;
  }

  reset() {
    super.reset?.();
    for (let i = 0; i < this.activeBubbles.length; i++) {
      this._recycleBubble(this.activeBubbles[i]);
    }
    this.activeBubbles.length = 0;
    audio.voices?.hushAll();
    this.banterQueue.length = 0;
    this.speakerCooldowns.clear();
    this.cooldownExpiries.clear();
    this._bossLineCooldowns = new WeakMap();
    this._knownBosses.length = 0;
    this.bossRefs = null;
    this.combatIntensity = null;
    this.fightSize = 0;
    this.bossFight = false;
    this._lastFightLineAt = -Infinity;
    this._fightLines.clear();
    this.soundTriggered.length = 0;
    if (speech2d && speech2d !== this && Array.isArray(speech2d.bubbles)) {
      speech2d.bubbles.length = 0;
    }
  }

  getActiveBubbles() {
    return this.activeBubbles;
  }

  getBanterQueue() {
    return this.banterQueue;
  }
}

// Singleton Export
export const speech3d = new SpeechBubbleManager3D();
export const speech = speech3d;
export { SpeechBubbleManager3D as Speech3DManager };

// Bridge the 2D speech singleton in 3D runtime:
if (speech2d && typeof speech2d.spawnBubble === 'function') {
  speech2d.spawnBubble = (x, y, text, speakerType, duration, options) => {
    return speech3d.spawnBubble(x, y, text, speakerType, duration, options);
  };
  speech2d.shout = (x, y, category, subKey, duration, options) => {
    return speech3d.shout(x, y, category, subKey, duration, options);
  };
  speech2d.shoutBoss = (x, y, bossName, eventName, duration, options) => {
    return speech3d.shoutBoss(x, y, bossName, eventName, duration, options);
  };
  speech2d.reset = () => speech3d.reset();
  speech2d.update = (dt, player) => speech3d.update(dt, player);
  speech2d.draw = (ctx, cam, w, h, cam3d) => speech3d.draw(ctx, cam, w, h, cam3d);
  try {
    Object.defineProperty(speech2d, 'bubbles', {
      get: () => speech3d.activeBubbles,
      set: (v) => { speech3d.activeBubbles = v; },
      configurable: true
    });
  } catch (err) {
    // Ignore if not reconfigurable
  }
}

export default speech3d;
