// Encore challenges are optional on replays. The first clear, stars and chapter
// unlocks still use the same rules. All timing uses the simulation clock.
const weapon = id => id.startsWith('weapon_');
const inAir = id => id === 'air_flurry' || id === 'air_chase' || id === 'ground_slam';
const launcher = id => id === 'uppercut' || id === 'combo_3';
const counter = (id, foe, run) => run.mega.stageElapsed - run.lastDodge <= 1.5;
const pair = (id, foe, run) => run.struck >= 2;

// One row per stage. Rows without a strike test are judged on actual toy hits.
export const ENCORES = [
  null,
  ['Hit two walkers in one swing', pair],
  ['Launch a crawler', (id, z) => z.type === 'crawler' && launcher(id)],
  ['Strike a spitter with your weapon', (id, z) => z.type === 'spitter' && weapon(id)],
  ['Strike just after a perfect dodge', counter],
  ['Catch the titan with an uppercut', (id, z) => z.isBoss && id === 'uppercut'],
  ['Launch a boom bug', (id, z) => z.type === 'boom_bug' && launcher(id)],
  ['Hit a foe with the staff', id => id === 'weapon_staff'],
  ['Sweep two foes with one weapon swing', (id, z, run) => weapon(id) && pair(id, z, run)],
  ['Strike mid-roll to slide into a runner', (id, z) => id === 'slide' && z.type === 'runner'],
  ['Land the fifth combo hit on the boss', (id, z) => z.isBoss && id === 'combo_5'],
  ['Roll toward the king and strike mid-roll', id => id === 'slide'],
  ['Catch a stalker with the eraser', (id, z) => id === 'weapon_eraser' && z.type === 'stalker'],
  ['Uppercut a brute', (id, z) => id === 'uppercut' && z.type === 'brute'],
  ['Launch a spitter', (id, z) => z.type === 'spitter' && launcher(id)],
  ['Jump, then press ↓ + Hit to dive kick', id => id === 'ground_slam'],
  ['Land a jumping punch', id => id === 'air_flurry'],
  ['Land the fifth combo hit on the orb', id => id === 'combo_5'],
  ['Launch two foes in one strike', (id, z, run) => launcher(id) && pair(id, z, run)],
  ['Land an aerial punch or dive on the dragon', inAir],
  ['Launch a foe, then jump and hit to chase', id => id === 'air_chase'],
  ['Catch the guard with an uppercut', id => id === 'uppercut'],
  ['Slide into the moving tree', id => id === 'slide'],
  ['Slide through two enemies at once', (id, z, run) => id === 'slide' && pair(id, z, run)],
  ['Dive kick a boom bug', (id, z) => id === 'ground_slam' && z.type === 'boom_bug'],
  ['Ram two foes in one cart pass'],
  ['Land the fifth combo hit on the glitch boss', id => id === 'combo_5'],
  ['Ring the chime, then hit a ♫ foe', (id, z, run) => run.note(z) > 0],
  ['Strike two different foes during one Pause', (id, z, run) => run.frozenPair(z)],
  ['Land a dive kick from above', id => id === 'ground_slam'],
  ['Hit Skip, then use a weapon or uppercut on ♫', (id, z, run) => (id === 'uppercut' || weapon(id)) && run.note(z) > 0],
  ['Catch three foes in one slide wipe'],
  ['Hit a heavy with a weapon', (id, z) => weapon(id) && (z.type === 'brute' || z.type === 'doorman')],
  ['Hit two guards in the same swing', pair],
  ['Strike H4C3R with the pencil', id => id === 'weapon_pencil']
];

export class Encore {
  constructor(stage, mega, replay) {
    this.stage = stage;
    this.mega = mega;
    this.replay = replay;
    this.done = false;
    this.lastDodge = -Infinity;
    this.lastMove = null;
    this.struck = 0;
    this.hitCount = 0;
    this.label = ENCORES[stage][0];
    this.test = ENCORES[stage][1];
  }

  // Each landed target is reported once, even when a move hits a crowd.
  strike(id, foe, move) {
    if (this.done || !this.test) return;
    if (!move || move !== this.lastMove) this.struck = 0;
    this.lastMove = move;
    this.struck++;
    this.done = this.test(id, foe, this);
  }

  frozenPair(foe) {
    if (this.mega.videoPauseTimer <= 0) return false;
    if (!this.firstFrozen) this.firstFrozen = foe;
    return this.firstFrozen !== foe;
  }

  toyContact(serial) {
    if (this.done || (this.stage !== 25 && this.stage !== 31)) return;
    if (this.pass !== serial) {
      this.pass = serial;
      this.hitCount = 0;
    }
    this.done = ++this.hitCount >= (this.stage === 25 ? 2 : 3);
  }

  note(z) {
    if (this.done || !z || !(z.stunTimer > 0) || z._toyPulse !== this.pulseId || !this.pulseId) return 0;
    // A later attack that also stuns must not revive an expired marker.
    return Math.max(0, Math.min(z.stunTimer, z.noteUntil - this.mega.stageElapsed) / this.stun);
  }

  drawNotes(ctx, camera, width, height, enemies, reduced) {
    if (!this.pulseId || this.done) return;
    let left = 0, right = 0;
    const margin = 20;
    for (const z of enemies) {
      if (!z || z.isDead || z.hp <= 0) continue;
      const fraction = this.note(z);
      if (!(fraction > 0)) continue;
      const pt = camera.worldToScreen(z.x, z.y - (z.height || 60) - 22, z.z || 0);
      if (pt.x < margin) left = Math.max(left, fraction);
      else if (pt.x > width - margin) right = Math.max(right, fraction);
      else if (pt.visible !== false && pt.y > margin && pt.y < height - margin) {
        drawNote(ctx, pt.x, pt.y, fraction, reduced);
      }
    }
    if (left) drawNote(ctx, margin, height * .48, left, reduced, '←');
    if (right) drawNote(ctx, width - margin, height * .48, right, reduced, '→');
  }
}

// World-space marker. The shrinking outline communicates the window without sound.
function drawNote(ctx, x, y, fraction, reduced, glyph = '♫') {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#10132b';
  ctx.fill();
  ctx.strokeStyle = '#baff84';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (reduced ? 1 : fraction));
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 18px system-ui';
  ctx.fillText(glyph, 0, 0);
  ctx.restore();
}
