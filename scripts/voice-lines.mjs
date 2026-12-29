#!/usr/bin/env node
// ============================================================================
// Every line anybody says in the game, with the voice it belongs to and the way
// it is read aloud. scripts/make-voices.py records this list; the tests compare
// it with the recordings, so a new line without one is noticed.
//
//   node scripts/voice-lines.mjs            prints the list as JSON
// ============================================================================
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(ROOT, file), 'utf8');
/** Imports a game module under the ?v= the game itself uses, so there is one copy of it. */
const load = (file, by) => {
  const v = new RegExp(`${file.split('/').pop().replace('.', '\\.')}\\?v=([\\d.]+)`).exec(read(by))[1];
  return import(`${pathToFileURL(join(ROOT, file)).href}?v=${v}`);
};

/** voice: [speaker of the speech model, semitones up or down, pace]. */
export const CAST = {
  orange: [18, 1.5, 1.04], red: [14, 3, 1.1], blue: [25, 1, 1], yellow: [10, 2, 1.04], green: [12, 1.5, 1.02],
  purple: [4, 1.5, 1.04], chosen: [17, -2, 0.9], king: [26, -1, 0.98], cursor: [5, 3, 1.04],
  titan: [11, -5, 0.93], dark_lord: [16, -4, 0.95], king_orange: [26, -1, 0.98], creeper_lord: [27, -1, 1.02],
  giant_cat: [2, -3, 0.99], lucky_orb: [0, 4, 1.04], ender_dragon: [17, -5, 0.93], warden: [11, -5.5, 0.91],
  creaking: [24, -3.5, 0.9], mutated_enderman: [12, -3, 0.95], h4c3r: [13, 0, 1.04], h4c3r_small: [13, 3, 0.93],
  virabot: [5, -2, 1.02], bowsy_mario: [36, -3, 0.9], cured_mario: [36, 2.5, 0.88], herobrine: [24, -3, 0.91],
  victim: [27, -2.5, 0.95], agent: [16, 0, 1.04], ballista: [9, 2, 1.07], primal: [19, -4, 0.95],
  hazard: [21, 0, 1], zombie: [11, -3, 0.86]
};

