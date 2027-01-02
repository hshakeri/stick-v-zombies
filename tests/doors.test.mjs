// The doors of the stages (3d/js/doors.js, 2d/doors2d.js, 3d/js/doors3d.js): where they lead,
// how they open, and that both editions build the same seven.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvasMock } from './support/stub-dom.mjs';
import { CHAPTERS, ROUTE } from '../3d/js/route.js?v=1.9';
import { DOOR_H, DOOR_LOOKS, DOOR_W, POST, doorLight, doorLook, doorMarks, doorOutline, doorPath, paintFrame, paintLeaf } from '../3d/js/doors.js?v=1.0';
import { drawDoor2D, drawKeyTag, installDoors2D } from '../2d/doors2d.js?v=1.0';
import { DOOR_SCALE, buildDoor3D, buildDoorWord } from '../3d/js/doors3d.js?v=1.0';

globalThis.Path2D ??= class { constructor(d) { this.d = d; } };

function sheet() {
  const ctx = createCanvasMock();
  const seen = { depth: 0, low: 0, texts: [], alpha: [] };
  ctx.save = () => { seen.depth++; };
  ctx.restore = () => { seen.depth--; seen.low = Math.min(seen.low, seen.depth); };
  ctx.fillText = (t) => seen.texts.push(String(t));
  for (const k of ['moveTo', 'lineTo', 'arc', 'translate', 'rotate', 'transform', 'scale']) ctx[k] = (...n) => { for (const v of n) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${k}(${n})`); };
  return { ctx, seen };
}

test('Every chapter has a door of its own, and every door carries the mark of the stage behind it', () => {
  assert.equal(DOOR_LOOKS.length, CHAPTERS.length);
  assert.equal(new Set(DOOR_LOOKS.map((l) => l.name)).size, 7);
  CHAPTERS.forEach((c, i) => { for (let s = c.start; s <= c.end; s++) assert.equal(doorLook(s), DOOR_LOOKS[i], `stage ${s}`); });
  for (let s = 1; s <= ROUTE.length; s++) assert.deepEqual(doorMarks(s), [s - 1, s < ROUTE.length ? s + 1 : 0]);
  assert.deepEqual(doorMarks(1), [0, 2], 'the first door comes from nowhere');
  assert.deepEqual(doorMarks(20, true), [ROUTE.length, 0], 'the hall at the end');
  assert.equal(doorLight(5), DOOR_LOOKS[1].light, 'the last door of a chapter already shines like the next');
  assert.equal(doorLight(4), DOOR_LOOKS[0].light);
  assert.equal(doorLook(99), DOOR_LOOKS[6], 'a stage number that does not exist is no reason to fall over');
});

test('The outlines stand on the floor, are the same on both sides, and the frame goes around them', () => {
  for (const { top } of DOOR_LOOKS) {
    const inner = doorOutline(top);
    const outer = doorOutline(top, POST);
    assert.deepEqual([inner[0][1], inner.at(-1)[1]], [0, 0]);
    assert.equal(inner.length, outer.length);
    inner.forEach(([x, y], i) => {
      const [mx, my] = inner[inner.length - 1 - i];
      assert.ok(Math.abs(x + mx) < 1e-6 && Math.abs(y - my) < 1e-6, `${top}: ${i}`);
      assert.ok(Math.hypot(...outer[i]) > Math.hypot(x, y) + 3, `${top}: the frame is outside at ${i}`);
    });
    const high = Math.max(...inner.map(([, y]) => y));
    assert.ok(high > DOOR_H - 12 && high <= DOOR_H + 12 && inner.every(([x]) => Math.abs(x) <= DOOR_W / 2 + 1e-6), `${top}: ${high}`);
    assert.equal(doorPath(top), doorPath(top), 'made once');
  }
});

test('In 2D every door draws shut, half open and open, and leaves the canvas as it was', () => {
  for (const look of DOOR_LOOKS) {
    for (const state of [{ lock: true }, { lock: true, shake: 0.1 }, { open: 0.4, age: 0.2 }, { open: 1.1, age: 0.5 }, { open: 1, age: 3 }, { open: 1, age: 3, calm: true }]) {
      const { ctx, seen } = sheet();
      drawDoor2D(ctx, 100, 0, { look, mark: 7, t: 2, ...state });
      assert.deepEqual([seen.depth, seen.low], [0, 0], `${look.name} ${JSON.stringify(state)}`);
    }
    for (const paint of [(c) => paintLeaf(c, look, 0), (c) => paintLeaf(c, look, 34), (c) => paintFrame(c, look)]) { const { ctx, seen } = sheet(); paint(ctx); assert.equal(seen.depth, 0); }
  }
  for (const pieces of [0, 1, 2, 3]) { const { ctx, seen } = sheet(); drawKeyTag(ctx, 0, 0, pieces, '01:23'); assert.ok(seen.texts.includes('01:23') && seen.depth === 0); }
});

test('In 2D the door is locked until the stage is done, says so only to somebody near, and locks again on the next stage', () => {
  const player = { x: -900, y: 0 };
  const stages = { entranceDoor: { x: -950, y: 0 }, exitDoor: { x: 950, y: 0, isOpen: false }, stageTime: 10, currentStage: 3, maxStage: 34, isTrophyRoom: false };
  installDoors2D({ player }, stages, {});
  const words = () => { const { ctx, seen } = sheet(); stages.drawDoors(ctx, 0); assert.equal(seen.depth, 0); return seen.texts; };
  assert.deepEqual(words().filter((w) => /LOCKED|THIS WAY|START/.test(w)), []);
  player.x = 850;
  assert.ok(words().includes('LOCKED'));
  stages.exitDoor.isOpen = true;
  assert.ok(words().includes('THIS WAY'));
  stages.currentStage = 34;
  assert.ok(words().includes('TROPHY ROOM'));
  Object.assign(stages, { currentStage: 4, stageTime: 0.1 });
  stages.exitDoor.isOpen = false;
  assert.ok(words().includes('START') && words().includes('LOCKED'));
  player.isDead = true;
  assert.ok(!words().includes('LOCKED'));
  Object.assign(player, { isDead: false });
  Object.assign(stages.exitDoor, { drawn: true, isOpen: true });
  stages.exitNote = '★ ONE LINE MISSING';
  assert.ok(!words().some((w) => /LOCKED|WAY|ROOM/.test(w)), 'the last door says nothing before it is drawn');
  stages.exitNote = null;
  assert.ok(words().includes('THIS WAY'));
});

test('In 3D the same seven doors stand there: shut, then swung, risen or parted, and the lock is gone', () => {
  DOOR_LOOKS.forEach((look, i) => {
    const stage = CHAPTERS[i].start;
    const door = buildDoor3D(stage, { exit: true });
    assert.equal(door.look, look);
    const state = () => {
      const [hinge] = door.group.children.filter((g) => g.type === 'Group');
      const lock = door.group.children.at(-1);
      const gap = look.how === 'swing' ? Math.abs(hinge.rotation.y) : look.how === 'rise' ? hinge.position.y : hinge.children[1].position.x - hinge.children[0].position.x;
      return { gap, lock: lock.visible };
    };
    door.step(false, 5);
    assert.deepEqual(state(), { gap: 0, lock: true }, look.name);
    door.step(true, 5);
    door.step(true, 5.2);
    const half = state();
    assert.ok(half.gap > 0.1 && half.lock, `${look.name}: on its way`);
    door.step(true, 7);
    assert.ok(state().gap > (look.how === 'swing' ? 1.5 : 1.9) && !state().lock, `${look.name}: ${state().gap}`);
    door.step(false, 0.2);
    assert.deepEqual(state(), { gap: 0, lock: true }, 'locked again');
    door.group.traverse((o) => { if (o.isMesh) for (const v of o.geometry.attributes.position.array) assert.ok(Number.isFinite(v)); });
  });
  const entry = buildDoor3D(8);
  entry.step(false, 0);
  entry.step(false, 2);
  assert.equal(Math.abs(entry.group.children.find((g) => g.type === 'Group').rotation.y), 0, 'the way in has fallen shut');
  assert.ok(DOOR_H * DOOR_SCALE > 3.2, 'a hero fits through');
  assert.ok(buildDoorWord('PYRAMID GATE').geometry.parameters.width > buildDoorWord('EXIT').geometry.parameters.width);
});
