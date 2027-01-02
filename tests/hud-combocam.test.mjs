// Combo Cam framing (3D fit between the letterbox bars, occluder lift), the HUD dim
// during a shot, the phone HUD stylesheet fixes, and the sliding touch d-pad.
// Headless: plain objects stand in for the DOM; THREE is used only to project poses.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

import * as THREE from '../3d/lib/three.module.min.js';
import * as comboCamModule from '../3d/js/combo_cam.js?v=3.6';
import * as touchDpadModule from '../3d/js/touch_dpad.js?v=1.1';
import { NEAR } from '../3d/js/touch_controls.js?v=1.0';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const W = 1 / 34; // WORLD_TO_3D
const ARENA = Object.freeze({ minX: -28.2, maxX: 28.2, floorY: 0 });
const FIGURE = 2.4;
const { ComboCam, getComboCamPose3D } = comboCamModule;
const HERO = comboCamModule.COMBO_SUBJECT_HERO ?? 1;
const TARGET = comboCamModule.COMBO_SUBJECT_TARGET ?? 2;

function shotAt(kind, facing, progress) {
  const cam = new ComboCam();
  cam.trigger(kind, { player: { facing, isDead: false } });
  cam.shot.t = progress * cam.shot.duration;
  return cam;
}

const _ndc = new THREE.Vector3();
/** Worst |NDC x| and |NDC y| of the points, seen from a camera built from the pose. */
function projectPose(pose, aspect, points) {
  const camera = new THREE.PerspectiveCamera(pose.fov, aspect, 0.5, 500);
  camera.position.set(pose.x, pose.y, pose.z);
  camera.lookAt(pose.lookX, pose.lookY, pose.lookZ);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  let x = 0;
  let y = 0;
  let behind = false;
  for (const p of points) {
    _ndc.set(p[0], p[1], p[2]).project(camera);
    x = Math.max(x, Math.abs(_ndc.x));
    y = Math.max(y, Math.abs(_ndc.y));
    if (_ndc.z < -1 || _ndc.z > 1) behind = true;
  }
  return { x, y, behind };
}

/** Head and foot points of whoever the pose frames (pose.subjects). */
function framedPoints(pose, input) {
  const subjects = pose.subjects ?? (HERO | TARGET);
  const pts = [];
  if (subjects & HERO) pts.push([input.px, input.py, input.pz], [input.px, input.py + FIGURE, input.pz]);
  if ((subjects & TARGET) && Number.isFinite(input.tx)) {
    const th = input.th || FIGURE;
    pts.push([input.tx, input.ty, input.tz], [input.tx, input.ty + th, input.tz]);
  }
  return pts;
}

// ---------------------------------------------------------------------------
// 3D framing (A3): fit between the bars, or fall back to a one-subject shot.
// ---------------------------------------------------------------------------

test('Combo cam 3D: hero on the Sift arch with a foe below falls back to the hero-only shot, and the hero stays between the bars', () => {
  for (const aspect of [667 / 375, 812 / 375, 16 / 9, 390 / 844]) {
    for (const facing of [1, -1]) {
      for (const p of [0, 0.25, 0.5, 0.9, 1]) {
        const cam = shotAt('finisher', facing, p);
        // Hero on the arch top (3D y 8.94), foe on the floor just beside it.
        const onArch = { px: 0.6, py: 8.94, pz: 0, tx: 0.6 + facing * 1.2, ty: 0, tz: 0.9, th: null, aspect };
        const pose = { ...getComboCamPose3D(cam, onArch, ARENA) };
        const tag = `aspect ${aspect.toFixed(2)}, facing ${facing}, p ${p}`;
        assert.equal(pose.subjects, HERO, `a gap the distance cap cannot fit frames the hero alone (${tag})`);
        assert.ok(pose.lookY >= 8.9, `the camera aims at the hero on the arch (look ${pose.lookY.toFixed(2)}, ${tag})`);
        const seen = projectPose(pose, aspect, framedPoints(pose, onArch));
        assert.ok(!seen.behind && seen.y < 0.82 && seen.x < 1, `hero head and feet between the bars (|NDC y| ${seen.y.toFixed(3)}, ${tag})`);

        // Reverse: hero on the floor, foe on the arch.
        const below = { px: 0.6, py: 0, pz: 0, tx: 0.6 + facing * 1.2, ty: 8.94, tz: 0.9, th: null, aspect };
        const rev = { ...getComboCamPose3D(cam, below, ARENA) };
        assert.equal(rev.subjects, HERO, `foe high above: the hero is framed alone (${tag})`);
        const seenRev = projectPose(rev, aspect, framedPoints(rev, below));
        assert.ok(seenRev.y < 0.82, `hero feet stay above the bottom bar (|NDC y| ${seenRev.y.toFixed(3)}, ${tag})`);
      }
    }
  }
});

test('Combo cam 3D: a boss felled below a hero on the arch gets the boss-only shot', () => {
  for (const aspect of [667 / 375, 390 / 844]) {
    const cam = shotAt('boss', 1, 0.5);
    const input = { px: 0.6, py: 8.94, pz: 0, tx: 2.4, ty: 0, tz: 0.9, th: 4, aspect };
    const pose = { ...getComboCamPose3D(cam, input, ARENA) };
    assert.equal(pose.subjects, TARGET, 'the boss is the subject');
    assert.equal(pose.lookX, 2.4);
    const seen = projectPose(pose, aspect, framedPoints(pose, input));
    assert.ok(seen.y < 0.82 && seen.x < 1, `the whole boss sits between the bars (|NDC y| ${seen.y.toFixed(3)})`);
  }
});