// How a written word is read. Everything else is read as it is written.
const READ = [
  [/H4C3R/g, 'HACKER'], [/\b404\b:?/g, 'FOUR OH FOUR,'], [/\b8-BIT\b/g, 'EIGHT BIT'], [/\b60 FPS\b/g, 'SIXTY F P S'],
  [/\b10\b/g, 'TEN'], [/\b20\b/g, 'TWENTY'], [/\b30\b/g, 'THIRTY'],
  [/\.PNG\b/g, ' DOT P N G'], [/\.EXE\b/g, ' DOT E X E'], [/X: 12,550,821/g, 'X, TWELVE MILLION!'],
  [/1\.21 GW\b/g, 'ONE POINT TWO ONE GIGAWATTS'], [/\bTNT\b/g, 'T N T'], [/\bPLS\b/g, 'PLEASE'], [/OVERFLOW+/g, 'OVERFLOW'],
  [/\bBR+T\b/g, 'BRRT'], [/\bBR+\b/g, 'BRR'], [/IT'S-A ME/g, "IT'S A ME"], [/^CHECK\.$/g, 'CHECK, MATE.'], [/STICK-TACULAR/g, 'STICKTACULAR'],
  [/\bMR+O+W\b/g, 'MEOW'], [/\bVIRA-/g, 'VIRA '],
  [/\?!|!\?/g, '?'], [/[[\]]/g, ''], [/LOCK & LOAD/g, 'LOCK AND LOAD'], [/\s+:/g, ':']
];
const NAMES = /\b(i|i'm|i'll|i've|i'd|orange|red|blue|yellow|green|purple|king|mario|bowsy|hacker|titan)\b/g;

/** A line the way it is read aloud: words, sentence case, nothing between *asterisks*. */
export function readAloud(spoken) {
  let t = spoken;
  for (const [from, to] of READ) t = t.replace(from, to);
  t = t.toLowerCase().replace(NAMES, (w) => w[0].toUpperCase() + w.slice(1)).replace(/\b(p n g|e x e|f p s|t n t)\b/g, (l) => l.toUpperCase());
  return t.replace(/(^|[.!?…]\s+)([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\s+/g, ' ').trim();
}

export async function voiceLines() {
  const { SCENES, STORY_BEATS, QUIPS, chapterOf } = await load('3d/js/story.js', '3d/js/speech3d.js');
  const { SPEECH_CORPUS } = await load('js/engine/speech.js', '3d/js/speech3d.js');
  const { clipKey, voiceIdFor } = await load('3d/js/voice_fx.js', '3d/js/speech3d.js');
  const found = new Map();
  const add = (speaker, text, mood = null, group = 'crew') => {
    const voice = voiceIdFor(speaker, mood);
    const key = clipKey(voice, text);
    if (key && !found.has(key)) found.set(key, { key, voice, group, cast: CAST[voice], say: readAloud(key.slice(voice.length + 1)) });
  };

  // The story, in the order it is heard: each chapter's recordings load together.
  const BOSS_STAGE = { titan: 5, dark_lord: 10, virabot: 9, king_orange: 11, creeper_lord: 15, giant_cat: 16, lucky_orb: 17, ender_dragon: 19, warden: 21, creaking: 22, mutated_enderman: 26, h4c3r: 34 };
  for (const [stage, beat] of Object.entries(STORY_BEATS)) {
    add(beat.allyReaction.ally, beat.allyReaction.line, null, chapterOf(+stage));
    add('orange', beat.reply, null, chapterOf(+stage));
  }
  for (const [name, scene] of Object.entries(SCENES)) {
    const boss = /^boss_(.+)_[a-z]+$/.exec(name)?.[1];
    const rule = /^rule_(\d+)$/.exec(name)?.[1] || { foe_smudge: 20, foe_copycat: 27 }[name];
    const group = rule ? chapterOf(+rule) : boss ? (BOSS_STAGE[boss] ? chapterOf(BOSS_STAGE[boss]) : 'secret') : /^(merc_|epilogue)/.test(name) ? 'ch7' : 'crew';
    for (const [speaker, mood, line] of scene) for (const text of [].concat(line)) add(speaker, text, mood, group);
  }
  for (const list of Object.values(QUIPS)) for (const text of list) add('orange', text);
  add('orange', 'HOW DO I SOUND?'); // the volume slider's sample
  for (const [who, lines] of Object.entries(SPEECH_CORPUS)) {
    if (Array.isArray(lines)) lines.forEach((text) => add(who, text));
    else for (const [event, list] of Object.entries(lines)) {
      const ally = who === 'allies' || who === 'allyHurt';
      const id = voiceIdFor(who);
      for (const text of list) add(ally ? event : who, text, null, ally ? 'crew' : BOSS_STAGE[id] ? chapterOf(BOSS_STAGE[id]) : 'crew');
    }
  }

  // Lines written where they are said.
  const unquote = (s) => s.replace(/^['"`]|['"`]$/g, '').replace(/\\n/g, '\n').replace(/\\(['"])/g, '$1');
  const STR = `('(?:[^'\\\\]|\\\\.)*'|"(?:[^"\\\\]|\\\\.)*")`;
  const each = (file, re, fn) => { for (const m of read(file).matchAll(new RegExp(re, 'g'))) fn(m); };
  for (const [file, who, group] of [['js/entities/dark_lord.js', 'dark_lord', 'ch2'], ['js/entities/h4c3r.js', 'h4c3r', 'ch7'], ['js/entities/king_orange.js', 'king_orange', 'ch3']]) {
    each(file, `sayEvent\\(${STR}`, (m) => add(who, unquote(m[1]), null, group));
  }
  for (const file of readdirSync(join(ROOT, '3d/js')).filter((f) => f.endsWith('.js')).map((f) => `3d/js/${f}`).concat('2d/expansion2d.js')) {
    if (file === '3d/js/speech3d.js') continue;
    each(file, `spawnBubble\\([^'"\`\\n]*${STR}, ${STR}`, (m) => {
      const id = voiceIdFor(unquote(m[2]));
      add(unquote(m[2]), unquote(m[1]), null, BOSS_STAGE[id] ? chapterOf(BOSS_STAGE[id]) : 'secret');
    });
    each(file, `spawnSpeechBubble\\?*\\.*\\('(\\w+)', ${STR}, \\{[^}]*?mood: '([^']+)'`, (m) => add(m[1], unquote(m[2]), m[3]));
  }
  let merc = null;
  each('3d/js/campaign3d.js', `mercenary_(\\w+): \\{|(?:intro|attack)Line: ${STR}`, (m) => {
    if (m[1]) merc = m[1];
    else add(merc, unquote(m[2]), null, 'ch7');
  });
  const secret = read('3d/js/secret_bosses.js');
  each('3d/js/secret_bosses.js', `spawnSpeechBubble\\(this, ${STR}, \\{[^}]*?mood: '([^']+)'`, (m) => {
    const type = [...secret.slice(0, m.index).matchAll(/class (\w+?)(?:Boss)? /g)].at(-1)[1];
    add(type, unquote(m[1]), m[2], 'secret');
  });
  const { PURPLE_QUIPS } = await load('3d/js/purple_ally.js', '3d/js/game3d.js');
  for (const [name, lines] of Object.entries(PURPLE_QUIPS || {})) for (const text of [].concat(lines)) add(name === 'kingReply' ? 'king' : 'purple', text, '★');
  // The creative menu.
  each('3d/js/speech3d.js', `(?:text(?: = \\w+ \\?)?: |spawnSpeechBubble\\(speaker, |isEnabled \\? |isGod \\? | : |payload\\.text \\|\\| )${STR}`, (m) => {
    const text = unquote(m[1]);
    if (/^[A-Z[\d][^a-z]{5,}$/.test(text)) add('orange', text, null, 'creative');
  });
  return [...found.values()];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await voiceLines(), null, 1));
