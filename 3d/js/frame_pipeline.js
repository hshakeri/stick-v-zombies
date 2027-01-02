// ============================================================================
// The per-frame steps both editions share, in one place.
//
// A frame in either edition runs:
//   1. beginFrame: camera, combo cam, music and juice sensing, the pencil, the
//      world time scale (hitstop, combo-cam and drawing slow motion), the HUD timer and the
//      mission strip. Returns simDt, the world's time step this frame.
//   2. The edition's own player and enemy physics (2D lanes, or 3D depth
//      lanes and voids): these really differ and stay in each edition.
//   3. updateWorld: the stage (its hazards and exit), projectiles, allies,
//      the mega features (ally synergies, stage toys, loot, player 2, game
//      modes), combat and particles.
//   4. The edition's own extras (speech, weapon pickups).
//
// Before this module the two editions each carried a copy of steps 1 and 3,
// and the copies had drifted: 3D ignored the system "reduce motion" setting
// for the combo cam, and an error in any one 3D subsystem dropped the rest of
// that frame. Each subsystem now runs on its own guard in both editions: an
// error is logged once per message and the rest of the frame still runs.
// ============================================================================
import { firstLesson } from './first_lesson.js?v=1.7';
import { audio } from '../../js/engine/audio.js?v=12.3';
import { particles } from '../../js/engine/particles.js?v=12.3';
import { combat } from '../../js/systems/combat.js?v=12.3';
import { allies } from '../../js/entities/allies.js?v=12.3';
import { projectiles } from '../../js/entities/projectiles.js?v=12.3';
import { waves } from '../../js/systems/waves.js?v=12.3';
import { HITSTOP_TIME_SCALE } from './game_feel.js?v=4.5';
import { placeLife } from './place_life.js?v=2.0';
import { stepWorldPlay } from './world_play.js?v=2.6';
import { senseCombatMusic } from './music_director.js?v=1.7';
import { stepArsenal } from './arsenal.js?v=2.4';
import { stageLog } from './choices.js?v=2.4';
import { bossActs } from './boss_acts.js?v=2.4';
import { stepRoom } from './room_shapes.js?v=1.5';
import { stageRules } from './stage_rules.js?v=2.3';
import { secretHunt } from './trophies.js?v=1.4';
import { finale } from './finale.js?v=1.4';
import { input } from '../../js/engine/input.js?v=12.3';
import { outline } from './outline.js?v=2.3';
import { stepFoes } from './new_foes.js?v=2.3';
import { syncRuleChip } from './stage_rules_art.js?v=2.3';
import { syncBossBar } from './boss_acts_art.js?v=2.4';
import { pencil, syncPencilHud } from './pencil.js?v=2.5';
import { senseCombatJuice } from './combat_juice.js?v=3.5';

/**
 * Runs fn; logs a throw as "<label> error:" (once per distinct message per
 * `seen` set) instead of letting one subsystem stop the whole frame.
 */
export function guardStep(label, fn, seen = null) {
  try {
    return fn();
  } catch (err) {
    const key = `${label}:${err?.message ?? err}`;
    if (!seen || !seen.has(key)) {
      seen?.add(key);
      console.error(`${label} error:`, err);
    }
    return undefined;
  }
}

/**
 * Step 1. `frame` = { game (hudSyncTimer, updateMissionStrip), camera, comboCam,
 * musicDirector, juice, player, mega }. Returns simDt.
 */
export function beginFrame(frame, dt) {
  const { game, camera, comboCam, player, mega } = frame;
  // Two players, one screen: both stay in it.
  camera.partner = mega?.p2?.active ? mega.p2 : null;
  allies.guest = mega?.team?.guest(player) || null; // enemies go for player 2 as well
  camera.update(dt, player, waves.zombies.length);
  if (comboCam) {
    // The system "reduce motion" setting lowers camera.motionScale; Reduced Effects does too.
    comboCam.reducedMotion = particles.reducedEffects === true || camera.motionScale < 0.5;
    // With two at the screen nobody's finisher may slow the other one down.
    comboCam.blocked = mega?.mode === 'versus' || mega?.p2?.active === true;
    comboCam.update(dt, frame.stageManager);
  }
  if (player) audio.view = { x: player.x, half: 640 }; // effects come from their side of the screen
  senseCombatMusic(frame.musicDirector, dt, player, waves, combat, comboCam?.isActive === true);
  senseCombatJuice(frame.juice, dt, player);
  pencil.sense(dt, frame); // the block button; the world slows while a line is drawn
  syncPencilHud();
  syncBossBar();
  syncRuleChip();
  const simDt = (camera.isHitstopped() ? dt * HITSTOP_TIME_SCALE : dt) * (comboCam?.timeScale ?? 1) * pencil.timeScale;
  game.hudSyncTimer += dt; // real time: the HUD keeps refreshing through slow motion
  game.updateMissionStrip(simDt);
  return simDt;
}