test('Combo cam 3D: fighters up to 6 units apart vertically are framed together, every head and foot inside |NDC y| < 0.82', () => {
  let pairs = 0;
  let worst = 0;
  for (const kind of ['finisher', 'boss']) {
    for (const aspect of [667 / 375, 812 / 375, 2.16, 16 / 9, 390 / 844]) {
      for (const facing of [1, -1]) {
        for (const gap of [0, 1, 2, 3, 4, 5, 5.9]) {
          for (const [dx, dz] of [[0.6, 0], [1.8, 0.9], [4, -2], [7, 3]]) {
            for (const p of [0, 0.3, 0.6, 0.9, 1]) {
              const cam = shotAt(kind, facing, p);
              const input = { px: 0, py: gap, pz: 0, tx: facing * dx, ty: 0, tz: dz, th: kind === 'boss' ? 4 : null, aspect };
              const pose = getComboCamPose3D(cam, input, ARENA);
              const seen = projectPose(pose, aspect, framedPoints(pose, input));
              const tag = `${kind} aspect ${aspect.toFixed(2)} facing ${facing} gap ${gap} dx ${dx} dz ${dz} p ${p} subjects ${pose.subjects}`;
              assert.ok(!seen.behind && seen.y < 0.82, `|NDC y| ${seen.y.toFixed(3)} (${tag})`);
              assert.ok(seen.x < 1, `|NDC x| ${seen.x.toFixed(3)} (${tag})`);
              if (pose.subjects === (HERO | TARGET)) pairs += 1;
              worst = Math.max(worst, seen.y);
            }
          }
        }
      }
    }
  }
  assert.ok(pairs > 1000, `close fighters keep the two-shot (got ${pairs} pair framings)`);
  assert.ok(worst > 0.4, 'the subjects fill the frame instead of being framed from far away');

  // A grounded pair side by side is always a two-shot.
  const cam = shotAt('finisher', 1, 0.5);
  const grounded = getComboCamPose3D(cam, { px: 0, py: 0, pz: 0, tx: 2.5, ty: 0, tz: 0.5, aspect: 667 / 375 }, ARENA);
  assert.equal(grounded.subjects, HERO | TARGET);
});

test('Combo cam 3D: the reusable input object and default bounds need no per-frame literal', () => {
  const { comboCamInput3D, getComboCamSubjectLift3D } = comboCamModule;
  assert.equal(typeof comboCamInput3D, 'object', 'comboCamInput3D is exported for the 3D edition to reuse');
  assert.equal(typeof getComboCamSubjectLift3D, 'function');
  const cam = shotAt('finisher', 1, 0.4);
  Object.assign(comboCamInput3D, { px: 1, py: 0, pz: -2, tx: 3, ty: 0, tz: -2, th: null, aspect: 16 / 9 });
  const a = getComboCamPose3D(cam, comboCamInput3D, ARENA);
  const ax = a.x;
  const b = getComboCamPose3D(cam, comboCamInput3D);
  assert.ok(Number.isFinite(b.x) && Number.isFinite(b.lookY), 'bounds are optional');
  assert.equal(a, b, 'the pose object is reused');
  assert.ok(Math.abs(ax - b.x) < 1e-9, 'open bounds give the same pose away from the walls');
  assert.equal(getComboCamSubjectLift3D(b, comboCamInput3D, []), 0, 'nothing in the way: no lift');
});

// ---------------------------------------------------------------------------
// Occluder lift: allocation-free, both chests, stage-toy boxes.
// ---------------------------------------------------------------------------

/** Source of a top-level function in combo_cam.js (from its declaration to the closing brace). */
function functionSource(src, name) {
  const start = src.search(new RegExp(`(?:export )?function ${name}\\(`));
  assert.ok(start >= 0, `${name} exists`);
  const end = src.indexOf('\n}\n', start);
  return src.slice(start, end + 2);
}

