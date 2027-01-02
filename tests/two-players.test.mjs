// Two at one screen (3d/js/second_player.js, two_players.js, two_players_ui.js): player 2 is the
// same fighter with their own hands, friends help each other up, and a duel is fair.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFightSim, resetGlobalSystems, withSeededRandom } from './support/fight-sim.mjs';
import { createCanvasMock } from './support/stub-dom.mjs';
import { input } from '../js/engine/input.js?v=12.3';
import { Player } from '../js/entities/player.js?v=12.3';
import { projectiles } from '../js/entities/projectiles.js?v=12.3';
import { waves } from '../js/systems/waves.js?v=12.3';
import { DIFFICULTIES, difficulty } from '../3d/js/difficulty.js?v=1.1';
import { BOSS_RUSH_ROSTER, P2_KEY_CODES, PLAYABLE_CHARACTERS } from '../3d/js/gameplay_features.js?v=15.0';
import { P2_KEYS, SecondInput, SecondPlayer, shareInput } from '../3d/js/second_player.js?v=1.1';
import { ALONE_SHARE, ALONE_TIME, BOSS_FOR_TWO, DUEL_HOLD, DUEL_ROW, HELPED_SHARE, HELP_TIME, drawSecond2D } from '../3d/js/two_players.js?v=1.1';
import { handsOf } from '../3d/js/two_players_ui.js?v=1.1';

const { game, controller } = createFightSim({ dom: true });
const { mega } = controller;
const DT = 1 / 60;
const quiet = (fn) => { const { log, warn } = console; console.log = console.warn = () => {}; try { return fn(); } finally { Object.assign(console, { log, warn }); } };
const frame = (n = 1, each = null) => quiet(() => { for (let i = 0; i < n; i++) { each?.(i); game.update(DT); } });
const press = (...codes) => { for (const c of codes) { mega.p2Keys[c] = true; mega.p2KeysPressed[c] = true; } };
const release = () => { for (const c of P2_KEY_CODES) mega.p2Keys[c] = false; };
const pad = () => ({ axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) });

function coop(stage = 2) {
  resetGlobalSystems();
  mega.stopP2Mode();
  quiet(() => controller.jumpToStage(stage, { freshStart: true, creative: false }));
  waves.zombies.length = waves.spawnQueue.length = 0;
  game.state = 'PLAYING';
  mega.startP2Mode('coop', game.player, 0);
  release();
  return mega.p2;
}
/** Somebody who keeps the room busy and does nothing. */
function dummy(x = 900, type = 'brute') {
  quiet(() => waves.spawnZombie(type, game.player, 0, game.camera));
  const z = waves.zombies.at(-1);
  Object.assign(z, { x, hp: 1e6, maxHp: 1e6, stunTimer: 999 });
  return z;
}
function duel() {
  resetGlobalSystems();
  mega.stopP2Mode();
  mega.setCharacter('orange', game.player);
  mega.setP2Character('orange');
  quiet(() => controller.jumpToStage(1, { freshStart: true, creative: false, suppressModeReset: true }));
  waves.zombies.length = waves.spawnQueue.length = 0;
  waves.isWaveActive = false;
  game.state = 'PLAYING';
  mega.startP2Mode('versus', game.player, 0);
  release();
  return mega.p2;
}

test('Player 2 is a Player: each move of the game starts from their own keys', () => {
  const p2 = coop();
  assert.ok(p2 instanceof SecondPlayer && p2 instanceof Player);
  const z = dummy(0);
  const starts = { attack: 'combo_1', weapon: 'weapon_pencil', grab: 'grab' };
  for (const [name, id] of Object.entries(starts)) {
    for (const code of P2_KEYS[name]) {
      p2.resetStageCombat(true);
      Object.assign(p2, { x: z.x - 60, y: 0, facing: 1, isGrounded: true });
      press(code);
      frame();
      release();
      assert.equal(p2.activeMove?.definition.id, id, `${code} starts ${id}`);
    }
  }
  p2.resetStageCombat(true);
  p2.x = z.x - 60;
  for (let n = 1; n <= 5; n++) { press('Slash'); frame(); release(); assert.equal(p2.comboStep, n); frame(24); }
  press('Comma'); frame(); release();
  assert.equal(p2.isRolling, true);
  p2.resetStageCombat(true);
  p2.superMeter = p2.maxSuper;
  press('Enter'); frame(); release();
  assert.equal(p2.isAwakened, true);
  p2.resetStageCombat(true);
  p2.x = z.x - 300; p2.facing = 1;
  press('Quote'); frame(); release();
  assert.ok(p2.hookCooldown > 0 && p2.hookLines.length === 1);
  const blocks = projectiles.sketchBlocks.length;
  press('BracketLeft'); frame(); release();
  assert.equal(projectiles.sketchBlocks.length, blocks + 1);
  assert.equal(game.player.activeMove, null, 'player 1 did none of it');
});

