// ============================================================================
// The boss registry (3d/js/boss_registry.js) is the one place a boss's shared
// data lives. These tests check the rows are complete, the tables derived from
// them keep their old shapes, and every consumer reads them, so adding a boss
// fails loudly here until its row, module and spawn options agree.
// Headless: no Three.js, no DOM.
// ============================================================================
import { SCENES } from '../3d/js/story.js?v=1.3';
import { speakerKey } from '../3d/js/story_cast.js?v=1.3';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  BOSS_REGISTRY,
  BOSS_RUSH_ROWS,
  BOSS_SPEAKER_BADGES,
  BOSS_TURN_RATES,
  SECRET_BOSSES,
  TROPHY_MONUMENT_ROWS,
  bossDeathMessage,
  bossSpeechPriority,
  bossVoice,
  getBossRow,
  makeTrophyDesktopIcons,
  resolveBossType,
  secretBossPillLabel,
  secretBossStage
} from '../3d/js/boss_registry.js?v=1.2';
import {
  BOSS_RUSH_ROSTER,
  BOSS_WEAPON_CATALOG,
  TROPHY_MONUMENT_BOSSES,
  installSecretBossesOnWaves
} from '../3d/js/gameplay_features.js?v=13.6';
import { BOSS_WEIGHT_TURN_RATES } from '../3d/js/boss_motion.js?v=2.5';
import { SPEAKER_BADGES, speech3d } from '../3d/js/speech3d.js?v=12.0';
import { formatAttackerDeathMessage } from '../3d/js/campaign3d.js?v=13.3';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');

test('Registry: every row is complete, types are unique and aliases never shadow a type', () => {
  const types = new Set();
  for (const row of BOSS_REGISTRY) {
    assert.ok(Object.isFrozen(row), `${row.type} row is frozen`);
    assert.match(row.type, /^[a-z0-9_]+$/, 'types are snake_case');
    assert.ok(!types.has(row.type), `${row.type} appears once`);
    types.add(row.type);
    assert.ok(row.name && row.name === row.name.toUpperCase(), `${row.type} has an uppercase name`);
    assert.ok(row.title, `${row.type} has a title`);
    assert.ok(Number.isInteger(row.stage) && row.stage >= 1 && row.stage <= 34, `${row.type} has a campaign stage`);
    if (row.type !== 'mercenary_squad') {
      assert.ok(row.badge, `${row.type} has a speech badge`);
      assert.ok(row.speechPriority >= 2, `${row.type} has a speech priority`);
    }
    if (row.secret) {
      assert.ok(row.intro?.banner, `secret ${row.type} has an intro banner`);
      for (const event of ['intro', 'phase', 'defeat']) {
        assert.ok(SCENES[`boss_${speakerKey(row.type)}_${event}`], `secret ${row.type} has an ${event} scene`);
      }
    }
    if (row.group) assert.ok(getBossRow(row.group), `${row.type} belongs to an existing squad`);
  }
  for (const row of BOSS_REGISTRY) {
    for (const alias of row.aliases || []) {
      assert.ok(!types.has(alias), `alias ${alias} must not be another boss type`);
      assert.equal(resolveBossType(alias), row.type);
    }
  }
  assert.equal(resolveBossType('walker'), 'walker', 'non-boss requests pass through');
});

test('Registry: Boss Rush, trophies and turn rates keep their old shapes and values', () => {
  assert.equal(BOSS_RUSH_ROSTER, BOSS_RUSH_ROWS, 'gameplay_features re-exports the derived roster');
  assert.equal(BOSS_RUSH_ROSTER.length, 15);
  assert.deepEqual(BOSS_RUSH_ROSTER.map((r) => r.round), Array.from({ length: 15 }, (_, i) => i + 1));
  assert.deepEqual(BOSS_RUSH_ROSTER.slice(-3).map((r) => r.label), ['SECRET: BOWSY MARIO', 'SECRET: HEROBRINE', 'SECRET FINALE: VICTIM']);
  assert.deepEqual(BOSS_RUSH_ROSTER[0], { round: 1, stage: 5, bossType: 'titan_boss', label: 'TITAN UNDEAD' });
  assert.ok(BOSS_RUSH_ROSTER.every((r) => !getBossRow(r.bossType).group), 'squad members have no round of their own');

  assert.equal(TROPHY_MONUMENT_BOSSES, TROPHY_MONUMENT_ROWS);
  assert.equal(TROPHY_MONUMENT_BOSSES.length, 12);
  assert.deepEqual(TROPHY_MONUMENT_BOSSES.map((m) => m.x), [-924, -756, -588, -420, -252, -84, 84, 252, 420, 588, 756, 924]);
  assert.deepEqual(TROPHY_MONUMENT_BOSSES[9], { x: 588, stage: 26, bossType: 'mutated_enderman', label: 'Mutated Enderman' });
  const icons = makeTrophyDesktopIcons(-105);
  assert.deepEqual(icons.map((ic) => ic.x), TROPHY_MONUMENT_BOSSES.map((m) => m.x), 'pedestals line up with their monuments');
  assert.deepEqual(icons[2], { x: -588, y: -105, label: 'KING FREED', icon: 'KO', color: '#ff8a22' });
  assert.notEqual(makeTrophyDesktopIcons(), makeTrophyDesktopIcons(), 'each Trophy Room gets fresh icons');

  for (const [type, rate] of Object.entries(BOSS_TURN_RATES)) assert.equal(BOSS_WEIGHT_TURN_RATES[type], rate);
  assert.equal(BOSS_WEIGHT_TURN_RATES.default, 12);
  assert.equal(BOSS_WEIGHT_TURN_RATES.warden_boss, 7.5);
  assert.equal(BOSS_WEIGHT_TURN_RATES.mercenary_primal, 16);
});

