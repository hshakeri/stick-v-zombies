// Duels, Boss Rush and Endless (3d/js/mode_ends.js): each ends on a page of its own with a
// way back in, both players stay in the picture, and the zombies go for player 2 as well.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFightSim, resetGlobalSystems } from './support/fight-sim.mjs';
import { createCanvasMock } from './support/stub-dom.mjs';
import { allies } from '../js/entities/allies.js?v=12.2';
import { save } from '../js/systems/save.js?v=12.2';
import { waves } from '../js/systems/waves.js?v=12.2';
import { BOSS_RUSH_ROWS } from '../3d/js/boss_registry.js?v=2.4';
import { difficulty } from '../3d/js/difficulty.js?v=1.1';
import { getCharacterDef } from '../3d/js/gameplay_features.js?v=14.9';
import { DUEL_HOLD, HELP_TIME } from '../3d/js/two_players.js?v=1.0';
import { LAST_LOOK, drawModeCard, installModeEnds } from '../3d/js/mode_ends.js?v=1.1';

const { game, controller } = createFightSim({ dom: true });
const { mega } = controller;
const quiet = (fn) => { const { log, warn } = console; console.log = console.warn = () => {}; try { return fn(); } finally { Object.assign(console, { log, warn }); } };
const jump = (stage, options) => controller.jumpToStage(stage, options);
const camera = () => game.camera;
const pages = [];
let closed = null;
const start = {
  rush: () => mega.beginBossRush(jump, waves, () => game.player, game.groundY, game.camera),
  endless: () => mega.beginEndlessHorde(jump, waves, () => game.player, game.groundY, game.camera),
  versus: () => {
    jump(1, { freshStart: true, creative: false, suppressModeReset: true });
    waves.zombies.length = waves.spawnQueue.length = 0;
    waves.isWaveActive = false;
    mega.startP2Mode('versus', game.player, game.groundY);
  }
};
game.showTitleScreen = () => { game.state = 'TITLE'; };
installModeEnds({
  game, mega, save, charOf: getCharacterDef, jump, camera, again: start,
  show: (draw, data, options) => { pages.push(data); closed = options; quiet(() => draw(createCanvasMock(), data)); }
});

function open(mode) {
  resetGlobalSystems();
  save.data.best.bossRushTime = null;
  save.data.best.endlessWave = 0;
  pages.length = 0;
  game.state = 'PLAYING';
  quiet(start[mode]);
}
const run = (seconds) => quiet(() => { for (let t = 0; t < seconds && game.state === 'PLAYING'; t += 1 / 60) game.update(1 / 60); });
const press = (label) => { const [, fn] = closed.actions.find(([name]) => name === label); closed.onClose(fn); quiet(fn); };
const fall = () => { game.player.hp = 0; game.player.isDead = true; game.player.deathTimer = 0; quiet(() => game.update(1 / 60)); };

test('A duel: two rounds decide it, the page comes after a last look, and a rematch starts at 0 : 0', () => {
  open('versus');
  for (const round of [1, 2]) {
    assert.equal(mega.versusRound, round);
    run(DUEL_HOLD + 0.1);
    mega.p2.hp = 0;
    run(round === 1 ? 2.3 : LAST_LOOK - 0.2);
  }
  assert.equal(pages.length, 0, 'the last blow can be seen first');
  run(0.5);
  assert.equal(pages.length, 1);
  assert.deepEqual([pages[0].won, pages[0].score, pages[0].fighters.length], [0, [2, 0], 2]);
  assert.equal(game.state, 'VICTORY', 'the room holds still behind the page');
  press('Rematch');
  assert.deepEqual([game.state, mega.mode, mega.versusWinner, mega.versusP1Wins, mega.p2.hp], ['PLAYING', 'versus', null, 0, mega.p2.maxHp]);
  run(DUEL_HOLD + 0.1);
  game.player.hp = 0;
  run(2);
  assert.equal(mega.versusP2Wins, 1);
  quiet(() => game.retryStage());
  assert.deepEqual([mega.mode, mega.versusP2Wins], ['versus', 0], 'Retry in the pause menu is a new duel');
  assert.equal(pages.length, 1, 'nobody goes to the campaign’s game-over window');
});

test('Boss Rush: a fall shows how far it went, the same boss waits, and the clock keeps its time', () => {
  open('rush');
  quiet(() => mega.loadBossRushRound(4, jump, waves, () => game.player, 0, game.camera));
  mega.bossRushTimer = 90;
  const boss = waves.zombies[0].type;
  fall();
  assert.equal(pages.length, 1);
  assert.deepEqual([pages[0].done, pages[0].beaten, pages[0].falls], [false, 4, 1]);
  press('Same boss again');
  assert.deepEqual([game.state, mega.mode, mega.bossRushIndex, game.player.isDead], ['PLAYING', 'boss_rush', 4, false]);
  assert.deepEqual(waves.zombies.map((z) => z.type), [boss], 'that boss alone, not the wave of its stage');
  assert.equal(waves.spawnQueue.length, 0);
  assert.ok(mega.bossRushTimer >= 90);

  mega.bossRushIndex = BOSS_RUSH_ROWS.length - 1;
  waves.zombies.length = 0;
  run(LAST_LOOK + 0.5);
  assert.equal(pages.length, 2, 'through: the page comes by itself');
  assert.deepEqual([pages[1].done, pages[1].beaten, pages[1].falls, pages[1].better], [true, BOSS_RUSH_ROWS.length, 1, true]);
  closed.onClose(null);
  assert.equal(game.state, 'TITLE', 'closing it leads to the menu');
});

