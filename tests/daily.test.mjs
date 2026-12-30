// Reasons to come back (3d/js/daily.js, outline.js, results_card.js): a page that is the
// same for everybody on a date, a race against your own outline, and a card to share.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFightSim, resetGlobalSystems } from './support/fight-sim.mjs';
import { createCanvasMock } from './support/stub-dom.mjs';
import { allies } from '../js/entities/allies.js?v=11.5';
import { save } from '../js/systems/save.js?v=11.5';
import { waves } from '../js/systems/waves.js?v=11.5';
import { PERK_PAIRS, bestCounter } from '../3d/js/choices.js?v=1.6';
import { DailyPage, KIT, PAGE_STAGES, dayKey, pageFor, perkOf, seeded } from '../3d/js/daily.js?v=1.5';
import { LONGEST, Outline, STEP, pack, unpack } from '../3d/js/outline.js?v=1.5';
import { ROUTE, entry, recordClear } from '../3d/js/route.js?v=1.7';
import { RULES } from '../3d/js/rule_book.js?v=1.5';
import { STORY_BEATS } from '../3d/js/story.js?v=1.9';
import { CARD_H, CARD_W, clockText, dateText, drawDailyCard, drawStageCard, stageCardData } from '../3d/js/results_card.js?v=1.5';

const sim = createFightSim({ dom: true });
const { game, controller } = sim;
const quiet = (fn) => { const { log, warn } = console; console.log = console.warn = () => {}; try { return fn(); } finally { Object.assign(console, { log, warn }); } };
const keys = Array.from({ length: 400 }, (_, i) => dayKey(new Date(2026, 0, 1 + i, 12)));

test('The page: a date always gives the same five stages and three perks, and most dates differ', () => {
  const seen = new Set();
  for (const key of keys) {
    const page = pageFor(key);
    assert.deepEqual(pageFor(key), page);
    assert.equal(page.stages.length, PAGE_STAGES);
    assert.equal(new Set(page.stages).size, 5);
    assert.ok(page.stages.slice(0, 4).every((s) => RULES[s]), 'four stages with a rule');
    assert.ok(STORY_BEATS[page.stages[4]].bossLabel, 'and a boss to end on');
    for (let i = 1; i < 4; i++) assert.ok(!(RULES[page.stages[i]].goal && RULES[page.stages[i - 1]].goal), 'never two goals in a row');
    assert.equal(new Set(page.perks).size, 3);
    assert.ok(page.perks.every(perkOf));
    assert.ok(PERK_PAIRS.some(([a, b]) => a === page.perks[0] && b === page.perks[1]), 'two of the perks work together');
    seen.add(page.stages.join());
  }
  assert.ok(seen.size > 370, `${seen.size} different pages in 400 days`);
  const every = new Set(keys.flatMap((k) => pageFor(k).stages));
  assert.ok(every.size >= 30, 'over a year nearly every stage has its day');
  assert.deepEqual(pageFor('2026-12-29'), { key: '2026-12-29', stages: [9, 13, 24, 28, 5], perks: ['golden_magnet', 'collector', 'mega_awakening'] }, 'pinned: a change here changes the page for everybody');
});

test('The page: the date is the one on the wall, and its numbers depend on nothing else', () => {
  assert.equal(dayKey(new Date(2027, 0, 5, 0, 1)), '2027-01-05');
  assert.equal(dayKey(new Date(2027, 0, 5, 23, 59)), '2027-01-05');
  const [a, b] = [seeded('x'), seeded('x')];
  for (let i = 0; i < 50; i++) { const n = a(); assert.equal(n, b()); assert.ok(n >= 0 && n < 1); }
});

/** A daily page on the real 2D game, with its own hooks to look at. */
function openPage(key = '2026-12-29') {
  resetGlobalSystems();
  const { mega } = controller;
  const told = [];
  let result = null;
  const jump = (stage, fresh) => controller.jumpToStage(stage, { freshStart: fresh, creative: false, suppressModeReset: true });
  const daily = mega.daily = new DailyPage({
    mega, save, allies, player: () => game.player, start: (s) => jump(s, true), go: (s) => jump(s, false),
    keepCheckpoint: () => game.captureStageCheckpoint(), brief: (b) => told.push(b), done: (r) => { result = r; }
  });
  quiet(() => daily.begin(key));
  return { daily, mega, told, get result() { return result; } };
}
function clearStage() {
  game.stageManager.isObjectiveComplete = true;
  waves.zombies.length = waves.spawnQueue.length = 0;
}

