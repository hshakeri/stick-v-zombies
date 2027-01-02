// ============================================================================
// A results card worth sharing: a picture of one stage or of a whole daily
// page. It is drawn here, on this device, and goes nowhere unless the player
// sends it.
// ============================================================================
import { INK, PAPER, path } from './door_motif.js?v=1.1';
import { drawLogo } from './stage_logos.js?v=2.0';
import { CHAPTERS, ROUTE, entry, stars } from './route.js?v=1.9';
import { StickFigureRenderer } from '../../js/entities/stickman.js?v=12.5';
import { drawFramed } from './last_frame.js?v=1.6';
import { perkOf } from './daily.js?v=2.5';

export const CARD_W = 1200;
export const CARD_H = 630;
const TITLE = "'Bungee', Impact, 'Trebuchet MS', sans-serif";
export const TEXT = "Inter, 'Segoe UI', 'Trebuchet MS', sans-serif";
export const RANKS = { S: '#ffd23e', A: '#58d9ff', B: '#53efa6', C: '#c3c8e0' };

export const clockText = (ms) => {
  const s = ms / 1000;
  return s >= 60 ? `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}` : `${s.toFixed(1)}s`;
};
export const dateText = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

export function write(c, text, x, y, size, color, { font = TITLE, align = 'left', max = 9999, weight = '400' } = {}) {
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  c.font = `${weight} ${size}px ${font}`;
  const w = c.measureText(text).width;
  if (w > max) c.font = `${weight} ${Math.floor(size * max / w)}px ${font}`;
  c.fillStyle = color;
  c.fillText(text, x, y);
}

export function sheet(c, color) {
  c.fillStyle = '#14172a';
  c.fillRect(0, 0, CARD_W, CARD_H);
  c.fillStyle = color;
  c.globalAlpha = 0.16;
  c.fillRect(0, 0, CARD_W, CARD_H);
  c.globalAlpha = 1;
  // A page torn out of the pad, a little askew.
  c.save();
  c.translate(CARD_W / 2, CARD_H / 2);
  c.rotate(-0.008);
  c.lineJoin = 'round';
  path(c, [-556, -262, -300, -271, 40, -264, 330, -272, 557, -263, 551, -40, 558, 180, 549, 264, 210, 258, -90, 268, -380, 259, -554, 266, -549, 60, -556, -262], INK, 12, PAPER);
  c.strokeStyle = '#cfe3ea';
  c.lineWidth = 2;
  for (let y = -206; y < 250; y += 38) { c.beginPath(); c.moveTo(-536, y); c.lineTo(536, y); c.stroke(); }
  c.strokeStyle = '#f2a3b4';
  c.beginPath(); c.moveTo(-478, -258); c.lineTo(-478, 256); c.stroke();
  c.restore();
}

