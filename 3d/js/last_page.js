// What is left of Foldwing: a page. It opens fold by fold as it falls, and the corner
// that is missing from it, the scrap of your last frame, comes down beside it.
// Drawn over the fight in both editions, on the clock of the stage.

const LINE = '#1a1c2e';
const W = 132;
const H = 92;
const COLUMNS = 4;
const OPEN = 1.1;   // s to unfold
const FALL = 2.1;   // s to reach the floor
const STAY = 9;     // s it lies there
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 - (1 - k) ** 3);

export class LastPage {
  constructor() { this.stage = 0; }

  /** @param y where it starts, in the air */
  fall(x, y, ground, z = 0) {
    Object.assign(this, { x, y, ground, z, stage: -1, born: 0 });
  }

  /** @param later something covers the screen (the choice of a perk): wait with it */
  draw(ctx, camera, stages, reduced = false, later = false) {
    if (!this.stage || later) return false;
    if (this.stage < 0) {
      this.stage = stages.currentStage;
      this.born = stages.stageTime;
    }
    const age = stages.stageTime - this.born;
    if (stages.currentStage !== this.stage || age < 0 || age > STAY + 1) {
      this.stage = 0;
      return false;
    }
    const down = ease(age / FALL);
    const open = reduced ? 1 : ease(age / OPEN);
    const swing = reduced ? 0 : Math.sin(age * 3.4) * (1 - down);
    const y = this.y + (this.ground - 40 - this.y) * down;
    // The camera adapters reuse one point.
    const edge = camera.worldToScreen(this.x + 100, y, this.z).x;
    const p = camera.worldToScreen(this.x, y, this.z);
    if (p.visible === false) return false;
    const size = Math.abs(edge - p.x) / 100;
    ctx.save();
    ctx.globalAlpha *= Math.max(0, Math.min(1, STAY + 1 - age));
    ctx.translate(p.x, p.y);
    ctx.scale(size, size);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.save();
    ctx.translate(swing * 34, 0);
    ctx.rotate(swing * 0.3 - 0.05);
    this.page(ctx, open);
    ctx.restore();
    if (age > OPEN * 0.8) this.scrap(ctx, age - OPEN * 0.8, down, reduced);
    ctx.restore();
    return true;
  }

  /** An accordion that opens to the sides first, then up and down. */
  page(ctx, open) {
    const wide = Math.min(1, open * 1.6);
    const tall = 0.3 + 0.7 * Math.max(0, (open - 0.35) / 0.65);
    const col = (W / COLUMNS) * (0.16 + 0.84 * wide);
    const dip = (1 - wide) * 16;
    const h = H * tall;
    const left = -(col * COLUMNS) / 2;
    for (let i = 0; i < COLUMNS; i++) {
      const x = left + i * col;
      const a = i % 2 ? dip : 0;
      const b = i % 2 ? 0 : dip;
      const torn = i === COLUMNS - 1; // the corner that is missing
      ctx.beginPath();
      ctx.moveTo(x, -h / 2 + a);
      ctx.lineTo(x + col, -h / 2 + b);
      if (torn) {
        ctx.lineTo(x + col, h * 0.16 + b);
        ctx.lineTo(x + col * 0.62, h * 0.24 + b);
        ctx.lineTo(x + col * 0.5, h * 0.4 + a);
        ctx.lineTo(x + col * 0.1, h / 2 + a);
      } else {
        ctx.lineTo(x + col, h / 2 + b);
      }
      ctx.lineTo(x, h / 2 + a);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? '#efe0b8' : '#fff6dc';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = LINE;
      ctx.stroke();
      ctx.beginPath();
      for (let k = 1; k < 6; k++) {
        const y = -h / 2 + (k * h) / 6;
        const end = torn && k > 3 ? 0.45 : 1;
        ctx.moveTo(x + 2, y + a);
        ctx.lineTo(x + (col - 2) * end, y + a + (b - a) * end);
      }
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(80, 120, 210, 0.5)';
      ctx.stroke();
    }
    if (tall < 0.9) return;
    // The drawing somebody never finished
    ctx.globalAlpha *= (tall - 0.9) * 10;
    ctx.strokeStyle = '#ff8a22';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-16, -22, 9, 0, Math.PI * 2);
    ctx.moveTo(-16, -13);
    ctx.lineTo(-16, 10);
    ctx.moveTo(-31, -2);
    ctx.lineTo(-1, -6);
    ctx.moveTo(-16, 10);
    ctx.lineTo(-27, 27);
    ctx.stroke();
  }

  scrap(ctx, age, down, reduced) {
    const x = 62 + Math.min(1, age) * 36;
    const y = -38 + down * 42 + (reduced ? 0 : Math.sin(age * 2.4) * 5);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(255, 210, 62, 0.22)';
    for (const r of [25, 18]) {
      ctx.beginPath();
      ctx.arc(0, 0, r + (reduced ? 0 : Math.sin(age * 5) * 2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.rotate(reduced ? 0.1 : Math.sin(age * 1.7) * 0.25);
    ctx.beginPath();
    ctx.moveTo(-10, 11);
    ctx.lineTo(-5, -1);
    ctx.lineTo(2, -5);
    ctx.lineTo(12, -12);
    ctx.lineTo(12, 11);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    ctx.restore();
  }
}
export const lastPage = new LastPage();