/**
 * Step 3. `frame` as for beginFrame plus { stageManager, groundY }; `opts`:
 *   hostileTargets,
 *   setPhase(name|null): where the edition records which system is dealing damage,
 *   onStageExit(nextStage), onMonument(monument) (a stage toy that jumps to a
 *   stage), jumpToStage(stage, opts), onOfferPerks(perks),
 *   onFireworkRain(x), beforeProjectiles() (e.g. player shots lighting fireworks),
 *   creative: true in the sandbox, where the whole squad is on call,
 *   seen: a Set that keeps repeated errors from flooding the console.
 */
export function updateWorld(frame, simDt, opts) {
  const { camera, player, mega, stageManager, groundY } = frame;
  const { hostileTargets, setPhase = () => {}, seen = null } = opts;
  // Whoever is up: player 1, or player 2 while player 1 is down. The other one is the friend.
  const lead = mega?.team?.lead(player) ?? player;
  const friend = mega?.p2?.active && lead === player && !mega.p2.isDead ? mega.p2 : null;

  guardStep('Stage update', () => {
    setPhase('stage_hazards');
    try {
      // With a goal unmet the stage does not get to see that the room is empty.
      // On a page of the day the exit leads to the next stage of the page (daily.js).
      const exit = mega?.daily?.active ? () => mega.daily.next() : opts.onStageExit;
      stageManager.friend = friend;
      stageManager.update(simDt, lead, stageRules.open ? waves : null, exit, camera);
    } finally {
      setPhase(null);
    }
  }, seen);

  guardStep('Pencil', () => pencil.step(simDt, { player, zombies: waves.zombies, stageManager }), seen);
  guardStep('Stage log', () => stageLog.step(simDt, { player, zombies: waves.zombies, stageManager, mega, allies }), seen);
  guardStep('First lesson', () => firstLesson.step(simDt, { player, zombies: waves.zombies, stageManager, mega, creative: opts.creative === true }), seen);
  if (firstLesson.busy) {
    if (stageRules.rule) stageRules.reset(); // it has not begun yet
  } else guardStep('Stage rule', () => stageRules.step(mega?.videoPauseTimer > 0 ? 0 : simDt, { player: lead, friend, zombies: waves.zombies, stageManager, groundY, camera, mega, creative: opts.creative === true }), seen);
  guardStep('Something to find', () => secretHunt.step(simDt, { player, zombies: waves.zombies, stageManager, groundY, mega, creative: opts.creative === true, queue: waves.spawnQueue.length }), seen);
  guardStep('Finale', () => finale.step(simDt, { player, stageManager, camera, groundY }), seen);
  guardStep('New foes', () => stepFoes(simDt, { player, zombies: waves.zombies, stageManager }), seen);
  guardStep('Daily page', () => mega?.daily?.step(simDt, { player, stageManager }), seen);
  guardStep('Outline', () => outline.step(simDt, player), seen);
  guardStep('Arsenal', () => stepArsenal(simDt, waves.zombies), seen);
  bossActs.friend = friend;
  guardStep('Boss acts', () => bossActs.step(simDt, { player: lead, zombies: waves.zombies, stageManager, groundY, camera, mega, creative: opts.creative === true }), seen);
  if (!(mega?.videoPauseTimer > 0)) guardStep('World play', () => stepWorldPlay(simDt, { player, zombies: waves.zombies, stageManager }), seen);
  guardStep('Places', () => placeLife.step(simDt, stageManager, player), seen);

  if (opts.beforeProjectiles) guardStep('Projectile strikes', opts.beforeProjectiles, seen);
  guardStep('Projectiles update', () => {
    setPhase('projectiles');
    try {
      projectiles.update(simDt, groundY, hostileTargets, lead, camera, allies.getCombatTargets?.() || []);
    } finally {
      setPhase(null);
    }
  }, seen);

  guardStep('Allies update', () => allies.update(simDt, groundY, hostileTargets, player, camera), seen);

  if (mega) {
    guardStep('Mega features update', () => {
      mega.updateAllySynergies(simDt, allies, player, hostileTargets, camera, groundY);
      if (stageManager?.isTrophyRoom && mega.nearbyTrophyBoss && input.actions.blockPressed) player._trophyRematchTriggered = true; // whatever the button is called on this device
      mega.updateStageToys(simDt, player, hostileTargets, camera, stageManager, groundY, opts.onMonument);
      mega.updateLootDrops(simDt, player, waves.zombies, allies, groundY, camera);
      mega.updateP2(simDt, player, waves.zombies, groundY, camera, waves.spawnQueue.length);
      mega.updateGameModes(simDt, stageManager, waves, player, groundY, camera, {
        allies,
        creative: opts.creative === true,
        jumpToStage: opts.jumpToStage,
        onOfferPerks: opts.onOfferPerks,
        onFireworkRain: opts.onFireworkRain
      });
    }, seen);
    // Player 2's pressed keys are cleared even when a game mode threw.
    guardStep('End of a mode', () => mega.ends?.step(simDt), seen);
    guardStep('Player 2 input', () => mega.endP2Frame(), seen);
  }

  guardStep('Room shape', () => stepRoom(simDt, { player: lead, friend, zombies: waves.zombies, stageManager, groundY, camera, creative: opts.creative === true, drops: mega?.lootDrops }), seen);
  guardStep('Combat update', () => combat.update(simDt, player), seen);
  guardStep('Particles update', () => particles.update(simDt), seen);
}