/** Body (after the parameter list) with comments and string contents removed. */
function functionBody(src, name) {
  const fn = functionSource(src, name);
  const open = fn.indexOf(') {\n');
  return fn.slice(open + 2).replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

const ALLOCATION_PATTERNS = [
  [/\[\[/, 'nested array literal'],
  [/(?:=|\(|,|return|:)\s*\[/, 'array literal'],
  [/(?:=|\(|,|return|:)\s*\{/, 'object literal'],
  [/\]\s*=\s*\[/, 'destructuring swap'],
  [/for\s*\(\s*(?:const|let|var)\s+[^;]*\bof\b/, 'for...of'],
  [/=>/, 'closure'],
  [/\bnew\s+/, 'new'],
  [/`/, 'template string'],
  [/\.(?:map|filter|find|forEach|reduce|slice|concat)\(/, 'array helper']
];

test('Combo cam 3D: segmentHitsBox, the lift and the pose math allocate nothing (source scan)', () => {
  const src = read('3d/js/combo_cam.js');
  const names = ['segmentHitsBox', 'getComboCamLift3D', 'getComboCamSubjectLift3D', 'getComboCamPose3D'];
  if (src.includes('function clipSlab(')) names.push('clipSlab');
  if (src.includes('function subjectFitDist(')) names.push('subjectFitDist', 'pairFitDist');
  for (const name of names) {
    const body = functionBody(src, name);
    for (const [pattern, what] of ALLOCATION_PATTERNS) {
      assert.doesNotMatch(body, pattern, `${name} must not allocate per call (${what})`);
    }
  }
  assert.doesNotMatch(functionSource(src, 'getComboCamPose3D').split(') {\n')[0], /bounds\s*=\s*\{\s*\}/, 'no {} default for bounds');
});

test('Combo cam 3D: the slab test still finds slabs and misses side platforms (regression)', () => {
  const { getComboCamLift3D } = comboCamModule;
  const pose = { x: 0, y: 1.2, z: 8 };
  const chest = { x: 0, y: 4.4, z: 0 };
  const slab = { minX: -4, maxX: 4, minY: 2.2, maxY: 3.0, minZ: -3.8, maxZ: 3.8 };
  const lift = getComboCamLift3D(pose, chest, [slab]);
  assert.ok(lift > 0 && pose.y + lift >= slab.maxY + 0.6 - 1e-9, `rises over the slab (lift ${lift.toFixed(2)})`);
  assert.equal(getComboCamLift3D(pose, chest, [{ ...slab, minX: 10, maxX: 14 }]), 0, 'a platform off to the side changes nothing');
  assert.equal(getComboCamLift3D(pose, chest, []), 0);
  // A segment running straight down an axis (zero direction on x and z).
  const above = { x: 0, y: 0.6, z: 0 };
  assert.ok(getComboCamLift3D(above, { x: 0, y: 6, z: 0 }, [slab]) > 0, 'axis-aligned lines are tested too');
  assert.equal(getComboCamLift3D(above, { x: 0, y: 6, z: 0 }, [{ ...slab, minZ: 1, maxZ: 2 }]), 0);
});

// The Tide Chime console (and the other app toys): 2.2 x 1.5 x 1.2 at centre stage.
const CONSOLE_BOX = Object.freeze({ minX: -1.1, maxX: 1.1, minY: 0, maxY: 1.5, minZ: -0.65, maxZ: 0.65 });

test('Combo cam 3D: a 1.5-tall stage console at x=0 lifts the low camera over it', () => {
  const { getComboCamLift3D, getComboCamSubjectLift3D, comboCamInput3D } = comboCamModule;
  assert.equal(typeof getComboCamSubjectLift3D, 'function');
  // Audit case: hero at world (30, z -110), foe at (90, z -110), 90% through the shot at 667x375.
  const cam = shotAt('finisher', 1, 0.9);
  const input = comboCamInput3D;
  input.px = 30 * W;
  input.py = 0;
  input.pz = -110 * W;
  input.tx = 90 * W;
  input.ty = 0;
  input.tz = -110 * W;
  input.th = null;
  input.aspect = 667 / 375;
  const pose = { ...getComboCamPose3D(cam, input, ARENA) };
  assert.ok(pose.y < 1.5 && pose.z > CONSOLE_BOX.maxZ, `the low camera sits in front of the console (${pose.y.toFixed(2)}, z ${pose.z.toFixed(2)})`);
  const heroChest = { x: input.px, y: 1.2, z: input.pz };
  assert.ok(getComboCamLift3D(pose, heroChest, [CONSOLE_BOX]) > 0, 'the console blocks the line to the hero');
  const lift = getComboCamSubjectLift3D(pose, input, [CONSOLE_BOX]);
  assert.ok(pose.y + lift >= CONSOLE_BOX.maxY + 0.6 - 1e-9, `the camera rises over the console (y ${(pose.y + lift).toFixed(2)})`);
  assert.equal(getComboCamSubjectLift3D(pose, input, []), 0, 'no boxes, no lift');
});

test('Combo cam 3D: a hero standing inside a walk-through console keeps the low angle (regression: +2.6 lift)', () => {
  const { getComboCamLift3D } = comboCamModule;
  const pose = { x: 0.4, y: 0.6, z: 6 };
  const heroInside = { x: 0.3, y: 1.2, z: 0 }; // chest inside CONSOLE_BOX
  assert.equal(getComboCamLift3D(pose, heroInside, [CONSOLE_BOX]), 0, 'no height can see past a box the hero is in');
  // A second box between camera and hero still lifts the shot.
  const wall = { minX: -2, maxX: 2, minY: 0, maxY: 2.2, minZ: 2.5, maxZ: 3 };
  assert.ok(pose.y + getComboCamLift3D(pose, heroInside, [CONSOLE_BOX, wall]) >= wall.maxY + 0.6 - 1e-9, 'other blockers still count');
  // A foe inside the console with the hero in the clear: still no pointless rise.
  const heroClear = { x: -5, y: 1.2, z: 0 };
  assert.equal(getComboCamLift3D(pose, heroClear, [CONSOLE_BOX], 0.6, heroInside), 0);
});

test('Combo cam 3D: the lift clears the foe too (the larger of the two lifts)', () => {
  const { getComboCamLift3D, getComboCamSubjectLift3D } = comboCamModule;
  const pose = { x: 0, y: 0.6, z: 6, subjects: HERO | TARGET };
  const heroChest = { x: -5, y: 1.2, z: 0 }; // line passes well left of the console
  const foeChest = { x: 0, y: 1.2, z: -1.5 }; // line runs straight through it
  assert.equal(getComboCamLift3D(pose, heroChest, [CONSOLE_BOX]), 0, 'the hero is in plain view');
  const both = getComboCamLift3D(pose, heroChest, [CONSOLE_BOX], 0.6, foeChest);
  assert.ok(both >= 1.5 - 1e-9, `the foe behind the console lifts the camera (${both.toFixed(2)})`);
  assert.equal(both, getComboCamLift3D(pose, foeChest, [CONSOLE_BOX]), 'equals the foe-only lift (the max of both)');

  const input = { px: -5, py: 0, pz: 0, tx: 0, ty: 0, tz: -1.5, th: 2.4 };
  assert.ok(Math.abs(getComboCamSubjectLift3D(pose, input, [CONSOLE_BOX]) - both) < 1e-9, 'subject lift checks both chests in a two-shot');
  pose.subjects = HERO;
  assert.equal(getComboCamSubjectLift3D(pose, input, [CONSOLE_BOX]), 0, 'a hero-only shot need not see the foe');
  pose.subjects = TARGET;
  assert.ok(getComboCamSubjectLift3D(pose, input, [CONSOLE_BOX]) > 0, 'a boss-only shot clears the line to the boss');
});

// ---------------------------------------------------------------------------
// HUD dim during the shot.
// ---------------------------------------------------------------------------

test('Combo cam: syncComboLetterbox toggles combo-cam-on on the game container only when the bars flip', () => {
  const { syncComboLetterbox } = comboCamModule;
  const barToggles = [];
  const hudToggles = [];
  const container = { classList: { toggle: (name, on) => hudToggles.push([name, on]) } };
  const bars = { parentElement: container, classList: { toggle: (name, on) => barToggles.push([name, on]) } };
  const cam = new ComboCam();
  syncComboLetterbox(bars, cam);
  syncComboLetterbox(bars, cam);
  cam.trigger('finisher', { player: { facing: 1, isDead: false } });
  cam.update(1 / 60);
  for (let i = 0; i < 10; i++) {
    cam.update(1 / 60);
    syncComboLetterbox(bars, cam);
  }
  // The bars start retracting while the camera swings back: the HUD comes back with them.
  while (cam.isActive && cam.barsOn) cam.update(1 / 60);
  syncComboLetterbox(bars, cam);
  syncComboLetterbox(bars, cam);
  assert.deepEqual(hudToggles, [['combo-cam-on', false], ['combo-cam-on', true], ['combo-cam-on', false]]);
  assert.deepEqual(barToggles.map((t) => t[1]), [false, true, false], 'the bars flip in step');
  assert.equal(comboCamModule.COMBO_CAM_HUD_CLASS ?? 'combo-cam-on', 'combo-cam-on');

  // No parent (a detached element) is fine.
  const lone = { classList: { toggle() {} } };
  assert.doesNotThrow(() => syncComboLetterbox(lone, cam));
});

// ---------------------------------------------------------------------------
// Stylesheets (both editions): HUD dim, phone layout, 44px targets.
// ---------------------------------------------------------------------------

function parseCss(text) {
  const src = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  const walk = (s, media) => {
    let i = 0;
    while (i < s.length) {
      const open = s.indexOf('{', i);
      if (open < 0) break;
      const prelude = s.slice(i, open).trim();
      let depth = 1;
      let j = open + 1;
      while (j < s.length && depth) {
        if (s[j] === '{') depth += 1;
        else if (s[j] === '}') depth -= 1;
        j += 1;
      }
      const inner = s.slice(open + 1, j - 1);
      if (prelude.startsWith('@media')) walk(inner, (media ? `${media}&` : '') + prelude.replace(/\s+/g, '').replace(/^@media/, ''));
      else if (!prelude.startsWith('@')) {
        rules.push({
          media,
          selectors: prelude.split(',').map((sel) => sel.trim().replace(/\s+/g, ' ')),
          body: inner.replace(/\s+/g, ' ').trim()
        });
      }
      i = j;
    }
  };
  walk(src, '');
  return rules;
}

const decl = (rule, prop) => {
  const m = rule.body.match(new RegExp(`(?:^|;)\\s*${prop.replace(/[-]/g, '\\-')}\\s*:\\s*([^;]+)`));
  return m ? m[1].trim() : null;
};
const rulesFor = (rules, media, selector) => rules.filter((r) => r.media === media && r.selectors.includes(selector));
const valueFor = (rules, media, selector, prop) => {
  let value = null;
  for (const r of rulesFor(rules, media, selector)) value = decl(r, prop) ?? value;
  return value;
};

const SHEETS = Object.freeze({ '2D': '2d/style2d.css', '3D': '3d/css/style3d.css' });
const COARSE = '(hover:none)and(pointer:coarse)';
const SHORT_TOUCH = '(hover:none)and(pointer:coarse)and(max-height:500px)and(min-width:501px)';
const PORTRAIT = '(max-width:600px)and(orientation:portrait)';

test('CSS: both editions dim the secondary HUD during the combo cam shot, never HP or score', () => {
  for (const [edition, file] of Object.entries(SHEETS)) {
    const rules = parseCss(read(file));
    const dimRules = rules.filter((r) => r.media === '' && r.selectors.some((s) => s.startsWith('#game-container.combo-cam-on ')));
    for (const target of ['.hud-center', '.hud-bottom', '.mission-strip', '#hud-combo']) {
      const rule = dimRules.find((r) => r.selectors.some((s) => s.includes(` ${target}`)));
      assert.ok(rule, `${edition}: ${target} dims during the shot`);
      const opacity = Number(decl(rule, 'opacity'));
      assert.ok(opacity >= 0.1 && opacity <= 0.2, `${edition}: ${target} fades to about 0.15 (${opacity})`);
    }
    for (const target of ['.hud-center > *', '.hud-bottom']) {
      const transition = valueFor(rules, '', `#game-container ${target}`, 'transition') || '';
      assert.match(transition, /opacity 0?\.16s/, `${edition}: ${target} fades over 0.16 s`);
    }
    // The boss bar lives inside .hud-center but stays readable during a finisher (regression).
    const centerDim = dimRules.find((r) => r.selectors.some((s) => s.includes(' .hud-center')));
    for (const s of centerDim.selectors.filter((x) => x.includes(' .hud-center'))) {
      assert.match(s, /:not\(#boss-health-box\)/, `${edition}: the boss HP bar is not dimmed (${s})`);
    }
    for (const target of ['.mission-strip', '#hud-combo']) {
      const rule = dimRules.find((r) => r.selectors.some((s) => s.includes(` ${target}`)));
      assert.match(decl(rule, 'transition') || '', /opacity 0?\.16s/, `${edition}: ${target} fades over 0.16 s`);
    }
    const all = rules.filter((r) => r.selectors.some((s) => s.includes('combo-cam-on')));
    for (const r of all) {
      for (const s of r.selectors) {
        assert.doesNotMatch(s, /hud-top\b|hud-player-stats|hud-score-box|score|hp|health-bar/i, `${edition}: HP and score stay fully visible (${s})`);
      }
    }
  }
});

test('CSS: short-landscape touch HUD hides the in-HUD stage pickers and moves the allies bar off the second row (two rows kept)', () => {
  for (const [edition, file] of Object.entries(SHEETS)) {
    const rules = parseCss(read(file));
    for (const picker of ['#hud-stage-select', '#stage-select-dropdown']) {
      assert.equal(valueFor(rules, SHORT_TOUCH, picker, 'display'), 'none', `${edition}: ${picker} hidden in short landscape`);
    }
    assert.equal(valueFor(rules, SHORT_TOUCH, '.hud-bottom', 'left'), 'auto', `${edition}: allies right-aligned`);
    assert.ok(valueFor(rules, SHORT_TOUCH, '.hud-bottom', 'right'), `${edition}: allies right-aligned`);
    const top = valueFor(rules, SHORT_TOUCH, '.hud-bottom', 'top') || '';
    const firstPx = Number((top.match(/(\d+(?:\.\d+)?)px/) || [])[1]);
    assert.ok(firstPx >= 64, `${edition}: allies sit below the first HUD row (${top})`);
    assert.match(valueFor(rules, SHORT_TOUCH, '.hud-center', 'max-width') || '', /calc\(100% - \d+px\)/, `${edition}: the wave row stays left of the allies`);
    const comboTop = valueFor(rules, SHORT_TOUCH, '.hud-combo-container', 'top');
    assert.ok(comboTop && comboTop !== '40%', `${edition}: the combo counter moves off the HUD row (${comboTop})`);
    const folded = rules.some((r) => r.media === SHORT_TOUCH && /player wave score/.test(r.body));
    assert.equal(folded, false, `${edition}: the HUD keeps two rows (a three-column fold does not fit at 568 px)`);
  }
});

test('CSS: portrait phones keep the wave title on screen and stack the mission strip in one column', () => {
  for (const [edition, file] of Object.entries(SHEETS)) {
    const rules = parseCss(read(file));
    for (const picker of ['#hud-stage-select', '#stage-select-dropdown']) {
      assert.equal(valueFor(rules, PORTRAIT, picker, 'display'), 'none', `${edition}: ${picker} hidden on upright phones`);
    }
    assert.equal(valueFor(rules, PORTRAIT, '.wave-title', 'white-space'), 'nowrap', `${edition}: the wave title stays on one line`);
    assert.equal(valueFor(rules, PORTRAIT, '.wave-badge', 'max-width'), '100%', `${edition}: the badge never runs off screen`);
    assert.match(valueFor(rules, PORTRAIT, '.mission-strip', 'grid-template-columns') || '', /^(?:1fr|minmax\(0, ?1fr\))$/, `${edition}: one mission-strip column`);
    assert.equal(valueFor(rules, PORTRAIT, '.mission-strip-lesson', 'grid-column'), '1', `${edition}: the lesson joins that column`);
  }
  const rules3d = parseCss(read(SHEETS['3D']));
  assert.equal(valueFor(rules3d, '', '#stage-select-dropdown', 'max-width'), '230px', '3D: the HUD stage dropdown is capped like 2D');
  const rules2d = parseCss(read(SHEETS['2D']));
  assert.equal(valueFor(rules2d, '', '.hud-stage-select', 'max-width'), '230px', '2D cap unchanged');
});

/** The size of one button (--u in css/touch.css) on a screen, in px. */
function buttonUnit(w, h, grow) {
  const clamp = (lo, v, hi) => Math.max(lo, Math.min(hi, v));
  const css = read('css/touch.css').replace(/\s+/g, ' ');
  const flat = css.match(/--u: min\(calc\(clamp\((\d+)px, ([\d.]+)vmin, (\d+)px\) \* var\(--grow\)\), calc\(\(100vw - (\d+)px\) \/ ([\d.]+)\)\)/).slice(1).map(Number);
  const up = css.match(/--u: min\(calc\(clamp\((\d+)px, ([\d.]+)vw, (\d+)px\) \* var\(--grow\)\), calc\(\(100vw - (\d+)px\) \/ ([\d.]+)\)\)/).slice(1).map(Number);
  return h >= w
    ? Math.min(clamp(up[0], (up[1] * w) / 100, up[2]) * grow, (w - up[3]) / up[4])
    : Math.min(clamp(flat[0], (flat[1] * Math.min(w, h)) / 100, flat[2]) * grow, (w - flat[3]) / flat[4]);
}

test('CSS: touch targets reach 44 px on every screen and in every size, and the stick never touches the buttons', () => {
  const rules = parseCss(read('css/touch.css'));
  const all = '(hover:none)and(pointer:coarse)';
  const hit = rulesFor(rules, all, '.hud-bottom .ally-slot::before')[0];
  assert.ok(hit && decl(hit, 'content') !== null && decl(hit, 'position') === 'absolute', 'ally slots get a ::before hit area');
  const [tall, wide] = decl(hit, 'inset').match(/-?\d+(?=px)/g).map(Number);
  const slot = parseFloat(valueFor(rules, all, '.hud-bottom .ally-slot', 'width'));
  assert.ok(slot - 2 * tall >= 44 && slot - 2 * wide >= 44, `a slot is ${slot - 2 * wide} x ${slot - 2 * tall} px under a finger`);
  for (const side of ['width', 'height']) assert.ok(parseFloat(valueFor(rules, '', '.touch-utility-btn', side)) >= 44);
  for (const box of ['.action-pad', '.stick-zone', '.virtual-btn']) assert.equal(valueFor(rules, '', box, 'touch-action'), 'none', `${box}: no browser pan under a thumb`);

  const text = read('css/touch.css');
  const grow = { s: Number(text.match(/data-size='s'\] \{ --grow: ([\d.]+)/)[1]), m: 1, l: Number(text.match(/data-size='l'\] \{ --grow: ([\d.]+)/)[1]) };
  const smallest = Math.min(...[...text.matchAll(/--s: ([\d.]+)/g)].map((m) => Number(m[1])));
  for (const [size, g] of Object.entries(grow)) {
    for (let w = 320; w <= 1400; w += 1) {
      for (const h of [320, 360, 390, 430, 568, 667, 744, 820, 1024, 1366]) {
        const u = buttonUnit(w, h, g);
        const upright = h >= w;
        if (!upright && w < 480) continue; // no phone is that square
        assert.ok(smallest * u * (1 + NEAR) >= 44, `${size} at ${w} x ${h}: ${smallest * u * (1 + NEAR)} px counts as a button`);
        assert.ok((2.5 + (upright ? 3.9 : 4.72)) * u + 32 <= w - (upright ? 0 : 60) + 1e-6, `${size} at ${w} x ${h}: both thumbs fit`);
        if (h >= w * 1.3) assert.ok(3.44 * u <= h * 0.52, `${size} at ${w} x ${h}: the fight keeps the upper half`);
      }
    }
  }
});

test('CSS: the phone rules are the same in both editions, and the short-landscape modal rule is kept', () => {
  const pick = (rules) => rules
    .filter((r) => r.selectors.some((s) => s.includes('combo-cam-on')) || [SHORT_TOUCH, PORTRAIT].includes(r.media))
    .map((r) => `${r.media} | ${r.selectors.join(',')} { ${r.body} }`);
  const a = pick(parseCss(read(SHEETS['2D'])));
  const b = pick(parseCss(read(SHEETS['3D'])));
  for (const media of [SHORT_TOUCH, PORTRAIT]) assert.ok(a.some((r) => r.startsWith(media)), media);
  assert.deepEqual(a, b);
  for (const [edition, file] of Object.entries(SHEETS)) {
    const rules = parseCss(read(file));
    assert.ok(!rules.some((r) => r.selectors.some((s) => /virtual-btn|action-pad|d-pad|touch-utility|vbtn-/.test(s))), `${edition}: the thumb controls live in css/touch.css alone`);
    assert.equal(valueFor(rules, '(max-height:520px)', '.modal-overlay .modal-box', 'overflow-y'), 'auto', `${edition}: modals still scroll in short landscape`);
  }
});

// ---------------------------------------------------------------------------
// Touch d-pad sliding (fake DOM).
// ---------------------------------------------------------------------------

const PAD_RECT = Object.freeze({ left: 20, top: 300, width: 150, height: 100 }); // 3 x 2 cells of 50 px
const DIR_OF = Object.freeze({ 'vbtn-left': 'left', 'vbtn-right': 'right', 'vbtn-up': 'up', 'vbtn-down': 'down' });

function makeEl(id, parentElement = null) {
  return {
    id,
    parentElement,
    listeners: {},
    addEventListener(type, fn, opts) {
      (this.listeners[type] ||= []).push({ fn, opts });
    },
    removeEventListener(type, fn) {
      this.listeners[type] = (this.listeners[type] || []).filter((l) => l.fn !== fn);
    }
  };
}

function makePadDom() {
  const body = makeEl('body');
  const pad = makeEl('d-pad', body);
  pad.rectReads = 0;
  pad.getBoundingClientRect = () => {
    pad.rectReads += 1;
    return { ...PAD_RECT, right: PAD_RECT.left + PAD_RECT.width, bottom: PAD_RECT.top + PAD_RECT.height };
  };
  pad.contains = (el) => {
    for (let e = el; e; e = e.parentElement) if (e === pad) return true;
    return false;
  };
  const byId = {};
  const cell = (id) => (byId[id] = makeEl(id, pad));
  const grid = [
    [makeEl('', pad), cell('vbtn-up'), makeEl('', pad)],
    [cell('vbtn-left'), cell('vbtn-down'), cell('vbtn-right')]
  ];
  const elementFromPoint = (x, y) => {
    const col = Math.floor((x - PAD_RECT.left) / 50);
    const row = Math.floor((y - PAD_RECT.top) / 50);
    return grid[row]?.[col] || body;
  };
  const doc = {
    querySelector: (sel) => (sel === '.d-pad' ? pad : null),
    getElementById: (id) => byId[id] || null,
    elementFromPoint
  };
  const win = makeEl('window');
  return { pad, doc, win, byId, grid };
}

const at = (row, col, ox = 0, oy = 0) => ({ clientX: PAD_RECT.left + col * 50 + 25 + ox, clientY: PAD_RECT.top + row * 50 + 25 + oy });

function makeTouchState() {
  const log = [];
  const state = { left: false, right: false, up: false, down: false, leftPressed: false, rightPressed: false, upPressed: false, downPressed: false, jump: false };
  const touch = new Proxy(state, {
    set(target, key, value) {
      if (target[key] !== value) log.push(`${String(key)}=${value}`);
      target[key] = value;
      return true;
    }
  });
  return { touch, log };
}

function fire(pad, type, changed, live) {
  const ev = { type, changedTouches: changed, touches: live, cancelable: true, prevented: 0, preventDefault() { this.prevented += 1; } };
  for (const l of pad.listeners[type] || []) l.fn(ev);
  return ev;
}

// The core's per-button handlers (js/engine/input.js) run first, on the button the touch started on.
function coreStart(touch, target) {
  const dir = DIR_OF[target?.id];
  if (!dir) return;
  touch[dir] = true;
  touch[`${dir}Pressed`] = true;
}
function coreEnd(touch, target) {
  const dir = DIR_OF[target?.id];
  if (dir) touch[dir] = false;
}

function startTouch(dom, touch, id, row, col, live) {
  const target = dom.grid[row][col];
  const t = { identifier: id, target, ...at(row, col) };
  coreStart(touch, target);
  live.push(t);
  fire(dom.pad, 'touchstart', [t], live);
  return t;
}
function moveTouch(dom, t, row, col, live, ox = 0, oy = 0) {
  Object.assign(t, at(row, col, ox, oy));
  return fire(dom.pad, 'touchmove', [t], live);
}
function endTouch(dom, touch, t, live, type = 'touchend') {
  coreEnd(touch, t.target);
  live.splice(live.indexOf(t), 1);
  return fire(dom.pad, type, [t], live);
}

test('Touch d-pad 2D: a thumb sliding from left to right switches direction once, without lifting; lifting clears it', () => {
  const { installTouchDpadSlide } = touchDpadModule;
  const dom = makePadDom();
  const { touch, log } = makeTouchState();
  const uninstall = installTouchDpadSlide({ input: { touch }, root: dom.doc, mode: '2d', win: dom.win });
  assert.equal(typeof uninstall, 'function');
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
    assert.equal(dom.pad.listeners[type]?.length, 1, `${type} is handled on the whole pad`);
    assert.equal(dom.pad.listeners[type][0].opts?.passive, false, `${type} is not passive`);
  }
  assert.equal(installTouchDpadSlide({ input: { touch }, root: dom.doc, mode: '2d', win: dom.win }), uninstall, 'installing twice is a no-op');

  const live = [];
  const t = startTouch(dom, touch, 7, 1, 0, live); // on ⬅
  assert.equal(touch.left, true);
  touch.leftPressed = false;
  log.length = 0;

  const ev = moveTouch(dom, t, 1, 2, live); // slide onto ➡
  assert.ok(ev.prevented >= 1, 'touchmove is preventDefault-ed');
  assert.equal(touch.left, false);
  assert.equal(touch.right, true);
  assert.equal(touch.rightPressed, true);
  touch.rightPressed = false;
  moveTouch(dom, t, 1, 2, live, 8, -6); // wiggle on ➡
  moveTouch(dom, t, 0, 2, live); // over the empty corner: keeps ➡
  moveTouch(dom, t, 1, 2, live, -10, 10);
  assert.equal(touch.right, true);
  assert.equal(touch.rightPressed, false, 'a held direction does not press again');
  assert.deepEqual(log, ['left=false', 'rightPressed=true', 'right=true', 'rightPressed=false'], 'the flags switched exactly once');

  moveTouch(dom, t, 1, 0, live); // back to ⬅
  assert.equal(touch.left, true);
  assert.equal(touch.leftPressed, true);
  assert.equal(touch.right, false);

  endTouch(dom, touch, t, live);
  assert.equal(touch.left || touch.right || touch.up || touch.down, false, 'lifting clears every direction it set');
  uninstall();
});

test('Touch d-pad 2D: sliding from left to right across the middle button never crouches (regression)', () => {
  const { installTouchDpadSlide, DOWN_DWELL_MS } = touchDpadModule;
  const dom = makePadDom();
  let clock = 1000;
  const timers = [];
  dom.win.performance = { now: () => clock };
  dom.win.setTimeout = (fn, ms) => { timers.push({ fn, at: clock + ms }); return timers.length; };
  dom.win.clearTimeout = (id) => { if (timers[id - 1]) timers[id - 1].fn = null; };
  const runTimers = () => {
    for (const t of timers.splice(0)) if (t.fn && t.at <= clock) t.fn(); else if (t.fn) timers.push(t);
  };
  const { touch, log } = makeTouchState();
  const uninstall = installTouchDpadSlide({ input: { touch }, root: dom.doc, mode: '2d', win: dom.win });
  const live = [];
  const t = startTouch(dom, touch, 3, 1, 0, live); // on ⬅
  log.length = 0;
  // Ten small steps from ⬅ across ⬇ to ➡, 16 ms apart (the reviewer's repro).
  for (let i = 1; i <= 10; i++) {
    clock += 16;
    Object.assign(t, { clientX: at(1, 0).clientX + i * 10, clientY: at(1, 0).clientY });
    fire(dom.pad, 'touchmove', [t], live);
    runTimers();
    assert.equal(touch.down, false, `step ${i}: crossing the middle button must not crouch`);
    assert.ok(touch.left || touch.right, `step ${i}: a walking direction stays held`);
  }
  assert.equal(touch.right, true);
  assert.equal(touch.left, false);
  assert.ok(!log.some((e) => e.startsWith('down')), 'down never turned on during the slide');

  // Resting on ⬇ is a real crouch, after the dwell.
  moveTouch(dom, t, 1, 1, live);
  assert.equal(touch.down, false, 'not at once');
  clock += DOWN_DWELL_MS + 5;
  runTimers();
  assert.equal(touch.down, true, 'resting on the middle button crouches');
  assert.equal(touch.right, false);

  // A clear downward slide onto ⬇ crouches without waiting.
  moveTouch(dom, t, 1, 0, live);
  assert.equal(touch.left, true);
  assert.equal(touch.down, false);
  moveTouch(dom, t, 1, 1, live, 0, -18);
  moveTouch(dom, t, 1, 1, live, 2, 4);
  assert.equal(touch.down, true, 'a thumb pressed down onto ⬇ crouches at once');
  assert.equal(touch.left, false);

  // Lifting during a pending dwell leaves nothing behind.
  moveTouch(dom, t, 1, 2, live);
  moveTouch(dom, t, 1, 1, live);
  endTouch(dom, touch, t, live);
  clock += DOWN_DWELL_MS * 2;
  runTimers();
  assert.equal(touch.down, false, 'a lifted finger never crouches later');
  uninstall();
});

test('Touch d-pad 2D: two fingers, touchcancel and uninstall only clear what the module set', () => {
  const { installTouchDpadSlide } = touchDpadModule;
  const dom = makePadDom();
  const { touch } = makeTouchState();
  const uninstall = installTouchDpadSlide({ input: { touch }, root: dom.doc, mode: '2d', win: dom.win });
  const live = [];
  const a = startTouch(dom, touch, 1, 1, 0, live); // A on ⬅
  moveTouch(dom, a, 1, 2, live); // A slides to ➡
  const b = startTouch(dom, touch, 2, 1, 0, live); // B presses ⬅
  assert.equal(touch.left, true);
  assert.equal(touch.right, true);
  endTouch(dom, touch, a, live); // the core clears ⬅ (A started there); B still holds it
  assert.equal(touch.right, false, 'A let go of ➡');
  assert.equal(touch.left, true, 'B still holds ⬅');
  endTouch(dom, touch, b, live, 'touchcancel');
  assert.equal(touch.left, false, 'touchcancel clears too');

  // A finger whose touchend never came is dropped at the next touchstart.
  const c = startTouch(dom, touch, 3, 1, 1, live); // ⬇
  moveTouch(dom, c, 1, 2, live); // ➡
  live.length = 0; // its touchend was lost
  touch.jump = true; // an unrelated action is never touched
  const d = startTouch(dom, touch, 4, 0, 1, live); // ⬆
  assert.equal(touch.right, false, 'the lost finger no longer holds ➡');
  assert.equal(touch.up, true);
  assert.equal(touch.jump, true);

  uninstall();
  assert.equal(touch.up, false, 'uninstall clears what the module set');
  assert.equal(touch.jump, true);
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) assert.equal(dom.pad.listeners[type].length, 0, `${type} listener removed`);
  moveTouch(dom, d, 1, 2, live);
  assert.equal(touch.right, false, 'nothing reacts after uninstall');
  assert.notEqual(installTouchDpadSlide({ input: { touch }, root: dom.doc, mode: '2d', win: dom.win }), uninstall, 'can be installed again');
});

test('Touch d-pad 3D: one thumb moves diagonally (two flags), slides between directions and clears on lift', () => {
  const { installTouchDpadSlide } = touchDpadModule;
  const dom = makePadDom();
  const { touch } = makeTouchState();
  const uninstall = installTouchDpadSlide({ input: { touch }, root: dom.doc, mode: '3d', win: dom.win });
  const live = [];
  const t = startTouch(dom, touch, 9, 0, 0, live); // the empty top-left corner
  assert.equal(touch.up, true);
  assert.equal(touch.left, true);
  assert.equal(touch.upPressed && touch.leftPressed, true, 'both directions get a press edge');
  assert.equal(touch.right || touch.down, false);

  moveTouch(dom, t, 1, 0, live, 25, 0); // across ⬅ and ⬇
  assert.deepEqual([touch.left, touch.down, touch.up, touch.right], [true, true, false, false], 'down + left');
  moveTouch(dom, t, 1, 2, live); // ➡
  assert.deepEqual([touch.left, touch.down, touch.up, touch.right], [false, false, false, true], 'right only');
  moveTouch(dom, t, 0, 2, live); // top-right corner
  assert.deepEqual([touch.up, touch.right], [true, true], 'up + right');
  moveTouch(dom, t, 0, 1, live); // ⬆
  assert.deepEqual([touch.up, touch.left, touch.right, touch.down], [true, false, false, false]);
  moveTouch(dom, t, 0, 1, live, 0, 27); // the dead zone on the centre line keeps ⬆
  assert.equal(touch.up, true);
  assert.equal(touch.down, false);

  endTouch(dom, touch, t, live);
  assert.equal(touch.left || touch.right || touch.up || touch.down, false, 'lifting clears both axes');
  const reads = dom.pad.rectReads;
  const u = startTouch(dom, touch, 10, 1, 1, live);
  for (let i = 0; i < 20; i++) moveTouch(dom, u, 1, 1, live, 0, i % 3);
  assert.equal(dom.pad.rectReads, reads, 'the pad rect is cached between events');
  assert.equal(touch.down, true);
  endTouch(dom, touch, u, live);
  uninstall();
});

test('Touch d-pad: getDpadMask3D maps the 3 x 2 pad to 8 directions; the event handlers allocate nothing', () => {
  const { getDpadMask3D, DPAD_LEFT, DPAD_RIGHT, DPAD_UP, DPAD_DOWN } = touchDpadModule;
  const m = (row, col, ox = 0, oy = 0, prev = 0) => {
    const p = at(row, col, ox, oy);
    return getDpadMask3D(p.clientX, p.clientY, PAD_RECT, prev);
  };
  assert.equal(m(0, 1), DPAD_UP);
  assert.equal(m(1, 1), DPAD_DOWN);
  assert.equal(m(1, 0), DPAD_LEFT, 'the ⬅ button alone is plain left');
  assert.equal(m(1, 2), DPAD_RIGHT);
  assert.equal(m(0, 0), DPAD_UP | DPAD_LEFT);
  assert.equal(m(0, 2), DPAD_UP | DPAD_RIGHT);
  assert.equal(m(1, 2, -25), DPAD_DOWN | DPAD_RIGHT, 'a thumb across ⬇ and ➡');
  assert.equal(m(0, 1, 0, 25, DPAD_DOWN), DPAD_DOWN, 'inside the dead zone the last vertical direction holds');
  assert.equal(getDpadMask3D(NaN, 0, PAD_RECT, DPAD_LEFT), DPAD_LEFT, 'bad input keeps the previous mask');

  const src = read('3d/js/touch_dpad.js');
  assert.doesNotMatch(src, /three\.module|from\s+['"][^'"]*three/i, 'no Three.js');
  const start = src.indexOf('const onStart');
  const end = src.indexOf('const opts');
  assert.ok(start > 0 && end > start);
  const handlers = src.slice(start, end).replace(/\/\/[^\n]*/g, '');
  for (const [pattern, what] of ALLOCATION_PATTERNS) {
    if (what === 'closure') continue;
    assert.doesNotMatch(handlers, pattern, `touch handlers must not allocate (${what})`);
  }
  for (const line of handlers.split('\n')) {
    if (line.includes('=>')) assert.match(line, /^\s*const \w+ = \(\w*\) => \{$/, `only the handlers themselves are closures: ${line.trim()}`);
  }
  const mask = functionBody(src, 'getDpadMask3D');
  for (const [pattern, what] of ALLOCATION_PATTERNS) assert.doesNotMatch(mask, pattern, `getDpadMask3D must not allocate (${what})`);
});
