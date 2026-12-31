// The expanded campaign is shared by the two editions. The original 18-stage
// game and its archived releases keep their own progression.
export const CHAPTERS = [
  { start: 1, end: 5, name: 'The missing frame', color: '#58d9ff', ink: 'Sky' },
  { start: 6, end: 10, name: 'Undelete', color: '#53efa6', ink: 'Mint' },
  { start: 11, end: 14, name: 'The counterfeit king', color: '#b09bff', ink: 'Lilac' },
  { start: 15, end: 18, name: 'The golden door', color: '#ffc654', ink: 'Amber' },
  { start: 19, end: 23, name: 'The quiet side', color: '#70e8fc', ink: 'Frost' },
  { start: 24, end: 27, name: 'Echoes in the sand', color: '#ff987a', ink: 'Coral' },
  { start: 28, end: 34, name: 'The last edit', color: '#ff6882', ink: 'Cherry' }
];

// What a star asks for is a choice made in the fight: mashing alone earns few of them (tests/choices.test.mjs).
const mix = target => ({ type: 'variety', target, label: 'Land ' + target + ' kinds of move' });
const answer = target => ({ type: 'answers', target, label: target === 1 ? 'Give a right answer' : 'Give ' + target + ' right answers' });
const arena = target => ({ type: 'arena', target, label: 'Let the arena knock out ' + target });
const lure = target => ({ type: 'lured', target, label: target === 1 ? 'Make it hit itself' : 'Make it hit itself ' + target + ' times' });
const ending = () => ({ type: 'endings', target: 1, label: 'Give the perfect last blow' });
const dodge = target => ({ type: 'dodge', target, label: target === 1 ? 'Perfect dodge' : target + ' perfect dodges' });
const time = target => ({ type: 'time', target, label: 'Clear in ' + target + 's' });
const guard = target => ({ type: 'damage', target, label: target ? 'Lose at most ' + target + ' HP' : 'Take no damage' });
const toy = label => ({ type: 'toy', target: 1, label });

// A short scene on entry, a practical second-try hint, and two optional stars.
// The first star is always a clear. Each star can be earned on a different run.
const scenes = [
  ['Main Desktop', 'Someone stole the last frame. Now the dead keep getting up.', 'Move in close. Punch, kick, swing: use everything, then roll clear.', mix(3), guard(0)],
  ['Animation Timeline', 'One bad frame runs backwards. Follow it to the download folder.', 'Let the runners come to you. Roll through a crawler’s dash.', answer(1), guard(15)],
  ['Downloads', 'The file is called RESTORE.KEY. Someone cut it into three pieces.', 'Close in on spitters first. Step off the acid before it burns.', answer(2), guard(15)],
  ['Firewall', 'The first piece is behind the grid. The alarm already knows your name.', 'Wait for a laser to fade. Roll past the shields.', dodge(1), arena(2)],
  ['Blue Screen', 'A giant hand grips the first piece. Open it.', 'Roll as the fist lands. Strike when it lifts.', ending(), guard(25)],

  ['Recycle Bin', 'One piece safe. In the trash, a deleted sketch is still waving.', 'Back off when a bug swells. Let it burst away from you.', mix(6), guard(15)],
  ['Lava Core', 'The sketch points down. Under the lava, a second cursor moves.', 'Grab the staff near the entrance. Take the ledges over the lava.', dodge(1), arena(2)],
  ['Terminal', 'Two cursors. One keyboard. The other user signs in as H4C3R.', 'Draw the pack away from the laser before you turn to fight.', mix(7), guard(20)],
  ['ViraBot Nexus', 'Every little spider carries the same picture of a lake.', 'Watch for “!” and roll as the runner lunges.', dodge(2), answer(3)],
  ['Showdown Lake', 'The lake reflects a second key piece. Something reaches up first.', 'Save a roll for the beam. Close the gap after it passes.', ending(), guard(30)],

  ['Command Realm', 'The last piece hangs from a crown. The king inside is asking for help.', 'Slip past the staff swing. Counter while the king recovers.', dodge(1), ending()],
  ['Glitch Browser', 'The king is free. The whole key opens a thousand identical tabs.', 'A stalker can blink behind you. Turn when it vanishes.', answer(3), guard(20)],
  ['Cloud Cache', 'Only one tab casts a shadow. It leads to a copy of your desktop.', 'Pull the brutes apart. Keep an open landing spot.', mix(6), guard(20)],
  ['Root Gateway', 'In the copy, H4C3R is rehearsing a new ending.', 'Move past the front line and deal with the spitters first.', dodge(2), arena(3)],

  ['Film Set', 'The new ending has a beret, a fuse and a very short temper.', 'Leave the landing ring early. Strike when he comes down.', lure(2), guard(25)],
  ['Cat Archive', 'A giant paw pins the timeline. The real cat is asleep at home.', 'Roll through the paw sweep. Move off the pounce marker.', ending(), guard(25)],
  ['Lucky Dimension', 'A golden ball falls out of the film. It bounces three times.', 'Count the three bounces. Stand between the landing rings.', lure(2), guard(30)],
  ['Drawing Vault', 'The last bounce cracks a vault full of lost drawings. Your key fits its round door.', 'Cross on the trolley. Leave room to retreat from the hot wax.', mix(6), answer(5)],

  ['The Back Cover', 'The pages run out here. A dragon folded from the torn ones guards a tiny scrap.', 'Move out of the breath trail. Strike on the low pass.', ending(), guard(35)],
  ['The Updraft', 'The scrap is blank. Up here you can hear a tune coming from it.', 'Fight near the middle of the cloud. Save a jump for the return.', answer(6), dodge(2)],
  ['Hushabye City', 'A single note wakes the whole city. A second one wakes its guard.', 'Move across the warning line. Punish the pause after the blast.', dodge(1), lure(2)],
  ['Thyme Garden', 'Every time the tune stops, the old clock takes a step.', 'Face the clock. Strike before you turn away.', ending(), guard(25)],
  ['Ice Caves', 'The last note is frozen in the wall. Inside it, one grain of sand.', 'Let them close in. Roll through the warning twice.', dodge(2), answer(5)],

  ['Desert Pyramid', 'That grain belongs to a drawing of a desert. The ink is still wet.', 'Stay clear of the blue tile. Set off the fireworks from a safe distance.', arena(6), guard(20)],
  ['Half-Drawn Village', 'A village is drawing itself back in, one roof at a time.', 'Face the toy wagon and strike it into the crowd.', toy('Kick the wagon'), mix(7)],
  ['The Spillover', 'The pencil line runs off the edge of the screen. Something pulls from the other end.', 'Watch where the rift opens. Roll as the attacker returns.', ending(), guard(35)],
  ['The Sift', 'The chime plays your tune. For the first time, someone plays it back.', 'Face the Tide Chime and strike it when enemies gather.', toy('Ring the Tide Chime'), arena(9)],

  ['Video Studio', 'Your missing frame just went live. The viewer count is one.', 'Hit Pause to freeze the crowd. Reposition before it thaws.', dodge(2), answer(4)],
  ['Browser Cache', 'The viewer left a tab open. Music leaks through it.', 'Use the tabs to get above a crowd, then drop behind it.', mix(7), guard(25)],
  ['Music Player', 'Under the bass, a voice is counting down to the final edit.', 'Strike Skip with the pack close by. Its pulse stuns nearby enemies.', toy('Hit Skip'), answer(4)],
  ['Slide Deck', 'The last slide shows a tower. Your drawing is on the top floor.', 'Strike Present to sweep the room. Follow the moving edge.', dodge(2), time(24)],
  ['Rocket Corp Gates', 'The countdown stops. Behind the gates, someone is erasing the stairs.', 'Cross after the laser fires. Separate the heavies before attacking.', dodge(2), arena(7)],
  ['The Box', 'Four guards. One locked box. The scratching inside is getting louder.', 'Keep moving along the edge. Single out one guard at a time.', mix(6), guard(40)],
  ['Zero-Day Mainframe', 'H4C3R drew a full stop. Take back the pencil and draw a door.', 'Pass through the gaps in the walls. Save a roll for the final beam.', ending(), guard(40)]
];

