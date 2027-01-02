// The very end: everybody waits in front of the picture, they talk, somebody says "smile",
// and the last frame is complete. Once; later visits find it on the wall, and a short hello.
import { audio, SOUNDS } from '../../js/engine/audio.js?v=12.3';
import { particles } from '../../js/engine/particles.js?v=12.3';
import { save } from '../../js/systems/save.js?v=12.3';
import { speech3d } from './speech3d.js?v=13.4';
import { trophyRecord } from './trophies.js?v=1.4';

export const LAST_STAGE = 34;
const NEAR = 190;      // px from the middle: then they start to talk
const PATIENCE = 12;   // s until they start without
const SMILE = 1.5;     // s between "smile" and the flash
const FLASH = 1;       // s it takes to fade
const CONFETTI = ['#ff7700', '#ffd23e', '#2299ff', '#33dd66', '#ff3344', '#a855f7'];

Object.assign(SOUNDS, {
  Shutter: [2, 0.8, 0.3, (s) => { s.noise('highpass', 3800, 0.03, 0.6); s.noise('bandpass', 1600, 0.05, 0.5, { at: 0.09 }); s.tone('sine', [900, 2400], 0.5, 0.12, { at: 0.12, a: 0.2 }); [0, 4, 7, 12].forEach((n, i) => s.bell(n, 0.9, 0.3, 0.2 + i * 0.1)); }]
});

class Finale {
  constructor() { this.reset(); }
  reset() { Object.assign(this, { phase: '', t: 0, flash: 0, clock: 0 }); }

  /** Once a frame, in both editions. */
  step(dt, { player, stageManager: sm, camera = null, groundY = 0 }) {
    this.flash = Math.max(0, this.flash - dt / FLASH);
    const clock = sm?.stageTime || 0;
    if (!sm?.isTrophyRoom || (save.data?.highestStageCleared || 0) < LAST_STAGE) { this.phase = ''; return; }
    if (!this.phase || clock < this.clock - 1e-6) { this.phase = 'wait'; this.t = 0; }
    this.clock = clock;
    this.t += dt;
    const first = !(trophyRecord().finale > 0);
    if (this.phase === 'wait') {
      if (this.t < 1.2 || (Math.abs(player.x) > NEAR && this.t < PATIENCE)) return;
      speech3d.triggerNamedBanter(first ? 'epilogue' : 'hall_again');
      this.go(first ? 'talk' : 'done');
    } else if (this.phase === 'talk') {
      if (this.t < 1 || (speech3d.inScene() && this.t < 20)) return;
      particles.addTextBanner(0, groundY - 380, 'EVERYBODY SMILE!', '#ffe45c');
      audio.sound('SecretBell');
      this.go('smile');
    } else if (this.phase === 'smile' && this.t >= SMILE) this.photo(camera, groundY);
  }

  go(phase) { this.phase = phase; this.t = 0; }

  photo(camera, groundY) {
    trophyRecord().finale = Date.now();
    save.write();
    this.flash = 1;
    audio.sound('Shutter');
    camera?.addShake?.(0.12);
    particles.addShockwave(0, groundY - 260, 420, '#fff6d0', 12);
    for (let i = 0; i < 12; i++) particles.createHitSparks((i - 5.5) * 62, groundY - 210 - (i % 3) * 70, 5, CONFETTI[i % CONFETTI.length]);
    particles.addTextBanner(0, groundY - 420, '★ THE LAST FRAME ★', '#ffe45c');
    this.go('done');
  }

  /** The flash, over the whole screen. */
  drawFlash(ctx, width, height, reduced = false) {
    if (!(this.flash > 0)) return;
    ctx.save();
    ctx.globalAlpha = this.flash ** 2 * (reduced ? 0.35 : 0.92);
    ctx.fillStyle = '#fffdf4';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}
export const finale = new Finale();
