// Both editions play the same campaign recipes. The first enemy of a lesson
// gets a head start so its silhouette and movement are easy to pick out.
// Each number is the delay in seconds AFTER an arrival within one pack.
const lesson = [1.25, 0.48, 0.30, 0.22];
const build = [0.75, 0.47, 0.28, 0.19];
const pairs = [0.19, 0.92, 0.19, 0.52];
const march = [0.42, 0.42, 0.42, 0.42];
const rush = [0.18, 0.18, 0.18, 0.18];
const echo = [0.62, 0.19, 0.62, 0.19];
const drop = [1, 0.50, 0.25, 0.25];

// One rhythm per pack. Boss waves, including reinforcements, use their
// original choreography. Endless and creative spawns bypass this entirely.
const stages = {
  // First teach closing distance, then a dash, a ranged threat and armour.
  1: [lesson, march],
  2: [lesson, build],
  3: [lesson, pairs, build],
  4: [build, lesson, lesson],

  // A reset after the crash. Give the first exploder a clear entrance.
  6: [march, lesson, pairs],
  7: [pairs, build, march],
  8: [echo, pairs, echo, pairs],
  9: [rush, build, rush, rush],

  // Introduce the blink and the shield before the crowded gateway.
  12: [lesson, lesson, pairs],
  13: [pairs, echo, build, march],
  14: [echo, rush, pairs, rush],

  // Break up the run of bosses with room to explore new terrain.
  18: [lesson, march, build, pairs],
  20: [build, lesson, echo],
  23: [lesson, pairs, build, pairs],
  24: [march, drop, rush, march, echo],
  25: [march, build, pairs, rush],
  27: [echo, pairs, echo, rush],

  // Streaming speeds up, tabs open in pairs, the bass halves its interval.
  // The perimeter patrol assembles before the last push through the gates.
  28: [build, march, pairs, rush],
  29: [pairs, echo, pairs, echo],
  30: [drop, drop, drop, drop],
  31: [march, march, echo, pairs],
  32: [build, pairs, march, echo]
};

// A kind's first pack: it comes in alone, and the pack waits while the player
// learns its answer (fight_questions.js). Marked here so endless waves and
// creative spawns never stop to teach.
const lessons = {
  2: ['crawler', 'runner'], 3: ['spitter'], 4: ['shieldbearer', 'brute'], 6: ['boom_bug'], 12: ['stalker', 'doorman'],
  20: ['smudge'], 27: ['copycat']
};
const taught = new WeakSet();
export const isLesson = entry => taught.has(entry);

function markLessons(stage, queue) {
  for (const type of lessons[stage] || []) {
    const lead = queue.find((entry, i) => entry.type === type && entry.packIndex !== queue[i - 1]?.packIndex);
    if (lead) taught.add(lead);
  }
}

export function paceEncounter(stage, queue) {
  const plan = stages[stage];
  if (queue) markLessons(stage, queue);
  if (!plan || !queue?.length) return;
  let slot = 0;
  for (let i = 0; i < queue.length - 1; i++) {
    const entry = queue[i];
    if (entry.packIndex !== queue[i + 1].packIndex) {
      // Preserve the authored gap and the director's wait for a thinner crowd.
      slot = 0;
      continue;
    }
    entry.delay = plan[entry.packIndex]?.[slot++] ?? entry.delay;
  }
}