test('Player 2 on a platform, under a platform, in a pit: the room holds for both', () => {
  const p2 = coop(1);
  dummy();
  const deck = game.stageManager.platforms[0];
  Object.assign(p2, { x: deck.x, y: deck.y - deck.height - 40, vy: 0, isGrounded: false });
  frame(30);
  assert.equal(p2.y, deck.y - deck.height);
  press('ArrowDown', 'ArrowUp'); frame(); release();
  frame(40);
  assert.equal(p2.y, 0, 'down and jump goes through');
  Object.assign(p2, { x: 400, lastSafeIslandX: 380 });
  p2._fallingHole2D = { minX: 360, maxX: 440 };
  p2.y = 400; p2.isGrounded = false;
  const before = p2.hp;
  frame(40);
  assert.ok(p2.hp < before && p2.y === 0 && !p2.isDead, 'a fall costs health and ends on safe ground');
});

test('The controller: the second one is player 2’s, a lone one as well, and player 1 keeps the keys', () => {
  const [a, b] = [pad(), pad()];
  assert.equal(SecondInput.padOf([]), null);
  assert.equal(SecondInput.padOf([a]), a);
  assert.equal(SecondInput.padOf([a, b]), b);
  assert.equal(SecondInput.padOf([a, b], 'keys'), null);

  const p2 = coop();
  dummy();
  const had = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const pads = [a];
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads } });
  try {
    let playing = true;
    shareInput(input, mega, () => playing);
    const step = () => { input.update(); frame(); input.endFrame(); };
    a.axes[0] = 1;
    const [x1, x2] = [game.player.x, p2.x];
    for (let i = 0; i < 12; i++) step();
    assert.ok(p2.x > x2 + 15, 'the stick moves player 2');
    assert.ok(Math.abs(game.player.x - x1) < 1, 'and nobody else');
    input.keys.ArrowLeft = true;
    for (let i = 0; i < 12; i++) step();
    assert.ok(game.player.x < x1 - 10, 'with player 2 on the controller the arrows are player 1’s again');
    input.keys.ArrowLeft = false;
    a.axes[0] = 0;
    mega.p2Input.clear();
    a.buttons[2].pressed = true;
    step();
    assert.equal(p2.activeMove, null, 'a button still held from the menu does nothing');
    a.buttons[2].pressed = false;
    step();
    a.buttons[2].pressed = true;
    step();
    assert.ok(p2.activeMove);
    step();
    a.buttons[2].pressed = false;
    step();
    pads.push(b);
    a.axes[0] = -1;
    const at = game.player.x;
    for (let i = 0; i < 12; i++) step();
    assert.ok(game.player.x < at - 10, 'two controllers: the first is player 1’s');
    a.axes[0] = 0;
    b.buttons[9].pressed = true;
    input.update();
    assert.equal(input.actions.pause || game.state === 'PAUSED', true, 'player 2 can pause');
    input.endFrame();
    playing = false;
    assert.equal(input.pickPad(pads), a, 'in the menus any controller works');
  } finally {
    if (had) Object.defineProperty(globalThis, 'navigator', had); else delete globalThis.navigator;
    input.resetHeldInputs();
    mega.p2Input.poll();
  }
});

test('On one keyboard the keys of player 2 never move player 1', () => {
  coop();
  for (const code of P2_KEY_CODES) input.keys[code] = input.keysPressed[code] = true;
  mega.isolateP1InputsForCoop(input);
  input.update();
  const on = Object.entries(input.actions).filter(([, v]) => v).map(([k]) => k);
  assert.deepEqual(on, []);
  input.resetHeldInputs();
  assert.equal(new Set(P2_KEY_CODES).size, P2_KEY_CODES.length, 'no key does two things');
});

