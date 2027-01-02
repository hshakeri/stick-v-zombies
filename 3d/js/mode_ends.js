// ============================================================================
// Duels, Boss Rush and Endless end on a page of their own: who won, how far it
// went, and the way back in. Both editions share it.
// ============================================================================
import { combat } from '../../js/systems/combat.js?v=12.2';
import { waves } from '../../js/systems/waves.js?v=12.2';
import { StickFigureRenderer } from '../../js/entities/stickman.js?v=12.2';
import { BOSS_RUSH_ROWS } from './boss_registry.js?v=2.4';
import { CARD_W, RANKS, TEXT, clockText, rankMark, sheet, showCard, write } from './results_card.js?v=2.2';
import { INK } from './door_motif.js?v=1.1';
import { drawLogo } from './stage_logos.js?v=1.8';
import { getComboCam } from './combo_cam.js?v=3.5';

/** Long enough to see the last blow land. */
export const LAST_LOOK = 1.9;
const GREY = '#5b6178';
const HOT = '#c4590c';

/** What a duel showed: who won, 2 to 1, and who they were. */
export function duelResult(mega, charOf) {
  const won = mega.versusWinner === 'P1' ? 0 : 1;
  const fighters = [mega.selectedCharacter, mega.p2.characterId].map((id) => { const { name, color, isHollowHead } = charOf(id); return { name: name.split(' (')[0], color, isHollowHead }; });
  return { kind: 'duel', won, score: [mega.versusP1Wins, mega.versusP2Wins], fighters };
}
export function rushResult(mega, save, { falls = 0, before = 0 } = {}) {
  const ms = Math.round(mega.bossRushTimer * 1000);
  const done = mega.bossRushComplete === true;
  return { kind: 'rush', done, beaten: done ? BOSS_RUSH_ROWS.length : mega.bossRushIndex, ms, falls, best: save.data.best.bossRushTime || 0, better: done && (!before || ms < before * 1000) };
}
export function endlessResult(mega, { clock = 0, before = 0 } = {}) {
  const wave = mega.endlessWave;
  return { kind: 'endless', wave, before, better: wave > before, ms: Math.round(clock * 1000), kills: combat.totalKills, combo: combat.maxCombo };
}

// ---------------------------------------------------------------------------
// The pages
// ---------------------------------------------------------------------------

const head = (c, title, line, big, small) => {
  write(c, title, 116, 142, 58, INK, { max: 560 });
  write(c, line, 118, 180, 25, GREY, { font: TEXT, weight: '700', max: 560 });
  write(c, big, 1086, 150, 72, HOT, { align: 'right', max: 380 });
  write(c, small, 1086, 186, 24, GREY, { align: 'right', font: TEXT, weight: '700', max: 400 });
};

function fighter(c, who, x, y, scale, up) {
  const pen = new StickFigureRenderer(who.color, 5, 1, who.isHollowHead);
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  if (!up) { c.translate(26, -19); c.rotate(-Math.PI / 2); } // flat on the page
  pen.draw(c, { x: 0, y: 0, facing: 1, pose: up ? 'attack_uppercut' : 'idle', animTimer: 0.4, isGrounded: true, isHurt: false, isAwakened: false, suppressGlow: true });
  c.restore();
}

function drawDuel(c, d) {
  sheet(c, d.fighters[d.won].color);
  write(c, `PLAYER ${d.won + 1} WINS!`, CARD_W / 2, 150, 76, INK, { align: 'center', max: 960 });
  d.fighters.forEach((who, i) => {
    const x = i ? 900 : 300;
    fighter(c, who, x, 452, 3.1, i === d.won);
    write(c, who.name.toUpperCase(), x, 512, 30, INK, { align: 'center', max: 360 });
    write(c, `PLAYER ${i + 1}`, x, 542, 19, GREY, { align: 'center', font: TEXT, weight: '800' });
  });
  write(c, `${d.score[0]} : ${d.score[1]}`, CARD_W / 2, 380, 118, HOT, { align: 'center', max: 360 });
  write(c, 'BEST OF THREE', CARD_W / 2, 424, 22, GREY, { align: 'center' });
  write(c, 'STICK VS ZOMBIES', CARD_W / 2, 556, 20, GREY, { align: 'center' });
}

