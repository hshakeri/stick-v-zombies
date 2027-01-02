// ============================================================================
// The difficulty dial, shared by both editions: Story, Normal or Hard.
//
// It changes how much a fight asks at once, never what a fight is: the same
// enemies, moves, stars and story on every setting. Fighting code reads
// difficulty() when it needs a number, so a change from the pause menu counts
// from the next attack on.
//
//   attackers  ordinary enemies that may wind up or strike at the same time
//   damage     share of an enemy hit the player takes
//   tell       length of an ordinary enemy's warning (never under MIN_TELL)
//   rest       wait between one enemy's attacks
// ============================================================================
export const DIFFICULTY_SETTING = 'difficulty';
export const STORY_OFFER_SETTING = 'storyOffered';
/** No setting shortens a warning below this: a quarter second to react, and a frame or two to spare. */
export const MIN_TELL = 0.29;
/** Losses on one stage before Story is offered, once. */
export const STORY_OFFER_LOSSES = 3;

export const DIFFICULTIES = Object.freeze({
  story: Object.freeze({ id: 'story', label: 'Story', note: 'One attacker at a time, softer hits.', attackers: 1, damage: 0.5, tell: 1.3, rest: 1.6 }),
  normal: Object.freeze({ id: 'normal', label: 'Normal', note: 'Two attackers at a time.', attackers: 2, damage: 1, tell: 1, rest: 1 }),
  hard: Object.freeze({ id: 'hard', label: 'Hard', note: 'Three attackers, quicker warnings, harder hits.', attackers: 3, damage: 1.4, tell: 0.8, rest: 0.75 })
});

let current = DIFFICULTIES.normal;
/** The same settings with a friend there: one more may attack at a time, so nobody stands about. */
const WITH_A_FRIEND = Object.freeze(Object.fromEntries(Object.entries(DIFFICULTIES).map(([id, d]) => [id, Object.freeze({ ...d, attackers: d.attackers + 1 })])));
let friend = false;

export function difficulty() {
  return friend ? WITH_A_FRIEND[current.id] : current;
}

export function setCompany(on) {
  friend = on === true;
}

/** Turns the dial; anything unknown means Normal. */
export function setDifficulty(id) {
  current = Object.hasOwn(DIFFICULTIES, id) ? DIFFICULTIES[id] : DIFFICULTIES.normal;
  return current;
}

/** A warning's length on the current setting. */
export function tellTime(seconds) {
  return Math.max(MIN_TELL, seconds * current.tell);
}

/**
 * Counts losses per stage and says when to offer Story: after STORY_OFFER_LOSSES
 * losses on one stage, once per stage ever, and never to someone already on it.
 */
export class StoryOffer {
  constructor(save = null) {
    this.save = save;
    this.losses = new Map();
    const past = save?.getSetting?.(STORY_OFFER_SETTING, null);
    this.offered = new Set(Array.isArray(past) ? past.filter(Number.isFinite) : []);
  }

  /** A loss on `stage`; true when this is the moment to offer Story. */
  lost(stage) {
    const n = (this.losses.get(stage) || 0) + 1;
    this.losses.set(stage, n);
    if (n < STORY_OFFER_LOSSES || current.id === 'story' || this.offered.has(stage)) return false;
    this.offered.add(stage);
    this.save?.setSetting?.(STORY_OFFER_SETTING, [...this.offered]);
    return true;
  }
}