test('Registry: every weapon a boss drops is in the weapon catalog', () => {
  const ids = new Set(BOSS_WEAPON_CATALOG.map((w) => w.id));
  for (const row of BOSS_REGISTRY) for (const id of row.weapons || []) assert.ok(ids.has(id), `${row.type} drops known weapon ${id}`);
});

test('Registry: speech badges, priorities and voices come from the rows', () => {
  for (const row of BOSS_REGISTRY) {
    if (!row.badge) continue;
    for (const id of [row.type, ...(row.speakers || [])]) {
      assert.equal(SPEAKER_BADGES[id], row.badge, `badge for ${id}`);
      assert.equal(speech3d.resolveBadge(id), row.badge);
      assert.equal(bossSpeechPriority(id), row.speechPriority);
    }
    if (row.voice) assert.equal(speech3d.resolveStyle(row.type), row.voice, `${row.type} speaks in its voice`);
  }
  assert.equal(BOSS_SPEAKER_BADGES.cured_mario, '🍄 MARIO', 'a boss cast member keeps its own badge');
  assert.equal(bossVoice('cured_mario'), null, 'a cast member does not inherit the boss voice');
  assert.equal(speech3d._getSpeakerPriority('mercenary_agent'), 2);
  assert.equal(speech3d._getSpeakerPriority('titan_boss'), 5, 'boss types rank like their speaker ids');
  assert.equal(speech3d._getSpeakerPriority('campaign'), 5);
  assert.equal(speech3d._getSpeakerPriority('red'), 2);
  assert.equal(bossVoice('BOWSY MARIO'), 'shout', 'voice lookup ignores case and spaces');
});

test('Registry: secret bosses launch on their stage with their own pill, class and intro', () => {
  assert.deepEqual(SECRET_BOSSES.map((r) => r.type), ['bowsy_mario', 'herobrine_boss', 'victim_boss']);
  assert.equal(secretBossStage('herobrine_boss'), 25);
  assert.equal(secretBossStage('bowsy_mario'), 18);
  assert.equal(secretBossStage('victim_boss'), 33);
  assert.equal(secretBossPillLabel(getBossRow('herobrine_boss')), '👁️ SECRET: Herobrine');

  const spawned = [];
  const stub = {
    zombies: [],
    bossZombie: null,
    spawnZombie: (type) => spawned.push(type)
  };
  installSecretBossesOnWaves(stub);
  for (const row of SECRET_BOSSES) {
    const boss = stub.spawnZombie(row.type, { x: 0 }, 400, null);
    assert.ok(boss, `${row.type} has a boss class`);
    assert.equal(stub.bossZombie, boss);
  }
  stub.spawnZombie('walker', { x: 0 }, 400, null);
  assert.deepEqual(spawned, ['walker'], 'other types fall through to the normal spawner');
});

test('Registry: boss death lines come from the rows; ordinary enemies keep theirs', () => {
  assert.equal(formatAttackerDeathMessage({ type: 'warden_boss', actionKind: 'warden_sonic' }), "The Second Coming was obliterated by The Warden's Sonic Boom");
  assert.equal(formatAttackerDeathMessage({ type: 'mutated_enderman', state: 'rift_scream' }), "The Second Coming was consumed by Mutated Enderman's Rift Scream");
  assert.equal(formatAttackerDeathMessage({ type: 'titan_boss' }), 'The Second Coming was smashed by Titan Undead');
  assert.equal(formatAttackerDeathMessage({ type: 'warden' }), 'The Second Coming was battered by Warden Zombie');
  for (const row of BOSS_REGISTRY) {
    if (row.death) assert.equal(formatAttackerDeathMessage({ type: row.type }), row.death);
  }
  assert.equal(bossDeathMessage('walker'), null);
});

test('Registry: both editions offer every boss in the creative spawn list and read the registry', () => {
  const html3d = read('3d/index.html');
  const src2d = read('2d/expansion2d.js');
  for (const row of BOSS_REGISTRY) {
    if (row.secret) continue; // launched from the secret pills instead
    assert.ok(html3d.includes(`<option value="${row.type}">`), `3D spawn list offers ${row.type}`);
    assert.ok(src2d.includes(`<option value="${row.type}">`), `2D spawn list offers ${row.type}`);
  }
  // The hand-copied boss lists this registry replaced must not come back.
  const sources = {
    '2d/expansion2d.js': src2d,
    '3d/js/game3d.js': read('3d/js/game3d.js'),
    '3d/js/speech3d.js': read('3d/js/speech3d.js'),
    '3d/js/gameplay_features.js': read('3d/js/gameplay_features.js'),
    '3d/js/campaign3d.js': read('3d/js/campaign3d.js'),
    '3d/js/boss_motion.js': read('3d/js/boss_motion.js')
  };
  for (const [file, src] of Object.entries(sources)) {
    assert.match(src, /from '(?:\.\/|\.\.\/3d\/js\/)boss_registry\.js\?v=/, `${file} imports the registry`);
    assert.doesNotMatch(src, /'bowser_mario'|'mutant_enderman'/, `${file} has no hand-copied boss aliases`);
    assert.doesNotMatch(src, /bossType === 'herobrine_boss'\s*\?\s*25/, `${file} has no hand-written secret stage`);
  }
});
