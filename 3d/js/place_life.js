// What moves in our own places because of the fight: the locks of the vault, the wind over
// the paper sky, the stars of the quilt, the paint in the village. Both editions step it with the stage and read it.
import { waves } from '../../js/systems/waves.js?v=12.3';
import { village } from './place_props.js?v=1.3';
import { stageRules } from './stage_rules.js?v=2.3';

export const STAR_GAP = 186;   // px between two stars of the quilt
const STARS = 12;              // to each side of the middle one
const NOISY = new Set(['drawing_vault', 'updraft', 'hushabye_city', 'pencil_village']);

export const placeLife = {
  locks: 0,      // of twelve
  turn: 0,       // the bolts of the round door
  wind: 0.15,    // -1 to 1
  spin: 0,       // the pinwheels
  stars: new Float32Array(STARS * 2 + 1),
  paint: 0.38,   // how much of the village is coloured in, 0 to 1
  _stage: 0,
  _most: 0,
  _time: 0,

  reset(stage = 0) {
    this.locks = 0;
    this.turn = 0;
    this.wind = 0.15;
    this.spin = 0;
    this.stars.fill(0);
    this.setPaint(0.38);
    this._stage = stage;
    this._most = 0;
    this._time = 0;
  },

  setPaint(k) {
    this.paint = k;
    village.edge = k > 0.99 ? 6000 : -760 + k * 2160; // done: far past the end of the stage
  },

  /** How bright the star nearest to x is, 0 to 1. */
  star(i) {
    return i < -STARS || i > STARS ? 0 : this.stars[i + STARS];
  },
  noise(x, loud) {
    const i = Math.round(x / STAR_GAP) + STARS;
    if (i >= 0 && i < this.stars.length && this.stars[i] < loud) this.stars[i] = loud;
  },
  hear(z) {
    if (!z || z.isDead) return;
    if (z.isHurt || /attack|slam|sonic|active|slash/.test(z.pose || z.state || '')) this.noise(z.x, 1);
    else if (Math.abs(z.vx || 0) > 90 && z.isGrounded !== false) this.noise(z.x, 0.5);
  },

  step(dt, stages, player) {
    const theme = stages?.theme;
    if (!NOISY.has(theme)) return;
    if (this._stage !== stages.currentStage || stages.stageTime < this._time) this.reset(stages.currentStage);
    this._time = stages.stageTime;
    if (theme === 'drawing_vault') {
      const left = waves.zombies.length + waves.spawnQueue.length;
      if (left > this._most) this._most = left;
      const open = stages.isObjectiveComplete ? 12 : (this._most ? Math.min(11, Math.floor(12 * (1 - left / this._most))) : 0);
      if (open > this.locks) this.locks = open;
      const want = (this.locks * Math.PI) / 6;
      this.turn += (want - this.turn) * Math.min(1, dt * 3);
    } else if (theme === 'updraft') {
      const s = stageRules.rule && stageRules.s;
      const want = s?.state === 'blow' ? s.dir : (s?.state === 'warn' ? s.dir * 0.4 : 0.15);
      this.wind += (want - this.wind) * Math.min(1, dt * 4);
      this.spin += dt * this.wind * 9;
    } else if (theme === 'pencil_village') {
      // The rule of the stage: three houses, drawn back a piece at a time (rule_book.js)
      const drawn = stageRules.rule ? stageRules.goal || 0 : 0.6;
      const want = stages.isObjectiveComplete ? 1 : Math.max(0.05, Math.min(0.9, (drawn - 0.3) / 0.7));
      this.setPaint(this.paint + (want - this.paint) * Math.min(1, dt * 1.8));
    } else {
      for (let i = 0; i < this.stars.length; i++) this.stars[i] = Math.max(0, this.stars[i] - dt * 1.3);
      this.hear(player);
      for (let i = 0; i < waves.zombies.length; i++) this.hear(waves.zombies[i]);
    }
  }
};
