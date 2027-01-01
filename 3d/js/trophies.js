// ============================================================================
// What a player has beaten and found, and the three secret bosses.
//
// The hall at the end (room_gallery.js) shows it: whoever was beaten stands there in
// colour, whoever is still to come as a pencil outline, and the secret ones under a dust
// sheet, with a riddle on the plate. Each of the three has something to find in a stage.
// Until somebody finds it, the menus only say "???".
// ============================================================================
import { save } from '../../js/systems/save.js?v=11.9';
import { audio, SOUNDS } from '../../js/engine/audio.js?v=11.9';
import { particles } from '../../js/engine/particles.js?v=11.9';
import { SECRET_BOSSES, getBossRow } from './boss_registry.js?v=1.6';
import { speech3d } from './speech3d.js?v=13.0';
import { stageRules } from './stage_rules.js?v=1.9';

/** Where each of them hides. `quiet`: nothing happens there while somebody is still standing. */
export const SECRETS = Object.freeze({
  chef_scorch: Object.freeze({ stage: 18, kind: 'bell', x: -885, w: 64, h: 92, riddle: ['BEHIND THE LAST SHELF', 'THERE IS A BELL'], line: 'secret_chef', word: 'DING!' }),
  nobody_boss: Object.freeze({ stage: 25, kind: 'nodoor', x: -860, w: 84, h: 132, riddle: ['KNOCK AT THE DOOR', 'WITHOUT A HOUSE'], line: 'secret_nobody', word: 'KNOCK!' }),
  victim_boss: Object.freeze({ stage: 33, kind: 'lockbox', x: -860, w: 96, h: 78, riddle: ['FOUR GUARDS', 'AND ONE LOCKED BOX'], line: 'secret_victim', word: 'CLANK!' })
});
export const KNOCKS = 3;

/** The part of the save this is about; old saves get theirs from what they already hold. */
export function trophyRecord(data = save.data) {
  if (!data) return { won: [], found: [], finale: 0 };
  if (!data.trophies || !Array.isArray(data.trophies.won)) {
    // Whoever finished the boss rush before has met all three.
    const all = data.best?.bossRushTime > 0 ? SECRET_BOSSES.map((row) => row.type) : [];
    data.trophies = { won: [...all], found: [...all], finale: 0 };
  }
  return data.trophies;
}
export const isFound = (type, data) => trophyRecord(data).found.includes(type);
export const foundCount = (data) => trophyRecord(data).found.filter((t) => SECRETS[t]).length;
/** Beaten: on the way through the campaign, or anywhere else. */
export function isWon(type, data = save.data) {
  const row = getBossRow(type);
  if (!row) return false;
  return (!row.secret && !row.group && (data?.highestStageCleared || 0) >= row.stage) || trophyRecord(data).won.includes(type);
}
/** How a boss stands in the hall: 'won', 'sketch' or 'veiled'. */
export const standing = (type, data) => (isWon(type, data) ? 'won' : SECRETS[type] && !isFound(type, data) ? 'veiled' : 'sketch');

const listeners = new Set();
/** Calls fn whenever something is found or won. */
export const onTrophy = (fn) => { listeners.add(fn); fn(); };
function note(list, type) {
  const record = trophyRecord();
  if (record[list].includes(type)) return false;
  record[list].push(type);
  save.write();
  for (const fn of listeners) fn();
  return true;
}
export const markFound = (type) => Boolean(SECRETS[type]) && note('found', type);
export function markWon(type) {
  const squad = getBossRow(type)?.group; // four of them are one trophy
  if (SECRETS[type]) markFound(type);
  return note('won', squad || type);
}

Object.assign(SOUNDS, {
  SecretBell: [1, 0.9, 0.08, (s) => { s.bell(7, 0.5, 0.5); s.bell(12, 0.35, 0.25, 0.02); s.noise('highpass', 5200, 0.02, 0.25); }],
  SecretFound: [2, 0.7, 0.3, (s) => { [0, 4, 7, 11, 14].forEach((n, i) => s.bell(n, 0.6, 0.34, i * 0.09)); s.noise('bandpass', [700, 4200], 0.5, 0.25, { a: 0.3, at: 0.1 }); }]
});

/** The thing to find on a stage. It stands apart from the stage's rule: stage_rules.js hits and draws it. */
class SecretHunt {
  constructor() { this.reset(); }

  reset() {
    this.stage = 0;
    this.clock = 0;
    this.prop = null;
  }

