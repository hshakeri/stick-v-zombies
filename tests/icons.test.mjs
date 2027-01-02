// Our own little pictures (3d/js/icons.js) instead of emoji: everything that names one has one,
// they draw on a canvas and on the page, and no emoji reaches the screen any more.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createCanvasMock } from './support/stub-dom.mjs';
import { StageManager } from '../js/systems/stages.js?v=12.4';
import { shop } from '../js/systems/shop.js?v=12.4';
import { looks } from '../js/systems/looks.js?v=12.4';
import { FILE_ICONS, ICONS, drawIcon, iconSVG } from '../3d/js/icons.js?v=1.0';
import { dressPage, setIcon } from '../3d/js/page_icons.js?v=1.0';
import { BOSS_WEAPON_CATALOG, ENDLESS_MUTATORS, LOOT, ROGUELIKE_PERKS } from '../3d/js/gameplay_features.js?v=18.5';
import { MOVE_ICONS } from '../3d/js/new_foes.js?v=2.4';
import { extendCampaignFor3D } from '../3d/js/campaign3d.js?v=14.8';

globalThis.Path2D ??= class { constructor(d) { this.d = d; } };
const root = new URL('../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');

test('Every picture is made of shapes that can be drawn, on a canvas and on the page', () => {
  assert.ok(Object.keys(ICONS).length > 120);
  for (const [name, shapes] of Object.entries(ICONS)) {
    assert.ok(shapes.length, name);
    for (const { d, fill, line, w } of shapes) {
      assert.match(d, /^M-?[\d.]/, name);
      assert.doesNotMatch(d, /NaN|undefined|null/, name);
      assert.ok(fill || line, `${name}: a shape nobody sees`);
      if (line) assert.ok(w > 0, name);
    }
    const ctx = createCanvasMock();
    let depth = 0;
    let painted = 0;
    ctx.save = () => { depth++; };
    ctx.restore = () => { depth--; };
    ctx.fill = ctx.stroke = () => { painted++; };
    assert.equal(drawIcon(ctx, name, 10, 20, 32), true);
    assert.ok(depth === 0 && painted >= shapes.length, name);
    const svg = iconSVG(name);
    assert.equal(svg.match(/<path /g).length, shapes.length);
    assert.match(svg, /aria-hidden="true"/, 'decoration: the words beside it name the thing');
  }
  assert.equal(iconSVG('no such thing'), '');
  assert.equal(drawIcon(createCanvasMock(), 'no such thing', 0, 0, 10), false);
});

test('Every file on a wall has a picture of its own, in all 34 stages', () => {
  const sm = new StageManager();
  extendCampaignFor3D(sm, { spawnQueue: [], generateWaveQueue() {}, queueWaveRecipe() {}, spawnZombie() {}, update() {} });
  const seen = new Set();
  for (let stage = 1; stage <= 34; stage++) {
    sm.loadStage(stage);
    for (const { label, icon } of sm.desktopIcons) {
      assert.ok(ICONS[FILE_ICONS[label]], `stage ${stage}: ${label}`);
      assert.equal(icon, undefined, `${label}: its picture is found by its name`);
      seen.add(label);
    }
  }
  assert.ok(seen.size > 80, `${seen.size} files`);
  for (const label of Object.keys(FILE_ICONS)) assert.ok(seen.has(label), `${label} hangs nowhere`);
});

test('Every perk, upgrade, weapon, rule of the endless mode and move has a picture, and perks do not share one', () => {
  for (const [what, list] of Object.entries({ perk: ROGUELIKE_PERKS, upgrade: shop.upgrades, weapon: BOSS_WEAPON_CATALOG, rule: ENDLESS_MUTATORS })) {
    for (const { id, icon } of list) assert.ok(ICONS[icon], `${what} ${id}: ${icon}`);
  }
  for (const icon of Object.values(MOVE_ICONS)) assert.ok(ICONS[icon], icon);
  for (const [kind, { icon, color }] of Object.entries(LOOT)) assert.ok(ICONS[icon] && color, kind);
  for (const list of [ROGUELIKE_PERKS, shop.upgrades, BOSS_WEAPON_CATALOG]) assert.equal(new Set(list.map((p) => p.icon)).size, list.length);
});

