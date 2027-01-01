// ============================================================================
// The daily page on the title screen, the card at its end, and the card of a
// cleared stage on the campaign map.
// ============================================================================
import { DailyPage, dayKey } from './daily.js?v=2.0';
import { showStrip } from './route_ui.js?v=3.0';
import { ROUTE } from './route.js?v=1.8';
import { logoSVG } from './stage_logos.js?v=1.8';
import { clockText, dateText, drawDailyCard, drawStageCard, showCard, stageCardData } from './results_card.js?v=2.0';

/** `start(stage)` begins a fresh run there and `go(stage)` moves on, each in its edition's own way. */
export function installDaily({ game, mega, save, allies, start, go, doc = globalThis.document }) {
  const daily = mega.daily = new DailyPage({
    mega, save, allies, start, go,
    player: () => game.player,
    keepCheckpoint: () => game.captureStageCheckpoint?.(),
    brief: (words) => showStrip(game, words),
    done(result) {
      game.state = 'VICTORY';
      syncButton();
      showCard(drawDailyCard, result, {
        name: `stick-vs-zombies-${result.key}`,
        text: `Stick vs Zombies, the page of ${dateText(result.key)}: ${clockText(result.ms)}${result.falls ? '' : ' without a fall'}`,
        actions: [['Play it again', () => daily.begin(result.key)]],
        onClose: () => game.showTitleScreen()
      });
    }
  });
  const route = doc?.getElementById?.('route-button');
  if (!route?.insertAdjacentHTML) return daily;
  route.insertAdjacentHTML('afterend', '<button id="daily-button" type="button"><span class="daily-name">Today’s page</span><span class="daily-marks"></span><span class="daily-best"></span></button>');
  const button = doc.getElementById('daily-button');
  if (!button?.querySelector) return daily;
  let shown = '';
  function syncButton() {
    const { page, best } = daily;
    const state = `${page.key}${best?.ms || ''}`;
    if (state === shown) return;
    shown = state;
    button.querySelector('.daily-marks').innerHTML = page.stages.map((s) => logoSVG(s)).join('');
    button.querySelector('.daily-best').textContent = best ? clockText(best.ms) : 'New';
    button.title = `${dateText(page.key)}: ${page.stages.map((s) => ROUTE[s - 1].name).join(', ')}`;
  }
  syncButton();
  button.addEventListener('click', () => daily.begin());
  // The page turns at midnight, also in a tab that stayed open.
  doc.addEventListener?.('visibilitychange', syncButton);
  daily.syncButton = syncButton;
  return daily;
}

/** The card of a cleared stage; false when there is nothing to show yet. */
export function showStageCard(save, stage) {
  const data = stageCardData(save.data, stage);
  if (!data) return false;
  showCard(drawStageCard, data, {
    name: `stick-vs-zombies-stage-${stage}`,
    text: `Stick vs Zombies, ${ROUTE[stage - 1].name}: ${clockText(data.ms)}, rank ${data.rank}`
  });
  return true;
}
export { dayKey };
