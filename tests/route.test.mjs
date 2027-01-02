import { LESSON_SETTING, firstLesson } from '../3d/js/first_lesson.js?v=1.8';
import assert from 'node:assert/strict';
import test from 'node:test';
import { SaveSystem } from '../js/systems/save.js?v=12.4';
import { CAMPAIGN_BEATS_3D } from '../3d/js/campaign3d.js?v=14.8';
import { MegaFeaturesController } from '../3d/js/gameplay_features.js?v=18.5';
import { CHAPTERS, ROUTE, chapterCleared, earnedMask, entry, recordClear, totalStars } from '../3d/js/route.js?v=1.9';
import { CampaignRoute, showBriefing } from '../3d/js/route_ui.js?v=3.4';
import { PlayerSettings } from '../3d/js/player_settings.js?v=1.8';
import { chapterArt } from '../3d/js/route_art.js?v=1.0';
import { arenaCounts } from '../3d/js/world_play.js?v=2.7';
import { scoreForStage } from '../3d/js/score.js?v=1.1';

const perfect = { damage: 0, time: 10, combo: 20, dodge: 3, toy: 1, variety: 8, answers: 9, arena: 9, lured: 3, endings: 1 };

test('the seven chapters cover every campaign stage once, including the finale', () => {
  const save = new SaveSystem(null);
  assert.equal(ROUTE.length, Object.keys(CAMPAIGN_BEATS_3D).length);
  assert.equal(new Set(ROUTE.map(s => s.story)).size, 34);
  const art = new Set();
  for (const scene of ROUTE) {
    const c = CHAPTERS[scene.chapter - 1];
    assert.ok(scene.stage >= c.start && scene.stage <= c.end);
    assert.ok(scene.tip && CAMPAIGN_BEATS_3D[scene.stage].mission && scoreForStage(scene.stage));
    const landscape = chapterArt(scene.chapter);
    assert.match(landscape, /<svg/);
    assert.doesNotMatch(landscape, /<script|<image|<foreignObject/i);
    art.add(landscape);
    assert.equal(earnedMask(scene, perfect), 7);
    assert.equal(earnedMask(scene, { damage: 100, time: 100, combo: 0, dodge: 0, toy: 0 }), 1);
    const result = recordClear(save, scene, perfect, 'S');
    assert.equal(result.unlocked, scene.stage === c.end);
  }
  assert.equal(art.size, 7);
  assert.equal(totalStars(save.data), 102);
  assert.equal(save.data.highestStageCleared, 34);
  assert.equal(save.data.settings.trailInk, 1, 'new unlocks leave the selected ink alone');
});

test('complementary runs keep earned stars and independent records across a reload', () => {
  let raw = JSON.stringify({ version: 1, settings: { audio: false }, checkpoint: { stage: 21 }, best: { stageRanks: { 1: 'A' } } });
  const storage = { getItem: () => raw, setItem: (_, value) => { raw = value; } };
  const save = new SaveSystem(storage);
  const scene = ROUTE[0];
  const a = recordClear(save, scene, { ...perfect, damage: 12, time: 13 }, 'B');
  assert.equal(a.added, 3);
  const b = recordClear(save, scene, { ...perfect, combo: 3 }, 'S');
  assert.equal(b.added, 4);
  assert.ok(b.faster);
  const c = recordClear(save, scene, { ...perfect, time: 16 }, 'C');
  assert.equal(c.added, 0);
  assert.equal(c.faster, false);
  const restored = new SaveSystem(storage);
  assert.deepEqual(entry(restored.data, 1), { mask: 7, ms: 10000, combo: 20 });
  assert.equal(restored.data.best.stageRanks[1], 'S');
  assert.equal(restored.data.checkpoint.stage, 21);
  assert.equal(restored.data.settings.audio, false);
  assert.equal(chapterCleared(restored.data, 1), false);
  assert.equal(totalStars(restored.data), 3);
});

