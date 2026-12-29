import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { Camera } from '../js/engine/camera.js?v=11.2';
import { IMPACT_PROFILES, SPLATTER_LIMITS, ParticleSystem, particles } from '../js/engine/particles.js?v=11.2';
import {
  BOSS_SPEECH_EVENTS,
  MAX_SPEECH_BUBBLES,
  MAX_SPEECH_CHARS,
  MAX_SPEECH_LINES,
  SPEECH_CORPUS,
  SpeechBubbleManager,
  speech
} from '../js/engine/speech.js?v=11.2';
import { AllyManager, allies } from '../js/entities/allies.js?v=11.2';
import { DarkLord } from '../js/entities/dark_lord.js?v=11.2';
import { H4C3R } from '../js/entities/h4c3r.js?v=11.2';
import { KingOrange } from '../js/entities/king_orange.js?v=11.2';
import { LuckyOrb } from '../js/entities/lucky_orb.js?v=11.2';
import { ATTACK_BUFFER_SECONDS, JAVELIN_METER_COST, MOVE_DEFINITIONS, Player } from '../js/entities/player.js?v=11.2';
import { ProjectileManager, projectiles } from '../js/entities/projectiles.js?v=11.2';
import { Zombie } from '../js/entities/zombies.js?v=11.2';
import { weapons } from '../js/entities/weapons.js?v=11.2';
import { combat } from '../js/systems/combat.js?v=11.2';
import { SaveSystem, save } from '../js/systems/save.js?v=11.2';
import { shop } from '../js/systems/shop.js?v=11.2';
import { Game } from '../js/main.js?v=11.2';
import { CAMPAIGN_BEATS, MAX_ENVIRONMENT_DECORATIONS, StageManager } from '../js/systems/stages.js?v=11.2';
import {
  ABSOLUTE_ACTIVE_ENEMY_CAP,
  MAX_BOSS_HELPERS,
  MAX_RECIPE_PACK_SIZE,
  MIN_RECIPE_PACK_SIZE,
  NORMAL_ACTIVE_ENEMY_CAP,
  WAVE_RECIPES,
  WAVE_RECIPE_TOTALS,
  WaveDirector,
  waves
} from '../js/systems/waves.js?v=11.2';

const RELEASE_MODULE_VERSION = '11.2';

function listJavaScriptFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return listJavaScriptFiles(path);
    return entry.isFile() && entry.name.endsWith('.js') ? [path] : [];
  });
}

test('browser module graph uses one coherent cache version', () => {
  const jsRoot = fileURLToPath(new URL('../js/', import.meta.url));
  const graphFiles = [...listJavaScriptFiles(jsRoot), fileURLToPath(import.meta.url)];
  const expectedSuffix = `.js?v=${RELEASE_MODULE_VERSION}`;
  const relativeImport = /from\s+['"](\.{1,2}\/[^'"]+\.js(?:\?[^'"]*)?)['"]/g;
  let importCount = 0;

  for (const file of graphFiles) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(relativeImport)) {
      importCount += 1;
      assert.ok(
        match[1].endsWith(expectedSuffix),
        `${file} has an unversioned or mismatched import: ${match[1]}`
      );
    }
  }

  const html = readFileSync(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');
  assert.match(html, new RegExp(`js/main\\.js\\?v=${RELEASE_MODULE_VERSION}`));
  assert.ok(importCount >= 60, `expected the complete module graph, found ${importCount} imports`);
});

test('every import of the same module uses one ?v= string across 2D, 3D, HTML entrypoints and tests', () => {
  // Browsers and Node ESM treat `x.js?v=1` and `x.js?v=2` as two modules, which
  // duplicates singletons and caches; this guards the whole repo, not just js/.
  const root = fileURLToPath(new URL('../', import.meta.url));
  const skipDirs = new Set(['node_modules', '.git', 'legacy', 'lib', '_site', '_site_test']); // _site*: local builds (scripts/build-site.mjs)
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(join(dir, entry.name));
      } else if (/\.(?:m?js|html)$/.test(entry.name)) {
        files.push(join(dir, entry.name));
      }
    }
  };
  walk(root);

  const specifier = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|<script[^>]*\bsrc\s*=\s*)(['"])([^'"]+?\.m?js)(\?[^'"]*)?\1/g;
  const versionsByModule = new Map();
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(specifier)) {
      if (/^[a-z]+:/i.test(match[2])) continue;
      const target = relative(root, resolve(dirname(file), match[2]));
      const query = match[3] || '(none)';
      const line = source.slice(0, match.index).split('\n').length;
      if (!versionsByModule.has(target)) versionsByModule.set(target, new Map());
      const byQuery = versionsByModule.get(target);
      if (!byQuery.has(query)) byQuery.set(query, []);
      byQuery.get(query).push(`${relative(root, file)}:${line}`);
    }
  }

  const mismatches = [];
  for (const [target, byQuery] of versionsByModule) {
    if (byQuery.size > 1) {
      const detail = [...byQuery].map(([query, sites]) => `${query} at ${sites.join(', ')}`).join('; ');
      mismatches.push(`${target}: ${detail}`);
    }
  }
  assert.deepEqual(mismatches, [], `modules imported with more than one ?v= string:\n${mismatches.join('\n')}`);
  assert.ok(versionsByModule.size >= 30, `expected the full 2D + 3D module graph, found ${versionsByModule.size} modules`);
});