test('Every picture is used somewhere', () => {
  const files = ['js/', 'js/systems/', 'js/entities/', '2d/', '3d/js/'].flatMap((dir) => readdirSync(new URL(dir, root)).filter((f) => f.endsWith('.js') && f !== 'icons.js').map((f) => dir + f));
  const all = files.map(read).join('\n') + read('index.html') + read('3d/index.html');
  const named = new Set(Object.values(FILE_ICONS));
  for (const name of Object.keys(ICONS)) assert.ok(named.has(name) || all.includes(`'${name}'`) || all.includes(`"${name}"`), name);
});

test('The page gets its pictures at the start, and one that stays the same is left alone', () => {
  let writes = 0;
  const el = (data) => ({ dataset: data, html: '', get innerHTML() { return this.html; }, set innerHTML(v) { writes++; this.html = v; } });
  const cart = el({ icon: 'cart' });
  const fist = el({ sign: 'attack' });
  dressPage({ querySelectorAll: (q) => (q === '[data-icon]' ? [cart] : [fist]) });
  assert.match(cart.html, /<svg/);
  assert.match(fist.html, /vbtn-sign/);
  assert.equal(looks.icon, iconSVG, 'the upgrades draw theirs with it');
  writes = 0;
  setIcon(cart, 'cart');
  assert.equal(writes, 0);
  setIcon(cart, 'muted');
  assert.equal(cart.dataset.icon, 'muted');
  for (const page of ['index.html', '3d/index.html']) {
    for (const [, name] of read(page).matchAll(/data-icon="([^"]+)"/g)) assert.ok(ICONS[name], `${page}: ${name}`);
    for (const id of ['punch', 'pencil', 'grab', 'hook', 'roll', 'block', 'super']) assert.match(read(page), new RegExp(`id="skill-${id}"[\\s\\S]{0,120}data-sign="\\w+"`), `${page}: ${id}`);
  }
});

test('No emoji reaches the screen: they look different on every device', () => {
  const EMOJI = /[\u{1F000}-\u{1FAFF}\u231A\u231B\u23E9-\u23FF\u2600-\u2604\u2614\u2620-\u2623\u2692-\u26A1\u26D3\u2702\u2705\u2708\u270A-\u270D\u270F\u2712\u2728\u2744\u274C\u2753-\u2757\u2764\u267E\u2B05-\u2B07\u2B1B\u2B1C\uFE0F]/u;
  // Words of the speech system: a mood is drawn (bubble_art.js), a badge loses its sign on the tag (tagLabel).
  const SPEECH = new Set(['story.js', 'speech3d.js', 'bubble_art.js', 'voice_fx.js', 'voice_lines.js']);
  const INSIDE = /mood|badge|cured_chef:/i;
  for (const dir of ['js/', 'js/engine/', 'js/systems/', 'js/entities/', '2d/', '3d/js/']) {
    for (const file of readdirSync(new URL(dir, root)).filter((f) => f.endsWith('.js') && !SPEECH.has(f))) {
      read(dir + file).split('\n').forEach((text, i) => {
        const code = text.replace(/(^|\s)(\/\/|\*|\/\*).*$/, '');
        if (EMOJI.test(code) && !INSIDE.test(code)) assert.fail(`${dir}${file}:${i + 1}: ${code.trim().slice(0, 90)}`);
      });
    }
  }
  for (const page of ['index.html', '3d/index.html']) read(page).split('\n').forEach((text, i) => assert.ok(!EMOJI.test(text), `${page}:${i + 1}: ${text.trim().slice(0, 90)}`));
});
