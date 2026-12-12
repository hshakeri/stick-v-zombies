import test from 'node:test';
import assert from 'node:assert/strict';
import { drawStrikeArt, STRIKE_LIFETIME } from '../3d/js/strike_art.js?v=1.0';

const hit = Object.freeze({ x: 91, y: -35, z: 7, facing: 1, age: 0, id: 'combo_1' });
const spin = Object.freeze({ ...hit, id: 'combo_5', strong: true });

function render(impact, scene) {
  const alpha = [], scales = [], positions = [], angles = [], colors = [], starts = [];
  let curves = 0;
  const ctx = {
    globalAlpha: 0.8,
    save() { alpha.push(this.globalAlpha); },
    restore() { this.globalAlpha = alpha.pop(); },
    translate(x, y) { positions.push([x, y]); },
    scale(x, y) { scales.push([x, y]); },
    rotate(angle) { angles.push(angle); },
    moveTo(x, y) { starts.push([x, y]); },
    bezierCurveTo() { curves++; }, quadraticCurveTo() { curves++; },
    beginPath() {}, closePath() {}, lineTo() {}, stroke() {},
    fill() { colors.push([this.fillStyle, this.globalAlpha]); }
  };
  drawStrikeArt(ctx, impact, scene);
  assert.equal(alpha.length, 0);
  assert.equal(ctx.globalAlpha, 0.8);
  return { scales, positions, angles, colors, starts, curves };
}

test('Only live, visible contacts paint, with a shorter lifetime for ordinary hits', () => {
  const hidden = { projectWorldToOverlay: () => ({ visible: false }) };
  for (const contact of [null, { ...hit, age: -1 }, { ...hit, age: STRIKE_LIFETIME / 2 },
    { ...spin, age: STRIKE_LIFETIME }]) {
    drawStrikeArt(null, contact);
  }
  drawStrikeArt(null, spin, hidden);
  assert.ok(render({ ...spin, age: STRIKE_LIFETIME / 2 }).colors.length);
});

test('Contact stays in world space in 2D and follows the projected size and facing in 3D', () => {
  const flat = render(spin);
  assert.deepEqual(flat.positions[0], [hit.x, hit.y]);
  const overlay = render({ ...spin, facing: -1 }, {
    projectWorldToOverlay(x, y, z) {
      assert.deepEqual([x, y, z], [hit.x, hit.y, hit.z]);
      return { x: 205, y: 80, scale: 1.3 };
    }
  });
  assert.deepEqual(overlay.positions[0], [205, 80]);
  assert.deepEqual(overlay.scales[0], [-1.3 * flat.scales[0][0], 1.3 * flat.scales[0][1]]);
});

test('Flecks disperse and fade deterministically, with a distinct sweep on each finisher', () => {
  const first = render(hit);
  const later = render({ ...hit, age: 0.08 });
  assert.deepEqual(first, render(hit));
  assert.ok(later.starts[0][0] > first.starts[0][0]);
  assert.ok(later.colors[0][1] < first.colors[0][1]);
  assert.equal(first.curves, 0);
  const kick = render(spin);
  const dive = render({ ...spin, id: 'air_chase', air: true });
  assert.ok(kick.curves && dive.curves);
  assert.notEqual(dive.angles[0], kick.angles[0]);
  assert.notDeepEqual(dive.colors, kick.colors);
});