test('Co-op: a friend beside you gets you up; alone it takes longer; both down is the end', () => {
  const p2 = coop();
  dummy();
  const down = (h) => { h.iFrames = 0; h.isRolling = false; h.takeDamage(9999, 1, 0); };
  for (const [hero, friend] of [[p2, game.player], [game.player, p2]]) {
    hero.hp = hero.maxHp;
    friend.x = -600; hero.x = 200;
    down(hero);
    frame(70);
    assert.ok(hero.isDead && game.state === 'PLAYING', 'one is down, the game goes on');
    const x = hero.x;
    frame(Math.ceil(HELP_TIME * 60) + 4, () => { friend.x = x + 40; friend.hp = friend.maxHp; });
    assert.ok(!hero.isDead);
    assert.equal(hero.hp, Math.round(hero.maxHp * HELPED_SHARE));
    friend.x = -900;
    hero.iFrames = 0;
    down(hero);
    frame(Math.ceil((ALONE_TIME - 1) * 60), () => { friend.x = -900; friend.hp = friend.maxHp; });
    assert.equal(hero.isDead, true);
    frame(180, () => { friend.x = -900; friend.hp = friend.maxHp; });
    assert.ok(!hero.isDead && hero.hp === Math.round(hero.maxHp * ALONE_SHARE));
  }
  down(p2); down(game.player);
  frame(80);
  assert.equal(game.state, 'GAMEOVER');
});

test('Co-op: an empty room gets everybody up, and the next one starts with both on their feet', () => {
  const p2 = coop();
  p2.iFrames = 0;
  p2.takeDamage(9999, 1, 0);
  frame(140);
  assert.equal(p2.isDead, false, 'nobody left to fight');
  dummy();
  game.player.iFrames = 0;
  game.player.takeDamage(9999, 1, 0);
  frame(70);
  quiet(() => game.advanceStage(3));
  assert.ok(!game.player.isDead && !p2.isDead && p2.hp === p2.maxHp);
  assert.equal(mega.p2, p2, 'the same player 2');
});

test('Co-op: upgrades count for both, one more may attack, and a boss has health for two', () => {
  const p2 = coop();
  Object.assign(game.player, { maxHp: game.player.maxHp + 75, damageMultiplier: game.player.damageMultiplier * 1.5, lifesteal: 0.1 });
  frame();
  const extra = PLAYABLE_CHARACTERS.find((c) => c.id === p2.characterId);
  assert.equal(p2.maxHp, 175 + extra.hpBonus);
  assert.ok(Math.abs(p2.damageMultiplier - 1.5 * extra.damageMult) < 1e-9);
  assert.equal(p2.lifesteal, 0.1);
  assert.equal(difficulty().attackers, DIFFICULTIES.normal.attackers + 1);
  const bossHealth = () => {
    waves.zombies.length = 0;
    quiet(() => waves.spawnZombie('titan_boss', game.player, 0, game.camera));
    frame(3);
    return waves.zombies.at(-1).maxHp;
  };
  const two = bossHealth();
  mega.stopP2Mode();
  assert.ok(Math.abs(two / bossHealth() - BOSS_FOR_TWO) < 0.01);
  assert.equal(difficulty().attackers, DIFFICULTIES.normal.attackers);
});

test('Every boss goes for both of them', () => {
  for (const row of BOSS_RUSH_ROSTER) withSeededRandom(7, () => {
    resetGlobalSystems();
    mega.stopP2Mode();
    mega.resetRunState();
    quiet(() => mega.loadBossRushRound(BOSS_RUSH_ROSTER.indexOf(row), controller.jumpToStage, waves, () => game.player, 0, game.camera));
    mega.startP2Mode('coop', game.player, 0);
    const hurt = [0, 0];
    for (let t = 0; t < 32 && !(hurt[0] && hurt[1]); t += DT) {
      const heroes = [game.player, mega.p2];
      const z = waves.zombies.find((e) => !e.isDead);
      if (!z) break;
      z.hp = Math.max(z.hp, z.maxHp * 0.6);
      const near = Math.floor(t / 8) % 2;
      heroes.forEach((h, i) => {
        h.isDead = false; h.deathTimer = 0; h.hp = h.maxHp;
        const goal = i === near ? Math.max(-900, Math.min(900, z.x + (z.x > 0 ? -90 : 90))) : z.x > 0 ? -900 : 900;
        h.x += Math.max(-5, Math.min(5, goal - h.x));
      });
      game.state = 'PLAYING';
      frame();
      heroes.forEach((h, i) => { hurt[i] += h.maxHp - h.hp; });
    }
    assert.ok(hurt[0] > 0 && hurt[1] > 0, `${row.bossType}: ${hurt.map(Math.round)}`);
  });
  mega.stopP2Mode();
});