const bossName = (row) => row.label.replace(/^SECRET[^:]*: /, '');

function drawRush(c, d) {
  const all = BOSS_RUSH_ROWS.length;
  sheet(c, '#ff6a3d');
  head(c, d.done ? 'BOSS RUSH CLEARED' : 'BOSS RUSH', d.done ? `All ${all} of them, one after the other` : `${d.beaten} of ${all} beaten. ${bossName(BOSS_RUSH_ROWS[d.beaten])} is next.`,
    clockText(d.ms), d.better ? 'your best time' : d.best ? `best ${clockText(d.best * 1000)}` : 'no full run yet');
  BOSS_RUSH_ROWS.forEach((row, i) => {
    const low = i > 7;
    const x = (low ? 226 : 166) + (i - (low ? 8 : 0)) * 124;
    const y = low ? 412 : 268;
    c.globalAlpha = i < d.beaten ? 1 : i === d.beaten ? 0.75 : 0.2;
    drawLogo(c, row.stage, x, y, 96);
    c.globalAlpha = 1;
    if (i <= d.beaten) write(c, bossName(row), x, y + 71, 14, INK, { align: 'center', max: 116 }); // who comes later stays a surprise
    if (i < d.beaten) { // a tick, drawn in a hurry
      for (const [w, color] of [[13, INK], [7, RANKS.B]]) {
        c.lineWidth = w; c.strokeStyle = color; c.lineCap = c.lineJoin = 'round';
        c.beginPath(); c.moveTo(x + 20, y + 34); c.lineTo(x + 31, y + 46); c.lineTo(x + 54, y + 14); c.stroke();
      }
    } else if (i === d.beaten) {
      c.lineWidth = 6; c.strokeStyle = '#ff3b5c';
      c.beginPath(); c.ellipse(x, y, 60, 56, -0.2, 0.3, 6.9); c.stroke();
    }
  });
  write(c, d.falls ? `${d.falls} ${d.falls === 1 ? 'fall' : 'falls'} on the way` : d.done ? 'Without a fall' : '', 118, 542, 23, HOT, { font: TEXT, weight: '800' });
  write(c, 'STICK VS ZOMBIES', 1086, 542, 24, INK, { align: 'right' });
}

function drawEndless(c, d) {
  sheet(c, '#38bdf8');
  head(c, 'ENDLESS', 'They kept coming. So did you.', `WAVE ${d.wave}`, d.better ? 'further than ever before' : `best: wave ${d.before}`);
  // One stroke for every wave, in fives, as far as the page goes
  const k = d.wave <= 15 ? 2 : 1;
  c.lineCap = 'round';
  for (let i = 0; i < Math.min(d.wave, 60); i++) {
    const x = 136 + ((i % 30) * 29 + Math.floor((i % 30) / 5) * 16) * k;
    const y = 232 + Math.floor(i / 30) * 92;
    const tall = k === 2 ? 148 : 66;
    c.strokeStyle = i === d.wave - 1 ? '#ff3b5c' : INK;
    c.lineWidth = 5 + k * 2;
    c.beginPath();
    if (i % 5 === 4) { c.moveTo(x - 132 * k, y + tall * 0.8); c.lineTo(x - 18 * k, y + tall * 0.18); } else { c.moveTo(x + Math.sin(i * 7) * 3 * k, y); c.lineTo(x + Math.cos(i * 5) * 4 * k, y + tall); }
    c.stroke();
  }
  [['ZOMBIES ERASED', d.kills.toLocaleString('en-US')], ['BEST COMBO', `${d.combo} HITS`], ['TIME', clockText(d.ms)]].forEach(([name, value], i) => {
    write(c, name, 118 + i * 330, 462, 19, GREY);
    write(c, value, 116 + i * 330, 508, 42, INK, { max: 300 });
  });
  write(c, 'STICK VS ZOMBIES', 1086, 556, 22, GREY, { align: 'right' });
}