export function rankMark(c, rank, x, y, size) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.12);
  c.lineJoin = 'round';
  c.font = `400 ${size}px ${TITLE}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = size * 0.16;
  c.strokeStyle = INK;
  c.strokeText(rank, 0, 0);
  c.fillStyle = RANKS[rank] || RANKS.C;
  c.fillText(rank, 0, 0);
  c.restore();
}

function hero(c, x, y, scale) {
  const pen = new StickFigureRenderer('#ff7700', 5, 1, true);
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  pen.draw(c, { x: 0, y: 0, facing: 1, pose: 'attack_uppercut', animTimer: 0.4, isGrounded: true, isHurt: false, isAwakened: false, suppressGlow: true });
  c.restore();
}

/** One stage: { stage, ms, rank, mask, counter, encore } */
export function drawStageCard(c, d) {
  const scene = ROUTE[d.stage - 1];
  const chapter = CHAPTERS[scene.chapter - 1];
  sheet(c, chapter.color);
  drawLogo(c, d.stage, 226, 300, 250);
  write(c, `STAGE ${d.stage}  ·  ${chapter.name.toUpperCase()}`, 408, 132, 24, '#5b6178', { max: 520 });
  write(c, scene.name, 406, 204, 62, INK, { max: 560 });
  write(c, 'TIME', 408, 290, 20, '#5b6178');
  write(c, clockText(d.ms), 406, 346, 56, INK, { max: 300 });
  write(c, 'STARS', 728, 290, 20, '#5b6178');
  for (let i = 0; i < 3; i++) {
    const on = d.mask & (1 << i);
    const p = [];
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 11 : 26; const a = -Math.PI / 2 + k * Math.PI / 5; p.push(752 + i * 62 + Math.cos(a) * r, 328 + Math.sin(a) * r); }
    c.lineJoin = 'round';
    path(c, [...p, p[0], p[1]], INK, 7, on ? '#ffd23e' : '#e3e6ee');
  }
  write(c, 'BEST COUNTER', 408, 422, 20, '#5b6178');
  write(c, d.counter ? `${d.counter.word}  ×${d.counter.n}` : 'STILL LOOKING FOR ONE', 406, 468, 34, d.counter ? '#c4590c' : '#8d93a6', { max: 560 });
  rankMark(c, d.rank || 'C', 1050, 196, 170);
  hero(c, 1050, 500, 2.3);
  write(c, 'STICK VS ZOMBIES', 1108, 556, 22, '#5b6178', { align: 'right' });
}

/** A daily page: { key, results: [{ stage, ms, rank }], ms, falls, perks, counter, better } */
export function drawDailyCard(c, d) {
  sheet(c, '#ffb02e');
  write(c, 'TODAY’S PAGE', 116, 142, 58, INK);
  write(c, dateText(d.key), 118, 180, 26, '#5b6178', { font: TEXT, weight: '700' });
  write(c, clockText(d.ms), 1086, 150, 72, '#c4590c', { align: 'right', max: 420 });
  write(c, d.falls ? `${d.falls} ${d.falls === 1 ? 'fall' : 'falls'} on the way` : 'without a fall', 1086, 186, 24, '#5b6178', { align: 'right', font: TEXT, weight: '700' });
  d.results.forEach((r, i) => {
    const x = 206 + i * 197;
    drawLogo(c, r.stage, x, 296, 138);
    rankMark(c, r.rank, x + 58, 236, 48);
    write(c, ROUTE[r.stage - 1].name, x, 400, 19, INK, { align: 'center', max: 180 });
    write(c, clockText(r.ms), x, 428, 22, '#5b6178', { align: 'center', font: TEXT, weight: '700' });
  });
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.setLineDash?.([14, 10]);
  c.beginPath(); c.moveTo(116, 452); c.lineTo(1086, 452); c.stroke();
  c.setLineDash?.([]);
  write(c, d.perks.map((id) => perkOf(id).name).join('  +  '), 118, 494, 23, INK, { font: TEXT, weight: '800', max: 640 });
  write(c, d.counter ? `Best counter: ${d.counter.word} ×${d.counter.n}` : 'No counters today', 118, 530, 22, '#c4590c', { font: TEXT, weight: '800', max: 640 });
  write(c, 'STICK VS ZOMBIES', 1086, 512, 26, INK, { align: 'right' });
  write(c, 'Same page for everybody, all day', 1086, 540, 18, '#5b6178', { align: 'right', font: TEXT, weight: '700' });
}

/** After the last stage: the finished picture, and the numbers of the run (ending.js). */
export function drawFinaleCard(c, d) {
  sheet(c, '#ffb02e');
  write(c, 'EVERYONE MADE IT HOME', CARD_W / 2, 122, 50, INK, { align: 'center', max: 980 });
  c.save();
  c.lineJoin = 'round';
  drawFramed(c, 118, 172, 560, { cleared: 34, done: true });
  c.restore();
  const rows = [['SCORE', d.score.toLocaleString('en-US')], ['ZOMBIES ERASED', d.kills.toLocaleString('en-US')], ['BEST COMBO', `${d.combo} HITS`], ['STARS', `${d.stars} / 102`], ['SECRET BOSSES', `${d.secrets} / 3`]];
  rows.forEach(([name, value], i) => {
    write(c, name, 752, 196 + i * 68, 18, '#5b6178');
    write(c, value, 750, 232 + i * 68, 34, i === 4 && d.secrets === 3 ? '#c4590c' : INK, { max: 350 });
  });
  write(c, 'STICK VS ZOMBIES', 1086, 556, 22, '#5b6178', { align: 'right' });
}

/** What the card of a cleared stage needs, from the save; null before the first clear. */
export function stageCardData(data, stage) {
  const e = entry(data, stage);
  if (!(e.mask & 1) || !e.ms) return null;
  return { stage, ms: e.ms, mask: e.mask, rank: data.best.stageRanks?.[stage] || 'C', counter: e.counter || null, stars: stars(e.mask) };
}

// ---------------------------------------------------------------------------
// The window it is shown in
// ---------------------------------------------------------------------------

const blobOf = (canvas) => new Promise((done) => canvas.toBlob(done, 'image/png'));

/**
 * Shows a card with its buttons. `actions`: [[label, fn]] after Share and Save; with `main`
 * they stand in front, the first of them in colour. onClose hears whether one was chosen.
 */
export function showCard(draw, data, { name = 'stick-vs-zombies', text = '', actions = [], main = false, closeLabel = 'Close', onClose = null, doc = globalThis.document } = {}) {
  let dialog = doc.getElementById('results-card');
  dialog?.remove();
  doc.body.insertAdjacentHTML('beforeend', `
    <dialog id="results-card" aria-label="Results card">
      <canvas width="${CARD_W}" height="${CARD_H}" role="img"></canvas>
      <div class="card-actions"></div>
    </dialog>`);
  dialog = doc.getElementById('results-card');
  const canvas = dialog.querySelector('canvas');
  canvas.setAttribute('aria-label', text);
  const paint = () => { const c = canvas.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); draw(c, data); };
  paint();
  doc.fonts?.ready?.then(paint);
  const row = dialog.querySelector('.card-actions');
  const button = (label, fn, main = false) => {
    const b = doc.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.className = main ? 'main' : '';
    b.addEventListener('click', () => fn(b));
    row.appendChild(b);
    return b;
  };
  const close = (then) => { dialog.close(); dialog.remove(); onClose?.(typeof then === 'function' ? then : null); then?.call?.(null); };
  const choices = () => actions.forEach(([label, fn], i) => button(label, () => close(fn), main && i === 0));
  if (main) choices();
  const file = async () => new File([await blobOf(canvas)], `${name}.png`, { type: 'image/png' });
  const canShare = (() => { try { return navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] }) === true; } catch { return false; } })();
  if (canShare) button('Share', async () => { try { await navigator.share({ files: [await file()], text }); } catch { /* the player changed their mind */ } }, !main);
  button('Save picture', async (b) => {
    const link = doc.createElement('a');
    link.href = URL.createObjectURL(await blobOf(canvas));
    link.download = `${name}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    b.textContent = 'Saved';
  }, !canShare && !main);
  if (!main) choices();
  button(closeLabel, () => close());
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dialog.showModal();
  return dialog;
}
