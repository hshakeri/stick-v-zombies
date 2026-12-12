import assert from 'node:assert/strict';
import test from 'node:test';
import { DoorMotif } from '../3d/js/door_motif.js?v=1.0';
import { ComboCam, installComboCamHooks, wrapComboFinisher } from '../3d/js/combo_cam.js?v=1.6';

function fixture(stage) {
  const player = {
    x: 0, y: 0, facing: 1,
    applyMoveContact(move) { move.targets[0].hp -= move.damage; }
  };
  const route = { active: true, cleared: false, mega: { mode: 'campaign' } };
  const stageManager = { currentStage: stage, stageTime: 0, exitDoor: { x: 950, y: 0, isOpen: false } };
  const comboCam = new ComboCam({ enabled: false, getPlayer: () => player });
  const game = { player, route, stageManager, comboCam, state: 'PLAYING' };
  const door = new DoorMotif(game);
  const system = { registerKill() {} };
  installComboCamHooks(() => comboCam, system, () => []);
  wrapComboFinisher(player, () => comboCam);
  door.begin();
  const contact = (damage = 5, action = 'melee') => player.applyMoveContact({
    action, damage, targets: [{ hp: 80 }], definition: { id: 'combo_1' }
  });
  const kill = (type = 'h4c3r') => system.registerKill({ type, isBoss: true, hp: 0, isDead: true });
  const clear = () => {
    route.cleared = true;
    stageManager.exitDoor.isOpen = true;
  };
  const draw = (age = 0, width = 1200, height = 700) => {
    stageManager.stageTime = age;
    const calls = [];
    const point = {};
    const camera = {
      worldToScreen(x, y, z = 0) {
        calls.push(['project', x, y, z]);
        return Object.assign(point, { x: width/2 + x, y: height/2 + y });
      }
    };
    const ctx = new Proxy({ globalAlpha: 1 }, {
      get: (o, k) => o[k] ?? ((...args) => calls.push([k, ...args])),
      set: (o, k, v) => { o[k] = v; calls.push([k, v]); return true; }
    });
    door.draw(ctx, camera, width, height, -70);
    return calls;
  };
  return { game, route, door, clear, contact, kill, draw };
}

test('First melee drawing requires damage, ignores thrown attacks and does not repeat until retry', () => {
  const f = fixture(1);
  f.contact(0);
  f.contact(20, 'javelin');
  assert.deepEqual(f.draw(), []);
  f.contact();
  assert.ok(f.draw(.2).length > 0);
  f.contact();
  assert.deepEqual(f.draw(2.4), []);
  f.contact();
  assert.deepEqual(f.draw(3), []);
  f.door.begin();
  f.game.stageManager.stageTime = 0;
  f.contact();
  assert.ok(f.draw(.2).length > 0);
});

test('Each recovered key inks one more door edge after the perk choice, including a fresh stage selection', () => {
  for (const [i, stage] of [5,10,11].entries()) {
    const f = fixture(stage);
    assert.deepEqual(f.draw(), []);
    f.clear();
    f.route.mega.perkPickerOpen = true;
    assert.deepEqual(f.draw(8), []);
    f.route.mega.perkPickerOpen = false;
    f.draw(10);
    const page = f.draw(11);
    assert.equal(page.filter(([op, width]) => op === 'lineWidth' && width === 7).length, i + 1);
    assert.deepEqual(f.draw(13), []);
  }
});

test('Only a confirmed stage 34 H4C3R death followed by a clear closes the outline and points to the real exit', () => {
  for (const stage of [14,18,23,27,34]) {
    const f = fixture(stage);
    f.kill(stage === 34 ? 'dark_lord' : 'h4c3r');
    f.clear();
    const calls = f.draw(.5);
    assert.equal(calls.length > 0, stage !== 34);
    assert.ok(!calls.some(([op, x]) => op === 'project' && x === 950));
  }
  const f = fixture(34);
  f.kill();
  assert.deepEqual(f.draw(), []);
  f.clear();
  f.draw(1);
  const home = f.draw(1.75);
  assert.ok(home.some(([op, x, y, z]) => op === 'project' && x === 950 && z === -70));
  assert.ok(home.some(([op, x]) => op === 'lineTo' && x === 1200 - 54), 'points at the existing exit guide');
  f.game.stageManager.isTrophyRoom = true;
  assert.deepEqual(f.draw(2), []);
});

test('Reduced effects show a still drawing and campaign-only events never leak into other modes', () => {
  const f = fixture(34);
  f.game.comboCam.reducedMotion = true;
  f.kill();
  f.clear();
  assert.deepEqual(f.draw(0,390,844), f.draw(.85,390,844));
  for (const patch of [{ creativeMode: true }, { state: 'PAUSED' }, { player: { isDead: true } }]) {
    const other = fixture(10);
    other.clear();
    Object.assign(other.game, patch);
    assert.deepEqual(other.draw(), []);
  }
  f.route.sideMode = true;
  assert.deepEqual(f.draw(.9), []);
  f.route.sideMode = false;
  f.route.mega.mode = 'boss_rush';
  assert.deepEqual(f.draw(1), []);
});
