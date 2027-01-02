// The results after the last stage: the finished picture, the numbers of the run, what is
// still out there, and a card with all of it to keep or to share.
import { save } from '../../js/systems/save.js?v=12.2';
import { combat } from '../../js/systems/combat.js?v=12.2';
import { showCard, drawFinaleCard } from './results_card.js?v=2.2';
import { FRAME_H, FRAME_W, drawLastFrame } from './last_frame.js?v=1.3';
import { totalStars } from './route.js?v=1.8';
import { difficulty } from './difficulty.js?v=1.1';
import { foundCount, nextClue, trophyRecord } from './trophies.js?v=1.3';

export const ALL_STARS = 102;
const WIDE = 2; // canvas pixels for each of the picture's units

export function finaleData(data = save.data) {
  return {
    score: combat.score, kills: combat.totalKills, combo: combat.maxCombo,
    stars: totalStars(data), secrets: foundCount(data), cleared: data?.highestStageCleared || 0, done: trophyRecord(data).finale > 0
  };
}
/** What somebody who has finished can still do, most interesting first; three at most. */
export function leftToDo(d, data = save.data) {
  const clue = nextClue(data);
  return [
    clue && `${3 - d.secrets === 1 ? 'One secret boss is' : `${3 - d.secrets} secret bosses are`} still hidden. ${clue.text}`,
    d.stars < ALL_STARS && `${ALL_STARS - d.stars} more stars wait on the campaign map.`,
    difficulty().id !== 'hard' && 'The same way again on Hard? It is in the settings.',
    'There is a new page to play every day.'
  ].filter(Boolean).slice(0, 3);
}

/** Dresses the victory window. Both editions call it once the window is open. */
export function dressVictory(doc = globalThis.document) {
  const box = doc?.querySelector?.('#victory-modal .victory-modal-box');
  if (!box?.insertAdjacentHTML || !box.querySelector) return false;
  const d = finaleData();
  if (!doc.getElementById('victory-picture')) {
    box.querySelector('.victory-message')?.insertAdjacentHTML('beforebegin', `<canvas id="victory-picture" width="${FRAME_W * WIDE}" height="${FRAME_H * WIDE}" role="img" aria-label="The last frame: everybody is in it"></canvas>`);
    box.querySelector('.victory-stats')?.insertAdjacentHTML('beforeend', '<div class="victory-stat-row"><span>STARS</span><span id="victory-stars"></span></div><div class="victory-stat-row"><span>SECRET BOSSES</span><span id="victory-secrets"></span></div>');
    box.querySelector('.victory-actions')?.insertAdjacentHTML('beforebegin', '<ul id="victory-left"></ul>');
    box.querySelector('.victory-actions')?.insertAdjacentHTML('beforeend', '<button id="btn-victory-card" type="button" class="secondary-btn">Share the picture</button>');
    doc.getElementById('btn-victory-card')?.addEventListener?.('click', () => showCard(drawFinaleCard, finaleData(), { name: 'the-last-frame', text: 'Everyone made it home. Stick vs Zombies.' }));
  }
  const c = doc.getElementById('victory-picture')?.getContext?.('2d');
  if (c) {
    c.setTransform?.(1, 0, 0, 1, 0, 0);
    drawLastFrame(c, 0, 0, FRAME_W * WIDE, d);
  }
  const set = (id, text) => { const el = doc.getElementById(id); if (el) el.textContent = text; };
  set('victory-stars', `${d.stars} / ${ALL_STARS}`);
  set('victory-secrets', `${d.secrets} / 3`);
  const list = doc.getElementById('victory-left');
  list?.replaceChildren?.(...leftToDo(d).map((text) => { const li = doc.createElement('li'); li.textContent = text; return li; }));
  globalThis.requestAnimationFrame?.(() => { box.scrollTop = 0; }); // the picture first
  return true;
}