export const ROUTE = scenes.map(([name, story, tip, first, second], index) => {
  const stage = index + 1;
  const chapter = CHAPTERS.findIndex(c => stage <= c.end) + 1;
  return { stage, chapter, name, story, tip, goals: [first, second] };
});

export const entry = (data, stage) => data.best?.route?.[stage] || {};
export const stars = mask => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
export const totalStars = data => ROUTE.reduce((n, r) => n + stars(entry(data, r.stage).mask), 0);
export const chapterCleared = (data, chapter) => {
  const c = CHAPTERS[chapter - 1];
  if (!c) return false;
  for (let s = c.start; s <= c.end; s++) if (!(entry(data, s).mask & 1)) return false;
  return true;
};

export function earnedMask(scene, stats) {
  let mask = 1;
  scene.goals.forEach(({ type, target }, i) => {
    const amount = stats[type];
    if (type === 'damage' || type === 'time' ? amount <= target : amount >= target) mask |= 2 << i;
  });
  return mask;
}

/** The most right answers of one kind in a single run, for the results card. */
function bestOf(old, now) {
  const counter = !old || now?.n > old.n ? now : old;
  return counter ? { counter } : {};
}

// Call only on the objective-complete edge, before the walk to the exit.
// No currency or combat power comes from replaying an easy stage.
export function recordClear(save, scene, stats, rank) {
  const data = save.data;
  const { stage, chapter } = scene;
  const old = entry(data, stage);
  const before = chapterCleared(data, chapter);
  const mask = earnedMask(scene, stats);
  const ms = Math.ceil(stats.time * 1000);
  const faster = old.ms > 0 && ms < old.ms;
  const route = data.best.route ??= {};
  route[stage] = {
    mask: (old.mask || 0) | mask,
    ms: !old.ms || faster ? ms : old.ms,
    combo: Math.max(old.combo || 0, stats.combo),
    ...(old.encore || ((old.mask & 1) && stats.encore) ? { encore: true } : {}),
    ...bestOf(old.counter, stats.counter)
  };
  const unlocked = !before && chapterCleared(data, chapter);
  if (unlocked && data.settings.trailInk == null) data.settings.trailInk = chapter;
  save.recordStageRank(stage, rank);
  save.recordStageCleared(stage);
  save.flush();
  return { mask, added: mask & ~old.mask, faster, ms, unlocked, rank };
}