test('The page: five stages with the same start for everybody, and nothing of the campaign is touched', () => {
  save.data.highestStageCleared = 3;
  save.data.checkpoint = { stage: 4, ink: 12, score: 0, totalKills: 0, maxCombo: 0, upgrades: [] };
  save.data.best.daily = {};
  const before = JSON.stringify([save.data.highestStageCleared, save.data.checkpoint, save.data.best.route || null]);
  const page = openPage();
  const { daily, mega } = page;
  assert.equal(mega.mode, 'daily');
  assert.deepEqual([...mega.activePerks], pageFor('2026-12-29').perks);
  assert.equal(game.player.maxHp, 100 + 25 * KIT.max_hp);
  for (let i = 0; i < PAGE_STAGES; i++) {
    assert.equal(game.stageManager.currentStage, daily.run.stages[i]);
    assert.equal(mega.mode, 'daily');
    assert.match(page.told[i].heading, new RegExp(`${i + 1} of 5`));
    daily.step(10, { player: game.player, stageManager: { isObjectiveComplete: false } });
    if (i === 1) {
      const fallen = { isDead: true };
      daily.step(1, { player: fallen, stageManager: { isObjectiveComplete: false } });
      daily.step(1, { player: fallen, stageManager: { isObjectiveComplete: false } });
    }
    clearStage();
    daily.step(0.5, { player: game.player, stageManager: game.stageManager });
    quiet(() => daily.next());
  }
  const { result } = page;
  assert.equal(daily.active, false);
  assert.equal(result.falls, 1, 'one fall is one fall');
  assert.equal(result.ms, 5 * 10500 + 2000, 'the time lost to it counts');
  assert.deepEqual(result.results.map((r) => r.stage), pageFor('2026-12-29').stages);
  assert.equal(JSON.stringify([save.data.highestStageCleared, save.data.checkpoint, save.data.best.route || null]), before);
  assert.deepEqual(save.data.best.daily['2026-12-29'], { ms: result.ms, falls: 1 });
});

test('The page: only your own best is kept, and old pages make room', () => {
  save.data.best.daily = Object.fromEntries(keys.slice(0, 40).map((k) => [k, { ms: 90000, falls: 0 }]));
  const finish = (seconds) => {
    const page = openPage('2027-03-01');
    page.daily.run.at = PAGE_STAGES - 1;
    page.daily.run.ms = seconds * 1000;
    page.daily.next();
    return page.result;
  };
  assert.equal(finish(100).better, true);
  const slower = finish(120);
  assert.deepEqual([slower.better, slower.old], [false, 100000]);
  assert.equal(save.data.best.daily['2027-03-01'].ms, 100000);
  assert.equal(finish(80).better, true);
  assert.equal(Object.keys(save.data.best.daily).length, 30);
  controller.mega.resetRunState();
});

test('Outline: a run is packed small and comes back as it was', () => {
  const points = Array.from({ length: 200 }, (_, i) => ({ x: -920 + i * 9.4, y: -(i % 30) * 6, z: (i % 40) * 6 - 120, pose: i % 3 ? 'run' : 'weapon_slash', facing: i % 5 ? 1 : -1 }));
  const text = pack(points);
  assert.ok(text.length < 200 * 7, 'under seven letters a point');
  unpack(text).forEach((p, i) => {
    const q = points[i];
    assert.ok(Math.abs(p.x - q.x) <= 0.5 && Math.abs(p.y - q.y) <= 1.5 && Math.abs(p.z - q.z) <= 1.5);
    assert.deepEqual([p.pose, p.facing], [q.pose, q.facing]);
  });
});

