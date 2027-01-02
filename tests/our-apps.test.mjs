// Our own names. Stages 28 to 31 play inside four apps made up for this game
// (3d/js/our_apps.js), stages 18 to 26 in places of ours, and the secret boss is a cook of ours, so the
// names and signature colours of real apps and other games stay out of what we ship.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createCanvasMock } from './support/stub-dom.mjs';
import { drawBoard, drawHotelSign, drawJukeSign } from '../3d/js/room_props_d.js?v=1.3';
import { drawCinemaScreen } from '../3d/js/room_props_c.js?v=1.3';
import { drawPlaceRoom2D } from '../2d/places2d.js?v=2.1';
import { APPS, lidAt } from '../3d/js/our_apps.js?v=1.8';
import { ROUTE } from '../3d/js/route.js?v=1.9';
import { STAGE_OPTIONS_2D } from '../2d/expansion2d.js?v=16.0';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ROOMS = [[28, 'video_studio', drawCinemaScreen], [29, 'browser_cache', drawHotelSign], [30, 'music_player', drawJukeSign], [31, 'slides', drawBoard]];

/** A canvas that writes down its texts and colours, and counts what it saves. */
function notebook() {
  const ctx = createCanvasMock();
  const seen = { texts: [], colors: new Set(), depth: 0 };
  ctx.fillText = (t) => { seen.texts.push(String(t)); seen.colors.add(String(ctx.fillStyle).toLowerCase()); };
  ctx.fillRect = () => seen.colors.add(String(ctx.fillStyle).toLowerCase());
  ctx.fill = () => seen.colors.add(String(ctx.fillStyle).toLowerCase());
  ctx.save = () => { seen.depth++; };
  ctx.restore = () => { seen.depth--; };
  return { ctx, seen };
}

test('Our names: no real app, no Minecraft creature, place or block and no Mario is named anywhere in the game', () => {
  const files = ['index.html', '3d/index.html'];
  for (const dir of ['js', '2d', '3d/js', 'css']) {
    for (const f of readdirSync(join(ROOT, dir), { recursive: true })) if (/\.(js|css)$/.test(f)) files.push(`${dir}/${f}`);
  }
  assert.ok(files.length > 100);
  for (const f of files) {
    let text = readFileSync(join(ROOT, f), 'utf8');
    if (f === '3d/js/debug_overlay.js') text = text.replace(/browser: .*/, ''); // the browser you play in
    const hit = text.match(/.{0,40}(you ?tube|spotify|google|\bchrome\b|incognito|omnibox|minecraft|mojang|\bnether\b|mario\b|bowser|bowsy|koopa|nintendo|creeper|enderman|ender ?dragon|herobrine|elytra|\bcreaking\b|stronghold|end.?portal|\baether|ancient.?city|deep.?dark|pale.?(?:garden|oak|moss)|far.?lands|sculk|\bender\b|netherite|deepslate|eyeblossom|holystone|purpur|swiss.?cheese|12,?550,?821|\btnt\b|crafting.?table|cobblestone|obsidian|terracotta|netherrack|sandstone|bedrock|command.?block|lucky.?block|grass.?block|\boverworld\b|minecart|redstone|diamond.?(?:sword|pick|katana)|voxel.?bow|golden.?apple|\bwarden).{0,40}/i);
    assert.equal(hit, null, `${f}: ${hit?.[0]}`);
  }
});

test('Our apps: each room signs itself in both editions, in colours of its own', () => {
  const theirs = ['#ff0033', '#ff0000', '#1db954', '#4285f4', '#ea4335', '#fbbc05', '#fbbc04', '#34a853', '#202124'];
  for (const [stage, theme, drawSign] of ROOMS) {
    for (const draw of [
      (ctx) => assert.equal(drawPlaceRoom2D(ctx, { theme, stageTime: 1.7, bounds: { minX: -1100, maxX: 1100, minY: -700 }, entranceDoor: { x: -900 } }, 0, (sky) => { ctx.fillStyle = sky[1]; ctx.fillRect(); }), true),
      (ctx) => drawSign(ctx) // the same sign hangs in the 3D room (rooms3d_c.js)
    ]) {
      const { ctx, seen } = notebook();
      draw(ctx);
      assert.equal(seen.depth, 0, `${theme} leaves the canvas as it was`);
      assert.ok(seen.texts.includes(APPS[stage]), `${APPS[stage]} signs its room`);
      for (const c of theirs) assert.equal(seen.colors.has(c), false, `${theme} uses ${c}`);
    }
  }
});

test('Our apps: the level lists call the stages what the map calls them', () => {
  const page = readFileSync(join(ROOT, '3d/index.html'), 'utf8');
  for (const [stage] of ROOMS) {
    const { name } = ROUTE[stage - 1];
    assert.ok(STAGE_OPTIONS_2D.find((o) => o.value === stage).label.endsWith(name));
    assert.ok(page.includes(`${stage}: ${name}</button>`));
  }
});

test('Our apps: the one viewer blinks now and then, and otherwise stares', () => {
  let shut = 0;
  for (let t = 0; t < 60; t += 1 / 60) { const lid = lidAt(t); assert.ok(lid >= 0 && lid <= 1); shut += lid > 0.5; }
  assert.ok(shut > 60 && shut < 180, `${shut} of 3600 frames`);
});