test('the main menu exposes the game source without loading it during play', () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const main = readFileSync(join(root, 'js/main.js'), 'utf8');
  assert.match(html, /id="btn-view-code"[^>]*aria-label="View the game code on GitHub \(opens in a new tab\)"[^>]*>[^<]*GAME CODE<\/button>/);
  assert.match(main, /btn-view-code[\s\S]{0,300}window\.open\('https:\/\/github\.com\/hshakeri\/stick-v-zombies\/tree\/main\/js', '_blank', 'noopener,noreferrer'\)/);
  assert.doesNotMatch(html, /href=["']https:\/\/github\.com\/hshakeri\/stick-v-zombies/);
});

test('display typography is self-contained: embedded subset plus safe fallbacks', () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const css = readFileSync(join(root, 'css/style.css'), 'utf8');
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const canvasSources = [
    readFileSync(join(root, 'js/engine/particles.js'), 'utf8'),
    readFileSync(join(root, 'js/systems/stages.js'), 'utf8')
  ].join('\n');

  // The pop-art face is an embedded OFL subset (a data URI — zero remote
  // downloads) with Impact leading the fallback chain for platforms that
  // block data fonts. Core names the face; each edition's stylesheet embeds
  // it, which keeps the 7 KB payload out of the core byte budget.
  assert.match(css, /--font-pop-art:\s*'Bungee',\s*Impact,/);
  assert.doesNotMatch(css, /@font-face/, 'the embed lives in the edition stylesheets, not core');
  const payloads = new Set();
  for (const rel of ['2d/style2d.css', '3d/css/style3d.css']) {
    const sheet = readFileSync(join(root, rel), 'utf8');
    const fontFace = sheet.match(/@font-face\s*{[^}]+}/);
    assert.ok(fontFace, `${rel} must ship the display font as an @font-face block`);
    assert.match(fontFace[0], /font-family:\s*'?Bungee'?;/, `${rel} must embed the Bungee face`);
    assert.match(fontFace[0], /src:\s*url\(data:font\/woff2;base64,/, `${rel} must embed the font as a data URI`);
    assert.match(sheet, /SIL Open Font License/i, `${rel} must carry the OFL notice with the embed`);
    const base64Payload = fontFace[0].match(/base64,([A-Za-z0-9+/=]+)/)?.[1] ?? '';
    assert.ok(base64Payload.length > 0 && base64Payload.length < 40_000, `${rel}: the embedded subset stays small`);
    payloads.add(base64Payload);
    assert.doesNotMatch(sheet, /Permanent Marker|cursive/i);
    assert.doesNotMatch(sheet, /url\(\s*["']?https?:\/\//i, 'fonts must never be fetched remotely');
  }
  assert.equal(payloads.size, 1, 'both editions embed the same font subset');
  assert.doesNotMatch(`${css}\n${html}\n${canvasSources}`, /Permanent Marker|cursive/i);
  assert.doesNotMatch(css, /url\(\s*["']?https?:\/\//i, 'fonts must never be fetched remotely');
});

test('mobile safe-area calc operators keep required CSS whitespace', () => {
  const css = readFileSync(fileURLToPath(new URL('../css/style.css', import.meta.url)), 'utf8');
  assert.doesNotMatch(css, /calc\([^)]*\dpx[+-]env\(/);
  assert.equal(css.match(/\d+px \+ env\(/g)?.length, 7);
});

function createCanvasContextMock() {
  const calls = {
    restore: 0,
    save: 0,
    scale: [],
    translate: []
  };

  const context = new Proxy({}, {
    get(target, property) {
      // Own properties win, exactly like a real CanvasRenderingContext2D:
      // callers may shadow save/restore with instrumented versions.
      if (property in target) return target[property];
      if (property === 'save') return () => { calls.save += 1; };
      if (property === 'restore') return () => { calls.restore += 1; };
      if (property === 'scale') return (...args) => { calls.scale.push(args); };
      if (property === 'translate') return (...args) => { calls.translate.push(args); };
      return () => {};
    },
    set(target, property, value) {
      target[property] = value;
      return true;
    }
  });

  return { calls, context };
}

test('projectile drawing balances every canvas save and restore', () => {
  const manager = new ProjectileManager();
  manager.hazards.push({
    x: 0,
    y: 0,
    radius: 20,
    duration: 1,
    maxDuration: 1,
    color: '#0f0'
  });
  manager.sketchBlocks.push({
    x: 0,
    y: 0,
    width: 60,
    height: 60,
    type: 'obsidian',
    hp: 100,
    maxHp: 100
  });
  manager.projectiles.push(
    { type: 'javelin', x: 10, y: -20, rotation: 0 },
    { type: 'doom_laser', x: 20, y: -30, facing: 1, beamWidth: 20 }
  );

  const { calls, context } = createCanvasContextMock();
  manager.draw(context);

  assert.equal(calls.save, 5, 'the fixture should exercise all draw save sites');
  assert.equal(calls.restore, calls.save, 'canvas state must not leak between frames');
});

test('a landed anvil damages nearby zombies exactly once', () => {
  particles.reset();
  const manager = new ProjectileManager();
  let damageCalls = 0;
  const zombie = {
    x: 0,
    y: 0,
    radius: 18,
    isDead: false,
    takeDamage() {
      damageCalls += 1;
    }
  };
  const camera = { addShake() {} };

  manager.projectiles.push({
    type: 'anvil',
    x: 0,
    y: -5,
    vx: 0,
    vy: 100,
    gravity: 1600,
    radius: 35,
    damage: 180,
    isHostile: false,
    isLanded: false,
    life: 4
  });

  manager.update(0.1, 0, [zombie], null, camera);
  manager.update(0.1, 0, [zombie], null, camera);
  manager.update(0.1, 0, [zombie], null, camera);

  assert.equal(damageCalls, 1);
  assert.equal(manager.projectiles[0].isLanded, true);
  particles.reset();
});

test('Red ally ground slam damages each nearby zombie exactly once', () => {
  particles.reset();
  const manager = new AllyManager();
  let damageCalls = 0;
  const zombie = {
    x: 20,
    y: 0,
    isDead: false,
    takeDamage() {
      damageCalls += 1;
    }
  };
  const camera = { addShake() {} };

  manager.activeAllies.push({
    type: 'red',
    x: 0,
    y: -10,
    facing: 1,
    pose: 'dive_kick',
    timer: 0,
    readyTimer: 0,
    life: 2.5,
    hasActed: false,
    isAlly: true,
    isTargetable: false,
    retreating: false,
    hurtTimer: 0
  });

  manager.update(0.01, 0, [zombie], null, camera);
  for (let i = 0; i < 5; i += 1) {
    manager.update(0.3, 0, [zombie], null, camera);
  }

  assert.equal(damageCalls, 1);
  assert.equal(manager.activeAllies[0].hasActed, true);
  particles.reset();
});

test('Red and Green have a real vulnerable ready beat before their assists fire', () => {
  particles.reset();
  speech.reset();

  for (const type of ['red', 'green']) {
    const manager = new AllyManager();
    const walker = new Zombie(80, 0, 'walker', 1);
    walker.isGrounded = true;
    let playerHits = 0;
    const player = {
      x: 0, y: 0, isDead: false,
      takeDamage() { playerHits += 1; },
      heal() {}
    };
    const camera = { addShake() {}, addZoomPunch() {} };
    assert.equal(manager.summonAlly(type, player.x, 0, 1, [walker]), true);

    for (let frame = 0; frame < 90 && !manager.recoveryStates[type]; frame += 1) {
      walker.update(1 / 60, 0, player, [], camera, [], [walker], manager.getCombatTargets());
      manager.update(1 / 60, 0, [walker], player, camera);
    }

    assert.equal(manager.recoveryStates[type], true, `${type} should be interceptable before acting`);
    assert.equal(manager.activeAllies[0]?.hasActed, false, `${type} should lose an unsafe assist`);
    assert.equal(playerHits, 0, `${type} should visibly intercept the nearby bite`);
  }

  particles.reset();
  speech.reset();
});

test('runner leap contact can intercept every real stick-ally summon', () => {
  particles.reset();
  speech.reset();

  for (const type of ['red', 'blue', 'yellow', 'green']) {
    const manager = new AllyManager();
    const runner = new Zombie(200, 0, 'runner', 1);
    runner.isGrounded = true;
    let playerHits = 0;
    const player = {
      x: 0, y: 0, isDead: false,
      takeDamage() { playerHits += 1; },
      heal() {}
    };
    const camera = { addShake() {}, addZoomPunch() {} };
    manager.summonAlly(type, 0, 0, 1, [runner]);

    for (let frame = 0; frame < 120 && !manager.recoveryStates[type]; frame += 1) {
      runner.update(1 / 60, 0, player, [], camera, [], [runner], manager.getCombatTargets());
      manager.update(1 / 60, 0, [runner], player, camera);
    }

    assert.equal(manager.recoveryStates[type], true, `${type} should be able to block a runner leap`);
    assert.equal(playerHits, 0);
  }

  particles.reset();
  speech.reset();
});

test('stunning a runner cancels its leap contact instead of delaying the hit', () => {
  const runner = new Zombie(0, -20, 'runner', 1);
  runner.leapActive = true;
  runner.applyStun(0.2);
  assert.equal(runner.leapActive, false);
});

test('ally calls and Yellow turrets stay inside the arena at an outward wall', () => {
  particles.reset();
  const manager = new AllyManager();
  const camera = { addShake() {}, addZoomPunch() {} };
  const player = { heal() {} };

  assert.equal(manager.summonAlly('yellow', 1075, 0, 1, []), true);
  assert.ok(manager.activeAllies[0].x <= 1030);
  for (let frame = 0; frame < 60; frame += 1) {
    manager.update(1 / 60, 0, [], player, camera);
  }

  assert.equal(manager.turrets.length, 1);
  assert.ok(Math.abs(manager.turrets[0].x) <= 1030);

  const cursorManager = new AllyManager();
  assert.equal(cursorManager.summonAlly('cursor', 1075, 0, 1, []), true);
  assert.ok(Math.abs(cursorManager.activeCursors[0].startX) <= 1030);

  for (const side of [-1, 1]) {
    const kingManager = new AllyManager();
    kingManager.reset(false, false, true);
    kingManager.summonAlly('king', 0, 0, 1);
    Object.assign(kingManager.activeAllies[0], { x: 0, y: 0, hasActed: true, timer: 1 });
    kingManager.update(1, 0, [], { x: side * 1075, facing: -side }, camera);
    assert.ok(Math.abs(kingManager.activeAllies[0].x) <= 1030, `King escaped at side ${side}`);
  }
  particles.reset();
});

test('one zombie hit interrupts an ally and starts one extended recovery', () => {
  particles.reset();
  speech.reset();
  const manager = new AllyManager();
  assert.equal(manager.summonAlly('blue', 0, 0, 1, []), true);
  const ally = manager.activeAllies[0];
  ally.y = -80;
  manager.update(0.01, 0, [], { heal() {} }, { addShake() {} });

  assert.equal(manager.getCombatTargets()[0], ally);
  assert.equal(ally.takeDamage(15, 1), true);
  const recovery = manager.maxCooldowns.blue + 4;
  assert.equal(ally.retreating, true);
  assert.equal(ally.hasActed, false, 'an unsafe summon should lose its pending assist');
  assert.equal(manager.cooldowns.blue, recovery);
  assert.equal(manager.recoveryStates.blue, true);
  assert.equal(manager.getCombatTargets().length, 0);

  assert.equal(ally.takeDamage(15, 1), false);
  assert.equal(manager.cooldowns.blue, recovery, 'the same injury must not stack twice');

  manager.reset(false, true);
  assert.equal(manager.cooldowns.blue, recovery, 'stage cleanup should preserve injury recovery');
  manager.reset(false);
  assert.equal(manager.cooldowns.blue, 0, 'a full reset should clear recovery');
  particles.reset();
  speech.reset();
});

test('defeating King Orange frees exactly one permanent friendly King', () => {
  allies.reset(true);
  combat.resetRun();
  particles.reset();
  speech.reset();
  try {
    const boss = new KingOrange(240, 0);
    boss.facing = -1;
    boss.hp = 1;
    assert.equal(boss.takeDamage(99, 1, 300, false), 1);
    assert.equal(boss.isDead, true);
    assert.equal(allies.unlocked.king, true);
    assert.equal(allies.activeAllies.filter((ally) => ally.type === 'king').length, 1);
    const friendly = allies.activeAllies[0];
    assert.notEqual(friendly, boss, 'the hostile replay must not be reused as friendly AI');
    assert.equal(friendly.isAlly, true);
    assert.equal(friendly.facing, -1);
    boss.die();
    assert.equal(allies.activeAllies.filter((ally) => ally.type === 'king').length, 1);
  } finally {
    allies.reset(true);
    combat.resetRun();
    particles.reset();
    speech.reset();
  }
});

test('friendly King attacks malware, recovers from injury, and follows late-stage lifecycle', () => {
  particles.reset();
  speech.reset();
  const manager = new AllyManager();
  const camera = { addShake() {}, addZoomPunch() {} };
  let hostileHits = 0;
  let orangeHits = 0;
  const hostile = {
    x: 220, y: 0, isDead: false, isBoss: false,
    takeDamage() { hostileHits += 1; }
  };
  const player = {
    x: 0, y: 0, facing: 1, isDead: false,
    heal() {}, takeDamage() { orangeHits += 1; }
  };

  manager.reset(false, false, true);
  manager.update(0.3, 0, [hostile], player, camera);
  let telegraphRadius = 0;
  const { context } = createCanvasContextMock();
  context.ellipse = (_x, _y, radius) => { telegraphRadius = Math.max(telegraphRadius, radius); };
  manager.draw(context);
  assert.equal(telegraphRadius, 620, 'the cast ring must disclose the full staff sweep');
  for (let frame = 0; frame < 90 && hostileHits === 0; frame += 1) {
    manager.update(1 / 60, 0, [hostile], player, camera);
  }
  assert.equal(hostileHits, 1);
  assert.equal(orangeHits, 0);
  assert.equal(manager.activeAllies.filter((ally) => ally.type === 'king').length, 1);

  const king = manager.activeAllies[0];
  assert.equal(king.takeDamage(20, 1), true);
  assert.equal(manager.recoveryStates.king, true);
  assert.equal(manager.cooldowns.king, manager.maxCooldowns.king + 4);
  for (let second = 0; second < manager.maxCooldowns.king + 4; second += 1) {
    manager.update(1, 0, [], player, camera);
  }
  assert.equal(manager.activeAllies.filter((ally) => ally.type === 'king').length, 1);
  assert.equal(manager.activeAllies[0].retreating, false);

  manager.reset(false, false, false);
  manager.update(1 / 60, 0, [], player, camera);
  assert.equal(manager.activeAllies.length, 0, 'stage 11 retry restores the boss, not the ally');
  manager.reset(false, false, true);
  manager.update(1 / 60, 0, [], player, camera);
  assert.equal(manager.activeAllies[0]?.type, 'king', 'stage 12+ retry or Continue restores the ally');
  particles.reset();
  speech.reset();
});

test('a nearby zombie targets an ally and never redirects a stored bite', () => {
  const camera = { addShake() {} };
  let playerHits = 0;
  let allyHits = 0;
  const player = {
    x: 48, y: 0, isDead: false,
    takeDamage() { playerHits += 1; }
  };
  const ally = {
    x: 24, y: 0, isAlly: true, isDead: false,
    isTargetable: true, retreating: false,
    takeDamage() { allyHits += 1; }
  };
  const walker = new Zombie(0, 0, 'walker', 1);
  walker.isGrounded = true;

  walker.update(0.01, 0, player, [], camera, [], [walker], [ally]);
  walker.update(0.3, 0, player, [], camera, [], [walker], [ally]);
  assert.equal(allyHits, 1);
  assert.equal(playerHits, 0);

  const secondWalker = new Zombie(0, 0, 'walker', 1);
  secondWalker.isGrounded = true;
  allyHits = 0;
  secondWalker.update(0.01, 0, player, [], camera, [], [secondWalker], [ally]);
  ally.isTargetable = false;
  ally.retreating = true;
  secondWalker.update(0.3, 0, player, [], camera, [], [secondWalker], [ally]);
  assert.equal(allyHits, 0);
  assert.equal(playerHits, 0, 'a telegraphed ally bite must miss instead of snapping to Orange');
});

test('hostile zombie projectiles can interrupt a targetable ally', () => {
  particles.reset();
  const manager = new ProjectileManager();
  let allyHits = 0;
  const ally = {
    x: 0, y: 0, height: 60, radius: 18,
    isAlly: true, isDead: false, isTargetable: true, retreating: false,
    takeDamage() {
      allyHits += 1;
      this.isTargetable = false;
      this.retreating = true;
    }
  };
  const player = { x: 500, y: 0, isDead: false, isRolling: false, isAwakened: false, takeDamage() {} };
  manager.projectiles.push({
    type: 'acid', x: 0, y: -30, vx: 0, vy: 0,
    radius: 12, damage: 8, isHostile: true, life: 1
  });

  manager.update(0.016, 0, [], player, { addShake() {} }, [ally]);

  assert.equal(allyHits, 1);
  assert.equal(manager.projectiles.length, 0);
  particles.reset();
});

test('Animator cursor prioritizes a boss over ordinary nearby enemies', () => {
  const manager = new AllyManager();
  const brute = { x: 20, y: 0, type: 'brute', isBoss: false, isDead: false };
  const boss = { x: 500, y: 0, type: 'king_orange', isBoss: true, isDead: false };

  assert.equal(manager.summonAlly('cursor', 0, 0, 1, [brute, boss]), true);
  assert.equal(manager.activeCursors[0].targetZombie, boss);
});

test('enemy spawns stay safely across the arena from both entrances', () => {
  const director = new WaveDirector();
  const fromLeftEntrance = director.getSafeSpawnX({ x: -920 });
  const fromRightEntrance = director.getSafeSpawnX({ x: 920 });

  assert.ok(fromLeftEntrance > 0, 'left entrance should spawn enemies on the right');
  assert.ok(fromRightEntrance < 0, 'right entrance should spawn enemies on the left');
  assert.ok(Math.abs(fromLeftEntrance + 920) >= 380);
  assert.ok(Math.abs(fromRightEntrance - 920) >= 380);
  assert.ok(fromLeftEntrance >= -920 && fromLeftEntrance <= 920);
  assert.ok(fromRightEntrance >= -920 && fromRightEntrance <= 920);
});

test('particle system enforces its cap and reset clears every effect pool', () => {
  const system = new ParticleSystem();
  for (let i = 0; i < system.maxParticles + 50; i += 1) {
    system.particles.push({ life: 1, x: 0, y: 0, vx: 0, vy: 0 });
  }

  system.update(0);
  assert.equal(system.particles.length, system.maxParticles);

  system.damageTexts.push({});
  system.slashArcs.push({});
  system.shockwaves.push({});
  system.comicPopups.push({});
  system.limbDebris.push({});
  system.speedlinesTimer = 1;
  system.speedlinesMax = 1;
  system.reset();

  assert.deepEqual({
    particles: system.particles.length,
    damageTexts: system.damageTexts.length,
    slashArcs: system.slashArcs.length,
    shockwaves: system.shockwaves.length,
    comicPopups: system.comicPopups.length,
    limbDebris: system.limbDebris.length,
    speedlinesTimer: system.speedlinesTimer,
    speedlinesMax: system.speedlinesMax
  }, {
    particles: 0,
    damageTexts: 0,
    slashArcs: 0,
    shockwaves: 0,
    comicPopups: 0,
    limbDebris: 0,
    speedlinesTimer: 0,
    speedlinesMax: 0
  });
});

test('camera conversions use logical canvas size and round-trip world points', () => {
  const camera = new Camera({
    width: 1600,
    height: 1200,
    clientWidth: 800,
    clientHeight: 600
  });
  camera.x = 120;
  camera.y = -80;
  camera.zoom = 1.25;
  camera.shakeOffsetX = 6;
  camera.shakeOffsetY = -4;

  const center = camera.worldToScreen(camera.x, camera.y);
  assert.deepEqual(center, { x: 406, y: 296 });

  const world = { x: 360, y: -212 };
  const screen = camera.worldToScreen(world.x, world.y);
  const roundTrip = camera.screenToWorld(screen.x, screen.y);
  assert.ok(Math.abs(roundTrip.x - world.x) < 1e-9);
  assert.ok(Math.abs(roundTrip.y - world.y) < 1e-9);

  const { calls, context } = createCanvasContextMock();
  camera.apply(context);
  camera.restore(context);
  assert.deepEqual(calls.translate[0], [406, 296]);
  assert.deepEqual(calls.scale[0], [1.25, 1.25]);
  assert.equal(calls.save, 1);
  assert.equal(calls.restore, 1);
});

test('wide viewports cannot zoom beyond the painted arena framing', () => {
  const camera = new Camera({
    width: 3840,
    height: 2160,
    clientWidth: 1920,
    clientHeight: 1080
  });
  const minimumZoom = camera.getMinimumZoom();

  camera.zoom = 0.78;
  camera.targetZoom = 0.78;
  camera.update(1 / 60, { x: 0, y: 0, facing: 1, vx: 1200, vy: 0 }, 30);

  assert.ok(minimumZoom > 0.78);
  assert.ok(camera.zoom >= minimumZoom);
  assert.ok(1920 / camera.zoom <= camera.maxX - camera.minX - 64 + 1e-9);

  const fourKCamera = new Camera({ clientWidth: 3840, clientHeight: 2160 });
  const renderRatio = fourKCamera.getRenderPixelRatio(2);
  assert.ok(renderRatio < 2);
  assert.ok(3840 * 2160 * renderRatio * renderRatio <= 10_000_000 + 1e-6);
});

test('the backing-store ratio obeys ten million pixels on 4K and ultrawide screens', () => {
  for (const [width, height] of [[3840, 2160], [7680, 4320], [10000, 4000]]) {
    const camera = new Camera({ clientWidth: width, clientHeight: height });
    const ratio = camera.getRenderPixelRatio(2);
    const backingWidth = Math.floor(width * ratio);
    const backingHeight = Math.floor(height * ratio);
    assert.ok(backingWidth * backingHeight <= 10_000_000, `${width}x${height} allocated too many pixels`);
    assert.ok(ratio <= 2);
  }
});

test('short-screen camera anchor keeps the ground above touch controls', () => {
  const camera = new Camera({ clientWidth: 667, clientHeight: 375 });
  camera.snapTo({ x: 0, y: 0, facing: 1 });

  const ground = camera.worldToScreen(0, 0);
  assert.ok(ground.y < 250, `ground should stay above the pad, received y=${ground.y}`);
});

test('camera focus cues and zoom punches stay brief and bounded', () => {
  const camera = new Camera({ clientWidth: 800, clientHeight: 600 });
  const target = { x: -300, y: 0, facing: 1, vx: 0, vy: 0 };

  assert.equal(camera.focusOn(420, -180, 0.5, 0.9), true);
  camera.addZoomPunch(5);
  assert.ok(camera.zoomPunch <= 0.1);
  camera.update(0.05, target, 1);
  assert.ok(camera.targetX > target.x, 'focus should pan toward the authored cue');

  for (let i = 0; i < 20; i += 1) camera.update(0.05, target, 1);
  assert.equal(camera.focusCue, null);
  assert.ok(Math.abs(camera.zoomPunch) < 0.001);
});

test('reachable crowd sizes still trigger the bounded horde zoom', () => {
  const calmCamera = new Camera({ clientWidth: 800, clientHeight: 600 });
  const hordeCamera = new Camera({ clientWidth: 800, clientHeight: 600 });
  const target = { x: 0, y: 0, facing: 1, vx: 0, vy: 0 };

  calmCamera.update(1 / 60, target, 6);
  hordeCamera.update(1 / 60, target, 12);

  assert.equal(calmCamera.targetZoom, 1);
  assert.ok(hordeCamera.targetZoom < calmCamera.targetZoom);
  assert.ok(hordeCamera.targetZoom >= 0.92);
});

test('reduced-motion camera focus cannot sweep across the arena', () => {
  const camera = new Camera({ clientWidth: 800, clientHeight: 600 });
  camera.motionScale = 0.28;
  camera.targetX = 0;
  camera.targetY = -100;
  camera.targetZoom = 1;

  camera.focusOn(900, -500, 1, 0.8);

  assert.ok(Math.abs(camera.focusCue.x - camera.targetX) <= 90);
  assert.ok(Math.abs(camera.focusCue.y - camera.targetY) <= 55);
  assert.ok(camera.focusCue.duration <= 0.55);
  assert.ok(Math.abs(camera.focusCue.zoom - camera.targetZoom) < 0.08);
});

test('the Dark Lord doom laser applies one readable full hit', () => {
  particles.reset();
  const manager = new ProjectileManager();
  const damage = [];
  const player = {
    x: 100,
    y: 0,
    iFrames: 0,
    isDead: false,
    isRolling: false,
    isAwakened: false,
    takeDamage(amount) {
      damage.push(amount);
      this.iFrames = 0.9;
    }
  };
  const camera = { addShake() {} };
  manager.projectiles.push({
    type: 'doom_laser',
    x: 0,
    y: -30,
    vx: 0,
    vy: 0,
    facing: 1,
    beamWidth: 32,
    damage: 35,
    duration: 1.2,
    isHostile: true,
    hitPlayer: false,
    life: 1.2
  });

  manager.update(0.1, 0, [], player, camera);
  manager.update(0.1, 0, [], player, camera);

  assert.deepEqual(damage, [35]);
  assert.equal(manager.projectiles[0].hitPlayer, true);
  particles.reset();
});

test('boss drawing is pure and cannot leak particles while paused', () => {
  particles.reset();
  const boss = new DarkLord(0, 0);
  boss.isAwakened = true;
  boss.renderer.draw = () => {};
  const { context } = createCanvasContextMock();

  for (let i = 0; i < 20; i += 1) boss.draw(context);

  assert.equal(particles.particles.length, 0);
});

test('new-run resets restore upgrades and clear transient systems', () => {
  shop.upgrades[0].level = 3;
  weapons.anvilDamage = 999;
  allies.maxCooldowns.red = 2;
  allies.cooldowns.red = 8;
  allies.activeAllies.push({ type: 'red' });
  projectiles.projectiles.push({ type: 'anvil' });
  projectiles.sketchBlocks.push({ type: 'obsidian' });
  projectiles.hazards.push({ type: 'acid' });
  speech.bubbles.push({ text: 'stale' });
  particles.particles.push({ life: 1 });
  combat.score = 9000;
  combat.ink = 999;
  combat.totalKills = 42;
  combat.inkDrops.push({ value: 5 });

  shop.reset();
  allies.reset(true);
  projectiles.reset();
  speech.reset();
  particles.reset();
  combat.resetRun(50);
  const player = new Player(0, 0);

  assert.ok(shop.upgrades.every(upgrade => upgrade.level === 0));
  assert.equal(weapons.anvilDamage, 150);
  assert.equal(allies.maxCooldowns.red, 10);
  assert.equal(allies.cooldowns.red, 0);
  assert.equal(allies.activeAllies.length, 0);
  assert.equal(projectiles.projectiles.length, 0);
  assert.equal(projectiles.sketchBlocks.length, 0);
  assert.equal(projectiles.hazards.length, 0);
  assert.equal(speech.bubbles.length, 0);
  assert.equal(particles.particles.length, 0);
  assert.deepEqual(
    { score: combat.score, ink: combat.ink, kills: combat.totalKills, drops: combat.inkDrops.length },
    { score: 0, ink: 50, kills: 0, drops: 0 }
  );
  assert.deepEqual(
    { hp: player.hp, maxHp: player.maxHp, damage: player.damageMultiplier, speed: player.speed },
    { hp: 100, maxHp: 100, damage: 1, speed: 340 }
  );
});

test('post-Dark-Lord stages do not wrap back to the desktop', () => {
  const manager = new StageManager();
  manager.loadStage(18);

  assert.equal(manager.currentStage, 18);
  assert.equal(manager.maxStage, 18);
  assert.notEqual(manager.stageName, 'Main Desktop');
  assert.notEqual(manager.theme, 'desktop');
});

test('stage 14 advances through both clan replays, Lucky Orb, and H4C3R', () => {
  const manager = new StageManager();
  manager.currentStage = 14;
  let completions = 0;
  const advancedStages = [];

  const advanceResult = manager.resolveStageExit(
    15,
    () => { completions += 1; },
    stage => advancedStages.push(stage)
  );
  manager.currentStage = 15;
  const creeperResult = manager.resolveStageExit(
    16,
    () => { completions += 1; },
    stage => advancedStages.push(stage)
  );
  manager.currentStage = 16;
  const catResult = manager.resolveStageExit(
    17,
    () => { completions += 1; },
    stage => advancedStages.push(stage)
  );
  manager.currentStage = 17;
  const orbResult = manager.resolveStageExit(18, () => { completions += 1; }, stage => advancedStages.push(stage));
  manager.currentStage = 18;
  const completionResult = manager.resolveStageExit(19, () => { completions += 1; }, stage => advancedStages.push(stage));

  assert.equal(advanceResult, 'advance');
  assert.equal(creeperResult, 'advance');
  assert.equal(catResult, 'advance');
  assert.equal(orbResult, 'advance');
  assert.equal(completionResult, 'complete');
  assert.equal(completions, 1);
  assert.deepEqual(advancedStages, [15, 16, 17, 18]);
});

test('late campaign waves are handcrafted, capped, and route both new bosses', () => {
  for (const stage of [11, 12, 13, 14, 15, 16, 17, 18]) {
    const director = new WaveDirector();
    director.generateWaveQueue(stage);
    assert.ok(director.spawnQueue.length <= 30, `stage ${stage} queued too many enemies`);
    if (stage === 11) assert.ok(director.spawnQueue.some(entry => entry.type === 'king_orange'));
    if (stage === 15) assert.ok(director.spawnQueue.some(entry => entry.type === 'creeper_lord'));
    if (stage === 16) assert.ok(director.spawnQueue.some(entry => entry.type === 'giant_cat'));
    if (stage === 17) assert.ok(director.spawnQueue.some(entry => entry.type === 'lucky_orb'));
    if (stage === 18) assert.ok(director.spawnQueue.some(entry => entry.type === 'h4c3r'));
  }
});

test('wave director never spawns beyond its active-enemy budget', () => {
  const director = new WaveDirector();
  const enemyStub = () => ({ isDead: false, update() {} });
  director.isWaveActive = true;
  director.spawnTimer = 0;
  director.zombies = Array.from({ length: director.maxActiveEnemies }, enemyStub);
  director.spawnQueue = [{ type: 'walker', delay: 0.1 }];
  let spawnCalls = 0;
  director.spawnZombie = () => {
    spawnCalls += 1;
    director.zombies.push(enemyStub());
  };

  director.update(0.1, { x: 0, y: 0 }, 0, [], { addShake() {} }, () => {});
  assert.equal(spawnCalls, 0);
  assert.equal(director.zombies.length, director.maxActiveEnemies);

  director.zombies.pop();
  director.spawnTimer = 0;
  director.update(0.1, { x: 0, y: 0 }, 0, [], { addShake() {} }, () => {});
  assert.equal(spawnCalls, 1);
  assert.equal(director.zombies.length, director.maxActiveEnemies);
});

test('stage laser hazards respect player invulnerability frames', () => {
  const manager = new StageManager();
  manager.loadStage(14);
  const laser = manager.laserHazards[0];
  let damageCalls = 0;
  const player = {
    x: laser.x + laser.width * 0.5,
    y: laser.y + 30,
    isDead: false,
    isRolling: false,
    isAwakened: false,
    iFrames: 0.5,
    takeDamage() {
      damageCalls += 1;
      this.iFrames = 0.8;
    }
  };
  const inactiveWave = { isWaveActive: false, spawnQueue: [], zombies: [] };

  manager.update(0.01, player, inactiveWave, () => {});
  assert.equal(damageCalls, 0);

  player.iFrames = 0;
  manager.update(0.01, player, inactiveWave, () => {});
  assert.equal(damageCalls, 1);
});

test('clearing a stage gives the exit a brief camera cue', () => {
  projectiles.reset();
  const manager = new StageManager();
  manager.loadStage(12);
  const calls = [];
  const camera = {
    focusOn(...args) { calls.push(['focus', ...args]); },
    addZoomPunch(amount) { calls.push(['zoom', amount]); }
  };
  const player = { x: -800, y: 0, isDead: false };
  const clearedWave = { isWaveActive: true, spawnQueue: [], zombies: [] };
  projectiles.projectiles.push(
    { type: 'enemy_shot', isHostile: true },
    { type: 'pencil_spear', isHostile: false }
  );
  projectiles.hazards.push({ type: 'acid' });

  manager.update(0.016, player, clearedWave, () => {}, camera);

  assert.equal(manager.exitDoor.isOpen, true);
  assert.equal(calls[0][0], 'focus');
  assert.equal(calls[1][0], 'zoom');
  assert.deepEqual(projectiles.projectiles.map((entry) => entry.type), ['pencil_spear']);
  assert.equal(projectiles.hazards.length, 0);
  projectiles.reset();
});

/** Runs with one stage of a script loaded (the real one is 3d/js/story.js, checked in story.test.mjs). */
function withBeat(stage, run, extra = {}) {
  const beat = Object.freeze({
    act: 'CHAPTER 1: TEST', mission: 'FIND THE BUTTON', clearText: 'BUTTON FOUND!', clue: 'IT LEADS DOWNSTAIRS',
    bossLabel: null, allyReaction: { ally: 'yellow', line: 'I MADE A BUTTON.' }, ...extra
  });
  CAMPAIGN_BEATS[stage] = beat;
  try { run(beat); } finally { delete CAMPAIGN_BEATS[stage]; }
}

test('stage clear fires the written ally reaction and campaign clue', () => withBeat(6, () => {
  projectiles.reset();
  particles.reset();
  speech.reset();
  const manager = new StageManager();
  manager.loadStage(6);
  const player = { x: -800, y: 0, isDead: false };
  const clearedWave = { isWaveActive: true, spawnQueue: [], zombies: [] };

  manager.update(0.016, player, clearedWave, () => {}, null);

  const beat = CAMPAIGN_BEATS[6];
  const banners = particles.damageTexts.filter((entry) => entry.isBanner).map((entry) => entry.text);
  assert.ok(banners.some((text) => text.includes(beat.clearText)), 'the clear banner shows the story clearText');
  assert.ok(banners.some((text) => text.includes(beat.clue)), 'the clue banner surfaces the campaign trace');
  const reactionBubble = speech.bubbles.find((bubble) => bubble.speakerType === `ally-${beat.allyReaction.ally}`);
  assert.ok(reactionBubble, 'the authored allyReaction line spawns as a speech bubble');
  assert.equal(reactionBubble.text, beat.allyReaction.line);
  const bannerYs = particles.damageTexts.filter((entry) => entry.isBanner && Math.abs(entry.x - player.x) < 340).map((entry) => entry.y);
  const uniqueYs = new Set(bannerYs.map((y) => Math.round(y)));
  assert.equal(uniqueYs.size, bannerYs.length, 'simultaneous banners occupy distinct lanes');
  projectiles.reset();
  particles.reset();
  speech.reset();
}));

test('H4C3R defeat enters the trophy room after its full framing beat', () => {
  projectiles.reset();
  const manager = new StageManager();
  manager.loadStage(18);
  const calls = [];
  const exits = [];
  const camera = {
    focusOn(...args) { calls.push(['focus', ...args]); },
    addZoomPunch(amount) { calls.push(['zoom', amount]); }
  };
  const player = { x: -800, y: 0, isDead: false };
  const clearedWave = { isWaveActive: true, spawnQueue: [], zombies: [] };
  const enterRoom = (nextStage) => {
    exits.push(nextStage);
    manager.enterTrophyRoom();
  };

  manager.update(0.016, player, clearedWave, enterRoom, camera);
  assert.equal(manager.exitDoor.isOpen, true);
  assert.deepEqual(calls, [], 'the exit pan must not overwrite the boss defeat focus');

  for (let i = 0; i < 112; i += 1) manager.update(0.016, player, clearedWave, enterRoom, camera);
  assert.deepEqual(exits, [], 'the full 1.8s defeat line and boss explosion must remain visible');
  for (let i = 0; i < 2; i += 1) manager.update(0.016, player, clearedWave, enterRoom, camera);
  assert.deepEqual(exits, [19]);
  assert.equal(manager.isTrophyRoom, true);
  assert.deepEqual(calls, [], 'the room transition replaces the obsolete final-door pan');

  const doomed = new StageManager();
  doomed.loadStage(18);
  const deadExits = [];
  const deadPlayer = { x: -800, y: 0, isDead: true };
  const previousRank = save.data.best.stageRanks[18];
  delete save.data.best.stageRanks[18];
  try {
    doomed.update(0.016, deadPlayer, clearedWave, (stage) => deadExits.push(stage), camera);
    for (let i = 0; i < 120; i += 1) doomed.update(0.016, deadPlayer, clearedWave, (stage) => deadExits.push(stage), camera);
    assert.deepEqual(deadExits, [], 'a simultaneous knockout must resolve as game over, not victory');
    assert.equal(doomed.isObjectiveComplete, false);
    assert.equal(doomed.exitDoor.isOpen, false);
    assert.equal(save.data.best.stageRanks[18], undefined, 'a failed double-KO cannot save a final-stage rank');
  } finally {
    if (previousRank === undefined) delete save.data.best.stageRanks[18];
    else save.data.best.stageRanks[18] = previousRank;
  }
});

test('the trophy room is deterministic, peaceful, and labels King Orange as freed', () => {
  const first = new StageManager();
  first.loadStage(18);
  first.laserHazards.push({ stale: true });
  first.errorPopups.push({ stale: true });
  first.enterTrophyRoom();
  const second = new StageManager();
  second.enterTrophyRoom();

  assert.equal(first.currentStage, 18, 'the epilogue must not invent a nineteenth campaign stage');
  assert.equal(first.maxStage, 18);
  assert.equal(first.stageName, 'Trophy Room');
  assert.equal(first.theme, 'trophy');
  assert.equal(first.isObjectiveComplete, true);
  assert.equal(first.exitDoor.isOpen, true);
  assert.deepEqual(first.laserHazards, []);
  assert.deepEqual(first.errorPopups, []);
  assert.deepEqual(first.environmentDecorations, second.environmentDecorations);
  const labels = first.desktopIcons.map((icon) => icon.label);
  assert.deepEqual(labels, ['TITAN', 'DARK LORD', 'KING FREED', 'CREEPER LORD', 'GIANT CAT', 'LUCKY ORB', 'H4C3R']);
  assert.ok(first.platforms.some((platform) => platform.title.includes('RESTORE.KEY // 3/3')));

  const { context, calls } = createCanvasContextMock();
  first.draw(context, 0);
  assert.equal(calls.save, calls.restore, 'the trophy-room renderer must balance canvas state');
  first.loadStage(18);
  assert.equal(first.isTrophyRoom, false, 'loading a combat stage clears epilogue state');
});

test('the trophy-room Results door completes once without starting another wave', () => {
  const manager = new StageManager();
  manager.enterTrophyRoom();
  const player = { x: manager.exitDoor.x, y: manager.exitDoor.y, isDead: false };
  const stoppedWave = { isWaveActive: false, spawnQueue: [], zombies: [] };
  const exits = [];

  for (let i = 0; i < 30; i += 1) manager.update(0.016, player, stoppedWave, (stage) => exits.push(stage));
  assert.deepEqual(exits, [19]);
  assert.equal(manager.exitDoor.isOpen, false);
});

test('boss-stage exit pans wait for the death explosion focus', () => withBeat(11, () => {
  const manager = new StageManager();
  manager.loadStage(11);
  const calls = [];
  const camera = {
    focusOn(...args) { calls.push(['focus', ...args]); },
    addZoomPunch(amount) { calls.push(['zoom', amount]); }
  };
  const player = { x: manager.exitDoor.x, y: 0, isDead: false };
  const clearedWave = { isWaveActive: true, spawnQueue: [], zombies: [] };
	let exits = 0;

	manager.update(0.016, player, clearedWave, () => { exits += 1; }, camera);
  assert.equal(manager.exitDoor.isOpen, true);
  assert.deepEqual(calls, []);
	for (let i = 0; i < 50; i += 1) manager.update(0.016, player, clearedWave, () => { exits += 1; }, camera);
	assert.deepEqual(calls, [], 'the full 0.8s death focus must remain unobstructed');
	assert.equal(exits, 0, 'standing at the door cannot cut the explosion short');
	for (let i = 0; i < 4; i += 1) manager.update(0.016, player, clearedWave, () => { exits += 1; }, camera);
	assert.equal(calls[0][0], 'focus');
	assert.equal(calls[1][0], 'zoom');
	for (let i = 0; i < 25; i += 1) manager.update(0.016, player, clearedWave, () => { exits += 1; }, camera);
	assert.equal(exits, 1, 'door entry resumes after the framing and hold complete');
}, { bossLabel: 'KING ORANGE' }));

test('new boss renderers are pure and expose the wave-director contract', () => {
  particles.reset();
  const bosses = [
    new KingOrange(10, 0), new Zombie(0, 0, 'creeper_lord', 15),
    new Zombie(0, 0, 'giant_cat', 16), new LuckyOrb(0, 0), new H4C3R(-10, 0)
  ];
  const { context } = createCanvasContextMock();

  for (const boss of bosses) {
    if (boss.renderer) boss.renderer.draw = () => {};
    assert.equal(boss.isBoss, true);
    assert.ok(Number.isFinite(boss.x));
    assert.ok(Number.isFinite(boss.y));
    assert.ok(Number.isFinite(boss.radius));
    assert.ok(Number.isFinite(boss.maxHp) && boss.maxHp > 0);
    for (let i = 0; i < 10; i += 1) boss.draw(context);
  }

	assert.equal(particles.particles.length, 0);
});

test('Creeper Clan bosses retain their block-built video silhouettes', () => {
  for (const type of ['creeper_lord', 'giant_cat']) {
    const { calls, context } = createCanvasContextMock();
    const rects = [];
    const lines = [];
    let cursor = [0, 0];
    context.fillRect = (x, y, width, height) => rects.push({ x, y, width, height, color: context.fillStyle });
    context.moveTo = (x, y) => { cursor = [x, y]; };
    context.lineTo = (x, y) => { lines.push([...cursor, x, y, context.strokeStyle]); cursor = [x, y]; };

    const boss = new Zombie(0, 0, type, type === 'creeper_lord' ? 15 : 16);
    boss.draw(context);
    assert.equal(calls.save, calls.restore, `${type} must balance canvas state`);
    assert.ok(boss.speechOffsetY <= -205, `${type} speech must clear its silhouette`);
    assert.ok(boss.bannerOffsetY <= (type === 'creeper_lord' ? -260 : -225), `${type} reveal must clear its silhouette`);

    if (type === 'giant_cat') {
      assert.ok(rects.some(({ width, height }) => width >= 130 && height >= 60), 'cat keeps its long cuboid body');
      assert.ok(rects.some(({ width, height }) => width >= 95 && height >= 80), 'cat keeps its oversized cuboid head');
      assert.ok(rects.filter(({ color }) => color === '#fff4df').length >= 2, 'cat keeps white block feet');
      assert.ok(rects.some(({ color }) => color === '#4fba42'), 'cat keeps its visible green eye');
    } else {
      assert.ok(rects.some(({ width, height, color }) => width >= 75 && height >= 65 && color === '#a8d867'), 'lord keeps an olive cube head');
      assert.equal(rects.filter(({ y, width, height, color }) => y > -40 && width >= 40 && height >= 25 && color === '#a8d867').length, 2, 'lord keeps two huge block feet');
      assert.ok(lines.filter((line) => line[4] === '#edc85a').length >= 7, 'lord keeps the crown fan');
      assert.ok(lines.some(([, y1, , y2, color]) => color === '#9a7438' && Math.abs(y2 - y1) >= 150), 'lord keeps the full-height staff');
    }
  }
});

test('Creeper Lord and Giant Cat telegraphs are fair at 30, 60, and 120Hz', () => {
  const camera = { addShake() {}, focusOn() {} };
  for (const rate of [30, 60, 120]) {
    const dt = 1 / rate;
    for (const [type, move, warning] of [
      ['creeper_lord', 'creeper_blast', 0.78],
      ['giant_cat', 'cat_swipe', 0.58]
    ]) {
      let hits = 0;
      const target = { x: 60, y: 0, isDead: false, takeDamage() { hits += 1; } };
      const boss = new Zombie(0, 0, type, type === 'creeper_lord' ? 15 : 16);
      assert.equal(boss.hookClass, 'anchor');
      assert.equal(boss.beginHeavyAction(move, target.x), true);
      assert.ok(boss.actionDuration >= warning);
      boss.takeDamage(1, 1, 100);
      assert.equal(boss.actionPhase, 'windup', 'a light hit cannot erase a warned boss move');
      while (boss.actionTimer > dt) {
        boss.updateHeavyAction(dt, [target], camera);
        assert.equal(hits, 0, `${type} damaged before contact at ${rate}Hz`);
      }
      boss.updateHeavyAction(dt, [target], camera);
      assert.equal(hits, 1, `${type} should apply one contact at ${rate}Hz`);
      for (let i = 0; i < rate; i += 1) boss.updateHeavyAction(dt, [target], camera);
      assert.equal(hits, 1, `${type} repeated the same hit at ${rate}Hz`);
    }
  }
  particles.reset();
  speech.reset();
});

test('Giant Cat pounce uses swept contact and clan bosses route through the wave director', () => {
  let hits = 0;
  const target = { x: 260, y: 0, radius: 18, isDead: false, takeDamage() { hits += 1; } };
  const cat = new Zombie(0, 0, 'giant_cat', 16);
  cat.beginHeavyAction('cat_pounce', 500);
  cat.updateHeavyAction(0.69, [target], { addShake() {} });
  assert.equal(hits, 0, 'pounce warning cannot damage');
  cat.updateHeavyAction(0.3, [target], { addShake() {} });
  assert.equal(hits, 1, 'a low-frame pounce cannot tunnel through Orange');
  cat.updateHeavyAction(0.03, [target], { addShake() {} });
  assert.equal(hits, 1, 'pounce damages each target once');

  const director = new WaveDirector();
  director.currentWave = 15;
  director.spawnZombie('creeper_lord', { x: 0 }, 0, { addShake() {}, focusOn() {}, addZoomPunch() {} });
  assert.equal(director.bossZombie?.type, 'creeper_lord');
  assert.equal(director.bossZombie?.isBoss, true);
  particles.reset();
  speech.reset();
});

test('Giant Cat full update keeps its pounce inside the warned lane at 10Hz', () => {
  let hits = 0;
  let outsideHits = 0;
  const player = { x: 100, y: 0, radius: 18, isDead: false, takeDamage() { hits += 1; } };
  const outside = {
    x: 220, y: 0, radius: 18, isDead: false, isAlly: true, isTargetable: true,
    takeDamage() { outsideHits += 1; }
  };
  const camera = { addShake() {} };
  const cat = new Zombie(0, 0, 'giant_cat', 16);
  assert.ok(cat.attackCooldown >= 1, 'the opening move waits until the reveal is readable');
  cat.isGrounded = true;
  cat.beginHeavyAction('cat_pounce', player.x);
  cat.update(.67, 0, player, [], camera, [], [], [outside]);
  assert.equal(cat.x, 0);
  cat.update(.02, 0, player, [], camera, [], [], [outside]);
  assert.equal(cat.actionPhase, 'dash');
  assert.equal(cat.x, 0, 'the windup-to-dash frame cannot move without a sweep');
  cat.update(.1, 0, player, [], camera, [], [], [outside]);
  cat.update(.1, 0, player, [], camera, [], [], [outside]);
  assert.ok(Math.abs(cat.x - cat.leapTargetX) < .001, 'pounce stops at its marked endpoint');
  assert.equal(hits, 1);
  assert.equal(outsideHits, 0, 'targets beyond the warned lane are safe');
	const airborne = { x: cat.x, y: cat.y - 40, radius: 18, isGrounded: false, isDead: false,
	  takeDamage() { throw new Error('the ground lane hit an airborne target'); } };
	cat.actionPhase = 'idle';
	cat.beginHeavyAction('cat_pounce', airborne.x);
	cat.update(.69, 0, airborne, [], camera);
	cat.update(.1, 0, airborne, [], camera);
  particles.reset();
  speech.reset();
});

test('holding jump evades medium and maximum-range Giant Cat pounces', () => {
  const dt = 1 / 60;
  const camera = { addShake() {} };
  for (const distance of [200, 326]) {
    const player = new Player(distance, 0);
    player.isGrounded = true;
    const cat = new Zombie(0, 0, 'giant_cat', 16);
    cat.isGrounded = true;
    cat.beginHeavyAction('cat_pounce', player.x);
    const input = { actions: { jump: true, jumpPressed: true } };
    for (let frame = 0; frame < 90; frame += 1) {
      player.update(dt, input, 0, [], [cat], camera, []);
      input.actions.jumpPressed = false;
      cat.update(dt, 0, player, [], camera);
    }
    assert.equal(player.hp, player.maxHp, `held jump failed at ${distance} units`);
  }
  particles.reset();
  speech.reset();
});

test('Lucky Orb art is deterministic, balanced, and state-readable', () => {
	const render = (phase, state) => {
		const trace = [];
		const context = new Proxy({}, {
			get(target, property) {
				if (property in target) return target[property];
				return (...args) => trace.push([String(property), ...args]);
			},
			set(target, property, value) {
				target[property] = value;
				trace.push([String(property), value]);
				return true;
			}
		});
		const orb = new LuckyOrb(80, 0);
		Object.assign(orb, { phase, state, animTimer: 1.125, stateTimer: 0.4, stateDuration: 0.8 });
		orb.rollTargetX = -360;
		orb.dropXs.set([-180, 0, 180]);
		const before = [orb.x, orb.y, orb.stateTimer, orb.attackIndex, ...orb.dropXs];
		orb.draw(context);
		assert.deepEqual([orb.x, orb.y, orb.stateTimer, orb.attackIndex, ...orb.dropXs], before);
		assert.equal(trace.filter(([op]) => op === 'save').length, trace.filter(([op]) => op === 'restore').length);
		assert.ok(trace.every((entry) => entry.slice(1).every((value) =>
			typeof value !== 'number' || Number.isFinite(value))));
		const primitives = new Set([
			'arc', 'beginPath', 'closePath', 'ellipse', 'fill', 'fillRect', 'fillText',
			'lineTo', 'moveTo', 'stroke', 'strokeRect'
		]);
		const primitiveCount = trace.filter(([op]) => primitives.has(op)).length;
		assert.ok(primitiveCount < 180, `${state} emitted ${primitiveCount} drawing primitives`);
		return trace;
	};
	assert.deepEqual(render(1, 'idle'), render(1, 'idle'));
	const idleStyles = render(1, 'idle').flat();
	assert.ok(idleStyles.includes('#ffffff') && idleStyles.includes('#ffd43b'));
	const phaseStyles = render(2, 'phase_shift').flat();
	assert.ok(phaseStyles.includes('#ef5cff'), 'phase shift should briefly reveal H4C3R corruption');
	const dropStyles = render(2, 'drop_active').flat();
	assert.ok(['#55dfff', '#687080', '#ef4b3f'].every((color) => dropStyles.includes(color)));
	render(1, 'roll_windup');
	render(1, 'roll_active');
});

test('Lucky Orb roll and prize drop damage only after their telegraphs and only once', () => {
  const camera = { addShake() {}, addZoomPunch() {}, focusOn() {} };
  for (const hz of [30, 60, 120]) {
    const dt = 1 / hz;
    let rollHits = 0;
    const player = {
      x: 0, y: 0, vx: 0, height: 60, radius: 16,
      isDead: false, isRolling: false, isAwakened: false, iFrames: 0,
      takeDamage() { rollHits += 1; }
    };
    const orb = new LuckyOrb(-420, 0);
    orb.startRoll(player, camera);
    const warning = orb.stateDuration;
    let elapsed = 0;
    while (elapsed + dt < warning) {
      orb.update(dt, 0, player, [], camera);
      elapsed += dt;
    }
    assert.equal(rollHits, 0, `${hz}Hz roll damaged during warning`);
    for (let frame = 0; frame < hz * 2 && orb.state !== 'recovery'; frame += 1) {
      orb.update(dt, 0, player, [], camera);
    }
    assert.equal(rollHits, 1, `${hz}Hz roll should sweep-hit once`);

    // The bouncing roll only threatens near the ground: a player standing
    // in a hop gap (mid-air crossing point) must never be touched.
    let gapHits = 0;
    const gapPlayer = {
      x: -85, y: 0, vx: 0, height: 60, radius: 16,
      isDead: false, isRolling: false, isAwakened: false, iFrames: 0,
      takeDamage() { gapHits += 1; }
    };
    const gapOrb = new LuckyOrb(-420, 0);
    gapOrb.startRoll({ ...gapPlayer, x: 0 }, camera);
    for (let frame = 0; frame < hz * 3 && gapOrb.state !== 'recovery'; frame += 1) {
      gapOrb.update(dt, 0, gapPlayer, [], camera);
    }
    assert.equal(gapHits, 0, `${hz}Hz roll must not hit a player in a hop gap`);

    let dropHits = 0;
    player.takeDamage = () => { dropHits += 1; };
    orb.x = 420;
    orb.startDrops(player, camera);
    const dropWarning = orb.stateDuration;
    elapsed = 0;
    while (elapsed + dt < dropWarning) {
      orb.update(dt, 0, player, [], camera);
      elapsed += dt;
    }
    assert.equal(dropHits, 0, `${hz}Hz drop damaged during warning`);
    for (let frame = 0; frame < hz * 2 && orb.state !== 'recovery'; frame += 1) {
      orb.update(dt, 0, player, [], camera);
    }
    assert.equal(dropHits, 1, `${hz}Hz prize drop should hit once`);
  }
});

test('Lucky Orb speech follows roll, drop, phase, and defeat events', () => {
  const calls = [];
  const originalShoutBoss = speech.shoutBoss;
  speech.shoutBoss = (...args) => { calls.push(args); return true; };
  try {
    const orb = new LuckyOrb(0, 0);
    const player = { x: 300, y: 0, vx: 0 };
    const camera = { addShake() {}, addZoomPunch() {}, focusOn() {} };
    orb.startRoll(player, camera);
    orb.startDrops(player, camera);
    orb.beginPhaseTwo(camera);
    orb.die();
  } finally {
    speech.shoutBoss = originalShoutBoss;
  }
  assert.deepEqual(calls.map((call) => call[3]), ['roll', 'drop', 'phase', 'defeat']);
  assert.ok(calls.every((call) => call[2] === 'luckyOrb'));
  assert.deepEqual(calls.slice(0, 2).map((call) => call[5].cooldownMs), [2800, 2800]);
  const manager = new SpeechBubbleManager(() => 0);
  const anchor = new LuckyOrb(0, 0);
  manager.shoutBoss(0, 0, 'luckyOrb', 'intro', 1.5, { anchor, cooldownMs: 0 });
  assert.equal(manager.bubbles[0].anchorOffsetY, -108);
});

test('boss telegraphs stay grounded and H4C3R has one wave-owned intro', () => {
  const player = new Player(0, 0);
  const bossTarget = {
    x: 20,
    y: 0,
    radius: 30,
    height: 84,
    isDead: false,
    isBoss: true,
    vy: 0,
    takeDamage() {}
  };

  player.checkMeleeHits([bossTarget], 110, 1, 0, false, '#fff', null, true);
  assert.equal(bossTarget.vy, 0);
  assert.equal(player.airJuggleTarget, null);

  const h4c3r = new H4C3R(300, 0);
  h4c3r.actionCooldown = 10;
  const focusCalls = [];
  h4c3r.update(
    0.016,
    0,
    { x: -300, y: 0, vx: 0, isDead: false, isRolling: false, isAwakened: false },
    [],
    { focusOn(...args) { focusCalls.push(args); } },
    []
  );
  assert.equal(focusCalls.length, 0, 'the wave director owns the only boss intro focus');
});

test('freeze slows King Orange time and movement by the same factor', () => {
  const simulateDash = (frozen) => {
    const boss = new KingOrange(0, 0);
    boss.state = 'gold_dash';
    boss.stateTimer = 0.24;
    boss.vx = 610;
    boss.facing = 1;
    if (frozen) boss.freezeTimer = 1;
    const player = { x: -900, y: 0, isDead: false, isRolling: false, isAwakened: false };
    let frames = 0;
    while (boss.state === 'gold_dash' && frames < 100) {
      boss.update(0.01, 0, player, [], null, []);
      frames += 1;
    }
    return boss.x;
  };

  const normalDistance = simulateDash(false);
  const frozenDistance = simulateDash(true);
  assert.ok(Math.abs(normalDistance - frozenDistance) < 6, `${normalDistance} vs ${frozenDistance}`);
});

test('boss-owned cleanup cannot strand the projectile that dealt the final hit', () => {
  projectiles.reset();
  const boss = new KingOrange(0, 0);
  boss.hp = 1;
  projectiles.projectiles.push(
    {
      type: 'king_block', owner: boss.projectileOwner, x: 400, y: -30,
      vx: 0, vy: 0, radius: 18, damage: 1, isHostile: true, life: 1
    },
    {
      type: 'pencil_spear', x: 0, y: -30, vx: 0, vy: 0,
      radius: 18, damage: 20, isHostile: false, life: 1, pierce: 0
    }
  );

  projectiles.update(0.016, 0, [boss], null, { addShake() {} });

  assert.equal(boss.isDead, true);
  assert.deepEqual(projectiles.projectiles, []);
  allies.reset(true);
  projectiles.reset();
});

test('H4C3R packet dash sweeps across low-frame movement without tunneling', () => {
  const boss = new H4C3R(-935, 0);
  Object.assign(boss, {
    state: 'packet_dash', stateDuration: 0.28, stateTimer: 0.28,
    dashStartX: -935, dashTargetX: 935, dashDirection: 1, attackHit: false
  });
  let hits = 0;
  const player = {
    x: 690, y: 0, isDead: false, isRolling: false, isAwakened: false, iFrames: 0,
    takeDamage() { hits += 1; }
  };
  for (let frame = 0; frame < 6; frame += 1) boss.update(0.05, 0, player, [], null, []);
  assert.equal(hits, 1);
});

test('Dark Lord death clears waves, ViraBots, their darts, and the doom laser', () => {
  projectiles.reset();
  const boss = new DarkLord(0, 0);
  boss.facing = 1;
  const player = { x: 700, y: 0, isDead: false, isRolling: false, isAwakened: false, takeDamage() {} };
  const camera = { addShake() {}, addZoomPunch() {} };

  Object.assign(boss, { state: 'energy_waves', stateTimer: 0, comboStep: 0 });
  boss.updateAI(0.01, 0, player, camera, []);
  Object.assign(boss, { state: 'summon_virabots', stateTimer: 0, isAwakened: false });
  boss.updateAI(0.01, 0, player, camera, []);
  Object.assign(boss, { state: 'doom_laser', stateTimer: 1.3, doomLaserFired: false });
  boss.updateAI(0.01, 0, player, camera, []);
  const bot = projectiles.projectiles.find((effect) => effect.type === 'virabot');
  bot.shootTimer = 0;
  projectiles.update(1 / 60, 0, [], player, camera, []);

  assert.ok(['dark_wave', 'virabot', 'vira_dart', 'doom_laser'].every(
    (type) => projectiles.projectiles.some((effect) => effect.type === type && effect.owner === boss)
  ));
  boss.die();
  assert.equal(projectiles.projectiles.some((effect) => effect.owner === boss), false);
  projectiles.reset();
});

test('Dark Lord resists freeze and briefly pauses attacks when stunned', () => {
  const player = { x: 900, y: 0, isDead: false };
  const normal = new DarkLord(0, 0);
  const frozen = new DarkLord(0, 0);
  normal.state = frozen.state = 'walk';
  assert.equal(frozen.applyFreeze(4), true);
  normal.update(0.1, 0, player, [], null, []);
  frozen.update(0.1, 0, player, [], null, []);
  assert.ok(frozen.x > 0 && frozen.x < normal.x, `${frozen.x} vs ${normal.x}`);

  const stunned = new DarkLord(0, 0);
  stunned.state = 'walk';
  assert.equal(stunned.applyStun(3), true);
  stunned.update(0.1, 0, player, [], null, []);
  assert.equal(stunned.x, 0);
  assert.equal(stunned.state, 'walk', 'stun should pause rather than skip an attack state');
  assert.ok(stunned.stunTimer > 0);
});

test('crawler, shieldbearer, and Boom-Bug have distinct readable counters', () => {
  particles.reset();
  let crawlerHits = 0;
  const crawlerTarget = { x: 100, y: 0, height: 60, isDead: false, takeDamage() { crawlerHits += 1; } };
  const crawler = new Zombie(0, 0, 'crawler', 2);
  crawler.isGrounded = true;
  assert.ok(crawler.maxHp < 35 && crawler.speed > 175 && crawler.height < 35);
  crawler.update(1 / 60, 0, crawlerTarget, [], { addShake() {} }, [], [crawler], []);
  assert.ok(crawler.crawlerDashTimer > 0);
  crawler.x = 75;
  crawler.update(1 / 60, 0, crawlerTarget, [], { addShake() {} }, [], [crawler], []);
  assert.equal(crawlerHits, 1);

  const shield = new Zombie(0, 0, 'shieldbearer', 4);
  shield.facing = 1;
  const fullHp = shield.hp;
  const reportedBlockedDamage = shield.takeDamage(30, -1, 400);
  const blockedDamage = fullHp - shield.hp;
  assert.equal(reportedBlockedDamage, blockedDamage);
  assert.ok(particles.splatterDroplets.length > 0, 'zombie hits should emit comic crimson droplets');
  shield.hp = fullHp;
  shield.takeDamage(30, 1, 400);
  assert.ok(blockedDamage < 10);
  assert.equal(fullHp - shield.hp, 30);
  shield.hp = fullHp;
  shield.takeDamage(60, -1, 700, true);
  assert.equal(fullHp - shield.hp, 60, 'heavy frontal attacks must break through the shield');

  combat.resetRun();
  const rewardPlayer = new Player(-45, 0);
  const rewardShield = new Zombie(0, 0, 'shieldbearer', 4);
  rewardPlayer.facing = 1;
  rewardPlayer.hp = 50;
  rewardPlayer.lifesteal = 0.5;
  rewardShield.facing = -1;
  rewardPlayer.checkMeleeHits([rewardShield], 100, 30, 400, false, '#fff', null);
  assert.equal(combat.score, 7, 'blocked hits award only applied damage');
  assert.equal(rewardPlayer.hp, 53.5, 'Ink Recharge uses applied damage');
  assert.ok(rewardPlayer.superMeter < 2, 'shield blocks most Awakening gain');

  particles.reset();
  const airborne = new Zombie(0, -220, 'crawler', 2);
  airborne.takeDamage(999, 1, 800, true);
  assert.ok(particles.splatterStains.every((stain) => stain.y >= 0), 'floor stamps stay on a surface');

  let burstHits = 0;
  const burstTarget = { x: 80, y: 0, isDead: false, takeDamage() { burstHits += 1; } };
  const boomBug = new Zombie(0, 0, 'boom_bug', 6);
  assert.equal(boomBug.beginHeavyAction('boom_burst'), true);
  boomBug.updateHeavyAction(0.69, [burstTarget], { addShake() {} });
  assert.equal(burstHits, 0);
  boomBug.updateHeavyAction(0.02, [burstTarget], { addShake() {} });
  assert.equal(burstHits, 1);
  assert.equal(boomBug.isDead, true);
  assert.ok(particles.splatterStains.length > 0, 'Boom-Bug defeat should leave a short comic floor stamp');
  particles.reset();
});

test('self-detonating Boom-Bugs award their kill and bosses report applied damage', () => {
  combat.resetRun();
  const boomBug = new Zombie(0, 0, 'boom_bug', 6);
  assert.equal(boomBug.beginHeavyAction('boom_burst'), true);
  boomBug.updateHeavyAction(0.69, [], { addShake() {} });
  boomBug.updateHeavyAction(0.02, [], { addShake() {} });
  assert.equal(boomBug.isDead, true);
  assert.equal(combat.totalKills, 1, 'a self-detonating Boom-Bug still counts as a kill');
  assert.equal(combat.inkDrops.length, 1, 'the burst drops ink');
  assert.equal(combat.inkDrops[0].value, boomBug.inkReward, 'the drop carries the full ink reward');
  assert.ok(combat.score >= boomBug.scoreReward, 'the burst awards score');

  for (const boss of [
    new DarkLord(0, 0), new KingOrange(0, 0), new Zombie(0, 0, 'creeper_lord', 15),
    new Zombie(0, 0, 'giant_cat', 16), new H4C3R(0, 0), new LuckyOrb(0, 0)
  ]) {
    const name = boss.constructor.name;
    assert.equal(boss.takeDamage(25, 1, 300, false), 25, `${name} reports applied damage`);
    boss.hp = 10;
    assert.equal(boss.takeDamage(999, 1, 300, false), 10, `${name} clamps overkill to remaining hp`);
    assert.equal(boss.takeDamage(50, 1, 300, false), 0, `${name} reports zero once defeated`);
  }
  allies.reset(true);
  combat.resetRun();
  particles.reset();
});

test('Titan and every story boss explode exactly once when defeated', () => {
  combat.resetRun();
  particles.reset();
  speech.reset();
  const originalExplosion = particles.emitBossExplosion;
  const explosions = [];
  particles.emitBossExplosion = function emitTrackedBossExplosion(options) {
    explosions.push(options);
    return originalExplosion.call(this, options);
  };

  try {
    const bosses = [
      new Zombie(0, 0, 'titan_boss', 5),
      new DarkLord(0, 0),
      new KingOrange(0, 0),
      new Zombie(0, 0, 'creeper_lord', 15),
      new Zombie(0, 0, 'giant_cat', 16),
      new LuckyOrb(0, 0),
      new H4C3R(0, 0)
    ];
    for (const boss of bosses) {
      boss.hp = 1;
      assert.ok(boss.takeDamage(99, 1, 300, false) > 0);
      assert.equal(boss.isDead, true);
      const explosionCount = explosions.length;
      boss.die();
      assert.equal(explosions.length, explosionCount, `${boss.type} cannot explode twice`);
    }

    assert.equal(explosions.length, bosses.length);
    assert.deepEqual(explosions.map((entry) => entry.stickFigure), [true, true, true, false, false, false, true]);
    assert.ok(explosions.every((entry) => entry.radius >= 250));
    assert.ok(particles.comicPopups.some((entry) => entry.text === 'KABOOM!'));
    assert.ok(particles.particles.length <= particles.maxParticles);
    assert.ok(particles.shockwaves.length <= particles.maxShockwaves);
    assert.ok(particles.limbDebris.length <= particles.maxLimbDebris);
  } finally {
    particles.emitBossExplosion = originalExplosion;
    allies.reset(true);
    combat.resetRun();
    particles.reset();
    speech.reset();
  }
});

test('wave removal briefly frames a defeated boss before the exit pan', () => {
  const director = new WaveDirector();
  const boss = new KingOrange(720, 0);
  const focusCalls = [];
  const camera = { focusOn(...args) { focusCalls.push(args); } };
  director.isWaveActive = true;
  director.currentWave = 11;
  director.spawnQueue = [];
  director.zombies = [boss];
  boss.die();

  director.update(1 / 60, { x: -800, y: 0, isDead: false }, 0, [], camera, () => {});
  assert.equal(director.zombies.length, 0);
  assert.equal(focusCalls.length, 1);
  assert.equal(focusCalls[0][0], boss.x);
  assert.equal(focusCalls[0][3], 1.06);
  combat.resetRun();
  allies.reset(true);
  particles.reset();
  speech.reset();
});

test('vector hook gathers every lightweight zombie but leaves runners alone', () => {
  particles.reset();
  const player = new Player(0, 0);
  player.isGrounded = true;
  player.facing = 1;
  const walker = new Zombie(140, 0, 'walker', 1);
  const spitter = new Zombie(190, 0, 'spitter', 1);
  const crawler = new Zombie(240, 0, 'crawler', 2);
  const shieldbearer = new Zombie(290, 0, 'shieldbearer', 4);
  const boomBug = new Zombie(340, 0, 'boom_bug', 6);
  const runner = new Zombie(180, 0, 'runner', 1);
  const pullable = [walker, spitter, crawler, shieldbearer, boomBug];
  const targets = [...pullable, runner];
  const originalHp = targets.map((target) => target.hp);

  assert.equal(player.executeVectorHook(targets, { addShake() {}, addZoomPunch() {} }), true);
  assert.equal(player.hookMode, 'pull');
  assert.ok(pullable.every((target) => target.hookPullTimer > 0));
  assert.equal(runner.hookPullTimer, 0);
  assert.deepEqual(targets.map((target) => target.hp), originalHp, 'the utility hook must deal no damage');

  const before = walker.x;
  walker.update(0.1, 0, player, [], { addShake() {} }, [], targets, []);
  assert.ok(walker.x < before, 'persistent hook movement must survive the zombie AI update');
  particles.reset();
});

test('a heavy zombie reverses the hook and pulls Orange without i-frames', () => {
  particles.reset();
  const player = new Player(0, 0);
  player.isGrounded = true;
  player.facing = 1;
  const spitter = new Zombie(180, 0, 'spitter', 1);
  const brute = new Zombie(320, 0, 'brute', 1);
  const bruteX = brute.x;

  player.executeVectorHook([spitter, brute], { addShake() {}, addZoomPunch() {} });

  assert.equal(player.hookMode, 'anchor');
  assert.equal(player.hookPullTarget, brute);
  assert.equal(spitter.hookPullTimer, 0, 'an anchor must override every lightweight catch');
  assert.equal(player.iFrames, 0);
  assert.equal(brute.x, bruteX, 'the heavy target must never be displaced');
  assert.ok(brute.attackCooldown >= 0.35);

  const previousDistance = Math.abs(brute.x - player.x);
  player.updateReverseHookPull(0.1);
  player.applyPhysics(0.1, 0, []);
  assert.ok(Math.abs(brute.x - player.x) < previousDistance);
  assert.equal(player.iFrames, 0, 'the risky pull must not grant invulnerability');

  for (let frame = 0; frame < 30; frame += 1) {
    player.updateReverseHookPull(1 / 60);
    player.applyPhysics(1 / 60, 0, []);
  }
  assert.equal(player.hookPullTimer, 0);
  assert.equal(player.hookPullTarget, null, 'an expired reverse pull must release its enemy reference');
  particles.reset();
});

test('the hook never pushes close zombies away or pulls them beyond arena edges', () => {
  particles.reset();

  const closePlayer = new Player(0, 0);
  closePlayer.isGrounded = true;
  closePlayer.facing = 1;
  const closeWalker = new Zombie(30, 0, 'walker', 1);
  closeWalker.isGrounded = true;
  closePlayer.executeVectorHook([closeWalker], { addShake() {}, addZoomPunch() {} });
  assert.equal(closeWalker.hookPullTimer, 0);
  assert.equal(closeWalker.x, 30);

  for (const side of [-1, 1]) {
    const edgePlayer = new Player(side * 990, 0);
    edgePlayer.isGrounded = true;
    edgePlayer.facing = side;
    const edgeWalker = new Zombie(side * 1090, 0, 'walker', 1);
    edgeWalker.isGrounded = true;
    edgePlayer.executeVectorHook([edgeWalker], { addShake() {}, addZoomPunch() {} });
    edgeWalker.update(0.1, 0, edgePlayer, [], { addShake() {} }, [], [edgeWalker], []);
    assert.ok(Math.abs(edgeWalker.x) <= 1060, `hooked zombie escaped at x=${edgeWalker.x}`);
  }

  particles.reset();
});

test('story-boss hook latches buffer their next action without interrupting a telegraph', () => {
  particles.reset();
  const player = new Player(0, 0);
  player.isGrounded = true;
  player.facing = 1;
  const storyBoss = {
    x: 300, y: 0, radius: 36, height: 90,
    isBoss: true, isDead: false, actionCooldown: 0
  };

  player.executeVectorHook([storyBoss], { addShake() {}, addZoomPunch() {} });
  assert.ok(storyBoss.actionCooldown >= 0.35);
  assert.equal(player.hookPullTarget, storyBoss);
  particles.reset();
});

test('vector hook draw stays balanced and a miss uses the short cooldown', () => {
  particles.reset();
  const player = new Player(0, 0);
  player.isGrounded = true;
  player.renderer.draw = () => {};
  const { calls, context } = createCanvasContextMock();

  player.executeVectorHook([], { addShake() {}, addZoomPunch() {} });
  player.draw(context);

  assert.equal(player.hookMode, 'miss');
  assert.equal(player.hookCooldown, 1);
  assert.equal(calls.save, calls.restore);
  assert.equal(calls.save, 1);
  particles.reset();
});

test('speech corpus gives every ally terse, character-specific banter', () => {
  const allyNames = ['red', 'blue', 'yellow', 'green', 'cursor', 'chosen', 'king'];
  for (const allyName of allyNames) {
    const lines = SPEECH_CORPUS.allies[allyName];
    assert.ok(Array.isArray(lines) && lines.length >= 3, `${allyName} needs its own quips`);
    assert.ok(lines.every(line => line.length <= 24), `${allyName} has an unreadably long quip`);
  }

  let now = 1000;
  const manager = new SpeechBubbleManager(() => now);
  assert.equal(manager.shout(0, 0, 'allies', 'red'), true);
  assert.equal(manager.shout(20, 0, 'allies', 'blue'), true, 'one ally must not silence another');
  assert.equal(manager.shout(0, 0, 'allies', 'red'), false, 'the same speaker should still be throttled');
  now += 400;
  assert.equal(manager.shout(0, 0, 'allies', 'red'), true);
});

test('three simultaneous speech bubbles occupy distinct readable lanes', () => {
  const manager = new SpeechBubbleManager(() => 1000);
  manager.spawnBubble(400, 300, 'ONE!', 'ally-red', 1.4, { speakerKey: 'one', cooldownMs: 0 });
  manager.spawnBubble(400, 300, 'TWO!', 'ally-blue', 1.4, { speakerKey: 'two', cooldownMs: 0 });
  manager.spawnBubble(400, 300, 'THREE!', 'ally-green', 1.4, { speakerKey: 'three', cooldownMs: 0 });
  const { calls, context } = createCanvasContextMock();

  manager.draw(context, null, 800, 600);

  const bubbleYs = calls.translate.slice(-3).map(([, y]) => y);
  assert.equal(new Set(bubbleYs).size, 3);
  assert.ok(bubbleYs.every((y) => y >= 180), 'bubbles should stay below the two-row compact HUD');
});

test('tablet dialogue stays above the two-row skills and ally HUD', () => {
  const manager = new SpeechBubbleManager(() => 1000);
  manager.spawnBubble(450, 700, 'HOOK READY!', 'player', 1.4, {
    speakerKey: 'tablet-hud',
    cooldownMs: 0
  });
  const { calls, context } = createCanvasContextMock();

  manager.draw(context, null, 900, 720);

  const [, bubbleY] = calls.translate.at(-1);
  assert.ok(bubbleY <= 582, `bubble overlapped the tablet hotbar at y=${bubbleY}`);
});

test('an empty speech layer performs no canvas work', () => {
  const manager = new SpeechBubbleManager();
  const { calls, context } = createCanvasContextMock();

  manager.draw(context, null, 800, 600);

  assert.equal(calls.save, 0);
  assert.equal(calls.restore, 0);
});

function collectStringLeaves(value, output = []) {
  if (typeof value === 'string') output.push(value);
  else if (Array.isArray(value)) value.forEach((entry) => collectStringLeaves(entry, output));
  else if (value && typeof value === 'object') Object.values(value).forEach((entry) => collectStringLeaves(entry, output));
  return output;
}

test('the core plays without a script, and tells the story of whichever one is loaded', () => {
  assert.deepEqual(Object.keys(CAMPAIGN_BEATS), [], 'the core carries no story text of its own');
  const manager = new StageManager();
  for (let stage = 1; stage <= 18; stage += 1) {
    manager.loadStage(stage);
    assert.equal(manager.campaignBeat.mission, 'CLEAR THE STAGE');
    assert.equal(manager.campaignBeat.bossLabel, null);
  }
  withBeat(3, (beat) => {
    manager.loadStage(3);
    assert.equal(manager.campaignBeat, beat);
    assert.equal(manager.getCampaignBeat(3), beat);
  });
});

test('authored wave recipes match every campaign total and pack budget', () => {
  assert.equal(ABSOLUTE_ACTIVE_ENEMY_CAP, 12);
  assert.equal(NORMAL_ACTIVE_ENEMY_CAP, 8);
  assert.equal(MAX_BOSS_HELPERS, 4);

  for (let stage = 1; stage <= 18; stage += 1) {
    const recipe = WAVE_RECIPES[stage];
    assert.ok(Object.isFrozen(recipe), `stage ${stage} recipe must be immutable`);
    assert.equal(recipe.total, WAVE_RECIPE_TOTALS[stage]);
    assert.equal(recipe.packs.flatMap((pack) => pack.enemies).length, recipe.total);
    assert.ok(recipe.bossHelpers <= MAX_BOSS_HELPERS);
    for (const pack of recipe.packs) {
      assert.ok(pack.gap >= 0.9 && pack.gap <= 1.2, `stage ${stage} has an invalid breather`);
      if (pack.bossOnly) assert.equal(pack.enemies.length, 1);
      else assert.ok(
        pack.enemies.length >= MIN_RECIPE_PACK_SIZE && pack.enemies.length <= MAX_RECIPE_PACK_SIZE,
        `stage ${stage} pack size escaped 3-5`
      );
    }
  }

  assert.deepEqual(WAVE_RECIPES[5].packs[0].enemies, ['titan_boss', 'runner', 'spitter', 'runner']);
  assert.deepEqual(WAVE_RECIPES[10].packs[0].enemies, ['dark_lord', 'runner', 'spitter', 'runner', 'brute']);
  assert.deepEqual(WAVE_RECIPES[11].packs[0].enemies, ['king_orange']);
  assert.deepEqual(WAVE_RECIPES[15].packs[0].enemies, ['creeper_lord']);
  assert.deepEqual(WAVE_RECIPES[16].packs[0].enemies, ['giant_cat']);
  assert.deepEqual(WAVE_RECIPES[17].packs[0].enemies, ['lucky_orb']);
  assert.deepEqual(WAVE_RECIPES[18].packs[0].enemies, ['h4c3r']);

  const firstStageWith = (type) => Array.from({ length: 18 }, (_, index) => index + 1).find(
    (stage) => WAVE_RECIPES[stage].packs.some((pack) => pack.enemies.includes(type))
  );
  assert.equal(firstStageWith('crawler'), 2);
  assert.equal(firstStageWith('shieldbearer'), 4);
  assert.equal(firstStageWith('boom_bug'), 6);
  assert.equal(WAVE_RECIPE_TOTALS[1], 6);
  assert.equal(WAVE_RECIPE_TOTALS[14], 20);
  assert.equal(Object.values(WAVE_RECIPE_TOTALS).reduce((sum, total) => sum + total, 0), 170);
});

test('boss and ally copy stays inside the terse readable speech contract', () => {
  const lines = collectStringLeaves(SPEECH_CORPUS);
  assert.ok(lines.length >= 70);
  assert.ok(lines.every((line) => line.length <= MAX_SPEECH_CHARS));
  assert.equal(MAX_SPEECH_CHARS, 24);
  assert.equal(MAX_SPEECH_LINES, 2);
  assert.equal(MAX_SPEECH_BUBBLES, 3);

  for (const [boss, events] of Object.entries(BOSS_SPEECH_EVENTS)) {
    assert.ok(events.includes('intro') && events.includes('defeat'));
    assert.ok(events.every((event) => Array.isArray(SPEECH_CORPUS[boss]?.[event])));
  }

  const manager = new SpeechBubbleManager(() => 1000);
  for (let index = 0; index < 5; index += 1) {
    manager.spawnBubble(index * 10, 0, `BUBBLE ${index}`, `speaker-${index}`, 1.2, { cooldownMs: 0 });
  }
  assert.equal(manager.bubbles.length, MAX_SPEECH_BUBBLES);
});

test('move records preserve combo damage and contact once at 30, 60, and 120Hz', () => {
  assert.equal(ATTACK_BUFFER_SECONDS, 0.12);
  const comboDamage = MOVE_DEFINITIONS.combo.reduce((sum, move) => sum + move.damage, 0);
  assert.ok(Math.abs(comboDamage - 212.3) / 212.3 <= 0.05);

  for (const definition of [...MOVE_DEFINITIONS.combo, MOVE_DEFINITIONS.uppercut, MOVE_DEFINITIONS.airFlurry]) {
    assert.ok(definition.contactTime > 0 && definition.contactTime < definition.duration);
    assert.ok(['light', 'medium', 'heavy'].includes(definition.impactTier));
    assert.ok(Object.isFrozen(definition));
  }

  for (const hz of [30, 60, 120]) {
    particles.reset();
    combat.resetRun();
    const player = new Player(0, 0);
    player.isGrounded = true;
    let hits = 0;
    const target = {
      x: 74, y: 0, radius: 18, height: 60, isDead: false,
      takeDamage() { hits += 1; }
    };
    const camera = { addHitstop() {}, addZoomPunch() {} };
    assert.equal(player.executeLightCombo([target], camera), true);
    const step = 1 / hz;
    while (player.activeMove.elapsed + step < MOVE_DEFINITIONS.combo[0].contactTime) {
      player.updateActiveMove(step);
    }
    assert.equal(hits, 0, `${hz}Hz hit before contact`);
    player.updateActiveMove(step);
    assert.equal(hits, 1, `${hz}Hz missed its contact frame`);
    for (let frame = 0; frame < Math.ceil(MOVE_DEFINITIONS.combo[0].duration * hz) + 3; frame += 1) {
      player.updateActiveMove(step);
    }
    assert.equal(hits, 1, `${hz}Hz applied contact more than once`);
  }
  particles.reset();
});

test('grab is a cooldown-gated execute finisher, not a universal delete', () => {
  combat.resetRun();
  particles.reset();
  projectiles.reset();
  const camera = { addHitstop() {}, addZoomPunch() {}, addShake() {} };

  const player = new Player(0, 0);
  player.isGrounded = true;
  const healthyBrute = new Zombie(60, 0, 'brute', 1);
  healthyBrute.isGrounded = true;
  assert.equal(player.executeGrabAndThrow([healthyBrute], camera), true);
  for (let i = 0; i < 200 && player.activeMove; i++) player.updateActiveMove(1 / 60);
  assert.equal(healthyBrute.isDead, false, 'a healthy grounded brute survives an un-primed grab');
  assert.ok(healthyBrute.hp < healthyBrute.maxHp, 'the un-primed grab still deals heavy damage');
  assert.ok(player.grabCooldown > 4, 'grab goes on a real cooldown');
  assert.equal(player.executeGrabAndThrow([healthyBrute], camera), false, 'the cooldown gates the next grab');

  const executioner = new Player(0, 0);
  executioner.isGrounded = true;
  const stunnedBrute = new Zombie(60, 0, 'brute', 1);
  stunnedBrute.isGrounded = true;
  stunnedBrute.stunTimer = 2;
  assert.equal(executioner.executeGrabAndThrow([stunnedBrute], camera), true);
  for (let i = 0; i < 200 && executioner.activeMove; i++) executioner.updateActiveMove(1 / 60);
  assert.equal(stunnedBrute.isDead, true, 'a stunned target is primed for the execute');
  assert.ok(
    projectiles.projectiles.some((entry) => entry.type === 'thrown_zombie'),
    'the execute still turns the target into a projectile'
  );

  projectiles.reset();
  combat.resetRun();
  particles.reset();
});

test('the EX javelin spends Awakening meter and falls back to a slash when broke', () => {
  combat.resetRun();
  particles.reset();
  projectiles.reset();
  const camera = { addHitstop() {}, addZoomPunch() {} };

  const player = new Player(0, 0);
  player.isGrounded = true;
  player.superMeter = 50;
  assert.equal(player.executeJavelinThrow([], camera), true);
  assert.equal(player.superMeter, 50 - JAVELIN_METER_COST, 'the javelin consumes its meter cost');
  for (let i = 0; i < 60 && player.activeMove; i++) player.updateActiveMove(1 / 60);
  assert.ok(
    projectiles.projectiles.some((entry) => entry.type === 'javelin'),
    'the paid javelin actually launches'
  );

  const broke = new Player(0, 0);
  broke.isGrounded = true;
  broke.superMeter = JAVELIN_METER_COST - 1;
  broke.executeJavelinThrow([], camera);
  assert.equal(broke.superMeter, JAVELIN_METER_COST - 1, 'no meter is taken when the throw cannot be paid for');
  assert.ok(broke.weaponTimer > 0, 'the button falls back to an ordinary pencil slash');
  for (let i = 0; i < 60 && broke.activeMove; i++) broke.updateActiveMove(1 / 60);
  assert.equal(
    projectiles.projectiles.filter((entry) => entry.type === 'javelin').length,
    1,
    'no free javelin spawns without meter'
  );

  projectiles.reset();
  combat.resetRun();
  particles.reset();
});

test('weapon swings give no free i-frames and crowd swings cap Awakening gain', () => {
  combat.resetRun();
  particles.reset();
  const camera = { addHitstop() {}, addZoomPunch() {} };

  const player = new Player(0, 0);
  player.isGrounded = true;
  player.executeWeaponAttack([], camera);
  assert.ok(player.iFrames <= 0, 'weapon swings must not grant invulnerability');
  assert.ok(player.weaponTimer > 0, 'the swing timer is running');
  const hpBefore = player.hp;
  player.takeDamage(10, 1, 400);
  assert.equal(player.hp, hpBefore - 10, 'damage still lands mid-swing');
  assert.equal(player.vx, 0, 'swing super-armor absorbs the knockback');

  combat.resetRun();
  const crowdPlayer = new Player(0, 0);
  crowdPlayer.isGrounded = true;
  const pack = Array.from({ length: 5 }, (_, i) => ({
    x: 40 + i * 8, y: 0, radius: 18, height: 60, isDead: false,
    takeDamage: (amount) => amount
  }));
  crowdPlayer.checkMeleeHits(pack, 100, 30, 400, false, '#fff', null);
  assert.ok(crowdPlayer.superMeter <= 11.01, 'a five-target swing caps Awakening gain at 11');
  assert.ok(crowdPlayer.superMeter >= 10.99, 'the capped gain still lands in full');
  assert.equal(combat.combo, 1, 'one swing through five zombies counts as one combo strike');
  combat.resetRun();
  particles.reset();
});

test('the 120ms attack buffer expires early presses and accepts late presses', () => {
  const target = { x: 70, y: 0, radius: 18, height: 60, isDead: false, takeDamage() {} };
  const camera = { addHitstop() {}, addZoomPunch() {} };

  const early = new Player(0, 0);
  early.executeLightCombo([target], camera);
  early.bufferCombatMove('attack');
  early.updateActiveMove(0.13);
  early.updateActiveMove(0.08);
  early.updateActiveMove(0.01);
  assert.equal(early.comboStep, 1, 'an old press must not survive the complete recovery');

  const late = new Player(0, 0);
  late.currentZombies = [target];
  late.currentCamera = camera;
  late.executeLightCombo([target], camera);
  late.updateActiveMove(0.1);
  late.bufferCombatMove('attack');
  late.updateActiveMove(0.08);
  late.updateActiveMove(0.01);
  assert.equal(late.comboStep, 2, 'a press inside the final 120ms should start the next move');
});

test('target assistance is forward-only, limited to 100 units, and steps at most 36', () => {
  const player = new Player(0, 0);
  player.facing = 1;
  player.applyTargetAssist([{ x: 180, y: 0, isDead: false }], 155);
  assert.equal(player.x, 0, 'a distant target must not receive assistance');
  player.applyTargetAssist([{ x: -40, y: 0, isDead: false }], 155);
  assert.equal(player.x, 0, 'a target behind Orange must not receive assistance');
  player.applyTargetAssist([{ x: 100, y: 0, isDead: false }], 95);
  assert.ok(player.x > 0 && player.x <= 36);
});

test('impact-tier hitstop never promotes a medium critical move to heavy', () => {
  particles.reset();
  const player = new Player(0, 0);
  const durations = [];
  const camera = { addHitstop(value) { durations.push(value); }, addZoomPunch() {} };
  const target = { x: 60, y: 0, radius: 18, height: 60, isDead: false, takeDamage() {} };
  player.checkMeleeHits([target], 100, 45, 500, true, '#fff', camera, false, { impactTier: 'medium' });
  assert.deepEqual(durations, [0.025]);
  particles.reset();
});

test('Dark Lord teleport follow-up shows its blade cue before contact damage', () => {
  particles.reset();
  speech.reset();
  const boss = new DarkLord(0, 0);
  boss.facing = 1;
  let hits = 0;
  const player = {
    x: 55, y: 0, isDead: false, isRolling: false, isAwakened: false,
    takeDamage() { hits += 1; }
  };
  boss.startBladeCombo(player, { addZoomPunch() {}, addShake() {} });
  boss.updateAI(0.219, 0, player, { addShake() {} }, []);
  assert.equal(hits, 0);
  boss.updateAI(0.002, 0, player, { addShake() {} }, []);
  assert.equal(hits, 1);
  assert.equal(boss.getActionPhase(), 0.55, 'the contact pose must be visible when damage lands');
  particles.reset();
  speech.reset();
});

test('boss area attacks interrupt only spatially exposed allies while pursuing Orange', () => {
  const player = { x: -700, y: 0, isDead: false, isRolling: false, isAwakened: false, iFrames: 0, takeDamage() {} };
  const camera = { addShake() {}, addHitstop() {}, addZoomPunch() {} };

  let darkHits = 0;
  const darkAlly = { x: 40, y: 0, height: 60, isTargetable: true, isDead: false, retreating: false, takeDamage() { darkHits += 1; } };
  const dark = new DarkLord(0, 0);
  dark.state = 'meteor_slam';
  dark.y = 0;
  dark.update(0.01, 0, player, [], camera, [], [], [darkAlly]);
  assert.equal(darkHits, 1);

  let bracketHits = 0;
  const bracketAlly = { x: 350, y: 0, height: 60, isTargetable: true, isDead: false, retreating: false, takeDamage() { bracketHits += 1; } };
  const hacker = new H4C3R(0, 0);
  hacker.friendlyTargets = [bracketAlly];
  hacker.safeGapX = 0;
  hacker.safeGapHalf = 120;
  hacker.resolveBracketHit(player);
  assert.equal(bracketHits, 1);

  let beamHits = 0;
  const beamAlly = { x: 180, y: 0, height: 60, isTargetable: true, isDead: false, retreating: false, takeDamage() { beamHits += 1; } };
  hacker.friendlyTargets = [beamAlly];
  hacker.friendlyHits.length = 0;
  hacker.attackHit = false;
  hacker.facing = 1;
  hacker.beamY = -30;
  hacker.resolveBeamHit(player);
  hacker.resolveBeamHit(player);
  assert.equal(beamHits, 1);
});

test('brute and Titan damage cannot occur before their warning completes', () => {
  for (const [type, kind, warning] of [
    ['brute', 'brute_slam', 0.55],
    ['titan_boss', 'titan_smash', 0.75]
  ]) {
    particles.reset();
    const enemy = new Zombie(0, 0, type, type === 'titan_boss' ? 5 : 4);
    let hits = 0;
    const target = { x: 40, y: 0, isDead: false, takeDamage() { hits += 1; } };
    assert.equal(enemy.beginHeavyAction(kind), true);
    enemy.updateHeavyAction(warning - 0.001, [target], { addShake() {} });
    assert.equal(hits, 0, `${type} damaged during windup`);
    enemy.updateHeavyAction(0.002, [target], { addShake() {} });
    assert.equal(hits, 1, `${type} did not hit at the active frame`);
    enemy.updateHeavyAction(0.5, [target], { addShake() {} });
    assert.equal(hits, 1, `${type} hit more than once`);
  }
  particles.reset();
});

test('moving platforms carry Orange and ordinary enemies use bounded glitch hops', () => {
  const platform = { x: 0, y: -80, width: 180, height: 20 };
  const player = new Player(0, -100);
  player.platforms = [platform];
  player.isGrounded = true;
  player.standingPlatform = platform;
  player.standingPlatformX = 0;
  player.standingPlatformY = -80;
  platform.x = 25;
  platform.y = -86;
  player.applyPhysics(0, 0, []);
  assert.equal(player.x, 25);
  assert.equal(player.y, -106);

  const walker = new Zombie(0, 0, 'walker', 3);
  walker.isGrounded = true;
  walker.glitchHopCooldown = 0;
  assert.equal(walker.tryGlitchHop({ x: 180, y: -90 }, walker.speed), true);
  assert.ok(walker.vy < 0 && walker.glitchHopCooldown >= 1.65);
  assert.equal(walker.tryGlitchHop({ x: 180, y: -90 }, walker.speed), false);
  walker.x = 2000;
  walker.vx = 100;
  walker.applyPhysics(0.016, 0, []);
  assert.ok(Math.abs(walker.x) <= 1060);
});

test('swept projectiles hit once even when a low frame skips across a target', () => {
  particles.reset();
  const manager = new ProjectileManager();
  let hits = 0;
  const target = {
    x: 0, y: 0, radius: 18, height: 60, isDead: false,
    takeDamage() { hits += 1; }
  };
  manager.projectiles.push({
    type: 'javelin', x: -320, y: -30, vx: 3200, vy: 0,
    radius: 20, damage: 40, pierce: 0, isHostile: false, life: 1
  });
  manager.update(0.2, 0, [target], null, { addShake() {} });
  assert.equal(hits, 1);
  assert.equal(manager.projectiles.length, 0);
  particles.reset();
});

test('all projectile, combatant, hazard, and prop pools enforce their hard caps', () => {
  const manager = new ProjectileManager();
  for (let index = 0; index < 80; index += 1) {
    manager.addProjectile({ type: 'hostile', x: 0, y: 0, vx: 0, vy: 0, isHostile: true, life: 1 });
  }
  assert.equal(manager.countHostileProjectiles(), 32);
  for (let index = 0; index < 100; index += 1) {
    manager.addProjectile({ type: 'friendly', x: 0, y: 0, vx: 0, vy: 0, isHostile: false, life: 1 });
  }
  assert.equal(manager.projectiles.length, 64);
  manager.reset();

  for (let index = 0; index < 8; index += 1) manager.spawnViraBot(index * 5, 0, 1);
  assert.equal(manager.countVirabots(), 4);
  for (let index = 0; index < 20; index += 1) {
    manager.addAcidPool({ x: index, y: 0, radius: 20, duration: 1, maxDuration: 1, tickTimer: 0 });
    manager.spawnSketchBlock(index, 0);
  }
  assert.equal(manager.hazards.length, 12);
  assert.equal(manager.sketchBlocks.length, 8);
  manager.reset();
});

test('ViraBots join the shared hostile target contract and ink drops cap at 32', () => {
  const manager = new ProjectileManager();
  manager.spawnViraBot(0, 0, 1);
  const output = [{ type: 'walker' }];
  assert.equal(manager.collectHostileTargets(output), output);
  assert.equal(output.length, 2);
  assert.equal(output[1].type, 'virabot');

  combat.resetRun();
  for (let index = 0; index < 50; index += 1) combat.spawnInkDrop(index, 0, 1);
  assert.equal(combat.inkDrops.length, 32);
  manager.reset();
  combat.resetRun(50);
});

test('Dark Lord helpers are phase-gated and never exceed four', () => {
  const director = new WaveDirector();
  director.currentWave = 10;
  director.generateWaveQueue(10);
  assert.equal(director.spawnQueue[0].type, 'dark_lord');
  assert.equal(director.spawnQueue[0].bossHealthGate, null);
  assert.deepEqual(director.spawnQueue.slice(1).map((entry) => entry.bossHealthGate), [0.72, 0.72, 0.42, 0.42]);
});

test('temporary staff and eraser pickups alter W briefly, then restore the pencil', () => {
  const staffPlayer = new Player(0, 0);
  assert.equal(staffPlayer.equipTemporaryWeapon('staff', 18), true);
  staffPlayer.executeWeaponAttack([], { addHitstop() {} });
  assert.ok(staffPlayer.activeMove.definition.range > 150);
  assert.ok(staffPlayer.activeMove.definition.duration <= 0.29);

  const eraserPlayer = new Player(0, 0);
  assert.equal(eraserPlayer.equipTemporaryWeapon('eraser', 0.01), true);
  eraserPlayer.executeWeaponAttack([], { addHitstop() {} });
  assert.equal(eraserPlayer.activeMove.stun, 0.65);
  assert.equal(eraserPlayer.activeMove.definition.impactTier, 'heavy');
  eraserPlayer.activeMove = null;
  eraserPlayer.weaponTimer = 0;
  eraserPlayer.update(0.02, { actions: {} }, 0, [], [], { addShake() {} }, []);
  assert.equal(eraserPlayer.weaponType, 'pencil');
});

test('successful ally casts use normal cooldowns and Yellow breaks after three hits', () => {
  particles.reset();
  speech.reset();
  const manager = new AllyManager();
  const near = { x: 400, y: 0, isDead: false, applyFreeze() { this.frozen = true; } };
  const far = { x: 650, y: 0, isDead: false, applyFreeze() { this.frozen = true; } };
  assert.equal(manager.summonAlly('blue', 0, 0, 1, [near, far]), true);
  for (let frame = 0; frame < 90 && !manager.activeAllies[0]?.hasActed; frame += 1) {
    manager.update(1 / 60, 0, [near, far], { heal() {}, x: 0, y: 0 }, { addShake() {} });
  }
  assert.equal(near.frozen, true);
  assert.equal(far.frozen, undefined);
  assert.equal(manager.recoveryStates.blue, false);
  assert.ok(manager.cooldowns.blue <= manager.maxCooldowns.blue);

  manager.reset();
  manager.summonAlly('yellow', 0, 0, 1, []);
  for (let frame = 0; frame < 90 && manager.turrets.length === 0; frame += 1) {
    manager.update(1 / 60, 0, [], { heal() {} }, { addShake() {} });
  }
  const turret = manager.turrets[0];
  assert.ok(turret.duration <= 9 && turret.duration > 8.9, 'turret life is tuned to 9s');
  manager.summonAlly('yellow', 60, 0, 1, []);
  manager.cooldowns.yellow = 0;
  manager.summonAlly('yellow', 120, 0, 1, []);
  manager.cooldowns.yellow = 0;
  for (let frame = 0; frame < 180 && manager.turrets.length < 2; frame += 1) {
    manager.update(1 / 60, 0, [], { heal() {} }, { addShake() {} });
  }
  assert.ok(manager.turrets.length <= 2, 'no more than two turrets may stand at once');
  assert.equal(turret.takeDamage(99), true);
  assert.equal(turret.takeDamage(99), true);
  assert.equal(turret.isDead, false);
  assert.equal(turret.takeDamage(99), true);
  assert.equal(turret.isDead, true);
  particles.reset();
  speech.reset();
});

test('impact profiles, deterministic speedlines, and every effect pool stay bounded', () => {
  assert.equal(IMPACT_PROFILES.light.sparks, 4);
  assert.equal(IMPACT_PROFILES.medium.sparks, 8);
  assert.equal(IMPACT_PROFILES.medium.hitstop, 0.025);
  assert.equal(IMPACT_PROFILES.heavy.sparks, 14);
  assert.equal(IMPACT_PROFILES.heavy.hitstop, 0.05);

  const first = new ParticleSystem();
  const second = new ParticleSystem();
  const speedlineOptions = { x: 110, y: -40, duration: 2, count: 99, seed: 4242, boss: true };
  const one = first.triggerSpeedlines(speedlineOptions);
  const two = second.triggerSpeedlines(speedlineOptions);
  assert.deepEqual(one, two);
  assert.equal(one.angles.length, 24);
  assert.equal(first.speedlinesMax, 0.3);

  first.setLoadProfile('low');
  for (let index = 0; index < 80; index += 1) {
    first.emitImpact('heavy', index, 0);
    first.addDamageText(0, 0, 10);
    first.addComicPopup(0, 0);
    first.createStickLimbExplosion(0, 0);
  }
  assert.ok(first.particles.length <= 220);
  assert.ok(first.slashArcs.length <= 12);
  assert.ok(first.shockwaves.length <= 8);
  assert.ok(first.damageTexts.length <= 25);
  assert.ok(first.comicPopups.length <= 6);
  assert.ok(first.limbDebris.length <= 24);
});

test('boss explosions are seeded, readable, pure to draw, and bounded under load', () => {
  const first = new ParticleSystem();
  const second = new ParticleSystem();
  const options = {
    x: 40, y: -55, bodyY: 0, groundY: 0, radius: 270,
    color: '#ff5533', accent: '#ffee77', stickFigure: false, seed: 4242
  };
  const one = first.emitBossExplosion(options);
  const two = second.emitBossExplosion(options);
  const firstShards = first.limbDebris.filter((entry) => entry.isShard);
  const secondShards = second.limbDebris.filter((entry) => entry.isShard);

  assert.deepEqual(one, two);
  assert.deepEqual(firstShards, secondShards);
  assert.equal(firstShards.length, 10);
  assert.equal(first.shockwaves.length, 2);
  assert.equal(first.comicPopups.at(-1)?.text, 'KABOOM!');
  assert.equal(first.speedlineEffect?.angles.length, 24);

  const snapshot = JSON.stringify([first.particles, first.shockwaves, first.limbDebris]);
  const { context, calls } = createCanvasContextMock();
  first.draw(context);
  assert.equal(JSON.stringify([first.particles, first.shockwaves, first.limbDebris]), snapshot);
  assert.equal(calls.save, calls.restore);

  first.setLoadProfile('low');
  first.setReducedEffects(true);
  for (let index = 0; index < 80; index += 1) {
    first.emitBossExplosion({ ...options, x: index, seed: index, stickFigure: true });
  }
  assert.ok(first.particles.length <= 220);
  assert.ok(first.shockwaves.length <= 8);
  assert.ok(first.comicPopups.length <= 6);
  assert.ok(first.limbDebris.length <= 24);
});

test('comic splatter is deterministic, bounded, pure to draw, and parent-toggleable', () => {
  const first = new ParticleSystem();
  const second = new ParticleSystem();
  const options = { profile: 'defeat', groundY: 0, direction: 1, seed: 4242 };
  first.emitSplatter(10, -35, options);
  second.emitSplatter(10, -35, options);
  assert.deepEqual(first.splatterDroplets, second.splatterDroplets);
  assert.deepEqual(first.splatterStains, second.splatterStains);

  for (let index = 0; index < 80; index += 1) {
    first.emitSplatter(index, -20, { profile: 'defeat', groundY: 0, seed: index });
  }
  assert.equal(SPLATTER_LIMITS.droplets, 48);
  assert.equal(SPLATTER_LIMITS.stains, 12);
  assert.ok(first.splatterDroplets.length <= SPLATTER_LIMITS.droplets);
  assert.ok(first.splatterStains.length <= SPLATTER_LIMITS.stains);

  const beforeDraw = JSON.stringify([first.splatterDroplets, first.splatterStains]);
  const { context, calls } = createCanvasContextMock();
  first.draw(context);
  assert.equal(JSON.stringify([first.splatterDroplets, first.splatterStains]), beforeDraw);
  assert.equal(calls.save, calls.restore);

  assert.equal(first.setSplatterEnabled(false), false);
  assert.equal(first.splatterDroplets.length, 0);
  assert.equal(first.splatterStains.length, 0);
  assert.deepEqual(first.emitSplatter(0, 0, options), { droplets: 0, stains: 0 });
  assert.equal(first.setSplatterEnabled(true), true);

  const root = fileURLToPath(new URL('../', import.meta.url));
  assert.match(readFileSync(join(root, 'index.html'), 'utf8'), /id="btn-splatter-toggle"[^>]+aria-pressed="true"/);
  assert.match(readFileSync(join(root, 'js/main.js'), 'utf8'), /setSplatterEnabled/);
});

test('stage environments are deterministic, two-layered, and capped at 24 motifs', () => {
  const first = new StageManager();
  first.loadStage(14);
  const snapshot = first.environmentDecorations.map((entry) => ({ ...entry }));
  const second = new StageManager();
  second.loadStage(14);
  assert.equal(snapshot.length, MAX_ENVIRONMENT_DECORATIONS);
  assert.deepEqual(snapshot, second.environmentDecorations);
  assert.deepEqual(new Set(snapshot.map((entry) => entry.layer)), new Set([0, 1]));
  assert.equal(first.stageTime, 0);
});

test('the main PC uses Alan-era blue desktop cues', () => {
  const manager = new StageManager();
  manager.loadStage(1);
  const fills = [];
  const { context, calls } = createCanvasContextMock();
  context.fillRect = (...args) => fills.push({ color: context.fillStyle, args });

  manager.drawDesktopBackground(context, 0);

  assert.ok(fills.some((entry) => entry.color === '#052b5f'), 'desktop needs the dark-navy wallpaper');
  assert.equal(fills.filter((entry) => entry.color === 'rgba(190,235,255,.28)').length, 4,
    'wallpaper needs four translucent Windows-style panes');
  assert.equal(calls.save, calls.restore, 'desktop paint must not leak canvas state');
});

test('retry preserves progression and upgrades while clearing transient combat state', () => {
  const game = Object.create(Game.prototype);
  const originalStartWave = waves.startWave;
  const originalUpgradeLevel = shop.upgrades[0].level;
  let restartedStage = null;
  try {
    game.stageManager = {
      currentStage: 7,
      entranceDoor: { x: -930 },
      loadStage(stage) { this.currentStage = stage; this.entranceDoor = { x: -930 }; }
    };
    game.player = new Player(400, -30);
    game.player.maxHp = 140;
    game.player.hp = 0;
    game.player.damageMultiplier = 1.4;
    game.player.superMeter = 100;
    game.player.comboStep = 4;
    game.player.activeMove = { stale: true };
    game.player.jumpBuffer = 0.1;
    game.player.coyoteTimer = 0.1;
    game.player.isCrouching = true;
    game.player.isWallSliding = true;
    game.player.ghostTrailTimer = 0.1;
    game.camera = { snapTo() {}, clearTransient() {} };
    game.groundY = 0;
    game.reportedLayerErrors = new Set(['old']);
    game.hideAllModals = () => {};
    game.showMissionStrip = () => {};
    shop.upgrades[0].level = 2;
    combat.ink = 123;
    combat.score = 4567;
    combat.totalKills = 22;
    combat.maxCombo = 17;
    combat.combo = 8;
    combat.inkDrops.push({ value: 2 });
    projectiles.projectiles.push({ type: 'stale', life: 1 });
    projectiles.hazards.push({ duration: 1 });
    allies.activeAllies.push({ type: 'red' });
    speech.bubbles.push({ text: 'stale' });
    particles.particles.push({ life: 1 });
    waves.startWave = (stage) => { restartedStage = stage; };

    game.retryStage();

    assert.equal(restartedStage, 7);
    assert.equal(game.player.hp, 140);
    assert.equal(game.player.damageMultiplier, 1.4);
    assert.equal(game.player.superMeter, 0);
    assert.equal(game.player.comboStep, 0);
    assert.equal(game.player.activeMove, null);
    assert.equal(game.player.jumpBuffer, 0);
    assert.equal(game.player.coyoteTimer, 0);
    assert.equal(game.player.isCrouching, false);
    assert.equal(game.player.isWallSliding, false);
    assert.equal(game.player.ghostTrailTimer, 0);
    assert.equal(combat.ink, 123);
    assert.equal(combat.score, 4567);
    assert.equal(combat.totalKills, 22);
    assert.equal(combat.maxCombo, 17);
    assert.equal(combat.combo, 0);
    assert.equal(shop.upgrades[0].level, 2);
    assert.equal(projectiles.projectiles.length, 0);
    assert.equal(projectiles.hazards.length, 0);
    assert.equal(allies.activeAllies.length, 0);
    assert.equal(speech.bubbles.length, 0);
    assert.equal(particles.particles.length, 0);
    assert.equal(game.weaponPickup.type, 'staff');
    assert.equal(game.stageCheckpoint.stage, 7);
    assert.equal(game.stageCheckpoint.ink, 123);
  } finally {
    waves.startWave = originalStartWave;
    shop.upgrades[0].level = originalUpgradeLevel;
    projectiles.reset();
    allies.reset();
    speech.reset();
    particles.reset();
    combat.resetRun(50);
  }
});

test('entering the trophy room stops combat, saves victory, and keeps play active', () => {
  const game = Object.create(Game.prototype);
  const savedData = JSON.parse(JSON.stringify(save.data));
  let mission = null;
  try {
    game.stageManager = new StageManager();
    game.stageManager.loadStage(18);
    game.player = new Player(400, -20);
    game.player.hp = 3;
    game.player.superMeter = 100;
    game.player.activeMove = { stale: true };
    let peacefulShakes = 0;
    game.camera = {
      snapTo(target) { this.target = target; }, clearTransient() {},
      addShake() { peacefulShakes += 1; }, addZoomPunch() { peacefulShakes += 1; }
    };
    game.groundY = 0;
    game.state = 'PLAYING';
    game.weaponPickup = { type: 'stale' };
    game.stageCheckpoint = { stage: 18 };
    game.reportedLayerErrors = new Set(['old']);
    game.hideAllModals = () => {};
    game.syncContinueButton = () => {};
    game.showMissionStrip = (stage, prefix) => { mission = [stage, prefix]; };
    game.showModal = () => { throw new Error('victory modal must wait for the Results door'); };
    waves.zombies.push({ stale: true });
    waves.spawnQueue.push({ type: 'stale' });
    waves.isWaveActive = true;
    waves.isWaveClearing = true;
    waves.bossZombie = waves.zombies[0];
    projectiles.projectiles.push({ type: 'stale', life: 1 });
    combat.score = 9001;
    combat.maxCombo = 23;
    combat.totalKills = 77;
    save.data.checkpoint = { stage: 18 };

    game.enterTrophyRoom();
	game.captureStageCheckpoint();
	for (let frame = 0; frame < 360; frame += 1) allies.update(1 / 60, 0, [], game.player, game.camera);

    assert.equal(game.state, 'PLAYING');
    assert.equal(game.stageManager.isTrophyRoom, true);
    assert.equal(waves.isWaveActive, false);
    assert.equal(waves.isWaveClearing, false);
    assert.equal(waves.zombies.length, 0);
    assert.equal(waves.spawnQueue.length, 0);
    assert.equal(waves.bossZombie, null);
    assert.equal(projectiles.projectiles.length, 0);
    assert.equal(game.player.hp, game.player.maxHp);
    assert.equal(game.player.superMeter, 0);
    assert.equal(game.player.activeMove, null);
    assert.equal(game.weaponPickup, null);
	assert.equal(game.stageCheckpoint, null, 'epilogue upgrades cannot recreate the H4C3R checkpoint');
    assert.equal(allies.activeAllies.filter((ally) => ally.type === 'king').length, 1, 'King joins the gallery');
    assert.equal(peacefulShakes, 0, 'King stays peaceful when there is no malware to fight');
    assert.deepEqual(mission, [18, 'EPILOGUE']);
    assert.equal(save.data.unlocks.endless, true);
    assert.equal(save.data.highestStageCleared, 18);
    assert.equal(save.data.checkpoint, null, 'the victory survives leaving during the epilogue');
  } finally {
    save.data = savedData;
    waves.stopWave();
    projectiles.reset();
    allies.reset();
    speech.reset();
    particles.reset();
    combat.resetRun(50);
  }
});

test('throwing world renderers cannot stop later layers or Orange fallback drawing', () => {
  const { calls, context } = createCanvasContextMock();
  let fallbackStrokes = 0;
  context.stroke = () => { fallbackStrokes += 1; };
  const game = Object.create(Game.prototype);
  const order = [];
  const patches = [
    [projectiles, 'draw', () => order.push('projectiles')],
    [combat, 'draw', () => order.push('combat')],
    [waves, 'draw', () => order.push('enemies')],
    [waves, 'drawScreenIndicators', () => order.push('enemy-guides')],
    [allies, 'draw', () => order.push('allies')],
    [particles, 'draw', () => order.push('effects')],
    [speech, 'draw', () => order.push('speech')]
  ];
  const originals = patches.map(([owner, key]) => [owner, key, owner[key]]);
  const originalConsoleError = console.error;
  try {
    for (const [owner, key, replacement] of patches) owner[key] = replacement;
    console.error = () => {};
    game.canvas = { clientWidth: 800, clientHeight: 600 };
    game.ctx = context;
    game.groundY = 0;
    game.state = 'PLAYING';
    game.lastStaticRender = 1;
    game.hudSyncTimer = 0;
    game.reportedErrors = new Set();
    game.reportedLayerErrors = new Set();
    game.syncHUD = () => {};
    game.weaponPickup = null;
    game.player = { x: 0, y: 0, draw(ctx) { ctx.save(); throw new Error('player failed'); } };
    game.stageManager = {
      currentStage: 3,
      stageTime: 0,
      draw() { throw new Error('background failed'); },
      drawScreenGuide() { order.push('stage-guide'); }
    };
    game.camera = {
      apply(ctx) { ctx.save(); },
      restore(ctx) { ctx.restore(); }
    };

    game.render();

    assert.ok(order.includes('projectiles'));
    assert.ok(order.includes('effects'));
    assert.ok(order.includes('stage-guide'));
    assert.equal(order.at(-1), 'speech');
    assert.equal(fallbackStrokes, 1);
    assert.equal(calls.save, calls.restore, 'a failed layer must leave a valid canvas transform');
    assert.equal(game.reportedLayerErrors.size, 2);
  } finally {
    console.error = originalConsoleError;
    for (const [owner, key, original] of originals) owner[key] = original;
  }
});

test('a saved checkpoint explicitly reveals Continue over the 2D hidden default', () => {
  const original = globalThis.document;
  const checkpoint = save.data.checkpoint;
  const button = { style: {}, textContent: '' };
  try {
    globalThis.document = { getElementById: id => id === 'btn-continue-game' ? button : null };
    save.data.checkpoint = { stage: 25 };
    Game.prototype.syncContinueButton();
    assert.equal(button.style.display, 'block');
    assert.match(button.textContent, /25/);
    save.data.checkpoint = null;
    Game.prototype.syncContinueButton();
    assert.equal(button.style.display, 'none');
  } finally {
    save.data.checkpoint = checkpoint;
    if (original === undefined) delete globalThis.document;
    else globalThis.document = original;
  }
});

test('save system round-trips, survives corruption, and degrades without storage', () => {
  const makeMemoryStorage = () => {
    const map = new Map();
    return {
      getItem: (key) => (map.has(key) ? map.get(key) : null),
      setItem: (key, value) => map.set(key, String(value)),
      map
    };
  };

  const storage = makeMemoryStorage();
  const first = new SaveSystem(storage);
  assert.equal(first.isAvailable, true);
  first.setSetting('audio', false);
  first.recordStageCleared(9);
  first.recordRun(4200, 31, 88);
  first.setCheckpoint({
    stage: 9,
    ink: 250,
    score: 4200,
    totalKills: 88,
    maxCombo: 31,
    upgrades: [{ id: 'max_hp', level: 2 }]
  });
  first.flush();

  const second = new SaveSystem(storage);
  assert.equal(second.getSetting('audio', true), false);
  assert.equal(second.data.highestStageCleared, 9);
  assert.equal(second.data.best.score, 4200);
  assert.equal(second.data.checkpoint.stage, 9);
  assert.equal(second.data.checkpoint.ink, 250);
  assert.deepEqual(second.data.checkpoint.upgrades, [{ id: 'max_hp', level: 2 }]);

  second.recordVictory();
  second.flush();
  const third = new SaveSystem(storage);
  assert.equal(third.data.unlocks.endless, true);
  assert.equal(third.data.highestStageCleared, 18);
  assert.equal(third.data.checkpoint, null, 'victory clears the campaign checkpoint');

  storage.map.set('svz.save.v1', '{corrupt json!!');
  const corrupted = new SaveSystem(storage);
  assert.equal(corrupted.data.highestStageCleared, 0, 'corrupt saves fall back to defaults');

  const throwing = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('quota'); }
  };
  const guarded = new SaveSystem(throwing);
  guarded.recordRun(10, 1, 1);
  guarded.flush();
  assert.equal(guarded.data.best.score, 10, 'in-memory state keeps working when storage throws');

  const absent = new SaveSystem(null);
  assert.equal(absent.isAvailable, false);
  absent.setSetting('splatter', false);
  absent.flush();
  assert.equal(absent.getSetting('splatter', true), false);
});

test('the release stays asset-free and under the 500KB source budget', () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const sourceFiles = [
    join(root, 'index.html'),
    join(root, 'css/style.css'),
    ...listJavaScriptFiles(join(root, 'js'))
  ];
  const bytes = sourceFiles.reduce((sum, file) => sum + Buffer.byteLength(readFileSync(file, 'utf8')), 0);
  assert.ok(bytes < 500_000, `combined source is ${bytes} bytes`);

  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const css = readFileSync(join(root, 'css/style.css'), 'utf8');
  assert.doesNotMatch(`${html}\n${css}`, /(?:src|href)=["']https?:\/\//i, 'the game must not download fonts or heavy assets');
  assert.doesNotMatch(css, /url\(\s*["']?https?:\/\//i);
  assert.doesNotMatch(css, /@import/i);
});

// ---------------------------------------------------------------------------
// Movement & physics feel (December 2026 pass)
// ---------------------------------------------------------------------------
const feelCamera = () => ({ addShake() {}, addHitstop() {}, addZoomPunch() {}, isHitstopped: () => false });
const stepPlayer = (player, actions, frames, platforms, dt = 1 / 60) => {
  for (let i = 0; i < frames; i++) player.update(dt, { actions }, 0, [], [], feelCamera(), platforms);
};

test('down alone keeps you on a platform, whatever move it belongs to; down + jump drops through', () => {
  const platform = { x: 0, y: -140, width: 220, height: 60 }; // top surface at y = -200
  const player = new Player(0, -200);
  stepPlayer(player, {}, 10, [platform]);
  assert.equal(player.y, -200, 'player stands on the platform first');
  for (const move of [{}, { attack: true, attackPressed: true }, { weapon: true, weaponPressed: true }, { block: true }]) {
    stepPlayer(player, { down: true, ...move }, 45, [platform]);
    stepPlayer(player, {}, 45, [platform]);
    assert.equal(player.y, -200, `down with ${Object.keys(move)[0] || 'nothing else'}`);
    player.x = 0;
    player.vx = 0;
  }
  stepPlayer(player, { down: true, jump: true, jumpPressed: true }, 1, [platform]);
  assert.ok(player.vy > 0, 'it lets go instead of jumping');
  for (let i = 0; i < 120 && player.y < 0; i++) stepPlayer(player, { down: true }, 1, [platform]);
  assert.equal(player.y, 0, 'all the way to the floor');
  stepPlayer(player, { down: true, jump: true, jumpPressed: true }, 1, [platform]);
  assert.ok(player.vy < 0, 'on the floor down + jump is a jump');
});

test('coyote time also works when running off a platform edge', () => {
  const platform = { x: 0, y: -140, width: 220, height: 60 };
  const player = new Player(0, -200);
  stepPlayer(player, {}, 10, [platform]);
  player.x = 140; // just past the edge
  stepPlayer(player, {}, 2, [platform]);
  assert.equal(player.isGrounded, false);
  stepPlayer(player, { jump: true, jumpPressed: true }, 1, [platform]);
  assert.ok(player.vy < 0, 'a jump starts');
  assert.equal(player.canDoubleJump, true, 'it is the grounded (coyote) jump, so the double jump is still available');
});

test('running speed is approached, not clamped: roll and knockback momentum carries over', () => {
  const player = new Player(0, 0);
  stepPlayer(player, {}, 5, []);
  player.vx = 480; // e.g. coming out of a roll
  stepPlayer(player, { right: true }, 1, []);
  assert.ok(player.vx > 400, `momentum is kept for a moment (vx=${player.vx})`);
  stepPlayer(player, { right: true }, 30, []);
  assert.ok(Math.abs(player.vx - player.speed) < 1, 'and settles at normal running speed');
  player.vx = 0;
  stepPlayer(player, { right: true }, 60, []);
  assert.ok(Math.abs(player.vx - player.speed) < 1, 'normal acceleration still reaches full speed');
});

test('a dodge moves immediately, including a reversal, and still chains into a slide', () => {
  for (const hz of [30, 60, 120]) {
    for (const dir of [1, -1]) {
      const player = new Player();
      player.isGrounded = true;
      if (dir < 0) player.vx = player.speed;
      stepPlayer(player, { rollPressed: true, left: dir < 0 }, 1, [], 1 / hz);
      assert.equal(player.isRolling, true);
      assert.equal(player.pose, 'roll');
      assert.equal(player.x, dir * 480 / hz);
      stepPlayer(player, { attackPressed: true }, 1, [], 1 / hz);
      assert.equal(player.isRolling, false);
      assert.equal(player.pose, 'attack_slide');
    }
  }
});

test('a last-moment dodge tap waits for cooldown, fires once and never crosses stages', () => {
  for (const hz of [30, 60, 120]) {
    const p = new Player();
    p.rollCooldown = 0.07;
    stepPlayer(p, { rollPressed: true }, 1, [], 1 / hz);
    assert.equal(p.isRolling, false);
    assert.equal(p.iFrames, 0);
    stepPlayer(p, {}, Math.ceil(0.07 * hz) - 1, [], 1 / hz);
    assert.equal(p.isRolling, true);
    stepPlayer(p, { roll: true }, hz, [], 1 / hz);
    assert.equal(p.isRolling, false, 'holding does not repeat');
    for (const reset of ['beginDrawIn', 'resetStageCombat', null]) {
      p.rollCooldown = reset ? 0.06 : 0.2;
      stepPlayer(p, { rollPressed: true }, 1, [], 1 / hz);
      if (reset) p[reset]();
      stepPlayer(p, {}, Math.ceil(hz * 0.24), [], 1 / hz);
      assert.equal(p.isRolling, false, reset || 'a substantially early press expires');
    }
  }
});

test('a jump pressed during a roll is buffered for when the roll ends', () => {
  const player = new Player(0, 0);
  stepPlayer(player, {}, 5, []);
  player.isRolling = true;
  player.rollTimer = 0.05;
  stepPlayer(player, { jump: true, jumpPressed: true }, 1, []);
  assert.ok(player.jumpBuffer > 0, 'jump press is remembered');
  stepPlayer(player, { jump: true }, 6, []);
  assert.ok(player.vy < 0 || player.y < 0, 'the buffered jump fires after the roll');
});

test('zombie knockback slides the same distance at 30, 60 and 144 fps', () => {
  const target = { x: 2000, y: 0, isDead: false, takeDamage() {} };
  const travel = (hz) => {
    const z = new Zombie(0, 0, 'walker', 1);
    z.isGrounded = true;
    z.hurtTimer = 0.32;
    z.isHurt = true;
    z.vx = 600;
    const dt = 1 / hz;
    for (let t = 0; t < 0.25 - 1e-9; t += dt) z.update(dt, 0, target, [], null, [], [z], []);
    return z.x;
  };
  const distances = [30, 60, 144].map(travel);
  const ratio = Math.max(...distances) / Math.min(...distances);
  assert.ok(ratio < 1.3, `knockback distance depends on frame rate: ${distances.map((d) => d.toFixed(1)).join(', ')}`);
});

test('two zombies stacked on the same x push apart instead of sliding together', () => {
  const target = { x: 3000, y: 0, isDead: false, takeDamage() {} };
  const a = new Zombie(0, 0, 'walker', 1);
  const b = new Zombie(0, 0, 'walker', 1);
  a.animTimer = 0.4;
  b.animTimer = 0.1;
  const list = [a, b];
  for (let i = 0; i < 10; i++) for (const z of list) z.update(1 / 60, 0, target, [], null, [], list, []);
  assert.ok(Math.abs(a.x - b.x) > 4, `stacked zombies must separate (dx=${(a.x - b.x).toFixed(2)})`);
});

test('the player does not blink during their own roll', () => {
  const player = new Player(0, 0);
  let drew = 0;
  player.renderer = { draw() { drew++; } };
  player.isRolling = true;
  player.iFrames = 0.3;
  player.simTime = 0; // a frame where the post-hit blink would hide the player
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  player.draw(ctx);
  assert.ok(drew > 0, 'rolling i-frames keep the figure visible');
});

test('a clean roll stays visible through recovery and starts at the same angle every time', () => {
  for (const hz of [30, 60, 120]) {
    const p = new Player();
    let visible;
    p.renderer = { draw(_ctx, state) { if (state.alpha === 1) visible = state; } };
    p.animTimer = 17 / hz;
    for (let i = 0; i <= 0.5 * hz; i++) {
      stepPlayer(p, { rollPressed: !i }, 1, [], 1 / hz);
      visible = null;
      p.draw({});
      assert.ok(visible, `blink at ${hz} Hz, frame ${i}`);
      if (!i) assert.equal(visible.rollAngle, 0);
    }
    p.takeDamage(1);
    p.simTime = 1;
    visible = null;
    p.draw({});
    assert.equal(visible, null, 'a real hit still blinks');
  }
});