test('Outline: the fastest clear is kept, runs along next time, and survives a full or broken store', () => {
  const store = {};
  const storage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const player = { x: 0, y: 0, z: 0, pose: 'run', facing: 1 };
  const play = (o, speed, seconds) => { o.begin(4, true); for (let t = 0; t < seconds; t += 1 / 60) { player.x = t * speed; o.step(1 / 60, player); } return o.finish(4, seconds * 1000); };
  const o = new Outline(storage);
  assert.equal(play(o, 100, 3), true);
  assert.equal(o.ghost, null, 'nothing to race the first time');
  assert.equal(play(o, 60, 5), false, 'slower: the old one stays');
  const again = new Outline(storage);
  again.begin(4, true);
  for (let i = 0; i < 60; i++) again.step(1 / 60, { ...player, x: -50 });
  assert.ok(Math.abs(again.at().x - 100) < 12, 'after a second it is where it was then');
  for (let i = 0; i < 150; i++) again.step(1 / 60, player);
  assert.equal(again.at().done, true);
  for (let i = 0; i < 120; i++) again.step(1 / 60, player);
  assert.equal(again.at(), null, 'and leaves');
  again.begin(4, false);
  assert.equal(again.ghost, null, 'switched off on the map');
  store['svz.outlines.v1'] = '{"4": {"ms": 3000, "d": "%%%"}}';
  const broken = new Outline(storage);
  broken.begin(4, true);
  assert.equal(broken.at(), null);
  assert.equal(play(new Outline({ getItem: () => null, setItem: () => { throw new Error('full'); } }), 100, 2), true);
  const long = new Outline(storage);
  long.begin(9, true);
  for (let i = 0; i < 400; i++) long.step(1, player);
  assert.ok(long.points.length <= LONGEST / STEP + 1);
  const ctx = createCanvasMock();
  again.begin(4, true);
  again.draw(ctx, 0);
  again.draw(ctx, 1, { at: (x, y) => ({ x, y, scale: 0.5, visible: true }), reduced: true });
});

test('Card: the best counter is remembered, and both cards draw from the save alone', () => {
  assert.deepEqual(bestCounter({ runner: 2, spitter: 4 }), { word: 'RETURNED TO SENDER', n: 4 });
  assert.equal(bestCounter({}), null);
  const store = { data: { best: { stageRanks: {} }, settings: {} }, recordStageRank(s, r) { this.data.best.stageRanks[s] = r; }, recordStageCleared() {}, flush() {} };
  assert.equal(stageCardData(store.data, 4), null, 'no card before the first clear');
  const stats = { damage: 0, time: 20, combo: 5, dodge: 1, toy: 0, variety: 1, answers: 3, arena: 0, lured: 0, endings: 0 };
  recordClear(store, ROUTE[3], { ...stats, counter: { word: 'STUCK', n: 3 } }, 'A');
  recordClear(store, ROUTE[3], { ...stats, time: 18, counter: { word: 'SWATTED', n: 1 } }, 'S');
  assert.deepEqual(entry(store.data, 4).counter, { word: 'STUCK', n: 3 });
  const data = stageCardData(store.data, 4);
  assert.deepEqual([data.ms, data.rank], [18000, 'S']);
  const texts = [];
  const ctx = createCanvasMock();
  ctx.fillText = (t) => texts.push(String(t));
  ctx.measureText = (t) => ({ width: String(t).length * 20 });
  drawStageCard(ctx, data);
  assert.ok(texts.includes('Firewall') && texts.includes('18.0s') && texts.some((t) => t.startsWith('STUCK')));
  texts.length = 0;
  const page = pageFor('2026-12-29');
  drawDailyCard(ctx, { key: page.key, results: page.stages.map((stage) => ({ stage, ms: 30000, rank: 'A' })), ms: 150000, falls: 0, perks: page.perks, counter: null });
  assert.ok(texts.includes('2:30.0') && texts.includes('without a fall') && texts.includes('Tuesday, December 29'));
  assert.equal(CARD_W / CARD_H > 1.9, true, 'the shape links and messages show in full');
  assert.equal(clockText(65400), '1:05.4');
  assert.match(dateText('2027-01-05'), /January 5/);
});