test('A duel: nobody moves before the bell, every move lands, and a row of hits ends in a knockdown', () => {
  const p2 = duel();
  const p1 = game.player;
  assert.deepEqual([p1.x, p2.x, p1.facing, p2.facing], [-320, 320, 1, -1]);
  press('ArrowLeft');
  frame(Math.floor(DUEL_HOLD * 60) - 3);
  assert.equal(p2.x, 320, 'before the bell');
  release();
  frame(6);
  p1.x = 0; p2.x = 60;
  const losses = [];
  for (let i = 0; i < DUEL_ROW.length; i++) {
    const hp = p2.hp;
    p2.iFrames = 0;
    p2.takeDamage(40, 1, 200);
    losses.push(hp - p2.hp);
  }
  assert.ok(losses.every((n, i) => n > 0 && (!i || n <= losses[i - 1])) && losses.at(-1) < losses[0], losses.join());
  assert.ok(p2.iFrames > 0.5, 'knocked down: time to get up');

  // Every attack of player 2 hurts player 1, and never player 2
  const fresh = () => { for (const h of [p1, p2]) { h.resetStageCombat(true); h.hp = h.maxHp; h.y = 0; h.isGrounded = true; h.hitRow = 0; h.rowLeft = 0; } projectiles.reset(); };
  for (const [name, codes, more] of [['hit', ['Slash']], ['slash', ['Period']], ['grab', ['Semicolon']], ['javelin', ['ArrowDown', 'Period'], { superMeter: 50 }], ['anvil', ['ArrowDown', 'BracketLeft']], ['beam', ['Slash'], { isAwakened: true, awakenedTimer: 9 }]]) {
    fresh();
    p1.x = name === 'anvil' ? -25 : 0; p2.x = 60; p2.facing = -1;
    Object.assign(p2, more);
    press(...codes); frame(); release();
    frame(name === 'anvil' ? 60 : 30);
    assert.ok(p1.hp < p1.maxHp, `${name} hurts the other one`);
    assert.equal(p2.hp, p2.maxHp, `${name} does not hurt its owner`);
    assert.ok(p1.hp > p1.maxHp * 0.5, `${name} is no knockout: ${p1.hp}`);
  }
  fresh();
  p1.x = -200; p2.x = 100; p2.facing = -1;
  press('Quote'); frame(); release();
  frame(20);
  assert.ok(Math.abs(p1.x - p2.x) < 150, 'the hook pulls them in');
});

test('A duel: a grab on somebody in the air is a throw, not the zombies’ end', () => {
  const p2 = duel();
  const p1 = game.player;
  frame(DUEL_HOLD * 60 + 4);
  Object.assign(p1, { x: 0, y: -60, vy: -100, isGrounded: false });
  Object.assign(p2, { x: 60, facing: -1 });
  press('Semicolon'); frame(); release();
  frame(14);
  assert.ok(!p1.isDead && p1.hp > 60 && p1.hp < p1.maxHp, `${p1.hp}`);
});

test('A duel: what it changed on both is gone afterwards', () => {
  const p1 = duel() && game.player;
  const { p2 } = mega;
  assert.ok(p1.duelFoe === p2 && p2.duelFoe === p1);
  mega.stopP2Mode();
  for (const h of [p1, p2]) for (const key of ['duelFoe', 'hookClass', 'grabWord', 'applyHookPull', 'pull', 'dazed']) assert.equal(key in h, false, key);
  const hp = p1.hp;
  p1.iFrames = 0;
  p1.takeDamage(10, 1, 100);
  assert.equal(hp - p1.hp, 10, 'zombies hit as before');
});

test('What the page says: every key it shows does what it says, in both editions', () => {
  for (const edition of ['2d', '3d']) {
    for (const device of ['keys', 'pad']) {
      const list = handsOf(true, device, edition);
      assert.equal(list.length, 9);
      assert.ok(list.every(([word, keys]) => word && keys.length && keys.every((k) => typeof k === 'string' && k.length)), JSON.stringify(list));
    }
  }
  const jump = Object.fromEntries(handsOf(true, 'keys', '2d')).Jump;
  assert.ok(jump.includes('↑'));
  assert.ok(!Object.fromEntries(handsOf(true, 'keys', '3d')).Jump.includes('↑'), 'there the arrow walks');
  const reader = new SecondInput({ keys: { ArrowUp: true }, pressed: { ArrowUp: true } });
  assert.equal(reader.read(false).actions.jumpPressed, true);
  assert.equal(reader.read(true).actions.jumpPressed, false);
  assert.equal(reader.read(true).z, -1);
});

test('Drawing two: a fallen friend, the ring, and balanced canvas state', () => {
  const p2 = coop();
  dummy();
  const ctx = createCanvasMock();
  let depth = 0;
  ctx.save = () => { depth++; };
  ctx.restore = () => { depth--; };
  drawSecond2D(ctx, mega, game.player);
  p2.iFrames = 0;
  p2.takeDamage(9999, 1, 0);
  frame(80);
  p2.help = 0.5;
  drawSecond2D(ctx, mega, game.player);
  assert.equal(depth, 0);
  mega.stopP2Mode();
});