  /** Once a frame. */
  step(dt, { player, zombies, stageManager: sm, mega, groundY = 0, creative = false, queue = 0 }) {
    const clock = sm?.stageTime || 0;
    const stage = sm && !sm.isTrophyRoom && !creative && !sm.visitor && (mega?.mode === 'campaign' || mega?.mode === 'daily') ? sm.currentStage : 0;
    if (stage !== this.stage || clock < this.clock - 1e-6) this.place(stage, groundY);
    this.clock = clock;
    const { prop } = this;
    if (!prop) return;
    prop.age += dt;
    prop.shake = Math.max(0, prop.shake - dt);
    const standingNow = (zombies || []).filter((z) => z && !z.isDead && !z.isFriendly && !z.isCured).length + queue;
    if (standingNow < prop.guards) particles.createHitSparks?.(prop.x, groundY - prop.h * 0.6, 4, '#ffd23e');
    prop.guards = prop.kind === 'lockbox' ? Math.min(4, standingNow) : 0;
    prop.quiet = standingNow === 0 && Boolean(player) && !player.isDead;
  }

  place(stage, groundY) {
    this.stage = stage;
    this.prop = null;
    stageRules.extras.length = 0;
    const type = Object.keys(SECRETS).find((t) => SECRETS[t].stage === stage);
    if (!type) return;
    const { kind, x, w, h } = SECRETS[type];
    const found = isFound(type);
    this.prop = { kind, type, x, y: groundY, z: 0, w, h, age: 1, shake: 0, knocks: found ? KNOCKS : 0, open: found, guards: kind === 'lockbox' ? 4 : 0, quiet: false, still: kind === 'nodoor', hit: () => this.knock() };
    stageRules.extras.push(this.prop);
  }

  knock() {
    const { prop } = this;
    const { word, line } = SECRETS[prop.type];
    const y = prop.y - prop.h - 16;
    if (prop.open) return;
    if (!prop.quiet) {
      particles.addComicPopup(prop.x, y, prop.kind === 'lockbox' ? 'LOCKED!' : 'NOT NOW!', '#9aa1b5', '#ffffff');
      return;
    }
    prop.knocks++;
    audio.sound('SecretBell');
    particles.addComicPopup(prop.x, y, word, '#ffd23e', '#1a1c2e');
    if (prop.knocks < KNOCKS) return;
    prop.open = true;
    markFound(prop.type);
    audio.sound('SecretFound');
    const row = getBossRow(prop.type);
    particles.addShockwave(prop.x, prop.y - prop.h / 2, 240, row.color, 9);
    particles.addTextBanner(prop.x + 150, prop.y - 200, `SECRET ${foundCount()} OF 3: ${row.name}`, '#ffe45c');
    particles.addTextBanner(prop.x + 150, prop.y - 168, 'NOW UNDER MORE MODES, AND IN THE HALL', '#ffffff');
    speech3d.triggerNamedBanter(line);
  }
}
export const secretHunt = new SecretHunt();

/** What to look for next: whoever is not found yet, in the order of the stages. */
export function nextClue(data = save.data) {
  const type = Object.keys(SECRETS).find((t) => !isFound(t, data));
  return type ? { stage: SECRETS[type].stage, text: `Stage ${SECRETS[type].stage}: ${sentence(SECRETS[type].riddle.join(' '))}` } : null;
}
const sentence = (text) => `${text[0]}${text.slice(1).toLowerCase()}.`;

/** The menus name a secret boss once it is found; before that there is only a question mark. */
export function syncSecretMenus(doc = globalThis.document) {
  if (!doc?.querySelectorAll) return;
  for (const btn of doc.querySelectorAll('[data-secret-boss]')) btn.hidden = !isFound(btn.getAttribute('data-secret-boss'));
  const box = doc.querySelector('.secret-fights');
  const title = box?.querySelector?.('h3');
  if (title) {
    title.textContent = `Secret bosses: ${foundCount()} of 3 found`;
    let clue = box.querySelector('.secret-clue');
    if (!clue) {
      clue = doc.createElement('p');
      clue.className = 'secret-clue';
      box.append(clue);
    }
    const next = nextClue();
    clue.hidden = !next;
    clue.textContent = next && (save.data?.highestStageCleared || 0) + 1 >= next.stage ? `??? ${next.text}` : '??? Keep your eyes open on the way.';
  }
  const spawn = doc.getElementById('creative-spawn-select');
  const group = spawn?.querySelector?.('optgroup') || spawn;
  if (!group?.prepend) return;
  for (const row of SECRET_BOSSES) {
    if (!isFound(row.type) || spawn.querySelector(`option[value="${row.type}"]`)) continue;
    const option = doc.createElement('option');
    option.value = row.type;
    option.textContent = `${row.badge.split(' ')[0]} ${row.title} (secret boss)`;
    group.prepend(option);
  }
}
