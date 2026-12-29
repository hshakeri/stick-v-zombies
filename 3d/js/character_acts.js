// ============================================================================
// What the cast does when nothing is happening. Each friend has one habit,
// played every few seconds while they stand idle. Both editions read the same
// script and pose their own figure from it.
// ============================================================================
import { save } from '../../js/systems/save.js?v=11.2';
import { speech3d } from './speech3d.js?v=12.3';

export const LAST_STAGE = 34;
/** The pencil Orange carries turns gold once the drawing is finished. */
export const isDrawingFinished = () => (save.data?.highestStageCleared | 0) >= LAST_STAGE;

// act: the habit   every: seconds between two of them   lasts: seconds it takes
export const HABITS = Object.freeze({
  orange: { act: 'look', every: 6.5, lasts: 1.9 },
  red: { act: 'jab', every: 4.6, lasts: 1.1 },
  blue: { act: 'sip', every: 7, lasts: 1.7 },
  yellow: { act: 'goggles', every: 6.2, lasts: 1.8 },
  green: { act: 'nod', every: 1, lasts: 1 },
  purple: { act: 'scarf', every: 6.8, lasts: 1.3 },
  chosen: { act: 'fold', every: 1, lasts: 1 },
  king: { act: 'look', every: 7.5, lasts: 2.4 }
});
const STILL = Object.freeze({ act: '', u: 0, k: 0 });
const now = { act: '', u: 0, k: 0 };

/** The habit `id` is in the middle of at time `t`: { act, u: progress 0..1, k: strength 0..1 }. */
export function habitAt(id, t) {
  const habit = HABITS[id];
  if (!habit) return STILL;
  const into = ((t % habit.every) + habit.every) % habit.every - (habit.every - habit.lasts);
  if (into < 0) return STILL;
  now.act = habit.act;
  now.u = into / habit.lasts;
  now.k = habit.every === habit.lasts ? 1 : Math.min(1, Math.sin(Math.PI * now.u) * 1.8);
  return now;
}

/** How far the mouth is open. The hero and player 2 are looked up by who they are, friends by name. */
export const mouthOf = (id, entity) => speech3d.mouthOpen(id, entity);
/** Whether they are in the middle of a line, pauses included. */
export function isSpeaking(id, entity) {
  for (const b of speech3d.activeBubbles) {
    if (!b.callIn && b.plan && b.elapsed <= b.plan.end && (entity ? b.anchor === entity : b.key === id)) return true;
  }
  return false;
}