test('Endless: the page shows the wave, and whether nobody had come that far', () => {
  open('endless');
  quiet(() => mega.populateEndlessWave(7, waves, game.player, 0, game.camera));
  fall();
  assert.deepEqual([pages[0].wave, pages[0].before, pages[0].better], [7, 0, true]);
  press('Once more');
  assert.deepEqual([game.state, mega.mode, mega.endlessWave], ['PLAYING', 'endless', 1]);
  fall();
  assert.deepEqual([pages[1].wave, pages[1].before, pages[1].better], [1, 7, false]);
  quiet(() => game.retryStage());
  assert.ok(mega.mode === 'endless' && waves.spawnQueue.length > 3, 'Retry brings the wave, not the stage');
});

test('The campaign keeps its own game-over window', () => {
  resetGlobalSystems();
  pages.length = 0;
  quiet(() => jump(2, { freshStart: true, creative: false }));
  fall();
  assert.equal(game.state, 'GAMEOVER');
  assert.equal(pages.length, 0);
});

test('Every page can be drawn, from the first boss to the last wave', () => {
  const fighters = ['orange', 'purple'].map(getCharacterDef);
  for (const d of [
    { kind: 'duel', won: 1, score: [1, 2], fighters },
    ...[0, 7, 14].map((beaten) => ({ kind: 'rush', done: false, beaten, ms: 61000, falls: beaten, best: 0, better: false })),
    { kind: 'rush', done: true, beaten: 15, ms: 400000, falls: 0, best: 380, better: false },
    ...[1, 15, 16, 200].map((wave) => ({ kind: 'endless', wave, before: 20, better: wave > 20, ms: 5000, kills: 12, combo: 9 }))
  ]) drawModeCard(createCanvasMock(), d);
});

test('Two players, one screen: both stay in the picture, and the room comes back close for one', () => {
  open('versus');
  const inView = (x) => Math.abs(x - game.camera.x) < 640 / game.camera.getEffectiveZoom() - 20;
  for (const [a, b] of [[-320, 320], [-900, 900], [700, 940], [-940, 200]]) {
    for (let i = 0; i < 240; i++) { game.player.x = a; mega.p2.x = b; game.player.vx = mega.p2.vx = 0; quiet(() => game.update(1 / 60)); }
    assert.ok(inView(a) && inView(b), `${a} and ${b}: camera ${game.camera.x.toFixed(0)} at ${game.camera.getEffectiveZoom().toFixed(2)}`);
  }
  mega.stopP2Mode();
  run(2);
  assert.ok(game.camera.getEffectiveZoom() > 0.9, 'alone again');
});

test('Co-op: zombies see player 2, hit as hard as they hit player 1, and player 2 comes back', () => {
  resetGlobalSystems();
  quiet(() => jump(2, { freshStart: true, creative: false }));
  mega.startP2Mode('coop', game.player, 0);
  const { p2 } = mega;
  run(0.05);
  assert.ok(allies.getCombatTargets().includes(p2));
  p2.takeDamage(10, 1, 300);
  assert.equal(p2.hp, p2.maxHp - Math.round(10 * difficulty().damage));

  waves.spawnQueue.length = waves.zombies.length = 0;
  quiet(() => waves.spawnZombie('walker', game.player, 0, game.camera));
  p2.hp = p2.maxHp;
  for (let i = 0; i < 60 * 8 && p2.hp === p2.maxHp; i++) {
    game.player.x = -880; game.player.hp = game.player.maxHp;
    p2.x = 300;
    if (i === 0) waves.zombies[0].x = 420;
    quiet(() => game.update(1 / 60));
  }
  assert.ok(p2.hp < p2.maxHp, 'the zombie beside player 2 goes for them');

  p2.iFrames = 0;
  p2.takeDamage(900, 1, 300);
  assert.equal(p2.isDead, true);
  assert.ok(!allies.getCombatTargets().includes(p2), 'nobody hits somebody who is down');
  waves.zombies.length = 1;
  waves.zombies[0].stunTimer = 99;
  run(1.5);
  const { x } = p2;
  for (let i = 0; i < 60 * HELP_TIME + 2; i++) { assert.equal(p2.isDead, true); game.player.x = x; game.player.hp = game.player.maxHp; quiet(() => game.update(1 / 60)); if (!p2.isDead) break; }
  assert.ok(!p2.isDead && p2.hp > p2.maxHp * 0.5, 'player 1 helps them up');
  mega.stopP2Mode();
  run(0.05);
  assert.ok(!allies.getCombatTargets().includes(p2), 'one player: one target');
});