function setup(stage) {
  const save = new SaveSystem(null);
  const music = { setStage(value) { this.value = value; } };
  const mega = new MegaFeaturesController();
  const manager = { currentStage: stage, isObjectiveComplete: false, isTrophyRoom: false, exitDoor: { isOpen: false } };
  const game = { stageManager: manager, player: { stageDamageTaken: 0, isDead: false } };
  const route = new CampaignRoute(game, mega, save, music);
  manager.route = route;
  return { game, manager, save, mega, route, music };
}

test('the opening follows the current device and remaps without restarting or replacing later hints', t => {
  const previous = globalThis.document;
  t.after(() => { if (previous) globalThis.document = previous; else delete globalThis.document; });
  const lesson = {}, clue = {};
  const nodes = { 'mission-strip': { classList: { add() {} } }, 'mission-lesson': lesson, 'mission-clue': clue };
  globalThis.document = { getElementById: id => nodes[id] };
  for (const edition of ['2d', '3d']) {
    const { game, save, route } = setup(1);
    const input = { lastDevice: 'keyboard' };
    game.route = route;
    const settings = game.playerSettings = new PlayerSettings({ input, save, edition });
    showBriefing(game, 1, '', edition === '3d');
    assert.equal(lesson.textContent, '', 'a first visit gets the lesson: the strip only tells the story');
    assert.equal(firstLesson.on, true);
    save.setSetting(LESSON_SETTING, true);
    showBriefing(game, 1, '', edition === '3d');
    assert.equal(firstLesson.on, false);
    assert.match(lesson.textContent, edition === '3d' ? /WASD/ : /A\/D/);
    assert.match(lesson.textContent, /Space jumps.*Q strikes.*Shift rolls/);
    assert.equal(clue.textContent, ROUTE[0].story);
    game.missionStripTimer = 1;
    settings.bindKey('jump', 'KeyQ');
    settings.bindKey('weapon', 'ShiftLeft');
    route.track(0);
    assert.match(lesson.textContent, /Q jumps.*J strikes.*Right Shift rolls/);
    settings.bindKey('attack', 'KeyU');
    settings.bindKey('roll', 'KeyI');
    input.lastDevice = 'touch';
    route.track(0);
    assert.match(lesson.textContent, /stick.*Hit.*Jump.*Roll/);
    save.setSetting('touchMove', 'arrows');
    route.track(0);
    assert.match(lesson.textContent, /Arrows.*Hit.*Jump.*Roll/);
    input.lastDevice = 'gamepad';
    route.track(0);
    assert.match(lesson.textContent, /Stick.*bottom jumps.*left hits.*right rolls/);
    input.lastDevice = 'keyboard';
    route.track(0);
    assert.match(lesson.textContent, /Q jumps.*U strikes.*I rolls/);
    assert.equal(game.missionStripTimer, 1);

    recordClear(save, ROUTE[0], perfect, 'S');
    showBriefing(game, 1, '', edition === '3d');
    assert.match(clue.textContent, /◇ Encore/);
    for (const stage of [1, 5, 7, 9, 23]) {
      showBriefing(game, stage, 'RETRY', edition === '3d');
      input.lastDevice = 'touch';
      route.track(0);
      assert.equal(clue.textContent, ROUTE[stage - 1].tip);
      assert.ok(lesson.textContent.includes(ROUTE[stage - 1].goals[0].label));
    }
  }
});

test('replaying an earlier map stage protects Continue but leaves retry and later advances available', () => {
  const { route, save } = setup(2);
  save.data.checkpoint = { stage: 23 };
  route.newRun({ stage: 2, fromMap: true });
  assert.ok(route.protects(2));
  assert.ok(route.protects(23));
  assert.equal(route.protects(24), false);
  assert.equal(route.protects(1), false);
  route.newRun({ stage: 2, fromMap: true });
  route.newRun();
  assert.equal(route.protects(1), false);
});