export function drawModeCard(c, d) {
  (d.kind === 'duel' ? drawDuel : d.kind === 'rush' ? drawRush : drawEndless)(c, d);
}

// ---------------------------------------------------------------------------
// When they are shown
// ---------------------------------------------------------------------------

export class ModeEnds {
  /** @param {object} own { game, mega, save, charOf, jump, camera(), again: { rush, endless, versus }, show } */
  constructor(own) {
    Object.assign(this, own);
    this.begin();
  }

  /** A new run of any mode (gameplay_features.js). */
  begin() {
    this.clock = this.wait = this.falls = 0;
    this.shown = false;
    const best = this.save.data.best;
    this.before = { rush: best.bossRushTime || 0, endless: best.endlessWave || 0 };
  }

  /** Every frame, with the world: a duel that is won, a rush that is through. */
  step(dt) {
    const { mega } = this;
    this.clock += dt;
    if (this.shown || !(mega.mode === 'versus' ? mega.versusWinner : mega.mode === 'boss_rush' && mega.bossRushComplete)) return;
    this.wait += dt;
    if (this.wait < LAST_LOOK || getComboCam()?.isActive) return;
    if (mega.mode === 'versus') this.page(duelResult(mega, this.charOf), 'the duel', [['Rematch', this.again.versus]]);
    else this.page(rushResult(mega, this.save, { falls: this.falls, before: this.before.rush }), 'boss rush', [['Once more', this.again.rush]]);
  }

  /** Player 1 is down for good. False when the usual window should say so. */
  fell() {
    const { mega } = this;
    if (mega.mode === 'boss_rush' && mega.bossRushActive) {
      this.falls++;
      this.page(rushResult(mega, this.save, { falls: this.falls, before: this.before.rush }), 'boss rush', [['Same boss again', () => this.game.retryStage()], ['From the start', this.again.rush]]);
    } else if (mega.mode === 'endless') {
      this.page(endlessResult(mega, { clock: this.clock, before: this.before.endless }), 'endless', [['Once more', this.again.endless]]);
    } else return false;
    return true;
  }

  /** The fight of this round again, on a stage that was just set up afresh. */
  resume() {
    const { mega, game } = this;
    this.shown = false;
    if (mega.mode === 'boss_rush') mega.loadBossRushRound(mega.bossRushIndex, this.jump, waves, () => game.player, game.groundY, this.camera());
    else if (mega.mode === 'endless') mega.populateEndlessWave(mega.endlessWave, waves, game.player, game.groundY, this.camera());
  }

  page(result, name, actions) {
    this.shown = true;
    this.game.state = 'VICTORY';
    const text = result.kind === 'duel' ? `Player ${result.won + 1} wins the duel, ${result.score[0]} to ${result.score[1]}`
      : result.kind === 'rush' ? `Boss Rush: ${result.beaten} of ${BOSS_RUSH_ROWS.length} in ${clockText(result.ms)}` : `Endless: wave ${result.wave}`;
    this.show(drawModeCard, result, {
      name: `stick-vs-zombies-${name.replace(/\s/g, '-')}`, text: `Stick vs Zombies. ${text}`,
      main: true, actions, closeLabel: 'Menu', onClose: (then) => { if (!then) this.game.showTitleScreen(); }
    });
  }
}

/** Once per edition, after the game is built. */
export function installModeEnds(own) {
  const { game, mega, save } = own;
  const ends = mega.ends = new ModeEnds({ show: showCard, ...own });
  const over = game.gameOver.bind(game);
  game.gameOver = () => {
    if (mega.mode !== 'boss_rush' && mega.mode !== 'endless') return over();
    save.recordRun(combat.score, combat.maxCombo, combat.totalKills);
    return ends.fell() || over();
  };
  const retry = game.retryStage.bind(game);
  game.retryStage = () => {
    if (mega.mode === 'versus') return own.again.versus();
    const { mode } = mega;
    retry();
    if (mode === 'boss_rush' || mode === 'endless') ends.resume();
    return undefined;
  };
  return ends;
}