test('side modes never replace Continue even after disabling creative, retrying or jumping', () => {
  const { route, save, manager, mega } = setup(5);
  save.data.checkpoint = { stage: 17 };
  for (const options of [{ creative: true }, { secretBoss: true }, { suppressModeReset: true }]) {
    route.newRun(options);
    assert.ok(route.protects(5), '2D takes a checkpoint before resetting the stage state');
    route.begin(false);
    assert.ok(route.protects(34), '3D takes a checkpoint after resetting the stage state');
    assert.equal(route.active, false);
  }
  route.newRun();
  route.begin(false);
  assert.equal(route.active, true);
  route.enterSideMode();
  mega.perkPickerOpen = true;
  manager.currentStage++;
  route.begin(false);
  assert.equal(mega.perkPickerOpen, false);
  assert.equal(route.active, false);
  assert.ok(route.protects(6));
  route.newRun({ fromCheckpoint: true });
  route.begin(false);
  assert.equal(route.active, true);
  assert.equal(route.protects(17), false);
});

test('a clear is recorded exactly once, using stage-local dodges, before walking to the exit', () => {
  const { game, manager, save, mega, route, music } = setup(4);
  mega.perfectDodgeCount = 7;
  route.begin(false);
  assert.equal(music.value, 4);
  route.finish(4, 'S', 99);
  assert.equal(totalStars(save.data), 0, 'no free award on stage entry');
  manager.exitDoor.isOpen = manager.isObjectiveComplete = true;
  mega.stageElapsed = 12;
  arenaCounts.kills += 2; // the stage's other star
  mega.updateGameModes(0.1, manager, {}, game.player, 0, null);
  assert.equal(entry(save.data, 4).mask, 5, 'earlier dodges do not count');
  assert.equal(entry(save.data, 4).ms, 12100);
  mega.perfectDodgeCount++;
  route.finish(4, 'S', 99);
  assert.equal(entry(save.data, 4).mask, 5);
  route.begin(false);
  mega.perfectDodgeCount++;
  route.finish(4, 'S', 10);
  assert.equal(entry(save.data, 4).mask, 7);
  assert.equal(chapterCleared(save.data, 1), false, 'jumping over stages awards no skipped stars');
});

test('no stars for sandboxes, a canceled run, side modes, a double KO or a trophy visit', () => {
  const { game, manager, save, mega, route, music } = setup(34);
  manager.isObjectiveComplete = true;
  for (const mode of ['endless', 'versus', 'boss_rush']) {
    mega.mode = mode;
    route.begin(false);
    route.finish(34, 'S', 40);
    assert.equal(music.value, 0);
  }
  mega.mode = 'campaign';
  route.newRun();
  route.begin(true);
  route.finish(34, 'S', 40);
  route.newRun();
  route.begin(false);
  route.stop();
  route.finish(34, 'S', 40);
  route.begin(false);
  game.player.isDead = true;
  route.finish(34, 'S', 40);
  game.player.isDead = false;
  manager.isTrophyRoom = true;
  route.begin(false);
  route.finish(34, 'S', 40);
  assert.equal(music.value, 35);
  assert.equal(totalStars(save.data), 0);
});

test('toy challenges have a real interactable in each edition and reset on replay', () => {
  for (const is3D of [false, true]) {
    const mega = new MegaFeaturesController({ is3D });
    for (const [stage, theme] of [[25,'pencil_village'], [27,'the_sift'], [28,'video_studio'], [30,'music_player'], [31,'slides']]) {
      if (stage !== 28 && stage !== 31) assert.equal(ROUTE[stage - 1].goals[0].type, 'toy');
      mega.spawnStageToys({ theme }, 0);
      const toy = mega.stageToys.find(t => t.kind === 'wagon' || t.kind.startsWith('app_'));
      assert.ok(toy);
      assert.equal(mega.stageToyUsed, false);
      assert.equal(mega.triggerStageToy(toy, { facing: 1 }, [], null), true);
      assert.equal(mega.stageToyUsed, true);
      mega.spawnStageToys({ theme }, 0);
      assert.equal(mega.stageToyUsed, false);
    }
  }
});
